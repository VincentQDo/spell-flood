import test from 'node:test'
import assert from 'node:assert/strict'
import { crosses, hunt } from './run.mjs'
import { visibleFrame } from './body.mjs'
import { bosses } from '../../src/encounterPoses.js'

const view = { x: 0, y: 0, w: 430, h: 932 }
test('telegraphs can cross a screen even with both ends offscreen', () => {
  assert(crosses(view, { x: -5, y: 100, tx: 500, ty: 100 }))
  assert(crosses(view, { x: 200, y: 940, tx: 200, ty: -10 }))
  assert(!crosses(view, { x: 0, y: -1, tx: 200, ty: -1 }))
  assert(!crosses(view, { x: -20, y: 10, tx: 10, ty: -20 }))
})
test('the Knight can be partly visible with its center outside, while transparent padding never counts', () => {
  for (const dx of [1, -1]) {
    const visible = (x) =>
      visibleFrame(view, { x, y: 450, dx, type: 'knight' }, bosses.knight.movement, 0)
    assert(visible(-5))
    assert(visible(435))
    assert(!visible(-200))
    assert(!visible(630))
  }
})
test('a fixed-seed encounter accounts for every tick, hit and charge through the kill', () => {
  const { row, frames } = hunt(2104, 430, 932)
  assert.equal(row.outcome, 'reward')
  assert(row.spawn < row.entry && row.firstBody < row.kill)
  assert.equal(frames.length, row.kill - row.spawn)
  assert(frames.some((f) => f.phase === 'detour'))
  assert(frames.some((f) => f.phase === 'chase' && !f.body))
  assert(row.hits.length > 0)
  assert(row.charges.length > 0)
  for (const c of row.charges.filter((c) => c.land)) {
    assert(c.lock < c.release && c.release < c.land)
    assert.equal(frames[c.land - row.spawn].phase, 'chargeRecovery')
  }
})
