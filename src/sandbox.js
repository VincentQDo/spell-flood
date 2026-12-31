import { Run, RUNES, PERKS, generator } from './sim.js'
import { castCraft } from './spellcraft.js'
import { outside } from './arrivals.js'

const TAU = Math.PI * 2
const RUN_BUILD = ['power', 'power', 'haste', 'haste', 'twin', 'echo', 'surge', 'ward']
const NOVA = [
  ['fork', 'recall'],
  ['frost', 'blast'],
  ['orbit', 'fork'],
  ['pierce', 'chain'],
  ['chain', 'frost'],
  ['vortex', 'pierce'],
  ['recall', 'orbit'],
  ['blast', 'vortex'],
  ['prism', 'ricochet'],
  ['ember', 'toxin'],
  ['ricochet', 'frost'],
  ['toxin', 'ember'],
]
const PACKS = [
  ['wisp', 'wisp', 'brute', 'wisp', 'wisp', 'bat'],
  ['bat', 'bat', 'archer', 'bat', 'wisp', 'bat'],
  ['wisp', 'brute', 'wisp', 'mage', 'brute', 'wisp'],
  ['archer', 'wisp', 'bat', 'wisp', 'mage', 'bat'],
]
const PATROLS = [
  ['warder', 'wisp', 'wisp', 'brute', 'wisp', 'archer'],
  ['bat', 'burrower', 'bat', 'bat', 'wisp', 'wisp'],
  ['wisp', 'gunner', 'wisp', 'warder', 'brute', 'wisp'],
  ['summoner', 'bat', 'wisp', 'brute', 'wisp', 'mage'],
  ['brute', 'burrower', 'wisp', 'wisp', 'bat', 'gunner'],
]
const POWER = {
  // Opening packs, spawn interval, base health and maximum supporting casters.
  run: { packs: 3, interval: 1.15, health: 0.8, ranged: 3, cap: 40 },
  max: { packs: 6, interval: 0.51, health: 1.1, ranged: 5, cap: 64 },
  chaos: { packs: 11, interval: 0.16, health: 1.78, ranged: 8, cap: 88 },
}
const THREATS = ['training', 'onslaught', 'cataclysm']
const ELITE_ORDER = ['swift', 'iron', 'brood']
const RANGED = new Set(['gunner', 'archer', 'mage', 'summoner', 'burrower'])
const LIMIT = 108
const HOSTILE_LIMIT = 48
const FISSURE_WINDUP = 0.9
const FISSURE_RADIUS = 81
const FISSURE_SPACING = 114
const BRANCH_SIZE = { fork: 3, orbit: 2, pierce: 1, recall: 1, ricochet: 1, prism: 3 }
const isBoss = (e) => e.type === 'king' || e.type === 'knight'
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

// A private wave-nine run. Every upgrade, counter, timer and random stream
// belongs to this instance. Only the two endless presets use the pack director.
export class Sandbox extends Run {
  constructor(
    {
      pair,
      arena = 'horde',
      power = 'chaos',
      immortal = false,
      threat = 'onslaught',
      seed = 777,
      hero = 'hero',
    } = {},
    world,
  ) {
    super(seed, 'normal', hero)
    if (world) this.world = world
    this.wave = 8
    this.startWave()
    this.sandbox = true
    this.immortal = false
    this.threat = 'onslaught'
    this.arena = world ? 'wildlands' : ['horde', 'boss', 'final'].includes(arena) ? arena : 'horde'
    this.unlocked = Object.keys(RUNES)
    this.bosses = 0
    this.novaCD = 8
    this.nova = 0
    this.secondRing = Infinity
    this.aims = []
    this.eggs = []
    this.recruits = 0
    this.elites = 0
    this.branches = 0
    this.nextHeart = 0
    this.fissure = null
    this.nextFissure = 1.7
    this.configure({ pair, power, immortal, threat })
    this.player.hp = this.player.maxHp
    this.player.ward = this.levels.ward
    this.cast = 0.25
    if (this.arena === 'final') return

    this.cast = 0
    this.duration = Infinity
    this.schedule = []
    this.roll = generator(this.seed + 91837)
    this.pack = 0
    this.nextPack = 0.2
    this.nextBoss = 5
    // The open world has its own encounter director and opening population.
    if (world) return
    if (this.arena === 'boss') this.summon()
    if (this.threat === 'training') {
      const groups = this.arena === 'boss' ? 3 : 7
      for (let i = 0; i < groups; i++) this.spawnPack(5, true)
    } else {
      const groups = POWER[this.power].packs + (this.threat === 'cataclysm' ? 2 : 0)
      for (let i = 0; i < groups; i++) this.reinforce(this.arena === 'boss' ? 3 : 6, true)
    }
  }

