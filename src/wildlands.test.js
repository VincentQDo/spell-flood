import assert from 'node:assert/strict'
import test from 'node:test'
import { Wildlands } from './wildlands.js'
import { Sandbox } from './sandbox.js'
import { camera, inView } from './worldArt.js'

const dt = 1 / 60
const visible = (run) =>
  run.enemies.filter((e) => Math.abs(e.x - run.player.x) < 1280 && Math.abs(e.y - run.player.y) < 720)

test('all three opening populations are distinct, active enemies within the initial view', () => {
  for (const [threat, count] of Object.entries({
    training: 460,
    onslaught: 1220,
    cataclysm: 1480,
  })) {
    const run = new Wildlands({ threat })
    assert.equal(run.legion, false)
    assert.equal(run.arena, 'wildlands')
    assert.equal(run.snapshot(), null)
    assert.deepEqual(run.world, { width: 8192, height: 6144 })
    assert.deepEqual([run.player.x, run.player.y], [4096, 3072])
    assert.equal(visible(run).length, count)
    assert.equal(new Set(run.enemies.map((e) => e.id)).size, count)
    assert.equal(new Set(run.enemies.map((e) => e.type)).size, 9)
    for (const e of run.enemies) {
      assert.ok(e.hp > 0 && Math.hypot(e.x - 4096, e.y - 3072) >= 315)
      for (const other of run.nearby(e.x, e.y, 52)) {
        if (other !== e) assert.ok(Math.hypot(other.x - e.x, other.y - e.y) > e.r + other.r)
      }
    }
    run.step(dt)
    assert.ok(run.enemies.every((e) => e.age === dt && e.vx ** 2 + e.vy ** 2 > 0))
  }
  const ordinary = new Sandbox()
  assert.equal(ordinary.world, null)
  assert.equal(ordinary.enemies.length, 66)
})

test('Legion opens with 2,440 real, separated combatants on every threat', () => {
  for (const threat of ['training', 'onslaught', 'cataclysm']) {
    const run = new Wildlands({ threat, legion: true })
    run.zoomIndex = 0
    const view = camera(run)
    assert.equal(run.legion, true)
    assert.equal(run.immortal, false)
    assert.equal(view.zoom, 0.375)
    assert.equal(run.enemies.length, 2440)
    assert.equal(new Set(run.enemies.map((e) => e.id)).size, run.enemies.length)
    assert.ok(visible(run).length >= 2100)
    for (const e of run.enemies) {
      assert.ok(inView(view, e.x, e.y) && e.hp > 0 && e.speed > 0)
      assert.ok(Math.hypot(e.x - run.player.x, e.y - run.player.y) >= 315)
      for (const other of run.nearby(e.x, e.y, 52))
        if (other !== e) assert.ok(Math.hypot(e.x - other.x, e.y - other.y) >= e.r + other.r)
    }
    run.step(dt)
    assert.ok(run.enemies.every((e) => e.age === dt && e.vx ** 2 + e.vy ** 2 > 0))
  }
})

test('Legion sustains 2,000 in the widest view through movement, Nova and the Moonwell pulse', () => {
  for (const [threat, pair, hero] of [
    ['training', ['toxin', 'blast'], 'hero'],
    ['onslaught', ['prism', 'orbit'], 'tempest'],
    ['cataclysm', ['ricochet', 'ember'], 'hero'],
  ]) {
    const run = new Wildlands({ legion: true, threat, hero, pair, immortal: true, seed: 619 })
    run.zoomIndex = 0
    camera(run)
    if (threat === 'training') {
      // The strongest environmental attack sweeps a radius of 1,500.
      run.litSites = 4
      for (const site of run.sites.slice(0, 4)) site.active = true
    }
    assert.ok(run.fireNova() && run.useSkill())
    for (let i = 0; i < 180; i++) {
      run.events.length = 0
      run.step(dt, { x: 1, y: i < 90 ? 1 : -1, dash: i % 80 === 0 })
      const view = camera(run, dt)
      let count = 0
      for (const e of run.enemies) if (e.hp > 0 && inView(view, e.x, e.y)) count++
      assert.ok(count >= 2000, `${threat} tick ${i} had ${count} visible enemies`)
      assert.ok(run.enemies.length <= run.enemyLimit)
    }
    assert.ok(run.kills > 100)
    assert.ok(run.player.x > 4850)
    if (threat === 'training') assert.ok(run.homecoming)
  }
})

