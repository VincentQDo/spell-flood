import { worldSize, defaultZoom } from './viewport.js'
import { encounterView, strips, outside as offscreen, margin } from './arrivals.js'
import { hitPriority } from './hitFeedback.js'
import { Sandbox } from './sandbox.js'
import { skillHit } from './spellcraft.js'
import { initSites, tickSites } from './sites.js'

const { width: WIDTH, height: HEIGHT } = worldSize
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const VIEW_X = 1280
const VIEW_Y = 720
// The Legion patrols a wider rectangle than a normal horde. Leave a
// margin inside the widest view for camera easing and sudden dashes.
const LEGION_X = 1550
const LEGION_Y = 855
const LEGION_SIZE = 2440
const LEGION_CORE = 2180
const LEGION_LIMIT = 3400
const CLEAVE = 155
const CYAN = '#7cffff'
const isBoss = (e) => e.type === 'king' || e.type === 'knight'

const bossStats = {
  training: { vitality: 0.8, guard: 0 },
  onslaught: { vitality: 1.12, guard: 900 },
  cataclysm: { vitality: 1.42, guard: 1200 },
}

// A burst can still finish the boss in one shot. Repeated hits while it has
// lost more than 20% plus 10% per active second meet extra armor. It falls
// away naturally, and saved age and HP fully determine it after a reload.
function bossPower(e, power, threat) {
  const { guard } = bossStats[threat]
  if (!guard) return power
  const burst = 0.8 - e.hp / e.maxHp - e.age * 0.1
  if (burst <= 0) return power
  return Math.min(power, Math.max(1, power / (1 + guard * burst ** 3)))
}

const limits = {
  training: { population: 460, ranged: 1, brutes: 12, guards: 2, speed: 0.88, hp: 0.8 },
  onslaught: { population: 1220, ranged: 3, brutes: 36, guards: 6, speed: 1.07, hp: 1 },
  cataclysm: { population: 1480, ranged: 4, brutes: 48, guards: 8, speed: 1.22, hp: 1.22 },
}
export const crowdSizes = [100, 200, 500]

function scaledCrowd(threat, population) {
  const base = limits[threat]
  if (!population) return base
  const scale = (n) => Math.max(1, Math.round((n * population) / base.population))
  return {
    ...base,
    population,
    ranged: scale(base.ranged),
    brutes: scale(base.brutes),
    guards: scale(base.guards),
  }
}

const casters = ['archer', 'mage', 'burrower', 'gunner', 'summoner']
const eliteTypes = ['iron', 'swift', 'brood']
const fxBudget = { hit: 22, death: 36, reaction: 12, spores: 8, arc: 20, element: 18 }

// Fixed world units keep the wave director independent of zoom and screen size.
export class Wildlands extends Sandbox {
  constructor({
    pair = ['ricochet', 'ember'],
    legion = false,
    population,
    frame,
    resuming = false,
    ...options
  } = {}) {
    super({ ...options, pair, hero: 'hero' }, worldSize)
    this.legion = legion === true
    this.population = !this.legion && crowdSizes.includes(population) ? population : 0
    this.stock = scaledCrowd(this.threat, this.population)
    if (frame) this.frame = frame
    this.zoomIndex = defaultZoom
    Object.assign(this.player, { x: WIDTH / 2, y: HEIGHT / 2 })
    this.nextBoss = 10
    this.nextCharge = 0
    this.formation = []
    this.fxCount = {}
    this.hitBudgetSpent = false
    // Restored games place the hero before filling the surrounding area.
    if (!resuming) this.direct(true)
    initSites(this)
  }

  get enemyLimit() {
    // Reserve some offscreen pursuit space when running toward a shrine.
    if (this.legion) return LEGION_LIMIT
    return Math.ceil(this.stock.population * 1.3)
  }

  configure(options = {}) {
    const previous = this.power
    super.configure(options)
    if (this.stock) this.stock = scaledCrowd(this.threat, this.population)
    if (this.power !== previous) {
      const fraction = this.cast / this.castInterval
      this.castCD = { run: 0.35, max: 0.235, chaos: 1 / 6 }[this.power]
      this.castInterval = this.castCD * (this.player.haste ? 0.68 : 1)
      this.cast = fraction * this.castInterval
    }
  }

