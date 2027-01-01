import assert from 'node:assert/strict'
import test from 'node:test'
import { paintFields, paintWardBadges } from './elementArt.js'
import { GLPaint } from './glPaint.js'
import { drawTrails } from './spellArt.js'

const view = { x: 500, y: 800, w: 300, h: 450 }
const noop = () => {}

function trail(points, props) {
  return {
    school: 'pierce',
    id: 1,
    color: '#ffffff',
    r: 12,
    life: 0.2,
    points: points.map(([x, y]) => ({ x, y, age: 0.01 })),
    ...props,
  }
}

function ribbons(trails, viewport, fast) {
  const commands = []
  const ctx = { save: noop, restore: noop }
  for (const op of ['beginPath', 'moveTo', 'lineTo', 'stroke', 'fill', 'fillRect'])
    ctx[op] = (...args) => commands.push([op, ...args])
  drawTrails(ctx, trails, false, fast, fast, viewport)
  return commands
}

test('only wholly offscreen trails skip drawing, including fast lines and hostile ribbons', () => {
  const visible = [
    trail([
      [490, 910],
      [675, 972],
      [886, 940],
    ]),
    trail(
      [
        [300, 990],
        [1000, 990],
      ],
      { hostile: true },
    ),
    trail(
      [
        [340, 1000],
        [610, 900],
        [320, 830],
      ],
      { hasWake: true },
    ),
    trail([
      [810, 955],
      [810, 1000],
    ]),
  ]
  const hidden = [
    trail([
      [400, 1100],
      [410, 850],
    ]),
    trail(
      [
        [910, 900],
        [990, 1080],
      ],
      { hostile: true },
    ),
    trail(
      [
        [950, 720],
        [775, 701],
        [479, 712],
      ],
      { hasWake: true },
    ),
    trail([
      [900, 1400],
      [320, 1350],
    ]),
  ]
  for (const fast of [false, true]) {
    const expected = ribbons(visible, undefined, fast)
    assert.ok(expected.length > 0)
    assert.deepEqual(ribbons([...visible, ...hidden], view, fast), expected)
    assert.deepEqual(ribbons(hidden, view, fast), [])
    // Returning to the area must reveal the existing trails.
    assert.ok(ribbons(hidden, { x: 0, y: 0, w: 1400, h: 1800 }, fast).length > 0)
  }
})

test('field culling preserves animation phase, sprite padding and offset shield badges', (t) => {
  let baked = 0
  const paint = new Proxy(
    { createRadialGradient: () => ({ addColorStop: noop }) },
    { get: (obj, key) => obj[key] ?? noop },
  )
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ id: ++baked, getContext: () => paint }) }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const pool = { x: 600, y: 880, r: 55, life: 1 }
  const crab = { type: 'warder', x: 600, y: 1310, hp: 100, maxHp: 100 }
  const run = {
    pools: [{ ...pool, x: 100 }, { ...pool, x: 430 }, pool],
    grid: { warders: [{ ...crab, x: 100 }, { ...crab, x: 970 }, crab] },
  }
  const draws = []
  const ctx = { drawImage: (...args) => draws.push(args) }
  paintFields(ctx, { ...run, view }, 1, false)
  assert.equal(baked, 3)
  assert.equal(ctx.globalAlpha, 1)
  const filtered = draws.splice(0)
  paintFields(ctx, run, 1, false)
  assert.equal(draws.length, 6)
  assert.deepEqual(filtered, [draws[1], draws[2], draws[4], draws[5]])
  draws.length = 0
  paintWardBadges(ctx, { ...run, view })
  assert.equal(draws.length, 1)
  assert.deepEqual(draws[0].slice(1), [584, 1226, 32, 32])
})

test('small WebGL fills use one masked quad while outlines and partial arcs keep their geometry', () => {
  // Exercise geometry before GPU upload, without allocating a real context.
  const c = Object.create(GLPaint.prototype)
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.count = 0
  c.data = new Float32Array(17 * 128)
  c.fillStyle = c.strokeStyle = '#03062188'
  c.globalAlpha = 0.5
  c.lineWidth = 2
  c.beginPath()
  c.ellipse(50, 20, 17, 6, 0, 0, 2 * Math.PI)
  c.fill()
  assert.equal(c.count, 1)
  assert.deepEqual([...c.data.slice(0, 12)], [33, 14, 67, 14, 33, 26, 67, 26, -1, -1, 2, 2])
  assert.equal(c.data[15], Math.fround((0x88 / 255) * c.globalAlpha))
  assert.equal(c.data[16], -4)
  c.stroke()
  assert.ok(c.count > 2)
  c.count = 0
  c.beginPath()
  c.arc(50, 20, 17, 0, Math.PI)
  c.fill()
  assert.ok(c.count > 1)
})
