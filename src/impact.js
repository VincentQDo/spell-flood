// Pick a small chip of visible artwork from each region of a frame. Cache the
// cutouts so later kills only need a handful of small drawImage calls.
const fragments = new WeakMap()

function chips(image, frame, big) {
  let cache = fragments.get(image)
  if (!cache) {
    cache = []
    fragments.set(image, cache)
  }
  const key = frame + (big ? 8 : 0)
  if (cache[key]) return cache[key]

  const size = image.height
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.drawImage(image, frame * size, 0, size, size, 0, 0, size, size)
  const layer = c.getImageData(0, 0, size, size)
  const pixels = layer.data
  const grid = big ? [4, 5, 5] : [3, 3, 3]
  const pieces = []
  const limit = Math.ceil(size / (big ? 9 : 7))

  for (let row = 0; row < grid.length; row++) {
    const top = Math.floor((row * size) / grid.length)
    const bottom = Math.floor(((row + 1) * size) / grid.length)
    const cols = grid[row]
    for (let col = 0; col < cols; col++) {
      const left = Math.floor((col * size) / cols)
      const right = Math.floor(((col + 1) * size) / cols)
      let cx = 0,
        cy = 0,
        mass = 0
      // Favor gems, eyes, feathers and armor highlights over dark outlines.
      for (let j = top; j < bottom; j++) {
        for (let i = left; i < right; i++) {
          const p = 4 * (j * size + i)
          if (!pixels[p + 3]) continue
          const weight = pixels[p] + pixels[p + 1] + pixels[p + 2]
          mass += weight
          cx += i * weight
          cy += j * weight
        }
      }
      if (!mass) continue
      const w = limit - ((row + col) % 2)
      const h = limit - (col % 2)
      const u = Math.max(left, Math.min(right - w, Math.round(cx / mass - (w - 1) / 2)))
      const v = Math.max(top, Math.min(bottom - h, Math.round(cy / mass - (h - 1) / 2)))
      // Bevel opposite corners to break the grid silhouette. Clip only the
      // alpha channel, preserving details such as a horn or a jeweled eye.
      const bevel = Math.floor(Math.min(w, h) * 0.42)
      const tilt = (col + 2 * row + frame) % 3 === 0
      let visible = false
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const p = 4 * ((v + j) * size + u + i) + 3
          const cut = (tilt ? i : w - 1 - i) + j
          if (cut < bevel || cut > w + h - 2 - bevel) pixels[p] = 0
          if (pixels[p]) visible = true
        }
      }
      if (visible)
        pieces.push({
          image: canvas,
          sx: u,
          sy: v,
          w,
          h,
          ox: 2 * u + w - size,
          oy: 2 * v + h - size,
        })
    }
  }
  c.putImageData(layer, 0, 0)
  cache[key] = pieces
  return pieces
}

export function shatter(image, x, y, frame, flip, big) {
  return chips(image, frame, big).map(({ image: source, sx, sy, w, h, ox, oy }) => {
    if (flip) ox = -ox
    const angle = Math.atan2(oy, ox) + (Math.random() - 0.5) * 0.66
    const speed = (big ? 280 : 185) * (0.64 + Math.random() * 0.63)
    return {
      image: source,
      sx,
      sy,
      w,
      h,
      flip,
      x: x + ox,
      y: y + oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (big ? 122 : 80),
      spin: (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 2),
      life: (big ? 0.39 : 0.23) + Math.random() * 0.14,
    }
  })
}

export function drawShard(c, f) {
  const t = f.age / f.life
  const travel = f.age * (1 - 0.47 * t)
  const scale = 2 * (1 - t * t)
  const w = Math.round(f.w * scale),
    h = Math.round(f.h * scale)
  if (w <= 0 || h <= 0) return
  c.save()
  c.imageSmoothingEnabled = false
  c.translate(Math.round(f.x + f.vx * travel), Math.round(f.y + f.vy * travel + 285 * f.age * f.age))
  // Quarter turns keep the texels on the pixel grid as a fragment tumbles.
  c.rotate((Math.trunc(t * f.spin) * Math.PI) / 2)
  if (f.flip) c.scale(-1, 1)
  c.drawImage(f.image, f.sx, f.sy, f.w, f.h, -Math.floor(w / 2), -Math.floor(h / 2), w, h)
  c.restore()
}

const rays = [
  [0, 23],
  [-0.93, 13],
  [1.16, 16],
  [2.4, 10],
  [-2.02, 16],
  [Math.PI, 13],
]

// Contact sparks are only on screen for about eight frames. Cache their
// geometry in local coordinates, then rotate one sprite toward the hit.
const flashes = new Map()
export function impact(c, f) {
  const frame = Math.floor((f.age * 8) / f.life)
  if (frame >= 8) return
  const id = f.color + frame
  let img = flashes.get(id)
  if (!img) {
    img = document.createElement('canvas')
    img.width = img.height = 68
    paintImpact(img.getContext('2d', { willReadFrequently: true }), {
      color: f.color,
      x: 34,
      y: 34,
      angle: 0,
      age: frame + 0.5,
      life: 8,
    })
    flashes.set(id, img)
  }
  c.save()
  c.translate(Math.round(f.x), Math.round(f.y))
  c.rotate(f.angle)
  c.drawImage(img, -34, -34)
  c.restore()
}
function paintImpact(c, f) {
  const t = f.age / f.life
  if (t >= 1) return
  const x = Math.round(f.x),
    y = Math.round(f.y)
  // A compact white contact flash breaks apart into tapered, rune-colored tips.
  for (const [offset, length] of rays) {
    const a = f.angle + offset
    const dx = Math.cos(a),
      dy = Math.sin(a)
    const tip = length * (0.77 + 0.65 * t)
    const base = tip * t * t
    c.fillStyle = f.color
    for (let step = 0; step <= tip - base; step += 2) {
      const r = tip - step
      const width = step < 6 ? 1 : step < 12 ? 2 : 3
      if (step === 6) c.fillStyle = '#fff'
      c.fillRect(
        x + 2 * Math.round((dx * r) / 2) - width,
        y + 2 * Math.round((dy * r) / 2) - width,
        width * 2,
        width * 2,
      )
    }
  }
  if (t < 0.42) {
    c.fillStyle = '#fff'
    c.fillRect(x - 4, y - 4, 8, 8)
  }
}
