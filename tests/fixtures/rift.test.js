import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, RUNES } from '../../src/sim.js'
import { HEROES } from '../../src/heroes.js'
import { Rift, forecast, todaySeed } from './rift.js'

const dt = 1 / 60
function advance(run, predicate, limit = 300) {
  for (let i = 0; i < limit && !predicate(); i++) run.step(dt)
  assert.ok(predicate(), 'Expected encounter state did not occur')
}

function dragon() {
  const run = new Rift(20261206)
  run.wave = 4
  run.startWave()
  run.schedule = []
  run.cast = Infinity
  run.player.invuln = 120
  return run
}

test('dates roll at midnight UTC and neither modifier repeats on the next day', () => {
  assert.equal(todaySeed(new Date('2028-03-01T00:30:00+01:00')), 20280229)
  assert.equal(todaySeed(new Date('2028-03-01T00:00:00Z')), 20280301)
  const boons = new Set(),
    curses = new Set()
  let last
  for (let i = 0; i < 366; i++) {
    const seed = todaySeed(new Date(Date.UTC(2028, 0, 1 + i)))
    const f = forecast(seed)
    assert.deepEqual(f, forecast(seed))
    assert.notEqual(f.boon.name, last?.boon.name)
    assert.notEqual(f.curse.name, last?.curse.name)
    boons.add(f.boon.id)
    curses.add(f.curse.id)
    last = f
  }
  assert.equal(boons.size, 6)
  assert.equal(curses.size, 6)
})

test('daily schedules are reproducible and modifiers stay local across replays', () => {
  const baseline = new Run(777)
  const mode = { ...baseline.mode }
  const seen = new Set()
  for (let seed = 20261201; seed <= 20261231; seed++) {
    const r = new Rift(seed, 'normal', 'kitsune')
    assert.deepEqual(r.schedule, new Rift(seed).schedule)
    assert.notDeepEqual(r.schedule, new Rift(seed + 1).schedule)
    assert.deepEqual(r.unlocked, Object.keys(RUNES))
    assert.equal(r.snapshot(), null)
    assert.deepEqual(
      r.upgrades.map((u) => u.id),
      ['power', 'haste', forecast(seed).boon.id],
    )
    assert.equal(r.levels[r.boon.id], 1)
    seen.add(r.curse.id)
    if (r.curse.id === 'hide') assert.equal(r.mode.health, 1.18)
    if (r.curse.id === 'fuse') assert.equal(r.mode.warning, 0.85)
    if (r.curse.id === 'fury') assert.equal(r.mode.speed, 1.15)
    if (r.curse.id === 'anchor') {
      const expected = 1.65 * 0.75 ** r.levels.dash * 0.8 * 1.2
      assert.equal(r.player.dashCD, expected)
      r.updateStats()
      assert.equal(r.player.dashCD, expected)
    }
    if (r.curse.id === 'flight' || r.curse.id === 'static') {
      r.schedule = []
      r.cast = Infinity
      if (r.curse.id === 'flight') {
        advance(r, () => r.enemies.length > 0, 361)
        assert.deepEqual(
          r.enemies.map((e) => e.type),
          ['bat', 'bat'],
        )
      } else {
        advance(r, () => r.warnings.length, 301)
        assert.equal(r.warnings[0].kind, 'circle')
        // The daily Aegis boon can absorb the first bolt.
        advance(r, () => r.waveHits === 1, 400)
        assert.deepEqual(r.lastHit, { source: 'star', attack: 'circle' })
      }
    }
  }
  assert.equal(seen.size, 6)
  assert.deepEqual(new Run(777).mode, mode)
  assert.deepEqual(new Run(777).snapshot(), baseline.snapshot())
})

test('stage rewards wait for the last enemy and speed bonuses count whole seconds', () => {
  const run = new Rift(20261206)
  for (let wave = 1; wave <= 4; wave++) {
    assert.equal(run.wave, wave)
    assert.equal(run.biome, wave <= 2 ? 4 : 5)
    assert.equal(run.duration, 18)
    run.schedule = []
    run.cast = Infinity
    run.time = 17.99
    const e = run.spawn('wisp', 1000, 366)
    run.step(dt)
    assert.equal(run.status, 'playing')
    run.time = [0, 18 - dt, 21.6, 27 - dt, 31][wave]
    run.damage(e, 1000, '#ffffff')
    run.step(dt)
    assert.equal(run.status, 'reward')
    assert.equal(run.speedBonus, [0, 120, 80, 30, 0][wave])
    assert.equal(new Set(run.choices.map((u) => u.id)).size, 3)
    assert.ok(run.choices.every((u) => run.levels[u.id] < u.limit))
    run.choose(0)
    assert.deepEqual(run.unlocked, Object.keys(RUNES))
    assert.equal(run.upgrades.length, 3 + wave)
  }
  assert.equal(run.totalSpeedBonus, 230)
  assert.equal(run.duration, Infinity)
  assert.equal(run.boss.type, 'dragon')
  assert.equal(run.biome, 5)
})

