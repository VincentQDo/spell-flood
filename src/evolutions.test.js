import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { equip } from './armory.js'
import { EVOLUTIONS, evolutionIds } from './evolutionCatalog.js'
import { saveExpedition, loadExpedition } from './expeditionSave.js'
import { castCraft, castWeapon, tickCraft } from './spellcraft.js'
import { applyElement, firePatch, igniteShot, tickElements } from './elements.js'
import { awakenedStar } from './weapons.js'
import { wardState } from './mobs.js'
import { createSpellDemo } from './spellPreview.js'
import { MODS, maxRanks } from './modifiers.js'
import {
  advance,
  chooseEvolution,
  deal,
  enableProgress,
  learn,
  nextMilestone,
  reroll,
  setModifiers,
  xpCost,
} from './progression.js'
import { claimReward, rewardOffer, settleRewards } from './rewards.js'
import { legacyRules } from '../tests/legacy-rules.mjs'

const copy = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const resume = (run) => Campaign.loadCampaign(copy(run))
const tiers = (hand) => hand.choices.map((id) => MODS[id].rarity)
function card(level, seed = 211) {
  const run = new Campaign(seed)
  run.level = level - 1
  run.deals = level - 2
  run.xp = xpCost(run.level)
  advance(run)
  return run
}
function evolved(id, mods = {}) {
  const run = card(10)
  assert.ok(learn(run, run.offer.choices[1]))
  assert.ok(chooseEvolution(run, id))
  setModifiers(run, mods)
  return run
}
function foe(run, dx = 0, dy = 0, type = 'brute') {
  const e = run.spawn(type, 1000 + dx, 1100 + dy)
  e.hp = e.maxHp = 10000
  return e
}
function strike(run, target) {
  run.reindex()
  awakenedStar(run, { target, cast: 4 })
}
const damage = (e) => e.maxHp - e.hp

test('level 5 is the only two-Rare hand, and rerolls restore each draft once', () => {
  let run = card(5)
  assert.equal(nextMilestone(2, run.mods, run.rules), 'Lv 5 · 2 Rares · Pick 1')
  for (let i = 0; i <= 3; i++) {
    const hand = run.offer
    assert.deepEqual(tiers(hand), ['rare', 'rare', 'normal'])
    assert.equal(new Set(hand.choices).size, 3)
    assert.equal(run.rerolls, 3 - i)
    run = resume(run)
    assert.deepEqual(run.offer, hand)
    assert.equal(reroll(run), i < 3)
    if (i < 3) assert.ok(run.offer.choices.every((id) => !hand.choices.includes(id)))
  }
  const old = run.mods
  const key = run.offer.choices[2]
  assert.ok(learn(run, key))
  assert.equal(learn(run, key), false)
  assert.deepEqual(run.mods, { ...old, [key]: old[key] + 1 })
  assert.equal(run.xp, 0)
  for (const level of [2, 3, 4, 10, 15]) {
    const hand = card(level).offer
    assert.deepEqual(tiers(hand).slice(1), ['normal', 'normal'])
  }
})

test('opening hand honors caps, fallback groups and legacy drafts', () => {
  const draw = (ranks) => deal({ ...maxRanks, ...ranks }, 5, () => 0, false, [], undefined, 211)
  assert.deepEqual(draw({ pierce: 0, recall: 0, haste: 0 }).choices, ['recall', 'pierce', 'haste'])
  assert.deepEqual(tiers(draw({ fork: 0, power: 0, haste: 0 })), ['rare', 'normal', 'normal'])
  assert.deepEqual(tiers(draw({ power: 0, haste: 0 })), ['normal', 'normal'])
  const old = Campaign.loadCampaign(legacyRules(copy(new Campaign())))
  old.level = 4
  old.xp = xpCost(4)
  advance(old)
  assert.deepEqual(tiers(resume(old).offer), ['rare', 'normal', 'normal'])
  learn(old, old.offer.choices[0])
  old.level = 9
  old.xp = xpCost(9)
  advance(old)
  assert.ok(old.awakened)
  learn(old, old.offer.choices[1])
  const restored = resume(old)
  assert.ok(restored.awakened)
  assert.equal(restored.evolution, null)
  assert.equal(restored.evolutionPending, false)
})

