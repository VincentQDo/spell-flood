// Compare the same seed, power, hero and pair against the classic and new
// directors. A survivor's time is capped at the window, not a time of death.
// Example: SEEDS=777,888 SECONDS_PER_RUN=60 POWERS=max,chaos node tests/pressure.mjs
import { Sandbox } from '../src/sandbox.js'

const select = (key, fallback) => (process.env[key] || fallback).split(',')
const seeds = select('SEEDS', '777,3871,9009').map(Number)
const seconds = Number(process.env.SECONDS_PER_RUN || 45)
const pairs = select('PAIRS', 'fork-chain,orbit-blast,frost-vortex')
const powers = select('POWERS', 'chaos')
const threats = select('THREATS', 'training,onslaught,cataclysm')
const hero = process.env.HERO || 'hero'
const arena = process.env.ARENA || 'horde'
const nova = process.env.NOVA === '1'
const dashMode = process.env.DASH || 'periodic'
const rows = []
const mean = (runs, key) => (runs.reduce((sum, run) => sum + run[key], 0) / runs.length).toFixed(1)

function simulate(pair, seed, power, threat, moving) {
  const run = new Sandbox({ pair: pair.split('-'), seed, power, threat, hero, arena, immortal: false })
  let samples = 0,
    enemies = 0,
    peakShots = 0,
    peakEnemies = 0,
    peakEvents = 0
  for (let i = 0; i < seconds * 60 && run.status === 'playing'; i++) {
    const a = i / 115
    const dx = 640 + 365 * Math.cos(a) - run.player.x
    const dy = 365 + 200 * Math.sin(a) - run.player.y
    const d = Math.hypot(dx, dy) || 1
    const input = moving
      ? {
          x: dx / d,
          y: dy / d,
          dash: dashMode === 'always' || (dashMode === 'periodic' && i % 87 === 0),
        }
      : {}
    if (run.skill === 0 && run.enemies.length) run.useSkill()
    if (nova && !run.nova) run.fireNova()
    run.step(1 / 60, input)
    samples++
    enemies += run.enemies.length
    peakShots = Math.max(peakShots, run.shots.length)
    peakEnemies = Math.max(peakEnemies, run.enemies.length)
    peakEvents = Math.max(peakEvents, run.events.length)
    run.events.length = 0
  }
  return {
    time: run.elapsed,
    survived: run.status !== 'dead',
    enemies: enemies / samples,
    kills: run.kills,
    bosses: run.bosses,
    peakShots,
    peakEnemies,
    peakEvents,
  }
}

console.log({ arena, hero, seconds, seeds, autoSkill: true, nova, dashMode })
for (const power of powers) {
  for (const pair of pairs) {
    for (const threat of threats) {
      const runs = [false, true].map((moving) =>
        seeds.map((seed) => simulate(pair, seed, power, threat, moving)),
      )
      const all = runs.flat()
      const peak = (key) => Math.max(...all.map((run) => run[key]))
      rows.push({
        power,
        pair,
        threat,
        'idle s': mean(runs[0], 'time'),
        'moving s': mean(runs[1], 'time'),
        'alive idle/moving': runs.map((group) => group.filter((r) => r.survived).length).join('/'),
        'mean enemies': mean(all, 'enemies'),
        'peak enemies': peak('peakEnemies'),
        'peak shots': peak('peakShots'),
        'peak events': peak('peakEvents'),
        'idle kills': mean(runs[0], 'kills'),
        'mean kills': mean(all, 'kills'),
        'mean bosses': mean(all, 'bosses'),
      })
    }
  }
}
console.table(rows)
