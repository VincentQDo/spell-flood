import { legacyRules } from '../tests/legacy-rules.mjs'
import { settle } from '../tests/campaign-policy.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from './sim.js'
import { Campaign } from './campaign.js'
import { priorHeroes as HEROES } from './legacyCatalog.js'
import { collectXP, enableProgress, learn, setModifiers } from './progression.js'
import { tickSites } from './sites.js'
import { snapshot, slotFor, restore } from './saves.js'

const dt = 1 / 60
const copy = (value) => JSON.parse(JSON.stringify(value))
const save = (run) => copy(snapshot(run))
const load = (run) => restore(slotFor(run), save(run))

test('every legacy selection starts as Orin on the world map, moves beyond the old bounds and resumes a live skill', () => {
  for (const hero of Object.keys(HEROES)) {
    const run = new Campaign(945, 'normal', hero)
    assert.equal(slotFor(run), 'save')
    assert.equal(run.zoomIndex, 3)
    assert.deepEqual(run.world, { width: 8192, height: 6144 })
    assert.equal(run.player.x, 4096)
    assert.equal(run.player.y, 3072)
    assert.ok(run.grid && run.mods && run.onDefeat)
    for (let i = 0; i < 160; i++) run.step(dt, { x: 1 })
    assert.ok(run.player.x > 4900)
    run.useSkill()
    const data = save(run)
    assert.equal(data.version, 7)
    assert.equal(data.finalWave, 15)
    assert.ok(!('runes' in data || 'unlocked' in data || 'choices' in data))
    assert.ok(data.battle.shots.every((s) => !('runes' in s)))
    const live = Campaign.loadCampaign(data)
    assert.equal(live.finalWave, 15)
    assert.equal(live.duration, run.duration)
    assert.equal(live.hero, 'hero')
    assert.equal(live.skillActive, run.skillActive)
    assert.deepEqual(save(live), data)
    for (let i = 0; i < 260; i++) {
      const input = { x: Math.sin(i * dt), y: 1, dash: i === 30 }
      for (const game of [run, live]) {
        game.step(dt, input)
        collectXP(game, dt)
      }
    }
    assert.deepEqual(save(live), save(run))
  }
})

test('tracking, site rewards, a travelling pulse and wave clocks survive saves and Endless', () => {
  let run = Campaign.loadCampaign(legacyRules(save(new Campaign())))
  assert.equal(run.rules, 0)
  run.wave = run.rewards.claimed = run.finalWave - 1
  run.startWave()
  run.time = run.elapsed = run.duration
  run.spawnIndex = run.schedule.length
  run.kills = run.killGoal
  run.bossSpawns = 1
  for (const site of run.sites) {
    Object.assign(run.player, { x: site.x, y: site.y })
    tickSites(run, dt)
  }
  const boss = run.spawn('king', run.player.x + 70, run.player.y)
  tickSites(run, dt)
  assert.ok(boss.wave)
  const hp = boss.hp
  run.beacon = 3
  run = load(run)
  assert.equal(run.boss.wave, run.pulse)
  assert.equal(run.sitePower, true)
  assert.equal(run.siteHaste, true)
  assert.equal(run.beacon, 3)
  assert.equal(run.homecoming, true)
  assert.equal(run.litSites, 4)
  tickSites(run, dt)
  assert.equal(run.boss.hp, hp)
  run.enemies = []
  run.kills++
  run.player.x = 6030
  run.player.y = 5312
  run.clearWave()
  run = load(run)
  assert.equal(run.status, 'reward')
  assert.equal(run.wave, 15)
  settle(run, 'defense', true)
  assert.equal(run.wave, 16)
  assert.equal(run.nextPulse, 15)
  assert.equal(run.nextBloom, 8)
  assert.ok(run.schedule.length > 50)
  assert.equal(run.player.x, 6030)
  assert.equal(run.player.y, 5312)
  assert.ok(run.sites.every((s) => s.active))
  assert.equal(load(run).wave, 16)
})

