import { chromium } from 'playwright'
import { exerciseSandbox } from './workshop.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

// This server exposes exactly one document. The offline build must be able to
// enter battle, pause, advance and reload without access to any loose assets.
const html = await readFile(new URL('../release/Spell-Flood.html', import.meta.url))
const server = createServer((req, res) => {
  if (req.url !== '/') {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(html)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port + '/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const errors = []
async function makePage(config) {
  const page = await browser.newPage(config)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().includes('Using fallback art')) errors.push(msg.text().slice(0, 150))
  })
  await page.route('**/*', (route) => {
    if (route.request().url() === url) return route.continue()
    errors.push('External dependency ' + route.request().url().slice(0, 120))
    return route.abort()
  })
  page.setDefaultTimeout(6000)
  // Allow time to decode the single-file build with all assets embedded.
  page.setDefaultNavigationTimeout(30000)
  await page.goto(url)
  assert.equal(await page.title(), 'Spell Flood')
  await page.waitForSelector('[data-do="start"]')
  return page
}
try {
  const page = await makePage({ viewport: { width: 1280, height: 720 } })
  const click = async (a) =>
    page
      .locator('[data-do="' + a + '"]:visible')
      .first()
      .click()
  const text = async (s) => page.locator(s).innerText()
  const key = (k) => page.keyboard.press(k)
  await click('settings')
  await click('level-relaxed')
  await click('opt-reduced')
  await click('opt-target')
  assert.match(await text('[data-do="opt-target"]'), /Off/)
  await click('back')
  await click('start')
  await page.waitForSelector('.prompt')
  assert.equal(await page.locator('#health svg').count(), 7)
  await key('q')
  await page.waitForSelector('.build-panel')
  assert.equal(await page.locator('.build-slot').count(), 2)
  await click('inspect-velocity')
  assert.match(await text('.build-detail:visible p'), /15% faster/)
  await key('q')
  await page.waitForSelector('.prompt')
  await key('Space')
  await page.waitForSelector('#dash.waiting')
  await key('Escape')
  assert.equal(await text('h2'), 'Paused')
  await click('restart')
  await click('again')
  await page.waitForSelector('.prompt')
  await key('g')
  await page.waitForSelector('.world-chart')
  await click('pin-1')
  await key('Minus')
  await page.waitForFunction(() => document.querySelector('#zoomLevel')?.textContent === '63%')
  await key('z')
  await page.waitForSelector('#skill.waiting')
  const read = (id) => page.evaluate((k) => JSON.parse(localStorage.getItem('speng1.' + k)), id)
  // Real-time first wave with automatic rewards, without manipulating the clock.
  // Play the wave instead of leaving the hero idle inside random formations.
  // Release the steering key at each offer just as a player would.
  const route = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']
  const start = Date.now()
  let held
  while ((await page.locator('body').getAttribute('data-screen')) !== 'reward') {
    const state = await page.locator('body').getAttribute('data-screen')
    assert.notEqual(state, 'dead')
    const direction = state === 'play' ? route[Math.floor((Date.now() - start) / 1600) % 4] : null
    if (direction !== held) {
      if (held) await page.keyboard.up(held)
      if (direction) await page.keyboard.down(direction)
      held = direction
    }
    if (state === 'levelup') await key('1')
    if (Date.now() - start > 135000) throw new Error('Wave timed out in ' + state)
    await page.waitForTimeout(130)
  }
  if (held) await page.keyboard.up(held)
  assert.equal(await page.locator('.prize').count(), 3)
  await key('1')
  await page.waitForSelector('.prompt')
  await key('Escape')
  await click('menu')
  const save = await read('save')
  assert.equal(save.wave, 2)
  assert.ok(save.spellbook.mods.fork)
  assert.ok(!('runes' in save))
  await page.reload()
  await click('start')
  await page.waitForSelector('.prompt')
  await page.waitForFunction(() => document.querySelector('#zoomLevel').textContent === '63%')
  await key('Escape')
  await click('menu')
  await click('settings')
  await click('controls')
  await click('bind-dash')
  await key('q')
  assert.equal(await text('[data-do=bind-build] kbd'), 'Space')
  await click('bind-reset')
  await key('Escape')
  await key('Escape')
  await exerciseSandbox(page)
  console.log(
    'Portable campaign, map, hero skill, full wave, rewards, restart and bindings passed.',
  )
  const mobile = await makePage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const tap = (action) =>
    mobile
      .locator('[data-do="' + action + '"]:visible:not([inert] *)')
      .first()
      .tap()
  await tap('start')
  await mobile.waitForSelector('.prompt')
  const cdp = await mobile.context().newCDPSession(mobile)
  const pinch = (type, l, r) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: l
        ? [
            { id: 1, x: l, y: 390 },
            { id: 2, x: r, y: 390 },
          ]
        : [],
    })
  await pinch('touchStart', 95, 295)
  await pinch('touchMove', 115, 275)
  await pinch('touchEnd')
  await mobile.waitForFunction(() => document.querySelector('#zoomLevel').textContent !== '75%')
  const zoom = await mobile.locator('#zoomLevel').textContent()
  await tap('pause')
  await tap('menu')
  await mobile.setViewportSize({ width: 844, height: 390 })
  await tap('sandbox')
  await mobile.waitForSelector('#tracker')
  await mobile.waitForFunction((z) => document.querySelector('#zoomLevel')?.textContent === z, zoom)
  await tap('workshop')
  await tap('preset-9')
  await tap('apply')
  await tap('build')
  assert.equal(await mobile.locator('.build-slot').count(), 34)
  assert.deepEqual(errors, [])
  console.log('Mobile pinch, zoom persisted across rotation and both modes, all 34 ranks active.')
} finally {
  await browser.close()
  server.close()
  if (errors.length) console.error(errors.slice(0, 4))
}
