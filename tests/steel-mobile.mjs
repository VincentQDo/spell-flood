// PREVIEW may also point to the portable file. CAPTURE_DIR saves actual UI.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'
import { WEAPONS } from '../src/weapons.js'

const capture = process.env.CAPTURE_DIR
if (capture) await mkdir(capture, { recursive: true })
const errors = []
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  serviceWorkers: 'block',
})
page.setDefaultTimeout(45000)
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
page.on('request', (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(previewUrl).origin)
    errors.push(r.url())
})
const tap = (name) => page.locator(`[data-do="${name}"]:visible:not([inert] *)`).first().tap()
const saved = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('speng1.' + k)), key)
const screen = (name) => page.waitForSelector(`body[data-screen="${name}"]`, { state: 'attached' })
const snap = async (name) => {
  if (capture) await page.screenshot({ path: `${capture}/${name}.png` })
}
async function inspect(title, all = true) {
  for (const [width, height] of all
    ? [
        [320, 568],
        [844, 390],
        [1280, 720],
        [390, 844],
      ]
    : [[390, 844]]) {
    await page.setViewportSize({ width, height })
    const issues = await page.evaluate(async () => {
      await document.fonts.ready
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
      const panel = document.querySelector('#over:not([hidden]) .panel')
      const issues = []
      for (const el of panel.querySelectorAll('button')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height) continue
        if (
          r.left < -1 ||
          r.top < -1 ||
          r.right > innerWidth + 1 ||
          r.bottom > innerHeight + 1 ||
          !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        )
          issues.push(el.dataset.do)
      }
      return issues
    })
    if (issues.length) errors.push({ title, width, issues })
    await snap(title + '-' + width)
  }
}
try {
  await page.goto(previewUrl)
  await tap('heroes')
  await tap('choose-knightess')
  await inspect('roster', false)
  await tap('armory')
  const art = new Set()
  for (const weapon of ['maul', 'bulwark', 'glaive']) {
    await tap('weapon-' + weapon)
    art.add(await page.locator('.arm-art img').getAttribute('src'))
    assert.doesNotMatch(await page.locator('.arm-art').innerText(), /bolt/)
    if (weapon === 'glaive') await inspect('armory')
  }
  assert.equal(art.size, 3)
  await tap('equip')
  await tap('start')
  await screen('ready')
  assert.equal((await saved('save')).spellbook.gear.weapon, 'glaive')
  await tap('pause')
  await tap('menu')
  await tap('heroes')
  await tap('choose-tempest')
  await tap('armory')
  await tap('weapon-needle')
  await tap('equip')
  await tap('fresh')
  const warning = await page.locator('#over').innerText()
  assert.match(warning, /Sun Glaive/)
  assert.match(warning, /Sky Needle/)
  await tap('back')
  await page.reload()
  await tap('start')
  await tap('pause')
  await tap('menu')
  assert.equal((await saved('save')).spellbook.gear.weapon, 'glaive')
  console.log(
    'New run confirmation, Cancel, reload and Continue preserved the equipped campaign weapon.',
  )
  await tap('sandbox')
  await tap('workshop')
  await tap('castas-tempest')
  await tap('population-100')
  await tap('mods')
  await tap('modall')
  await tap('modsave')
  for (const [category, count] of [
    ['normal', 12],
    ['rare', 15],
    ['unique', 16],
  ]) {
    await tap('modcat-' + category)
    assert.equal(await page.locator('.mod-slot').count(), count)
    await inspect('mod-' + category, category === 'unique')
  }
  await tap('modapply')
  await tap('apply')
  await screen('play')
  await page.waitForTimeout(650)
  await snap('sandbox')
  assert.equal(Object.keys((await saved('sandbox')).spellbook.mods).length, 43)
  await tap('build')
  assert.equal(await page.locator('.build-slot').count(), 43)
  await tap('inspect-fork')
  assert.match(await page.locator('.build-detail:visible').innerText(), /12 strikes/)
  await inspect('build')
  await tap('back')
  for (const [i, id] of [
    'tonfa',
    'drum',
    'needle',
    'maul',
    'bulwark',
    'glaive',
    'astrolabe',
  ].entries()) {
    await tap('workshop')
    const weapon = WEAPONS[id]
    await tap('castas-' + weapon.hero)
    await tap('armory')
    await tap('weapon-' + id)
    await tap('equip')
    await tap('preset-9')
    await tap('apply')
    await screen('play')
    await page.waitForTimeout(250)
    await tap('build')
    const lab = await saved('sandbox')
    assert.equal(lab.spellbook.gear.weapon, id)
    assert.equal(Object.keys(lab.spellbook.mods).length, i === 6 ? 34 : 43)
    await tap('preview-spell')
    await screen('spellpreview')
    await page.waitForTimeout(420)
    if (i === 0) await inspect('preview')
    else await snap('preview-' + id)
    await tap('back')
    await tap('back')
    console.log(id, 'preview passed')
  }
  assert.equal((await saved('save')).spellbook.gear.weapon, 'glaive')
  assert.deepEqual(errors, [])
  console.log(
    'All six melee weapons, ranged control, max ranks, touch controls, previews and gear isolation passed.',
  )
} catch (e) {
  console.error(
    await page
      .locator('body')
      .innerText()
      .then((t) => t.slice(0, 390)),
  )
  await snap('failure')
  throw e
} finally {
  await browser.close()
}
