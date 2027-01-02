import test from 'node:test'
import assert from 'node:assert/strict'
import { tickElements } from './elements.js'
import { Run } from './sim.js'
import { Campaign } from './campaign.js'
import { Sandbox } from './sandbox.js'
import { Wildlands } from './wildlands.js'
import { maxRanks, modIds } from './modifiers.js'
import { enableProgress, setModifiers } from './progression.js'
import { castCraft, castWeapon, skillHit, tickCraft } from './spellcraft.js'
import { solid } from './terrain.js'

function arena(ranks, seed = 2) {
  const run = new Run(seed)
  enableProgress(run, ranks)
  return run
}
function dummy(run, x, y = 366, hp = 2000) {
  const e = run.spawn('brute', x, y)
  e.hp = e.maxHp = hp
  return e
}
function advance(run, ticks) {
  for (let i = 0; i < ticks; i++) run.moveShots(1 / 60)
}
const bursts = (run) => run.events.filter((e) => e.type === 'burst' && e.rune === 'blast')
const bounces = (run) => run.events.filter((e) => e.type === 'element' && e.rune === 'ricochet')
const json = (v) => JSON.parse(JSON.stringify(v))

test('Fork fires three immediate returning bolts and one more per added rank', () => {
  for (const rank of [1, 2, 3, 4, 5]) {
    const run = arena({ fork: rank, recall: 1 })
    dummy(run, 960)
    run.castSpell(run.runes)
    assert.equal(run.shots.length, rank + 2)
    assert.equal(new Set(run.shots.map((s) => s.vy)).size, rank + 2)
    assert.ok(run.shots.every((s) => s.craft.phase === 'out' && s.vx > 0))
    advance(run, 200)
    assert.equal(run.shots.length, 0)
    assert.equal(run.events.filter((e) => e.type === 'gate').length, rank + 2)
  }
})

test('Recall explodes at impact, clears the first enemy, hits a newcomer on return and ends', () => {
  const run = arena({ blast: 1, recall: 1 })
  const first = dummy(run, 970)
  run.castSpell(run.runes)
  advance(run, 29)
  assert.equal(run.shots[0].craft.phase, 'back')
  assert.equal(first.hp, first.maxHp - 34)
  assert.equal(bursts(run).length, 1)
  const returning = dummy(run, 750)
  advance(run, 25)
  assert.equal(run.shots.length, 0)
  assert.equal(returning.hp, returning.maxHp - 34)
  assert.equal(first.hp, first.maxHp - 34)
  assert.equal(bursts(run).length, 2)
})

test('The turning enemy can re-enter the return path after separation', () => {
  const run = arena({ recall: 1 })
  const first = dummy(run, 970)
  run.castSpell(run.runes)
  advance(run, 35)
  assert.equal(first.hp, first.maxHp - 20)
  first.x = 780
  advance(run, 15)
  assert.equal(first.hp, first.maxHp - 40)
  assert.equal(run.shots.length, 0)
})

test('Pierce and Blast hit each enemy once per leg, with a fresh leg at the wall', () => {
  const run = arena({ pierce: 1, blast: 1, recall: 1 })
  const enemies = [760, 940, 1120].map((x) => dummy(run, x))
  run.castSpell(run.runes)
  advance(run, 61)
  assert.equal(run.shots[0].craft.phase, 'back')
  assert.ok(enemies.every((e) => e.hp === e.maxHp - 34))
  assert.equal(bursts(run).length, 4)
  advance(run, 65)
  assert.ok(enemies.every((e) => e.hp === e.maxHp - 68))
  assert.equal(bursts(run).length, 7)
  assert.equal(run.shots.length, 0)
})

