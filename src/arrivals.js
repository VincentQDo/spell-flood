import { drawMargin } from './bodyScale.js'
import { projectView } from './viewport.js'

// Fixed-step geometry is independent of render rate. At maximum dash speed
// the follow spring trails by <= 1140 / 13 units. Reserve a further dash
// frame, interpolation and recoil, plus space for each sprite and badge.
const FOLLOW = 192
export const margin = (type) => FOLLOW + drawMargin(type)

export function encounterView(run) {
  const p = run.player
  return projectView(run.world, run.frame, p.x, p.y, (run.entryView ??= {}))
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

// Hidden enemies walk exactly as far as visible ones. Turning back can
// reveal a trailing pack. Moving away never pulls it toward the camera.
export function approach(run, e, v, dt) {
  const dx = run.player.x - e.x
  const dy = run.player.y - e.y
  const d = Math.sqrt(dx * dx + dy * dy) || 1
  e.dx = dx / d
  e.dy = dy / d
  const step = Math.min(d, e.speed * dt)
  e.x += step * e.dx
  e.y += step * e.dy
  if (!outside(v, e.x, e.y, 0)) {
    e.approaching = false
    e.age = 0
    e.vx = e.dx * e.speed
    e.vy = e.dy * e.speed
  }
}
