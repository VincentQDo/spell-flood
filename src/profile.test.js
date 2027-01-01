import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { Campaign } from './campaign.js'
import { createStore, decodeBackup, snapshot, restore } from './saves.js'
import { loadProfile, CATALOG, FEATS, recordKey, nextFeat } from './profile.js'
import { validateProfile } from './profileSave.js'
import { countReaction } from './elements.js'
import { claimReward, rewardOffer } from './rewards.js'
import { maxRanks } from './modifiers.js'
import { awakenedStar } from './weapons.js'
import { PACTS } from './pacts.js'
import { tickSites } from './sites.js'

const old = JSON.parse(
  gunzipSync(readFileSync(new URL('../tests/fixtures/saves-2.10.json.gz', import.meta.url))),
)
const decode = (backup) => decodeBackup(JSON.stringify(backup))
function device() {
  const items = new Map()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  }
}
function session(storage = device()) {
  const store = createStore(() => storage)
  const heroes = store.read('mastery', {})
  const records = store.read('records', {})
  const profile = loadProfile(store.read('profile', null), heroes, records)
  return {
    store,
    heroes,
    records,
    profile,
    storage,
    save: (run) => store.commitCampaign(run, profile, heroes, records),
    resume: () => restore('save', store.read('save')),
  }
}
function clear(run) {
  run.elapsed += run.duration - run.time
  run.time = run.duration
  run.spawnIndex = run.schedule.length
  run.kills += run.killGoal + run.leaders.length
  run.bossSpawns = run.leaders.length
  run.clearWave()
}
function win(seed = 331, pacts = []) {
  const run = new Campaign(seed)
  run.pacts = [...pacts]
  while (run.wave <= run.finalWave) {
    clear(run)
    while (run.status === 'reward') {
      const { kind, choices } = rewardOffer(run)
      if (kind === 'victory') return run
      assert.ok(claimReward(run, choices[0]))
    }
  }
  assert.fail('Expected victory')
}

test('2.10 and prior fixtures keep their rules, offers, roster, buffs and fourth cast', () => {
  for (const [id, save] of Object.entries(old)) {
    const slot = id === 'sandbox' ? id : 'save'
    const run = restore(slot, structuredClone(save))
    assert.equal(run.log.partial, true)
    if (slot === 'save') {
      assert.equal(run.rules, 0, id)
      assert.equal(run.finalWave, id === 'nine' ? 9 : 15, id)
      assert.equal(!!run.killGoal, !['nine', 'timed'].includes(id), id)
      assert.deepEqual(run.offer, save.spellbook.offer)
      assert.deepEqual(run.rewards.pending, save.rewards.pending)
      assert.deepEqual(run.rewards.ranks, save.rewards.ranks)
    }
    const reread = restore(slot, JSON.parse(JSON.stringify(snapshot(run))))
    assert.deepEqual(snapshot(reread), snapshot(run))
  }
  const journey = restore('save', old.shrines)
  assert.deepEqual(journey.pacts, ['iron', 'crosswind'])
  assert.ok(journey.sitePower && journey.siteHaste && journey.homecoming)
  journey.time = journey.nextBloom
  journey.player.hp--
  tickSites(journey, 1 / 60)
  assert.equal(journey.player.hp, journey.player.maxHp)
  const run = restore('save', old.three)
  const target = run.spawn('brute', run.player.x + 40, run.player.y)
  run.reindex()
  const before = target.hp
  awakenedStar(run, { cast: 4, target })
  assert.ok(target.hp < before)
  assert.equal(run.events.at(0).type, 'lightning')
})

test('every new wave decision survives a cold restart and cross-origin backup before taking its card', () => {
  let deviceA = session()
  let run = new Campaign(412)
  const kinds = {}
  for (let i = 1; i <= 15; i++) {
    clear(run)
    while (run.status === 'reward') {
      const offer = rewardOffer(run)
      const { kind, choices } = offer
      kinds[kind] = (kinds[kind] ?? 0) + 1
      assert.ok(deviceA.save(run).success)
      const destination = session()
      destination.store.replace(decode(deviceA.store.backup()))
      deviceA = session(destination.storage)
      run = deviceA.resume()
      assert.deepEqual(rewardOffer(run), offer)
      assert.equal(deviceA.profile.history.length, Number(kind === 'victory'))
      assert.ok(claimReward(run, kind === 'victory' ? 'finish' : choices[0]))
    }
  }
  assert.deepEqual(kinds, { upgrade: 10, mythic: 3, route: 4, improve: 2, victory: 1 })
  const result = deviceA.save(run)
  assert.ok(result.row.high && result.row.first)
  assert.equal(deviceA.records.normal.wins, 1)
  assert.equal(deviceA.heroes.hero.campaign, 1)
  assert.equal(deviceA.store.has('save'), false)
  assert.equal(deviceA.profile.active, null)
  assert.deepEqual(validateProfile(deviceA.profile), deviceA.profile)
})

