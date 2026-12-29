import { Run, RUNES, PERKS, generator } from '../../src/sim.js'

const CYAN = '#64deff'
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const BOONS = [
  { id: 'ward', name: 'Aegis', desc: 'Block the first hit of every stage.' },
  { id: 'twin', name: 'Twin Star', desc: 'Fire two bolts every third cast.' },
  { id: 'dash', name: 'Windstep', desc: 'Dash 25% sooner.' },
  { id: 'echo', name: 'Mirror Cast', desc: 'Cast in reverse too every fourth shot.' },
  { id: 'heart', name: 'Vital Spark', desc: 'Gain one extra heart.' },
  { id: 'surge', name: 'Slipstream', desc: 'Cast a bonus spell on every dash.' },
]

const CURSES = [
  { id: 'hide', name: 'Iron Hide', desc: 'Enemies have 18% more health.' },
  { id: 'fury', name: 'Frenzy', desc: 'Enemies move 15% faster.' },
  { id: 'fuse', name: 'Short Fuse', desc: 'Attack warnings are 15% shorter.' },
  { id: 'flight', name: 'Night Flight', desc: 'Extra bats arrive every six seconds.' },
  { id: 'static', name: 'Stormfront', desc: 'Lightning targets you every five seconds.' },
  { id: 'anchor', name: 'Heavy Air', desc: 'Dash takes 20% longer to recharge.' },
]

export function todaySeed(now = new Date()) {
  return now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate()
}

export function forecast(seed = todaySeed()) {
  // Alternate two pools of boons and three pools of curses by UTC day. This
  // prevents consecutive repeats and still allows all 36 combinations.
  const utc = Date.UTC(Math.floor(seed / 10000), (Math.floor(seed / 100) % 100) - 1, seed % 100)
  const day = Math.floor(utc / 86400000) || 0
  const roll = generator(Math.imul(seed, seed))
  const boon = BOONS[2 * Math.floor(roll() * 3) + (day & 1)]
  const curse = CURSES[3 * Math.floor(roll() * 2) + (((day % 3) + 3) % 3)]
  return { boon: { ...boon }, curse: { ...curse } }
}

// Fixed encounter roles with seeded entry lanes, timing jitter and escorts.
function encounter(roll, stage) {
  const plan = []
  function pack(time, type, count = 1, split = false) {
    const edge = Math.floor(roll() * 4)
    const center = 0.2 + 0.6 * roll()
    for (let i = 0; i < count; i++) {
      const side = (edge + (split && i % 2 ? 2 : 0)) % 4
      const u = center + (i - (count - 1) / 2) * 0.075
      const x = side === 0 ? 25 : side === 2 ? 1255 : 90 + u * 1100
      const y = side === 1 ? 45 : side === 3 ? 676 : 86 + u * 558
      plan.push({ time: time + i * 0.08, type, x, y })
    }
  }

  if (stage === 5) {
    for (let i = 0; i < 5; i++) pack(5 + 6 * i, i % 2 ? 'bat' : 'wisp', 2, true)
  } else {
    const groups = [0, 9, 10, 10, 12][stage]
    for (let i = 0; i < groups; i++) {
      const time = (i * 17.5) / groups + (i ? 0.32 * roll() : 0)
      pack(time, 'wisp', stage === 1 ? 3 : 4, roll() < 0.32)
    }
    const roles = [
      {},
      { brute: [3, 11], bat: [7, 14] },
      { brute: [1, 7, 13], bat: [3, 9, 14], archer: [2, 8, 12] },
      { knight: [5], brute: [1, 12], bat: [3, 11], archer: [2, 9], mage: [4, 13] },
      { brute: [1, 6, 10, 14], bat: [2, 5, 9, 13], archer: [3, 7, 12, 15], mage: [2, 8, 11, 16] },
    ][stage]
    for (const [type, times] of Object.entries(roles)) {
      for (const time of times) pack(time + roll() * 0.65, type, type === 'bat' ? 2 : 1, true)
    }
  }
  return plan.sort((a, b) => a.time - b.time)
}

export class Rift extends Run {
  constructor(seed = todaySeed(), difficulty = 'normal', hero = 'hero') {
    super(seed, difficulty, hero)
  }

