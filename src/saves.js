import { validateArmory } from './armory.js'
import { validProfile } from './audioPreferences.js'
import { scales } from './viewport.js'
import { RUNES } from './sim.js'
import { Campaign } from './campaign.js'
import { HEROES } from './heroes.js'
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
  'daily',
  'trials',
  'lab',
  'riftLevel',
  'modPreset',
  'armory',
]
const prefix = 'speng1.'

// Only game data goes in localStorage. A failed write stays available in this
// tab for export and must never be advertised as a successful device save.
export function createStore(getStorage = () => window.localStorage) {
  const volatile = new Map()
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
    try {
      if (value == null && key !== 'sandbox') getStorage().removeItem(prefix + key)
      else getStorage().setItem(prefix + key, JSON.stringify(value ?? null))
      volatile.delete(key)
      return true
    } catch {
      volatile.set(key, value)
      return false
    }
  }
  function available() {
    if (volatile.size) return false
    try {
      const storage = getStorage()
      storage.setItem(prefix + 'probe', '1')
      storage.removeItem(prefix + 'probe')
      return true
    } catch {
      return false
    }
  }
  function backup() {
    return {
      game: 'Spell Flood',
      format: 2,
      date: new Date().toISOString(),
      saves: Object.fromEntries(saveKeys.map((k) => [k, read(k, null)])),
    }
  }
  function replace(saves) {
    const storage = getStorage()
    const original = saveKeys.map((k) => [prefix + k, storage.getItem(prefix + k)])
    // Apply smaller replacements first to avoid hitting quota. Roll back on failure.
    const entries = saveKeys.map((k) => [
      prefix + k,
      saves[k] == null && k !== 'sandbox' ? null : JSON.stringify(saves[k] ?? null),
    ])
    const apply = (entries) => {
      for (const [k, json] of entries) {
        if (json === null) storage.removeItem(k)
        else storage.setItem(k, json)
      }
    }
    try {
      apply(entries.sort((a, b) => (a[1]?.length || 0) - (b[1]?.length || 0)))
    } catch (error) {
      for (const [key] of original) storage.removeItem(key)
      apply(original)
      throw error
    }
    volatile.clear()
  }
  return { read, write, has, backup, replace, available }
}

export function slotFor(run) {
  if (!run || run.hunt || run.trial || run.rift || run.practice) return null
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
const validHero = (value) => typeof value === 'string' && Object.hasOwn(HEROES, value)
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
  if (int(data.zoomIndex) && data.zoomIndex < scales.length) result.zoomIndex = data.zoomIndex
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
      [1, 2].includes(file.format) &&
      object(file.saves),
  )
  const data = file.saves
  const result = {}
  for (const key of saveKeys)
    if (!['modPreset', 'armory'].includes(key)) check(Object.hasOwn(data, key))
  if (data.armory != null) result.armory = validateArmory(data.armory)
  if (data.modPreset != null) result.modPreset = validateRanks(data.modPreset)
  for (const key of Object.keys(modes)) {
    const item =
      key === 'sandbox' && file.format === 1
        ? (data.sandbox ?? data.wildlands ?? data.legion)
        : data[key]
    if (item != null) result[key] = snapshot(restore(key, item))
  }
  if (data.settings) result.settings = cleanSettings(data.settings)
  if (data.hero) {
    check(validHero(data.hero))
    result.hero = data.hero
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
  return result
}
