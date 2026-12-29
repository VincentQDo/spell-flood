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
const boss = (name) => name === 'knight' || name === 'king' || name === 'dragon' || name === 'moth'
const clamp = (x, amount = 1) => Math.max(-amount, Math.min(amount, x))

// One reusable preview sequence for the in-game sound test. The play
// callback uses the same buffers, offsets and mixer as live casts.
export function audition(key, play) {
  if (key === 'nova') return play('nova', 1, 1)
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
    this.hits = this.deaths = this.force = this.shots = 0
    this.comboAt = this.peakUntil = 0
    this.best = this.finish = null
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
        if (e.kind === 'charge' && this.distance(e) < 1.32 && this.ready('warn', 0.82))
          this.play('warn', 0.32 * this.level(e), 1, this.pan(e), 3)
        return
      case 'charge':
        if (this.distance(e) < 1.25 && this.ready('charge', 0.63))
          this.play('dash', 0.19, 0.68, this.pan(e), 1)
        return
      case 'dash':
        this.play('dash', 0.73, 1, clamp(Math.cos(e.angle) * 0.28), 2)
        return
      case 'heal':
      case 'pickup':
        if (this.ready('pickup', 0.8)) this.play('pickup', 0.28, 1, 0, 1)
        return
      case 'shrine':
        this.play('perfect', 0.68, 1.06, 0, 2)
        return
      case 'sitePulse':
        this.focus(0.29, 0.4)
        this.play('knightess', 0.8, 0.86, 0, 2)
        return
      case 'thunder':
      case 'eclipse':
      case 'boss':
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
      case 'fissure':
      case 'lightning':
        if (this.distance(e) < 2.3 && this.ready('ground', 0.28))
          this.play(e.type === 'fissure' ? 'quake' : 'conduct', 0.58, 0.97, this.pan(e), 2)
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
  frame(run, t) {
    this.t = t
    const v = run.view
    this.hw = v ? v.w / 2 : 640
    this.hh = v ? v.h / 2 : 360
    this.cx = v ? v.x + this.hw : run.player.x
    this.cy = v ? v.y + this.hh : run.player.y
    if (this.best && t - this.comboAt > 0.19) this.flushHits()
    const chaos = run.power === 'chaos'
    const power = chaos ? 1 : Math.min(1, run.levels.power * 0.28 + run.levels.twin * 0.12)
    let cast,
      casts = 0,
      trigger,
      triggerRank = 0,
      reaction,
      skill
    for (const e of run.events) {
      switch (e.type) {
        case 'cast':
          cast ??= e
          casts++
          break
        case 'hit': {
          const dist = this.distance(e)
          if (dist > 2.25) break
          // Prefer direct hits and finishers over incidental burn/poison ticks.
          const weight =
            (e.reflected ? 180 : 0) +
            (e.impactRune ? 58 : 0) +
            (e.boosted ? 25 : 0) +
            (e.lethal ? 16 : 0) +
            e.damage -
            28 * dist
          if (!this.best || weight > this.force) {
            this.best = e
            this.force = weight
          }
          this.hits++
          this.comboAt = t
          break
        }
        case 'death':
          if (boss(e.enemy)) {
            this.focus(0.52, 0.26)
            this.play('crumble', 0.98, 0.97, this.pan(e) * 0.6, 3)
          } else if (this.distance(e) < 2.25) {
            this.deaths++
            this.finish = e
            this.comboAt = t
          }
          break
        case 'reaction':
          if (this.distance(e) < 2.25 && (!reaction || this.distance(e) < this.distance(reaction)))
            reaction = e
          break
        case 'skillPulse':
          if (e.index > 0 || e.hero === 'ranger') skill ??= e
          break
        case 'gate':
        case 'burst':
        case 'element':
        case 'vortex':
        case 'orbit':
        case 'arc': {
          const d = this.distance(e)
          if (d > 2.25) break
          const rank = 3 - d + (e.rune === 'blast' || e.type === 'vortex' ? 3 : e.type === 'arc' ? 1 : 0)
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
    if (skill && this.ready('pulse', 0.145)) {
      const gain = skill.hero === 'ranger' ? 0.9 : 0.68
      const rate = skill.index === 1 ? 1.11 : 0.9
      this.play(pulse[skill.hero], gain, rate, this.pan(skill), 2)
      if (skill.hero === 'ranger') this.play('heavy', 0.69, 0.92, -0.18, 2, 0.037)
      this.focus(0.178, 0.35)
    }
    if (casts && this.ready('release', 0.082)) {
      const weight = Math.min(2, casts - 1)
      this.shots++
      const accent = weight > 0 && this.shots % 3 === 0
      const volume = chaos ? (accent ? 0.57 : 0.368) : 0.73
      // The crack stays on the caster, then the airy tail travels
      // toward the shot. Use a gentler sweep on rapid Chaos casts.
      this.output.voice(
        cast.rune,
        volume,
        1.03 - 0.17 * power - 0.047 * weight,
        Math.cos(cast.angle) * (chaos ? 0.29 : 0.58),
        1,
        0,
        'combat',
        true,
      )
      if (accent && t >= this.peakUntil) {
        this.play('surge', 0.53, 0.99 - 0.09 * power, 0, 1, 0.009)
      } else if (weight > 0 && !chaos && this.ready('echo', 0.41)) {
        this.play(cast.second, 0.36, 0.9 - 0.06 * power, -Math.cos(cast.angle) * 0.34, 0, 0.027)
      }
    }
    // One shared attack window for all twelve branches plus their reactions.
    // A cascade can involve several thousand hits without flooding Web Audio.
    const busy = chaos || this.hits >= 5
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
      if (name)
        this.play(name, (busy ? 0.22 : 0.395) * this.level(trigger), 0.93, this.pan(trigger), 0, 0.021)
    }
    if (this.hits + this.deaths && this.ready('hits', busy ? 0.188 : 0.083)) this.impact(power, busy)
  }
  flushHits() {
    this.best = this.finish = null
    this.hits = this.deaths = this.force = 0
  }
  impact(power, busy) {
    const e = this.best || this.finish
    const pan = this.pan(e),
      gain = this.level(e)
    const strong = this.best && (e.boosted || e.reflected || e.damage >= 55)
    const mat = impact[e.impactRune]
    const name = strong ? 'heavy' : mat || (this.deaths ? 'break' : 'hit')
    const scale = busy ? (strong ? 0.35 : 0.249) : this.deaths ? 0.64 : mat ? 0.58 : 0.41
    this.play(name, scale * gain, 1.04 - 0.11 * power, pan, 1)
    if (this.deaths >= 8 && this.t >= this.peakUntil && this.ready('mass', 1.32)) {
      this.play('quake', 0.46 * gain, 0.93, pan * 0.53, 1, 0.015)
    } else if (this.deaths && this.ready('finish', busy ? 0.695 : 0.195)) {
      this.play(
        'scatter',
        (busy ? 0.178 : 0.29) * gain,
        1.02 - 0.14 * power,
        this.pan(this.finish),
        0,
        0.035,
      )
    }
    this.flushHits()
  }
}
