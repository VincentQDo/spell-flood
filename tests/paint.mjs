// Deterministic comparison of Canvas draw work for the four Chaos presets.
// Start Vite on port 5173. Optionally set COMPARE_SRC to an older src/ directory.
// The rendering context is real, and counters cover the main Canvas pass only.
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
const origin = process.env.BENCH_URL || 'http://localhost:5173'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
try {
  for (const other of process.env.COMPARE_SRC ? [true, false] : [false]) {
    const page = await browser.newPage()
    await page.route('**/paint-count', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<div id="world"></div>' }),
    )
    if (other) {
      const header = (await (await page.request.get(origin + '/src/engine.js')).text()).split(
        '\n',
      )[0]
      await page.route('**/previous/*.js', async (r) => {
        const filename = new URL(r.request().url()).pathname.split('/').pop()
        const source = await readFile(join(process.env.COMPARE_SRC, filename), 'utf8')
        await r.fulfill({
          contentType: 'text/javascript',
          body: source.replace("import Phaser from 'phaser'", header),
        })
      })
    }
    await page.goto(origin + '/paint-count')
    const stats = await page.evaluate(
      async (root) => {
        const { startEngine } = await import(root + '/engine.js')
        const { Wildlands } = await import(root + '/wildlands.js')
        const { enableProgress } = await import(root + '/progression.js')
        const { generator } = await import(root + '/sim.js')
        let run
        const dt = 1 / 60
        const scene = await new Promise((resolve, reject) =>
          startEngine({
            settings: { numbers: true, target: true, reduced: false },
            asset: (f) => '/' + f,
            error: reject,
            ready: resolve,
            tick() {
              if (!run) return false
              const a = run.time * 1.45
              run.step(dt, { x: Math.cos(a), y: Math.sin(a), dash: true })
              for (const e of run.events) scene.handle(e)
              run.events.length = 0
              return true
            },
          }),
        )
        scene.game.loop.sleep()
        const ctx = scene.game.canvas.getContext('2d')
        let draws = 0
        for (const method of [
          'fill',
          'stroke',
          'fillRect',
          'strokeRect',
          'fillText',
          'strokeText',
          'drawImage',
        ]) {
          const paint = ctx[method].bind(ctx)
          ctx[method] = (...args) => {
            draws++
            return paint(...args)
          }
        }
        const results = []
        for (const pair of [
          ['fork', 'chain'],
          ['orbit', 'blast'],
          ['frost', 'vortex'],
          ['fork', 'orbit'],
        ]) {
          Math.random = generator(2285)
          run = new Wildlands({ pair, seed: 777, immortal: true, threat: 'training' })
          enableProgress(run)
          scene.start(run)
          let peak = 0
          for (let i = 0; i < 420; i++) {
            if (i === 60) draws = 0
            if (i === 75) run.fireNova()
            scene.update(0, 1000 / 60)
            const prior = draws
            scene.paint(ctx)
            if (i >= 60) peak = Math.max(peak, draws - prior)
          }
          results.push({ pair: pair.join(' + '), kills: run.kills, draws, peak })
        }
        return results
      },
      other ? '/previous' : '/src',
    )
    console.log(other ? 'Comparison version' : 'Current version')
    console.table(stats)
    await page.close()
  }
} finally {
  await browser.close()
}
