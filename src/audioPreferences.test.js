import test from 'node:test'
import assert from 'node:assert/strict'
import { audioPreferences, HapticFeedback } from './audioPreferences.js'

test('touch defaults to Mobile and desktop to Balanced, with vibration off', () => {
  assert.deepEqual(audioPreferences({}, true), { soundProfile: 'mobile', haptics: false })
  assert.deepEqual(audioPreferences({}, false), { soundProfile: 'balanced', haptics: false })
  for (const soundProfile of ['mobile', 'balanced', 'cinematic']) {
    const saved = { soundProfile, haptics: true }
    assert.deepEqual(audioPreferences(saved, true), saved)
    assert.deepEqual(audioPreferences(saved, false), saved)
  }
  for (const soundProfile of ['__proto__', 'MAX', null, ['balanced']]) {
    assert.deepEqual(audioPreferences({ soundProfile, haptics: 'true' }, true), {
      soundProfile: 'mobile',
      haptics: false,
    })
  }
})

test('vibration uses one short pulse per action burst and cancels only live pulses', () => {
  const pulses = []
  const feedback = new HapticFeedback({
    maxTouchPoints: 2,
    vibrate: (ms) => pulses.push(ms),
  })
  assert.equal(feedback.supported, true)
  feedback.combat([{ type: 'cast' }, { type: 'burst' }, { type: 'hit' }, { type: 'death' }], 1)
  assert.deepEqual(pulses, [])
  feedback.combat([{ type: 'dash' }, { type: 'perfect' }, { type: 'hurt' }], 10)
  feedback.combat([{ type: 'nova' }], 11)
  assert.deepEqual(pulses, [21])
  feedback.cancel(12)
  feedback.cancel(13)
  feedback.combat([{ type: 'dash' }], 14)
  assert.deepEqual(pulses, [21, 0])
  feedback.combat([{ type: 'skill' }], 140)
  feedback.cancel(180)
  assert.deepEqual(pulses, [21, 0, 15])
})

test('missing, denied or desktop vibration APIs never block play', () => {
  const events = [{ type: 'skill' }]
  for (const device of [{ maxTouchPoints: 1 }, { maxTouchPoints: 0, vibrate: assert.fail }]) {
    const feedback = new HapticFeedback(device)
    assert.equal(feedback.supported, false)
    feedback.combat(events, 10)
  }
  for (const throws of [true, false]) {
    let attempts = 0
    const feedback = new HapticFeedback({
      maxTouchPoints: 1,
      vibrate() {
        attempts++
        if (throws) throw Error('Permission denied')
        return false
      },
    })
    feedback.combat(events, 0)
    feedback.combat(events, 12)
    feedback.cancel(13)
    assert.equal(attempts, 1)
  }
})
