import { isEvolution } from './evolutionCatalog.js'
import { evolutionGain } from './mixProfiles.js'
import { EncounterMix } from './encounterMix.js'
import { hitPriority, isStrongHit } from './hitFeedback.js'
import { WEAPONS } from './weapons.js'

// Battle audio is driven by the same events as the sprites. Run this
// once per displayed frame, including frames with several simulation ticks.
const impact = {
  fork: 'break',
  recall: 'hit',
  blast: 'heavy',
  frost: 'ice',
  chain: 'spark',
  pierce: 'armor',
  vortex: 'heavy',
  orbit: 'hit',
  ricochet: 'armor',
  ember: 'cinder',
  toxin: 'acid',
  prism: 'ice',
}
const release = {
  fork: 'fork',
  recall: 'recall',
  blast: 'quake',
  frost: 'shatter',
  chain: 'conduct',
  pierce: 'pierce',
  vortex: 'vortex',
  orbit: 'orbit',
  ricochet: 'ricochet',
  ember: 'ember',
  toxin: 'toxin',
  prism: 'prism',
}
const reactions = {
  shatter: 'shatter',
  flashover: 'quake',
  steam: 'steam',
  conduct: 'conduct',
  spectrum: 'spectrum',
}
const pulse = {
  hero: 'hero',
  ranger: 'scatter',
  knightess: 'block',
  kitsune: 'ember',
  tempest: 'conduct',
}
const windup = { charge: 0.72, arrow: 0.64, circle: 1.08 }
const materials = ['death_wood', 'death_glass', 'death_ash', 'death_spirit']
function defeat(e) {
  if (e.elite === 'iron' || e.enemy === 'warder' || e.enemy === 'gunner') return 'death_stone'
  if (e.enemy === 'archer') return 'death_wood'
  if (e.enemy === 'burrower') return 'death_ash'
  if (e.enemy === 'summoner') return 'death_spirit'
  // Crossroads visitors use the same region hash as regionalSkin.
  const region = e.homeland === 4 ? Math.imul(e.id, 0x9e3779b1) >>> 30 : e.homeland
  return materials[region] ?? (e.enemy === 'brute' ? 'death_stone' : 'death_spirit')
}

function launchWeight(run) {
  const m = run.mods
  if (!m) return Math.min(1, run.levels.power * 0.28 + run.levels.twin * 0.12)
  return Math.min(1, (m.power ?? 0) * 0.075 + (m.fork ?? 0) * 0.0125 + (m.magnify ?? 0) * 0.025)
}
function branchWeight(e) {
  if (e.rune === 'recall') return 6
  if (e.rune === 'blast' || e.type === 'vortex') return 3
  return e.type === 'arc' ? 1 : 0
}
const castPriority = (e) => (e.primary ? 2 : 0) + (e.charged ? 1 : 0)
const clamp = (x, amount = 1) => Math.max(-amount, Math.min(amount, x))

// One reusable preview sequence for the in-game sound test. The play
// callback uses the same buffers, offsets and mixer as live casts.
export function audition(key, play) {
  if (isEvolution(key)) return play(key, 0.72, 1)
  if (key === 'nova') return play('nova', 1, 1)
  if (key.startsWith('weapon_')) {
    const weapon = WEAPONS[key.slice(7)]
    if (!weapon) return
    play(key, 0.8, 1)
    play(impact[weapon.art], 0.55, 1, 0.28, 0.15)
    return
  }
  if (key.startsWith('warn_')) {
    const kind = key.slice(5)
    if (!windup[kind]) return
    play(key, 0.78, 1)
    play('imminent', 0.59, 1, windup[kind] * 0.72)
    play('enemy_' + kind, 0.7, 1, windup[kind])
    return
  }
  if (Object.hasOwn(pulse, key)) {
    play(key, 0.89, 1)
    if (key === 'ranger') play('scatter', 0.8, 0.88, 0.55)
    if (key === 'hero' || key === 'tempest') {
      const gap = key === 'hero' ? 0.25 : 0.35
      play(pulse[key], 0.62, 1.1, gap, -0.17)
      play(pulse[key], 0.78, 0.87, 2 * gap, 0.17)
    }
    if (key === 'kitsune' || key === 'knightess') play(pulse[key], 0.62, 0.88, 1, 0.16)
    return
  }
  if (!Object.hasOwn(impact, key)) return
  play(key, 0.76, 1)
  play(impact[key], 0.68, 1, 0.32, 0.15)
  play(release[key], 0.5, 0.94, 0.356, 0.23)
}

