// Exercise the actual browser game including input, UI, audio and map.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const origin = process.env.PREVIEW || 'http://127.0.0.1:3000/'
const seconds = Number(process.env.SECONDS_PER_RUN || 6)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
const incidents = []
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('pageerror', (err) => incidents.push(err.message))
const click = (a) =>
  page
    .locator('[data-do="' + a + '"]:visible:not([inert] *)')
    .first()
    .click()
const wait = (ms) => page.waitForTimeout(ms)
const results = []
async function sample(threat, preset, scale) {
  await click('workshop')
  await click('threat-' + threat)
  await click('preset-' + preset)
  const immortal = page.locator('[data-do=immortal]')
  if ((await immortal.getAttribute('aria-pressed')) === 'false') await immortal.click()
  await click('apply')
  // Start a fresh fight even if the threat did not change.
  await page.keyboard.press('r')
  // The zoom preference persists across Sandbox restarts.
  await page.waitForFunction(() =>
    ['38%', '50%'].includes(document.querySelector('#zoomLevel')?.textContent),
  )
  const current = await page.locator('#zoomLevel').textContent()
  if (current !== scale) await page.keyboard.press(scale === '38%' ? 'Minus' : 'Equal')
  await page.waitForFunction(
    (label) => document.getElementById('zoomLevel')?.textContent === label,
    scale,
  )
  await page.keyboard.down('d')
  await wait(800)
  const measurement = page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        const readings = [],
          ms = []
        const counter = document.getElementById('visibleFoes')
        let start = null,
          prev,
          prevVsync,
          missed = 0
        function frame(stamp) {
          // Chromium headless exposes a 60 Hz display. Count missed refresh
          // opportunities separately from variation in callback start time.
          if (prevVsync !== undefined)
            missed += Math.max(0, Math.round(((stamp - prevVsync) * 60) / 1000) - 1)
          prevVsync = stamp
          const t = performance.now()
          if (start === null) start = t
          if (prev) ms.push(t - prev)
          prev = t
          readings.push(Number(counter.textContent.replaceAll(',', '')))
          if (t - start < duration) return requestAnimationFrame(frame)
          ms.sort((a, b) => a - b)
          resolve({
            fps: +((1000 * ms.length) / (t - start)).toFixed(1),
            frames: ms.length,
            missed,
            over33Ms: ms.filter((v) => v > 1000 / 30).length,
            medianMs: +ms[ms.length >> 1].toFixed(2),
            p95Ms: +ms[Math.floor(ms.length * 0.95)].toFixed(2),
            averageInView: Math.round(readings.reduce((a, b) => a + b, 0) / readings.length),
            peakInView: Math.max(...readings),
          })
        }
        requestAnimationFrame(frame)
      }),
    seconds * 1000,
  )
  await wait(170)
  await page.keyboard.press('Enter')
  await wait(950)
  await page.keyboard.press('z')
  await wait(650)
  await page.keyboard.down('s')
  await page.keyboard.press('Space')
  await wait(1700)
  await page.keyboard.up('d')
  await page.keyboard.press('Space')
  if (seconds > 9) {
    await wait(3400)
    await page.keyboard.up('s')
    await page.keyboard.down('a')
    await wait(1300)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await page.keyboard.press('z')
  }
  if (seconds > 14) {
    await wait(2200)
    await page.keyboard.down('w')
    await page.keyboard.press('Space')
    await wait(2400)
    await page.keyboard.up('a')
    await page.keyboard.press('z')
  }
  const stats = await measurement
  await page.keyboard.up('a')
  await page.keyboard.up('w')
  await page.keyboard.up('s')
  assert.ok(stats.averageInView > 100)
  assert.ok(stats.peakInView > 1000)
  assert.deepEqual(incidents, [])
  const build = await page.locator('#waveName').innerText()
  results.push({ threat, build, scale, ...stats })
  console.log(results.at(-1))
}
try {
  await page.addInitScript(() => {
    localStorage.setItem('speng1.settings', JSON.stringify({ zoomIndex: 1 }))
  })
  await page.goto(origin)
  if (process.env.GRAPHICS) {
    await click('settings')
    await click('graphics-' + process.env.GRAPHICS)
    await click('back')
  }
  await click('sandbox')
  await page.waitForSelector('#visibleFoes')
  if (!process.env.ONLY_LIGHTSTORM) await sample('onslaught', 6, '50%')
  await sample('cataclysm', 8, '38%')
  if (!process.env.ONLY_LIGHTSTORM) await sample('cataclysm', 7, '50%')
  console.table(results)
} finally {
  await browser.close()
}
