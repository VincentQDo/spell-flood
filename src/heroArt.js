// Hero magic uses the simulation's pulse times, positions and damage radii.
// All motion is local to the scene clock so slow motion and frame stepping work.
import { TIMING } from './heroes.js'
import { drawClip, frameAt, prewarm } from './moonwell.js'
import { heroMotions, paintImpact } from './combatFx.js'

const skillKeys = {
  hero: ['orin-starfall', 'orin-star-core'],
  ranger: ['briar-thorn-bow', 'briar-thorn-rain'],
  knightess: ['valka-sunward', 'valka-sun-deflection'],
  kitsune: ['yuzu-frost-familiar', 'yuzu-rose-familiar'],
  tempest: ['raik-tempest', 'raik-storm-contact'],
}
for (const id in skillKeys)
  skillKeys[id] = skillKeys[id].map((name) => 'effects/strips/skill-' + name)

export function warmSkills(hero) {
  const { dash, aura } = heroMotions[hero]
  prewarm([...skillKeys[hero], dash, aura])
}

// Bow and marks are separate downloads. A miss on one keeps only its own
// procedural fallback, with no duplicated rings on the other.
const casterReady = 1
const marksReady = 2

// Read sustained layers directly from live positions. They continue during
// dash and hurt, and survive a checkpoint without replaying any gameplay event.
export function paintActiveSkill(c, run, hero, calm) {
  if (!run.skillActive || calm) return 0
  let ready = 0
  const [caster, contact] = skillKeys[run.hero]
  const timing = TIMING[run.hero]
  const age = timing.duration - run.skillActive
  // This inner ring follows the caster, even when the damaging effects are
  // remote marks or independent spirits. Keep it behind the hero and HUD.
  const { aura } = heroMotions[run.hero]
  drawClip(c, aura, frameAt(aura, age), hero.x, hero.y, 1.47)
  if (run.hero === 'kitsune') return 0
  const scale = (timing.radius * run.spellReach) / 56
  if (run.hero === 'ranger' && run.marks.length) {
    const frame = frameAt(contact, age)
    for (const mark of run.marks) {
      if (!drawClip(c, contact, frame, mark.x, mark.y, scale)) break
      ready |= marksReady
    }
  }
  const size = run.hero === 'ranger' ? 1.36 : Math.max(1.6, scale)
  if (drawClip(c, caster, frameAt(caster, age, true), hero.x, hero.y, size)) ready |= casterReady
  return ready
}

function paintContact(c, f, active) {
  if (f.type === 'skillMark') return active & marksReady
  if (f.type === 'skill' || (f.index != null && (f.hero === 'hero' || f.hero === 'knightess')))
    return active & casterReady
  if (f.type === 'deflect' || f.type === 'starCore') {
    const key = skillKeys[f.hero][1]
    const duration = f.type === 'starCore' ? TIMING.hero.duration : 1
    return drawClip(c, key, frameAt(key, (duration * f.age) / f.life), f.x, f.y, f.r / 56)
  }
  if (f.index == null) return false // A weapon pulse can also use the hero's tint.
  if (f.hero === 'ranger') {
    const key = skillKeys.ranger[1]
    const age = TIMING.ranger.at[0] + f.age
    return age >= TIMING.ranger.duration || drawClip(c, key, frameAt(key, age), f.x, f.y, f.r / 56)
  }
  if (f.hero === 'tempest') {
    const key = skillKeys.tempest[1]
    const age = TIMING.tempest.at[f.index] + f.age
    return drawClip(c, key, frameAt(key, age), f.x, f.y, f.r / 56)
  }
  return false
}

