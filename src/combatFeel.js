import { paintImpact } from './combatFx.js'
import { hitPriority, isStrongHit } from './hitFeedback.js'
import { WEAPONS } from './weapons.js'

const tau = 2 * Math.PI
const materials = {
  frost: { clip: 'freeze', color: '#8beaff' },
  ember: { clip: 'ember', color: '#ff7e38' },
  toxin: { clip: 'spores', color: '#adff76' },
  chain: { clip: 'lightning', color: '#aaa0ff' },
  prism: { clip: 'prism', color: '#ffa3f8' },
  blast: { clip: 'blast', color: '#ffb94f' },
}
const plate = { clip: 'hit', color: '#ffe89c' }

export function hitMaterial(e) {
  return materials[e.impactRune] || (e.boosted ? materials.frost : plate)
}

// Hysteresis avoids repeatedly changing wake length at the threshold.
// Use counts the renderer already collects, not another scan of the arena.
export function denseBattle(run, fast, fx, dense) {
  return (
    !run.photo &&
    (fast ||
      run.visible >= (dense ? 75 : 105) ||
      run.shots.length >= (dense ? 32 : 52) ||
      fx >= (dense ? 80 : 130))
  )
}

// The only pending event references are consumed before the next sim step.
// One launch and one contact are kept outside the expendable particle queue.
export class BattleFeedback {
  constructor() {
    this.score = -Infinity
    this.launch = { age: Infinity, life: 0.13 }
    this.contact = { age: Infinity, life: 0.18 }
    this.kickAge = Infinity
    this.kickX = this.kickY = 0
  }

  cast(e) {
    if (WEAPONS[e.primary]) this.release = e
  }

  hit(e, view, player) {
    if (e.lethal) this.lethal = e
    const score = hitPriority(e, view, player)
    if (score > this.score) {
      this.best = e
      this.score = score
    }
  }

  advance(dt, player, calm) {
    const shot = this.release
    const launch = this.launch
    launch.age += dt
    if (shot) {
      launch.age = 0
      launch.x = shot.x
      launch.y = shot.y
      launch.angle = shot.angle
      launch.facing = shot.facing
      launch.weapon = WEAPONS[shot.primary]
      launch.charged = shot.charged
    }

    this.kickAge = calm ? Infinity : this.kickAge + dt
    const e = this.best
    const f = this.contact
    f.age += dt
    // Give the contact enough time to read. A higher-priority impact can
    // interrupt immediately, so a parry never waits behind a damage tick.
    if (e && (f.age >= 0.08 || this.score > f.score)) {
      const moving = e.vx || e.vy
      f.angle = moving
        ? Math.atan2(e.vy ?? 0, e.vx ?? 0)
        : Math.atan2(e.y - player.y, e.x - player.x)
      f.age = 0
      f.score = this.score
      f.x = e.x
      f.y = e.y
      f.id = e.id
      f.strong = isStrongHit(e) || e.lethal
      f.material = hitMaterial(e)
      f.color = e.reflected ? '#77fffa' : e.critical ? '#ffe97f' : f.material.color
      if (!calm && (e.reflected || e.critical) && this.kickAge >= 0.55) {
        this.kickAge = 0
        this.dx = Math.cos(f.angle)
        this.dy = Math.sin(f.angle)
      }
    }
    // A single quick displacement returning to zero, never a random walk.
    const impulse = 2.4 * Math.max(0, 1 - this.kickAge / 0.115) ** 2
    this.kickX = impulse ? this.dx * impulse : 0
    this.kickY = impulse ? this.dy * impulse : 0
    this.best = this.release = this.lethal = null
    this.score = -Infinity
  }
}

// Tilt only the release pose around its planted foot, never the player,
// camera, aiming reticle, shadow or the foreground recovery meter.
export function recoilPose(c, f) {
  if (f.age >= f.life) return
  const amount = (1 - f.age / f.life) ** 2 * (f.charged ? 1.25 : 1) * Math.min(1.4, f.weapon.size)
  c.translate(0, 27)
  c.rotate(-0.054 * amount * Math.cos(f.facing))
  c.scale(1, 1 + 0.04 * amount * Math.sin(f.facing))
  c.translate(0, -27)
}

