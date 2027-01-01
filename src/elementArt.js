import { ELITES, WARD_RADIUS, wardState } from './mobs.js'
import { outside } from './arrivals.js'
import { bodyHalf } from './bodyScale.js'
import { paintImpact } from './combatFx.js'

const tau = Math.PI * 2
const cached = new Map()
const colors = ['#91fbff', '#ff85cb', '#ffe67f', '#bd88ff']
function ring(c, r, color, w = 2, start = 0, end = tau) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.arc(0, 0, r, start, end)
  c.stroke()
}
function shape(c, color, ...coords) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  c.fill()
}
// Build short, reusable pixel animations. At most one blit per field or
// reaction, even for the overlapping halos of a full Nova.
function tile(key, i) {
  const id = key + i
  if (cached.has(id)) return cached.get(id)
  const s = document.createElement('canvas')
  s.width = s.height = 144
  const c = s.getContext('2d', { willReadFrequently: true })
  c.translate(72, 72)
  if (key === 'pool') lava(c, i / 16)
  else if (key === 'ward') barrier(c)
  else burst(c, key, i / 13)
  cached.set(id, s)
  return s
}
function lava(c, p) {
  const f = c.createRadialGradient(0, 0, 0, 0, 0, 64)
  f.addColorStop(0, '#6e040569')
  f.addColorStop(0.64, '#f43a1372')
  f.addColorStop(0.87, '#ff361591')
  f.addColorStop(1, '#ff310d00')
  c.fillStyle = f
  c.fillRect(-64, -64, 128, 128)
  for (let i = 0; i < 17; i++) {
    c.save()
    const a = (i * tau) / 17,
      t = (i * 0.381 + p) % 1,
      heat = 1 - Math.abs(2 * t - 1)
    c.rotate(a)
    const r = 52 + Math.sin(i * 21 + p * tau) * 3
    ring(c, r, '#ff4619', 4, 0, 0.33)
    ring(c, r + 1, '#ffcc48', 1.5, 0.04, 0.07 + 0.22 * heat)
    const k = 40 - 14 * heat
    shape(c, '#ff5f21', r, 0, k, 2, k + 3, 0, k - 9, -3, k + 6, -1, k + 5, 0)
    const dist = 23 + Math.cos(i * 3) * 23
    c.translate(dist, 0)
    c.rotate(-a)
    c.translate(2 * Math.sin(6 * t), -23 * t)
    const h = 3 + 14 * heat
    shape(c, '#ff4516', -5, 0, -4, -h * 0.44, 0, -h * 0.32, 2, -h, 5, -5, 4, 0, 0, 2)
    shape(c, '#ffd558', -3, -1, 1, -h * 0.48, 2, 0, 0, 1)
    c.fillStyle = '#fff398'
    c.fillRect(2, -h - 4, 2, 2)
    c.restore()
  }
}
function barrier(c) {
  ring(c, 53, '#008cff14', 8)
  ring(c, 55, '#83e9ffb0', 0.9)
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12)
    ring(c, 53, '#4cbfffaa', 1, 0, 0.21)
    shape(c, '#93faff', 55, 1.5, 53, 0, 55, -1.5, 57, 0)
  }
}
function burst(c, key, p) {
  const q = 1 - p,
    r = 10 + 47 * (1 - q * q)
  const ice = key === 'shatter',
    poison = key === 'toxin' || key === 'conduct',
    fire = key === 'ember' || key === 'flashover'
  if (key === 'fissure') {
    ring(c, r, '#ffdb78', 3)
    ring(c, 55, '#ff405c', 5 * q)
    for (let i = 0; i < 10; i++) {
      c.rotate(tau / 10)
      const d = 49 + Math.cos(i * 4.13) * 6
      shape(c, '#451327', 3, 0, d / 2, -7, d / 2, 0, d + 7, 2, d / 2 - 8, 6, d / 2 - 9, -1)
      shape(c, '#fffab7', 1, 0, d / 2, -4, d / 2 - 1, 2, d, 2, d / 2 - 5, 4, d / 2 - 4, -1)
      c.save()
      c.translate(d * (1 - q * q), 2)
      c.rotate((-tau * (i + 1)) / 10)
      const h = (19 + Math.sin(i * 64) * 9) * q
      shape(c, '#561131', -6, 2, -3, -h, 6, 1, 0, 5)
      shape(c, '#ff3e49', -6, 2, -3, -h, 1, -5)
      shape(c, '#ffb331', -6, 2, -3, -h, -4, -3)
      c.restore()
    }
  } else if (key === 'steam' || key === 'ricochet') {
    const heat = key === 'steam'
    c.rotate(p * 3)
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      const col = heat ? (i % 2 ? '#ff8658' : '#7dffff') : i % 2 ? '#aaffda' : '#37e2ff'
      ring(c, r, col, 2 + q * 4, 0, 1.32)
      ring(c, r - 1, '#ffffe5', 2, 0.35, 1.36)
      shape(c, col, r, 1, r + 7, -17, r - 12, -4, r - 7, -4)
      if (heat) ring(c, r * 0.67, '#ffece095', 9 * q, 0.7, 1.84)
    }
  } else if (fire || poison) {
    ring(c, r, fire ? '#ff602f' : '#94ff47', 2 + q * 2)
    if (fire) ring(c, r * 0.8, '#ffdb46', q * 3)
    for (let i = 0; i < 13; i++) {
      c.rotate(tau / 13)
      const d = r * (0.8 + 0.2 * Math.sin(i * 4 + p))
      if (fire) {
        shape(c, '#ff5725', d - 7, -6, d + 12, -4, d + 5, 0, d + 9, 4, d - 3, 10, d * q, 2)
        shape(c, key === 'flashover' ? '#cfff5b' : '#fff479', d * 0.52, 0, d + 3, 0, d - 8, 4)
      } else {
        c.save()
        c.translate(d, 0)
        c.rotate((-tau * (i + 1)) / 13)
        c.translate(0, -p * 12)
        ring(c, 1 + ((i % 5) + 1) * q, '#d9ff7d', 1.8)
        c.fillStyle = '#9df32e'
        c.fillRect(-1, -1, 3, 3)
        c.restore()
      }
    }
  } else {
    c.rotate(p * 0.84)
    for (let i = 0; i < 10; i++) {
      c.rotate(tau / 10)
      const d = r * (i % 2 ? 0.75 : 1)
      const color = ice ? '#77eaff' : colors[i % 4]
      shape(c, color, d + 11, 0, d, -5, d * 0.49, 0, d, 5)
      shape(c, '#fffaf5', d + 10, 0, d, -1, d * 0.6, 0, d, 3)
      c.fillStyle = color
      c.fillRect(d, -10, 3, 3)
    }
  }
}
function stamp(c, key, frame, x, y, r, alpha, view) {
  const half = Math.round((r * 72) / 55)
  x = Math.round(x)
  y = Math.round(y)
  // The art extends past the damage radius. Cull the full sprite before
  // requesting its tile so distant fields never bake new frames.
  if (view && outside(view, x, y, half)) return
  c.globalAlpha = alpha
  c.drawImage(tile(key, frame), x - half, y - half, 2 * half, 2 * half)
}
export function warmElements(frame, cache) {
  const prime = (kind) => {
    const image = tile(kind, frame)
    cache?.region(image)
  }
  prime('pool')
  if (frame === 0) {
    prime('ward')
    for (const state of ['active', 'suppressed', 'broken']) {
      const icon = shieldIcon(state)
      cache?.region(icon)
    }
  }
  if (frame < 14) for (const kind of ['ember', 'toxin', 'prism', 'ricochet']) prime(kind)
}

