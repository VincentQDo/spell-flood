import { legacyRules } from '../tests/legacy-rules.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, generator } from './sim.js'
import { Campaign } from './campaign.js'
import { Sandbox } from './sandbox.js'
import { Trial } from '../tests/fixtures/trial.js'
import { Wildlands } from './wildlands.js'
import { MODS, maxRanks, modRanks, modIds, starterRanks, volleySize } from './modifiers.js'
import {
  advance,
  collectXP,
  deal,
  enableProgress,
  learn,
  surgePercent,
  nextMilestone,
  odds,
  reroll,
  setModifiers,
  xpCost,
} from './progression.js'
import { createStore, snapshot, restore, decodeBackup } from './saves.js'

const rarity = (offer) => offer.choices.map((id) => MODS[id].rarity)
const runWith = (ranks) => {
  const run = new Run(12)
  enableProgress(run, ranks)
  return run
}
const serialized = (obj) => JSON.parse(JSON.stringify(obj))

test('34 normal, rare and unique ranks cover every starter and compose into one fan', () => {
  assert.equal(modIds.length, 34)
  assert.equal(volleySize(starterRanks(['fork', 'recall'])), 3)
  assert.equal(volleySize(modRanks({ fork: 2 })), 4)
  assert.equal(volleySize(maxRanks), 28)
  assert.equal(MODS.fork.rarity, 'rare')
  assert.equal(MODS.fork.max, 5)
  for (const [tier, count] of [
    ['normal', 9],
    ['rare', 13],
    ['unique', 12],
  ])
    assert.equal(modIds.filter((id) => MODS[id].rarity === tier).length, count)
  assert.equal(starterRanks(['prism', 'vortex']).homing, 1)
  assert.equal(starterRanks(['prism', 'vortex']).singularity, 1)
  assert.equal(MODS.recall.max, 1)
  assert.equal(MODS.pierce.max, 1)
  assert.ok(Object.values(MODS).every((m) => m.rarity !== 'unique' || m.max === 1))
})
test('a regular offer has one rarity roll and two Normal alternatives', () => {
  for (const [low, high, a, b, c] of [
    [1, 10, 90, 9, 1],
    [11, 25, 86, 12, 2],
    [26, 50, 81, 16, 3],
    [51, 75, 75, 20, 5],
    [76, 120, 70, 23, 7],
  ]) {
    assert.deepEqual(odds(low), [a, b, c])
    assert.deepEqual(odds(high), [a, b, c])
    const totals = { normal: 0, rare: 0, unique: 0 }
    for (let n = 0; n < 100; n++) {
      const initial = deal(modRanks(), low, () => (n + 0.5) / 100)
      const [first, ...rest] = rarity(initial)
      totals[first]++
      assert.deepEqual(rest, ['normal', 'normal'])
      const retry = deal(modRanks(), low, () => 0.999, false, initial.choices)
      assert.deepEqual(rarity(retry), rarity(initial))
      assert.ok(retry.choices.every((id) => !initial.choices.includes(id)))
    }
    assert.deepEqual(totals, { normal: a, rare: b, unique: c })
  }
})
test('early lucky draws never cancel level guarantees, even on the last reroll', () => {
  for (const level of [5, 10, 15, 20, 25, 30, 35, 40, 60]) {
    const expected = [level % 10 ? 'rare' : 'unique', 'normal', 'normal']
    const run = runWith({ echo: 1, haste: 8, recall: 1 })
    run.level = level - 1
    run.xp = xpCost(run.level)
    advance(run)
    for (let i = 0; i < 4; i++) {
      assert.equal(run.level, level)
      assert.deepEqual(rarity(run.offer).slice(0, expected.length), expected)
      assert.equal(new Set(run.offer.choices).size, 3)
      assert.ok(!run.offer.choices.some((id) => ['echo', 'haste', 'recall'].includes(id)))
      assert.equal(reroll(run), i < 3)
    }
  }
})
test('50 offers every remaining Unique and 100 grants the rest in one action', () => {
  const run = runWith({ mirror: 1 })
  run.level = 49
  run.xp = xpCost(49)
  assert.equal(advance(run).kind, 'choose')
  assert.equal(run.offer.choices.length, 11)
  assert.equal(learn(run, 'mirror'), false)
  assert.ok(learn(run, 'inferno'))
  run.level = 99
  run.xp = xpCost(99)
  assert.equal(advance(run).kind, 'all')
  assert.equal(run.offer.choices.length, 10)
  assert.equal(reroll(run), false)
  assert.ok(learn(run, 'all'))
  assert.equal(modIds.filter((id) => run.mods[id]).length, 12)
  assert.equal(learn(run, 'all'), false)
})
test('depleted unique slots flow to rare, no duplicate options or trapped all-max runs', () => {
  const ranks = modRanks(maxRanks)
  ranks.haste = ranks.blast = 0
  const offer = deal(ranks, 20, () => 0.99)
  assert.deepEqual(offer.choices, ['blast', 'haste'])
  assert.deepEqual(
    deal(ranks, 50, () => 0),
    offer,
  )
  assert.deepEqual(
    deal(ranks, 100, () => 0),
    offer,
  )
  const run = runWith(maxRanks)
  run.xp = 100
  assert.equal(advance(run), null)
  assert.ok(run.level > 1 && run.complete)
})
test('kill gems magnetize, chests survive a reload and excess XP queues behind them', () => {
  let run = runWith()
  run.damage(run.spawn('knight', 90, 120), 10000)
  assert.equal(run.gems.length, 1)
  run.level = 9
  run.xp = xpCost(9) + xpCost(10)
  assert.equal(collectXP(run, 1 / 60).kind, 'chest')
  assert.equal(run.level, 9)
  assert.equal(rarity(run.offer)[0], 'rare')
  reroll(run)
  const data = serialized(run.saveCampaign())
  run = Run.loadCampaign(data)
  assert.deepEqual(serialized(run.saveCampaign()), data)
  assert.ok(learn(run, run.offer.choices[0]))
  assert.equal(run.level, 10)
  assert.deepEqual(rarity(run.offer), ['unique', 'normal', 'normal'])
  learn(run, run.offer.choices[0])
  assert.equal(run.level, 11)
  learn(run, run.offer.choices[0])
  for (let i = 0; i < 140; i++) collectXP(run, 1 / 60)
  assert.equal(run.xp, 6)
  assert.equal(run.gems.length, 0)
})
test('world modes and legacy readers restore derived stats before validating hearts', () => {
  for (const [run, load] of [
    [new Campaign(45), (r) => restore('save', serialized(snapshot(r)))],
    [new Wildlands(), (r) => restore('sandbox', serialized(snapshot(r)))],
    [
      new Trial(45, 'normal', ['recall', 'chain']),
      (r) => Trial.loadChallenge(serialized(r.saveChallenge())),
    ],
    [new Sandbox(), (r) => Sandbox.loadSandbox(serialized(r.saveSandbox()))],
  ]) {
    enableProgress(run)
    setModifiers(run, maxRanks)
    assert.equal(run.player.hp, run.player.maxHp)
    const loaded = load(run)
    assert.deepEqual(loaded.mods, run.mods)
    for (const k of ['maxHp', 'dashCD', 'hp']) assert.equal(loaded.player[k], run.player[k])
    assert.equal(loaded.walkSpeed, run.walkSpeed)
    assert.equal(loaded.castCD, run.castCD)
    setModifiers(loaded, {})
    assert.ok(loaded.player.maxHp < run.player.hp)
    assert.equal(loaded.player.maxHp, loaded.player.hp)
  }
})
test('new backups protect offers and presets and allow imports without the new field', () => {
  const store = createStore(() => null)
  const run = runWith()
  run.xp = xpCost(run.level)
  advance(run)
  const file = store.backup()
  delete file.saves.modPreset
  assert.ok(decodeBackup(JSON.stringify(file)))
  file.saves.modPreset = modRanks({ mirror: 1 })
  file.saves.save = snapshot(run)
  assert.deepEqual(decodeBackup(JSON.stringify(file)).modPreset, file.saves.modPreset)
  file.saves.save.spellbook.offer.choices[1] = 'unknown'
  assert.throws(() => decodeBackup(JSON.stringify(file)))
  file.saves.save = null
  file.saves.modPreset.recall = 2
  assert.throws(() => decodeBackup(JSON.stringify(file)))
})
test('endless waves scale and restore every wave boundary with an intact build', () => {
  let run = runWith()
  let prev = 0
  for (let i = 1; i <= 30; i++) {
    assert.equal(run.wave, i)
    assert.ok(run.schedule.length > 30)
    const e = run.spawn('brute', 150, 200)
    if (i > 9) assert.ok(e.hp > prev)
    prev = e.hp
    run.enemies = []
    run.elapsed += run.duration
    run.time = run.duration
    run.clearWave()
    assert.equal(run.status, 'reward')
    const data = serialized(run.saveCampaign())
    run = Run.loadCampaign(data)
    assert.deepEqual(serialized(run.saveCampaign()), data)
    run.startWave()
  }
})
test('hundreds of seeded level offers and rerolls respect caps through exhaustion', () => {
  for (let i = 1; i < 25; i++) {
    const random = generator(i * 9839)
    const run = runWith()
    run.seed = i
    for (let j = 0; j < 200; j++) {
      run.xp += xpCost(run.level)
      if (!advance(run)) break
      if (random() < 0.2) reroll(run)
      assert.equal(new Set(run.offer.choices).size, run.offer.choices.length)
      assert.ok(
        learn(
          run,
          run.offer.kind === 'all'
            ? 'all'
            : run.offer.choices[Math.floor(random() * run.offer.choices.length)],
        ),
      )
    }
    assert.deepEqual(run.mods, maxRanks)
  }
})

