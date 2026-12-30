import assert from 'node:assert/strict'
import test from 'node:test'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { bossPose } from './encounterPoses.js'
import { crown, gapAngle, inCrown, nextBossAttack, sweepDirection } from './bossPatterns.js'
import { camera } from './worldArt.js'
import { phoneFrame } from './viewport.js'

const tick = 1 / 60
function trial(type, phase = 0) {
  const run = new Campaign(123)
  const e = run.spawn(type, run.player.x - 285, run.player.y)
  Object.assign(e, { attackCD: 0, age: 1, phase })
  run.moveEnemies(tick)
  return { run, e }
}

function advance(run, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    run.moveHero(tick, {})
    run.moveEnemies(tick)
    run.moveShots(tick)
  }
}

function resume(run) {
  const save = JSON.parse(JSON.stringify(run.saveCampaign()))
  return Campaign.loadCampaign(save)
}

test('the first charge locks, permits a sidestep and exposes the Knight for 1.1s', () => {
  for (const dodge of [true, false]) {
    const { run, e } = trial('knight')
    assert.equal(e.aim[0].kind, 'charge')
    assert.equal(e.windup, 0.72)
    const original = structuredClone(e.aim)
    const hp = run.player.hp
    for (let i = 0; i < 15; i++) {
      run.moveHero(tick, dodge ? { y: 1 } : {})
      run.moveEnemies(tick)
    }
    assert.deepEqual(e.aim, original)
    for (let i = 0; i < 110 && e.state !== 'rest'; i++) run.moveEnemies(tick)
    assert.equal(e.state, 'rest')
    assert.equal(e.timer, 1.1)
    assert.equal(run.player.hp, dodge ? hp : hp - 1)
    advance(run, 1.2)
    assert.equal(e.aim.length, 5)
    assert.equal(e.windup, 0.64)
  }
})

test('wave six and the second Sandbox Knight alternate marked flanks after the crack', () => {
  for (const run of [new Campaign(4321), new Wildlands({ resuming: true })]) {
    if (run.sandbox) run.bosses = 2
    else run.wave = 6
    const e = run.spawn('knight', run.player.x - 250, run.player.y)
    e.age = 1
    e.hp = Math.floor(e.maxHp / 2)
    run.moveEnemies(tick)
    assert.equal(e.pattern, 'change')
    advance(run, 0.75)
    const choices = []
    for (const phase of [1, 3]) {
      e.phase = phase
      nextBossAttack(run, e)
      assert.equal(e.pattern, 'flare')
      assert.equal(e.windup, 0.9)
      assert.ok(run.warnings.every((w) => w.flare))
      assert.equal(bossPose(e, {}).clip, 'secondary')
      const rays = structuredClone(e.aim)
      choices.push(Math.sign(rays[2].ty - e.y))
      e.frozen = 0.35
      run.moveEnemies(0.3)
      assert.equal(e.timer, 0.9)
      assert.deepEqual(e.aim, rays)
      e.frozen = 0
      run.release(e)
      assert.equal(e.timer, 1.1)
      assert.equal(run.shots.filter((s) => s.caster === e.id).length, 5)
      run.shots.length = 0
    }
    assert.deepEqual(choices, [1, -1])
  }
})

test('locked crown, sweep hit eligibility and one-time reversal survive checkpoints', () => {
  let { run, e } = trial('king', 2)
  assert.equal(e.pattern, 'orbit')
  assert.equal(e.windup, 1.2)
  assert.equal(bossPose(e, {}).clip, 'secondary')
  const start = gapAngle(e)
  const hp = run.player.hp
  const check = () => {
    const copy = resume(run)
    assert.equal(copy.boss.pattern, e.pattern)
    assert.equal(copy.boss.timer, e.timer)
    assert.equal(copy.boss.crownHit, e.crownHit)
    assert.equal(copy.boss.crownStart, e.crownStart)
    run = copy
    e = copy.boss
  }
  check()
  e.hp = Math.floor(e.maxHp / 2)
  advance(run, 1.35)
  assert.equal(e.pattern, 'sweep')
  assert.ok(gapAngle(e) > start)
  assert.equal(e.crownHit, true)
  check()
  advance(run, 2.35)
  assert.equal(e.pattern, 'recovery')
  assert.equal(run.player.hp, hp - 1)
  check()
  advance(run, 1.35)
  assert.equal(e.pattern, 'change')
  check()
  advance(run, 0.8)
  assert.equal(e.aim[0].kind, 'circle')
  assert.ok(e.aim.length > 1)
  assert.equal(e.windup, 1.08)
  advance(run, 2.2)
  assert.equal(e.pattern, 'orbit')
  assert.equal(sweepDirection(e), -1)
  check()
  advance(run, 1.3)
  assert.ok(gapAngle(e) < e.crownStart)
})

