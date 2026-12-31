import { legacyRules } from '../tests/legacy-rules.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { maxRanks, MODS } from './modifiers.js'
import { advance, chooseEvolution, learn, setModifiers, xpCost } from './progression.js'
import {
  MYTHICS,
  activeRewards,
  claimReward,
  rewardCard,
  rewardOffer,
  setSandboxMythics,
} from './rewards.js'
import { Wildlands } from './wildlands.js'
import { isLinked } from './sideSpells.js'

const save = (run) => JSON.parse(JSON.stringify(run.saveCampaign()))
const load = (run) => Campaign.loadCampaign(save(run))
const dt = 1 / 60

function at(wave, seed = 1) {
  const run = new Campaign(seed)
  if (wave > 1) {
    run.wave = wave - 1
    run.startWave()
  }
  return run
}

function clear(run) {
  run.elapsed += run.duration - run.time
  run.time = run.duration
  run.spawnIndex = run.schedule.length
  if (run.objectives) {
    run.kills += run.killGoal + run.leaders.length
    run.bossSpawns = run.leaders.length
  }
  run.clearWave()
  return run
}

test('pending XP precedes one clear rank, death beats clear and duplicate claims fail', () => {
  let run = at(1)
  run.player.hp = 2
  run.level = 8
  run.xp = xpCost(8) + xpCost(9) - 1
  run.gems.push({ x: 0, y: 0, value: 1, age: 0 })
  clear(run)
  assert.equal(run.player.hp, 2)
  assert.equal(run.score, 250)
  assert.equal(run.gems.length, 0)
  assert.equal(run.level, 9)
  while (run.offer) {
    run = load(run)
    assert.equal(rewardOffer(run), null)
    assert.ok(!claimReward(run, 'next'))
    assert.ok(learn(run, run.offer.choices[0]))
  }
  assert.equal(run.surgeWave, undefined)
  assert.equal(run.level, 10)
  assert.equal(rewardOffer(run), null)
  assert.equal(run.rewards.pending, null)
  run = load(run)
  assert.ok(chooseEvolution(run, 'stormweaver'))
  assert.equal(run.awakened, true)
  assert.equal(run.score, 250)
  const offer = rewardOffer(run)
  run.clearWave()
  assert.deepEqual(rewardOffer(load(run)), offer)
  const choice = offer.choices[0]
  const rank = run.mods[choice]
  assert.equal(claimReward(run, choice, 2), false)
  assert.equal(claimReward(run, choice, 1, 'stale'), false)
  assert.equal(claimReward(run, 'next'), false)
  assert.equal(claimReward(run, choice), true)
  assert.equal(claimReward(run, choice), false)
  assert.equal(run.mods[choice], rank + 1)
  assert.equal(run.wave, 2)
  assert.equal(run.time, 0)
  assert.equal(run.score, 250)
  const dead = at(1)
  dead.time = dead.duration
  dead.spawnIndex = dead.schedule.length
  dead.player.hp = 0
  dead.step(dt)
  assert.equal(dead.status, 'dead')
  assert.equal(rewardOffer(dead), null)
})

test('ordinary drafts cover all ranks without touching XP, rerolls, drops or difficulty', () => {
  const seen = new Set()
  for (let seed = 1; seed <= 48; seed++) {
    const run = at(1, seed)
    if (seed > 24) setModifiers(run, { ...run.mods, crit: 3 })
    const offer = rewardOffer(clear(run))
    const [attack, defense, support] = offer.choices
    assert.equal(offer.kind, 'upgrade')
    assert.ok(['power', 'haste', 'crit', 'precision'].includes(attack))
    if (!run.mods.crit) assert.ok(!offer.choices.includes('precision'))
    assert.ok(['vitality', 'quickstep', 'agility'].includes(defense))
    assert.equal(MODS[support].rarity, 'normal')
    assert.equal(new Set(offer.choices).size, 3)
    for (const id of offer.choices) {
      seen.add(id)
      const live = load(run)
      const rank = live.mods[id]
      assert.deepEqual(rewardCard(live, id), rewardCard(run, id))
      assert.equal(rewardCard(live, id).rank, rank + 1)
      assert.ok(claimReward(live, id))
      assert.equal(live.mods[id], rank + 1)
      assert.equal(live.rewards.claimed, 1)
      assert.equal(live.loot.state(), at(2, seed).loot.state())
      assert.deepEqual([live.xp, live.level, live.rerolls, live.deals], [0, 1, 3, 0])
      assert.equal(live.chests, 0)
      assert.equal(live.rewards.treasure, null)
      assert.deepEqual(save(load(live)), save(live))
    }
  }
  assert.equal(seen.size, 9)
})

