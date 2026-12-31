import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { routeChoices, routes, routeAt, shapePlan, landmark } from './routes.js'
import { plannedWave, wavePlan } from './sim.js'
import { activeRewards, claimReward, rewardOffer } from './rewards.js'
import { legacyRules } from '../tests/legacy-rules.mjs'
import { phoneFrame } from './viewport.js'
import { nextBossAttack } from './bossPatterns.js'
import { encounterView, outside } from './arrivals.js'
import { tickHazard, windup } from './hazards.js'
import { settle } from '../tests/campaign-policy.mjs'

const dt = 1 / 60
const save = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const reload = (run) => Campaign.loadCampaign(save(run))
const at = (wave, route) => {
  const act = Math.floor((wave - 1) / 3)
  let seed = 1
  if (route) while (!routeChoices(seed, act * 3).includes(route)) seed++
  const run = new Campaign(seed)
  run.wave = wave - 1
  for (let n = 1; n <= Math.min(act, 4); n++) run.routes.push(routeChoices(seed, 3 * n)[0])
  if (route) run.routes[act - 1] = route
  run.startWave()
  return run
}
const clear = (run) => {
  run.kills += run.killGoal + run.leaders.length
  run.bossSpawns = run.leaders.length
  run.clearWave()
  return rewardOffer(run)
}

test('all pairs on 1000 seeds, no repeating pairs, no coupling to other draws', () => {
  const pairs = Array.from({ length: 4 }, () => new Set())
  for (let seed = 1; seed <= 1000; seed++) {
    let last
    for (const [i, bag] of pairs.entries()) {
      const options = routeChoices(seed, 3 * (i + 1))
      assert.deepEqual(options, routeChoices(seed, 3 * (i + 1)))
      assert.equal(new Set(options).size, 2)
      const key = options.sort().join()
      assert.notEqual(key, last)
      last = key
      bag.add(key)
    }
  }
  for (const bag of pairs) assert.equal(bag.size, 3)
})

test('both routes resume at every boss chest, carry the same rank and preserve gates and position', () => {
  let run = new Campaign(82)
  run.player.x += 60
  for (let wave = 1; wave <= 15; wave++) {
    const chest = clear(run)
    run = reload(run)
    assert.deepEqual(rewardOffer(run), chest)
    const id = chest.choices[0]
    assert.ok(claimReward(run, id))
    if (wave % 3 || wave === 15) continue
    const path = rewardOffer(run)
    assert.equal(path.kind, 'route')
    assert.equal(path.receipt, chest.receipt)
    assert.deepEqual(path.choices, routeChoices(run.seed, wave))
    assert.ok(!claimReward(run, id))
    assert.ok(!claimReward(run, path.choices[0], wave, 'another-receipt'))
    const excluded = Object.keys(routes).find((id) => !path.choices.includes(id))
    assert.ok(!claimReward(run, excluded))
    for (const mutate of [
      (data) => data.rewards.claimed--,
      (data) => data.rewards.pending.choices.reverse(),
      (data) => (data.rewards.pending.choices[0] = excluded),
      (data) => data.rewards.pending.wave++,
      (data) => data.routes.push(path.choices[1]),
      (data) => (data.rules = 209),
    ]) {
      const snapshot = save(run)
      mutate(snapshot)
      assert.throws(() => Campaign.loadCampaign(snapshot))
    }
    const variants = path.choices.map((choice) => {
      const variant = reload(run)
      assert.ok(claimReward(variant, choice))
      assert.ok(!claimReward(variant, choice))
      assert.equal(variant.wave, wave + 1)
      assert.equal(variant.routes.at(-1), choice)
      assert.deepEqual(variant.rewards.ranks, run.rewards.ranks)
      assert.equal(variant.player.x, run.player.x)
      assert.deepEqual(variant.schedule, plannedWave(variant))
      assert.deepEqual(reload(variant).schedule, variant.schedule)
      const malformed = save(variant)
      malformed.routes[malformed.routes.length - 1] = excluded
      assert.throws(() => Campaign.loadCampaign(malformed))
      return variant
    })
    assert.notDeepEqual(variants[0].schedule, variants[1].schedule)
    run = variants[0]
  }
  assert.equal(rewardOffer(run).kind, 'victory')
  assert.equal(run.routes.length, 4)
  assert.ok(claimReward(run, 'continue'))
  assert.equal(run.wave, 16)
})

