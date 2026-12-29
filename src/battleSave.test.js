import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from './sim.js'
import { Trial } from '../tests/fixtures/trial.js'
import { Rift } from '../tests/fixtures/rift.js'
import { Sandbox } from './sandbox.js'
import { CombatLog } from './report.js'
import { HEROES } from './heroes.js'

const dt = 1 / 60
const json = (value) => JSON.parse(JSON.stringify(value))
const save = (run) => run.saveCampaign() ?? run.saveChallenge() ?? run.saveSandbox()

function resume(run) {
  const checkpoint = json(save(run))
  const loaded = run.sandbox
    ? Sandbox.loadSandbox(checkpoint)
    : run.trial || run.rift
      ? run.constructor.loadChallenge(checkpoint)
      : Run.loadCampaign(checkpoint)
  assert.deepEqual(loaded.events, [])
  assert.deepEqual(json(save(loaded)), checkpoint)
  return loaded
}

function compareFuture(a, b, ticks = 120) {
  a.events.length = 0
  for (let i = 0; i < ticks; i++) {
    const input = { x: Math.sin(i * 0.06), y: Math.cos(i * 0.06), dash: i === 61 }
    a.step(dt, input)
    b.step(dt, input)
  }
  assert.equal(a.status, b.status)
  assert.deepEqual(json(save(a)), json(save(b)))
  assert.deepEqual(json(a.events), json(b.events))
}

test('live saves suspend all hero skills, dash timers and the next roll', () => {
  for (const hero of Object.keys(HEROES)) {
    const run = new Run(777, 'normal', hero)
    assert.deepEqual(run.saveCampaign(), run.snapshot())
    for (let i = 0; i < 164; i++) run.step(dt)
    run.useSkill()
    run.step(dt, { dash: true, x: 1 })
    const saved = run.saveCampaign()
    assert.equal(saved.version, 5)
    assert.equal(saved.events, undefined)
    assert.equal(saved.battle.schedule, undefined)
    assert.throws(() => Run.restore(saved))
    const restored = resume(run)
    compareFuture(run, restored)
    assert.equal(run.loot(), restored.loot())
    // An autosave held in memory remains unchanged as combat continues.
    assert.deepEqual(json(saved), json(Run.loadCampaign(saved).saveCampaign()))
  }
})

test('live target references and hit sets survive a checkpoint and do not alias the source run', () => {
  const trial = new Trial(42, 'hard', ['prism', 'ricochet'])
  trial.step(dt)
  trial.trigger(trial.runes, 500, 365, 0)
  trial.shots[1].hit.add(trial.boss.id)
  const restored = resume(trial)
  assert.equal(restored.shots[0].target, restored.boss)
  assert.notEqual(restored.boss, trial.boss)
  assert.ok(restored.shots[1].hit.has(restored.boss.id))
  assert.deepEqual(restored.initialRunes, ['prism', 'ricochet'])
  compareFuture(trial, restored)
})

test('trial results, boss identity and subsequent attacks survive each reward screen', () => {
  let trial = resume(new Trial(35, 'hard', ['frost', 'blast']))
  for (const type of ['knight', 'king']) {
    trial.damage(trial.boss, 10000, '#ffffff')
    trial.step(dt)
    assert.equal(trial.status, 'reward')
    const saved = resume(trial)
    assert.equal(saved.boss.type, type)
    assert.equal(saved.boss.hp, 0)
    assert.deepEqual(saved.splits, trial.splits)
    saved.choose(1)
    trial = resume(saved)
    assert.equal(trial.boss, trial.enemies[0])
    for (let i = 0; i < 104; i++) trial.step(dt)
    assert.ok(trial.flare)
    trial = resume(trial)
  }
  trial.damage(trial.boss, trial.boss.maxHp / 2, '#ffffff')
  trial.step(dt)
  assert.ok(trial.boss.enraged)
  compareFuture(trial, resume(trial), 240)
})