test('the same receipt freezes its Campaign result, updates in Endless and never pays twice', () => {
  let d = session()
  const pacts = Object.keys(PACTS)
  const run = win(804, pacts)
  const score = run.score
  const id = recordKey(run.difficulty, [...pacts].reverse())
  const { row, unlocked } = d.save(run)
  assert.ok(row.first && row.high && row.won && !row.endless)
  assert.deepEqual(unlocked, ['crown', 'eclipse'])
  assert.deepEqual(d.save(run).unlocked, [])
  assert.ok(d.profile.looks.crown)
  d.profile.looks.crown = false
  assert.ok(d.store.write('profile', d.profile))
  d = session(d.storage)
  const resumed = d.resume()
  assert.deepEqual(d.save(resumed).row, row)
  assert.equal(d.profile.looks.crown, false)
  assert.ok(claimReward(resumed, 'continue'))
  assert.equal(d.save(resumed).row, null)
  assert.equal(d.profile.records[id].endlessWave, 16)
  resumed.wave = 29
  resumed.startWave()
  assert.equal(resumed.wave, 30)
  d.save(resumed)
  assert.equal(d.profile.records[id].landmark, 25)
  assert.ok(!d.profile.feats.includes('celestial'))
  clear(resumed)
  assert.deepEqual(d.save(resumed).unlocked, ['celestial'])
  assert.equal(d.profile.records[id].landmark, 30)
  assert.ok(claimReward(resumed, rewardOffer(resumed).choices[0]))
  resumed.status = 'dead'
  resumed.lastHit = { source: 'brute', attack: 'charge' }
  const end = d.save(resumed).row
  assert.ok(end.won && end.endless && end.high)
  assert.equal(end.score, resumed.score)
  assert.equal(end.campaignScore, score)
  assert.deepEqual(end.lastHit, resumed.lastHit)
  assert.equal(d.profile.records[id].score, score)
  assert.equal(d.profile.records[id].endlessScore, end.score)
  assert.equal(d.profile.records[id].wins, 1)
  assert.equal(d.profile.records[id].cleared, 15)
  assert.equal(d.save(resumed).row, end)
  assert.equal(d.profile.history.length, 1)
  assert.equal(d.records.normal.wins, 1)
  assert.equal(d.heroes.hero.campaign, 1)
  assert.deepEqual(decode(d.store.backup()).profile, d.profile)
})

test('different receipts and pact sets, ties, losses, interrupted attempts and legacy wins are distinct', () => {
  const d = session()
  const id = recordKey('normal', [])
  for (const [score, high] of [
    [200, true],
    [200, false],
    [150, false],
    [260, true],
  ]) {
    const run = win()
    run.score = score
    assert.ok(claimReward(run, 'finish'))
    const { row } = d.save(run)
    assert.equal(row.high, high)
    assert.equal(row.first, d.profile.history.length === 1)
  }
  const abort = new Campaign()
  d.save(abort)
  const lose = new Campaign()
  lose.status = 'dead'
  lose.score = 300
  assert.ok(d.save(lose).row.high)
  assert.equal(d.profile.records[id].score, 300)
  assert.equal(d.profile.records[id].wins, 4)
  assert.equal(d.profile.history.length, 5)
  assert.equal(new Set(d.profile.history.map((r) => r.receipt)).size, 5)
  const legacy = restore('save', old.victory)
  d.save(legacy)
  assert.equal(d.profile.legacy.normal.wins, 1)
  assert.equal(d.profile.records[id].wins, 4)
  assert.equal(d.records.normal.wins, 5)
  assert.equal(d.profile.history[0].rules, 0)
  const restored = loadProfile(null, { hero: { ascended: true } }, d.records)
  assert.equal(restored.looks.crown, true)
  assert.deepEqual(restored.feats, ['crown'])
  assert.equal(restored.legacy.normal.wins, 5)
  assert.equal(restored.reactions, 0)
})

