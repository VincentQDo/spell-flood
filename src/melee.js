// Physical hits resolve on the simulation clock, at the player's current
// position. Both the battle painter and the spell preview use these dimensions.
// Distances are in base arena units before the world's reach multiplier.
const profiles = {
  maul: { shape: 'disk', r: 127, cleave: 6, beat: 2, shove: 18 },
  bulwark: { shape: 'arc', r: 122, cleave: 6, beat: 3, shove: 25 },
  glaive: { shape: 'arc', r: 144, cleave: 7, beat: 2, shove: 11 },
  tonfa: { shape: 'arc', r: 101, cleave: 3, beat: 3, shove: 8 },
  drum: { shape: 'ring', r: 118, cleave: 6, beat: 3, shove: 10 },
  needle: { shape: 'line', r: 166, cleave: 4, beat: 3, shove: 9 },
}

export const isMelee = (id) => Object.hasOwn(profiles, id)

export function meleeShape(run, id, beat) {
  const base = profiles[id]
  const m = run.mods ?? {}
  const heavy = beat % base.beat === 0
  const reach =
    run.spellReach *
    (1 + 0.12 * (m.reach || 0) + 0.08 * (m.magnify || 0) + 0.04 * (m.homing || 0))
  const forks = m.fork ? 2 + m.fork : 1
  const mirror = !!m.mirror
  const rear = heavy && run.awakened && id === 'glaive'
  let r = base.r
  let width = 0
  let span = Math.PI
  switch (id) {
    case 'maul':
      if (heavy) r += run.awakened ? 41 : 18
      // Overlap the feet even on the small beat. A foe at contact is
      // always in reach, including while Valka is retreating.
      width = r * (heavy && run.awakened ? 0.64 : 0.54)
      break
    case 'bulwark':
      if (heavy) r += 18
      span = heavy ? Math.PI : 2.48
      break
    case 'glaive':
      if (heavy) r += 10
      break
    case 'tonfa':
      if (heavy) r += 24
      span = heavy ? 2.92 : 1.98
      break
    case 'drum':
      if (heavy) r += 41
      span = Math.PI * 2
      break
    case 'needle':
      width = 25
      break
  }
  // Even fans straddle the aim point. Keep the tip of the central
  // thrusts close enough together to catch the intended target.
  const spacing = forks === 1 ? 0 : Math.min(id === 'needle' ? 0.25 : 0.4, 2.4 / (forks - 1))
  return {
    shape: base.shape,
    r: r * reach,
    width: width * reach,
    span,
    heavy,
    forks,
    spacing,
    mirror,
    rear,
  }
}

// A single swing shares one impact per victim across overlapping lanes.
// Extra blades add coverage, cleave slots and modest single-target pressure.
// A cap on eligible contacts bounds nested blast and lightning queries in
// densely packed crowds. Damage never depends on the render quality.
export function meleeLimit(id, shape, m) {
  const lanes = shape.forks * (1 + Number(shape.mirror))
  const base = profiles[id].cleave + (shape.heavy ? 2 : 0)
  return Math.min(36, (base + (lanes - 1) * 2) * (m.pierce ? 3 : 1))
}

export function meleePower(id, shape, m) {
  let bonus = 1 + (shape.forks - 1) * 0.08
  if (shape.mirror && (shape.shape === 'ring' || shape.rear)) bonus += 0.15
  if (shape.heavy) {
    if (id === 'maul' || id === 'drum') bonus *= 1.65
    if (id === 'tonfa') bonus *= 1.5
    if (id === 'glaive' || id === 'bulwark') bonus *= 1.2
  }
  return bonus
}

export function meleeShove(run, id, shape) {
  const slam = id === 'maul' && shape.heavy && run.awakened
  return (profiles[id].shove + 14 * (run.mods.heavy || 0) + (slam ? 30 : 0)) * run.spellReach
}

export function meleeInterval(run, interval) {
  const flow = run.craftState?.wave === run.wave ? run.craftState : null
  const speed =
    1 + 0.08 * (run.mods?.velocity || 0) + (flow?.momentum || 0) * 0.05 +
    (flow?.rush > 0 ? 0.18 : 0)
  // Very high Haste in Sandbox must leave room for a distinct contact
  // frame, even with both speed buffs and a temporary haste pickup.
  const floor = run.sandbox ? 0.075 / (run.castCD * (run.player.haste ? 0.68 : 1)) : 0
  return Math.max(interval / speed, floor)
}

export function tickMelee(flow, dt) {
  if (flow.momentum) flow.momentum = Math.max(0, flow.momentum - dt * 0.85)
  if (flow.rush) flow.rush = Math.max(0, flow.rush - dt)
  if (flow.guard) flow.guard = Math.max(0, flow.guard - dt)
  if (flow.dashCharge) flow.dashCharge = Math.max(0, flow.dashCharge - dt)
}

// Express the target in the aim frame, fold mirrored attacks and test
// the closest fan lane. No O(forks × crowd) scan or per-lane allocations.
function intersects(g, dx, dy, radius, distance2, cos, sin) {
  if (distance2 > (g.r + radius) ** 2) return false
  if (g.shape === 'ring' || distance2 <= radius * radius) return true
  let x = dx * cos + dy * sin
  let y = Math.abs(dy * cos - dx * sin)
  if (g.rear || g.mirror) x = Math.abs(x)
  if (g.forks > 1) {
    // The seam between two central disks would otherwise leave a sliver
    // of unreachable ground at the exact tip of an even Maul fan.
    if (
      g.shape === 'disk' &&
      g.forks % 2 === 0 &&
      (x - (g.r - g.width)) ** 2 + y * y <= (g.width + radius) ** 2
    ) return true
    const mid = (g.forks - 1) * 0.5
    const nearest = Math.min(g.forks - 1, Math.round(Math.atan2(y, x) / g.spacing + mid))
    const lane = (nearest - mid) * g.spacing
    const along = x * Math.cos(lane) + y * Math.sin(lane)
    y = Math.abs(y * Math.cos(lane) - x * Math.sin(lane))
    x = along
  }
  if (g.shape === 'line') {
    const ex = x < 0 ? -x : Math.max(0, x - g.r)
    return ex * ex + Math.max(0, y - g.width) ** 2 <= radius ** 2
  }
  if (g.shape === 'disk') return (x - (g.r - g.width)) ** 2 + y * y <= (g.width + radius) ** 2
  // A circle can intersect the edge of a sector even with its center
  // outside. Clamp to the finite spoke before checking the corner.
  const a = g.span * 0.5
  const along = x * Math.cos(a) + y * Math.sin(a)
  const outside = y * Math.cos(a) - x * Math.sin(a)
  if (outside <= 0) return true
  return (along - Math.min(g.r, Math.max(0, along))) ** 2 + outside * outside <= radius ** 2
}

export function meleeContacts(run, g, angle, nearby, hits) {
  const p = run.player
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  hits.length = 0
  for (const e of run.targets(p.x, p.y, g.r, nearby)) {
    if (e.hp <= 0 || e.approaching) continue
    const dx = e.x - p.x
    const dy = e.y - p.y
    const d = dx * dx + dy * dy
    if (intersects(g, dx, dy, e.r, d, cos, sin)) hits.push(e)
  }
  // Stable target order survives a grid rebuild during save/restore.
  hits.sort((a, b) =>
    (a.x - p.x) ** 2 + (a.y - p.y) ** 2 -
    ((b.x - p.x) ** 2 + (b.y - p.y) ** 2) || b.id - a.id,
  )
  return hits
}
