import assert from 'node:assert/strict'
import test from 'node:test'
import { Wildlands } from './wildlands.js'
import { enableProgress } from './progression.js'
import { campaignRanks, maxRanks, modRanks } from './modifiers.js'
import { phoneFrame } from './viewport.js'
import { loadExpedition, saveExpedition } from './expeditionSave.js'

function fight(threat = 'onslaught', bosses = 0) {
  const run = new Wildlands({ threat, resuming: true, population: 100 })
  enableProgress(run, campaignRanks())
  run.time = run.elapsed = 60
  run.bosses = bosses
  run.summon(run.player.x, run.player.y, {
    x: run.player.x + 200,
    y: run.player.y,
    age: 0,
    approaching: false,
  })
  run.events.length = 0
  return run
}

const rewards = (run) => run.events.filter((event) => event.type === 'bounty')
function strike(run, amount) {
  const boss = run.boss
  const before = boss.hp
  run.damage(boss, amount, '#ffffff')
  return before - boss.hp
}
const reload = (run) => loadExpedition(JSON.parse(JSON.stringify(saveExpedition(run))))

test('both Sandbox bosses pay once even with full effects and repeated lethal hits', () => {
  for (const defeated of [0, 1]) {
    const run = fight('cataclysm', defeated)
    const e = run.boss
    run.player.hp = 1
    run.nova = run.skill = 5
    run.player.cooldown = 1
    run.fxCount.death = 36
    strike(run, 1)
    assert.equal(run.nova, 5)
    assert.equal(rewards(run).length, 0)
    strike(run, 100000)
    strike(run, 100000)
    assert.equal(run.score, 1000 + e.points)
    assert.equal(run.bosses, defeated + 1)
    assert.equal(run.kills, 1)
    assert.equal(run.player.hp, 2)
    assert.equal(run.skill, 0)
    assert.equal(run.nova, 0)
    assert.equal(run.player.cooldown, 0)
    assert.deepEqual(rewards(run), [{ type: 'bounty', x: e.x, y: e.y, enemy: e.type }])
    const saved = reload(run)
    assert.equal(saved.score, run.score)
    assert.equal(saved.bosses, run.bosses)
    assert.equal(saved.player.hp, 2)
    assert.equal(saved.nextBoss, run.nextBoss)
    assert.equal(saved.boss, undefined)
    assert.equal(rewards(saved).length, 0)
  }
})

test('kills never revive a fallen hero or overheal, and a pack kill pays no bounty', () => {
  for (const dead of [true, false]) {
    const run = fight()
    run.skill = 5
    run.damage(run.spawn('wisp', 200, 200), 10000, '#ffffff')
    assert.equal(rewards(run).length, 0)
    assert.equal(run.skill, 5)
    const hp = dead ? 0 : run.player.maxHp
    run.player.hp = hp
    strike(run, 100000)
    assert.equal(run.player.hp, hp)
  }
})

test('guard softens only fast multi-hit bursts and expires using saved boss age', () => {
  for (const threat of ['training', 'onslaught', 'cataclysm']) {
    const run = fight(threat, 1)
    const e = run.boss
    assert.ok(e.maxHp <= 100000)
    assert.equal(strike(run, 100), 100)
    e.hp = Math.round(e.maxHp * 0.5)
    e.age = 1
    const saved = reload(run)
    assert.equal(saved.boss.hp, e.hp)
    assert.equal(saved.boss.maxHp, e.maxHp)
    assert.equal(saved.boss.age, e.age)
    // Resume creates a new crowd. Remove warders so both strikes are isolated.
    saved.enemies = [saved.boss]
    saved.reindex()
    const actual = strike(run, 100)
    assert.equal(strike(saved, 100), actual)
    assert.equal(actual === 100, threat === 'training')
    assert.ok(actual > 0)
    assert.ok(strike(run, 1) > 0)
    assert.ok(strike(run, 500) > actual)
    e.age = 8
    assert.equal(strike(run, 100), 100)
  }
})

test('a maxed Orin lets the first Knight attack before earning the bounty', () => {
  const run = new Wildlands({
    seed: 777,
    threat: 'cataclysm',
    power: 'chaos',
    population: 100,
    frame: phoneFrame(390, 844),
    immortal: true,
  })
  enableProgress(run, modRanks(maxRanks))
  let knight
  for (let frame = 0; frame < 60 * 22 && !run.bosses; frame++) {
    run.events.length = 0
    if (!run.skill) run.useSkill()
    run.step(1 / 60)
    knight ??= run.boss
  }
  assert.equal(run.bosses, 1)
  assert.ok(knight.phase > 0)
  assert.equal(rewards(run).length, 1)
})
