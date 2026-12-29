import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, RUNES, describe } from './sim.js'

const dt = 1 / 60

function arena() {
  const run = new Run(777)
  run.schedule.length = 0
  run.cast = Infinity
  return run
}

test('same seed and inputs reproduce all spawns, damage, drops and upgrades', () => {
  function replay(seed) {
    const run = new Run(seed)
    for (let i = 0; i < 2100; i++) {
      run.step(dt, { x: Math.cos(i / 90), y: Math.sin(i / 90), dash: i % 149 === 0 })
    }
    return [run.schedule, run.player, run.events, run.choices]
  }
  const first = replay(82)
  assert.deepEqual(first, replay(82))
  assert.notDeepEqual(first[0], replay(83)[0])
})

test('legacy Fork → Recall forks at the first enemy and each shard tracks the moving player', () => {
  const run = arena()
  run.spawn('brute', 890, 366)
  run.castSpell(run.runes)
  const returns = new Set()
  for (let i = 0; i < 240; i++) {
    run.player.y += 0.6
    run.moveShots(dt)
    for (const shot of run.shots.filter((s) => s.kind === 'recall')) {
      if (returns.has(shot.id)) {
        const angle = Math.atan2(run.player.y - shot.y, run.player.x - shot.x)
        assert.ok(Math.abs(shot.vy - Math.sin(angle) * shot.speed) < 1e-5)
      }
      returns.add(shot.id)
    }
  }
  const fans = run.events.filter((ev) => ev.type === 'burst')
  assert.equal(fans.length, 1)
  assert.ok(fans[0].x > 850 && fans[0].x < 891)
  assert.equal(returns.size, 3)
  assert.equal(run.shots.length, 0)
})

test('legacy Recall → Fork fans out at the new player position, aiming at the nearest surviving enemy', () => {
  const run = arena()
  run.spawn('wisp', 890, 366)
  run.spawn('brute', 340, 390)
  run.castSpell(['recall', 'fork'])
  for (let i = 0; i < 100 && !run.shots.some((s) => s.kind === 'fork'); i++) {
    run.player.y += 1
    run.moveShots(dt)
  }
  assert.equal(run.shots.length, 3)
  for (const shot of run.shots) {
    assert.equal(shot.kind, 'fork')
    assert.equal(shot.x, run.player.x)
    assert.equal(shot.y, run.player.y)
    assert.ok(shot.y > 395 && shot.vx < 0)
    assert.deepEqual(shot.runes, [])
  }
})

test('all 132 legacy rune orders consume each effect once per branch and all projectiles expire', () => {
  const ids = Object.keys(RUNES)
  assert.equal(ids.length, 12)
  for (const a of ids)
    for (const b of ids) {
      if (a === b) continue
      const name = a + ' → ' + b
      const run = arena()
      assert.ok(describe(a, b), name)
      for (let x = 750; x < 1130; x += 70) run.spawn('brute', x, 366).hp = 5000
      const fired = []
      const trigger = run.trigger.bind(run)
      run.trigger = (runes, ...args) => {
        if (runes.length) fired.push(runes[0])
        trigger(runes, ...args)
      }
      run.castSpell([a, b])
      for (let i = 0; i < 420; i++) run.moveShots(dt)
      const secondaries =
        a === 'ricochet'
          ? 4
          : a === 'fork' || a === 'prism'
            ? 3
            : a === 'pierce'
              ? 5
              : a === 'orbit'
                ? 2
                : 1
      assert.deepEqual(fired, [a, ...Array(secondaries).fill(b)], name)
      assert.equal(run.shots.length, 0, name)
    }
})

test('brutes commit to a visible lane and a sideways dash avoids the charge', () => {
  function challenge(dodge) {
    const run = arena()
    const brute = run.spawn('brute', 940, 366)
    for (let i = 0; i < 65 && !run.warnings.length; i++) run.step(dt)
    const [lane] = run.warnings
    assert.equal(lane.kind, 'charge')
    assert.ok(Math.abs(lane.y - lane.ty) < 1e-6)
    assert.ok(lane.x > run.player.x && lane.tx < run.player.x)
    if (dodge) run.step(dt, { y: 1, dash: true })
    for (let i = 0; i < 20; i++) run.step(dt)
    assert.equal(run.warnings[0].ty, lane.ty)
    assert.ok(run.warnings[0].progress > 0)
    for (let i = 0; i < 80; i++) run.step(dt)
    assert.equal(brute.state, 'rest')
    return run.waveHits
  }
  assert.equal(challenge(false), 1)
  assert.equal(challenge(true), 0)
})

