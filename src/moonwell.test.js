import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { drawClip, clipMeta, frameAt, getArt, artStats } from './moonwell.js'
import { selection, packFor } from './moonwellSelection.js'
import { motionClips } from './motionLibrary.js'
import { motionGrid } from '../scripts/motionGrid.mjs'
import { PNG } from 'pngjs'
import { prepareMoonwell, productionRows } from '../scripts/moonwell.mjs'
import { GLPaint } from './glPaint.js'
import { Wildlands, crowdSizes } from './wildlands.js'
import { enableProgress } from './progression.js'
import { loadExpedition, saveExpedition } from './expeditionSave.js'
import { phoneFrame, standardFrame } from './viewport.js'
import library from '../art/moonwell/library.json' with { type: 'json' }
import clips from '../art/moonwell/runtime.json' with { type: 'json' }

test('animation holds, segments and one-shots are functions of elapsed time', () => {
  const key = 'mobs/strips/M01-briar-guard-action'
  assert.equal(frameAt(key, -0.25), 0)
  assert.equal(frameAt(key, 0.119), 0)
  assert.equal(frameAt(key, 0.12), 1)
  assert.equal(frameAt(key, 0.48, true, 'travel'), 0)
  assert.equal(frameAt(key, 0.089, false, 'attack'), 4)
  assert.equal(frameAt(key, 0.09, false, 'attack'), 5)
  assert.equal(frameAt(key, 99, false, 'attack'), 7)
  assert.equal(frameAt('heroes/Orin/Idle-S', 1.2), 0)
  assert.equal(frameAt('missing', 3), 0)
  assert.equal(getArt('missing'), null)
  assert.equal(artStats().pending, 0)
})

test('production packs match the source PNGs and exclude rehearsal and reference art', () => {
  const report = prepareMoonwell()
  assert.deepEqual(prepareMoonwell(), report)
  assert.equal(Object.keys(clips).length, 1100)
  assert.equal(
    Object.values(report.counts).reduce((a, b) => a + b),
    library.items.length + Object.keys(motionClips).filter((k) => !clips[k]).length,
  )
  const packs = new Map()
  const read = (name) => readFileSync(new URL('../public/moonwell/' + name, import.meta.url))
  for (const row of productionRows()) {
    if (!['sprite', 'particle'].includes(row.kind)) continue
    const key = row.path.slice(6, -4)
    const use = selection(key)
    if (use === 'reference' || use === 'rehearsal') continue
    const { n, w, h } = clipMeta(key)
    assert.deepEqual([n, w, h], [row.n, row.w, row.h], key)
    const file = row.motion ? 'motion/' + key + '.png' : 'moonwell/' + row.path
    const source = readFileSync(new URL('../art/' + file, import.meta.url))
    if (use === 'interface') {
      assert.ok(read(key + '.png').equals(source), key)
      continue
    }
    const group = packFor(key)
    if (!packs.has(group)) {
      const bytes = read(group + '.pack')
      const end = 4 + bytes.readUInt32LE()
      packs.set(group, { index: JSON.parse(bytes.subarray(4, end)), data: bytes.subarray(end) })
    }
    const { index, data } = packs.get(group)
    const [pos, size, grid] = index[key]
    const expected = row.motion ? motionGrid(source, row) : { png: source }
    assert.deepEqual(grid, expected.grid, key)
    assert.ok(data.subarray(pos, pos + size).equals(expected.png), key)
    if (grid) {
      assert.ok(expected.png.readUInt32BE(16) <= 2048)
      assert.ok(expected.png.readUInt32BE(20) <= 2048)
    }
    delete index[key]
  }
  for (const { index } of packs.values()) assert.deepEqual(Object.keys(index), [])
  assert.equal(report.packs, packs.size)
  assert.equal(selection('mobs/strips/M04-crownroot-hart-action'), 'rehearsal')
  assert.equal(selection('hazards/strips/H08-last'), 'rehearsal')
  assert.equal(selection('heroes/Orin/Idle-S'), 'reference')
  assert.equal(selection('loadouts/astrolabe/E'), 'reference')
  assert.equal(selection('world/thornveil/verdant-oath'), 'game')
  assert.equal(selection('bosses/strips/B04-ash-king-05-crown-orbit'), 'rehearsal')
})

test('WebGL uses aligned source pages once, including the final frame of a long strip', () => {
  const draws = [],
    crops = []
  const context = Object.create(GLPaint.prototype)
  Object.assign(context, {
    stripPages: new WeakMap(),
    globalAlpha: 1,
    region(tile) {
      assert.ok(tile.width <= 2048)
      return { x: 0, y: 0, page: 1 }
    },
    rect(...args) {
      crops.push(args.slice(4, 8))
    },
  })
  const img = { width: 2560, height: 128 }
  const old = globalThis.document
  try {
    globalThis.document = {
      createElement: () => ({ getContext: () => ({ drawImage: (_, x) => draws.push(x) }) }),
    }
    for (const i of [15, 16, 19, 15]) context.drawImage(img, 128 * i, 0, 128, 128, 0, 0, 256, 256)
    assert.deepEqual(
      draws.map((x) => x + 0),
      [0, -2048],
    )
    assert.deepEqual(
      crops.map((a) => a[0]),
      [1920, 0, 384, 1920],
    )
    assert.throws(
      () => context.drawImage(img, 1, 0, 128, 128, 0, 0, 256, 256),
      /Invalid strip crop/,
    )
  } finally {
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  }
})