  snapshot() {
    return null
  }

  get boss() {
    return this.enemies.find(isBoss)
  }

  get pressure() {
    if (this.arena === 'final' || this.threat === 'training') return 1
    const span = this.threat === 'cataclysm' ? 9 : 12
    return Math.min(5, 1 + Math.floor((this.time + 1e-8) / span))
  }

  get warnings() {
    const warnings = super.warnings
    if (this.fissure) {
      const { marks, impact, r } = this.fissure
      const progress = clamp(1 - (impact - this.time) / FISSURE_WINDUP, 0, 1)
      for (const point of marks) {
        warnings.push({ ...point, r, kind: 'circle', source: 'fissure', progress })
      }
    }
    return warnings
  }

  get enemyLimit() {
    if (this.arena === 'final') return 96
    const duel = this.arena === 'boss'
    if (this.threat === 'training') return duel ? 32 : 68
    const cap = POWER[this.power].cap + (this.threat === 'cataclysm' ? 8 : 0)
    return duel ? Math.ceil(cap * 0.55) : cap
  }

  configure(options = {}) {
    const { pair, power, immortal, threat } = Array.isArray(options) ? { pair: options } : options
    if (
      Array.isArray(pair) &&
      pair.length === 2 &&
      pair[0] !== pair[1] &&
      this.unlocked.includes(pair[0]) &&
      this.unlocked.includes(pair[1])
    )
      this.runes = [...pair]
    if (typeof immortal === 'boolean') this.immortal = immortal
    if (THREATS.includes(threat)) this.threat = threat
    if (this.power && (power === this.power || !['run', 'max', 'chaos'].includes(power))) return
    this.power = power === 'run' || power === 'max' ? power : 'chaos'

    const p = this.player
    const full = p.hp === p.maxHp
    const dashFraction = p.cooldown / p.dashCD
    const castFraction = this.cast / this.castInterval
    this.upgrades = []
    for (const perk of PERKS) {
      const count =
        this.power === 'run' ? RUN_BUILD.filter((id) => perk.id === id).length : perk.limit
      this.levels[perk.id] = count
      for (let i = 0; i < count; i++) this.upgrades.push(perk)
    }
    this.updateStats()
    if (this.power === 'chaos') this.castCD = 1 / 6
    p.hp = full ? p.maxHp : Math.min(p.hp, p.maxHp)
    p.cooldown = dashFraction * p.dashCD
    this.castInterval = this.castCD * (p.haste ? 0.68 : 1)
    this.cast = castFraction * this.castInterval
  }

  hurt(source, attack, parried) {
    // Dash timing and perfect bonuses still work with invincibility enabled.
    if (!this.immortal || this.player.invuln > 0) super.hurt(source, attack, parried)
  }

  fireNova() {
    if (this.status !== 'playing' || this.nova > 0) return false
    this.nova = this.novaCD
    this.secondRing = this.time + 0.2
    this.emit('nova', this.player)
    this.ring(0)
    return true
  }

