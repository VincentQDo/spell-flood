// World-space hits are instantaneous. The renderer remembers the volume at
// contact, never the target, steering vector or a reference to a pooled shot.
import { inView } from './worldArt.js'

const tau = Math.PI * 2
const ink = '#25183e'
const light = '#fffbdc'
const ice = '#d6fbff'
const durations = { maul: 0.36, bulwark: 0.27, glaive: 0.28, tonfa: 0.2, drum: 0.31, needle: 0.23 }
const limit = 10

function stroke(c, color, w) {
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}

function ring(c, r, start, end, color, w) {
  c.beginPath()
  c.arc(0, 0, r, start, end)
  stroke(c, color, w)
}

// A tapered point in the local strike direction. Both painters accept
// convex shapes. Avoid gradients, blur filters and per-target canvases.
function facet(c, x, y, radius, h, color) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x - radius, y)
  c.lineTo(x, y - h)
  c.lineTo(x + radius, y)
  c.lineTo(x, y + h)
  c.fill()
}

// One small fan of ballistic flecks per attack. Seed with its beat so
// stepping the same frame reproduces the same debris at any refresh rate.
function chips(c, radius, span, f, t, count, size) {
  for (let i = 0; i < count; i++) {
    const a = span * ((i + 0.45) / count - 0.5)
    const seed = ((i * 17 + f.beat * 13) % 29) / 29
    const distance = radius * (0.6 + 0.23 * seed + t * 0.31)
    const l = size * (0.6 + seed) * (1 - t * 0.82)
    const x = Math.cos(a) * distance
    const y = Math.sin(a) * distance - 4 * t * (1 - t) * radius * 0.23
    c.fillStyle = ink
    c.fillRect(x - l, y - l, l * 2, l * 2)
    c.fillStyle = i % 3 ? f.edge : light
    c.fillRect(x - l, y - l, l * 1.7, l * 1.4)
  }
}

// Local origin of this drawing is the center of the crater, including
// when a returning slam lands behind the advancing player.
function maul(c, f, t, simple) {
  const r = f.width
  c.translate(f.r - r, 0)
  const arms = simple ? 4 : 7
  for (let i = 0; i < arms; i++) {
    const d = (i % 2 ? 0.84 : 0.99) * r
    c.rotate(tau / arms)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(d * 0.44, 4)
    c.lineTo(d * 0.52, -6)
    c.lineTo(d * (0.8 + 0.2 * t), -2)
    if (!simple) {
      c.moveTo(d * 0.44, 4)
      c.lineTo(d * 0.57, 14)
      c.lineTo(d * 0.75, 16)
    }
    stroke(c, ink, 12 - t * 5)
    stroke(c, f.edge, 7 - t * 5)
    if (!simple) stroke(c, light, 3 - t * 2)
    ring(c, r, 0, 4 / arms, f.color, 7 * (1 - t) + 2)
  }
  // Square face and brass corners, opening out into cracks.
  const size = r * (0.34 - 0.21 * t)
  c.fillStyle = f.color
  c.fillRect(-size * 0.7, -size, size * 1.4, size * 2)
  facet(c, 0, 0, size * 1.85, size * 0.22, light)
  facet(c, 0, 0, size * 0.32, size * 1.3, light)
  if (!simple) chips(c, r, tau, f, t, 12, 5.3)
}

function bulwark(c, f, t, simple) {
  const r = f.r
  const a = f.span / 2
  const core = r * (0.74 + 0.11 * t)
  c.beginPath()
  c.moveTo(core * Math.cos(a), -core * Math.sin(a))
  c.lineTo(core * 0.95, -core * 0.42)
  c.lineTo(core * 1.12, 0)
  c.lineTo(core * 0.95, core * 0.42)
  c.lineTo(core * Math.cos(a), core * Math.sin(a))
  stroke(c, ink, 21)
  stroke(c, f.color, 15)
  stroke(c, light, 5)
  facet(c, core, 0, 21, 32, f.edge)
  facet(c, core, 0, 11, 22, light)
  ring(c, r, -a, a, f.edge, 7)
  if (!simple) {
    ring(c, r * (0.43 + 0.55 * t), -a, a, f.color, 8 * (1 - t))
    chips(c, r, f.span, f, t, 9, 5)
  }
}

