import { solid } from './terrain.js'
import { outside } from './arrivals.js'

// Enemy poison never shares a slot or color with Orin’s own fields.
export const hazardRadius = 60
export const windup = 1.1
const duration = 2
const interval = 8
const specialist = (e) => e.type === 'burrower' || e.type === 'summoner'

function safeGround(run, x, y) {
  const edge = hazardRadius + run.player.r + 8
  return (
    x >= edge &&
    y >= edge &&
    x <= run.world.width - edge &&
    y <= run.world.height - edge &&
    !solid(x, y, edge)
  )
}

export function tickHazard(run, dt) {
  const p = run.player
  const field = run.hazard
  if (p.hp <= 0 || run.huntWon || run.quotaWon) {
    run.hazard = null
    return
  }
  if (field) {
    field.remaining -= dt
    if (field.phase === 'warning' && field.remaining <= 0) {
      field.phase = 'live'
      field.owner = null
      field.remaining += duration
    }
    if (field.remaining <= 0) run.hazard = null
    else if (
      field.phase === 'live' &&
      !field.hit &&
      (p.x - field.x) ** 2 + (p.y - field.y) ** 2 < (hazardRadius + p.r) ** 2
    ) {
      field.hit = true
      run.hurt(field.source, 'poison')
    }
    return
  }
  if (run.time < run.hazardReady) return
  // Limit scans even when every caster is behind the camera or a wall.
  run.hazardReady = run.time + 0.2
  if (!safeGround(run, p.x, p.y)) return
  let caster
  for (const e of run.enemies) {
    if (e.hp <= 0 || e.approaching) continue
    if (
      (e.type === 'knight' || e.type === 'king') &&
      (e.state === 'aim' || e.state === 'charge' || e.pattern === 'sweep')
    )
      return
    if (
      !caster &&
      specialist(e) &&
      !e.frozen &&
      e.state === 'move' &&
      !outside(run.entryView, e.x, e.y, -e.r)
    )
      caster = e
  }
  if (!caster) return
  run.hazardReady = run.time + interval
  run.hazard = {
    phase: 'warning',
    owner: caster.id,
    source: caster.type,
    x: p.x,
    y: p.y,
    remaining: windup,
    hit: false,
  }
  run.emit('warn', p, { kind: 'circle', source: caster.type, caster: caster.id })
}

export function restoreHazard(run, battle, targets) {
  if (battle.hazard === undefined && battle.hazardReady === undefined) return
  const reject = () => {
    throw Error('Invalid poison pool')
  }
  const ready = battle.hazardReady
  if (
    (run.route !== 'corruption' && run.route !== 'blight') ||
    run.status !== 'playing' ||
    !Number.isFinite(ready) ||
    ready < 0 ||
    ready > run.time + interval + 1e-8
  )
    reject()
  run.hazardReady = ready
  if (battle.hazard === null) return
  const { x, y, remaining, phase, owner, source, hit } = battle.hazard ?? {}
  const warning = phase === 'warning'
  const caster = targets.get(owner)
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !safeGround(run, x, y) ||
    !specialist({ type: source }) ||
    typeof hit !== 'boolean' ||
    !Number.isFinite(remaining) ||
    remaining <= 0 ||
    remaining > (warning ? windup : duration) ||
    (warning
      ? hit || caster?.type !== source || caster.approaching
      : phase !== 'live' || owner !== null) ||
    Math.abs(
      ready - run.time - (interval - duration - windup + remaining + (warning ? duration : 0)),
    ) > 1e-6
  )
    reject()
  run.hazard = { x, y, remaining, phase, owner, source, hit }
}
