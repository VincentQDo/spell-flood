import test from 'node:test'
import assert from 'node:assert/strict'
import { createStore, decodeBackup, snapshot, restore, slotFor, modes } from './saves.js'
import { Run } from './sim.js'
import { Campaign } from './campaign.js'
import { Wildlands } from './wildlands.js'
import { Trial } from '../tests/fixtures/trial.js'
import { Sandbox } from './sandbox.js'
import { Rift } from '../tests/fixtures/rift.js'
import { CombatLog } from './report.js'
import { tickSites } from './sites.js'
import { enableProgress } from './progression.js'

function memory() {
  const map = new Map()
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  }
}
const copy = (data) => JSON.parse(JSON.stringify(data))
test('both sandbox crowd sizes save shrines, bonuses, tracking, fixed camera, build, log and player without serializing a crowd', () => {
  for (const legion of [false, true]) {
    const run = new Wildlands({ legion, immortal: true, hero: 'ranger', pair: ['frost', 'ember'] })
    assert.equal(run.zoomIndex, 3)
    enableProgress(run)
    run.log = new CombatLog()
    for (const site of run.sites) {
      run.player.x = site.x
      run.player.y = site.y
      tickSites(run, 1 / 60)
    }
    run.zoomIndex = 5
    run.slowMotion = true
    run.log.peak = run.enemies.length
    run.useSkill()
    run.fireNova()
    for (let i = 0; i < 70; i++) run.step(1 / 60, { x: 1, y: 0 })
    const data = copy(snapshot(run))
    assert.ok(JSON.stringify(data).length < 3000)
    const key = slotFor(run)
    assert.equal(key, 'sandbox')
    assert.equal(data.version, 7)
    assert.ok(!('runes' in data))
    const live = restore(key, data)
    assert.equal(live.litSites, 4)
    assert.ok(live.homecoming && live.siteHaste && live.sitePower)
    assert.equal(live.nextPulse, run.nextPulse)
    assert.equal(live.nextBloom, run.nextBloom)
    assert.equal(live.player.x, run.player.x)
    assert.equal(live.player.hp, run.player.hp)
    assert.equal(live.slowMotion, true)
    assert.equal(live.zoomIndex, 3)
    assert.ok(!('zoomIndex' in data))
    assert.equal(live.hero, 'hero')
    assert.equal(live.skill, run.skill)
    assert.equal(live.nova, run.nova)
    assert.deepEqual(live.mods, run.mods)
    assert.deepEqual(live.log, run.log)
    assert.ok(live.enemies.length > (legion ? 2000 : 500))
    live.step(1 / 60, { x: -1 })
    assert.equal(live.status, 'playing')
    assert.throws(() => restore(key, { ...data, hero: 'bad' }))
    assert.throws(() => restore(key, { ...data, beacon: 7 }))
    assert.throws(() => restore(key, { ...data, legion: 'true' }))
    assert.throws(() => restore(key, { ...data, zoomIndex: 6 }))
  }
})
test('local backups include both modes and personal settings but no other site data', () => {
  const storage = memory()
  storage.setItem('unrelated', 'private')
  const a = createStore(() => storage)
  const runs = [new Campaign(), new Wildlands({ legion: true })]
  for (const run of runs) {
    enableProgress(run)
    if (run.sandbox) run.log = new CombatLog()
    run.step(1 / 60)
    a.write(slotFor(run), snapshot(run))
  }
  a.write('hero', 'tempest')
  a.write('settings', {
    mute: true,
    haptics: true,
    soundProfile: 'cinematic',
    difficulty: 'relaxed',
    zoomIndex: 4,
    bindings: { dash: 'KeyJ', build: 'KeyB' },
  })
  a.write('mastery', { ranger: { campaign: 3, trial: 1, rift: 1, ascended: true } })
  a.write('daily', { '20260101.normal.hero': { won: true, score: 5432, wave: 5 } })
  const backup = JSON.stringify(a.backup())
  assert.equal(a.backup().game, 'Spell Flood')
  const legacy = { ...a.backup(), game: 'Spell Engineer' }
  assert.deepEqual(decodeBackup(JSON.stringify(legacy)), decodeBackup(backup))
  assert.throws(() => decodeBackup(JSON.stringify({ ...legacy, game: 'Unknown' })))
  assert.deepEqual(modes, { save: 'Campaign', sandbox: 'Sandbox' })
  assert.ok(!backup.includes('private'))
  const b = createStore(() => storage)
  b.write('hero', 'hero')
  b.replace(decodeBackup(backup))
  for (const run of runs) assert.equal(restore(slotFor(run), b.read(slotFor(run))).time, run.time)
  assert.equal(b.read('hero'), 'hero')
  assert.equal(b.read('settings').bindings.dash, 'KeyJ')
  assert.equal(b.read('settings').bindings.build, 'KeyB')
  assert.equal(b.read('settings').zoomIndex, undefined)
  assert.equal(b.read('settings').haptics, true)
  assert.equal(b.read('settings').soundProfile, 'cinematic')
  assert.equal(b.read('mastery').ranger.ascended, true)
  assert.equal(storage.getItem('unrelated'), 'private')
  const unsafe = a.backup()
  unsafe.saves.daily['20260101.normal.hero'].wave = '<img>'
  assert.throws(() => decodeBackup(JSON.stringify(unsafe)))
  assert.throws(() => decodeBackup('{}'))
})

