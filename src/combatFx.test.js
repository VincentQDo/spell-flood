import test from 'node:test'
import assert from 'node:assert/strict'
import {
  effectFrame,
  effectKeys,
  heroMotions,
  paintImpact,
  paintSpark,
  particleKeys,
  sparkFamily,
} from './combatFx.js'
import { REACTIONS } from './elements.js'
import { HEROES, TIMING } from './heroes.js'
import { clipMeta, frameAt } from './moonwell.js'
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
  for (const [phase, calm, start, trim] of [
    ['out', false, 0],
    ['back', false, 0],
    ['horizon', false, 33],
    ['out', true, 54],
    ['out', false, 28, 28],
    ['back', false, 46, 46],
    ['horizon', false, 33, 28],
    ['horizon', false, 46, 46],
    ['out', true, 54, 46],
  ]) {
    shot.craft.phase = phase
    for (let i = 0; i < 8; i++) {
      drawShot(c, shot, atlas, i / 20, calm, null, style, joined, trim)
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
    assert.deepEqual([clip.w, clip.h, clip.n], [128, 128, 24])
    assert.equal(selection(key), 'game')
  }
  assert.equal(new Set(particleKeys).size, 48)
  for (const key of particleKeys) {
    const clip = clipMeta(key)
    assert.ok(clip, key)
    assert.deepEqual([clip.w, clip.h, clip.n], [24, 24, 18])
  }
  assert.deepEqual(
    ['#ff8230', '#91edff', '#38f984', '#ff92c6', '#c59aff', '#ffe08c'].map(sparkFamily),
    [0, 8, 16, 24, 32, 40],
  )
})

test('sparks and impact sprites fill the event lifetime and calm contacts hold a single frame', () => {
  for (const key of [...particleKeys, ...Object.values(effectKeys)]) {
    const { n } = clipMeta(key)
    assert.equal(effectFrame(key, -1), 0)
    assert.equal(effectFrame(key, 1), n - 1)
    assert.equal(effectFrame(key, 2), n - 1)
    for (let i = 0; i < n; i++) {
      const age = (i + 0.5) / n
      assert.equal(effectFrame(key, age), i)
      assert.equal(effectFrame(key, age, true), Math.floor(n * 0.375))
    }
  }
})

test('five dash wakes pivot at departure and skill auras cover exactly one or more full cycles', () => {
  assert.deepEqual(Object.keys(heroMotions).sort(), Object.keys(HEROES).sort())
  assert.equal(new Set(Object.values(heroMotions).flatMap(Object.values)).size, 10)
  for (const [id, { dash, aura }] of Object.entries(heroMotions)) {
    assert.equal(selection(dash), 'game')
    assert.equal(selection(aura), 'game')
    const wake = clipMeta(dash)
    assert.deepEqual(wake.origin, [24 / 160, 0.5])
    assert.equal(wake.n, 18)
    assert.equal(Math.round(wake.ms.reduce((a, b) => a + b)), 300)
    const halo = clipMeta(aura)
    const duration = halo.ms.reduce((a, b) => a + b)
    assert.ok(halo.n >= 30)
    const active = TIMING[id].duration * 1000
    assert.equal(active % duration, 0)
    assert.equal(halo.loop, active > duration)
    assert.equal(frameAt(aura, TIMING[id].duration), halo.loop ? 0 : halo.n - 1)
  }
})

test('the new cast cells align with the actual volley and strike times', () => {
  for (const [hero, clip, frames] of [
    ['hero', 'orin-starfall', [0, 10, 20]],
    ['ranger', 'briar-thorn-rain', [22]],
    ['knightess', 'valka-sunward', [0, 0, 0]],
    ['kitsune', 'yuzu-frost-familiar', [0, 0, 0, 0]],
    ['kitsune', 'yuzu-rose-familiar', [0, 0, 0, 0]],
    ['tempest', 'raik-tempest', [0, 10, 20]],
    ['tempest', 'raik-storm-contact', [0, 10, 20]],
  ]) {
    const key = 'effects/strips/skill-' + clip
    assert.deepEqual(
      TIMING[hero].at.map((t) => frameAt(key, t)),
      frames,
      key,
    )
  }
})

test('a cold dash restores its transform and fast or reduced sparks keep the cheap ballistic fallback', () => {
  const calls = []
  const c = {
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    translate: (x, y) => calls.push([x, y]),
    rotate: (a) => calls.push(a),
    fillRect: (...args) => calls.push(args),
  }
  const f = { x: 4, y: 8, dx: -5, dy: 10, angle: 0, hero: 'hero', age: 0.2, life: 0.4, particle: 0 }
  assert.equal(paintImpact(c, 'portal', f, false), false)
  assert.deepEqual(calls, ['save', [4, 8], 0, 'restore'])
  for (const [calm, fast] of [
    [true, false],
    [false, true],
    [false, false],
  ]) {
    paintSpark(c, f, calm, fast)
    assert.deepEqual(calls.pop(), [3, 15, 3, 3])
  }
})
