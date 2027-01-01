// The journal is cosmetic and historical only. No Campaign constructor reads it.
import { modRanks, activeMods } from './modifiers.js'
import { PACTS } from './pacts.js'
import { FEATS, CATALOG, recordKey } from './profileCatalog.js'
import { creditVictory } from './victory.js'
import { validateProfile } from './profileSave.js'

export { FEATS, CATALOG, recordKey, nextFeat } from './profileCatalog.js'
const allPacts = Object.keys(PACTS)

export function loadProfile(raw, progress = {}, records = {}) {
  if (raw) {
    try {
      return validateProfile(raw)
    } catch {
      // A damaged local journal must not prevent either checkpoint opening.
      // Import uses strict validation before replacing any local data.
    }
  }
  const crown = Object.values(progress).some((entry) => entry?.ascended || entry?.campaign)
  const legacy = {}
  for (const difficulty of ['relaxed', 'normal', 'hard']) {
    if (!records[difficulty]) continue
    const { score = 0, wins = 0, wave = 0 } = records[difficulty]
    legacy[difficulty] = { score, wins, wave }
  }
  return {
    schema: 1,
    feats: crown ? ['crown'] : [],
    looks: Object.fromEntries(Object.keys(FEATS).map((id) => [id, id === 'crown' && crown])),
    discoveries: Object.fromEntries(Object.keys(CATALOG).map((key) => [key, []])),
    reactions: 0,
    records: {},
    legacy,
    history: [],
    active: null,
  }
}

function secured(run) {
  return (
    run.wave === run.finalWave &&
    (run.status === 'won' || (run.status === 'reward' && run.rewards.pending?.kind === 'victory'))
  )
}
function clearedWave(run) {
  return run.wave - Number(run.status !== 'reward' && run.status !== 'won')
}

export function summarize(run, previous = run.result) {
  const { log, seed, difficulty, finalWave, score, wave, elapsed, kills, rewards } = run
  const endless = wave > finalWave
  const last = run.status === 'dead' && run.lastHit
  return {
    receipt: rewards.receipt,
    seed,
    difficulty,
    pacts: [...run.pacts].sort(),
    version: '2.11.1',
    rules: run.rules || 0,
    finalWave,
    wave,
    score,
    campaignScore: endless ? (previous?.campaignScore ?? null) : score,
    cleared: clearedWave(run),
    elapsed,
    kills,
    damage: log.damage,
    peak: log.peak,
    bosses: log.bosses,
    elites: log.elites,
    dodges: log.dodges,
    reflected: log.reflected,
    reactions: { ...log.reactions },
    recent: { damage: log.last(elapsed, 'damage'), kills: log.last(elapsed, 'kills') },
    lastHit: last ? { source: last.source, attack: last.attack } : null,
    mods: modRanks(run.mods),
    mythics: { ...rewards.ranks },
    routes: [...(run.routes ?? [])],
    evolution: run.evolution ?? null,
    awakened: !!run.awakened,
    won: endless || secured(run),
    endless,
    high: previous?.high ?? false,
    first: previous?.first ?? false,
    partial: log.partial || (endless && previous?.campaignScore == null),
  }
}

const total = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0)
function collect(run, profile, previous) {
  const { discoveries, active } = profile
  const { log, rewards } = run
  const add = (kind, ids) => {
    const known = discoveries[kind]
    for (const id of ids) if (!known.includes(id)) known.push(id)
  }
  add('modifiers', activeMods(run.mods))
  add('mythics', rewards.relics)
  add('enemies', log.seen)
  add('bosses', log.defeated)
  add(
    'reactions',
    Object.keys(log.reactions).filter((id) => log.reactions[id] > 0),
  )

  // Element counters reset every wave. This watermark compares the totals
  // for the same receipt. A second terminal callback can use its history row.
  const receipt = rewards.receipt
  const paid = receipt === active?.receipt ? active.reactions : total(previous?.reactions ?? {})
  const reactions = Math.max(paid, total(log.reactions))
  profile.reactions = Math.min(Number.MAX_SAFE_INTEGER, profile.reactions + (reactions - paid))
  profile.active = ['won', 'dead'].includes(run.status) ? null : { receipt, reactions }
}

function splitRecord(profile, run) {
  const { difficulty, pacts, rules } = run
  if (rules !== 211) return (profile.legacy[difficulty] ??= { score: 0, wins: 0, wave: 0 })
  const key = recordKey(difficulty, pacts)
  return (profile.records[key] ??= {
    difficulty,
    pacts: [...pacts].sort(),
    score: 0,
    wins: 0,
    cleared: 0,
    endlessWave: 0,
    landmark: 0,
    endlessScore: 0,
  })
}

function settle(run, profile, progress, records, previous) {
  const { difficulty, score, wave, rules } = run
  const endless = wave > run.finalWave
  if (endless && rules === 211) {
    const best = splitRecord(profile, run)
    best.endlessWave = Math.max(best.endlessWave, wave)
    const cleared = clearedWave(run)
    if (cleared >= 20) best.landmark = Math.max(best.landmark, cleared - (cleared % 5))
  }
  if (!secured(run) && run.status !== 'dead') return null
  if (previous && (!endless || previous.endless)) return previous

  const row = summarize(run, previous)
  const prior =
    rules === 211 ? profile.records[recordKey(difficulty, run.pacts)] : profile.legacy[difficulty]
  const best = splitRecord(profile, run)
  const aggregate = (records[difficulty] ??= {})
  if (endless && rules === 211) {
    row.high = score > best.endlessScore
    best.endlessScore = Math.max(score, best.endlessScore)
  } else {
    row.high = !prior || score > best.score
    best.score = Math.max(score, best.score)
    if (rules === 211) best.cleared = Math.max(row.cleared, best.cleared)
    else best.wave = Math.max(wave, best.wave)
  }
  if (!endless && row.won) {
    if (aggregate.lastVictory !== row.receipt)
      best.wins = Math.min(Number.MAX_SAFE_INTEGER, best.wins + 1)
    // The checkpoint transaction journals the old aggregate and both halves of a
    // victory together. creditVictory also repairs half-paid older wins.
    row.first = creditVictory(run, progress, records) && !profile.feats.includes('crown')
  } else {
    aggregate.wave = Math.max(wave, aggregate.wave || 0)
    aggregate.score = Math.max(score, aggregate.score || 0)
  }
  profile.history = [row, ...profile.history.filter((item) => item.receipt !== row.receipt)].slice(
    0,
    10,
  )
  return row
}

export function updateProfile(run, profile, progress, records) {
  if (!run?.campaign || run.practice || run.historyPractice || run.sandbox)
    return { row: null, unlocked: [] }
  const previous = profile.history.find((row) => row.receipt === run.rewards.receipt)
  collect(run, profile, previous)
  const row = settle(run, profile, progress, records, previous)
  if (row) run.result = row
  const unlocked = []
  function earn(id, achieved) {
    if (!achieved || profile.feats.includes(id)) return
    profile.feats.push(id)
    unlocked.push(id)
    if (id === 'crown') profile.looks.crown = true
  }
  earn('bronze', run.log.bounty || run.rewards.bounties > 0)
  earn('crown', secured(run))
  earn('golden', run.log.flawless)
  earn('prismatic', profile.reactions >= 500)
  earn('eclipse', secured(run) && allPacts.every((id) => run.pacts.includes(id)))
  earn('celestial', run.wave > run.finalWave && clearedWave(run) >= 30)
  return { row, unlocked }
}
