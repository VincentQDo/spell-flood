import test from 'node:test'
import assert from 'node:assert/strict'
import { crc32 } from 'node:zlib'
import { WEAPONS, weaponsFor } from './weapons.js'
import { HEROES } from './heroes.js'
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

test('all 15 equipped poses retain distinct silhouettes and painted grips in every action and facing', () => {
  for (const hero of Object.keys(HEROES)) {
    const rig = new HeroPose(world(hero))
    for (const action of roles) {
      for (let face = 0; face < 8; face++) {
        const silhouettes = [new Set(), new Set(), new Set()]
        for (const { id } of weaponsFor(hero)) {
          rig.weapon = id
          const meta = clipMeta(rig.path(action, face))
          const release = (meta.releaseFrame ?? (meta.n - 1) / 2) / (meta.n - 1)
          for (const [i, t] of [0, release, 1].entries()) {
            const pose = paintHero(hero, id, action, face, t, release)
            const key = [id, action, face, t].join('/')
            const [x, y] = pose.grip
            assert.equal(pose.ground, FOOT_Y, key)
            assert.equal(pose.clipped, false, key)
            assert.ok(pose.rgba[y * SIZE + x], key)
            silhouettes[i].add(signature(pose))
          }
        }
        for (const states of silhouettes)
          assert.equal(states.size, 3, [hero, action, face].join('/'))
      }
    }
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
          const beats = id === 'tonfa' && action === 'Technique' ? [1, 2] : [1]
          for (const beat of beats) {
            for (let frame = 0; frame < meta.n; frame++) {
              const pose = paintHero(hero, id, action, face, frame / span, release, beat)
              const key = [id, action, face, frame, beat].join('/')
              const [x, y] = pose.grip
              assert.equal(pose.clipped, false, key)
              assert.ok(pose.rgba[y * SIZE + x], key)
            }
          }
        }
      }
    }
  })
}

test('floating actors have independent glide cycles, planted heroes keep strides and reduced motion removes travel accents', () => {
  for (const { hero, id } of Object.values(WEAPONS)) {
    const floating = hero === 'hero' || hero === 'kitsune'
    const walk = (t, calm) => paintHero(hero, id, 'Run', 0, t, 0.5, 1, calm)
    const start = walk(0, false),
      mid = walk(0.25, false)
    assert.equal(start.floating, floating)
    assert.notEqual(signature(start), signature(mid))
    assert.notEqual(signature(start), signature(walk(0, true)))
    assert.equal(signature(walk(0, true)) === signature(walk(0.25, true)), floating)
  }
  const left = paintHero('tempest', 'tonfa', 'Technique', 0, 0.6, 0.6, 2)
  const right = paintHero('tempest', 'tonfa', 'Technique', 0, 0.6, 0.6, 1)
  assert.notEqual(signature(left), signature(right))
})

test('rapid swaps during skills, dashes and releases follow current equipment even when old cues arrive late', () => {
  for (const hero of Object.keys(HEROES)) {
    const run = world(hero)
    const rig = new HeroPose(run)
    const rack = weaponsFor(hero)
    assert.equal(rig.weapon, rack[0].id)
    for (let i = 1; i <= 12; i++) {
      const old = rig.weapon
      run.weapon = rack[i % 3].id
      rig.event({ type: 'cast', primary: old, beat: 2, facing: 0 })
      run.player.dash = i % 4 === 1 ? 0.1 : 0
      run.skillActive = i % 4 === 2 ? 0.4 : 0
      rig.advance(run, 1 / 60, i % 4 === 3)
      assert.equal(rig.weapon, run.weapon)
      assert.equal(rig.released, -Infinity)
      assert.equal(rig.beat, 1)
      assert.equal(rig.action, run.player.dash ? 'Dash' : run.skillActive ? 'Skill' : 'Idle')
      assert.equal(rig.path('Technique', 0), 'loadouts/' + run.weapon + '/E')
    }
  }
})

test('portrait cache uses 15 centered square choices and long play evicts old canvas backing stores offline', (t) => {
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
  const portraits = new Set()
  const canvases = new Set()
  const c = { drawImage: (image) => canvases.add(image) }
  for (const { hero, id } of Object.values(WEAPONS)) {
    const portrait = heroPortrait(hero, id)
    assert.equal(portrait, heroPortrait(hero, id))
    portraits.add(portrait)
    const rig = new HeroPose(world(hero, id))
    for (let i = 0; i < 24; i++) {
      rig.clip('Dash', i % 8, i % 12)
      assert.ok(rig.draw(c, 20, 20, 0.375))
      const n = canvases.size
      assert.ok(drawPose(c, rig.key, rig.frame, 20, 20, 1, 1.18, id))
      assert.equal(canvases.size, n)
    }
  }
  assert.equal(heroPortrait('hero', 'unknown'), heroPortrait('hero', 'astrolabe'))
  assert.equal(portraits.size, 15)
  assert.equal(fetch.mock.callCount(), 0)
  const { bytes, maxBytes, count, maxFrames } = heroFrameStats()
  assert.ok(count <= maxFrames && bytes <= maxBytes)
  assert.ok(canvases.size > count)
  assert.equal([...canvases].filter((img) => img.width && img.height).length, count)
})
