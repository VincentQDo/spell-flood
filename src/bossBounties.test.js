import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { activeRewards, claimReward, rewardDamage, rewardOffer } from './rewards.js'
import { learn, setModifiers, xpCost } from './progression.js'
import { skillHit } from './spellcraft.js'

const tick = 1 / 60
const save = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const resume = (run) => Campaign.loadCampaign(save(run))

function hunt(wave = 3, difficulty = 'normal') {
  const run = new Campaign(187, difficulty)
  run.wave = wave - 1
  run.startWave()
  run.time = run.elapsed = 5
  run.kills = run.killGoal
  const { x, y } = run.player
  run.spawn('brute', x + 300, y)
  run.directCampaign(tick)
  Object.assign(run.boss, { x: x - 180, y, approaching: false })
  run.reindex()
  return run
}

test('killing the boss immediately pays once and dismisses surviving guards without farmable XP', () => {
  let run = hunt()
  const boss = run.boss
  run.rerolls = 1
  run.damage(boss, 100000)
  run.damage(boss, 100000)
  assert.equal(run.rerolls, 2)
  assert.equal(run.score, boss.points + 1000)
  assert.equal(run.kills, run.killGoal + 1)
  assert.equal(run.events.filter((e) => e.type === 'bounty').length, 1)
  assert.equal(run.rewards.bounties, 1)
  assert.equal(rewardDamage(run), 1.08)
  // Background the app after a manual skill but before the following frame.
  run = resume(run)
  assert.equal(run.enemies.length, 1)
  run.step(tick)
  assert.equal(run.status, 'reward')
  assert.equal(run.enemies.length, 0)
  assert.equal(run.kills, run.killGoal + 1)
  assert.equal(run.xp, 6)
  assert.ok(run.time < run.duration)
  assert.equal(run.score, boss.points + 1000 + 300 + 150)
  const offer = rewardOffer(run)
  assert.equal(offer.kind, 'mythic')
  run = resume(run)
  assert.deepEqual(rewardOffer(run), offer)
  assert.ok(claimReward(run, offer.choices[0]))
  assert.equal(rewardOffer(run).kind, 'route')
  assert.ok(claimReward(run, rewardOffer(run).choices[0]))
  assert.equal(run.wave, 4)
  assert.equal(activeRewards(run)[0].name, 'Boss Sigil')
  assert.equal(run.rerolls, 2)
  const guard = run.spawn('brute', run.player.x + 50, run.player.y)
  const hp = guard.hp
  run.damage(guard, 25)
  assert.equal(hp - guard.hp, 27)
  assert.equal(rewardDamage(new Campaign()), 1)
})

test('a simultaneous level-up cannot consume the boss pick or repeat the bonus on reload', () => {
  let run = hunt()
  run.xp = xpCost(run.level) - 1
  run.damage(run.boss, 100000)
  run.step(tick)
  assert.equal(run.offer.kind, 'level')
  assert.equal(rewardOffer(run), null)
  const score = run.score
  run = resume(run)
  assert.ok(learn(run, run.offer.choices[0]))
  run = resume(run)
  assert.equal(rewardOffer(run).kind, 'mythic')
  assert.equal(run.rerolls, 3)
  assert.equal(run.rewards.bounties, 1)
  assert.equal(run.score, score)
  assert.throws(() => Campaign.loadCampaign({ ...save(run), finalWave: 11 }))
  const forged = save(run)
  forged.rewards.bounties++
  assert.throws(() => Campaign.loadCampaign(forged))
})

test('the full route gives five sigils and only the last boss opens Endless', () => {
  let run = new Campaign(123)
  for (let wave = 1; wave <= 15; wave++) {
    assert.equal(run.wave, wave)
    const hunt = wave % 3 === 0
    const bosses = run.schedule.filter((e) => ['king', 'knight'].includes(e.type))
    assert.equal(bosses.length, hunt ? 1 : 0)
    assert.ok(run.schedule.at(-1).time < run.duration)
    assert.equal(run.waveKills, 0)
    run.kills += run.killGoal
    run.time = 10
    if (hunt) {
      run.directCampaign(tick)
      assert.equal(run.boss.type, bosses[0].type)
      run.boss.approaching = false
      run.damage(run.boss, 100000)
    }
    run.elapsed += run.time
    run.step(tick)
    run = resume(run)
    if (run.offer) learn(run, run.offer.choices[0])
    const hand = rewardOffer(run)
    assert.equal(hand.kind, hunt ? (wave > 9 ? 'improve' : 'mythic') : 'upgrade')
    assert.equal(run.rewards.bounties, Math.floor(wave / 3))
    assert.ok(claimReward(run, hand.choices[0]))
    if (hunt && wave < 15) assert.ok(claimReward(run, rewardOffer(run).choices[0]))
  }
  assert.equal(rewardOffer(run).kind, 'victory')
  assert.equal(resume(run).rewards.victoryMythic, run.rewards.relics[0])
  assert.ok(claimReward(run, 'continue'))
  run = resume(run)
  assert.equal(run.wave, 16)
  assert.equal(rewardDamage(run), 1.4)
  assert.equal(run.huntIndex, -1)
  run.spawn('knight', run.player.x - 170, run.player.y)
  run.damage(run.boss, 1e6)
  run.step(tick)
  assert.equal(run.status, 'playing')
  assert.equal(rewardDamage(run), 1.4)
})

test('frost chills during recovery and cannot hold a boss in a permanent freeze', () => {
  let run = hunt()
  setModifiers(run, { ...run.mods, frost: 5 })
  const freeze = () => {
    for (let i = 0; i < 30; i++) {
      run.uid++
      skillHit(run, run.boss, 1, '#ffffff', run.player)
    }
  }
  freeze()
  assert.ok(run.boss.frozen > 0)
  run = resume(run)
  run.moveEnemies(0.15)
  freeze()
  assert.ok(run.boss.chill > 0)
  assert.equal(run.boss.frozen, 0)
  run.moveEnemies(1.15)
  freeze()
  assert.ok(run.boss.frozen > 0)
})

test('late charges cost two hearts, respect wards, and stay gentle on Apprentice', () => {
  for (const [wave, difficulty, cost] of [
    [6, 'normal', 1],
    [12, 'normal', 2],
    [15, 'relaxed', 1],
    [15, 'hard', 2],
  ]) {
    const run = hunt(wave, difficulty)
    const hp = run.player.hp
    run.player.ward = 1
    run.hurt(run.boss.type, 'charge')
    assert.equal(run.player.hp, hp)
    run.player.invuln = 0
    run.hurt(run.boss.type, 'charge')
    assert.equal(run.player.hp, hp - cost)
    run.player.invuln = 0
    run.hurt(run.boss.type, 'arrow')
    assert.equal(run.player.hp, hp - cost - 1)
  }
})

test('the first lethal hit resolves a hunt even when both sides attack in one tick', () => {
  for (const bossFirst of [true, false]) {
    const run = hunt(15)
    run.player.hp = 1
    run.boss.hp = 1
    run.boss.burn = 1
    run.dotTick = 0
    Object.assign(run.enemies[0], { age: 1, x: run.player.x, y: run.player.y })
    if (!bossFirst) run.hurt('brute')
    run.step(tick)
    assert.equal(run.status, bossFirst ? 'reward' : 'dead')
    assert.equal(run.rewards.bounties, Number(bossFirst))
    assert.equal(
      run.events.some((event) => event.type === 'bounty'),
      bossFirst,
    )
  }
})
