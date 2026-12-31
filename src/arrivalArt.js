import { crown, gapAngle, sweepDirection } from './bossPatterns.js'
import { getArt } from './moonwell.js'

// Gameplay warnings use simulation time. These shapes also work without
// particles, color, audio or motion, and never enter the cosmetic FX budget.
const tau = Math.PI * 2

function edge(c, v, x, y, symbol, mobile = false) {
  const dx = x - v.x - v.w / 2
  const dy = y - v.y - v.h / 2
  if (Math.abs(dx) <= v.w / 2 && Math.abs(dy) <= v.h / 2) return
  const boss = symbol === 'king' || symbol === 'knight'
  const scale = (boss ? 1.12 : 0.78) / v.zoom
  const rx = Math.max(1, v.w / 2 - 37 / v.zoom)
  // Keep the direction accurate even when the HUD covers the actual
  // edge. In portrait the movement pad and skill buttons sit above XP.
  const portrait = v.h > v.w
  const inset = mobile ? (dy > 0 ? 0.31 : portrait ? 0.21 : 0.26) : 0.17
  const ry = Math.max(1, v.h / 2 - Math.max(74 / v.zoom, v.h * inset))
  const t = Math.min(rx / Math.abs(dx), ry / Math.abs(dy))
  const angle = Math.atan2(dy, dx)
  const ink = boss ? '#ffdd81' : '#ff9076'
  c.save()
  c.translate(v.x + v.w / 2 + dx * t, v.y + v.h / 2 + dy * t)
  c.scale(scale, scale)
  c.fillStyle = '#170e28'
  c.strokeStyle = ink
  c.lineWidth = 2
  c.beginPath()
  c.arc(0, 0, 17, 0, tau)
  c.fill()
  c.stroke()
  c.rotate(angle)
  c.beginPath()
  c.moveTo(17, -6)
  c.lineTo(26, 0)
  c.lineTo(17, 6)
  c.fillStyle = ink
  c.fill()
  c.rotate(-angle)
  if (symbol === 'king') {
    c.beginPath()
    c.moveTo(-9, 6)
    c.lineTo(-11, -6)
    c.lineTo(-5, -1)
    c.lineTo(0, -10)
    c.lineTo(5, -1)
    c.lineTo(11, -6)
    c.lineTo(9, 6)
    c.fill()
    c.fillRect(-8, 8, 16, 2)
  } else if (symbol === 'knight') {
    c.beginPath()
    c.moveTo(-9, -7)
    c.lineTo(0, -10)
    c.lineTo(9, -7)
    c.lineTo(8, 4)
    c.lineTo(0, 11)
    c.lineTo(-8, 4)
    c.fill()
  } else {
    c.fillRect(-2, -10, 4, 12)
    c.fillRect(-2, 5, 4, 4)
  }
  c.restore()
}

function hatch(c, x, y, r, progress, brood) {
  c.save()
  c.translate(x, y)
  c.scale(r / 30, r / 30)
  const color = brood ? '#ffabe5' : '#8fffe2'
  c.fillStyle = '#140c31dc'
  c.beginPath()
  c.arc(0, 0, 30, 0, tau)
  c.fill()
  c.strokeStyle = color
  c.lineWidth = 3
  c.beginPath()
  c.arc(0, 0, 30, 0.2, Math.PI - 0.2)
  c.stroke()
  c.beginPath()
  c.arc(0, 0, 30, Math.PI + 0.2, tau - 0.2)
  c.stroke()
  c.beginPath()
  c.arc(0, 0, 23, -Math.PI / 2, tau * progress - Math.PI / 2)
  c.stroke()
  c.fillStyle = color
  c.beginPath()
  c.moveTo(5, -16)
  c.lineTo(-11, -1)
  c.lineTo(-9, 10)
  c.lineTo(0, 14)
  c.lineTo(10, 8)
  c.lineTo(11, -1)
  c.fill()
  c.fillStyle = '#241034'
  c.fillRect(-5, 0, 3, 6)
  c.fillRect(3, 0, 3, 6)
  c.restore()
}

export function approachCues(c, run, mobile = false) {
  if (run.sandbox) {
    const boss = run.nextBoss === Infinity && run.boss
    if (boss) edge(c, run.view, boss.x, boss.y, boss.type, mobile)
  } else {
    for (const e of run.enemies)
      if (e.hp > 0 && (e.type === 'king' || e.type === 'knight'))
        edge(c, run.view, e.x, e.y, e.type, mobile)
  }
  for (const egg of run.eggs ?? []) {
    const progress = Math.min(1, 1 - (egg.hatch - run.time) / 0.4)
    hatch(c, Math.max(24, egg.x - 24), egg.y, 20, progress, true)
    hatch(c, Math.min(run.world.width - 24, egg.x + 24), egg.y, 20, progress, true)
  }
}