test('Campaign keeps every piercing blast and direct hit on both legs of Recall', () => {
  const run = new Campaign()
  setModifiers(run, { pierce: 1, blast: 1, recall: 1 })
  const { x, y } = run.player
  const enemies = [dummy(run, x + 160, y), dummy(run, x + 220, y)]
  run.castSpell(run.runes)
  for (let i = 0; i < 200; i++) {
    run.time += 1 / 60
    run.moveShots(1 / 60)
  }
  // Each pass deals 20 direct, 14 from the first blast and 4 from overlap.
  assert.equal(bursts(run).length, 4)
  assert.deepEqual(
    enemies.map((e) => e.maxHp - e.hp),
    [76, 76],
  )
})

test('Campaign splash windows follow each victim, survive saves and expire 150ms after the first hit', () => {
  const run = new Campaign()
  setModifiers(run, { blast: 1 })
  const { x, y } = run.player
  const target = dummy(run, x + 160, y)
  skillHit(run, target, 50, '#fff', run.player)
  assert.equal(target.maxHp - target.hp, 86)
  const saved = json(run.saveCampaign())
  const loaded = Campaign.loadCampaign(saved)
  const first = loaded.enemies[0]
  const next = dummy(loaded, x + 230, y)
  loaded.time = 0.1
  skillHit(loaded, first, 50, '#fff', loaded.player)
  assert.equal(first.maxHp - first.hp, 86 + 59)
  assert.equal(next.maxHp - next.hp, 36)
  loaded.time = 0.15
  skillHit(loaded, first, 50, '#fff', loaded.player)
  assert.equal(first.maxHp - first.hp, 86 + 59 + 86)
  assert.equal(next.maxHp - next.hp, 36 + 9)
  saved.battle.enemies[0].splashAt = saved.time + 1
  assert.throws(() => Campaign.loadCampaign(saved))
})

test('Campaign limits chill amplification while Sandbox keeps full chill and overlapping blasts', () => {
  const campaign = new Campaign()
  const sandbox = new Sandbox({ arena: 'final' })
  enableProgress(sandbox, { blast: 1 })
  setModifiers(campaign, { blast: 1 })
  for (const run of [campaign, sandbox]) {
    const enemy = dummy(run, run.player.x + 100, run.player.y)
    enemy.chill = 1
    run.damage(enemy, 100, '#fff')
    assert.equal(enemy.maxHp - enemy.hp, run.campaign ? 120 : 150)
    enemy.chill = 0
    const hp = enemy.hp
    skillHit(run, enemy, 50, '#fff', run.player)
    skillHit(run, enemy, 50, '#fff', run.player)
    assert.equal(hp - enemy.hp, run.campaign ? 86 + 59 : 86 + 86)
  }
})

test('Ricochet spends its wall bounces before Recall and Event Horizon completes one lap', () => {
  const run = arena({ ricochet: 1, pierce: 1, recall: 1, horizon: 1 })
  castCraft(run, 0)
  advance(run, 60)
  const s = run.shots[0]
  assert.equal(s.craft.walls, 0)
  assert.equal(s.craft.phase, 'out')
  assert.ok(s.vx < 0)
  advance(run, 94)
  assert.equal(s.craft.phase, 'back')
  advance(run, 35)
  assert.equal(s.craft.phase, 'horizon')
  advance(run, 66)
  assert.equal(run.shots.length, 0)
})

test('the Moonwell gate reflects a piercing blast at the face and protects foes behind it', () => {
  const run = new Campaign()
  setModifiers(run, { pierce: 1, ricochet: 1, recall: 1, blast: 1, velocity: 5 })
  const front = dummy(run, 4096, 2800)
  const behind = dummy(run, 4096, 2100)
  castCraft(run, -Math.PI / 2, run.player, 1, true)
  const shot = run.shots[0]
  // A single long step would pass through the entire gate without a sweep.
  run.moveShots(0.4)
  assert.equal(shot.y, 2488 + shot.r)
  assert.ok(shot.vy > 0)
  assert.equal(shot.craft.walls, 0)
  assert.equal(front.maxHp - front.hp, 40 + 29)
  assert.equal(bursts(run).at(-1).y, shot.y)
  advance(run, 120)
  assert.equal(bounces(run).length, 1)
  assert.equal(run.events.filter((e) => e.type === 'gate').length, 1)
  assert.equal(behind.hp, behind.maxHp)
  assert.equal(front.maxHp - front.hp, 40 + 29 + 40 + 7)
  assert.equal(run.shots.length, 0)
})