const { sin, cos, PI, round } = Math
const TAU = 2 * PI
function stroke(c, color, width) {
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
function ring(c, r, color, width = 2) {
  c.beginPath()
  c.arc(0, 0, r, 0, TAU)
  stroke(c, color, width)
}
function polygon(c, r, n, phase, color, width = 2, inner = r) {
  c.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const a = (i * PI) / n + phase,
      length = i % 2 ? inner : r
    c.lineTo(cos(a) * length, sin(a) * length)
  }
  c.closePath()
  stroke(c, color, width)
}
function diamond(c, x, y, w, h, fill) {
  c.fillStyle = fill
  c.beginPath()
  c.moveTo(x, y - h)
  c.lineTo(x + w, y)
  c.lineTo(x, y + h)
  c.lineTo(x - w, y)
  c.fill()
}
function bolt(c, height, seed, shade) {
  c.beginPath()
  c.moveTo(0, 0)
  for (let j = 1; j <= 11; j++) {
    const v = j / 11,
      x = round(sin(seed + j * 7.72) * height * 0.09 * (0.45 + v))
    c.lineTo(x, -v * height)
    if (j === 3 || j === 6) {
      const dir = j === 6 ? 1 : -1
      c.lineTo(x + dir * 20, -v * height - 8)
      c.lineTo(x + dir * 35, -v * height - 46)
      c.moveTo(x, -v * height)
    }
  }
  stroke(c, shade + '45', 17)
  stroke(c, shade, 7)
  stroke(c, '#f5ffff', 3)
}
function arrows(c, t, r, calm) {
  ring(c, r, '#8fffad', 2)
  ring(c, r * (1 - t * 0.8), '#caff9f', 2)
  if (calm) return
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4,
      d = j ? 54 : 0,
      h = Math.max(0, 1 - t * 1.45 + j * 0.067)
    const x = cos(a) * d + 106 * h,
      y = sin(a) * d - 370 * h
    c.save()
    c.translate(x, y)
    c.rotate(0.28)
    c.fillStyle = '#3affa455'
    c.fillRect(-4, -85, 8, 90)
    c.fillStyle = '#f2ff97'
    c.fillRect(-1, -70, 3, 70)
    c.fillStyle = '#46ffd2'
    c.fillRect(-5, -75, 10, 11)
    diamond(c, 0, 0, 7, 14, '#eaffae')
    diamond(c, 0, 0, 4, 9, '#56ffbb')
    c.restore()
  }
}
function sunflower(c, t, r, n, color, phase) {
  const distance = r * (1 - (1 - t) ** 3)
  ring(c, distance, color, 4)
  ring(c, distance * 0.91, '#fff6ac', 1.5)
  c.rotate(phase)
  for (let j = 0; j < n; j++) {
    c.rotate(TAU / n)
    diamond(c, distance, 0, 10 + (1 - t) * 14, 6, color)
    diamond(c, distance, 0, 12, 3, '#fffbea')
  }
}
export function paintSkill(c, f, calm, active = false) {
  if (f.type === 'lightning' && paintImpact(c, 'lightning', f, calm)) return
  if (!calm && paintContact(c, f, active)) return
  const t = f.age / f.life,
    q = 1 - t,
    { color, hero, r } = f
  c.save()
  c.translate(round(f.x), round(f.y))
  c.globalAlpha = calm ? 0.45 * q : Math.min(1, q * 1.6)
  if (f.type === 'skillMark') arrows(c, t, r, calm)
  else if (calm) {
    ring(c, r, color, 3)
  } else if (f.type === 'skill') {
    c.scale(1, 0.48)
    c.translate(0, 45)
    ring(c, 88, color, 3)
    polygon(c, 82, 8, t * 1.3, '#fffcdf', 2, 52)
    ring(c, 49, color)
    for (let j = 0; j < 8; j++) {
      c.rotate(PI / 4)
      diamond(c, 88, 0, 14, 8, color)
      diamond(c, 88, 0, 7, 4, '#ffffff')
    }
  } else if (hero === 'hero') {
    const a = f.angle + t * 0.55
    ring(c, r * (1 - q * q), color, 4)
    polygon(c, r * (1 - q * q), 6, a, '#e7ceff', 2, r * 0.48)
    polygon(c, r * (1 - q * q) * 0.94, 6, a + PI / 6, color, 3, r * 0.5)
    sunflower(c, t, r, 6, '#df9bff', a)
  } else if (hero === 'ranger') {
    sunflower(c, t, r, 10, '#75ffb1', t * 0.3)
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4,
        d = 18 + sin(j * 3) * 16 + 40 * t
      diamond(c, cos(a) * d, sin(a) * d - 84 * t, 5, 11, j % 2 ? '#8fffbc' : '#fbffa4')
    }
  } else if (hero === 'knightess') {
    sunflower(c, t, r, 20, '#ffbe3c', -0.25 * t)
    polygon(c, r * 0.9, 12, t * 0.55, '#fff0a2', 3, r * 0.52)
    polygon(c, r * 0.72, 12, -t * 0.55, '#ffbb53', 2, r * 0.48)
  } else if (hero === 'kitsune') {
    c.rotate(f.angle)
    for (let j = 0; j < 5; j++) {
      c.rotate(TAU / 5)
      diamond(c, 40 * t, 0, 19, 9, '#fa56ab')
      diamond(c, 40 * t, 0, 14, 5, '#fff2e3')
    }
  } else {
    bolt(c, hero === 'tempest' ? 158 : Math.min(510, 120 + f.y), f.seed + Math.floor(t * 3), color)
    sunflower(c, t, r || 72, 8, color, 0)
  }
  c.restore()
}
// Two tiny fox familiars with different tints cast in opposite orders.
const spirit = [
  '100000001',
  '130000031',
  '133111331',
  '133333331',
  '132333231',
  '133313331',
  '011333110',
  '000111000',
]
export function companions(c, run, t, calm, glow, hero = run.player) {
  const { x, y } = hero
  if (run.hero === 'knightess' && run.skillActive > 0) {
    glow(c, x, y, 70, '#ffb936', 0.34)
    c.save()
    c.translate(x, y)
    polygon(c, 46, 6, PI / 2, '#ffbd4a', 4, 40)
    polygon(c, 43, 6, PI / 2, '#fff7ce', 1.7, 37)
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3 + (calm ? 0 : t * 2)
      diamond(c, 51 * cos(a), 51 * sin(a), 5, 9, '#ffdd78')
    }
    c.restore()
  }
  if (run.spirits?.length) {
    for (let i = 0; i < 2; i++) {
      const s = run.spirits[i],
        tint = i ? '#ff92c6' : '#7dfaff'
      glow(c, s.x, s.y, 42, tint, 0.68)
      const key = skillKeys.kitsune[i]
      const frame = frameAt(key, calm ? 0.25 : TIMING.kitsune.duration - run.skillActive, true)
      if (drawClip(c, key, frame, s.x, s.y, 0.78)) continue
      if (!calm)
        for (let j = 7; j >= 1; j--) {
          const a = s.angle - j * 0.087
          const r = TIMING.kitsune.radius * run.spellReach
          diamond(c, x + cos(a) * r, y + sin(a) * r, 10 - j, 12 - j, tint + (j < 4 ? 'ac' : '62'))
        }
      const palette = ['', tint, '#4a204d', '#fff6e8']
      for (let j = 0; j < 8; j++)
        for (let k = 0; k < 9; k++) {
          const index = spirit[j][k]
          if (index !== '0') {
            c.fillStyle = palette[index]
            c.fillRect(round(s.x) - 13 + 3 * k, round(s.y) - 12 + 3 * j, 3, 3)
          }
        }
    }
  }
  if (run.ascended) {
    c.save()
    c.translate(x - 12, y - 51 + (calm ? 0 : round(3 * sin(t * 3))))
    c.fillStyle = '#ffdf72'
    c.fillRect(1, 9, 22, 3)
    c.fillRect(4, 5, 16, 4)
    for (let i = 0; i < 3; i++) diamond(c, 3 + i * 9, i === 1 ? 2 : 4, 4, 6, '#fff1a9')
    diamond(c, 12, 6, 2, 3, '#47dcff')
    c.restore()
  }
}

export { heroPortrait } from './heroFrames.js'
