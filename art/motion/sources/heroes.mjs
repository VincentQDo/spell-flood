// Regenerate with node art/motion/sources/heroes.mjs from the repository root.
// These are new poses of the component rig. There is no resampling of PNGs.
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { crc32 } from 'node:zlib'
import {
  roster,
  actions,
  directions,
  weapons,
  beats,
  pose,
} from '../../moonwell/sources/heroes/build.mjs'
import {
  PI,
  tau,
  sin,
  cos,
  abs,
  min,
  round,
  ink,
  light,
  clamp,
  saveStrip,
} from '../../moonwell/sources/pixels.mjs'

const root = new URL('../', import.meta.url)
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const rise = (t, start, end) => smooth((t - start) / (end - start))
const hit = (t, start, crest, end) => rise(t, start, crest) * (1 - rise(t, crest, end))
const wrap = (x) => x - Math.floor(x)

// At heel strike the boot is out in front. Scroll it backward at constant speed
// until toe-off. Hermite return matches that same velocity at BOTH ends, so a
// running foot doesn't reverse direction in one sample around a contact.
export function stride(t, run) {
  const stance = run ? 0.34 : 0.54
  const phase = wrap(t)
  const step = run ? 9.5 : 5.5
  if (phase < stance) {
    const f = phase / stance
    return {
      reach: step * (1 - 2 * f),
      lift: 0,
      toe: 1.55 * (1 - rise(f, 0, 0.24)) - 1.2 * rise(f, 0.75, 1),
      heel: 2.4 * rise(f, 0.66, 1),
    }
  }
  const u = (phase - stance) / (1 - stance)
  const l = (1 - stance) / stance
  const extension = smooth(u) + l * u * (1 - u) * (2 * u - 1)
  const flex = sin(PI * u) ** 2
  return {
    reach: step * (2 * extension - 1),
    lift: (run ? 9 : 5.7) * flex * (1.05 + 0.35 * cos(PI * u)),
    toe: -1.2 + 2.75 * rise(u, 0.16, 0.92),
    heel: 2.4 * (1 - rise(u, 0.1, 0.6)),
  }
}

function articulatedLeg(painter, foot, i, cx, cy, F, D, R, pal, boots, gold) {
  const { line, dot, path } = painter
  const x = round(48 + i * 5 * R + F * foot.reach)
  const y = round(75 + D * 0.5 * foot.reach - 2 * i * F - foot.lift)
  const hip = cx + R * 4 * i,
    waist = cy + 5
  const bend = 3.2 + foot.lift * 0.55
  const kneeX = round((hip + x) / 2 + F * bend)
  const kneeY = round((waist + y - 3) / 2 - foot.lift * 0.18 + D * bend * 0.35)
  const shin = [hip, waist, kneeX, kneeY, x, y - 4 - foot.heel]
  path(shin, ink, 4)
  path(shin, pal[1], 3)
  line(kneeX - 2, kneeY - 1, x - 2, y - 6 - foot.heel, pal[3], 1)
  const toeX = round(x + F * 4),
    toeY = round(y - 2 - foot.toe)
  line(x, y - 5 - foot.heel, x, y - 2 - foot.heel, boots[0], 3)
  line(x, y - 2 - foot.heel, toeX, toeY, ink, 3)
  line(x, y - 3 - foot.heel, toeX, toeY - 1, boots[2], 2)
  line(x - 2, y - 6 - foot.heel, x + 2, y - 6 - foot.heel, gold[3])
  line(x - 1, y - 4 - foot.heel, toeX - 1, toeY - 2, boots[4])
  dot(toeX - 1, toeY - 2, boots[5])
}

