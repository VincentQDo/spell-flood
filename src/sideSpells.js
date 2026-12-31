import { gateAngle } from './terrain.js'
import { boltRadius } from './weapons.js'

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
  gate: {
    name: 'Backdraft',
    glyph: 'recall',
    color: '#61ffd6',
    cooldown: 5,
    text: 'Open a gate behind your target and shoot your spell back at it.',
    links: ['recall', 'pierce', 'velocity'],
    boost: 'A second gate fires from the opposite side.',
  },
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
  const point = { x, y }
  const aim = run.world
    ? gateAngle(target, point, angle, boltRadius(run))
    : Math.atan2(target.y - y, target.x - x)
  run.emit('burst', point, { color, r: 38 })
  cast(run, aim, point)
}

// Area spells have a fixed hit budget. Every direct hit can in turn run
// the player's ordinary blast, chain, status and critical-hit logic.
function comet(run, target, linked, hit) {
  const { color } = sideSpells.comet
  const { x, y } = target
  const r = 108 * run.spellReach * (linked ? 1.45 : 1)
  const limit = linked ? 8 : 4
  run.emit('burst', { x, y }, { r, color })
  run.emit('lightning', { x, y }, { r, color })
  let count = 0
  for (const e of run.targets(x, y, r, (run.sideTargets ??= []))) {
    if (e.hp <= 0 || (e.x - x) ** 2 + (e.y - y) ** 2 > (r + e.r) ** 2) continue
    e.burn = Math.max(e.burn || 0, 1.5)
    hit(run, e, 21, color, { x, y })
    if (++count >= limit) break
  }
}

function castThrough(run, target, color, cast, linked) {
  const angle = Math.atan2(target.y - run.player.y, target.x - run.player.x)
  attackFrom(run, target, angle, target, color, cast)
  if (linked) attackFrom(run, target, angle + Math.PI, target, color, cast)
}

function trigger(run, id, hit, cast) {
  const linked = isLinked(id, run.mods)
  const enemy = run.weaponTarget(740 * run.spellReach)
  if (!enemy) return false
  if (id === 'gate') castThrough(run, enemy, sideSpells.gate.color, cast, linked)
  else comet(run, enemy, linked, hit)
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
