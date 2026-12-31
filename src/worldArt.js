import { bodyHalf, drawMargin, fallback } from './bodyScale.js'
import { walker, drawShrine } from './regionalArt.js'
import { walls } from './terrain.js'
import { siteRadius, destination } from './sites.js'
import { standardFrame, scales, projectView } from './viewport.js'
import { badges } from './elementArt.js'
import { bosses, travelPose, travelTick } from './encounterPoses.js'
import { getArt } from './moonwell.js'

const tau = Math.PI * 2
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
export { scales }
export function camera(
  run,
  dt = 0,
  calm = false,
  frame = standardFrame,
  p = run.player,
  shakeX = 0,
  shakeY = 0,
) {
  const v = (run.view ??= { cx: run.player.x, cy: run.player.y })
  run.frame = frame
  if (dt <= 0 || calm || v.targetX === undefined) {
    v.cx = p.x
    v.cy = p.y
  } else {
    // Integrate the follow spring over a linearly moving target. Sampling
    // just its endpoint makes the camera lag depend on each frame's length.
    const rate = 13 * dt
    const weight = -Math.expm1(-rate)
    const travel = 1 - weight / rate
    v.cx += (v.targetX - v.cx) * weight + (p.x - v.targetX) * travel
    v.cy += (v.targetY - v.cy) * weight + (p.y - v.targetY) * travel
  }
  v.targetX = p.x
  v.targetY = p.y
  return projectView(run.world, frame, v.cx + shakeX, v.cy + shakeY, v)
}
export function inView(v, x, y, pad = 0) {
  return x >= v.x - pad && x <= v.x + v.w + pad && y >= v.y - pad && y <= v.y + v.h + pad
}
function ring(c, x, y, r, col, w = 3, a = 0, b = tau) {
  c.beginPath()
  c.strokeStyle = col
  c.lineWidth = w
  c.arc(x, y, r, a, b)
  c.stroke()
}
function diamond(c, x, y, w, h, col) {
  c.beginPath()
  c.fillStyle = col
  c.moveTo(x, y - h)
  c.lineTo(x + w, y)
  c.lineTo(x, y + h)
  c.lineTo(x - w, y)
  c.fill()
}
// Mirror both facings once and bake a foot shadow under each pose.
// This allows a crowd of moving, individually animated sprites in one draw per unit.
const forms = {
  bat: ['bat', 'bat2', 'bat3'],
  wisp: ['wisp', 'wisp2', 'wisp3'],
}
export function worldSkin(type, id) {
  const variants = forms[type]
  return variants ? variants[id % 3] : type
}
export function crowdSheet(img, feet) {
  const side = img.height
  const atlas = document.createElement('canvas')
  atlas.width = side * 8
  atlas.height = side * 2
  const g = atlas.getContext('2d', { willReadFrequently: true })
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 8; i++) {
      g.setTransform(k ? -1 : 1, 0, 0, 1, (i + k) * side, k * side)
      g.fillStyle = '#03062188'
      g.beginPath()
      g.ellipse(side / 2, side / 2 + feet - 2, Math.max(7, feet * 0.84), 3, 0, 0, tau)
      g.fill()
      g.drawImage(img, i * side, 0, side, side, 0, 0, side, side)
    }
  return atlas
}
// Keep the boss silhouette above friendly projectiles and their impact sparks.
// Both renderers retain the complete specials list for attack warnings.
export function paintSpecials(scene, c, t) {
  scene.frontBosses.length = 0
  for (const e of scene.specials) {
    if (bosses[e.type]) scene.frontBosses.push(e)
    else scene.actor(c, e, false, t)
  }
}