test('ordinary support completes links and weights active Blast and dash builds', () => {
  let wide = 0,
    base = 0,
    dash = 0,
    plain = 0
  for (let seed = 1; seed <= 64; seed++) {
    function draw(ranks, mythic) {
      const run = at(4, seed)
      setModifiers(run, { ...run.mods, ...ranks })
      if (mythic) {
        run.rewards.relics = [mythic]
        run.rewards.ranks = { [mythic]: 1 }
      }
      return rewardOffer(clear(run)).choices
    }
    const basic = draw({})
    base += Number(basic.includes('magnify'))
    plain += Number(basic.includes('quickstep'))
    wide += Number(draw({ blast: 1 }).includes('magnify'))
    dash += Number(draw({}, 'light').includes('quickstep'))
    assert.ok(draw({ pierce: 1 }).includes('velocity'))
    assert.ok(draw({ power: 1, ember: 1 }).includes('power'))
    assert.ok(!draw({ crit: 1, celestial: 1 }).includes('precision'))
  }
  assert.ok(wide > base)
  assert.ok(dash > plain)
})

test('old timed pending Precision remains claimable at 5%, with the original seeded hand only', () => {
  const old = save(at(1))
  delete legacyRules(old).objective
  const run = Campaign.loadCampaign(old)
  setModifiers(run, { ...run.mods, crit: 1 })
  clear(run)
  assert.deepEqual(run.rewards.pending.choices, ['precision', 'vitality', 'magnify'])
  const copy = load(run)
  assert.ok(claimReward(copy, 'precision'))
  assert.equal(load(copy).mods.precision, 1)
  const edited = save(run)
  edited.rewards.pending.choices[2] = 'velocity'
  assert.throws(() => Campaign.loadCampaign(edited))
})

test('normal previews give actual bolt width, Blast radius, range and crit changes', () => {
  const run = at(1)
  setModifiers(run, { velocity: 1, magnify: 2, blast: 1, crit: 2, celestial: 1 })
  assert.equal(MODS.magnify.name, 'Amplify')
  assert.match(rewardCard(run, 'magnify').desc, /130 → 145%.*Blast radius 110 → 115%/)
  assert.match(rewardCard(run, 'velocity').desc, /115 → 130%.*Range 105 → 110%/)
  assert.match(rewardCard(run, 'precision').desc, /2.00 → 2.25×.*15%/)
})

test('normal ranks can complete a link. A Drought clear raises max hearts without healing', () => {
  for (const drought of [false, true]) {
    const run = at(1, 777)
    if (drought) run.pacts = ['drought']
    run.player.hp = 1
    const max = run.player.maxHp
    assert.ok(claimReward(clear(run), 'vitality'))
    assert.equal(run.player.maxHp, max + 1)
    assert.equal(run.player.hp, drought ? 1 : 2)
    assert.ok(claimReward(clear(run), rewardOffer(run).choices[0]))
    run.player.hp = 1
    clear(run)
    assert.equal(run.player.hp, drought ? 1 : 3)
  }
  const linked = at(1, 777)
  setModifiers(linked, { velocity: 2 })
  assert.equal(isLinked('gate', linked.mods), false)
  assert.ok(claimReward(clear(linked), 'velocity'))
  assert.equal(isLinked('gate', load(linked).mods), true)
  const xp = at(1)
  xp.pacts = ['drought']
  xp.player.hp = 1
  xp.xp = xpCost(1)
  clear(xp)
  xp.offer.choices[0] = 'vitality'
  assert.ok(learn(xp, 'vitality'))
  assert.equal(xp.player.hp, 1)
})

