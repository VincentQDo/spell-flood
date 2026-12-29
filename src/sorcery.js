// AOE artwork is painted once per animation frame onto a small transparent
// sprite. Even a room full of overlapping casts only needs a blit per spell.
const TAU = 2 * Math.PI
const R = 72
const PAD = 84
const FRAMES = 16
const sprites = new Map()
const { cos, sin, floor, round, min, max } = Math
const clamp = (v) => min(1, max(0, v))
const out = (t) => 1 - (1 - clamp(t)) ** 3

// An indexed sequence keeps individual fragments continuous across frames.
function noise(i) {
  const v = Math.sin(i * 13.724 + 13.2) * 9176.132
  return v - floor(v)
}

function disk(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}

function ring(c, r, width, color, a = 0, span = TAU) {
  c.beginPath()
  c.arc(0, 0, r, a, a + span)
  stroke(c, color, width)
}

function stroke(c, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function halo(c, r, color) {
  const light = c.createRadialGradient(0, 0, 0, 0, 0, r)
  light.addColorStop(0, color + '75')
  light.addColorStop(0.54, color + '36')
  light.addColorStop(1, color + '00')
  c.fillStyle = light
  c.fillRect(-r, -r, r * 2, r * 2)
}

function path(c, color, ...xy) {
  c.beginPath()
  for (let i = 0; i < xy.length; i += 2) c.lineTo(round(xy[i]), round(xy[i + 1]))
  c.closePath()
  c.fillStyle = color
  c.fill()
}

function star(c, x, y, r, color) {
  x = round(x)
  y = round(y)
  r = max(1, round(r))
  const w = max(1, round(r * 0.29))
  path(
    c,
    color,
    x - r,
    y,
    x - w,
    y - w,
    x,
    y - r - 1,
    x + w,
    y - w,
    x + r,
    y,
    x + w,
    y + w,
    x,
    y + r + 1,
    x - w,
    y + w,
  )
  c.fillRect(x, y, 1, 1)
}

function blast(c, t, calm) {
  const spread = out(t * 1.32)
  const fade = clamp((1 - t) * 1.75)
  halo(c, R, '#ff4d13')
  c.globalAlpha = clamp(1 - t * 1.53)
  ring(c, R - 1, 2, '#ffc754')
  disk(c, 0, 0, R, '#ff511720')

  // A pressure front splits into hot, staggered arcs as it dissipates.
  const front = R * (0.17 + 0.83 * out(t * 1.82))
  c.globalAlpha = clamp(1.23 - 1.74 * t)
  ring(c, front, 7, '#fc48377d')
  ring(c, front, 2, '#ffe57e')
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7 + t * 0.18
    ring(c, front * 0.89, 2, '#ffad4f', a, 0.18 + noise(i) * 0.42)
  }

  // The leading edge of each fireball splits into smaller licks. Dark red
  // undersides are deliberately distinct from the yellow rim of the blast.
  c.globalAlpha = fade
  for (let i = 0; i < 13; i++) {
    const a = (TAU * (i + noise(i) * 0.49)) / 13
    const dist = (13 + 53 * spread) * (0.73 + 0.27 * noise(i + 15))
    const w = (6 + noise(i + 57) * 7) * (1 - 0.89 * t)
    const h = w * (1.8 + noise(i + 75))
    c.save()
    c.translate(cos(a) * dist, sin(a) * dist - 10 * t * t)
    c.rotate(a + (noise(i + 12) - 0.5) * 0.39)
    path(c, '#92224dbf', -h, 1, -w, -w, 0, -w, w, 0, 0, w, -w, w)
    path(
      c,
      '#fc4624',
      -h,
      0,
      -w,
      -w * 0.7,
      -w * 0.2,
      -w,
      w * 0.25,
      -w * 0.28,
      w * 1.5,
      -w * 0.6,
      w,
      0,
      w * 1.9,
      w * 0.38,
      0,
      w,
      -w,
      w * 0.4,
    )
    path(
      c,
      '#ff962c',
      -h * 0.83,
      0,
      -w,
      -w * 0.5,
      w * 0.58,
      -w * 0.22,
      0,
      w * 0.18,
      w,
      w * 0.36,
      -w * 0.4,
      w * 0.64,
    )
    path(c, '#ffeb7b', -h * 0.72, 0, -w * 0.88, -w * 0.23, 0, w * 0.21, -w, w * 0.34)
    c.restore()
  }
  if (!calm) {
    for (let i = 0; i < 36; i++) {
      const a = i * 2.4
      const r = (8 + 66 * spread) * (0.4 + 0.63 * noise(i + 22))
      const x = round(cos(a) * r),
        y = round(sin(a) * r - 18 * t + 13 * t * t)
      const k = i % 3 === 0 ? 3 : 1
      c.fillStyle = i % 2 ? '#ff9350' : '#ffec88'
      c.fillRect(x, y, k, k + 1)
      if (i % 3 === 0) c.fillRect(x + 1, y - 2, 1, 2)
    }
    c.globalAlpha = clamp(1 - 2.3 * t)
    star(c, 0, 0, 24 * (1 - t), '#fff4ad')
    ring(c, 8 + 29 * spread, 4, '#ffdd74')
  }
}