export function paintCrowd(scene, c, run, t, feet) {
  const v = run.view,
    frames = Math.floor(t * 11),
    tick = travelTick(run.time)
  let count = 0
  const prime = scene.specials
  prime.length = 0
  for (const e of run.enemies) {
    const { x, y, type } = e
    if (e.hp <= 0 || !inView(v, x, y, drawMargin(type))) continue
    if (!e.approaching && inView(v, x, y)) count++
    if (e.elite || e.state !== 'move' || bosses[type] || e.flash > 0.035) {
      prime.push(e)
      continue
    }
    const skin = walker(e)
    const key = skin?.action ?? worldSkin(type, e.id)
    const body = skin ?? fallback[key]
    let img = scene.crowd[key]
    if (!img) {
      const source = skin ? getArt(key) : scene.art[key]
      const half = bodyHalf(e)
      const foot = body ? ((half - body.shift) * source.height) / body.size : feet[type]
      scene.crowd[key] = img = crowdSheet(source, foot)
    }
    const s = img.height / 2
    const half = body ? body.size / 2 : s
    const i = skin ? travelPose(e, tick) : 4 + ((e.id + frames) & 3)
    c.drawImage(
      img,
      i * s,
      e.dx < 0 ? s : 0,
      s,
      s,
      Math.round(x) - half,
      Math.round(y + (body?.shift ?? 0)) - half,
      half * 2,
      half * 2,
    )
    if (!run.photo && (e.venom || e.burn || e.marked)) badges(c, e, y - bodyHalf(e))
  }
  paintSpecials(scene, c, t)
  run.visible = count
}
// Trace only the nearby face as Orin brushes a solid. Soft amber in
// ordinary play, bright turquoise when a bolt can bounce here.
function contactLight(c, run, glow) {
  const { x, y } = run.player
  const color = run.mods?.ricochet ? '#76fff2' : '#ffdc91'
  for (const w of walls) {
    if (x < w.left - 90 || x > w.right + 90 || y < w.top - 90 || y > w.bottom + 90) continue
    const u = Math.max(w.left, Math.min(w.right, x))
    const v = Math.max(w.top, Math.min(w.bottom, y))
    const strength = Math.min(1, (90 - Math.hypot(x - u, y - v)) / 60)
    if (strength <= 0) continue
    glow(c, u, v, 54, color, 0.34 * strength)
    const vertical = Math.abs(u - x) > Math.abs(v - y)
    const left = vertical ? u : Math.max(w.left, u - 38)
    const top = vertical ? Math.max(w.top, v - 38) : v
    const width = vertical ? 4 : Math.min(w.right, u + 38) - left
    const height = vertical ? Math.min(w.bottom, v + 38) - top : 4
    c.fillStyle = color
    c.globalAlpha = strength * 0.85
    c.fillRect(left, top, width, height)
    c.globalAlpha = 1
  }
}
export function terrain(c, run, img, t, calm, glow) {
  const v = run.view
  if (img) {
    if (c.background) c.background(img, v.x / 4, v.y / 4, v.w / 4, v.h / 4)
    else c.drawImage(img, v.x / 4, v.y / 4, v.w / 4, v.h / 4, 0, 0, v.w * v.zoom, v.h * v.zoom)
    c.scale(v.zoom, v.zoom)
    c.translate(-v.x, -v.y)
  }
  if (!run.photo) contactLight(c, run, glow)
  for (let i = 0; i < 5; i++) {
    const s = run.sites[i]
    if (!inView(v, s.x, s.y, 240)) continue
    const { x, y, color } = s,
      center = i === 4,
      dormant = center && run.litSites < 4
    const phase = calm ? 0 : t * 0.53
    c.save()
    c.translate(x, y)
    const col = s.active ? '#fff7bf' : color
    if (!dormant) glow(c, 0, 0, 213, col, s.active ? 0.12 : 0.23)
    const shrine = drawShrine(c, i, s.active, dormant, t, calm)
    ring(c, 0, 0, siteRadius, '#060c2355', 8)
    if (dormant) {
      // The GL ring primitive has no dashed strokes. Use explicit arcs so
      // a locked shrine has the same broken silhouette in every renderer.
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12
        ring(c, 0, 0, siteRadius, col + '72', 3, a, a + 0.33)
      }
    } else ring(c, 0, 0, siteRadius, col + 'bc', 3)
    for (let j = 0; j < 8; j++) {
      const a = phase + (j * tau) / 8
      ring(c, 0, 0, 162, col + (dormant ? '47' : 'cc'), 3, a, a + 0.42)
      diamond(c, Math.sin(a) * 181, Math.cos(a) * 181, 6, 10, col)
    }
    if (s.active) {
      ring(c, 0, 0, 89, col + '82', 4)
      // A bright check beneath the pedestal survives reduced motion and
      // remains legible when the shrine glow is lost on a bright ground.
      c.strokeStyle = col
      c.lineWidth = 7
      c.beginPath()
      c.moveTo(-23, 47)
      c.lineTo(-6, 64)
      c.lineTo(25, 33)
      c.stroke()
    } else if (!dormant && !shrine) {
      const h = calm ? 0 : Math.sin(t * 2.8) * 9
      glow(c, 0, h - 21, 120, color, 0.64)
      diamond(c, 0, h - 20, 38, 75, '#14153d')
      diamond(c, 0, h - 20, 32, 66, col)
      diamond(c, 0, h - 20, 22, 49, '#2d2450')
      diamond(c, 0, h - 20, 14, 31, '#ffffda')
      for (let n = 1; n < 16 && !calm; n++) {
        const q = (n * 0.367 + t * 0.6) % 1
        c.globalAlpha = Math.sin(q * Math.PI)
        diamond(
          c,
          Math.cos(n * 6.71 + t * 0.35) * (40 + n * 4),
          42 - q * 176,
          4,
          9,
          n % 2 ? color : '#fff5c4',
        )
      }
    } else if (dormant) {
      for (let n = 0; n < 4; n++) {
        const r = run.sites[n]
        diamond(c, (r.x - x) * 0.038, (r.y - y) * 0.05, 12, 17, r.active ? r.color : '#575570')
      }
    }
    c.restore()
  }
}
export function worldFX(c, scene, run, t, calm) {
  if (run.pulse) {
    const { x, y, reach, r } = run.pulse
    c.save()
    c.globalAlpha = (1 - reach / r) * (calm ? 0.52 : 1)
    ring(c, x, y, reach, '#ff892e99', 28)
    ring(c, x, y, reach, '#fff7b4', 7)
    ring(c, x, y, reach * 0.91, '#ffcb55', 4)
    for (let i = 0; i < 36; i++)
      diamond(
        c,
        x + Math.cos((tau * i) / 36) * reach,
        y + Math.sin((tau * i) / 36) * reach,
        7,
        17,
        '#fff9c5',
      )
    c.restore()
  }
  for (const f of scene.cleaves) {
    const q = f.age / f.life
    c.save()
    c.translate(f.x, f.y)
    c.rotate(f.angle)
    c.globalAlpha = (1 - q) * (calm ? 0.5 : 1)
    const rr = f.r * (0.63 + Math.sqrt(q) * 0.92)
    ring(c, q * 114, 0, rr, '#3583e599', 31, -1.85, 1.85)
    ring(c, q * 114, 0, rr, f.color, 9, -1.7, 1.7)
    ring(c, q * 114, 0, rr + 6, '#fffde9', 4, -1.31, 1.31)
    c.restore()
  }
}
export function guideHero(c, run, t, calm, p = run.player) {
  if (run.photo) return
  const v = run.view
  const x = (p.x - v.x) * v.zoom,
    y = (p.y - v.y) * v.zoom
  const s = destination(run)
  c.save()
  const scale = c.canvas.width / (v.w * v.zoom)
  c.setTransform(scale, 0, 0, scale, x * scale, y * scale)
  const rise = calm ? 0 : Math.sin(t * 4) * 2
  // A bright chevron stays the same size on every device.
  c.fillStyle = '#0e0829'
  c.beginPath()
  c.moveTo(-10, -36 + rise)
  c.lineTo(0, -25 + rise)
  c.lineTo(10, -36 + rise)
  c.lineTo(10, -40 + rise)
  c.lineTo(-10, -40 + rise)
  c.fill()
  c.fillStyle = '#fff3a2'
  c.beginPath()
  c.moveTo(-8, -38 + rise)
  c.lineTo(0, -29 + rise)
  c.lineTo(8, -38 + rise)
  c.fill()
  if (s && Math.hypot(s.x - p.x, s.y - p.y) * v.zoom > 175) {
    c.rotate(Math.atan2(s.y - p.y, s.x - p.x))
    c.translate(71, 0)
    c.beginPath()
    c.moveTo(10, 0)
    c.lineTo(-7, -9)
    c.lineTo(-3, 0)
    c.lineTo(-7, 9)
    c.closePath()
    c.lineWidth = 4
    c.strokeStyle = '#0b1138'
    c.stroke()
    c.fillStyle = s.color
    c.fill()
  }
  c.restore()
}

