import { freeBody } from './terrain.js'

// Radius, health, speed and score before campaign and difficulty multipliers.
export const MOB_STATS = {
  burrower: [18, 56, 82, 38],
  warder: [22, 78, 62, 45],
  summoner: [17, 62, 65, 45],
  gunner: [19, 55, 83, 40],
}

export const ELITES = {
  swift: { name: 'Swift', color: '#ffcf48', desc: 'Moves 40% faster.' },
  iron: { name: 'Iron', color: '#c3dfff', desc: 'Resists 40% damage until slowed.' },
  brood: { name: 'Brood', color: '#ff85cf', desc: 'Splits into two wisps on death.' },
}

export const WARD_RADIUS = 145
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const blocked = (e) => e.slow > 0 || e.chill > 0

// The field protects nearby allies regardless of Orin's position. Crabs
// never heal, so the same saved HP also records a permanently broken ward.
export function wardState(e) {
  if (e.type !== 'warder' || e.hp <= 0 || e.approaching) return
  if (e.hp * 2 <= e.maxHp) return 'broken'
  return blocked(e) ? 'suppressed' : 'active'
}

export function mobDamage(run, e, power) {
  // A stronger armor source wins. Nearby warders never protect one another.
  if (e.elite === 'iron' && !blocked(e)) return power * 0.6
  if (e.type === 'warder') return power
  const grid = run.grid
  if (grid && !grid.warders.length) return power
  const sources = !grid
    ? run.enemies
    : grid.warders.length < 32
      ? grid.warders
      : grid.nearby(e.x, e.y, WARD_RADIUS, grid.wardTargets)
  for (const ally of sources) {
    if (
      wardState(ally) === 'active' &&
      (ally.x - e.x) ** 2 + (ally.y - e.y) ** 2 <= WARD_RADIUS ** 2
    ) {
      return power * 0.65
    }
  }
  return power
}

function aim(run, e, kind, duration, paths) {
  e.state = 'aim'
  e.aim = paths
  e.timer = e.windup = duration * run.mode.warning
  run.emit('warn', e, { kind, source: e.type, caster: e.id })
}

function mark(run, source, x, y, r) {
  const b = run.bounds
  x = clamp(x, b.px, b.px2)
  y = clamp(y, b.py, b.py2)
  if (run.world) {
    const point = { x, y, r: source === 'burrower' ? MOB_STATS.burrower[0] : 14 }
    freeBody(point, b.px)
    x = point.x
    y = point.y
  }
  return { kind: 'circle', x, y, tx: x, ty: y, r, source }
}

// These enemies use the same locked warnings and recovery states as the
// campaign bosses. Returning false delegates all other types to Run.
export function pursueMob(run, e, dt) {
  if (!Object.hasOwn(MOB_STATS, e.type)) return false
  const p = run.player
  const facing = Math.atan2(p.y - e.y, p.x - e.x)
  const distance = Math.hypot(p.y - e.y, p.x - e.x)
  const ranged = e.type === 'gunner' || e.type === 'summoner'
  const scale = run.world ? 1.4 : 1
  const inside = run.world || (e.x > 65 && e.x < 1215 && e.y > 91 && e.y < 643)
  const keepBack = ranged && inside && distance < 340 * scale && run.time < run.duration
  const side = e.id % 2 ? 1 : -1
  const angle = facing + (keepBack ? side * (distance < 205 * scale ? 2.32 : 1.4) : 0)
  const step = dt * e.speed * (keepBack && !run.world ? 0.72 : 1) * (e.slow ? 0.38 : 1)
  e.dx = Math.cos(facing)
  e.dy = Math.sin(facing)
  e.x += step * Math.cos(angle)
  e.y += step * Math.sin(angle)
  if (e.attackCD > 0 || !inside || distance > 610 * scale || e.type === 'warder') return true

  if (e.type === 'burrower') {
    // The worm remains vulnerable at the entry hole until its exit flashes.
    const project = run.campaign && run.difficulty !== 'relaxed'
    const lead = p.moving ? (project ? run.walkSpeed * 0.91 * run.mode.warning : 52 * scale) : 0
    aim(run, e, 'circle', 1.03, [
      mark(run, e.type, p.x + p.dx * lead, p.y + p.dy * lead, 61 * scale),
    ])
  } else if (e.type === 'gunner') {
    const paths = [-0.29, 0, 0.29].map((offset) => ({
      kind: 'arrow',
      source: e.type,
      r: 7,
      x: e.x,
      y: e.y,
      tx: e.x + 1450 * Math.cos(facing + offset),
      ty: e.y + 1450 * Math.sin(facing + offset),
    }))
    aim(run, e, 'arrow', 0.84, paths)
  } else if (e.phase < 2 && run.time < run.duration) {
    // A finite escort avoids stalling the cleanup at the end of a wave.
    const x = e.x + 40 * e.dx,
      y = e.y + 40 * e.dy
    aim(run, e, 'circle', 1.18, [
      mark(run, e.type, x - 68 * e.dy, y + 68 * e.dx, 31),
      mark(run, e.type, x + 68 * e.dy, y - 68 * e.dx, 31),
    ])
  }
  return true
}

export function releaseMob(run, e) {
  if (e.type !== 'burrower' && e.type !== 'summoner' && e.type !== 'gunner') return false
  if (e.type === 'burrower') {
    const [exit] = e.aim
    e.x = exit.x
    e.y = exit.y
    run.emit('burst', exit, { r: exit.r, color: '#b878ff' })
    if (Math.hypot(e.x - run.player.x, e.y - run.player.y) < exit.r + run.player.r) {
      run.hurt(e.type, 'circle')
    }
    e.attackCD = 2.6
  } else if (e.type === 'gunner') {
    for (const path of e.aim) {
      const speed = 290 * run.mode.speed * (run.world ? 1.42 : 1)
      run.shots.push({
        id: ++run.uid,
        kind: 'enemy',
        source: e.type,
        hostile: true,
        x: e.x,
        y: e.y,
        r: path.r,
        color: '#ff8e47',
        life: 5,
        vx: ((path.tx - path.x) / 1450) * speed,
        vy: ((path.ty - path.y) / 1450) * speed,
      })
    }
    e.attackCD = 2.2
  } else {
    e.phase++
    for (const point of e.aim) {
      if (run.enemies.length >= (run.enemyLimit ?? 96)) break
      run.emit('burst', point, { r: point.r, color: '#9ff977' })
      run.spawn('wisp', point.x, point.y)
    }
    e.attackCD = 3.25
  }
  e.state = 'rest'
  e.timer = 0.55
  e.aim = []
  return true
}
