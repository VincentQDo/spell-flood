// scripts/boss-masks.py generates the data from the two live rigs. Motion,
// masking and art share the same cells, including the hand holding a spell.
import strips from './bossMasks.json' with { type: 'json' }
import { bosses, bossPose } from './encounterPoses.js'
import { eliteScale } from './bodyScale.js'
import { clipMeta, frameAt } from './moonwell.js'
import { boltDiameter, horizonRadius } from './weapons.js'
import { wallHit } from './terrain.js'

export const hasBossMask = (e) => e.type === 'knight' || e.type === 'king'

// The star reaches the leading edge of its 32-pixel cell in every rod pose.
export const bossBoltRadius = (r) => boltDiameter(r) / 2
export const shotRadius = (s) =>
  s.craft?.phase === 'horizon' ? horizonRadius(s.r) : bossBoltRadius(s.r)

const decoded = new Map()
function pixels(key, frame) {
  let strip = decoded.get(key)
  if (!strip) {
    strip = []
    decoded.set(key, strip)
  }
  if (strip[frame]) return strip[frame]
  // Decode each frame only on first use. Index the rows so a short sweep
  // through a foot can skip the head and shoulders entirely.
  const data = Uint8Array.from(atob(strips[key][frame]), (c) => c.charCodeAt(0))
  const rows = new Uint16Array(data[3])
  let i = 4
  for (let y = data[1]; y < data[3]; y++) {
    rows[y] = i
    i += 1 + data[i]
  }
  return (strip[frame] = { data, rows })
}

export function bossMask(type, key, frame, x, y, flip = false, scale = 1) {
  const { size, shift } = bosses[type]
  const { w, h, origin } = clipMeta(key)
  const { data, rows } = pixels(key, frame)
  const sy = (size * scale) / h
  const sx = flip ? -sy : sy
  const ox = x - origin[0] * w * sx
  const oy = y + shift * scale - origin[1] * h * sy
  return {
    key,
    frame,
    data,
    rows,
    sx,
    sy,
    ox,
    oy,
    left: ox + sx * data[flip ? 2 : 0],
    right: ox + sx * data[flip ? 0 : 2],
    top: oy + sy * data[1],
    bottom: oy + sy * data[3],
  }
}

export function fillBossMask(c, { data, rows, sx, sy, ox, oy }) {
  c.save()
  c.translate(ox, oy)
  c.scale(sx, sy)
  for (let y = data[1]; y < data[3]; y++) {
    const row = rows[y]
    for (let i = row + 1; i <= row + data[row]; i += 2)
      c.fillRect(data[i], y, data[i + 1] - data[i], 1)
  }
  c.restore()
}

const active = new WeakMap()
function poseMask(e, track) {
  const pose = bossPose(e, track)
  const key = bosses[e.type][pose.clip]
  const seconds = pose.seconds ?? pose.progress * (clipMeta(key).ms.reduce((a, b) => a + b) / 1000)
  const frame = frameAt(key, seconds, pose.clip === 'movement')
  const mask = bossMask(e.type, key, frame, e.x, e.y, e.dx < 0, e.elite ? eliteScale : 1)
  mask.seconds = seconds
  return mask
}

// Advance on simulation ticks, even off-screen. Only the small pose clock
// goes in a checkpoint. Renderer cadence and asset decoding never choose a hit.
export function advanceBossPose(e) {
  active.set(e, poseMask(e, (e.bossClock ??= {})))
}

export function currentBossMask(e) {
  return active.get(e) ?? poseMask(e, { ...e.bossClock })
}

// Entry of a swept circle against one horizontal run of pixels. First intersect
// the ray with the expanded rectangle, then round off its four corners. A box
// alone would incorrectly fill the gaps between the raised arms and the skull.
function entry(x, y, dx, dy, r, left, top, right, limit) {
  const bottom = top + 1
  const tx = dx ? ((dx > 0 ? left - r : right + r) - x) / dx : -Infinity
  const ty = dy ? ((dy > 0 ? top - r : bottom + r) - y) / dy : -Infinity
  const t = Math.max(0, tx, ty)
  if (t > limit) return Infinity
  const px = x + t * dx
  const py = y + t * dy
  const u = px - Math.max(left, Math.min(px, right))
  const v = py - Math.max(top, Math.min(py, bottom))
  const gap = u * u + v * v - r * r
  if (gap <= 1e-9) return t
  // The other axis may already have left the box, or be parallel outside.
  if (Math.abs(u) > r + 1e-9 || Math.abs(v) > r + 1e-9) return Infinity
  const toward = -u * dx - v * dy
  const speed2 = dx * dx + dy * dy
  const discriminant = toward * toward - speed2 * gap
  if (toward <= 0 || discriminant < -1e-9 * speed2) return Infinity
  const touch = t + gap / (toward + Math.sqrt(Math.max(0, discriminant)))
  return touch <= limit + 1e-12 ? Math.min(touch, limit) : Infinity
}

// First contact fraction along the segment. A point shot (x0 == x1 and
// y0 == y1) uses the same test for orbits, bounce and recall separation.
export function bossImpact(mask, x0, y0, x1, y1, radius) {
  if (
    Math.max(x0, x1) + radius < mask.left ||
    Math.min(x0, x1) - radius > mask.right ||
    Math.max(y0, y1) + radius < mask.top ||
    Math.min(y0, y1) - radius > mask.bottom
  )
    return Infinity
  const { data, rows, sx, sy, ox, oy } = mask
  const x = (x0 - ox) / sx,
    y = (y0 - oy) / sy
  const dx = (x1 - x0) / sx,
    dy = (y1 - y0) / sy
  const r = radius / sy
  const lo = Math.max(data[1], Math.ceil(Math.min(y, y + dy) - r - 1 - 1e-9))
  const hi = Math.min(data[3] - 1, Math.floor(Math.max(y, y + dy) + r + 1e-9))
  let first = Infinity
  for (let top = lo; top <= hi; top++) {
    const row = rows[top]
    for (let i = row + 1; i <= row + data[row]; i += 2) {
      const t = entry(x, y, dx, dy, r, data[i], top, data[i + 1], Math.min(1, first))
      if (t === 0) return 0
      if (t < first) first = t
    }
  }
  return first
}

// The projectile travels up to its first wall. A large cape may also extend
// through a narrow pillar. Reject a hit if stone separates it from its owner.
export function hitBoss(run, e, x0, y0, x1, y1, radius) {
  return hitBossMask(currentBossMask(e), run.world ? e : null, x0, y0, x1, y1, radius)
}

export function hitBossMask(mask, center, x0, y0, x1, y1, radius) {
  const t = bossImpact(mask, x0, y0, x1, y1, radius)
  if (t <= 1 && center && wallHit(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, center.x, center.y))
    return Infinity
  return t
}

// Keep the ordinary grid query small. At most two live bosses can overlap a
// projectile from a neighboring cell. Never expand every query in a crowd.
export function shotTargets(run, x, y, r, out = run.grid?.shotTargets, shot) {
  const targets = run.targets(x, y, r, out)
  if (!run.grid?.bosses.length) return targets
  if (shot) r += shotRadius(shot) - shot.r
  for (const e of run.grid.bosses) {
    if (e.approaching || e.hp <= 0) continue
    const m = currentBossMask(e)
    if (x + r < m.left || x - r > m.right || y + r < m.top || y - r > m.bottom) continue
    if (!targets.includes(e)) targets.push(e)
  }
  return targets
}
