import test from 'node:test'
import assert from 'node:assert/strict'
import { effectKeys, particleKeys, sparkFamily } from './combatFx.js'
import { REACTIONS } from './elements.js'
import { clipMeta } from './moonwell.js'
import { selection } from './moonwellSelection.js'
import { describeSpell } from './spellFusion.js'
import { composeWake, drawShot, wakeBytes } from './spellArt.js'
import { WEAPONS } from './weapons.js'

test('all 240 recipes retain one wake key regardless of build order and visual bands', () => {
  const paths = new Set()
  for (const { hero, id: weapon } of Object.values(WEAPONS)) {
    for (let mask = 0; mask < 16; mask++) {
      const mods = { ember: mask & 1, frost: mask & 2, chain: mask & 4, toxin: mask & 8 }
      const normal = describeSpell({ hero, weapon, mods })
      const crowned = describeSpell({
        hero,
        weapon,
        awakened: true,
        wave: 5,
        surgeWave: 5,
        mods: {
          power: 7,
          pierce: 1,
          echo: 1,
          ...Object.fromEntries(Object.entries(mods).reverse()),
        },
      })
      assert.notEqual(normal.key, crowned.key)
      assert.equal(normal.wakeKey, crowned.wakeKey)
      const clip = clipMeta(normal.wakeKey)
      assert.equal(selection(normal.wakeKey), 'game')
      assert.deepEqual([clip.w, clip.h, clip.n], [120, 48, 8])
      assert.deepEqual(clip.origin, [96 / 120, 24 / 48])
      paths.add(normal.wakeKey)
    }
  }
  assert.equal(paths.size, 240)
})

test('composition never reads a pixel of the baked head and fits alongside 96 head sheets', (t) => {
  const sampled = []
  const source = {},
    head = {}
  const canvas = { getContext: () => ({ drawImage: (...args) => sampled.push(args) }) }
  const previous = globalThis.document
  globalThis.document = { createElement: () => canvas }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const sheet = composeWake(source, head)
  assert.equal(sheet.width * sheet.height * 4, wakeBytes)
  assert.ok(96 * 128 * 32 * 4 + 2 * wakeBytes < 2 * 1024 * 1024)
  assert.equal(sampled.length, 16)
  for (let i = 0; i < 8; i++) {
    assert.equal(sampled[2 * i][0], source)
    assert.deepEqual(sampled[2 * i].slice(1, 5), [120 * i, 0, 80, 48])
    assert.equal(sampled[2 * i + 1][0], head)
    assert.deepEqual(sampled[2 * i + 1].slice(1), [
      (i % 4) * 32,
      0,
      32,
      32,
      120 * i + 80,
      8,
      32,
      32,
    ])
  }
})

test('single draw rotates around the live head, shortens Horizon and calm tails and excludes stars and enemies', () => {
  const atlas = {},
    joined = {}
  const calls = []
  let angle
  const c = {
    save() {},
    restore() {},
    translate() {},
    beginPath() {},
    arc() {},
    stroke() {},
    rotate(a) {
      angle = a
    },
    drawImage(...args) {
      calls.push(args)
    },
  }
  const style = { ...describeSpell({ mods: { frost: 1 } }), sheet: {} }
  const shot = {
    kind: 'bolt',
    id: 0,
    x: 10,
    y: 20,
    vx: 0,
    vy: 1,
    parry: true,
    r: 6,
    craft: { phase: 'out' },
    art: 'frost',
    runes: ['frost', 'pierce'],
  }
  for (const [phase, calm, start] of [
    ['out', false, 0],
    ['back', false, 0],
    ['horizon', false, 33],
    ['out', true, 54],
  ]) {
    shot.craft.phase = phase
    for (let i = 0; i < 8; i++) {
      drawShot(c, shot, atlas, i / 20, calm, null, style, joined)
      assert.equal(calls.length, 1)
      const [sheet, x, , w, , dx, dy, width, height] = calls.pop()
      assert.equal(sheet, joined)
      assert.equal(angle, Math.PI / 2)
      assert.equal(x, (calm ? 0 : i * 120) + start)
      assert.equal(w, 120 - start)
      assert.equal(dx + ((96 - start) * width) / w, 0)
      assert.equal(dy + height / 2, 0)
    }
  }
  shot.craft.phase = 'star'
  drawShot(c, shot, atlas, 0, false, null, style, joined)
  assert.equal(calls.pop()[0], atlas)
  shot.craft.phase = 'out'
  shot.hostile = true
  drawShot(c, shot, atlas, 0, false, null, style, joined)
  assert.equal(calls.pop()[0], atlas)
})

test('five reaction contacts, 29 active event strips and six banks of particles resolve to valid atlas cells', () => {
  assert.equal(new Set(Object.values(effectKeys)).size, 29)
  for (const id of Object.keys(REACTIONS)) assert.ok(effectKeys[id], id)
  for (const key of Object.values(effectKeys)) {
    const clip = clipMeta(key)
    assert.deepEqual([clip.w, clip.h, clip.n], [128, 128, 8])
    assert.equal(selection(key), 'game')
  }
  assert.equal(new Set(particleKeys).size, 48)
  for (const key of particleKeys) {
    const clip = clipMeta(key)
    assert.ok(clip, key)
    assert.deepEqual([clip.w, clip.h, clip.n], [24, 24, 6])
  }
  assert.deepEqual(
    ['#ff8230', '#91edff', '#38f984', '#ff92c6', '#c59aff', '#ffe08c'].map(sparkFamily),
    [0, 8, 16, 24, 32, 40],
  )
})