// Pass over the crowd once more for the tracked shrine. It stays readable
// behind a wall of enemies even when the dais itself is covered.
export function beaconLabel(c, run, t, calm) {
  if (run.photo) return
  const s = destination(run),
    v = run.view,
    p = run.player
  if (!s || !inView(v, s.x, s.y)) return
  const distance = Math.hypot(p.x - s.x, p.y - s.y)
  if (distance < siteRadius) return
  const x = Math.round((s.x - v.x) * v.zoom)
  const y = Math.round((s.y - v.y) * v.zoom)
  c.save()
  const scale = c.canvas.width / (v.w * v.zoom)
  c.setTransform(scale, 0, 0, scale, x * scale, y * scale)
  const r = Math.round(siteRadius * v.zoom)
  const phase = calm ? 0 : t * 0.38
  for (let n = 0; n < 4; n++) {
    const a = (n * tau) / 4 + phase
    ring(c, 0, 0, r, '#0e0c25', 5, a, a + 1.09)
    ring(c, 0, 0, r, s.color, 3, a, a + 1.09)
  }
  const ly = y - r < 124 ? r + 26 : -r - 26
  const lx = clamp(x, 124, v.w * v.zoom - 124) - x
  const title = s.name
  c.font = '24px "Jersey 10"'
  c.textAlign = 'center'
  const w = Math.round(c.measureText(title).width / 2) + 13
  c.fillStyle = '#0c0e32ed'
  c.fillRect(lx - w, ly - 15, 2 * w, 31)
  c.fillStyle = s.color
  c.fillRect(lx - w, ly + 15, 2 * w, 2)
  c.fillText(title, lx, ly + 7)
  diamond(c, 0, 0, 12, 19, '#151437')
  diamond(c, 0, 0, 9, 15, s.color)
  diamond(c, 0, 0, 4, 7, '#fffbd1')
  c.restore()
}
