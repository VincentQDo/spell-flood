// Check the actual app from signed-off wave boundaries via regular local saves.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'
import { Campaign } from '../src/campaign.js'
import { advance, xpCost } from '../src/progression.js'
import { modIds, MODS } from '../src/modifiers.js'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  serviceWorkers: 'block',
})
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.setDefaultTimeout(45000)
const tap = (action) =>
  page
    .locator('[data-do="' + action + '"]:visible:not([inert] *)')
    .first()
    .tap()
const screen = (name) =>
  page.waitForSelector('body[data-screen="' + name + '"]', { state: 'attached' })
const get = (key) => page.evaluate((key) => JSON.parse(localStorage.getItem('speng1.' + key)), key)
const capture = async (name) => {
  if (process.env.CAPTURE_DIR)
    await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png' })
}
async function load(run) {
  if (run && (await page.evaluate(() => document.body.dataset.screen === 'play')))
    await tap('pause')
  if (run)
    await page.evaluate(
      (data) => localStorage.setItem('speng1.save', JSON.stringify(data)),
      run.saveCampaign(),
    )
  await page.reload()
  await tap('start')
}
function reward(level) {
  const run = new Campaign(52)
  run.level = level - 1
  if (level > 10) {
    run.awakened = true
    run.evolution = 'starcaller'
  }
  run.xp = xpCost(run.level)
  advance(run)
  return run
}
try {
  await page.goto(previewUrl)
  await tap('guide')
  await tap('mods')
  await screen('modifiers')
  await tap('modcat-unique')
  assert.equal(await page.locator('.mod-slot').count(), 12)
  await tap('back')
  await screen('guide')
  await tap('back')
  const tiers = () =>
    page.locator('[data-do^=learn-]').evaluateAll((cards) => cards.map((c) => c.dataset.modId))
  await load(reward(5))
  await screen('levelup')
  assert.deepEqual(
    (await tiers()).map((id) => MODS[id].rarity),
    ['rare', 'rare', 'normal'],
  )
  await load(reward(10))
  await screen('levelup')
  assert.deepEqual(
    (await tiers()).map((id) => MODS[id].rarity),
    ['unique', 'normal', 'normal'],
  )
  assert.match(await page.locator('.mod-unique .mod-rank').innerText(), /Lasts this run/)
  await tap('reroll')
  const next = await tiers()
  assert.deepEqual(
    next.map((id) => MODS[id].rarity),
    ['unique', 'normal', 'normal'],
  )
  await capture('milestone')
  await tap('odds')
  await screen('odds')
  assert.match(await page.locator('.odds-panel').innerText(), /Odds per regular offer/)
  await capture('odds')
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [1280, 720],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height })
    const box = await page.locator('.odds-panel').boundingBox()
    assert.ok(
      box.y >= -1 &&
        box.x >= -1 &&
        box.x + box.width <= width + 1 &&
        box.y + box.height <= height + 1,
      JSON.stringify({ width, height, box }),
    )
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await tap('back')
  assert.deepEqual(await tiers(), next)
  await tap('pause')
  await screen('pause')
  await tap('back')
  await screen('levelup')
  await load()
  await screen('levelup')
  assert.deepEqual(await tiers(), next)
  assert.equal((await get('save')).spellbook.rerolls, 2)
  await tap('learn-' + next[0])
  await screen('evolution')
  assert.ok((await get('save')).spellbook.gear.evolutionPending)
  await load()
  await screen('evolution')
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(200)
    await capture('rod-' + width)
    const sizes = await page.locator('.evolution-panel button').evaluateAll((buttons) =>
      buttons.map((b) => {
        const { height, width, x, y } = b.getBoundingClientRect()
        return { height, width, x, y }
      }),
    )
    assert.equal(sizes.length, 9)
    for (const box of sizes)
      assert.ok(
        box.x >= 0 &&
          box.y >= 0 &&
          box.width >= 44 &&
          box.height >= 44 &&
          box.x + box.width <= width + 1 &&
          box.y + box.height <= height + 1,
        JSON.stringify({ width, height, box }),
      )
  }
  await page.keyboard.press('Digit5')
  await page.locator('[data-evolution=stormweaver]').tap()
  await tap('evolve-stormweaver')
  await screen('play')
  assert.equal((await get('save')).spellbook.gear.evolution, 'stormweaver')
  assert.equal((await get('save')).spellbook.mods[next[0]], 1)
  await tap('build')
  await screen('build')
  assert.equal(await page.locator('.build-surge').count(), 0)
  assert.equal(await page.locator('.build-stats strong').nth(1).textContent(), '×1.00')
  await capture('unique')
  await tap('inspect-' + next[0])
  assert.equal(await page.locator('.build-detail:visible').getAttribute('data-effect'), next[0])
  await tap('mods')
  await screen('modifiers')
  assert.equal(await page.locator('[data-do=modapply]').count(), 0)
  await tap('back')
  await screen('build')
  await tap('back')
  await screen('play')
  await load(reward(50))
  await screen('levelup')
  await tap('modpage-3')
  assert.ok((await tiers()).includes('horizon'))
  await tap('learn-horizon')
  await screen('play')
  assert.equal((await get('save')).spellbook.mods.horizon, 1)
  await load(reward(100))
  await screen('levelup')
  await tap('grantall')
  await screen('play')
  const saved = await get('save')
  assert.ok(
    modIds
      .filter((id) => MODS[id].rarity === 'unique')
      .every((id) => saved.spellbook.mods[id] === 1),
  )
  const cleared = new Campaign(336)
  cleared.wave = cleared.finalWave
  cleared.prepareSchedule()
  cleared.rewards.claimed = cleared.wave - 1
  cleared.time = cleared.duration
  cleared.elapsed = 270
  cleared.kills = cleared.killGoal + cleared.leaders.length
  cleared.bossSpawns = cleared.leaders.length
  cleared.clearWave()
  await load(cleared)
  await screen('reward')
  await capture('wave15')
  await page.locator('.prize').first().tap()
  await screen('reward')
  await page.waitForTimeout(450)
  await tap('next')
  await screen('ready')
  assert.equal((await get('records')).normal.wins, 1)
  await tap('dash')
  await screen('play')
  await page.waitForTimeout(600)
  await tap('pause')
  await tap('menu')
  await tap('start')
  await screen('ready')
  assert.equal((await get('save')).version, 7)
  assert.equal((await get('save')).wave, 16)
  await tap('pause')
  await tap('menu')
  await tap('sandbox')
  await screen('play')
  await tap('workshop')
  await tap('paths')
  await screen('paths')
  await page.locator('[data-evolution=pyromancer]').tap()
  await tap('path-pyromancer')
  await tap('apply')
  await screen('play')
  assert.equal((await get('sandbox')).spellbook.gear.evolution, 'pyromancer')
  await tap('build')
  await tap('mods')
  await tap('modclear')
  await tap('modcat-rare')
  await tap('plus-fork')
  await tap('modcat-rare')
  for (const id of ['recall', 'pierce', 'blast']) {
    await page.locator('.mod-slot[data-mod-id="' + id + '"]').tap()
    await tap('plus-' + id)
  }
  await tap('modsave')
  await tap('modall')
  await tap('modapply')
  await screen('build')
  assert.equal(await page.locator('.build-slot').count(), modIds.length)
  assert.equal(await page.locator('.build-surge').count(), 0)
  await tap('inspect-fork')
  assert.ok(
    (await page.locator('.build-detail:visible').innerText()).includes(
      'Rank ' + MODS.fork.max + '/',
    ),
  )
  await capture('fullBuild')
  await tap('back')
  await screen('play')
  await page.waitForTimeout(700)
  await capture('maxSandbox')
  await tap('pause')
  await tap('menu')
  await tap('sandbox')
  await tap('continue-sandbox')
  await screen('pause')
  await tap('back')
  await tap('mods')
  await tap('modload')
  await capture('savedBuild')
  await tap('modapply')
  await screen('play')
  const before = await get('sandbox')
  assert.equal(before.spellbook.gear.evolution, 'pyromancer')
  assert.equal(before.spellbook.mods.fork, 1)
  assert.deepEqual(before.spellbook.mods, await get('modPreset'))
  assert.equal((await get('save')).wave, 16)
  assert.deepEqual(errors, [])
  console.log(
    'Mobile Grimoire, level 10 reroll and reload, levels 50 and 100, bonus waves, Sandbox editor and build save passed.',
  )
} finally {
  if (errors.length) console.error(errors)
  console.log((await page.locator('body').innerText()).slice(0, 190))
  await capture('last')
  await browser.close()
}
