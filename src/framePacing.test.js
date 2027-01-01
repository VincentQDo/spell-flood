import assert from 'node:assert/strict'
import test from 'node:test'
import { FramePacing, MobileCadence } from './framePacing.js'
import { Crowd } from './crowd.js'
import { camera, scales } from './worldArt.js'

for (const rounded of [false, true]) {
  const precision = rounded ? 'whole-millisecond' : 'precise'
  test(`uneven 120 Hz refreshes averaging 60 Hz keep drawing with ${precision} timestamps`, () => {
    for (const pattern of [
      [1, 3],
      [3, 1],
      [1, 2, 3, 2],
      [1, 1, 2, 4],
    ]) {
      const cadence = new MobileCadence()
      cadence.advance(0)
      let ticks = 0,
        previous = 0,
        draws = 0,
        elapsed = 0
      for (let i = 0; i < 600; i++) {
        ticks += pattern[i % pattern.length]
        const time = (ticks * 1000) / 120
        const now = rounded ? Math.round(time) : time
        const dt = cadence.advance(now - previous)
        previous = now
        if (dt === null) continue
        draws++
        elapsed += dt
      }
      assert.ok(draws >= 599, `${pattern} delivered ${draws} of 600 frames`)
      assert.ok(Math.abs(elapsed - 10000) < 1e-6)
    }
  })
  test(`touch rendering targets 60 and delivers all elapsed time with ${precision} timestamps`, () => {
    for (const hz of [30, 45, 60, 72, 90, 120, 144]) {
      const cadence = new MobileCadence()
      assert.equal(cadence.advance(0), 0)
      let previous = 0,
        draws = 0,
        elapsed = 0
      for (let i = 1; i <= hz * 10; i++) {
        const time = (i * 1000) / hz
        const now = rounded ? Math.round(time) : time
        const dt = cadence.advance(now - previous)
        previous = now
        if (dt === null) continue
        elapsed += dt
        draws++
      }
      assert.equal(draws, Math.min(60, hz) * 10)
      assert.ok(Math.abs(elapsed - 10000) < 1e-6)
    }
  })
}

test('refresh changes cannot build up a backlog or freeze the next input', () => {
  for (const delta of [16, 1000 / 30]) {
    const cadence = new MobileCadence()
    cadence.advance(0)
    for (let i = 0; i < 1200; i++) assert.equal(cadence.advance(delta), delta)
    let draws = 0
    for (let i = 0; i < 120; i++) if (cadence.advance(1000 / 120) !== null) draws++
    assert.ok(draws >= 59 && draws <= 62, `120 Hz after ${delta} ms produced ${draws} frames`)
  }
})

test('60 Hz jitter and isolated short frames never cost a draw', () => {
  const cadence = new MobileCadence()
  cadence.advance(0)
  // Each group of three callbacks still covers exactly 50 ms.
  const intervals = [14, 19, 17, 16, 17, 17, 11, 22, 17, 14, 14, 22, 16, 16, 18]
  for (let i = 0; i < 40; i++)
    for (const delta of intervals) assert.equal(cadence.advance(delta), delta)
})

test('ready prompts draw at 15 Hz, then input gets the next frame with no idle carry', () => {
  const cadence = new MobileCadence()
  assert.equal(cadence.advance(0, true), 0)
  let draws = 0
  for (let i = 0; i < 120; i++) if (cadence.advance(1000 / 120, true) !== null) draws++
  assert.equal(draws, 15)
  assert.equal(cadence.advance(16, true), null)
  assert.equal(cadence.advance(8, false), 8)
})

test('very slow mobile frames reduce quality without penalizing a deliberate pause', () => {
  const meter = new FramePacing(true)
  meter.frame(0)
  meter.pause()
  meter.frame(4000)
  assert.equal(meter.compact, false)
  meter.frame(4700)
  assert.equal(meter.compact, true)
  meter.frame(5400, 'full')
  assert.equal(meter.compact, false)
})