test('level 10 card precedes evolution, more XP and the pending wave reward', () => {
  let run = new Campaign(145)
  run.level = 9
  run.xp = xpCost(9) + xpCost(10) + 1
  run.kills = run.killGoal
  run.clearWave()
  advance(run)
  assert.equal(run.level, 10)
  assert.ok(reroll(run))
  run = resume(run)
  assert.equal(run.awakened, false)
  assert.equal(chooseEvolution(run, 'starcaller'), false)
  const { deals, rerolls, time } = run
  assert.ok(learn(run, run.offer.choices[2]))
  assert.equal(run.offer, null)
  assert.ok(run.evolutionPending)
  assert.equal(advance(run), null)
  assert.equal(settleRewards(run), undefined)
  assert.equal(rewardOffer(run), null)
  assert.equal(claimReward(run, 'power'), false)
  run = resume(run)
  run.step(0.1, { right: true })
  assert.equal(run.time, time)
  assert.equal(run.level, 10)
  assert.equal(run.deals, deals)
  assert.equal(chooseEvolution(run, '__proto__'), false)
  assert.ok(chooseEvolution(run, 'stormweaver'))
  assert.equal(chooseEvolution(run, 'pyromancer'), false)
  run = resume(run)
  assert.equal(run.evolution, 'stormweaver')
  assert.equal(run.rerolls, rerolls)
  assert.equal(run.deals, deals + 1)
  assert.equal(run.level, 11)
  assert.equal(run.xp, 1)
  learn(run, run.offer.choices[1])
  assert.equal(rewardOffer(run).kind, 'upgrade')
  assert.equal(new Campaign(run.seed).evolution, null)
})

test('malformed gear cannot smuggle a power or skip the level 10 choice', () => {
  for (const run of [card(5), card(10), evolved('voidbinder')]) {
    const save = copy(run)
    const gear = save.spellbook.gear
    for (const patch of [
      { evolution: 'typo' },
      { evolution: 'constructor' },
      { evolutionPending: true },
      { awakened: !gear.awakened },
      { evolutionPending: 0 },
    ]) {
      const bad = structuredClone(save)
      Object.assign(bad.spellbook.gear, patch)
      assert.throws(() => Campaign.loadCampaign(bad))
    }
    delete save.rules
    assert.throws(() => Campaign.loadCampaign(save))
  }
  const pending = card(10)
  learn(pending, pending.offer.choices[1])
  const bad = copy(pending)
  bad.spellbook.gear.evolutionPending = false
  assert.throws(() => Campaign.loadCampaign(bad))
})

test('Sandbox saves the original or any evolution and rejects pending and unknown powers', () => {
  const sandbox = new Wildlands({ population: 100 })
  enableProgress(sandbox)
  for (const id of [null, ...evolutionIds]) {
    equip(sandbox, { evolution: id })
    const save = saveExpedition(sandbox)
    assert.equal(loadExpedition(save).evolution, id)
    save.spellbook.gear.evolutionPending = true
    assert.throws(() => loadExpedition(save))
    save.spellbook.gear.evolutionPending = false
    save.spellbook.gear.evolution = 'evil'
    assert.throws(() => loadExpedition(save))
  }
})

test('every fourth accepted primary evolves once, including cast 20 with both Mythics', () => {
  for (const id of evolutionIds) {
    let run = evolved(id, { fork: 2, echo: 1, mirror: 1, recall: 1, pierce: 1 })
    const target = foe(run)
    run.reindex()
    run.rewards.relics = ['gate', 'comet']
    run.rewards.ranks = { gate: 1, comet: 1 }
    run.weaponCasts = 19
    run.hasRoom = () => false
    assert.equal(castWeapon(run, target), false)
    assert.equal(run.weaponCasts, 19)
    assert.equal(damage(target), 0)
    delete run.hasRoom
    castCraft(run, 0, run.player, 1, true)
    assert.equal(run.weaponCasts, 19)
    assert.ok(castWeapon(run, target))
    assert.equal(run.weaponCasts, 20)
    assert.equal(run.events.filter((e) => e.type === 'evolution' && e.evolution === id).length, 1)
    assert.equal(run.events.filter((e) => e.type === 'gate').length, 1)
    assert.equal(run.rewards.strike.delay, 0.35)
    assert.equal(run.rewards.strike.x, target.x)
    tickCraft(run, 0.349)
    assert.ok(run.rewards.strike)
    tickCraft(run, 0.001)
    assert.equal(run.rewards.strike, null)
    assert.equal(run.weaponCasts, 20)
    assert.equal(run.events.filter((e) => e.type === 'evolution').length, 1)
  }
})

