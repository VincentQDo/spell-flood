import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { equip } from './armory.js'
import { saveExpedition, loadExpedition } from './expeditionSave.js'
import { HapticFeedback } from './audioPreferences.js'
import { maxRanks, modIds } from './modifiers.js'
import { enableProgress } from './progression.js'
import { setSandboxMythics } from './rewards.js'
import { HEROES } from './heroes.js'
import { WEAPONS } from './weapons.js'

const clone = structuredClone

test('only Orin and the 34 rod modifiers can enter a new checkpoint', () => {
  assert.deepEqual(Object.keys(HEROES), ['hero'])
  assert.deepEqual(Object.keys(WEAPONS), ['astrolabe'])
  assert.equal(modIds.length, 34)
  const run = new Campaign(99)
  const bolt = run.spawn('king', run.player.x + 120, run.player.y)
  assert.ok(run.castSpell())
  const file = run.saveCampaign()
  assert.ok(bolt.hp > 0)
  assert.equal(file.battle.shots.length, 3)
  for (const edit of [
    (d) => (d.hero = 'tempest'),
    (d) => (d.spellbook.gear.weapon = 'rift'),
    (d) => (d.spellbook.gear.temper = 1),
    (d) => (d.spellbook.mods.reach = 1),
    (d) => (d.battle.shots[0].craft.primary = 'tonfa'),
  ]) {
    const copy = clone(file)
    edit(copy)
    assert.throws(() => Campaign.loadCampaign(copy))
  }
  assert.equal(Campaign.loadCampaign(clone(file)).shots[0].craft.primary, 'astrolabe')
})

test('a compact 500-enemy Sandbox checkpoint retains every rank and three Mythics', () => {
  const run = new Wildlands({
    hero: 'tempest',
    population: 500,
    immortal: true,
    threat: 'training',
  })
  enableProgress(run, maxRanks)
  const trio = ['comet', 'gate', 'light']
  assert.ok(setSandboxMythics(run, trio))
  equip(run, { weapon: 'drum' })
  const data = clone(saveExpedition(run))
  assert.ok(JSON.stringify(data).length < 16000)
  const live = loadExpedition(data)
  assert.equal(live.hero, 'hero')
  assert.equal(live.weapon, 'astrolabe')
  assert.deepEqual(live.mods, maxRanks)
  assert.deepEqual(live.rewards.relics, trio)
  assert.equal(live.population, 500)
})

test('one opt-in impact per finisher with priority for the player getting hurt', () => {
  const pulses = []
  const h = new HapticFeedback({ maxTouchPoints: 1, vibrate: (n) => pulses.push(n) })
  const hit = { type: 'melee', targets: 30, heavy: true }
  h.combat(
    [
      { ...hit, targets: 0 },
      { ...hit, echo: true },
      { ...hit, returning: true },
    ],
    0,
  )
  h.combat([hit, hit, hit], 20)
  h.combat([hit], 230)
  h.combat([hit, { type: 'hurt' }], 500)
  h.combat([hit], 700)
  assert.deepEqual(pulses, [8, 21, 8])
})
