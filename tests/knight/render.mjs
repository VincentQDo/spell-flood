// Replay the very same inputs through the Phaser scene, including recoil and
// effects. Step manually so host frame rate cannot skip a warning or a pose.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { inView } from '../../src/worldArt.js'
import { drawMargin } from '../../src/bodyScale.js'
import { hunt } from './run.mjs'
import { visibleFrame } from './body.mjs'

async function render({ start, inputs, capture }) {
  const { Campaign } = await import('/src/campaign.js')
  const { startEngine } = await import('/src/engine.js')
  const { HeroMotion } = await import('/src/motion.js')
  const { warmBoss } = await import('/src/regionalArt.js')
  const { bosses } = await import('/src/encounterPoses.js')
  const { getArt } = await import('/src/moonwell.js')
  const { collectXP, learn, chooseEvolution } = await import('/src/progression.js')
  const run = Campaign.loadCampaign(start)
  const motion = new HeroMotion()
  const dt = 1 / 60
  let i = 0
  const scene = await new Promise((resolve, reject) => {
    setTimeout(() => reject(Error('Phaser start timed out')), 30000)
    startEngine({
      asset: (file) => '/' + file,
      ready: resolve,
      error: reject,
      motion,
      settings: { graphics: 'full', numbers: true, reduced: false, target: true },
      tick() {
        const { move, skill, picks } = inputs[i]
        motion.advance(run.player, dt, () => {
          if (skill) run.useSkill()
          run.step(dt, move)
          const pause = collectXP(run, dt)
          for (const id of picks) {
            if (run.evolutionPending) chooseEvolution(run, id)
            else learn(run, id)
          }
          return !pause && run.status === 'playing'
        })
        for (const event of run.events) scene.handle(event)
        run.events.length = 0
        return true
      },
    })
  })
  scene.game.loop.sleep()
  scene.start(run)
  warmBoss('knight')
  const wait = () => new Promise((r) => setTimeout(r, 10))
  const b = bosses.knight
  const clips = [b.movement, b.arrival, b.windup, b.primary, b.recovery, b.change]
  for (let j = 0; !clips.every((key) => getArt(key)); j++) {
    if (j > 500) throw Error('Missing Knight animation')
    await wait()
  }
  const frames = []
  const stills = []
  const ctx = scene.game.context
  for (; i < inputs.length; i++) {
    scene.update(i * 1000 * dt, 1000 * dt)
    const e = run.boss
    // Skip painting the initial packs. The camera and all FX still advance.
    if (!e) continue
    scene.renderBattle(ctx)
    const { x, y, w, h } = run.view
    const { key, frame } = scene.bossTracks.get(e) ?? {}
    const t = Math.round(run.time * 60)
    frames.push({
      t,
      x,
      y,
      w,
      h,
      key,
      frame,
      boss: { x: e.x, y: e.y, type: e.type, dx: e.dx, elite: e.elite },
      hp: e.hp,
    })
    if (capture.includes(t)) {
      const c = document.createElement('canvas')
      c.width = innerWidth
      c.height = innerHeight
      const dest = c.getContext('2d')
      dest.imageSmoothingEnabled = false
      dest.drawImage(scene.outputCanvas, 0, 0, c.width, c.height)
      stills.push([t, c.toDataURL('image/png').split(',')[1]])
    }
    if (i % 60 === 0) await wait()
  }
  return { frames, stills, outcome: run.status, frame: run.frame }
}

const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
})
await server.listen()
const out = process.env.CAPTURE_DIR
if (out) mkdirSync(out, { recursive: true })
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu'],
  })
  const seeds = process.argv.slice(2).map(Number)
  for (const seed of seeds.length ? seeds : [2104, 2110, 2101]) {
    for (const [width, height] of [
      [430, 932],
      [932, 430],
    ]) {
      const replay = {}
      const { row, frames } = hunt(seed, width, height, replay)
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
        serviceWorkers: 'block',
      })
      const errors = []
      page.on('pageerror', (err) => errors.push(err.message))
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url())
      })
      await page.route('**/knight-test', (r) =>
        r.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;overflow:hidden}#world canvas{width:100vw!important;height:100dvh!important}</style><body data-screen="play"><div id="world"></div>',
        }),
      )
      await page.goto(server.resolvedUrls.local[0] + 'knight-test')
      // First locked lane and first fully hidden pursuit, if any.
      const tell = frames.filter((f) => f.phase === 'chargeTell')
      const gone = frames.find(
        (f) => !f.body && f.t > row.entry + 60 && ['chase', 'detour'].includes(f.phase),
      )
      const capture = out ? [tell[20]?.t, gone?.t].filter(Boolean) : []
      const result = await page.evaluate(render, { ...replay, capture })
      assert.deepEqual(errors, [])
      assert.deepEqual(result.frame, row.frame)
      assert.equal(result.outcome, row.outcome)
      assert.equal(result.stills.length, capture.length)
      assert.equal(result.frames.length, frames.length)
      const summary = {
        seed,
        width,
        ticks: 0,
        centerOut: 0,
        bodyOut: 0,
        centerDiff: 0,
        bodyDiff: 0,
        landings: 0,
        landingsOut: 0,
      }
      const trace = []
      for (const [j, v] of result.frames.entries()) {
        const f = frames[j],
          e = v.boss
        assert.equal(v.t, f.t)
        assert.equal(v.hp, f.hp)
        assert(Math.hypot(f.x - e.x, f.y - e.y) < 0.001, 'Replay diverged on tick ' + v.t)
        const center = inView(v, e.x, e.y)
        const drawn = inView(v, e.x, e.y, drawMargin(e.type))
        if (drawn) assert(v.key, 'Knight fallback instead of decoded animation')
        const body = drawn && visibleFrame(v, e, v.key, v.frame)
        if (f.phase === 'approach') continue
        summary.ticks++
        summary.centerOut += !center
        summary.bodyOut += !body
        summary.centerDiff += center !== f.center
        summary.bodyDiff += body !== f.body
        if (row.charges.some((c) => c.land === v.t)) {
          summary.landings++
          summary.landingsOut += !body
        }
        trace.push({ ...v, phase: f.phase, center, body })
      }
      assert(summary.ticks > 0)
      // Recoil can move a silhouette across the edge for a handful of frames.
      assert(
        summary.centerDiff / summary.ticks < 0.01 && summary.bodyDiff / summary.ticks < 0.01,
        'Investigate camera or pose divergence',
      )
      console.log(JSON.stringify(summary))
      if (out) {
        const name = out + '/' + seed + '-' + width
        writeFileSync(name + '.json', JSON.stringify({ summary, trace }) + '\n')
        for (const [tick, png] of result.stills)
          writeFileSync(name + '-' + tick + '.png', Buffer.from(png, 'base64'))
      }
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await server.close()
}
