import assert from 'node:assert/strict'
import test from 'node:test'
import { Sound } from './sound.js'
import { bank } from './soundBank.js'
import { buildProfileChain } from './mixProfiles.js'

test('successive hits and previews cannot repeat the previous variant of the same sound', () => {
  const s = Object.create(Sound.prototype)
  s.buffers = { bank: {} }
  s.last = Object.create(null)
  let offset
  s.start = (_, at) => (offset = at)
  for (const [key, cells] of Object.entries(bank)) {
    let last
    for (let i = 0; i < 24; i++) {
      s.voice(key, 1)
      assert.ok(cells.some(([at]) => at === offset))
      if (cells.length > 1) assert.notEqual(last, offset, key)
      last = offset
    }
  }
})

test('profile choice reuses one filter chain and ramps only on an actual change', () => {
  const targets = []
  const param = () => ({
    value: 0,
    cancelScheduledValues() {},
    setTargetAtTime(...args) {
      targets.push(args)
    },
  })
  const node = () => ({
    Q: param(),
    frequency: param(),
    gain: param(),
    threshold: param(),
    ratio: param(),
    attack: param(),
    release: param(),
    knee: param(),
    connect(next) {
      return next
    },
  })
  const filters = []
  const ctx = {
    currentTime: 3,
    createBiquadFilter() {
      const filter = node()
      filters.push(filter)
      return filter
    },
    createDynamicsCompressor: node,
    createGain: node,
  }
  const apply = buildProfileChain(ctx, node(), node(), node())
  apply('unrecognized')
  apply('balanced')
  assert.equal(filters[0].frequency.value, 45)
  assert.equal(targets.length, 0)
  apply('mobile')
  apply('mobile')
  assert.equal(targets.length, 7)
  assert.equal(targets[0][0], 134)
  assert.ok(targets[2][0] > 0)
  apply('cinematic')
  assert.ok(targets[7][0] < 45)
  assert.ok(targets.every(([, start, duration]) => start === 3 && duration === 0.025))
  assert.equal(filters.length, 3)
})

test('device decoder remains a fallback when no offline context exists', async () => {
  const s = Object.create(Sound.prototype)
  const buffer = { duration: 12 }
  let decodes = 0
  s.ctx = {
    sampleRate: 48000,
    async decodeAudioData(data) {
      decodes++
      assert.equal(data.byteLength, 5)
      return buffer
    },
  }
  s.preload = Promise.resolve(new ArrayBuffer(5))
  s.buffers = {}
  assert.equal(await s.load('bank', 'arsenal'), true)
  assert.equal(decodes, 1)
  assert.equal(s.buffers.bank, buffer)
  assert.equal(s.preload, null)
})

test('failed bank downloads retry on demand and stale previews stay cancelled', async () => {
  const sound = Object.create(Sound.prototype)
  const played = []
  Object.assign(sound, {
    ctx: {},
    active: new Set(),
    previewId: 0,
    buffers: {},
    unavailable: true,
    voice(key) {
      played.push(key)
    },
  })
  Object.defineProperty(sound, 'audible', { value: true })
  let attempts = 0
  sound.load = async () => {
    attempts++
    await Promise.resolve()
    if (attempts === 1) sound.unavailable = true
    else sound.buffers.bank = {}
  }
  let errors = 0
  sound.preview('hero', () => errors++)
  await sound.ready
  assert.equal(errors, 1)
  assert.deepEqual(played, [])
  sound.preview('hero')
  sound.preview('nova')
  await sound.ready
  assert.equal(attempts, 2)
  assert.deepEqual(played, ['nova'])
  assert.equal(errors, 1)
})
