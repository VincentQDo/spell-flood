import { validateArmory } from './armory.js'
import { validProfile } from './audioPreferences.js'
import { priorHero, techniques } from './legacyCatalog.js'
import { migrateArmory, migratePreset } from './legacySave.js'
import { updateProfile } from './profile.js'
import { validateProfile } from './profileSave.js'
import { creditVictory } from './victory.js'
import { RUNES } from './sim.js'
import { Campaign } from './campaign.js'
import { loadExpedition, saveExpedition } from './expeditionSave.js'

import { validateRanks } from './modifiers.js'
export const modes = {
  save: 'Campaign',
  sandbox: 'Sandbox',
}
export const saveKeys = [
  ...Object.keys(modes),
  'settings',
  'mastery',
  'hero',
  'trialDefaults',
  'records',
  'profile',
  'daily',
  'trials',
  'lab',
  'riftLevel',
  'modPreset',
  'armory',
]
const prefix = 'speng1.'
const archiveKey = prefix + 'pre28'
const previousKey = prefix + 'pre211'
const journalKey = prefix + 'transaction'
const sourceBackup = Symbol('Source export')
const asBackup = (saves, format = 3) => ({
  game: 'Spell Flood',
  format,
  date: new Date().toISOString(),
  // Preserve the exact pre-2.8 archive shape for devices without a journal.
  saves:
    saves.profile == null && format < 4
      ? Object.fromEntries(Object.entries(saves).filter(([id]) => id !== 'profile'))
      : saves,
})

function needsMigration(saves) {
  return (
    Object.keys(modes).some((k) => saves[k] && saves[k].version !== 7) ||
    saves.settings?.zoomIndex !== undefined ||
    (saves.hero && saves.hero !== 'hero') ||
    Object.keys(saves.armory?.temper ?? {}).length > 0 ||
    Object.keys(saves.armory?.heroes ?? {}).length > 0 ||
    Object.keys(saves.modPreset ?? {}).some((id) => Object.hasOwn(techniques, id)) ||
    saves.modPreset?.fork > 5
  )
}

// Journal only changed, allowlisted storage keys. localStorage writes are
// atomic per key. An interrupted transaction rolls back before any reads.
function apply(storage, entries) {
  for (const [key, json] of entries) {
    if (json === null) storage.removeItem(key)
    else storage.setItem(key, json)
    if (storage.getItem(key) !== json) throw Error('Storage did not retain the save')
  }
}
function recover(storage) {
  const journal = storage.getItem(journalKey)
  if (journal == null) return
  const pairs = JSON.parse(journal)
  check(Array.isArray(pairs) && pairs.length <= saveKeys.length)
  check(
    pairs.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        saveKeys.some((key) => prefix + key === pair[0]) &&
        (pair[1] === null || typeof pair[1] === 'string'),
    ),
  )
  // Restore space-saving entries first so an expansion in a later key cannot
  // prevent recovering a profile that previously fit the same quota.
  const growth = ([key, value]) => (value?.length ?? 0) - (storage.getItem(key)?.length ?? 0)
  apply(
    storage,
    pairs.sort((a, b) => growth(a) - growth(b)),
  )
  storage.removeItem(journalKey)
}