test('Legion recruitment stays deterministic when the camera zooms or the build changes', () => {
  const a = new Wildlands({ seed: 103, legion: true })
  const b = new Wildlands({ seed: 103, legion: true })
  for (const run of [a, b]) {
    run.zoomIndex = run === a ? 0 : 3
    run.configure({ power: 'max', pair: ['fork', 'chain'] })
    for (let i = 0; i < 50; i++) {
      run.step(dt, { x: -1, dash: i === 0 })
      camera(run, dt)
    }
  }
  assert.equal(a.legion, true)
  assert.equal(a.kills, b.kills)
  assert.deepEqual(a.enemies, b.enemies)
  assert.deepEqual(a.events, b.events)
})

test('dashing through a mob clears a lane and damages each target only once', () => {
  const run = new Wildlands()
  run.cast = run.nextPack = Infinity
  run.levels.surge = 0 // Isolate the physical cleave from Slipstream's spell.
  const p = run.player
  const foe = run.spawn('wisp', p.x + 100, p.y)
  const brute = run.spawn('brute', p.x + 130, p.y)
  const out = run.spawn('wisp', p.x, p.y + 220)
  brute.hp = brute.maxHp = 1000
  run.step(dt, { x: 1, dash: true })
  assert.equal(foe.hp, 0)
  assert.ok(brute.hp < 1000)
  const after = brute.hp
  for (let i = 0; i < 10; i++) run.step(dt, { x: 1 })
  assert.equal(run.events.filter((e) => e.type === 'cleave').length, 1)
  assert.equal(brute.hp, after)
  assert.equal(out.hp, out.maxHp)
  assert.ok(p.x > 4096 + 180)
})

test('the director retains offscreen pursuit and only recycles outside the widest view', () => {
  const run = new Wildlands()
  const [near, far] = run.enemies
  near.x = run.player.x + 1730
  far.x = run.player.x + 1950
  const before = run.kills
  run.time = 1
  run.direct()
  assert.ok(run.enemies.includes(near))
  assert.equal(near.x, run.player.x + 1730)
  assert.ok(!run.enemies.includes(far))
  assert.equal(run.kills, before)
  assert.equal(far.hp, 0)
  assert.ok(!run.nearby(far.x, far.y, 1).includes(far))
  // The compacted grid must visit targets in the same order as a clean
  // rebuild. A different order would change chained hits and loot rolls.
  const index = () => ({
    bins: run.grid.used.map((cell) => run.grid.bins[cell].map((e) => e.id)),
    warders: run.grid.warders.map((e) => e.id),
    maxRadius: run.grid.maxRadius,
  })
  const compacted = index()
  run.reindex()
  assert.deepEqual(compacted, index())
})

test('live changes preserve the expedition, sites activate once, and bosses use world coordinates', () => {
  const run = new Wildlands({ immortal: true })
  const first = run.sites[0]
  run.player.x = first.x
  run.player.y = first.y
  run.step(dt)
  assert.ok(run.siteHaste)
  assert.equal(run.litSites, 1)
  run.configure({ power: 'run', pair: ['chain', 'prism'] })
  run.step(dt)
  assert.equal(run.litSites, 1)
  assert.equal(run.events.filter((e) => e.type === 'shrine').length, 1)
  assert.ok(run.siteHaste)
  assert.deepEqual(run.runes, ['chain', 'prism'])
  run.time = 11
  run.step(dt)
  assert.ok(run.boss)
  assert.ok(Math.hypot(run.boss.x - run.player.x, run.boss.y - run.player.y) >= 530)
  assert.equal(run.boss.type, 'knight')
  run.damage(run.boss, 100000, '#ffffff')
  assert.equal(run.bosses, 1)
  assert.ok(run.nextBoss > 11 && run.nextBoss < 30)
})

test('a moving Wildlands battle stays populated and bounded independently of camera zoom', () => {
  const run = new Wildlands()
  run.view = { x: 0, y: 0, w: 1, h: 1, zoom: 0.75 }
  let seen = 0
  for (let i = 0; i < 240; i++) {
    if (i === 90) run.fireNova()
    run.step(dt, { x: 1, dash: i % 70 === 0 })
    assert.ok(run.enemies.length <= run.enemyLimit)
    assert.ok(run.drops.length <= 8)
    seen += visible(run).length
    run.events.length = 0
  }
  assert.ok(run.kills > 100)
  assert.ok(seen / 240 > 600)
  assert.ok(run.player.x > 5500)
  assert.ok(run.enemies.every((e) => e.hp > 0 && e.x > 0 && e.x < 8192 && e.y > 0 && e.y < 6144))
})
