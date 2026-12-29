import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { maxRanks, MODS } from './modifiers.js'
import { advance, learn, reroll, setModifiers, xpCost } from './progression.js'
import { castWeapon, moveCraftShot } from './spellcraft.js'
import {
  TREASURES, RELICS, activeRewards, claimReward, rewardCard, rewardDamage, rewardOffer,
} from './rewards.js'
import { destination, tickSites } from './sites.js'
import { PACTS } from './pacts.js'

const save = run => JSON.parse(JSON.stringify(run.saveCampaign()))
const load = run => Campaign.loadCampaign(save(run))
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
  run.clearWave()
  return run
}

function withOffer(id) {
  for (let seed = 1; seed <= 100; seed++) {
    const run = at(RELICS[id] ? 3 : 1, seed)
    setModifiers(run, { frost: 1, crit: 1 })
    run.rerolls = 1
    run.player.hp = 3
    clear(run)
    if (rewardOffer(run).choices.includes(id)) return run
  }
  assert.fail('Missing reward ' + id)
}

function take(id) {
  const run = withOffer(id)
  assert.ok(claimReward(run, id))
  return run
}

test('pending XP precedes the single treasure, death beats clear and duplicate claims fail', () => {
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
  assert.equal(run.surgeWave, 2)
  assert.equal(run.level, 10)
  assert.equal(run.score, 250)
  const offer = rewardOffer(run)
  run.clearWave()
  assert.deepEqual(rewardOffer(load(run)), offer)
  assert.equal(claimReward(run, offer.choices[0], 2), false)
  assert.equal(claimReward(run, 'next'), false)
  assert.equal(claimReward(run, offer.choices[0]), true)
  assert.equal(claimReward(run, offer.choices[0]), false)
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

test('the entire catalog is reachable, reloadable and independent of loot RNG', () => {
  for (const id of Object.keys({ ...TREASURES, ...RELICS })) {
    const run = withOffer(id)
    const live = load(run)
    assert.deepEqual(rewardOffer(run), rewardOffer(live))
    assert.deepEqual(rewardCard(run, id), rewardCard(live, id))
    assert.ok(rewardCard(run, id).desc.length <= 85)
    for (const game of [run, live]) {
      assert.ok(claimReward(game, id))
      assert.equal(game.status, 'playing')
      assert.ok(activeRewards(game).some(card => card.id === id))
      assert.equal(game.surgeWave, undefined)
      assert.deepEqual(save(load(game)), save(game))
    }
    assert.deepEqual(save(run), save(live))
    assert.equal(run.loot.state(), at(run.wave, run.seed).loot.state())
  }
})

test('all pacts and exhausted builds retain three usable treasures, with protection when hurt', () => {
  for (let mask = 0; mask < 16; mask++) {
    for (const wounded of [true, false]) {
      const run = at(1, mask)
      run.pacts = Object.keys(PACTS).filter((_, i) => mask & (1 << i))
      setModifiers(run, maxRanks)
      run.rerolls = 1
      for (const s of run.sites) s.active = true
      run.litSites = 4
      run.homecoming = true
      if (wounded) run.player.hp = 1
      const { choices } = rewardOffer(clear(run))
      assert.equal(new Set(choices).size, 3)
      assert.ok(!choices.some(id => ['crystal', 'compass', 'lens'].includes(id)))
      if (wounded) {
        assert.ok(choices.includes('shield') || choices.includes('chalice'))
        assert.ok(!choices.includes('blood'))
      }
      if (!wounded || run.pacts.includes('drought')) assert.ok(!choices.includes('chalice'))
    }
  }
})

test('treasure costs, cooldowns, wards and magnification last exactly one wave', () => {
  assert.equal(take('chalice').player.hp, 5)
  assert.equal(take('crystal').rerolls, 2)
  const blood = take('blood')
  assert.equal(blood.player.hp, 2)
  assert.equal(blood.waveHits, 0)
  assert.equal(rewardDamage(blood), 1.25)
  clear(blood)
  assert.equal(rewardDamage(blood), 1)
  const thunder = take('thunder')
  assert.equal(thunder.castCD, 1 / 1.2)
  clear(thunder)
  assert.equal(thunder.castCD, 1)
  const shield = take('shield')
  const p = shield.player
  p.ward = 1
  p.invuln = 0.1
  shield.hurt('bat')
  assert.equal(shield.rewards.shield, true)
  p.invuln = 0
  shield.hurt('bat')
  assert.equal(p.ward, 1)
  assert.equal(load(shield).rewards.shield, false)
  p.invuln = 0
  shield.hurt('bat')
  assert.equal(p.ward, 0)
  const haste = take('hourglass')
  haste.sites[1].active = true
  haste.skill = 5
  tickSites(haste, 1)
  assert.equal(haste.skill, 4.1)
  const compass = take('compass')
  compass.beacon = 3
  assert.equal(destination(compass), compass.sites[3])
  const x = compass.player.x + 270
  compass.drops.push({ x, y: compass.player.y, kind: 'haste', life: 9 })
  compass.moveDrops(dt)
  assert.ok(compass.drops[0].x < x)
  assert.equal(compass.beacon, 3)
})

test('Lens waits through a special offer and preserves the next featured tier and rerolls', () => {
  const run = take('lens')
  const lens = run.rewards.lens
  run.level = 49
  run.xp = xpCost(49)
  assert.equal(advance(run).kind, 'choose')
  assert.equal(run.rewards.lens, lens)
  assert.ok(learn(run, run.offer.choices[0]))
  run.level = 54
  run.xp = xpCost(54)
  const offer = advance(run)
  assert.equal(MODS[offer.choices[0]].rarity, 'rare')
  assert.ok(offer.choices.includes(lens))
  assert.equal(new Set(offer.choices).size, 3)
  assert.equal(run.rewards.lens, null)
  assert.ok(reroll(run))
  assert.equal(MODS[run.offer.choices[0]].rarity, 'rare')
})

test('victory can finish or continue through a saved pick, then Endless uses treasure only', () => {
  let run = at(1, 322)
  const receipt = run.rewards.receipt
  for (let i = 1; i <= 12; i++) {
    clear(run)
    run = load(run)
    if (i === 9) {
      const win = load(run)
      assert.equal(rewardOffer(win).kind, 'victory')
      assert.ok(claimReward(win, 'finish'))
      assert.equal(win.status, 'won')
      assert.equal(win.rewards.relics.length, 2)
      assert.ok(!claimReward(win, 'finish'))
      assert.ok(claimReward(run, 'continue'))
      assert.ok(!claimReward(run, 'continue'))
      run = load(run)
    }
    const offer = rewardOffer(run)
    assert.equal(offer.kind, [3, 6, 9].includes(i) ? 'relic' : 'treasure')
    assert.ok(!offer.choices.some(id => run.rewards.relics.includes(id)))
    assert.ok(claimReward(run, offer.choices[0]))
    assert.equal(run.rewards.receipt, receipt)
    assert.equal(run.wave, i + 1)
  }
  assert.equal(new Set(run.rewards.relics).size, 3)
})

test('pre-update boss saves preserve unclaimed and paid chests, suppress duplicate Relics', () => {
  for (const wave of [3, 6, 9]) {
    const data = save(at(wave, 82))
    delete data.rewards
    const run = Campaign.loadCampaign(data)
    run.player.hp = 2
    run.damage(run.spawn('knight', 230, 250), 50000)
    assert.equal(run.chests, 1)
    clear(run)
    const old = save(run)
    delete old.rewards
    let live = Campaign.loadCampaign(old)
    assert.equal(live.rewards.receipt, Campaign.loadCampaign(old).rewards.receipt)
    assert.equal(live.offer.kind, 'chest')
    assert.ok(learn(live, live.offer.choices[0]))
    live = load(live)
    assert.equal(live.player.hp, 3)
    assert.equal(rewardOffer(live).kind, wave === 9 ? 'victory' : 'legacy')
    assert.ok(claimReward(live, wave === 9 ? 'continue' : 'next'))
    assert.equal(live.rewards.legacy, false)
    assert.equal(live.rewards.relics.length, 0)
    assert.equal(rewardOffer(clear(live)).kind, 'treasure')
  }
})

test('invalid pending choices, slot counts and forged rewards are rejected', () => {
  const run = clear(at(6))
  for (const change of [
    r => r.pending.choices.reverse(),
    r => r.pending.choices.fill('glass'),
    r => { r.pending.wave = 3 },
    r => { r.pending = null },
    r => { r.legacy = true },
    r => { r.relics = ['unknown'] },
    r => { r.relics = ['boots', 'boots'] },
    r => { r.relics = ['glass', 'feather', 'boots', 'lantern'] },
    r => { r.shield = true },
    r => { r.spent = true },
    r => { r.counter = 1 },
    r => { r.receipt = '<script>' },
  ]) {
    const data = save(run)
    change(data.rewards)
    assert.throws(() => Campaign.loadCampaign(data), /rewards/)
  }
})

test('Glass Heart checks health dynamically. Crown clamps hearts and Feather spends once', () => {
  const run = at(10)
  run.rewards.relics.push('glass', 'crown', 'feather')
  setModifiers(run, {})
  run.player.hp = 1
  assert.equal(run.player.maxHp, 3)
  assert.equal(rewardDamage(run), 1.75)
  const boss = run.spawn('king', 120, 220)
  run.damage(boss, 100)
  assert.equal(boss.maxHp - boss.hp, 175)
  run.hurt('king')
  run.hurt('king')
  assert.equal(run.player.hp, 2)
  assert.equal(run.player.invuln, 1.5)
  assert.equal(rewardDamage(run), 1.25)
  const live = load(run)
  assert.ok(live.rewards.spent)
  assert.equal(live.player.maxHp, 3)
  assert.match(activeRewards(live)[2].desc, /Spent/)
  live.player.hp = 1
  live.player.invuln = 0
  live.hurt('king')
  assert.equal(live.player.hp, 0)
  const bad = save(run)
  bad.player.hp = 4
  assert.throws(() => Campaign.loadCampaign(bad), /rewards/)
})

test('Thunder Boots strike the segment once after a buffered and restored dash', () => {
  const run = take('boots')
  const p = run.player
  for (let i = 0; i < 8; i++) run.spawn('brute', p.x + i * 20, p.y + 15)
  p.cooldown = 0.08
  run.cast = 1
  run.moveHero(dt, { x: 1, dash: true })
  assert.equal(run.rewards.dash, null)
  for (let i = 0; i < 6; i++) run.moveHero(dt, {})
  assert.ok(run.rewards.dash)
  const live = load(run)
  for (const game of [run, live]) {
    for (let i = 0; i < 15; i++) game.moveHero(dt, {})
    assert.equal(game.rewards.dash, null)
    assert.equal(game.enemies.filter(e => e.hp === e.maxHp - 25).length, 6)
    assert.equal(game.log.damage, 150)
  }
  assert.deepEqual(save(live), save(run))
})

test('Winter limits chill spread and Lantern never drags bosses, telegraphs or new arrivals', () => {
  const run = at(7)
  run.rewards.relics = ['winter', 'lantern']
  setModifiers(run, { frost: 1, absolute: 1 })
  run.rewards.counter = 49
  const boss = run.spawn('knight', 150, 130)
  const guard = run.spawn('brute', 165, 130)
  run.telegraph(guard, 'charge')
  const hidden = run.spawn('wisp', 180, 130)
  hidden.approaching = true
  for (let i = 0; i < 13; i++) run.spawn('brute', 200, 130)
  const live = load(run)
  const victim = live.spawn('bat', 100, 130)
  victim.frozen = 0.3
  live.damage(victim, 500)
  assert.equal(live.reactionCounts.shatter, 1)
  assert.equal(live.rewards.counter, 0)
  assert.equal(live.enemies.filter(e => e.chill === 1).length, 6)
  assert.equal(live.enemies.filter(e => e.frozen > 0 && e !== victim).length, 0)
  assert.equal(live.enemies.filter(e => e.type === 'brute' && e.x === 150).length, 12)
  assert.deepEqual(live.enemies.slice(0, 3).map(e => e.x), [boss.x, guard.x, hidden.x])
})

test('Grimoire scales each escort once at birth and preserves saveable late-game speeds', () => {
  const speeds = []
  for (const wave of [4, 35]) {
    for (const cursed of [false, true]) {
      const run = new Campaign(1, 'hard')
      run.wave = wave - 1
      run.startWave()
      run.pacts = Object.keys(PACTS)
      if (cursed) run.rewards.relics = ['grimoire']
      run.spawnScheduled(run.schedule.find(e => e.type === 'brute'))
      assert.equal(run.enemies.length, 5)
      const list = run.enemies.map(e => e.speed)
      assert.deepEqual(load(run).enemies.map(e => e.speed), list)
      assert.ok(list.every(speed => speed <= 1000))
      if (!cursed) speeds.push(...list)
      else for (const speed of list)
        assert.ok(Math.abs(speed - Math.min(1000, speeds.shift() * 1.1)) < 1e-5)
    }
  }
})

test('Dice only repeat direct weapon crits, preserve Mirror and reserve room for echoes', () => {
  for (const crowded of [false, true]) {
    const run = at(4, 1)
    run.rewards.relics.push('dice')
    setModifiers(run, { crit: 10, fork: 1, mirror: 1, echo: 1 })
    const target = run.spawn('knight', run.player.x + 36, run.player.y)
    assert.ok(castWeapon(run, target))
    assert.equal(run.shots.length, 6)
    const live = load(run)
    for (const game of [run, live]) {
      if (crowded) while (game.shots.length < 250) game.projectile('fork', 110, 110, 0, [])
      moveCraftShot(game, game.shots[1], dt)
      assert.equal(game.shots.length, crowded ? 250 : 12)
      assert.equal(game.craftState.echoes.length, 1)
      assert.equal(game.weaponCasts, 1)
      assert.equal(game.craftState.casts, 1)
      assert.ok(game.shots.every(s => !s.craft?.diceGroup))
      if (crowded) continue
      assert.equal(game.rewards.diceUntil, 1)
      for (const shot of game.shots.slice(6)) assert.equal(shot.power, 8)
      assert.equal(load(game).rewards.diceUntil, 1)
    }
    assert.deepEqual(save(run), save(live))
  }
})

test('restore sweeps uncollected legacy gems and resolves queued chests before XP', () => {
  const old = save(clear(at(3)))
  delete old.rewards
  old.spellbook.chests = 1
  old.spellbook.xp = xpCost(1) - 1
  old.spellbook.gems.push({ x: 140, y: 190, age: 0, value: 1 })
  const live = Campaign.loadCampaign(old)
  assert.equal(live.offer.kind, 'chest')
  assert.equal(live.gems.length, 0)
  assert.equal(rewardOffer(live), null)
  assert.ok(learn(live, live.offer.choices[0]))
  assert.equal(live.offer.kind, 'level')
  assert.ok(learn(live, live.offer.choices[0]))
  assert.equal(rewardOffer(load(live)).kind, 'legacy')
  assert.equal(live.level, 2)
  assert.equal(live.xp, 0)
})
