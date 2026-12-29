import test from 'node:test'
import assert from 'node:assert/strict'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { advance, enableProgress, setModifiers, xpCost } from './progression.js'
import { emptyArmory, equip, selectedGear, recordTemper, validateArmory } from './armory.js'
import { sideSpells, isLinked, linkRanks } from './sideSpells.js'
import { tickCraft } from './spellcraft.js'
import { showcases } from './showcases.js'
import { WEAPONS } from './weapons.js'
import { createStore, decodeBackup, restore, snapshot } from './saves.js'

const copy = (data) => JSON.parse(JSON.stringify(data))
function scene(id, ranks = {}) {
  const run = new Campaign(91)
  equip(run, { sideSpells: [id, id === 'halo' ? 'gate' : 'halo'] })
  setModifiers(run, ranks)
  run.level = 3
  run.sideTimers = [0, 0]
  for (let i = 0; i < 10; i++) {
    const e = run.spawn('brute', run.player.x + 55 + i * 5, run.player.y + 30)
    e.maxHp = e.hp = 2000
  }
  return run
}
test('every hero weapon has its own showcase with both links active and a working Sandbox snapshot', () => {
  assert.deepEqual(Object.keys(showcases).sort(), Object.keys(WEAPONS).sort())
  assert.equal(new Set(Object.values(showcases).map((r) => JSON.stringify(r.mods))).size, 15)
  for (const [weapon, build] of Object.entries(showcases)) {
    assert.equal(new Set(build.sideSpells).size, 2)
    for (const id of build.sideSpells) assert.ok(isLinked(id, build.mods), build.name + ' ' + id)
    const run = new Wildlands({ hero: WEAPONS[weapon].hero, immortal: true, threat: 'training' })
    enableProgress(run, build.mods)
    equip(run, { ...build, weapon })
    run.sideTimers = [0, 0]
    run.step(1 / 60)
    const live = restore('sandbox', copy(snapshot(run)))
    assert.equal(live.weapon, weapon)
    assert.equal(live.awakened, true)
    assert.deepEqual(live.sideTimers, run.sideTimers)
    assert.deepEqual(live.sideSpells, build.sideSpells)
    assert.deepEqual(live.mods, build.mods)
  }
})
test('a side spell never advances the weapon counter. Slot two starts at level seven', () => {
  const run = scene('gate', { fork: 1, recall: 1, pierce: 1, velocity: 1, echo: 1 })
  run.level = 2
  tickCraft(run, 0.01)
  assert.equal(run.shots.length, 0)
  run.level = 3
  tickCraft(run, 0.01)
  assert.deepEqual(run.sideTimers, [5, 0])
  assert.equal(run.shots.length, 6)
  assert.equal(run.craftState.echoes.length, 2)
  assert.equal(run.weaponCasts, 0)
  run.level = 7
  tickCraft(run, 0.01)
  assert.equal(run.sideTimers[1], 6)
  assert.ok(run.enemies.some((e) => e.frozen > 0))
  const before = copy(run.saveCampaign())
  assert.deepEqual(copy(Campaign.loadCampaign(before).saveCampaign()), before)
  run.status = 'reward'
  const timers = run.sideTimers.slice()
  run.step(2)
  assert.deepEqual(run.sideTimers, timers)
})
test('all six auto-spells have distinct linked behavior and finite impact budgets', () => {
  for (const [id, spell] of Object.entries(sideSpells)) {
    for (const linked of [false, true]) {
      const ranks = linked
        ? {
            comet: { power: 3 },
            halo: { vitality: 3 },
            relay: { haste: 3 },
            gate: { velocity: 3 },
            bloom: { agility: 3 },
            twin: { quickstep: 3 },
          }[id]
        : {}
      const run = scene(id, ranks)
      assert.equal(linkRanks(id, run.mods), linked ? 3 : 0)
      if (id === 'halo')
        run.shots.push({ hostile: true, x: run.player.x + 66, y: run.player.y, r: 5 })
      tickCraft(run, 1 / 60)
      assert.equal(run.sideTimers[0], spell.cooldown)
      const hurt = run.enemies.filter((e) => e.hp < e.maxHp)
      if (id === 'gate' || id === 'twin') assert.equal(run.shots.length, linked ? 2 : 1)
      if (id === 'comet') assert.equal(hurt.filter((e) => e.burn > 0).length, linked ? 8 : 4)
      if (id === 'relay') assert.equal(hurt.length, linked ? 6 : 3)
      if (id === 'bloom') {
        assert.equal(hurt.filter((e) => e.slow >= 2).length, 6)
        assert.equal(run.shots.length, linked ? 1 : 0)
      }
      if (id === 'halo') {
        assert.equal(hurt.filter((e) => e.frozen === (linked ? 1 : 0.5)).length, 5)
        assert.equal(run.shots.length, 0)
      }
      assert.ok(run.enemies.every((e) => Number.isFinite(e.hp)))
    }
  }
})
test('temper unlocks earlier awakening on a future run, once per weapon and tier', () => {
  const armory = emptyArmory()
  const run = new Campaign()
  run.status = 'reward'
  for (const [wave, n, expected] of [
    [3, 0, 1],
    [6, 0, 1],
    [6, 1, 2],
    [9, 1, 2],
    [9, 2, 3],
  ]) {
    run.wave = wave
    run.pacts = ['iron', 'retinue'].slice(0, n)
    recordTemper(armory, run)
    assert.equal(armory.temper.astrolabe, expected)
    assert.equal(recordTemper(armory, run), false)
    assert.equal(run.temper, 0)
  }
  assert.equal(recordTemper(armory, { ...run, campaign: false }), false)
  for (const [tier, threshold] of [10, 8, 6, 4].entries()) {
    const next = new Campaign()
    equip(next, selectedGear(armory, 'hero'), tier)
    next.level = threshold - 1
    next.xp = xpCost(next.level)
    assert.equal(next.awakened, false)
    advance(next)
    assert.equal(next.awakened, true)
    assert.equal(Campaign.loadCampaign(copy(next.saveCampaign())).awakened, true)
  }
})
test('pre-2.2 saves, backups and active checkpoint gear remain independent of preferences', () => {
  const run = scene('comet')
  const old = copy(run.saveCampaign())
  delete old.spellbook.gear
  assert.equal(Campaign.loadCampaign(old).weapon, 'astrolabe')
  const data = createStore(() => null).backup()
  delete data.saves.armory
  data.saves.save = old
  const legacy = decodeBackup(JSON.stringify(data))
  assert.equal(legacy.save.spellbook.gear.weapon, 'astrolabe')
  const prefs = emptyArmory()
  prefs.temper.rift = 2
  prefs.heroes.hero = { weapon: 'rift', sideSpells: ['bloom', 'gate'] }
  data.saves.armory = prefs
  const imported = decodeBackup(JSON.stringify(data))
  assert.deepEqual(imported.armory, prefs)
  assert.equal(imported.save.spellbook.gear.weapon, 'astrolabe')
  for (const tamper of [
    { weapon: 'longbow' },
    { spells: ['relay', 'relay'] },
    { spells: ['twin', 'toString'] },
    { casts: -1 },
    { timers: [9, 0] },
    { temper: 4 },
    { awakened: 'true' },
  ]) {
    const save = copy(imported.save)
    Object.assign(save.spellbook.gear, tamper)
    assert.throws(() => Campaign.loadCampaign(save))
  }
  assert.throws(() => validateArmory({ ...prefs, temper: { rift: 9 } }))
  assert.throws(() => validateArmory({ ...prefs, pacts: ['drought', 'drought'] }))
  assert.throws(() => validateArmory({ ...prefs, heroes: { ranger: prefs.heroes.hero } }))
})