// A tethered hem. Each fold has its own travel time from the pinned shoulders.
function mantle(d, x, y, tail, endY, color, gold, back, travel, phase, furl) {
  const left = tail - 11,
    right = tail + 11
  const ripple = (k) => (travel ? 2.6 : 1.15) * sin(phase - 1.9 + k * 1.35)
  const a = endY + ripple(-1),
    b = endY + 4 + ripple(0),
    c = endY + ripple(1)
  const midX = (x + tail) * 0.5 - furl * 0.6
  const midY = (y + endY) * 0.5 - 1
  d.poly(
    [x - 7, y - 1, x + 7, y - 1, midX + 9, midY, right, c, tail, b, left, a, midX - 9, midY],
    color[0],
  )
  d.poly(
    [
      x - 6,
      y - 1,
      x + 6,
      y - 1,
      midX + 8,
      midY,
      right - 2,
      c - 1,
      tail,
      b - 2,
      left + 2,
      a - 1,
      midX - 8,
      midY,
    ],
    color[2],
  )
  for (let i = -1; i <= 1; i++) {
    const base = i < 0 ? a : i > 0 ? c : b
    d.path([x + i * 3, y, midX + i * 5, midY, tail + i * 7, base - 3], color[i === -1 ? 4 : 1], 1)
  }
  d.path([left + 2, a - 1, tail, b - 1, right - 2, c - 1], gold[3])
  d.dot(tail, b - 1, gold[5])
  if (back) d.diamond(x, y + 5, 2, 3, gold[4])
}

// These cues are fixed to the hand and heel. World-space blasts and warning
// zones are painted by the game. Confine the accents to one hero silhouette.
function handArc(d, hand, h, tint, u, flip, phase) {
  if (!hand || u <= 0 || u >= 1) return
  const q = sin(u * PI)
  const [x, y] = hand
  const radius = 12 + 8 * u
  const points = []
  for (let j = 0; j <= 10; j++) {
    const fraction = j / 10
    const a = -PI * 0.7 + u * 2.3 + (fraction - 1) * 1.7
    const r = h === 4 ? radius + sin(j * 3.5 + phase) * 2 : radius
    points.push(x + flip * r * cos(a), y + r * sin(a))
  }
  d.path(points, tint, 1, round(125 * q))
  d.path(points.slice(6), light, 0, round(222 * q))
  const tip = points.slice(-2)
  d.shine(clamp(tip[0], 4, 91), clamp(tip[1], 4, 91), 1 + q * 2, tint, round(255 * q))
  for (let j = 0; j < 4; j++) {
    const a = phase + j * 1.48
    const x1 = clamp(x + cos(a) * (10 + 8 * u), 5, 90),
      y1 = clamp(y + sin(a) * (10 + 6 * u), 5, 90)
    const alpha = round(q * (150 + 20 * j))
    if (h === 0) d.shine(x1, y1, (j % 2) + 1, tint, alpha)
    if (h === 1) d.line(x1, y1, x1 - 3 * flip, y1 + 2, tint, 1, alpha)
    if (h === 2) d.diamond(x1, y1, 1, 2, tint, alpha)
    if (h === 3) d.poly([x1, y1, x1 - 2, y1 - 2, x1 + 2, y1 - 3], tint, alpha)
    if (h === 4) d.path([x1 + 2, y1 - 4, x1 - 1, y1, x1 + 3, y1 - 1, x1, y1 + 3], tint, 0, alpha)
  }
}