  step(dt, input) {
    if (this.status !== 'playing' || !(dt > 0)) return
    this.fxCount = {}
    this.hitBudgetSpent = false
    super.step(dt, input)
    // A shrine pulse or a burst of chained reactions can defeat hundreds
    // of foes in one tick. Reinforce from the perimeter before the next
    // frame, with normal spawn clearance and the usual attack delay.
    if (
      this.legion &&
      this.status === 'playing' &&
      this.enemies.length < this.enemyLimit - 1 &&
      this.enemies.length - this.beyond < LEGION_CORE
    ) {
      this.nextPack = 0
      this.direct()
    }
  }

  emit(type, from, extra) {
    // Dense blasts can strike hundreds at once. Thin only cosmetic events,
    // never damage, score, sound cues for incoming attacks, or site progress.
    // The renderer reserves a boss finale even when ordinary deaths are capped.
    if (this.fxCount && fxBudget[type] && !(type === 'death' && isBoss(from))) {
      const count = this.fxCount[type] || 0
      if (count >= fxBudget[type]) {
        if (type === 'hit' && (extra?.reflected || extra?.critical || extra?.boosted)) {
          const candidate = { type, x: from.x, y: from.y, ...extra }
          const last = this.events[this.lastHitIndex]
          if (
            last?.type === 'hit' &&
            hitPriority(candidate, this.view, this.player) >
              hitPriority(last, this.view, this.player)
          )
            this.events[this.lastHitIndex] = candidate
        }
        return
      }
      this.fxCount[type] = count + 1
      if (type === 'hit' && count + 1 === fxBudget.hit) {
        this.hitBudgetSpent = true
        this.lastHitIndex = this.events.length
      }
    }
    super.emit(type, from, extra)
  }

  moveHero(dt, input) {
    const p = this.player
    const starting = !p.dash
    const x = p.x,
      y = p.y
    super.moveHero(dt, input)
    if (starting && p.dash) {
      this.emit('cleave', { x, y }, { angle: Math.atan2(p.dy, p.dx), color: CYAN, r: CLEAVE })
    }
    if (p.dash) {
      // Each enemy can be struck once per dash, even during a slide along a wall.
      for (const e of this.nearby(p.x, p.y, CLEAVE + 48, this.formation)) {
        if (e.hp <= 0 || e.cleaveAt > this.time) continue
        if ((p.x - e.x) ** 2 + (p.y - e.y) ** 2 > (CLEAVE + e.r) ** 2) continue
        e.cleaveAt = this.time + p.dash
        if (!isBoss(e)) e.slow = Math.max(1.3, e.slow)
        skillHit(this, e, 49, CYAN, { x, y })
      }
    }
    tickSites(this, dt)
  }

  telegraph(e, kind) {
    // Give each charging brute its own beat, even after a dozen converge.
    if (e.type === 'brute') {
      if (this.nextCharge > this.time) {
        e.attackCD = 0.35 + this.roll() * 0.6
        return
      }
      this.nextCharge = this.time + 0.33
    }
    super.telegraph(e, kind)
  }

  pursue(e, dt) {
    // Refill the space between a wide camera edge and ordinary walking
    // range. A trailing pack can still catch a sprinting hero.
    const dx = this.player.x - e.x
    const dy = this.player.y - e.y
    const far = dx * dx + dy * dy
    if (far > 860 ** 2) {
      const d = Math.sqrt(far)
      const speed = Math.min(1150, e.speed + (d - 860) * 1.44)
      const step = speed * dt * (e.slow ? 0.5 : 1)
      e.dx = dx / d
      e.dy = dy / d
      e.x += e.dx * step
      e.y += e.dy * step
      return
    }
    if (isBoss(e)) {
      // Close a long pursuit without increasing the speed of a melee lunge.
      const dx = this.player.x - e.x,
        dy = this.player.y - e.y
      if (dx * dx + dy * dy > 280 ** 2) {
        const speed = e.speed
        e.speed = 605
        super.pursue(e, dt)
        e.speed = speed
        return
      }
    }
    super.pursue(e, dt)
  }

  damage(e, power, color, shot, critical) {
    const boss = e.hp > 0 && isBoss(e)
    if (boss) power = bossPower(e, power, this.threat)
    super.damage(e, power, color, shot, critical)
    if (!boss || e.hp > 0) return
    this.nextBoss = this.time + 15 - this.pressure
    this.score += 1000
    this.heal(1)
    this.skill = this.nova = this.player.cooldown = 0
    this.emit('bounty', e, { enemy: e.type })
  }

