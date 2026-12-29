import assert from 'node:assert/strict'
import test from 'node:test'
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

test('World camera tracks the full screen and clips within terrain at every zoom', () => {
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
          assert.equal(v.w * v.zoom, frame.width)
          assert.equal(v.h * v.zoom, frame.height)
        }
      }
    }
  }
})
