// Run on a desktop GPU with HEADED=1. For software-path verification, use
// SOFTWARE=1. PREVIEW can also point to the portable build on a local server.
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'
import assert from 'node:assert/strict'
const { HEADED, CHROMIUM, GRAPHICS = 'gpu', SOFTWARE, SCREENSHOT } = process.env
const browser = await chromium.launch({
  headless: !HEADED,
  executablePath: CHROMIUM || '/usr/bin/chromium',
  args: SOFTWARE ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [],
})
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140))
  })
  await page.addInitScript((mode) => {
    window.spellFloodFrameProbe = (visible, time) => {
      window.crowdSample = { visible, time }
    }
    localStorage.setItem(
      'speng1.settings',
      JSON.stringify({ graphics: mode, reduced: false, showFPS: true, zoomIndex: 0 }),
    )
  }, GRAPHICS)
  await page.goto(previewUrl)
  const control = (action) =>
    page.locator('[data-do="' + action + '"]:visible:not([inert] *)').first()
  await control('sandbox').click()
  await control('workshop').click()
  await control('preset-9').click()
  await control('threat-cataclysm').click()
  for (const setting of ['immortal', 'crowd']) {
    const toggle = control(setting)
    if ((await toggle.getAttribute('aria-pressed')) === 'false') await toggle.click()
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  }
  await control('apply').click()
  await page.waitForFunction(
    () =>
      document.querySelector('#zoomLevel')?.textContent === '38%' &&
      Number(document.querySelector('#visibleFoes')?.textContent.replace(/\D/g, '')) >= 2000,
  )
  assert.equal(await page.locator('#waveName').textContent(), 'All 34 max')
  const renderer = await page.locator('#renderer').textContent()
  if (GRAPHICS === 'gpu') {
    assert.match(renderer, /1080p/)
    assert.deepEqual(
      await page.locator('#world canvas:visible').evaluate((c) => [c.width, c.height]),
      [1920, 1080],
    )
  }

  // Track the rendered count before HUD throttling. Measure frame intervals
  // independently of the simulation clock, which is capped during long stalls.
  await page.waitForTimeout(1200)
  await page.keyboard.down('d')
  const measurement = page.evaluate(
    () =>
      new Promise((resolve) => {
        const foes = document.getElementById('visibleFoes')
        const fps = document.querySelector('#fps b')
        const visible = []
        const intervals = []
        const hud = []
        let fastAndFull = 0
        let dipStart
        let longestDipMs = 0
        const simulatedStart = window.crowdSample.time
        let start, previous
        function frame() {
          const now = performance.now()
          start ??= now
          const sample = window.crowdSample
          if (previous !== undefined) {
            intervals.push(now - previous)
            if (sample.visible >= 2000 && now - previous <= 1000 / 60) fastAndFull++
          }
          previous = now
          visible.push(sample.visible)
          hud.push(Number(foes.textContent.replace(/\D/g, '')))
          if (sample.visible < 2000) {
            dipStart ??= now
            longestDipMs = Math.max(longestDipMs, now - dipStart)
          } else dipStart = undefined
          if (now - start < 6000) return requestAnimationFrame(frame)
          intervals.sort((a, b) => a - b)
          const percentile = (p) => +intervals[Math.floor(intervals.length * p)].toFixed(2)
          resolve({
            hudFPS: Number(fps.textContent) || null,
            browserFPS: +((1000 * intervals.length) / (now - start)).toFixed(1),
            frames: intervals.length,
            percentAt2KAnd60: +((fastAndFull * 100) / intervals.length).toFixed(1),
            medianMs: percentile(0.5),
            p95Ms: percentile(0.95),
            p99Ms: percentile(0.99),
            over33Ms: intervals.filter((t) => t > 1000 / 30).length,
            simulatedSeconds: +(sample.time - simulatedStart).toFixed(2),
            longestDipMs: Math.round(longestDipMs),
            hudMinimum: Math.min(...hud),
            minInView: Math.min(...visible),
            averageInView: Math.round(visible.reduce((a, b) => a + b, 0) / visible.length),
            peakInView: Math.max(...visible),
            percentAt2K: +(
              (100 * visible.filter((n) => n >= 2000).length) /
              visible.length
            ).toFixed(1),
          })
        }
        requestAnimationFrame(frame)
      }),
  )
  await page.keyboard.press('Enter')
  await page.waitForTimeout(850)
  await page.keyboard.press('z')
  await page.waitForTimeout(950)
  await page.keyboard.press('Space')
  await page.keyboard.up('d')
  await page.keyboard.down('s')
  const stats = await measurement
  await page.keyboard.up('s')
  console.log('Sandbox · 2K crowd · Cataclysm · All 34 max · 38% zoom', {
    renderer,
    softwareRequested: !!SOFTWARE,
    ...stats,
  })
  if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT })
  assert.ok(stats.browserFPS > 0)
  assert.ok(stats.peakInView >= 2000)
  assert.ok(stats.minInView >= 0 && stats.peakInView <= 3400)
  assert.ok(stats.simulatedSeconds > 0)
  if (stats.percentAt2KAnd60 < 90 || stats.browserFPS < 60)
    console.warn('Legion review target missed. Check frame times and visible recovery.')
  assert.equal(await page.locator('body').getAttribute('data-screen'), 'play')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
