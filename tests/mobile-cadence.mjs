// Replay the same callback schedule through Phaser, regardless of host GPU.
// These are controlled browser timestamps, not a device FPS measurement.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 430, height: 932 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    localStorage.setItem(
      'speng1.settings',
      JSON.stringify({
        graphics: 'full',
        showFPS: true,
        mute: true,
      }),
    )
    const raf = window.requestAnimationFrame.bind(window)
    let last,
      time = 0
    window.requestAnimationFrame = (callback) =>
      raf((now) => {
        if (last !== now) {
          last = now
          if (!window.replay) time = now
          else {
            const { pattern, index } = window.replay
            time += pattern[index % pattern.length]
            window.replay.index++
          }
        }
        callback(time)
      })
    window.spellFloodFrameProbe = (_, t, run, arena) => {
      if (window.replay && document.body.dataset.screen === 'play') {
        window.replay.draws++
        window.replay.mobile = arena.mobile
        window.replay.sim = t
      }
    }
  })
  const tap = (action) =>
    page
      .locator('[data-do="' + action + '"]:visible')
      .first()
      .tap()
  await page.goto(previewUrl)
  await tap('start')
  await page.waitForSelector('.prompt')
  await tap('dash')
  await page.waitForSelector('body[data-screen="play"]')
  const [irregular, limited, fast] = await page.evaluate(async () => {
    const replay = (pattern, count) =>
      new Promise((resolve) => {
        window.replay = { pattern, index: 0, draws: 0 }
        function check() {
          if (window.replay.index < count) return requestAnimationFrame(check)
          resolve({ ...window.replay })
        }
        requestAnimationFrame(check)
      })
    return [
      await replay([1000 / 120, 25], 120),
      await replay([1000 / 30], 60),
      await replay([1000 / 120], 120),
    ]
  })
  assert.equal(irregular.mobile, true)
  console.log(
    'Draws with uneven 60, steady 30 and steady 120 Hz callbacks:',
    irregular.draws,
    limited.draws,
    fast.draws,
  )
  assert.ok(irregular.draws >= 118 && irregular.draws <= 120)
  assert.equal(limited.draws, 60)
  assert.ok(fast.draws >= 59 && fast.draws <= 62)
  assert.ok(Math.abs(limited.sim - irregular.sim - 2) < 0.04)
  assert.ok(Math.abs(fast.sim - limited.sim - 1) < 0.04)
  await page.evaluate(() => {
    window.replay = null
  })
  await tap('pause')
  await tap('settings')
  await page.waitForFunction(() =>
    /Browser \d+ FPS · Combat \d+ FPS/.test(document.getElementById('browser-fps')?.textContent),
  )
  await tap('opt-showFPS')
  assert.equal(await page.locator('#browser-fps').count(), 0)
  // Verify a low reading twice. Slow startup alone should not trigger advice.
  await page.evaluate(() => {
    const pattern = [...Array(45).fill(1000 / 30), ...Array(120).fill(1000 / 60)]
    window.replay = { pattern, index: 0, draws: 0 }
  })
  await tap('opt-showFPS')
  await page.waitForFunction(() =>
    document.getElementById('browser-fps')?.textContent.startsWith('Browser '),
  )
  const reading = await page.locator('#browser-fps').textContent()
  assert.ok(parseInt(reading.split(' ')[1], 10) > 50, reading)
  assert.doesNotMatch(await page.locator('#graphics-hint').textContent(), /Low Power Mode/)
  await tap('opt-showFPS')
  // A browser ceiling should be visible even with combat paused.
  await page.evaluate(() => {
    window.replay = { pattern: [1000 / 30], index: 0, draws: 0 }
  })
  await tap('opt-showFPS')
  await page.waitForFunction(() =>
    document.getElementById('browser-fps')?.textContent.startsWith('Browser 30 FPS'),
  )
  assert.match(await page.locator('#graphics-hint').textContent(), /Low Power Mode/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