function signature(d, hand, h, t, phase, flip, blast, tint) {
  const [x, y] = hand
  // Orin's three rotating comet pairs. Each pair peels away on one of the
  // three Starfall beats, growing fainter and shorter as its head escapes.
  if (h === 0) {
    const u = wrap(3 * t),
      radius = 17 + 21 * u,
      strength = 1 - smooth(u)
    for (let sign of [0, 1]) {
      const a = phase * 1.5 + PI * sign
      const point = (j) => [
        48 + (radius - j * 0.8) * cos(a - j * 0.11),
        54 + (radius - j * 0.8) * 0.59 * sin(a - j * 0.11),
      ]
      for (let j = 10; j > 0; j--) {
        d.line(
          ...point(j),
          ...point(j - 1),
          j > 4 ? tint : 0x9ffaff,
          j < 3 ? 1 : 0,
          round((194 * strength * (12 - j)) / 11),
        )
      }
      d.shine(...point(0), 3.2 + 1.8 * blast, light, round(246 * strength))
    }
  }
  // Briar braces the bow. Five flecks curl up the string, then shoot out
  // in a fan, each with a different length and release trail.
  if (h === 1) {
    for (let i = -2; i <= 2; i++) {
      const wind = 1 - rise(t, 0.35, 0.6875)
      const u = rise(t, 0.6875, 1)
      const opacity = rise(t, 0.05 + abs(i) * 0.035, 0.49) * (1 - u)
      if (!opacity) continue
      const a = i * 0.45 - 1.46
      const len = 12 + u * (28 - 4 * abs(i))
      const xx = clamp(x + flip * (cos(a) * len + 3 * wind), 7, 88)
      const yy = clamp(y + sin(a) * len + i * wind * 5, 10, 86)
      d.line(
        xx,
        yy,
        xx + wind * 4 * flip,
        yy + 8 * wind + 10 * u,
        0x7aff90,
        0,
        round(150 * opacity),
      )
      d.poly([xx, yy - 3, xx + 2, yy, xx - 1, yy + 3, xx - 2, yy + 1], tint, round(233 * opacity))
      d.line(xx, yy - 1, xx - 1, yy + 2, light, 0, round(248 * opacity))
    }
  }
  // Valka's shield crest is broken at the top to keep her eyes legible.
  if (h === 2) {
    for (let sign of [-1, 1]) {
      const radius = 25 + blast * 6 + 1.6 * cos(phase)
      const point = (u, v) => [48 + sign * radius * u, 51 + radius * v]
      const strength = round(106 + 92 * blast)
      const shield = [
        ...point(0.61, -0.54),
        ...point(1, -0.39),
        ...point(0.84, 0.32),
        ...point(0.37, 0.74),
      ]
      d.path(shield, tint, 1, strength)
      d.path(shield, light, 0, strength)
      const p = point(1, -0.39)
      d.diamond(...p, 3, 5, tint, strength)
      d.shine(...p, 2, light)
      d.line(...point(0.64, 0.59), ...point(0.39, 0.82), tint, 0, strength)
    }
  }
  // Yuzu's Foxfire has two tails of flame that orbit the knees and turn
  // upward. Phases are opposed, so their tips never cross the face together.
  if (h === 3) {
    for (let sign of [-1, 1]) {
      const a = phase + sign * PI * 0.5
      const px = 48 + sign * (29 + sin(a) * 5),
        py = 54 + sin(a) * 14
      const flame = sign === 1 ? tint : 0x81fffe
      for (let j = 9; j > 0; j--) {
        const p = a - j * 0.16
        d.oval(
          48 + sign * (29 + sin(p) * 5),
          54 + sin(p) * 14 - j * 0.78,
          2 - j * 0.18,
          2 - j * 0.2,
          flame,
          round((152 * (10 - j)) / 10),
        )
      }
      d.poly(
        [
          px - 4,
          py,
          px + 2 * sign,
          py - 10,
          px + 1,
          py - 6,
          px + 4,
          py - 3,
          px + 2,
          py + 3,
          px - 3,
          py + 3,
        ],
        flame,
        208,
      )
      d.oval(px, py, 2, 3, light)
      d.shine(px + 2 * sign, py - 12, 1 + blast, tint, 187)
    }
  }
  // Raik's discharge follows curved paths between both gloves and the air.
  if (h === 4) {
    for (let sign of [-1, 1]) {
      const strength = round(45 + blast * 192)
      const points = []
      const px = 48 + sign * 21
      for (let j = 0; j <= 10; j++) {
        const u = j / 10
        const len = 12 * sin(u * PI) + 6 * blast
        points.push(
          px + sign * len + 4 * sin(phase * 5 + j * 2.3),
          55 - 34 * u + 4 * cos(phase * 3 + j * 2),
        )
      }
      d.path(points, tint, 1, round(strength * 0.58))
      d.path(points, light, 0, strength)
      d.shine(...points.slice(-2), 1.5 + blast * 3, light, strength)
    }
  }
}