// Return true if this marker replaces the ordinary circle warning.
export function specialWarning(c, view, w) {
  if (w.originX !== undefined && w.first) edge(c, view, w.originX, w.originY, 'warning')
  if (w.source === 'summoner') {
    c.save()
    c.strokeStyle = '#b3ffe3'
    c.lineWidth = 2.5
    c.setLineDash([5, 4])
    c.beginPath()
    c.moveTo(w.originX, w.originY)
    c.lineTo(w.x, w.y)
    c.stroke()
    c.restore()
    hatch(c, w.x, w.y, w.r, w.progress, false)
    return true
  }
  if (w.source === 'burrower') {
    c.save()
    c.translate(w.x, w.y)
    c.lineJoin = 'round'
    c.lineWidth = 6
    c.strokeStyle = '#231433'
    for (let i = 0; i < 5; i++) {
      c.rotate(tau / 5)
      c.beginPath()
      c.moveTo(0, w.r * 0.24)
      c.lineTo(-9, w.r * 0.53)
      c.lineTo(5, w.r * 0.62)
      c.lineTo(0, w.r * 0.96)
      c.stroke()
    }
    c.restore()
  }
  return false
}

// H01's local hit rectangle is (12,75,168,42). Crop the flourish past
// its ends before mapping to the locked trajectory, including edge clips.
// Only the four preparation cells belong on the ground in live combat.
export function paintCharge(c, length, r, progress, calm, stacked) {
  const strip = getArt('hazards/strips/H01-charge-lane')
  if (!strip || length < 1) return
  const frame = calm ? 2 : Math.max(0, Math.min(3, Math.floor(progress * 4)))
  c.save()
  c.globalAlpha = stacked ? 0.32 : 0.55
  c.drawImage(strip, frame * 192 + 12, 75, 168, 42, 0, -r, length, 2 * r)
  c.restore()
}

function cleared(c, x, y, r, remaining) {
  c.save()
  c.lineWidth = 3
  c.strokeStyle = '#f3e0bc'
  c.globalAlpha = Math.min(1, remaining) * 0.75
  for (let i = 0; i < 8; i++) {
    c.beginPath()
    c.arc(x, y, r, (i * tau) / 8, (i * tau) / 8 + 0.32)
    c.stroke()
  }
  c.restore()
}

export function releaseCues(c, specials, circles, calm, scale = 1) {
  for (const e of specials) {
    if (e.state !== 'charge') continue
    // Only the charging body can hurt the hero. No persistent lane after
    // launch. The moving dark keyline stays legible over friendly spells.
    c.save()
    c.beginPath()
    c.arc(e.x, e.y, e.r, 0, tau)
    c.strokeStyle = '#270c2e'
    c.lineWidth = 7 * scale
    c.stroke()
    c.strokeStyle = '#fff0a3'
    c.lineWidth = 3 * scale
    c.stroke()
    c.restore()
  }
  for (const f of circles) cleared(c, f.x, f.y, f.r, calm ? 0.8 : 1 - f.age / f.life)
}

// Trace the identical path twice. A dark edge separates the live hit
// boundary from white spells without enlarging the hazard at wide zoom.
function outline(c, color, width, scale) {
  c.strokeStyle = '#210e2b'
  c.lineWidth = (width + 3) * scale
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = width * scale
  c.stroke()
}

function landing(c, w, color, tint, hot, scale, stacked) {
  const { x, y, r, progress } = w
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = tint + (stacked ? '1f' : '32')
  c.fill()
  outline(c, color, hot ? 4 : 3, scale)

  // The inner rim always advances on simulation time, even in calm mode.
  // On commitment, four inward teeth also signal danger without color.
  c.beginPath()
  c.arc(x, y, progress * r, 0, tau)
  c.lineWidth = 2 * scale
  c.strokeStyle = tint + 'dc'
  c.stroke()
  c.translate(x, y)
  c.scale(scale, scale)
  if (hot) {
    const edge = r / scale - 3
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      c.beginPath()
      c.moveTo(-5, edge)
      c.lineTo(0, edge - 7)
      c.lineTo(5, edge)
      outline(c, color, 3, 1)
    }
  }
  c.beginPath()
  c.moveTo(0, -11)
  c.lineTo(0, 3)
  c.moveTo(0, 7)
  c.lineTo(0, 11)
  outline(c, color, 5, 1)
}

