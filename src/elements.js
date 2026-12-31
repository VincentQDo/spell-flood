// Elemental statuses persist on enemies between hits. Times are in simulation seconds.
const PI2 = Math.PI * 2
const fire = '#ff6445',
  acid = '#a3f452',
  glass = '#ff9cef',
  ice = '#94eaff'
const close = (x, y, e, r) => (x - e.x) ** 2 + (y - e.y) ** 2 <= (r + e.r) ** 2
export const REACTIONS = {
  shatter: {
    name: 'Shatter',
    color: ice,
    pair: ['frost', 'blast'],
    desc: 'Blast chilled foes to fire five ice splinters.',
  },
  steam: {
    name: 'Thermal shock',
    color: '#ffdfb4',
    pair: ['ember', 'frost'],
    desc: 'Combine fire and chill in either order to slow and scald a pack.',
  },
  flashover: {
    name: 'Flashover',
    color: '#ffac49',
    pair: ['toxin', 'blast'],
    desc: 'Blast or ignite venom. More stacks make a bigger explosion.',
  },
  conduct: {
    name: 'Conduction',
    color: '#aeff80',
    pair: ['toxin', 'chain'],
    desc: 'Lightning jumps from poisoned foes and spreads venom.',
  },
  spectrum: {
    name: 'Refraction',
    color: glass,
    pair: ['homing', 'chain'],
    desc: 'Homing with Chain marks foes on outbound hits. Lightning striking a mark splits into three rays.',
  },
}
export const ELEMENTS = {
  ricochet: {
    fork: 'A saw skips through the pack. Each stop sprays three shards.',
    recall: 'Each bounce sends a blade back to you.',
    pierce: 'Each bounce fires a lance in the new direction.',
    blast: 'The saw detonates at each stop.',
    frost: 'Chill a group of enemies on every bounce.',
    chain: 'Up to four bounces each start a lightning chain.',
    vortex: 'Every bounce pulls a new pack into the saw.',
    orbit: 'Each bounce adds two stars to your orbit.',
    ember: 'Scatter burning pools along the path of the saw.',
    toxin: 'Spread venom across up to four packs.',
    prism: 'Each bounce launches three seeking crystals.',
  },
  ember: {
    fork: 'Fire splits into three burning shards.',
    recall: 'Lay a burning pool and draw fire back through the pack.',
    pierce: 'Lance through a pool to ignite an entire line.',
    blast: 'Light the pack and blast it out of the flames.',
    frost: 'Ignite, then chill to trigger Thermal shock.',
    chain: 'Lightning strikes up to four foes near the flames.',
    vortex: 'Draw enemies into the burning pool.',
    orbit: 'Light a pool. Stars that pass through it catch fire.',
    ricochet: 'Bounce a burning saw through nearby enemies.',
    toxin: 'Venom ignites on burning foes for Flashover.',
    prism: 'Launch three flaming crystals from the pool.',
  },
  toxin: {
    fork: 'Poison the pack, then split. Kills spread venom.',
    recall: 'Spread venom and pull a bolt back through the pack.',
    pierce: 'Poison foes and lance through them to spread venom.',
    blast: 'Detonate poison stacks for Flashover.',
    frost: 'Chill poisoned enemies to amplify venom damage.',
    chain: 'Lightning conducts venom to extra targets.',
    vortex: 'Pull a poisoned pack together. Deaths spread venom.',
    orbit: 'Poison the pack, then summon two stars.',
    ricochet: 'Poison a pack and bounce a saw through it.',
    ember: 'Burn the poison stacks for Flashover.',
    prism: 'Poison the pack. Three crystals hunt survivors.',
  },
  prism: {
    fork: 'Three seeking crystals each split into three shards.',
    recall: 'Hunt three foes, then draw the crystals back.',
    pierce: 'Each seeking crystal drives a lance forward.',
    blast: 'Seek three foes, then explode on impact.',
    frost: 'Scatter three seeking frost bursts across a pack.',
    chain: 'Seeking crystals mark targets. Lightning refracts into rays.',
    vortex: 'Three crystals drag foes toward separate impact points.',
    orbit: 'Seeking hits summon up to six orbiting stars.',
    ricochet: 'Three seeking crystals each release a bouncing saw.',
    ember: 'Each crystal leaves a burning pool.',
    toxin: 'Three seeking crystals spread clouds of venom.',
  },
}
const prefix = {
  fork: 'Each of three shards',
  recall: 'Catching the returning bolt',
  pierce: 'Each lance hit',
  orbit: 'Each star',
  vortex: 'Pulling a pack together',
  chain: 'The last spark',
  blast: 'The explosion',
  frost: 'The chill burst',
}
const end = {
  ricochet: 'releases a bouncing saw.',
  ember: 'lights a pool that sets passing shots on fire.',
  toxin: 'poisons nearby enemies. Kills spread venom.',
  prism: 'launches three seeking crystals.',
}
export function description(a, b) {
  if (ELEMENTS[a]?.[b]) return ELEMENTS[a][b]
  if (a === 'frost' && b === 'ember') return 'Chill the pack, then burn it for Thermal shock.'
  if (a === 'blast' && b === 'toxin')
    return 'Blast foes apart and poison survivors. A second blast detonates venom.'
  if (a === 'chain' && b === 'prism')
    return 'Seek from the last spark. Your next chain can refract.'
  return prefix[a] && end[b] ? prefix[a] + ' ' + end[b] : ''
}