function snow(c, x, y, r, a) {
  c.beginPath()
  for (let j = 0; j < 6; j++) {
    const angle = a + (j * TAU) / 6
    const dx = cos(angle) * r,
      dy = sin(angle) * r
    c.moveTo(x, y)
    c.lineTo(x + dx, y + dy)
    c.moveTo(x + dx * 0.8 - dy * 0.3, y + dy * 0.8 + dx * 0.3)
    c.lineTo(x + dx * 0.54, y + dy * 0.54)
    c.lineTo(x + dx * 0.8 + dy * 0.3, y + dy * 0.8 - dx * 0.3)
  }
  stroke(c, '#d4ffff', r > 12 ? 1.75 : 1.12)
}

function frost(c, t, calm) {
  c.globalAlpha = clamp(1.1 - t)
  halo(c, R, '#36aaff')
  disk(c, 0, 0, R, '#279afe29')
  ring(c, R - 1, 2, '#88eeff')
  const progress = out(3 * t + 0.08)
  const radius = (20 + 49 * progress) * (1 - 0.09 * t * t)
  c.globalAlpha = clamp(1.15 - t)
  c.beginPath()
  for (let i = 0; i <= 6; i++) {
    const a = (i * TAU) / 6 - Math.PI / 2
    c.lineTo(cos(a) * radius, sin(a) * radius)
  }
  stroke(c, '#96ddff', 1.5)
  // Six primary shards and smaller satellite crystals fracture from below.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18 - 0.25) * TAU
    const main = i % 3 === 0
    const q = clamp((t - 0.4 - noise(i) * 0.21) * 2.55)
    if (q >= 1) continue
    const w = (main ? 6.5 : 3.5) * (1 - q * 0.7)
    const tip = main ? radius : radius * (0.59 + noise(i + 73) * 0.28)
    const base = (main ? 10 : 16) + q * 26
    const joint = base + (tip - base) * 0.56
    c.globalAlpha = (1 - q) * (main ? 0.94 : 0.78)
    c.save()
    c.rotate(a)
    path(c, '#3265da', base, 0, joint, -w, tip, 0, joint, w)
    path(c, '#62caff', base, 0, joint, -w, tip, 0)
    path(c, '#a5f6ff', joint, -w, tip, 0, joint + 3, 0)
    path(c, '#edfaff', joint - 1, 1, tip, 0, joint, w * 0.63)
    path(c, '#82daff', base + 2, 0, joint + 4, w * 0.53, joint, w)
    if (main) {
      path(c, '#72d7ff', joint - 7, 0, joint + 8, -14, joint, -2)
      path(c, '#ccfaff', joint - 7, 0, joint + 8, 14, joint, 2)
      star(c, tip, 0, 3, '#edffff')
    }
    c.restore()
  }
  c.globalAlpha = clamp((1 - t) * 1.85)
  snow(c, 0, 0, 13 + 12 * progress, Math.PI / 2)
  if (!calm) {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + 0.2 * t
      const r = (21 + 53 * out(1.9 * t)) * (0.52 + 0.45 * noise(i))
      const x = round(cos(a) * r),
        y = round(sin(a) * r + 14 * t * t)
      if (i % 5 === 0) snow(c, x, y, 4 + noise(i) * 3, t * 1.5)
      else if (i % 3 === 0) star(c, x, y, 2, '#c6ffff')
      else {
        c.fillStyle = '#a3d9ff'
        c.fillRect(x, y, 2, 2)
      }
    }
  }
}

