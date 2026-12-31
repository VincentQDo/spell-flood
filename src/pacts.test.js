import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { PACTS, validPacts, pactBonus } from './pacts.js'
import { collectXP } from './progression.js'
import { tickSites } from './sites.js'

const all = Object.keys(PACTS)
const save = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const resume = (run) => Campaign.loadCampaign(save(run))
const count = (run, type) => run.enemies.filter((e) => e.type === type).length

test('all 16 pact selections survive reload without changing the base wave plan', () => {
  const base = new Campaign()
  assert.deepEqual(base.pacts, [])
  assert.equal(pactBonus(all), 50)
  for (let mask = 0; mask < 16; mask++) {
    const run = new Campaign()
    run.pacts = all.filter((_, i) => mask & (1 << i))
    const live = resume(run)
    assert.deepEqual(live.pacts, run.pacts)
    assert.deepEqual(live.schedule, base.schedule)
    assert.equal(live.loot.state(), base.loot.state())
    assert.equal(
      pactBonus(live.pacts),
      run.pacts.reduce((sum, id) => sum + PACTS[id].bonus, 0),
    )
  }
})

test('duplicate or unknown pacts and unearned carry cannot enter a checkpoint', () => {
  const run = new Campaign()
  run.pacts = ['retinue']
  const data = save(run)
  for (const pacts of [null, ['iron', 'iron'], ['toString'], ['mist'], [['iron']], 'iron']) {
    assert.equal(validPacts(pacts), false)
    assert.equal(pactBonus(pacts), 0)
    assert.throws(() => Campaign.loadCampaign({ ...data, pacts }), /pacts/)
  }
  for (const xp of [-1, 0.4, 100, '0', null]) {
    const pactRemainders = { score: 0, xp }
    assert.throws(() => Campaign.loadCampaign({ ...data, pactRemainders }), /pacts/)
  }
})

test('the first Ironhorn gets a guard pair and every Ironhorn gets swift flankers', () => {
  const run = new Campaign()
  run.pacts = ['crosswind', 'retinue']
  const brutes = run.schedule.filter((entry) => entry.type === 'brute')
  run.spawnScheduled(brutes[0])
  assert.equal(count(run, 'warder'), 2)
  assert.equal(count(run, 'bat'), 2)
  const control = new Campaign()
  control.pacts = run.pacts
  const ordinary = control.spawn('bat', 200, 200)
  for (const bat of run.enemies.filter((e) => e.type === 'bat')) {
    assert.equal(bat.elite, 'swift')
    assert.equal(bat.speed, 1.4 * ordinary.speed)
    assert.ok(Math.hypot(bat.x - run.player.x, bat.y - run.player.y) > 500)
  }
  const live = resume(run)
  live.spawnScheduled(live.schedule.filter((entry) => entry.type === 'brute')[1])
  assert.equal(count(live, 'warder'), 2)
  assert.equal(count(live, 'bat'), 4)
})

test('pact pressure stacks additively and cannot heal a wounded boss on reload', () => {
  const base = new Campaign().spawn('knight', 123, 234)
  const run = new Campaign()
  run.pacts = all
  const knight = run.spawn('knight', 123, 234)
  assert.equal(knight.maxHp, Math.round(base.maxHp * 2.4))
  assert.equal(knight.speed, base.speed * 1.24)
  run.damage(knight, 123)
  assert.equal(resume(run).boss.hp, knight.maxHp - 123)
  run.wave = 125
  run.startWave()
  const king = run.spawn('king', 123, 234)
  assert.equal(king.maxHp, 95000)
  assert.equal(resume(run).boss.maxHp, 95000)
})

