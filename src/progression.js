import { weaponInterval } from './weapons.js'
import { applyLens, settleRewards } from './rewards.js'
import { equip, awakeningLevels, gearSnapshot, loadGear } from './armory.js'
import {
  MODS,
  modIds,
  allIds,
  rankIds,
  modRanks,
  starterRanks,
  validateRanks,
} from './modifiers.js'

const byTier = (ids) =>
  Object.fromEntries(
    ['normal', 'rare', 'unique'].map((tier) => [
      tier,
      ids.filter((id) => MODS[id].rarity === tier),
    ]),
  )
const shared = byTier(modIds)
const melee = byTier(allIds)
const poolFor = (ranks) => (rankIds(ranks) === allIds ? melee : shared)
const complete = (ranks) => rankIds(ranks).every((id) => ranks[id] === MODS[id].max)
export const xpCost = (level) => 14 + 4 * Math.min(20, level)

// Only the first card can roll above Normal while enough Normal choices remain.
export const levelBands = [
  [1, 10, 90, 9, 1],
  [11, 25, 86, 12, 2],
  [26, 50, 81, 16, 3],
  [51, 75, 75, 20, 5],
  [76, Infinity, 70, 23, 7],
]
export const odds = (level) => levelBands.find(([, end]) => level <= end).slice(2)
export function milestone(level) {
  if (level % 100 === 0) return { kind: 'all', label: 'All Uniques' }
  if (level % 50 === 0) return { kind: 'choose', label: 'Pick any Unique' }
  if (level % 10 === 0) return { tier: 'unique', label: 'Unique' }
  if (level % 5 === 0) return { tier: 'rare', label: 'Rare' }
}
export function nextMilestone(level, ranks) {
  const next = level + 5 - (level % 5)
  const bonus = milestone(next)
  const available = (tier) => poolFor(ranks)[tier].some((id) => ranks[id] < MODS[id].max)
  let label = bonus.label
  if (!available(bonus.tier ?? 'unique'))
    label = available('rare') ? 'Rare' : available('normal') ? 'Normal' : 'Unique'
  return 'Lv ' + next + ' · ' + label
}

// Only the surge fades. The chosen ability is permanent. A second Unique
// refreshes the clock without multiplying the bonus from the first.
export const SURGE_PEAK = 50
export const SURGE_DECAY = 10
export function surgePercent(run) {
  if (!run.surgeWave) return 0
  const age = Math.max(0, run.wave - run.surgeWave)
  return Math.max(0, SURGE_PEAK - age * SURGE_DECAY)
}

function randomStream(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

// Opening or rerolling cards never consumes the wave or drop random streams.
export function deal(ranks, level, random = Math.random, chest = false, previous = []) {
  const pool = {}
  for (const [tier, list] of Object.entries(poolFor(ranks)))
    pool[tier] = list.filter((id) => ranks[id] < MODS[id].max)
  const bonus = chest ? { tier: 'rare' } : milestone(level)
  if (bonus?.kind && pool.unique.length) return { kind: bonus.kind, choices: pool.unique }
  const choices = []
  const [normal, rare] = odds(level)
  const roll = random() * 100
  const rolled = roll < normal ? 'normal' : roll < normal + rare ? 'rare' : 'unique'
  const featured = bonus ? (bonus.tier ?? 'unique') : rolled
  for (let slot = 0; slot < 3; slot++) {
    // Keep the tiers on a reroll, including offers saved by earlier versions.
    const tier = MODS[previous[slot]]?.rarity ?? (slot === 0 ? featured : 'normal')
    const name = [tier, 'rare', 'normal', 'unique'].find((t) => pool[t].length)
    if (!name) break
    const options = pool[name]
    const fresh = options.filter((id) => !previous.includes(id))
    const list = fresh.length ? fresh : options
    const id = list[Math.floor(random() * list.length)]
    choices.push(id)
    options.splice(options.indexOf(id), 1)
  }
  return choices.length ? { kind: chest ? 'chest' : 'level', choices } : null
}
function draw(run, chest, previous) {
  const seed = run.seed ^ Math.imul(run.level, 0x9e3779b9) ^ Math.imul(run.deals++, 0x85ebca6b)
  return deal(run.mods, run.level, randomStream(seed), chest, previous)
}
export function canReroll(ranks, kind, choices) {
  if (!['level', 'chest'].includes(kind)) return false
  return rankIds(ranks).some(
    (id) =>
      !choices.includes(id) &&
      ranks[id] < MODS[id].max &&
      choices.some((key) => MODS[key].rarity === MODS[id].rarity),
  )
}
export function reroll(run) {
  if (!run.rerolls || !run.offer || !canReroll(run.mods, run.offer.kind, run.offer.choices))
    return false
  run.rerolls--
  run.offer = draw(run, run.offer.kind === 'chest', run.offer.choices)
  return true
}
export function advance(run) {
  if (run.offer) return run.offer
  while (run.chests || run.xp >= xpCost(run.level)) {
    const chest = run.chests > 0
    if (chest) run.chests--
    else {
      run.xp -= xpCost(run.level)
      run.level++
      if (run.campaign && run.level >= awakeningLevels[run.temper]) run.awakened = true
    }
    if (!run.complete) {
      run.offer = draw(run, chest)
      applyLens(run, run.offer)
      if (run.offer) return run.offer
      run.complete = true
    }
  }
  settleRewards(run)
  return null
}
export function learn(run, id) {
  const offer = run.offer
  if (!offer || !(offer.kind === 'all' ? id === 'all' : offer.choices.includes(id))) return false
  const ranks = { ...run.mods }
  for (const key of id === 'all' ? offer.choices : [id]) ranks[key]++
  if (run.campaign && (id === 'all' || MODS[id].rarity === 'unique')) {
    // A chest or late gem claimed on the reward screen starts next wave.
    run.surgeWave = run.wave + (run.status === 'reward' ? 1 : 0)
  }
  setModifiers(run, ranks)
  run.offer = null
  run.complete = complete(run.mods)
  advance(run)
  return true
}

export function setModifiers(run, ranks) {
  const max = run.player.maxHp
  run.mods = modRanks(ranks, run.hero)
  // Removing a technique via Sandbox must also end its temporary advantage.
  if (run.craftState && run.mods.reach !== undefined) {
    if (!run.mods.bloodlust) delete run.craftState.rush
    if (!run.mods.unstoppable) delete run.craftState.guard
  }
  run.updateStats()
  const p = run.player
  p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - max))
  p.cooldown = Math.min(p.cooldown, p.dashCD)
  run.castInterval = run.castCD * weaponInterval(run) * (p.haste ? 0.68 : 1)
  run.cast = Math.min(run.cast, run.castInterval)
}
function drop(e) {
  const boss = ['knight', 'king', 'moth', 'dragon'].includes(e.type)
  if (boss && (!this.rewards || this.rewards.legacy)) this.chests++
  this.gems.push({ x: e.x, y: e.y, value: boss ? 6 : e.points >= 40 ? 2 : 1, age: 0 })
  this.rewardPacts?.(e.points, this.gems.at(-1).value)
}
export function enableProgress(run, ranks = starterRanks(run.runes)) {
  if (run.mods) return
  Object.assign(run, { level: 1, xp: 0, rerolls: 3, chests: 0, deals: 0, offer: null, gems: [] })
  if (!run.sandbox && !run.hunt && !run.practice) run.onDefeat = drop
  if (run.campaign || (run.sandbox && run.world)) equip(run)
  setModifiers(run, ranks)
}
export function collectXP(run, dt) {
  if (!run.onDefeat || run.status === 'dead' || run.status === 'won') return
  let kept = 0
  for (const gem of run.gems) {
    gem.age += dt
    const dx = run.player.x - gem.x,
      dy = run.player.y - gem.y
    const d = Math.hypot(dx, dy)
    const travel = (450 + 390 * gem.age) * dt
    if (d < 22 + travel || run.status === 'reward') run.xp += gem.value
    else {
      if (gem.age >= 0.85 || d < (run.rewards?.treasure === 'compass' ? 400 : 200)) {
        gem.x += (dx * travel) / d
        gem.y += (dy * travel) / d
      }
      run.gems[kept++] = gem
    }
  }
  run.gems.length = kept
  return advance(run)
}

