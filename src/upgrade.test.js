import assert from 'node:assert/strict'
import { test } from 'node:test'
import fixtures from '../tests/legacy-saves.json' with { type: 'json' }
import { createStore, decodeBackup, snapshot, restore } from './saves.js'
import { rewardOffer, claimReward } from './rewards.js'
import { learn } from './progression.js'
import { creditVictory } from './victory.js'

for (const [name, { slot, save, expected }] of Object.entries(fixtures)) {
  test('2.2.1 migration · ' + name, () => {
    const live = restore(slot, structuredClone(save))
    for (const [field, value] of Object.entries(expected)) {
      // With no crit source, the Precision slot must be replaced in-place.
      if (name === 'chest' && field === 'offer')
        assert.deepEqual(live.offer, { kind: 'chest', choices: ['homing', 'power', 'vitality'] })
      else assert.deepEqual(field === 'hp' ? live.player.hp : live[field], value, field)
    }
    const resumed = restore(slot, JSON.parse(JSON.stringify(snapshot(live))))
    if (slot === 'sandbox') {
      assert.ok(resumed.enemies.length >= 2000)
      assert.equal(resumed.rewards, undefined)
      return
    }
    assert.ok(resumed.rewards.legacy)
    assert.deepEqual(resumed.rewards, live.rewards)
    if (name === 'recall') assert.ok(resumed.shots.some((s) => s.craft?.phase === 'back'))
    if (name === 'chest') {
      assert.deepEqual(resumed.pacts, ['crosswind', 'drought'])
      assert.ok(learn(resumed, resumed.offer.choices[0]))
      assert.equal(resumed.offer.kind, 'level')
      assert.ok(learn(resumed, resumed.offer.choices[0]))
    }
    if (resumed.status === 'reward') {
      const won = resumed.wave === 9
      const boss = resumed.wave % 3 === 0
      const hand = rewardOffer(resumed)
      assert.equal(hand.kind, boss ? 'mythic' : 'upgrade')
      const hp = resumed.player.hp
      assert.ok(
        claimReward(
          resumed,
          hand.choices.find((id) => id !== 'vitality'),
        ),
      )
      if (won) {
        assert.equal(rewardOffer(resumed).kind, 'victory')
        assert.ok(claimReward(resumed, 'continue'))
      }
      assert.equal(resumed.player.hp, hp)
      assert.equal(resumed.wave, expected.wave + 1)
      assert.equal(resumed.rewards.legacy, false)
      assert.equal(resumed.rewards.relics.length, Number(boss))
    }
  })
}

test('each half of a victory survives interruption, retries and backup import', () => {
  const run = restore('save', fixtures.victory.save)
  const store = createStore(() => {
    throw Error('unavailable')
  })
  const progress = {},
    records = {}
  assert.throws(
    () =>
      creditVictory(run, progress, records, (key, value) => {
        store.write(key, value)
        if (key === 'mastery') throw Error('interrupted')
      }),
    /interrupted/,
  )
  for (let i = 0; i < 3; i++)
    creditVictory(
      restore('save', fixtures.victory.save),
      store.read('mastery'),
      store.read('records', {}),
      store.write,
    )
  const exported = store.backup()
  const backup = decodeBackup(JSON.stringify(exported))
  creditVictory(run, backup.mastery, backup.records, store.write)
  assert.equal(backup.mastery.hero.campaign, 1)
  assert.equal(backup.records.normal.wins, 1)
  exported.saves.records.normal.lastVictory = '<invalid>'
  assert.throws(() => decodeBackup(JSON.stringify(exported)))
  assert.equal(store.read('records').normal.wins, 1)
})
