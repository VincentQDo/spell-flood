// Point PREVIEW to rewards.html. Each run uses a fresh browser profile.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const { PREVIEW, CAPTURE_DIR, CHROMIUM } = process.env
assert.ok(PREVIEW, 'Set PREVIEW to the reward study URL')
const browser = await chromium.launch({ executablePath: CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  page.setDefaultTimeout(10000)
  await page.addInitScript(() => {
    if (!sessionStorage.study) {
      sessionStorage.study = 'isolated'
      localStorage.setItem('speng1.save', 'untouched')
    }
  })
  const storage = () => page.evaluate(() => [{ ...localStorage }, { ...sessionStorage }])
  const unchanged = [{ 'speng1.save': 'untouched' }, { study: 'isolated' }]
  const action = (key, id) =>
    page.locator(`[data-action="${key}"]${id === undefined ? '' : `[data-id="${id}"]`}`)
  const tap = (key, id) => action(key, id).tap()
  const text = (selector) => page.locator(selector).textContent()
  const demo = page.locator('#study canvas')
  const still = () => demo.evaluate((c) => c.toDataURL())
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [932, 430],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto(PREVIEW)
    await action('take').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const fits = await page.locator('nav a, nav button').evaluateAll((elements) =>
      elements.every((e) => {
        const { left, right, width, height } = e.getBoundingClientRect()
        return left >= 0 && right <= innerWidth && width >= 44 && height >= 44
      }),
    )
    assert.ok(fits, 'Controls should be large enough to tap and within the viewport')
    for (const wave of [3, 12]) {
      const capture = async (name) => {
        if (CAPTURE_DIR)
          await page.screenshot({ path: `${CAPTURE_DIR}/wave-${wave}-${width}-${name}.png` })
      }
      await tap('wave', wave)
      assert.match(await text('.paid'), /\+1,000 pts · \+1 reroll/)
      assert.match(await text('.paid'), wave === 3 ? /\+8%/ : /\+32%/)
      await tap('compare')
      assert.equal(await page.locator('#reference .prize[aria-disabled=true]').count(), 3)
      await capture('current')
      await page.locator('#reference [data-do=gallery]').tap()
      await page.locator('#reference .gallery-desc').waitFor()
      await tap('close')
      const ids = wave === 3 ? ['gate', 'comet'] : ['path', 'crown', 'comet']
      assert.equal(await action('preview').count(), ids.length)
      for (const id of ids) {
        await tap('preview', id)
        const selected = action('preview', id)
        assert.equal(await selected.getAttribute('aria-pressed'), 'true')
        assert.ok((await demo.getAttribute('aria-label')).includes(await text('.power h3')))
        await capture(id)
      }
      const gain = wave === 3 ? /20\.3 power/ : /20\.3 → 27\.3 power/
      for (const control of [demo, action('take')])
        assert.match(await control.getAttribute('aria-label'), gain)
      if (wave === 12)
        assert.deepEqual(await page.locator('.gain b').allTextContents(), ['20.3', '27.3'])
      await tap('details')
      assert.match(await text('.details'), wave === 3 ? /20\.3 power/ : /20\.3→27\.3 power/)
      await tap('details')
      await tap('take')
      assert.equal(await action('route').count(), 2)
      if (wave === 12) {
        const before = await action('blessing').textContent()
        await tap('blessing')
        await tap('equip', 1)
        assert.notEqual(await action('blessing').textContent(), before)
      }
      await capture('route')
      const owned = wave === 3 ? /20\.3 power/ : /27\.3 power/
      await tap('build')
      assert.match(await text('.study-panel .routes'), owned)
      assert.doesNotMatch(await text('.study-panel .routes'), /→/)
      await tap('routeBack')
      await tap('route', 'corruption')
      assert.match(await text('#study h2'), /Corruption selected/)
      assert.match(await demo.getAttribute('aria-label'), owned)
      await tap('victory')
      assert.match(await text('.study-panel .routes'), owned)
      assert.doesNotMatch(await text('.study-panel .routes'), /→/)
      assert.deepEqual(await storage(), unchanged)
    }
    await page.reload()
    await action('take').waitFor()
    assert.equal(await action('wave', 3).getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await storage(), unchanged)
  }
  await page.waitForLoadState('networkidle')
  const frozen = await still()
  await page.waitForTimeout(160)
  assert.equal(await still(), frozen, 'Reduced motion should show a still')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForFunction(
    (frame) => document.querySelector('#study canvas').toDataURL() !== frame,
    frozen,
  )
  await page.getByRole('link', { name: 'Back to game' }).tap()
  await page.waitForURL(new URL('./', PREVIEW).href)
  assert.equal(await page.title(), 'Spell Flood')
  assert.deepEqual(errors, [])
  console.log(
    'Reward study passed both waves, mobile orientations, storage isolation and motion checks.',
  )
} finally {
  await browser.close()
}
