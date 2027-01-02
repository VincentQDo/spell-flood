// Use the shipping UI and both existing save slots. Run against npm start.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'
import { Campaign } from '../src/campaign.js'
import { snapshot } from '../src/saves.js'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const page = await browser.newPage({
  viewport: { width: 430, height: 932 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
})
page.setDefaultTimeout(45000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const action = (key) => page.locator('[data-do="' + key + '"]:visible:not([inert] *)').first()
const tap = (key) => action(key).tap()
const screen = (key) =>
  page.waitForSelector('body[data-screen="' + key + '"]', { state: 'attached' })
const saves = () =>
  page.evaluate(() =>
    ['save', 'sandbox', 'profile'].map((key) => localStorage.getItem('speng1.' + key)),
  )
const capture = async (name) => {
  if (process.env.CAPTURE_DIR)
    await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png' })
}
async function checkSizes(name, ids) {
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [932, 430],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(150)
    await capture(name + '-' + width)
    for (const id of ids) {
      const box = await action(id).boundingBox()
      assert.ok(
        box &&
          box.width >= 43.95 &&
          box.height >= 43.95 &&
          box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= width + 0.5 &&
          box.y + box.height <= height + 0.5,
        JSON.stringify({ name, id, box, width, height }),
      )
    }
  }
}
try {
  await page.goto(previewUrl)
  await page.evaluate(
    (save) => {
      localStorage.setItem('speng1.save', JSON.stringify(save))
      localStorage.setItem(
        'speng1.settings',
        JSON.stringify({ graphics: 'fast', reduced: true, mute: true, showFPS: true }),
      )
    },
    snapshot(new Campaign(42)),
  )
  await page.reload()
  await tap('sandbox')
  await screen('play')
  await tap('bosses')
  await screen('bosses')
  const before = await saves()
  assert.ok(before[0] && before[1])
  await checkSizes('choose', [
    'duelbuild-clear',
    'duelbuild-current',
    'duel-knight',
    'duel-king',
    'rewards',
    'back',
  ])
  await tap('duelbuild-current')
  await tap('duel-king')
  await screen('play')
  assert.equal(await page.locator('#bossName').innerText(), 'The Ash King')
  assert.match(await page.locator('#xpMods').innerText(), /4 Mods/i)
  await tap('pause')
  await tap('menu')
  assert.deepEqual(await saves(), before)
  await tap('sandbox')
  await screen('resume')
  await checkSizes('resume', ['bosses', 'back', 'replace', 'continue-sandbox'])
  await tap('bosses')
  await tap('duel-knight')
  await screen('play')
  assert.equal(await page.locator('#bossName').innerText(), 'Oathbreaker')
  assert.match(await page.locator('#xpMods').innerText(), /1 Mod/i)
  await tap('pace')
  await checkSizes('fight', ['bosses'])
  await tap('pace')
  await screen('sandboxend')
  await checkSizes('won', ['duel-knight', 'duel-king', 'rewards', 'workshop', 'menu'])
  await tap('duel-king')
  await screen('play')
  await tap('bosses')
  await tap('duel-knight')
  await screen('play')
  assert.equal(await page.locator('#bossName').innerText(), 'Oathbreaker')
  await tap('bosses')
  await tap('rewards')
  await page.waitForURL('**/rewards.html')
  await page.getByText('Back to game').click()
  await page.waitForURL(previewUrl)
  assert.deepEqual(await saves(), before)
  for (const [id, name] of [
    ['knight', 'Oathbreaker'],
    ['king', 'The Ash King'],
  ]) {
    await page.goto(new URL('?boss=' + id, previewUrl).href)
    await screen('play')
    assert.equal(page.url(), previewUrl)
    assert.equal(await page.locator('#bossName').innerText(), name)
    assert.equal(await page.locator('#waveName').innerText(), 'Practice')
    await capture('link-' + id)
    await page.reload()
    await action('sandbox').waitFor()
    assert.deepEqual(await saves(), before)
  }
  await page.goto(new URL('?boss=invalid', previewUrl).href)
  await action('sandbox').waitFor()
  assert.deepEqual(await saves(), before)
  assert.deepEqual(errors, [])
  console.log(
    'Boss practice, replay, both links, touch targets, rewards and save isolation passed.',
  )
} finally {
  await browser.close()
}
