// Replays the same Sandbox combat fixture against this checkout or a sibling
// checkout. Vite serves the real game modules in an isolated tab. No save writes.
// ENDLESS=1 stages wave 40 with the heavy Rod, six looks, two bosses and Blight.
// Add PRESET=9 for the synthetic all-34-max test.
// Use at least four measured seconds for both the warning and the boss response.
// GRAPHICS=auto|full|fast|gpu PHONE=1 COUNTS=100,200,500 SECONDS=8 HEADED=1
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const {
  GRAPHICS = 'auto',
  PHONE,
  COUNTS = '100,200,500',
  SECONDS = 6,
  HEADED,
  SOFTWARE,
  TRACE,
  CHURN,
  PROFILE,
  ENDLESS,
  EVOLUTION,
  PRESET = '8',
  STRICT_FPS,
} = process.env
const root = resolve(process.argv[2] || '.')
const server = await createServer({
  root,
  logLevel: 'error',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: Number(process.env.PERF_PORT || 0), watch: null, hmr: false },
})
await server.listen()
const browser = await chromium.launch({
  headless: !HEADED,
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: SOFTWARE ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [],
})
try {
  const page = await browser.newPage(
    PHONE
      ? {
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2,
        }
      : { viewport: { width: 1920, height: 1080 } },
  )
  const errors = []
  page.on('console', (msg) => {
    if (/fallback art|WebGL drawing failed/.test(msg.text())) errors.push(msg.text())
  })
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.route('**/motion-test', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;overflow:hidden}#world canvas{image-rendering:pixelated;width:100vw!important;height:100dvh!important;display:block}#world canvas[hidden]{display:none!important}</style><body data-screen="play"><div id="world"></div>',
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'motion-test')
  const cdp = PROFILE ? await page.context().newCDPSession(page) : null
  await cdp?.send('Profiler.enable')
  await page.evaluate(
    async ({ graphics, churn, stats, preset, evolution, endless }) => {
      const art = stats ? await import('/src/moonwell.js') : null
      const { Wildlands } = await import('/src/wildlands.js')
      const { startEngine } = await import('/src/engine.js')
      const { enableProgress, setModifiers, chooseEvolution } = await import('/src/progression.js')
      const { Campaign } = endless ? await import('/src/campaign.js') : {}
      const { inView } = endless ? await import('/src/worldArt.js') : {}
      const { maxRanks } = await import('/src/modifiers.js')
      const { presets } = await import('/src/workshop.js')
      const { equip, rod } = await import('/src/armory.js')
      const { setSandboxMythics } = await import('/src/rewards.js')
      const { HeroMotion } = await import('/src/motion.js')
      const { CombatLog } = await import('/src/report.js')
      const motion = new HeroMotion()
      let step
      const arena = await new Promise((resolve, reject) => {
        setTimeout(() => reject(Error('No arena after 30s')), 30000)
        startEngine({
          ready: resolve,
          error: (key) => reject(Error(key)),
          asset: (file) => '/' + file,
          settings: { graphics, numbers: true, reduced: false },
          motion,
          tick: (dt) => step?.(dt),
        })
      })
      function stageEndless(ranks) {
        const run = new Campaign(777)
        run.wave = 39
        run.startWave()
        if (run.route !== 'blight' || run.leaders.length !== 2) throw Error('Unexpected landmark')
        run.level = 10
        run.evolutionPending = true
        if (!chooseEvolution(run, evolution)) throw Error('Invalid evolution ' + evolution)
        run.rewards.relics = ['comet', 'gate', 'crown']
        run.rewards.ranks = { comet: 1, gate: 1, crown: 1 }
        run.rewards.continued = true
        setModifiers(run, ranks)
        // Begin between volleys so a Frost build cannot interrupt the first warning.
        run.cast = 0.9
        // Stage the pack after the second kill gate. Keep real boss AI,
        // telegraphs and enemy interactions but suspend reinforcements.
        run.spawnIndex = run.schedule.length
        run.directCampaign = () => {}
        run.bossSpawns = run.leaders.length
        run.player.hp = run.player.maxHp = 1e6
        run.hazardReady = 0.6
        return run
      }
      window.sample = (count, seconds) =>
        new Promise((resolve, reject) => {
          const heavy = preset === 'heavy' || (endless && preset !== '9')
          const ranks = heavy
            ? { fork: 5, recall: 1, pierce: 1, blast: 3, chain: 3, echo: 1 }
            : (presets[preset]?.mods ?? maxRanks)
          const run = endless
            ? stageEndless(ranks)
            : new Wildlands({
                resuming: true,
                // Use the requested preset's renderer selection. The fixture
                // replaces spawning below, including the automatic director.
                population: count,
                immortal: true,
                threat: 'cataclysm',
                power: 'chaos',
                seed: 777,
              })
          run.log = new CombatLog()
          if (!endless) enableProgress(run, ranks)
          equip(run, { ...rod, evolution })
          if (evolution) {
            if (run.evolution !== evolution) throw Error('Invalid evolution ' + evolution)
            run.looks = {
              bronze: true,
              celestial: true,
              prismatic: true,
              golden: true,
              crown: true,
              eclipse: true,
            }
            run.ascended = true
          }
          if (!endless && heavy) setSandboxMythics(run, ['comet', 'gate', 'crown'])
          // The live director continually varies the population. Replace only spawning
          // to maintain comparable screen loads. Retain the live movement, collisions,
          // full damage, reactions, shots, FX, camera and rendering paths.
          if (!endless) run.direct = () => {}
          const roster = [
            'wisp',
            'bat',
            'wisp',
            'brute',
            'bat',
            'wisp',
            'archer',
            'bat',
            'wisp',
            'bat',
            'wisp',
            'mage',
          ]
          let i = 0,
            timer,
            last,
            start,
            highShots = 0,
            launches = 0,
            totalShots = 0,
            hostile = 0,
            effects = 0,
            alive = 0
          const intervals = [],
            visible = [],
            cpu = [],
            sim = []
          let tickStart,
            simEnd,
            budget = 0,
            index = 0
          let bosses,
            warningFrames = 0,
            poolFrames = 0,
            bossPairFrames = 0,
            attackFrames = 0
          function refill() {
            const v = run.view
            while (run.enemies.length < count) {
              const angle = ++i * 2.39996323
              const r = 0.5 + (i % 7) * 0.045
              const type = roster[i % roster.length]
              const x = v.x + v.w * (0.5 + r * 0.49 * Math.cos(angle))
              const y = v.y + v.h * (0.5 + r * 0.49 * Math.sin(angle))
              if (endless) run.spawn(type, x, y)
              else run.deploy(type, x, y, false, true)
              // Separate the sustained drawing workload from the adversarial
              // death-and-immediate-respawn workload. Neither changes game code.
              if (!churn) {
                const enemy = run.enemies.at(-1)
                enemy.hp = enemy.maxHp = 500000
              }
            }
          }
          arena.start(run)
          if (endless) {
            const { x, y } = run.player
            bosses = run.leaders.map(({ type }, i) =>
              run.spawn(type, x + (i ? 155 : -155), y - 110),
            )
            const caster = run.spawn('summoner', x, y + 235)
            // Hold the actors through the whole sample. Give Blight one
            // opening to warn before the leaders begin alternating attacks.
            for (const enemy of [...bosses, caster]) {
              enemy.hp = enemy.maxHp = 1e9
              enemy.attackCD = 2.5
            }
          }
          refill()
          step = (dt) => {
            tickStart = performance.now()
            motion.advance(run.player, dt, (fixed) => {
              if (!endless && index % 510 === 94) run.fireNova()
              if (index % 620 === 160) run.useSkill()
              run.step(fixed, {
                x: Math.cos(run.time * 2.1) * 0.56,
                y: Math.sin(run.time * 2.1) * 0.56,
                dash: index % 240 === 234,
              })
              index++
              refill()
              return true
            })
            for (const event of run.events) {
              arena.handle(event)
              if (event.type === 'cast') launches++
            }
            run.events.length = 0
            simEnd = performance.now()
            return true
          }
          const end = () => {
            if (run.time < 1.3) return
            const now = performance.now()
            start ??= now
            if (last !== undefined) {
              intervals.push(now - last)
              cpu.push(now - tickStart)
              sim.push(simEnd - tickStart)
              visible.push(run.visible)
              if (endless) {
                const field = run.hazard
                if (field && inView(run.view, field.x, field.y)) {
                  if (field.phase === 'warning') warningFrames++
                  else poolFrames++
                }
                if (bosses.every((e) => e.hp > 0 && inView(run.view, e.x, e.y))) bossPairFrames++
                if (
                  bosses.some(
                    (e) => e.state === 'aim' || e.state === 'charge' || e.pattern === 'sweep',
                  )
                )
                  attackFrames++
              }
              if (now - last < 18.5 && run.visible >= count * 0.95) budget++
              highShots = Math.max(highShots, run.shots.length)
              totalShots += run.shots.length
              for (const shot of run.shots) if (shot.hostile) hostile++
              effects += arena.fx.length + arena.spells.length + arena.elementFx.length
              alive += run.enemies.length
            }
            last = now
            // A saturated browser may need more wall time to reach the first
            // boss action. Report the actual elapsed time and frame rate.
            if (now - start < seconds * 1000 || (endless && run.time < 4.8)) return
            clearTimeout(timer)
            arena.game.events.off('postrender', end)
            const n = intervals.length
            const round = (value) => +value.toFixed(2)
            intervals.sort((a, b) => a - b)
            cpu.sort((a, b) => a - b)
            sim.sort((a, b) => a - b)
            const q = (a, p) => round(a[Math.floor(p * n)])
            const canvas = arena.outputCanvas
            const result = {
              count,
              build: endless
                ? (heavy ? 'Rod' : 'All ranks') + ', three Mythics and six looks'
                : heavy
                  ? 'Rod + three Mythics'
                  : (presets[preset]?.name ?? 'All 34 max'),
              ...(endless && {
                wave: run.wave,
                seconds: round((now - start) / 1000),
                route: run.route,
                bosses: bosses.map((e) => e.type),
                bossPairFrames,
                attackFrames,
                warningFrames,
                poolFrames,
              }),
              workload: churn ? 'churn' : 'sustained',
              art: art?.artStats(),
              renderer: canvas.dataset.renderer,
              gpu: arena.gpuActive ? (arena.gpuHardware ? 'hardware' : 'software') : null,
              zoom: run.view.zoom,
              dpr: devicePixelRatio,
              viewport: [innerWidth, innerHeight],
              surface: [canvas.width, canvas.height],
              frames: n,
              fps: round((1000 * n) / (now - start)),
              p50: q(intervals, 0.5),
              p95: q(intervals, 0.95),
              p99: q(intervals, 0.99),
              worst: q(intervals, 0.999999),
              misses: intervals.filter((t) => t > 18.5).length,
              avgAlive: round(alive / n),
              avgFriendly: round((totalShots - hostile) / n),
              avgHostile: round(hostile / n),
              avgEffects: round(effects / n),
              steps: index,
              backlogMs: round(1000 * motion.elapsed),
              over33: intervals.filter((t) => t > 33.34).length,
              simulationP95: q(sim, 0.95),
              gameWorkP50: q(cpu, 0.5),
              gameWorkP95: q(cpu, 0.95),
              within18msAnd95pct: round((budget * 100) / n),
              minVisible: Math.min(...visible),
              avgVisible: round(visible.reduce((a, b) => a + b, 0) / n),
              peakVisible: Math.max(...visible),
              avgShots: round(totalShots / n),
              peakShots: highShots,
              kills: run.kills,
              launches,
              simTime: round(run.time),
            }
            arena.clear()
            if (art?.artStats().bytes || art?.artStats().pending)
              return reject(Error('Art leaked across runs'))
            step = null
            resolve(result)
          }
          timer = setTimeout(() => reject(Error('Render timeout')), (seconds + 45) * 1000)
          arena.game.events.on('postrender', end)
        })
    },
    {
      graphics: GRAPHICS,
      preset: PRESET,
      endless: ENDLESS === '1',
      evolution: EVOLUTION || (ENDLESS === '1' ? 'stormweaver' : undefined),
      churn: !!CHURN,
      stats: root === resolve('.'),
    },
  )
  const results = []
  for (const count of COUNTS.split(',').map(Number)) {
    await cdp?.send('Profiler.start')
    const result = await page.evaluate(
      ([count, seconds]) => window.sample(count, seconds),
      [count, +SECONDS],
    )
    if (cdp)
      writeFileSync(
        PROFILE + count + '.json',
        JSON.stringify((await cdp.send('Profiler.stop')).profile),
      )
    assert.equal(result.zoom, 0.75)
    result.browser = browser.version()
    if (EVOLUTION || result.bosses) result.evolution = EVOLUTION || 'stormweaver'
    result.onTarget = result.fps >= 59 && result.p95 <= 18.5 && result.within18msAnd95pct >= 95
    console.log(JSON.stringify(result))
    if (!result.onTarget)
      console.warn('Below 60 FPS or insufficient simultaneous coverage at', count)
    if (ENDLESS === '1') {
      assert.ok(result.bossPairFrames > 0, 'Boss pair never visible')
      assert.ok(result.warningFrames && result.poolFrames, 'Blight warning or pool never visible')
      assert.ok(result.attackFrames, 'Boss attack not sampled')
    }
    if (result.art) {
      assert.deepEqual(result.art.failed, [])
      assert(result.art.ready > 0 && result.art.bytes <= result.art.budget)
    }
    assert(result.peakShots && result.launches && result.peakVisible >= count * 0.95)
    assert(result.frames && result.simTime > 1.3)
    if (GRAPHICS === 'gpu') assert.equal(result.renderer, 'webgl2')
    results.push(result)
    if (TRACE) writeFileSync(TRACE, JSON.stringify(results, null, 2) + '\n')
  }
  assert.deepEqual(errors, [])
  if (STRICT_FPS)
    assert.deepEqual(
      results.filter((r) => r.count <= 200 && !r.onTarget).map((r) => r.count),
      [],
      'Crowd targets missing 59 FPS, 18.5 ms p95 or 95% simultaneous coverage',
    )
} finally {
  await browser.close()
  await server.close()
}
