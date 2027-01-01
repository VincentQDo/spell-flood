import { legacyRules } from '../tests/legacy-rules.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { loadExpedition, saveExpedition } from './expeditionSave.js'
import { wallHit, walls, solid, freeBody, slideBody } from './terrain.js'
import { detour } from './navigation.js'
import { tickSideSpells } from './sideSpells.js'
import { phoneFrame } from './viewport.js'
import { shrines } from './sites.js'
import { setModifiers } from './rankStats.js'

const dt = 1 / 60
const snapshot = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))

test('gate faces catch a sweep from either side, including an oversized bolt at the plinth', () => {
  assert.deepEqual(wallHit(4096, 2588, 4096, 2088, 10), { t: 0.18, nx: 0, ny: 1 })
  assert.deepEqual(wallHit(4096, 2100, 4096, 2500, 8), { t: 0.3, nx: 0, ny: -1 })
  assert.deepEqual(wallHit(4096, 2501, 4096, 2100, 13.6), { t: 0, nx: 0, ny: 1 })
  assert.equal(wallHit(4096, 2501, 4096, 2600, 13.6), null)
  assert.equal(wallHit(4096, 2501, 4180, 2501, 13), null)
  assert.equal(wallHit(4096, 3072, 5900, 3072, 24), null)
  for (const { x, y } of shrines) assert.equal(solid(x, y, 55), false)
})

test('long wall sweeps include edge bins and clearance across a cell boundary', () => {
  for (const [x, y, tx, ty, r, expected] of [
    [50, 1250, 50, 1910, 0, 1836],
    [8120, 800, 8120, 100, 0, 336],
    [4750, 700, 4750, 0, 0, 208],
    [7300, 5400, 7300, 6144, 0, 5948],
    [8050, 50, 8050, 253, 35, 229],
  ]) {
    const hit = wallHit(x, y, tx, ty, r)
    assert.ok(hit)
    assert.ok(Math.abs(y + (ty - y) * hit.t - expected) < 1e-8)
  }
  assert.equal(wallHit(8050, 50, 8050, 253, 33), null)
})

test('a shared detour updates when the player shifts within a blocked tile or changes radius', () => {
  const scout = { x: 4096, y: 2100, r: 13 }
  function direction(x, y, r) {
    assert.ok(detour(scout, { x, y, r }))
    return Math.sign(scout.dy)
  }
  assert.equal(direction(4320, 2400, 13), -1)
  assert.equal(direction(4330, 2400, 13), 1)
  assert.equal(direction(4300, 2435, 13), -1)
  assert.equal(direction(4300, 2435, 28), 1)
  assert.equal(direction(4300, 2435, 13), -1)
})

test('Orin stops, dashes along the gate, and walks beyond the corner in both modes', () => {
  for (const run of [new Campaign(), new Wildlands({ resuming: true })]) {
    const p = run.player
    for (let i = 0; i < 120; i++) run.moveHero(dt, { y: -1, dash: i === 93 })
    assert.ok(Math.abs(p.y - 2488 - p.r) < 0.01)
    assert.equal(p.moving, false)
    p.cooldown = 0
    run.moveHero(dt, { x: 1, y: -1, dash: true })
    assert.ok(p.x > 4109 && p.y > 2500)
    // The loose course of stones protrudes on the right. Back away and
    // pass the right end of the entire wall, then head up the open lane.
    for (let i = 0; i < 34; i++) run.moveHero(dt, { y: 1 })
    for (let i = 0; i < 76; i++) run.moveHero(dt, { x: 1 })
    for (let i = 0; i < 50; i++) run.moveHero(dt, { y: -1 })
    assert.ok(p.x > 4512 + p.r && p.y < 2488)
    assert.equal(solid(p.x, p.y, p.r), false)
  }
})

