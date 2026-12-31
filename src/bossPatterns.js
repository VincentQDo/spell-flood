import { landmark } from './routes.js'
import { clipPath } from './terrain.js'

// Boss actions extend the ordinary aim / charge / rest clock. All pattern
// state is scalar so a mid-warning checkpoint never shares a mutable object.
import { FINAL_WAVE } from './campaignPacing.js'

export const crown = Object.freeze({
  inner: 74,
  outer: 246,
  halfGap: 1.04,
  speed: 1.16,
  windup: 1.2,
  duration: 2.4,
  recovery: 1.3,
})
export const changeDuration = 0.735

export function restoreBossPattern(enemy, raw) {
  if (raw.pattern === undefined) return // Original rotation or an older checkpoint.
  const check = (ok) => {
    if (!ok) throw Error('Invalid boss pattern')
  }
  const king = enemy.type === 'king'
  check((king || enemy.type === 'knight') && !enemy.approaching)
  const aiming = raw.pattern === 'orbit' || raw.pattern === 'flare'
  check(enemy.state === (aiming ? 'aim' : 'rest') && enemy.timer >= 0)
  const number = (value, min, max) => {
    check(Number.isFinite(value) && value >= min && value <= max)
    return value
  }
  switch (raw.pattern) {
    case 'change':
      check(enemy.enraged && enemy.timer <= changeDuration)
      break
    case 'flare':
      check(!king && enemy.aim.length === 5 && enemy.aim.every((a) => a.kind === 'arrow'))
      break
    case 'recovery':
      check(king && enemy.timer <= crown.recovery)
      break
    case 'orbit':
    case 'sweep':
      check(king && typeof raw.crownHit === 'boolean')
      enemy.crownX = number(raw.crownX, 0, 8192)
      enemy.crownY = number(raw.crownY, 0, 6144)
      enemy.crownStart = number(raw.crownStart, -Math.PI * 2, Math.PI * 2)
      enemy.crownHit = raw.crownHit
      if (aiming) {
        const [path] = enemy.aim
        check(enemy.aim.length === 1 && path.kind === 'circle' && path.r === crown.outer)
        check(path.x === raw.crownX && path.y === raw.crownY && !raw.crownHit)
      } else check(enemy.timer <= crown.duration)
      break
    default:
      check(false)
  }
  enemy.pattern = raw.pattern
}

const opening = ['arrow', 'charge', 'orbit']
const finalStand = ['circle', 'orbit', 'charge']
const firstCrown = ['orbit', 'arrow', 'charge']
const lastCrown = ['orbit', 'line', 'charge', 'arrow']
const lastStand = ['circle', 'charge', 'orbit', 'line']
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const rematch = (run) => (run.sandbox ? run.bosses >= 2 : run.wave >= 6)

// Keep the existing aim, projectiles and phase order for in-progress 2.8 runs
// and the Sandbox practice setting. Sandbox alternates Knight and King.
function hunting(run) {
  return run.sandbox
    ? run.world && run.threat !== 'training'
    : run.campaign && run.finalWave === FINAL_WAVE && run.wave >= 3
}

function lateEncounter(run) {
  return run.sandbox ? run.bosses >= 4 || run.threat === 'cataclysm' : run.wave >= 12
}

export const bossChargeSpeed = (run) => 790 * run.mode.speed * (run.grid ? 1.4 : 1)
export function bossArrowSpeed(run, e) {
  if (!hunting(run) || (e.type !== 'king' && e.type !== 'knight'))
    return 255 * run.mode.speed * (run.grid ? 1.42 : 1)
  const base = lateEncounter(run) ? 540 : e.type === 'king' || rematch(run) ? 500 : 450
  return base * run.mode.speed
}

// Lock the prediction once. Include travel after the tell so a steady strafe
// no longer beats every lunge. Each pass projects onto the map before the
// next estimate. Clamp the forecast for fast builds and dash starts.
function intercept(run, e, windup, speed, maxFlight) {
  const p = run.player
  const b = run.bounds
  let x = p.x,
    y = p.y
  if (p.moving) {
    for (let i = 0; i < 3; i++) {
      const flight = Math.min(maxFlight, Math.hypot(x - e.x, y - e.y) / speed)
      const lead = (windup + flight) * run.walkSpeed
      x = clamp(p.x + p.dx * lead, b.px, b.px2)
      y = clamp(p.y + p.dy * lead, b.py, b.py2)
    }
  }
  return { x, y }
}

