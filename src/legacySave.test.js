import test from 'node:test'
import assert from 'node:assert/strict'
import fixtures from '../tests/fixtures/saves-2.7.json' with { type: 'json' }
import { createStore, decodeBackup, restore, snapshot } from './saves.js'
import { Campaign } from './campaign.js'
import { claimReward, rewardOffer, setSandboxMythics } from './rewards.js'
import { creditVictory } from './victory.js'
import { maxRanks, modIds } from './modifiers.js'
import { priorHeroes, techniques } from './legacyCatalog.js'

const clone = (data) => JSON.parse(JSON.stringify(data))
const decode = (file) => decodeBackup(JSON.stringify(file))
const total = (ranks) => Object.values(ranks).reduce((a, b) => a + b, 0)
const convert = (input, slot = 'save') => clone(snapshot(restore(slot, clone(input))))
const memory = (saves = {}) => {
  const items = new Map(
    Object.entries(saves).map(([key, value]) => ['speng1.' + key, JSON.stringify(value)]),
  )
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  }
}

test('all 15 weapons and all six zoom indices convert once with the battle intact', () => {
  const weapons = Object.keys(fixtures.campaigns)
  assert.deepEqual(
    weapons,
    Object.values(priorHeroes).flatMap((h) => h.weapons),
  )
  const indices = new Set()
  for (const [weapon, saved] of Object.entries(fixtures.campaigns)) {
    indices.add(saved.battle.viewport.zoomIndex)
    const result = convert(saved)
    const book = result.spellbook
    assert.equal(result.version, 7)
    assert.equal(result.hero, 'hero')
    assert.deepEqual(book.gear.spells, ['gate', 'comet'])
    assert.equal(book.gear.weapon, 'astrolabe')
    assert.equal(book.gear.temper, 0)
    assert.equal(book.gear.awakened, saved.spellbook.gear.awakened)
    assert.equal(book.gear.casts, weapon === 'astrolabe' ? saved.spellbook.gear.casts : 0)
    assert.deepEqual(Object.keys(book.mods), modIds)
    assert.equal(total(book.mods) + result.rewards.mastery, total(saved.spellbook.mods))
    assert.equal(result.battle.viewport.zoomIndex, undefined)
    for (const k of [
      'wave',
      'time',
      'score',
      'kills',
      'seed',
      'difficulty',
      'pacts',
      'pactRemainders',
      'uid',
      'elapsed',
      'shrines',
      'beacon',
    ])
      assert.deepEqual(result[k], saved[k], k)
    for (const k of ['xp', 'level', 'rerolls', 'deals', 'gems'])
      assert.deepEqual(book[k], saved.spellbook[k], k)
    for (const k of ['enemies', 'loot', 'spawnIndex', 'drops'])
      assert.deepEqual(result.battle[k], saved.battle[k], k)
    assert.equal(result.battle.player.dash, saved.battle.player.dash)
    assert.equal(result.battle.skill, 10)
    const kept = saved.battle.shots.filter(
      (s) => weapon === 'astrolabe' || s.hostile || (saved.hero === 'hero' && !s.craft?.primary),
    )
    assert.ok(kept.some((s) => s.hostile))
    assert.deepEqual(result.battle.shots, kept)
    if (saved.hero !== 'hero') {
      assert.equal(result.battle.skillActive, 0)
      assert.deepEqual(result.battle.spirits, [])
      assert.deepEqual(result.battle.marks, [])
      assert.deepEqual(result.battle.craft.echoes, [])
      assert.deepEqual(result.battle.craft.trails, [])
    }
    assert.deepEqual(convert(convert(result)), result)
    const live = restore('save', result)
    live.step(1 / 60, { x: 1 })
    assert.ok(live.player.hp > 0)
  }
  assert.deepEqual([...indices], [0, 1, 2, 3, 4, 5])
})

