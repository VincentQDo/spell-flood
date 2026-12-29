import assert from 'node:assert/strict'
import test from 'node:test'
import { Run } from './sim.js'
import { Trial } from '../tests/fixtures/trial.js'
import { Sandbox } from './sandbox.js'
import { Rift } from '../tests/fixtures/rift.js'
import { HEROES } from './heroes.js'
import { applyElement, tickElements } from './elements.js'

const frame = 1 / 60
const reactions = (run) => run.events.filter((e) => e.type === 'reaction').map((e) => e.reaction)

// Isolate the projectile and status clocks so targets cannot move or attack.
function fly(run, frames) {
  for (let i = 0; i < frames; i++) {
    run.time += frame
    run.moveShots(frame)
  }
}

function ticks(run, count) {
  for (let i = 0; i < count; i++) {
    run.time += 0.25
    tickElements(run, 0.25)
  }
}

test('Shatter spends chill, retains the Blast bonus and launches five terminal splinters', () => {
  const run = new Run()
  const e = run.spawn('king', 340, 360)
  const neighbor = run.spawn('brute', 550, 360)
  neighbor.chill = 1
  run.trigger(['frost', 'blast'], e.x, e.y, 0)
  assert.deepEqual(reactions(run), ['shatter'])
  assert.equal(e.chill, 0)
  assert.equal(e.maxHp - e.hp, 12 + 42)
  assert.equal(run.shots.length, 5)
  assert.ok(run.shots.every((s) => s.art === 'frost' && !s.runes.length && s.hit.has(e.id)))
  assert.equal(neighbor.hp, neighbor.maxHp)
  fly(run, 60)
  assert.ok(neighbor.hp < neighbor.maxHp)
  assert.equal(run.shots.length, 0)
  assert.equal(run.reactions, 1)
})

test('Thermal shock works in either order and spends both statuses to slow neighbors', () => {
  for (const pair of [
    ['ember', 'frost'],
    ['frost', 'ember'],
  ]) {
    const run = new Run()
    const e = run.spawn('king', 500, 300)
    const other = run.spawn('brute', 610, 300)
    run.trigger(pair, e.x, e.y, 0)
    assert.deepEqual(reactions(run), ['steam'])
    assert.equal(e.chill, 0)
    assert.equal(e.burn, 0)
    assert.ok(e.slow >= 2)
    assert.ok(other.slow >= 2)
    assert.equal(run.pools.length, 1)
  }
})

test('Blast then Toxin primes a survivor. A later blast detonates two stacks', () => {
  const run = new Run()
  const e = run.spawn('king', 480, 300)
  run.trigger(['blast', 'toxin'], e.x, e.y, 0)
  assert.equal(run.reactions, 0)
  assert.equal(e.venom, 1)
  const before = e.hp
  run.trigger(['toxin', 'blast'], e.x, e.y, 0)
  assert.deepEqual(reactions(run), ['flashover'])
  assert.equal(before - e.hp, 14 + 28 + 28)
  assert.deepEqual([e.venom, e.poisonTime, e.contagious], [0, 0, false])
})

test('Flashover caps at three venom stacks, cannot recurse and respects the reaction cooldown', () => {
  const run = new Run()
  const origin = run.spawn('king', 500, 350)
  const neighbor = run.spawn('brute', 550, 350)
  for (let i = 0; i < 10; i++) applyElement(run, origin, 'toxin')
  applyElement(run, neighbor, 'toxin')
  assert.equal(origin.venom, 3)
  applyElement(run, origin, 'ember')
  assert.equal(origin.maxHp - origin.hp, 36)
  assert.equal(neighbor.maxHp - neighbor.hp, 36)
  assert.equal(neighbor.venom, 1)
  assert.equal(origin.venom, 0)
  applyElement(run, origin, 'toxin')
  assert.equal(origin.venom, 1)
  assert.deepEqual(reactions(run), ['flashover'])
  run.time += 0.41
  applyElement(run, origin, 'blast')
  assert.equal(origin.venom, 0)
  assert.equal(run.reactionCounts.flashover, 2)
})

