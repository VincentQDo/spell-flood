// Side spells use the same hit and volley paths as hero skills. Their two
// clocks advance in simulation seconds, so a pause or a slow-motion run
// cannot build up a backlog of casts.
export const slotLevels = [3, 7]
export const sideSpells = {
  comet: {
    name: 'Comet Well',
    glyph: 'blast',
    color: '#ffad62',
    cooldown: 5,
    text: 'A comet slams the nearest pack and scorches up to four enemies.',
    links: ['blast', 'ember', 'power'],
    boost: 'Strikes up to eight targets in a wider crater.',
  },
  halo: {
    name: 'Rime Halo',
    glyph: 'frost',
    color: '#86eaff',
    cooldown: 6,
    text: 'Freeze up to five close attackers and break nearby arrows.',
    links: ['frost', 'vitality', 'magnify'],
    boost: 'Double the freeze time and reach farther.',
  },
  relay: {
    name: 'Static Relay',
    glyph: 'chain',
    color: '#c0acff',
    cooldown: 4,
    text: 'Lightning leaps between three different enemies.',
    links: ['chain', 'haste', 'crit'],
    boost: 'Jump to six enemies and reach farther between jumps.',
  },
  gate: {
    name: 'Backdraft',
    glyph: 'recall',
    color: '#61ffd6',
    cooldown: 5,
    text: 'Open a gate behind your target and shoot your spell back at it.',
    links: ['recall', 'pierce', 'velocity'],
    boost: 'A second gate fires from the opposite side.',
  },
  bloom: {
    name: 'Briar Knot',
    glyph: 'toxin',
    color: '#b7f870',
    cooldown: 6,
    text: 'Entangle up to six foes near your target and slow them for 2s.',
    links: ['toxin', 'fork', 'agility'],
    boost: 'Pull the pack together and fire through the knot.',
  },
  twin: {
    name: 'Ghost Wing',
    glyph: 'mirror',
    color: '#ff98da',
    cooldown: 5,
    text: 'A flanking spirit casts your volley at a second target if possible.',
    links: ['homing', 'orbit', 'quickstep'],
    boost: 'Two spirits attack from opposite flanks.',
  },
}
export const defaultSpells = {
  hero: ['gate', 'comet'],
  ranger: ['bloom', 'twin'],
  knightess: ['halo', 'comet'],
  kitsune: ['twin', 'bloom'],
  tempest: ['relay', 'gate'],
}

export function validSpells(ids) {
  return (
    Array.isArray(ids) &&
    ids.length === 2 &&
    ids[0] !== ids[1] &&
    ids.every((id) => typeof id === 'string' && Object.hasOwn(sideSpells, id))
  )
}
export function linkRanks(id, ranks) {
  return sideSpells[id].links.reduce((sum, key) => sum + (ranks[key] || 0), 0)
}
export const isLinked = (id, ranks) => linkRanks(id, ranks) >= 3
export const slotOpen = (run, index) => run.sandbox || run.level >= slotLevels[index]

function attackFrom(run, center, angle, target, color, cast) {
  // Honor the same budget as auto-fire before adding an entire fan or echo.
  const m = run.mods
  const needed = (m.fork ? m.fork + 2 : 1) * (1 + m.mirror) * (1 + m.echo)
  if (run.hasRoom ? !run.hasRoom(needed) : run.shots.length + needed > 256) return
  const radius = 125 * run.spellReach
  const { width, height } = run.bounds
  const x = Math.min(width, Math.max(0, center.x + radius * Math.cos(angle)))
  const y = Math.min(height, Math.max(0, center.y + radius * Math.sin(angle)))
  const aim = Math.atan2(target.y - y, target.x - x)
  run.emit('burst', { x, y }, { color, r: 38 })
  cast(run, aim, { x, y })
}