  // Run's constructor calls startWave once all of the hero's base stats exist.
  prepareRift() {
    this.rift = true
    this.unlocked = Object.keys(RUNES)
    this.speedBonus = this.totalSpeedBonus = 0
    const { boon, curse } = forecast(this.seed)
    this.boon = boon
    this.curse = curse
    // Keep modifiers local. Campaign and trial difficulty tables are shared.
    this.mode = { ...this.mode }
    if (curse.id === 'hide') this.mode.health *= 1.18
    if (curse.id === 'fury') this.mode.speed *= 1.15
    if (curse.id === 'fuse') this.mode.warning *= 0.85
    for (const id of ['power', 'haste', boon.id]) {
      this.levels[id]++
      this.upgrades.push(PERKS.find((perk) => perk.id === id))
    }
    this.updateStats()
    this.player.hp = this.player.maxHp
  }

  updateStats() {
    super.updateStats()
    if (this.curse?.id === 'anchor') this.player.dashCD *= 1.2
  }

  snapshot() {
    return null
  }

  startWave() {
    if (!this.rift) this.prepareRift()
    super.startWave()
    this.biome = this.wave <= 2 ? 4 : 5
    this.duration = this.wave === 5 ? Infinity : 18
    this.roll = generator(Math.imul(this.seed, 79397) + this.wave * 42821)
    this.schedule = encounter(this.roll, this.wave)
    this.storm = []
    this.nextCurse = this.curse.id === 'flight' ? 6 : this.curse.id === 'static' ? 5 : Infinity
    this.boss = null
    if (this.wave === 5) {
      this.boss = this.spawn('dragon', this.roll() < 0.5 ? 295 : 985, 195 + this.roll() * 120)
      this.boss.enraged = false
    }
  }

  clearWave() {
    this.speedBonus = 10 * Math.max(0, Math.floor((this.wave === 5 ? 60 : 30) - this.time + 1e-8))
    this.totalSpeedBonus += this.speedBonus
    this.score += this.speedBonus + 100 * this.wave + (this.waveHits ? 0 : 150)
    this.pools.length = 0
    this.shots.length = this.enemies.length = this.drops.length = this.storm.length = 0
    if (this.wave === 5) {
      this.status = 'won'
      this.emit('won', this.player)
      return
    }
    this.status = 'reward'
    this.heal(1)
    const roll = generator(this.seed + 48611 * this.wave)
    const available = PERKS.filter((perk) => this.levels[perk.id] < perk.limit)
    for (let i = 0; i < 3; i++) {
      this.choices.push(available.splice(Math.floor(roll() * available.length), 1)[0])
    }
    this.emit('clear', this.player)
  }

  step(dt, input) {
    super.step(dt, input)
    if (this.status !== 'playing' || !this.boss) return
    const e = this.boss
    if (e.hp <= 0) this.clearWave()
    else if (!e.enraged && e.hp <= e.maxHp / 2) {
      // Give the player a break and cancel every pending hit before phase two.
      this.shots = this.shots.filter((s) => !s.hostile)
      this.storm = []
      Object.assign(e, {
        enraged: true,
        phase: 0,
        state: 'rest',
        aim: [],
        timer: 0.62,
        attackCD: 0.24,
      })
      this.emit('thunder', e, { enemy: 'dragon' })
    }
  }

  hurt(source, attack, parried) {
    if (!this.boss || this.boss.hp > 0) super.hurt(source, attack, parried)
  }

  get warnings() {
    const cues = super.warnings
    for (const mark of this.storm) {
      cues.push({ ...mark, progress: 1 - mark.timer / mark.windup })
    }
    return cues
  }

  strike(mark) {
    this.emit('lightning', mark, { r: mark.r, color: CYAN })
    const p = this.player
    if (Math.hypot(mark.x - p.x, mark.y - p.y) < mark.r + p.r) {
      this.hurt(mark.source, 'circle')
    }
  }

  mark(from, r, delay, source) {
    const { x, y } = from
    const windup = delay * this.mode.warning
    this.storm.push({ x, y, tx: x, ty: y, kind: 'circle', r, source, windup, timer: windup })
    this.emit('warn', from, { kind: 'circle' })
  }

  moveEnemies(dt) {
    super.moveEnemies(dt)
    for (const mark of this.storm) {
      mark.timer -= dt
      if (mark.timer <= 0) this.strike(mark)
    }
    if (this.storm.length) this.storm = this.storm.filter((m) => m.timer > 0)
    if (this.time >= this.nextCurse && this.time < this.duration - 0.5) {
      if (this.curse.id === 'flight') {
        this.spawn('bat', 25, 116 + 486 * this.roll())
        this.spawn('bat', 1255, 116 + 486 * this.roll())
        this.nextCurse += 6
      } else {
        this.mark(this.player, 73, 1.06, 'star')
        this.nextCurse += 5
      }
    }
    // A dive electrifies the lane behind the Wyrm. Cross early or wait until
    // the trail has discharged before chasing it.
    const e = this.boss
    if (e?.state === 'charge' && (!e.trail || Math.hypot(e.x - e.trail.x, e.y - e.trail.y) > 128)) {
      this.mark(e, e.enraged ? 63 : 50, 0.86, 'dragon')
      e.trail = { x: e.x, y: e.y }
    }
  }

