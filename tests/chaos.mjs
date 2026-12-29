// Start Vite with npm run dev -- --host localhost --port 5173 --strictPort.
// Run node tests/chaos.mjs, or CHAOS_SECONDS=16 node tests/chaos.mjs for two Novas per pair.
// Like benchmark.mjs, this measures Phaser rendering and gameplay without HUD, menus or audio.
import { chromium } from 'playwright'
import os from 'node:os'

const origin = process.env.BENCH_URL || 'http://localhost:5173'
const seconds = Number(process.env.CHAOS_SECONDS || 6)
if (!Number.isInteger(seconds) || seconds < 6) throw Error('CHAOS_SECONDS must be an integer >= 6')
const pairs = [
  ['fork', 'chain'],
  ['orbit', 'blast'],
  ['frost', 'vortex'],
  ['fork', 'orbit'],
  ['ricochet', 'ember'],
  ['prism', 'chain'],
  ['prism', 'orbit'],
  ['toxin', 'blast'],
  ['frost', 'ember'],
]
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})

try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  await page.route('**/chaos-benchmark', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>
      @font-face{font-family:"Jersey 10";src:url("/node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2")}
      body{margin:0;overflow:hidden}
      </style><div id="world"></div>`,
    }),
  )
  await page.goto(origin + '/chaos-benchmark')
  await page.evaluate(async () => {
    const { Sandbox } = await import('/src/sandbox.js')
    const { startEngine } = await import('/src/engine.js')
    await document.fonts.load('23px "Jersey 10"')
    let update
    const scene = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Arena boot timed out')), 30000)
      startEngine({
        settings: { numbers: true, target: true, reduced: false },
        asset: (file) => '/' + file,
        ready(arena) {
          clearTimeout(timer)
          resolve(arena)
        },
        error: (file) => reject(Error('Failed to load ' + file)),
        tick: (dt) => update?.(dt),
      })
    })
    const canvas = scene.game.canvas
    if (canvas.width !== 1280 || canvas.height !== 720 || !canvas.getContext('2d'))
      throw Error('Expected a 1280 × 720 canvas renderer')

    window.measure = ({ pair, seconds }) =>
      new Promise((resolve, reject) => {
        // Keep the real horde director, natural haste drops and eight-second Nova cooldown.
        const run = new Sandbox({ pair, seed: 777, immortal: true, threat: 'onslaught' })
        if (run.power !== 'chaos' || run.arena !== 'horde' || !run.immortal)
          throw Error('Sandbox defaults changed. Recheck measurement conditions.')
        scene.start(run)
        const fixed = 1 / 60
        const warmup = 60
        const end = warmup + seconds * 60
        const samples = []
        const peak = { enemies: 0, shots: 0, friendly: 0, spells: 0, effects: 0 }
        const total = { casts: 0, dashes: 0, novas: 0, kills: 0, bosses: 0 }
        let previous,
          remainder = 0,
          ticks = 0
        update = (dt) => {
          remainder += dt
          while (remainder >= fixed && ticks < end) {
            if (ticks >= warmup + 15 && run.nova === 0) run.fireNova()
            const a = run.time * 1.45
            run.step(fixed, { x: Math.cos(a), y: Math.sin(a), dash: true })
            ticks++
            remainder -= fixed
            if (ticks > warmup) {
              peak.enemies = Math.max(peak.enemies, run.enemies.length)
              peak.shots = Math.max(peak.shots, run.shots.length)
              let friendly = 0
              for (const shot of run.shots) if (!shot.hostile) friendly++
              peak.friendly = Math.max(peak.friendly, friendly)
            }
            // Start the wall clock at a frame boundary, with exactly six measured seconds.
            if (ticks === warmup) {
              remainder = 0
              break
            }
          }
          for (const event of run.events) {
            scene.handle(event)
            if (ticks <= warmup) continue
            if (event.type === 'cast') total.casts++
            if (event.type === 'dash') total.dashes++
            if (event.type === 'nova') total.novas++
            if (event.type === 'death') total.kills++
            if (event.type === 'boss') total.bosses++
          }
          run.events.length = 0
          return true
        }
        const timer = setTimeout(() => reject(Error('Timed out on ' + pair)), (seconds + 20) * 2000)
        function rendered() {
          if (ticks < warmup) return
          const now = performance.now()
          if (previous !== undefined) {
            samples.push(now - previous)
            peak.spells = Math.max(peak.spells, scene.spells.length)
            peak.effects = Math.max(peak.effects, scene.fx.length)
          }
          previous = now
          if (ticks < end) return
          clearTimeout(timer)
          scene.game.events.off('postrender', rendered)
          scene.clear()
          update = undefined
          if (
            !samples.length ||
            !total.casts ||
            !total.dashes ||
            !total.novas ||
            !total.bosses ||
            !peak.spells ||
            run.status !== 'playing'
          ) {
            reject(Error('Incomplete sandbox measurement for ' + pair))
            return
          }
          samples.sort((a, b) => a - b)
          const frames = samples.length
          const ms = samples.reduce((sum, v) => sum + v, 0)
          const percentile = (q) => +samples[Math.ceil(q * frames) - 1].toFixed(2)
          resolve({
            pair: pair.join(' → '),
            frames,
            ...peak,
            ...total,
            medianMs: percentile(0.5),
            p95Ms: percentile(0.95),
            avgFps: +((frames * 1000) / ms).toFixed(1),
            over25ms: samples.filter((v) => v > 25).length,
          })
        }
        scene.game.events.on('postrender', rendered)
      })
  })

  console.log(os.cpus()[0].model, os.platform(), os.arch(), 'Chromium', browser.version())
  console.log(
    '1280 × 720, software Canvas, standard VFX and numbers, seed 777, invincible Chaos horde on Onslaught',
  )
  console.log('1 s warm-up +', seconds, 's per build. Enemy, shot, spell and effect columns are peaks.')
  const rows = []
  for (const pair of pairs) {
    rows.push(await page.evaluate((args) => window.measure(args), { pair, seconds }))
    if (errors.length) throw errors[0]
  }
  console.table(rows)
} finally {
  await browser.close()
}
