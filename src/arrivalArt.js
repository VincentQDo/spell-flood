import { getArt } from './moonwell.js'

// Gameplay warnings use simulation time. These shapes also work without
// particles, color, audio or motion, and never enter the cosmetic FX budget.
const tau = Math.PI * 2

function edge(c, v, x, y, symbol) {
  const dx = x - v.x - v.w / 2
  const dy = y - v.y - v.h / 2
  if (Math.abs(dx) <= v.w / 2 && Math.abs(dy) <= v.h / 2) return
  const boss = symbol === 'king' || symbol === 'knight'
  const scale = (boss ? 1.12 : 0.78) / v.zoom
  const rx = Math.max(1, v.w / 2 - 37 / v.zoom)
  const ry = Math.max(1, v.h / 2 - 74 / v.zoom)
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

export function approachCues(c, run) {
  if (run.sandbox) {
    const boss = run.nextBoss === Infinity && run.boss
    if (boss?.approaching) edge(c, run.view, boss.x, boss.y, boss.type)
  } else {
    for (const e of run.enemies)
      if (e.approaching && (e.type === 'king' || e.type === 'knight'))
        edge(c, run.view, e.x, e.y, e.type)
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
export function paintCharge(c, length, r, progress, calm) {
  const strip = getArt('hazards/strips/H01-charge-lane')
  if (!strip || length < 1) return
  const frame = calm ? 2 : Math.max(0, Math.min(3, Math.floor(progress * 4)))
  c.save()
  c.globalAlpha = 0.7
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

export function releaseCues(c, specials, circles, calm) {
  for (const e of specials) {
    if (e.state !== 'charge') continue
    // Only the charging body can hurt the hero. No persistent lane after
    // launch. The moving dark keyline stays legible over friendly spells.
    c.save()
    c.beginPath()
    c.arc(e.x, e.y, e.r, 0, tau)
    c.strokeStyle = '#270c2e'
    c.lineWidth = 7
    c.stroke()
    c.strokeStyle = '#fff0a3'
    c.lineWidth = 3
    c.stroke()
    c.restore()
  }
  for (const f of circles) cleared(c, f.x, f.y, f.r, calm ? 0.8 : 1 - f.age / f.life)
}