test('convert the free pair once and compensate every displaced rank', () => {
  const { glaive, maul, rift, longbow } = fixtures.campaigns
  for (const [technique, id] of Object.entries(techniques)) {
    const data = clone(glaive)
    data.spellbook.mods = { power: 2, magnify: 1, [technique]: 1 }
    const { mods } = convert(data).spellbook
    assert.equal(mods.power, 1)
    assert.equal(mods[id], ['fork', 'velocity'].includes(id) ? 2 : 1)
    assert.equal(total(mods), 4)
  }
  assert.equal(convert(rift).spellbook.mods.fork, 5)
  const full = convert(maul)
  assert.deepEqual(full.spellbook.mods, maxRanks)
  assert.equal(full.rewards.mastery, 18)
  assert.equal(new Campaign(full.seed).awakened, false)
  assert.equal(new Campaign(full.seed).rewards.mastery, 0)
  const draft = clone(longbow)
  draft.spellbook.offer.choices = ['haste', 'precision', 'vitality']
  assert.deepEqual(convert(draft).spellbook.offer.choices, ['haste', 'power', 'vitality'])
})

test('old battle buffs expire without healing, charging again or reviving spent shields', () => {
  const { hawk, bulwark, needle } = fixtures.campaigns
  const run = restore('save', hawk)
  assert.deepEqual(run.rewards.relics, ['comet'])
  assert.equal(run.player.hp, 2) // 1/2 → 2/4 after removing Blood Crown
  assert.equal(run.rewards.lens, 'power')
  assert.equal(run.rewards.treasure, 'thunder')
  run.startWave()
  assert.equal(run.rewards.treasure, null)
  assert.equal(run.rewards.lens, 'power')
  const shield = restore('save', bulwark)
  assert.equal(shield.rewards.shield, false)
  assert.deepEqual(shield.rewards.relics, ['light'])
  const paid = restore('save', needle)
  assert.equal(paid.player.hp, needle.player.hp)
  assert.equal(paid.rewards.treasure, 'blood')
})

test('old pending hands settle once, including paid and unpaid final boss branches', () => {
  for (const [name, saved] of Object.entries(fixtures.pending)) {
    const run = restore('save', convert(saved))
    const hand = rewardOffer(run)
    assert.equal(hand.kind, name === 'ordinary' ? 'upgrade' : 'mythic')
    assert.equal(hand.choices.length, 3)
    assert.equal(new Set(hand.choices).size, 3)
    assert.ok(claimReward(run, hand.choices[0], hand.wave, hand.receipt))
    assert.ok(!claimReward(run, hand.choices[0], hand.wave, hand.receipt))
    if (name === 'victory') {
      const completed = restore('save', clone(snapshot(run)))
      assert.equal(completed.rewards.relics.length, 3)
      assert.equal(rewardOffer(completed).kind, 'victory')
      assert.ok(claimReward(completed, 'finish'))
      assert.equal(completed.status, 'won')
      assert.ok(claimReward(run, 'continue'))
    }
    assert.equal(run.wave, saved.wave + 1)
    assert.equal(run.rewards.claimed, saved.wave)
    assert.equal(new Set(run.rewards.relics).size, Math.floor(saved.wave / 3))
  }
})