export function motionRig(h, dir, act, index, n, weapon) {
  const t = index / n,
    end = index / (n - 1),
    phase = t * tau
  const walk = act === 1,
    run = act === 2,
    travel = walk || run
  const dash = act === 3,
    attack = act === 4,
    skill = act === 5
  const F = sin((dir * PI) / 4),
    facing = dir > 4 ? -1 : 1
  const pulse = dash ? hit(end, 0.08, 0.46, 0.88) : 0
  const brace = dash ? hit(end, -0.1, 0.14, 0.32) + hit(end, 0.68, 0.85, 1.03) : 0
  const jolt = act === 6 ? hit(end, -0.1, 0.23, 0.87) : 0
  const cheer = act === 7 ? rise(end, 0.1, 0.54) : 0
  const collapse = act === 8 ? rise(end, 0.02, 0.73) : 0
  const inertia = [0.78, 0.96, 1.24, 0.84, 1][h]
  const release = weapon ? weapon.release / (n - 1) : 0.48
  const twice = weapon?.id === 'drum' || weapon?.id === 'tonfa'
  const tempo = twice && end < (release + 0.29) * 0.5
  const arcStart = tempo ? 0.1 : release - 0.13
  let raise = cheer,
    blast = 0,
    prep = 0,
    swing = 0,
    hover = 0,
    rebound = 0
  if (attack) {
    const family = weapon?.mode ?? 0
    const power = hit(end, release - 0.24, release, 0.99) + (twice ? hit(end, 0.04, 0.29, 0.46) : 0)
    const distance = family === 1 ? 0.46 : family === 2 ? 0.72 : 0.96
    swing = power * distance
    prep =
      hit(end, twice ? 0.28 : 0, release - 0.175, release) +
      (twice ? hit(end, 0.01, 0.15, 0.29) : 0)
    raise = prep * [0.24, 0.78, 0.54][family] + 0.12 * power
    rebound = hit(end, release, release + 0.09, 0.97) + (twice ? hit(end, 0.29, 0.38, 0.49) : 0)
    blast =
      hit(end, release - 0.05, release, release + 0.22) + (twice ? hit(end, 0.24, 0.29, 0.45) : 0)
    if (family === 1) hover = hit(end, 0.03, release - 0.12, 0.92) * 3
  } else if (skill) {
    // Timings are aligned with TIMING in src/heroes.js.
    const u = h === 0 ? wrap(3 * t) : h === 4 ? wrap(t / 0.35) : t
    const discharge = 1 - rise(u, 0, 0.68) + rise(u, 0.76, 1)
    blast =
      h === 1 ? hit(t, 0.55, 0.6875, 0.96) : h === 4 && t > 0.7 ? 1 - rise(t, 0.7, 0.98) : discharge
    swing =
      h === 1
        ? hit(t, 0.38, 0.6875, 1)
        : h === 4
          ? 0.25 + 0.72 * blast
          : h === 2
            ? 0.74
            : h === 3
              ? 0.34 * (1 + sin(phase))
              : 0.4 * blast
    prep = h === 1 ? hit(t, 0, 0.52, 0.6875) : h === 4 ? 0.5 - blast * 0.5 : 0
    raise =
      h === 2
        ? 0.54 + 0.16 * sin(phase)
        : h === 1
          ? hit(t, 0, 0.53, 1)
          : h === 4
            ? 0.2
            : 0.71 + 0.22 * cos(phase)
    hover =
      h === 0 ? 5 + 1.8 * cos(phase * 3) : h === 3 ? 3 + 2 * cos(phase) : h === 4 ? 2 * blast : 0
  }
  const wave = travel ? cos(phase + 0.3) : 0
  const landing = travel ? cos(2 * phase - (run ? 0.68 : 1.08) * PI) : 0
  const breath = act === 0 ? sin(phase) : 0
  const wobble = travel ? 1.12 * sin(phase - 0.33) : -3 * jolt + 0.62 * breath
  const bounce = run ? 1.3 - 2.1 * landing : walk ? 0.42 - 0.83 * landing : 0
  const lift =
    bounce + 2.2 * pulse - 5 * brace + hover - 8 * collapse + 0.72 * cheer * sin(end * PI)
  const lean =
    (run ? 4 : walk ? 1.7 : 6 * pulse) -
    5 * jolt +
    4 * swing -
    2 * prep +
    2 * collapse -
    rebound * 1.44 * inertia
  const flick = sin(phase - 0.67) * (travel ? 2.2 : 1.12)
  const sway = sin(2 * phase - 0.95) * (run ? 1.5 : 0.64)
  const left = travel ? stride(t, run) : null,
    right = travel ? stride(t + 0.5, run) : null
  return {
    wave,
    wobble,
    raise,
    swing,
    prep,
    blast,
    hover,
    lift,
    lean,
    blink: t >= 0.75 && t < 0.83,
    twinkle: t < 0.09 || (t > 0.58 && t < 0.66),
    headX: round(-F * 0.76 * (sway + rebound) + breath * 0.7),
    headY: round(0.4 * landing + sin(phase - 0.5) * 0.48 + rebound * 1.25),
    furl: -F * 1.8 * rebound + facing * flick,
    hem: sway * 0.8 - 1.8 * rebound,
    tail: (i) => 0.18 * sin(phase * 2 - i * 0.78) + 0.09 * pulse * i,
    ear: (i) => round(0.95 * sin(phase * 2 - i * 0.67) + 0.5 * rebound),
    crest: round(facing * (0.85 * flick - 0.9 * pulse + rebound)),
    crestY: round(0.72 * sway - 0.5 * wave + rebound),
    sweep: (0.11 * sway + 0.34 * rebound - 0.19 * prep) * inertia,
    reach: (i) => i * 0.95 * flick + F * 0.32 * wave - (i > 0 ? 2.4 : 0.8) * rebound,
    wrist: (i) => 1.35 * sin(phase - 1.12 + i * 0.92) + 1.7 * rebound - 1.4 * i * brace,
    cloth: (u, k) => u * (sin(phase * 2 - u * 5.25 - k * 0.47) * 1.8 + rebound * 1.7),
    leg(d, i, ...p) {
      articulatedLeg(d, i > 0 ? left : right, i, ...p)
    },
    cloak(...args) {
      mantle(...args, travel, phase, this.furl)
    },
    accents(d, cx, cy, hx, hy, F, D, R, spark) {
      const tint = weapon ? parseInt(weapon.color.slice(1), 16) : spark
      if (skill) signature(d, this.hand, h, t, phase, facing, blast, tint)
      if (attack) {
        const after = tempo ? 0.48 : min(0.99, release + 0.31)
        handArc(d, this.hand, h, tint, (end - arcStart) / (after - arcStart), facing, phase)
      }
      if (travel) {
        // Tiny boot dust settles before the next ground contact.
        for (const i of [1, -1]) {
          const u = wrap(t + (i > 0 ? 0 : 0.5))
          if (u >= 0.32) continue
          const f = u / 0.32
          for (let k = 0; k < (run ? 4 : 2); k++) {
            const spread = (k - 1.5) * (2 + 3 * f)
            const x = 48 + 5 * i * R - F * f * 19 + spread * R
            const y = 76 - 2 * i * F - D * f * 10 - f * (2 + k * 1.65)
            d.line(x, y, x - F * (1.6 + 2 * f), y - D * f, tint, 0, round(158 * (1 - f) ** 0.7))
          }
        }
      }
      if (dash) {
        for (let j = 0; j < 7; j++) {
          const r = sin(PI * end)
          const side = (j - 3) * 3
          const x = 48 - F * (8 + 18 * end) + R * side,
            y = 50 - D * (8 + 13 * end) + side
          const xx = clamp(x - F * (4 + j * 1.5) * r, 2, 93),
            yy = clamp(y - D * (5 + j) * r, 2, 93)
          d.line(
            x,
            y,
            xx,
            yy,
            j % 3 ? tint : light,
            j % 3 === 0 ? 1 : 0,
            round((0.45 + 0.43 * pulse) * r * 255),
          )
          if (j % 2 === 0) d.shine(clamp(xx, 4, 91), clamp(yy, 4, 91), 2, tint, round(221 * r))
        }
      }
      if (act === 6 && end < 0.6) {
        const u = end / 0.6
        for (let j = 0; j < 5; j++) {
          const a = PI * (0.14 + j * 0.18),
            l = 12 + 16 * u
          d.line(
            hx + cos(a) * l,
            hy - sin(a) * l,
            hx + cos(a) * (l + 4),
            hy - sin(a) * (l + 4),
            0xff9763,
            1,
            round(236 * sin(PI * u)),
          )
        }
      }
      if (act === 8 && h === 1) {
        // A torn leaf floats off Briar's hood, following her down even
        // after her weight has settled on the forward knee.
        const x = 48 - facing * (13 + 14 * end + 5 * sin(phase * 1.8))
        const y = 28 + end * (40 + 8 * end)
        const tilt = facing * 2.7 * cos(phase * 1.5)
        const alpha = round(221 * (1 - rise(end, 0.8, 1)))
        d.poly([x - tilt, y - 3, x + 2, y, x + tilt, y + 3, x - 2, y + 1], tint, alpha)
        d.line(x - tilt, y - 2, x + tilt, y + 3, 0x44b44e, 0, alpha)
      }
      if (!travel && !dash && this.hand) {
        // A glint moves across the grip. It is faint between releases.
        const [x, y] = this.hand
        const a = phase * 2 - h * 0.42
        const u = x + facing * (4 + 3 * cos(a)),
          v = y - 8 + sin(a) * 5
        const shine = (0.35 + 0.65 * (cos(phase - 0.34) + 1) * 0.5) * (1 - collapse)
        if (shine > 0.08) d.shine(u, v, 1 + (blast + shine) * 1.45, tint, round(shine * 205))
      }
    },
  }
}