function glaive(c, f, t, simple) {
  const a = f.span / 2
  const head = (2 * Math.min(1, t * 2) - 1) * a
  ring(c, f.r, -a, a, ink, 14)
  ring(c, f.r, -a, a, f.edge, 8)
  // Offset stacked blade edges give the sweep its increasing thickness.
  for (let i = 0; i < (simple ? 2 : 5); i++) {
    const start = -a + i * a * 0.29
    const end = a * (1 - i * 0.04)
    ring(c, f.r - (i + 1) * 6, start, end, i === 0 ? light : f.color, 7)
  }
  if (!simple) {
    ring(c, f.r * 0.7, -a * 0.52, a, f.color, 3)
    chips(c, f.r, f.span, f, t, 8, 4.1)
  }
  c.rotate(head)
  facet(c, f.r - 6, 0, 9, 37, light)
  facet(c, f.r - 6, 0, 22, 4, light)
}

function tonfa(c, f, t, simple) {
  const r = f.r
  const a = f.span / 2
  ring(c, r, -a, a, f.edge, 6)
  const y = Math.min(29, 0.21 * r)
  for (let i = -1; i <= 1; i += 2) {
    const offset = i * 7
    c.beginPath()
    c.moveTo(r * 0.17, y + offset)
    c.lineTo(r * 0.48, y + offset)
    c.lineTo(r * 0.57, -y + offset)
    c.lineTo(r * 0.69, y * 0.48 + offset)
    c.lineTo(r * 0.9, offset)
    stroke(c, i < 0 ? ink : f.color, 13)
    stroke(c, i < 0 ? f.edge : ice, 5)
  }
  if (!simple) chips(c, r, f.span, f, t, 7, 3.8)
  const length = (1 - t * 0.8) * r
  facet(c, r * 0.88, 0, 10, length * 0.45, f.color)
  facet(c, r * 0.88, 0, 7, length * 0.36, ice)
  facet(c, r * 0.75, 0, r * 0.27, 6, light)
}

function drum(c, f, t, simple) {
  const r = f.r
  const peak = f.beat % 3 === 0
  const n = peak ? 8 : 5
  ring(c, r, 0, tau, ink, 11)
  ring(c, r, 0, tau, f.color, 7)
  ring(c, r * (0.55 + 0.36 * t), 0, tau, f.edge, peak ? 7 : 4)
  for (let i = 0; i < n; i++) {
    c.rotate(tau / n)
    ring(c, r - 5, 0, 3.5 / n, ice, 5)
    facet(c, r - 4, 0, peak ? 19 : 11, 5, light)
    if (!simple && peak) {
      c.beginPath()
      c.moveTo(r * 0.25, 0)
      c.lineTo(r * 0.5, 9)
      c.lineTo(r * 0.43, -8)
      c.lineTo(r * 0.78, 0)
      stroke(c, f.edge, 4)
    }
  }
  if (!simple) chips(c, r, tau, f, t, 12, 3.8)
}

function needle(c, f, t, simple) {
  const r = f.r
  const w = f.width
  const d = f.returning ? 1 - t : t
  const l = r * (1 - 0.22 * t)
  facet(c, r * 0.72, 0, r * 0.28, w * 0.95, ink)
  facet(c, r * 0.72, 0, r * 0.24, w * 0.73, f.color)
  facet(c, r * 0.87, 0, r * 0.13, w * 0.66, ice)
  facet(c, r / 2, 0, l / 2, 6, light)
  for (let side = -1; side <= 1; side += 2) {
    c.fillStyle = f.edge
    c.fillRect(r * 0.08, w * side - 2, r * 0.86, 4)
    if (!simple) {
      facet(c, r * (0.28 + 0.42 * d), w * side, 19, 6, light)
      facet(c, r * (0.14 + 0.43 * d), w * side, 7, 4, f.color)
    }
  }
  if (!simple) chips(c, r, 0.31, f, t, 7, 3.6)
}

const painters = { maul, bulwark, glaive, tonfa, drum, needle }

// A ring covers every direction already. Decorate the real additional
// lanes without stacking twelve identical opaque disks on top of it.
function laneEdge(c, f, t) {
  if (f.shape === 'disk') {
    c.translate(f.r - f.width, 0)
    ring(c, f.width, -1.72, 1.72, f.edge, 5)
    facet(c, 0, 0, 7, 16, light)
  } else if (f.shape === 'line') {
    facet(c, f.r / 2, 0, f.r / 2, 5, f.edge)
    facet(c, f.r * 0.83, 0, f.r * 0.17, f.width * 0.66, light)
  } else {
    if (f.shape === 'arc') ring(c, f.r, -f.span / 2, f.span / 2, f.edge, 4)
    facet(c, f.r * (0.85 + 0.05 * t), 0, f.r * 0.12, 7, light)
    facet(c, f.r * 0.74, 0, f.r * 0.08, 4, f.color)
  }
}