test('dash respects bounds, cooldown and invulnerability, and Aegis absorbs one hit', () => {
  const run = arena()
  const p = run.player
  p.x = 1190
  p.ward = 1
  run.step(dt, { x: 1, dash: true })
  run.hurt()
  assert.equal(p.ward, 1)
  for (let i = 0; i < 30; i++) run.step(dt, { dash: true })
  assert.equal(p.x, 1198)
  assert.equal(run.events.filter((e) => e.type === 'dash').length, 1)
  run.hurt()
  assert.equal(p.ward, 0)
  assert.equal(p.hp, p.maxHp)
})

test('hearts and haste expire, and lethal damage freezes simulation', () => {
  const run = arena()
  run.player.hp--
  run.drops = ['heart', 'haste'].map((kind) => ({ kind, x: 640, y: 366, life: 1 }))
  run.step(dt)
  assert.equal(run.player.hp, run.player.maxHp)
  assert.ok(run.player.haste > 0)
  for (let i = 0; i < 380; i++) run.step(dt)
  assert.equal(run.player.haste, 0)
  run.player.hp = 1
  run.spawn('wisp', 640, 366).age = 5
  run.step(dt)
  assert.equal(run.status, 'dead')
  const elapsed = run.elapsed
  run.step(dt, { dash: true })
  assert.equal(run.elapsed, elapsed)
})

test('only clean wave boundaries can be saved, and malformed checkpoints are rejected', () => {
  const run = new Run(42, 'hard')
  const original = run.snapshot()
  run.step(dt)
  assert.throws(() => run.snapshot())
  for (const broken of [
    null,
    {},
    { ...original, wave: 10 },
    { ...original, difficulty: '__proto__' },
    { ...original, status: 'dead' },
    { ...original, seed: NaN },
    { ...original, elapsed: Infinity },
    { ...original, player: { hp: -1 } },
    { ...original, runes: ['fork', 'fork'] },
    { ...original, runes: ['blast', 'recall'] },
    { ...original, upgrades: ['missing'] },
  ])
    assert.throws(() => Run.restore(broken), /Invalid Spell Flood checkpoint/)
})

test('reward checkpoints never grant another heal, score bonus, unlock or reward roll', () => {
  const run = arena()
  run.player.hp = 1
  for (let i = 0; i < 1800; i++) run.step(dt)
  run.runes = ['fork', 'blast']
  const saved = run.snapshot()
  const restored = Run.restore(JSON.parse(JSON.stringify(saved)))
  assert.equal(restored.player.hp, 2)
  assert.equal(restored.score, 250)
  assert.deepEqual(restored.unlocked, ['fork', 'recall', 'blast'])
  assert.deepEqual(restored.choices, run.choices)
  assert.deepEqual(restored.events, [])
  assert.deepEqual(restored.snapshot(), saved)
  restored.choose(1)
  run.choose(1)
  assert.deepEqual(restored.snapshot(), run.snapshot())
  assert.throws(() => Run.restore({ ...saved, choices: ['ward', 'ward', 'ward'] }))
})

test('a normal campaign can be won from a fresh run with a save and reload at every wave', () => {
  let run = new Run(777)
  const bosses = []
  const preferences = [
    'surge',
    'power',
    'haste',
    'ward',
    'twin',
    'echo',
    'reach',
    'dash',
    'heart',
    'frostbite',
  ]
  for (let wave = 1; wave <= 9; wave++) {
    const prior = run
    run = Run.restore(JSON.parse(JSON.stringify(run.snapshot())))
    assert.deepEqual(run.player, prior.player)
    assert.deepEqual(run.schedule, prior.schedule)
    assert.deepEqual(run.levels, prior.levels)
    assert.equal(run.castCD, prior.castCD)
    assert.equal(run.wave, wave)
    for (let i = 0; i < 60 * 120 && run.status === 'playing'; i++) {
      const p = run.player
      const angle = run.elapsed * 0.45
      const x = 640 + 450 * Math.cos(angle) - p.x,
        y = 365 + 210 * Math.sin(angle) - p.y
      const length = Math.hypot(x, y) || 1
      const near = run.enemies.some((e) => Math.hypot(e.x - p.x, e.y - p.y) < e.r + 58 && e.age > 0.5)
      const danger = run.warnings.some(
        (w) =>
          w.progress > 0.8 &&
          w.kind !== 'arrow' &&
          Math.hypot((w.x + w.tx) / 2 - p.x, (w.y + w.ty) / 2 - p.y) < 250,
      )
      run.step(dt, { x: x / length, y: y / length, dash: near || danger })
      for (const ev of run.events.splice(0)) if (ev.type === 'boss') bosses.push(ev.enemy)
    }
    assert.equal(run.status, wave === 9 ? 'won' : 'reward', 'wave ' + wave)
    assert.equal(run.enemies.length + run.shots.length, 0)
    if (wave === 9) break
    assert.equal(new Set(run.choices.map((u) => u.id)).size, 3)
    assert.equal(run.unlocked.length, [2, 3, 5, 7, 8, 10, 12, 12, 12][wave])
    run.runes = ['blast', 'fork']
    run = Run.restore(JSON.parse(JSON.stringify(run.snapshot())))
    const order = run.choices.map((c) => preferences.indexOf(c.id))
    run.choose(order.indexOf(Math.min(...order)))
  }
  assert.deepEqual(bosses, ['knight', 'knight', 'king'])
  assert.equal(run.upgrades.length, 8)
  assert.ok(run.kills > 600 && run.elapsed >= 270)
})

