import { boltDiameter, horizonRadius } from './weapons.js'
import { RUNES } from './sim.js'
import { fullBolt } from './spellFusion.js'
import { getArt } from './moonwell.js'
import { engraveWake } from './projectileFx.js'

const tau = Math.PI * 2
// Each row is four hand-pixelled poses facing right. Keep the row contract
// independent of the inventory's layout or a future rune sorting option.
export const rows = [
  'fork',
  'recall',
  'blast',
  'frost',
  'chain',
  'pierce',
  'vortex',
  'orbit',
  'archer',
  'knight',
  'king',
  'moth',
  'dragon',
  'ricochet',
  'ember',
  'toxin',
  'prism',
  'gunner',
]
const palette = {
  fork: ['#ff892d', '#fff49b'],
  recall: ['#0878e9', '#a0fff8'],
  blast: ['#ed3428', '#ffdf44'],
  frost: ['#366fff', '#efffff'],
  chain: ['#8930ff', '#f9e0ff'],
  pierce: ['#18c992', '#eaff85'],
  vortex: ['#8b1ada', '#ffacf7'],
  orbit: ['#ff973e', '#fff9ba'],
  archer: ['#ff3653', '#ff9379'],
  knight: ['#ce1e4a', '#ff9975'],
  king: ['#ff2028', '#ffca7b'],
  moth: ['#e4176d', '#ff9bc9'],
  dragon: ['#ef254e', '#fff79c'],
  ricochet: ['#0075a8', '#abffe1'],
  ember: ['#ff3025', '#ffef8b'],
  toxin: ['#569f14', '#e2ff83'],
  prism: ['#9e5dff', '#fff0fc'],
  gunner: ['#ff4237', '#ffd28c'],
}

const nameOf = (shot) =>
  shot.art ||
  (shot.hostile ? shot.source || 'archer' : shot.kind === 'bolt' ? shot.runes[0] : shot.kind)

// Join on decode or build change, never per projectile. Two independent
// immutable sheets (battle and preview) cost 360 KiB in addition to the
// 1.5 MiB head cache. The original images stay in Moonwell's resident set.
const joined = new Map()
export const wakeBytes = 960 * 48 * 4
export function composeWake(source, head, style) {
  const sheet = document.createElement('canvas')
  sheet.width = 960
  sheet.height = 48
  const c = sheet.getContext('2d')
  if (!c) return null
  c.imageSmoothingEnabled = false
  for (let i = 0; i < 8; i++) {
    // The original master stamps a fixed head at x=80..111. Sample only
    // untouched wake pixels, extending the join beneath the live bevel.
    const x = i * 120
    c.drawImage(source, x, 0, 80, 48, x, 0, 90, 48)
    if (style) engraveWake(c, x, i, style)
    c.drawImage(head, (i & 3) * 32, 0, 32, 32, x + 80, 8, 32, 32)
  }
  return sheet
}

export function spellWake(style) {
  if (!style?.sheet) return null
  if (joined.has(style.key)) return joined.get(style.key)
  const source = getArt(style.wakeKey)
  if (!source) return null
  let image = null
  try {
    image = composeWake(source, style.sheet, style)
  } catch {
    // Drawing is still possible with the existing 32 px head and ribbons.
  }
  if (joined.size === 2) joined.delete(joined.keys().next().value)
  joined.set(style.key, image)
  return image
}

export function fusionForShot(s, style) {
  if (!style || !fullBolt(s)) return null
  const id = s.craft.primary
  return id && id !== style.weapon.id ? (style.forWeapon?.(id) ?? style) : style
}

// During a gear change there may be three weapons in flight on one hero.
// Use a resident strip or fall back to the original head plus curved trail.
// Never recompose or evict a wake per shot.
function wakeFor(fusion, style, wake) {
  return fusion === style ? wake : fusion && joined.get(fusion.key)
}

// Returned bolts can pile up by the hundreds at the same radius. Render
// at most one marker per occupied sector, anchored to a real moving star.
// Empty sectors stay empty, so a close cluster never implies full coverage.
export function horizonBolt(s) {
  return !s.hostile && s.craft?.phase === 'horizon'
}

export class HorizonArt {
  constructor() {
    this.slots = new Array(12)
    this.clear()
  }