export function resetElements(run) {
  run.pools = []
  run.dotTick = 0.25
  run.reactions = 0
  run.lastReaction = -10
  run.reactionCounts = {}
}
export function poison(e, canSpread = true) {
  e.venom = Math.min(3, (e.venom || 0) + 1)
  e.poisonTime = 3
  if (canSpread) e.contagious = true
}
export function spread(run, dead) {
  if (!dead.venom || !dead.contagious) return
  let victims = 0
  const r = 115 * run.spellReach
  for (const e of run.targets(dead.x, dead.y, r)) {
    if (e.hp <= 0 || !close(dead.x, dead.y, e, r)) continue
    poison(e, false)
    if (++victims === 3) break
  }
  if (victims) run.emit('spores', dead, { color: acid, r })
}
// Count the trigger once, before spawning any of its secondary effects.
// The elemental state resets each wave. The report spans the entire attempt.
export function countReaction(run, kind) {
  run.reactionCounts[kind] = (run.reactionCounts[kind] || 0) + 1
  const totals = run.log?.reactions
  if (totals) totals[kind] = (totals[kind] || 0) + 1
}

// Full primary and Gate echoes already have a claim on the shot budget.
// At saturation keep the reaction, consuming the mark once, and omit
// the entire fragment fan. Older runs keep their historical behavior.
export function roomForFragments(run, count) {
  let wanted = count
  if (run.evolution && run.craftState) {
    for (const echo of run.craftState.echoes) {
      if (echo.spokes === undefined || echo.mythic) wanted += (echo.fan ?? 1) * (echo.sides ?? 1)
    }
  }
  return run.shots.length + wanted <= 256 && (!run.hasRoom || run.hasRoom(wanted))
}

// Reactions only deal plain damage. They cannot recursively detonate the
// same foe, or recursively spawn projectiles with additional rune branches.
function react(run, e, kind) {
  if ((e.reactAt || 0) > run.time) return
  e.reactAt = run.time + 0.4
  const { color } = REACTIONS[kind]
  const n = e.venom || 0
  const r = (kind === 'flashover' ? 68 + 18 * n : kind === 'steam' ? 111 : 61) * run.spellReach
  run.reactions++
  countReaction(run, kind)
  run.emit('reaction', e, { reaction: kind, color, r })
  if (kind === 'flashover' || kind === 'steam') {
    if (kind === 'flashover') {
      e.venom = e.poisonTime = 0
      e.contagious = false
    } else {
      e.chill = e.burn = 0
    }
    for (const foe of run.targets(e.x, e.y, r)) {
      if (foe.hp <= 0 || !close(e.x, e.y, foe, r)) continue
      if (kind === 'steam') foe.slow = Math.max(foe.slow, 2)
      run.damage(foe, kind === 'steam' ? 26 : 12 + n * 8, color)
    }
  } else if (kind === 'shatter' || kind === 'spectrum') {
    if (kind === 'shatter') e.chill = 0
    else e.marked = 0
    const count = kind === 'shatter' ? 5 : 3
    if (run.evolution && !roomForFragments(run, count)) return
    const target = run.nearest(e.x, e.y, new Set([e.id]))
    const a = target ? Math.atan2(target.y - e.y, target.x - e.x) : e.id
    for (let i = 0; i < count; i++) {
      const s = run.projectile('pierce', e.x, e.y, a + (PI2 * i) / count, [], e)
      if (!s) break
      s.power = kind === 'shatter' ? 11 : 16
      s.color = color
      s.art = kind === 'shatter' ? 'frost' : 'prism'
      s.r *= 0.68
      s.life = 0.46
    }
  } else if (kind === 'conduct') {
    const seen = new Set([e.id])
    for (let j = 0; j < 2; j++) {
      const target = run.nearest(e.x, e.y, seen, 230 * run.spellReach)
      if (!target) break
      seen.add(target.id)
      run.emit('arc', e, { tx: target.x, ty: target.y, color })
      poison(target, false)
      run.damage(target, 13, color)
    }
  }
}
export function applyElement(run, e, kind) {
  if (e.hp <= 0 || e.approaching) return
  switch (kind) {
    case 'ember':
      e.burn = 1.75
      if (e.chill) react(run, e, 'steam')
      else if (e.venom) react(run, e, 'flashover')
      break
    case 'toxin':
      poison(e)
      if (e.burn) react(run, e, 'flashover')
      break
    case 'frost':
      if (e.burn) react(run, e, 'steam')
      break
    case 'blast':
      if (e.venom) react(run, e, 'flashover')
      else if (e.chill) react(run, e, 'shatter')
      break
    case 'chain':
      if (e.marked) react(run, e, 'spectrum')
      else if (e.venom) react(run, e, 'conduct')
      break
  }
}

