// Headless campaign regression. See arsenal.md for the three reference runs.
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { awakeningLevels, equip, gearSnapshot } from '../src/armory.js'
import { Campaign } from '../src/campaign.js'
import { choose, input, settle } from './campaign-policy.mjs'
import { PACTS } from '../src/pacts.js'
import { collectXP, learn } from '../src/progression.js'
import { sideSpells } from '../src/sideSpells.js'
import { WEAPONS } from '../src/weapons.js'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    hard: { type: 'boolean' },
    idle: { type: 'boolean' },
    base: { type: 'boolean' },
    seed: { type: 'string', default: '777' },
  },
})
const seed = Number(values.seed)
const mode = values.hard ? 'hard' : 'normal'
const weapons = positionals.length ? positionals : Object.keys(WEAPONS)
const pacts = values.base ? [] : Object.keys(PACTS)
const dt = 1 / 60
assert.ok(Number.isSafeInteger(seed), 'Expected an integer seed')
assert.ok(weapons.length && Object.keys(PACTS).length, 'Missing weapon or pact catalog')
for (const id of weapons) assert.ok(Object.hasOwn(WEAPONS, id), 'Unknown weapon ' + id)

const snapshot = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
function resume(run) {
  const saved = snapshot(run)
  const live = Campaign.loadCampaign(saved)
  assert.deepEqual(gearSnapshot(live), gearSnapshot(run))
  assert.deepEqual(live.pacts, pacts)
  assert.deepEqual(live.pactRemainders, run.pactRemainders)
  assert.deepEqual(live.offer, run.offer)
  assert.deepEqual(snapshot(live), saved)
  return live
}

function play(id, runSeed = seed) {
  let run = new Campaign(runSeed, mode, WEAPONS[id].hero)
  run.pacts = [...pacts]
  equip(run, { weapon: id }, 0)
  const fired = new Set()
  const result = { id, waves: 0, hits: 0, relics: 0, cards: 0, loads: 0 }
  for (let tick = 0; tick < 60 * 900; tick++) {
    if (!run.skill && run.enemies.some((e) => !e.approaching && e.hp > 0)) run.useSkill()
    run.step(dt, input(run, values.idle ? 'idle' : 'evade'))
    collectXP(run, dt)
    run.events.length = 0
    for (const [slot, spell] of run.sideSpells.entries()) {
      if (run.sideTimers[slot] === sideSpells[spell].cooldown) fired.add(spell)
    }
    if (run.status === 'dead') {
      result.hits += run.waveHits
      break
    }
    if (tick % 217 === 0 || run.offer || run.status === 'reward') {
      run = resume(run)
      result.loads++
    }
    while (run.offer) {
      assert.notEqual(run.offer.kind, 'chest')
      assert.ok(learn(run, choose(run.offer)))
      result.cards++
    }
    if (run.status !== 'reward') continue
    result.waves = run.wave
    result.hits += run.waveHits
    if (run.wave === 9) {
      settle(run)
      assert.equal(result.relics, 2)
      assert.equal(fired.size, 2, 'Both side spells must fire')
      assert.ok(run.awakened && run.level >= awakeningLevels[0])
      break
    }
    settle(run)
    result.relics = run.rewards.relics.length
  }
  assert.ok(result.waves === 9 || run.status === 'dead', 'Campaign timed out')
  assert.ok(run.weaponCasts > 0 && run.weapon === id)
  return { ...result, level: run.level, casts: run.weaponCasts, kills: run.kills }
}

console.log(mode, 'seed', seed, values.idle ? 'stationary' : 'evasive', pacts)
const results = weapons.map((id) => {
  try {
    return play(id)
  } catch (error) {
    throw new Error('Campaign failed with ' + id, { cause: error })
  }
})
console.table(results)
const clears = results.filter((r) => r.waves === 9).length
const total = (key) => results.reduce((n, r) => n + r[key], 0)
console.log(clears, 'clears,', total('cards'), 'selections,', total('loads'), 'reloads')
// The full pact stack is a challenge run. Death counts as an outcome.
// Keep a stable, reproducible check on the baseline campaign and make
// sure the stress run can still be beaten without starting gear bonuses.
if (!values.idle && !values.hard && seed === 777 && !positionals.length) {
  if (values.base) {
    // A particular deck can lose. Every weapon must be viable across
    // the same three seeds used by the campaign suite.
    assert.ok(clears >= (weapons.length * 2) / 3, 'Review base campaign difficulty')
    for (const result of results.filter((r) => r.waves < 9)) {
      const retries = [45, 5923].map((nextSeed) => play(result.id, nextSeed))
      console.log(
        result.id,
        'waves cleared on seeds 45 and 5923',
        retries.map((r) => r.waves),
      )
      assert.ok(
        retries.some((r) => r.waves === 9),
        result.id + ' failed on all three seeds',
      )
    }
  } else assert.ok(clears > 0 && clears < weapons.length, 'Review full-pact difficulty')
}