test('angled wall bounces preserve tangential speed and blocked Recall cannot cross a gate', () => {
  const run = new Campaign()
  setModifiers(run, { ricochet: 1, recall: 1 })
  castCraft(run, -Math.PI / 2 + 0.1)
  const shot = run.shots[0]
  const { vx, vy } = shot
  advance(run, 33)
  assert.equal(shot.vx, vx)
  assert.equal(shot.vy, -vy)
  advance(run, 44)
  assert.equal(shot.craft.phase, 'back')
  Object.assign(run.player, { x: 4096, y: 2100 })
  advance(run, 60)
  assert.equal(run.shots.length, 0)
  assert.equal(shot.y, 2488 + shot.r)
})

test('Ricochet redirects twice to fresh enemies, then Recalls with full damage after reload', () => {
  const run = new Campaign()
  setModifiers(run, { ricochet: 2, recall: 1, blast: 1 })
  dummy(run, 4300, 3072)
  dummy(run, 4300, 3310)
  dummy(run, 4550, 3300)
  dummy(run, 4580, 3460)
  castCraft(run, 0)
  advance(run, 12)
  const save = json(run.saveCampaign())
  const loaded = Campaign.loadCampaign(save)
  assert.deepEqual(json(loaded.saveCampaign()), save)
  save.battle.shots[0].craft.redirected = 'yes'
  assert.throws(() => Campaign.loadCampaign(save))
  for (const game of [run, loaded]) {
    advance(game, 22)
    assert.equal(game.shots[0].craft.phase, 'back')
    dummy(game, 4300, 3180)
    advance(game, 20)
    assert.equal(game.shots.length, 0)
    // The returning blast also splashes the first two foes inside their
    // campaign splash windows. It never redirects to the fourth foe.
    assert.deepEqual(
      game.enemies.map((e) => e.maxHp - e.hp),
      [38, 26, 22, 0, 34],
    )
  }
  assert.equal(bounces(run).length, 2)
})

test('Pierce continues through open ground and redirects only at maximum range', () => {
  const run = new Campaign()
  Object.assign(run.player, { x: 5300, y: 2900 })
  setModifiers(run, { pierce: 1, ricochet: 1 })
  const first = dummy(run, 5700, 2900)
  const second = dummy(run, 5800, 2900)
  const far = dummy(run, 6950, 3140)
  castCraft(run, 0)
  advance(run, 135)
  assert.equal(bounces(run).length, 1)
  assert.ok(Math.abs(bounces(run)[0].x - (5300 + 970 * run.spellReach)) < 1e-6)
  assert.deepEqual(
    [first, second, far].map((e) => e.maxHp - e.hp),
    [20, 20, 13],
  )
  assert.equal(run.shots.length, 0)
})

test('neither Orbit nor Knockback can move a body through the Moonwell foundation', () => {
  const run = new Campaign()
  Object.assign(run.player, { x: 4096, y: 2580 })
  setModifiers(run, { orbit: 5, knockback: 3 })
  const target = dummy(run, 4096, 2530)
  skillHit(run, target, 20, '#fff', run.player)
  assert.ok(target.y < 2530)
  assert.equal(solid(target.x, target.y, target.r), false)
  for (let i = 0; i < 70; i++) {
    advance(run, 1)
    assert.ok(run.shots.every((s) => s.y >= 2488 + s.r))
  }
})

