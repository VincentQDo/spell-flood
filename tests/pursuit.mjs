// Exercise a touch encounter in the bundled game using the public save format.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { Campaign } from '../src/campaign.js'
import { phoneFrame } from '../src/viewport.js'
import { previewUrl } from './preview-url.mjs'

const run = new Campaign(775)
run.frame = phoneFrame(390, 844)
run.wave = 6
run.startWave()
run.time = run.elapsed = 4
run.spawnIndex = run.schedule.findIndex((entry) => entry.time > run.time)
run.cast = 1.7
const { x, y } = run.player
const crab = run.spawn('warder', x + 35, y - 385)
run.spawn('brute', x + 49, y - 295)
run.spawn('wisp', x - 56, y - 350)
run.spawn('wisp', x + 149, y - 358)
run.spawn('archer', x - 120, y - 520)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  await page.addInitScript(() => {
    window.spellFloodFrameProbe = (_, time) => {
      window.waveClock = time
    }
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(15000)
  const tap = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .tap()
  const screen = (id) =>
    page.waitForSelector('body[data-screen="' + id + '"]', { state: 'attached' })
  const capture = async (name) => {
    if (process.env.CAPTURE_DIR)
      await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png' })
  }
  await page.goto(previewUrl)
  await page.evaluate((save) => {
    localStorage.setItem('speng1.save', JSON.stringify(save))
    localStorage.setItem(
      'speng1.settings',
      JSON.stringify({ graphics: 'fast', reduced: true, mute: true, autoSkill: false }),
    )
  }, run.saveCampaign())
  await page.reload()
  await tap('start')
  await screen('ready')
  await page.touchscreen.tap(92, 590)
  await screen('play')
  const hint = page.locator('#announcement .flash')
  await hint.waitFor()
  assert.match(await hint.innerText(), /Starfall.*4s/)
  const box = await hint.boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y > 455 && box.y + box.height < 844)
  await capture('crab-shield')
  await tap('skill')
  await page.waitForTimeout(210)
  await capture('crab-starfall')
  await tap('pause')
  await screen('pause')
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('speng1.save')))
  const resumed = Campaign.loadCampaign(save)
  const saved = resumed.enemies.find((e) => e.id === crab.id)
  assert.ok(saved.slow > 0 && saved.slow <= 4)
  // A real drag should outrun an active pack and a second crab still
  // approaching from beyond the left edge. Never synthesize game ticks.
  const escape = new Campaign(785)
  escape.frame = run.frame
  const near = escape.spawn('warder', x - 365, y)
  const far = escape.spawn('warder', x - 800, y)
  far.approaching = true
  escape.cast = 2
  await page.evaluate(
    (data) => localStorage.setItem('speng1.save', JSON.stringify(data)),
    escape.saveCampaign(),
  )
  await page.reload()
  await tap('start')
  await screen('ready')
  const touch = await page.context().newCDPSession(page)
  const drag = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  await drag('touchStart', [{ id: 0, x: 62, y: 635 }])
  await drag('touchMove', [{ id: 0, x: 130, y: 635 }])
  await screen('play')
  await page.waitForFunction(() => window.waveClock >= 3)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  await screen('pause')
  await drag('touchEnd', [])
  const after = Campaign.loadCampaign(
    await page.evaluate(() => JSON.parse(localStorage.getItem('speng1.save'))),
  )
  assert.ok(after.player.x > x + 900)
  for (const enemy of [near, far]) {
    const savedFoe = after.enemies.find((e) => e.id === enemy.id)
    assert.equal(savedFoe.approaching, enemy.approaching)
    assert.ok(after.player.x - savedFoe.x > 900)
    assert.ok(Math.abs(savedFoe.x - enemy.x - enemy.speed * after.time) < 0.01)
  }
  console.log(
    'Touch retreat in world units',
    Math.round(after.player.x - x),
    'for Orin,',
    Math.round(near.speed * after.time),
    'for each crab.',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Touch Starfall suppressed the shield through the crowd. Saved debuff',
    saved.slow,
    'seconds.',
  )
} finally {
  await browser.close()
}
