// SwiftShader provides real WebGL 2 and deterministic software detection on CI.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl as base } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.setDefaultTimeout(20000)
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (m) => {
  if (m.type() === 'error' || /Using fallback art|WebGL drawing failed/.test(m.text())) errors.push(m.text().slice(0, 180))
})
const click = (key) =>
  page
    .locator('[data-do="' + key + '"]:visible:not([inert] *)')
    .first()
    .click()
const escape = () => page.keyboard.press('Escape')

async function settings(mode) {
  await escape()
  await click('settings')
  await click('graphics-' + mode)
  assert.equal(
    await page.locator('[data-do=graphics-' + mode + ']').getAttribute('aria-pressed'),
    'true',
  )
  await escape()
  await escape()
}

async function output(renderer, height) {
  // Canvas may adapt between resolutions after a device loss or in Auto.
  await page.waitForFunction(
    ({ renderer, height }) => {
      const visible = [...document.querySelectorAll('#world canvas')].filter((c) => c.offsetWidth)
      if (visible.length !== 1 || document.body.dataset.screen !== 'play') return false
      const c = visible[0]
      const label = document.getElementById('renderer')?.textContent
      return (
        c.dataset.renderer === renderer &&
        (height ? c.height === height : [720, 540].includes(c.height)) &&
        c.width * 9 === c.height * 16 &&
        label?.includes(renderer === 'canvas' ? 'Canvas' : 'GL') &&
        label.endsWith(c.height + 'p')
      )
    },
    { renderer, height },
  )
  // A visible canvas alone is insufficient after restoration. Check the
  // framebuffer contains actual terrain and sprites instead of a clear color.
  const colors = await page.locator('#world canvas:visible').evaluate((canvas) => {
    const sample = document.createElement('canvas')
    sample.width = 64
    sample.height = 36
    const c = sample.getContext('2d')
    c.drawImage(canvas, 0, 0, 64, 36)
    return new Set(new Uint32Array(c.getImageData(0, 0, 64, 36).data.buffer)).size
  })
  assert.ok(colors > 100, renderer + ' framebuffer is blank or incomplete')
}

async function photo(width, height) {
  await page.keyboard.press('c')
  await page.waitForSelector('[data-do=capture]:visible')
  assert.equal(await page.locator('#fps').isVisible(), false)
  const download = page.waitForEvent('download')
  await click('capture')
  const stream = await (await download).createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const image = Buffer.concat(chunks)
  assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [width, height])
  assert.ok(image.length > 50000, 'Expected artwork in the downloaded photo')
  await escape()
}

try {
  // Keep Vite hot reloads from resetting the fight during the device test.
  await page.routeWebSocket(/^ws:\/\/(localhost|127\.0\.0\.1):5180\//, () => {})
  await page.goto(base)
  await click('settings')
  await click('opt-showFPS')
  await click('back')
  await click('sandbox')
  await output('canvas')
  assert.equal(await page.locator('#zoomLevel').textContent(), '75%')
  await settings('gpu')
  await output('webgl2', 1080)
  await page.waitForFunction(() => parseInt(document.querySelector('#score').textContent, 10) > 0)

  const device = await page
    .locator('#world canvas[data-renderer=webgl2]')
    .evaluateHandle((canvas) => {
      const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
      if (!ext) throw new Error('WEBGL_lose_context is required for device recovery tests')
      return ext
    })
  const kills = await page
    .locator('#score')
    .evaluate((el) => Number(el.textContent.replaceAll(',', '')))
  await device.evaluate((ext) => ext.loseContext())
  await output('canvas')
  await page.waitForFunction(
    (n) => Number(document.querySelector('#score').textContent.replaceAll(',', '')) > n,
    kills,
  )
  await device.evaluate((ext) => ext.restoreContext())
  await device.dispose()
  await output('webgl2', 1080)
  await photo(1920, 1080)

  await settings('fast')
  await output('canvas', 540)
  await photo(1280, 720)
  await output('canvas', 540)
  await settings('full')
  await output('canvas', 720)
  assert.deepEqual(errors, [])
  console.log('Passed WebGL 2 recovery, Canvas switching, and 1080p / 720p photo downloads.')
} finally {
  await browser.close()
  if (errors.length) console.error(errors.slice(0, 3))
}
