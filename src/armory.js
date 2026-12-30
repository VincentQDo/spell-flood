import { weaponFor, WEAPONS } from './weapons.js'
import { defaultSpells, validSpells, sideSpells } from './sideSpells.js'
import { validPacts } from './pacts.js'

// Each weapon has its own best clear. Replaying a checkpoint cannot farm
// rewards. Temper only changes the level threshold on the next campaign.
export const awakeningLevels = [10, 8, 6, 4]
export const trials = [
  { wave: 3, pacts: 0 },
  { wave: 6, pacts: 1 },
  { wave: 9, pacts: 2 },
]
export function temperEarned(run) {
  if (!run.campaign || !['reward', 'won'].includes(run.status)) return 0
  return trials.filter(({ wave, pacts }) => run.wave >= wave && run.pacts.length >= pacts).length
}
export function recordTemper(armory, run) {
  const tier = temperEarned(run)
  if (tier <= (armory.temper[run.weapon] || 0)) return false
  armory.temper[run.weapon] = tier
  return true
}

const validTier = (n) => Number.isInteger(n) && n >= 0 && n < awakeningLevels.length
const validWeapon = (hero, id) =>
  typeof id === 'string' && Object.hasOwn(WEAPONS, id) && WEAPONS[id].hero === hero
const object = (data) => data && typeof data === 'object' && !Array.isArray(data)

export function emptyArmory() {
  return { heroes: {}, pacts: [], temper: {} }
}
export function validateArmory(data) {
  if (!object(data) || !object(data.heroes) || !validPacts(data.pacts) || !object(data.temper))
    throw Error('Invalid armory')
  const armory = emptyArmory()
  for (const [hero, entry] of Object.entries(data.heroes)) {
    if (!object(entry) || !validWeapon(hero, entry.weapon) || !validSpells(entry.sideSpells))
      throw Error('Invalid hero equipment')
    armory.heroes[hero] = { weapon: entry.weapon, sideSpells: [...entry.sideSpells] }
  }
  for (const [weapon, tier] of Object.entries(data.temper)) {
    if (!Object.hasOwn(WEAPONS, weapon) || !validTier(tier)) throw Error('Invalid weapon temper')
    armory.temper[weapon] = tier
  }
  armory.pacts = [...data.pacts]
  return armory
}
export function selectedGear(armory, hero) {
  const saved = armory.heroes[hero]
  return {
    weapon: weaponFor(hero, saved?.weapon).id,
    sideSpells: [...(saved?.sideSpells ?? defaultSpells[hero])],
  }
}

// Equipping in the Sandbox preserves timers of spells already in use.
// A fresh spell must wind up before its first cast.
export function equip(run, gear, tier = 0) {
  const weapon = weaponFor(run.hero, gear?.weapon).id
  if (run.weapon !== weapon) {
    run.weaponCasts = 0
    const flow = run.craftState
    if (flow) {
      flow.echoes = flow.echoes.filter((echo) => !echo.melee)
      flow.trails.length = 0
      for (const key of ['momentum', 'dashCharge', 'guard', 'rush']) delete flow[key]
    }
  }
  run.weapon = weapon
  run.temper = tier
  run.awakened = run.sandbox ? (gear?.awakened ?? true) : run.level >= awakeningLevels[tier]
  const ids = gear?.sideSpells || defaultSpells[run.hero]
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
    spells: [...run.sideSpells],
    timers: [...run.sideTimers],
  }
}
export function loadGear(run, saved) {
  // Versions through 2.1.3 had a hero, but no weapon choice or side spells.
  if (saved === undefined) {
    if (run.campaign || (run.sandbox && run.world)) equip(run)
    return
  }
  if (
    !object(saved) ||
    !validWeapon(run.hero, saved.weapon) ||
    !validTier(saved.temper) ||
    !Number.isSafeInteger(saved.casts) ||
    saved.casts < 0 ||
    typeof saved.awakened !== 'boolean' ||
    !validSpells(saved.spells) ||
    !Array.isArray(saved.timers) ||
    saved.timers.length !== 2 ||
    !saved.timers.every(
      (v, i) => Number.isFinite(v) && v >= 0 && v <= sideSpells[saved.spells[i]].cooldown,
    )
  )
    throw Error('Invalid weapon checkpoint')
  equip(
    run,
    { weapon: saved.weapon, sideSpells: saved.spells, awakened: saved.awakened },
    saved.temper,
  )
  run.sideTimers = [...saved.timers]
  run.weaponCasts = saved.casts
}