test('Orin starts with Fork I and Velocity I, the first two milestones alternate tiers', () => {
  for (const hero of ['hero', 'ranger', 'kitsune', 'knightess', 'tempest']) {
    const run = new Campaign(99, 'normal', hero)
    const starter = modIds.filter((id) => run.mods[id])
    assert.equal(starter.length, 2)
    assert.deepEqual(run.mods, modRanks({ fork: 1, velocity: 1 }))
    assert.equal(nextMilestone(run.level, run.mods), 'Lv 5 · Rare')
    assert.equal(nextMilestone(5, run.mods), 'Lv 10 · Unique')
    assert.equal(nextMilestone(5, { ...maxRanks, blast: 0 }), 'Lv 10 · Rare')
  }
})

test('Unique effects persist across waves and reloads without blanket damage buffs', () => {
  let run = new Campaign(81)
  run.level = 9
  run.xp = xpCost(9)
  const pick = advance(run).choices[0]
  assert.equal(surgePercent(run), 0)
  assert.ok(learn(run, pick))
  for (let wave = 1; wave <= 6; wave++) {
    run = Campaign.loadCampaign(serialized(run.saveCampaign()))
    assert.equal(run.mods[pick], 1)
    assert.equal(surgePercent(run), 0)
    const foe = run.spawn('knight', 200, 200)
    run.damage(foe, 100)
    assert.equal(foe.maxHp - foe.hp, 100)
    run.startWave()
  }
})
test('each unguaranteed band matches its published odds over 10,000 deals', () => {
  const random = generator(32958)
  const ranks = modRanks({ fork: 1, velocity: 1 })
  for (const level of [2, 11, 26, 51, 76]) {
    const counts = { normal: 0, rare: 0, unique: 0 }
    for (let n = 0; n < 10000; n++) {
      const offer = deal(ranks, level, random)
      assert.ok(!offer.choices.includes('precision'))
      assert.equal(new Set(offer.choices).size, 3)
      counts[rarity(offer)[0]]++
    }
    for (const [i, observed] of Object.values(counts).entries()) {
      const p = odds(level)[i] / 100
      assert.ok(Math.abs(observed - 10000 * p) < 4 * Math.sqrt(10000 * p * (1 - p)))
    }
    assert.equal(deal(maxRanks, level, random), null)
    const saturated = { ...maxRanks, crit: 0, precision: 0, celestial: 0 }
    assert.deepEqual(deal(saturated, level, random).choices.sort(), ['celestial', 'crit'])
  }
})

