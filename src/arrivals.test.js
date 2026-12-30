import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { formationFor, formations, bearing } from './formations.js'
import { encounterView } from './arrivals.js'
import { scales, phoneFrame } from './viewport.js'
import { camera, inView } from './worldArt.js'
import { wavePlan } from './sim.js'
import { mobDamage } from './mobs.js'

const dt = 1 / 60
const snapshot = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const resume = (run) => Campaign.loadCampaign(snapshot(run))

test('blocked arrival preserves the cursor, pack, RNG and checkpoint until the next step', () => {
  const run = new Campaign(777)
  run.pacts = ['crosswind', 'retinue']
  run.wave = 5
  run.startWave()
  const { uid } = run
  const roll = run.loot.state()
  const bounds = run.bounds
  run.bounds = { ...bounds, ex: 3900, ex2: 4200, ey: 2950, ey2: 3200 }
  run.step(dt)
  assert.equal(run.spawnIndex, 0)
  assert.equal(run.enemies.length, 0)
  assert.equal(run.uid, uid)
  assert.equal(run.loot.state(), roll)
  run.bounds = bounds
  const restored = resume(run)
  for (const game of [restored, run]) {
    game.step(dt)
    assert.equal(game.spawnIndex, 2)
    assert.equal(game.enemies.filter((e) => e.type === 'brute').length, 1)
    assert.equal(game.enemies.filter((e) => e.type === 'warder').length, 2)
    assert.equal(game.enemies.filter((e) => e.elite === 'swift').length, 2)
    assert.ok(game.enemies.every((e) => e.approaching))
  }
  assert.deepEqual(snapshot(restored), snapshot(run))
})

test('approach gate excludes targeting, effects, wards and attacks through rotation and reload', () => {
  for (const zoomIndex of scales.keys()) {
    const run = new Campaign(619)
    run.zoomIndex = zoomIndex
    run.frame = phoneFrame(390, 844)
    run.step(dt)
    const e = run.enemies[0]
    assert.equal(e.approaching, true)
    assert.equal(run.nearest(e.x, e.y), undefined)
    assert.deepEqual(run.targets(e.x, e.y, 100), [])
    run.damage(e, 1000)
    assert.equal(e.hp, e.maxHp)
    const guard = run.spawn('warder', e.x + 40, e.y)
    guard.approaching = true
    assert.equal(mobDamage(run, e, 100), 100)
    const copy = resume(run)
    assert.equal(encounterView(copy).zoom, 0.75)
    assert.deepEqual(copy.frame, run.frame)
    for (let tick = 0; tick < 48; tick++) {
      for (const game of [run, copy]) {
        if (tick % 6 === 0) {
          game.zoomIndex = (zoomIndex + 2) % scales.length
          game.frame = tick % 12 ? phoneFrame(844, 390) : phoneFrame(390, 844)
        }
        game.step(dt, { x: 1, dash: tick === 5 })
      }
      camera(run, dt, false, run.frame)
    }
    assert.ok(!e.approaching)
    assert.deepEqual(snapshot(copy), snapshot(run))
  }
})

test('stationary first contact crosses the edge once and preserves grace with obsolete zoom settings', () => {
  for (const zoomIndex of scales.keys()) {
    const game = new Campaign()
    game.zoomIndex = zoomIndex
    game.spawnScheduled(game.schedule[0])
    const [e] = game.enemies
    const v = encounterView(game)
    let ticks = 0
    while (e.approaching && ticks++ < 60) game.moveEnemies(dt)
    assert.ok(ticks >= 15 && ticks <= 36)
    assert.ok(inView(v, e.x, e.y, 0.01))
    assert.equal(e.age, 0)
    const hp = game.player.hp
    for (let i = 0; i < 29; i++) {
      game.zoomIndex = (i + zoomIndex) % scales.length
      Object.assign(e, { x: game.player.x, y: game.player.y })
      game.moveEnemies(dt)
      assert.ok(!e.approaching)
      assert.equal(game.player.hp, hp)
    }
  }
})

test('the preview catalog matches the seeded schedule, including Endless and legacy saves', () => {
  const limits = [1, 2, 2, 2, 3, 4, 6]
  for (const seed of [777, 45, 5923, 991, 17]) {
    const run = new Campaign(seed)
    assert.equal(run.finalWave, 15)
    let previous
    const seen = new Set()
    for (let wave = 1; wave <= run.finalWave + 5; wave++) {
      const f = formationFor(seed, wave)
      assert.equal(run.formation.id, f.id)
      assert.notEqual(previous, f.id)
      assert.ok(wave >= limits[formations.indexOf(f)])
      assert.deepEqual(run.schedule, wavePlan(run.seed, run.wave, run.finalWave))
      assert.ok(run.schedule.every((entry) => entry.time <= run.duration))
      seen.add(f.id)
      previous = f.id
      run.startWave()
    }
    assert.equal(seen.size, 7)
  }
  const old = snapshot(new Campaign())
  old.version = 6
  delete old.finalWave
  delete old.rewards
  const game = Campaign.loadCampaign(old)
  assert.equal(game.finalWave, 9)
  const first = game.schedule[0]
  assert.equal(bearing(game, first), Math.atan2((first.y - 360) / 322, (first.x - 640) / 616))
  game.startWave()
  assert.equal(game.rewards.legacy, false)
  for (; game.wave <= 14; game.startWave()) {
    assert.equal(game.duration, 30)
    assert.deepEqual(game.schedule, wavePlan(game.seed, game.wave, 9))
  }
})

test('Pincer has two separate fronts and an escape route even against corner walls', () => {
  const run = new Campaign()
  run.formation = formations.find((f) => f.id === 'pincer')
  for (const [x, y] of [
    [4096, 3072],
    [96, 96],
    [8096, 6048],
    [96, 3072],
  ]) {
    Object.assign(run.player, { x, y })
    run.enemies.length = 0
    run.reindex()
    for (let i = 0; i < 2; i++) {
      run.spawnIndex = i + 1
      run.spawnScheduled(run.schedule[i])
    }
    const [a, b] = run.enemies.map((e) => Math.atan2(e.y - y, e.x - x))
    assert.ok(Math.cos(a - b) < 0.75)
  }
})

test('wide-camera catch-up never projects an enemy behind the caster', () => {
  for (const distance of [900, 1250, 1550, 1850]) {
    const run = new Campaign()
    const e = run.spawn('wisp', run.player.x + distance, run.player.y)
    run.moveEnemies(dt)
    assert.ok(e.x < run.player.x + distance)
    assert.ok(run.castSpell(run.runes))
    assert.ok(run.shots.length > 0 && run.shots.every((s) => s.vx > 0))
  }
})
