// Measure simulation only. To compare another checkout, pass its root as the
// first argument. Use tests/steel-crowd.mjs to include rendering, HUD and audio.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const root = resolve(process.argv[2] ?? '.')
const load = (name) => import(pathToFileURL(resolve(root, 'src', name + '.js')))
const { Wildlands } = await load('wildlands')
const { enableProgress } = await load('progression')
const { phoneFrame } = await load('viewport')
for (const population of [100, 200, 500]) {
  const r = new Wildlands({
    seed: 2100,
    frame: phoneFrame(390, 844),
    threat: 'cataclysm',
    power: 'max',
    population,
    immortal: true,
  })
  enableProgress(r, {
    fork: 5,
    recall: 1,
    pierce: 1,
    blast: 3,
    chain: 3,
    ricochet: 2,
    echo: 1,
    velocity: 3,
  })
  let costs = [],
    shots = 0,
    alive = 0
  for (let i = -180; i < 1200; i++) {
    const t = performance.now()
    if (!r.skill) r.useSkill()
    r.step(1 / 60, { x: Math.cos(i / 115), y: Math.sin(i / 115), dash: i % 141 === 0 })
    r.events.length = 0
    if (i >= 0) {
      costs.push(performance.now() - t)
      shots += r.shots.length
      alive += r.enemies.length
    }
  }
  costs.sort((x, y) => x - y)
  console.log(
    population,
    'ms step, median/p95/p99',
    ...[0.5, 0.95, 0.99].map((q) => costs[Math.floor(q * costs.length)].toFixed(2)),
    'mean alive',
    Math.round(alive / 1200),
    'shots',
    Math.round(shots / 1200),
    'kills',
    r.kills,
  )
}
