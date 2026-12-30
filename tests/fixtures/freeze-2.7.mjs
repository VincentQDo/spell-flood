// Point this at a clean 61f9c9dbf2 worktree. No source files from that checkout
// go in the new bundle. All inputs here are synthetic and all writes use 2.7.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

if (!process.argv[2]) throw Error('Pass a 2.7 worktree path')
const old = (name) => import(pathToFileURL(resolve(process.argv[2], 'src', name + '.js')))
const { Campaign } = await old('campaign')
const { Run } = await old('sim')
const { Wildlands } = await old('wildlands')
const { WEAPONS } = await old('weapons')
const { equip } = await old('armory')
const { defaultSpells } = await old('sideSpells')
const { maxMelee } = await old('modifiers')
const { advance, enableProgress, setModifiers, xpCost } = await old('progression')
const { castWeapon } = await old('spellcraft')
const { claimReward } = await old('rewards')
const { createStore, decodeBackup, snapshot, restore } = await old('saves')
const copy = (x) => JSON.parse(JSON.stringify(x))
const store = createStore(() => {
  throw Error('Memory only')
})
const heroes = {}
const temper = {}
const campaigns = {}
for (const [index, { hero, id }] of Object.values(WEAPONS).entries()) {
  const run = new Campaign(777 + index, index % 2 ? 'hard' : 'normal', hero)
  const gear = { weapon: id, sideSpells: defaultSpells[hero] }
  heroes[hero] = gear
  temper[id] = index % 4
  run.wave = 5
  run.startWave()
  run.rewards.receipt = 'frozen' + id
  run.pacts = ['iron', 'retinue']
  run.pactRemainders = { score: 35, xp: 65 }
  run.zoomIndex = index % 6
  run.frame = { width: 720, height: 1520 }
  run.time = 8
  run.elapsed = 190
  run.spawnIndex = 3
  run.player.hp--
  run.level = 6
  run.score = 1352
  run.kills = 94
  run.xp = 9
  run.weaponCasts = 3
  equip(run, gear, temper[id])
  if (id === 'maul') setModifiers(run, maxMelee)
  else if (id === 'glaive')
    setModifiers(run, { ...run.mods, reach: 2, execute: 1, arms: 1, echo: 1, recall: 1 })
  else if (id === 'rift') setModifiers(run, { ...run.mods, fork: 10 })
  else if (id === 'longbow') {
    run.xp = xpCost(run.level)
    advance(run)
  } else if (id === 'bulwark')
    Object.assign(run.rewards, { relics: ['feather'], spent: true, treasure: 'shield' })
  else if (id === 'hawk')
    Object.assign(run.rewards, { relics: ['crown'], treasure: 'thunder', lens: 'power' })
  else if (id === 'needle') Object.assign(run.rewards, { relics: ['boots'], treasure: 'blood' })
  if (id === 'hawk') {
    run.updateStats()
    run.player.hp = 1
  }
  const { x, y } = run.player
  const e = run.spawn('knight', x + 98, y)
  e.maxHp = e.hp = 50000
  run.reindex()
  run.player.dash = 0.08
  run.player.cooldown = 0.72
  run.useSkill()
  castWeapon(run, e)
  run.telegraph(e, 'charge')
  const archer = run.spawn('archer', x + 295, y)
  run.telegraph(archer, 'arrow')
  run.release(archer)
  run.gems.push({ x, y, age: 0.23, value: 2 })
  const saved = copy(snapshot(run))
  assert.deepEqual(copy(snapshot(restore('save', saved))), saved, id)
  campaigns[id] = saved
}
assert.equal(Object.keys(campaigns).length, 15)
function clear(wave, hero, receipt) {
  const run = new Campaign(45, 'normal', hero)
  run.wave = wave - 1
  run.startWave()
  run.rewards.receipt = receipt
  run.elapsed = run.time = run.duration
  run.spawnIndex = run.schedule.length
  if (wave === 9) run.rewards.relics = ['glass', 'crown']
  run.updateStats()
  run.player.hp = run.player.maxHp
  run.clearWave()
  return run
}
const pending = {}
for (const [id, wave] of Object.entries({ ordinary: 1, relic: 3, victory: 9, paid: 9 })) {
  const run = clear(wave, 'knightess', id)
  if (id === 'paid') assert.ok(claimReward(run, 'continue'))
  pending[id] = copy(snapshot(run))
  assert.deepEqual(copy(snapshot(restore('save', pending[id]))), pending[id])
}
const sandbox = new Wildlands({ hero: 'tempest', immortal: true, seed: 45, zoomIndex: 5 })
enableProgress(sandbox, { haste: 3, fork: 8, bloodlust: 1, storm: 1 })
equip(sandbox, heroes.tempest)
sandbox.step(1 / 60)
store.write('sandbox', snapshot(sandbox))
store.write('save', pending.paid)
store.write('mastery', { knightess: { campaign: 5, ascended: true, lastVictory: 'paid' } })
store.write('records', { normal: { wins: 4, wave: 9, score: 2100 } })
store.write('hero', 'knightess')
store.write('daily', { '20260108.hard.kitsune': { won: true, score: 98, wave: 9 } })
store.write('modPreset', sandbox.mods)
store.write('armory', { heroes, temper, pacts: ['iron'] })
store.write('settings', { zoomIndex: 0, mute: false, graphics: 'gpu', bindings: { swap: 'KeyT' } })
const backup = copy({ ...store.backup(), date: '2026-01-08T00:00:00.000Z' })
const imported = decodeBackup(JSON.stringify(backup))
assert.deepEqual(imported.save, backup.saves.save)
assert.deepEqual(imported.sandbox.spellbook, backup.saves.sandbox.spellbook)
const damaged = copy(backup)
damaged.saves.save.spellbook.gear.weapon = 'longbow'
assert.throws(() => decodeBackup(JSON.stringify(damaged)))
const legacy = copy(backup)
legacy.game = 'Spell Engineer'
legacy.format = 1
const oldArena = new Run(5923, 'hard', 'ranger')
const world = new Wildlands({ hero: 'ranger', power: 'run', seed: 5923 })
Object.assign(legacy.saves, {
  save: oldArena.saveCampaign(),
  sandbox: null,
  wildlands: snapshot(world),
})
delete legacy.saves.armory
delete legacy.saves.modPreset
assert.equal(decodeBackup(JSON.stringify(legacy)).sandbox.hero, 'ranger')
const fixtures = { campaigns, pending, backup, damaged, legacy }
writeFileSync(new URL('saves-2.7.json', import.meta.url), JSON.stringify(fixtures) + '\n')
