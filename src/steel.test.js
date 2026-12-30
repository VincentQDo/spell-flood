import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { equip } from './armory.js'
import { saveExpedition, loadExpedition } from './expeditionSave.js'
import { HapticFeedback } from './audioPreferences.js'
import { meleeShape } from './melee.js'
import {
  allIds,
  modIds,
  maxMelee,
  maxRanks,
  modRanks,
  validateRanks,
  strikes,
} from './modifiers.js'
import {
  advance,
  deal,
  enableProgress,
  learn,
  reroll,
  setModifiers,
  xpCost,
} from './progression.js'
import { tickCraft } from './spellcraft.js'
import { WEAPONS } from './weapons.js'

const clone = (o) => JSON.parse(JSON.stringify(o))
const save = (run) => clone(run.saveCampaign())
const restore = (run) => Campaign.loadCampaign(save(run))
function setup(id, mods = {}) {
  const run = new Campaign(54, 'normal', WEAPONS[id].hero)
  equip(run, { weapon: id })
  setModifiers(run, mods)
  return run
}
const steel = ['maul', 'bulwark', 'glaive', 'tonfa', 'drum', 'needle']

test('melee pools preserve the 34 standard ranks and the deterministic ranged offers', () => {
  assert.equal(modIds.length, 34)
  assert.equal(allIds.length, 43)
  assert.deepEqual(modRanks(maxMelee, 'ranger'), maxRanks)
  assert.equal(strikes(modRanks({ fork: 1, recall: 1 })), 3)
  assert.equal(strikes(maxMelee), 26)
  assert.throws(() => validateRanks({ ...maxMelee, heavy: 4 }, 'tempest'))
  assert.throws(() => validateRanks({ reach: 1 }, 'ranger'))
  for (const id of ['hero', 'ranger', 'kitsune']) {
    const r = new Campaign(54, 'normal', id)
    assert.deepEqual(deal(r.mods, 5, () => 0).choices, ['recall', 'fork', 'power'])
    assert.deepEqual(deal(r.mods, 10, () => 0).choices, ['mirror', 'fork', 'power'])
    assert.equal(deal(r.mods, 50).choices.length, 12)
  }
  for (const hero of ['knightess', 'tempest']) {
    const r = new Campaign(54, 'normal', hero)
    assert.equal(deal(r.mods, 50).choices.length, 16)
    assert.equal(deal(r.mods, 100).kind, 'all')
    r.level = 4
    r.xp = xpCost(4)
    advance(r)
    const copy = restore(r)
    assert.ok(reroll(r) && reroll(copy))
    assert.deepEqual(r.offer, copy.offer)
    setModifiers(r, { ...maxMelee, storm: 0 })
    assert.deepEqual(deal(r.mods, 100), { kind: 'all', choices: ['storm'] })
    assert.equal(deal(maxMelee, 100), null)
  }
})

test('a pending 2.6 choice and ordinary Echo survive multiple saves without generating new picks', () => {
  for (const level of [50, 100]) {
    const file = save(setup('glaive'))
    const book = file.spellbook
    book.level = level
    book.mods = modRanks({ echo: 1 })
    book.offer = deal(book.mods, level)
    file.battle.craft = {
      casts: 1,
      drain: 0,
      cooldown: 0,
      echoes: [{ angle: 0, power: 12, delay: 0.1 }],
      trails: [],
    }
    const r = restore(Campaign.loadCampaign(file))
    assert.deepEqual(r.offer.choices, book.offer.choices)
    assert.ok(learn(r, level === 50 ? 'mirror' : 'all'))
    assert.equal(r.mods.arms, 0)
    tickCraft(r, 0.11)
    assert.equal(r.shots.length, 2)
    assert.equal(r.weaponCasts, 0)
    assert.ok(!r.events.some((e) => e.type === 'melee'))
  }
})

test('first eligible target uses radius and excludes distant and arriving bodies', () => {
  for (const id of steel) {
    const r = setup(id)
    const { x, y } = r.player
    const radius = meleeShape(r, id, 1).r
    r.spawn('wisp', x + radius + 15, y)
    const hidden = r.spawn('brute', x + 35, y)
    hidden.approaching = true
    assert.equal(r.castSpell(), false, id)
    const boss = r.spawn('king', x + radius + 20, y)
    assert.equal(r.weaponTarget(), boss)
    assert.ok(r.castSpell(), id)
    assert.ok(boss.hp < boss.maxHp, id)
    assert.equal(hidden.hp, hidden.maxHp)
    assert.equal(r.shots.length, 0)
  }
})

test('save between strike and return, replay the same simulation and reject corrupt timers and gear', () => {
  for (const id of steel) {
    const r = setup(id, {
      fork: 1,
      recall: 1,
      blast: 1,
      echo: 1,
      pierce: 1,
      unstoppable: 1,
      phantom: 1,
    })
    r.spawn('king', r.player.x + 100, r.player.y)
    r.weaponCasts = 2
    r.player.moving = true
    assert.ok(r.castSpell())
    const file = save(r)
    assert.equal(file.battle.craft.echoes.length, 2)
    const live = restore(r)
    assert.deepEqual(save(live), file)
    for (const key of ['rush', 'guard', 'momentum', 'dashCharge']) {
      const edited = clone(file)
      edited.battle.craft[key] = 8
      assert.throws(() => Campaign.loadCampaign(edited))
    }
    for (const bad of [
      { melee: 'rift' },
      { beat: 7 },
      { delay: -0.1 },
      { charged: 2 },
      { power: 1e6 },
    ]) {
      const edited = clone(file)
      Object.assign(edited.battle.craft.echoes[0], bad)
      assert.throws(() => Campaign.loadCampaign(edited))
    }
    for (const run of [r, live]) {
      run.events.length = 0
      for (let i = 0; i < 31; i++) tickCraft(run, 1 / 60)
      assert.equal(run.craftState.echoes.length, 0)
      assert.equal(run.events.filter((e) => e.type === 'melee' && e.returning).length, 2)
    }
    assert.deepEqual(save(r), save(live))
  }
})

test('gear changes retire pending passes, the compact 500-enemy checkpoint retains all ranks', () => {
  const run = new Wildlands({
    hero: 'tempest',
    population: 500,
    immortal: true,
    threat: 'training',
  })
  enableProgress(run, maxMelee)
  run.spawn('king', run.player.x + 55, run.player.y)
  assert.ok(run.castSpell())
  assert.ok(run.craftState.echoes.length)
  equip(run, { weapon: 'drum' })
  assert.equal(run.weaponCasts, 0)
  assert.equal(run.craftState.echoes.length, 0)
  const data = clone(saveExpedition(run))
  assert.ok(JSON.stringify(data).length < 16000)
  const live = loadExpedition(data)
  assert.equal(live.weapon, 'drum')
  assert.deepEqual(live.mods, maxMelee)
  assert.equal(live.population, 500)
})

test('ranged shot identity survives a reload and old bolts stay in flight', () => {
  const r = setup('rift', { fork: 1 })
  r.spawn('king', r.player.x + 550, r.player.y)
  r.castSpell()
  const file = save(r)
  assert.equal(restore(r).shots[0].craft.primary, 'rift')
  file.battle.shots[0].craft.primary = 'tonfa'
  assert.throws(() => Campaign.loadCampaign(file))
  for (const shot of file.battle.shots) delete shot.craft.primary
  assert.equal(Campaign.loadCampaign(file).shots.length, 3)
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