function ribbon(c, angle, radius, start, end, width, color) {
  c.beginPath()
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 32; j++) {
      const k = side < 0 ? j / 32 : 1 - j / 32
      const u = start + (end - start) * k
      const a = angle + 3.3 * u
      const r = 8 + (radius - 8) * u * u + side * width * sin(k * Math.PI)
      c.lineTo(round(cos(a) * r), round(sin(a) * r))
    }
  }
  c.fillStyle = color
  c.fill()
}

function vortex(c, t, calm) {
  const fade = clamp((1 - t) * 1.8)
  c.globalAlpha = clamp(1.06 - t * 1.65)
  ring(c, R - 1, 2, '#ff85cf')
  disk(c, 0, 0, R, '#55106e47')
  const radius = R * (1 - 0.87 * t * t)
  c.globalAlpha = fade
  halo(c, radius, '#cf2ccc')
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 - 3.6 * t
    ribbon(c, a - 0.57, radius, 0.44, 0.93, 1.35, '#dc65ed9e')
    ribbon(c, a - 0.73, radius, 0.53, 0.84, 0.6, '#ffb3e0b6')
    ribbon(c, a, radius, 0, 1, 8, '#3f126fc7')
    ribbon(c, a + 0.05, radius, 0.07, 1, 5, '#cf35ad')
    ribbon(c, a + 0.09, radius, 0.31, 0.96, 2.4, '#ff80cf')
    ribbon(c, a + 0.12, radius, 0.56, 0.87, 1, '#ffe4ff')
  }
  if (!calm) {
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4 - 3.6 * t
      const r = (0.33 + 0.64 * noise(i)) * radius
      const x = round(cos(a) * r),
        y = round(sin(a) * r)
      if (i % 4 === 0) star(c, x, y, 3, '#ffdfec')
      else {
        c.fillStyle = i % 2 === 0 ? '#ef60ed' : '#c894ff'
        c.fillRect(x, y, 2, 2)
      }
    }
  }
  // The singularity eclipses its own ribbons, leaving a bright sliver of rim.
  const r = 12 * (1 - 0.7 * t * t)
  disk(c, 0, 0, r + 2.7, '#f457c3')
  disk(c, -1, -1, r + 1, '#ffc3eb')
  disk(c, 0, 0, r, '#13072e')
  c.save()
  c.rotate(-0.34)
  c.beginPath()
  c.ellipse(0, 0, 2 * r, 0.43 * r, 0, 0, Math.PI)
  stroke(c, '#ff98d8', 2)
  star(c, 0, 0, r * 0.55, '#ffedf8')
  c.restore()
}

// Bucket the bolt art by length. Only the narrow channel is cached, and the
// blit maps its endpoints precisely onto the actual jump, even for short arcs.
function channel(d, seed, pulse, calm) {
  const key = 'arc-' + d + '-' + seed + '-' + pulse
  if (sprites.has(key)) return sprites.get(key)
  const image = document.createElement('canvas')
  image.width = (d + 24) * 0.75
  image.height = 90
  const c = image.getContext('2d', { willReadFrequently: true })
  c.translate(9, 45)
  c.scale(0.75, 0.75)
  const n = max(3, Math.ceil(d / 16))
  c.lineJoin = 'round'
  // The main channel stays anchored. Only the small lateral discharges crackle.
  const main = new Path2D()
  const forks = new Path2D()
  main.moveTo(0, 0)
  for (let i = 1; i < n; i++) {
    const x = round((d * i) / n)
    const y = round((noise(seed + i) - 0.5) * min(d * 0.2, calm ? 10 : 25))
    main.lineTo(x, y)
    if (calm) continue
    main.lineTo(x - 3, y + round((noise(seed + i * 31 + pulse) - 0.5) * 10))
    if (i % 3 === 1) {
      const h = (i % 2 ? 1 : -1) * (21 + noise(seed + i + pulse) * 18)
      const reach = min(d - x + 8, 33)
      forks.moveTo(x, y)
      forks.lineTo(x + reach * 0.42, y + h * 0.53)
      forks.lineTo(x + reach * 0.28, y + h * 0.48)
      forks.lineTo(x + reach, y + h)
      forks.moveTo(x + reach * 0.42, y + h * 0.53)
      forks.lineTo(x - 2, y + h * 0.72)
    }
  }
  main.lineTo(d, 0)
  if (!calm) {
    c.strokeStyle = '#8941fd47'
    c.lineWidth = 17
    c.stroke(main)
    c.lineWidth = 5
    c.stroke(forks)
    c.strokeStyle = '#e5b3ff'
    c.lineWidth = 2.2
    c.stroke(forks)
  }
  c.strokeStyle = '#c67bff'
  c.lineWidth = calm ? 4 : 7
  c.stroke(main)
  c.strokeStyle = '#fffaff'
  c.lineWidth = 3.2
  c.stroke(main)
  sprites.set(key, image)
  return image
}

