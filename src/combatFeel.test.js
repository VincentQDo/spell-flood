import assert from 'node:assert/strict'
import test from 'node:test'
import { releaseCues, telegraph } from './arrivalArt.js'
import {
  BattleFeedback,
  dashMeter,
  denseBattle,
  hitMaterial,
  paintContact,
  paintLaunch,
  recoilPose,
} from './combatFeel.js'
import { hitPriority } from './hitFeedback.js'
import { drawDefeat, queueDefeat } from './regionalArt.js'
import { addTrails } from './spellArt.js'
import { WEAPONS } from './weapons.js'

// The same path vocabulary is supported by Canvas and GLPaint. Reject
// non-finite transforms and accidental additions of unsupported operations.
function recorder() {
  const calls = []
  let depth = 0
  const c = {
    calls,
    save() {
      depth++
    },
    restore() {
      assert.ok(--depth >= 0)
    },
    check() {
      assert.equal(depth, 0)
    },
    stroke() {
      calls.push(['stroke', this.strokeStyle, this.lineWidth])
    },
    fill() {
      calls.push(['fill', this.fillStyle])
    },
  }
  for (const op of [
    'beginPath',
    'moveTo',
    'lineTo',
    'translate',
    'rotate',
    'scale',
    'arc',
    'ellipse',
    'fillRect',
  ]) {
    c[op] = (...args) => {
      assert.ok(args.every(Number.isFinite), op)
      calls.push([op, ...args])
    }
  }
  c.setLineDash = (args) => calls.push(['dash', ...args])
  return c
}

const player = Object.freeze({ x: 100, y: 120 })
const view = Object.freeze({ x: 0, y: 0, w: 200, h: 240 })
const tick = 1 / 60
const base = { id: 0, x: 109, y: 120, damage: 24, impactRune: 'frost' }

test('the visible impact matches sound priority across mixed bursts, with or without motion', () => {
  const events = [
    base,
    { ...base, id: 1, damage: 8000, boosted: true },
    { ...base, id: 2, lethal: true, critical: true },
    { ...base, id: 3, reflected: true, impactRune: 'chain', vx: -100, vy: 0 },
    { ...base, id: 4, reflected: true, critical: true, x: view.w + 1 },
  ].map(Object.freeze)
  const winner = events.reduce((a, b) => (hitPriority(b, view) > hitPriority(a, view) ? b : a))
  assert.equal(winner.id, 3)
  for (const calm of [true, false]) {
    for (const order of [events, [...events].reverse()]) {
      const feedback = new BattleFeedback()
      for (const e of order) feedback.hit(e, view, player)
      feedback.advance(tick, player, calm)
      const f = feedback.contact
      assert.equal(f.id, winner.id)
      assert.equal(f.angle, Math.PI)
      assert.equal(f.material.clip, 'lightning')
      assert.equal(f.strong, true)
      assert.equal(feedback.best, null)
      assert.equal(feedback.lethal, null)
      assert.equal(feedback.kickX, calm ? 0 : -2.4)
      // A dense wave of ordinary contacts cannot immediately erase this one.
      for (let i = 0; i < 500; i++) feedback.hit(base, view, player)
      feedback.advance(tick, player, calm)
      assert.equal(f.id, winner.id)
      const c = recorder()
      paintContact(c, f, calm)
      assert.ok(c.calls.some((a) => a[0] === 'arc')) // cold-cache fallback
      c.check()
      feedback.advance(0.2, player, calm)
      assert.equal(feedback.kickX, 0)
      feedback.hit(winner, view, player)
      feedback.advance(tick, player, calm)
      assert.equal(feedback.kickX, 0) // impulse lockout
    }
  }
})

test('identical priority retains the first event, critical contact preempts and reduced motion stops recoil', () => {
  const feedback = new BattleFeedback()
  feedback.hit(base, view)
  feedback.hit({ ...base, id: 6 }, view)
  feedback.advance(tick, player, false)
  assert.equal(feedback.contact.id, 0)
  feedback.hit({ ...base, id: 9, critical: true }, view)
  feedback.advance(tick, player, false)
  assert.equal(feedback.contact.id, 9)
  assert.equal(feedback.kickX, 2.4)
  feedback.advance(tick, player, true)
  assert.equal(feedback.kickX, 0)
  feedback.advance(tick, player, false)
  assert.equal(feedback.kickX, 0)
  const clips = ['ember', 'frost', 'chain', 'toxin', 'prism', 'blast'].map(
    (impactRune) => hitMaterial({ impactRune }).clip,
  )
  assert.equal(new Set(clips).size, 6)
})

test('only accepted primary casts tilt the release pose, and a remote gate fires backward', () => {
  for (const weapon of Object.values(WEAPONS)) {
    const feedback = new BattleFeedback()
    feedback.cast({ angle: 0 })
    feedback.advance(tick, player)
    assert.equal(feedback.launch.age, Infinity)
    const e = Object.freeze({ primary: weapon.id, x: 145, y: 123, facing: 0, angle: Math.PI })
    feedback.cast(e)
    feedback.cast({ angle: 0 })
    feedback.advance(tick, player)
    const shot = feedback.launch
    assert.equal(shot.weapon, weapon)
    const hand = recorder()
    recoilPose(hand, shot)
    assert.deepEqual(hand.calls[0], ['translate', 0, 27])
    assert.ok(hand.calls[1][1] < 0)
    assert.deepEqual(hand.calls.at(-1), ['translate', 0, -27])
    const origin = recorder()
    paintLaunch(origin, shot, false, 0.375)
    assert.deepEqual(origin.calls[0], ['translate', 145, 123])
    assert.deepEqual(origin.calls[1], ['rotate', Math.PI])
    origin.check()
    feedback.advance(0.14, player)
    const expired = recorder()
    paintLaunch(expired, shot, true, 1)
    recoilPose(expired, shot)
    assert.deepEqual(expired.calls, [])
  }
})

