// Art is optional. Game code never awaits a decode or uses a pose for collision.
import clips from '../art/moonwell/runtime.json' with { type: 'json' }
import landmarks from '../art/moonwell/atlas/world/catalog.json' with { type: 'json' }
import { packFor, selection } from './moonwellSelection.js'

const meta = new Map(Object.entries(clips))
for (const item of landmarks) {
  if (item.kind !== 'sprite' || item.frames !== 1) continue
  const { width: w, height: h, anchor = [w / 2, h / 2] } = item
  meta.set('world/' + item.file.slice(0, -4), {
    w,
    h,
    n: 1,
    ms: [1000],
    origin: [anchor[0] / w, anchor[1] / h],
  })
}

export function clipMeta(key) {
  return meta.get(key)
}

// Resolve non-uniform holds once. A skipped browser frame never delays a hit.
const tracks = new Map()
export function frameAt(key, seconds, loop, segment) {
  const name = segment ? key + '#' + segment : key
  let track = tracks.get(name)
  if (!track) {
    const row = meta.get(key)
    if (!row) return 0
    const frames = row.segments?.[segment] || row.ms.map((_, i) => i)
    let duration = 0
    const ends = frames.map((i) => (duration += row.ms[i]))
    track = { ends, frames, duration, loop: !!row.loop }
    tracks.set(name, track)
  }
  let t = Math.max(0, seconds * 1000)
  if (loop ?? track.loop) t %= track.duration
  for (let i = 0; i < track.ends.length; i++) if (t < track.ends[i]) return track.frames[i]
  return track.frames[track.frames.length - 1]
}

function url(file) {
  return globalThis.window?.offline?.[file] ?? file
}

// UI elements use the original full strip in CSS, including the wide meters.
export function artUrl(key) {
  return url('moonwell/' + key + '.png')
}

const packs = new Map()
const ready = new Map()
const pending = new Set()
const failed = new Set()
const queue = []
const budget = 32 * 1024 * 1024
let bytes = 0,
  generation = 0,
  serial = 0,
  decoding = 0,
  evictions = 0

function openPack(group) {
  if (!packs.has(group)) {
    const file = 'moonwell/' + group + '.pack'
    const loading = fetch(url(file)).then(async (response) => {
      if (!response.ok) throw Error('Could not load ' + file)
      const blob = await response.blob()
      const size = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0, true)
      if (size > blob.size - 4 || size > 65536) throw Error('Invalid art directory')
      const index = JSON.parse(await blob.slice(4, 4 + size).text())
      return { index, data: blob.slice(4 + size) }
    })
    packs.set(group, loading)
    if (packs.size > 14) packs.delete(packs.keys().next().value)
  }
  return packs.get(group)
}

function decode(src) {
  const image = new Image()
  image.decoding = 'async'
  image.src = src
  return image.decode().then(() => image)
}

async function load(key) {
  if (selection(key) === 'interface') return decode(artUrl(key))
  const pack = await openPack(packFor(key))
  const [offset, size] = pack.index[key] || []
  if (!(size > 0 && offset >= 0 && offset + size <= pack.data.size)) throw Error('Missing strip')
  const png = pack.data.slice(offset, offset + size, 'image/png')
  // Prefer off-thread decoding. Safari releases with partial bitmap support
  // can still use a native image from the same in-memory PNG.
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(png, { premultiplyAlpha: 'premultiply' })
    } catch {
      // Fall through to the per-strip fallback below.
    }
  }
  const src = URL.createObjectURL(png)
  try {
    return await decode(src)
  } finally {
    URL.revokeObjectURL(src)
  }
}

function evict() {
  // Never scan the resident set on a hit. Prefer the least recently drawn
  // strip when a new decode would put the working set over budget.
  let oldest
  for (const entry of ready.values()) {
    if (!oldest || entry.used < oldest.used) oldest = entry
  }
  ready.delete(oldest.key)
  bytes -= oldest.size
  evictions++
}

async function decodeOne(key, version) {
  try {
    const image = await load(key)
    if (version !== generation) {
      image.close?.()
      return
    }
    const { w, h, n } = meta.get(key)
    if (image.width !== w * n || image.height !== h) throw Error('Wrong dimensions')
    const size = w * h * n * 4 * (w * n > 2048 ? 2 : 1)
    if (size > budget) throw Error('Oversized strip')
    while (bytes + size > budget) evict()
    ready.set(key, { key, image, size, used: ++serial })
    bytes += size
  } catch (error) {
    if (version !== generation) return
    failed.add(key)
    console.warn('Using fallback art for', key, error.message)
  } finally {
    if (version === generation) pending.delete(key)
    decoding--
    pump()
  }
}

function pump() {
  while (decoding < 4 && queue.length) {
    decoding++
    decodeOne(queue.shift(), generation)
  }
}

export function getArt(key) {
  const hit = ready.get(key)
  if (hit) {
    hit.used = ++serial
    return hit.image
  }
  if (typeof Image === 'undefined' || pending.has(key) || failed.has(key) || !meta.has(key))
    return null
  if (selection(key) === 'game' || selection(key) === 'interface') {
    pending.add(key)
    queue.push(key)
    pump()
  }
  return null
}

export function prewarm(keys) {
  for (const key of keys) getArt(key)
}

export function resetArt() {
  generation++
  bytes = serial = evictions = queue.length = 0
  ready.clear()
  pending.clear()
  packs.clear()
  failed.clear()
}

export function artStats() {
  return { bytes, budget, evictions, ready: ready.size, pending: pending.size, failed: [...failed] }
}

export function drawClip(c, key, frame, x, y, scale = 1, flip = false) {
  const image = getArt(key)
  if (!image) return false
  const row = meta.get(key)
  const w = row.w * scale,
    h = row.h * scale
  const index = Math.max(0, Math.min(row.n - 1, frame | 0))
  if (flip) c.scale(-1, 1)
  c.drawImage(
    image,
    index * row.w,
    0,
    row.w,
    row.h,
    (flip ? -x : x) - row.origin[0] * w,
    y - row.origin[1] * h,
    w,
    h,
  )
  if (flip) c.scale(-1, 1)
  return true
}
