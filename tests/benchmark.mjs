// Start the Vite server in another terminal, then run node tests/benchmark.mjs.
// The routed document isolates the full Campaign map from menus, HUD and audio.
// The historical 1.1 result table tested the old fixed arena. This version uses
// an opening build and a stacked build. Use --smoke for a short verification.
import { chromium } from 'playwright'
import os from 'node:os'

const origin = process.env.BENCH_URL || 'http://localhost:5173'
const smoke = process.argv.includes('--smoke')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.on('pageerror', (err) => console.error(err))
  await page.route('**/benchmark', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>
      @font-face{font-family:"Jersey 10";src:url("/node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2")}
      body{margin:0;overflow:hidden}
    </style><div id="world"></div>`,
    }),
  )
  await page.goto(origin + '/benchmark')
  await page.evaluate(async () => {
    const { Campaign } = await import('/src/campaign.js')
    const { setModifiers } = await import('/src/progression.js')
    const { startEngine } = await import('/src/engine.js')
    await document.fonts.load('23px "Jersey 10"')
    let update
    const arena = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Arena boot timed out')), 30000)
      startEngine({
        ready(scene) {
          clearTimeout(timer)
          resolve(scene)
        },
        error(asset) {
          reject(Error('Failed to load ' + asset))
        },
        asset: (file) => '/' + file,
        settings: { numbers: true, reduced: false, graphics: 'full' },
        tick: (dt) => update?.(dt),
      })
    })
    const canvas = arena.game.canvas
    if (canvas.width !== 1280 || canvas.height !== 720 || !canvas.getContext('2d')) {
      throw Error('Expected a 1280 × 720 canvas renderer')
    }

    window.measure = (count, stacked, smoke) =>
      new Promise((resolve, reject) => {
        const run = new Campaign(777, 'normal')
        if (stacked) {
          setModifiers(run, { fork: 3, recall: 1, pierce: 1, blast: 2, mirror: 1, echo: 1, haste: 5 })
        }
        // Fixed builds, no draft pauses or XP drops during the sample.
        run.onDefeat = undefined
        run.schedule = []
        run.player.hp = run.player.maxHp = 100
        run.player.haste = 6
        let index = 0
        function fill() {
          while (run.enemies.length < count) {
            const i = index++,
              angle = 2.39996323 * i
            const radius = i < count ? 0.4 + (i % 7) / 12 : 1
            const type = ['wisp', 'brute', 'archer', 'wisp', 'bat', 'mage', 'archer', 'wisp'][i % 8]
            run.spawn(
              type,
              run.player.x + Math.cos(angle) * 690 * radius,
              run.player.y + Math.sin(angle) * 350 * radius,
            )
          }
        }
        fill()
        arena.start(run)
        const samples = []
        const fixed = 1 / 60,
          warmup = smoke ? 0.2 : 2,
          seconds = smoke ? 2 : 8
        let previous,
          remainder = 0,
          peak = 0,
          friendly = 0,
          dashes = 0,
          casts = 0
        let dashPeak = 0
        update = (dt) => {
          remainder += dt
          while (remainder >= fixed) {
            const a = run.time * 1.45
            run.step(fixed, { x: Math.cos(a), y: Math.sin(a), dash: true })
            fill()
            if (run.player.haste < 0.05) run.player.haste = 6
            if (run.time >= warmup) {
              peak = Math.max(peak, run.shots.length)
              if (run.player.dash > 0) dashPeak = Math.max(dashPeak, run.shots.length)
              let active = 0
              for (const shot of run.shots) if (!shot.hostile) active++
              friendly = Math.max(friendly, active)
            }
            for (const event of run.events) {
              arena.handle(event)
              if (run.time < warmup) continue
              if (event.type === 'dash') dashes++
              if (event.type === 'cast') casts++
            }
            run.events.length = 0
            remainder -= fixed
          }
          return true
        }
        const timer = setTimeout(() => reject(Error('No completed run within 45s')), 45000)
        function renderComplete() {
          if (run.time < warmup) return
          const now = performance.now()
          if (previous !== undefined) samples.push(now - previous)
          previous = now
          if (run.time < warmup + seconds) return
          clearTimeout(timer)
          arena.game.events.off('postrender', renderComplete)
          arena.clear()
          update = undefined
          if (!dashes || !casts || !samples.length || run.status !== 'playing') {
            reject(Error('Incomplete stress run'))
            return
          }
          samples.sort((a, b) => a - b)
          const frames = samples.length
          const percentile = (f) => +samples[Math.ceil(frames * f) - 1].toFixed(2)
          const avgFps = +((frames * 1000) / samples.reduce((a, b) => a + b, 0)).toFixed(1)
          resolve({
            count,
            build: stacked ? 'Stacked' : 'Starter',
            frames,
            peak,
            friendly,
            casts,
            dashes,
            dashPeak,
            medianMs: percentile(0.5),
            p95Ms: percentile(0.95),
            avgFps,
            over25ms: samples.filter((ms) => ms > 25).length,
          })
        }
        arena.game.events.on('postrender', renderComplete)
      })
  })
  console.log(os.cpus()[0].model, os.platform(), os.arch(), 'Chromium', browser.version())
  const results = []
  for (const count of smoke ? [64] : [24, 64, 128]) {
    for (const stacked of [false, true]) {
      const row = await page.evaluate((args) => window.measure(...args), [count, stacked, smoke])
      results.push(row)
      console.log(row)
    }
  }
  console.table(results)
} finally {
  await browser.close()
}
