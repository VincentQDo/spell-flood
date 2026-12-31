import assert from 'node:assert/strict'
import test from 'node:test'
import { Campaign } from './campaign.js'
import { tickSites, switchBlessing, blessingText } from './sites.js'
import { rewardOffer, claimReward, activeRewards } from './rewards.js'
import { setModifiers } from './progression.js'
import { settle } from '../tests/campaign-policy.mjs'

const dt = 1 / 60
const save = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const reload = (run) => Campaign.loadCampaign(save(run))
function visit(run, i) {
  const { x, y } = run.sites[i]
  Object.assign(run.player, { x, y })
  tickSites(run, dt)
}
function close(run) {
  run.kills += run.killGoal + run.leaders.length
  run.bossSpawns = run.leaders.length
  run.clearWave()
}
function orders(ids) {
  return !ids.length
    ? [[]]
    : ids.flatMap((id) => orders(ids.filter((other) => other !== id)).map((rest) => [id, ...rest]))
}
function checkBlessing(run, id) {
  assert.equal(run.blessing, id)
  assert.equal(run.sitePower, id === 2)
  assert.equal(run.siteHaste, id === 0)
  run.skill = 2
  tickSites(run, 1)
  assert.equal(run.skill, id === 1 ? 1.5 : 2)
  assert.equal(run.nextBloom, Infinity)
  assert.equal(save(run).nextBloom, null)
}
test('all 24 paths equip only the first blessing, keep instant boons and allow homecoming', () => {
  for (const path of orders([0, 1, 2, 3])) {
    let run = new Campaign()
    visit(run, 4)
    assert.ok(!run.homecoming)
    for (const id of path) {
      run.player.hp = 2
      run.skill = run.nova = 4
      run.player.invuln = 0
      run.beacon = id
      visit(run, id)
      assert.equal(run.beacon, -1)
      assert.equal(run.player.hp, 4)
      assert.equal(run.skill + run.nova, 0)
      assert.equal(run.player.invuln, 1.5)
      assert.equal(run.pulse.r, 550)
      checkBlessing(run, path[0])
      assert.ok(!switchBlessing(run, path[1]))
      run = reload(run)
      checkBlessing(run, path[0])
    }
    run.player.hp = 1
    visit(run, 4)
    assert.ok(run.homecoming)
    assert.equal(run.player.hp, run.player.maxHp)
    assert.equal(run.pulse.r, 1500)
    assert.equal(run.nextPulse, 15)
    checkBlessing(reload(run), path[0])
  }
})

test('only one free change at a boss or refinement chest, independent of route choice and reload', () => {
  let run = new Campaign()
  for (const index of [2, 3, 0, 1]) visit(run, index)
  for (let wave = 1; wave <= 18; wave++) {
    close(run)
    const from = run.blessing
    const to = (from + 1) % 4
    const hand = rewardOffer(run)
    if (wave % 3 === 0) {
      run = reload(run)
      assert.ok(!switchBlessing(run, 4))
      assert.ok(!switchBlessing(run, from))
      assert.ok(switchBlessing(run, to))
      assert.deepEqual(rewardOffer(run), hand)
      assert.ok(!switchBlessing(reload(run), from))
      assert.ok(claimReward(run, hand.choices[0]))
      run = reload(run)
      if (wave <= 15) assert.ok(!switchBlessing(run, from))
      if (wave < 15) assert.ok(claimReward(run, rewardOffer(run).choices[0]))
      if (wave === 15) assert.ok(claimReward(run, 'continue'))
      checkBlessing(run, to)
    } else {
      assert.ok(!switchBlessing(run, to))
      settle(run)
    }
    assert.equal(run.wave, wave + 1)
  }
})