test('2.10 kill saves keep the unweighted hand and neutral schedules through Endless', () => {
  const run = Campaign.loadCampaign(legacyRules(save(new Campaign(10))))
  for (let wave = 1; wave <= 21; wave++) {
    assert.equal(run.rules, 0)
    assert.deepEqual(run.schedule, wavePlan(run.seed, wave, 15))
    const offer = clear(run)
    assert.deepEqual(rewardOffer(reload(run)), offer)
    assert.equal(save(run).rules, undefined)
    const picks = settle(run, 'defense', true)
    assert.ok(picks.every((pick) => pick.kind !== 'route'))
  }
})

// Compare the entire scheduled roster, including the actual flank/escort
// generator and a conservative four extra imps per Bone cantor.
function budget(start, id, pacts) {
  const sum = { hp: 0, score: 0, xp: 0, guards: 0, swift: 0 }
  for (let wave = start; wave < start + 3; wave++) {
    const run = at(wave)
    run.pacts = pacts
    run.schedule = shapePlan(wavePlan(run.seed, wave, 15), wave, id)
    run.frame = phoneFrame(390, 844)
    run.player.x = run.player.y = 96
    for (const [index, entry] of run.schedule.entries()) {
      run.spawnIndex = index + 1
      assert.ok(run.spawnScheduled(entry, true))
    }
    for (const e of run.enemies.slice()) {
      assert.ok(e.approaching && outside(encounterView(run), e.x, e.y, 0))
      if (e.type === 'summoner') for (let i = 0; i < 4; i++) run.spawn('wisp', e.x, e.y)
    }
    for (const e of run.enemies) {
      sum.hp += e.maxHp
      sum.score += e.points
      sum.xp += ['king', 'knight'].includes(e.type) ? 6 : e.points >= 40 ? 2 : 1
      if (e.type === 'warder') sum.guards++
      if (e.elite === 'swift') sum.swift++
    }
  }
  return sum
}

test('substitutions stay within 5% per act with no pacts, Cold Iron or a full escort', () => {
  for (const pacts of [[], ['iron'], ['iron', 'retinue', 'crosswind']]) {
    for (const wave of [4, 7, 10, 13]) {
      const base = budget(wave, null, pacts)
      for (const id of Object.keys(routes)) {
        const changed = budget(wave, id, pacts)
        for (const key of ['hp', 'score', 'xp'])
          assert.ok(
            Math.abs(changed[key] / base[key] - 1) < 0.05,
            [pacts, id, wave, key, changed[key], base[key]].join(),
          )
        assert.equal(changed.swift, base.swift)
        assert.equal(changed.guards, base.guards)
      }
    }
  }
})

test('Siege bows alternate sides, Stampede preserves the first horn and Corruption waits for cantors', () => {
  for (let wave = 4; wave <= 15; wave++) {
    const plan = wavePlan(777, wave, 15)
    const count = (list, type) => list.filter((e) => e.type === type).length
    const hunt = wave % 3 === 0
    const delta = hunt ? 1 : 2
    for (const id of Object.keys(routes)) {
      const other = shapePlan(structuredClone(plan), wave, id)
      assert.equal(plan.length, other.length)
      assert.deepEqual(
        plan.map((e) => e.time),
        other.map((e) => e.time),
      )
      for (const type of ['brute', 'king', 'knight', 'warder'])
        assert.equal(count(other, type), count(plan, type))
      assert.equal(
        other.find((e) => e.type === 'brute').time,
        plan.find((e) => e.type === 'brute').time,
      )
      if (id === 'corruption') {
        const type = hunt || wave < 8 ? 'burrower' : 'summoner'
        assert.equal(count(other, type), count(plan, type) + 1)
        if (wave === 7) assert.equal(count(other, 'warder'), 1)
      } else {
        const type = id === 'siege' ? 'archer' : 'bat'
        assert.equal(count(other, type), count(plan, type) + delta)
        const lanes = other.filter((e) => e.type === type && e.lane !== undefined)
        assert.equal(lanes.length, delta)
        if (!hunt) {
          assert.ok(lanes[1].time - lanes[0].time >= 2)
          assert.ok(lanes[0].lane * lanes[1].lane < 0)
        }
        if (id === 'stampede' && wave % 3 === 2)
          assert.notEqual(
            other.filter((e) => e.type === 'brute')[1].time,
            plan.filter((e) => e.type === 'brute')[1].time,
          )
      }
    }
  }
})