test('Conduction poisons at most two additional targets beyond normal Chain range', () => {
  const run = new Run()
  const e = run.spawn('king', 500, 350)
  const others = [660, 680, 700].map((x) => run.spawn('brute', x, 350))
  run.trigger(['toxin', 'chain'], e.x, e.y, 0)
  assert.deepEqual(reactions(run), ['conduct'])
  assert.equal(e.venom, 1)
  assert.deepEqual(
    others.map((target) => target.venom || 0),
    [1, 1, 0],
  )
  assert.deepEqual(
    others.map((target) => target.maxHp - target.hp),
    [13, 13, 0],
  )
})

test('Refraction consumes a Prism mark without stripping unrelated chill', () => {
  const run = new Run()
  const e = run.spawn('king', 500, 350)
  e.chill = 1
  run.projectile('prism', 400, 350, 0, ['chain'])
  fly(run, 8)
  assert.deepEqual(reactions(run), ['spectrum'])
  assert.equal(e.marked, 0)
  assert.equal(e.chill, 1)
  assert.equal(run.shots.length, 3)
  assert.ok(run.shots.every((s) => s.art === 'prism' && !s.runes.length && s.hit.has(e.id)))
})

test('venom spreads to only three neighbors on death and stops after one hop', () => {
  const run = new Run()
  const origin = run.spawn('wisp', 320, 300)
  const nearby = [0, -32, 32, 48].map((dy) => run.spawn('wisp', 420, 300 + dy))
  const distant = run.spawn('wisp', 520, 300)
  applyElement(run, origin, 'toxin')
  run.damage(origin, 99, '#ffffff')
  assert.deepEqual(
    nearby.map((e) => e.venom || 0),
    [1, 1, 1, 0],
  )
  run.damage(nearby[0], 99, '#ffffff')
  assert.equal(distant.venom || 0, 0)
  assert.equal(run.events.filter((e) => e.type === 'spores').length, 1)
  const target = run.spawn('king', 1000, 400)
  for (let i = 0; i < 6; i++) applyElement(run, target, 'toxin')
  ticks(run, 14)
  assert.equal(target.maxHp - target.hp, 12 * 9)
  assert.equal(target.venom, 0)
  assert.equal(target.contagious, false)
})

test('a crossing shot carries fire beyond its pool, then burn and the field both expire', () => {
  const run = new Run()
  const e = run.spawn('king', 800, 360)
  run.trigger(['ember'], 400, 360, 0)
  const shot = run.projectile('pierce', 200, 360, 0, [])
  fly(run, 8)
  assert.ok(!shot.lit)
  fly(run, 20)
  assert.ok(shot.lit)
  fly(run, 40)
  assert.equal(e.burn, 1.75)
  const before = e.hp
  ticks(run, 7)
  assert.equal(e.burn, 0)
  assert.equal(before - e.hp, 7 * 4)
  assert.equal(run.pools.length, 1)
  ticks(run, 1)
  assert.equal(run.pools.length, 0)
  const next = run.projectile('pierce', 200, 360, 0, [])
  fly(run, 68)
  assert.ok(!next.lit)
  assert.equal(e.burn, 0)
})

test('Ricochet fires the second rune at the initial impact and three further stops', () => {
  const run = new Run()
  const targets = [180, 380, 580, 780, 980].map((x) => run.spawn('brute', x, 365))
  run.trigger(['ricochet', 'toxin'], targets[0].x, 365, 0, targets[0])
  fly(run, 150)
  assert.deepEqual(
    targets.map((e) => e.venom || 0),
    [1, 1, 1, 1, 0],
  )
  assert.equal(run.events.filter((e) => e.type === 'element' && e.rune === 'toxin').length, 4)
  assert.equal(run.shots.length, 0)
})

