import { legacyRules } from '../tests/legacy-rules.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Campaign } from './campaign.js'
import { encounterView, outside } from './arrivals.js'
import { collectXP, learn } from './progression.js'
import { phoneFrame } from './viewport.js'
import { choose, input, settle } from '../tests/campaign-policy.mjs'

const dt = 1 / 60
const save = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const resume = (run) => Campaign.loadCampaign(save(run))
function at(wave) {
  const run = new Campaign(2100)
  if (wave > 1) {
    run.wave = wave - 1
    run.startWave()
  }
  run.frame = phoneFrame(390, 844)
  return run
}

test('kill goals reset in each act and rise to a cap in Endless', () => {
  const goals = [35, 55, 12, 90, 105, 24, 175, 200, 44, 215, 230, 45, 240, 250, 65]
  const run = at(1)
  for (const goal of goals) {
    assert.equal(run.killGoal, goal)
    assert.equal(run.waveKills, 0)
    assert.equal(run.nextBossGoal, run.wave % 3 ? 0 : goal)
    run.kills += goal + 2
    run.startWave()
  }
  assert.equal(run.killGoal, 255)
  assert.equal(at(100).killGoal, 320)
})

test('ordinary waves never time out or require hunting down a distant survivor', () => {
  const run = at(1)
  run.time = run.elapsed = run.duration + 0.1
  run.spawnIndex = run.schedule.length
  run.kills = run.killGoal - 1
  run.step(dt)
  run.clearWave()
  assert.equal(run.status, 'playing')
  assert.equal(run.enemies.length, 0)
  const distant = run.spawn('brute', 600, 600)
  const { x, y } = distant
  run.time = run.elapsed = run.duration + 1 - dt
  const copy = resume(run)
  for (const r of [run, copy]) {
    r.step(dt)
    assert.equal(r.enemies.length, 5)
    assert.equal(r.kills, 34)
    assert.ok(
      r.enemies.slice(1).every((e) => e.approaching && outside(encounterView(r), e.x, e.y, 0)),
    )
    assert.ok(Math.hypot(r.enemies[0].x - x, r.enemies[0].y - y) <= distant.speed * dt + 1e-6)
    r.damage(r.spawn('wisp', r.player.x + 100, r.player.y), 1e6)
  }
  assert.deepEqual(save(copy), save(run))
  const paused = resume(run)
  paused.step(dt)
  assert.equal(paused.status, 'reward')
  assert.equal(paused.kills, 35)
  assert.equal(paused.enemies.length, 0)
  assert.equal(paused.xp, 2)
  assert.deepEqual(save(resume(paused)), save(paused))
})

test('one bonus XP per seven kills survives mid-chain saves and resets each ordinary wave', () => {
  for (const [wave, bonus] of [
    [1, 2],
    [2, 2],
    [3, 0],
    [16, 0],
  ]) {
    let run = at(wave)
    run.startKills = run.kills = 50
    for (let i = 1; i <= 14; i++) {
      run.damage(run.spawn('wisp', run.player.x + 10, run.player.y), 1e6)
      if (i === 6 || i === 7) run = resume(run)
    }
    assert.equal(run.xp, bonus)
    collectXP(run, dt)
    assert.equal(run.xp, 14 + bonus)
    assert.equal(run.waveKills, 14)
    run.startWave()
    assert.equal(run.waveKills, 0)
  }
})

test('phone starter route reaches the level-five Rare before the first boss without farming', () => {
  const run = at(1)
  for (let wave = 1; wave <= 2; wave++) {
    while (run.status === 'playing' && run.time < 90) {
      if (!run.skill && run.weaponTarget()) run.useSkill()
      run.step(dt, input(run, 'evade'))
      collectXP(run, dt)
      run.events.length = 0
      while (run.offer) assert.ok(learn(run, choose(run.offer)))
    }
    assert.equal(run.status, 'reward')
    assert.ok(run.waveKills >= run.killGoal)
    settle(run)
  }
  assert.equal(run.wave, 3)
  assert.ok(run.level >= 5)
})

test('a hunt survives its old boss time and a blocked entrance, then spawns once', () => {
  let run = at(3)
  run.kills = run.killGoal - 1
  run.time = run.elapsed = run.duration
  run.spawnIndex = run.huntIndex
  run.step(dt)
  assert.equal(run.spawnIndex, run.schedule.length)
  assert.equal(run.status, 'playing')
  assert.equal(run.boss, undefined)
  run = resume(run)
  run.kills++
  const { uid } = run
  run.bounds = { ...run.bounds, ex: 3900, ex2: 4200, ey: 2950, ey2: 3200 }
  run.step(dt)
  assert.equal(run.uid, uid)
  assert.equal(run.bossSpawns, 0)
  run = resume(run)
  run.step(dt)
  assert.ok(run.boss.approaching)
  const id = run.boss.id
  run = resume(run)
  run.step(dt)
  assert.equal(run.boss.id, id)
  assert.equal(run.bossSpawns, 1)
  assert.equal(run.enemies.filter((e) => e.type === 'knight').length, 1)
  assert.equal(run.events.filter((e) => e.type === 'boss').length, 0)
})