test('legacy arenas transfer builds and counters into the world and retired modes cannot launch', () => {
  for (const arena of ['horde', 'final', 'boss']) {
    const run = new Sandbox({ arena, hero: 'ranger', immortal: true, power: 'run' })
    enableProgress(run, { fork: 2, recall: 1, vitality: 2 })
    for (let i = 0; i < 100; i++) run.step(1 / 60, { x: 1 })
    const data = copy(run.saveSandbox())
    const live = restore('sandbox', data)
    assert.deepEqual(live.mods, run.mods)
    assert.equal(live.immortal, true)
    assert.deepEqual(live.world, { width: 8192, height: 6144 })
    assert.equal(live.player.x, run.player.x + 4096 - 640)
    assert.equal(live.player.hp, run.player.hp)
    assert.equal(live.hero, 'hero')
    assert.equal(live.score, run.score)
    assert.equal(live.time, run.time)
    assert.equal(live.kills, run.kills)
    assert.ok(live.enemies.length > 500)
    const next = copy(snapshot(live))
    assert.equal(next.version, 7)
    assert.ok(!('pair' in next))
    assert.deepEqual(restore('sandbox', next).mods, run.mods)
    data.player.hp = 500
    assert.throws(() => restore('sandbox', data))
  }
  for (const run of [new Trial(), new Rift(20260101)]) {
    assert.equal(slotFor(run), null)
    assert.equal(snapshot(run), null)
    assert.throws(() => restore(run.rift ? 'rift' : 'trial', run.saveChallenge()))
    assert.throws(() => restore('save', run.saveChallenge()))
  }
})

test('2.0 fallback, backup migration and clearing preserve archived slots without reviving them', () => {
  const storage = memory()
  const store = createStore(() => storage)
  const legacy = new Wildlands({ legion: true, hero: 'tempest' })
  const data = { ...copy(snapshot(legacy)), hero: 'tempest' }
  storage.setItem('speng1.legion', JSON.stringify(data))
  assert.equal(store.has('sandbox'), true)
  assert.equal(restore('sandbox', store.read('sandbox')).hero, 'hero')
  assert.throws(() => restore('legion', data))
  assert.throws(() => restore('wildlands', data))
  store.write('sandbox', null)
  assert.equal(store.has('sandbox'), false)
  assert.equal(store.read('sandbox', null), null)
  assert.equal(store.read('legion').hero, 'tempest')
  const backup = store.backup()
  backup.game = 'Spell Engineer'
  backup.format = 1
  Object.assign(backup.saves, {
    save: new Run().saveCampaign(),
    sandbox: null,
    wildlands: null,
    legion: data,
    settings: { zoomIndex: 7, bindings: { swap: 'KeyT' }, haptics: 'yes', soundProfile: 'loud' },
  })
  const imported = decodeBackup(JSON.stringify(backup))
  assert.equal(imported.sandbox.version, 7)
  assert.equal(imported.sandbox.hero, 'hero')
  assert.equal(imported.save.version, 7)
  assert.deepEqual(imported.settings, { bindings: { build: 'KeyT' } })
  store.replace(imported)
  assert.equal(store.has('sandbox'), true)
  store.replace({ ...imported, sandbox: null })
  assert.equal(store.has('sandbox'), false)
  assert.equal(store.read('legion').hero, 'tempest')
})
test('denied storage keeps an exportable in-memory copy and quota failures restore the original profile', () => {
  const blocked = createStore(() => {
    throw Error('blocked')
  })
  assert.equal(blocked.available(), false)
  assert.equal(blocked.write('hero', 'tempest'), false)
  assert.equal(blocked.backup().saves.hero, 'tempest')
  const storage = memory()
  const store = createStore(() => storage)
  store.write('hero', 'ranger')
  store.write('trials', { normal: { wins: 3 } })
  const before = store.backup().saves
  const set = storage.setItem
  storage.setItem = (k, v) => {
    if (v.length > 30) throw Error('quota')
    set(k, v)
  }
  assert.throws(() =>
    store.replace({ hero: 'hero', records: { hard: { wins: 3, score: 200, wave: 4 } } }),
  )
  assert.deepEqual(store.backup().saves, before)
})