test('Haste preserves fractional frames. Power scales the base before rounding', () => {
  const run = new Campaign(54)
  const target = run.spawn('brute', run.player.x + 450, run.player.y)
  target.maxHp = target.hp = 90000
  setModifiers(run, { haste: 1, power: 1 })
  assert.equal(run.castCD, 1 / 1.12)
  for (let tick = 0; tick < 3600; tick++) {
    run.moveHero(1 / 60, {})
    run.moveShots(1 / 60)
    run.events.length = 0
  }
  assert.equal(run.weaponCasts, 67)
  assert.equal(target.maxHp - target.hp, 67 * 22)
})

test('legacy high-tier offers and starter ranks survive even when new rolls would differ', () => {
  const run = new Campaign(17, 'normal', 'kitsune')
  const data = serialized(run.saveCampaign())
  legacyRules(data)
  data.spellbook.level = 20
  data.spellbook.mods = starterRanks(['vortex', 'frost'])
  data.spellbook.offer = { kind: 'level', choices: ['mirror', 'echo', 'inferno'] }
  const live = Campaign.loadCampaign(data)
  assert.deepEqual(live.mods, data.spellbook.mods)
  assert.deepEqual(live.offer, data.spellbook.offer)
  assert.equal(surgePercent(live), 0)
  assert.ok(reroll(live))
  assert.deepEqual(rarity(live.offer), ['unique', 'unique', 'unique'])
  assert.ok(learn(live, live.offer.choices[0]))
  assert.equal(surgePercent(live), 0)
})

test('Precision first rolls at 15% total crit. A saved lower-chance hand can still be learned', () => {
  for (const celestial of [0, 1]) {
    const ranks = { ...maxRanks, crit: 2 - celestial, celestial, precision: 0 }
    assert.ok(!deal(ranks, 2, () => 0).choices.includes('precision'))
    ranks.crit++
    assert.ok(deal(ranks, 2, () => 0).choices.includes('precision'))
  }
  const old = serialized(new Campaign(17).saveCampaign())
  legacyRules(old)
  old.spellbook.level = 2
  old.spellbook.mods.crit = 1
  old.spellbook.offer = { kind: 'level', choices: ['precision', 'agility', 'power'] }
  assert.throws(() => Campaign.loadCampaign(old))
  delete old.objective
  const pending = Campaign.loadCampaign(old)
  assert.ok(learn(pending, 'precision'))
  assert.equal(pending.mods.precision, 1)
  const retry = Campaign.loadCampaign(old)
  assert.ok(reroll(retry))
  assert.ok(!retry.offer.choices.includes('precision'))
})
