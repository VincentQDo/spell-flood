// Exercise both phone Auto paths in Chromium. SwiftShader stands in for a
// physical GPU to test renderer selection and viewport changes.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { previewUrl as base } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu-compositing', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  for (const gpu of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 430, height: 932 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
      serviceWorkers: 'block',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(45000)
    await page.addInitScript((gpu) => {
      localStorage.setItem(
        'speng1.settings',
        JSON.stringify({ graphics: 'auto', mute: true, showFPS: true }),
      )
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
    const surface = async (quality) => {
      const renderer = gpu ? 'webgl2' : 'canvas'
      await page.waitForFunction(
        ({ renderer, quality }) => {
          const c = document.querySelector('#world canvas:not([hidden])')
          if (c?.dataset.renderer !== renderer) return false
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
        { renderer, quality },
      )
      // A discarded WebGL buffer reads black after presentation. Inspect
      // the actual composited image with the DOM controls out of the way.
      const image = await page.screenshot({
        scale: 'css',
        style: '#stage, #xp { visibility: hidden !important }',
      })
      checkArt(image)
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
    function checkArt(image) {
      const { width, height, data } = PNG.sync.read(image)
      const quadrants = Array.from({ length: 4 }, () => new Set())
      for (let y = 0; y < height; y += 5)
        for (let x = 0; x < width; x += 5) {
          const quadrant = (x < width / 2 ? 0 : 1) + (y < height / 2 ? 0 : 2)
          quadrants[quadrant].add(data.readUInt32LE(4 * (y * width + x)))
        }
      const counts = quadrants.map((q) => q.size)
      assert.ok(
        counts.every((n) => n > 40),
        'Missing art in a quadrant: ' + counts,
      )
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
    await page.waitForFunction(() => Number(document.querySelector('#fps b')?.textContent) > 0)
    assert.equal(await page.locator('#zoomLevel').count(), 0)
    await surface(540)
    if (gpu) {
      const preserved = await page
        .locator('#world canvas:visible')
        .evaluate((c) => c.getContext('webgl2').getContextAttributes().preserveDrawingBuffer)
      assert.equal(preserved, false)
    }
    await page.keyboard.press('c')
    await page.waitForSelector('[data-do=capture]:visible')
    await surface(gpu ? 1080 : 720)
    const download = page.waitForEvent('download')
    await tap('capture')
    const chunks = []
    for await (const chunk of await (await download).createReadStream()) chunks.push(chunk)
    const png = Buffer.concat(chunks)
    const size = await page.locator('#world canvas:visible').evaluate((c) => [c.width, c.height])
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size)
    checkArt(png)
    await page.keyboard.press('Escape')
    await surface(540)
    await tap('pause')
    await tap('settings')
    await tap('graphics-fast')
    await page.waitForFunction(() =>
      /Browser \d+ FPS · Combat \d+ FPS/.test(document.querySelector('#browser-fps')?.textContent),
    )
    await page.evaluate(() => {
      window.slow = false
    })
    await tap('back')
    await tap('back')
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
