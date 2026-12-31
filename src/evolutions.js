import { EVOLUTIONS } from './evolutionCatalog.js'
import { applyElement, firePatch } from './elements.js'
import { boss, push } from './force.js'
import { wallHit } from './terrain.js'

// Keep at most seven neighbors in distance order. No sorting the whole
// pack, and no sharing scratch buffers with death bursts or reactions.
function select(run, target, radius, count, covered) {
  const { x, y } = target
  const selected = (run.evolutionTargets ??= [])
  const distances = (run.evolutionDistances ??= [])
  selected.length = 1
  selected[0] = target
  for (const e of run.targets(x, y, radius, (run.weaponTargets ??= []))) {
    if (e === target || e.hp <= 0 || e.approaching) continue
    const d = (x - e.x) ** 2 + (y - e.y) ** 2
    if (d > (radius + e.r) ** 2 + 1e-8) continue
    let i = selected.length
    while (i > 1 && (d < distances[i - 1] || (d === distances[i - 1] && e.id < selected[i - 1].id)))
      i--
    if (i >= count || (covered && run.world && wallHit(x, y, e.x, e.y, 0))) continue
    for (let j = Math.min(selected.length, count - 1); j > i; j--) {
      selected[j] = selected[j - 1]
      distances[j] = distances[j - 1]
    }
    selected[i] = e
    distances[i] = d
  }
  return selected
}

const powers = [25, 20, 17, 14, 11]
function storm(run, target, color) {
  const visited = (run.stormVisited ??= new Set())
  visited.clear()
  const range = 145 * run.spellReach * (1 + Math.min(0.25, 0.05 * run.mods.chain))
  // Store coordinates, never enemy references. A death can remove a link
  // and its reactions can defeat the closest candidate for the next hop.
  const path = []
  let e = target
  for (let i = 0; i < powers.length && e; i++) {
    const { x, y } = e
    path.push(x, y)
    visited.add(e.id)
    applyElement(run, e, 'chain')
    if (e.hp > 0) run.damage(e, powers[i], color)
    if (i < powers.length - 1)
      e = run.grid
        ? run.grid.nearest(x, y, visited, range, undefined, 0)
        : run.nearest(x, y, visited, range)
  }
  run.emit(
    'evolution',
    { x: path[0], y: path[1] },
    {
      evolution: 'stormweaver',
      color,
      path,
      r: 46 * run.spellReach,
    },
  )
}

function frost(run, foes) {
  for (const e of foes) if (e.burn) applyElement(run, e, 'frost')
  // A warder can be the last foe in the selection. Suppress its shield
  // before the first pulse hit, leaving hard freeze and charge timers alone.
  for (const e of foes) {
    if (e.hp <= 0) continue
    const duration = boss(e) ? 0.45 : 1.2
    e.slow = Math.max(e.slow || 0, duration)
    e.chill = Math.max(e.chill || 0, duration)
  }
}

export function strikeEvolution(run, target) {
  if (target.hp <= 0 || target.approaching) return
  const { evolution, mods, spellReach } = run
  const { color } = EVOLUTIONS[evolution]
  if (evolution === 'stormweaver') return storm(run, target, color)
  const { x, y } = target
  const star = evolution === 'starcaller'
  const fire = evolution === 'pyromancer'
  const pull = evolution === 'voidbinder'
  const radius = star ? 92 * (1 + 0.05 * mods.magnify) : pull ? 104 : fire ? 62 : 86
  const r = radius * spellReach
  const foes = select(run, target, r, fire ? 6 : 8, pull)
  run.emit('evolution', target, { evolution, r, color })
  if (fire) firePatch(run, x, y, r, 0.75)
  if (evolution === 'frostkeeper') frost(run, foes)
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i]
    if (e.hp <= 0) continue
    let power = 19
    if (star) power = !i ? 36 : run.evolutionDistances[i] <= (34 * spellReach) ** 2 + 1e-8 ? 29 : 19
    if (pull) power = i ? 15 : 24
    if (fire) {
      power = 12
      applyElement(run, e, 'ember')
      if (e.hp <= 0) continue
    }
    run.damage(e, power, color)
    if (pull && i && e.hp > 0) {
      const dx = x - e.x,
        dy = y - e.y
      const distance = Math.hypot(dx, dy)
      if (!distance) continue
      const fraction = Math.min(mods.singularity ? 0.45 : 0.35, 42 / distance)
      push(run, e, dx * fraction, dy * fraction)
    }
  }
}