test('the lifetime watermark, foes and equipped cards change only on real play', () => {
  let d = session()
  const run = new Campaign()
  assert.equal(nextFeat(d.profile), 'bronze')
  assert.equal(d.save(restore('sandbox', old.sandbox)).success, false)
  run.practice = true
  assert.equal(d.save(run).success, false)
  run.practice = false
  assert.deepEqual(d.profile, loadProfile(null))
  run.log.encounter({ type: 'warder', approaching: true }, 1)
  for (let i = 0; i < 499; i++) countReaction(run, 'steam')
  d.save(run)
  assert.equal(d.profile.reactions, 499)
  assert.ok(!d.profile.feats.includes('prismatic'))
  assert.deepEqual(d.profile.discoveries.enemies, [])
  assert.deepEqual(d.profile.discoveries.modifiers.sort(), ['fork', 'velocity'])
  d = session(d.storage)
  const resumed = d.resume()
  d.save(resumed)
  assert.equal(d.profile.reactions, 499)
  countReaction(resumed, 'shatter')
  resumed.log.encounter({ type: 'warder' }, 1)
  resumed.log.hit(1, 5, { type: 'bat', hp: 0 })
  resumed.log.defeatedBoss({ type: 'knight' }, 3, true)
  const result = d.save(resumed)
  assert.deepEqual(result.unlocked, ['bronze', 'prismatic'])
  assert.equal(d.profile.reactions, 500)
  assert.deepEqual(d.profile.discoveries.enemies, ['warder', 'bat', 'knight'])
  assert.deepEqual(d.profile.discoveries.bosses, ['knight'])
  assert.deepEqual(d.profile.discoveries.reactions, ['steam', 'shatter'])
  resumed.status = 'dead'
  d.save(resumed)
  d.save(resumed)
  assert.equal(d.profile.reactions, 500)
  assert.equal(nextFeat(d.profile), 'crown')
  d.save(restore('save', old.bounty))
  assert.deepEqual(d.profile.discoveries.mythics, [])
  d.save(restore('save', old.claimed))
  assert.deepEqual(d.profile.discoveries.mythics, ['halo'])
})

test('rollback copies and new appearance defaults leave both active slots byte-for-byte intact', () => {
  const d = session()
  const { store, storage } = d
  storage.setItem('speng1.pre28', JSON.stringify({ format: 2, game: 'Spell Flood', date: 'old' }))
  store.write('save', old.live)
  store.write('sandbox', old.sandbox)
  const original = store.backup()
  assert.equal(original.format, 3)
  assert.equal(store.migrate().migrated, false)
  assert.deepEqual(store.previous().saves, original.saves)
  assert.equal(store.original().date, 'old')
  const keys = ['speng1.save', 'speng1.sandbox']
  const bytes = keys.map(storage.getItem)
  d.profile.looks.crown = false
  store.write('profile', d.profile)
  assert.deepEqual(keys.map(storage.getItem), bytes)
  d.save(new Campaign())
  const next = session(storage)
  assert.deepEqual(next.store.previous().saves, original.saves)
  assert.equal(next.store.backup().format, 4)
  assert.deepEqual(next.store.original(), store.original())
  assert.equal(storage.getItem(keys[1]), bytes[1])
  const e = session()
  e.store.replace(decode(next.store.backup()))
  assert.deepEqual(e.resume().mods, new Campaign().mods)
})

test('a 2.10 rollback of a paid receipt keeps its reaction watermark exportable', () => {
  const first = session()
  const victory = restore('save', old.victory)
  victory.log.reactions.steam = 4
  first.save(victory)
  assert.equal(first.profile.reactions, 4)
  // The old game replaces the checkpoint but leaves the newer journal alone.
  first.storage.setItem('speng1.save', JSON.stringify(old.live))
  createStore(() => first.storage).migrate()
  const upgraded = session(first.storage)
  const run = upgraded.resume()
  assert.equal(upgraded.profile.active, null)
  assert.equal(run.rewards.receipt, victory.rewards.receipt)
  assert.deepEqual(run.log.reactions, {})
  upgraded.save(run)
  const file = upgraded.store.backup()
  const copy = session()
  copy.store.replace(decode(file))
  const restored = session(copy.storage)
  const resumed = restored.resume()
  assert.equal(restored.profile.active.reactions, 4)
  for (let i = 0; i < 5; i++) {
    countReaction(resumed, 'steam')
    restored.save(resumed)
    assert.equal(decode(restored.store.backup()).profile.reactions, Math.max(4, i + 1))
  }
  for (const edit of [
    (s) => s.profile.active.reactions--,
    (s) => (s.profile.history[0].receipt = 'different'),
    (s) => (s.save.log.partial = false),
  ]) {
    const bad = structuredClone(file)
    edit(bad.saves)
    assert.throws(() => decode(bad))
  }
})