  clear() {
    this.count = 0
    this.filled = 0
  }

  collect(s) {
    if (this.filled === 4095) return
    // Velocity is tangent to the orbit. Use the first tangent as the
    // reference so sector boundaries move with the orbit, without flicker.
    let slot = 0
    if (!this.count) {
      this.x = s.vx
      this.y = s.vy
    } else {
      const dot = this.x * s.vx + this.y * s.vy
      const cross = this.x * s.vy - this.y * s.vx
      slot = (12 + Math.round((12 * Math.atan2(cross, dot)) / tau)) % 12
    }
    if (this.filled & (1 << slot)) return
    this.filled |= 1 << slot
    this.slots[this.count++] = s
  }

  draw(c, player, style, calm) {
    const n = this.count
    if (!n) return
    c.save()
    if (n >= 6) {
      const s = this.slots[0]
      const r = Math.hypot(s.x - player.x, s.y - player.y)
      // Only outline an actual circle. Terrain can contract part of the orbit.
      let round = true
      for (let i = 1; i < n; i++) {
        const p = this.slots[i]
        if (Math.abs(Math.hypot(p.x - player.x, p.y - player.y) - r) > 1) {
          round = false
          break
        }
      }
      if (round) {
        c.beginPath()
        c.arc(player.x, player.y, r, 0, tau)
        c.strokeStyle = style.wake
        c.lineWidth = 2
        c.globalAlpha = calm ? 0.25 : 0.46
        c.stroke()
      }
    }
    c.globalAlpha = calm ? 0.83 : 1
    for (let i = 0; i < n; i++) {
      const s = this.slots[i]
      c.save()
      c.translate(s.x, s.y)
      const size = horizonRadius(s.r)
      spike(c, 0, size, size * 0.6, style.rim)
      c.rotate(Math.PI)
      spike(c, 0, size, size * 0.6, style.rim)
      c.rotate(Math.PI / 2)
      spike(c, 0, size * 0.92, size * 0.43, '#fff9c7')
      c.rotate(Math.PI)
      spike(c, 0, size * 0.92, size * 0.43, '#fff9c7')
      c.restore()
      this.slots[i] = undefined
    }
    c.restore()
    this.clear()
  }
}

function trailLife(hostile, school, calm, dense) {
  if (calm) return 0.085
  if (hostile) return 0.16
  if (dense) return 0.13
  return school === 'recall' ? 0.25 : 0.19
}

export function addTrails(live, shots, dt, calm, dense = false, style, mods) {
  const wake = spellWake(style)
  const straight = mods && !mods.homing && !mods.ricochet && !mods.recall && !mods.horizon
  for (const [key, trail] of live) {
    const pts = trail.points
    trail.life = trailLife(trail.hostile, trail.school, calm, dense)
    for (const p of pts) p.age += dt
    while (pts.length && pts[0].age > trail.life) pts.shift()
    if (!pts.length) live.delete(key)
  }
  for (const s of shots) {
    // Leave the outbound and return ribbons to fade at the catch point.
    if (horizonBolt(s)) continue
    let trail = live.get(s.id)
    const fusion = fusionForShot(s, style)
    const strip = wakeFor(fusion, style, wake)
    if (strip && (straight || calm)) continue
    if (!trail || trail.key !== fusion?.key) {
      const school = fusion ? 'fusion' : nameOf(s)
      const tail = s.kind === 'bolt' ? s.runes[1] : s.runes?.[0]
      trail = {
        key: fusion?.key,
        school,
        points: trail?.points || [],
        color: fusion?.color ?? s.color,
        rim: fusion?.rim,
        second: fusion?.wake ?? RUNES[tail]?.color,
        r: s.r,
        id: s.id,
        hostile: s.hostile,
        life: trailLife(s.hostile, school, calm, dense),
      }
      live.set(s.id, trail)
    }
    // Once a wake is available keep just one light path through the actual
    // turn. A straight volley needs no extra ribbons or trailing sparks.
    trail.hasWake = !!strip
    if (s.lit) {
      trail.color = s.color
      trail.second = '#fff150'
    }
    const last = trail.points.at(-1)
    if (last && s.x === last.x && s.y === last.y) continue
    // Keep the tip on the projectile. In heavy volleys, retain one older
    // sample per 1/30 s, preserving the full length without doubling geometry.
    const prior = trail.points[trail.points.length - 2]
    if (dense && !s.hostile && prior && prior.age < 0.033) {
      last.x = s.x
      last.y = s.y
      last.age = 0
    } else trail.points.push({ x: s.x, y: s.y, age: 0, nx: 0, ny: 0, fade: 1 })
  }
}

