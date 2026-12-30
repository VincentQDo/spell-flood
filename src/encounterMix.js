import { inCrown } from './bossPatterns.js'

// Presentation-only observers. A freeze can extend the windup and a kill
// can cancel it. Nothing is scheduled ahead on the Web Audio clock.
const bosses = { knight: 0.91, king: 0.77 }
const isBoss = (name) => Object.hasOwn(bosses, name)
const finalWindow = (e) => e.timer <= 0.28 * e.windup

function crossesHero(paths, p, radius) {
  for (const mark of paths) {
    const dx = mark.x - p.x
    const dy = mark.y - p.y
    const vx = (mark.tx ?? mark.x) - mark.x
    const vy = (mark.ty ?? mark.y) - mark.y
    const length2 = vx * vx + vy * vy
    const t = length2 ? Math.max(0, Math.min(1, -(dx * vx + dy * vy) / length2)) : 0
    const r = (radius ?? mark.r) + p.r
    if ((dx + t * vx) ** 2 + (dy + t * vy) ** 2 <= r * r) return true
  }
  return false
}

// Keep one candidate per stage. A king's eleven arrows have one owner,
// one lock and one release. Never let a nearby grunt hide a boss tell.
function prefer(current, attack, mix) {
  if (!current) return attack
  if (current.boss !== attack.boss) return attack.boss ? attack : current
  // Fissures are boss hazards, but a simultaneous boss attack takes precedence.
  if (attack.boss && !isBoss(attack.actor.type)) return current
  return mix.distance(attack.actor) < mix.distance(current.actor) ? attack : current
}

export class EncounterMix {
  constructor() {
    this.starts = new Set()
    this.aims = new Map()
    this.first = true
  }
  event(e) {
    switch (e.type) {
      case 'boss':
        if (isBoss(e.enemy)) this.arrival = e.enemy
        break
      case 'death':
        if (isBoss(e.enemy)) this.fall = e
        break
      case 'warn':
        if (e.source === 'fissure') this.fissureStart = true
        else this.starts.add(e.caster)
        break
      case 'fissure':
        this.fissureEnd ??= e
        break
    }
  }
  // Resolve IDs just once per batch of starts, never per projectile.
  // On resume observe an existing fight silently, including locked aims.
  observe(run) {
    if (!this.first && !this.starts.size && !this.arrival) return
    for (const actor of run.enemies) {
      if (actor.hp <= 0) continue
      if (this.arrival === actor.type || (this.first && isBoss(actor.type))) {
        this.boss = actor
        this.entry = this.arrival === actor.type
        this.low = !this.entry && actor.hp < actor.maxHp / 2
        this.phase = false
      }
      if (actor.state !== 'aim' || !actor.aim.length) continue
      const start = this.starts.delete(actor.id)
      if (!start && !this.first) continue
      this.aims.set(actor.id, {
        actor,
        paths: actor.aim,
        kind: actor.aim[0].kind,
        boss: isBoss(actor.type),
        start,
        final: !start && finalWindow(actor),
      })
      if (!this.first && !this.arrival && !this.starts.size) break
    }
    this.first = false
    this.arrival = null
    this.starts.clear()
  }
  milestones(mix, playing) {
    const e = this.boss
    // Wildlands can run out of cosmetic death events during a large blast.
    const dead = this.fall ?? (e && e.hp <= 0 ? e : null)
    if (dead) {
      mix.focus(0.52, 0.26)
      mix.play((dead.enemy ?? dead.type) + '_fall', 0.97, 1, mix.pan(dead) * 0.55, 3)
      this.fall = this.boss = null
      return
    }
    if (!playing || !e || e.approaching) return
    if (this.entry) {
      this.entry = false
      mix.focus(0.35, 0.4)
      mix.play(e.type + '_entry', 0.85, 1, mix.pan(e) * 0.55, 2)
    }
    if (!this.low && e.hp <= e.maxHp / 2) this.low = this.phase = true
    // Match bossPose: a committed attack and the arrival finish first.
    if (this.phase && (e.pattern === 'change' || (e.state === 'move' && e.age >= 0.72))) {
      this.phase = false
      mix.focus(0.32, 0.4)
      mix.play(e.type + '_phase', 0.78, 1, mix.pan(e) * 0.55, 2)
    }
  }
  frame(run, mix) {
    this.observe(run)
    const playing = run.status === 'playing' && run.player.hp > 0
    this.milestones(mix, playing)
    if (!playing) {
      this.aims.clear()
      this.fissureStart = this.fissureEnd = null
      return
    }
    let lock, imminent, release
    for (const attack of this.aims.values()) {
      const { actor, paths } = attack
      if (actor.hp <= 0 || actor.state !== 'aim' || actor.aim !== paths) {
        this.aims.delete(actor.id)
        if (actor.hp > 0 && (actor.state === 'rest' || actor.state === 'charge'))
          release = prefer(release, attack, mix)
        continue
      }
      if (attack.start) {
        lock = prefer(lock, attack, mix)
        attack.start = false
      }
      if (
        !attack.final &&
        !actor.frozen &&
        finalWindow(actor) &&
        actor.type !== 'summoner' &&
        (actor.pattern === 'orbit' ? inCrown(actor, run.player) : crossesHero(paths, run.player))
      ) {
        attack.final = true
        imminent = prefer(imminent, attack, mix)
      }
    }

    // Fissures belong to the arena, not an enemy. A cancelled fissure
    // disappears without emitting the impact event.
    const fissure = run.fissure
    if (fissure) {
      if (this.fissure !== fissure) {
        this.fissure = fissure
        this.field = {
          actor: fissure.marks[1],
          kind: 'circle',
          boss: true,
          final: !this.fissureStart && fissure.impact - run.time <= 0.25,
        }
      }
      if (this.fissureStart) lock = prefer(lock, this.field, mix)
      if (
        !this.field.final &&
        fissure.impact - run.time <= 0.25 &&
        crossesHero(fissure.marks, run.player, fissure.r)
      ) {
        this.field.final = true
        imminent = prefer(imminent, this.field, mix)
      }
    }
    if (this.fissureEnd) {
      release = prefer(release, { actor: this.fissureEnd, kind: 'circle', boss: true }, mix)
    }
    this.fissureStart = this.fissureEnd = null

    if (lock && (lock.boss || mix.ready('warn', 0.34))) {
      mix.focus(0.15, 0.45)
      mix.play('warn_' + lock.kind, lock.boss ? 0.85 : 0.54, 1, mix.pan(lock.actor), 3)
    }
    if (imminent && mix.ready('imminent', 0.38)) {
      mix.focus(0.13, 0.38)
      mix.play('imminent', 0.59, 1, mix.pan(imminent.actor) * 0.45, 3)
    }
    if (release && (release.boss || mix.ready('enemy', 0.35))) {
      const { actor, kind, boss } = release
      const pan = mix.pan(actor)
      mix.play('enemy_' + kind, boss ? 0.76 : 0.39, bosses[actor.type] ?? 1, pan, 2)
      if (isBoss(actor.type))
        mix.play(actor.type === 'king' ? 'cinder' : 'armor', 0.36, 0.81, pan, 1)
    }
  }
}
