import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run } from './sim.js'
import { CombatLog } from './report.js'
import { Campaign } from './campaign.js'
import { applyElement } from './elements.js'
import { craftDamage } from './spellcraft.js'
import { claimReward, rewardOffer } from './rewards.js'
import { captureLog, restoreLog } from './battleSave.js'

test('DPS totals ignore overkill, count elites once and bin exact second boundaries', () => {
  const r = new Run()
  r.log = new CombatLog()
  const e = r.spawn('wisp', 200, 300)
  e.hp = 20
  e.elite = 'swift'
  r.elapsed = 1
  r.damage(e, 8, '#fff')
  r.elapsed = 1 + 1 / 60
  r.damage(e, 800, '#fff')
  r.damage(e, 20, '#fff')
  assert.equal(r.log.damage, 20)
  assert.equal(r.log.elites, 1)
  assert.deepEqual(r.log.last(2, 'damage'), [8, 12])
  assert.deepEqual(r.log.last(2, 'kills'), [0, 1])
})
test('combat report bounds history and leaves empty seconds at zero', () => {
  const log = new CombatLog()
  for (let i = 0; i < 140; i += 2) log.hit(i + 0.5, 10, { hp: 1 })
  assert.equal(log.samples.length, 20)
  assert.deepEqual(
    log.last(141, 'damage'),
    Array.from({ length: 20 }, (_, i) => (i % 2 && i < 19 ? 10 : 0)),
  )
  assert.equal(log.damage, 700)
})

test('report spans wave and reward boundaries, including perfect parries and Absolute Zero', () => {
  const run = new Campaign(1212)
  assert.deepEqual(run.log.last(0, 'damage'), [0])
  const p = run.player
  Object.assign(p, { dash: 0.15, invuln: 0.25 })
  run.hurt('archer', 'arrow', true)
  run.hurt('archer', 'arrow', true)
  assert.equal(run.log.reflected, 1)
  assert.equal(run.log.dodges, 1)
  Object.assign(p, { dash: 0, invuln: 0 })
  const imp = run.spawn('wisp', p.x + 32, p.y)
  run.reindex()
  imp.chill = 1
  applyElement(run, imp, 'ember')
  assert.equal(run.log.reactions.steam, 1)
  run.kills = run.killGoal
  run.elapsed = run.time = run.duration
  run.clearWave()
  const checkpoint = JSON.parse(JSON.stringify(run.saveCampaign()))
  const live = Campaign.loadCampaign(checkpoint)
  assert.deepEqual(live.log, run.log)
  assert.deepEqual(rewardOffer(live), rewardOffer(run))
  for (const r of [live, run]) {
    assert.ok(claimReward(r, rewardOffer(r).choices[0]))
    assert.deepEqual(r.reactionCounts, {})
    r.mods.absolute = 1
    const body = r.spawn('wisp', 4180, 3020)
    body.hp = 0
    body.frozen = 1
    craftDamage(r, body, 1)
    assert.deepEqual(r.reactionCounts, { shatter: 1 })
    assert.deepEqual(r.log.reactions, { steam: 1, shatter: 1 })
    assert.equal(r.log.reflected, 1)
  }
  assert.deepEqual(live.log, run.log)
})

test('flawless checks begin on activation and only losing HP can end them', () => {
  const run = new Campaign()
  const king = { id: 2, type: 'king', approaching: true }
  run.log.encounter(king, 15)
  assert.equal(run.log.duel, null)
  assert.deepEqual(run.log.seen, [])
  king.approaching = false
  run.log.encounter(king, 15)
  run.player.ward = 1
  run.hurt('archer', 'arrow')
  const untouched = restoreLog(captureLog(run.log))
  untouched.defeatedBoss(king, 15, true)
  assert.equal(untouched.flawless, true)
  assert.equal(untouched.bounty, true)
  run.player.invuln = 0
  run.hurt('archer', 'arrow')
  run.heal(2)
  run.log = restoreLog(captureLog(run.log))
  run.log.encounter(king, 15)
  run.log.defeatedBoss(king, 15, true)
  assert.equal(run.log.flawless, false)
  const historical = captureLog(run.log)
  delete historical.partial
  const old = restoreLog(historical)
  old.defeatedBoss(king, 15, true)
  assert.equal(old.partial, true)
  assert.equal(old.flawless, false)
  old.encounter(king, 16)
  old.defeatedBoss(king, 16, false)
  assert.equal(old.flawless, false)
})
