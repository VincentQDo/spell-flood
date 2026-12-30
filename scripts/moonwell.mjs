// A pack is a four-byte header length, UTF-8 JSON directory, and independent
// PNGs. Offsets are relative to the end of the directory. Each strip can be
// decoded independently, even on devices with small GPU texture pages.
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  unlinkSync,
  existsSync,
} from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { motionGrid } from './motionGrid.mjs'
import { motionClips } from '../src/motionLibrary.js'
import { selection, packFor } from '../src/moonwellSelection.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const art = join(root, 'art/moonwell')
const output = join(root, 'public/moonwell')
const read = (file) => JSON.parse(readFileSync(join(art, file), 'utf8'))

export function productionRows() {
  const rows = new Map(read('library.json').items.map((row) => [row.path, row]))
  for (const [key, clip] of Object.entries(motionClips)) {
    const path = 'atlas/' + key + '.png'
    const { n, ms, origin } = clip
    if (ms.length !== n || !ms.every((t) => t > 0) || origin.length !== 2) {
      throw Error('Invalid motion timeline ' + key)
    }
    rows.set(path, { ...clip, path, motion: true, kind: 'sprite' })
  }
  return rows.values()
}

export function prepareMoonwell() {
  const runtime = { ...read('runtime.json'), ...motionClips }
  const packs = new Map()
  const written = new Set()
  const manifest = {}
  const groups = {}
  const counts = { game: 0, interface: 0, reference: 0, rehearsal: 0 }
  let bytes = 0,
    raw = 0
  function write(name, data) {
    const file = join(output, name)
    mkdirSync(dirname(file), { recursive: true })
    if (!existsSync(file) || !readFileSync(file).equals(data)) writeFileSync(file, data)
    written.add(file)
    bytes += data.length
  }
  for (const row of productionRows()) {
    if (Object.hasOwn(manifest, row.path)) throw Error('Duplicate library path ' + row.path)
    manifest[row.path] = 'reference'
    if (row.kind !== 'sprite' && row.kind !== 'particle') {
      counts.reference++
      continue
    }
    const key = row.path.slice(6, -4)
    if (!/^atlas\/[\w/-]+\.png$/.test(row.path)) throw Error('Invalid art path ' + row.path)
    const use = selection(key)
    manifest[row.path] = use
    counts[use]++
    if (use === 'reference' || use === 'rehearsal') continue
    const { w, h, n } = row
    if (n > 1 && (runtime[key]?.n !== n || runtime[key]?.w !== w || runtime[key]?.h !== h)) {
      throw Error('Stale runtime grid ' + row.path)
    }
    let png = readFileSync(
      row.motion ? join(root, 'art/motion', key + '.png') : join(art, row.path),
    )
    if (png.readUInt32BE(16) !== w * n || png.readUInt32BE(20) !== h)
      throw Error('Grid mismatch ' + key)
    let grid
    if (row.motion) ({ grid, png } = motionGrid(png, row))
    const width = png.readUInt32BE(16),
      height = png.readUInt32BE(20)
    const owner = key.split('/')[0]
    const stats = (groups[owner] ??= {
      files: 0,
      pngBytes: 0,
      rgbaBytes: 0,
      originalBytes: 0,
      maxWidth: 0,
      maxHeight: 0,
    })
    stats.files++
    stats.pngBytes += png.length
    stats.originalBytes += w * h * n * 4
    stats.rgbaBytes += width * height * 4
    stats.maxWidth = Math.max(stats.maxWidth, width)
    stats.maxHeight = Math.max(stats.maxHeight, height)
    raw += width * height * 4
    if (use === 'interface') {
      write(key + '.png', png)
      continue
    }
    const group = packFor(key)
    if (!packs.has(group)) packs.set(group, { size: 0, index: {}, data: [] })
    const pack = packs.get(group)
    if (pack.index[key]) throw Error('Duplicate art key ' + key)
    pack.index[key] = grid ? [pack.size, png.length, grid] : [pack.size, png.length]
    pack.data.push(png)
    pack.size += png.length
  }
  for (const [key, { index, data }] of packs) {
    const dir = Buffer.from(JSON.stringify(index))
    if (dir.length > 65536) throw Error('Oversize pack directory ' + key)
    const length = Buffer.alloc(4)
    length.writeUInt32LE(dir.length)
    write(key + '.pack', Buffer.concat([length, dir, ...data]))
  }
  // Only clean previously generated packs and interface strips.
  for (const file of readdirSync(output, { recursive: true })) {
    const path = join(output, file)
    if (!written.has(path) && /^(?:[\w-]+\.pack|(?:ui|icons)[\\/].+\.png)$/.test(file))
      unlinkSync(path)
  }
  for (const key in runtime) {
    if (!manifest['atlas/' + key + '.png']) throw Error('Missing library entry ' + key)
  }
  return { counts, packs: packs.size, files: written.size, bytes, raw, groups, manifest }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { manifest, groups, ...summary } = prepareMoonwell()
  console.log(summary)
  console.table(groups)
  if (process.argv.includes('--report')) {
    mkdirSync('release', { recursive: true })
    writeFileSync(
      'release/moonwell-selection.json',
      JSON.stringify({ ...summary, groups, manifest }, null, 2) + '\n',
    )
  }
}