test('no unlocks and invalid, unvisited or future shrine selections do not grant a blessing', () => {
  const run = new Campaign()
  run.wave = 2
  run.startWave()
  close(run)
  assert.ok(!switchBlessing(run, 2))
  const data = save(run)
  for (const patch of [{ blessing: 0 }, { switchedWave: 3 }, { rescueWave: 1 }, { nextBloom: 8 }])
    assert.throws(() => Campaign.loadCampaign({ ...data, ...patch }))
  settle(run)
  visit(run, 0)
  for (const patch of [
    { blessing: 3 },
    { blessing: -1 },
    { blessing: '0' },
    { switchedWave: 6 },
    { rescueWave: 4 },
  ])
    assert.throws(() => Campaign.loadCampaign({ ...save(run), ...patch }))
})

test('Sunpetal uses current maximum health and fires once after real damage, preserving the lost heart in the log', () => {
  for (const difficulty of ['normal', 'hard']) {
    let run = new Campaign(37, difficulty)
    visit(run, 3)
    assert.match(blessingText(run, 3), /Ready/)
    const half = Math.floor(run.player.maxHp / 2)
    Object.assign(run.player, { hp: half + 1, invuln: 0, ward: 1 })
    tickSites(run, dt)
    run.hurt('wisp')
    assert.equal(run.player.ward, 0)
    assert.equal(run.rescueWave, 0)
    run.player.invuln = 0
    run = reload(run)
    run.hurt('bat')
    run.hurt('wisp')
    assert.equal(run.waveHits, 1)
    assert.equal(run.player.hp, half + 1)
    assert.equal(run.rescueWave, run.wave)
    assert.equal(run.events.filter((e) => e.type === 'rescue').length, 1)
    assert.match(activeRewards(run).find((e) => e.id === 'sunpetal').desc, /Used/)
    run = reload(run)
    run.player.invuln = 0
    run.hurt('wisp')
    visit(run, 3)
    assert.equal(run.player.hp, half)
    close(run)
    run = reload(run)
    assert.equal(run.player.hp, half)
    settle(run)
    assert.match(blessingText(run, 3), /Ready/)
    run.player.hp = half
    tickSites(run, dt)
    assert.equal(run.player.hp, half + 1)
    assert.equal(run.rescueWave, 2)
  }
})

test('Sunpetal adjusts for max-heart ranks, stacks with life drain and pickups and cannot revive', () => {
  const run = new Campaign()
  visit(run, 3)
  run.player.hp = 3
  tickSites(run, dt)
  assert.equal(run.rescueWave, 0)
  setModifiers(run, { ...run.mods, vampirism: 1, vitality: 1 })
  run.player.hp = 3
  tickSites(run, dt)
  assert.equal(run.player.hp, 4)
  const enemy = run.spawn('king', run.player.x + 300, run.player.y)
  run.damage(enemy, 650)
  assert.equal(run.player.hp, 5)
  run.drops.push({ x: run.player.x, y: run.player.y, kind: 'heart', life: 1 })
  run.moveDrops(dt)
  assert.equal(run.player.hp, 6)
  assert.equal(run.rescueWave, 1)
  run.wave = 11
  run.startWave()
  Object.assign(run.player, { hp: 2, invuln: 0 })
  run.hurt('king', 'charge')
  assert.equal(run.player.hp, 0)
  tickSites(run, dt)
  assert.equal(run.rescueWave, 1)
})

test('Drought permits combat rescue, including on the final boss hit, and blocks both clear heals', () => {
  let run = new Campaign()
  run.pacts = ['drought']
  run.wave = 2
  run.startWave()
  visit(run, 3)
  const boss = run.spawn('knight', run.player.x - 130, run.player.y)
  run.kills = run.killGoal
  run.bossSpawns = 1
  Object.assign(run.player, { hp: 2, invuln: 0 })
  run.hurt('knight', 'charge')
  assert.equal(run.player.hp, 2)
  run.damage(boss, 1e6)
  run.step(dt)
  assert.equal(run.status, 'reward')
  run = reload(run)
  assert.equal(run.player.hp, 2)
  assert.equal(run.rescueWave, 3)
  settle(run)
  tickSites(run, dt)
  assert.equal(run.player.hp, 3)
  assert.equal(run.rescueWave, 4)
})