export function saveProgress(run) {
  if (!run.mods) return {}
  const { level, xp, rerolls, chests, deals, offer } = run
  return {
    spellbook: {
      gear: gearSnapshot(run),
      ...(run.surgeWave && { surgeWave: run.surgeWave }),
      level,
      xp,
      rerolls,
      chests,
      deals,
      mods: { ...run.mods },
      offer: offer && {
        kind: offer.kind,
        choices: [...offer.choices],
        ...(offer.legacyPool && { legacyPool: true }),
      },
      gems: run.gems.map((g) => ({ ...g })),
    },
  }
}
export function readProgress(run, book, wave = run.wave, reward = false) {
  if (book === undefined) return
  const check = (ok) => {
    if (!ok) throw Error('Invalid spellbook')
  }
  const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max
  check(
    book &&
      int(book.level, 1e8) &&
      book.level > 0 &&
      int(book.xp, 50000) &&
      int(book.rerolls, 3) &&
      int(book.chests, 128) &&
      int(book.deals, 1e9),
  )
  const { level, xp, rerolls, chests, deals, offer, gems } = book
  const ranks = validateRanks(book.mods, run.hero)
  if (book.surgeWave !== undefined) {
    check(
      run.campaign &&
        int(book.surgeWave, wave + Number(reward)) &&
        book.surgeWave > 0 &&
        poolFor(ranks).unique.some((id) => ranks[id]),
    )
    run.surgeWave = book.surgeWave
  }
  check(Array.isArray(gems) && gems.length <= 512)
  check(!run.sandbox || (!offer && !gems.length && !chests && !xp))
  enableProgress(run, ranks)
  Object.assign(run, { level, xp, rerolls, chests, deals })
  loadGear(run, book.gear)
  run.complete = complete(ranks)
  run.gems = gems.map(({ x, y, value, age }) => {
    check(
      [x, y, age].every(Number.isFinite) &&
        Math.abs(x) < (run.world?.width ?? 5000) &&
        Math.abs(y) < (run.world?.height ?? 5000) &&
        age >= 0 &&
        age < 30 &&
        [1, 2, 6].includes(value),
    )
    return { x, y, value, age }
  })
  if (offer !== null) {
    // A pending 2.6 offer can be smaller than the new melee pool.
    const original =
      poolFor(ranks) === melee && (offer?.legacyPool === true || book.mods.reach === undefined)
    const catalog = original ? modRanks(book.mods, 'hero') : ranks
    const expected = deal(catalog, level, () => 0, offer?.kind === 'chest')
    check(expected && offer?.kind === expected.kind && Array.isArray(offer.choices))
    const { kind, choices } = offer
    check(choices.length === expected.choices.length && new Set(choices).size === choices.length)
    check(
      choices.every(
        (id) => typeof id === 'string' && Object.hasOwn(catalog, id) && catalog[id] < MODS[id].max,
      ),
    )
    if (kind === 'choose' || kind === 'all')
      check(choices.every((id) => MODS[id].rarity === 'unique'))
    run.offer = { kind, choices: [...choices] }
    if (original) run.offer.legacyPool = true
  }
}