test('rounded refresh intervals, a long stall and a loop wake avoid catch-up draws', () => {
  const cadence = new MobileCadence()
  assert.equal(cadence.advance(0), 0)
  for (const dt of [16, 17, 16, 17, 17, 16]) assert.equal(cadence.advance(dt), dt)
  assert.equal(cadence.advance(8), null)
  assert.equal(cadence.advance(200), 208)
  assert.equal(cadence.advance(8), null)
  cadence.reset()
  assert.equal(cadence.advance(0), 0)
  assert.equal(cadence.advance(8), null)
  assert.equal(cadence.advance(9), 17)
})

test('whole-millisecond 120 Hz timestamps still draw every other refresh', () => {
  const cadence = new MobileCadence()
  cadence.advance(0)
  let previous = 0
  for (let i = 1; i <= 120; i++) {
    const now = Math.floor((i * 1000) / 120)
    const dt = cadence.advance(now - previous)
    if (i % 2) assert.equal(dt, null)
    else assert.ok(dt === 16 || dt === 17)
    previous = now
  }
})

test('Auto falls back during sustained overload and avoids switching every second', () => {
  const meter = new FramePacing()
  let t = 0
  meter.frame(t)
  for (let i = 0; i < 30; i++) meter.frame((t += 17))
  assert.equal(meter.fast, false)
  for (let i = 0; i < 25; i++) meter.frame((t += 24))
  assert.equal(meter.fast, true)
  for (let i = 0; i < 600; i++) meter.frame((t += 16))
  assert.equal(meter.fast, true)
  for (let i = 0; i < 400; i++) meter.frame((t += 16))
  assert.equal(meter.fast, false)
})

test('Auto reduces effects first and only scales down after another slow window', () => {
  const meter = new FramePacing()
  let t = 0
  meter.frame(t)
  for (let i = 0; i < 20; i++) meter.frame((t += 25))
  assert.equal(meter.fast, true)
  assert.equal(meter.compact, false)
  for (let i = 0; i < 20; i++) meter.frame((t += 25))
  assert.equal(meter.compact, true)
  for (let i = 0; i < 530; i++) meter.frame((t += 16))
  assert.equal(meter.compact, false)
  assert.equal(meter.fast, true)
})

test('FPS uses real draw intervals, skips menus and respects the manual graphics mode', () => {
  const meter = new FramePacing()
  let t = 0,
    fps
  meter.frame(t, 'full')
  for (let i = 0; i < 40; i++) fps = meter.frame((t += 25), 'full')
  assert.equal(fps, 40)
  assert.equal(meter.fast, false)
  meter.pause()
  assert.equal(meter.frame((t += 4000), 'fast'), undefined)
  for (let i = 0; i < 125; i++) fps = meter.frame((t += 8), 'fast')
  assert.equal(fps, 125)
  assert.equal(meter.fast, true)
  assert.equal(meter.frame((t += 4500), 'full'), undefined)
  assert.equal(meter.fast, false)
})

test('software terrain sampling stays inside the atlas at each zoom and world corner', () => {
  const run = { player: {}, world: { width: 8192, height: 6144 } }
  const layer = Object.create(Crowd.prototype)
  for (const scale of [1, 0.75]) {
    layer.width = 1280 * scale
    layer.height = 720 * scale
    layer.scale = scale
    layer.stride = 2048
    layer.atlas = Uint32Array.from({ length: 2048 * 1536 }, (_, i) => i + 1)
    layer.cols = new Int32Array(layer.width)
    layer.pixels = new Uint32Array(layer.width * layer.height)
    for (let z = 0; z < scales.length; z++) {
      run.zoomIndex = z
      for (const x of [96, 3241, 8096])
        for (const y of [96, 1648, 6048]) {
          Object.assign(run.player, { x, y })
          const v = camera(run)
          layer.terrain(v)
          for (const col of [0, 1, 512, layer.width - 1])
            for (const row of [0, 1, 371, layer.height - 1]) {
              const u = Math.floor(v.x / 4 + (col + 0.5) * (1 / (4 * v.zoom * scale)))
              const j = Math.floor(v.y / 4 + (row + 0.5) * (1 / (4 * v.zoom * scale)))
              assert.ok(u >= 0 && u < 2048 && j >= 0 && j < 1536)
              assert.equal(layer.pixels[row * layer.width + col], 1 + j * 2048 + u)
            }
        }
    }
  }
})