test('Sandbox seeds each target in view and preserves the selection across saves', () => {
  for (const frame of [standardFrame, phoneFrame(390, 844), phoneFrame(844, 390)]) {
    for (const population of crowdSizes) {
      const run = new Wildlands({ seed: 777, population, frame, threat: 'cataclysm' })
      const { x, y, w, h } = run.entryView
      assert.equal(run.enemies.length, population)
      assert.ok(run.enemies.every((e) => e.x >= x && e.x < x + w && e.y >= y && e.y < y + h))
      assert.ok(run.enemies.every((e) => Math.hypot(e.x - run.player.x, e.y - run.player.y) >= 290))
      enableProgress(run, { fork: 1, recall: 1, blast: 3 })
      const data = saveExpedition(run)
      const restored = loadExpedition(data)
      assert.equal(restored.population, population)
      assert.equal(restored.enemies.length, population)
      assert.equal(restored.mods.recall, 1)
      for (const value of [-1, '100', 100000]) {
        assert.throws(() => loadExpedition({ ...data, population: value }), /Invalid expedition/)
      }
      assert.throws(() => loadExpedition({ ...data, legion: true }), /Invalid expedition/)
    }
  }
  const auto = new Wildlands({ seed: 777 })
  assert.equal(auto.enemies.length, 1220)
  assert.ok(!('population' in saveExpedition(auto)))
  assert.equal(new Wildlands({ legion: true, population: 100, resuming: true }).population, 0)
})

test('lazy atlas loads isolate a damaged pack, deduplicate requests and evict cold poses', async (t) => {
  const { resetArt, prewarm } = await import('./moonwell.js')
  const savedImage = globalThis.Image
  const savedBitmap = globalThis.createImageBitmap
  let closed = 0
  globalThis.Image = class {}
  globalThis.createImageBitmap = async (file) => {
    const info = new DataView(await file.slice(0, 24).arrayBuffer())
    return {
      width: info.getUint32(16),
      height: info.getUint32(20),
      close() {
        closed++
      },
    }
  }
  t.after(() => {
    resetArt()
    if (savedImage === undefined) delete globalThis.Image
    else globalThis.Image = savedImage
    if (savedBitmap === undefined) delete globalThis.createImageBitmap
    else globalThis.createImageBitmap = savedBitmap
  })
  const warnings = t.mock.method(console, 'warn', () => {})
  const requests = t.mock.method(globalThis, 'fetch', async (name) => {
    if (name.endsWith('mobs.pack')) return new Response('bad data')
    return new Response(readFileSync(new URL('../public/' + name, import.meta.url)))
  })
  const settle = async () => {
    for (let i = 0; i < 100 && artStats().pending; i++)
      await new Promise((done) => setImmediate(done))
    assert.equal(artStats().pending, 0)
  }
  const key = 'bosses/strips/B01-oathbreaker-01-arrival'
  const {
    w: width,
    h: height,
    origin: [ax, ay],
  } = clipMeta(key)
  const bad = 'mobs/strips/M01-briar-guard-action'
  prewarm([key, key, bad, bad])
  await settle()
  assert.equal(requests.mock.callCount(), 2)
  assert.equal(warnings.mock.callCount(), 1)
  assert.deepEqual(artStats().failed, [bad])
  assert.equal(getArt(bad), null)
  const bitmap = getArt(key)
  const source = PNG.sync.read(
    readFileSync(new URL('../art/motion/' + key + '.png', import.meta.url)),
  )
  const pack = readFileSync(new URL('../public/moonwell/bosses.pack', import.meta.url))
  const end = 4 + pack.readUInt32LE()
  const [pos, size] = JSON.parse(pack.subarray(4, end))[key]
  const grid = PNG.sync.read(pack.subarray(end + pos, end + pos + size))
  assert.deepEqual([bitmap.width, bitmap.height], [grid.width, grid.height])
  assert.ok(bitmap.width * bitmap.height < source.width * source.height)
  // Reconstruct every visible pixel from the actual runtime draw calls.
  const mask = {}
  let scales = 0
  for (let i = 0; i < clipMeta(key).n; i++) {
    const ctx = {
      scale(x, y) {
        assert.deepEqual([x, y], [-1, 1])
        scales++
      },
      drawImage(image, sx, sy, w, h, dx, dy, dw, dh) {
        assert.equal(image, mask)
        assert.deepEqual([dw, dh], [w * 2, h * 2])
        const restored = new PNG({ width, height, fill: true })
        PNG.bitblt(
          grid,
          restored,
          sx,
          sy,
          w,
          h,
          (dx + 100) / 2 + width * ax,
          (dy - 70) / 2 + height * ay,
        )
        const original = new PNG({ width, height })
        PNG.bitblt(source, original, i * width, 0, width, height, 0, 0)
        assert.ok(restored.data.equals(original.data), 'frame ' + i)
      },
    }
    assert.ok(
      drawClip(ctx, key, i, 100, 70, 2, true, (img) => {
        assert.equal(img, bitmap)
        return mask
      }),
    )
  }
  assert.equal(scales, clipMeta(key).n * 2)
  prewarm(
    Object.keys(motionClips).filter(
      (key) => selection(key) === 'game' && ['bosses', 'effects'].includes(packFor(key)),
    ),
  )
  await settle()
  assert.ok(artStats().evictions > 0)
  assert.equal(closed, artStats().evictions)
  assert.ok(artStats().bytes <= artStats().budget)
  assert.equal(requests.mock.callCount(), 3)
  const loaded = artStats().ready + artStats().evictions
  resetArt()
  assert.equal(closed, loaded)
  assert.equal(artStats().bytes, 0)
  assert.deepEqual(artStats().failed, [])
})