test('denied storage, stale tabs, quota errors and process death never leave half a win', () => {
  const blocked = createStore(() => {
    throw Error('storage denied')
  })
  const denied = blocked.commitCampaign(win(), loadProfile(null), {}, {})
  assert.equal(denied.success, false)
  assert.equal(denied.stale, false)
  assert.equal(decode(blocked.backup()).profile.history.length, 1)
  const writer = session()
  const first = win()
  writer.save(first)
  const background = session(writer.storage)
  const oldCopy = background.resume()
  assert.ok(claimReward(first, 'finish'))
  writer.save(first)
  assert.equal(background.save(oldCopy).stale, true)
  assert.equal(background.store.write('profile', background.profile), false)
  assert.equal(writer.store.has('save'), false)
  assert.equal(writer.store.read('records').normal.wins, 1)

  // Capture the disk just after each journal operation, including the
  // final removal, then start a new process against each captured state.
  const d = session()
  const run = win()
  const awaiting = new Campaign()
  d.save(awaiting)
  const keys = ['transaction', 'save', 'mastery', 'records', 'profile']
  const snapshots = []
  const { setItem, removeItem } = d.storage
  function capture() {
    snapshots.push(keys.map((k) => d.storage.getItem('speng1.' + k)))
  }
  d.storage.setItem = (k, v) => {
    setItem(k, v)
    capture()
  }
  d.storage.removeItem = (k) => {
    removeItem(k)
    capture()
  }
  assert.ok(d.save(run).success)
  assert.equal(snapshots.length, 6)
  for (const state of snapshots) {
    const local = device()
    state.forEach((v, i) => {
      if (v !== null) local.setItem('speng1.' + keys[i], v)
    })
    const fresh = session(local)
    const won = Number(state[0] === null)
    assert.equal(fresh.profile.history.length, won)
    assert.equal(fresh.records.normal?.wins ?? 0, won)
    assert.equal(fresh.heroes.hero?.campaign ?? 0, won)
    assert.equal(
      fresh.resume().rewards.receipt,
      won ? run.rewards.receipt : awaiting.rewards.receipt,
    )
    fresh.save(run)
    assert.equal(fresh.profile.history.length, 1)
    assert.equal(fresh.heroes.hero.campaign, 1)
    assert.equal(fresh.records.normal.wins, 1)
  }
  const limited = session()
  limited.save(awaiting)
  const store = limited.storage.setItem
  limited.storage.setItem = (key, value) => {
    if (key === 'speng1.profile' && JSON.parse(value).history.length) throw Error('quota')
    store(key, value)
  }
  assert.equal(limited.save(run).success, false)
  assert.equal(limited.store.available(), false)
  assert.equal(decode(limited.store.backup()).profile.history.length, 1)
  const disk = session(limited.storage)
  assert.equal(disk.profile.history.length, 0)
  assert.equal(disk.resume().rewards.receipt, awaiting.rewards.receipt)
  limited.storage.setItem = store
  assert.ok(limited.save(run).success)
  assert.equal(limited.store.available(), true)
  assert.equal(session(limited.storage).records.normal.wins, 1)
})

test('2.11.1 preserves the recorded version of earlier runs during restore and export', () => {
  const d = session()
  d.save(win())
  const backup = d.store.backup()
  backup.saves.profile.history[0].version = '2.11.0'
  const fresh = session()
  fresh.store.replace(decode(backup))
  const restored = session(fresh.storage)
  const loss = new Campaign(447)
  loss.status = 'dead'
  restored.save(loss)
  const { history } = decode(restored.store.backup()).profile
  assert.deepEqual(history.map((row) => row.version), ['2.11.1', '2.11.0'])
  assert.deepEqual(history[1], backup.saves.profile.history[0])
})

