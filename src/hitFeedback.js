// The renderer and mixer choose independently from the same event stream.
// Neither decision depends on audio availability or a particle budget.
export function isStrongHit(e) {
  return !!(e.reflected || e.critical || e.boosted || e.damage >= 55)
}

export function hitPriority(e, view, player) {
  const hw = view ? view.w / 2 : 640
  const hh = view ? view.h / 2 : 360
  const x = view ? view.x + hw : (player?.x ?? hw)
  const y = view ? view.y + hh : (player?.y ?? hh)
  const dx = (e.x - x) / hw
  const dy = (e.y - y) / hh
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return -Infinity

  // Cap raw damage so a huge passive tick can't outrank a direct parry.
  // Position and damage break ties within a class of contacts.
  return (
    (e.reflected ? 512 : 0) +
    (e.critical ? 96 : 0) +
    (e.boosted ? 64 : 0) +
    (e.lethal ? 48 : 0) +
    (e.impactRune ? 32 : 0) +
    Math.min(21, (e.damage ?? 0) * 0.25) -
    5 * (dx * dx + dy * dy)
  )
}
