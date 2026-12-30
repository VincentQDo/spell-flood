import test from 'node:test'
import assert from 'node:assert/strict'
import { crc32 } from 'node:zlib'
import { WEAPONS } from './weapons.js'
import { HeroPose, drawPose } from './heroPose.js'
import { FOOT_Y, SIZE } from './heroPixels.js'
import { paintHero } from './heroRig.js'
import { heroFrameStats, heroPortrait } from './heroFrames.js'
import { clipMeta } from './moonwell.js'

const roles = [
  'Idle',
  'Walk',
  'Run',
  'Dash',
  'Technique',
  'Attack',
  'Skill',
  'Hurt',
  'Kneel',
  'Victory',
]
const world = (hero, weapon) => ({
  hero,
  weapon,
  player: { x: 0, y: 0 },
  time: 0,
  enemies: [],
  cast: 1,
})
const signature = (pose) => crc32(new Uint8Array(pose.rgba.buffer))

test('Orin keeps the Moonwell Rod in hand across every action and facing', () => {
  const { hero, id } = WEAPONS.astrolabe
  const rig = new HeroPose(world(hero, id))
  for (const action of roles) {
    const directions = new Set()
    for (let face = 0; face < 8; face++) {
      const meta = clipMeta(rig.path(action, face))
      const release = (meta.releaseFrame ?? (meta.n - 1) / 2) / (meta.n - 1)
      for (const t of [0, release, 1]) {
        const pose = paintHero(hero, id, action, face, t, release)
        const key = [id, action, face, t].join('/')
        const [x, y] = pose.grip
        assert.equal(pose.ground, FOOT_Y, key)
        assert.equal(pose.clipped, false, key)
        assert.ok(pose.rgba[y * SIZE + x], key)
        if (t === release) directions.add(signature(pose))
      }
    }
    assert.equal(directions.size, 8, action)
  }
})

// Exhaustive checks are also useful while authoring a new weapon. Keep the
// default suite on representative frames for quick iteration.
if (process.env.HERO_SWEEP) {
  test('every intermediate frame stays inside the cell with an occupied grip', () => {
    for (const { hero, id } of Object.values(WEAPONS)) {
      const rig = new HeroPose(world(hero, id))
      for (const action of roles) {
        for (let face = 0; face < 8; face++) {
          const meta = clipMeta(rig.path(action, face))
          const span = meta.loop ? meta.n : meta.n - 1
          const release = (meta.releaseFrame ?? span / 2) / span
          for (let frame = 0; frame < meta.n; frame++) {
            const pose = paintHero(hero, id, action, face, frame / span, release)
            const key = [id, action, face, frame].join('/')
            const [x, y] = pose.grip
            assert.equal(pose.clipped, false, key)
            assert.ok(pose.rgba[y * SIZE + x], key)
          }
        }
      }
    }
  })
}

test('Orin glides while moving and reduced motion suppresses travel accents', () => {
  const walk = (t, calm) => paintHero('hero', 'astrolabe', 'Run', 0, t, 0.5, 1, calm)
  const start = walk(0, false)
  assert.equal(start.floating, true)
  assert.notEqual(signature(start), signature(walk(0.25, false)))
  assert.notEqual(signature(start), signature(walk(0, true)))
  assert.equal(signature(walk(0, true)), signature(walk(0.25, true)))
})

test('Orin has a single square portrait and long play evicts old canvas backing stores offline', (t) => {
  const old = globalThis.document
  globalThis.document = {
    createElement: () => ({
      getContext() {
        return {
          createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: ({ data }) => {
            this.hash = crc32(data)
          },
        }
      },
      toDataURL() {
        assert.equal(this.width, this.height)
        return this.hash
      },
    }),
  }
  t.after(() => {
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  })
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw Error('offline')
  })
  const canvases = new Set()
  const c = { drawImage: (image) => canvases.add(image) }
  for (const { hero, id } of Object.values(WEAPONS)) {
    const portrait = heroPortrait(hero, id)
    assert.equal(portrait, heroPortrait(hero, id))
    const rig = new HeroPose(world(hero, id))
    // 32 technique frames × eight facings exceed the 144-frame LRU budget.
    for (let i = 0; i < 256; i++) {
      rig.clip('Technique', i % 8, Math.floor(i / 8))
      assert.ok(rig.draw(c, 20, 20, 0.75))
      const n = canvases.size
      assert.ok(drawPose(c, rig.key, rig.frame, 20, 20, 0.75, 1.18, id))
      assert.equal(canvases.size, n)
    }
  }
  assert.equal(heroPortrait('hero', 'unknown'), heroPortrait('hero', 'astrolabe'))
  assert.equal(fetch.mock.callCount(), 0)
  const { bytes, maxBytes, count, maxFrames } = heroFrameStats()
  assert.ok(count <= maxFrames && bytes <= maxBytes)
  assert.ok(canvases.size > count)
  assert.equal([...canvases].filter((img) => img.width && img.height).length, count)
})
