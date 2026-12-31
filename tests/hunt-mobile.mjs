// Bundle-level touch test. Save fixtures stage encounters. Movement, casts,
// the objective HUD and pagehide saves all run in the production client.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { Campaign } from '../src/campaign.js'
import { phoneFrame } from '../src/viewport.js'
import { setModifiers } from '../src/progression.js'
import { previewUrl } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    let bounced = false
    window.spellFloodFrameProbe = (_, time, r) => {
      const { x, y } = r.player
      for (const s of r.shots) if (s.craft?.walls === 0 && s.vy > 0 && s.y < 2710) bounced = true
      window.sample = { x, y, time, bounced }
    }
  })
  await page.goto(previewUrl)
  const tap = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .tap()
  const screen = (id) =>
    page.waitForSelector('body[data-screen="' + id + '"]', { state: 'attached' })
  const session = await page.context().newCDPSession(page)
  const drag = (type, x, y) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y, id: 0 }] : [] })
  const capture = async (name) => {
    if (process.env.CAPTURE_DIR)
      await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png' })
  }
  async function load(run) {
    run.frame = phoneFrame(390, 844)
    await page.evaluate((save) => {
      localStorage.setItem('speng1.settings', JSON.stringify({ graphics: 'fast', mute: true }))
      localStorage.setItem('speng1.save', JSON.stringify(save))
    }, run.saveCampaign())
    await page.reload()
    await tap('start')
    await screen('ready')
  }
  const run = new Campaign(2100)
  setModifiers(run, { fork: 1, velocity: 1, pierce: 1, ricochet: 1, blast: 1, recall: 1 })
  run.spawn('brute', 4096, 2720)
  await load(run)
  assert.equal(await page.locator('#time').innerText(), '0 / 35')
  await capture('hunt-ready')
  await drag('touchStart', 70, 660)
  await drag('touchMove', 70, 580)
  await screen('play')
  await page.waitForFunction(() => window.sample?.time >= 2.15)
  const atGate = await page.evaluate(() => window.sample)
  assert.ok(Math.abs(atGate.y - 2501) < 0.1, JSON.stringify(atGate))
  assert.equal(atGate.bounced, true)
  await capture('hunt-gate')
  await drag('touchEnd')
  await tap('dash')
  await page.waitForFunction((t) => window.sample?.time > t + 0.3, atGate.time)
  assert.ok(Math.abs((await page.evaluate(() => window.sample.y)) - 2501) < 0.1)
  await tap('atlas')
  await page.waitForSelector('.world-chart')
  assert.equal(await page.locator('.map-stone rect').count(), 127)
  await capture('hunt-map')
  await tap('back')
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  await screen('pause')
  const saved = Campaign.loadCampaign(
    await page.evaluate(() => JSON.parse(localStorage.getItem('speng1.save'))),
  )
  assert.ok(Math.abs(saved.player.y - 2501) < 0.1)
  assert.ok(saved.waveKills >= 1)
  console.log('Touch walk, Dash, Ricochet, atlas and checkpoint passed.', atGate)
  const duel = new Campaign(2100)
  duel.wave = 2
  duel.startWave()
  duel.rewards.claimed = 2
  duel.kills = duel.killGoal
  await load(duel)
  await drag('touchStart', 70, 660)
  await drag('touchMove', 117, 660)
  await screen('play')
  await page.waitForFunction(() => document.querySelector('#time').textContent.endsWith(' m'))
  await capture('hunt-tracker')
  await drag('touchEnd')
  await page.waitForFunction(() => document.querySelector('#time').textContent === '+15% DMG')
  await capture('hunt-close')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(350)
  await capture('hunt-landscape')
  assert.deepEqual(errors, [])
  console.log('Offscreen boss distance and close-range damage indicator passed.')
} finally {
  await browser.close()
}
