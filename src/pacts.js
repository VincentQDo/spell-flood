import { entrance } from './arrivals.js'

// Pacts are optional rules for a single campaign, fixed at the start of a run.
// Bonuses are percentage points added together before any rounding.
export const pactHealth = 35
export const pactSpeed = 6
export const PACTS = {
  crosswind: {
    name: 'Crosswind',
    description: 'Two Swift Duskwings flank each Ironhorn. Leave a gap to dash through.',
    bonus: 10,
  },
  retinue: {
    name: 'Royal Guard',
    description: 'Shield crabs escort bosses and the first Ironhorn each wave. Slow the crabs.',
    bonus: 10,
  },
  iron: {
    name: 'Cold Iron',
    description: 'Ironhorns and Hollow bows resist 40% of damage until slowed or chilled.',
    bonus: 15,
  },
  drought: {
    name: 'Drought',
    description: 'No healing between waves. Collect hearts or visit Sunpetal Vale.',
    bonus: 15,
  },
}

const pactCount = Object.keys(PACTS).length
export function validPacts(ids) {
  if (!Array.isArray(ids) || ids.length > pactCount) return false
  for (const [i, id] of ids.entries()) {
    if (typeof id !== 'string' || !Object.hasOwn(PACTS, id) || ids.indexOf(id) !== i) return false
  }
  return true
}

export function pactBonus(ids = []) {
  if (!validPacts(ids)) return 0
  return ids.reduce((sum, id) => sum + PACTS[id].bonus, 0)
}

// Scale each enemy once at birth. Restored enemies already carry their final
// stats, so a resume never strengthens a living enemy or refills its life.
export function strengthenEnemy(ids, enemy) {
  const health = Math.round((enemy.maxHp * (100 + pactHealth * ids.length)) / 100)
  enemy.maxHp = enemy.hp = Math.min(95000, health)
  enemy.speed *= 1 + (pactSpeed * ids.length) / 100
  if ((enemy.type === 'brute' || enemy.type === 'archer') && ids.includes('iron'))
    enemy.elite = 'iron'
}

// Only scheduled leaders get escorts. Extra spawns never change the wave
// cursor or consume random numbers, and guards cannot summon more guards.
export function guarded(run, entry) {
  if (!run.pacts.includes('retinue')) return false
  return (
    entry.type === 'king' ||
    entry.type === 'knight' ||
    (entry.type === 'brute' && entry === run.schedule.find((item) => item.type === 'brute'))
  )
}

export function escortPoints(run, entry, leader, heading, guards) {
  const group = []
  if (entry.type === 'brute' && run.pacts.includes('crosswind')) {
    for (const offset of [-2.25, 2.25]) {
      const point = entrance(run, heading + offset, 'bat')
      if (!point) return null
      group.push({ ...point, swift: true })
    }
  }
  if (guards) {
    // The leader's padded entrance reserves a full 90-unit circle. Both
    // guards fit offscreen in formation, even after a lane reflection.
    const toward = Math.atan2(run.player.y - leader.y, run.player.x - leader.x)
    for (const offset of [-0.7, 0.7]) {
      const x = leader.x + 90 * Math.cos(toward + offset)
      const y = leader.y + 90 * Math.sin(toward + offset)
      group.push({ type: 'warder', x, y })
    }
  }
  return group
}

// Keep hundredths so e.g. ten one-XP kills at +10% award exactly one bonus
// XP. Only the bonus is immediate. Base gems still need to be collected.
export function rewardPacts(run, points, xp) {
  if (!run.pacts.length) return
  const percent = pactBonus(run.pacts)
  const carry = run.pactRemainders
  carry.score += points * percent
  carry.xp += xp * percent
  run.score += Math.floor(carry.score / 100)
  run.xp += Math.floor(carry.xp / 100)
  carry.score %= 100
  carry.xp %= 100
}

export function savePacts(run) {
  if (!run.pacts.length) return {}
  return { pacts: [...run.pacts], pactRemainders: { ...run.pactRemainders } }
}

export function restorePacts(run, data) {
  if (data.pacts === undefined && data.pactRemainders === undefined) return
  const { pacts, pactRemainders } = data
  const fraction = (n) => Number.isInteger(n) && n >= 0 && n < 100
  if (!validPacts(pacts) || !fraction(pactRemainders?.score) || !fraction(pactRemainders?.xp))
    throw Error('Invalid campaign pacts')
  run.pacts = [...pacts]
  run.pactRemainders = { score: pactRemainders.score, xp: pactRemainders.xp }
}