test('ten ranks, three Mythics and two improvements before victory on wave 15, then Endless', () => {
  let run = at(1, 42)
  assert.equal(run.finalWave, 15)
  const observed = []
  const picked = []
  for (let wave = 1; wave <= 18; wave++) {
    const input = load(clear(run))
    assert.equal(input.finalWave, 15)
    assert.equal(input.duration, run.duration)
    const offer = rewardOffer(input)
    assert.equal(new Set(offer.choices).size, 3)
    assert.equal(offer.wave, wave)
    const id = offer.choices[0]
    const card = rewardCard(input, id)
    assert.ok(card.desc && card.icon && card.name)
    observed.push(offer.kind)
    if (offer.kind === 'upgrade') {
      assert.equal(MODS[id].rarity, 'normal')
      picked.push(id)
    } else if (offer.kind === 'mythic') {
      if (wave <= 6) assert.equal(new Set(offer.choices.map((k) => MYTHICS[k].style)).size, 3)
      assert.ok(offer.choices.every((k) => !run.rewards.relics.includes(k)))
      assert.equal(card.rank, 1)
    } else {
      assert.equal(offer.kind, 'improve')
      assert.deepEqual(offer.choices, run.rewards.relics)
      for (const key of offer.choices) {
        const next = rewardCard(input, key)
        const current = activeRewards(input).find((item) => item.id === key)
        const bonus = current.rank < 3 ? Math.round(MYTHICS[key].power * 0.35) : 2
        assert.equal(next.rank, current.rank + 1)
        assert.equal(next.power, current.power + bonus)
      }
    }
    assert.ok(!claimReward(input, 'continue'))
    assert.ok(!claimReward(input, 'finish'))
    assert.ok(claimReward(input, id, wave, offer.receipt))
    run = load(input)
    assert.equal(run.rewards.claimed, wave)
    assert.equal(claimReward(run, id, wave, offer.receipt), false)
    if (offer.kind === 'improve') {
      const actual = activeRewards(run).find((item) => item.id === id)
      assert.equal(actual.rank, card.rank)
      assert.equal(actual.power, card.power)
    }
    if (wave % 3 === 0 && wave < 15) {
      const route = rewardOffer(run)
      assert.equal(route.kind, 'route')
      assert.ok(claimReward(run, route.choices[0]))
    }
    if (wave === 15) {
      assert.equal(run.status, 'reward')
      assert.equal(rewardOffer(run).kind, 'victory')
      assert.equal(run.rewards.relics.length, 3)
      const finish = load(run)
      assert.ok(claimReward(finish, 'finish'))
      assert.equal(finish.status, 'won')
      assert.equal(finish.saveCampaign(), null)
      assert.ok(!claimReward(finish, 'finish'))
      assert.ok(claimReward(run, 'continue'))
      assert.ok(!claimReward(run, 'continue'))
    }
    assert.equal(run.wave, wave + 1)
    for (const key of picked) {
      const starter = key === 'velocity' ? 1 : 0
      assert.equal(run.mods[key], starter + picked.filter((k) => k === key).length)
    }
  }
  assert.deepEqual(observed.slice(0, 9), Array(3).fill(['upgrade', 'upgrade', 'mythic']).flat())
  assert.deepEqual(observed.slice(9), Array(3).fill(['upgrade', 'upgrade', 'improve']).flat())
  assert.equal(run.rewards.ranks[run.rewards.relics[0]], 4)
  const fresh = at(1, 42)
  assert.notEqual(fresh.rewards.receipt, run.rewards.receipt)
  assert.deepEqual(activeRewards(fresh), [])
})

test('a 2.8 save without finalWave keeps its wave-9 victory, including both exits after reload', () => {
  const legacy = save(at(1, 42))
  delete legacyRules(legacy).objective
  delete legacy.finalWave
  delete legacy.rewards.bounties
  let run = Campaign.loadCampaign(legacy)
  for (let wave = 1; wave <= 9; wave++) {
    assert.equal(run.wave, wave)
    assert.equal(run.finalWave, 9)
    assert.equal(run.duration, 30)
    const offer = rewardOffer(clear(run))
    assert.equal(offer.kind, wave % 3 === 0 ? 'mythic' : 'upgrade')
    assert.ok(claimReward(run, offer.choices[0]))
    run = load(run)
  }
  assert.equal(run.rewards.claimed, 9)
  assert.equal(run.rewards.relics.length, 3)
  const result = save(run)
  delete result.finalWave
  delete result.rewards.bounties
  const finish = Campaign.loadCampaign(result)
  const endless = Campaign.loadCampaign(result)
  assert.equal(rewardOffer(finish).kind, 'victory')
  assert.ok(claimReward(finish, 'finish'))
  assert.equal(finish.status, 'won')
  assert.ok(!claimReward(finish, 'finish'))
  assert.ok(claimReward(endless, 'continue'))
  assert.equal(endless.wave, 10)
  assert.equal(endless.status, 'playing')
  assert.equal(load(endless).finalWave, 9)
  assert.equal(at(1, 42).finalWave, 15)
})

