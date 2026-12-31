// PREVIEW=http://127.0.0.1:3000/ node tests/reward-audio.mjs
// Drive production UI with regular checkpoints and listen for actual Web Audio starts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { Campaign } from '../src/campaign.js'
import { rewardOffer, claimReward } from '../src/rewards.js'
import { MODS } from '../src/modifiers.js'
import { advance, xpCost } from '../src/progression.js'
import { bank } from '../src/soundBank.js'
import { previewUrl } from './preview-url.mjs'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
const offsets = Object.entries(bank)
  .filter(([name]) => name.startsWith('reward_'))
  .flatMap(([name, takes]) => takes.map(([offset]) => [offset, name]))

function observe({ save, offsets }) {
  localStorage.setItem('speng1.save', JSON.stringify(save))
  localStorage.setItem(
    'speng1.settings',
    JSON.stringify({
      mute: false,
      music: 0,
      sfx: 75,
      graphics: 'fast',
      reduced: true,
    }),
  )
  const names = new Map(offsets)
  const end = Math.max(...names.keys())
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = function (...args) {
    const promise = decode.apply(this, args)
    promise.then((buffer) => {
      if (buffer.duration > end) window.bankReady = true
    })
    return promise
  }
  window.rewardStarts = []
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    const result = start.apply(this, args)
    const reward = names.get(args[1])
    if (reward && this.buffer.duration > end) window.rewardStarts.push(reward)
    return result
  }
}

function levelSave(level) {
  const r = new Campaign(52)
  r.level = level - 1
  r.xp = xpCost(r.level)
  // Only the first case should trigger a new level. The others restore an open offer.
  if (level === 2) {
    r.xp--
    r.gems.push({ x: r.player.x, y: r.player.y, value: 1, age: 0 })
  } else advance(r)
  return r.saveCampaign()
}

function clearedSave(wave) {
  const r = new Campaign(331)
  for (let i = 1; i <= wave; i++) {
    r.time = r.duration
    r.elapsed += r.duration
    r.spawnIndex = r.schedule.length
    r.kills += r.killGoal + r.leaders.length
    r.bossSpawns = r.leaders.length
    r.clearWave()
    if (i === wave) break
    assert.ok(claimReward(r, rewardOffer(r).choices[0]))
    if (rewardOffer(r)?.kind === 'route') assert.ok(claimReward(r, rewardOffer(r).choices[0]))
    if (i === r.finalWave) assert.ok(claimReward(r, 'continue'))
  }
  return r.saveCampaign()
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
})
const errors = []
async function check(kind, save) {
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(observe, { save, offsets })
  await page.goto(previewUrl)
  assert.equal(await page.locator('#version span').first().textContent(), 'v' + version)
  assert.deepEqual(errors, [])
  const tap = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible:not([inert] *)')
      .first()
      .tap()
  const screen = (id) =>
    page.waitForSelector('body[data-screen="' + id + '"]', { state: 'attached' })
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('speng1.save')))
  const expected = []
  async function verify(stage) {
    const actual = await page.evaluate(() => window.rewardStarts)
    assert.deepEqual(actual, expected, kind + ' ' + stage)
  }

  // Unlock via a real gesture before testing both positive and negative cases.
  await tap('settings')
  await page.waitForFunction(() => window.bankReady)
  await tap('back')
  await tap('start')
  if (kind === 'normal') {
    await screen('ready')
    await verify('restored before collecting XP')
    await tap('dash')
    expected.push('reward_level')
  }
  const wave = ['upgrade', 'mythic', 'improve'].includes(kind)
  const panel = wave ? 'reward' : 'levelup'
  await screen(panel)
  await verify('offer opened')
  await tap('pause')
  await tap('back')
  await screen(panel)
  await verify('resumed the same offer')
  if (wave) {
    await page.keyboard.press('Enter')
    await tap('build')
    await tap('inspect-fork')
    await tap('preview-spell')
    await screen('spellpreview')
    await page.keyboard.press('Escape')
    await screen('build')
    await tap('back')
  } else {
    await tap('odds')
    await tap('back')
    await tap('reroll')
  }
  await screen(panel)
  await verify('inspected without accepting')
  const before = await saved()
  if (wave) {
    const action = await page.locator('.prize').first().getAttribute('data-do')
    await tap(action)
    if (kind !== 'upgrade') {
      await screen('reward')
      await page.waitForTimeout(350)
      await page.locator('.prize').first().tap()
    }
    await screen('ready')
    const result = Campaign.loadCampaign(await saved())
    assert.equal(result.wave, before.wave + 1)
    const item = action.slice('claim-'.length)
    assert.equal(result.rewards.claimed, before.wave)
    if (kind === 'upgrade') assert.equal(result.mods[item], before.spellbook.mods[item] + 1)
    else {
      assert.equal(result.rewards.ranks[item], (before.rewards.ranks[item] || 0) + 1)
      assert.equal(result.rewards.relics.length, kind === 'mythic' ? 1 : 3)
    }
  } else {
    const id = before.spellbook.offer.choices.find((id) => MODS[id].rarity === kind)
    assert.ok(id, 'missing ' + kind + ' card')
    await tap('learn-' + id)
    if (kind === 'unique') {
      await screen('evolution')
      expected.push('reward_unique')
      await verify('before committing an evolution')
      await page.locator('[data-evolution=stormweaver]').tap()
      await verify('previewed the evolution')
      await tap('evolve-stormweaver')
    }
    await screen('play')
    assert.equal((await saved()).spellbook.mods[id], before.spellbook.mods[id] + 1)
  }
  const cue =
    { unique: 'evolution', upgrade: 'normal', mythic: 'relic', improve: 'relic' }[kind] ?? kind
  expected.push('reward_' + cue)
  if (kind === 'mythic' || kind === 'improve') expected.push('reward_normal')
  await verify('committed')
  await tap('pause')
  await tap('menu')
  await tap('start')
  await screen('ready')
  await verify('resumed after commitment')
  console.log(kind, expected.join(', '))
  await page.close()
}

try {
  await check('normal', levelSave(2))
  await check('rare', levelSave(5))
  await check('unique', levelSave(10))
  await check('upgrade', clearedSave(2))
  await check('mythic', clearedSave(3))
  await check('improve', clearedSave(12))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
