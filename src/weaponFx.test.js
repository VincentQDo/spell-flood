import assert from 'node:assert/strict'
import test from 'node:test'
import { BattleFeedback, paintLaunch, paintContact } from './combatFeel.js'
import { WEAPONS } from './weapons.js'
import { engraveWake } from './projectileFx.js'

// Compare geometry independently of hue. This also checks that both
// renderers can replay the commands without filters or gradients.
function record(draw) {
  const calls = []
  const c = {}
  let depth = 0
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
    'fill',
    'stroke',
    'save',
    'restore',
  ]) {
    c[op] = (...args) => {
      if (op === 'save') depth++
      if (op === 'restore') assert.ok(--depth >= 0)
      if (op === 'stroke') assert.ok(c.lineWidth > 0)
      if (op === 'arc') assert.ok(args[2] > 0 && args[3] < args[4])
      assert.ok(args.every(Number.isFinite), op)
      calls.push([op, ...args])
    }
  }
  draw(c)
  assert.equal(depth, 0)
  return calls
}

test('the Moonwell Rod paints a release and distinct contact in both motion settings', () => {
  const hero = { x: 10, y: 20 }
  const weapon = WEAPONS.astrolabe
  for (const calm of [false, true]) {
    const feedback = new BattleFeedback()
    feedback.cast({ ...hero, primary: weapon.id, angle: 0, facing: 0 })
    feedback.hit({ ...hero, weapon: weapon.id, vx: 0, vy: -1 }, null, hero)
    feedback.advance(1 / 60, hero, calm)
    const launch = record((c) => paintLaunch(c, feedback.launch, calm, 0.75))
    const hit = record((c) => paintContact(c, feedback.contact, calm))
    assert.equal(feedback.contact.angle, -Math.PI / 2)
    assert.equal(feedback.contact.weapon, weapon)
    assert.ok(launch.some(([op]) => op === 'fill'))
    assert.ok(hit.some(([op]) => op === 'fill'))
    assert.notDeepEqual(launch, hit)
    feedback.advance(0.25, hero, calm)
    assert.deepEqual(
      record((c) => paintContact(c, feedback.contact, calm)),
      [],
    )
    assert.deepEqual(
      record((c) => paintLaunch(c, feedback.launch, calm, 0.75)),
      [],
    )
  }
})

test('all eight Rod wake frames draw distinct geometry at a common origin', () => {
  const geometry = new Set()
  for (let frame = 0; frame < 8; frame++) {
    const calls = record((c) => engraveWake(c, 0, frame, { weapon: WEAPONS.astrolabe }))
    assert.ok(calls.some(([op]) => op === 'fill'))
    geometry.add(JSON.stringify(calls))
  }
  assert.equal(geometry.size, 8)
})
