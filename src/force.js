import { slideBody } from './terrain.js'

export const boss = (e) => ['knight', 'king', 'dragon', 'moth'].includes(e.type)
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// Knockback, Singularity and Voidbinder all honor locked attacks, stone
// and the latest position of a foe in subsequent queries this tick.
export function push(run, e, dx, dy) {
  if (e.state !== 'move' || boss(e) || e.approaching) return
  const b = run.bounds
  const x = e.x,
    y = e.y
  e.x = clamp(x + dx, b.ex, b.ex2)
  e.y = clamp(y + dy, b.ey, b.ey2)
  if (run.world) slideBody(e, x, y)
  run.grid?.move(e)
}
