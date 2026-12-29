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
  milestone,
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
  assert.equal(volleySize(maxRanks), 48)
  assert.equal(starterRanks(['prism', 'vortex']).homing, 1)
  assert.equal(starterRanks(['prism', 'vortex']).singularity, 1)
  assert.equal(MODS.recall.max, 1)
  assert.equal(MODS.pierce.max, 1)
  assert.ok(Object.values(MODS).every((m) => m.rarity !== 'unique' || m.max === 1))
})
test('each open card uses its own roll and the correct tier weights at every level boundary', () => {
  for (const [low, high, a, b, c] of [
    [1, 10, 70, 25, 5],
    [11, 25, 60, 32, 8],
    [26, 50, 50, 40, 10],
    [51, 75, 40, 45, 15],
    [76, 120, 30, 50, 20],
  ]) {
    assert.deepEqual(odds(low), [a, b, c])
    assert.deepEqual(odds(high), [a, b, c])
    let seq = [0, 0, (a + 0.1) / 100, 0, (a + b + 0.1) / 100, 0]
    assert.deepEqual(rarity(deal(modRanks(), low, () => seq.shift())), ['normal', 'rare', 'unique'])
  }
})
test('early lucky draws never cancel level guarantees, even on the last reroll', () => {
  for (const [level, expected] of [
    [5, ['rare']],
    [10, ['unique', 'rare']],
    [15, ['rare', 'rare']],
    [20, ['unique', 'unique', 'unique']],
    [25, ['rare', 'rare']],
    [30, ['unique', 'rare']],
    [35, ['rare', 'rare']],
    [40, ['unique', 'unique', 'unique']],
    [60, ['unique', 'unique', 'unique']],
  ]) {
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
  assert.deepEqual(rarity(run.offer).slice(0, 2), ['unique', 'rare'])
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
  run.xp = 12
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
