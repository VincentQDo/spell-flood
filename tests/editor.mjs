// npm run test:editor · use CHROMIUM to select a system browser.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import defaults from '../src/bossSizes.json' with { type: 'json' }
import { startEditor } from '../server/editor.mjs'

const server = await startEditor(0)
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const errors = []
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: 'reduce',
  })
  page.context().on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.setDefaultTimeout(15000)
  await page.goto(base + '/admin')
  const ready = () => page.locator('#loading').waitFor({ state: 'hidden' })
  const value = (id) => page.locator('#' + id).innerText()
  const tap = (id) => page.locator('#' + id).click()
  await ready()
  await page.evaluate(() => document.fonts.ready)
  const capture = async (name) => {
    if (process.env.CAPTURE_DIR)
      await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png', fullPage: true })
  }
  await capture('boss-editor')
  assert.equal(await value('animate'), 'Play')
  await tap('prev')
  assert.equal(await page.inputValue('#frame'), '28')
  await tap('next')
  assert.equal(await page.inputValue('#frame'), '1')
  for (const type of ['knight', 'king']) {
    await page.selectOption('#type', type)
    for (const clip of [
      'arrival',
      'windup',
      'primary',
      'secondary',
      'change',
      'recovery',
      'movement',
    ]) {
      await page.selectOption('#pose', clip)
      await tap('next')
      await ready()
      assert.equal(await page.inputValue('#frame'), '2')
    }
    for (const map of ['0', '1', '2', '3', '4']) {
      await page.selectOption('#map', map)
      await tap('shoot')
      await page.getByText('Hit', { exact: true }).waitFor()
    }
    await tap('flip')
    await tap('shoot')
    await page.getByText('Hit', { exact: true }).waitFor()
    await tap('flip')
  }
  await tap('place')
  await tap('world')
  const sky = page.locator('#mapView')
  const box = await sky.boundingBox()
  await sky.click({ position: { x: box.width * 0.25, y: box.height * 0.3 } })
  await page.getByText('Miss', { exact: true }).waitFor()
  await tap('close')
  await page.locator('[data-size="150"]').click()
  await tap('shoot')
  await page.getByText('Hit', { exact: true }).waitFor()
  await capture('king-hit')
  const frame = await page.inputValue('#frame')
  const area = await value('area')
  await page.reload()
  await ready()
  await page.selectOption('#type', 'king')
  await page.locator('#frame').evaluate((el, value) => {
    el.value = value
    el.dispatchEvent(new Event('input'))
  }, frame)
  await page.waitForFunction((area) => document.querySelector('#area').textContent === area, area)
  assert.equal(await page.inputValue('#size'), '150')
  const file = page.waitForEvent('download')
  await tap('export')
  const download = await file
  assert.equal(download.suggestedFilename(), 'bossSizes.json')
  assert.deepEqual(JSON.parse(await readFile(await download.path(), 'utf8')), {
    knight: defaults.knight,
    king: 150,
  })
  const popup = page.waitForEvent('popup')
  await tap('fight')
  const fight = await popup
  await fight.locator('body[data-screen="play"]').waitFor({ state: 'attached' })
  await fight.getByText('The Ash King', { exact: true }).first().waitFor()
  assert.equal(
    await fight.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
    0,
  )
  await fight.close()
  await tap('reset')
  assert.equal(await page.inputValue('#size'), String(defaults.king))
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 820 })
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      'Layout overflows at ' + width,
    )
  }
  assert.deepEqual(errors, [])
  console.log(
    'Boss editor · 2 bosses, 7 poses, 5 maps, hits, miss, export, reset and local fight passed',
  )
} finally {
  await browser.close()
  server.close()
}
