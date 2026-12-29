// Record real draw calls with controlled RAF timestamps. This exercises the
// whole input -> Phaser -> simulation -> camera -> Canvas path without hooks
// in the game and without depending on the host's physical refresh rate.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.PREVIEW || 'http://127.0.0.1:3000/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    localStorage.setItem('speng1.settings', JSON.stringify({ graphics: 'full', mute: true }))
    const raf = window.requestAnimationFrame.bind(window)
    const frames = (window.samples = [])
    let previous,
      time,
      i = 0
    window.requestAnimationFrame = (callback) =>
      raf((now) => {
        if (previous !== now) {
          time = window.record ? time + [16, 17, 17, 14, 19, 17][i++ % 6] : now
          previous = now
        }
        callback(time)
      })
    const draw = CanvasRenderingContext2D.prototype.drawImage
    let scroll
    CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
      if (window.record && args.length === 8 && this.canvas.closest('#world')) {
        if (img.width === 2048 && img.height === 1536) scroll = args[0] * 4
        if (img.width === 384 && img.height === 48 && args[6] === 96 && scroll !== undefined) {
          const { x } = this.getTransform().transformPoint({ x: args[4] + 48, y: args[5] + 48 })
          frames.push({ time, x, world: scroll + x / 0.75 })
          scroll = undefined
        }
      }
      return draw.apply(this, arguments)
    }
  })
  await page.goto(base)
  await page.locator('[data-do="start"]').tap()
  await page.waitForSelector('.prompt')
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, x, other) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x
        ? [{ x, y: 500, id: 0 }, other && { x: other, y: 500, id: 1 }].filter(Boolean)
        : [],
    })
  await touch('touchStart', 100)
  const stick = page.locator('#stick')
  const direction = () => stick.evaluate((el) => el.firstChild.style.transform)
  const resting = await direction()
  await touch('touchMove', 102)
  assert.equal(await direction(), resting)
  await touch('touchMove', 180)
  const moving = await direction()
  assert.notEqual(moving, resting)
  await page.evaluate(() => {
    window.record = true
  })
  await page.waitForFunction(() => window.samples.length >= 120)
  const frames = await page.evaluate(() => window.samples.slice(60, 120))
  // The phone's address bar moving or a pinch must not interrupt a drag.
  await page.setViewportSize({ width: 390, height: 836 })
  await touch('touchStart', 180, 325)
  await touch('touchMove', 180, 267)
  await page.waitForFunction(() => document.querySelector('#zoomLevel').innerText !== '75%')
  assert.ok(await stick.isVisible())
  assert.equal(await direction(), moving)
  await touch('touchEnd')
  assert.ok(await stick.isHidden())
  assert.deepEqual(errors, [])
  const screen = frames.map((f) => f.x)
  const drift = Math.max(...screen) - Math.min(...screen)
  const deltas = frames.slice(1).map((frame, i) => ({
    dx: frame.world - frames[i].world,
    dt: frame.time - frames[i].time,
  }))
  console.log({
    frames: frames.length,
    screenRange: drift,
    stalled: deltas.filter(({ dx }) => dx < 0.01).length,
    longestInterval: Math.max(...deltas.map((d) => d.dt)),
    minStep: Math.min(...deltas.map((d) => d.dx)),
    maxStep: Math.max(...deltas.map((d) => d.dx)),
  })
  assert.ok(drift < 0.01, 'hero wobbled in screen space during constant movement')
  for (const { dx, dt } of deltas) {
    assert.ok(dt <= 19 && dt >= 14, 'skipped or repeated a frame')
    assert.ok(Math.abs(dx - (355 * dt) / 1000) < 0.001, 'movement lost sync with time')
  }
} finally {
  await browser.close()
}
