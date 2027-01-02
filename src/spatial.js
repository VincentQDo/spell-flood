import { wallHit, freeBody } from './terrain.js'
// Uniform grid for the scrolling world. A center belongs to one cell, so
// queries never duplicate enemies. Area queries pad by the largest hit radius.
const CELL = 96
const MAX_PROBES = 64
export const PLAYER_EDGE = 96
export const ENEMY_EDGE = 24

const clamp = (n, hi) => (n < 0 ? 0 : n > hi ? hi : n)

export class SpatialHash {
  constructor(world) {
    this.world = world
    this.cols = Math.ceil(world.width / CELL)
    this.rows = Math.ceil(world.height / CELL)
    this.bins = new Array(this.cols * this.rows)
    this.used = []
    this.maxRadius = 0
    this.shotTargets = []
    this.wardTargets = []
    this.warders = []
    this.bosses = []
    this.checks = 0
  }

  key(x, y) {
    return (
      clamp(Math.floor(x / CELL), this.cols - 1) +
      clamp(Math.floor(y / CELL), this.rows - 1) * this.cols
    )
  }

  insert(e, index) {
    const bin = (this.bins[index] ??= [])
    if (bin.length === 0) this.used.push(index)
    e.cell = index
    e.slot = bin.length
    bin.push(e)
  }

  add(e) {
    if (e.hp <= 0) return
    if (e.r > this.maxRadius) this.maxRadius = e.r
    if (e.type === 'warder') this.warders.push(e)
    if (e.type === 'knight' || e.type === 'king') this.bosses.push(e)
    this.insert(e, this.key(e.x, e.y))
  }

  // Knockback or a vortex can change a cell between two hits in one tick.
  // Swap the tail into the emptied slot instead of scanning or splicing.
  move(e) {
    const next = this.key(e.x, e.y)
    if (next === e.cell) return
    const old = this.bins[e.cell]
    const tail = old.pop()
    if (tail !== e) {
      old[e.slot] = tail
      tail.slot = e.slot
    }
    this.insert(e, next)
  }

  nearby(x, y, r, out = []) {
    let size = 0
    const x0 = Math.max(0, Math.floor((x - r) / CELL))
    const y0 = Math.max(0, Math.floor((y - r) / CELL))
    const x1 = Math.min(this.cols - 1, Math.floor((x + r) / CELL))
    const y1 = Math.min(this.rows - 1, Math.floor((y + r) / CELL))
    for (let row = y0; row <= y1; row++) {
      const end = row * this.cols + x1
      for (let i = row * this.cols + x0; i <= end; i++) {
        const bin = this.bins[i]
        if (!bin) continue
        for (let j = 0; j < bin.length; j++) if (!bin[j].approaching) out[size++] = bin[j]
      }
    }
    out.length = size
    return out
  }

  // The director may reject dozens of positions before placing one enemy.
  // Stop on the first overlap rather than collecting the whole neighborhood.
  overlaps(x, y, radius) {
    const range = radius + this.maxRadius
    const x0 = Math.max(0, Math.floor((x - range) / CELL))
    const y0 = Math.max(0, Math.floor((y - range) / CELL))
    const x1 = Math.min(this.cols - 1, Math.floor((x + range) / CELL))
    const y1 = Math.min(this.rows - 1, Math.floor((y + range) / CELL))
    for (let row = y0; row <= y1; row++) {
      const end = row * this.cols + x1
      for (let i = row * this.cols + x0; i <= end; i++) {
        const bin = this.bins[i]
        if (!bin) continue
        for (let j = 0; j < bin.length; j++) {
          const e = bin[j]
          if (e.hp > 0 && (x - e.x) ** 2 + (y - e.y) ** 2 < (e.r + radius) ** 2) return true
        }
      }
    }
    return false
  }