function generate() {
  const clips = {}
  function strip(key, h, face, action, total, fps, loop, loadout) {
    const file = new URL(key + '.png', root)
    mkdirSync(new URL('./', file), { recursive: true })
    const grip = []
    const frames = Array.from({ length: total }, (_, j) => {
      const rig = motionRig(h, face, action, j, total, loadout)
      const frame = pose(h, face, action, j, total, loadout, rig)
      grip.push(...rig.hand)
      return frame
    })
    if (new Set(frames.map((frame) => crc32(frame.px))).size !== total)
      throw Error('Repeated cell in ' + key)
    const borders = saveStrip(file, frames)
    if (borders || frames.some((r) => r.clipped()))
      throw Error('Artwork cropped ' + key + ' ' + borders)
    const meta = (clips[key] = {
      w: 96,
      h: 96,
      n: total,
      origin: [0.5, 0.78125],
      loop,
      grip,
      ms: Array(total).fill(1000 / fps),
    })
    if (loadout) meta.releaseFrame = loadout.release
  }
  for (const [h, [actor, , skillN, skillRate]] of roster.entries()) {
    for (const [a, [action, n, fps]] of actions.entries()) {
      const loop = a < 3 || (a === 5 && (h === 2 || h === 3))
      for (const [face, dir] of directions.entries()) {
        strip(
          'heroes/' + actor + '/' + action + '-' + dir,
          h,
          face,
          a,
          2 * (n || skillN),
          2 * (fps || skillRate),
          loop,
        )
      }
    }
  }
  const rates = [24, 22, 28, 30, 24, 30, 20, 22, 27, 30, 22, 24, 30, 26, 30]
  for (const [i, w] of weapons.entries()) {
    const h = roster.findIndex((r) => r[0] === w.hero)
    const [release, mode] = beats[i]
    for (const [face, dir] of directions.entries()) {
      strip('loadouts/' + w.id + '/' + dir, h, face, 4, 32, 2 * rates[i], false, {
        ...w,
        release: release * 2,
        mode,
      })
    }
  }
  writeFileSync(new URL('heroes.json', root), JSON.stringify(clips) + '\n')
  console.log(
    Object.keys(clips).length,
    'clips',
    Object.values(clips).reduce((s, r) => s + r.n, 0),
    'frames',
  )
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) generate()