test('a hunt that summons early ignores the legacy timed boss and limits reserves', () => {
  let run = at(9)
  run.kills = run.killGoal
  run.step(dt)
  assert.equal(run.boss.type, 'king')
  run.spawnIndex = run.huntIndex
  run.time = run.elapsed = run.schedule[run.huntIndex].time
  run.step(dt)
  assert.equal(run.enemies.filter((e) => e.type === 'king').length, 1)
  run.spawnIndex = run.schedule.length
  Object.assign(run.boss, { x: 600, y: 600 })
  run.enemies = [run.boss]
  run.reindex()
  for (let i = 1; i <= 6; i++) {
    run.time = run.elapsed = run.duration + i * 5 - dt
    run = resume(run)
    run.step(dt)
  }
  assert.equal(run.enemies.filter((e) => e.type === 'bat').length, 6)
  assert.equal(run.status, 'playing')
})

test('the 15% close-range bonus applies only to bosses in new objective campaigns', () => {
  const run = at(9)
  const old = save(run)
  delete legacyRules(old).objective
  const legacy = Campaign.loadCampaign(old)
  function damage(game, type, distance) {
    const e = game.spawn(type, game.player.x + distance, game.player.y)
    game.damage(e, 100)
    return e.maxHp - e.hp
  }
  assert.equal(damage(run, 'king', 400), 115)
  assert.equal(damage(run, 'knight', 401), 100)
  assert.equal(damage(run, 'brute', 200), 100)
  assert.equal(damage(legacy, 'king', 200), 100)
})

test('Endless needs the quota and all leaders, regardless of kill order and saves', () => {
  for (const bossesFirst of [true, false]) {
    let run = at(20)
    assert.equal(run.leaders.length, 2)
    assert.equal(run.nextBossGoal, Math.ceil(run.killGoal / 3))
    run.kills = run.nextBossGoal
    run.step(dt)
    assert.equal(run.bossSpawns, 1)
    assert.equal(run.nextBossGoal, Math.ceil((2 * run.killGoal) / 3))
    run = resume(run)
    run.kills = bossesFirst ? run.nextBossGoal : run.killGoal
    run.step(dt)
    assert.equal(run.bossSpawns, 2)
    assert.equal(run.status, 'playing')
    for (let n = 0; n < 2; n++) {
      run = resume(run)
      assert.equal(run.status, 'playing')
      run.boss.approaching = false
      run.damage(run.boss, 1e6)
      run.step(dt)
    }
    if (bossesFirst) {
      assert.equal(run.status, 'playing')
      run.kills = run.killGoal
      run.step(dt)
    }
    assert.equal(run.status, 'reward')
    assert.equal(run.rewards.bounties, 0)
    assert.equal(resume(run).status, 'reward')
  }
})

test('only old routes retain clocks, including after saving again', () => {
  const old = save(at(1))
  delete legacyRules(old).objective
  let run = Campaign.loadCampaign(old)
  run.time = run.elapsed = run.duration - dt
  run.spawnIndex = run.schedule.length
  run.step(dt)
  assert.equal(run.status, 'reward')
  assert.equal(run.kills, 0)
  assert.throws(() => Campaign.loadCampaign({ ...save(run), time: 1 }), /checkpoint/)
  run = resume(run)
  settle(run)
  assert.equal(run.killGoal, 0)
  assert.equal(save(run).objective, undefined)
})

test('invalid counters and unfinished early reward saves are rejected', () => {
  const run = at(3)
  run.kills = run.killGoal
  const data = save(run)
  for (const objective of [
    null,
    {},
    { kills: -1, bossSpawns: 0 },
    { kills: 13, bossSpawns: 0 },
    { kills: 1.1, bossSpawns: 0 },
    { kills: 0, bossSpawns: 1 },
    { kills: 12, bossSpawns: 2 },
    { kills: 12, bossSpawns: 1 },
  ])
    assert.throws(() => Campaign.loadCampaign({ ...data, objective }), /objective|hunt boss/)
  const ordinary = at(1)
  ordinary.kills = ordinary.killGoal
  ordinary.step(dt)
  const paid = save(ordinary)
  paid.objective.kills--
  assert.throws(() => Campaign.loadCampaign(paid), /objective/)
})

test('a wounded Orin recovers one extra heart around a hunt, once, unless Drought is active', () => {
  for (const wave of [1, 2, 3, 8, 9, 14, 15, 16, 17, 18]) {
    for (const drought of [true, false]) {
      const run = at(wave)
      if (drought) run.pacts = ['drought']
      run.player.hp = 1
      run.kills += run.killGoal + run.leaders.length
      run.bossSpawns = run.leaders.length
      run.clearWave()
      run.clearWave()
      const boss = Number(wave % 3 === 0)
      const extra = Number(wave <= 15 && wave % 3 !== 1)
      assert.equal(run.player.hp, drought ? 1 : 1 + boss + extra)
    }
  }
})
