import assert from 'node:assert/strict'
import test from 'node:test'
import { Run } from './sim.js'
import { MOB_STATS, WARD_RADIUS, mobDamage } from './mobs.js'

function arena(type) {
  const run = new Run(73)
  run.schedule = []
  run.cast = 1000
  const e = run.spawn(type, 340, 345)
  e.attackCD = 0
  run.moveEnemies(1 / 60)
  return { run, e }
}

test('four specialist enemies use campaign health, movement and scoring rules', () => {
  for (const [type, [r, hp, speed, points]] of Object.entries(MOB_STATS)) {
    const { run, e } = arena(type)
    assert.deepEqual([e.r, e.hp, e.speed, e.points], [r, hp, speed, points])
    assert.ok(e.x > 340)
    assert.ok(Number.isFinite(e.y))
    run.damage(e, 9999, '#ffffff')
    run.step(1 / 60)
    assert.equal(run.enemies.length, 0)
    assert.equal(run.score, points)
  }
})

test('warder protection has a boundary, cannot stack and falls when chilled or slain', () => {
  const { run, e } = arena('warder')
  const other = run.spawn('warder', e.x, e.y)
  const brute = run.spawn('brute', e.x + WARD_RADIUS + 0.1, e.y)
  assert.equal(mobDamage(run, e, 100), 100)
  assert.equal(mobDamage(run, brute, 100), 100)
  brute.x -= 0.2
  const hp = brute.hp
  run.damage(brute, 20, '#ffffff')
  assert.equal(brute.hp, hp - 13)
  e.slow = 2
  assert.equal(mobDamage(run, brute, 100), 65)
  other.chill = 1
  assert.equal(mobDamage(run, brute, 100), 100)
  other.chill = 0
  run.damage(other, 1000, '#ffffff')
  assert.equal(mobDamage(run, brute, 100), 100)
})

test('burrower marks a fixed exit, punishes standing still and lets a moving player dodge', () => {
  for (const escape of [true, false]) {
    const { run, e } = arena('burrower')
    const [warning] = run.warnings
    assert.equal(warning.kind, 'circle')
    assert.equal(warning.source, 'burrower')
    assert.ok(e.windup >= 1)
    const start = run.player.hp
    for (let frame = 0; frame < 60; frame++) run.step(1 / 60, { x: escape ? 1 : 0 })
    assert.equal(run.player.hp, start)
    assert.equal(run.warnings[0].x, warning.x)
    for (let frame = 0; frame < 3; frame++) run.step(1 / 60)
    assert.deepEqual([e.x, e.y], [warning.x, warning.y])
    assert.equal(run.player.hp, start - (escape ? 0 : 1))
    assert.equal(e.state, 'rest')
    if (!escape) assert.deepEqual(run.lastHit, { source: 'burrower', attack: 'circle' })
  }
})

test('gunner fires three distinct stings along the advertised fan', () => {
  const { run, e } = arena('gunner')
  const paths = run.warnings
  assert.equal(paths.length, 3)
  assert.ok(paths.every((a) => a.kind === 'arrow' && a.progress === 0))
  assert.equal(run.shots.length, 0)
  run.player.x = 75
  run.moveEnemies(e.windup + 0.01)
  assert.equal(run.warnings.length, 0)
  assert.equal(run.shots.length, 3)
  for (const [i, s] of run.shots.entries()) {
    const a = paths[i]
    assert.ok(s.hostile && s.source === 'gunner')
    assert.ok(Math.abs(Math.hypot(s.vx, s.vy) - 290) < 1e-6)
    assert.ok(Math.abs((a.tx - a.x) * s.vy - (a.ty - a.y) * s.vx) < 1e-6)
  }
  assert.equal(new Set(run.shots.map((s) => s.vy)).size, 3)
})

test('summoner raises two escorts per cast, then retires its summon after the second pair', () => {
  const { run, e } = arena('summoner')
  for (let i = 0; i < 2; i++) {
    const sites = run.warnings
    assert.equal(sites.length, 2)
    assert.ok(sites.every((mark) => mark.kind === 'circle' && mark.source === 'summoner'))
    run.release(e)
    for (const [j, escort] of run.enemies.slice(-2).entries()) {
      assert.equal(escort.type, 'wisp')
      assert.deepEqual([escort.x, escort.y], [sites[j].x, sites[j].y])
    }
    e.attackCD = 0
    e.state = 'move'
    run.pursue(e, 1 / 60)
  }
  assert.equal(run.warnings.length, 0)
  assert.equal(run.enemies.length, 5)
})

test('a kill interrupts every warning, including summons and underground strikes', () => {
  for (const type of ['gunner', 'burrower', 'summoner']) {
    const { run, e } = arena(type)
    assert.ok(run.warnings.length > 0)
    e.timer = 0.001
    run.damage(e, 9999, '#ffffff')
    run.step(1 / 60)
    assert.equal(run.warnings.length + run.shots.length + run.enemies.length + run.waveHits, 0)
  }
})
