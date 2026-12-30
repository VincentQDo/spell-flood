import { bodyHalf, drawMargin, fallback } from './bodyScale.js'
import { walker } from './regionalArt.js'
import { inView, paintSpecials, worldSkin } from './worldArt.js'
import { badges } from './elementArt.js'
import { bosses, travelPose, travelTick } from './encounterPoses.js'
import { getArt } from './moonwell.js'

// Fast mode. Build a software sprite batch with one opaque upload for the
// map and all regular walkers. Store only the non-transparent runs of each
// row. The hot loop copies visible pixels and skips the empty borders.
export const reducedScale = 0.75
// Derive the channel masks in the platform's native byte order.
const rgba = (...bytes) => new Uint32Array(Uint8Array.from(bytes).buffer)[0]
const shadow = rgba(1, 3, 16, 255)
const halfChannels = rgba(127, 127, 127, 0)
const rgbaLight = rgba(128, 128, 128, 255)
const bright = rgba(192, 192, 192, 255)
const quarterChannels = rgba(63, 63, 63, 0)

function poses(img, key, foot, zoom, width, output, skin) {
  const side = img.height
  const body = skin ?? fallback[key]
  const radius = body ? body.size / 2 : side
  const size = Math.round(radius * zoom * output) * 2
  const shift = body?.shift ?? 0
  const feet = ((foot - shift) * side) / (radius * 2)
  const frames = []
  const surface = document.createElement('canvas')
  surface.width = surface.height = size
  const g = surface.getContext('2d', { willReadFrequently: true })
  const scale = size / side
  g.imageSmoothingEnabled = false
  for (let k = 0; k < 8; k++) {
    g.resetTransform()
    g.clearRect(0, 0, size, size)
    g.setTransform(k >= 4 ? -scale : scale, 0, 0, scale, k >= 4 ? size : 0, 0)
    g.fillStyle = '#03062188'
    g.beginPath()
    g.ellipse(side / 2, side / 2 + feet - 2, Math.max(7, feet * 0.84), 3, 0, 0, Math.PI * 2)
    g.fill()
    g.drawImage(img, ((k & 3) + (skin ? 0 : 4)) * side, 0, side, side, 0, 0, side, side)
    const data = g.getImageData(0, 0, size, size).data
    const pixels = new Uint32Array(data.buffer)
    const spans = []
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; ) {
        if (data[4 * (y * size + x) + 3] < 60) {
          x++
          continue
        }
        const start = x
        const index = spans.length
        const solid = data[4 * (y * size + x) + 3] > 190
        spans.push(y * width + start, 0)
        while (x < size) {
          const alpha = data[4 * (y * size + x) + 3]
          if (alpha < 60 || alpha > 190 !== solid) break
          if (solid) spans.push(pixels[y * size + x])
          x++
        }
        spans[index + 1] = solid ? x - start : start - x
      }
    }
    frames.push(new Int32Array(spans))
  }
  return { frames, half: size / 2, shift }
}

