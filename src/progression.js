import { weaponInterval } from './weapons.js'
import { equip, awakeningLevels, gearSnapshot, loadGear } from './armory.js'
import { MODS, modIds, modRanks, starterRanks, validateRanks } from './modifiers.js'

const pools = Object.fromEntries(
  ['normal', 'rare', 'unique'].map((tier) => [
    tier,
    modIds.filter((id) => MODS[id].rarity === tier),
  ]),
)
export const xpCost = (level) => 8 + Math.min(32, level)
export const levelBands = [
  [1, 10, 70, 25, 5],
  [11, 25, 60, 32, 8],
  [26, 50, 50, 40, 10],
  [51, 75, 40, 45, 15],
  [76, Infinity, 30, 50, 20],
]
export const odds = (level) => levelBands.find(([, end]) => level <= end).slice(2)
export function milestone(level) {
  if (level % 100 === 0) return { kind: 'all', label: 'All Uniques' }
  if (level % 50 === 0) return { kind: 'choose', label: 'Pick any Unique' }
  if (level % 20 === 0) return { slots: ['unique', 'unique', 'unique'], label: '3 Uniques' }
  if (level % 10 === 0) return { slots: ['unique', 'rare'], label: 'Unique + Rare' }
  if (level === 5) return { slots: ['rare'], label: 'Rare' }
  if (level % 5 === 0) return { slots: ['rare', 'rare'], label: '2 Rares' }
}
export function nextMilestone(level, ranks) {
  const next = level + 5 - (level % 5)
  const bonus = milestone(next)
  let label = bonus.label
  const available = (tier) => pools[tier].filter((id) => ranks[id] < MODS[id].max).length
  const uniques = available('unique')
  const rares = available('rare')
  if (!uniques && !rares) label = 'Normal'
  else if (!uniques && label.includes('Unique')) label = 'Rare bonus'
  else if (bonus.slots?.[2] === 'unique' && uniques < 3)
    label = uniques === 1 ? 'Unique' : '2 Uniques'
  else if (label.includes('Rare') && !rares) label = label.includes('Unique') ? 'Unique' : 'Normal'
  else if (label === '2 Rares' && rares === 1) label = 'Rare'
  return 'Lv ' + next + ' · ' + label
}

function randomStream(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

// Reserve guaranteed slots before rolling the others. Never consume the wave's
// or monster drops' random stream when opening or rerolling cards.
export function deal(ranks, level, random = Math.random, chest = false, previous = []) {
  const pool = {}
  for (const [tier, list] of Object.entries(pools))
    pool[tier] = list.filter((id) => ranks[id] < MODS[id].max)
  const bonus = chest ? { slots: ['rare'] } : milestone(level)
  if (bonus?.kind && pool.unique.length) return { kind: bonus.kind, choices: pool.unique }
  const choices = []
  const [normal, rare] = odds(level)
  for (let slot = 0; slot < 3; slot++) {
    const roll = random() * 100
    const tier =
      bonus?.slots?.[slot] ??
      (bonus?.kind ? 'rare' : roll < normal ? 'normal' : roll < normal + rare ? 'rare' : 'unique')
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
export function canReroll(ranks, level, kind, choices) {
  if (!['level', 'chest'].includes(kind)) return false
  const pool = modIds.filter((id) => !choices.includes(id) && ranks[id] < MODS[id].max)
  if (!pool.length) return false
  if (kind === 'chest' || level % 20 !== 0) return true
  return (
    pool.some((id) => MODS[id].rarity === 'unique') ||
    (choices.some((id) => MODS[id].rarity !== 'unique') &&
      (pool.some((id) => MODS[id].rarity === 'rare') ||
        choices.some((id) => MODS[id].rarity === 'normal')))
  )
}
export function reroll(run) {
  if (
    !run.rerolls ||
    !run.offer ||
    !canReroll(run.mods, run.level, run.offer.kind, run.offer.choices)
  )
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
      if (run.offer) return run.offer
      run.complete = true
    }
  }
  return null
}
export function learn(run, id) {
  const offer = run.offer
  if (!offer || !(offer.kind === 'all' ? id === 'all' : offer.choices.includes(id))) return false
  const ranks = { ...run.mods }
  for (const key of id === 'all' ? offer.choices : [id]) ranks[key]++
  setModifiers(run, ranks)
  run.offer = null
  run.complete = modIds.every((key) => run.mods[key] === MODS[key].max)
  advance(run)
  return true
}

export function setModifiers(run, ranks) {
  const max = run.player.maxHp
  run.mods = modRanks(ranks)
  run.updateStats()
  const p = run.player
  p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - max))
  p.cooldown = Math.min(p.cooldown, p.dashCD)
  run.castInterval = run.castCD * weaponInterval(run) * (p.haste ? 0.68 : 1)
  run.cast = Math.min(run.cast, run.castInterval)
}
function drop(e) {
  const boss = ['knight', 'king', 'moth', 'dragon'].includes(e.type)
  if (boss) this.chests++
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
      if (gem.age >= 0.85 || d < 200) {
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
      level,
      xp,
      rerolls,
      chests,
      deals,
      mods: { ...run.mods },
      offer: offer && { kind: offer.kind, choices: [...offer.choices] },
      gems: run.gems.map((g) => ({ ...g })),
    },
  }
}
export function readProgress(run, book) {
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
  const ranks = validateRanks(book.mods)
  check(Array.isArray(gems) && gems.length <= 512)
  check(!run.sandbox || (!offer && !gems.length && !chests && !xp))
  enableProgress(run, ranks)
  Object.assign(run, { level, xp, rerolls, chests, deals })
  loadGear(run, book.gear)
  run.complete = modIds.every((key) => ranks[key] === MODS[key].max)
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
    const expected = deal(ranks, level, () => 0, offer?.kind === 'chest')
    check(expected && offer?.kind === expected.kind && Array.isArray(offer.choices))
    const { kind, choices } = offer
    check(choices.length === expected.choices.length && new Set(choices).size === choices.length)
    check(
      choices.every(
        (id) => typeof id === 'string' && Object.hasOwn(MODS, id) && ranks[id] < MODS[id].max,
      ),
    )
    if (kind === 'choose' || kind === 'all')
      check(choices.every((id) => MODS[id].rarity === 'unique'))
    run.offer = { kind, choices: [...choices] }
  }
}
