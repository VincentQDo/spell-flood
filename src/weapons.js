// Preserve the stable save and art identifiers. The importer alone knows
// about retired weapons. No request for an old loadout can switch the rod.
const rod = Object.freeze({
  id: 'astrolabe',
  hero: 'hero',
  name: 'Moonwell Rod',
  color: '#c59aff',
  art: 'recall',
  description: 'Send a balanced volley straight at the nearest foe.',
  surge: 'Every fourth rod cast drops a star on the target.',
  power: 20,
  interval: 1,
  size: 1,
  speed: 1,
  spread: 1,
})
const rack = Object.freeze([rod])
export const WEAPONS = Object.freeze({ astrolabe: rod })
export const weaponsFor = () => rack
export const weaponFor = () => rod
export const weaponInterval = () => rod.interval

// Calculate aim before trying to reserve a fan. Until the cast succeeds,
// this plan has no side effects, including advancing the four-cast counter.
export function planWeapon(run, target, speed) {
  const x = target.x - run.player.x
  const y = target.y - run.player.y
  const distance2 = x * x + y * y
  // Solve |offset + velocity*t| = speed*t. A distance/speed estimate
  // misses crossing targets, especially when Orin aims along a diagonal.
  const delta = speed ** 2 - target.vx ** 2 - target.vy ** 2
  const dot = x * target.vx + y * target.vy
  const travel =
    delta > 0
      ? Math.min(
          (970 * run.spellReach) / speed,
          (dot + Math.sqrt(dot * dot + delta * distance2)) / delta,
        )
      : Math.min(0.48, Math.sqrt(distance2) / speed)
  const angle = Math.atan2(y + target.vy * travel, x + target.vx * travel)
  return { cast: run.weaponCasts + 1, target, angle, facing: Math.atan2(y, x) }
}

export function awakenedStar(run, attack) {
  const { cast, target } = attack
  if (!run.awakened || cast % 4) return
  const r = 87 * run.spellReach
  run.emit('lightning', target, { color: rod.color, r })
  // Secondary explosions can query the grid again. Keep the star's
  // broad-phase results separate from those nested hit buffers.
  for (const e of run.targets(target.x, target.y, r, (run.weaponTargets ??= []))) {
    if (e.hp > 0 && (e.x - target.x) ** 2 + (e.y - target.y) ** 2 <= (r + e.r) ** 2)
      run.damage(e, 29, rod.color)
  }
}