test('a walking exit reaches the safe hub in each corner on both phases', () => {
  for (const x of [96, 8096])
    for (const y of [96, 6048])
      for (const enraged of [false, true]) {
        const run = new Campaign()
        Object.assign(run.player, { x, y, moving: true, dx: x === 96 ? -1 : 1, dy: 0 })
        const e = run.spawn('king', x === 96 ? 450 : 7740, y === 96 ? 450 : 5694)
        Object.assign(e, { enraged, phase: enraged ? 1 : 2 })
        nextBossAttack(run, e)
        const distance = Math.hypot(e.crownX - x, e.crownY - y)
        assert.ok(distance < run.walkSpeed * e.windup)
        for (let i = 0; i < 60; i++) {
          run.moveHero(tick, { x: e.crownX - run.player.x, y: e.crownY - run.player.y })
          run.moveEnemies(tick)
        }
        assert.ok(!inCrown(e, run.player))
        assert.equal(e.pattern, 'orbit')
        const hp = run.player.hp
        advance(run, 2.7)
        assert.equal(run.player.hp, hp)
      }
})

test('crown boundaries wrap and use the hero radius, including safe inner and outer limits', () => {
  const e = { crownX: 0, crownY: 0, crownStart: Math.PI - 0.04, pattern: 'orbit' }
  const probe = (angle, radius) =>
    inCrown(e, {
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle),
      r: 13,
    })
  assert.ok(!probe(-Math.PI + 0.2, 160))
  assert.ok(!probe(0, crown.inner - 13))
  assert.ok(!probe(0, crown.outer + 13))
  assert.ok(probe(0, crown.inner - 12))
  assert.ok(probe(0, crown.outer + 12))
  assert.ok(probe(gapAngle(e) + crown.halfGap - 0.04, 160))
})

test('offscreen and simultaneous bosses wait, defeating one cancels only its attack', () => {
  const run = new Campaign()
  camera(run, 0, true, phoneFrame(390, 844))
  const p = run.player
  const first = run.spawn('king', p.x + 510, p.y)
  first.attackCD = 0
  run.moveEnemies(tick)
  assert.equal(first.state, 'move')
  first.x = p.x + 280
  const other = run.spawn('knight', p.x - 295, p.y)
  other.attackCD = 0
  run.moveEnemies(tick)
  assert.equal(first.state, 'aim')
  assert.equal(other.state, 'move')
  run.release(first)
  run.telegraph(other, 'arrow')
  run.release(other)
  run.damage(first, 100000)
  run.moveShots(tick)
  assert.equal(run.shots.length, 5)
  assert.ok(run.shots.every((s) => s.caster === other.id))
})

test('malformed sweep checkpoints cannot smuggle damage or unbounded timers', () => {
  const { run } = trial('king', 2)
  const save = JSON.parse(JSON.stringify(run.saveCampaign()))
  const actor = save.battle.enemies[0]
  for (const patch of [
    { pattern: 'sweep' },
    { crownX: -200 },
    { crownHit: true },
    { crownStart: 5000 },
  ]) {
    const copy = structuredClone(save)
    Object.assign(copy.battle.enemies[0], patch)
    assert.throws(() => Campaign.loadCampaign(copy))
  }
  assert.equal(actor.pattern, 'orbit')
})

// Hold back Orin's weapon so the checks isolate the boss's attack and
// escape geometry without introducing damage rolls or encounter timers.
function duel(wave, type, phase = 0, difficulty = 'normal') {
  const run = new Campaign(352, difficulty)
  run.wave = wave - 1
  run.startWave()
  run.cast = 2
  const p = run.player
  Object.assign(p, { moving: true, dx: 0, dy: 1 })
  const e = run.spawn(type, p.x - 280, p.y)
  Object.assign(e, { age: 1, phase, attackCD: 0 })
  nextBossAttack(run, e)
  return { run, e }
}

test('the Knight predicts a steady strafe but never corrects a committed charge', () => {
  for (const difficulty of ['normal', 'hard']) {
    for (const turn of [false, true]) {
      const { run, e } = duel(3, 'knight', 0, difficulty)
      const hp = run.player.hp
      const lock = structuredClone(e.aim)
      assert.equal(lock[0].kind, 'charge')
      assert.ok(e.windup >= 0.6)
      for (let i = 0; i < 120 && e.state !== 'rest'; i++) {
        run.moveHero(tick, turn && i >= 14 ? { y: -1 } : { y: 1 })
        run.moveEnemies(tick)
        if (e.state === 'aim') assert.deepEqual(e.aim, lock)
      }
      assert.equal(e.state, 'rest')
      assert.equal(e.timer, 1.1)
      assert.equal(e.x, lock[0].tx)
      assert.equal(e.y, lock[0].ty)
      assert.equal(run.player.hp, turn ? hp : hp - 1)
    }
  }
})