test('Starcaller resolves core, edge, capped nearest targets and defenses', () => {
  const run = evolved('starcaller')
  const target = foe(run)
  const core = foe(run, 34 * run.spellReach)
  const rim = foe(run, 34 * run.spellReach + 0.01)
  const edge = foe(run, 92 * run.spellReach + target.r)
  const outside = foe(run, 92 * run.spellReach + target.r + 0.1)
  strike(run, target)
  assert.deepEqual([target, core, rim, edge, outside].map(damage), [36, 29, 19, 19, 0])
  setModifiers(run, { magnify: 5 })
  strike(run, target)
  assert.equal(damage(outside), 19)
  assert.equal(damage(rim), 38)
  const extras = Array.from({ length: 9 }, () => foe(run, -1))
  run.enemies.reverse()
  strike(run, target)
  assert.deepEqual(extras.map(damage), [29, 29, 29, 29, 29, 29, 29, 0, 0])
  const other = evolved('starcaller')
  const boss = foe(other, 0, 0, 'knight')
  foe(other, 94, 0, 'warder')
  strike(other, boss)
  assert.equal(damage(boss), Math.round(36 * 0.65))
})

test('Stormweaver chains to five unvisited bodies, respecting range, walls and reactions', () => {
  const run = evolved('stormweaver')
  const six = Array.from({ length: 6 }, (_, i) => foe(run, i * 208))
  const dead = foe(run, -10)
  dead.hp = 0
  const pack = foe(run, 20)
  pack.approaching = true
  strike(run, dead)
  assert.ok(!run.events.some((e) => e.type === 'evolution'))
  strike(run, six[0])
  assert.deepEqual(six.map(damage), [25, 20, 17, 14, 11, 0])
  assert.equal(damage(pack), 0)
  assert.equal(run.events.find((e) => e.type === 'evolution').path.length, 10)
  const range = evolved('stormweaver')
  const origin = foe(range)
  const far = foe(range, 300)
  strike(range, origin)
  assert.equal(damage(far), 0)
  setModifiers(range, { chain: 5, homing: 1, toxin: 1 })
  origin.marked = 2
  origin.venom = 1
  strike(range, origin)
  assert.equal(damage(far), 20)
  assert.equal(range.reactionCounts.spectrum, 1)
  assert.equal(range.reactionCounts.conduct, undefined)
  range.time += 0.5
  strike(range, origin)
  // Poison reaches the second direct link. Both contacts conduct once.
  assert.equal(range.reactionCounts.conduct, 2)
  const blocked = evolved('stormweaver')
  // Pillar x=3676–3744, y=2548–2628.
  const start = foe(blocked, 2630, 1480)
  const screened = foe(blocked, 2790, 1480)
  const clear = foe(blocked, 2440, 1480)
  strike(blocked, start)
  assert.equal(damage(screened), 0)
  assert.equal(damage(clear), 20)
})

test('Voidbinder snapshots before moving, caps pulls and keeps the spatial grid and charge locks', () => {
  const run = evolved('voidbinder', { singularity: 1 })
  const center = foe(run)
  const mobile = foe(run, 170)
  const old = foe(run, -100)
  const boss = foe(run, 0, 73, 'knight')
  const charging = foe(run, 0, 44)
  const archer = foe(run, 0, -40, 'archer')
  charging.state = 'charge'
  archer.state = 'aim'
  strike(run, center)
  assert.equal(mobile.x, 1128)
  assert.equal(old.x, 942)
  assert.equal(old.cell, run.grid.key(old.x, old.y))
  assert.equal(run.grid.bins[old.cell][old.slot], old)
  assert.equal(boss.y, 1173)
  assert.equal(charging.y, 1144)
  assert.equal(archer.y, 1060)
  assert.equal(center.x, 1000)
  const blocked = evolved('voidbinder')
  const first = foe(blocked, 2630, 1480)
  const screened = foe(blocked, 2790, 1480)
  strike(blocked, first)
  assert.equal(damage(screened), 0)
  assert.equal(screened.x, 3790)
})

test('Pyromancer caps contacts and shares a field clock and ignition across both legs', () => {
  const run = evolved('pyromancer')
  const group = Array.from({ length: 7 }, (_, i) => foe(run, i * 10))
  strike(run, group[0])
  assert.deepEqual(group.map(damage), [12, 12, 12, 12, 12, 12, 0])
  assert.equal(run.mods.ember, 0)
  assert.equal(run.pools.length, 1)
  const patch = run.pools[0]
  assert.equal(patch.life, 0.75)
  const bolt = { x: 1000, y: 1100, r: 5, craft: { phase: 'back' } }
  igniteShot(run, bolt)
  assert.ok(bolt.lit)
  firePatch(run, patch.x + 40, patch.y, 125, 2)
  strike(run, group[0])
  assert.equal(patch.life, 2)
  assert.equal(patch.r, 125)
  assert.equal(run.pools.length, 1)
  for (let i = 0; i < 15; i++) firePatch(run, i * 50, 100, 30, 1)
  assert.equal(run.pools.length, 12)
  for (const ember of [0, 5]) {
    const sim = evolved('pyromancer', { ember })
    const target = foe(sim)
    strike(sim, target)
    sim.dotTick = 0.001
    const loaded = resume(sim)
    for (const game of [sim, loaded]) {
      for (let i = 0; i < 300; i++) tickElements(game, 1 / 60)
      assert.equal(game.pools.length, 0)
      assert.equal(game.enemies[0].burn, 0)
    }
    assert.equal(target.hp, loaded.enemies[0].hp)
  }
})