test('Prism splits three ways, each crystal carrying the remaining rune to a distinct foe', () => {
  const run = new Run()
  const foes = [0, -1.02, 1.02].map((a) =>
    run.spawn('brute', 640 + Math.cos(a) * 260, 360 + Math.sin(a) * 260),
  )
  run.trigger(['prism', 'toxin'], 640, 360, 0)
  assert.equal(run.shots.length, 3)
  assert.equal(new Set(run.shots.map((s) => s.target.id)).size, 3)
  for (const s of run.shots) assert.deepEqual(s.runes, ['toxin'])
  fly(run, 50)
  assert.ok(foes.every((e) => e.marked > 0 && e.venom === 1))
  ticks(run, 10)
  assert.ok(foes.every((e) => e.marked === 0))
})

test('v3 checkpoints for every hero gain only the bonus runes already earned', () => {
  const old = ['fork', 'recall', 'blast', 'frost', 'chain', 'pierce', 'vortex', 'orbit']
  for (const [hero, { pair }] of Object.entries(HEROES)) {
    const order = [...pair, ...old.filter((id) => !pair.includes(id))]
    for (const wave of [1, 2, 3, 4, 5, 6]) {
      const legacy = {
        version: 3,
        hero,
        seed: 819,
        difficulty: 'normal',
        wave,
        status: 'reward',
        perfects: 2,
        elapsed: wave * 31,
        time: 31,
        uid: 90,
        score: 2450,
        kills: 31,
        waveHits: 0,
        player: { hp: 4, x: 620, y: 320, dx: 1, dy: 0 },
        runes: [...pair].reverse(),
        unlocked: order.slice(0, wave + 2),
        upgrades: Array(wave - 1).fill('power'),
        choices: ['haste', 'heart', 'dash'],
      }
      const extras = ['ricochet', 'ember', 'toxin', 'prism'].slice(0, [0, 0, 1, 2, 2, 3, 4][wave])
      const expected = { ...legacy, version: 4, unlocked: [...legacy.unlocked, ...extras] }
      const migrated = Run.restore(legacy).snapshot()
      assert.deepEqual(migrated, expected)
      assert.deepEqual(Run.restore(migrated).snapshot(), expected)
    }
  }
})

function incoming(run) {
  run.shots.push({
    id: ++run.uid,
    hostile: true,
    source: 'archer',
    kind: 'enemy',
    life: 1,
    x: run.player.x + 4,
    y: run.player.y,
    vx: -240,
    vy: 0,
    r: 7,
  })
}

test('legacy loadouts can still resolve a perfect dodge', () => {
  for (const run of [new Run(), new Trial(), new Rift(20261231), new Sandbox({ arena: 'final' })]) {
    run.cast = 100
    run.levels.surge = 0
    run.runes = ['fork', 'frost']
    run.moveHero(frame, { x: 1, dash: true })
    const hp = run.player.hp
    const enemy = run.spawn('king', run.player.x + 120, run.player.y)
    incoming(run)
    incoming(run)
    run.moveShots(frame)
    assert.equal(run.player.hp, hp)
    assert.equal(run.perfects, 1)
    assert.equal(run.score, 50)
    assert.equal(run.shots.length, 1)
    const [shot] = run.shots
    assert.ok(shot.parry && !shot.hostile && shot.kind === 'bolt')
    assert.deepEqual(shot.runes, ['frost'])
    assert.equal(shot.target, enemy)
    assert.equal(run.events.find((e) => e.type === 'perfect').parried, true, run.constructor.name)
    fly(run, 10)
    assert.ok(enemy.chill > 0)
    assert.equal(run.shots.length, 0)
  }
})

test('residual invulnerability alone cannot capture an arrow', () => {
  const run = new Run()
  run.player.invuln = 0.1
  incoming(run)
  run.moveShots(frame)
  assert.equal(run.shots.length, 0)
  assert.equal(run.perfects, 0)
})
