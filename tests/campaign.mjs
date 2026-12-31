import { chooseEvolution } from '../src/progression.js'
import assert from 'node:assert/strict'
import { Campaign } from '../src/campaign.js'
import { collectXP, learn } from '../src/progression.js'
import { choose, input, settle } from './campaign-policy.mjs'
const dt = 1 / 60
function play(hero, mode, seed) {
  let run = new Campaign(seed, mode, hero)
  let hits = 0,
    relics = 0
  for (let tick = 0; tick < 60 * 1800; tick++) {
    if (!run.skill && run.weaponTarget()) run.useSkill()
    run.step(dt, input(run, 'evade'))
    collectXP(run, dt)
    run.events.length = 0
    if (run.status === 'dead') return [run.wave - 1, run.level, hits + run.waveHits, relics]
    if (tick % 351 === 0 || run.offer) {
      const save = JSON.parse(JSON.stringify(run.saveCampaign()))
      run = Campaign.loadCampaign(save)
    }
    while (run.offer || run.evolutionPending) {
      if (run.evolutionPending) {
        if (!chooseEvolution(run, 'starcaller')) throw Error('Evolution stalled')
        continue
      }
      assert.notEqual(run.offer.kind, 'chest')
      assert.ok(learn(run, choose(run.offer)))
    }
    if (run.status === 'reward') {
      hits += run.waveHits
      if (run.wave === run.finalWave) {
        settle(run)
        relics = run.rewards.relics.length
        assert.equal(relics, 3)
        return [run.finalWave, run.level, hits, relics]
      }
      settle(run)
      relics = run.rewards.relics.length
    }
  }
  throw Error('Timeout for ' + hero + ' on ' + mode + ' seed ' + seed)
}
for (const mode of ['normal', 'relaxed', 'hard']) {
  const hero = 'hero'
  const results = [777, 45, 5923].map((seed) => play(hero, mode, seed))
  console.log(mode, hero, '[waves cleared, level, hits, Mythics]', JSON.stringify(results))
}
