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
const hurtDuration = 1 / 3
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
    this.strideRate = 0
    this.phase = this.clock = 0
    this.x = run.player.x
    this.y = run.player.y
    this.time = run.time
    this.hurt = this.released = this.finished = -Infinity
    this.weapon = weaponFor(run.hero, run.weapon).id
    this.clip('Idle', this.direction, 0)
    // Warm a few likely first poses. Other facings decode when first needed.
    prewarm([this.key, this.path('Run', 2), this.path('Skill', 2), this.path('Technique', 0)])
  }
  path(action, direction) {
    return action === 'Technique'
      ? 'loadouts/' + this.weapon + '/' + compass[direction]
      : 'heroes/' + this.actor + '/' + action + '-' + compass[direction]
  }
  clip(action, direction, frame = 0) {
    const key = this.path(action, direction)
    if (this.key !== key) {
      this.key = key
      this.meta = clipMeta(key)
    }
    this.action = action
    this.face = direction
    this.frame = frame
  }
  // Sample the whole strip even if the game shortens the action. Phase is a
  // fraction, so replacing a strip never changes the duration of the movement.
  sample(action, direction, phase) {
    this.clip(action, direction)
    const n = this.meta.n
    this.frame = Math.max(0, Math.min(n - 1, Math.floor(phase * n + 1e-8)))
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
        // The stick can command a creep, a brisk walk or full speed. Keep
        // cadence continuous across the gait threshold in either direction.
        this.strideRate = Math.min(1.72, 0.44 + 1.06 * Math.sqrt(stride))
        this.direction = facing(Math.atan2(dy, dx), this.direction)
      } else {
        this.travel = 'Idle'
      }
    }
    // Each walk/run cycle has two contacts. Preserve stride phase through
    // direction and speed changes as well as short overriding actions.
    if (this.travel !== 'Idle' && !p.dash) this.phase = (this.phase + dt * this.strideRate) % 1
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
      this.sample(action, 2, progress)
      return
    }
    this.finished = -Infinity
    if (p.dash > 0) {
      this.sample(
        'Dash',
        facing(Math.atan2(p.dy, p.dx), this.direction),
        calm ? 0.4 : 1 - p.dash / dashDuration,
      )
      return
    }
    if (recoil < hurtDuration && !calm) {
      this.sample('Hurt', this.direction, recoil / hurtDuration)
      return
    }
    const moving = this.travel !== 'Idle'
    const skillTime = TIMING[run.hero].duration - run.skillActive
    if (run.skillActive > 0 && (!moving || skillTime < 0.28)) {
      this.clip('Skill', this.direction)
      // Keep exact beat boundaries stable when a countdown was subtracted.
      this.frame = calm ? 2 : frameAt(this.key, skillTime + 1e-8)
      return
    }
    const period = run.castInterval || 1
    // A rapid barrage must not replace every running frame with a windup.
    // Allow an abbreviated moving strike at ordinary cast rates.
    const recovery = Math.min(moving ? 0.1 : 0.2, period * 0.38)
    if (age < recovery && (!moving || period >= 0.32)) {
      if (!moving) this.direction = this.aim
      this.clip('Technique', this.aim)
      const { releaseFrame, n } = this.meta
      this.frame = calm
        ? releaseFrame
        : Math.min(n - 1, releaseFrame + Math.floor((age / recovery) * (n - releaseFrame)))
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
        this.clip('Technique', dir)
        this.frame = Math.floor((1 - run.cast / windup) * this.meta.releaseFrame)
        return
      }
    }
    this.preparing = null
    if (moving) this.sample(this.travel, this.direction, this.phase)
    else {
      this.clip('Idle', this.direction)
      if (!calm) this.frame = frameAt(this.key, this.clock)
    }
  }
  draw(c, x, y, zoom, scale = poseScale, glow, tint) {
    if (drawPose(c, this.key, this.frame, x, y, zoom, scale)) {
      this.lastKey = this.key
      this.lastFrame = this.frame
      this.lastAction = this.action
      this.lastSeen = this.clock
      if (glow && this.action !== 'Kneel' && this.action !== 'Hurt') {
        // The painter records the exact wrist in the strip's pixel space.
        const { grip, origin, w, h } = this.meta
        const dx = grip[2 * this.frame] - origin[0] * w
        const dy = grip[2 * this.frame + 1] - origin[1] * h
        glow(c, x + dx * scale, y + 27 / Math.max(1, 0.72 / zoom) + dy * scale, 16, tint, 0.48)
      }
      return true
    }
    // Continue the same stride on an available facing while the new one
    // decodes. For an action change, hold its predecessor just briefly.
    const previous = this.lastKey && this.lastKey !== this.key
    const sameAction = this.action === this.lastAction
    const heldFrame = sameAction ? this.frame : this.lastFrame
    if (previous && this.clock - this.lastSeen < (sameAction ? 0.16 : 0.08)) {
      if (drawPose(c, this.lastKey, heldFrame, x, y, zoom, scale)) {
        this.lastFrame = heldFrame
        return true
      }
    }
    if (this.action === 'Technique') {
      const action = this.path('Attack', this.face)
      const frame = Math.floor((this.frame * clipMeta(action).n) / this.meta.n)
      if (drawPose(c, action, frame, x, y, zoom, scale)) return true
    }
    // A decoding image should never make the player disappear.
    return (
      drawPose(c, this.path('Idle', this.face), 0, x, y, zoom, scale) ||
      drawPose(c, this.path('Idle', 2), 0, x, y, zoom, scale) ||
      !!(previous && drawPose(c, this.lastKey, heldFrame, x, y, zoom, scale))
    )
  }
}
