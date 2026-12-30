// A pass is an instantaneous local query, never a hidden projectile. The
// spellcraft adapter provides the same status, crit and death hooks as bolts.
import {
  meleeContacts,
  meleeInterval,
  meleeLimit,
  meleePower,
  meleeShape,
  meleeShove,
} from './melee.js'

const tau = Math.PI * 2
const isBoss = (e) => ['king', 'knight', 'moth', 'dragon'].includes(e.type)
const direction = (p, e) => Math.atan2(e.y - p.y, e.x - p.x)
const dist = (p, e) => (e.x - p.x) ** 2 + (e.y - p.y) ** 2

function clearArrows(run, r) {
  let absorbed = 0
  let kept = 0
  for (const shot of run.shots) {
    if (shot.hostile && dist(run.player, shot) <= (r + shot.r) ** 2) {
      absorbed++
      if (absorbed <= 4) run.emit('deflect', shot, { hero: run.hero, color: '#ff8760', r: 42 })
    } else run.shots[kept++] = shot
  }
  run.shots.length = kept
  return absorbed
}

function delayedArea(run, x, y, radius, power, rune, color) {
  const trails = run.craftState.trails
  if (trails.length >= 256) return
  const r = Math.min(radius, 160)
  trails.push({ x, y, r, power: Math.min(300, power), delay: 0.14 })
  run.emit('element', { x, y }, { r, rune, color })
}

// Save the weapon and beat, not references to a target that may die or
// disappear while the hero is moving. Copies can never queue new echoes.
function defer(flow, weapon, beat, angle, power, charged, echo, returning) {
  if (flow.echoes.length >= 32) return
  flow.echoes.push({
    melee: weapon.id,
    beat,
    angle,
    power,
    charged,
    echo,
    returning,
    delay: returning ? 0.16 : 0.3,
  })
}

