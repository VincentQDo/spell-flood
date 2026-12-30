import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { motionClips } from '../src/motionLibrary.js'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160))
  })
  const portable = process.argv.includes('--portable')
  const root = new URL(portable ? '../release/' : '../art/', import.meta.url)
  // Serve from disk in memory, with no network access. The portable viewer
  // should never request a second file, even for fonts or the previous art.
  await page.route('**/*', (r) => {
    const request = new URL(r.request().url())
    const file = new URL('.' + request.pathname, root)
    if (
      request.host !== 'art.test' ||
      !file.href.startsWith(root.href) ||
      (portable && request.pathname !== '/Afterglow.html')
    ) {
      errors.push(request.href.slice(0, 160))
      return r.abort()
    }
    return r.fulfill({ path: fileURLToPath(file) })
  })
  await page.goto('http://art.test/' + (portable ? 'Afterglow.html' : 'motion/index.html'))
  await page.waitForSelector('#film button')
  const all = await page.evaluate(() =>
    items.flatMap((i) => Object.values(i.tracks)).map((t) => t.key),
  )
  assert.deepEqual(all.sort(), Object.keys(motionClips).sort())
  await page.click('#play')
  await page.fill('#slider', '13')
  await page.click('#next')
  await page.click('#compare')
  await page.click('#ghost')
  await page.waitForFunction(() => document.querySelector('#counter').textContent.startsWith('15'))
  assert.equal(await page.locator('#legend').isVisible(), true)
  await page.waitForFunction(() => art(track, true).naturalWidth > 0)
  if (process.env.ART_SNAPSHOTS)
    await page.screenshot({ path: '/tmp/afterglow-desk.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Heroes', exact: true }).click()
  await page.selectOption('#filter', 'Briar')
  await page.getByRole('button', { name: /Run.*Briar/ }).click()
  await page.getByRole('button', { name: 'NW', exact: true }).click()
  await page.waitForFunction(
    () =>
      track.key === 'heroes/Briar/Run-NW' &&
      document.querySelectorAll('#film button').length === 32,
  )
  if (process.env.ART_SNAPSHOTS)
    await page.screenshot({ path: '/tmp/afterglow-phone.png', fullPage: true })
  await page.click('#compare')
  await page.setViewportSize({ width: 320, height: 660 })
  for (const name of [
    'Bosses',
    'Heroes',
    'Weapons',
    'Signatures',
    'Effects',
    'Particles',
    'Concepts',
  ]) {
    await page.locator('#nav').getByText(name, { exact: true }).click()
    await page.waitForTimeout(80)
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 320, name)
  }
  await page.getByRole('button', { name: 'Signatures' }).click()
  assert.equal(await page.isDisabled('#compare'), true)
  await page.click('#play')
  if (process.argv.includes('--portable')) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#sheet')])
    const buf = readFileSync(await file.path())
    assert.equal(buf.readUInt32BE(0), 0x89504e47)
    assert.ok(buf.readUInt32BE(16) > 1200)
  }
  assert.deepEqual(errors, [])
  console.log('Offline motion studio passed across all collections on desktop, 390px and 320px.')
} finally {
  await browser.close()
}