  // Search the nearest few cells first, especially for chain and ricochet.
  // If the local area is empty, use a wider pass with the same exact cutoff.
  nearest(x, y, ignore, range, view, clearance = -1) {
    if (!this.used.length || !Number.isFinite(x + y) || !(range >= 0)) return
    let best
    let radius = Math.min(range, CELL * 1.5)
    const left = view ? view.x : 0
    const top = view ? view.y : 0
    const right = view ? view.x + view.w : this.world.width
    const bottom = view ? view.y + view.h : this.world.height
    const extent = Math.max(x - left, right - x, y - top, bottom - y)
    const limit = Math.min(range, extent * Math.SQRT2 + 1)
    for (;;) {
      let distance = radius * radius
      const x0 = Math.max(0, Math.floor(Math.max(left, x - radius) / CELL))
      const y0 = Math.max(0, Math.floor(Math.max(top, y - radius) / CELL))
      const x1 = Math.min(this.cols - 1, Math.floor(Math.min(right, x + radius) / CELL))
      const y1 = Math.min(this.rows - 1, Math.floor(Math.min(bottom, y + radius) / CELL))
      for (let row = y0; row <= y1; row++) {
        const end = row * this.cols + x1
        for (let i = row * this.cols + x0; i <= end; i++) {
          const bin = this.bins[i]
          if (!bin) continue
          for (let j = 0; j < bin.length; j++) {
            const e = bin[j]
            if (e.hp <= 0 || e.approaching) continue
            if (
              view &&
              (e.x < view.x || e.x > view.x + view.w || e.y < view.y || e.y > view.y + view.h)
            )
              continue
            const d = (x - e.x) ** 2 + (y - e.y) ** 2
            // Set lookups dominate long chain searches. A candidate that
            // cannot beat the current result never needs an exclusion test.
            if (d < distance || (d === distance && (!best || e.id > best.id))) {
              if (ignore?.has(e.id)) continue
              if (clearance >= 0 && wallHit(x, y, e.x, e.y, clearance)) continue
              best = e
              distance = d
            }
          }
        }
      }
      if (best || radius >= limit) return best
      radius = Math.min(limit, radius * 3)
    }
  }

  // During insertion each new enemy sees only earlier neighbors. Bound the
  // work even if a vortex compresses the entire horde to a single location.
  separate(a, strength) {
    // The incoming enemy is not in a bin yet. Accumulate its movement
    // locally, preserving the exact order of contacts with earlier enemies.
    let x = a.x,
      y = a.y
    const radius = a.r
    const moving = a.state === 'move'
    const range = radius + this.maxRadius + 3
    const x0 = Math.max(0, Math.floor((x - range) / CELL))
    const y0 = Math.max(0, Math.floor((y - range) / CELL))
    const x1 = Math.min(this.cols - 1, Math.floor((x + range) / CELL))
    const y1 = Math.min(this.rows - 1, Math.floor((y + range) / CELL))
    let budget = MAX_PROBES
    for (let row = y0; row <= y1 && budget; row++) {
      const end = row * this.cols + x1
      for (let i = row * this.cols + x0; i <= end && budget; i++) {
        const bin = this.bins[i]
        if (!bin) continue
        const count = Math.min(bin.length, budget)
        budget -= count
        const start = bin.length - count
        for (let j = bin.length - 1; j >= start; j--) {
          const b = bin[j]
          const dx = x - b.x,
            dy = y - b.y
          const gap = radius + b.r + 3
          const squared = dx * dx + dy * dy
          if (squared >= gap * gap) continue
          const distance = Math.sqrt(squared)
          const scale = distance ? ((gap - distance) * strength) / distance : 0
          const sx = distance ? dx * scale : a.id & 1 ? 0.5 : -0.5
          const sy = distance ? dy * scale : a.id & 2 ? 0.5 : -0.5
          if (moving) {
            x += sx
            y += sy
          }
          if (b.state === 'move') {
            b.x -= sx
            b.y -= sy
          }
        }
      }
    }
    this.checks += MAX_PROBES - budget
    a.x = x
    a.y = y
  }

  rebuild(enemies, dt = 0) {
    for (const i of this.used) this.bins[i].length = 0
    this.used.length = this.warders.length = this.bosses.length = 0
    this.maxRadius = this.checks = 0
    const strength = Math.min(0.5, dt * 15)
    for (const e of enemies) {
      if (e.hp <= 0) continue
      if (strength) this.separate(e, strength)
      this.add(e)
    }
    // An earlier neighbor may have been displaced by a later insertion.
    if (strength) {
      const xmax = this.world.width - ENEMY_EDGE
      const ymax = this.world.height - ENEMY_EDGE
      for (const e of enemies) {
        if (e.hp <= 0) continue
        e.x = Math.max(ENEMY_EDGE, Math.min(xmax, e.x))
        e.y = Math.max(ENEMY_EDGE, Math.min(ymax, e.y))
        freeBody(e)
        this.move(e)
      }
    }
  }
}
