import { MYTHICS, mythicPower } from './mythics.js'
import { boltRadius, castCraft, skillHit } from './spellcraft.js'
import { gateAngle } from './terrain.js'

// Only primary releases call rodMythics. Bonus, reflected and delayed casts
// use castCraft directly, so they can never advance the rod or summon a gate.
function fan(run, id, point, angle, spokes = 1) {
  return castCraft(run, angle, point, spokes, false, undefined, id)
}

export function rodMythics(run, attack) {
  const { rewards: r, bounds, spellReach } = run
  if (!r?.ranks) return
  const { cast, target, facing } = attack
  if (r.ranks.comet && cast % 4 === 0) {
    // The point is fixed at release, not attached to a potentially dead foe.
    const strike = { x: target.x, y: target.y, delay: 0.35 }
    // At maximum Sandbox haste two strikes can be airborne at once.
    if (r.strike && run.sandbox) r.nextStrike = strike
    else r.strike = strike
    run.emit('skillMark', target, {
      hero: 'hero',
      color: MYTHICS.comet.color,
      r: 87 * spellReach,
      duration: strike.delay,
    })
  }
  if (r.ranks.gate && cast % 5 === 0) {
    const distance = 110 * spellReach
    const point = {
      x: Math.max(bounds.ex, Math.min(bounds.ex2, target.x + distance * Math.cos(facing))),
      y: Math.max(bounds.ey, Math.min(bounds.ey2, target.y + distance * Math.sin(facing))),
    }
    // A target with its back to a ruin still gets the return fan. Place
    // the gate and its echo on the reachable face instead of inside the wall.
    const angle = run.world
      ? gateAngle(target, point, facing, boltRadius(run))
      : Math.atan2(target.y - point.y, target.x - point.x)
    if (fan(run, 'gate', point, angle))
      run.emit('gate', point, { rune: 'vortex', angle, color: MYTHICS.gate.color })
  }
}

function ring(run, id, point, radius, limit) {
  const color = MYTHICS[id].color
  const power = mythicPower(id, run.rewards.ranks[id])
  const r = radius * run.spellReach
  const winter = id === 'halo'
  run.emit(winter ? 'burst' : 'lightning', point, { color, r, rune: winter ? 'frost' : 'prism' })
  let remaining = limit
  // A separate result buffer keeps Chain and Blast queries from overwriting
  // the outer list. Per-target work has a fixed ceiling even at 2,000 mobs.
  for (const e of run.targets(point.x, point.y, r, (run.mythicTargets ??= []))) {
    if (e.hp <= 0 || e.approaching || (e.x - point.x) ** 2 + (e.y - point.y) ** 2 > (r + e.r) ** 2)
      continue
    skillHit(run, e, power, color, point, id)
    if (winter) {
      e.slow = Math.max(1.5, e.slow)
      e.chill = Math.max(1.5, e.chill)
    }
    if (!--remaining) break
  }
}

export function tickComet(run, dt) {
  const r = run.rewards
  if (!r?.strike) return
  if (run.player.hp <= 0) {
    r.strike = r.nextStrike = null
    return
  }
  if (r.nextStrike) r.nextStrike.delay -= dt
  const strike = r.strike
  if ((strike.delay -= dt) > 1e-8) return
  r.strike = r.nextStrike ?? null
  if (run.sandbox) r.nextStrike = null
  ring(run, 'comet', strike, 87, 12)
}

// Called after the normal dash window. A mid-dash checkpoint preserves the
// start point and the same short line segment is resolved exactly once.
export function thunderStrike(run) {
  const start = run.rewards.dash
  run.rewards.dash = null
  const dx = run.player.x - start.x
  const dy = run.player.y - start.y
  const length = dx * dx + dy * dy
  const { color } = MYTHICS.path
  const power = mythicPower('path', run.rewards.ranks.path)
  run.emit('arc', start, { tx: run.player.x, ty: run.player.y, color })
  let hits = 0
  const distance = Math.sqrt(length)
  const near = run.targets(start.x, start.y, distance + 40, (run.mythicTargets ??= []))
  for (const e of near) {
    if (e.hp <= 0 || e.approaching) continue
    const x = e.x - start.x
    const y = e.y - start.y
    const t = length ? Math.max(0, Math.min(1, (x * dx + y * dy) / length)) : 0
    if ((x - t * dx) ** 2 + (y - t * dy) ** 2 > 40 ** 2) continue
    skillHit(run, e, power, color, start, 'path')
    e.slow = Math.max(1, e.slow)
    if (++hits === 6) break
  }
}

export function secondLight(run) {
  const p = run.player
  const target = run.weaponTarget()
  const angle = target ? Math.atan2(target.y - p.y, target.x - p.x) : Math.atan2(p.dy, p.dx)
  if (fan(run, 'light', p, angle))
    run.emit('burst', p, { r: 65, color: MYTHICS.light.color, rune: 'prism' })
}

export function winterHalo(run) {
  ring(run, 'halo', run.player, 150, 8)
}

export function crownPulse(run) {
  const p = run.player
  const target = run.weaponTarget()
  const aim = target ? Math.atan2(target.y - p.y, target.x - p.x) : Math.atan2(p.dy, p.dx)
  const angle = aim + Math.PI / 3
  if (fan(run, 'crown', p, angle, 6))
    run.emit('skillPulse', p, {
      hero: 'hero',
      color: MYTHICS.crown.color,
      r: 104 * run.spellReach,
      angle,
      index: 3,
    })
}
