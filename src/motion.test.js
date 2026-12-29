import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { HeroMotion } from './motion.js'
import { camera } from './worldArt.js'
import { phoneFrame } from './viewport.js'

const close = (actual, expected, epsilon = 1e-7) =>
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} vs ${expected}`)

for (const [name, intervals, speed] of [
  ['rounded 60 Hz', [16, 17, 17], 1],
  ['uneven 60 Hz', [14, 19, 17], 1],
  ['120 Hz', [1000 / 120], 1],
  ['slow motion', [14, 19, 17], 0.35],
  ['missed frames', [33, 16, 51], 1],
]) {
  test(`${name} keeps steady movement and a stable hero on screen`, () => {
    const run = new Campaign()
    const player = run.player
    const pose = new HeroMotion()
    pose.reset(player)
    const frame = phoneFrame(390, 844)
    camera(run, 0, false, frame)
    const startX = player.x
    let elapsed = 0,
      ticks = 0
    const move = (dt) => {
      run.moveHero(dt, { x: 1, y: 0 })
      ticks++
    }
    for (let i = 0; elapsed < 3; i++) {
      const dt = (intervals[i % intervals.length] * speed) / 1000
      elapsed += dt
      pose.advance(player, dt, move)
      const v = camera(run, dt, false, frame, pose)
      // Render one tick behind the wall clock. Physics stays on its own grid.
      close(player.x, startX + (run.walkSpeed * ticks) / 60)
      close(pose.x, startX + run.walkSpeed * Math.max(0, elapsed - 1 / 60))
      if (elapsed > 1)
        close((pose.x - v.x) * v.zoom, frame.width / 2 + (v.zoom * run.walkSpeed) / 13, 0.001)
    }
    assert.equal(ticks, Math.floor(elapsed * 60 + 1e-8))
  })
}

test('dashes, walls and reversals never predict beyond a simulated position', () => {
  const run = new Wildlands()
  const player = run.player
  const pose = new HeroMotion()
  player.x = run.bounds.px2 - 25
  pose.reset(player)
  let x = 1,
    dash = true
  const move = (dt) => {
    run.moveHero(dt, { x, dash })
    dash = false
  }
  pose.advance(player, 1 / 40, move)
  close(pose.x, run.bounds.px2 - 25 + 1140 / 120)
  for (let i = 0; i < 16; i++) {
    pose.advance(player, 1 / 60, move)
    assert.ok(pose.x <= player.x && player.x <= run.bounds.px2)
  }
  close(pose.x, run.bounds.px2)
  x = -1
  pose.advance(player, 1 / 60, move)
  assert.ok(player.x < pose.x && pose.x < run.bounds.px2)
  x = 0
  pose.advance(player, 1 / 60, move)
  close(pose.x, player.x)
  const v = camera(run, 1 / 60, true, undefined, pose)
  close(v.x, run.world.width - v.w)
})

test('snap at rewards, photo steps and new runs without carrying unused time', () => {
  const p = { x: 8, y: 0 }
  const pose = new HeroMotion()
  pose.reset(p)
  pose.advance(p, 0.1, () => {
    p.y++
    return false
  })
  assert.equal(pose.y, 1)
  pose.advance(
    p,
    1 / 60,
    () => {
      p.y++
    },
    true,
  )
  assert.equal(pose.y, 2)
  const next = { x: 20, y: 10 }
  pose.reset(next)
  pose.advance(next, 1 / 120, () => assert.fail('stepped too early'))
  assert.equal(pose.x, 20)
  assert.equal(pose.y, 10)
})