// Stroke silhouettes in local shot space. Unlike the hand, the flare on a
// detached gate must face back toward its target, not toward the gate.
function vanes(c, hero) {
  c.beginPath()
  for (let sign = -1; sign <= 1; sign += 2) {
    c.moveTo(-4, sign * 3)
    if (hero === 'tempest') {
      c.lineTo(8, sign * 11)
      c.lineTo(6, sign * 5)
      c.lineTo(20, sign * 9)
    } else if (hero === 'ranger') {
      c.lineTo(-13, sign * 10)
    } else if (hero === 'knightess') {
      c.lineTo(2, sign * 12)
      c.lineTo(9, sign * 12)
    } else if (hero === 'kitsune') {
      c.lineTo(9, sign * 12)
      c.lineTo(14, sign * 11)
      c.lineTo(9, sign * 6)
      c.lineTo(-4, sign * 3)
    } else c.lineTo(0, sign * 13)
  }
  c.stroke()
}

export function paintLaunch(c, f, calm, zoom) {
  if (f.age >= f.life) return
  const t = calm ? 0.35 : f.age / f.life
  const size = (f.charged ? 1.3 : 1) * Math.max(1, 0.6 / zoom)
  c.save()
  c.translate(f.x, f.y)
  c.rotate(f.angle)
  c.translate(26 + t * 18, 0)
  c.scale(size * f.weapon.speed, size * Math.sqrt(f.weapon.size))
  c.globalAlpha = calm ? 0.7 : Math.min(1, 1.6 * (1 - t))
  c.strokeStyle = f.weapon.color
  c.lineWidth = 4
  vanes(c, f.weapon.hero)
  c.fillStyle = '#fffbd4'
  c.beginPath()
  c.moveTo(-9, 0)
  c.lineTo(0, -4)
  c.lineTo(24, 0)
  c.lineTo(0, 4)
  c.fill()
  c.restore()
}

export function paintContact(c, f, calm) {
  if (f.age >= f.life) return
  const t = calm ? 0.35 : f.age / f.life
  c.save()
  c.globalAlpha = calm ? 0.7 : Math.min(1, (1 - t) * 1.6)
  const drawn = paintImpact(c, f.material.clip, f, calm, f.strong ? 49 : 30)
  if (f.strong || !drawn) {
    c.translate(f.x, f.y)
    c.rotate(f.angle)
    c.strokeStyle = f.color
    c.lineWidth = f.strong ? 4 : 2
    const radius = (f.strong ? 22 : 12) * (1 + 1.2 * t)
    // Broken arcs and a leading glint distinguish a hit from a solid
    // hostile warning even with an empty art cache or sound disabled.
    for (let i = 0; i < 2; i++) {
      c.beginPath()
      c.arc(0, 0, radius, i * Math.PI + 0.45, i * Math.PI + 2.7)
      c.stroke()
    }
    c.fillStyle = '#fffad5'
    c.fillRect(radius - 5, -2, f.strong ? 17 : 9, 4)
  }
  c.restore()
}

export function dashMeter(c, hero, p, zoom) {
  const ready = p.cooldown <= 0
  const progress = ready ? 1 : Math.max(0, 1 - p.cooldown / p.dashCD)
  const scale = Math.max(1, 0.72 / zoom)
  c.save()
  c.translate(hero.x, hero.y + 27)
  c.scale(scale, scale)
  c.beginPath()
  c.ellipse(0, 0, 26, 9, 0, 0, tau)
  c.lineWidth = 7
  c.strokeStyle = '#0d0d29'
  c.stroke()
  c.beginPath()
  c.ellipse(0, 0, 26, 9, 0, 0, tau * progress)
  c.lineWidth = 3
  c.strokeStyle = '#79fcff'
  c.stroke()
  if (ready) {
    // A pair of wings makes readiness distinct from 99% charge even
    // when the far side of the ring is covered by a running character.
    c.fillStyle = '#ccffff'
    for (let sign = -1; sign <= 1; sign += 2) {
      c.beginPath()
      c.moveTo(sign * 24, 0)
      c.lineTo(sign * 28, -4)
      c.lineTo(sign * 35, 0)
      c.lineTo(sign * 28, 4)
      c.fill()
    }
  }
  c.restore()
}