// Only game data goes in localStorage. A failed write stays available in this
// tab for export and must never be advertised as a successful device save.
export function createStore(getStorage = () => window.localStorage) {
  const volatile = new Map()
  let blocked = false
  let originalCopy = null
  let previousCopy = null
  // A backgrounded tab must not overwrite a newer attempt, even when both
  // tabs initially loaded the very same receipt. Compare exact checkpoint
  // bytes, so progress within an attempt and cosmetic-only writes count too.
  const watched = ['save', 'profile']
  const baseline = {}
  function refresh() {
    for (const key of watched) baseline[key] = raw(key)
  }
  function stale() {
    try {
      return !blocked && watched.some((key) => baseline[key] !== raw(key))
    } catch {
      return false
    }
  }
  try {
    recover(getStorage())
    refresh()
  } catch {
    blocked = true
  }
  // Before 2.1 there were three independent Sandbox slots. If the player
  // never had an arena Sandbox, offer their last open-world build instead.
  // A stored null is an explicit dismissal and blocks older saves returning.
  function raw(key) {
    const storage = getStorage()
    const value = storage.getItem(prefix + key)
    if (key !== 'sandbox' || value !== null) return value
    return storage.getItem(prefix + 'wildlands') ?? storage.getItem(prefix + 'legion')
  }
  function has(key) {
    if (volatile.has(key)) return volatile.get(key) != null
    try {
      const value = raw(key)
      return value != null && value !== 'null'
    } catch {
      return false
    }
  }
  function read(key, fallback) {
    if (volatile.has(key)) return volatile.get(key) ?? fallback
    try {
      return JSON.parse(raw(key)) ?? fallback
    } catch {
      return fallback
    }
  }
  function write(key, value) {
    if (watched.includes(key) && stale()) return false
    // Retrying a cosmetic toggle after a quota failure must not persist a
    // newer watermark by itself while its matching checkpoint is in memory.
    if (key === 'profile' && volatile.has('save')) {
      volatile.set(key, value)
      return false
    }
    try {
      if (blocked) throw Error('Pending recovery')
      if (value == null && key !== 'sandbox') getStorage().removeItem(prefix + key)
      else getStorage().setItem(prefix + key, JSON.stringify(value ?? null))
      if (watched.includes(key)) baseline[key] = raw(key)
      volatile.delete(key)
      return true
    } catch {
      volatile.set(key, value)
      return false
    }
  }
  function available() {
    if (blocked || volatile.size) return false
    try {
      const storage = getStorage()
      storage.setItem(prefix + 'probe', '1')
      storage.removeItem(prefix + 'probe')
      return true
    } catch {
      return false
    }
  }
  const all = (get) => Object.fromEntries(saveKeys.map((k) => [k, get(k)]))
  function backup() {
    const saves = all((k) => read(k, null))
    // A quota failure may leave the old profile on disk while newer progress
    // lives only in the tab. Keep that combination exportable too.
    return asBackup(saves, needsMigration(saves) ? 2 : saves.profile ? 4 : 3)
  }
  function original() {
    if (originalCopy) return originalCopy
    try {
      return JSON.parse(getStorage().getItem(archiveKey))
    } catch {
      return null
    }
  }
  function previous() {
    if (previousCopy) return previousCopy
    try {
      return JSON.parse(getStorage().getItem(previousKey))
    } catch {
      return null
    }
  }
  // 2.10 cannot interpret a new route or evolution. Keep the exact last
  // old-format pair of slots once, independent of the pre-2.8 archive.
  function keepPrevious(saves) {
    if (saves.profile || previous() || saves.save?.rules || saves.save?.log?.partial !== undefined)
      return
    if (!saves.save && !saves.sandbox && !saves.mastery && !saves.records) return
    if (saves.sandbox?.log?.partial !== undefined) return
    previousCopy = asBackup(saves)
    try {
      apply(getStorage(), [[previousKey, JSON.stringify(previousCopy)]])
    } catch {
      // Still offer the original download when the archive won't fit.
    }
  }
  function archive(storage, file) {
    if (!file || storage.getItem(archiveKey) !== null) return
    originalCopy = file
    apply(storage, [[archiveKey, JSON.stringify(file)]])
  }
  function replace(saves) {
    const storage = getStorage()
    recover(storage)
    archive(storage, saves[sourceBackup])
    transaction(storage, saves, saveKeys)
    blocked = false
  }
  function transaction(storage, saves, keys) {
    const before = []
    const after = []
    for (const key of keys) {
      const k = prefix + key
      const old = storage.getItem(k)
      const json =
        saves[key] == null && key !== 'sandbox' ? null : JSON.stringify(saves[key] ?? null)
      if (old === json) continue
      before.push([k, old])
      after.push([k, json])
    }
    if (after.length) {
      apply(storage, [[journalKey, JSON.stringify(before)]])
      try {
        apply(
          storage,
          after.sort((a, b) => (a[1]?.length ?? 0) - (b[1]?.length ?? 0)),
        )
        storage.removeItem(journalKey)
      } catch (error) {
        try {
          recover(storage)
        } catch {
          blocked = true
        }
        throw error
      }
    }
    refresh()
    for (const key of keys) volatile.delete(key)
  }
  // Treat checkpoint, journal, mastery and aggregate records as one change.
  // A crash rolls the entire group back. A quota error keeps the entire
  // group in memory for a manual export or a retry at the next checkpoint.
  function commitCampaign(run, profile, progress, records, data = snapshot(run)) {
    const skip = { success: false, stale: false, row: null, unlocked: [] }
    if (!run?.campaign || slotFor(run) !== 'save') return skip
    if (stale()) return { ...skip, stale: true }
    const outcome = updateProfile(run, profile, progress, records)
    const batch = { save: data, profile, mastery: progress, records }
    try {
      if (blocked) throw Error('Storage unavailable')
      transaction(getStorage(), batch, Object.keys(batch))
      return { ...outcome, success: true, stale: false }
    } catch {
      for (const [key, value] of Object.entries(batch)) volatile.set(key, value)
      return { ...outcome, success: false, stale: false }
    }
  }
  function migrate() {
    const failed = []
    const result = (migrated = false) => ({ migrated, failed: failed.length ? failed : false })
    try {
      if (blocked) throw Error('Storage unavailable')
      const bytes = all(raw)
      const saves = all((key) => {
        try {
          const item = JSON.parse(bytes[key])
          if (key === 'profile' && item !== null) validateProfile(item)
          return item
        } catch {
          failed.push(key)
          return null
        }
      })
      // A rollback may leave an orphan journal. The older game only knew
      // the two slots. Keep earned entries and unlink the former attempt.
      const active = saves.profile?.active
      if (
        active &&
        (active.receipt !== saves.save?.rewards?.receipt || !saves.save.log?.reactions)
      ) {
        saves.profile.active = null
        if (!failed.length && !needsMigration(saves)) write('profile', saves.profile)
      }
      if (!needsMigration(saves) && !failed.length) {
        keepPrevious(saves)
        return result()
      }
      const before = asBackup({ ...saves }, 2)
      for (const key of saveKeys) {
        if (bytes[key] !== null && JSON.stringify(saves[key]) !== bytes[key])
          (before.raw ??= {})[key] = bytes[key]
      }
      // Preserve damaged bytes separately. A damaged slot must not prevent
      // another slot from being resumed or exported.
      for (const key of Object.keys(modes)) {
        if (saves[key] == null) continue
        try {
          restore(key, saves[key])
        } catch {
          failed.push(key)
          before.saves[key] = saves[key] = null
        }
      }
      if (saves.profile?.active && !saves.save) {
        saves.profile = { ...saves.profile, active: null }
      }
      if (failed.length) {
        const damaged = Object.fromEntries(failed.map((k) => [k, bytes[k]]))
        before.damaged = damaged
        // If an archive already exists, never remove another unreadable
        // checkpoint without also preserving its exact contents.
        const previous = original()
        if (previous) {
          previous.damaged = { ...previous.damaged, ...damaged }
          apply(getStorage(), [[archiveKey, JSON.stringify(previous)]])
          originalCopy = previous
        }
      }
      archive(getStorage(), before)
      const converted = decodeBackup(JSON.stringify(asBackup(saves, 2)))
      replace(converted)
      return result(true)
    } catch {
      blocked = true
      failed.push('storage')
      return result()
    }
  }
  return {
    read,
    write,
    has,
    backup,
    replace,
    available,
    migrate,
    original,
    previous,
    stale,
    commitCampaign,
  }
}