test('Moon Gate and its echo open on the reachable face when a foe backs onto a wall', () => {
  const run = new Campaign()
  run.rewards.ranks.gate = 1
  run.weaponCasts = 4
  setModifiers(run, { echo: 1 })
  const target = dummy(run, 4096, 2580)
  castWeapon(run, target)
  const gate = run.shots.find((s) => s.craft.mythic === 'gate')
  assert.equal(gate.y, 2488 + gate.r)
  advance(run, 22)
  assert.equal(target.maxHp - target.hp, 11 + 7)
})

test('each returning bolt releases its shards exactly once as Event Horizon expires', () => {
  const run = new Campaign()
  setModifiers(run, { recall: 1, horizon: 1, fragmentation: 3 })
  dummy(run, 4330, 3072)
  castCraft(run, 0)
  advance(run, 80)
  assert.deepEqual(
    run.shots.map((s) => s.craft.phase),
    ['horizon'],
  )
  advance(run, 10)
  assert.equal(run.shots.length, 6)
  assert.ok(run.shots.every((s) => s.kind === 'fork' && !s.craft))
  advance(run, 60)
  assert.equal(run.shots.length, 0)
})

test('Absolute Zero adds its freeze chance on top of every Frost rank', () => {
  for (const frost of [0, 1, 5]) {
    const run = arena({ absolute: 1, frost }, 9000)
    const target = dummy(run, 850, 366, 1e6)
    let frozen = 0
    for (let i = 0; i < 1024; i++) {
      target.frozen = target.chill = 0
      run.uid++
      skillHit(run, target, 1, '#fff', run.player)
      if (target.frozen > 0) frozen++
    }
    assert.ok(Math.abs(frozen / 1024 - (0.2 + 0.12 * frost)) < 0.05)
  }
})

test('Velocity adds range and Amplify expands real Blast hits, including wall impacts', () => {
  for (const rank of [0, 1, 2, 3, 4, 5]) {
    const run = new Campaign()
    setModifiers(run, { velocity: rank, magnify: rank, blast: 1 })
    castCraft(run, -Math.PI / 2)
    const s = run.shots[0]
    assert.ok(Math.abs(s.speed * s.life - 970 * run.spellReach * (1 + 0.05 * rank)) < 1e-6)
    const radius = 76 * run.spellReach * (1 + 0.05 * rank)
    const witness = dummy(run, 4096 + radius, 2640)
    witness.x = 4096 + 0.6 * (radius + witness.r - 1)
    witness.y = 2488 + s.r + 0.8 * (radius + witness.r - 1)
    run.grid.move(witness)
    advance(run, 40)
    assert.equal(bursts(run)[0].r, radius)
    assert.equal(witness.maxHp - witness.hp, 14)
  }
})

test('Echo repeats Mirror after 0.3 s. Every fifth primary volley is overcharged', () => {
  const run = arena({ fork: 1, mirror: 1, echo: 1, overcharge: 1 })
  castCraft(run, 0)
  assert.equal(run.shots.length, 6)
  assert.equal(run.shots.filter((s) => s.vx < 0).length, 3)
  advance(run, 17)
  assert.equal(run.shots.length, 6)
  advance(run, 1)
  assert.equal(run.shots.length, 12)
  assert.ok(run.shots.slice(-6).every((s) => s.power === 12))
  for (let i = 0; i < 4; i++) castCraft(run, 0)
  assert.ok(run.shots.slice(-6).every((s) => s.power === 60))
  advance(run, 18)
  assert.ok(run.shots.slice(-6).every((s) => s.power === 36))
  assert.equal(run.craftState.casts, 5)
})

test('Velocity, Amplify, Power, critical damage, Celestial Rain and Knockback stack', () => {
  const run = arena({
    velocity: 4,
    magnify: 2,
    power: 5,
    crit: 10,
    precision: 5,
    celestial: 1,
    knockback: 2,
  })
  const e = dummy(run, 805)
  run.castSpell(run.runes)
  assert.equal(run.shots[0].speed, 1040)
  assert.equal(run.shots[0].r, 10.4)
  advance(run, 10)
  assert.equal(run.events.find((e) => e.type === 'hit').damage, 104)
  assert.equal(run.events.filter((e) => e.type === 'lightning').length, 1)
  assert.ok(e.x > 805)
})

