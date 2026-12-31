// Production build, real UI, synthetic checkpoints created via public save paths.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { Campaign } from '../src/campaign.js'
import { rewardOffer, claimReward } from '../src/rewards.js'
import { previewUrl } from './preview-url.mjs'
const old = JSON.parse(readFileSync(new URL('./legacy-saves.json', import.meta.url)))
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
})
const errors = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(String(e))
})
page.setDefaultTimeout(45000)
const action = (id) => page.locator('[data-do="' + id + '"]:visible:not([inert] *)').first()
const tap = (id) => action(id).tap()
const screen = (id) => page.waitForSelector('body[data-screen="' + id + '"]', { state: 'attached' })
const get = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('speng1.' + k)), key)
const screenshot = async (name) => {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(150)
  if (process.env.CAPTURE_DIR)
    await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png' })
}
function beforeClear(wave, seed = 331) {
  const run = new Campaign(seed)
  // Use the actual reward path for preceding waves, including occupied slots.
  for (let n = 1; n < wave; n++) {
    run.time = run.duration
    run.elapsed += run.duration
    run.kills += run.killGoal + run.leaders.length
    run.bossSpawns = run.leaders.length
    run.clearWave()
    const prior = rewardOffer(run)
    assert.ok(claimReward(run, prior.choices[0]))
    if (rewardOffer(run)?.kind === 'route') assert.ok(claimReward(run, rewardOffer(run).choices[0]))
  }
  run.time = run.huntIndex >= 0 ? run.schedule[run.huntIndex].time : run.duration
  run.elapsed += run.time
  run.kills += run.killGoal
  run.bossSpawns = run.leaders.length
  run.player.hp = 2
  return run
}
function clear(wave, seed) {
  const run = beforeClear(wave, seed)
  if (run.huntIndex >= 0) {
    run.spawnIndex = run.huntIndex + 1
    const boss = run.spawn(run.schedule[run.huntIndex].type, run.player.x + 150, run.player.y)
    run.damage(boss, 1e6)
    run.step(1 / 60)
  } else run.clearWave()
  return run
}
async function start(save) {
  if (save)
    await page.evaluate((data) => localStorage.setItem('speng1.save', JSON.stringify(data)), save)
  await page.reload()
  if ((await page.locator('body').getAttribute('data-screen')) === 'migration') await tap('menu')
  await tap('start')
  await screen('reward')
}
async function fit(name, width, height) {
  await page.setViewportSize({ width, height })
  await screenshot(name)
  const bounds = await page.locator('#over button, #over summary').evaluateAll((els) =>
    els
      .filter((b) => b.checkVisibility() && !b.matches('details:not([open]) button'))
      .map((b) => {
        const { x, y, right, bottom, width, height } = b.getBoundingClientRect()
        return { id: b.dataset.do, x, y, right, bottom, width, height }
      }),
  )
  for (const r of bounds) {
    assert.ok(r.x >= 0 && r.y >= 0 && r.right <= width && r.bottom <= height, JSON.stringify(r))
    assert.ok(r.width >= 43.99 && r.height >= 43.99, JSON.stringify(r))
  }
}
try {
  await page.goto(previewUrl)
  await page.evaluate(() =>
    localStorage.setItem(
      'speng1.settings',
      JSON.stringify({ graphics: 'fast', reduced: true, mute: true }),
    ),
  )
  const run = clear(2)
  const ids = rewardOffer(run).choices
  await start(run.saveCampaign())
  const cards = page.locator('.prize')
  assert.equal(await cards.count(), 3)
  assert.match(await page.locator('.forecast').innerText(), /Oathbreaker/)
  await page.keyboard.press('Enter')
  await screen('reward')
  await fit('wave-2', 390, 844)
  await fit('compact', 320, 568)
  await fit('landscape', 844, 390)
  await fit('desktop', 1280, 720)
  await fit('wave-2', 390, 844)
  await tap('build')
  await tap('inspect-fork')
  const snapshot = await get('save')
  await tap('preview-spell')
  await screen('spellpreview')
  await screenshot('demo')
  await page.locator('[data-preview="replay"]').tap()
  await page.keyboard.press('Escape')
  await screen('build')
  assert.equal(await page.locator('.build-detail:visible').getAttribute('data-effect'), 'fork')
  assert.deepEqual(await get('save'), snapshot)
  await tap('back')
  await screen('reward')
  await page.keyboard.press('Escape')
  await screen('pause')
  await tap('back')
  await screen('reward')
  const before = await cards.allTextContents()
  await start()
  assert.deepEqual(await cards.allTextContents(), before)
  await page.keyboard.press('Digit2')
  await screen('ready')
  assert.equal((await get('save')).wave, 3)
  await tap('build')
  await tap('inspect-' + ids[1])
  await screenshot('build-claimed')
  await tap('back')
  await screen('ready')
  await tap('pause')
  await tap('menu')
  // Resume a live encounter with a weak boss and a healthy guard. The
  // browser must render the chest, settle early, and retain the Sigil.
  const duel = beforeClear(3)
  duel.spawnIndex = duel.huntIndex + 1
  duel.spawn('brute', duel.player.x - 320, duel.player.y)
  duel.spawn('knight', duel.player.x + 175, duel.player.y).hp = 1
  duel.rerolls = 1
  // The same chest can change an unlocked blessing, pay one Mythic
  // and choose the next path. None may replay after app suspension.
  for (const site of duel.sites.slice(0, 4)) site.active = true
  duel.blessing = 3
  duel.litSites = 4
  await page.evaluate((data) => {
    localStorage.setItem('speng1.save', JSON.stringify(data))
    localStorage.setItem(
      'speng1.settings',
      JSON.stringify({ graphics: 'fast', reduced: false, mute: true }),
    )
  }, duel.saveCampaign())
  await page.reload()
  await tap('start')
  await screen('ready')
  await page.keyboard.press('ArrowRight')
  await screen('ending')
  assert.equal(await page.locator('#time').innerText(), 'Boss slain')
  assert.equal(await page.locator('#visibleFoes').innerText(), '0')
  await screenshot('boss-cache')
  await screen('reward')
  const dropped = await get('save')
  assert.equal(dropped.rewards.bounties, 1)
  assert.equal(dropped.spellbook.rerolls, 2)
  assert.equal(dropped.kills, duel.kills + 1)
  assert.ok(dropped.time < duel.duration)
  assert.equal(dropped.battle.enemies.length, 0)
  await fit('boss-loot', 390, 844)
  assert.match(await page.locator('.prize-label').textContent(), /Oathbreaker slain/)
  assert.match(await page.locator('.sigil-earned').textContent(), /\+8% damage/)
  const choosing = await get('save')
  await tap('gallery')
  await screen('gallery')
  await tap('gallery-' + choosing.rewards.pending.choices[1])
  await screenshot('preview')
  await tap('back')
  await screen('reward')
  assert.deepEqual(await get('save'), choosing)
  await fit('boss-compact', 320, 568)
  assert.ok(await page.locator('.compact-sigil').isVisible())
  await fit('boss-landscape', 844, 390)
  assert.ok(await page.locator('.compact-sigil').isVisible())
  await cards.first().tap()
  await page.locator('details.blessing summary').tap()
  await fit('blessings', 844, 390)
  assert.equal(await page.locator('#toast').isVisible(), false)
  await fit('blessings-short', 568, 320)
  await fit('blessings-small', 320, 568)
  await tap('bless-2')
  const chosen = await get('save')
  assert.equal(chosen.blessing, 2)
  assert.equal(chosen.switchedWave, 3)
  assert.equal(await page.locator('details.blessing').count(), 0)
  await fit('route-small', 320, 568)
  await fit('route-short', 568, 320)
  await fit('route-landscape', 844, 390)
  const route = chosen.rewards.pending
  assert.equal(route.kind, 'route')
  await start()
  assert.deepEqual((await get('save')).rewards.pending, route)
  assert.equal((await get('save')).blessing, 2)
  assert.equal(await page.locator('details.blessing').count(), 0)
  await tap('claim-' + route.choices[0])
  await screen('ready')
  assert.equal(Campaign.loadCampaign(await get('save')).rewards.relics.length, 1)
  await tap('build')
  await tap('inspect-lootsigil')
  assert.match(await page.locator('.build-detail:visible').innerText(), /\+8% to all damage/)
  await tap('back')
  await screen('ready')
  await tap('pause')
  await tap('menu')
  await start(clear(15).saveCampaign())
  assert.equal(await action('finish').count(), 0)
  assert.equal(await cards.count(), 3)
  await cards.first().tap()
  await action('finish').waitFor()
  const victory = await get('save')
  const first = (await get('profile')).history[0]
  assert.ok(first.first && first.high)
  assert.equal(victory.rewards.victoryMythic, victory.rewards.relics[0])
  assert.ok(await page.locator('.demo-' + victory.rewards.victoryMythic).isVisible())
  await fit('victory-small', 320, 568)
  await fit('victory-landscape', 844, 390)
  await fit('victory', 390, 844)
  assert.equal((await get('records')).normal.wins, 1)
  assert.equal((await get('save')).rewards.relics.length, 3)
  await start()
  await tap('next')
  await screen('ready')
  assert.equal((await get('save')).wave, 16)
  assert.equal((await get('records')).normal.wins, 1)
  await tap('pause')
  await tap('menu')
  await start(clear(15, 774).saveCampaign())
  await cards.last().tap()
  await page.waitForTimeout(380)
  await tap('finish')
  await screen('won')
  const row = (await get('profile')).history[0]
  await tap('gallery')
  await screen('gallery')
  await tap('back')
  assert.deepEqual((await get('profile')).history[0], row)
  await screen('won')
  assert.equal(await get('save'), null)
  assert.equal((await get('records')).normal.wins, 2)
  assert.equal((await get('mastery')).hero.campaign, 2)
  await start(old.healed.save)
  assert.equal(await cards.count(), 3)
  const offered = (await get('save')).rewards.pending.choices
  await tap('claim-' + offered.find((id) => id !== 'vitality'))
  await screen('ready')
  const migrated = Campaign.loadCampaign(await get('save'))
  assert.equal(migrated.wave, 2)
  assert.equal(migrated.player.hp, old.healed.expected.hp)
  assert.equal(migrated.rewards.legacy, false)
  await tap('pause')
  await tap('guide')
  await tap('catalog-0')
  await fit('loot-book', 390, 844)
  await tap('catalog-1')
  await fit('relic-book', 320, 568)
  await tap('back')
  await screen('guide')
  assert.deepEqual(errors, [])
  console.log(
    'Reward UI, live save migration, both victory exits, preview isolation and Grimoire passed.',
  )
} catch (e) {
  console.error(await page.locator('body').getAttribute('data-screen'))
  await screenshot('failure')
  throw e
} finally {
  await browser.close()
}