// Preserve the same 0.72s warning and wall limits as a normal charge, but
// finish a short step past the ambush. A sidestep leaves the boss in range
// for the whole recovery instead of sending it off the far edge of a phone.
function lunge(run, e) {
  const b = run.bounds
  const windup = 0.72 * run.mode.warning
  const { x, y } = intercept(run, e, windup, bossChargeSpeed(run), 0.8)
  const angle = Math.atan2(y - e.y, x - e.x)
  e.dx = Math.cos(angle)
  e.dy = Math.sin(angle)
  const wallX = ((e.dx > 0 ? b.ex2 : b.ex) - e.x) / e.dx
  const wallY = ((e.dy > 0 ? b.ey2 : b.ey) - e.y) / e.dy
  const travel = Math.min(
    924,
    Math.hypot(x - e.x, y - e.y) + 125,
    wallX > 0 ? wallX : Infinity,
    wallY > 0 ? wallY : Infinity,
  )
  const tx = e.x + e.dx * travel
  const ty = e.y + e.dy * travel
  e.state = 'aim'
  e.windup = e.timer = windup
  e.aim = [clipPath({ kind: 'charge', x: e.x, y: e.y, tx, ty, r: e.r })]
  run.emit('warn', e, { kind: 'charge', source: e.type, caster: e.id })
}

// A row of ground strikes punishes both stopping and continuing straight.
// Commit to the current heading. Every circle is one ordinary saved warning,
// all resolve on the same tick, and either side stays open for a walk exit.
function faultLine(run, e) {
  const p = run.player
  const b = run.bounds
  const king = e.type === 'king'
  const angle = p.moving ? Math.atan2(p.dy, p.dx) : Math.atan2(p.y - e.y, p.x - e.x)
  e.dx = Math.cos(angle)
  e.dy = Math.sin(angle)
  e.state = 'aim'
  e.windup = e.timer = (king ? 1.08 : 1) * run.mode.warning
  e.aim = []
  const r = king ? 91 : 83
  const count = king ? 5 : 4
  for (let i = 0; i < count; i++) {
    const d = i * 152
    const x = p.x + e.dx * d
    const y = p.y + e.dy * d
    if (x < b.ex || x > b.ex2 || y < b.ey || y > b.ey2) break
    e.aim.push({ kind: 'circle', x, y, tx: x, ty: y, r })
  }
  run.emit('warn', e, { kind: 'circle', source: e.type, caster: e.id })
}

// Decide only while free to move. Once a tell starts, its endpoints, sweep
// direction, and windup clock remain untouched even under burst damage.
export function changePhase(e) {
  if (e.enraged || e.hp > e.maxHp / 2 || e.age < 0.72) return false
  e.enraged = true
  if (e.type === 'king') e.phase = 0
  e.pattern = 'change'
  e.state = 'rest'
  e.timer = changeDuration
  e.attackCD = 0
  return true
}

export function nextBossAttack(run, e) {
  if (run.hazard && !run.hazard.hit) return
  if (run.world) {
    const v = run.entryView
    // Leave room for the silhouette. At a world boundary we cannot pan
    // beyond the map, so a boss walking back from the wall can act again.
    const pad = 96
    if (v && (e.x < v.x + pad || e.x > v.x + v.w - pad || e.y < v.y + pad || e.y > v.y + v.h - pad))
      return
  }
  for (const other of run.enemies) {
    if (other === e || other.hp <= 0) continue
    if (other.type === 'king' || other.type === 'knight') {
      if (other.state === 'aim' || other.state === 'charge' || other.pattern === 'sweep') return
      // At landmarks leave a sidestep after the first leader's charge or
      // crown, even if the second has been waiting with an expired clock.
      if (
        landmark(run) &&
        other.state === 'rest' &&
        (other.pattern === 'recovery' || !other.pattern) &&
        other.timer > 0.04
      )
        return
    } else if (
      run.campaign &&
      e.attackCD > -0.6 &&
      other.state === 'aim' &&
      (other.type === 'burrower' || other.type === 'gunner') &&
      other.timer < 0.5
    )
      return
  }
  const hunt = hunting(run)
  const late = hunt && lateEncounter(run)
  let attack
  if (e.type === 'knight') {
    const phase = e.phase++ % 4
    if (late && phase === 3) attack = 'line'
    else if (phase % 2 === 0) attack = 'charge'
    else attack = rematch(run) ? 'flare' : 'arrow'
  } else {
    const early = hunt ? firstCrown : opening
    const order = late ? (e.enraged ? lastStand : lastCrown) : e.enraged ? finalStand : early
    attack = order[e.phase++ % order.length]
  }
  if (attack === 'orbit') lockOrbit(run, e)
  else if (attack === 'line') faultLine(run, e)
  else if (attack === 'flare') shieldFlare(run, e)
  else if (attack === 'charge' && hunt && run.difficulty !== 'relaxed') lunge(run, e)
  else run.telegraph(e, attack)
}

