import { legacyRules } from '../tests/legacy-rules.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { formationFor, formations, bearing } from './formations.js'
import { approachCues } from './arrivalArt.js'
import { encounterView } from './arrivals.js'
import { scales, phoneFrame } from './viewport.js'
import { camera, inView } from './worldArt.js'
import { wavePlan, plannedWave } from './sim.js'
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
    while (e.approaching && ticks++ < 12 * 60) {
      const { x, y } = e
      game.moveEnemies(dt)
      assert.ok(Math.abs(Math.hypot(e.x - x, e.y - y) - e.speed * dt) < 1e-7)
    }
    assert.equal(e.approaching, false)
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
      assert.deepEqual(run.schedule, plannedWave(run))
      assert.ok(run.schedule.every((entry) => entry.time <= run.duration))
      seen.add(f.id)
      previous = f.id
      run.startWave()
    }
    assert.equal(seen.size, 7)
  }
  const old = snapshot(new Campaign())
  legacyRules(old)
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

test('a phone casts at the visible crab even when an offscreen archer is closer', () => {
  const run = new Campaign()
  run.frame = phoneFrame(390, 844)
  const { x, y } = run.player
  const archer = run.spawn('archer', x - 520, y)
  archer.attackCD = 0
  run.spawn('king', x - 3000, y)
  run.moveEnemies(dt)
  assert.equal(archer.state, 'move')
  assert.equal(run.weaponTarget(), undefined)
  assert.equal(run.castSpell(run.runes), false)
  const crab = run.spawn('warder', x, y - 610)
  run.moveEnemies(dt)
  assert.equal(run.weaponTarget(), crab)
  assert.ok(run.castSpell(run.runes))
  assert.ok(run.shots.length > 0 && run.shots.every((shot) => shot.vy < 0))
})

test('natural pursuit covers the same distance near Orin, in retreat and far outside the camera', () => {
  for (const type of [
    'bat',
    'wisp',
    'brute',
    'archer',
    'mage',
    'knight',
    'king',
    'warder',
    'burrower',
    'gunner',
    'summoner',
  ]) {
    const run = new Campaign()
    run.frame = phoneFrame(390, 844)
    const p = run.player
    const e = run.spawn(type, p.x, p.y)
    for (const moving of [true, false]) {
      Object.assign(p, { moving, dx: 1, dy: 0 })
      for (const d of [150, 430, 550, 900, 1300, 3000]) {
        const x = p.x - d
        Object.assign(e, { x, y: p.y, attackCD: 10 })
        run.moveEnemies(dt)
        const step = Math.hypot(e.x - x, e.y - p.y)
        assert.ok(Math.abs(step - e.speed * dt) < 1e-7, type + ' at ' + d)
      }
    }
  }
})

test('a retreat can leave a pack behind for several seconds, including across a reload', () => {
  const run = new Campaign()
  run.frame = phoneFrame(390, 844)
  const { x, y } = run.player
  const visible = run.spawn('warder', x - 380, y)
  const hidden = run.spawn('warder', x - 800, y)
  hidden.approaching = true
  run.cast = 1
  for (let i = 0; i < 60 * 6; i++) run.step(dt, { x: 1 })
  assert.equal(hidden.approaching, true)
  assert.ok(visible.x < encounterView(run).x)
  for (const foe of [visible, hidden]) {
    assert.ok(run.player.x - foe.x > 1800)
    assert.equal(foe.hp, foe.maxHp)
  }
  const restored = resume(run)
  for (let i = 0; i < 60; i++) for (const game of [run, restored]) game.step(dt, { x: 1 })
  assert.deepEqual(snapshot(restored), snapshot(run))
})

test('campaign introduces one unaccompanied shield type before mixing it with cantors', () => {
  for (const length of [9, 15]) {
    for (let wave = 1; wave <= 8; wave++) {
      const types = wavePlan(777, wave, length).map((e) => e.type)
      assert.equal(types.filter((t) => t === 'warder').length, wave < 7 ? 0 : wave === 7 ? 1 : 2)
      assert.equal(types.includes('summoner'), wave >= 8)
    }
  }
})

test('running away from the opening front still reveals a scout at walking speed', () => {
  for (const x of [-1, 1]) {
    const run = new Campaign(785)
    run.frame = phoneFrame(390, 844)
    for (let tick = 0; tick < 90 && !run.weaponTarget(); tick++) run.step(dt, { x })
    assert.ok(run.weaponTarget())
    assert.ok(run.time > 0.5, 'scout must walk in from beyond the frame')
  }
})

test('offscreen bosses keep a direction marker clear of the mobile controls after entry', () => {
  const run = new Campaign()
  const { x, y } = run.player
  const boss = run.spawn('knight', x, y)
  const noop = () => {}
  const marks = []
  const context = {
    save: noop,
    restore: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    moveTo: noop,
    lineTo: noop,
    translate: (x, y) => marks.push({ x, y }),
  }
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    const view = camera(run, 0, true, phoneFrame(width, height))
    for (const sign of [-1, 1]) {
      boss.y = y + sign * 1900
      approachCues(context, run, true)
      const marker = marks.pop()
      assert.equal(marker.x, x)
      assert.ok((marker.y - y) * sign > 0)
      const fractionalY = (marker.y - view.y) / view.h
      assert.ok(fractionalY >= 0.2 && fractionalY <= 0.7)
    }
    boss.y = y
    approachCues(context, run, true)
    assert.equal(marks.length, 0)
  }
})

test('an unmodified Orin can outrun ordinary packs in all campaign acts and Endless', () => {
  for (const mode of ['normal', 'relaxed', 'hard']) {
    const run = new Campaign(785, mode)
    for (const wave of [1, 7, 12, 15, 40]) {
      run.wave = wave
      for (const type of ['bat', 'wisp', 'warder', 'brute', 'archer', 'gunner']) {
        const foe = run.spawn(type, run.player.x - 500, run.player.y)
        assert.ok(foe.speed < run.walkSpeed, mode + ' ' + wave + ' ' + type)
      }
    }
  }
})