export function tickElements(run, dt) {
  const pools = run.pools
  for (let i = pools.length - 1; i >= 0; i--) {
    const pool = pools[i]
    if ((pool.life -= dt) <= 0) pools.splice(i, 1)
  }
  run.dotTick -= dt
  if (run.dotTick > 1e-8) return
  run.dotTick += 0.25
  const venomDamage = 3 + 1.5 * Math.max(0, (run.mods?.toxin ?? 0) - 1)
  const burnDamage = 4 + 2 * Math.max(0, (run.mods?.ember ?? 0) - 1)
  for (const e of run.enemies) {
    if (e.hp <= 0 || e.approaching) continue
    if (e.marked) e.marked = Math.max(0, e.marked - 0.25)
    if (e.venom) {
      run.damage(e, venomDamage * e.venom, acid)
      if ((e.poisonTime -= 0.25) <= 0) {
        e.venom = 0
        e.contagious = false
      }
    }
    for (const pool of pools)
      if (close(pool.x, pool.y, e, pool.r)) {
        applyElement(run, e, 'ember')
        break
      }
    if (e.burn) {
      run.damage(e, burnDamage, fire)
      e.burn = Math.max(0, e.burn - 0.25)
    }
  }
}
export function firePatch(run, x, y, r, life) {
  const existing = run.pools.find((f) => (f.x - x) ** 2 + (f.y - y) ** 2 <= 1600)
  if (existing) {
    existing.r = Math.max(r, existing.r)
    existing.life = Math.max(life, existing.life)
    return
  }
  if (run.pools.length >= 12) run.pools.shift()
  run.pools.push({ x, y, r, life })
}

export function layField(run, kind, x, y, scale) {
  const burning = kind === 'ember'
  const color = burning ? fire : acid
  const r = (burning ? 83 : 111) * Math.sqrt(scale) * run.spellReach
  if (burning) firePatch(run, x, y, r, 2)
  run.emit('element', { x, y }, { r, color, rune: kind })
  for (const e of run.targets(x, y, r)) {
    if (e.hp <= 0 || !close(x, y, e, r)) continue
    applyElement(run, e, kind)
    run.damage(e, burning ? 17 : 14, color)
  }
}
export function igniteShot(run, s) {
  if (s.lit) return
  for (const pool of run.pools)
    if (close(pool.x, pool.y, s, pool.r)) {
      s.lit = true
      s.color = '#ff9149'
      break
    }
}
export function seek(run, s, dt) {
  if (s.kind === 'prism' && s.delay > 0 && (s.delay -= dt) > 0) return
  const t = s.target
  if (!t || t.hp <= 0 || s.hit.has(t.id)) {
    s.target = run.nearest(s.x, s.y, s.hit, (s.kind === 'ricochet' ? 440 : 880) * run.spellReach)
  }
  if (!s.target) return
  const dx = s.target.x - s.x,
    dy = s.target.y - s.y
  const length = Math.sqrt(dx * dx + dy * dy) || 1
  s.vx = (dx * s.speed) / length
  s.vy = (dy * s.speed) / length
}
export function launchPrism(run, x, y, angle, rest) {
  const used = new Set()
  for (const offset of [0, -1.02, 1.02]) {
    const shot = run.projectile('prism', x, y, angle + offset, rest)
    if (!shot) break
    shot.delay = 0.095
    shot.target = run.nearest(x, y, used, 780 * run.spellReach)
    if (shot.target) used.add(shot.target.id)
    igniteShot(run, shot)
  }
  run.emit('element', { x, y }, { r: 56, color: glass, rune: 'prism' })
}