// Area spells have a fixed hit budget. Every direct hit can in turn run
// the player's ordinary blast, chain, status and critical-hit logic.
function area(run, id, target, linked, hit, cast) {
  const { color } = sideSpells[id]
  const frost = id === 'halo'
  const roots = id === 'bloom'
  const center = frost ? run.player : target
  const { x, y } = center
  const r = (frost ? 185 : roots ? 135 : 108) * run.spellReach * (linked && !roots ? 1.45 : 1)
  const limit = frost ? 5 : roots ? 6 : linked ? 8 : 4
  run.emit(roots && linked ? 'vortex' : 'burst', { x, y }, { r, color })
  if (id === 'comet') run.emit('lightning', { x, y }, { r, color })
  if (frost) {
    run.shots = run.shots.filter(
      (shot) => !shot.hostile || (shot.x - x) ** 2 + (shot.y - y) ** 2 > r * r,
    )
  }
  let count = 0
  for (const e of run.targets(x, y, r, (run.sideTargets ??= []))) {
    if (e.hp <= 0 || (e.x - x) ** 2 + (e.y - y) ** 2 > (r + e.r) ** 2) continue
    if (frost) {
      e.slow = Math.max(e.slow, 1.4)
      if (!['king', 'knight', 'dragon', 'moth'].includes(e.type))
        e.frozen = Math.max(e.frozen || 0, linked ? 1 : 0.5)
    } else if (roots) {
      e.slow = Math.max(e.slow, 2)
      if (linked && e.state === 'move' && !['king', 'knight', 'dragon', 'moth'].includes(e.type)) {
        e.x += (x - e.x) * 0.5
        e.y += (y - e.y) * 0.5
        run.grid?.move(e)
      }
      run.emit('arc', { x, y }, { tx: e.x, ty: e.y, color })
    } else e.burn = Math.max(e.burn || 0, 1.5)
    hit(run, e, frost ? 12 : roots ? 10 : 21, color, { x, y })
    if (++count >= limit) break
  }
  if (roots && linked) castThrough(run, { x, y }, color, cast, false)
}

function castThrough(run, target, color, cast, linked) {
  const angle = Math.atan2(target.y - run.player.y, target.x - run.player.x)
  attackFrom(run, target, angle, target, color, cast)
  if (linked) attackFrom(run, target, angle + Math.PI, target, color, cast)
}

function trigger(run, id, hit, cast) {
  const p = run.player
  const linked = isLinked(id, run.mods)
  const close = (linked ? 268 : 185) * run.spellReach
  const enemy = run.nearest(p.x, p.y, null, id === 'halo' ? close : 740 * run.spellReach)
  if (!enemy) return false
  const { color } = sideSpells[id]
  if (id === 'relay') {
    const used = new Set()
    let from = p
    let to = enemy
    for (let i = 0; i < (linked ? 6 : 3) && to; i++) {
      used.add(to.id)
      run.emit('arc', from, { tx: to.x, ty: to.y, color })
      hit(run, to, 15, color, from)
      from = to
      to = run.nearest(from.x, from.y, used, (linked ? 330 : 210) * run.spellReach)
    }
  } else if (id === 'twin') {
    const angle = Math.atan2(enemy.y - p.y, enemy.x - p.x)
    const other = run.nearest(p.x, p.y, new Set([enemy.id]), 740 * run.spellReach)
    attackFrom(run, p, angle + Math.PI / 2, other || enemy, color, cast)
    if (linked) attackFrom(run, p, angle - Math.PI / 2, enemy, color, cast)
  } else if (id === 'gate') castThrough(run, enemy, color, cast, linked)
  else area(run, id, enemy, linked, hit, cast)
  return true
}

export function tickSideSpells(run, dt, hit, cast) {
  if (!run.sideSpells || run.player.hp <= 0) return
  for (let i = 0; i < 2; i++) {
    if (!slotOpen(run, i)) continue
    if ((run.sideTimers[i] = Math.max(0, run.sideTimers[i] - dt)) > 1e-8) continue
    const id = run.sideSpells[i]
    // An empty lane does not consume the cast or run a nearest query every tick.
    run.sideTimers[i] = trigger(run, id, hit, cast) ? sideSpells[id].cooldown : 0.2
  }
}