test('favor tickets change support only, never the attack/defense guarantees', () => {
  for (const [id, route] of Object.entries(routes)) {
    let total = 0,
      control = 0
    for (let seed = 0; seed < 256; seed++) {
      const run = new Campaign(seed)
      const baseline = new Campaign(seed)
      for (const game of [run, baseline]) {
        game.wave = 3
        game.startWave()
      }
      run.route = id
      baseline.route = null
      const a = clear(run).choices,
        b = clear(baseline).choices
      assert.deepEqual(a.slice(0, 2), b.slice(0, 2))
      total += Number(route.favors.includes(a[2]))
      control += Number(route.favors.includes(b[2]))
    }
    assert.ok(total > control, id)
  }
})

test('Endless rotates blocks without layering conditions or granting more Sigils', () => {
  let run = at(16)
  run.rewards.bounties = 5
  const seen = new Set()
  for (let wave = 16; wave <= 35; wave++) {
    assert.equal(run.wave, wave)
    assert.equal(run.killGoal, Math.min(320, 250 + 5 * (wave - 15)))
    assert.equal(run.route, routeAt(run, wave))
    assert.equal(landmark(run), wave % 5 === 0)
    if (wave % 5 === 1) assert.notEqual(run.route, routeAt(run, wave - 1))
    else assert.equal(run.route, routeAt(run, wave - 1))
    seen.add(run.route)
    assert.ok(
      activeRewards(run)
        .find((card) => card.id === run.route)
        .desc.includes('Landmark'),
    )
    const base = wavePlan(run.seed, wave, 15)
    assert.deepEqual(
      run.schedule.map(({ type, time }) => [type, time]),
      base.map(({ type, time }) => [type, time]),
    )
    for (const entry of run.leaders) {
      run.kills = run.startKills + run.nextBossGoal
      run.directCampaign(dt)
      run = reload(run)
      const boss = run.boss
      assert.equal(boss.type, entry.type)
      assert.ok(boss.approaching)
      boss.approaching = false
      run.damage(boss, 1e6)
      assert.equal(run.rewards.bounties, 5)
      run.clearWave()
      assert.equal(run.status, 'playing')
    }
    // Focus this test on the wave clear hand after the boss payout.
    run.gems.length = 0
    run.kills = run.startKills + run.killGoal
    run.clearWave()
    run = reload(run)
    const [pick, ...others] = settle(run)
    assert.equal(others.length, 0)
    assert.equal(pick.kind, wave % 3 ? 'upgrade' : wave <= 24 ? 'mythic' : 'improve')
  }
  assert.equal(seen.size, 3)
  const high = at(100001)
  assert.equal(high.killGoal, 320)
  assert.deepEqual(reload(high).schedule, high.schedule)
})

