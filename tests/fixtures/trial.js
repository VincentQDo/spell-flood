import { Run, RUNES, PERKS, generator } from '../../src/sim.js'

const DUELS = ['knight', 'king', 'moth']
const TAU = 2 * Math.PI
const clamp = (n, min, max) => Math.min(max, Math.max(n, min))

// One attacking, one defensive and one unrestricted offer. The same seed gives
// the same offers independently of how long the previous duel took.
function rewards(seed, levels) {
  const roll = generator(seed)
  const pool = PERKS.filter((u) => levels[u.id] < u.limit)
  function draw(ids) {
    const options = ids ? pool.filter((u) => ids.includes(u.id)) : pool
    const choice = options[Math.floor(roll() * options.length)]
    pool.splice(pool.indexOf(choice), 1)
    return choice
  }
  return [draw(['power', 'haste', 'surge', 'twin', 'echo']), draw(['heart', 'dash', 'ward']), draw()]
}

// The trial reuses the campaign's movement, projectile branches, enemy states
// and collision handling. Only the duel director and the Moth's attacks differ.
export class Trial extends Run {
  constructor(seed = 777, difficulty = 'normal', runes, hero = 'hero') {
    super(seed, difficulty, hero)
    this.trial = true
    this.splits = []
    this.unlocked = Object.keys(RUNES)
    if (
      Array.isArray(runes) &&
      runes.length === 2 &&
      runes[0] !== runes[1] &&
      this.unlocked.includes(runes[0]) &&
      this.unlocked.includes(runes[1])
    ) {
      this.runes = [...runes]
    }
    this.initialRunes = [...this.runes]
  }

  startWave() {
    // Run's constructor also calls this for duel one.
    super.startWave()
    this.duration = Infinity
    this.schedule = []
    this.roll = generator(this.seed + 37003 * this.wave)
    const side = this.roll() < 0.5 ? -1 : 1
    const type = DUELS[this.wave - 1]
    this.boss = this.spawn(type, 640 + side * (type === 'moth' ? 145 : 340), 189 + 70 * this.roll())
    // The campaign's King assumes eight upgrades. Here the player has one.
    const hp = [380, 960, 1300][this.wave - 1]
    this.boss.hp = this.boss.maxHp = Math.round(hp * this.mode.health)
    this.boss.enraged = false
    this.boss.side = side
    this.flare = null
    this.nextFlare = 1.6

    // Limited reinforcements give branching spells a second target. Defeating
    // the boss dismisses the rest, including enemies still waiting to spawn.
    const times = [
      [5, 14],
      [4, 10, 17, 25],
      [6, 15, 24],
    ][this.wave - 1]
    for (const [i, time] of times.entries()) {
      const edge = this.roll() < 0.5 ? 24 : 1256
      const y = 155 + this.roll() * 408
      this.schedule.push({ time, type: i % 2 ? 'bat' : 'wisp', x: edge, y })
      if (this.wave === 2 || i === 0) {
        this.schedule.push({ time: time + 0.25, type: 'wisp', x: edge, y: y + 41 })
      }
    }
  }

  step(dt, input) {
    super.step(dt, input)
    if (this.status !== 'playing') return
    const e = this.boss
    if (e.hp <= 0) this.clearWave()
    else if (e.type === 'moth' && !e.enraged && e.hp <= e.maxHp / 2) {
      // A brief break between forms dispels the old pattern before the curtain.
      this.shots = this.shots.filter((s) => !s.hostile)
      this.flare = null
      this.nextFlare = this.time + 1.6
      Object.assign(e, {
        enraged: true,
        phase: 0,
        state: 'rest',
        timer: 0.56,
        attackCD: 0.22,
        aim: [],
      })
      this.emit('burst', e, { r: 156, color: '#ff68d9' })
      this.emit('eclipse', e)
    }
  }

  hurt(source, attack, parried) {
    // A boss killed by an earlier shot in the same tick cannot hit back.
    if (this.boss.hp > 0) super.hurt(source, attack, parried)
  }

  // From the second duel, a falling star marks the player's current position.
  // Its target stays fixed so a short sidestep is enough to avoid it.
  get warnings() {
    const warnings = super.warnings
    if (this.flare) warnings.push({ ...this.flare })
    return warnings
  }

  moveEnemies(dt) {
    super.moveEnemies(dt)
    if (this.wave === 1) return
    if (this.flare) {
      const f = this.flare
      f.progress += dt / this.mode.warning
      if (f.progress < 1) return
      this.emit('burst', f, { r: f.r, color: '#ff585e' })
      if (Math.hypot(f.x - this.player.x, f.y - this.player.y) <= this.player.r + f.r)
        this.hurt('star', 'circle')
      this.flare = null
    } else if (this.time >= this.nextFlare && this.boss.aim[0]?.kind !== 'circle') {
      const { x, y } = this.player
      this.flare = { kind: 'circle', x, y, tx: x, ty: y, r: 69, progress: 0 }
      this.nextFlare = this.time + 2.6
      this.emit('warn', this.flare, { kind: 'circle' })
    }
  }

