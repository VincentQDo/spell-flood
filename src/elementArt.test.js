import assert from 'node:assert/strict'
import test from 'node:test'
import { paintFields, paintWardBadges } from './elementArt.js'

test('shield art follows ward states and skips the full pack in both motion modes', (t) => {
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const noop = () => {}
  const art = {
    translate: noop,
    rotate: noop,
    beginPath: noop,
    arc: noop,
    stroke: noop,
    lineTo: noop,
    fill: noop,
  }
  globalThis.document = { createElement: () => ({ getContext: () => art }) }
  const warder = { type: 'warder', x: 100, y: 100, hp: 90, maxHp: 90 }
  const warders = [
    warder,
    { ...warder, x: 300, slow: 2 },
    { ...warder, x: 500, hp: 45 },
    { ...warder, x: 700, approaching: true },
    { ...warder, x: 900, hp: 0 },
  ]
  const run = { pools: [], grid: { warders } }
  const frames = []
  for (const calm of [true, false]) {
    const calls = []
    const c = { drawImage: (...args) => calls.push(args) }
    paintFields(c, run, 0, calm)
    assert.equal(calls.length, 1)
    assert.equal(c.globalAlpha, 1)
    paintWardBadges(c, run)
    assert.equal(calls.length, 4)
    assert.deepEqual(
      calls.map(([, left, , width]) => left + width / 2),
      [100, 100, 300, 500],
    )
    const images = calls.map(([sheet]) => sheet)
    assert.equal(new Set(images).size, 4)
    frames.push(images)
  }
  for (const [i, image] of frames[0].entries()) assert.equal(frames[1][i], image)
})