  ring(index) {
    const p = this.player
    if (this.mods) return castCraft(this, (index * TAU) / 24, p, 12)
    // Compatibility path for in-memory simulations predating the spellbook.
    for (let i = 0; i < NOVA.length; i++) {
      const angle = ((i * 2 + index) * TAU) / (2 * NOVA.length)
      super.projectile('bolt', p.x, p.y, angle, NOVA[(i + index * 5) % NOVA.length])
    }
  }

  step(dt, input) {
    if (this.status !== 'playing' || !(dt > 0)) return
    this.aims.length = 0
    this.branches = 0
    this.nova = this.nova - dt < 1e-8 ? 0 : this.nova - dt
    if (this.arena !== 'final') this.direct()
    super.step(dt, input)
    if (this.status === 'dead') this.fissure = null
    if (this.status === 'playing' && this.time + 1e-8 >= this.secondRing) {
      this.secondRing = Infinity
      this.ring(1)
    }
  }

  // A living boss can cut across a repeated movement path. Lock all three
  // circles at the start of the warning so a turn, stop or timed dash works.
  moveEnemies(dt) {
    super.moveEnemies(dt)
    const p = this.player
    const brutal = this.threat === 'cataclysm'
    if (this.arena === 'final' || (!brutal && (this.arena !== 'boss' || this.pressure < 4))) {
      this.fissure = null
      return
    }
    if (this.fissure) {
      if (this.time + 1e-8 < this.fissure.impact) return
      const { marks, r } = this.fissure
      this.fissure = null
      this.nextFissure = this.time + (brutal ? 2.25 : 3.3)
      for (const point of marks) this.emit('fissure', point, { r, color: '#ff9c57' })
      // A player straddling two adjacent circles still takes only one hit.
      if (marks.some((m) => Math.hypot(m.x - p.x, m.y - p.y) <= r + p.r)) {
        this.hurt('fissure', 'circle')
      }
      return
    }
    if (this.time + 1e-8 < this.nextFissure || !this.boss?.hp || this.boss.approaching) return
    // Finish a committed warning above, but outrunning the boss stops
    // new ground attacks until the player can see it again.
    if (this.entryView && outside(this.entryView, this.boss.x, this.boss.y, 0)) return
    const scale = this.world ? 1.5 : 1
    const lead = p.moving ? 220 * scale : 0
    const dx = -p.dy * FISSURE_SPACING * scale
    const dy = p.dx * FISSURE_SPACING * scale
    // Shift the whole row near a wall to keep the three warnings distinct.
    const x = clamp(
      p.x + p.dx * lead,
      82 + Math.abs(dx),
      (this.world?.width ?? 1280) - 82 - Math.abs(dx),
    )
    const y = clamp(
      p.y + p.dy * lead,
      105 + Math.abs(dy),
      (this.world?.height ?? 720) - 90 - Math.abs(dy),
    )
    this.fissure = {
      r: FISSURE_RADIUS * scale,
      marks: [-1, 0, 1].map((i) => ({ x: x + dx * i, y: y + dy * i })),
      impact: this.time + FISSURE_WINDUP,
    }
    this.emit('warn', { x, y }, { kind: 'circle', source: 'fissure' })
  }

