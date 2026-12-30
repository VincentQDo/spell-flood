// Run all 21 trials with node tests/steel-balance.mjs, or pass weapon IDs
// to focus on one matchup, e.g. node tests/steel-balance.mjs tonfa astrolabe.
// Default skills match Auto skill on mobile. Use --early-sunward to compare
// the original arsenal policy that cast as soon as a foe appeared.
//
// First 2.7 pass with --early-sunward, six melee weapons on normal difficulty
//   Seed 45, idle      All died on wave 3 in 77–80s, after 11–13 hits.
//   Seed 45, orbit     All reached wave 7–9 without dashing and took 15–21 hits.
//   Seed 5923, evade   All won in 290–316s with 2–13 hits.
// With the 260-unit trigger all three Valka builds reached wave 9 on orbit
// and took 3–7 hits on evade. Orin cleared with 8 hits on evade, died on
// wave 7 on orbit and died on wave 1 when left idle.
// These samples are balance signals. They are not thresholds or player win rates.
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { equip } from '../src/armory.js'
import { Campaign } from '../src/campaign.js'
import { isMelee } from '../src/melee.js'
import { collectXP, learn } from '../src/progression.js'
import { WEAPONS } from '../src/weapons.js'
import { choose, input, settle } from './campaign-policy.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'early-sunward': { type: 'boolean' } },
})
const weapons = positionals.length
  ? positionals
  : ['astrolabe', ...Object.keys(WEAPONS).filter(isMelee)]
for (const id of weapons) assert.ok(Object.hasOwn(WEAPONS, id), 'Unknown weapon ' + id)

function ready(run) {
  if (run.skill > 0) return false
  if (run.hero === 'knightess' && !values['early-sunward'])
    return run.nearest(run.player.x, run.player.y, null, 260)
  return run.enemies.some((e) => !e.approaching && e.hp > 0)
}

function play(id, style, seed) {
  const run = new Campaign(seed, 'normal', WEAPONS[id].hero)
  equip(run, { weapon: id })
  const result = { id, hits: 0, skills: 0, dashes: 0, returns: 0 }
  for (let tick = 0; tick < 60 * 900; tick++) {
    if (style !== 'idle' && ready(run) && run.useSkill()) result.skills++
    run.step(1 / 60, input(run, style))
    collectXP(run, 1 / 60)
    for (const event of run.events) {
      if (event.type === 'dash') result.dashes++
      if (event.type === 'melee' && event.returning) result.returns++
    }
    run.events.length = 0
    if (run.status === 'dead') {
      result.hits += run.waveHits
      break
    }
    while (run.offer) assert.ok(learn(run, choose(run.offer)))
    if (run.status === 'reward') {
      result.hits += run.waveHits
      settle(run)
    }
    if (run.status === 'won') break
  }
  assert.ok(['won', 'dead'].includes(run.status), 'Timeout with ' + id)
  if (style !== 'evade') assert.equal(result.dashes, 0)
  return {
    ...result,
    wave: run.wave,
    outcome: run.status,
    seconds: Math.round(run.elapsed),
    primaries: run.weaponCasts,
  }
}

console.log('Sunward triggers', values['early-sunward'] ? 'on sight' : 'within 260 units')
for (const style of ['idle', 'orbit', 'evade']) {
  const seed = style === 'evade' ? 5923 : 45
  console.log(style, 'seed', seed)
  console.table(weapons.map((id) => play(id, style, seed)))
}