test('old checkpoints inside masonry move clear once and keep rewards and kills', () => {
  for (const sandbox of [true, false]) {
    const run = sandbox ? new Wildlands({ population: 100 }) : new Campaign()
    const save = sandbox ? saveExpedition(run) : snapshot(run)
    Object.assign(save.player, { x: 4096, y: 2400 })
    if (!sandbox) delete legacyRules(save).objective
    const load = sandbox ? loadExpedition : (data) => Campaign.loadCampaign(data)
    const restored = load(save)
    const p = restored.player
    assert.equal(solid(p.x, p.y, p.r), false)
    assert.ok(Math.abs(p.y - 2501) < 0.02)
    assert.equal(p.hp, save.player.hp)
    assert.equal(restored.kills, save.kills)
    const again = load(sandbox ? saveExpedition(restored) : snapshot(restored))
    assert.deepEqual([again.player.x, again.player.y], [p.x, p.y])
  }
})

test('auto-fire skips a screened target, arrow warnings and charges stop at cover', () => {
  const run = new Campaign()
  run.frame = phoneFrame(390, 844)
  const p = run.player
  p.y = 2540
  const bow = run.spawn('archer', 4096, 2160)
  assert.equal(run.weaponTarget(), undefined)
  const free = run.spawn('brute', 4096, 2990)
  assert.equal(run.weaponTarget(), free)
  run.telegraph(bow, 'arrow')
  const [ray] = run.warnings
  assert.equal(ray.ty, 2228 - ray.r)
  run.release(bow)
  const hp = p.hp
  for (let i = 0; i < 65; i++) run.moveShots(dt)
  assert.equal(run.shots.length, 0)
  assert.equal(p.hp, hp)
  const bull = run.spawn('brute', 4096, 2050)
  run.telegraph(bull, 'charge')
  assert.equal(bull.aim[0].ty, 2228 - bull.r)
  run.release(bull)
  for (let i = 0; i < 15; i++) run.moveEnemies(dt)
  assert.equal(bull.state, 'rest')
  assert.ok(Math.abs(bull.y - 2228 + bull.r) < 0.01)
})

test('the horde takes a detour past every mapped wall at unchanged walking speed', () => {
  // Exercise a scout, a brute and a king from each accessible cardinal side.
  // Path length is capped well above the widest painted gate.
  let tested = 0
  for (const wall of walls)
    for (const r of [14, 25, 44])
      for (const side of [-1, 1])
        for (const vertical of [true, false]) {
          const x = (wall.left + wall.right) / 2,
            y = (wall.top + wall.bottom) / 2
          const dx = vertical ? 0 : side * ((wall.right - wall.left) / 2 + 160)
          const dy = vertical ? side * ((wall.bottom - wall.top) / 2 + 160) : 0
          const e = { x: x + dx, y: y + dy, r },
            p = { x: x - dx, y: y - dy, r: 13 }
          if (
            solid(e.x, e.y, r) ||
            solid(p.x, p.y, p.r) ||
            p.x < 96 ||
            p.x > 8096 ||
            p.y < 96 ||
            p.y > 6048 ||
            e.x < 24 ||
            e.x > 8168 ||
            e.y < 24 ||
            e.y > 6120
          )
            continue
          tested++
          let i = 0
          while (Math.hypot(p.x - e.x, p.y - e.y) > e.r + p.r + 2) {
            const { x, y } = e
            const d = Math.hypot(x - p.x, y - p.y)
            if (!detour(e, p)) {
              e.dx = (p.x - x) / d
              e.dy = (p.y - y) / d
            }
            e.x += e.dx * 3
            e.y += e.dy * 3
            slideBody(e, x, y)
            freeBody(e)
            assert.ok(!solid(e.x, e.y, r) && Math.hypot(e.x - x, e.y - y) <= 3.002)
            assert.ok(++i < 1200, JSON.stringify({ wall, e, p }))
          }
        }
  assert.ok(tested > 1200)
})