  pursue(e, dt) {
    if (e.type !== 'dragon') return super.pursue(e, dt)
    const p = this.player
    const angle = Math.atan2(p.y - e.y, p.x - e.x)
    e.dx = Math.cos(angle)
    e.dy = Math.sin(angle)
    const speed = e.speed * (e.slow ? 0.63 : 1)
    const offset = Math.sin(e.age * 1.45) * 0.92
    e.x = clamp(e.x + speed * Math.cos(angle + offset) * dt, 90, 1190)
    e.y = clamp(e.y + speed * Math.sin(angle + offset) * dt, 118, 615)
    if (e.attackCD > 0) return

    const cycle = e.enraged
      ? ['dive', 'crossfire', 'storm', 'dive', 'breath']
      : ['storm', 'breath', 'dive']
    const kind = cycle[e.phase++ % cycle.length]
    if (kind === 'dive') {
      e.trail = null
      return this.telegraph(e, 'charge')
    }
    e.state = 'aim'
    e.aim = []
    e.windup = (kind === 'storm' ? 1.04 : 0.8) * this.mode.warning
    e.timer = e.windup
    if (kind === 'storm') this.stormCross(e)
    else if (kind === 'breath') {
      const half = e.enraged ? 6 : 4
      for (let i = -half; i <= half; i++) {
        const a = angle + i * 0.27
        this.boltPath(e, e.x, e.y, a)
      }
    } else {
      // Two offset fans cross the arena from opposite walls.
      const y = p.y < 365 ? 580 : 155
      for (let i = -2; i <= 2; i++) {
        this.boltPath(e, 34, y, i * 0.19 + (y > 365 ? -0.36 : 0.36))
        this.boltPath(e, 1246, 735 - y, Math.PI + i * 0.19 + (y > 365 ? -0.36 : 0.36))
      }
    }
    this.emit('warn', e, { kind: e.aim[0].kind })
  }

  stormCross(e) {
    const p = this.player
    const x = clamp(p.x + (p.moving ? p.dx * 70 : 0), 82, 1198)
    const y = clamp(p.y + (p.moving ? p.dy * 70 : 0), 105, 630)
    const axis = (this.roll() * Math.PI) / 2
    e.aim.push({ x, y, tx: x, ty: y, kind: 'circle', r: 70, source: 'dragon' })
    for (let i = 0; i < 4; i++) {
      const a = axis + (i * Math.PI) / 2
      for (let j = 1; j <= (e.enraged ? 3 : 2); j++) {
        const tx = x + Math.cos(a) * 141 * j,
          ty = y + Math.sin(a) * 141 * j
        if (tx < 45 || tx > 1235 || ty < 65 || ty > 672) break
        e.aim.push({ x: tx, y: ty, tx, ty, kind: 'circle', r: 55, source: 'dragon' })
      }
    }
  }

  boltPath(e, x, y, angle) {
    e.aim.push({
      kind: 'arrow',
      x,
      y,
      tx: x + Math.cos(angle) * 1400,
      ty: y + Math.sin(angle) * 1400,
      r: 8,
    })
  }

  release(e) {
    if (e.type !== 'dragon') return super.release(e)
    const kind = e.aim[0].kind
    if (kind === 'charge') super.release(e)
    else {
      const speed = (e.enraged ? 283 : 252) * this.mode.speed
      for (const a of e.aim) {
        if (kind === 'circle') this.strike(a)
        else {
          this.shots.push({
            id: ++this.uid,
            x: a.x,
            y: a.y,
            r: a.r,
            vx: ((a.tx - a.x) / 1400) * speed,
            vy: ((a.ty - a.y) / 1400) * speed,
            hostile: true,
            source: 'dragon',
            kind: 'enemy',
            life: 7,
            color: CYAN,
          })
        }
      }
      e.aim = []
      e.state = 'rest'
      e.timer = 0.38
    }
    e.attackCD = e.enraged ? 0.44 : 0.74
  }
}