test('Homing bends the flight and one Chain rank adds one distinct secondary target', () => {
  const run = arena({ homing: 3, chain: 2 })
  const targets = [dummy(run, 778, 415), dummy(run, 854, 432), dummy(run, 962, 432)]
  castCraft(run, 0)
  advance(run, 2)
  assert.ok(run.shots[0].vy > 0)
  advance(run, 20)
  assert.equal(run.events.filter((e) => e.type === 'arc').length, 2)
  assert.deepEqual(
    targets.map((e) => e.maxHp - e.hp),
    [20, 11, 11],
  )
})

test('Orbit maintains one star per rank. Fragmentation branches only once', () => {
  const run = arena({ orbit: 3, fragmentation: 3 })
  dummy(run, 878)
  run.castSpell(run.runes)
  advance(run, 23)
  assert.equal(run.shots.filter((s) => s.craft?.phase === 'star').length, 3)
  assert.equal(run.shots.filter((s) => s.kind === 'fork').length, 6)
  advance(run, 180)
  assert.equal(run.shots.length, 3)
  assert.ok(run.shots.every((s) => s.craft.phase === 'star'))
})

test('A bolt can poison, burn, freeze, spread fire and shatter on the same target', () => {
  const run = arena({ ember: 5, toxin: 5, frost: 5, absolute: 1, inferno: 1 })
  const foe = dummy(run, 720)
  const neighbor = dummy(run, 720, 430)
  run.castSpell(run.runes)
  advance(run, 7)
  assert.equal(foe.venom, 1)
  assert.ok(foe.frozen > 0 && foe.chill > 0 && foe.burn > 0)
  assert.ok(neighbor.burn > 0)
  const x = foe.x
  run.moveEnemies(1 / 60)
  assert.equal(foe.x, x)
  run.damage(foe, 3000, '#ffffff')
  assert.equal(run.shots.filter((s) => s.art === 'frost').length, 5)
})

test('Ember and Poison each do more damage per tick at higher ranks', () => {
  for (const rank of [1, 5]) {
    const run = arena({ ember: rank, toxin: rank })
    const target = dummy(run, 710)
    run.castSpell(run.runes)
    advance(run, 6)
    const hp = target.hp
    tickElements(run, 0.25)
    assert.equal(hp - target.hp, rank === 1 ? 7 : 21)
  }
})

test('Death effects stop at one generation and Vampirism heals from actual damage with a cooldown', () => {
  const run = arena({ corpse: 1, vampirism: 1 })
  run.player.hp -= 2
  const origin = dummy(run, 810, 366, 600)
  const victim = dummy(run, 880, 366, 15)
  const beyond = dummy(run, 950)
  run.damage(origin, 9000, '#ffffff')
  assert.equal(run.kills, 2)
  assert.equal(victim.hp, 0)
  assert.equal(beyond.hp, beyond.maxHp)
  assert.equal(run.player.hp, run.player.maxHp - 1)
  run.damage(beyond, 600, '#ffffff')
  assert.equal(run.player.hp, run.player.maxHp - 1)
  advance(run, 181)
  run.damage(beyond, 600, '#ffffff')
  assert.equal(run.player.hp, run.player.maxHp)
})