export function slotFor(run) {
  if (
    !run ||
    run.hunt ||
    run.trial ||
    run.rift ||
    run.practice ||
    run.historyPractice ||
    run.practiceBoss
  )
    return null
  if (run.sandbox) return 'sandbox'
  return 'save'
}
export function snapshot(run) {
  if (!slotFor(run)) return null
  if (run.sandbox) return run.world ? saveExpedition(run) : run.saveSandbox()
  return run.saveCampaign()
}
export function restore(slot, data) {
  switch (slot) {
    case 'save':
      return Campaign.loadCampaign(data)
    case 'sandbox':
      return loadExpedition(data)
    default:
      throw new Error('Unknown save slot')
  }
}

function check(ok) {
  if (!ok) throw new Error('Invalid Spell Flood backup')
}
const validMode = (value) => ['normal', 'relaxed', 'hard'].includes(value)
const validHero = priorHero
const int = (n) => Number.isSafeInteger(n) && n >= 0
export const validPair = (pair) =>
  Array.isArray(pair) &&
  pair.length === 2 &&
  pair[0] !== pair[1] &&
  pair.every((k) => typeof k === 'string' && Object.hasOwn(RUNES, k))
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
function cleanSettings(data) {
  check(object(data))
  const result = {}
  if (validProfile(data.soundProfile)) result.soundProfile = data.soundProfile
  for (const key of ['reduced', 'mute', 'autoSkill', 'showFPS', 'numbers', 'target', 'haptics']) {
    if (typeof data[key] === 'boolean') result[key] = data[key]
  }
  for (const key of ['sfx', 'music']) {
    if (int(data[key]) && data[key] <= 100) result[key] = data[key]
  }
  // The whitelist intentionally omits all six retired camera indices.
  if (validMode(data.difficulty)) result.difficulty = data.difficulty
  if (['auto', 'gpu', 'fast', 'full'].includes(data.graphics)) result.graphics = data.graphics
  if (object(data.bindings)) {
    result.bindings = {}
    for (const key of ['up', 'down', 'left', 'right', 'skill', 'build', 'dash', 'pause']) {
      const code = data.bindings[key] ?? (key === 'build' ? data.bindings.swap : null)
      if (typeof code === 'string' && /^[a-z0-9]{1,24}$/i.test(code)) result.bindings[key] = code
    }
  }
  return result
}
function table(data, validKey, schema) {
  check(object(data) && Object.keys(data).length <= 105)
  const result = {}
  for (const [key, source] of Object.entries(data)) {
    check(validKey(key) && object(source))
    const entry = {}
    for (const [field, valid] of Object.entries(schema)) {
      if (source[field] !== undefined) {
        check(valid(source[field]))
        entry[field] = source[field]
      }
    }
    result[key] = entry
  }
  return result
}
// Untrusted files never provide markup, object methods, arbitrary storage
// keys or direct settings values. Rebuild each slot before confirming import.
export function decodeBackup(text) {
  check(text.length <= 2 * 1024 * 1024)
  const file = JSON.parse(text)
  // Pre-rename exports use the same schema and storage namespace.
  check(
    ['Spell Flood', 'Spell Engineer'].includes(file?.game) &&
      [1, 2, 3, 4].includes(file.format) &&
      object(file.saves),
  )
  const data = file.saves
  const result = {}
  for (const key of saveKeys)
    if (!['modPreset', 'armory', 'profile'].includes(key)) check(Object.hasOwn(data, key))
  if (data.profile != null || file.format === 4) result.profile = validateProfile(data.profile)
  const legacy = file.format < 3
  if (data.armory != null)
    result.armory = legacy ? migrateArmory(data.armory) : validateArmory(data.armory)
  if (data.modPreset != null)
    result.modPreset = legacy
      ? migratePreset(data.modPreset)
      : validateRanks(data.modPreset, 'hero')
  for (const key of Object.keys(modes)) {
    const item =
      key === 'sandbox' && file.format === 1
        ? (data.sandbox ?? data.wildlands ?? data.legion)
        : data[key]
    if (item != null) {
      result[key] = snapshot(restore(key, item))
      check(result[key]?.version === 7)
      if (item.version !== 7) restore(key, result[key])
    }
  }
  if (result.profile?.active) {
    const { receipt, reactions } = result.profile.active
    check(result.save?.rewards?.receipt === receipt)
    const total = (counts) => Object.values(counts).reduce((n, v) => n + v, 0)
    // A 2.10 rollback can restore an earlier point in this exact attempt
    // without touching its paid 2.11 result. Its partial log starts at zero.
    // Match collect()'s high-water mark until the replay catches up.
    const prior = result.profile.history.find((row) => row.receipt === receipt)
    const rollback = !result.save.rules && result.save.log.partial && prior?.rules === 0
    check(
      Math.max(total(result.save.log.reactions), rollback ? total(prior.reactions) : 0) ===
        reactions,
    )
  }
  if (data.settings) result.settings = cleanSettings(data.settings)
  if (data.hero) {
    check(validHero(data.hero))
    result.hero = 'hero'
  }
  if (data.trialDefaults) {
    const { pair, difficulty } = data.trialDefaults
    check(validMode(difficulty) && validPair(pair))
    result.trialDefaults = { pair, difficulty }
  }
  if (data.lab) {
    check(validPair(data.lab))
    result.lab = data.lab
  }
  if (validMode(data.riftLevel)) result.riftLevel = data.riftLevel
  const receipt = (v) => typeof v === 'string' && /^[a-z0-9]{1,64}$/i.test(v)
  const bool = (v) => typeof v === 'boolean'
  if (data.records)
    result.records = table(data.records, validMode, {
      wins: int,
      wave: int,
      score: int,
      lastVictory: receipt,
    })
  if (data.trials)
    result.trials = table(data.trials, validMode, {
      best: (v) => Number.isFinite(v) && v >= 0,
      wins: int,
    })
  if (data.mastery)
    result.mastery = table(data.mastery, validHero, {
      trial: int,
      campaign: int,
      rift: int,
      ascended: bool,
      lastVictory: receipt,
    })
  if (data.daily)
    result.daily = table(
      data.daily,
      (key) => {
        const [day, difficulty, hero, ...rest] = key.split('.')
        return /^\d{8}$/.test(day) && validMode(difficulty) && validHero(hero) && rest.length === 0
      },
      { won: bool, score: int, wave: int },
    )
  // In 2.7 Continue preceded the last relic. A crash could leave either
  // one of the two record writes outstanding. Keep the original recipient.
  const old = data.save
  if (old?.version === 6 && old.wave === 9 && old.status === 'reward' && old.rewards) {
    const { receipt, pending } = old.rewards
    if (
      pending?.kind === 'relic' ||
      result.mastery?.[old.hero]?.lastVictory === receipt ||
      result.records?.[old.difficulty]?.lastVictory === receipt
    ) {
      creditVictory(old, (result.mastery ??= {}), (result.records ??= {}), () => {})
    }
  }
  if (legacy || Object.keys(modes).some((key) => data[key] && data[key].version < 7))
    Object.defineProperty(result, sourceBackup, { value: file })
  return result
}
