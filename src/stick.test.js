import assert from 'node:assert/strict'
import test from 'node:test'
import { Campaign } from './campaign.js'
import { stickVector } from './stick.js'

const touch = (x, y) => stickVector(x, y, 36, true)

test('Thumb tremor leaves a stationary hero still and preserves the next dash heading', () => {
  const run = new Campaign()
  const p = run.player
  const { x, y } = p
  for (const jitter of [-3, 2.8, 0, -1, 3]) {
    run.moveHero(1 / 60, touch(jitter, -jitter))
    assert.equal(p.moving, false)
    assert.equal(p.x, x)
    assert.equal(p.y, y)
  }
  run.moveHero(1 / 60, { ...touch(-2, 1), dash: true })
  assert.ok(p.x > x && p.dash > 0)
  assert.equal(p.y, y)
})

test('Vertical drags stay vertical through small lateral changes without delaying turns', () => {
  for (const jitter of [-2, 2, -3, 3]) assert.deepEqual(touch(jitter, -36), { x: 0, y: -1 })
  assert.deepEqual(touch(-50, 0), { x: -1, y: 0 })
  assert.deepEqual(touch(50, 0), { x: 1, y: 0 })
  assert.deepEqual(touch(0, 0), { x: 0, y: 0 })
})

test('Stick input ramps up to normal speed and caps diagonal motion at full travel', () => {
  let previous = 0
  for (let x = 3.5; x <= 36; x += 0.5) {
    const next = touch(x, 0).x
    assert.ok(next > previous && next <= 1)
    previous = next
  }
  assert.equal(touch(18, 0).x, 0.5)
  assert.deepEqual(touch(60, 80), { x: 0.6, y: 0.8 })
  assert.deepEqual(stickVector(2, -2, 40, false), { x: 0.05, y: -0.05 })
})