test('Campaign Vampirism waits eight seconds after healing, including across a checkpoint', () => {
  const run = new Campaign()
  setModifiers(run, { vampirism: 1 })
  run.player.hp -= 2
  const enemy = dummy(run, run.player.x + 200, run.player.y)
  run.damage(enemy, 600, '#fff')
  assert.equal(run.player.hp, run.player.maxHp - 1)
  const saved = json(run.saveCampaign())
  const loaded = Campaign.loadCampaign(saved)
  assert.equal(loaded.craftState.cooldown, 8)
  advance(loaded, 479)
  loaded.damage(loaded.enemies[0], 600, '#fff')
  assert.equal(loaded.player.hp, loaded.player.maxHp - 1)
  advance(loaded, 1)
  loaded.damage(loaded.enemies[0], 600, '#fff')
  assert.equal(loaded.player.hp, loaded.player.maxHp)
  saved.battle.craft.cooldown = 9
  assert.throws(() => Campaign.loadCampaign(saved))
})

test('Singularity pulls and explosion kills cause secondary blasts with Chain Reaction', () => {
  const run = arena({ blast: 2, reaction: 1, singularity: 1 })
  dummy(run, 825)
  const victim = dummy(run, 865, 366, 10)
  const beyond = dummy(run, 900)
  run.castSpell(run.runes)
  advance(run, 18)
  assert.equal(victim.hp, 0)
  assert.ok(beyond.x < 900)
  assert.equal(bursts(run).length, 2)
})

test('Phantom Trail strikes enemies that step behind a bolt', () => {
  const run = arena({ phantom: 1 })
  castCraft(run, 0)
  advance(run, 7)
  const foe = dummy(run, 675)
  advance(run, 10)
  assert.equal(foe.hp, foe.maxHp - 6)
})

test('Checkpoints preserve in-flight modifiers, echo timing, hit sets and delayed trails', () => {
  const run = arena({
    pierce: 1,
    recall: 1,
    echo: 1,
    phantom: 1,
    orbit: 1,
    frost: 5,
    homing: 1,
    velocity: 3,
  })
  run.time = run.elapsed = 1
  dummy(run, 747)
  run.castSpell(run.runes)
  advance(run, 9)
  const save = run.saveCampaign()
  const before = json(save)
  const loaded = Run.loadCampaign(json(save))
  assert.deepEqual(json(loaded.saveCampaign()), before)
  advance(run, 110)
  advance(loaded, 110)
  assert.deepEqual(json(run.saveCampaign()), json(loaded.saveCampaign()))
  assert.deepEqual(json(save), before)
  const invalid = json(save)
  invalid.battle.shots[0].craft.phase = 'loop'
  assert.throws(() => Run.loadCampaign(invalid))
  const invalidEcho = json(save)
  invalidEcho.battle.craft.echoes[0].power = 10000
  assert.throws(() => Run.loadCampaign(invalidEcho))
})

test('Chaos uses a single immediate fan, and Legion keeps branches bounded with all modifiers', () => {
  const chaos = new Sandbox({ power: 'chaos', immortal: true })
  enableProgress(chaos, { fork: 1, recall: 1 })
  chaos.castSpell(chaos.runes)
  assert.equal(chaos.shots.length, 3)
  const run = new Wildlands({ legion: true, power: 'chaos', immortal: true })
  enableProgress(run, maxRanks)
  for (let i = 0; i < 75; i++) {
    run.step(1 / 60, {})
    run.events.length = 0
    assert.ok(run.shots.length <= 220)
    assert.ok(run.craftState.trails.length <= 256)
    assert.ok(run.shots.every((s) => Number.isFinite(s.x + s.y + s.vx + s.vy + s.life)))
  }
  assert.ok(run.kills > 100)
})

test('A Homing hit marks a foe for Refraction from a second Chain target', () => {
  const run = arena({ homing: 1, chain: 1 })
  const marked = dummy(run, 780)
  castCraft(run, 0)
  advance(run, 14)
  assert.equal(marked.marked, 2.5)
  const other = dummy(run, 735)
  castCraft(run, 0)
  advance(run, 9)
  assert.equal(run.reactionCounts.spectrum, 1)
  assert.equal(marked.marked, 0)
  assert.equal(other.marked, 2.5)
  assert.equal(run.shots.filter((s) => s.art === 'prism' && s.kind === 'pierce').length, 3)
})

