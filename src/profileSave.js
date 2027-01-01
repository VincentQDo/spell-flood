// Imported data is displayed on several screens. Rebuild it from known IDs
// and bounded numbers, never copying a supplied label, color, key or HTML.
import { FEATS, CATALOG, recordKey } from './profileCatalog.js'
import { validateRanks } from './modifiers.js'
import { validMythics } from './mythics.js'
import { validPacts } from './pacts.js'
import { routeChoices } from './routes.js'
import { isEvolution } from './evolutionCatalog.js'

function check(ok) {
  if (!ok) throw Error('Invalid Spell Flood journal')
}
function object(value) {
  check(value && typeof value === 'object' && !Array.isArray(value))
  return value
}
function oneOf(value, ids) {
  check(ids.includes(value))
  return value
}
function unique(ids, allowed) {
  check(Array.isArray(ids) && ids.length <= allowed.length && new Set(ids).size === ids.length)
  return ids.map((id) => oneOf(id, allowed))
}
function count(n, max = Number.MAX_SAFE_INTEGER) {
  check(Number.isSafeInteger(n) && n >= 0 && n <= max)
  return n
}
function counts(data, keys) {
  return Object.fromEntries(keys.map((key) => [key, count(data[key])]))
}
function bool(value) {
  check(typeof value === 'boolean')
  return value
}
function receipt(value) {
  check(typeof value === 'string' && /^[a-z0-9]{1,64}$/i.test(value))
  return value
}
const modes = ['normal', 'relaxed', 'hard']
function group(data) {
  check(validPacts(data.pacts))
  return { difficulty: oneOf(data.difficulty, modes), pacts: [...data.pacts].sort() }
}
function split(data) {
  const record = {
    ...group(data),
    ...counts(data, ['score', 'wins', 'cleared', 'endlessWave', 'landmark', 'endlessScore']),
  }
  check(record.cleared <= 15 && record.endlessWave <= 1e6)
  check(
    !record.landmark ||
      (record.landmark >= 20 && record.landmark % 5 === 0 && record.landmark <= record.endlessWave),
  )
  return record
}
function attempt(data) {
  object(data)
  const { seed, elapsed, lastHit, evolution } = data
  const rules = oneOf(data.rules, [0, 211])
  const finalWave = oneOf(data.finalWave, rules ? [15] : [9, 15])
  const wave = count(data.wave, 1e6)
  check(wave >= 1 && Number.isSafeInteger(seed))
  check(Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= Number.MAX_SAFE_INTEGER)
  const endless = bool(data.endless)
  const won = bool(data.won)
  const first = bool(data.first)
  const partial = bool(data.partial)
  check(endless === wave > finalWave && (!first || won))
  check(endless ? won : !won || wave === finalWave)
  check(data.cleared === (won && !endless ? wave : wave - 1))
  const campaignScore = data.campaignScore
  if (campaignScore === null) check(endless && partial)
  else check(count(campaignScore) <= count(data.score) && (endless || campaignScore === data.score))
  const path = data.routes
  check(
    Array.isArray(path) && path.length === (rules ? Math.min(4, Math.floor((wave - 1) / 3)) : 0),
  )
  check(path.every((id, i) => routeChoices(seed, (i + 1) * 3).includes(id)))
  const awakened = bool(data.awakened)
  check(evolution === null ? !rules || !awakened : rules && awakened && isEvolution(evolution))
  const mythics = Object.keys(object(data.mythics))
  check(validMythics(mythics))
  check(mythics.every((id) => count(data.mythics[id], wave) > 0))
  const kinds = unique(Object.keys(object(data.reactions)), CATALOG.reactions)
  const recent = {}
  for (const key of ['damage', 'kills']) {
    const values = data.recent?.[key]
    check(Array.isArray(values) && values.length >= 1 && values.length <= 20)
    recent[key] = values.map((n) => count(n))
  }
  check(recent.damage.length === recent.kills.length)
  return {
    ...group(data),
    seed,
    rules,
    wave,
    finalWave,
    partial,
    elapsed,
    endless,
    receipt: receipt(data.receipt),
    version: oneOf(data.version, ['2.11.0', '2.11.1']),
    won,
    first,
    high: bool(data.high),
    campaignScore,
    recent,
    ...counts(data, [
      'score',
      'cleared',
      'kills',
      'damage',
      'peak',
      'bosses',
      'elites',
      'dodges',
      'reflected',
    ]),
    lastHit:
      lastHit === null
        ? null
        : {
            source: oneOf(lastHit?.source, [...CATALOG.enemies, 'star', 'fissure']),
            attack: oneOf(lastHit?.attack, ['charge', 'circle', 'arrow', 'contact', 'poison']),
          },
    reactions: counts(data.reactions, kinds),
    mods: validateRanks(data.mods, 'hero'),
    mythics: counts(data.mythics, mythics),
    routes: [...path],
    evolution,
    awakened,
  }
}

export function validateProfile(raw) {
  check(object(raw).schema === 1)
  const feats = unique(raw.feats, Object.keys(FEATS))
  const looks = {}
  for (const id of unique(Object.keys(object(raw.looks)), Object.keys(FEATS))) {
    looks[id] = bool(raw.looks[id])
    check(!looks[id] || feats.includes(id))
  }
  check(Object.keys(looks).length === Object.keys(FEATS).length)
  const discoveries = {}
  for (const [kind, ids] of Object.entries(CATALOG))
    discoveries[kind] = unique(raw.discoveries?.[kind], ids)
  check(discoveries.bosses.every((id) => discoveries.enemies.includes(id)))
  const reactions = count(raw.reactions)
  check(!feats.includes('prismatic') || reactions >= 500)
  const records = {}
  check(Object.keys(object(raw.records)).length <= 48)
  for (const [key, data] of Object.entries(raw.records)) {
    const record = split(object(data))
    check(key === recordKey(record.difficulty, record.pacts))
    records[key] = record
  }
  const legacy = {}
  for (const [id, record] of Object.entries(object(raw.legacy)))
    legacy[oneOf(id, modes)] = counts(object(record), ['score', 'wins', 'wave'])
  check(Array.isArray(raw.history) && raw.history.length <= 10)
  const history = raw.history.map(attempt)
  check(new Set(history.map((row) => row.receipt)).size === history.length)
  const active =
    raw.active === null
      ? null
      : {
          receipt: receipt(raw.active?.receipt),
          reactions: count(raw.active?.reactions, reactions),
        }
  return { schema: 1, feats, looks, discoveries, reactions, records, legacy, history, active }
}
