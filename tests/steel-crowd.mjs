// End-to-end Sandbox sample using production controls, HUD, audio and saves.
// PREVIEW=http://127.0.0.1:4966/ SAMPLES=100,200,500 PRESET=8|heavy|9
// SAMPLE_SECONDS=60 REPEATS=3 STRICT_FPS=1 TRACE=/tmp/live.json
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'

const {
  PRESET = '8',
  SAMPLES = '100,200,500',
  SAMPLE_SECONDS = '8',
  REPEATS = '1',
  DESKTOP,
  ROTATE,
  EVOLUTION,
  GRAPHICS = 'auto',
  SOFTWARE,
  STRICT_FPS,
  TRACE,
  HEADED,
} = process.env
const seconds = Number(SAMPLE_SECONDS)
const browser = await chromium.launch({
  headless: !HEADED,
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: SOFTWARE ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [],
})
const results = []
const page = await browser.newPage({
  viewport: DESKTOP ? { width: 1920, height: 1080 } : { width: 390, height: 844 },
  isMobile: !DESKTOP,
  hasTouch: !DESKTOP,
  deviceScaleFactor: DESKTOP ? 1 : 2,
  serviceWorkers: 'block',
})
page.setDefaultTimeout(60000)
const errors = []
page.on('pageerror', (e) => {
  console.error(e.message)
  errors.push(e.message)
})
const act = (target) => target.first()[DESKTOP ? 'click' : 'tap']()
const tap = (id) => act(page.locator(`[data-do="${id}"]:visible:not([inert] *)`))

async function choose(count) {
  await tap('workshop')
  await tap('population-' + count)
  await tap('threat-cataclysm')
  if (PRESET === 'heavy') {
    await tap('mods')
    await tap('modclear')
    for (const [category, ranks] of [
      ['rare', { fork: 5, recall: 1, pierce: 1, blast: 3, chain: 3 }],
      ['unique', { echo: 1 }],
    ]) {
      await tap('modcat-' + category)
      for (const [id, value] of Object.entries(ranks)) {
        await act(page.locator('[data-mod-id="' + id + '"]'))
        for (let i = 0; i < value; i++) await tap('plus-' + id)
      }
    }
    await tap('modapply')
    await tap('mythics')
    for (const id of ['comet', 'gate', 'crown']) {
      const name = 'mythic-' + id
      if ((await page.locator('[data-do=' + name + ']').getAttribute('aria-pressed')) !== 'true')
        await tap(name)
    }
    await tap('back')
  } else await tap('preset-' + PRESET)
  if (EVOLUTION) {
    await tap('paths')
    await act(page.locator('[data-evolution="' + EVOLUTION + '"]'))
    await tap('path-' + EVOLUTION)
  }
  await tap('apply')
  await page.waitForFunction((n) => window.observed?.population === n, count)
  await page.waitForTimeout(2200)
}