test('every rank hits a stationary or crossing body at near and far range and on a diagonal', () => {
  for (const fork of [0, 1, 2, 3, 4, 5]) {
    for (const distance of [125, 450, 750]) {
      for (const angle of [0, Math.PI / 2, -Math.PI / 4]) {
        for (const speed of [0, 250]) {
          for (const type of ['bat', 'brute', 'king']) {
            const run = new Campaign(54)
            // Keep all three crossing lanes clear of the Moonwell pillars.
            Object.assign(run.player, { x: 5300, y: 2900 })
            setModifiers(run, { fork, velocity: 1 })
            const x = Math.cos(angle),
              y = Math.sin(angle)
            const target = run.spawn(type, run.player.x + x * distance, run.player.y + y * distance)
            // This fixture moves only the shot clock. Start after the portal
            // opens so a frozen frame contains an actual boss to hit.
            target.age = 1
            target.vx = -speed * y
            target.vy = speed * x
            assert.ok(castWeapon(run, target))
            assert.equal(run.shots.length, fork ? fork + 2 : 1)
            for (let i = 0; i < 60 && target.hp === target.maxHp; i++) {
              target.x += target.vx / 60
              target.y += target.vy / 60
              run.grid.move(target)
              run.moveShots(1 / 60)
            }
            assert.ok(target.hp < target.maxHp, [fork, distance, angle, speed, type].join('/'))
          }
        }
      }
    }
  }
})

test('the outer lane alternates only on accepted rod beats, even across a save before Echo', () => {
  const run = new Campaign(54)
  setModifiers(run, { fork: 2, mirror: 1, echo: 1 })
  const target = dummy(run, run.player.x + 500, run.player.y)
  assert.ok(castWeapon(run, target))
  const angles = (game) => game.shots.map((s) => s.craft.angle)
  const first = angles(run)
  assert.deepEqual(first.slice(0, 4), [0, -0.24, 0.24, -0.48])
  assert.deepEqual(
    first.slice(4),
    first.slice(0, 4).map((n) => n + Math.PI),
  )
  const resumed = Campaign.loadCampaign(json(run.saveCampaign()))
  for (const game of [run, resumed]) {
    const enemy = game.enemies[0]
    const shots = game.shots
    game.shots = Array(255).fill({})
    assert.equal(castWeapon(game, enemy), false)
    game.shots = shots
    assert.equal(game.weaponCasts, 1)
    assert.ok(castWeapon(game, enemy))
    assert.deepEqual(angles(game).slice(8, 12), [0, -0.24, 0.24, 0.48])
    const released = angles(game)
    setModifiers(game, { fork: 5, echo: 1 })
    tickCraft(game, 0.3)
    assert.deepEqual(angles(game).slice(16), released)
    assert.equal(game.weaponCasts, 2)
  }
})

test('all shared effects and pairs allow a complete release with finite motion', () => {
  const run = new Campaign(54)
  const target = dummy(run, run.player.x + 130, run.player.y, 90000)
  let accepted = 0
  for (const [index, id] of modIds.entries()) {
    for (const second of modIds.slice(index)) {
      target.hp = target.maxHp
      target.x = run.player.x + 130
      target.y = run.player.y
      run.grid.move(target)
      run.shots = []
      run.craftState = null
      run.events = []
      setModifiers(run, { [id]: 1, [second]: 1 })
      if (castWeapon(run, target)) accepted++
      assert.equal(run.shots.length, (run.mods.fork ? 3 : 1) * (1 + run.mods.mirror))
      advance(run, 20)
      assert.ok(run.shots.every((s) => Number.isFinite(s.x + s.y + s.life)))
      assert.equal(run.craftState.echoes.length, 0)
    }
  }
  assert.equal(accepted, 34 + 561)
})