  clearWave() {
    this.splits.push(this.time)
    this.score += 100 * this.wave + (this.waveHits === 0 ? 150 : 0)
    this.pools.length = 0
    this.enemies.length = this.shots.length = this.drops.length = this.schedule.length = 0
    this.flare = null
    if (this.wave === DUELS.length) {
      this.status = 'won'
      this.emit('won', this.player)
      return
    }
    this.status = 'reward'
    this.heal(2)
    this.choices = rewards(this.seed + this.wave * 48611, this.levels)
    this.emit('clear', this.player)
  }

  pursue(e, dt) {
    if (e.type !== 'moth') return super.pursue(e, dt)
    const p = this.player
    // Flit between the two sides of the player, away from the walls.
    const x = 640 + (p.x - 640) * 0.45 + e.side * 235
    const y = 365 + (365 - p.y) * 0.56
    const scale = Math.min(
      1,
      (e.speed * dt * (e.slow ? 0.63 : 1)) / (Math.hypot(x - e.x, y - e.y) || 1),
    )
    e.x += (x - e.x) * scale
    e.y += (y - e.y) * scale
    const angle = Math.atan2(p.y - e.y, p.x - e.x)
    e.dx = Math.cos(angle)
    e.dy = Math.sin(angle)
    if (e.attackCD > 0) return
    const cycle = e.enraged
      ? ['curtain', 'wings', 'bloom', 'charge', 'wings', 'charge']
      : ['wings', 'bloom', 'charge']
    const attack = cycle[e.phase++ % cycle.length]
    if (attack === 'charge') return this.telegraph(e, 'charge')

    e.aim = []
    e.state = 'aim'
    e.windup = (attack === 'bloom' ? 1.12 : 0.85) * this.mode.warning
    e.timer = e.windup
    if (attack === 'bloom') this.bloom(e)
    else if (attack === 'curtain') this.curtain(e)
    else this.wings(e, angle)
    this.emit('warn', e, { kind: e.aim[0].kind })
  }

  wings(e, angle) {
    // A broken radial pattern. Four missing spokes leave wide escape routes.
    const group = e.enraged ? 5 : 4
    for (let i = 0; i < group * 4; i++) {
      if (i % group === 2) continue
      const theta = angle + (i * TAU) / (4 * group)
      e.aim.push({
        kind: 'arrow',
        x: e.x,
        y: e.y,
        r: 7,
        tx: e.x + Math.cos(theta) * 460,
        ty: e.y + Math.sin(theta) * 460,
      })
    }
  }

  curtain(e) {
    // Enter from the far edge. Every group leaves two consecutive lanes empty.
    const y = this.player.y < 365 ? 660 : 72
    const offset = Math.floor(this.roll() * 6)
    for (let i = 0; i < 22; i++) {
      if ((i + offset) % 6 < 2) continue
      const x = 94 + i * 52
      e.aim.push({ kind: 'arrow', x, y, tx: x, ty: 732 - y, r: 8 })
    }
  }

  bloom(e) {
    const p = this.player
    const x = clamp(p.x + (p.moving ? 63 * p.dx : 0), 82, 1198)
    const y = clamp(p.y + (p.moving ? 63 * p.dy : 0), 105, 630)
    const count = e.enraged ? 6 : 4
    e.aim.push({ kind: 'circle', x, y, tx: x, ty: y, r: e.enraged ? 78 : 70 })
    // Point a gap toward the arena center, even for targets trapped in a corner.
    for (let i = 0; i < count; i++) {
      const angle = Math.atan2(365 - y, 640 - x) + ((i + 0.5) * TAU) / count
      const sx = x + Math.cos(angle) * 187
      const sy = y + Math.sin(angle) * 187
      if (sx < 44 || sx > 1236 || sy < 62 || sy > 666) continue
      e.aim.push({ kind: 'circle', x: sx, y: sy, tx: sx, ty: sy, r: 55 })
    }
  }

  release(e) {
    if (e.type !== 'moth') return super.release(e)
    if (e.aim[0].kind === 'arrow') {
      const speed = (e.enraged ? 221 : 196) * this.mode.speed
      for (const a of e.aim) {
        const dx = a.tx - a.x,
          dy = a.ty - a.y
        const unit = speed / Math.hypot(dx, dy)
        this.shots.push({
          id: ++this.uid,
          kind: 'enemy',
          hostile: true,
          source: e.type,
          x: a.x,
          y: a.y,
          vx: unit * dx,
          vy: unit * dy,
          life: 8,
          r: a.r,
          color: '#ff5eac',
        })
      }
      e.aim = []
      e.state = 'rest'
      e.timer = 0.32
    } else super.release(e)
    e.attackCD = e.enraged ? 0.44 : 0.66
    e.side *= -1
  }
}