  // Only construction and full expedition restoration may seed a crowd
  // inside the view. Every live reinforcement samples the hidden perimeter.
  position(cx, cy, opening, size = 15) {
    const p = this.player
    if (!opening) {
      const { length, edges } = this.lanes
      if (!length) return null
      for (let attempt = 0; attempt < 12; attempt++) {
        const offset = this.roll() * length
        let index = 0
        while (offset > edges[index].length) index++
        const edge = edges[index]
        const along = edge.end - edge.length + offset
        const across = edge.fixed + edge.sign * edge.depth * this.roll()
        const x = edge.vertical ? across : along
        const y = edge.vertical ? along : across
        if ((x - p.x) ** 2 + (y - p.y) ** 2 < 540 ** 2) continue
        if (!this.grid.overlaps(x, y, size + 1)) return { x, y }
      }
      return null
    }
    if (this.population) {
      // Seed a chosen crowd inside the starting frame. At narrow zooms,
      // overflow can use the usual wider rectangle. Leave the hero room.
      const v = this.entryView
      for (let attempt = 0; attempt < 24; attempt++) {
        const x = v.x + 36 + this.roll() * (v.w - 72)
        const y = v.y + 36 + this.roll() * (v.h - 72)
        if ((x - p.x) ** 2 + (y - p.y) ** 2 < 290 ** 2) continue
        if (!this.grid.overlaps(x, y, size + 1)) return { x, y }
      }
    }
    if (this.legion) {
      // Try the main formation first. In dense packs, the flanks provide
      // room to arrive without overlapping or appearing on top of a dash.
      const inner = 24
      const outerX = clamp(p.x, LEGION_X, WIDTH - LEGION_X)
      const outerY = clamp(p.y, LEGION_Y, HEIGHT - LEGION_Y)
      for (let attempt = 0; attempt < inner + 10; attempt++) {
        const wide = attempt >= inner
        const x = (wide ? outerX : cx) + (2 * this.roll() - 1) * ((wide ? LEGION_X : VIEW_X) - 28)
        const y = (wide ? outerY : cy) + (2 * this.roll() - 1) * ((wide ? LEGION_Y : VIEW_Y) - 28)
        if ((x - p.x) ** 2 + (y - p.y) ** 2 < 315 ** 2) continue
        if (!this.grid.overlaps(x, y, size + 0.5)) return { x, y }
      }
      return null
    }
    for (let attempt = 0; attempt < 32; attempt++) {
      const dx = (this.roll() * 2 - 1) * (VIEW_X - 36)
      const dy = (this.roll() * 2 - 1) * (VIEW_Y - 48)
      if ((dx / VIEW_X) ** 2 + (dy / VIEW_Y) ** 2 > 1.45 + 0.25 * this.roll()) continue
      const x = cx + dx,
        y = cy + dy
      if (x < 24 || x > WIDTH - 24 || y < 24 || y > HEIGHT - 24) continue
      if ((x - p.x) ** 2 + (y - p.y) ** 2 < 315 ** 2) continue
      const spacing = attempt < 12 ? 7 : 2
      if (this.grid.overlaps(x, y, size + spacing)) continue
      return { x, y }
    }
    return null
  }

  summon(cx, cy, saved) {
    const type = this.bosses % 2 ? 'king' : 'knight'
    const point = saved ?? this.position(cx, cy, false, this.legion && type === 'knight' ? 32 : 44)
    if (!point) return
    const e = this.spawn(type, point.x, point.y)
    e.approaching = saved?.approaching ?? true
    if (saved) e.age = saved.age
    const base = { run: 1.2, max: 2.7, chaos: 4.4 }[this.power]
    const { vitality } = bossStats[this.threat]
    e.hp = e.maxHp = Math.round(e.maxHp * base * vitality * (1 + this.pressure * 0.1))
    e.speed *= 1.65
    this.nextBoss = Infinity
  }

  deploy(type, x, y, elite, opening) {
    const e = this.spawn(type, x, y)
    e.approaching = !opening
    const { speed, hp } = limits[this.threat]
    const stage = this.pressure - 1
    e.speed *= (speed + stage * 0.04) * (0.86 + this.roll() * 0.32)
    e.attackCD = 0.85 + this.roll() * 1.9
    if (elite) {
      e.elite = eliteTypes[this.elites++ % 3]
      if (e.elite === 'swift') e.speed *= 1.4
      e.points *= 3
    }
    const base = this.power === 'run' ? 1.05 : this.power === 'max' ? 2.1 : 3.45
    e.hp = e.maxHp = Math.round(e.maxHp * base * (hp + stage * 0.09) * (elite ? 1.6 : 1))
  }