  // Pick distinct lanes for the entire volley, including Twin Star, Mirror Cast
  // and a simultaneous dash. Don't pile several identical bolts onto one foe.
  bolt(runes) {
    if (!this.hasRoom(24)) return false
    const p = this.player
    let aim,
      best = Infinity
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.approaching || this.aims.some((a) => a.id === e.id)) continue
      const dx = e.x - p.x,
        dy = e.y - p.y
      const distance = this.world ? dx * dx + dy * dy : Math.hypot(dx, dy)
      if (distance >= best) continue
      const travel = Math.min(
        0.48,
        this.world ? Math.sqrt(distance) / (650 * this.spellReach) : distance / 650,
      )
      const direction = Math.atan2(dy + e.vy * travel, dx + e.vx * travel)
      if (this.aims.some((a) => Math.cos(a.angle - direction) > 0.95)) continue
      best = distance
      aim = { id: e.id, angle: direction }
    }
    if (!aim) return false
    this.aims.push(aim)
    this.projectile('bolt', p.x, p.y, aim.angle, runes)
    this.emit('cast', p, { rune: runes[0], second: runes[1], angle: aim.angle })
    return true
  }

  hasRoom(count) {
    const limit = this.world ? 172 : LIMIT
    if (this.shots.length + count <= limit) return true
    // Even if every enemy projectile slot is full, this request cannot
    // fit. Skip the scan on each shatter or fragment in a dense barrage.
    if (this.shots.length + count > limit + HOSTILE_LIMIT) return false
    let used = 0
    for (const s of this.shots) if (!s.hostile && ++used + count > limit) return false
    return count <= limit
  }

  projectile(...args) {
    if (this.hasRoom(1)) return super.projectile(...args)
  }

  release(e) {
    // Reserve enemy shot capacity separately. If a new fan would overflow,
    // retire its oldest predecessors first so the promised pattern stays intact.
    super.release(e)
    if (this.shots.length <= HOSTILE_LIMIT) return
    let remove = -HOSTILE_LIMIT
    for (const s of this.shots) if (s.hostile) remove++
    if (remove > 0) this.shots = this.shots.filter((s) => !s.hostile || remove-- <= 0)
  }

  castSpell(runes, secondary = false) {
    if (this.mods || this.power !== 'chaos') return super.castSpell(runes, secondary)
    if (!this.bolt(runes)) return false
    if (!secondary) this.bolt(this.casts % 2 ? runes : [...runes].reverse())
    return true
  }

  trigger(runes, ...args) {
    // Reserve room for branches as a unit. Orbit creates stars in pairs, and
    // splitting that operation could mutate the preceding projectile.
    if (!runes.length || this.branches >= 48) return
    const slots = BRANCH_SIZE[runes[0]]
    if (slots && !this.hasRoom(slots)) return
    this.branches++
    super.trigger(runes, ...args)
  }

  damage(enemy, power, color, shot, critical) {
    const alive = enemy.hp > 0
    super.damage(enemy, power, color, shot, critical)
    if (!alive || enemy.hp) return
    // Delay the hatch until the next update. A single explosion cannot kill
    // both a brood parent and its children while iterating the same array.
    if (enemy.elite === 'brood') {
      const egg = { x: enemy.x, y: enemy.y }
      if (this.world) {
        egg.x = clamp(egg.x, this.bounds.ex + 24, this.bounds.ex2 - 24)
        egg.hatch = this.time + 0.4
      }
      this.eggs.push(egg)
    }
    if (isBoss(enemy)) {
      this.fissure = null
      this.bosses++
      const delay = this.threat === 'training' ? 5.5 : 4.9 - 0.45 * this.pressure
      this.nextBoss = this.time + (this.arena === 'boss' ? 0.65 : delay)
    }
  }

  moveDrops(dt) {
    // Many enemies die at once in an endless arena. Keep the floor legible
    // and remove redundant hearts while the invincible player is at full HP.
    if (this.arena !== 'final' && this.drops.length) {
      if (this.immortal && this.player.hp === this.player.maxHp) {
        this.drops = this.drops.filter((d) => d.kind !== 'heart')
      } else if (this.threat !== 'training') {
        // Large packs drop too many hearts to leave on the player at once.
        this.drops = this.drops.filter((d) => {
          if (d.kind !== 'heart' || d.life < 9) return true
          if (this.time < this.nextHeart) return false
          // Cataclysm starts at five seconds and adds a second per tier.
          this.nextHeart = this.time + (this.threat === 'cataclysm' ? 4 + this.pressure : 2.4)
          return true
        })
      }
      if (this.drops.length > 8) this.drops = this.drops.slice(-8)
    }
    super.moveDrops(dt)
  }

  summon() {
    const king = (this.bosses % 2 === 0) === (this.arena === 'boss')
    const x = this.player.x > 640 ? 235 : 1045
    const boss = this.spawn(king ? 'king' : 'knight', x, 172 + this.roll() * 362)
    if (this.threat === 'training') {
      if (this.arena === 'boss' && this.power === 'chaos') boss.hp = boss.maxHp *= 3
    } else {
      const base = { run: 1.05, max: 1.7, chaos: 3.2 }[this.power]
      const scale = 1 + 0.1 * (this.pressure - 1) + (this.threat === 'cataclysm' ? 0.3 : 0)
      boss.hp = boss.maxHp = Math.round(
        boss.maxHp * base * scale * (this.arena === 'boss' ? 1.35 : 1),
      )
      boss.speed *= 1 + 0.04 * this.pressure
    }
    this.nextBoss = Infinity
  }

  direct() {
    if (this.time >= this.nextBoss && this.enemies.length < this.enemyLimit) this.summon()
    if (this.eggs.length) {
      for (const egg of this.eggs) {
        for (const offset of [-26, 26]) {
          if (this.enemies.length >= this.enemyLimit) break
          this.spawn('wisp', clamp(egg.x + offset, 32, 1248), clamp(egg.y, 63, 656))
        }
      }
      this.eggs.length = 0
    }
    if (this.time < this.nextPack) return
    if (this.threat !== 'training') return this.assault()
    const duel = this.arena === 'boss'
    const chaos = this.power === 'chaos'
    const cap = (duel ? 32 : 68) - (this.boss ? 0 : 1)
    const target = (duel ? 10 : 22) * (chaos ? 1 : 0.6)
    const count = this.enemies.length
    const interval = chaos ? 0.17 : this.power === 'max' ? 0.46 : 0.72
    this.nextPack = this.time + (count < target ? 0.09 : interval * (duel ? 1.7 : 1))
    if (count < cap) this.spawnPack(Math.min(cap - count, duel ? 3 : 5))
  }

  assault() {
    const duel = this.arena === 'boss'
    const stock = POWER[this.power]
    const cataclysm = this.threat === 'cataclysm'
    const stage = this.pressure - 1
    const free = this.enemyLimit - this.enemies.length - (this.boss ? 0 : 1)
    // Pulses of reinforcements with short breathers give a retreating player
    // a chance to cross a lane. The director stops accelerating at tier five.
    const pulse = this.time % 8
    const target = this.enemyLimit * (cataclysm ? 0.5 : 0.38)
    let interval = (stock.interval * (cataclysm ? 0.84 : 1)) / (1 + 0.1 * stage)
    if (this.enemies.length < target) interval *= 0.65
    if (pulse > 6.7) interval *= 2.2
    this.nextPack = this.time + Math.max(0.083, interval * (duel ? 1.5 : 1))
    if (free > 0) this.reinforce(Math.min(free, duel ? 3 : 6))
  }

  reinforce(count, opening = false) {
    const pack = this.pack++
    const cataclysm = this.threat === 'cataclysm'
    const stock = POWER[this.power]
    const stage = this.pressure - 1
    const patrol = PATROLS[(pack + Math.floor(this.time / 6)) % PATROLS.length]
    const angle = pack * 2.4 + 0.42 * this.roll()
    const frequency = cataclysm ? 7 : 11
    const rangedLimit = stock.ranged + Math.floor(stage / 2) + (cataclysm ? 2 : 0)
    // After the first two tiers, use sturdier vanguards when a build wipes
    // out entire patrols. No change to existing enemies or the population cap.
    const vanguard =
      this.arena === 'horde' && stage >= 2 && this.enemies.length < this.enemyLimit / 5
    let ranged = 0,
      brutes = 0,
      guards = 0,
      elites = 0
    for (const e of this.enemies) {
      if (RANGED.has(e.type)) ranged++
      if (e.type === 'brute') brutes++
      if (e.type === 'warder') guards++
      if (e.elite) elites++
    }
    for (let i = 0; i < count; i++) {
      const n = this.recruits++
      let type = patrol[(pack + i) % patrol.length]
      if (RANGED.has(type) && ++ranged > rangedLimit) type = 'bat'
      if (type === 'brute' && ++brutes > 7 + stage) type = 'wisp'
      if (type === 'warder' && ++guards > 4) type = 'wisp'
      const point = this.entry(angle + 0.14 * (i - (count - 1) / 2), opening)
      const e = this.spawn(type, point.x, point.y)
      // Stagger aim times even for adjacent casters in the same formation.
      e.attackCD = 0.35 + this.roll() * 1.3
      e.speed *= (cataclysm ? 1.13 : 1) + stage * 0.05
      const health = stock.health * ((cataclysm ? 1.25 : 1) + 0.14 * stage)
      if (n % frequency === 2 && elites < 7) {
        e.elite = ELITE_ORDER[this.elites++ % ELITE_ORDER.length]
        elites++
        e.points *= 3
        if (e.elite === 'swift') e.speed *= 1.4
      }
      const armor = e.elite ? 1.6 : vanguard && i < 2 ? 1.45 : 1
      e.hp = e.maxHp = Math.round(e.maxHp * health * armor)
    }
  }

  entry(angle, opening) {
    // Try several adjacent lanes, then use the roomiest one. Never create a
    // new reinforcement in melee range even when the player hugs the border.
    let best,
      clearance = -1
    for (let i = 0; i < 5; i++) {
      const a = angle + i * 0.61
      const radius = opening ? 0.68 + this.roll() * 0.34 : 0.88 + this.roll() * 0.19
      let x = 640 + Math.cos(a) * 559 * radius
      let y = 365 + Math.sin(a) * 276 * radius
      if ((x - this.player.x) ** 2 + (y - this.player.y) ** 2 < 195 ** 2) {
        x = 1280 - x
        y = 730 - y
      }
      let distance = Infinity
      for (const e of this.enemies) {
        distance = Math.min(distance, (x - e.x) ** 2 + (y - e.y) ** 2)
      }
      if (distance > clearance) {
        clearance = distance
        best = { x, y }
      }
      if (clearance >= 48 ** 2) break
    }
    return best
  }

  spawnPack(count, opening = false) {
    // Walk the perimeter by the golden angle so consecutive packs attack
    // different sides. Keep a clear patch around the moving player.
    const i = this.pack++
    const a = i * 2.4 + this.roll() * 0.5
    const radius = opening ? 0.69 + this.roll() * 0.27 : 0.88 + this.roll() * 0.19
    let x = 640 + Math.cos(a) * 550 * radius
    let y = 365 + Math.sin(a) * 278 * radius
    if (Math.hypot(x - this.player.x, y - this.player.y) < 225) {
      x = 1280 - x
      y = 730 - y
    }
    const pattern = PACKS[(opening ? i : Math.floor(this.time / 6)) % PACKS.length]
    let ranged = 0,
      brutes = 0
    for (const e of this.enemies) {
      if (e.type === 'archer' || e.type === 'mage') ranged++
      if (e.type === 'brute') brutes++
    }
    for (let n = 0; n < count; n++) {
      let type = pattern[(i + n) % pattern.length]
      if (type === 'brute' && ++brutes > 7) type = 'wisp'
      if ((type === 'mage' || type === 'archer') && ++ranged > 4) type = 'bat'
      const offset = (n - (count - 1) / 2) * 44
      this.spawn(
        type,
        clamp(x - Math.sin(a) * offset, 33, 1247),
        clamp(y + Math.cos(a) * offset, 71, 660),
      )
    }
  }
}