test('old live arena saves translate attack paths, gems, enemies and player without restarting', () => {
  const old = new Run(723, 'hard', 'ranger')
  enableProgress(old, { pierce: 1, fork: 2 })
  old.step(dt, { x: 1 })
  const e = old.spawn('brute', 125, 79)
  old.telegraph(e, 'charge')
  old.gems.push({ x: 101, y: 129, age: 0, value: 2 })
  const data = save(old)
  const live = Campaign.loadCampaign(data)
  assert.equal(live.finalWave, 9)
  const offset = { x: 4096 - 640, y: 3072 - 366 }
  assert.equal(live.time, old.time)
  assert.equal(live.spawnIndex, old.spawnIndex)
  assert.deepEqual(live.mods, old.mods)
  for (const axis of ['x', 'y']) {
    assert.equal(live.player[axis], old.player[axis] + offset[axis])
    assert.equal(live.gems[0][axis], old.gems[0][axis] + offset[axis])
    assert.equal(live.enemies.at(-1)[axis], e[axis] + offset[axis])
    assert.equal(live.enemies.at(-1).aim[0]['t' + axis], e.aim[0]['t' + axis] + offset[axis])
  }
  const moved = live.enemies.at(-1)
  assert.ok(live.nearby(moved.x, moved.y, 100).includes(moved))
  assert.deepEqual(save(load(live)), save(live))
})

test('an old pending perk becomes one bonus chest, never another equipment prompt', () => {
  const old = new Run()
  old.time = old.elapsed = old.duration
  old.clearWave()
  assert.equal(old.choices.length, 3)
  const game = load(old)
  assert.equal(game.choices.length, 0)
  assert.equal(game.offer.kind, 'chest')
  assert.deepEqual(load(game).offer, game.offer)
  assert.ok(learn(game, game.offer.choices[0]))
  game.startWave()
  assert.equal(game.wave, 2)
  assert.equal(load(game).offer, null)
})

test('far-side gems and echoes restore safely, invalid world checkpoints are rejected', () => {
  const run = new Campaign()
  Object.assign(run.player, { x: 8080, y: 6020 })
  setModifiers(run, { fork: 3, echo: 1, phantom: 1, blast: 1 })
  run.useSkill()
  run.gems.push({ x: 8110, y: 6005, age: 0.2, value: 2 })
  const data = save(run)
  assert.ok(data.battle.craft.echoes.length)
  assert.deepEqual(save(load(run)), data)
  data.spellbook.gems[0].x = 9000
  assert.throws(() => Campaign.loadCampaign(data))
  const bad = save(run)
  bad.shrines[4] = true
  assert.throws(() => Campaign.loadCampaign(bad))
  assert.throws(() => Campaign.loadCampaign({ ...data, player: { ...data.player, x: 99999 } }))
})

test('stranded enemies never sprint at timeout and edge packs spawn at safe distance', () => {
  const run = new Campaign()
  const b = run.bounds
  Object.assign(run.player, { x: b.px, y: b.py })
  const foe = run.spawn('wisp', b.ex2, b.ey2)
  run.time = run.duration
  for (let i = 0; i < 60 * 18; i++) run.pursue(foe, dt)
  const traveled = Math.hypot(foe.x - b.ex2, foe.y - b.ey2)
  assert.ok(Math.abs(traveled - 18 * foe.speed) < 1e-6)
  run.wave = run.finalWave - 1
  run.startWave()
  run.player.moving = true
  for (const entry of run.schedule) run.spawnScheduled(entry)
  for (const e of run.enemies) {
    assert.ok(e.x >= b.ex && e.x <= b.ex2 && e.y >= b.ey && e.y <= b.ey2)
    assert.ok(Math.hypot(e.x - run.player.x, e.y - run.player.y) > 300)
  }
})

test('distant enemies can attack a running player, but their warnings stay locked', () => {
  for (const type of ['mage', 'burrower', 'archer', 'knight', 'gunner']) {
    const run = new Campaign()
    const p = run.player
    Object.assign(p, { moving: true, dx: 1, dy: 0 })
    const enemy = run.spawn(type, p.x - 645, p.y)
    enemy.attackCD = 0
    run.pursue(enemy, dt)
    assert.equal(enemy.state, 'aim', type)
    const [point] = enemy.aim
    const original = copy(enemy.aim)
    if (point.kind === 'circle') {
      const straight = p.x + run.walkSpeed * enemy.windup
      assert.ok(Math.abs(straight - point.x) < point.r)
      assert.ok(point.x - p.x > point.r + p.r)
    }
    p.dx = -1
    run.moveEnemies(dt)
    assert.deepEqual(enemy.aim, original)
    assert.deepEqual(load(run).enemies[0].aim, original)
  }
})