  direct(opening = false, savedBoss = null) {
    if (this.time + 1e-8 < this.nextPack && !opening) return
    this.nextPack = this.time + (this.legion ? 1 / 30 : 0.05)
    const p = this.player,
      stock = this.stock
    const cx = clamp(p.x, VIEW_X, WIDTH - VIEW_X)
    const cy = clamp(p.y, VIEW_Y, HEIGHT - VIEW_Y)
    const outerX = clamp(p.x, LEGION_X, WIDTH - LEGION_X)
    const outerY = clamp(p.y, LEGION_Y, HEIGHT - LEGION_Y)
    const view = encounterView(this)
    this.lanes = strips(view, this.bounds, margin('king') + 1)
    // Retain the desktop pursuit area as a minimum. A tall phone can
    // reveal much more terrain above and below than a desktop monitor.
    const wideX = clamp(p.x, 1707, WIDTH - 1707)
    const wideY = clamp(p.y, 960, HEIGHT - 960)
    const counts = {}
    let outside = 0,
      beyond = 0,
      retained = 0,
      eliteCount = 0
    // Rebuild the grid in the same spawn order while keeping the active
    // pursuit. This saves a second pass over several thousand enemies.
    this.grid.rebuild([])
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]
      const far = Math.abs(e.x - wideX) > 1900 || Math.abs(e.y - wideY) > 1150
      if (
        far &&
        !e.approaching &&
        e.state === 'move' &&
        offscreen(view, e.x, e.y, margin(e.type))
      ) {
        // Bosses keep pursuing naturally. Recycling never earns a kill,
        // triggers Brood, or interrupts a charge or an active warning.
        if (!isBoss(e)) {
          e.hp = 0
          continue
        }
      }
      if (retained !== i) this.enemies[retained] = e
      retained++
      this.grid.add(e)
      if (!e.approaching && (Math.abs(e.x - cx) > VIEW_X || Math.abs(e.y - cy) > VIEW_Y)) outside++
      if (
        this.legion &&
        !e.approaching &&
        (Math.abs(e.x - outerX) > LEGION_X || Math.abs(e.y - outerY) > LEGION_Y)
      )
        beyond++
      // Only specialists have quotas. Most of the crowd is bats and wisps.
      if (e.type !== 'wisp' && e.type !== 'bat') counts[e.type] = (counts[e.type] || 0) + 1
      if (e.elite) eliteCount++
    }
    this.enemies.length = retained
    if (this.time >= this.nextBoss && retained < this.enemyLimit)
      this.summon(cx, cy, opening ? savedBoss : null)
    let pending = 0
    for (const egg of this.eggs) {
      if (egg.hatch > this.time + 1e-8) {
        this.eggs[pending++] = egg
        continue
      }
      for (const offset of [-24, 24]) {
        if (this.enemies.length >= this.enemyLimit - 1) break
        this.spawn('wisp', clamp(egg.x + offset, 24, WIDTH - 24), egg.y)
      }
    }
    this.eggs.length = pending

    // Prefer a full inner screen. When the player sprints, allow a limited
    // rear guard to follow without starving reinforcements in front.
    let population = stock.population + outside
    if (this.legion) {
      this.beyond = beyond
      population = clamp(LEGION_CORE + outside, LEGION_SIZE + beyond, 2800 + beyond)
    }
    const target = Math.min(this.enemyLimit - 1, population)
    const deficit = target - this.enemies.length
    let count = Math.min(72, deficit)
    if (opening) count = deficit + 120
    else if (this.legion) {
      const budget = this.enemies.length - beyond < LEGION_CORE ? 1100 : 200
      count = Math.min(budget, deficit * 2)
    }
    for (let i = 0; i < count && this.enemies.length < target; i++) {
      const n = this.recruits
      let type = this.roll() < 0.36 ? 'bat' : 'wisp'
      const candidate = casters[n % casters.length]
      if ((counts[candidate] || 0) < stock.ranged) type = candidate
      else if ((counts.warder || 0) < stock.guards) type = 'warder'
      else if ((counts.brute || 0) < stock.brutes) type = 'brute'
      const size =
        type === 'brute' ? 25 : type === 'warder' ? 22 : type === 'wisp' || type === 'bat' ? 14 : 19
      const point = this.position(cx, cy, opening, this.legion && type === 'bat' ? 12 : size)
      if (!point) continue
      this.recruits++
      const elite = this.threat !== 'training' && n % 31 === 4 && eliteCount < 38
      if (elite) eliteCount++
      this.deploy(type, point.x, point.y, elite, opening)
      if (type !== 'wisp' && type !== 'bat') counts[type] = (counts[type] || 0) + 1
    }
  }
}