try {
  await page.addInitScript((graphics) => {
    localStorage.setItem(
      'speng1.settings',
      JSON.stringify({
        graphics,
        showFPS: true,
        music: 50,
        sfx: 60,
        mute: false,
      }),
    )
    let cues = 0,
      writes = 0,
      audio
    const begin = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      cues++
      audio = this.context.state
      return begin.apply(this, args)
    }
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'speng1.sandbox') writes++
      return set.call(this, key, value)
    }
    let sample, last
    window.collect = (seconds, count) =>
      new Promise((resolve, reject) => {
        sample = { seconds, count, resolve, frames: [], surfaces: {}, cues, writes }
        last = null
        sample.timeout = setTimeout(
          () => reject(Error('No complete battle frames')),
          1000 * (seconds + 20),
        )
      })
    // The observer runs once per painted frame before HUD count throttling.
    window.spellFloodFrameProbe = (visible, time, run, scene) => {
      window.observed = { population: run.population, elapsed: time }
      if (!sample) return
      const now = performance.now()
      if (!last) {
        Object.assign(sample, { start: now, t0: time, casts: run.casts, kills: run.kills })
        last = now
        return
      }
      const ms = now - last
      last = now
      const v = run.view,
        canvas = scene.outputCanvas
      const surface = canvas.width + '×' + canvas.height
      sample.surfaces[surface] = (sample.surfaces[surface] || 0) + 1
      let hostile = 0,
        alive = 0,
        active = 0
      for (const shot of run.shots) if (shot.hostile) hostile++
      for (const e of run.enemies)
        if (e.hp > 0) {
          alive++
          if (!e.approaching && e.x >= v.x && e.x <= v.x + v.w && e.y >= v.y && e.y <= v.y + v.h)
            active++
        }
      const fx =
        scene.fx.length + scene.heroFx.length + scene.elementFx.length + scene.spells.length
      sample.frames.push({
        ms,
        alive,
        active,
        visible,
        hostile,
        friendly: run.shots.length - hostile,
        fx,
        backlog: scene.api.motion.elapsed * 1000,
        scale: v.zoom,
      })
      const elapsed = now - sample.start
      if (elapsed < 1000 * sample.seconds) return
      const { frames, count, surfaces } = sample
      const n = frames.length
      const round = (value) => +value.toFixed(2)
      const avg = (key) => round(frames.reduce((sum, f) => sum + f[key], 0) / n)
      const intervals = frames.map((f) => f.ms).sort((a, b) => a - b)
      const q = (p) => round(intervals[Math.ceil(n * p) - 1])
      const simultaneous = frames.filter((f) => f.ms <= 18.5 && f.active >= count * 0.95).length
      const fps = (1000 * n) / elapsed
      const onTarget =
        fps >= 59 && intervals[Math.ceil(n * 0.95) - 1] <= 18.5 && simultaneous / n >= 0.95
      sample.resolve({
        count,
        seed: run.seed,
        hero: run.hero,
        weapon: run.weapon,
        evolution: run.evolution,
        mythics: run.rewards?.relics,
        casts: run.casts - sample.casts,
        kills: run.kills - sample.kills,
        viewport: [innerWidth, innerHeight],
        dpr: devicePixelRatio,
        surfaces,
        renderer: scene.gpuActive
          ? scene.gpuHardware
            ? 'WebGL2 hardware'
            : 'WebGL2 software'
          : 'Canvas',
        fixed: frames.every((f) => f.scale === 0.75),
        seconds: round(elapsed / 1000),
        frames: n,
        steps: Math.round(60 * (time - sample.t0)),
        maxBacklogMs: round(Math.max(...frames.map((f) => f.backlog))),
        avgAlive: avg('alive'),
        avgVisible: avg('active'),
        peakVisible: Math.max(...frames.map((f) => f.active)),
        avgFriendly: avg('friendly'),
        avgHostile: avg('hostile'),
        avgEffects: avg('fx'),
        p50: q(0.5),
        p95: q(0.95),
        p99: q(0.99),
        worst: q(1),
        misses: intervals.filter((ms) => ms > 18.5).length,
        fps: round(fps),
        simultaneousPct: round((100 * simultaneous) / n),
        onTarget,
        writes: writes - sample.writes,
        cues: cues - sample.cues,
        audio,
      })
      clearTimeout(sample.timeout)
      sample = null
    }
  }, GRAPHICS)
  await page.goto(previewUrl)
  await tap('sandbox')
  for (let i = 1; i <= Number(REPEATS); i++)
    for (const count of SAMPLES.split(',').map(Number)) {
      await choose(count)
      const pending = page.evaluate(([time, n]) => window.collect(time, n), [seconds, count])
      const start = Date.now()
      for (let k = 0; (Date.now() - start) / 1000 < seconds; k++) {
        const direction = ['d', 's', 'a', 'w'][k % 4]
        await page.keyboard.down(direction)
        await page.keyboard.press(['z', 'Space', 'Enter', 'Space'][k % 4])
        if (ROTATE && !DESKTOP && k % 4 === 1)
          await page.setViewportSize({ width: 844, height: 390 })
        if (ROTATE && !DESKTOP && k % 4 === 3)
          await page.setViewportSize({ width: 390, height: 844 })
        await page.waitForTimeout(1300)
        await page.keyboard.up(direction)
      }
      const row = { repeat: i, preset: PRESET, browser: browser.version(), ...(await pending) }
      results.push(row)
      console.log(JSON.stringify(row))
      if (TRACE) writeFileSync(TRACE, JSON.stringify(results, null, 2) + '\n')
      assert.ok(row.frames && row.avgAlive && row.avgFriendly > 0 && row.cues > 0 && row.fixed)
      assert.equal(row.hero, 'hero')
      assert.equal(row.weapon, 'astrolabe')
      if (EVOLUTION) assert.equal(row.evolution, EVOLUTION)
      if (PRESET === 'heavy') assert.equal(row.mythics.length, 3)
      assert.deepEqual(errors, [])
    }
  if (STRICT_FPS)
    assert.deepEqual(
      results.filter((row) => row.count <= 200 && !row.onTarget),
      [],
    )
} finally {
  await browser.close()
}
