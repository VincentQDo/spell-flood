import { legacyRules } from '../tests/legacy-rules.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import {
  advance,
  chooseEvolution,
  learn,
  enableProgress,
  setModifiers,
  xpCost,
} from './progression.js'
import { emptyArmory, equip, validateArmory } from './armory.js'
import { tickCraft } from './spellcraft.js'
import { campaignRanks } from './modifiers.js'
import { priorHeroes } from './legacyCatalog.js'
import { createStore, decodeBackup } from './saves.js'

const copy = (data) => JSON.parse(JSON.stringify(data))
function scene(ranks = {}) {
  const run = new Campaign(91)
  setModifiers(run, ranks)
  run.level = 3
  run.sideTimers = [0, 0]
  for (let i = 0; i < 10; i++) {
    const e = run.spawn('brute', run.player.x + 55 + i * 5, run.player.y + 30)
    e.maxHp = e.hp = 2000
  }
  return run
}
test('retired hero, weapon and spell inputs cannot change a live loadout', () => {
  for (const [hero, old] of Object.entries(priorHeroes))
    for (const id of old.weapons) {
      const normal = new Campaign(91, 'normal', hero)
      const sandbox = new Wildlands({ hero, population: 100 })
      enableProgress(sandbox, campaignRanks('hero'))
      for (const run of [normal, sandbox]) {
        equip(run, { weapon: id, sideSpells: ['halo', 'relay'], temper: 3 })
        assert.equal(run.hero, 'hero')
        assert.equal(run.weapon, 'astrolabe')
        assert.deepEqual(run.sideSpells, ['gate', 'comet'])
        assert.equal(run.temper, 0)
        assert.deepEqual(run.mods, campaignRanks('hero'))
        assert.equal(run.mods.fork, 1)
      }
    }
})
test('a side spell never advances the weapon counter. Slot two starts at level seven', () => {
  const run = scene({ fork: 1, recall: 1, pierce: 1, velocity: 1, echo: 1 })
  run.level = 2
  tickCraft(run, 0.01)
  assert.equal(run.shots.length, 0)
  run.level = 3
  tickCraft(run, 0.01)
  assert.deepEqual(run.sideTimers, [5, 0])
  assert.equal(run.shots.length, 6)
  assert.equal(run.craftState.echoes.length, 2)
  assert.equal(run.weaponCasts, 0)
  run.level = 7
  tickCraft(run, 0.01)
  assert.equal(run.sideTimers[1], 5)
  assert.ok(run.enemies.some((e) => e.burn > 0))
  const before = copy(run.saveCampaign())
  assert.deepEqual(copy(Campaign.loadCampaign(before).saveCampaign()), before)
  run.status = 'reward'
  const timers = run.sideTimers.slice()
  run.step(2)
  assert.deepEqual(run.sideTimers, timers)
})
test('temper is archival only and the Moonwell Rod awakens at ten in each new attempt', () => {
  const run = new Campaign()
  run.level = 9
  equip(run, { weapon: 'astrolabe', temper: 3, awakened: true })
  assert.equal(run.awakened, false)
  run.xp = xpCost(9)
  advance(run)
  assert.equal(run.awakened, false)
  assert.ok(learn(run, run.offer.choices[0]))
  assert.ok(chooseEvolution(run, 'starcaller'))
  assert.equal(run.awakened, true)
  assert.equal(Campaign.loadCampaign(copy(run.saveCampaign())).awakened, true)
  assert.equal(new Campaign().awakened, false)
})
test('pre-2.2 saves, backups and active checkpoint gear remain independent of preferences', () => {
  const run = scene()
  const old = legacyRules(copy(run.saveCampaign()))
  old.version = 6
  delete old.rewards
  delete old.spellbook.gear
  assert.equal(Campaign.loadCampaign(old).weapon, 'astrolabe')
  const data = createStore(() => null).backup()
  data.format = 2
  delete data.saves.armory
  data.saves.save = old
  const legacy = decodeBackup(JSON.stringify(data))
  assert.equal(legacy.save.spellbook.gear.weapon, 'astrolabe')
  const prefs = emptyArmory()
  prefs.temper.rift = 2
  prefs.heroes.hero = { weapon: 'rift', sideSpells: ['bloom', 'gate'] }
  data.saves.armory = prefs
  const imported = decodeBackup(JSON.stringify(data))
  assert.deepEqual(imported.armory, emptyArmory())
  assert.equal(imported.save.spellbook.gear.weapon, 'astrolabe')
  for (const tamper of [
    { weapon: 'longbow' },
    { spells: ['relay', 'relay'] },
    { spells: ['twin', 'toString'] },
    { casts: -1 },
    { timers: [9, 0] },
    { temper: 4 },
    { awakened: 'true' },
  ]) {
    const save = copy(imported.save)
    Object.assign(save.spellbook.gear, tamper)
    assert.throws(() => Campaign.loadCampaign(save))
  }
  assert.throws(() => validateArmory({ ...prefs, temper: { rift: 9 } }))
  assert.throws(() => validateArmory({ ...prefs, pacts: ['drought', 'drought'] }))
  assert.throws(() => validateArmory({ ...prefs, heroes: { ranger: prefs.heroes.hero } }))
})
