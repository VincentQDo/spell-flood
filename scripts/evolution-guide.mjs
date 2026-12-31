// From the project root, run node scripts/evolution-guide.mjs.
// Render the real camera, Orin rig, bolts and danger passes at 320 × 568.
// Every image is authoring material. Nothing in this directory ships.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { evolutionIds } from '../src/evolutionCatalog.js'

const directory = 'art/legacy/evolutions'
await mkdir(directory, { recursive: true })
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/sheet', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta name="viewport" content="width=device-width"><body data-screen="play"><div id="world"></div>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'sheet')
  await page.evaluate(async () => {
    await import('/src/style.css')
    const { Wildlands } = await import('/src/wildlands.js')
    const { startEngine } = await import('/src/engine.js')
    const { equip } = await import('/src/armory.js')
    const { enableProgress } = await import('/src/progression.js')
    const { setSandboxMythics } = await import('/src/rewards.js')
    const { castWeapon } = await import('/src/spellcraft.js')
    const { tickElements } = await import('/src/elements.js')
    const { EVOLUTIONS } = await import('/src/evolutionCatalog.js')
    const settings = { graphics: 'full', numbers: false, reduced: false }
    const arena = await new Promise((ready, reject) =>
      startEngine({
        ready,
        error: (key) => reject(Error(key)),
        asset: (file) => '/' + file,
        settings,
        tick: () => true,
      }),
    )
    arena.game.loop.sleep()
    await document.fonts.load('30px "Jersey 10"')
    await document.fonts.load('12px "Silkscreen"')
    function scene(id, dense, calm) {
      let seed = 211
      Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
      const run = new Wildlands({ resuming: true, population: 200, immortal: true, seed })
      settings.reduced = calm
      enableProgress(
        run,
        dense
          ? { fork: 5, chain: 4, echo: 1, recall: 1, blast: 2, velocity: 1 }
          : { fork: 1, velocity: 1 },
      )
      equip(run, { evolution: id })
      if (dense) {
        setSandboxMythics(run, ['gate', 'comet', 'crown'])
        run.looks = { golden: true, bronze: true }
      }
      run.weaponCasts = dense ? 19 : 3
      const { x, y } = run.player
      const add = (dx, dy, type = 'archer') => {
        const e = run.spawn(type, x + dx, y + dy)
        e.hp = e.maxHp = 500000
        e.homeland = 1
        return e
      }
      const target = add(150, -112)
      add(250, -16, 'bat')
      add(202, 91, 'brute')
      add(96, -224, 'wisp')
      add(-30, -220, 'archer')
      if (dense) {
        for (let i = 0; i < 193; i++) {
          const a = i * 2.39996,
            u = Math.sqrt((i + 6) / 199)
          add(
            440 * u * Math.cos(a),
            807 * u * Math.sin(a),
            ['bat', 'brute', 'wisp', 'archer', 'wisp'][i % 5],
          )
        }
        for (const [dx, dy, kind, type] of [
          [-402, -154, 'arrow', 'archer'],
          [380, 68, 'charge', 'brute'],
        ]) {
          const e = add(dx, dy, type)
          e.state = 'aim'
          e.windup = 1
          e.timer = 0.21
          e.aim = [
            {
              kind,
              x: e.x,
              y: e.y,
              tx: x - dx,
              ty: y - dy,
              r: kind === 'charge' ? 27 : 12,
              source: type,
            },
          ]
        }
        run.hazard = { phase: 'live', remaining: 1, x: x - 157, y: y + 94 }
      }
      run.reindex()
      arena.start(run)
      run.events.length = 0
      castWeapon(run, target)
      if (run.weaponCasts !== (dense ? 20 : 4)) throw Error('Missed cast')
      return run
    }
    function pane(id, dense, calm, age) {
      const run = scene(id, dense, calm)
      for (let frame = 0; frame <= age; frame++) {
        const dt = 1 / 60
        run.elapsed = run.time = frame * dt
        if (frame) {
          tickElements(run, dt)
          run.moveShots(dt)
          for (const e of run.enemies) e.flash = Math.max(0, e.flash - dt)
        }
        for (const event of run.events) arena.handle(event)
        run.events.length = 0
        arena.update(0, 1000 * dt)
      }
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 568
      arena.paint(canvas.getContext('2d'))
      return canvas
    }
    window.study = (id) => {
      const path = EVOLUTIONS[id]
      const canvas = document.createElement('canvas')
      canvas.width = 1340
      canvas.height = 920
      const c = canvas.getContext('2d')
      c.fillStyle = '#090c24'
      c.fillRect(0, 0, canvas.width, canvas.height)
      c.fillStyle = path.color
      c.font = '44px "Jersey 10"'
      c.fillText(path.name, 20, 48)
      c.font = '25px "Jersey 10"'
      c.fillStyle = '#dddfea'
      c.fillText(path.desc, 313, 44)
      c.fillStyle = '#8797de'
      c.font = '15px Silkscreen'
      c.fillText('SPELL FLOOD     2.11', 1090, 42)
      for (const [index, label] of [
        'Original star',
        'Release · 17 ms',
        'Contact · 117 ms',
        'Fade · 317 ms',
      ].entries()) {
        c.fillStyle = '#fddea4'
        c.fillText(label, 20 + index * 328, 82)
      }
      for (const [row, label] of [
        'Moonwell Rod   /   Cast 4',
        '200 foes   /   Cast 20   /   Mythics + Echo + Recall + Chain   /   Arrow, charge and Corruption',
        'Reduced motion   /   Same cast, same hazards',
      ].entries()) {
        const y = 113 + row * 266
        c.fillStyle = path.color
        c.fillText(label, 20, y)
        for (const [i, frame] of [6, 0, 6, 18].entries()) {
          const src = pane(i === 0 ? null : id, row > 0, row === 2, frame)
          c.drawImage(src, 0, 136, 320, 226, 20 + i * 328, y + 11, 320, 226)
        }
      }
      return canvas.toDataURL('image/png').split(',')[1]
    }
  })
  for (const id of evolutionIds) {
    const png = await page.evaluate((id) => window.study(id), id)
    await writeFile(directory + '/' + id + '.png', Buffer.from(png, 'base64'))
    console.log(id)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
