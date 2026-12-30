// Smoke-test the portable copy with networking disabled and real touch sequences.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  offline: true,
})
const errors = []
// Fulfil only the HTML document from disk. A loopback origin provides
// localStorage even on browsers that disable file URL access.
const url = 'http://127.0.0.1:4993/'
await page.route(url, (route) =>
  route.fulfill({
    path: new URL('../release/Spell-Flood.html', import.meta.url).pathname,
    contentType: 'text/html; charset=utf-8',
  }),
)
page.setDefaultTimeout(60000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (/^https?:/.test(r.url()) && r.url() !== url) errors.push(r.url())
})
const tap = (id) => page.locator(`[data-do="${id}"]:visible:not([inert] *)`).first().tap()
const dir = process.env.CAPTURE_DIR
if (dir) await mkdir(dir, { recursive: true })
const capture = async (title) => {
  if (dir) await page.screenshot({ path: dir + '/' + title + '.png' })
}
try {
  await page.goto(url)
  await tap('heroes')
  await tap('choose-tempest')
  await tap('armory')
  await tap('weapon-tonfa')
  await tap('equip')
  await tap('sandbox')
  await tap('workshop')
  await tap('population-200')
  await tap('preset-9')
  await tap('apply')
  await page.waitForSelector('body[data-screen=play]')
  const session = await page.context().newCDPSession(page)
  const dispatch = (type, touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = { id: 0, x: 62, y: 640 }
  const moved = { ...finger, x: 112 }
  const dash = await page.locator('#dash').boundingBox()
  await dispatch('touchStart', [finger])
  await dispatch('touchMove', [moved])
  await page.waitForSelector('#stick .mw-pad.mw-on')
  await dispatch('touchStart', [
    moved,
    { id: 1, x: dash.x + dash.width / 2, y: dash.y + dash.height / 2 },
  ])
  await page.waitForSelector('#dash.waiting')
  await dispatch('touchEnd', [])
  await page.waitForTimeout(850)
  await capture('max-live')
  await tap('build')
  assert.equal(await page.locator('.build-slot').count(), 43)
  await tap('preview-spell')
  await page.waitForTimeout(1000)
  await capture('max-preview')
  await tap('back')
  await tap('mods')
  await tap('modcat-unique')
  await tap('modpage-15')
  await capture('techniques')
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('speng1.sandbox')))
  assert.ok(save.spellbook.gear.casts > 0)
  assert.equal(save.spellbook.gear.weapon, 'tonfa')
  assert.deepEqual(errors, [])
  console.log(
    'Portable touch, simultaneous drag and dash, preview, local save and 43 ranks passed offline.',
  )
} finally {
  await browser.close()
}
