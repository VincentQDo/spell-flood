// Check that the center of every visible menu target is tappable and inside
// the screen after a phone rotates, including taller panels on short tablets.
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
const diagnostics = []
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => diagnostics.push(String(e)))
  const tap = (key) =>
    page
      .locator('[data-do="' + key + '"]:visible:not([inert] *)')
      .first()
      .tap()
  const sizes = [
    [320, 568],
    [844, 390],
    [768, 1024],
    [568, 320],
    [390, 844],
  ]
  async function check(where) {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      const problems = await page.evaluate(async () => {
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
        const root =
          document.querySelector('#over:not([hidden]) .panel') || document.getElementById('home')
        const errors = []
        for (const btn of root.querySelectorAll('button:not([disabled]),input')) {
          const r = btn.getBoundingClientRect()
          if (!r.width || !r.height) continue
          const target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          if (
            !btn.contains(target) ||
            r.x < -1 ||
            r.y < -1 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1
          )
            errors.push([
              btn.dataset.do || btn.dataset.set,
              Math.floor(r.x),
              Math.floor(r.y),
              target?.tagName,
            ])
        }
        return errors
      })
      if (problems.length) diagnostics.push([where, width, problems])
      if (process.env.CAPTURE_DIR && (problems.length || width === 390))
        await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + where + width + '.png' })
    }
  }
  await page.goto(previewUrl)
  await page.waitForSelector('[data-do=start]')
  await check('home')
  for (const id of ['heroes', 'settings', 'guide']) {
    await tap(id)
    await check(id)
    if (id === 'settings') {
      for (const tab of ['camera', 'controls', 'soundtest', 'device']) {
        await tap(tab)
        await check(tab)
        await tap('back')
      }
    }
    if (id === 'guide') {
      for (const tab of ['tab-1', 'tab-2', 'foes', 'tab-3']) {
        await tap(tab)
        await check(tab)
      }
    }
    await tap('back')
  }
  await tap('start')
  await tap('atlas')
  await check('atlas')
  await tap('back')
  await tap('pause')
  await check('pause')
  await tap('menu')
  await check('checkpoint')
  await tap('sandbox')
  await tap('workshop')
  await check('presets')
  await tap('preset-9')
  await tap('apply')
  await tap('build')
  await check('full-build')
  await tap('mods')
  await check('editor')
  await tap('back')
  await tap('back')
  await tap('pause')
  await check('sandbox-pause')
  await tap('graph-damage')
  await check('report')
  assert.deepEqual(diagnostics, [])
  console.log('All visible controls accept taps in ' + sizes.length + ' mobile viewports.')
} finally {
  if (diagnostics.length) console.error(JSON.stringify(diagnostics))
  await browser.close()
}