test('landmark leaders stagger, preserve locked lanes and immediately attack when solo', () => {
  for (const wave of [20, 25, 30, 35]) {
    let run = at(wave)
    assert.equal(run.leaders.length, 2)
    run.kills = run.killGoal
    run.directCampaign(dt)
    run.directCampaign(dt)
    for (const [i, boss] of run.enemies.entries())
      Object.assign(boss, {
        approaching: false,
        x: run.player.x + (i ? 200 : -200),
        y: run.player.y,
      })
    run = reload(run)
    const [a, b] = run.enemies
    nextBossAttack(run, a)
    assert.equal(a.state, 'aim')
    nextBossAttack(run, b)
    assert.equal(b.state, 'move')
    assert.deepEqual(reload(run).enemies[0].aim, a.aim)
    if (wave === 30) {
      assert.equal(a.pattern, 'orbit')
      assert.equal(b.type, 'king')
      run.release(a)
      assert.equal(a.pattern, 'sweep')
      nextBossAttack(run, b)
      assert.equal(b.state, 'move')
    }
    run.damage(a, 1e6)
    nextBossAttack(run, b)
    assert.equal(b.state, 'aim')
    assert.equal(run.quotaWon, false)
    run.damage(b, 1e6)
    assert.equal(run.quotaWon, true)
  }
})

function corruption() {
  const run = at(4, 'corruption')
  const { x, y } = run.player
  run.spawn('burrower', x + 160, y)
  encounterView(run)
  tickHazard(run, dt)
  assert.ok(run.hazard)
  return run
}
function moveClock(run, seconds) {
  run.time += seconds
  run.elapsed += seconds
  tickHazard(run, seconds)
}

test('poison interrupts on caster death and rejects other owners, phases and timers', () => {
  let run = corruption()
  for (const edit of [
    { owner: 999 },
    { source: 'summoner' },
    { hit: true },
    { x: 0 },
    { phase: 'live' },
    { remaining: 0.002 },
  ]) {
    const data = save(run)
    Object.assign(data.battle.hazard, edit)
    assert.throws(() => Campaign.loadCampaign(data), /poison/)
  }
  assert.deepEqual(reload(run).hazard, run.hazard)
  run.damage(run.enemies[0], 1e6)
  assert.equal(run.hazard, null)
  run = reload(run)
  run.spawn('burrower', run.player.x + 120, run.player.y)
  encounterView(run)
  moveClock(run, 7.99)
  assert.equal(run.hazard, null)
  moveClock(run, 0.02)
  assert.equal(run.hazard.phase, 'warning')
})

test('poison cannot start from offscreen, inside stone or over a boss tell', () => {
  const run = at(4, 'corruption')
  const p = run.player
  const caster = run.spawn('burrower', p.x + 1800, p.y)
  encounterView(run)
  moveClock(run, 1)
  assert.equal(run.hazard, null)
  p.y = 2505
  caster.x = p.x + 140
  caster.y = p.y
  encounterView(run)
  moveClock(run, 1)
  assert.equal(run.hazard, null)
  p.y = 3072
  encounterView(run)
  const king = run.spawn('king', p.x + 200, p.y)
  nextBossAttack(run, king)
  moveClock(run, 1)
  assert.equal(run.hazard, null)
})

test('poison locks center, allows walking out and honors ward, dash, immunity and simultaneous clear', () => {
  for (const defense of ['walk', 'ward', 'dash', 'invuln', 'clear', 'none']) {
    let run = corruption()
    const hp = run.player.hp
    const x = run.player.x
    if (defense === 'walk') for (let i = 0; i < 20; i++) run.moveHero(dt, { x: 1 })
    if (defense === 'ward') run.player.ward = 1
    if (defense === 'invuln') run.player.invuln = 1
    if (defense === 'dash') Object.assign(run.player, { dash: 0.15, invuln: 0.15 })
    if (defense === 'clear') run.kills = run.killGoal
    moveClock(run, windup)
    if (defense === 'clear') {
      assert.equal(run.hazard, null)
      continue
    }
    assert.equal(run.hazard.phase, 'live')
    assert.equal(run.hazard.x, x)
    if (defense === 'dash') assert.equal(run.perfects, 1)
    if (defense === 'ward') assert.equal(run.player.ward, 0)
    if (defense === 'none') assert.equal(run.lastHit.attack, 'poison')
    run = reload(run)
    const expected = hp - Number(defense === 'none')
    assert.equal(run.player.hp, expected)
    run.player.invuln = 0
    moveClock(run, 1.5)
    assert.equal(run.player.hp, expected)
    moveClock(run, 0.51)
    assert.equal(run.hazard, null)
  }
})
