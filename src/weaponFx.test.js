import assert from 'node:assert/strict'
import test from 'node:test'
import { WeaponFx } from './weaponFx.js'
import { BattleFeedback, paintLaunch, paintContact } from './combatFeel.js'
import { WEAPONS } from './weapons.js'
import { isMelee, meleeShape } from './melee.js'
import { maxMelee, modRanks } from './modifiers.js'
import { describeSpell } from './spellFusion.js'
import { engraveWake } from './projectileFx.js'

const weapons = Object.values(WEAPONS)
const close = weapons.filter((w) => isMelee(w.id))
const ranged = weapons.filter((w) => !isMelee(w.id))
const hero = { x: 10, y: 20 }

function strike(w, mods, beat = 1) {
  const run = { spellReach: 1.7, mods: modRanks(mods, w.hero), awakened: true }
  return {
    ...hero,
    ...meleeShape(run, w.id, beat),
    beat,
    angle: 0.4,
    weapon: w.id,
    color: w.color,
    targets: 1,
  }
}

// Compare geometry independently of hue. This also checks that both
// renderers can replay the commands without filters or gradients.
function record(draw) {
  const calls = []
  const c = {}
  let depth = 0
  for (const op of [
    'beginPath', 'moveTo', 'lineTo', 'translate', 'rotate', 'scale', 'arc',
    'ellipse', 'fillRect', 'fill', 'stroke', 'save', 'restore',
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

test('six readable strike shapes at contact, during decay, in crowds and in reduced motion', () => {
  for (const [calm, dense] of [[true, false], [false, true], [false, false]]) {
    const shapes = new Set()
    for (const w of close) {
      const fx = new WeaponFx()
      const event = strike(w)
      fx.strike(event, describeSpell({ hero: w.hero, weapon: w.id }))
      event.x = 5000
      const frame = () => record((c) => fx.draw(c, null, calm, dense))
      const first = frame()
      assert.deepEqual(first[1], ['translate', hero.x, hero.y])
      assert.deepEqual(first[2], ['rotate', 0.4])
      assert.ok(first.some(([op]) => op === 'fill'))
      shapes.add(JSON.stringify(first))
      fx.advance(0.09)
      if (calm) assert.deepEqual(frame(), first)
      else assert.notDeepEqual(frame(), first)
      const view = { x: 1000, y: 20, w: 500, h: 100 }
      assert.equal(record((c) => fx.draw(c, view, calm, dense)).length, 0)
      fx.advance(0.5)
      assert.deepEqual(frame(), [])
    }
    assert.equal(shapes.size, 6)
  }
})

test('one bounded effect per accepted group, copies retire before a primary', () => {
  for (const w of close) {
    const fx = new WeaponFx()
    const e = strike(w, maxMelee, 6)
    fx.strike({ ...e, targets: 0 })
    assert.equal(fx.live.length, 0)
    fx.strike({ ...e, charged: true })
    for (let i = 0; i < 1000; i++) {
      fx.strike({ ...e, echo: true, returning: !!(i & 1), targets: i + 1 })
    }
    assert.equal(fx.live.length, 10)
    assert.equal(fx.live[0].charged, true)
    const reduced = record((c) => fx.draw(c, null, true, true))
    assert.ok(reduced.some(([op, angle]) => op === 'rotate' && angle === Math.PI))
    assert.ok(reduced.length < 3500)
    fx.advance(0.6)
    assert.equal(fx.live.length, 0)
    assert.equal(fx.pool.length, 10)
    fx.strike(strike(w))
    assert.equal(fx.pool.length, 9)
    assert.equal(fx.live[0].echo, false)
    assert.equal(fx.live[0].returning, false)
  }
})

test('nine distinct releases, engraved wakes and impacts, without ranged flashes on melee', () => {
  for (const calm of [false, true]) {
    const launches = new Set(), hits = new Set(), wakes = new Set()
    for (const w of weapons) {
      const feedback = new BattleFeedback()
      feedback.cast({ ...hero, primary: w.id, angle: 0, facing: 0, melee: isMelee(w.id) })
      feedback.hit({ ...hero, weapon: w.id, vx: 0, vy: -1 }, null, hero)
      feedback.advance(1 / 60, hero, calm)
      const launch = record((c) => paintLaunch(c, feedback.launch, calm, 0.375))
      if (isMelee(w.id)) {
        assert.deepEqual(launch, [])
        continue
      }
      launches.add(JSON.stringify(launch.slice(5)))
      assert.equal(feedback.contact.angle, -Math.PI / 2)
      hits.add(JSON.stringify(record((c) => paintContact(c, feedback.contact, calm))))
      wakes.add(JSON.stringify(record((c) => {
        for (let i = 0; i < 8; i++) engraveWake(c, i * 120, i, { weapon: w })
      })))
    }
    assert.equal(ranged.length, 9)
    assert.equal(launches.size, 9)
    assert.equal(hits.size, 9)
    assert.equal(wakes.size, 9)
  }
})