export class Crowd {
  constructor(img) {
    const map = document.createElement('canvas')
    map.width = img.width
    map.height = img.height
    const g = map.getContext('2d', { alpha: false, willReadFrequently: true })
    g.drawImage(img, 0, 0)
    this.atlas = new Uint32Array(g.getImageData(0, 0, map.width, map.height).data.buffer)
    this.stride = img.width
    this.layers = {}
    this.marked = []
    this.flashes = []
    map.width = map.height = 0
  }
  resize(scale, frame) {
    const width = frame.width * scale
    const height = frame.height * scale
    if (this.scale === scale && this.width === width && this.height === height) return
    this.scale = scale
    // Replace stale buffers on rotation. Keep at most the two adaptive sizes.
    const old = this.layers[scale]
    if (!old || old.width !== width || old.height !== height) {
      const data = new ImageData(width, height)
      this.layers[scale] = {
        data,
        pixels: new Uint32Array(data.data.buffer),
        cols: new Int32Array(width),
        poses: {},
        width,
        height,
      }
    }
    Object.assign(this, this.layers[scale])
  }
  prepare(art, feet, zoom) {
    if (this.poses[zoom]) return
    const cache = (this.poses[zoom] = {})
    for (const key of ['bat', 'bat2', 'bat3', 'wisp', 'wisp2', 'wisp3']) {
      cache[key] = poses(art[key], key, 27, zoom, this.width, this.scale)
    }
  }
  terrain(v) {
    const { atlas, pixels, cols, stride, width: WIDTH, height: HEIGHT } = this
    const step = 1 / (v.zoom * 4 * this.scale)
    for (let x = 0; x < WIDTH; x++) cols[x] = (v.x / 4 + (x + 0.5) * step) | 0
    let prev = -1
    for (let y = 0; y < HEIGHT; y++) {
      const row = ((v.y / 4 + (y + 0.5) * step) | 0) * stride
      const start = y * WIDTH
      if (row === prev) pixels.copyWithin(start, start - WIDTH, start)
      else for (let x = 0; x < WIDTH; x++) pixels[x + start] = atlas[row + cols[x]]
      prev = row
    }
  }
  draw(scene, c, run, t, feet) {
    const v = run.view
    const frames = Math.floor(t * 11)
    const tick = travelTick(run.time)
    const { pixels, marked, width: WIDTH, height: HEIGHT } = this
    // A single accented contact gets the bright mask. Entire packs must
    // not flash white when an area attack hits during the same frame.
    const contact = scene.feedback.contact
    const accent =
      !scene.api.settings.reduced && contact.age < contact.life && contact.strong
        ? contact.id
        : null
    const prime = scene.specials
    prime.length = marked.length = this.flashes.length = 0
    const cache = (this.poses[v.zoom] ??= {})
    const { a, d, e: left, f: top } = c.getTransform()
    this.terrain(v)
    let count = 0
    for (const e of run.enemies) {
      const { x, y, type } = e
      if (e.hp <= 0 || !inView(v, x, y, drawMargin(type))) continue
      if (!e.approaching && inView(v, x, y)) count++
      if (e.elite || e.state !== 'move' || bosses[type]) {
        prime.push(e)
        continue
      }
      const skin = walker(e)
      const key = skin?.action ?? worldSkin(type, e.id)
      const sheet = (cache[key] ??= poses(
        skin ? getArt(key) : scene.art[key],
        key,
        bodyHalf(e),
        v.zoom,
        WIDTH,
        this.scale,
        skin,
      ))
      const i = (e.dx < 0 ? 4 : 0) + (skin ? travelPose(e, tick) : (e.id + frames) & 3)
      const px = Math.round(x * a + left) - sheet.half,
        py = Math.round((y + sheet.shift) * d + top) - sheet.half
      if (px < 0 || py < 0 || px + 2 * sheet.half > WIDTH || py + 2 * sheet.half > HEIGHT) {
        // The native blitter clips partial sprites at the viewport edges.
        if (px + 2 * sheet.half > 0 && py + 2 * sheet.half > 0 && px < WIDTH && py < HEIGHT)
          prime.push(e)
        continue
      }
      // Elemental reactions can flash an entire screenful in one tick.
      // A single copy with a bright tint replaces per-enemy mask draws.
      const flash = e.flash > 0.035
      if (flash) this.flashes.push(e)
      const offset = py * WIDTH + px,
        spans = sheet.frames[i]
      for (let j = 0; j < spans.length; ) {
        let pos = offset + spans[j++]
        const length = spans[j++]
        if (length > 0) {
          const end = pos + length
          if (flash && e.id === accent) {
            while (pos < end) pixels[pos++] = bright + ((spans[j++] >>> 2) & quarterChannels)
          } else if (flash) {
            while (pos < end) pixels[pos++] = rgbaLight + ((spans[j++] >>> 1) & halfChannels)
          } else while (pos < end) pixels[pos++] = spans[j++]
        } else {
          // A translucent foot shadow darkens the pixels already underneath it.
          const end = pos - length
          while (pos < end) {
            pixels[pos] = shadow + ((pixels[pos] >>> 1) & halfChannels)
            pos++
          }
        }
      }
      if (!run.photo && (e.venom || e.burn || e.marked)) marked.push(e)
    }
    c.putImageData(this.data, 0, 0)
    run.visible = count
  }
  foreground(scene, c, run, t, feet) {
    // Paint all the dark tracks together, then all the remaining health.
    c.fillStyle = '#110d21'
    for (const e of this.flashes) c.fillRect(e.x - e.r - 1, e.y - bodyHalf(e) - 9, 2 * e.r + 2, 7)
    for (const e of this.flashes) {
      c.fillStyle = e.slow ? '#87e7ff' : '#ff6581'
      c.fillRect(e.x - e.r + 1, e.y - bodyHalf(e) - 7, (2 * (e.r - 1) * e.hp) / e.maxHp, 3)
    }
    for (const e of this.marked) badges(c, e, e.y - bodyHalf(e))
    paintSpecials(scene, c, t)
  }
}