export function paintFields(c, run, t, calm) {
  let i = 0
  for (const f of run.pools) {
    const frame = calm ? 0 : Math.floor(t * 16 + 5 * i++) % 16
    stamp(c, 'pool', frame, f.x, f.y, f.r, Math.min(0.9, f.life * 2), run.view)
  }
  for (const e of run.grid?.warders ?? run.enemies) {
    if (wardState(e) !== 'active') continue
    stamp(c, 'ward', 0, e.x, e.y, WARD_RADIUS, 0.92, run.view)
  }
  c.globalAlpha = 1
}

// Tiny opaque silhouettes remain legible under reduced motion and on a
// narrow phone. Use shapes as well as color to distinguish all three states.
function shieldIcon(state) {
  if (cached.has(state)) return cached.get(state)
  const art = document.createElement('canvas')
  art.width = art.height = 16
  const c = art.getContext('2d')
  const ink = '#120f32'
  const broken = state === 'broken'
  const down = state === 'suppressed'
  const edge = broken ? '#ffdb84' : down ? '#adb4d4' : '#a6fcff'
  const fill = broken ? '#bc4e2b' : down ? '#414864' : '#136ccd'
  shape(c, ink, 0, 2, 8, 0, 16, 2, 15, 11, 8, 16, 1, 11)
  shape(c, edge, 2, 3, 8, 2, 14, 3, 13, 10, 8, 14, 3, 10)
  shape(c, fill, 4, 5, 8, 4, 12, 5, 11, 9, 8, 12, 5, 9)
  if (broken) {
    shape(c, ink, 7, 0, 12, 0, 9, 7, 12, 7, 7, 16, 5, 16, 7, 9, 4, 9)
  } else if (down) {
    shape(c, ink, 0, 12, 12, 0, 16, 4, 4, 16)
    shape(c, '#fff0be', 1, 13, 13, 1, 15, 3, 3, 15)
  } else {
    shape(c, '#fafffd', 8, 3, 9, 6, 12, 7, 9, 8, 8, 11, 7, 8, 4, 7, 7, 6)
  }
  cached.set(state, art)
  return art
}