// Build tapered strips from the path the shot actually travelled. The second
// rune colors the sparks at the edge even if the player has since swapped.
function ribbon(c, pts, width, offset, shade, opacity) {
  c.beginPath()
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      r = p.fade * (width + offset)
    c.lineTo(p.x + p.nx * r, p.y + p.ny * r)
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i],
      r = p.fade * (offset - width)
    c.lineTo(p.x + p.nx * r, p.y + p.ny * r)
  }
  c.globalAlpha = opacity
  c.fillStyle = shade
  if (c.fillRibbon) c.fillRibbon()
  else c.fill()
}

// Only skip a trail if every sample is beyond the same edge. A bolt can
// cross the view in one step or bounce back out through its entry edge.
function outsideTrail(pts, left, right, top, bottom) {
  let edges = 15
  for (let i = pts.length - 1; i >= 0; i--) {
    const { x, y } = pts[i]
    edges &= (x < left ? 1 : x > right ? 2 : 0) | (y < top ? 4 : y > bottom ? 8 : 0)
    if (!edges) return false
  }
  return true
}

export function drawTrails(c, live, calm, dense = false, fast = false, view) {
  // Leave room for the widest ribbons, edge sparks and stroke joins.
  const left = view && view.x - 48
  const right = view && view.x + view.w + 48
  const top = view && view.y - 48
  const bottom = view && view.y + view.h + 48
  c.save()
  for (const trail of live.values()) {
    const { points: pts, r, id, life, school, hostile, color, second } = trail
    const n = pts.length
    if (n < 2) continue
    if (trail.hasWake) {
      const a = pts[0],
        m = pts[n >> 1],
        b = pts[n - 1]
      const ax = m.x - a.x,
        ay = m.y - a.y,
        bx = b.x - m.x,
        by = b.y - m.y
      const dot = ax * bx + ay * by
      if (dot >= 0 && Math.abs(ax * by - ay * bx) <= dot * 0.08) continue
    }
    if (view && outsideTrail(pts, left, right, top, bottom)) continue
    if (trail.hasWake || (fast && !hostile)) {
      const a = pts[0],
        b = pts[n - 1]
      c.globalAlpha = (trail.hasWake ? (dense ? 0.32 : 0.48) : 0.85) * (1 - b.age / life)
      c.strokeStyle = color
      c.lineWidth = Math.min(9, r)
      c.beginPath()
      c.moveTo(a.x, a.y)
      for (let j = 1; j < n - 1; j++) c.lineTo(pts[j].x, pts[j].y)
      c.lineTo(b.x, b.y)
      c.stroke()
      continue
    }
    for (let i = 0; i < n; i++) {
      const p = pts[i],
        prev = pts[i - 1] || p,
        next = pts[i + 1] || p
      const x = next.x - prev.x,
        y = next.y - prev.y,
        len = Math.sqrt(x * x + y * y) || 1
      p.nx = -y / len
      p.ny = x / len
      p.fade = (1 - p.age / life) * Math.min(1, (i + 1) / 3)
    }
    const q = 1 - pts[n - 1].age / life
    const shades = palette[school] || palette.archer
    const rim = trail.rim ?? shades[0]
    const core = trail.rim ? '#fffcef' : shades[1]
    const w = hostile ? r * 0.75 : Math.min(14, r)
    if (!dense || hostile) ribbon(c, pts, w * 1.15, 0, rim, q * (calm ? 0.32 : 0.46))
    ribbon(c, pts, w * 0.54, 0, color, q * 0.81)
    ribbon(c, pts, w * 0.21, 0, core, q * 0.91)
    if (hostile || calm || (dense && (q < 0.75 || id % 2 === 0))) continue
    if (school === 'prism') {
      ribbon(c, pts, w * 0.14, w * 0.8, '#71fbff', q * 0.89)
      ribbon(c, pts, w * 0.14, -w * 0.8, '#ffe088', q * 0.89)
    }
    if (school === 'chain') {
      c.beginPath()
      for (let i = 0; i < n; i++) {
        const p = pts[i],
          jitter = (i % 2 === 0 ? -1 : 1) * (1 - p.fade) * 11
        c.lineTo(p.x + p.nx * jitter, p.y + p.ny * jitter)
      }
      c.lineWidth = 2
      c.strokeStyle = core
      c.stroke()
    } else if (school === 'recall' || school === 'pierce' || school === 'fork') {
      ribbon(c, pts, 1.3, w + 4, second || core, q * 0.89)
      ribbon(c, pts, 1.3, -w - 4, second || core, q * 0.89)
    }
    for (let i = 1; i < n - 1; i += 2) {
      const p = pts[i],
        side = (Math.sin(i * 19 + id) + 1.5) * ((i + id) % 4 >= 2 ? -1 : 1)
      const jitter = side * (4 + (1 - p.fade) * 9)
      const x = Math.round(p.x + jitter * p.nx),
        y = Math.round(p.y + jitter * p.ny)
      c.fillStyle = (i % 4 === 1 ? second : core) || color
      c.globalAlpha = 0.32 * p.fade + 0.55 * q
      const size = school === 'blast' ? 3 + Math.floor(4 * p.fade) : 3
      if (school === 'orbit' || school === 'frost') {
        c.fillRect(x - 1, y - 4, 2, 8)
        c.fillRect(x - 4, y - 1, 8, 2)
      } else if (school === 'vortex') {
        c.fillRect(x - 2, y - 2, 5, 5)
        c.fillStyle = '#44054f'
        c.fillRect(x, y, 3, 3)
      } else c.fillRect(x, y, size, size)
    }
  }
  c.restore()
}