test('slowing both guards removes the Ash King’s shield even near a map corner', () => {
  const run = new Campaign()
  run.pacts = ['retinue']
  Object.assign(run.player, { x: run.bounds.px, y: run.bounds.py })
  run.wave = 8
  run.startWave()
  run.kills = run.killGoal
  run.directCampaign(1 / 60)
  assert.equal(count(run, 'warder'), 2)
  const boss = run.boss
  run.damage(boss, 100)
  assert.equal(boss.hp, boss.maxHp)
  for (let tick = 0; tick < 15 * 60 && run.enemies.some((e) => e.approaching); tick++)
    run.moveEnemies(1 / 60)
  assert.ok(run.enemies.every((e) => !e.approaching))
  run.damage(boss, 100)
  assert.equal(boss.maxHp - boss.hp, 65)
  for (const e of run.enemies) if (e.type === 'warder') e.slow = 1
  run.damage(boss, 100)
  assert.equal(boss.maxHp - boss.hp, 165)
})

test('Cold Iron applies to brutes and archers, and slowing them bypasses armor', () => {
  const run = new Campaign()
  run.pacts = ['iron']
  for (const type of ['brute', 'archer', 'mage']) {
    const foe = run.spawn(type, 200, 200)
    run.damage(foe, 10)
    assert.equal(foe.maxHp - foe.hp, type === 'mage' ? 10 : 6)
    foe.slow = 1
    const hp = foe.hp
    run.damage(foe, 10)
    assert.equal(hp - foe.hp, 10)
  }
})

test('Drought stops boss wave healing but leaves shrine recovery intact', () => {
  for (const pacts of [[], ['drought']]) {
    const run = new Campaign()
    run.pacts = pacts
    run.wave = 2
    run.startWave()
    run.player.hp = 1
    run.time = run.elapsed = run.duration
    run.kills = run.killGoal + 1
    run.bossSpawns = 1
    run.clearWave()
    const live = resume(run)
    assert.equal(live.player.hp, pacts.length ? 1 : 3)
    live.startWave()
    const hp = live.player.hp
    Object.assign(live.player, { x: live.sites[3].x, y: live.sites[3].y })
    tickSites(live, 1 / 60)
    assert.equal(live.player.hp, hp + 2)
  }
})

test('fractions accumulate across reloads and boss gems pay once without extra chests', () => {
  let run = new Campaign()
  run.pacts = all
  for (let i = 0; i < 2; i++) {
    const bat = run.spawn('bat', run.player.x, run.player.y)
    run.damage(bat, 100)
    run.damage(bat, 100)
    run = resume(run)
    assert.equal(run.score, Math.floor((i + 1) * 15 * 1.5))
    assert.equal(run.xp, Math.floor((i + 1) * 0.5))
  }
  collectXP(run, 1 / 60)
  assert.equal(run.xp, 3)
  const boss = run.spawn('knight', run.player.x, run.player.y)
  run.damage(boss, 5000)
  run = resume(resume(run))
  assert.equal(run.score, (30 + 250) * 1.5 + 1000)
  assert.equal(run.xp, 6)
  assert.equal(run.gems.length, 1)
  assert.equal(run.chests, 0)
  collectXP(run, 1 / 60)
  assert.equal(run.xp, 12)
  assert.equal(run.offer, null)
  assert.deepEqual(save(resume(run)), save(run))
})

test('stacked pacts stay inside save limits even if every Endless spawn survives', () => {
  const run = new Campaign(1337, 'hard')
  run.pacts = all
  // Endless rotates three wave plans. By wave 31 pack frequency and speed cap.
  for (const wave of [1, 3, 6, 9, 31, 32, 33]) {
    run.wave = wave - 1
    run.startWave()
    for (const entry of run.schedule) {
      run.spawnIndex++
      run.spawnScheduled(entry)
    }
    run.kills += run.killGoal
    for (const _ of run.leaders) run.directCampaign(1 / 60)
    const extraSummons = 4 * count(run, 'summoner')
    assert.ok(run.enemies.length + extraSummons < 512)
    assert.deepEqual(save(resume(run)), save(run))
  }
})
