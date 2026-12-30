import { PNG } from 'pngjs'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'

const cache = new URL('../node_modules/.cache/motion-grid-2/', import.meta.url)

// Pack once at build time. Per-frame offsets are relative to the authored
// canvas, so varying cloth, limbs and trails can never move the actor's feet.
function compact(source, { w, h, n }) {
  const { data, width } = PNG.sync.read(source)
  const offsets = []
  let maxW = 1,
    maxH = 1
  for (let i = 0; i < n; i++) {
    let left = w,
      top = h,
      right = -1,
      bottom = -1
    for (let y = 0; y < h; y++) {
      let pixel = (width * y + w * i) * 4 + 3
      for (let x = 0; x < w; x++, pixel += 4) {
        if (!data[pixel]) continue
        left = Math.min(x, left)
        right = Math.max(x, right)
        top = Math.min(y, top)
        bottom = y
      }
    }
    maxW = Math.max(maxW, right - left + 1)
    maxH = Math.max(maxH, bottom - top + 1)
    offsets.push(left, top)
  }

  // Use similarly sized cells with one transparent texel around each crop.
  // Prefer compact rectangles on a 2048px GPU page, penalizing unused cells.
  const cw = maxW + 2,
    ch = maxH + 2
  let cols = 0,
    best = Infinity
  for (let x = 1; x <= n; x++) {
    const rows = Math.ceil(n / x)
    if (x * cw > 2048 || rows * ch > 2048) continue
    const score = (rows * x - n) * 2 + Math.abs(Math.log((x * cw) / (rows * ch)))
    if (score < best) {
      cols = x
      best = score
    }
  }
  if (!cols) throw Error('Clip does not fit a GPU page')
  const tile = new PNG({ width: cw * cols, height: ch * Math.ceil(n / cols), fill: true })
  for (let i = 0; i < n; i++) {
    const x = (offsets[i * 2] = Math.min(offsets[i * 2], w - maxW))
    const y = (offsets[i * 2 + 1] = Math.min(offsets[i * 2 + 1], h - maxH))
    const destination = 1 + (i % cols) * cw + (1 + Math.floor(i / cols) * ch) * tile.width
    for (let j = 0; j < maxH; j++) {
      const src = ((j + y) * width + i * w + x) * 4
      data.copy(tile.data, (destination + j * tile.width) * 4, src, src + 4 * maxW)
    }
  }
  const png = PNG.sync.write(tile, { filterType: 0, deflateLevel: 6, deflateStrategy: 0 })
  return { grid: [cw, ch, cols, offsets], png }
}

export function motionGrid(source, row) {
  const digest = createHash('sha256').update(String(row.n)).update(source).digest('hex')
  const file = new URL(digest, cache)
  if (existsSync(file)) {
    const data = readFileSync(file)
    const end = data.indexOf(10)
    return { grid: JSON.parse(data.subarray(0, end)), png: data.subarray(end + 1) }
  }
  const result = compact(source, row)
  mkdirSync(cache, { recursive: true })
  const temp = new URL(digest + '.' + process.pid, cache)
  writeFileSync(temp, Buffer.concat([Buffer.from(JSON.stringify(result.grid) + '\n'), result.png]))
  renameSync(temp, file)
  return result
}
