import assert from 'node:assert/strict'
import test from 'node:test'
import { Wildlands } from './wildlands.js'
import { enableProgress } from './progression.js'
import { campaignRanks } from './modifiers.js'
import { loadExpedition, saveExpedition } from './expeditionSave.js'
import { phoneFrame } from './viewport.js'
import { Sandbox } from './sandbox.js'
import { camera, inView } from './worldArt.js'

const dt = 1 / 60
const visible = (run) =>
  run.enemies.filter(
    (e) => Math.abs(e.x - run.player.x) < 1280 && Math.abs(e.y - run.player.y) < 720,
  )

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
    assert.equal(view.zoom, 0.75)
    assert.ok(run.enemies.filter((e) => inView(view, e.x, e.y)).length >= 500)
    assert.equal(run.enemies.length, 2440)
    assert.equal(new Set(run.enemies.map((e) => e.id)).size, run.enemies.length)
    assert.ok(visible(run).length >= 2100)
    for (const e of run.enemies) {
      assert.ok(e.hp > 0 && e.speed > 0)
      assert.ok(Math.hypot(e.x - run.player.x, e.y - run.player.y) >= 315)
      for (const other of run.nearby(e.x, e.y, 52))
        if (other !== e) assert.ok(Math.hypot(e.x - other.x, e.y - other.y) >= e.r + other.r)
    }
    run.step(dt)
    assert.ok(run.enemies.every((e) => e.age === dt && e.vx ** 2 + e.vy ** 2 > 0))
  }
})

