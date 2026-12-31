// A real browser, public UI and synthetic checkpoints from the shipping save API.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'
import { Campaign } from '../src/campaign.js'
import { advance, learn, xpCost, chooseEvolution } from '../src/progression.js'
import { loadProfile, updateProfile } from '../src/profile.js'
import { snapshot } from '../src/saves.js'
import { validateProfile } from '../src/profileSave.js'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const context = await browser.newContext({
  viewport: { width: 320, height: 568 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
page.setDefaultTimeout(18000)
const button = (k) => page.locator('[data-do="' + k + '"]:visible:not([inert] *)').first()
const tap = (k) => button(k).tap()
const screen = (name) =>
  page.waitForSelector('body[data-screen="' + name + '"]', { state: 'attached' })
const get = (k) => page.evaluate((k) => localStorage.getItem('speng1.' + k), k)
const put = (k, v) =>
  page.evaluate(([k, v]) => localStorage.setItem('speng1.' + k, JSON.stringify(v)), [k, v])
const snap = async (name) => {
  if (process.env.CAPTURE_DIR)
    await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png' })
}
const sizes = [
  [320, 568],
  [390, 844],
  [568, 320],
  [844, 390],
  [768, 1024],
  [1280, 720],
]
async function fit(name) {
  await screen(name)
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(170)
    const bounds = await page.locator('#over .panel').evaluate((panel) => {
      const box = panel.getBoundingClientRect()
      return {
        x: box.x,
        y: box.y,
        right: box.right,
        bottom: box.bottom,
        overflow: panel.scrollHeight - panel.clientHeight,
        small: [...panel.querySelectorAll('button')]
          .filter((b) => b.offsetWidth && b.getBoundingClientRect().height < 43.95)
          .map((b) => [b.dataset.do, b.getBoundingClientRect().height]),
      }
    })
    await snap(name + '-' + width)
    assert.ok(
      bounds.x >= -0.5 &&
        bounds.y >= -0.5 &&
        bounds.right <= width + 0.5 &&
        bounds.bottom <= height + 0.5 &&
        bounds.overflow <= 2,
      JSON.stringify({ name, width, bounds }),
    )
    assert.deepEqual(bounds.small, [], name + ' ' + width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
}
function build(seed) {
  const run = new Campaign(seed)
  run.pacts = ['drought', 'iron']
  for (let i = 1; i < 10; i++) {
    run.xp = xpCost(i)
    advance(run)
    learn(run, run.offer.choices[0])
  }
  return run
}
try {
  const profile = loadProfile(null)
  for (let i = 1; i <= 11; i++) {
    const run = build(770 + i)
    chooseEvolution(run, 'voidbinder')
    run.log.bounty = true
    run.log.reactions.steam = 49
    run.log.hit(1, 31, { hp: 5 })
    run.elapsed = 11
    run.status = 'dead'
    run.lastHit = { source: 'brute', attack: 'charge' }
    updateProfile(run, profile, {}, {})
  }
  assert.equal(profile.history.length, 10)
  validateProfile(profile)
  await page.goto(previewUrl)
  await put('profile', profile)
  await put('settings', { graphics: 'fast', mute: true, reduced: true })
  await page.reload()
  await tap('orin')
  await tap('looks')
  await fit('looks')
  await tap('look-celestial')
  await tap('look-bronze')
  await tap('back')
  assert.equal(JSON.parse(await get('profile')).looks.bronze, false)
  await tap('looks')
  await tap('look-bronze')
  await tap('look-crown')
  await tap('equiplook')
  assert.equal(JSON.parse(await get('profile')).looks.bronze, true)
  assert.equal(JSON.parse(await get('profile')).looks.crown, false)
  await tap('back')
  await tap('sandbox')
  await screen('play')
  await tap('pause')
  await tap('menu')
  await put('save', snapshot(build(894)))
  await page.reload()
  await tap('start')
  await screen('evolution')
  await tap('pause')
  await tap('back')
  await screen('evolution')
  await page.reload()
  await tap('start')
  await screen('evolution')
  await page.locator('[data-evolution=stormweaver]').tap()
  await tap('evolve-stormweaver')
  await screen('play')
  await tap('pause')
  await tap('menu')
  const saved = await get('save'),
    sandbox = await get('sandbox'),
    before = await get('profile')
  assert.ok(saved && sandbox)
  assert.equal(JSON.parse(saved).spellbook.gear.evolution, 'stormweaver')
  await tap('guide')
  await tap('tab-3')
  await tap('filter-iron')
  await tap('filter-drought')
  await fit('guide')
  await tap('collection')
  await fit('collection')
  await tap('unseen')
  await tap('back')
  await tap('history')
  await fit('history')
  await tap('past-0')
  await fit('combat')
  assert.match(await page.innerText('#over'), /Ironhorn/)
  await tap('graph-kills')
  await tap('retryrow')
  await screen('retryrow')
  await tap('back')
  assert.equal(await get('save'), saved)
  await tap('practice')
  await tap('trybuild')
  await screen('play')
  assert.equal(await page.innerText('#waveName'), 'Practice')
  await tap('workshop')
  await tap('paths')
  await page.locator('[data-evolution=frostkeeper]').tap()
  await tap('path-frostkeeper')
  await tap('apply')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await screen('pause')
  await tap('again')
  await screen('play')
  await tap('pause')
  await tap('endpractice')
  await screen('history')
  assert.equal(await get('sandbox'), sandbox)
  assert.equal(await get('save'), saved)
  assert.equal(await get('profile'), before)
  await tap('past-0')
  await tap('retryrow')
  await tap('replay')
  await screen('ready')
  const fresh = JSON.parse(await get('save'))
  assert.equal(fresh.seed, 781)
  assert.equal(fresh.wave, 1)
  assert.deepEqual(fresh.pacts.sort(), ['drought', 'iron'])
  assert.equal(fresh.spellbook.level, 1)
  assert.equal(fresh.spellbook.mods.fork, 1)
  assert.equal(fresh.spellbook.mods.velocity, 1)
  assert.equal(
    Object.values(fresh.spellbook.mods).reduce((a, b) => a + b),
    2,
  )
  assert.equal(await get('sandbox'), sandbox)
  // A second document changes the same receipt. Saving and Escape must
  // never resume the obsolete copy or claim that the old tab was saved.
  const second = await context.newPage()
  await second.goto(previewUrl)
  const updated = JSON.stringify({ ...fresh, score: fresh.score + 10 })
  await second.evaluate((raw) => localStorage.setItem('speng1.save', raw), updated)
  await screen('newersave')
  await second.close()
  await page.keyboard.press('Escape')
  await screen('newersave')
  assert.doesNotMatch(await page.innerText('#over'), /Saved on this device|Save & quit/)
  assert.equal(await get('save'), updated)
  await Promise.all([page.waitForEvent('domcontentloaded'), tap('reloadsave')])
  await button('start').waitFor()
  assert.equal(await get('save'), updated)
  assert.deepEqual(errors, [])
  console.log(
    'Journal fit, locked previews, evolution resume, history, safe practice and seed retry passed.',
  )
} catch (e) {
  console.error(
    await page.locator('body').getAttribute('data-screen'),
    (await page.innerText('#over')).slice(0, 350),
  )
  await snap('journal-failure')
  throw e
} finally {
  await browser.close()
}