test('circle, lane and arrow keylines retain the locked world geometry and minimum apparent width', () => {
  const source = Object.freeze({ x: 10, y: 20, tx: 310, ty: 420, progress: 0.8, r: 45 })
  for (const zoom of [0.375, 0.75, 1]) {
    const scale = Math.max(1, 0.9 / zoom)
    for (const kind of ['circle', 'charge', 'arrow']) {
      const c = recorder()
      telegraph(c, { ...source, kind }, scale, true, true)
      const [edge, rail] = c.calls.filter((a) => a[0] === 'stroke')
      assert.ok((edge[2] - rail[2]) * zoom >= 2.69)
      assert.ok(rail[2] * zoom >= 3.59)
      if (kind === 'circle') {
        const arcs = c.calls.filter((a) => a[0] === 'arc')
        assert.equal(arcs[0][3], 45)
        assert.equal(arcs[1][3], 36)
        assert.equal(c.calls.find((a) => a[0] === 'fill')[1], '#ff67591f')
      } else if (kind === 'charge') {
        const rects = c.calls.filter((a) => a[0] === 'fillRect')
        assert.deepEqual(rects[0], ['fillRect', 0, -45, 500, 90])
        assert.deepEqual(rects[1], ['fillRect', 0, -45, 400, 90])
        assert.ok(c.calls.some((a) => a[0] === 'lineTo' && a[1] === 500 && a[2] === 45))
      } else
        assert.deepEqual(
          c.calls.find((a) => a[0] === 'dash'),
          ['dash', 12 * scale, 7 * scale],
        )
      c.check()
    }
    const released = recorder()
    releaseCues(released, [{ ...source, state: 'charge' }], [], true, scale)
    assert.equal(released.calls.filter((a) => a[0] === 'arc').length, 1)
    assert.equal(released.calls.filter((a) => a[0] === 'fillRect').length, 0)
    released.check()
  }
})

test('dash readiness has two wings, a full ring and the same foot anchor throughout recovery', () => {
  for (const cooldown of [0, 0.01, 0.5, 1]) {
    const c = recorder()
    dashMeter(c, player, { cooldown, dashCD: 1 }, 0.375)
    assert.deepEqual(c.calls[0], ['translate', 100, 147])
    const arcs = c.calls.filter((a) => a[0] === 'ellipse')
    assert.equal(arcs[1].at(-1), (1 - cooldown) * 2 * Math.PI)
    assert.equal(c.calls.filter((a) => a[0] === 'fill').length, cooldown ? 0 : 2)
    c.check()
  }
})

test('at capacity the two boss finales displace ordinary falls and survive a cold cache without particle slots', () => {
  const scene = {
    fallen: Array.from({ length: 12 }, () => ({ boss: null })),
    fast: true,
    api: { settings: { reduced: true } },
  }
  for (const enemy of ['knight', 'king']) {
    const event = Object.freeze({ enemy, x: 23, y: 26 })
    assert.equal(queueDefeat(scene, event), true)
    const f = scene.fallen.at(-1)
    const before = recorder()
    drawDefeat(before, f, true)
    f.age = 0.22
    const after = recorder()
    drawDefeat(after, f, true)
    assert.deepEqual(before.calls, after.calls)
    const moving = recorder()
    drawDefeat(moving, f, false)
    assert.notDeepEqual(moving.calls, before.calls)
    assert.equal(moving.calls.filter((a) => a[0] === 'fill').length, 8)
    moving.check()
  }
  assert.equal(scene.fallen.length, 12)
  assert.deepEqual(
    scene.fallen.slice(-2).map((f) => f.boss),
    ['knight', 'king'],
  )
})

test('load hysteresis trims allied ribbons first and leaves hostile lifetime and photo detail intact', () => {
  const run = { visible: 80, shots: [] }
  assert.equal(denseBattle(run, false, 0, false), false)
  assert.equal(denseBattle(run, false, 0, true), true)
  assert.equal(denseBattle(run, true, 0, false), true)
  run.shots.length = 60
  assert.equal(denseBattle(run, false, 0, false), true)
  assert.equal(denseBattle({ ...run, photo: true }, true, 200, true), false)
  const shots = [
    { id: 0, kind: 'bolt', runes: ['recall'] },
    { id: 1, hostile: true, kind: 'arrow' },
  ]
  const trails = new Map()
  addTrails(trails, shots, tick, false)
  const normal = trails.get(0).life
  const hostile = trails.get(1).life
  addTrails(trails, shots, tick, false, true)
  assert.ok(trails.get(0).life < normal)
  assert.equal(trails.get(1).life, hostile)
})