test('Backdraft projects its rear gate to open ground against the Moonwell', () => {
  const run = new Campaign()
  run.level = 3
  run.frame = phoneFrame(390, 844)
  const enemy = run.spawn('brute', 4096, 2550)
  run.sideTimers[0] = 0
  const gates = []
  tickSideSpells(
    run,
    dt,
    () => {},
    (_, angle, point) => gates.push({ angle, ...point }),
  )
  assert.equal(gates.length, 1)
  assert.ok(gates[0].y > 2488 && gates[0].y < enemy.y)
  assert.ok(Math.sin(gates[0].angle) > 0.99)
})

test('Siege gunners leave stone cover at their ordinary speed before locking a fan', () => {
  for (const frame of [phoneFrame(390, 844), phoneFrame(844, 390)]) {
    const run = new Campaign(77)
    run.frame = frame
    run.wave = 3
    run.routes = ['siege']
    run.startWave()
    run.player.y = 2540
    for (const type of ['archer', 'gunner']) {
      const foe = run.spawn(type, 4096, 2160)
      foe.attackCD = 0
      const { x, y, speed } = foe
      run.pursue(foe, dt)
      assert.equal(foe.state, 'move')
      assert.ok(Math.abs(Math.hypot(foe.x - x, foe.y - y) - speed * dt) < 1e-6)
      Object.assign(foe, { x: 4096, y: 2810 })
      run.pursue(foe, dt)
      assert.equal(foe.state, 'aim')
      assert.equal(foe.aim.length, type === 'archer' ? 1 : 3)
      const lock = run.warnings.filter((w) => w.source === type)
      assert.equal(lock.length, foe.aim.length)
      run.release(foe)
      const shots = run.shots.filter((s) => s.source === type)
      for (const [i, shot] of shots.entries()) {
        const lane = lock[i]
        const hit = wallHit(shot.x, shot.y, shot.x + shot.vx * 3, shot.y + shot.vy * 3, shot.r)
        assert.ok(hit)
        assert.ok(Math.abs(lane.tx - (shot.x + shot.vx * 3 * hit.t)) < 1e-5)
        assert.ok(Math.abs(lane.ty - (shot.y + shot.vy * 3 * hit.t)) < 1e-5)
      }
    }
    run.player.x = 4700
    const hp = run.player.hp
    for (let i = 0; i < 80; i++) run.moveShots(dt)
    assert.equal(run.shots.length, 0)
    assert.equal(run.player.hp, hp)
  }
})

test('a reflected Stingtail fan can pierce, explode, bank at the Moonwell and return', () => {
  const run = new Campaign(77)
  run.frame = phoneFrame(390, 844)
  run.wave = 3
  run.routes = ['siege']
  run.startWave()
  setModifiers(run, { fork: 1, pierce: 1, blast: 1, ricochet: 2, recall: 1 })
  const p = run.player
  p.y = 2690
  const gunner = run.spawn('gunner', 4096, 2550)
  gunner.attackCD = 0
  gunner.hp = 9999
  run.reindex()
  run.pursue(gunner, dt)
  run.release(gunner)
  assert.equal(run.shots.length, 3)
  while (run.shots.some((s) => s.hostile && s.y < p.y - 44)) run.moveShots(dt)
  p.dash = 0.1
  p.invuln = 0.3
  const banked = new Set()
  const returning = new Set()
  for (let i = 0; i < 100; i++) {
    run.moveShots(dt)
    for (const shot of run.shots) {
      if (!shot.parry) continue
      assert.equal(solid(shot.x, shot.y, shot.r), false)
      if (shot.craft.walls === 1 && shot.vy > 0) banked.add(shot.id)
      if (shot.craft.phase === 'back') returning.add(shot.id)
    }
  }
  assert.equal(run.perfects, 1)
  assert.equal(banked.size, 3)
  assert.deepEqual(returning, banked)
  assert.ok(run.events.some((e) => e.type === 'hit' && e.reflected))
  assert.ok(run.events.some((e) => e.type === 'burst' && e.rune === 'blast'))
})