export function drawShot(c, s, sheet, t, calm, glow, style, wake, trim = 0) {
  const fusion = fusionForShot(s, style)
  const school = fusion ? 'fusion' : nameOf(s)
  const index = fusion?.sheet ? 0 : rows.indexOf(fusion?.weapon.art ?? school)
  const x = Math.round(s.x),
    y = Math.round(s.y)
  // Even a reflected bolt at Amplify V (r = 29.75) keeps a distinct head.
  const size = s.hostile ? Math.round(Math.min(42, 22 + s.r * 1.55)) : boltDiameter(s.r)
  const angle =
    s.orbitTime > 0
      ? s.angle + (1 - s.orbitTime / 0.84) * tau + Math.PI / 2
      : Math.atan2(s.vy, s.vx)
  const strip = wakeFor(fusion, style, wake)
  const phase = calm ? 0 : Math.floor(t * (strip ? 20 : 13) + s.id) & 7
  const frame = phase & 3
  if (glow) glow(c, x, y, size * 0.99, fusion?.color ?? s.color, s.hostile ? 0.83 : 0.57)
  c.save()
  c.translate(x, y)
  if (s.parry) {
    circle(c, size * 0.53, '#ffffbd', 2.5)
    circle(c, size * 0.6, '#ffba32', 1.5)
  }
  if (s.lit) {
    circle(c, size * 0.39, '#ff772b', 3)
    circle(c, size * 0.36, '#fffa82', 1.5)
  }
  if (school === 'ricochet') {
    if (!calm) c.rotate(t * 10)
  } else if (school === 'orbit' || school === 'vortex' || school === 'moth') {
    if (!calm) c.rotate((s.id % 7) + t * (school === 'moth' ? 2 : 4.5))
  } else c.rotate(angle)
  if (strip) {
    // Trim from the left only. The (96,24) pivot never changes, even when
    // the orb turns onto its tangent or the user toggles reduced motion.
    const start = calm ? 54 : Math.max(trim, s.craft.phase === 'horizon' ? 33 : 0)
    const unit = size / 32
    c.drawImage(
      strip,
      phase * 120 + start,
      0,
      120 - start,
      48,
      (start - 96) * unit,
      -24 * unit,
      (120 - start) * unit,
      48 * unit,
    )
    c.restore()
    return
  }
  c.drawImage(
    fusion?.sheet ?? sheet,
    frame * 32,
    Math.max(index, 0) * 32,
    32,
    32,
    -size / 2,
    -size / 2,
    size,
    size,
  )
  c.restore()
}

