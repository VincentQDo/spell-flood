// A crafted volley is a set of independent projectiles. Each bolt owns its
// current leg, the enemies hit on that leg, and its remaining bounces.
// Only the cast creates a fan, an echo or a mirrored volley. Fragments never
// cast another spell, and secondary explosions cannot trigger another detonation.
import { FINAL_WAVE } from './campaignPacing.js'
import { criticalChance, freezeChance } from './modifiers.js'
import { mythicPower } from './mythics.js'
import { rodMythics, tickComet } from './relicCombat.js'
import { RUNES } from './sim.js'
import {
  awakenedStar,
  boltRadius,
  boltRange,
  interceptAngle,
  planWeapon,
  weaponFor,
} from './weapons.js'
import { tickSideSpells } from './sideSpells.js'
import { applyElement, countReaction, igniteShot, poison, roomForFragments } from './elements.js'
import { wallHit } from './terrain.js'
import { hasBossMask, hitBoss, shotRadius, shotTargets } from './bossHits.js'
import { boss, push } from './force.js'

const TAU = Math.PI * 2
const LAP = 1.08
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const overlaps = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= (r + b.r) ** 2
// The optional 2K crowd has a much smaller gap between enemies.
const size = (run) =>
  run.legion ? 0.55 : run.spellReach * (run.sandbox ? 1 : 1 + 0.25 * run.levels.reach)
export const boltSpeed = (run) => 650 * run.spellReach * (1 + 0.15 * (run.mods?.velocity || 0))
export { boltRange, boltRadius }

