// A stage illustration for the choice mock. This clock never ticks the campaign.
import { equippedFrame } from '../../src/heroFrames.js'
import { clipMeta } from '../../src/moonwell.js'

const cyan = '#56ecff'
const gold = '#ffce61'
const rose = '#ff7af3'
const tau = Math.PI * 2
const clamp = (x) => Math.max(0, Math.min(1, x))

function glow(c, x, y, r, color) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color + 'aa')
  light.addColorStop(1, color + '00')
  c.fillStyle = light
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

function oval(c, x, y, w, h, color, width = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  if (width) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

function star(c, x, y, r, color) {
  c.fillStyle = color
  for (let i = -r; i <= r; i++) {
    const w = Math.round(r * (1 - Math.sqrt(Math.abs(i) / r)) ** 2)
    c.fillRect(Math.round(x) - w, Math.round(y) + i, 2 * w + 1, 1)
  }
}

function bolt(c, x, y, dx, dy, color) {
  for (let i = 6; i > 0; i--) {
    c.fillStyle = color
    c.globalAlpha = (7 - i) / 8
    c.fillRect(Math.round(x - i * dx) - 2, Math.round(y - i * dy) - 1, 5, 3)
  }
  c.globalAlpha = 1
  glow(c, x, y, 11, color)
  star(c, x, y, 6, color)
  star(c, x, y, 3, '#fff')
}

function impact(c, x, y, age, color, radius) {
  if (age < 0 || age >= 0.45) return
  const t = age / 0.45
  const r = radius * (0.24 + 0.76 * Math.sqrt(t))
  c.globalAlpha = 1 - t
  glow(c, x, y, radius, color)
  oval(c, x, y + 12, r, r / 3, color, 2)
  for (let i = 0; i < 15; i++) {
    const a = 2.4 * i
    const d = r * (0.55 + (i % 4) / 4)
    c.fillStyle = i % 2 ? color : '#fff8e0'
    c.fillRect(Math.round(x + d * Math.cos(a)), Math.round(y + d * Math.sin(a) + t * t * 13), 2, 2)
  }
  star(c, x, y, Math.ceil(radius * (1 - t) ** 3 * 0.66), '#fffce6')
  c.globalAlpha = 1
}

function orin(c, x, action, phase, face = 0) {
  const dir = face === 4 ? 'W' : 'E'
  const key =
    action === 'Technique' ? 'loadouts/astrolabe/' + dir : 'heroes/Orin/' + action + '-' + dir
  const meta = clipMeta(key)
  const frame = Math.round(clamp(phase) * (meta.n - 1))
  const pose = equippedFrame('hero', 'astrolabe', action, face, frame, meta)
  oval(c, x, 80, 20, 4, '#090625b0')
  glow(c, x, 55, 36, '#7842cb')
  c.drawImage(
    pose.image,
    x + Math.round(pose.dx * 1.3),
    81 + Math.round(pose.dy * 1.3),
    Math.round(pose.w * 1.3),
    Math.round(pose.h * 1.3),
  )
}

function rod(c, id, time, foe) {
  const comet = id === 'comet'
  const total = comet ? 4 : 5
  const beat = Math.min(total - 1, Math.floor(time / 0.5))
  const t = time - beat * 0.5 - 0.2
  const age = time - (total - 1) * 0.5 - 0.2
  const color = comet ? rose : gold
  const count = beat + Number(t >= 0)
  // A new bead lights on the primary release. Bonus hits never add to the count.
  for (let i = 0; i < total; i++) {
    const x = 25 + i * 13
    const lit = i < count
    if (lit) glow(c, x, 14, 10, age >= 0 ? color : cyan)
    c.save()
    c.translate(x, 14)
    c.rotate(Math.PI / 4)
    c.fillStyle = !lit ? '#111230' : age >= 0 ? color : cyan
    c.fillRect(-3, -3, 6, 6)
    c.strokeStyle = lit ? '#fff' : '#9283c9'
    c.strokeRect(-3.5, -3.5, 7, 7)
    c.restore()
  }
  if (t < 0.2) orin(c, 51, 'Technique', (t + 0.2) / 0.4)
  else orin(c, 51, 'Idle', time % 1)
  foe(211, t - 0.24)
  if (t >= 0 && t < 0.24) bolt(c, 88 + t * 490, 54, 4, 0, cyan)
  impact(c, 199, 54, t - 0.24, cyan, 13)
  if (age < 0) return
  if (comet) {
    // The mark stays fixed even during the target's recoil.
    if (age < 0.35) {
      oval(c, 211, 77, 37, 10, rose, 2)
      const f = age / 0.35
      const x = 244 - 33 * f * f
      const y = 54 * f * f
      bolt(c, x, y, -2.8, 4.5, rose)
      star(c, x, y, 10, '#fff5cc')
    }
    impact(c, 211, 54, age - 0.35, rose, 44)
  } else if (age < 0.7) {
    const open = Math.sin((age * Math.PI) / 0.7) ** 0.4
    glow(c, 277, 54, 37 * open, gold)
    oval(c, 277, 54, 11 * open, 32 * open, '#451958')
    oval(c, 277, 54, 11 * open, 32 * open, gold, 3)
    oval(c, 277, 54, 7 * open, 25 * open, '#fff9cb', 1)
    if (age < 0.21) {
      const distance = age * 390
      for (const side of [-1, 0, 1])
        bolt(c, 277 - distance, 54 + side * distance * 0.23, -4, side, gold)
    }
    impact(c, 226, 54, age - 0.14, gold, 21)
  }
}

function dash(c, time, foe) {
  const reverse = time >= 2
  const t = (time % 2) - 0.35
  const progress = clamp(t / 0.36)
  const start = reverse ? 275 : 45
  const x = Math.round(start + (reverse ? -230 : 230) * progress)
  for (const target of [107, 161, 215]) foe(target, t - 0.36)
  if (t >= 0 && t < 0.84) {
    const alpha = 1 - clamp((t - 0.36) / 0.48)
    c.globalAlpha = alpha
    c.beginPath()
    c.moveTo(start, 55)
    for (let i = 1; i <= 28; i++)
      c.lineTo(start + ((x - start) * i) / 28, 55 + Math.sin(i * 13.7 + t * 30) * (i % 3) * 4)
    for (const [width, color] of [
      [9, '#3926dfaa'],
      [4, cyan],
      [2, '#fff'],
    ]) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    c.globalAlpha = 1
    for (const target of [107, 161, 215]) impact(c, target, 55, t - 0.36, cyan, 25)
  }
  if (progress > 0 && progress < 1) orin(c, x, 'Dash', progress, reverse ? 4 : 0)
  else orin(c, x, 'Idle', time % 1, x < 160 ? 0 : 4)
}

function crown(c, time, foe) {
  const t = time - 0.3
  foe(59, t - 1.09)
  foe(261, t - 1.09)
  if (t >= 0 && t < 0.75) orin(c, 160, 'Skill', t / 0.75)
  else orin(c, 160, 'Idle', time % 1)
  // Three rotated six-way Starfall rings, then the golden fourth pulse at 0.75 s.
  for (let i = 0; i < 4; i++) {
    const age = t - i * 0.25
    if (age < 0 || age > 0.44) continue
    const color = i === 3 ? gold : cyan
    const r = age * 250 + 17
    oval(c, 160, 55, r, r, color, i === 3 ? 2 : 1)
    for (let n = 0; n < 6; n++) {
      const a = tau * (n / 6 + i / 18)
      const dx = Math.cos(a)
      const dy = Math.sin(a)
      bolt(c, 160 + r * dx, 55 + r * dy, 3 * dx, 3 * dy, color)
    }
  }
  for (const x of [59, 261]) impact(c, x, 55, t - 1.09, gold, 30)
}

export function playDemo(canvas, id) {
  const c = canvas.getContext('2d')
  const arena = new Image()
  const brute = new Image()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const duration = { comet: 2.85, gate: 3.35, crown: 2.2, path: 4 }[id]
  const still = { comet: 1.91, gate: 2.31, crown: 1.24, path: 0.79 }[id]
  const start = performance.now()
  let request
  function render() {
    const time = motion.matches ? still : ((performance.now() - start) / 1000) % duration
    c.imageSmoothingEnabled = false
    c.fillStyle = '#130e32'
    c.fillRect(0, 0, 320, 104)
    if (arena.naturalWidth) c.drawImage(arena, 0, -38, 320, 180)
    c.fillStyle = '#14082c55'
    c.fillRect(0, 0, 320, 104)
    function foe(x, age) {
      if (!brute.naturalWidth) return
      const frame = Math.floor(time * 6) % 4
      const push = Math.round(4 * Math.sin(Math.PI * clamp(age / 0.16)))
      oval(c, x, 78, 20, 4, '#090625b0')
      c.save()
      c.translate(x, 0)
      if (x > 160 || id === 'path') c.scale(-1, 1)
      c.drawImage(brute, frame * 48, 0, 48, 48, -25 - push, 30, 50, 50)
      c.restore()
    }
    if (id === 'path') dash(c, time, foe)
    else if (id === 'crown') crown(c, time, foe)
    else rod(c, id, time, foe)
    if (!motion.matches) request = requestAnimationFrame(render)
  }
  function refresh() {
    cancelAnimationFrame(request)
    render()
  }
  arena.onload = brute.onload = refresh
  arena.src = '/arena/zone1.png'
  brute.src = '/sprites/brute.png'
  motion.addEventListener('change', refresh)
  render()
  return () => {
    cancelAnimationFrame(request)
    arena.onload = brute.onload = null
    motion.removeEventListener('change', refresh)
  }
}