test('reject imported markup, invalid choices, forged watermarks, active builds and duplicate rows', () => {
  const d = session()
  d.save(win())
  const backup = d.store.backup()
  for (const edit of [
    (p) => p.schema++,
    (p) => p.feats.push('ascended'),
    (p) => p.feats.push('prismatic'),
    (p) => (p.looks.bronze = true),
    (p) => p.active.reactions++,
    (p) => (p.active.receipt = 'stale'),
    (p) => p.discoveries.enemies.push('moth'),
    (p) => p.discoveries.reactions.push('prism'),
    (p) => p.discoveries.modifiers.push('fork'),
    (p) => p.history.push(p.history[0]),
    (p) => (p.history[0].version = '<img>'),
    (p) => (p.history[0].recent.damage = Array(21).fill(0)),
    (p) => (p.history[0].reactions['<img>'] = 1),
    (p) => (p.history[0].lastHit = { source: 'king', attack: 'mark' }),
    (p) => (p.history[0].evolution = 'mage'),
    (p) => (p.history[0].mods.fork = 6),
    (p) => (p.history[0].mythics['<img>'] = 1),
    (p) => (p.history[0].routes[1] = '<b>'),
    (p) => (p.history[0].seed = '221'),
    (p) => (p.history[0].score = Number.MAX_SAFE_INTEGER + 1),
    (p) => (p.records.attack = Object.values(p.records)[0]),
  ]) {
    const copy = structuredClone(backup)
    edit(copy.saves.profile)
    assert.throws(() => decode(copy), undefined, String(edit))
  }
  const broken = structuredClone(backup)
  broken.saves.save.rewards.pending.kind = 'mythic'
  assert.throws(() => decode(broken))
  assert.deepEqual(d.store.backup().saves, backup.saves)
})

test('ten fully equipped results stay small and evict only the oldest attempt', (t) => {
  const d = session()
  const all = Object.keys(PACTS)
  const ids = []
  for (let i = 0; i < 11; i++) {
    const run = win(100, all)
    ids.push(run.rewards.receipt)
    run.mods = { ...maxRanks }
    run.awakened = true
    run.evolution = 'voidbinder'
    for (const type of CATALOG.enemies) run.log.encounter({ type, id: 42 }, 15)
    for (const type of CATALOG.bosses) run.log.defeatedBoss({ type, id: 42 }, 15, true)
    for (const key of CATALOG.reactions) run.log.reactions[key] = 65000
    for (let n = 0; n < 20; n++) run.log.hit(run.elapsed - n, 975430, { type: 'wisp', hp: 0 })
    assert.ok(claimReward(run, 'finish'))
    d.save(run)
  }
  assert.deepEqual(
    d.profile.history.map((r) => r.receipt),
    ids.slice(1).reverse(),
  )
  assert.equal(d.profile.records[recordKey('normal', all)].wins, 11)
  for (const key of ['modifiers', 'enemies', 'bosses', 'reactions'])
    assert.deepEqual(d.profile.discoveries[key].slice().sort(), CATALOG[key].slice().sort())
  assert.equal(d.profile.feats.includes('golden'), true)
  assert.equal(Object.keys(FEATS).length, 6)
  const bytes = Buffer.byteLength(JSON.stringify(d.profile))
  t.diagnostic('10 fully equipped Campaigns, UTF-8 bytes: ' + bytes)
  assert.ok(bytes < 24 * 1024)
  assert.deepEqual(validateProfile(d.profile), d.profile)
})

test('a zero-score loss has one personal best, a tie and a new record in a new pact group', () => {
  const d = session()
  for (const [pacts, high] of [
    [[], true],
    [[], false],
    [['iron'], true],
  ]) {
    const run = new Campaign()
    run.status = 'dead'
    run.pacts = pacts
    assert.equal(d.save(run).row.high, high)
  }
})

test('an interrupted rollback, corrupt slot or damaged journal cannot strand the other slot', () => {
  const original = session()
  original.store.write('sandbox', old.sandbox)
  const run = new Campaign()
  countReaction(run, 'shatter')
  original.save(run)
  original.storage.setItem('speng1.save', JSON.stringify(old.live))
  const restored = session(original.storage)
  assert.equal(restored.store.migrate().failed, false)
  assert.equal(decode(restored.store.backup()).profile.active, null)
  assert.equal(restored.store.read('profile').reactions, 1)
  original.storage.setItem('speng1.profile', '{"schema":-1}')
  const broken = session(original.storage)
  assert.deepEqual(broken.store.migrate().failed, ['profile'])
  assert.equal(broken.store.original().damaged.profile, '{"schema":-1}')
  assert.deepEqual(broken.resume().rewards.receipt, old.live.rewards.receipt)
  assert.deepEqual(broken.store.read('sandbox').mythics, old.sandbox.mythics)
  broken.save(new Campaign())
  original.storage.setItem('speng1.save', '{"truncated')
  const damaged = session(original.storage)
  assert.deepEqual(damaged.store.migrate().failed, ['save'])
  assert.equal(damaged.store.read('profile').active, null)
  assert.deepEqual(decode(damaged.store.backup()).sandbox.mythics, old.sandbox.mythics)
})