function fan(c, f, t, simple, alpha, behind) {
  const count = f.forks
  const mid = (count - 1) / 2
  const primary = Math.floor(mid)
  // Thin only peripheral decoration when several attacks coincide.
  for (let i = 0; i < count; i++) {
    if (i === primary && !(behind && f.shape === 'ring')) continue
    if (simple && count > 5 && i > 0 && i < count - 1 && i !== Math.ceil(mid)) continue
    c.save()
    c.rotate((i - mid) * f.spacing)
    c.globalAlpha = alpha * (simple ? 0.47 : 0.69)
    laneEdge(c, f, t)
    c.restore()
  }
  if (behind && f.shape === 'ring') return
  c.globalAlpha = alpha
  c.rotate((primary - mid) * f.spacing)
  if (f.charged) {
    const distance = f.shape === 'disk' ? f.r - f.width : f.r * 0.8
    facet(c, distance, 0, 13, 46 * (1 - t), '#ffe688')
    facet(c, distance, 0, 47 * (1 - t), 10, light)
  }
  if (f.returning) {
    // An inward pair of glints signals Recall even on a symmetric attack.
    const leading = f.r * (0.84 - 0.61 * t)
    facet(c, leading, 0, 15, 7, ice)
    facet(c, leading + 29, 0, 9, 5, f.edge)
  }
  if (f.counter || f.dash) {
    // The impact event is the only source for dash and dodge follow-ups.
    const d = f.r * (0.78 + 0.09 * t)
    const w = f.shape === 'line' ? f.width * 0.65 : 34
    for (let side = -1; side <= 1; side += 2) {
      facet(c, d, w * side, 31, 7, f.counter ? ice : '#ffe688')
      facet(c, d - 29, w * side, 12, 4, light)
    }
  }
  // A sweep can play in reverse without redirecting its collision sector.
  if ((f.beat % 2 === 0) !== f.returning) c.scale(1, -1)
  painters[f.weapon](c, f, t, simple)
}

export class WeaponFx {
  constructor() {
    this.live = []
    this.pool = []
  }

  strike(e, style) {
    if (!Object.hasOwn(painters, e.weapon) || e.targets === 0) return
    // A very fast sustained cast may produce returns plus mirrored echoes
    // within a single frame. Retire a copy before losing a primary.
    if (this.live.length >= limit) {
      let i = this.live.findIndex((p) => p.echo || p.returning)
      if (i === -1) {
        if (e.echo || e.returning) return
        i = 0
      }
      this.pool.push(this.live[i])
      for (; i < this.live.length - 1; i++) this.live[i] = this.live[i + 1]
      this.live.pop()
    }
    const f = this.pool.pop() ?? {}
    f.x = e.x
    f.y = e.y
    f.angle = e.angle
    f.r = e.r
    f.width = e.width
    f.span = e.span
    f.shape = e.shape
    f.weapon = e.weapon
    f.beat = e.beat
    f.forks = e.forks || 1
    f.spacing = e.spacing || 0
    f.echo = !!e.echo
    f.returning = !!e.returning
    f.mirror = !!e.mirror
    f.rear = !!e.rear
    f.charged = !!e.charged
    f.dash = !!e.dash
    f.counter = !!e.counter
    f.color = e.charged ? '#ffc43c' : style?.color || e.color
    f.edge = e.returning ? '#99faff' : style?.mask ? style.wake : e.color
    f.age = 0
    f.life = durations[f.weapon] * (e.echo || e.returning ? 0.75 : 1)
    this.live.push(f)
  }

  advance(dt) {
    let n = 0
    for (const f of this.live) {
      f.age += dt
      if (f.age < f.life) this.live[n++] = f
      else this.pool.push(f)
    }
    this.live.length = n
  }

  draw(c, view, calm, dense) {
    const n = this.live.length
    for (let i = 0; i < n; i++) {
      const f = this.live[i]
      if (view && !inView(view, f.x, f.y, f.r + 32)) continue
      const ghost = f.echo || f.returning
      // Preserve the latest main attack even if several delayed copies
      // resolve together. Limit repeated full bursts during fast volleys.
      const simple = calm || dense || ghost || i < n - 2
      const age = f.age / f.life
      const t = calm ? 0.22 : age
      const emphasis = ghost ? (n > 3 ? 0.36 : 0.63) : 1
      const alpha = (calm ? 0.79 : 1) * emphasis * Math.min(1, 1.55 * (1 - age))
      c.save()
      c.translate(f.x, f.y)
      c.rotate(f.angle)
      if (f.rear || f.mirror) {
        c.save()
        c.rotate(Math.PI)
        fan(c, f, t, true, alpha * 0.79, true)
        c.restore()
      }
      fan(c, f, t, simple, alpha, false)
      c.restore()
    }
  }
}