// Key rolls to an impact, independent of the loot, spawn and reward RNGs.
function roll(run, shot, id, salt) {
  let n = (run.seed ^ Math.imul(shot.id, 0x9e3779b1) ^ Math.imul(id, 0x85ebca77) ^ salt) >>> 0
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

// Only the time-dependent state is part of the checkpoint. Separate scratch
// arrays protect the outer collision query from nested area and death effects.
function state(run) {
  if (run.craftState?.wave !== run.wave)
    run.craftState = { wave: run.wave, casts: 0, drain: 0, cooldown: 0, echoes: [], trails: [] }
  return run.craftState
}
function scratch(run) {
  return (run.craftCache ??= {
    area: [],
    death: [],
    chain: new Set(),
    secondary: false,
    blasting: false,
    fx: 0,
    pool: [],
    palette: [],
  })
}
function fx(run, type, point, options) {
  if (scratch(run).fx++ < 24) run.emit(type, point, options)
}

// The art follows active effects. Recycle expired bolt objects only. The
// renderer tracks trails by unique shot ID, never by the reusable object.
const empty = Object.freeze([])
function newBolt() {
  return { kind: 'bolt', hostile: false, runes: empty, hit: new Set(), craft: {} }
}
export function compactShots(run) {
  const pool = scratch(run).pool
  let kept = 0
  for (const shot of run.shots) {
    if (shot.life > 0) run.shots[kept++] = shot
    else if (shot.craft && pool.length < 256) {
      shot.hit.clear()
      shot.target = undefined
      pool.push(shot)
    }
  }
  run.shots.length = kept
}

function palette(run) {
  const cache = scratch(run)
  if (cache.build === run.mods) return cache.palette
  const m = (cache.build = run.mods)
  const list = cache.palette
  list.length = 0
  for (const id of [
    'fork',
    'pierce',
    'blast',
    'chain',
    'frost',
    'ember',
    'toxin',
    'ricochet',
    'recall',
    'orbit',
  ])
    if (m[id]) list.push(id)
  if (m.singularity || m.horizon) list.push('vortex')
  if (m.homing || m.celestial || m.mirror) list.push('prism')
  if (!list.length) list.push('fork')
  return list
}
function launch(
  run,
  angle,
  power,
  art,
  phase = 'out',
  slot = 0,
  origin = run.player,
  parry = false,
) {
  const m = run.mods
  const s = scratch(run).pool.pop() ?? newBolt()
  s.id = ++run.uid
  s.x = origin.x
  s.y = origin.y
  s.runes = empty
  s.lit = undefined
  s.parry = parry || undefined
  s.target = undefined
  const c = s.craft
  // The pool also recycles bolts from previously eligible weapon volleys.
  c.primary = c.mythic = c.redirected = undefined
  c.phase = phase
  c.slot = slot
  c.angle = angle
  c.walls = m.ricochet
  c.trail = 0.08
  c.seek = c.separating = 0
  s.art = art
  s.color = parry ? '#ffe987' : RUNES[art].color
  s.r = boltRadius(run, parry)
  s.power = power
  s.speed = boltSpeed(run) * (parry ? 920 / 650 : 1)
  s.vx = s.speed * Math.cos(angle)
  s.vy = s.speed * Math.sin(angle)
  s.life = phase === 'star' || phase === 'horizon' ? LAP : boltRange(run) / s.speed
  run.shots.push(s)
  return s
}

// Keep the center at zero and add each pair from the inside out. Only
// the unmatched lane switches sides, once per accepted primary release.
export function fanOffset(index, count, hand) {
  if (!index) return 0
  const side = count % 2 === 0 && index === count - 1 ? hand : index % 2 ? -1 : 1
  return side * Math.ceil(index / 2)
}

// A skill ring is one cast. Distribute all its fans around the circle so
// mirrored rays cannot stack on top of the opposite spoke. At extreme
// density merge adjacent rays and carry their damage on the retained lanes.
// Regular volleys, dash casts and parries always keep their exact fan size.
function volley(run, angle, power, from, spokes, parry, echo, attack, hand, mythic) {
  const m = run.mods
  const count = echo?.fan ?? (m.fork ? m.fork + 2 : 1)
  const sides = echo?.sides ?? m.mirror + 1
  const total = count * sides * spokes
  const origin = from ?? run.player
  const colors = palette(run)
  const start = state(run).casts
  const charged = power >= (parry ? 120 : weaponFor().power * 3)
  const art = charged ? 'prism' : colors[0]
  if ((!from || mythic) && !echo) {
    // Reserve complete primary echoes, including a pending release from
    // before a rank change. The main fan takes priority over extra casts.
    let reserved = count * sides * m.echo
    for (const queued of state(run).echoes) {
      if (queued.spokes === undefined || queued.mythic)
        reserved += (queued.fan ?? count) * (queued.sides ?? sides)
    }
    const wanted = (spokes > 1 ? Math.min(total, 18) : total) + reserved
    if (run.hasRoom ? !run.hasRoom(wanted) : run.shots.length + wanted > 256) return false
  }
  if (spokes > 1) {
    const budget = run.shots.length < 72 ? 72 : run.shots.length < 144 ? 24 : 18
    let lanes = Math.min(total, budget)
    if (
      mythic &&
      !echo &&
      lanes > 18 &&
      (run.hasRoom ? !run.hasRoom(lanes) : run.shots.length + lanes > 256)
    )
      lanes = 18
    const damage = (power * total) / lanes
    for (let i = 0; i < lanes; i++) {
      const direction = angle + (i * TAU) / lanes
      const bolt = launch(run, direction, damage, art, 'out', 0, origin, parry)
      bolt.craft.mythic = mythic
    }
  } else {
    const spacing = count <= 7 ? 0.24 : 1.65 / count
    for (let side = 0; side < sides; side++) {
      for (let i = 0; i < count; i++) {
        const direction = angle + Math.PI * side + fanOffset(i, count, hand) * spacing
        const bolt = launch(run, direction, power, art, 'out', 0, origin, parry)
        if (attack) bolt.craft.primary = run.weapon
        bolt.craft.mythic = mythic
      }
    }
  }
  run.emit('cast', origin, {
    rune: art,
    second: colors[(start + 1) % colors.length],
    angle,
    charged,
    ...(mythic && { mythic }),
    // Keep animation information on an accepted release, never in a save.
    ...(attack && { primary: run.weapon, facing: attack.facing }),
  })
  return true
}

// Only accepted primary attacks advance the rod. Hero skills, reflections
// and Mythics use castCraft directly and never schedule a new primary.
export function castWeapon(run, target) {
  if (!target) return false
  const attack = planWeapon(run, target, boltSpeed(run))
  if (!castCraft(run, attack.angle, undefined, 1, false, attack)) return false
  run.weaponCasts = attack.cast
  rodMythics(run, attack)
  awakenedStar(run, attack)
  return true
}

export function castCraft(run, angle, from, spokes = 1, parry = false, attack, mythic) {
  const flow = state(run)
  const charged = run.mods.overcharge && (flow.casts + 1) % 5 === 0
  const hand = (attack?.cast ?? flow.casts + 1) % 2 ? -1 : 1
  const mastery = attack ? (run.rewards?.mastery || 0) * 0.01 : 0
  const base = mythic
    ? mythicPower(mythic, run.rewards.ranks[mythic])
    : parry
      ? 40
      : weaponFor().power * (1 + mastery)
  const power = base * (charged ? 3 : 1)
  if (run.mods.echo && flow.echoes.length >= 32) return false
  if (!volley(run, angle, power, from, spokes, parry, null, attack, hand, mythic)) return false
  flow.casts++
  if (charged) run.emit('burst', from ?? run.player, { r: 61, color: RUNES.chain.color })
  if (run.mods.echo) {
    const echo = {
      angle,
      power: power * 0.6,
      delay: 0.3,
      hand,
      fan: run.mods.fork ? run.mods.fork + 2 : 1,
      sides: 1 + run.mods.mirror,
      ...(mythic && { mythic }),
    }
    // A detached gate, reflection or skill keeps the exact release point.
    if (from) {
      echo.x = from.x
      echo.y = from.y
      echo.spokes = spokes
      echo.parry = parry
    }
    flow.echoes.push(echo)
  }
  return true
}

function touches(run, e, point, r, shot) {
  if (!hasBossMask(e)) return overlaps(point, e, r)
  const { x, y } = point
  return hitBoss(run, e, x, y, x, y, shot ? shotRadius(shot) : r) <= 1
}

function blast(run, point, r, power, meteor = false) {
  const c = scratch(run)
  const color = meteor ? '#ffee9e' : RUNES.blast.color
  if (!meteor) r *= 1 + 0.05 * run.mods.magnify
  fx(run, meteor ? 'lightning' : 'burst', point, { r, color, rune: 'blast' })
  if (run.mods.singularity) fx(run, 'vortex', point, { r, color: RUNES.vortex.color })
  const previous = c.blasting
  c.blasting = true
  for (const e of shotTargets(run, point.x, point.y, r, c.secondary ? c.death : c.area)) {
    if (e.hp <= 0 || !touches(run, e, point, r)) continue
    if (run.mods.singularity) push(run, e, (point.x - e.x) * 0.47, (point.y - e.y) * 0.47)
    // Overlapping blasts can hit a packed group once per pierced enemy.
    // Anchor each victim's window to its first blast, leaving direct hits,
    // pulls and later volleys at full strength.
    let splash = power
    if (run.campaign) {
      if (e.splashAt !== undefined && run.time - e.splashAt < 0.15 - 1e-8) splash *= 0.25
      else e.splashAt = run.time
    }
    run.damage(e, splash, color)
  }
  c.blasting = previous
}

function splinters(run, point, count, ice, target) {
  if (!roomForFragments(run, count)) return
  const angle = Math.atan2(point.vy, point.vx)
  for (let i = 0; i < count; i++) {
    const chip = run.projectile(
      ice ? 'pierce' : 'fork',
      point.x,
      point.y,
      angle + (i * TAU) / count,
      [],
      target,
    )
    if (!chip) return
    chip.r *= 0.75
    chip.life = 0.43
    chip.power = ice ? 14 : 10
    if (ice) {
      chip.art = 'frost'
      chip.color = RUNES.frost.color
    }
  }
}

function spreadFire(run, source) {
  const r = 92 * size(run)
  fx(run, 'element', source, { r, color: RUNES.ember.color, rune: 'ember' })
  for (const e of run.targets(source.x, source.y, r, scratch(run).death)) {
    if (e.hp > 0 && e !== source && overlaps(source, e, r)) e.burn = 1.75
  }
}

export function craftDamage(run, e, dealt) {
  const m = run.mods
  if (m.vampirism && run.player.hp < run.player.maxHp) {
    const flow = state(run)
    if (flow.cooldown <= 1e-8 && (flow.drain += dealt) >= 600) {
      run.heal(1)
      flow.cooldown = run.campaign ? 8 : 3
      flow.drain = 0
    }
  }
  if (e.hp > 0) return
  const c = scratch(run)
  if (c.secondary) return
  c.secondary = true
  if (m.absolute && e.frozen > 0) {
    run.reactions++
    countReaction(run, 'shatter')
    fx(run, 'reaction', e, {
      reaction: 'shatter',
      r: 68 * run.spellReach,
      color: RUNES.frost.color,
    })
    splinters(run, e, 5, true, e)
  }
  if (m.inferno && e.burn > 0) spreadFire(run, e)
  const chain = m.reaction && c.blasting
  if (m.corpse || chain)
    blast(run, e, (chain ? 96 : 72) * size(run), 16 * (m.corpse + Number(chain)))
  c.secondary = false
}

function status(run, s, e, rollId) {
  const m = run.mods
  if (!run.sandbox && run.levels.frostbite) e.slow = Math.max(e.slow, 2)
  // Let existing elemental reactions consume old marks before applying the
  // new statuses. A new bolt can still freeze, ignite and poison together.
  const ignite = m.ember || s.lit || (m.inferno && roll(run, s, e.id, rollId + 7) < 1 / 3)
  if (m.blast && (e.chill || e.venom)) applyElement(run, e, 'blast')
  else if (ignite && (e.chill || e.venom)) applyElement(run, e, 'ember')
  else if (m.frost && e.burn) applyElement(run, e, 'frost')
  if (e.hp <= 0) return
  if (ignite) {
    e.burn = 1.75
    if (m.inferno) spreadFire(run, e)
  }
  // A second cast can refract off a previously tagged target. Only
  // outbound hits mark enemies. Lightning and fragments cannot re-mark.
  if (m.homing && m.chain && s.craft.phase === 'out') e.marked = 2.5
  if (m.toxin) poison(e)
  const chance = freezeChance(m) / 100
  const frozen = chance > 0 && roll(run, s, e.id, rollId + 13) < chance
  if (m.frost || frozen) {
    e.slow = Math.max(e.slow, 1 + 0.3 * m.frost)
    e.chill = 1 + 0.3 * m.frost
    if (frozen && !e.freezeGuard) {
      // Rapid frost hits still chill and shatter. Telegraphs must have time to finish.
      if (boss(e) && (run.finalWave === FINAL_WAVE || (run.sandbox && run.threat !== 'training')))
        e.freezeGuard = 1.25
      e.frozen = boss(e) ? 0.11 : 0.32 + 0.1 * m.frost
      fx(run, 'burst', e, { r: 40, color: RUNES.frost.color, rune: 'frost' })
    }
  }
}

function chain(run, first, power) {
  const seen = scratch(run).chain
  seen.clear()
  seen.add(first.id)
  let source = first
  const color = RUNES.chain.color
  for (let i = 0; i < run.mods.chain; i++) {
    const target = run.nearest(source.x, source.y, seen, 172 * size(run))
    if (!target) break
    seen.add(target.id)
    fx(run, 'arc', source, { tx: target.x, ty: target.y, color })
    applyElement(run, target, 'chain')
    run.damage(target, 0.55 * power, color)
    source = target
  }
}

// Redirects carry 65% of the original power, without compounding. Wall
// reflections, the return leg and orbit restore the full bolt.
const shotPower = (s) => (s.craft.redirected ? s.power * 0.65 : s.power)

function impact(run, s, e) {
  const m = run.mods
  const pass = s.craft.phase === 'back' ? 100 : s.craft.phase === 'out' ? 0 : run.casts + 200
  const chance = criticalChance(m) / 100
  const crit = chance && roll(run, s, e.id, pass) < chance
  const power = shotPower(s) * (crit ? 2 + 0.25 * m.precision : 1)
  status(run, s, e, pass)
  run.damage(e, power, crit ? '#fff18c' : s.color, s, !!crit)
  if (m.blast || m.singularity || m.reaction) {
    const r = (m.blast ? 61 + 15 * m.blast : 48) * size(run)
    blast(run, s, r, power * (m.blast ? 0.72 : 0.32))
  }
  if (crit && m.celestial) blast(run, e, 99 * size(run), power * 0.82, true)
  if (m.chain) chain(run, e, power)
  if (m.knockback && e.hp > 0) {
    const force = (19 * run.spellReach * m.knockback) / s.speed
    push(run, e, s.vx * force, s.vy * force)
  }
  return !!crit
}

// Instant skills keep their original area and damage, and run through the
// same critical, status, explosive, chaining and knockback path as a bolt.
// Their accompanying projectiles are emitted once per pulse, not per victim.
export function skillHit(run, e, power, color, origin, mythic) {
  if (!run.mods) return run.damage(e, power, color)
  if (e.hp <= 0) return
  const dx = e.x - origin.x,
    dy = e.y - origin.y
  const hit = (scratch(run).skillHit ??= { craft: { phase: 'out' } })
  hit.craft.mythic = mythic
  hit.id = run.uid + run.skillIndex
  hit.x = e.x
  hit.y = e.y
  hit.vx = dx
  hit.vy = dy
  hit.speed = Math.hypot(dx, dy) || 1
  hit.color = color
  hit.power = power
  hit.art = palette(run)[0]
  impact(run, hit, e)
}

export function tickCraft(run, dt) {
  const m = run.mods
  const flow = state(run)
  scratch(run).fx = 0
  flow.cooldown = Math.max(0, flow.cooldown - dt)
  if (run.rewards?.strike) tickComet(run, dt)
  let pending = 0
  for (const echo of flow.echoes) {
    echo.delay = Math.max(0, echo.delay - dt)
    if (echo.delay > 1e-8) flow.echoes[pending++] = echo
    else
      volley(
        run,
        echo.angle,
        echo.power,
        echo.x === undefined ? undefined : echo,
        echo.spokes ?? 1,
        echo.parry,
        echo,
        undefined,
        echo.hand ?? -1,
        echo.mythic,
      )
  }
  flow.echoes.length = pending
  const trails = flow.trails
  let kept = 0
  for (const point of trails) {
    if ((point.delay -= dt) > 1e-8) {
      trails[kept++] = point
      continue
    }
    for (const e of shotTargets(run, point.x, point.y, point.r, scratch(run).area))
      if (e.hp > 0 && touches(run, e, point, point.r)) run.damage(e, point.power, RUNES.prism.color)
  }
  trails.length = kept
  tickSideSpells(run, dt, skillHit, castCraft)
  if (m.orbit) {
    let occupied = 0
    for (const s of run.shots) if (s.craft?.phase === 'star') occupied |= 1 << s.craft.slot
    for (let i = 0; i < m.orbit; i++) {
      if (!(occupied & (1 << i))) launch(run, 0, 13, 'orbit', 'star', i)
    }
  }
}

function disintegrate(run, s, target) {
  s.life = 0
  if (run.mods.fragmentation) splinters(run, s, 2 * run.mods.fragmentation, false, target)
}

// Forget enemies from the outgoing leg, except ones still touching the
// turnaround point. This permits a second crossing without a double hit from
// spending several frames inside a large enemy.
function nextLeg(run, s) {
  s.hit.clear()
  for (const e of shotTargets(run, s.x, s.y, s.r, run.grid?.shotTargets, s))
    if (e.hp > 0 && touches(run, e, s, s.r, s)) s.hit.add(e.id)
}

function returnOrEnd(run, s, target) {
  const m = run.mods
  if (s.craft.phase !== 'out' || !(m.recall || (m.horizon && roll(run, s, 0, 21) < 1 / 3))) {
    disintegrate(run, s, target)
    return
  }
  s.craft.phase = 'back'
  s.craft.redirected = undefined
  if (target) {
    s.hit.clear()
    s.craft.separating = target.id
  } else nextLeg(run, s)
  s.life = 4
  s.art = 'recall'
  s.color = RUNES.recall.color
  const angle = Math.atan2(run.player.y - s.y, run.player.x - s.x)
  s.vx = Math.cos(angle) * s.speed
  s.vy = Math.sin(angle) * s.speed
  fx(run, 'gate', s, { rune: 'recall', color: s.color, angle })
}

// The saved 'walls' counter is a shared budget. A physical reflection can
// cross the same line of enemies again. An open-field redirect keeps its hit
// set so it cannot ping-pong between two foes or re-hit the turning target.
function bounce(run, s, distance) {
  s.craft.walls--
  s.life = distance / s.speed
  fx(run, 'element', s, { r: 38, rune: 'ricochet', color: RUNES.ricochet.color })
}

function nearbyFoe(run, s, range) {
  return run.grid
    ? run.grid.nearest(s.x, s.y, s.hit, range, undefined, s.r)
    : run.nearest(s.x, s.y, s.hit, range)
}

function redirect(run, s, hit) {
  if (s.craft.phase === 'out' && s.craft.walls > 0) {
    if (hit) s.hit.add(hit.id)
    const target = nearbyFoe(run, s, 175 * run.spellReach)
    if (target) {
      const distance = boltRange(run, 430)
      const angle = interceptAngle(s, target, s.speed, distance)
      s.vx = Math.cos(angle) * s.speed
      s.vy = Math.sin(angle) * s.speed
      s.craft.redirected = true
      if (run.mods.homing) s.target = target
      bounce(run, s, distance)
      return
    }
  }
  returnOrEnd(run, s, hit)
}

function home(run, s, dt) {
  const c = s.craft
  if (!s.target || s.target.hp <= 0 || s.hit.has(s.target.id)) {
    if ((c.seek -= dt) > 0) return
    c.seek = 0.1
    s.target = nearbyFoe(run, s, 330 * run.spellReach)
    if (!s.target) return
  }
  const aim = Math.atan2(s.target.y - s.y, s.target.x - s.x)
  const facing = Math.atan2(s.vy, s.vx)
  const turn = run.mods.homing * 3.5 * dt
  const delta = Math.atan2(Math.sin(aim - facing), Math.cos(aim - facing))
  const angle = facing + clamp(delta, -turn, turn)
  s.vx = Math.cos(angle) * s.speed
  s.vy = Math.sin(angle) * s.speed
}

function circle(run, s) {
  const c = s.craft
  const permanent = c.phase === 'star'
  if (permanent && c.slot >= run.mods.orbit) {
    s.life = 0
    return
  }
  if (permanent && s.life <= 0) {
    s.life += LAP
    s.hit.clear()
  }
  const start = permanent ? (c.slot * TAU) / run.mods.orbit : c.angle
  const angle = start + TAU * (1 - s.life / LAP)
  const r = (permanent ? 92 : 66) * run.spellReach
  s.x = run.player.x + Math.cos(angle) * r
  s.y = run.player.y + Math.sin(angle) * r
  if (run.world) {
    // Contract the orbit on the blocked side without pausing its rotation.
    const p = run.player
    const hit = wallHit(p.x, p.y, s.x, s.y, s.r)
    if (hit) {
      s.x = p.x + (s.x - p.x) * hit.t
      s.y = p.y + (s.y - p.y) * hit.t
    }
  }
  s.vx = -Math.sin(angle) * s.speed
  s.vy = Math.cos(angle) * s.speed
}

// Sweep the segment so fast bolts cannot jump over small enemies. For a
// non-piercing bolt, resolve the nearest contact, regardless of grid order.
function contacts(run, s, x, y, pierce) {
  const endX = s.x,
    endY = s.y
  const dx = endX - x,
    dy = endY - y
  const lengthSq = dx * dx + dy * dy
  const radius = s.r + 0.5 * Math.sqrt(lengthSq)
  const nearby = shotTargets(run, x + dx * 0.5, y + dy * 0.5, radius, run.grid?.shotTargets, s)
  let first,
    fraction = 2
  // While still inside the turning target, ignore that enemy alone. Once
  // separated it may cross the new trajectory, e.g. after a dash.
  const ignore = s.craft.separating
  s.craft.separating = 0
  for (const e of nearby) {
    if (e.hp <= 0 || (s.hit.size && s.hit.has(e.id))) continue
    let t
    if (hasBossMask(e)) {
      t = hitBoss(run, e, x, y, endX, endY, shotRadius(s))
      if (t > 1) continue
      if (e.id === ignore && t === 0) {
        if (touches(run, e, s, s.r, s)) s.craft.separating = ignore
        continue
      }
    } else {
      if (e.id === ignore && (x - e.x) ** 2 + (y - e.y) ** 2 <= (s.r + e.r) ** 2) {
        if (overlaps(s, e, s.r)) s.craft.separating = ignore
        continue
      }
      t = lengthSq ? clamp(((e.x - x) * dx + (e.y - y) * dy) / lengthSq, 0, 1) : 0
      const d = (x + dx * t - e.x) ** 2 + (y + dy * t - e.y) ** 2
      if (d > (s.r + e.r) ** 2) continue
    }
    if (pierce) {
      s.hit.add(e.id)
      // A fast piercing step can touch several foes before reaching a wall.
      // Each explosion belongs at its own contact, not at the wall.
      s.x = x + dx * t
      s.y = y + dy * t
      impact(run, s, e)
      s.x = endX
      s.y = endY
    } else if (t < fraction) {
      first = e
      fraction = t
    }
  }
  if (first) {
    s.x = x + dx * fraction
    s.y = y + dy * fraction
    impact(run, s, first)
    redirect(run, s, first)
  }
  return !!first
}

export function moveCraftShot(run, s, dt) {
  const m = run.mods,
    c = s.craft,
    p = run.player
  const orbiting = c.phase === 'star' || c.phase === 'horizon'
  if (orbiting) {
    circle(run, s)
    if (s.life > 0) contacts(run, s, s.x, s.y, true)
    else if (c.phase === 'horizon') disintegrate(run, s)
    return
  }
  const returning = c.phase === 'back'
  const x = s.x,
    y = s.y
  igniteShot(run, s)
  let caught = false
  if (returning) {
    const dx = p.x - x,
      dy = p.y - y
    const distance = Math.hypot(dx, dy)
    caught = distance <= s.speed * dt + p.r
    if (distance) {
      s.vx = (dx * s.speed) / distance
      s.vy = (dy * s.speed) / distance
    }
  } else if (m.homing) home(run, s, dt)
  const { width, height } = run.bounds
  // The simulation has already subtracted dt. Limit the last segment to
  // the remaining range and clip it before checking enemy intersections.
  const step = Math.max(0, dt + Math.min(0, s.life))
  s.x = caught ? p.x : clamp(x + s.vx * step, 0, width)
  s.y = caught ? p.y : clamp(y + s.vy * step, 0, height)
  const wall = run.world && wallHit(x, y, s.x, s.y, s.r)
  if (wall) {
    s.x = x + (s.x - x) * wall.t
    s.y = y + (s.y - y) * wall.t
  }
  if (m.phantom && (c.trail -= dt) <= 0) {
    c.trail = 0.1
    const trails = state(run).trails
    if (trails.length < 256) {
      const r = 1.6 * s.r
      trails.push({ x, y, r, power: shotPower(s) * 0.3, delay: 0.14 })
      fx(run, 'element', s, { r, rune: 'prism', color: RUNES.prism.color })
    }
  }
  if (contacts(run, s, x, y, m.pierce)) return
  const edgeX = s.x === 0 || s.x === width
  const edgeY = s.y === 0 || s.y === height
  if (wall || edgeX || edgeY) {
    c.redirected = undefined
    if (m.blast) blast(run, s, (61 + 15 * m.blast) * size(run), s.power * 0.72)
    if (c.walls > 0 && !returning) {
      if (wall) {
        const normal = 2 * (s.vx * wall.nx + s.vy * wall.ny)
        s.vx -= normal * wall.nx
        s.vy -= normal * wall.ny
      } else {
        if (edgeX) s.vx *= -1
        if (edgeY) s.vy *= -1
      }
      s.target = undefined
      c.seek = 0.1
      nextLeg(run, s)
      bounce(run, s, boltRange(run, run.world ? 430 : 970))
    } else returnOrEnd(run, s)
    return
  }
  if (returning) {
    if (caught && m.horizon) {
      c.phase = 'horizon'
      c.angle = Math.atan2(-s.vy, -s.vx)
      s.life = LAP
      s.art = 'orbit'
      s.color = RUNES.orbit.color
      s.hit.clear()
      fx(run, 'orbit', p)
    } else if (caught || s.life <= 0) disintegrate(run, s)
    return
  }
  if (s.life <= 0) redirect(run, s)
}
