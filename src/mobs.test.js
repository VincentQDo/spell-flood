import assert from 'node:assert/strict'
import test from 'node:test'
import { Run } from './sim.js'
import { Campaign } from './campaign.js'
import { phoneFrame } from './viewport.js'
import { MOB_STATS, WARD_RADIUS, mobDamage, wardState } from './mobs.js'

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

test('ordinary rod bolts can break a crab ward from well outside its field and keep it down on reload', () => {
  const run = new Campaign(919)
  const { x, y } = run.player
  const crab = run.spawn('warder', x + 400, y)
  const ally = run.spawn('brute', crab.x + 100, y)
  assert.ok(crab.x - x > WARD_RADIUS * 2)
  assert.equal(run.mods.frost, 0)
  assert.equal(mobDamage(run, ally, 100), 65)
  for (let cast = 1; cast <= 2; cast++) {
    assert.ok(run.castSpell(run.runes))
    for (let i = 0; i < 60; i++) run.moveShots(1 / 60)
    assert.equal(crab.hp, crab.maxHp - 20 * cast)
    assert.equal(wardState(crab), cast === 1 ? 'active' : 'broken')
  }
  assert.equal(mobDamage(run, ally, 100), 100)
  const loaded = Campaign.loadCampaign(JSON.parse(JSON.stringify(run.saveCampaign())))
  assert.equal(wardState(loaded.enemies[0]), 'broken')
  assert.equal(mobDamage(loaded, loaded.enemies[1], 100), 100)
})

test('Starfall suppresses visible crabs behind a pack without shortening a longer slow', () => {
  const run = new Campaign(919)
  run.frame = phoneFrame(390, 844)
  const { x, y } = run.player
  const ally = run.spawn('brute', x, y + 500)
  const crab = run.spawn('warder', x, y + 600)
  const slowed = run.spawn('warder', x, y - 600)
  const unseen = run.spawn('warder', x + 600, y)
  slowed.slow = 5
  assert.equal(mobDamage(run, ally, 100), 65)
  assert.equal(run.useSkill(), true)
  assert.equal(wardState(crab), 'suppressed')
  assert.equal(mobDamage(run, ally, 100), 100)
  assert.equal(crab.slow, 4)
  assert.equal(slowed.slow, 5)
  assert.equal(wardState(unseen), 'active')
})

test('temporary suppression ends on recovery but half HP permanently cracks each ward independently', () => {
  const { run, e } = arena('warder')
  const other = run.spawn('warder', e.x, e.y)
  const ally = run.spawn('brute', e.x + 70, e.y)
  e.slow = 4
  other.chill = 1
  assert.equal(wardState(e), 'suppressed')
  assert.equal(mobDamage(run, ally, 100), 100)
  e.slow = 0
  assert.equal(mobDamage(run, ally, 100), 65)
  e.hp = e.maxHp / 2
  assert.equal(wardState(e), 'broken')
  assert.equal(mobDamage(run, ally, 100), 100)
  other.chill = 0
  assert.equal(mobDamage(run, ally, 100), 65)
  other.hp = Math.floor(other.maxHp / 2)
  assert.equal(mobDamage(run, ally, 100), 100)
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

test('campaign gunners and summoners keep their speed while strafing, approaching and far away', () => {
  const run = new Campaign(919)
  const dt = 1 / 60
  for (const type of ['gunner', 'summoner']) {
    for (const distance of [200, 400, 600, 1400]) {
      const e = run.spawn(type, run.player.x + distance, run.player.y)
      e.attackCD = 20
      for (const slow of [0, 4]) {
        e.slow = slow
        const { x, y } = e
        run.pursue(e, dt)
        const expected = e.speed * dt * (slow ? 0.38 : 1)
        assert.ok(Math.abs(Math.hypot(e.x - x, e.y - y) - expected) < 1e-8, type)
      }
    }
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
