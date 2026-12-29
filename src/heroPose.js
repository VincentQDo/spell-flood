// Presentation state only. The simulation owns position, aim, cooldowns and hit timing.
import { TIMING } from './heroes.js'
import { weaponFor } from './weapons.js'
import { clipMeta, drawClip, frameAt, prewarm } from './moonwell.js'

const compass = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']
// These asset names remain stable when the displayed hero names are localized.
const actors = {
  hero: 'Orin',
  ranger: 'Briar',
  knightess: 'Valka',
  kitsune: 'Yuzu',
  tempest: 'Raik',
}
const octant = Math.PI / 4
const dashDuration = 0.16
const poseScale = 1.18
const sector = (angle) => Math.round(angle / octant) & 7

export function facing(angle, previous) {
  // Five degrees of hysteresis on a diagonal boundary hides thumb jitter.
  if (previous != null && Math.cos(angle - previous * octant) > Math.cos(octant * 0.61))
    return previous
  return sector(angle)
}

export function drawPose(c, key, frame, x, y, zoom, scale = poseScale) {
  // The outer transform already enlarges the character at wide zoom.
  // Counter-scale only the offset so the planted foot stays on the shadow.
  return drawClip(c, key, frame, x, y + 27 / Math.max(1, 0.72 / zoom), scale)
}