function lightning(c, f, t, calm) {
  const dx = f.tx - f.x,
    dy = f.ty - f.y
  const d = Math.hypot(dx, dy)
  const seed = f.seed | 0
  const pulse = calm ? -1 : floor(t * 4)
  const fade = clamp((1 - t) * 1.4)
  c.translate(round(f.x), round(f.y))
  c.rotate(Math.atan2(dy, dx))
  c.globalAlpha *= fade * (calm ? 0.48 : 0.9)
  if (d > 1) {
    const size = d < 65 ? 48 : d < 130 ? 96 : d < 240 ? 176 : d < 400 ? 320 : 512
    const image = channel(size, calm ? 0 : seed & 3, pulse, calm)
    c.imageSmoothingEnabled = false
    if (seed & 4) c.scale(1, -1)
    const pad = (12 * d) / size
    c.drawImage(image, -pad, -60, d + 2 * pad, 120)
  }
  if (calm) return
  c.translate(d, 0)
  // An end spark can repeat on dozens of chain links in a single frame.
  const index = floor(t * 10)
  const key = 'tip-' + (f.color || '') + index
  let tip = sprites.get(key)
  if (!tip) {
    tip = document.createElement('canvas')
    tip.width = tip.height = 82
    const ctx = tip.getContext('2d', { willReadFrequently: true })
    ctx.translate(41, 41)
    const fraction = (index + 0.5) / 10
    const size = clamp((1 - fraction) * 1.4)
    star(ctx, 0, 0, 15 * size, f.color || '#ca79ff')
    star(ctx, 0, 0, 10 * size, '#fffdff')
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4
      const r = (9 + 26 * out(fraction)) * (0.73 + noise(i) * 0.37)
      ctx.fillStyle = i % 2 ? '#e2a7ff' : '#fff2ff'
      ctx.fillRect(round(cos(a) * r), round(sin(a) * r), 3, 3)
    }
    sprites.set(key, tip)
  }
  c.rotate(seed & 7)
  c.drawImage(tip, -41, -41)
}

function sprite(kind, t, calm) {
  // One static pose per kind in reduced motion. No moving outer rings or debris.
  const index = calm ? -1 : min(FRAMES - 1, floor(t * FRAMES))
  const key = kind + index
  if (sprites.has(key)) return sprites.get(key)
  const image = document.createElement('canvas')
  image.width = image.height = 2 * PAD
  const c = image.getContext('2d', { willReadFrequently: true })
  c.translate(PAD, PAD)
  const age = calm ? 0.25 : index / (FRAMES - 1)
  if (kind === 'blast') blast(c, age, calm)
  if (kind === 'frost') frost(c, age, calm)
  if (kind === 'vortex') vortex(c, age, calm)
  sprites.set(key, image)
  return image
}

export function warmSorcery(frame, cache) {
  for (const kind of ['blast', 'frost', 'vortex']) {
    const image = sprite(kind, (frame + 0.5) / FRAMES, false)
    cache?.region(image)
  }
  for (const size of [48, 96, 176]) {
    const image = channel(size, frame & 3, frame >> 2, false)
    cache?.region(image)
  }
}

export function drawSorcery(c, f, calm) {
  if (f.age >= f.life || f.age < 0) return
  const t = f.age / f.life
  c.save()
  if (f.kind === 'arc') lightning(c, f, t, calm)
  else {
    const radius = round((f.r * PAD) / R)
    const image = sprite(f.kind, t, calm)
    c.translate(round(f.x), round(f.y))
    // Seeded reflections vary simultaneous casts without making more sprites.
    if (!calm) c.scale(f.seed & 1 ? -1 : 1, f.seed & 2 ? -1 : 1)
    c.imageSmoothingEnabled = false
    c.globalAlpha *= calm ? 0.45 * (1 - t) : 0.84 * clamp((1 - t) * 4)
    c.drawImage(image, -radius, -radius, 2 * radius, 2 * radius)
  }
  c.restore()
}