function circle(c, r, color, w) {
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function spike(c, base, tip, w, color) {
  c.beginPath()
  c.moveTo(base - w, 0)
  c.lineTo(base, w * 0.55)
  c.lineTo(tip, 0)
  c.lineTo(base, -w * 0.55)
  c.closePath()
  c.fillStyle = color
  c.fill()
}

// Fast rune flares and dash wakes share a compact set of crown-like shapes.
export function bloom(c, f, calm) {
  const p = f.age / f.life,
    q = 1 - p
  c.save()
  c.translate(Math.round(f.x), Math.round(f.y))
  c.rotate(f.angle || 0)
  c.globalAlpha = q * 0.85
  if (f.kind === 'portal') {
    c.scale(0.44, 1)
    const r = 26 + p * 21
    circle(c, r, '#49c6ff', 4)
    circle(c, r * 0.85, '#abffff', 2)
    if (!calm)
      for (let i = -2; i <= 2; i++) {
        c.save()
        c.translate(0, i * 9)
        spike(c, p * 68, (80 + 80 * p) * (3 - Math.abs(i)), 6 * q, '#b4ffff')
        c.restore()
      }
  } else if (f.kind === 'fan') {
    for (const d of [-0.43, 0, 0.43]) {
      c.save()
      c.rotate(d)
      spike(c, 16 + p * 48, 54 + p * 64, 10 * q, '#ff9b42')
      spike(c, 13 + p * 48, 46 + p * 64, 5 * q, '#fff6ae')
      c.restore()
    }
  } else if (f.kind === 'gate') {
    const color = f.color
    c.scale(0.5, 1)
    circle(c, 11 + p * 27, color, 3)
    if (!calm) {
      circle(c, 17 + p * 29, color, 1)
      for (let i = 0; i < 6; i++) {
        c.rotate(tau / 6)
        spike(c, 17 + p * 29, 31 + p * 23, 6, '#fffdeb')
      }
    }
  } else if (f.kind === 'cast') {
    c.globalAlpha = calm ? 0.32 * q : 0.68 * q
    c.scale(1, 0.43)
    const r = 32 + 16 * p
    circle(c, r, f.color, 3)
    if (f.charged) circle(c, r + 8, '#fff9ab', 4)
    if (!calm) {
      c.rotate(p * 0.83)
      for (let i = 0; i < 8; i++) {
        c.rotate(tau / 8)
        spike(c, r, r + 13, 7, f.second)
      }
    }
  }
  c.restore()
}

// A two-color wheel for orbiting stars and the sandbox Nova. A set of
// interlocking star polygons expands from the cast position and sheds rays.
export function corona(c, x, y, t, strength, calm, nova = false) {
  c.save()
  c.translate(x, y)
  const p = nova ? 1 - strength : 0
  const r = nova ? 65 + 260 * (1 - strength ** 3) : 92
  const count = nova ? 16 : 8
  if (!calm) c.rotate(nova ? p * 1.5 : t * 0.69)
  c.globalAlpha = (nova ? 0.88 : 0.42) * strength
  circle(c, r, '#ffdd78', nova ? 4 : 2)
  circle(c, r - 9, '#ffe4c1', 1)
  if (nova) {
    circle(c, r * 0.68, '#7beeff', 2)
    circle(c, r * 0.7, '#98dfff', 1)
    c.globalAlpha = 0.38 * strength
    c.beginPath()
    for (let i = 0; i <= count; i++) {
      const a = (i * tau * 5) / count
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.lineWidth = 2
    c.strokeStyle = '#ffe894'
    c.stroke()
  }
  c.globalAlpha = (nova ? 1 : 0.78) * strength
  for (let i = 0; i < count; i++) {
    c.rotate(tau / count)
    const col = nova ? RUNES[rows[i % 8]].color : '#ffdd86'
    spike(c, r - 3, r + (nova ? 50 : 10), nova ? 18 : 7, col)
    spike(c, r - 3, r + (nova ? 23 : 5), nova ? 8 : 4, '#fffbd1')
    if (nova && !calm) {
      c.fillStyle = col
      c.fillRect(r + 42 * p, -2, 17, 4)
      c.fillRect(r + 68 * p, -2, 5, 5)
    }
  }
  c.restore()
}
