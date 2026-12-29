// Run with node tests/spatial.mjs. The clock covers fixed-step simulation
// only. Assets, rendering, the UI and the synthetic load generator are excluded.
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage()
  // Serve the dependency-free simulation modules from this checkout.
  await page.route('**/*', async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1)
    if (!name) return route.fulfill({ contentType: 'text/html', body: '<body>World benchmark</body>' })
    if (!/^\w+\.js$/.test(name)) return route.abort()
    const source = await readFile(new URL('../src/' + name, import.meta.url))
    await route.fulfill({ contentType: 'text/javascript', body: source })
  })
  await page.goto('http://localhost/')
  const stats = await page.evaluate(async () => {
    const { Run, generator } = await import('/sim.js')
    const { Wildlands } = await import('/wildlands.js')
    const results = []
    const warmup = 60
    const frames = 600
    const ticks = warmup + frames
    for (const pair of [null, ['ricochet', 'ember'], ['prism', 'orbit'], ['fork', 'chain']]) {
      const rng = generator(1931)
      const run = pair
        ? new Wildlands({ immortal: true, threat: 'cataclysm', pair })
        : new Run()
      if (!pair) {
        run.world = { width: 8192, height: 6144 }
        run.duration = run.cast = Infinity
        run.schedule = []
        run.hurt = () => {}
        Object.assign(run.player, { x: 4096, y: 3072 })
      }
      const samples = []
      let enemies = 0, shots = 0, checks = 0, peak = 0
      for (let i = 0; i < ticks; i++) {
        // Refill before each synthetic step, leaving ordinary hits, kills,
        // pursuit, separation and projectile expiration active.
        if (!pair) {
          while (run.enemies.length < 1400) {
            const e = run.spawn(
              rng() < 0.7 ? 'wisp' : 'bat',
              run.player.x + (rng() - 0.5) * 2600,
              run.player.y + (rng() - 0.5) * 1600,
            )
            e.hp = e.maxHp = 170
          }
          while (run.shots.length < 225) {
            run.projectile('pierce', run.player.x, run.player.y, rng() * Math.PI * 2, [])
          }
        }
        const input = { x: Math.cos(i * 0.006), y: Math.sin(i * 0.006), dash: i % 79 === 0 }
        const start = performance.now()
        if (pair) {
          if (!run.skill) run.useSkill()
          if (!run.nova) run.fireNova()
        }
        run.step(1 / 60, input)
        const elapsed = performance.now() - start
        run.events.length = 0
        if (i < warmup) continue
        samples.push(elapsed)
        enemies += run.enemies.length
        shots += run.shots.length
        checks += run.grid.checks
        peak = Math.max(peak, run.shots.length)
      }
      if (run.status !== 'playing' || !Number.isFinite(run.player.x + run.player.y)) {
        throw Error('Simulation did not finish the full measurement window')
      }
      samples.sort((a, b) => a - b)
      const ms = (value) => Number(value.toFixed(2))
      results.push({
        scenario: pair ? pair.join(' → ') : '1400 mobs + 225 shots',
        'mean mobs': Math.round(enemies / frames),
        'mean shots': Math.round(shots / frames),
        'peak shots': peak,
        'mean separation checks': Math.round(checks / frames),
        'median ms': ms(samples[Math.floor(frames / 2)]),
        'p95 ms': ms(samples[Math.ceil(frames * 0.95) - 1]),
        'mean ms': ms(samples.reduce((a, b) => a + b, 0) / frames),
      })
    }
    return results
  })
  console.log('Chromium', browser.version(), '· 60 warmup ticks, 600 measured ticks per scenario · simulation only')
  console.table(stats)
} finally {
  await browser.close()
}