function shieldFlare(run, e) {
  const p = run.player
  const b = run.bounds
  // Commit to the escape vector at this second lock, never the charge's
  // original forecast. After the crack the open side alternates each fan.
  const lead = p.moving ? run.walkSpeed * 0.91 * run.mode.warning : 0
  const { x, y } =
    hunting(run) && run.difficulty !== 'relaxed'
      ? intercept(run, e, 0.9 * run.mode.warning, bossArrowSpeed(run, e), 0.7)
      : { x: clamp(p.x + p.dx * lead, b.px, b.px2), y: clamp(p.y + p.dy * lead, b.py, b.py2) }
  const angle = Math.atan2(y - e.y, x - e.x)
  // Later Knights replace every other fan with a ground strike. Alternate
  // on the fans that actually fire, including across a mid-fight reload.
  const cycle = hunting(run) && lateEncounter(run) ? 8 : 4
  const flank = !e.enraged ? 0 : e.phase % cycle === 2 ? 1 : -1
  e.dx = Math.cos(angle)
  e.dy = Math.sin(angle)
  e.pattern = 'flare'
  e.state = 'aim'
  e.windup = e.timer = 0.9 * run.mode.warning
  e.aim = []
  for (let i = -2; i <= 2; i++) {
    const ray = angle + (i + flank) * 0.24
    e.aim.push({
      x: e.x,
      y: e.y,
      kind: 'arrow',
      r: 9,
      tx: e.x + Math.cos(ray) * 1450,
      ty: e.y + Math.sin(ray) * 1450,
    })
  }
  run.emit('warn', e, { kind: 'arrow', source: e.type, caster: e.id })
}

export const sweepDirection = (e) => (e.enraged ? -1 : 1)
export function gapAngle(e, timer = e.timer) {
  const elapsed = e.pattern === 'orbit' ? 0 : crown.duration - Math.max(0, timer)
  return e.crownStart + sweepDirection(e) * elapsed * crown.speed
}

// The safe sector spans almost 120°. Its center at radius 160 moves at
// 186 units/sec, below even Orin's unmodified base walking speed.
function lockOrbit(run, e) {
  const p = run.player,
    b = run.bounds
  // Point the ring into the map near a wall. A straight step to the safe
  // hub then always fits as a second exit, including at all four corners.
  const heading = p.moving ? Math.atan2(p.dy, p.dx) : Math.atan2(e.y - p.y, e.x - p.x)
  // Place the hub ahead of a moving hero. Braking inside it beats
  // the whole sweep, even on Master without a single Agility rank.
  const radius = hunting(run) && p.moving && run.difficulty !== 'relaxed' ? 235 : 160
  e.crownX = clamp(p.x + radius * Math.cos(heading), b.px + 130, b.px2 - 130)
  e.crownY = clamp(p.y + radius * Math.sin(heading), b.py + 130, b.py2 - 130)
  const outward = Math.atan2(p.y - e.crownY, p.x - e.crownX)
  const preferred = sweepDirection(e) * 1.38
  const gap = outward + preferred
  const x = e.crownX + radius * Math.cos(gap)
  const y = e.crownY + radius * Math.sin(gap)
  e.crownStart = x < b.px || x > b.px2 || y < b.py || y > b.py2 ? outward - preferred : gap
  e.crownHit = false
  e.pattern = 'orbit'
  e.state = 'aim'
  e.windup = e.timer = crown.windup * run.mode.warning
  e.aim = [
    {
      x: e.crownX,
      y: e.crownY,
      tx: e.crownX,
      ty: e.crownY,
      r: crown.outer,
      kind: 'circle',
    },
  ]
  run.emit('warn', e, { kind: 'circle', source: e.type, caster: e.id })
}

export function inCrown(e, p, timer = e.timer) {
  const x = p.x - e.crownX,
    y = p.y - e.crownY
  const r = Math.hypot(x, y)
  if (r + p.r <= crown.inner || r - p.r >= crown.outer) return false
  const delta = Math.atan2(y, x) - gapAngle(e, timer)
  const a = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)))
  if (a >= crown.halfGap) return true
  // Nearest point on the radial edge of the visible sector. A grazing
  // hero's circle can intersect this edge but cannot clip a clear hub.
  const offset = crown.halfGap - a
  const closest = clamp(r * Math.cos(offset), crown.inner, crown.outer)
  return r * r + closest * closest - 2 * r * closest * Math.cos(offset) < p.r * p.r
}

export function startSweep(e) {
  e.aim = []
  e.state = 'rest'
  e.pattern = 'sweep'
  e.timer = crown.duration
  e.attackCD = 0
}

export function advanceSweep(run, e, dt) {
  if (
    !e.crownHit &&
    (inCrown(e, run.player) || inCrown(e, run.player, Math.min(crown.duration, e.timer + dt)))
  ) {
    e.crownHit = true
    run.hurt('king', 'circle')
  }
  if (e.timer > 0) return
  e.pattern = 'recovery'
  e.timer = crown.recovery
  delete e.crownX
  delete e.crownY
  delete e.crownStart
  delete e.crownHit
}