export function telegraph(c, w, scale = 1, calm = false, stacked = false) {
  const { x, y, tx, ty, r, progress: p, kind } = w
  const hot = p > 0.72
  const tint = w.source === 'burrower' ? '#dc82ff' : w.source === 'summoner' ? '#65ffd0' : '#ff6759'
  const color = hot ? '#ffe9a8' : w.flare ? '#ffac4d' : tint
  c.save()
  if (kind === 'circle') {
    landing(c, w, color, tint, hot, scale, stacked)
    c.restore()
    return
  }
  c.translate(x, y)
  c.rotate(Math.atan2(ty - y, tx - x))
  const length = Math.hypot(tx - x, ty - y)
  if (kind === 'charge') {
    c.fillStyle = stacked ? '#ff21391a' : '#ff213932'
    c.fillRect(0, -r, length, 2 * r)
    c.fillStyle = stacked ? '#ff483d24' : '#ff483d3a'
    c.fillRect(0, -r, p * length, 2 * r)
    if (w.source === 'knight') paintCharge(c, length, r, p, calm, stacked)
    c.beginPath()
    c.moveTo(0, -r)
    c.lineTo(length, -r)
    c.moveTo(0, r)
    c.lineTo(length, r)
    outline(c, color, hot ? 4 : 3, scale)
    const size = Math.min(10 * scale, r * 0.5)
    const spacing = 55 * scale
    c.beginPath()
    for (let i = 15 + (calm ? 0 : ((p * 100) % 55) * scale); i < length - size; i += spacing) {
      c.moveTo(i, -size)
      c.lineTo(i + size, 0)
      c.lineTo(i, size)
    }
    outline(c, hot ? '#fff0c0' : '#ff9483', hot ? 4 : 2.5, scale)
  } else {
    if (w.flare) {
      c.fillStyle = '#ff883d45'
      c.fillRect(0, -r, length * p, r * 2)
    }
    c.setLineDash([12 * scale, 7 * scale])
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(length, 0)
    outline(c, color, hot ? 6 : 4.5, scale)
  }
  c.restore()
}

// Draw from the same fixed center, timer and angles as inCrown. The guide
// sits above friendly effects, but below Orin and hostile ammunition.
export function crownGuide(c, e) {
  if (e.pattern !== 'orbit' && e.pattern !== 'sweep') return
  const active = e.pattern === 'sweep'
  const gap = gapAngle(e)
  const dir = sweepDirection(e)
  const mid = (crown.inner + crown.outer) / 2
  const a = gap + crown.halfGap,
    b = gap + tau - crown.halfGap
  const light = active ? '#ffdf8b' : '#ff896f'
  c.save()
  c.translate(e.crownX, e.crownY)
  function band(r, from, to, width, color) {
    c.beginPath()
    c.arc(0, 0, r, from, to)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  band(mid, a, b, crown.outer - crown.inner, active ? '#f8384878' : '#ee254538')
  for (const r of [crown.inner, crown.outer]) {
    band(r, a, b, 8, '#1f0c2e')
    band(r, a, b, 4, light)
  }
  if (!active)
    band(crown.inner + (crown.outer - crown.inner) * (1 - e.timer / e.windup), a, b, 3, '#ffbd7c')
  for (const angle of [a, b]) {
    c.save()
    c.rotate(angle)
    c.beginPath()
    c.moveTo(crown.inner, 0)
    c.lineTo(crown.outer, 0)
    outline(c, light, 4, 1)
    c.restore()
  }
  // A contrasting path and three chevrons mark the opening and
  // direction without relying on color, particles, camera shake or sound.
  band(mid, gap - 0.8, gap + 0.8, 6, '#0a1433')
  band(mid, gap - 0.8, gap + 0.8, 3, '#80ffe2')
  for (let i = -1; i <= 1; i++) {
    c.save()
    c.rotate(gap + i * 0.47)
    c.beginPath()
    c.moveTo(mid - 14, -dir * 7)
    c.lineTo(mid, dir * 9)
    c.lineTo(mid + 14, -dir * 7)
    outline(c, '#abffea', 6, 1)
    c.restore()
  }
  c.restore()
}