// Overlay just the badges above the pack. Keep the much larger radius
// under the enemies, leaving telegraphs and shots on top of both layers.
export function paintWardBadges(c, run) {
  for (const e of run.grid?.warders ?? run.enemies) {
    const state = wardState(e)
    if (!state) continue
    const x = Math.round(e.x)
    const y = Math.round(e.y - bodyHalf(e)) - (e.elite ? 56 : 47)
    if (run.view && outside(run.view, x, y + 16, 16)) continue
    c.drawImage(shieldIcon(state), x - 16, y, 32, 32)
  }
}

export function paintElements(c, batch, calm, dense) {
  for (const f of batch) {
    const p = f.age / f.life
    const opacity = (1 - p * p) * (calm ? 0.4 : dense && !f.reaction ? 0.65 : 0.87)
    c.globalAlpha = opacity
    if (paintImpact(c, f.reaction || f.rune || f.type, f, calm)) continue
    stamp(c, f.reaction || f.rune || 'toxin', Math.floor(p * 14), f.x, f.y, f.r, opacity)
  }
  c.globalAlpha = 1
}
export function badges(c, e, top) {
  const x = Math.round(e.x),
    y = Math.round(top) - 12
  if (e.elite) {
    const col = ELITES[e.elite].color
    shape(c, '#180f2f', x - 10, y - 8, x, y - 3, x + 10, y - 8, x + 7, y + 2, x - 7, y + 2)
    shape(
      c,
      col,
      x - 7,
      y - 5,
      x - 2,
      y - 2,
      x,
      y - 7,
      x + 2,
      y - 2,
      x + 7,
      y - 5,
      x + 5,
      y,
      x - 5,
      y,
    )
  }
  const at = y + 6
  if (e.venom) {
    c.fillStyle = '#c7ff60'
    for (let i = 0; i < e.venom; i++) c.fillRect(x - 7 - i * 5, at - 4, 3, 5)
  }
  if (e.burn) shape(c, '#ff934c', x + 8, at, x + 6, at - 4, x + 10, at - 9, x + 13, at - 2)
  if (e.marked) shape(c, '#ff99f9', x + 16, at - 3, x + 20, at - 9, x + 24, at - 3, x + 20, at + 2)
}

export function faultWarning(c, { x, y, r, progress }, calm) {
  const hot = progress > 0.72
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.fillStyle = hot ? '#7a092375' : '#30092569'
  c.strokeStyle = '#29102c'
  c.lineWidth = 6
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.fill()
  c.stroke()
  ring(c, r, hot ? '#fff6a6' : '#ff5451', 3)
  ring(c, r * progress, '#ff9c57', 3)
  const d = r + 3
  if (!calm) c.rotate(progress * 0.85)
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    shape(c, '#441332', d - 16, 0, d + 4, -10, d + 4, 10)
    shape(c, hot ? '#fff9de' : '#ffad48', d - 13, 0, d + 2, -7, d + 2, 7)
  }
  c.restore()
}
