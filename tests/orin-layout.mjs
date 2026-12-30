// Check touch targets in physical CSS pixels, including after rotating a draft.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(60000)
  const tap = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible:not([inert] *)')
      .first()
      .tap()

  async function verify(name) {
    const panel = page.locator('body[data-screen="' + name + '"] .draft-panel')
    await panel.waitFor()
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      })
      const controls = await panel.locator('button:visible').evaluateAll((buttons) =>
        buttons.map((button) => {
          const { x, y, right, bottom, width, height } = button.getBoundingClientRect()
          return { id: button.dataset.do, x, y, right, bottom, width, height }
        }),
      )
      assert.equal(controls.length, name === 'orin' ? 7 : 8)
      for (const button of controls) {
        const label = JSON.stringify({ name, width, height, button })
        assert.ok(
          button.x >= 0 && button.y >= 0 && button.right <= width && button.bottom <= height,
          label,
        )
        assert.ok(button.width >= 43.99 && button.height >= 43.99, label)
      }
      const overflow = await panel
        .locator('.pact-list,.mythic-grid')
        .evaluate((el) => el.scrollHeight - el.clientHeight)
      assert.ok(overflow <= 1, name + ' cards clipped at ' + width)
      if (process.env.CAPTURE_DIR)
        await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + width + '.png' })
    }
    console.log(name + ' targets passed on 320, 390 and 844px screens')
  }
  await page.goto(previewUrl)
  await tap('orin')
  await verify('orin')
  await tap('pact-retinue')
  await tap('savepacts')
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem('speng1.armory')).pacts),
    ['retinue'],
  )
  await tap('sandbox')
  await tap('workshop')
  await tap('mythics')
  await verify('mythics')
  await tap('mythic-comet')
  assert.equal(await page.locator('[data-do="mythic-comet"]').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
