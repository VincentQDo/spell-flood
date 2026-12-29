import { projectView } from './viewport.js'

// Fixed-step geometry is independent of render rate. At maximum dash speed
// the follow spring trails by <= 1140 / 13 units. Reserve a further dash
// frame, interpolation and recoil, plus space for each sprite and badge.
const FOLLOW = 192
export const margin = (type) =>
  FOLLOW + (type === 'king' || type === 'knight' ? 152 : type === 'brute' ? 110 : 84)

export function encounterView(run) {
  const p = run.player
  return projectView(run.world, run.frame, run.zoomIndex, p.x, p.y, (run.entryView ??= {}))
}

export function outside(v, x, y, pad) {
  return x < v.x - pad || x > v.x + v.w + pad || y < v.y - pad || y > v.y + v.h + pad
}

// Intersect the hero's ray with the padded frame. A blocked side reflects
// into the world, with a deterministic angular sweep for narrow corners.
export function entrance(run, heading, type, extra = 0) {
  const v = encounterView(run)
  const p = run.player
  const b = run.bounds
  const pad = margin(type) + extra + 2
  const lead = p.moving ? 140 : 0
  const x = p.x + p.dx * lead
  const y = p.y + p.dy * lead
  let dx = Math.cos(heading)
  let dy = Math.sin(heading)
  for (let i = 0; i < 19; i++) {
    const tx = dx === 0 ? Infinity : ((dx > 0 ? v.x + v.w + pad : v.x - pad) - x) / dx
    const ty = dy === 0 ? Infinity : ((dy > 0 ? v.y + v.h + pad : v.y - pad) - y) / dy
    const t = Math.max(320, Math.min(tx, ty))
    const ax = x + dx * t
    const ay = y + dy * t
    const badX = ax < b.ex + extra || ax > b.ex2 - extra
    const badY = ay < b.ey + extra || ay > b.ey2 - extra
    if (!badX && !badY && (ax - p.x) ** 2 + (ay - p.y) ** 2 > 300 ** 2)
      return { x: ax, y: ay, type }
    if (i < 2) {
      if (badX) dx = -dx
      if (badY) dy = -dy
    } else {
      const a = ((i - 2) * Math.PI) / 8
      dx = Math.cos(a)
      dy = Math.sin(a)
    }
  }
  return null
}

// Sandbox samples only the usable strips, weighted by edge length. Build
// this once per director tick, then reuse it across the whole refill.
export function strips(v, b, pad) {
  const edges = []
  let length = 0
  function add(fixed, depth, vertical, sign) {
    if (depth < 1) return
    const from = vertical ? Math.max(b.ey, v.y) : Math.max(b.ex, v.x)
    const end = vertical ? Math.min(b.ey2, v.y + v.h) : Math.min(b.ex2, v.x + v.w)
    length += end - from
    edges.push({ fixed, depth: Math.min(depth, 530), from, end, vertical, sign, length })
  }
  add(v.x - pad, v.x - pad - b.ex, true, -1)
  add(v.x + v.w + pad, b.ex2 - v.x - v.w - pad, true, 1)
  add(v.y - pad, v.y - pad - b.ey, false, -1)
  add(v.y + v.h + pad, b.ey2 - v.y - v.h - pad, false, 1)
  return { edges, length }
}

export function approach(run, e, v, dt) {
  const p = run.player
  const dx = p.x - e.x
  const dy = p.y - e.y
  const d = Math.sqrt(dx * dx + dy * dy) || 1
  const boss = e.type === 'king' || e.type === 'knight'
  // Intersect the segment to the hero with the view. Receding cameras
  // cannot postpone an arrival indefinitely or restart its timer.
  const fx = dx > 0 ? (v.x - e.x) / dx : dx < 0 ? (v.x + v.w - e.x) / dx : 0
  const fy = dy > 0 ? (v.y - e.y) / dy : dy < 0 ? (v.y + v.h - e.y) / dy : 0
  const remaining = Math.max(0, fx, fy)
  // The 2K director can replace hundreds per tick. Stagger its hidden
  // crossing over two or three ticks so the reserve does not saturate.
  // Always stop on the edge before normal pursuit and contact grace.
  const eta = boss || e.escort ? 0.55 : run.legion ? 0.026 + 0.022 * ((e.id % 7) / 6) : 0.36
  const fraction = Math.min(remaining, (remaining * dt) / Math.max(dt, eta - e.age + dt))
  e.x += dx * fraction
  e.y += dy * fraction
  e.dx = dx / d
  e.dy = dy / d
  if (fraction >= remaining) {
    e.approaching = false
    e.age = 0
    e.vx = e.vy = 0
  }
}