export class CombatMix {
  constructor(output) {
    this.output = output
    this.reset()
  }
  reset() {
    this.next = Object.create(null)
    this.encounters = new EncounterMix()
    this.shots = 0
    this.dashCooling = false
    this.region = undefined
    this.regionDue = Infinity
    this.comboAt = this.peakUntil = 0
    this.flushHits()
  }
  ready(group, interval) {
    if (this.t < (this.next[group] ?? -1)) return false
    this.next[group] = this.t + interval
    return true
  }
  distance(e) {
    const dx = (e.x - this.cx) / this.hw,
      dy = (e.y - this.cy) / this.hh
    return dx * dx + dy * dy
  }
  pan(e) {
    return e ? clamp((e.x - this.cx) / this.hw, 0.86) * 0.79 : 0
  }
  level(e) {
    return e ? 1 / (1 + 0.29 * this.distance(e)) : 1
  }
  play(clip, gain, pitch = 1, pan = 0, priority = 0, delay = 0) {
    this.output.voice(clip, gain, pitch, pan, priority, delay)
  }
  focus(hold, depth) {
    this.peakUntil = Math.max(this.peakUntil, this.t + hold)
    this.output.focus(hold, depth)
  }
  // Reserve the foreground for time-critical player feedback. These
  // events are never in the same cooldown group as monster deaths.
  special(e) {
    switch (e.type) {
      case 'nova':
        this.focus(0.76, 0.063)
        this.play('nova', 1.12, 1, 0, 4)
        return
      case 'skill':
        this.focus(0.46, 0.26)
        this.play(e.hero, 0.95, 1, 0, 3)
        return
      case 'hurt':
      case 'block':
      case 'perfect':
        if (e.type !== 'hurt' && !this.ready('player', 0.065)) return
        this.focus(0.18, 0.43)
        this.play(e.type, e.type === 'hurt' ? 0.97 : 0.8, 1, 0, 4)
        return
      case 'warn':
      case 'fissure':
        this.encounters.event(e)
        return
      case 'dash':
        this.play('dash', 0.73, 1, clamp(Math.cos(e.angle) * 0.28), 2)
        return
      case 'heal':
      case 'pickup':
        if (this.ready('pickup', 0.8)) this.play('pickup', 0.28, 1, 0, 1)
        return
      case 'shrine':
        this.focus(0.32, 0.38)
        this.play('site_' + e.site, 0.76, 1, 0, 2)
        this.next.region = this.t + 6
        this.next.site = this.t + 0.4
        return
      case 'sitePulse':
        if (!this.ready('site', 0.4)) return
        this.focus(0.29, 0.4)
        this.play('site_4', 0.58, 0.85, 0, 2)
        return
      case 'thunder':
      case 'eclipse':
      case 'boss':
        if (e.enemy === 'knight' || e.enemy === 'king') return this.encounters.event(e)
        if (!this.ready('boss', 0.58)) return
        this.focus(0.32, 0.43)
        this.play(
          e.type === 'eclipse' ? 'vortex' : 'thunder',
          0.78,
          e.type === 'thunder' ? 1 : 0.79,
          this.pan(e) * 0.5,
          2,
        )
        return
      case 'lightning':
        if (this.distance(e) < 2.3 && this.ready('ground', 0.28))
          this.play('conduct', 0.58, 0.97, this.pan(e), 2)
        return
      case 'dead':
        this.focus(0.8, 0.08)
        this.play('crumble', 0.97, 0.74, 0, 4)
        return
      case 'clear':
      case 'won':
        this.play('perfect', 0.52, 1, 0, 2, 0.12)
        if (e.type === 'won') this.play('knightess', 0.68, 0.82, 0, 2)
        return
    }
  }
  environment(run) {
    const cooling = run.player.cooldown > 0
    if (this.dashCooling && !cooling && this.t >= this.peakUntil && run.status === 'playing')
      this.play('dash_ready', 0.31, 1, 0, 1)
    this.dashCooling = cooling

    // A quiet gesture after crossing a border. Don't replay on load,
    // or when circling back and forth between adjacent regions.
    if (run.region !== this.region) {
      if (this.region !== undefined) this.regionDue = this.t + 0.55
      this.region = run.region
    }
    if (this.t >= this.regionDue) {
      this.regionDue = Infinity
      if (this.t >= this.peakUntil && run.status === 'playing' && this.ready('region', 6))
        this.play('site_' + this.region, 0.24, 0.91)
    }
  }
  frame(run, t) {
    this.t = t
    const v = run.view
    this.hw = v ? v.w / 2 : 640
    this.hh = v ? v.h / 2 : 360
    this.cx = v ? v.x + this.hw : run.player.x
    this.cy = v ? v.y + this.hh : run.player.y
    if ((this.best || this.finish) && t - this.comboAt > 0.19) this.flushHits()
    else if (this.best) {
      this.force = hitPriority(this.best, v, run.player)
      if (this.force === -Infinity) {
        this.best = null
        this.hits = 0
      }
    }
    const chaos = run.power === 'chaos'
    const power = launchWeight(run)
    let cast,
      casts = 0,
      trigger,
      triggerRank = 0,
      reaction,
      evolution,
      skill
    for (const e of run.events) {
      switch (e.type) {
        case 'evolution':
          if (isEvolution(e.evolution)) evolution = e
          break
        case 'cast':
          // A skill, echo or parry can precede the actual weapon release.
          if (!cast || castPriority(e) > castPriority(cast)) cast = e
          casts++
          break
        case 'hit': {
          const weight = hitPriority(e, v, run.player)
          if (weight === -Infinity) break
          if (weight > this.force) {
            this.best = e
            this.force = weight
          }
          this.hits++
          this.comboAt = t
          break
        }
        case 'death':
          if (e.enemy === 'knight' || e.enemy === 'king') this.encounters.event(e)
          else if (e.enemy === 'moth' || e.enemy === 'dragon') {
            this.focus(0.52, 0.26)
            this.play('crumble', 0.98, 0.97, this.pan(e) * 0.6, 3)
          } else if (this.distance(e) < 2.25) {
            this.deaths++
            if (!this.finish || this.distance(e) < this.distance(this.finish)) this.finish = e
            this.comboAt = t
          }
          break
        case 'reaction':
          if (this.distance(e) < 2.25 && (!reaction || this.distance(e) < this.distance(reaction)))
            reaction = e
          break
        case 'skillPulse':
          if (e.index > 0 || (e.index === 0 && e.hero === 'ranger')) skill ??= e
          break
        case 'gate':
        case 'burst':
        case 'element':
        case 'vortex':
        case 'orbit':
        case 'arc': {
          const d = this.distance(e)
          if (d > 2.25 || (e.type === 'burst' && !e.rune)) break
          if (e.rune === 'recall' && t < this.next.recall) break
          const rank = 3 - d + branchWeight(e)
          if (rank > triggerRank) {
            trigger = e
            triggerRank = rank
          }
          break
        }
        default:
          this.special(e)
      }
    }
    this.encounters.frame(run, this)
    this.environment(run)
    if (evolution && this.ready('evolution', 0.09)) {
      // One brief lead, below warnings and active skills. When a boss
      // already owns this beat, the lead joins the ducked battle bus.
      const danger = t < this.peakUntil
      const gain = evolutionGain(this.output.settings?.soundProfile, evolution.evolution)
      this.play(
        evolution.evolution,
        gain * this.level(evolution),
        1,
        this.pan(evolution) * 0.55,
        danger ? 1 : 2,
      )
      if (!danger) this.focus(0.105, 0.49)
    }
    if (skill && this.ready('pulse', 0.145)) {
      const gain = skill.hero === 'ranger' ? 0.9 : 0.68
      const rate = skill.index === 1 ? 1.11 : 0.9
      this.play(pulse[skill.hero], gain, rate, this.pan(skill), 2)
      if (skill.hero === 'ranger') this.play('heavy', 0.69, 0.92, -0.18, 2, 0.037)
      this.focus(0.178, 0.35)
    }
    if (cast) {
      // Echoes and skill children keep their own hit sounds without firing
      // the weapon. A charged accent can survive a rapid release cooldown.
      if (!run.mods || cast.primary) this.launch(run, cast, casts, power, chaos)
      if (cast.charged && this.ready('charged', 0.22))
        this.play('charged', chaos ? 0.46 : 0.63, 1 - 0.08 * power, 0, 1, 0.012)
    }
    // One shared attack window for all twelve branches plus their reactions.
    // A cascade can involve several thousand hits without flooding Web Audio.
    const busy = chaos || this.hits >= 5 || this.deaths >= 5
    if (reaction && t >= this.peakUntil && this.ready('reaction', busy ? 0.725 : 0.325)) {
      this.play(
        reactions[reaction.reaction],
        (busy ? 0.395 : 0.68) * this.level(reaction),
        0.96,
        this.pan(reaction),
        1,
      )
      this.next.branch = t + 0.32
    } else if (trigger && t >= this.peakUntil && this.ready('branch', busy ? 0.41 : 0.156)) {
      const rune = trigger.rune || (trigger.type === 'arc' ? 'chain' : trigger.type)
      const name = release[rune]
      const gain = (busy ? 0.22 : 0.395) * this.level(trigger)
      if (rune === 'recall') {
        this.next.recall = t + 0.64
        this.output.voice(name, gain, 0.95, this.pan(trigger), 0, 0, 'combat', 'return')
      } else if (name) this.play(name, gain, 0.93, this.pan(trigger), 0, 0.021)
    }
    if (this.hits + this.deaths && this.ready('hits', busy ? 0.188 : 0.083))
      this.impact(power, busy)
  }
  launch(run, cast, count, power, chaos) {
    if (!this.ready('release', 0.082)) return
    this.shots++
    const accent = (run.mods ? power >= 0.75 : count > 1) && this.shots % 3 === 0
    const weight = Math.min(1.3, power + (cast.charged ? 0.3 : 0))
    const gain = (chaos ? (accent ? 0.46 : 0.32) : 0.66) * (1 + 0.24 * weight)
    const fork = run.mods?.fork ?? 0
    const spread = (chaos ? 0.28 : 0.42) + (fork ? 0.11 + 0.02 * fork : 0)
    this.output.voice(
      cast.primary ? 'weapon_' + cast.primary : cast.rune,
      gain,
      1.03 - 0.19 * weight,
      Math.cos(cast.angle) * spread,
      1,
      0,
      'combat',
      !cast.melee,
    )
    if (!cast.charged && accent && this.t >= this.peakUntil && this.ready('surge', 0.4))
      this.play('surge', 0.5, 0.99 - 0.09 * power, 0, 1, 0.009)
  }
  flushHits() {
    this.best = this.finish = null
    this.hits = this.deaths = 0
    this.force = -Infinity
  }
  impact(power, busy) {
    const e = this.best
    if (e) {
      const strong = isStrongHit(e)
      const material = impact[e.impactRune] || (e.boosted ? 'ice' : null)
      const name = material || (strong ? 'heavy' : this.deaths ? 'break' : 'hit')
      const level = this.level(e)
      const gain = busy ? (strong ? 0.35 : 0.249) : strong ? 0.73 : e.impactRune ? 0.58 : 0.41
      const pan = this.pan(e)
      // Keep the material transient even when a parry or critical adds weight.
      this.play(name, gain * level, 1.04 - 0.11 * power, pan, 1)
      if (
        strong &&
        name !== 'heavy' &&
        this.t >= this.peakUntil &&
        this.ready('heavy', busy ? 0.58 : 0.23)
      )
        this.play('heavy', gain * level * 0.64, 0.89, pan, 1, 0.012)
    }
    if (this.finish && this.t >= this.peakUntil) {
      const pan = this.pan(this.finish)
      const gain = this.level(this.finish)
      if (this.deaths >= 8 && this.ready('mass', 1.32))
        this.play('crumble', 0.4 * gain, 1.04, pan * 0.53, 1, 0.015)
      else if (this.ready('finish', busy ? 0.695 : 0.195))
        this.play(
          defeat(this.finish),
          (busy ? 0.22 : 0.39) * gain,
          1.02 - 0.14 * power,
          pan,
          0,
          0.035,
        )
    }
    this.flushHits()
  }
}