test('late ground strikes mark a straight route and leave a walking exit on either side', () => {
  for (const [wave, type, phase, count] of [
    [12, 'knight', 3, 4],
    [15, 'king', 1, 5],
  ]) {
    for (const difficulty of ['normal', 'hard']) {
      for (const dir of [-1, 0, 1]) {
        const { run, e } = duel(wave, type, phase, difficulty)
        const hp = run.player.hp
        const line = structuredClone(e.aim)
        assert.equal(line.length, count)
        assert.ok(line.every((a) => a.kind === 'circle' && a.x === line[0].x))
        assert.equal(run.warnings.length, count)
        for (let i = 0; i < 80 && e.state === 'aim'; i++) {
          run.moveHero(tick, dir && i > 14 ? { x: dir } : { y: 1 })
          run.moveEnemies(tick)
          if (e.state === 'aim') assert.deepEqual(e.aim, line)
        }
        assert.equal(e.state, 'rest')
        const impacts = run.events.filter((ev) => ev.type === 'burst')
        assert.deepEqual(
          impacts.map(({ x, y, r }) => [x, y, r]),
          line.map(({ x, y, r }) => [x, y, r]),
        )
        assert.equal(run.player.hp, dir ? hp : hp - 2)
      }
    }
  }
})

test('both Kings open with the crown and a player can brake in the hub on Master', () => {
  for (const wave of [9, 15]) {
    const { run, e } = duel(wave, 'king', 0, 'hard')
    assert.equal(e.pattern, 'orbit')
    const hp = run.player.hp
    assert.ok(e.windup > 1)
    for (let i = 0; i < 60; i++) {
      run.moveHero(tick, e.crownY - run.player.y > 5 ? { y: 1 } : {})
      run.moveEnemies(tick)
    }
    advance(run, 2.6)
    assert.equal(run.player.hp, hp)
    assert.equal(e.pattern, 'recovery')
  }
})

test('late ground warnings survive checkpoints, and defeating a caster cancels its release', () => {
  const { run, e } = duel(12, 'knight', 3)
  run.moveEnemies(0.34)
  const replay = resume(run)
  assert.deepEqual(replay.warnings, run.warnings)
  assert.equal(replay.boss.timer, e.timer)
  replay.damage(replay.boss, 100000)
  assert.equal(replay.warnings.length, 0)
  replay.moveEnemies(1)
  assert.ok(!replay.events.some((event) => event.type === 'burst' && event.source === 'knight'))
})

test('Sandbox Training retains the old King opener while Cataclysm previews late patterns', () => {
  for (const threat of ['training', 'onslaught', 'cataclysm']) {
    const run = new Wildlands({ resuming: true, threat })
    const e = run.spawn('king', run.player.x - 270, run.player.y)
    nextBossAttack(run, e)
    if (threat === 'training') assert.equal(e.aim[0].kind, 'arrow')
    else assert.equal(e.pattern, 'orbit')
    const knight = run.spawn('knight', run.player.x + 270, run.player.y)
    e.hp = 0
    knight.phase = 3
    nextBossAttack(run, knight)
    assert.equal(knight.aim[0].kind, threat === 'cataclysm' ? 'circle' : 'arrow')
  }
})

test('later flares switch flanks around the ground strike and match their painted lanes', () => {
  const directions = []
  for (const phase of [1, 5]) {
    const { run, e } = duel(12, 'knight', phase)
    // Compare the central ray to the locked heading with and without the
    // half-health flank offset at the same position and approach velocity.
    const before = Math.atan2(e.dy, e.dx)
    e.phase = phase
    e.enraged = true
    nextBossAttack(run, e)
    assert.equal(e.pattern, 'flare')
    const rays = structuredClone(e.aim)
    const middle = rays[2]
    directions.push(Math.sign(Math.atan2(middle.ty - e.y, middle.tx - e.x) - before))
    run.release(e)
    assert.equal(run.shots.length, rays.length)
    for (const [i, s] of run.shots.entries()) {
      assert.ok(Math.abs(Math.hypot(s.vx, s.vy) - 540) < 1e-8)
      const a = rays[i]
      assert.ok(Math.abs(Math.atan2(s.vy, s.vx) - Math.atan2(a.ty - a.y, a.tx - a.x)) < 1e-8)
    }
  }
  assert.deepEqual(directions, [1, -1])
})