test('Rift retains its seeded modifiers, rewards, lightning marks and Wyrm trail', () => {
  let rift = resume(new Rift(20261206, 'normal', 'ranger'))
  for (let i = 0; i < 4; i++) {
    rift.time = 18
    rift.elapsed += 18
    rift.clearWave()
    rift = resume(rift)
    rift.choose(0)
  }
  assert.equal(rift.boss.type, 'dragon')
  rift.mark(rift.player, 45, 0.7, 'dragon')
  rift.boss.trail = { x: rift.boss.x, y: rift.boss.y }
  const restored = resume(rift)
  assert.deepEqual(rift.warnings, restored.warnings)
  assert.equal(rift.totalSpeedBonus, restored.totalSpeedBonus)
  assert.deepEqual(rift.curse, restored.curse)
  assert.deepEqual(rift.boon, restored.boon)
  compareFuture(rift, restored, 300)
})

test('sandbox saves restore the second Nova ring, reports, director and presentation settings', () => {
  for (const arena of ['horde', 'boss', 'final']) {
    const run = new Sandbox({
      arena,
      threat: 'cataclysm',
      immortal: true,
      pair: ['orbit', 'prism'],
    })
    run.log = new CombatLog()
    run.skin = 6
    run.slowMotion = true
    for (let i = 0; i < 114; i++) run.step(dt)
    run.fireNova()
    const restored = resume(run)
    assert.ok(restored.log instanceof CombatLog)
    assert.equal(restored.skin, run.skin)
    assert.equal(restored.slowMotion, run.slowMotion)
    assert.equal(restored.secondRing, run.secondRing)
    compareFuture(run, restored, 55)
    assert.equal(restored.secondRing, Infinity)
  }
})

test('campaign, challenges, practice, finished runs and sandbox stay isolated', () => {
  const campaign = new Run(23)
  const sandbox = new Sandbox()
  const trial = new Trial()
  const rift = new Rift()
  assert.equal(trial.saveCampaign(), null)
  assert.equal(rift.saveCampaign(), null)
  assert.equal(sandbox.saveCampaign(), null)
  assert.equal(sandbox.saveChallenge(), null)
  assert.equal(campaign.saveChallenge(), null)
  assert.throws(() => Run.loadCampaign(trial.saveChallenge()))
  assert.throws(() => Run.loadCampaign(sandbox.saveSandbox()))
  assert.throws(() => Trial.loadChallenge(rift.saveChallenge()))
  assert.throws(() => Rift.loadChallenge(trial.saveChallenge()))
  assert.throws(() => Sandbox.loadSandbox(trial.saveChallenge()))
  rift.hunt = true
  assert.equal(rift.saveChallenge(), null)
  campaign.practice = true
  assert.equal(campaign.saveCampaign(), null)
  campaign.practice = false
  for (const run of [campaign, trial, sandbox]) {
    run.status = 'dead'
    assert.equal(save(run), null)
    run.status = 'won'
    assert.equal(save(run), null)
  }
})

test('damaged imports reject invalid simulation data and discard arbitrary extra keys', () => {
  const run = new Run(5)
  for (let i = 0; i < 21; i++) run.step(dt)
  const checkpoint = run.saveCampaign()
  for (const mutate of [
    (b) => {
      b.enemies[0].type = '<img src=x>'
    },
    (b) => {
      b.enemies[0].hp = NaN
    },
    (b) => {
      b.enemies[0].state = 'aim'
    },
    (b) => {
      b.enemies[1].id = b.enemies[0].id
    },
    (b) => {
      b.shots[0].target = 0
    },
    (b) => {
      b.shots[0].color = 'url(x)'
    },
    (b) => {
      b.shots[0].runes[0] = '__proto__'
    },
    (b) => {
      b.shots[0].hit = Array(1000).fill(1)
    },
    (b) => {
      b.shots = Array(5000).fill(b.shots[0])
    },
    (b) => {
      b.spawnIndex = 1000
    },
    (b) => {
      b.loot = -1
    },
    (b) => {
      b.player.moving = '<html>'
    },
  ]) {
    const corrupt = json(checkpoint)
    mutate(corrupt.battle)
    assert.throws(() => Run.loadCampaign(corrupt), /Invalid Spell Flood checkpoint/)
  }
  const extra = json(checkpoint)
  extra.battle.player.skin =
    extra.battle.enemies[0].html =
    extra.battle.shots[0].artwork =
      '<img src=x>'
  extra.battle.reactionCounts = JSON.parse('{"__proto__":{"polluted":true}}')
  assert.deepEqual(json(Run.loadCampaign(extra).saveCampaign()), json(checkpoint))
  assert.equal({}.polluted, undefined)
})
