import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, RUNES } from './sim.js'
import { Trial } from '../tests/fixtures/trial.js'
import { Sandbox } from './sandbox.js'
import { HEROES } from './heroes.js'

const dt = 1 / 60
function arena(hero) {
  const run = new Run(150, 'normal', hero)
  run.schedule = []
  run.cast = Infinity
  return run
}
function frames(run, n, input) {
  for (let i = 0; i < n; i++) run.step(dt, input)
}

test('each hero starts with a unique pair and unlocks all remaining runes once', () => {
  const pairs = new Set()
  for (const [hero, data] of Object.entries(HEROES)) {
    let run = new Run(110, 'normal', hero)
    assert.deepEqual(run.runes, data.pair)
    assert.deepEqual(run.unlocked, data.pair)
    pairs.add(data.pair.join('/'))
    for (let i = 1; i < 9; i++) {
      run.time = run.duration
      run.elapsed += run.duration
      run.clearWave()
      assert.equal(run.unlocked.length, [2, 3, 5, 7, 8, 10, 12, 12, 12][i])
      assert.equal(new Set(run.unlocked).size, run.unlocked.length)
      assert.equal(run.useSkill(), false)
      const saved = run.snapshot()
      run = Run.restore(JSON.parse(JSON.stringify(saved)))
      assert.deepEqual(run.snapshot(), saved)
      assert.equal(run.hero, hero)
      run.choose(0)
      assert.equal(run.skill, 0)
    }
    assert.deepEqual(new Set(run.unlocked), new Set(Object.keys(RUNES)))
    assert.deepEqual(Run.restore(run.snapshot()).player, run.player)
  }
  assert.equal(pairs.size, 5)
})

test('old saves load as Orin and invalid hero identities are rejected', () => {
  const save = new Run(21).snapshot()
  assert.equal(save.version, 4)
  for (const version of [1, 2]) {
    const legacy = { ...save, version }
    delete legacy.hero
    assert.deepEqual(Run.restore(legacy).snapshot(), save)
  }
  assert.throws(() => Run.restore({ ...save, hero: '__proto__' }))
  assert.throws(() => Run.restore({ ...save, hero: 'ranger' }))
})

test('skills are manual, respect cooldown and work with custom Trial and Sandbox pairs', () => {
  for (const [hero, def] of Object.entries(HEROES)) {
    const pair = ['blast', 'pierce']
    for (const run of [new Trial(11, 'hard', pair, hero), new Sandbox({ hero, pair })]) {
      assert.equal(run.hero, hero)
      assert.deepEqual(run.runes, pair)
      frames(run, 7)
      assert.equal(run.skill, 0)
      assert.equal(run.useSkill(), true)
      assert.equal(run.skill, def.cooldown)
      assert.equal(run.useSkill(), false)
      assert.equal(run.events.filter((e) => e.type === 'skill' && e.hero === hero).length, 1)
    }
    const run = arena(hero)
    assert.equal(run.useSkill(), true)
    frames(run, def.cooldown * 60 - 1)
    assert.equal(run.useSkill(), false)
    frames(run, 1)
    assert.equal(run.useSkill(), true)
    run.status = 'dead'
    run.skill = 0
    assert.equal(run.useSkill(), false)
  }
})

test('Orin fires three rotated rings and a perfect dodge recharges Starfall only once', () => {
  const run = arena('hero')
  run.useSkill()
  assert.equal(run.shots.length, 6)
  frames(run, 30)
  assert.equal(run.shots.length, 18)
  assert.equal(new Set(run.shots.map((s) => Math.atan2(s.vy, s.vx).toFixed(4))).size, 18)
  run.step(dt, { dash: true })
  const before = run.skill
  run.hurt()
  run.hurt()
  assert.equal(run.skill, before - 2)
})

test('Briar deals more damage at range and the five delayed marks slow surviving targets', () => {
  const run = arena('ranger')
  const near = run.spawn('brute', 800, 366)
  const far = run.spawn('brute', 210, 366)
  run.damage(near, 20, '#ffffff')
  run.damage(far, 20, '#ffffff')
  assert.equal(near.hp - far.hp, 5)
  run.useSkill()
  assert.equal(run.marks.length, 5)
  frames(run, 32)
  assert.equal(far.slow, 0)
  frames(run, 1)
  assert.equal(run.marks.length, 0)
  assert.ok(far.slow > 2 && far.hp < near.maxHp - 25)
  assert.equal(run.events.filter((e) => e.type === 'skillPulse').length, 5)
})

test('Valka gains a heart, clears nearby arrows and protects herself for exactly three seconds', () => {
  const run = arena('knightess')
  const p = run.player
  assert.equal(p.maxHp, 6)
  const archer = run.spawn('archer', 755, 366)
  run.telegraph(archer, 'arrow')
  run.release(archer)
  assert.equal(run.shots.length, 1)
  run.useSkill()
  assert.equal(run.shots.length, 0)
  assert.equal(archer.hp, 0)
  frames(run, 179)
  run.hurt()
  assert.equal(p.hp, 6)
  frames(run, 1)
  run.hurt()
  assert.equal(p.hp, 5)
  assert.equal(run.events.filter((e) => e.type === 'skillPulse').length, 3)
})

test('Yuzu recharges dash faster and spirits follow her, casting in opposite orders', () => {
  const run = arena('kitsune')
  const p = run.player
  assert.equal(p.dashCD, 1.65 * 0.8)
  run.useSkill()
  assert.deepEqual(
    run.shots.map((s) => s.runes),
    [run.runes, [...run.runes].reverse()],
  )
  frames(run, 60, { x: 1 })
  assert.equal(run.spirits.length, 2)
  for (const s of run.spirits) assert.ok(Math.abs(Math.hypot(s.x - p.x, s.y - p.y) - 72) < 1e-6)
  frames(run, 180)
  assert.equal(run.spirits.length, 0)
  assert.equal(run.events.filter((e) => e.type === 'skillPulse').length, 8)
})

test('Raik moves faster, refreshes dash and sends three chains through distinct targets', () => {
  const run = arena('tempest')
  const p = run.player
  frames(run, 60, { x: 1 })
  assert.ok(Math.abs(p.x - 640 - 228 * 1.15) < 1e-6)
  p.cooldown = 1
  for (let i = 0; i < 9; i++) run.spawn('brute', 700 - i * 70, 366)
  run.useSkill()
  assert.equal(p.cooldown, 0)
  assert.equal(run.enemies.filter((e) => e.hp < e.maxHp).length, 8)
  frames(run, 42)
  assert.equal(run.events.filter((e) => e.type === 'arc').length, 24)
  assert.equal(run.kills, 8)
})