test('Frostkeeper suppresses a ward before damage, preserves longer slows and respects charge locks', () => {
  for (const reverse of [true, false]) {
    const run = evolved('frostkeeper', { absolute: 1, blast: 1 })
    const target = foe(run)
    target.elite = 'iron'
    const boss = foe(run, 20, 0, 'knight')
    boss.state = 'charge'
    boss.vx = 100
    boss.freezeGuard = 0.85
    const crab = foe(run, 90, 0, 'warder')
    const slow = foe(run, 120)
    slow.slow = slow.chill = 2.5
    if (reverse) run.enemies.reverse()
    strike(run, target)
    assert.equal(damage(target), 23)
    assert.equal(wardState(crab), 'suppressed')
    assert.equal(target.chill, 1.2)
    assert.equal(boss.chill, 0.45)
    assert.equal(boss.freezeGuard, 0.85)
    assert.equal(boss.vx, 100)
    assert.equal(slow.slow, 2.5)
    assert.equal(boss.frozen ?? 0, 0)
    applyElement(run, target, 'blast')
    assert.equal(run.reactionCounts.shatter, 1)
    crab.hp = crab.maxHp / 2
    assert.equal(wardState(crab), 'broken')
  }
  const run = evolved('frostkeeper')
  const burning = foe(run)
  burning.burn = 1
  strike(run, burning)
  assert.equal(run.reactionCounts.steam, 1)
  assert.equal(burning.chill, 1.2)
  assert.equal(burning.burn, 0)
})

test('five-cast previews use the live primary cadence without mutating their source', () => {
  for (const id of evolutionIds) {
    const source = evolved(id, maxRanks)
    const before = copy(source)
    const demo = createSpellDemo(source)
    let effects = 0
    while (!demo.ended) {
      demo.step()
      effects += demo.run.events.filter((e) => e.type === 'evolution').length
    }
    assert.equal(demo.run.weaponCasts, 5)
    assert.equal(effects, 1, EVOLUTIONS[id].name)
    assert.deepEqual(copy(source), before)
  }
})

test('Stormweaver yields reserved Echo slots to a complete fan under saturation', () => {
  for (const slots of [0, 2, 3]) {
    const run = evolved('stormweaver', {
      fork: 5,
      chain: 5,
      toxin: 5,
      homing: 1,
      mirror: 1,
      echo: 1,
    })
    const target = foe(run)
    target.marked = 1
    run.weaponCasts = 3
    run.shots.length = 256 - 28 - slots
    assert.ok(castWeapon(run, target))
    assert.equal(run.reactionCounts.spectrum, 1)
    assert.equal(target.marked, 0)
    assert.equal(damage(target), 25)
    tickCraft(run, 0.3)
    assert.equal(run.shots.length, slots === 2 ? 254 : 256)
    assert.equal(run.weaponCasts, 4)
    assert.equal(run.events.filter((e) => e.type === 'evolution').length, 1)
  }
})

test('a lit Recall bolt, the Pyromancer field and burn survive the same checkpoint', () => {
  const run = evolved('pyromancer', { recall: 1 })
  const target = foe(run)
  run.player.x = 700
  run.player.y = 1100
  run.weaponCasts = 3
  run.reindex()
  assert.ok(castWeapon(run, target))
  for (let i = 0; i < 30 && run.shots[0].craft.phase !== 'back'; i++) {
    run.elapsed = run.time = (i + 1) / 60
    tickElements(run, 1 / 60)
    run.moveShots(1 / 60)
  }
  const loaded = resume(run)
  assert.equal(loaded.shots[0].craft.phase, 'back')
  assert.equal(loaded.shots[0].lit, true)
  assert.deepEqual(loaded.pools, run.pools)
  assert.equal(loaded.enemies[0].burn, target.burn)
  for (const game of [run, loaded]) {
    for (let i = 0; i < 90; i++) {
      game.elapsed = game.time += 1 / 60
      tickElements(game, 1 / 60)
      game.moveShots(1 / 60)
    }
  }
  assert.equal(loaded.log.damage, run.log.damage)
  assert.deepEqual(loaded.pools, [])
  assert.equal(loaded.weaponCasts, 4)
})
