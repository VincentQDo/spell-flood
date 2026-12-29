// Exercise both phone Auto paths in Chromium. SwiftShader stands in for a
// physical GPU to test renderer selection and viewport changes.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.PREVIEW || 'http://127.0.0.1:3000/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu-compositing', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  for (const gpu of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(45000)
    await page.addInitScript((gpu) => {
      localStorage.setItem('speng1.settings', JSON.stringify({ graphics: 'auto', mute: true }))
      const prototype = WebGL2RenderingContext.prototype
      const driver = prototype.getParameter
      prototype.getParameter = function (name) {
        if (name === 37446) return gpu ? 'Phone test renderer' : 'SwiftShader'
        return driver.call(this, name)
      }
      // Artificially throttle the game to exercise both adaptation windows
      // on a host that could render an empty arena at full speed.
      const schedule = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (fn) =>
        schedule((t) => {
          if (!window.slow) return fn(t)
          schedule(fn)
        })
    }, gpu)
    const surface = async (quality, photo = false) => {
      const renderer = gpu ? 'webgl2' : 'canvas'
      await page.waitForFunction(
        ({ renderer, quality, photo }) => {
          const c = document.querySelector('#world canvas:not([hidden])')
          if (c?.dataset.renderer !== renderer) return false
          if (photo) return c.height === quality && c.width * 9 === quality * 16
          const { x, y, width, height } = c.getBoundingClientRect()
          const pixels = (quality ** 2 * 16) / 9
          return (
            x === 0 &&
            y === 0 &&
            width === innerWidth &&
            height === innerHeight &&
            Math.abs((c.width * c.height) / pixels - 1) < 0.01 &&
            Math.abs((c.width * height) / (c.height * width) - 1) < 0.01
          )
        },
        { renderer, quality, photo },
      )
      const counts = await page.locator('#world canvas:visible').evaluate((canvas) => {
        const sample = document.createElement('canvas')
        sample.width = 128
        sample.height = 72
        const ctx = sample.getContext('2d')
        ctx.drawImage(canvas, 0, 0, 128, 72)
        return [
          [0, 0],
          [64, 0],
          [0, 36],
          [64, 36],
        ].map(([x, y]) => new Set(new Uint32Array(ctx.getImageData(x, y, 64, 36).data.buffer)).size)
      })
      assert.ok(
        counts.every((n) => n > 40),
        'Missing art in a quadrant: ' + counts,
      )
      const clipped = await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement)
        const inset = (side) => parseFloat(style.getPropertyValue('--safe-' + side)) || 0
        return [...document.querySelectorAll('#hud button, #xp')]
          .filter((el) => {
            const box = el.getBoundingClientRect()
            return (
              box.width &&
              (box.left < inset('left') - 1 ||
                box.top < inset('top') - 1 ||
                box.right > innerWidth - inset('right') + 1 ||
                box.bottom > innerHeight - inset('bottom') + 1)
            )
          })
          .map((el) => el.dataset.do)
      })
      assert.deepEqual(clipped, [], 'Controls must stay inside safe areas')
    }
    const tap = (name) =>
      page
        .locator('[data-do="' + name + '"]:visible:not([inert] *)')
        .first()
        .tap()
    await page.goto(base)
    await page.addStyleTag({
      content: `
      @media (orientation:portrait) {
        :root { --safe-top: 47px; --safe-bottom: 34px; }
      }
      @media (orientation:landscape) {
        :root { --safe-left: 47px; --safe-right: 47px; --safe-bottom: 21px; }
      }
    `,
    })
    await page.evaluate(() => window.dispatchEvent(new Event('resize')))
    await tap('start')
    await page.waitForSelector('.prompt')
    await surface(720)
    await page.setViewportSize({ width: 844, height: 390 })
    await surface(720)
    await tap('skill')
    await page.evaluate(() => {
      window.slow = true
    })
    await surface(540)
    await page.setViewportSize({ width: 390, height: 844 })
    await surface(540)
    await tap('pause')
    await tap('menu')
    await tap('sandbox')
    await page.waitForSelector('#zoomLevel')
    await surface(540)
    await page.keyboard.press('c')
    await page.waitForSelector('[data-do=capture]:visible')
    await surface(gpu ? 1080 : 720, true)
    await page.keyboard.press('Escape')
    await surface(540)
    await tap('pause')
    await tap('settings')
    await tap(gpu ? 'graphics-gpu' : 'graphics-full')
    await tap('back')
    await tap('back')
    await surface(gpu ? 1080 : 720)
    await page.setViewportSize({ width: 844, height: 390 })
    await surface(gpu ? 1080 : 720)
    assert.deepEqual(errors, [])
    console.log(
      (gpu ? 'SwiftShader' : 'Canvas') +
        ' mobile Auto, edge-to-edge portrait and landscape, Sandbox, photo, resume and manual override passed.',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
