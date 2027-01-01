import { solid, wallHit } from './terrain.js'

// One reverse search for the entire crowd. The next step from a cell only
// depends on Orin's cell, so a reload or a different tick order is harmless.
// Clearance fits even the Ash King. Exact movement uses each body's radius.
const SIZE = 48,
  WIDTH = 171,
  HEIGHT = 128,
  COUNT = WIDTH * HEIGHT
const xAt = (i) => ((i % WIDTH) + 0.5) * SIZE
const yAt = (i) => (Math.floor(i / WIDTH) + 0.5) * SIZE
const index = (x, y) => Math.floor(y / SIZE) * WIDTH + Math.floor(x / SIZE)
const links = new Uint8Array(COUNT)
// The current map has 21,888 cells. Leave room for the -1 sentinel.
const CellArray = COUNT <= 32768 ? Int16Array : Int32Array
const next = new CellArray(COUNT)
const queue = new CellArray(COUNT)
const offsets = [1, -1, WIDTH, -WIDTH, WIDTH + 1, WIDTH - 1, 1 - WIDTH, -1 - WIDTH]
const [east, west, south, north, southeast, southwest, northeast, northwest] = offsets
let lastX, lastY, lastRadius, lastTarget
let goal = -1,
  head = 0,
  length = 0
function prepare() {
  const open = new Uint8Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    const x = xAt(i)
    open[i] = x <= 8192 - 24 && !solid(x, yAt(i), 46)
  }
  for (let i = 0; i < COUNT; i++) {
    if (!open[i]) continue
    for (let d = 0; d < 8; d++) {
      const j = i + offsets[d]
      if (!open[j] || Math.abs(xAt(i) - xAt(j)) > SIZE) continue
      // Diagonals cannot cut across the corner of a blocked tile.
      if (d >= 4 && (!open[i + offsets[d % 2]] || !open[i + (d < 6 ? WIDTH : -WIDTH)])) continue
      links[i] |= 1 << d
    }
  }
}

function nearby(p) {
  const center = index(p.x, p.y)
  if (links[center]) return center
  for (let radius = 1; radius <= 6; radius++) {
    let best = -1,
      distance = Infinity
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++) {
        const n = center + j * WIDTH + i
        if (!links[n]) continue
        const x = xAt(n),
          y = yAt(n)
        const d = (x - p.x) ** 2 + (y - p.y) ** 2
        if (
          d < distance &&
          Math.abs(x - p.x) < SIZE * (radius + 1) &&
          !wallHit(p.x, p.y, x, y, p.r)
        ) {
          distance = d
          best = n
        }
      }
    if (best >= 0) return best
  }
  return -1
}

function visit(cell, neighbor) {
  if (next[neighbor] >= 0) return
  next[neighbor] = cell
  queue[length++] = neighbor
}

function route(e, p) {
  if (goal < 0) prepare()
  // Hundreds of enemies can share this lookup. A blocked tile needs the
  // exact position and clearance to choose a reachable neighboring tile.
  if (lastX !== p.x || lastY !== p.y || lastRadius !== p.r) {
    lastX = p.x
    lastY = p.y
    lastRadius = p.r
    lastTarget = nearby(p)
  }
  const target = lastTarget
  if (target < 0) return false
  if (target !== goal) {
    goal = target
    head = 0
    length = 1
    next.fill(-1)
    queue[0] = goal
    next[goal] = goal
  }
  let n = nearby(e)
  if (n < 0) return false
  // Expand only as far as the furthest caller this tick.
  while (next[n] < 0 && head < length) {
    const cell = queue[head++],
      mask = links[cell]
    // This loop expands thousands of cells when Orin crosses a tile.
    // Keep the exact order used by prepare() to break equal-distance ties.
    if (mask & 1) visit(cell, cell + east)
    if (mask & 2) visit(cell, cell + west)
    if (mask & 4) visit(cell, cell + south)
    if (mask & 8) visit(cell, cell + north)
    if (mask & 16) visit(cell, cell + southeast)
    if (mask & 32) visit(cell, cell + southwest)
    if (mask & 64) visit(cell, cell + northeast)
    if (mask & 128) visit(cell, cell + northwest)
  }
  if (next[n] < 0) return false
  for (let i = 0; i < 4 && n !== goal; i++) {
    const step = next[n]
    if (wallHit(e.x, e.y, xAt(step), yAt(step), e.r)) break
    n = step
  }
  const dx = xAt(n) - e.x,
    dy = yAt(n) - e.y
  const d = Math.sqrt(dx * dx + dy * dy)
  if (d < 0.1) return false
  e.dx = dx / d
  e.dy = dy / d
  return true
}

// Don't search the entire map for distant stragglers. Ranged enemies need
// a longer sight line so they step out from cover before locking a volley.
export function detour(e, p, range = 480) {
  const dx = p.x - e.x,
    dy = p.y - e.y,
    d = dx * dx + dy * dy
  const f = d > range * range ? range / Math.sqrt(d) : 1
  const hit = wallHit(e.x, e.y, e.x + dx * f, e.y + dy * f, e.r)
  if (!hit) return false
  // If Orin is flush with the same wall, the center of a larger body
  // can't reach his center. It can still approach to contact distance.
  if (f === 1 && d * (1 - hit.t) ** 2 < (e.r + p.r) ** 2 && !wallHit(e.x, e.y, p.x, p.y, 0))
    return false
  return route(e, p)
}