test('an active dash through incoming damage earns one perfect bonus', () => {
  const run = arena()
  run.step(dt, { x: 1, dash: true })
  run.hurt()
  run.hurt()
  assert.equal(run.score, 50)
  assert.equal(run.perfects, 1)
  assert.equal(run.waveHits, 0)
  assert.equal(run.events.filter((e) => e.type === 'perfect').length, 1)
  for (let i = 0; i < 12; i++) run.step(dt)
  run.hurt()
  assert.equal(run.perfects, 1)
})

test('Vortex pulls moving enemies before the secondary blast, while bosses resist it', () => {
  const run = arena()
  const e = run.spawn('brute', 500, 300)
  const boss = run.spawn('king', 500, 400)
  run.trigger(['vortex', 'blast'], 640, 300, 0)
  assert.ok(e.x > 550)
  assert.equal(e.hp, 108 - 16 - 28)
  assert.equal(boss.x, 500)
  assert.equal(boss.y, 400)
})

test('Orbit follows the caster before launching both stars with the original second rune', () => {
  const run = arena()
  run.spawn('knight', 950, 360)
  run.trigger(['orbit', 'blast'], 950, 360, 0)
  for (let i = 0; i < 45; i++) {
    run.player.x -= 2
    run.moveShots(dt)
    assert.equal(run.shots.length, 2)
    for (const s of run.shots)
      assert.ok(Math.abs(Math.hypot(s.x - run.player.x, s.y - run.player.y) - 92) < 0.01)
  }
  for (let i = 0; i < 180; i++) run.moveShots(dt)
  assert.equal(run.events.filter((e) => e.type === 'burst' && e.color === RUNES.blast.color).length, 2)
})

test('legacy campaign saves unlock both new runes on migration without changing the equipped pair', () => {
  const run = new Run(777)
  for (let i = 0; i < 7; i++) {
    run.time = 30
    run.elapsed += 30
    run.clearWave()
    run.choose(0)
  }
  const data = run.snapshot()
  delete data.perfects
  data.version = 1
  data.unlocked = data.unlocked.slice(0, 6)
  const migrated = Run.restore(data)
  assert.deepEqual(migrated.unlocked, Object.keys(RUNES))
  assert.deepEqual(migrated.runes, run.runes)
  assert.equal(migrated.wave, 8)
  assert.equal(migrated.perfects, 0)
  assert.deepEqual(migrated.snapshot(), run.snapshot())
})

test('a dash can be queued in the last 135ms of recharge, but never earlier', () => {
  const run = arena()
  run.step(dt, { dash: true })
  for (let i = 0; i < 80; i++) run.step(dt)
  run.step(dt, { dash: true })
  assert.equal(run.player.buffered, false)
  for (let i = 0; i < 11; i++) run.step(dt)
  run.step(dt, { dash: true })
  assert.equal(run.player.buffered, true)
  assert.equal(run.player.dash, 0)
  for (let i = 0; i < 6; i++) run.step(dt, { y: 1 })
  assert.equal(run.player.buffered, false)
  assert.equal(run.events.filter((e) => e.type === 'dash').length, 2)
  assert.equal(run.player.dy, 1)
})

test('the defeat report identifies the damaging attack even after the shooter dies', () => {
  const run = arena()
  const a = run.spawn('archer', 350, 366)
  a.aim = [{ kind: 'arrow', x: a.x, y: a.y, tx: 1800, ty: a.y, r: 7 }]
  run.release(a)
  run.damage(a, 10000, '#ffffff')
  run.player.hp = 1
  for (let i = 0; i < 88 && run.status === 'playing'; i++) run.step(dt)
  assert.equal(run.status, 'dead')
  assert.deepEqual(run.lastHit, { source: 'archer', attack: 'arrow' })
})

test('blocked attacks and dashes do not replace a damaging hit in the report', () => {
  const run = arena()
  run.hurt('mage', 'circle')
  run.player.invuln = 0
  run.player.ward = 1
  run.hurt('wisp')
  run.step(dt, { dash: true })
  run.hurt('brute', 'charge')
  assert.deepEqual(run.lastHit, { source: 'mage', attack: 'circle' })
})