test('old preset, settings, pacts, compact sandbox, both paid receipt halves and format 3 round-trip', () => {
  for (const missing of ['records', 'mastery']) {
    const source = clone(fixtures.backup)
    if (missing === 'mastery') {
      source.saves.mastery.knightess = { campaign: 4 }
      source.saves.records.normal = { wins: 5, lastVictory: 'paid', score: 2100, wave: 9 }
    }
    const result = decode(source)
    assert.deepEqual(result.armory, { heroes: {}, temper: {}, pacts: ['iron'] })
    assert.equal(result.hero, 'hero')
    assert.deepEqual(result.settings.bindings, { build: 'KeyT' })
    assert.equal(result.settings.zoomIndex, undefined)
    assert.deepEqual(result.daily, source.saves.daily)
    assert.equal(result.modPreset.fork, 5)
    assert.equal(result.modPreset.echo, 1)
    assert.equal(result.modPreset.velocity, 0) // Explicit Sandbox ranks have no free pair
    assert.equal(total(result.modPreset), total(source.saves.modPreset))
    function ignoredWrite() {}
    const run = restore('save', result.save)
    creditVictory(run, result.mastery, result.records, ignoredWrite)
    assert.equal(result.mastery.knightess.campaign, 5)
    assert.equal(result.mastery.hero, undefined)
    assert.equal(result.records.normal.wins, 5)
    assert.equal(result.records.normal.score, 2100)
    assert.equal(result.records.normal.lastVictory, 'paid')
    const world = result.sandbox
    for (const key of ['loot', 'roll', 'elites', 'player', 'time'])
      assert.deepEqual(world[key], source.saves.sandbox[key])
    assert.equal(world.zoomIndex, undefined)
    assert.equal(world.enemies, undefined)
    assert.ok(JSON.stringify(world).length < 3000)
    assert.deepEqual(convert(convert(world, 'sandbox'), 'sandbox'), world)
    const storage = memory()
    const game = createStore(() => storage)
    game.replace(result)
    assert.deepEqual(game.original(), source)
    assert.deepEqual(decode(game.backup()), result)
    const live = restore('sandbox', world)
    assert.ok(setSandboxMythics(live, ['gate', 'crown', 'path']))
    assert.deepEqual(convert(snapshot(live), 'sandbox').mythics, ['gate', 'crown', 'path'])
  }
})

test('pre-rename exports, arena checkpoints and historical roster keys survive', () => {
  const old = decode(fixtures.legacy)
  assert.equal(old.sandbox.version, 7)
  assert.equal(old.sandbox.hero, 'hero')
  assert.equal(old.save.version, 7)
  assert.equal(old.save.hero, 'hero')
  assert.equal(old.save.player.x, 4096)
  assert.equal(old.save.spellbook.mods.pierce, 1)
  assert.equal(old.save.spellbook.mods.fork, 1)
  assert.equal(old.save.spellbook.mods.recall, 0)
  for (const version of [1, 2, 3, 4]) {
    const arena = clone(fixtures.legacy.saves.save)
    arena.version = version
    if (version < 3) {
      delete arena.hero
      arena.unlocked = arena.runes = ['fork', 'recall']
    }
    if (version === 1) delete arena.perfects
    assert.equal(convert(arena).seed, arena.seed)
  }
})

test('validate old ownership, counters, offers, clocks and malformed backups before dropping fields', () => {
  const storage = memory(fixtures.backup.saves)
  const game = createStore(() => storage)
  const before = game.backup().saves
  assert.throws(() => game.replace(decode(fixtures.damaged)))
  assert.deepEqual(game.backup().saves, before)
  for (const edit of [
    (d) => (d.spellbook.mods.fork = 11),
    (d) => (d.spellbook.gear.temper = 4),
    (d) => (d.spellbook.gear.spells[1] = 'halo'),
    (d) => (d.spellbook.gear.timers[1] = 7),
    (d) => (d.battle.viewport.zoomIndex = 6),
    (d) => (d.battle.skill = 14),
    (d) => (d.battle.craft.echoes[1].melee = 'maul'),
    (d) => (d.battle.craft.guard = 4),
    (d) => (d.battle.shots[0].life = 22),
    (d) => (d.rewards.relics = ['dice']),
  ]) {
    const data = clone(fixtures.campaigns.glaive)
    edit(data)
    assert.throws(() => restore('save', data))
  }
  const ordinary = clone(fixtures.pending.ordinary)
  ordinary.rewards.pending.choices.reverse()
  assert.throws(() => restore('save', ordinary))
})

