// Art is optional. Game code never awaits a decode or uses a pose for collision.
import { motionClips } from './motionLibrary.js'
import clips from '../art/moonwell/runtime.json' with { type: 'json' }
import landmarks from '../art/moonwell/atlas/world/catalog.json' with { type: 'json' }
import { packFor, selection } from './moonwellSelection.js'

const meta = new Map(Object.entries({ ...clips, ...motionClips }))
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
  if (selection(key) === 'interface') return { image: await decode(artUrl(key)) }
  const pack = await openPack(packFor(key))
  const [offset, size, grid] = pack.index[key] || []
  if (!(size > 0 && offset >= 0 && offset + size <= pack.data.size)) throw Error('Missing strip')
  const png = pack.data.slice(offset, offset + size, 'image/png')
  // Prefer off-thread decoding. Safari releases with partial bitmap support
  // can still use a native image from the same in-memory PNG.
  if (typeof createImageBitmap === 'function') {
    try {
      return { image: await createImageBitmap(png, { premultiplyAlpha: 'premultiply' }), grid }
    } catch {
      // Fall through to the per-strip fallback below.
    }
  }
  const src = URL.createObjectURL(png)
  try {
    return { image: await decode(src), grid }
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
  // Grid images have no consumers outside the immediate draw call. Release
  // their native pixels now, without waiting for GC on memory-limited phones.
  if (oldest.grid) oldest.image.close?.()
  ready.delete(oldest.key)
  bytes -= oldest.size
  evictions++
}

async function decodeOne(key, version) {
  try {
    const { image, grid } = await load(key)
    if (version !== generation) {
      image.close?.()
      return
    }
    const { w, h, n } = meta.get(key)
    if (grid) {
      const [cw, ch, cols, offsets] = grid
      if (
        !(cw > 2 && ch > 2 && cols > 0) ||
        image.width !== cw * cols ||
        image.height !== ch * Math.ceil(n / cols) ||
        offsets.length !== n * 2
      )
        throw Error('Wrong motion grid')
    } else if (image.width !== w * n || image.height !== h) throw Error('Wrong dimensions')
    const size = image.width * image.height * 4 * (image.width > 2048 ? 2 : 1)
    if (size > budget) throw Error('Oversized strip')
    while (bytes + size > budget) evict()
    ready.set(key, { key, image, grid, size, used: ++serial })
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

function entryFor(key) {
  const hit = ready.get(key)
  if (hit) {
    hit.used = ++serial
    return hit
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

export function getArt(key) {
  return entryFor(key)?.image ?? null
}

export function prewarm(keys) {
  for (const key of keys) getArt(key)
}

export function resetArt() {
  generation++
  bytes = serial = evictions = queue.length = 0
  for (const entry of ready.values()) if (entry.grid) entry.image.close?.()
  ready.clear()
  pending.clear()
  packs.clear()
  failed.clear()
}

export function artStats() {
  return { bytes, budget, evictions, ready: ready.size, pending: pending.size, failed: [...failed] }
}

// A packed frame keeps its own crop offset, even when mirrored. Use the
// original untrimmed pivot for everything, including hit flashes.
export function drawClip(c, key, frame, x, y, scale = 1, flip = false, mask = null) {
  const entry = entryFor(key)
  if (!entry) {
    // A newly requested facing takes priority over speculative background art.
    if (key?.startsWith('heroes/') || key?.startsWith('loadouts/')) {
      const position = queue.indexOf(key)
      if (position > 0) {
        queue.splice(position, 1)
        queue.unshift(key)
      }
    }
    return false
  }
  const row = meta.get(key)
  const i = Math.max(0, Math.min(row.n - 1, frame | 0))
  const { image, grid } = entry
  let w = row.w,
    h = row.h,
    sx = i * w,
    sy = 0
  let dx = -row.origin[0] * w,
    dy = -row.origin[1] * h
  if (grid) {
    const [cw, ch, cols, offsets] = grid
    sx = (i % cols) * cw + 1
    sy = Math.floor(i / cols) * ch + 1
    w = cw - 2
    h = ch - 2
    dx += offsets[2 * i]
    dy += offsets[2 * i + 1]
  }
  const source = mask ? mask(image) : image
  if (flip) c.scale(-1, 1)
  c.drawImage(
    source,
    sx,
    sy,
    w,
    h,
    (flip ? -x : x) + dx * scale,
    y + dy * scale,
    w * scale,
    h * scale,
  )
  if (flip) c.scale(-1, 1)
  return true
}
