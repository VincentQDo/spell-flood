import assert from 'node:assert/strict'
import test from 'node:test'
import { RUNES } from '../../src/sim.js'
import { Trial } from './trial.js'

const dt = 1 / 60

function until(t, condition, maxTicks = 180) {
  for (let i = 0; i < maxTicks && !condition(); i++) t.step(dt)
  assert.ok(condition(), 'Expected the next attack or state change')
}

function duel(n) {
  const t = new Trial()
  while (t.wave < n) {
    t.damage(t.boss, 5000, '#ffff00')
    t.step(dt)
    assert.equal(t.status, 'reward')
    t.choose(0)
  }
  t.events.length = 0
  t.cast = Infinity
  t.player.invuln = 120
  return t
}

test('all runes are available from the first duel and restarts keep their original order', () => {
  const pair = ['orbit', 'vortex']
  const t = new Trial(41, 'normal', pair)
  assert.equal(t.trial, true)
  assert.deepEqual(t.runes, pair)
  assert.deepEqual(t.unlocked, Object.keys(RUNES))
  assert.equal(t.boss.type, 'knight')
  t.runes.reverse()
  assert.deepEqual(t.runes, ['vortex', 'orbit'])
  assert.deepEqual(t.initialRunes, ['orbit', 'vortex'])
  assert.deepEqual(pair, t.initialRunes)
  assert.deepEqual(t.schedule, new Trial(41).schedule)
  assert.notDeepEqual(t.schedule, new Trial(43).schedule)
  assert.deepEqual(new Trial(41, 'normal', ['frost', 'frost']).runes, ['fork', 'recall'])
})

test('duels have no timeout and killing the boss cancels all remaining threats', () => {
  const t = duel(1)
  for (let i = 0; i < 4200; i++) t.step(dt)
  assert.equal(t.status, 'playing')
  assert.ok(t.enemies.length > 1 && t.time > 69)
  t.player.hp = 1
  t.damage(t.boss, 5000, '#ffff00')
  t.step(dt)
  assert.equal(t.status, 'reward')
  assert.equal(t.kills, 1)
  assert.equal(t.enemies.length + t.shots.length + t.drops.length + t.warnings.length, 0)
  assert.equal(t.player.hp, 3)
  assert.equal(new Set(t.choices.map((u) => u.id)).size, 3)
  const elapsed = t.elapsed
  t.step(dt)
  assert.equal(t.elapsed, elapsed)
  t.runes[0] = 'chain'
  t.choose(0)
  assert.equal(t.boss.type, 'king')
  assert.equal(t.runes[0], 'chain')
  assert.equal(t.time, 0)
  assert.deepEqual(t.splits, [elapsed])
  assert.equal(t.upgrades.length, 1)
})

test('a falling star marks a fixed spot and can be sidestepped', () => {
  const t = duel(2)
  until(t, () => t.flare)
  const { x, y } = t.flare
  t.player.invuln = 0
  for (let i = 0; i < 38; i++) t.step(dt, { x: -1 })
  assert.equal(t.flare.x, x)
  assert.equal(t.flare.y, y)
  assert.ok(t.flare.progress > 0.5)
  until(t, () => !t.flare)
  assert.equal(t.waveHits, 0)
  assert.ok(t.events.some((ev) => ev.type === 'burst' && ev.x === x && ev.y === y))
})

test('the Moth telegraphs broken rings, changes phase once and leaves gaps in its curtain', () => {
  const t = duel(3)
  const moth = t.boss
  assert.equal(moth.type, 'moth')
  until(t, () => moth.state === 'aim')
  const ring = t.warnings.filter((w) => w.kind === 'arrow')
  assert.equal(ring.length, 12)
  const angles = ring.map((w) => Math.atan2(w.ty - w.y, w.tx - w.x)).sort((a, b) => a - b)
  const spaces = angles.map((a, i) => (angles[i + 1] ?? angles[0] + 2 * Math.PI) - a)
  assert.equal(spaces.filter((gap) => gap > Math.PI / 5).length, 4)
  until(t, () => moth.state !== 'aim')
  assert.equal(t.shots.length, ring.length)
  for (const [i, shot] of t.shots.entries()) {
    const a = ring[i]
    assert.ok(shot.hostile)
    assert.ok(Math.abs(shot.vx * (a.ty - a.y) - shot.vy * (a.tx - a.x)) < 1e-6)
  }

  t.damage(moth, moth.maxHp / 2, '#ffff00')
  t.step(dt)
  assert.equal(moth.enraged, true)
  assert.equal(t.shots.length, 0)
  until(t, () => moth.state === 'aim')
  const curtain = t.warnings.filter((w) => w.kind === 'arrow')
  assert.ok(curtain.length >= 12)
  assert.ok(curtain.every((w) => w.x === w.tx && w.y === curtain[0].y))
  assert.ok(curtain.some((w, i) => i && w.x - curtain[i - 1].x >= 150))
  until(t, () => moth.state !== 'aim')
  assert.ok(t.shots.every((s) => s.vx === 0 && Math.abs(s.vy) > 0))
  until(t, () => moth.aim[0]?.kind === 'circle', 360)
  until(t, () => moth.aim[0]?.kind === 'charge', 240)
  assert.equal(t.events.filter((e) => e.type === 'eclipse').length, 1)
})

test('a lethal hit ends the trial with completed splits intact', () => {
  const t = duel(2)
  t.player.invuln = t.player.ward = 0
  t.player.hp = 1
  t.hurt()
  t.step(dt)
  assert.equal(t.status, 'dead')
  assert.equal(t.splits.length, 1)
  assert.equal(t.choices.length, 0)
})

test('three legal duels can be won on each difficulty, with the timer stopped between fights', () => {
  for (const mode of ['relaxed', 'normal', 'hard']) {
    const t = new Trial(777, mode, ['frost', 'fork'])
    const defeated = []
    for (let frame = 0; frame < 60 * 150 && t.status === 'playing'; frame++) {
      const angle = t.time * 0.45
      const x = 640 + 450 * Math.cos(angle) - t.player.x
      const y = 365 + 210 * Math.sin(angle) - t.player.y
      const length = Math.hypot(x, y) || 1
      t.step(dt, { x: x / length, y: y / length })
      for (const ev of t.events.splice(0)) {
        if (ev.type === 'death' && ev.enemy === t.boss.type) defeated.push(ev.enemy)
      }
      if (t.status === 'reward') {
        assert.equal(new Set(t.choices.map((u) => u.id)).size, 3)
        const time = t.elapsed
        t.step(dt)
        assert.equal(t.elapsed, time)
        t.choose(0)
      }
    }
    assert.equal(t.status, 'won', mode)
    assert.deepEqual(defeated, ['knight', 'king', 'moth'])
    assert.equal(t.splits.length, 3)
    assert.ok(Math.abs(t.splits.reduce((a, b) => a + b) - t.elapsed) < 1e-8)
    assert.equal(t.upgrades.length, 2)
    assert.equal(t.shots.length + t.enemies.length + t.warnings.length, 0)
    t.step(dt)
    assert.equal(t.splits.length, 3)
  }
})
