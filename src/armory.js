import { isEvolution } from './evolutionCatalog.js'
import { sideSpells } from './sideSpells.js'
import { validPacts } from './pacts.js'

// Earlier saves can have an already-awakened rod. A new campaign always starts at tier 0.
export const awakeningLevel = 10
export const rod = Object.freeze({
  weapon: 'astrolabe',
  sideSpells: Object.freeze(['gate', 'comet']),
})

const object = (data) => data && typeof data === 'object' && !Array.isArray(data)

export function emptyArmory() {
  return { heroes: {}, pacts: [], temper: {} }
}
export function validateArmory(data) {
  if (!object(data) || !object(data.heroes) || !validPacts(data.pacts) || !object(data.temper))
    throw Error('Invalid armory')
  if (Object.keys(data.heroes).length || Object.keys(data.temper).length)
    throw Error('Retired equipment in current profile')
  return { ...emptyArmory(), pacts: [...data.pacts] }
}

export function equip(run, gear) {
  if (run.weapon !== rod.weapon) run.weaponCasts = 0
  run.weapon = rod.weapon
  run.temper = 0
  if (run.sandbox) {
    run.awakened = gear?.awakened ?? true
    run.evolution = run.awakened && isEvolution(gear?.evolution) ? gear.evolution : null
  } else {
    run.evolution ??= null
    run.awakened = run.rules === 211 ? !!run.evolution : run.level >= awakeningLevel
  }
  run.evolutionPending ??= false
  const ids = rod.sideSpells
  run.sideTimers = ids.map((id, slot) => {
    const previous = run.sideSpells?.indexOf(id) ?? -1
    return previous >= 0 ? run.sideTimers[previous] : 1 + slot * 1.5
  })
  run.sideSpells = [...ids]
}
export function gearSnapshot(run) {
  if (!run.sideSpells) return undefined
  return {
    weapon: run.weapon,
    casts: run.weaponCasts,
    temper: run.temper,
    awakened: run.awakened,
    ...((run.rules === 211 || run.sandbox) && {
      evolution: run.evolution ?? null,
      evolutionPending: !!run.evolutionPending,
    }),
    spells: [...run.sideSpells],
    timers: [...run.sideTimers],
  }
}
// Unmarked Campaign checkpoints retain the old automatic star. A 2.11
// checkpoint must describe exactly one of the states before, during and
// after level 10. Sandbox can also select the original star at any level.
function validEvolution(run, saved, offer) {
  const { evolution, evolutionPending, awakened } = saved
  if (run.sandbox) {
    return (
      (evolutionPending === undefined || evolutionPending === false) &&
      (evolution === undefined || evolution === null || (awakened && isEvolution(evolution)))
    )
  }
  if (run.rules !== 211) return evolution === undefined && evolutionPending === undefined
  const picking = run.level === awakeningLevel && offer?.kind === 'level'
  if (run.level < awakeningLevel || picking)
    return evolution === null && evolutionPending === false && !awakened
  if (evolutionPending === true)
    return run.level === awakeningLevel && evolution === null && !awakened && !offer
  return evolutionPending === false && awakened && isEvolution(evolution)
}

export function loadGear(run, saved, offer = null) {
  // Versions through 2.1.3 had a hero, but no weapon choice or side spells.
  if (saved === undefined && run.rules !== 211) {
    if (run.campaign || (run.sandbox && run.world)) equip(run)
    return
  }
  if (
    !object(saved) ||
    !validEvolution(run, saved, offer) ||
    saved.weapon !== rod.weapon ||
    saved.temper !== 0 ||
    !Number.isSafeInteger(saved.casts) ||
    saved.casts < 0 ||
    typeof saved.awakened !== 'boolean' ||
    !Array.isArray(saved.spells) ||
    saved.spells.length !== 2 ||
    !saved.spells.every((id, i) => rod.sideSpells[i] === id) ||
    !Array.isArray(saved.timers) ||
    saved.timers.length !== 2 ||
    !saved.timers.every(
      (v, i) => Number.isFinite(v) && v >= 0 && v <= sideSpells[saved.spells[i]].cooldown,
    )
  )
    throw Error('Invalid weapon checkpoint')
  run.evolution = saved.evolution ?? null
  run.evolutionPending = saved.evolutionPending ?? false
  equip(run, saved)
  // An older profile could have earned the awakening early. Keep it only
  // in this checkpoint, without carrying a temper tier to the next attempt.
  if (run.campaign && saved.awakened) run.awakened = true
  run.sideTimers = [...saved.timers]
  run.weaponCasts = saved.casts
}