test('all six Mythic previews show two major gains before the Endless increment', () => {
  const powers = {
    comet: [20.3, 27.3, 34.3, 36.3],
    gate: [11, 15, 19, 21],
    path: [35, 47, 59, 61],
    light: [14, 19, 24, 26],
    crown: [15, 20, 25, 27],
    halo: [40, 54, 68, 70],
  }
  assert.deepEqual(Object.keys(powers).sort(), Object.keys(MYTHICS).sort())
  for (const [id, expected] of Object.entries(powers)) {
    const run = at(12)
    for (const [rank, power] of expected.entries()) {
      run.rewards.ranks[id] = rank
      const next = rewardCard(run, id)
      assert.equal(next.power, power, id)
      assert.ok(next.desc.includes(String(power)))
    }
  }
})

test('saturated drafts fill with Rares, existing Mythic upgrades and finally rod mastery', () => {
  const run = at(1)
  setModifiers(run, { ...maxRanks, haste: 7, recall: 0, pierce: 0 })
  assert.deepEqual(rewardOffer(clear(run)).choices.toSorted(), ['haste', 'pierce', 'recall'])
  // Mutation of a detached save must not alter the live hand.
  const saved = save(run)
  saved.rewards.pending.choices[0] = 'light'
  assert.throws(() => Campaign.loadCampaign(saved))
  const empty = at(1)
  setModifiers(empty, maxRanks)
  assert.deepEqual(rewardOffer(clear(empty)).choices, ['mastery'])
  assert.ok(claimReward(empty, 'mastery'))
  assert.equal(load(empty).rewards.mastery, 1)
  const full = at(3)
  setModifiers(full, maxRanks)
  const id = rewardOffer(clear(full)).choices[0]
  assert.ok(claimReward(full, id))
  assert.ok(claimReward(full, rewardOffer(full).choices[0]))
  assert.deepEqual(rewardOffer(clear(full)).choices, [id])
  assert.ok(claimReward(full, id))
  assert.equal(load(full).rewards.ranks[id], 2)
  assert.equal(load(full).rewards.relics.length, 1)
  full.xp = xpCost(full.level)
  assert.equal(advance(full), null)
  assert.equal(full.complete, true)
})

test('invalid 2.8 pending states and mismatched receipts cannot be replayed', () => {
  const fresh = clear(at(1))
  const other = clear(at(1))
  const stale = rewardOffer(other)
  assert.deepEqual(stale.choices, rewardOffer(fresh).choices)
  assert.ok(!claimReward(fresh, stale.choices[0], stale.wave, stale.receipt))
  for (const mutate of [
    (s) => {
      delete s.rewards
    },
    (s) => {
      s.rewards.version = 1
    },
    (s) => {
      s.rewards.claimed++
    },
    (s) => {
      s.rewards.pending.wave++
    },
    (s) => {
      s.rewards.pending.kind = 'victory'
    },
    (s) => {
      s.rewards.pending.choices.pop()
    },
    (s) => {
      s.rewards.pending.receipt = stale.receipt
    },
    (s) => {
      s.rewards.ranks.path = 1
    },
    (s) => {
      s.rewards.relics = ['comet', 'comet']
    },
    (s) => {
      s.rewards.mastery = -1
    },
  ]) {
    const data = save(fresh)
    mutate(data)
    assert.throws(() => Campaign.loadCampaign(data))
  }
})

test('Sandbox can equip only a legal preview trio, never a Campaign claim', () => {
  const run = new Wildlands({ population: 100 })
  assert.ok(setSandboxMythics(run, ['gate', 'light', 'crown']))
  assert.ok(!setSandboxMythics(run, ['comet', 'path', 'gate', 'halo']))
  assert.ok(!setSandboxMythics(run, ['gate', 'gate']))
  assert.ok(!setSandboxMythics(run, ['constructor']))
  assert.deepEqual(
    activeRewards(run).map((c) => c.id),
    ['gate', 'light', 'crown'],
  )
  assert.equal(rewardOffer(run), null)
  assert.ok(!claimReward(run, 'gate'))
  assert.ok(!setSandboxMythics(at(1), ['gate']))
  assert.ok(setSandboxMythics(run, []))
  assert.deepEqual(activeRewards(run), [])
})
