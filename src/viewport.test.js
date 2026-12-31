import assert from 'node:assert/strict'
import test from 'node:test'
import { Campaign } from './campaign.js'
import { margin } from './arrivals.js'
import { phoneFrame } from './viewport.js'
import { camera, inView, scales } from './worldArt.js'

const devices = [
  [390, 844],
  [844, 390],
  [320, 568],
  [568, 320],
  [768, 1024],
  [1024, 768],
  [820, 820],
  [1280, 720],
]

test('phone frames follow the display and keep adaptive buffers integral', () => {
  for (const [w, h] of devices) {
    const { width, height } = phoneFrame(w, h)
    assert.ok(Math.abs((width * h) / (height * w) - 1) < 0.01)
    assert.ok(Math.abs((width * height) / (1280 * 720) - 1) < 0.01)
    assert.equal(width % 4, 0)
    assert.equal(height % 4, 0)
  }
})

test('World camera tracks the full screen and clips within terrain and ignores every historical zoom preference', () => {
  const world = { width: 8192, height: 6144 }
  const run = { world, player: {} }
  for (const [w, h] of [...devices, [280, 1600]]) {
    const frame = phoneFrame(w, h)
    for (const zoomIndex of scales.keys()) {
      run.zoomIndex = zoomIndex
      for (const x of [80, 4096, world.width - 80]) {
        for (const y of [90, 3072, world.height - 90]) {
          run.player = { x, y }
          const v = camera(run, 0, true, frame)
          assert.ok(inView(v, x, y))
          assert.ok(v.x >= 0 && v.x + v.w <= world.width)
          assert.ok(v.y >= 0 && v.y + v.h <= world.height)
          assert.equal(v.zoom, 0.75)
          assert.equal(v.w * v.zoom, frame.width)
          assert.equal(v.h * v.zoom, frame.height)
        }
      }
    }
  }
})

test('a dash, camera recoil and rotation never reveal the birth of an escorted pack', () => {
  const run = new Campaign(1123)
  run.pacts = ['crosswind', 'retinue', 'iron', 'drought']
  run.wave = 8
  run.startWave()
  const brute = run.schedule.find((e) => e.type === 'brute')
  const king = run.schedule.find((e) => e.type === 'king')
  for (const [w, h] of [...devices, [280, 1600], [1600, 280]]) {
    const frame = phoneFrame(w, h)
    for (const zoomIndex of scales.keys()) {
      run.zoomIndex = zoomIndex
      for (const x of [96, 4096, 8096]) {
        for (const y of [96, 3072, 6048]) {
          run.enemies.length = 0
          run.reindex()
          Object.assign(run.player, { x, y, moving: true, dx: 0.6, dy: 0.8 })
          camera(run, 0, true, frame)
          run.player.x = Math.max(96, x - 65)
          run.player.y = Math.max(96, y - 80)
          const v = camera(run, 1 / 60, false, frame, run.player, 6, -6)
          assert.ok(run.spawnScheduled(brute))
          assert.ok(run.spawnScheduled(king, true))
          assert.equal(run.enemies.length, 8)
          for (const e of run.enemies) {
            assert.ok(!inView(v, e.x, e.y, margin(e.type) - 192), e.type)
            assert.ok(Math.hypot(e.x - run.player.x, e.y - run.player.y) > 300)
            assert.ok(e.x >= run.bounds.ex && e.x <= run.bounds.ex2)
            assert.ok(e.y >= run.bounds.ey && e.y <= run.bounds.ey2)
          }
        }
      }
    }
  }
})