test('Legion refills from the perimeter after Nova, the Moonwell pulse and a sprint', () => {
  for (const [threat, pair, hero] of [
    ['training', ['toxin', 'blast'], 'hero'],
    ['onslaught', ['prism', 'orbit'], 'hero'],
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
    // Start with a real three-second moving fight. A constant stream of
    // kills can empty the screen faster than reinforcements can walk in.
    let view
    for (let i = 0; i < 360; i++) {
      run.events.length = 0
      if (i === 180) run.cast = Infinity
      run.step(dt, i < 180 ? { x: 1, y: i < 90 ? 1 : -1, dash: i % 80 === 0 } : {})
      view = camera(run, dt)
      assert.ok(run.enemies.length <= run.enemyLimit)
    }
    const count = run.enemies.filter(
      (e) => e.hp > 0 && !e.approaching && inView(view, e.x, e.y),
    ).length
    assert.ok(count >= 500, `${threat} only recovered to ${count} after the barrage`)
    assert.ok(run.kills > 100)
    assert.ok(run.player.x > 4850)
    if (threat === 'training') assert.ok(run.homecoming)
  }
})

test('Legion recruitment reproduces identical geometry, inputs and live build changes', () => {
  const a = new Wildlands({ seed: 103, legion: true })
  const b = new Wildlands({ seed: 103, legion: true })
  for (const run of [a, b]) {
    run.zoomIndex = 0
    run.configure({ power: 'max', pair: ['fork', 'chain'] })
    for (let i = 0; i < 50; i++) {
      if (i === 25) run.zoomIndex = 3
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

test('Sandbox enemies and both bosses keep their own walking speed when outrun', () => {
  for (const type of ['wisp', 'bat', 'brute', 'knight', 'king']) {
    const run = new Wildlands({ resuming: true, population: 100, frame: phoneFrame(390, 844) })
    run.cast = run.nextPack = Infinity
    const p = run.player
    const e = run.spawn(type, p.x - 350, p.y)
    e.attackCD = 100
    const speed = e.speed
    for (let i = 0; i < 240; i++) {
      const { x, y } = e
      run.step(dt, { x: 1 })
      assert.ok(Math.abs(Math.hypot(e.x - x, e.y - y) - speed * dt) < 1e-7, type)
    }
    assert.ok(!inView(camera(run, 0, true), e.x, e.y), type)
  }
})

test('ordinary late Cataclysm bats remain outrunnable even on the fastest roll', () => {
  const run = new Wildlands({ resuming: true, threat: 'cataclysm' })
  run.time = 65
  run.roll = () => 0.99999
  run.deploy('bat', run.player.x + 1000, run.player.y, false, false)
  assert.ok(run.enemies[0].speed < run.walkSpeed)
})

test('an outrun hidden pack frees slots while a distant boss stays put across a save', () => {
  const run = new Wildlands({ resuming: true, population: 100, frame: phoneFrame(390, 844) })
  enableProgress(run, campaignRanks())
  run.time = run.elapsed = 12
  const p = run.player
  const trailer = run.spawn('wisp', p.x - 2400, p.y)
  trailer.approaching = true
  run.summon({ x: p.x - 2200, y: p.y, age: 2, approaching: true })
  const boss = run.boss
  run.direct()
  assert.equal(trailer.hp, 0)
  assert.ok(!run.enemies.includes(trailer))
  assert.equal(run.kills, 0)
  assert.equal(run.score, 0)
  assert.ok(run.enemies.length > 50 && run.enemies.every((e) => e.approaching))
  assert.equal(run.boss, boss)
  const save = saveExpedition(run)
  const restored = loadExpedition(save)
  assert.equal(restored.boss.age, 2)
  assert.equal(restored.boss.x, boss.x)
  assert.ok(restored.boss.approaching)
  restored.step(dt, { x: 1 })
  assert.ok(
    Math.abs(Math.hypot(restored.boss.x - boss.x, restored.boss.y - boss.y) - boss.speed * dt) <
      1e-7,
  )
  save.bossEntry.age = run.time + 2
  assert.throws(() => loadExpedition(save), /Invalid expedition save/)
})

test('a moving hero meets the boss ahead and can escape new Cataclysm fissures', () => {
  const run = new Wildlands({ resuming: true, population: 100, threat: 'cataclysm' })
  const p = run.player
  Object.assign(p, { moving: true, dx: 1, dy: 0 })
  run.summon()
  const boss = run.boss
  assert.ok(boss.x > p.x && !inView(camera(run), boss.x, boss.y))
  Object.assign(boss, { approaching: false, attackCD: 100 })
  run.nextFissure = 0
  run.moveEnemies(dt)
  assert.equal(run.fissure, null)
  boss.x = p.x + 320
  run.moveEnemies(dt)
  assert.ok(run.fissure)
  boss.x = p.x + 1600
  run.time = run.fissure.impact
  run.moveEnemies(dt)
  assert.equal(run.events.filter((e) => e.type === 'fissure').length, 3)
  run.time = run.nextFissure
  run.moveEnemies(dt)
  assert.equal(run.fissure, null)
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
  assert.ok(run.boss.approaching)
  for (let i = 0; i < 360 && run.boss.approaching; i++) run.step(dt)
  assert.equal(run.boss.approaching, false)
  run.damage(run.boss, 100000, '#ffffff')
  assert.equal(run.bosses, 1)
  assert.equal(run.nextBoss, run.time + 15 - run.pressure)
})

test('boss finales survive a full death budget without consuming a regular slot', () => {
  for (const type of ['knight', 'king']) {
    const run = new Wildlands({ population: 100 })
    const victims = run.enemies.slice(0, 40)
    const boss = run.spawn(type, run.player.x + 300, run.player.y)
    // One burst, with the boss either first or last in the damage order.
    victims.splice(type === 'knight' ? 0 : victims.length, 0, boss)
    for (const enemy of victims) run.damage(enemy, 1e6, '#ffffff')
    const deaths = run.events.filter((e) => e.type === 'death')
    assert.equal(deaths.length, 37)
    assert.equal(deaths.filter((e) => e.id === boss.id).length, 1)
    assert.equal(run.kills, 41)
  }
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

test('live refills and boss arrivals stay hidden on phones, including corners and rotation', () => {
  for (const legion of [false, true]) {
    for (const threat of ['training', 'onslaught', 'cataclysm']) {
      const run = new Wildlands({ resuming: true, legion, threat, seed: 435 })
      for (const [width, height] of [
        [390, 844],
        [844, 390],
      ]) {
        for (const zoomIndex of [0, 3, 5]) {
          run.zoomIndex = zoomIndex
          Object.assign(run.player, zoomIndex === 3 ? { x: 4096, y: 3072 } : { x: 96, y: 6048 })
          const view = camera(run, 0, true, phoneFrame(width, height))
          run.time = 12
          run.nextPack = run.nextBoss = 0
          run.enemies.length = 0
          run.direct()
          assert.ok(run.boss)
          assert.ok(run.enemies.length > 50 && run.enemies.length <= run.enemyLimit)
          for (const e of run.enemies) {
            assert.ok(!inView(view, e.x, e.y, 140))
            assert.ok(e.approaching)
            assert.ok(Math.hypot(e.x - run.player.x, e.y - run.player.y) >= 540)
          }
        }
      }
    }
  }
})

test('a tall view keeps visible pursuers and offscreen aim paths alive', () => {
  const run = new Wildlands({ resuming: true })
  run.zoomIndex = 0
  const v = camera(run, 0, true, phoneFrame(390, 844))
  const { x, y } = run.player
  const visible = run.spawn('wisp', x, y + 850)
  assert.ok(inView(v, visible.x, visible.y))
  const locked = run.spawn('brute', x + 2000, y)
  run.telegraph(locked, 'charge')
  const path = structuredClone(locked.aim)
  run.direct()
  assert.ok(run.enemies.includes(visible) && run.enemies.includes(locked))
  assert.deepEqual(locked.aim, path)
})

test('Brood split markers survive 0.4 seconds and hatch once with clearance from the wall', () => {
  const run = new Wildlands({ resuming: true })
  Object.assign(run.player, { x: 96, y: 500 })
  const parent = run.spawn('wisp', 24, 500)
  parent.elite = 'brood'
  run.damage(parent, 9999, '#ffeedd')
  assert.equal(run.eggs.length, 1)
  run.time = 0.39
  run.direct()
  assert.equal(run.eggs.length, 1)
  const lastId = run.uid
  run.time = 0.45
  run.direct()
  const children = run.enemies.filter((e) => e.id > lastId && !e.approaching)
  assert.equal(children.length, 2)
  assert.deepEqual(
    children.map((e) => e.x),
    [24, 72],
  )
  assert.ok(children.every((e) => e.age === 0 && !e.elite && e.type === 'wisp'))
  assert.equal(run.eggs.length, 0)
  assert.equal(run.kills, 1)
  run.time = 0.55
  run.direct()
  assert.equal(run.enemies.filter((e) => e.id > lastId && !e.approaching).length, 2)
})

test('a saved boss resumes wounded with no activation or warning replay', () => {
  const run = new Wildlands({ threat: 'onslaught', immortal: true })
  run.time = 12
  run.step(dt)
  for (let i = 0; i < 360 && run.boss.approaching; i++) run.step(dt)
  assert.ok(run.boss && !run.boss.approaching)
  run.damage(run.boss, 25, '#ff2244')
  const hp = run.boss.hp
  Object.assign(run.boss, { x: run.player.x + 315, y: run.player.y })
  const restored = loadExpedition(saveExpedition(run))
  assert.equal(restored.boss.hp, hp)
  assert.equal(restored.bosses, run.bosses)
  assert.equal(restored.events.length, 0)
  assert.ok(inView(camera(restored), restored.boss.x, restored.boss.y))
  assert.equal(restored.boss.approaching, false)
})

test('a late parry survives a full presentation budget at the normal hit cap', () => {
  const run = new Wildlands({ resuming: true })
  const e = run.spawn('brute', run.player.x + 160, run.player.y)
  e.hp = e.maxHp = 10000
  run.levels.power = 0
  for (let i = 0; i < 40; i++) run.damage(e, 2, '#fff')
  run.damage(e, 9, '#fff', { art: 'frost', parry: true, vx: 1, vy: 0 })
  run.damage(e, 75, '#fff', null, true)
  const hits = run.events.filter((event) => event.type === 'hit')
  assert.equal(hits.length, 22)
  assert.equal(hits.at(-1).impactRune, 'frost')
  assert.ok(hits.at(-1).reflected)
  assert.equal(e.hp, 10000 - 80 - 9 - 75)
})
