import assert from 'node:assert/strict'
import test from 'node:test'
import { CombatMix, audition } from './combatMix.js'
import { bank } from './soundBank.js'
import { Sound } from './sound.js'
import { Run, RUNES } from './sim.js'
import { HEROES } from './heroes.js'
import { Wildlands } from './wildlands.js'
import { enableProgress, setModifiers } from './progression.js'

function monitor() {
  const played = [],
    focus = []
  const mix = new CombatMix({
    voice(key, gain, rate, pan, priority, delay = 0) {
      assert.ok(Object.hasOwn(bank, key), key + ' missing')
      assert.ok(gain > 0 && rate > 0 && Math.abs(pan) <= 1 && delay >= 0)
      played.push({ key, gain, priority, pan, rate, delay })
    },
    focus(hold, depth) {
      focus.push({ hold, depth })
    },
  })
  return { mix, played, focus }
}
test('sound bank ranges have guard intervals and every spell can be auditioned', () => {
  let end = 0
  for (const take of Object.values(bank).flat()) {
    assert.ok(take[0] > end + 0.04 && take[1] > 0.06)
    end = take[0] + take[1]
  }
  for (const key of [...Object.keys(RUNES), ...Object.keys(HEROES), 'nova']) {
    const clips = []
    audition(key, (id) => clips.push(id))
    assert.equal(clips[0], key)
    for (const id of clips) assert.ok(bank[id])
    if (RUNES[key]) assert.equal(bank[key].length, 3)
  }
})
test('modifying the build does not relabel a projectile in flight', () => {
  const r = new Run(777)
  r.spawn('brute', 890, 366)
  enableProgress(r, { fork: 1 })
  r.castSpell()
  setModifiers(r, { chain: 1 })
  for (let i = 0; i < 30; i++) r.moveShots(1 / 60)
  assert.equal(r.events.find((e) => e.type === 'hit').impactRune, 'fork')
  r.castSpell()
  assert.equal(r.events.at(-1).rune, 'chain')
})
test('hit groups favor reflected shots, cap distance, and expire without repeating', () => {
  const r = new Run(),
    { mix, played } = monitor()
  const hit = { type: 'hit', x: 320, y: 300, damage: 4 }
  r.events = [{ ...hit, x: 9000, damage: 1000 }]
  mix.frame(r, 0)
  assert.equal(played.length, 0)
  r.events = [hit, { ...hit, impactRune: 'frost', damage: 30 }]
  mix.frame(r, 0.2)
  assert.equal(played[0].key, 'ice')
  assert.ok(played[0].pan < 0)
  r.events = [{ ...hit, reflected: true, x: 800 }, hit]
  mix.frame(r, 0.205)
  r.events = []
  mix.frame(r, 0.29)
  mix.frame(r, 1)
  assert.equal(played.length, 2)
  assert.equal(played[1].key, 'heavy')
  assert.ok(played[1].pan > 0)
})
test('Nova and player damage stay audible when thousands of overlapping events arrive', () => {
  const r = new Run(),
    { mix, played, focus } = monitor()
  r.power = 'chaos'
  const x = 620,
    y = 320
  r.events = Array.from({ length: 1000 }, () => [
    { type: 'hit', x, y, impactRune: 'ember', damage: 54 },
    { type: 'death', x, y, enemy: 'bat' },
    { type: 'arc', x, y },
    { type: 'reaction', x, y, reaction: 'conduct' },
    { type: 'cast', x, y, rune: 'prism', second: 'chain', angle: 0.4 },
  ]).flat()
  r.events.push({ type: 'hurt', x, y }, { type: 'nova', x, y })
  mix.frame(r, 0)
  assert.deepEqual(
    played.filter((c) => c.priority >= 3).map((c) => c.key),
    ['hurt', 'nova'],
  )
  assert.equal(played.filter((c) => c.key === 'prism').length, 1)
  assert.ok(played.length <= 6)
  assert.ok(focus.some((f) => f.depth < 0.1))
})
test('bounded active mix always reserves foreground slots and fades stolen voices', () => {
  const sound = Object.create(Sound.prototype)
  const stopped = []
  const param = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    cancelScheduledValues() {},
    setTargetAtTime() {},
  }
  sound.active = new Set()
  sound.ctx = {
    currentTime: 2,
    createBufferSource() {
      return {
        playbackRate: {},
        connect() {},
        start() {},
        stop(t) {
          stopped.push(t)
        },
      }
    },
    createGain() {
      return { gain: param, connect() {} }
    },
  }
  for (let i = 0; i < 60; i++) sound.start({}, 0, 0.23, 0.5, 1, 0, 0, 0, 'combat')
  assert.equal(sound.active.size, 12)
  for (let i = 0; i < 4; i++) sound.start({}, 0, 0.6, 1, 1, 0, 3, 0, 'combat')
  assert.equal(sound.active.size, 16)
  sound.start({}, 0, 0.3, 1, 1, 0, 0, 0, 'combat')
  assert.equal([...sound.active].filter((v) => v.priority === 3).length, 4)
  assert.ok(stopped.some((t) => t < 2.02))
})
test('Legion audio covers the live combat events within a bounded voice rate', () => {
  const r = new Wildlands({
    hero: 'hero',
    legion: true,
    immortal: true,
    threat: 'cataclysm',
    pair: ['prism', 'chain'],
  })
  const { mix, played } = monitor()
  let total = 0
  for (let tick = 0; tick < 240; tick++) {
    if (tick === 40) r.fireNova()
    if (tick === 140) r.useSkill()
    r.step(1 / 60, { x: 1, y: 0, dash: tick === 105 })
    total += r.events.length
    mix.frame(r, tick / 60)
    r.events.length = 0
  }
  assert.ok(played.length < 125 && played.length < total / 10)
  assert.ok(played.some((c) => c.key === 'surge'))
  assert.ok(played.some((c) => c.key === 'nova'))
  assert.equal(played.filter((c) => c.key === 'hero').length, 3)
})
