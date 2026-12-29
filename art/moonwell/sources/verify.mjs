// Run from any directory. No build, browser, external packages or network needed.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { timeline } from './phaser.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(join(root, path))
const json = path => JSON.parse(read(path))
const library = json('library.json')
const runtime = json('runtime.json')
const paths = new Set()
const clips = new Set()
let frames = 0

for (const row of library.items) {
  const { path, w, h, x, y, n } = row
  assert.match(path, /^(?:atlas|concepts)\/[\w./-]+\.png$/)
  assert(!path.includes('..') && !paths.has(path), path)
  paths.add(path)
  const data = read(path)
  assert.equal(data.readUInt32BE(0), 0x89504e47, path)
  assert.equal(data.readUInt32BE(16), w * x, path)
  assert.equal(data.readUInt32BE(20), h * y, path)
  assert(n > 0 && n <= x * y, path)
  if (n === 1) continue

  assert.equal(data[25], 6, 'Expected RGBA for ' + path)
  const id = path.slice('atlas/'.length, -'.png'.length)
  const clip = runtime[id]
  assert(clip && clip.url === path, path)
  assert.deepEqual([clip.w, clip.h, clip.n, clip.ms.length], [w, h, n, n], path)
  assert(clip.origin.length === 2 && clip.origin.every(v => v >= 0 && v <= 1), path)
  assert(clip.ms.every(ms => Number.isFinite(ms) && ms > 0), path)
  const track = timeline(clip, undefined, false)
  let elapsed = 0
  for (const [i, ms] of clip.ms.entries()) {
    assert.equal(track.at(elapsed + ms / 2), i, path)
    elapsed += ms
  }
  assert.equal(track.at(elapsed), n - 1, path)
  assert.equal(timeline(clip, undefined, true).at(elapsed), 0, path)
  clips.add(id)
  frames += n
}

assert.deepEqual(new Set(Object.keys(runtime)), clips)
assert.deepEqual([paths.size, clips.size, frames], [library.images, library.clips, library.frames])
const files = readdirSync(root, { recursive: true }).map(p => p.replaceAll('\\', '/'))
assert.deepEqual(new Set(files.filter(p => p.endsWith('.png'))), paths)
const atlasPaths = new Set()
for (const file of files.filter(p => p.startsWith('atlas/') && p.endsWith('/catalog.json'))) {
  for (const row of json(file)) {
    const path = file.slice(0, -'catalog.json'.length) + row.file
    assert(!atlasPaths.has(path), path)
    atlasPaths.add(path)
  }
}
assert.deepEqual(atlasPaths, new Set([...paths].filter(p => p.startsWith('atlas/'))))
console.log('Verified %d images, %d animated strips and %d frame timings.', paths.size, clips.size, frames)
