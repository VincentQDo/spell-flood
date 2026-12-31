// Presentation state only. The simulation owns position, aim, cooldowns and hit timing.
import { TIMING } from './heroes.js'
import { WEAPONS, weaponFor } from './weapons.js'
import { clipMeta, frameAt } from './moonwell.js'
import { equippedFrame } from './heroFrames.js'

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

// Compact models are drawn at two old atlas pixels per pixel of new art.
// The anchor stays at the same world position as the legacy 96px rig.
function blit(c, tile, x, y, zoom, scale, glow, tint) {
  const unit = scale * 2
  const ground = y + 27
  c.drawImage(tile.image, x + unit * tile.dx, ground + unit * tile.dy, unit * tile.w, unit * tile.h)
  if (glow) glow(c, x + unit * tile.gx, ground + unit * tile.gy, 16, tint, 0.48)
}

// Ghosts keep the original action, facing and frame while the actor moves.
export function drawPose(c, key, frame, x, y, zoom, scale = poseScale, weapon, looks) {
  const meta = clipMeta(key)
  if (!meta || !WEAPONS[weapon]) return false
  const technique = key.startsWith('loadouts/')
  const part = key.slice(key.lastIndexOf('/') + 1)
  const [action, direction] = technique ? ['Technique', part] : part.split('-')
  const face = compass.indexOf(direction)
  const tile = equippedFrame(
    WEAPONS[weapon].hero,
    weapon,
    action,
    face,
    frame,
    meta,
    1,
    false,
    looks,
  )
  blit(c, tile, x, y, zoom, scale)
  return true
}

export class HeroPose {
  constructor(run) {
    this.actor = actors[run.hero]
    this.hero = run.hero
    this.looks = run.looks
    this.beat = 1
    this.calm = false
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
      this.beat = e.beat ?? 1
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
    // Sandbox can switch the weapon in place between casts. Never hold an
    // old release through a swap, including when a skill or dash is active.
    const active = weaponFor(run.hero, run.weapon).id
    if (this.weapon !== active) {
      this.weapon = active
      this.beat = 1
      this.released = -Infinity
      this.preparing = null
    }
    this.calm = calm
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
        const target = run.weaponTarget ? run.weaponTarget() : run.nearest(p.x, p.y)
        this.preparing = target && {
          target,
          face: sector(Math.atan2(target.y - p.y, target.x - p.x)),
        }
      }
      if (this.preparing?.target.hp > 0) {
        this.beat = 1 + ((run.weaponCasts ?? 0) % 6)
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
    if (!c.drawImage) return false
    const tile = equippedFrame(
      this.hero,
      this.weapon,
      this.action,
      this.face,
      this.frame,
      this.meta,
      this.beat,
      this.calm,
      this.looks,
    )
    const lit = this.action !== 'Kneel' && this.action !== 'Hurt'
    blit(c, tile, x, y, zoom, scale, lit && glow, tint)
    return true
  }
}