// All normal strikes are centered on the hero, independently of thumb input.
// The nearest target can change between beats. Only Homing steers a copy.
export function strike(run, weapon, source, hooks) {
  const { player: p, mods: m, craftState: flow } = run
  const { id, color } = weapon
  const { hit, push, shatter, orbit, chance, fx } = hooks
  const { echo = false, returning = false, counter = false } = source
  const primary = !(echo || returning || counter)
  const beat = source.beat ?? 1 + (run.weaponCasts % 6)
  const geometry = meleeShape(run, id, beat)
  const { r, heavy, forks } = geometry
  const target = source.target
  if (target && (target.hp <= 0 || target.approaching || dist(p, target) > (r + target.r) ** 2))
    return false
  let angle = target ? direction(p, target) : source.angle
  if (!target && m.homing) {
    const focus = run.nearest(p.x, p.y, null, r)
    if (focus) angle = direction(p, focus)
  }
  const cache = (run.strikeCache ??= {
    nearby: [],
    hits: [],
    seen: new Set(),
    contact: { craft: {} },
  })
  const { seen, contact } = cache
  const targets = meleeContacts(run, geometry, angle, cache.nearby, cache.hits)
  if (primary && !targets.length) return false
  const kills = run.kills
  const charged = primary ? !!m.overcharge && (flow.casts + 1) % 5 === 0 : !!source.charged
  let power = source.power ?? weapon.power * meleePower(id, geometry, m)
  const dash = primary && flow.dashCharge > 0
  if (primary) {
    run.weaponCasts++
    flow.casts++
    if (charged) power *= 3
    if (dash) {
      power *= 1.4
      flow.dashCharge = 0
    }
    if (run.hero === 'tempest' && p.moving)
      flow.momentum = Math.min(5, (flow.momentum || 0) + 1.25)
    if (heavy && id === 'bulwark') {
      const absorbed = clearArrows(run, r)
      if (run.awakened) power += 10 * Math.min(8, absorbed)
    }
    if (heavy && id === 'tonfa' && run.awakened && p.cooldown > 0) power *= 1.6
    if (heavy && id === 'drum' && run.awakened) p.cooldown = Math.max(0, p.cooldown - 0.5)
    run.emit('cast', p, {
      primary: id, weapon: id, melee: true, angle, facing: angle, beat, charged, dash,
      rune: weapon.art, second: weapon.art,
    })
    if (m.echo) defer(flow, weapon, beat, angle, power * 0.6, charged, true, false)
  }

  // Fixed area memberships avoid moving a crowd into or out of later
  // blades mid-swing. Keep the strongest clustered effects on the nearest
  // contacts before the rest of the pack is processed.
  seen.clear()
  const uid = ++run.uid
  const limit = meleeLimit(id, geometry, m)
  const shove = primary ? meleeShove(run, id, geometry) : 0
  contact.id = uid
  contact.color = color
  contact.art = weapon.art
  contact.craft.phase = returning ? 'back' : 'out'
  contact.craft.primary = primary ? id : undefined
  let first
  let count = 0
  let rolled = false
  let repeat = false

  function connect(e, strength, pressure) {
    seen.add(e.id)
    if (!first) first = e
    count++
    contact.x = e.x
    contact.y = e.y
    const length = Math.hypot(e.x - p.x, e.y - p.y)
    contact.vx = length ? (e.x - p.x) / length : Math.cos(angle)
    contact.vy = length ? (e.y - p.y) / length : Math.sin(angle)
    contact.speed = 1
    contact.power = strength
    const crit = hit(run, contact, e)
    if (m.execute && e.hp > 0 && e.hp < e.maxHp * 0.15 && !isBoss(e))
      run.damage(e, e.hp * 2, '#fff1aa')
    if (pressure && e.hp > 0) push(run, e, contact.vx * pressure, contact.vy * pressure)
    if (crit && primary && !rolled && run.rewards?.relics.includes('dice')) {
      rolled = true
      repeat = run.time >= run.rewards.diceUntil && chance(run, contact, uid, 0xd1ce) < 0.15
    }
    if (count === 1 && m.fragmentation) shatter(run, contact, 2 * m.fragmentation, false, e)
    if (m.phantom && count <= 3)
      delayedArea(run, contact.x, contact.y, 34 * run.spellReach, strength * 0.3, 'prism', '#c184ff')
  }

  for (const e of targets) {
    if (e.hp <= 0) continue
    connect(e, power, shove)
    if (count >= limit) break
  }

  // Only the initial beat can run the weapon-specific or discipline
  // finisher. Secondary effects cannot recursively trigger another finisher.
  if (first) {
    if (primary && heavy && id === 'tonfa') fx(run, 'lightning', first, { color, r: 53 })
    let from = first
    for (let i = 0; i < m.ricochet; i++) {
      const next = run.nearest(from.x, from.y, seen, 110 * run.spellReach)
      if (!next) break
      fx(run, 'arc', from, { tx: next.x, ty: next.y, color: '#45f1c6' })
      connect(next, power * 0.5, 0)
      from = next
    }
    if (primary && m.arms) {
      for (let arm = 0; arm < 2; arm++) {
        // Prioritize a fresh target. Against a lone survivor the arms
        // still land, but their taps cannot repeat Chain or Blast.
        const range = r * 1.15
        const fresh = run.nearest(p.x, p.y, seen, range)
        const next = fresh || run.nearest(p.x, p.y, null, range)
        if (!next) break
        const offset = (arm ? 1 : -1) * 20 * run.spellReach
        const hand = { x: p.x - offset * Math.sin(angle), y: p.y + offset * Math.cos(angle) }
        fx(run, 'arc', hand, { tx: next.x, ty: next.y, color })
        if (fresh) connect(next, power * 0.75, 0)
        else run.damage(next, power * (isBoss(next) ? 0.12 : 0.25), color)
      }
    }
    if (primary && heavy && id === 'needle') {
      let arc = first
      const struck = (cache.lightning ??= new Set())
      struck.clear()
      struck.add(first.id)
      for (let i = 0; i < (run.awakened ? 4 : 1); i++) {
        const next = run.nearest(arc.x, arc.y, struck, (run.awakened ? 210 : 128) * run.spellReach)
        if (!next) break
        struck.add(next.id)
        fx(run, 'arc', arc, { tx: next.x, ty: next.y, color })
        run.damage(next, 14, color)
        arc = next
      }
    }
    if (primary && m.fissure) {
      const dx = r * Math.cos(angle)
      const dy = r * Math.sin(angle)
      for (const t of [0.45, 0.95, 1.45])
        delayedArea(run, p.x + dx * t, p.y + dy * t, r * 0.33, power * 0.45, 'blast', '#ffb547')
    }
    if (primary && m.storm && run.weaponCasts % 5 === 0) {
      const radius = r * 1.25
      run.emit('cleave', p, { r: radius, angle, color })
      run.emit('cleave', p, { r: radius, angle: angle + Math.PI, color })
      for (const e of run.targets(p.x, p.y, radius, cache.nearby)) {
        if (e.hp > 0 && dist(p, e) <= (radius + e.r) ** 2) run.damage(e, power * 0.65, color)
      }
    }
  }
  if (m.bloodlust && run.kills > kills) flow.rush = 2
  if (primary && heavy && m.unstoppable) {
    // At extreme Haste the next beat still needs a real vulnerability window.
    const recovery = meleeInterval(run, weapon.interval) * run.castCD * (p.haste ? 0.68 : 1)
    flow.guard = Math.min(0.17, recovery)
  }
  run.emit('melee', p, {
    ...geometry, angle, weapon: id, beat, returning, echo, counter, charged, color,
    targets: count, dash, momentum: flow.momentum || 0,
  })
  if (!returning && !counter && (m.recall || (m.horizon && chance(run, contact, 0, 21) < 1 / 3)))
    defer(flow, weapon, beat, angle, power * 0.75, charged, echo, true)
  if (returning && m.horizon) {
    const n = forks * (geometry.mirror ? 2 : 1)
    for (let i = 0; i < n; i++) {
      if (run.hasRoom ? !run.hasRoom(1) : run.shots.length >= 256) break
      orbit(run, angle + tau * i / n, power * 0.35, 'orbit', 'horizon')
    }
  }
  if (repeat) {
    run.rewards.diceUntil = run.time + 1
    strike(run, weapon, { angle, beat, power: power * 0.4, echo: true }, hooks)
  }
  return true
}
