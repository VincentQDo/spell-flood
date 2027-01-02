import assert from 'node:assert/strict'
import test from 'node:test'
import { Wildlands } from './wildlands.js'
import { enableProgress } from './progression.js'
import { saveExpedition } from './expeditionSave.js'
import { slotFor, snapshot } from './saves.js'
import { phoneFrame } from './viewport.js'
import { encounterView } from './arrivals.js'
import { solid } from './terrain.js'
import { equip } from './armory.js'

function duel(practiceBoss, width = 390, height = 844) {
  const run = new Wildlands({
    practiceBoss,
    immortal: true,
    threat: 'onslaught',
    power: 'run',
    frame: phoneFrame(width, height),
    legion: true,
  })
  enableProgress(run, { fork: 1 })
  equip(run, { awakened: false })
  return run
}

for (const type of ['knight', 'king']) {
  test(type + ' starts alone in the plaza, in sight and already targetable', () => {
    for (const [w, h] of [
      [320, 568],
      [430, 932],
      [932, 430],
      [768, 1024],
      [1280, 720],
    ]) {
      const run = duel(type, w, h)
      const b = run.boss
      assert.equal(b.type, type)
      assert.equal(run.legion, false)
      assert.deepEqual(run.enemies, [b])
      assert.equal(run.weaponTarget(), b)
      assert.equal(b.approaching, false)
      assert.equal(solid(b.x, b.y, b.r), false)
      const view = encounterView(run)
      assert.ok(b.x > view.x + 100 && b.x < view.x + view.w - 100)
      assert.ok(b.y > view.y + 100 && b.y < view.y + view.h - 100)
      assert.equal(slotFor(run), null)
      assert.equal(snapshot(run), null)
      assert.equal(saveExpedition(run), null)
      run.direct(true)
      assert.deepEqual(run.enemies, [b])
    }
  })

  test(type + ' attacks, takes real damage, ends cleanly and never spawns a crowd', () => {
    const run = duel(type)
    const b = run.boss
    const states = new Set()
    for (let i = 0; i < 60 * 45 && run.status === 'playing'; i++) {
      run.step(1 / 60)
      states.add(b.state)
      assert.ok(run.enemies.length <= 1)
    }
    assert.ok(states.has('aim'))
    assert.ok(states.has('charge'))
    assert.equal(b.hp, 0)
    assert.equal(run.bosses, 1)
    assert.equal(run.status, 'won')
    assert.equal(run.enemies.length, 0)
    assert.equal(snapshot(run), null)
    const retry = duel(type)
    assert.equal(retry.boss.hp, b.maxHp)
    assert.equal(retry.time, 0)
    assert.equal(retry.shots.length, 0)
    assert.equal(retry.bosses, 0)
  })
}

test('unrecognized practice options never select a boss in a regular Sandbox', () => {
  const run = new Wildlands({ practiceBoss: 'unknown', population: 100 })
  assert.equal(run.practiceBoss, null)
  assert.equal(run.boss, undefined)
  assert.equal(run.enemies.length, 100)
  assert.equal(slotFor(run), 'sandbox')
})