export class HeroPose {
  constructor(run) {
    this.actor = actors[run.hero]
    this.direction = 2
    this.travel = 'Idle'
    this.phase = this.clock = 0
    this.x = run.player.x
    this.y = run.player.y
    this.time = run.time
    this.hurt = this.released = this.finished = -Infinity
    this.weapon = weaponFor(run.hero, run.weapon).id
    this.clip('Idle', this.direction, 0)
    // Warm a few likely first poses. Other facings decode when first needed.
    prewarm([
      this.key,
      this.path('Run', 0),
      this.path('Run', 2),
      this.path('Skill', 2),
      this.path('Victory', 2),
      this.path('Kneel', 2),
      this.path('Technique', 0),
    ])
  }
  path(action, direction) {
    return action === 'Technique'
      ? 'loadouts/' + this.weapon + '/' + compass[direction]
      : 'heroes/' + this.actor + '/' + action + '-' + compass[direction]
  }
  clip(action, direction, frame) {
    this.key = this.path(action, direction)
    this.action = action
    this.face = direction
    this.frame = frame
  }
  event(e) {
    if (e.type === 'hurt') this.hurt = this.clock
    if (e.type === 'cast' && e.primary) {
      this.weapon = e.primary
      this.preparing = null
      // A detached gate may fire toward the player. Aim the actor at the foe.
      this.aim = sector(e.facing)
      this.released = this.clock
    }
  }
  move(run, dt) {
    const p = run.player
    // At 90/120 Hz a rendered frame may contain no new simulation tick.
    // Use displacement across actual ticks, including wall clamps.
    if (this.time !== run.time) {
      const dx = p.x - this.x,
        dy = p.y - this.y
      const distance = Math.hypot(dx, dy)
      const ticks = run.time - this.time
      this.time = run.time
      this.x = p.x
      this.y = p.y
      if (p.moving && distance > 0.001 && ticks > 0) {
        const stride = distance / ticks / run.walkSpeed
        this.travel = stride >= (this.travel === 'Run' ? 0.54 : 0.68) ? 'Run' : 'Walk'
        this.direction = facing(Math.atan2(dy, dx), this.direction)
      } else {
        this.travel = 'Idle'
      }
    }
    // Each walk/run cycle has two contacts. Preserve stride phase through
    // direction and speed changes as well as short overriding actions.
    if (this.travel !== 'Idle')
      this.phase = (this.phase + dt * (this.travel === 'Walk' ? 14 / 12 : 24 / 16)) % 1
  }
  advance(run, dt, calm = false) {
    this.move(run, dt)
    const age = this.clock - this.released
    const recoil = this.clock - this.hurt
    this.clock += dt
    const p = run.player
    if (run.status === 'dead' || run.status === 'won' || run.status === 'reward') {
      if (this.finished === -Infinity) this.finished = this.clock
      const action = run.status === 'dead' ? 'Kneel' : 'Victory'
      // The results screen may arrive after 320 ms. Hold without delaying it.
      const progress = calm ? 1 : Math.min(1, (this.clock - this.finished) / 0.28)
      this.clip(action, 2, Math.round(progress * (action === 'Kneel' ? 11 : 15)))
      return
    }
    this.finished = -Infinity
    if (p.dash > 0) {
      this.clip(
        'Dash',
        facing(Math.atan2(p.dy, p.dx), this.direction),
        calm ? 4 : Math.max(0, Math.min(9, Math.floor(10 * (1 - p.dash / dashDuration)))),
      )
      return
    }
    if (recoil < 8 / 24 && !calm) {
      this.clip('Hurt', this.direction, Math.floor(recoil * 24))
      return
    }
    const moving = this.travel !== 'Idle'
    const skillTime = TIMING[run.hero].duration - run.skillActive
    if (run.skillActive > 0 && (!moving || skillTime < 0.28)) {
      const key = this.path('Skill', this.direction)
      this.clip('Skill', this.direction, calm ? 1 : frameAt(key, skillTime, true))
      return
    }
    const period = run.castInterval || 1
    // A rapid barrage must not replace every running frame with a windup.
    // Allow an abbreviated moving strike at ordinary cast rates.
    const recovery = Math.min(moving ? 0.1 : 0.2, period * 0.38)
    if (age < recovery && (!moving || period >= 0.32)) {
      if (!moving) this.direction = this.aim
      const meta = clipMeta(this.path('Technique', this.aim))
      const release = meta?.releaseFrame ?? 7
      const frame = calm ? release : release + Math.floor((age / recovery) * (16 - release))
      this.clip('Technique', this.aim, frame)
      return
    }
    const windup = Math.min(0.22, period * 0.44)
    if (!moving && !calm && run.cast > 0 && run.cast < windup && run.enemies.length) {
      if (this.action !== 'Technique' || !this.preparing) {
        const target = run.nearest(p.x, p.y)
        this.preparing = target && {
          target,
          face: sector(Math.atan2(target.y - p.y, target.x - p.x)),
        }
      }
      if (this.preparing?.target.hp > 0) {
        const dir = this.preparing.face
        const release = clipMeta(this.path('Technique', dir))?.releaseFrame ?? 7
        this.clip('Technique', dir, Math.floor((1 - run.cast / windup) * release))
        return
      }
    }
    this.preparing = null
    const frame = moving
      ? Math.floor(this.phase * (this.travel === 'Walk' ? 12 : 16))
      : calm
        ? 0
        : Math.floor(this.clock * 10) % 12
    this.clip(this.travel, this.direction, frame)
  }
  draw(c, x, y, zoom, scale = poseScale, glow, tint) {
    if (drawPose(c, this.key, this.frame, x, y, zoom, scale)) {
      if (glow && this.action !== 'Kneel' && this.action !== 'Hurt') {
        // Follow the leading wrist in the source's (48,75) foot space.
        const angle = this.face * octant
        const reach =
          this.action === 'Technique'
            ? 10 + 14 * Math.max(0, 1 - Math.abs(this.frame - clipMeta(this.key).releaseFrame) / 5)
            : 10 + (this.action === 'Run' ? 4 - Math.sin(this.phase * Math.PI * 2) * 6 : 0)
        const dx = Math.sin(angle) * 14 + Math.cos(angle) * reach
        const dy =
          -16 -
          Math.cos(angle) * 3 +
          Math.sin(angle) * 2 -
          (this.action === 'Victory' || this.action === 'Skill' ? 12 : 0)
        glow(c, x + dx * scale, y + 27 / Math.max(1, 0.72 / zoom) + dy * scale, 16, tint, 0.48)
      }
      return true
    }
    if (this.action === 'Technique') {
      const action = this.path('Attack', this.face)
      if (drawPose(c, action, Math.floor((this.frame * 12) / 16), x, y, zoom, scale)) return true
    }
    // A decoding image should never make the player disappear.
    return (
      drawPose(c, this.path('Idle', this.face), 0, x, y, zoom, scale) ||
      drawPose(c, this.path('Idle', 2), 0, x, y, zoom, scale)
    )
  }
}