test('the Wyrm telegraphs a lightning cross, a breath attack and an electrified dive', () => {
  const run = dragon()
  const e = run.boss
  advance(run, () => e.state === 'aim')
  const warnings = run.warnings
  assert.ok(warnings.length >= 5 && warnings.every((w) => w.kind === 'circle'))
  advance(run, () => e.state !== 'aim')
  const strikes = run.events.filter((ev) => ev.type === 'lightning')
  assert.deepEqual(
    strikes.map(({ x, y, r }) => [x, y, r]),
    warnings.map(({ x, y, r }) => [x, y, r]),
  )
  advance(run, () => e.aim[0]?.kind === 'arrow')
  const paths = e.aim.slice()
  advance(run, () => run.shots.length)
  assert.equal(run.shots.length, paths.length)
  for (const [i, shot] of run.shots.entries()) {
    const path = paths[i]
    assert.equal(shot.source, 'dragon')
    assert.ok(shot.hostile && shot.kind === 'enemy')
    assert.ok(Math.abs((path.tx - path.x) * shot.vy - (path.ty - path.y) * shot.vx) < 1e-5)
  }
  advance(run, () => e.aim[0]?.kind === 'charge')
  advance(run, () => e.state === 'charge')
  advance(run, () => run.storm.length >= 3)
  assert.ok(run.storm.every((mark) => mark.source === 'dragon'))
})

test('phase two cancels earlier attacks, adds crossfire and ends as soon as the boss dies', () => {
  const run = dragon()
  const e = run.boss
  run.mark(run.player, 40, 0.75, 'dragon')
  run.damage(e, Math.ceil(e.maxHp / 2), '#ffffff')
  run.step(dt)
  assert.equal(e.enraged, true)
  assert.equal(run.warnings.length, 0)
  advance(run, () => e.aim[0]?.kind === 'arrow', 360)
  assert.equal(new Set(e.aim.map(({ x }) => x)).size, 2)
  assert.equal(run.events.filter((ev) => ev.type === 'thunder').length, 1)
  run.spawn('brute', 450, 200)
  run.damage(e, e.maxHp, '#ffffff')
  run.step(dt)
  assert.equal(run.status, 'won')
  assert.equal(run.kills, 1)
  assert.equal(run.enemies.length + run.warnings.length + run.shots.length, 0)
  assert.ok(run.speedBonus > 0)
})

test('a full five-stage daily run is winnable with each hero and its signature runes', () => {
  for (const hero of Object.keys(HEROES)) {
    const run = new Rift(20261227, 'normal', hero)
    const order = [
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
    let phaseChanges = 0
    for (let i = 0; i < 60 * 200 && run.status === 'playing'; i++) {
      const p = run.player
      if (run.enemies.length >= 4 || run.wave === 5 || run.time > 16) run.useSkill()
      const angle = run.time * 0.45
      let x = 640 + 450 * Math.cos(angle) - p.x
      let y = 365 + 210 * Math.sin(angle) - p.y
      const d = Math.hypot(x, y) || 1
      x /= d
      y /= d
      let dash = run.shots.some((s) => s.hostile && Math.hypot(p.x - s.x, p.y - s.y) < 70)
      for (const e of run.enemies) {
        const distance = Math.hypot(p.x - e.x, p.y - e.y) || 1
        if (distance < e.r + 58 && e.age > 0.5) dash = true
        if (distance < e.r + 150) {
          const weight = (1.7 * (1 - distance / (e.r + 150))) / distance
          x += (p.x - e.x) * weight
          y += (p.y - e.y) * weight
        }
      }
      if (
        run.warnings.some(
          (a) => a.progress > 0.78 && a.kind !== 'arrow' && Math.hypot(a.x - p.x, a.y - p.y) < a.r + 65,
        )
      )
        dash = true
      run.step(dt, { x, y, dash })
      for (const ev of run.events.splice(0)) if (ev.type === 'thunder') phaseChanges++
      if (run.status === 'reward') {
        const ranks = run.choices.map((c) => order.indexOf(c.id))
        run.choose(ranks.indexOf(Math.min(...ranks)))
      }
    }
    assert.equal(run.status, 'won', hero)
    assert.equal(run.wave, 5)
    assert.equal(phaseChanges, 1)
    assert.deepEqual(run.runes, HEROES[hero].pair)
    assert.ok(run.elapsed > 72 && run.kills > 140)
  }
})