test('late packs limit spare hearts without changing haste, Apprentice, or the loot stream', () => {
  for (const difficulty of ['relaxed', 'normal', 'hard']) {
    for (const wave of [1, 8]) {
      const run = new Campaign(941, difficulty)
      run.wave = wave
      const rolls = [0, 0.1, 0, 0.35, 0, 0.6]
      run.loot = () => rolls.shift()
      for (let n = 0; n < 3; n++) run.damage(run.spawn('wisp', 4600, 3000), 2000)
      const thin = wave === 8 && difficulty !== 'relaxed'
      assert.deepEqual(
        run.drops.map((d) => d.kind),
        thin ? ['heart', 'haste'] : ['heart', 'heart', 'haste'],
      )
      assert.equal(rolls.length, 0)
    }
  }
})

test('a kill goal dismisses stragglers without awarding kills or extra XP', () => {
  const run = new Campaign()
  run.time = run.elapsed = 7
  run.kills = run.killGoal
  const { x, y } = run.player
  run.spawn('brute', x + 180, y)
  run.spawn('warder', x + 2600, y).approaching = true
  const { kills, xp, score } = run
  run.cast = 1
  run.step(dt)
  assert.equal(run.status, 'reward')
  assert.equal(run.enemies.length, 0)
  assert.equal(run.grid.warders.length, 0)
  assert.equal(run.kills, kills)
  assert.equal(run.xp, xp)
  assert.equal(run.score, score + 250)
  assert.equal(run.time, 7)
  assert.equal(load(run).status, 'reward')
})

test('a living boss blocks timeout on prior 2.8 and 2.9 routes, including multi-boss Endless', () => {
  for (const [final, wave] of [
    [15, 3],
    [9, 3],
    [15, 20],
  ]) {
    const old = save(new Campaign())
    delete legacyRules(old).objective
    if (final === 9) delete old.finalWave
    const run = Campaign.loadCampaign(old)
    assert.equal(run.killGoal, 0)
    run.wave = wave - 1
    run.startWave()
    run.time = run.elapsed = run.duration - dt
    run.spawnIndex = run.schedule.length
    const { x, y } = run.player
    run.spawn('wisp', x + 2000, y)
    const bosses = run.schedule
      .filter((e) => ['knight', 'king'].includes(e.type))
      .map(({ type }, i) => run.spawn(type, x - 2500, y + i * 250))
    assert.equal(bosses.length, wave === 20 ? 2 : 1)
    for (const boss of bosses) {
      run.step(dt)
      assert.equal(run.status, 'playing')
      run.damage(boss, 1e6)
    }
    run.step(dt)
    assert.equal(run.status, 'reward')
    assert.equal(run.enemies.length, 0)
  }
})

test('death still wins on the last tick of an ordinary wave', () => {
  const run = new Campaign()
  run.kills = run.killGoal
  run.time = run.elapsed = run.duration - dt
  run.spawnIndex = run.schedule.length
  run.player.hp = 0
  run.step(dt)
  assert.equal(run.status, 'dead')
  assert.equal(run.score, 0)
})

test('Endless attack storms cap cosmetic events without losing damage, warnings or boss rewards', () => {
  const run = new Campaign(777)
  run.wave = 39
  run.startWave()
  const { x, y } = run.player
  run.view = { x: x - 200, y: y - 200, w: 400, h: 400 }
  const brute = run.spawn('brute', x + 80, y)
  brute.hp = brute.maxHp = 10000
  for (let i = 0; i < 500; i++) run.damage(brute, 2, '#fff')
  run.damage(brute, 9, '#fff', { art: 'frost', parry: true, vx: 1, vy: 0 })
  assert.equal(brute.hp, 8991)
  assert.equal(run.log.damage, 1009)
  const contacts = run.events.filter((e) => e.type === 'hit')
  assert.equal(contacts.length, 22)
  assert.equal(contacts.at(-1).reflected, true)
  for (let i = 0; i < 50; i++) run.damage(run.spawn('wisp', x + 90, y), 100000, '#fff')
  run.emit('warn', brute, { kind: 'line' })
  const king = run.spawn('king', x + 100, y)
  run.damage(king, 1000000, '#fff')
  assert.equal(run.kills, 51)
  assert.equal(run.events.filter((e) => e.type === 'death').length, 37)
  assert.ok(run.events.some((e) => e.type === 'warn' && e.kind === 'line'))
  assert.ok(run.events.some((e) => e.type === 'death' && e.enemy === 'king'))
  assert.equal(run.events.filter((e) => e.type === 'bounty').length, 1)
  run.events.length = 0
  run.step(dt)
  run.damage(brute, 5, '#fff')
  assert.ok(run.events.some((e) => e.type === 'hit'))
})