test('on-device update is one-time, keeps the original export and isolates a corrupt slot', () => {
  for (const broken of [null, 'save', 'sandbox']) {
    const storage = memory(fixtures.backup.saves)
    if (broken) storage.setItem('speng1.' + broken, '{"truncated')
    const game = createStore(() => storage)
    assert.deepEqual(game.migrate(), { migrated: true, failed: broken ? [broken] : false })
    const archived = game.original()
    if (broken) assert.equal(archived.damaged[broken], '{"truncated')
    else assert.deepEqual(archived.saves, fixtures.backup.saves)
    for (const slot of ['save', 'sandbox']) {
      if (broken === slot) assert.equal(game.has(slot), false)
      else assert.equal(game.read(slot).version, 7)
    }
    for (let i = 0; i < 2; i++) {
      const again = createStore(() => storage)
      assert.deepEqual(again.migrate(), { migrated: false, failed: false })
      assert.deepEqual(again.original(), archived)
      assert.deepEqual(decode(again.backup()), decode(game.backup()))
    }
  }
})

test('quota denial, failed writes and interrupted imports recover both old slots', () => {
  const storage = memory(fixtures.backup.saves)
  const game = createStore(() => storage)
  const set = storage.setItem
  storage.setItem = (k, v) => {
    if (k === 'speng1.save' && JSON.parse(v).version === 7) throw Error('quota')
    set(k, v)
  }
  assert.deepEqual(game.migrate().failed, ['storage'])
  assert.deepEqual(game.backup().saves, fixtures.backup.saves)
  assert.deepEqual(game.original().saves, fixtures.backup.saves)
  assert.equal(decode(game.backup()).save.version, 7)
  storage.setItem = set
  const journal = ['save', 'sandbox'].map((k) => ['speng1.' + k, storage.getItem('speng1.' + k)])
  storage.setItem('speng1.transaction', JSON.stringify(journal))
  storage.removeItem('speng1.save')
  storage.setItem('speng1.sandbox', 'null')
  const recovered = createStore(() => storage)
  assert.deepEqual(recovered.backup().saves, fixtures.backup.saves)
  assert.equal(storage.getItem('speng1.transaction'), null)
  assert.ok(recovered.migrate().migrated)
  const denied = createStore(() => {
    throw Error('denied')
  })
  assert.equal(denied.available(), false)
  assert.deepEqual(denied.migrate().failed, ['storage'])
})

test('a compact boss keeps its next action, phase and health after the crowd refills', () => {
  const run = restore('sandbox', fixtures.backup.saves.sandbox)
  run.nextBoss = run.time
  run.direct(true)
  const boss = run.boss
  boss.phase = 4
  boss.enraged = true
  boss.hp = Math.floor(boss.maxHp / 3)
  const saved = clone(snapshot(run))
  const resumed = restore('sandbox', saved)
  assert.equal(resumed.boss.phase, 4)
  assert.equal(resumed.boss.enraged, true)
  assert.equal(resumed.boss.hp, boss.hp)
  assert.equal(resumed.player.invuln, 1.5)
  assert.deepEqual(clone(snapshot(resumed)), saved)
  saved.bossEntry.phase = -1
  assert.throws(() => restore('sandbox', saved))
})

test('preserve noncanonical original bytes and explicit Sandbox dismissal', () => {
  const storage = memory(fixtures.backup.saves)
  const bytes = JSON.stringify(fixtures.backup.saves.save, null, 2)
  storage.setItem('speng1.save', bytes)
  storage.setItem('speng1.legion', JSON.stringify(fixtures.backup.saves.sandbox))
  storage.setItem('speng1.sandbox', 'null')
  const game = createStore(() => storage)
  assert.ok(game.migrate().migrated)
  assert.equal(game.original().raw.save, bytes)
  assert.equal(game.has('sandbox'), false)
  assert.equal(storage.getItem('speng1.sandbox'), 'null')
})
