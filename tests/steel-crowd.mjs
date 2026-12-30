// Measure the unmodified production build, including HUD, audio and local saves.
// PREVIEW=http://127.0.0.1:4927/ node tests/steel-crowd.mjs
// HERO=hero PRESET=8 uses Phantom Tide for a 2.6/2.7 control. Optional SAMPLES=100,200,500.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'

const hero = process.env.HERO || 'tempest'
const preset = process.env.PRESET || '9'
const seconds = Number(process.env.SAMPLE_SECONDS || 8)
const amounts = (process.env.SAMPLES || '100,200,500').split(',').map(Number)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  serviceWorkers: 'block',
})
page.setDefaultTimeout(60000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const tap = (id) => page.locator(`[data-do="${id}"]:visible:not([inert] *)`).first().tap()
try {
  await page.addInitScript(() => {
    localStorage.setItem(
      'speng1.settings',
      JSON.stringify({
        graphics: 'auto',
        showFPS: true,
        zoomIndex: 0,
        music: 50,
        sfx: 60,
        mute: false,
      }),
    )
    const begin = AudioBufferSourceNode.prototype.start
    window.starts = 0
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.starts++
      window.soundState = this.context.state
      return begin.apply(this, args)
    }
    window.writes = []
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      const now = performance.now()
      const result = set.call(this, k, v)
      if (k === 'speng1.sandbox') window.writes.push([v.length, performance.now() - now])
      return result
    }
  })
  await page.goto(previewUrl)
  await tap('sandbox')
  for (const count of amounts) {
    for (const id of [
      'workshop',
      'castas-' + hero,
      'preset-' + preset,
      'population-' + count,
      'apply',
    ])
      await tap(id)
    await page.waitForSelector('body[data-screen=play]')
    await page.waitForTimeout(2100)
    await page.keyboard.down('d')
    const results = page.evaluate(
      (seconds) =>
        new Promise((resolve) => {
          const text = (id) => document.querySelector(id)?.textContent
          const build = text('#waveName')
          const renderer = document.querySelector('#renderer')?.title
          const zoom = text('#zoomLevel')
          const audio = window.starts
          const start = performance.now(),
            frames = [],
            visible = [],
            shots = []
          window.writes = []
          let previous
          function frame() {
            const now = performance.now()
            if (previous) frames.push(now - previous)
            previous = now
            visible.push(Number(text('#visibleFoes')?.replace(/\D/g, '')) || 0)
            shots.push(parseInt(text('#shotCount')) || 0)
            if (now - start < seconds * 1000 && document.body.dataset.screen === 'play')
              return requestAnimationFrame(frame)
            const round = (n) => Math.round(n * 10) / 10
            const avg = (list) => round(list.reduce((sum, n) => sum + n, 0) / list.length)
            frames.sort((a, b) => a - b)
            resolve({
              build,
              renderer,
              zoom,
              frames: frames.length,
              visible: avg(visible),
              peak: Math.max(...visible),
              shots: avg(shots),
              fps: round((frames.length * 1000) / (now - start)),
              p95ms: round(frames[Math.floor(frames.length * 0.95)]),
              audio: window.soundState,
              cues: window.starts - audio,
              writes: window.writes.length,
              chars: Math.max(0, ...window.writes.map((w) => w[0])),
            })
          }
          requestAnimationFrame(frame)
        }),
      seconds,
    )
    await page.waitForTimeout(1450)
    await page.keyboard.press('Space')
    await page.keyboard.up('d')
    await page.keyboard.down('s')
    await page.waitForTimeout(1600)
    await page.keyboard.press('Enter')
    await page.keyboard.up('s')
    await page.keyboard.down('a')
    await page.waitForTimeout(1600)
    await page.keyboard.press('e')
    await page.keyboard.up('a')
    const sample = await results
    console.log(JSON.stringify({ hero, count, ...sample }))
    assert.ok(sample.frames > 0 && sample.visible > 0 && sample.cues > 0)
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
