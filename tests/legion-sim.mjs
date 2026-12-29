// Fixed-step companion to tests/legion.mjs. This reports real in-view
// density during the entire sequence, independent of GPU or browser speed.
// Optionally pass the root of a second checkout to compare releases.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'

const root = process.argv[2] || fileURLToPath(new URL('..', import.meta.url))
const source = (name) => import(pathToFileURL(resolve(root, 'src', name + '.js')))
const { Wildlands } = await source('wildlands')
const { camera, inView } = await source('worldArt')
const { enableProgress } = await source('progression')
const { maxRanks } = await source('modifiers')
const { CombatLog } = await source('report')
const { equip } = await source('armory')

const dt = 1 / 60
const seed = Number(process.env.SEED ?? 777)
assert.ok(Number.isSafeInteger(seed))
const run = new Wildlands({
  legion: true,
  immortal: true,
  threat: 'cataclysm',
  power: 'chaos',
  seed,
})
enableProgress(run, maxRanks)
equip(run, { weapon: run.weapon })
run.zoomIndex = 0
run.log = new CombatLog()
camera(run)
const counts = []
let dip = 0
let longest = 0
for (let step = -72; step < 360; step++) {
  if (step === 0) assert.ok(run.fireNova())
  if (step === 51) assert.ok(run.useSkill())
  run.step(dt, { x: step >= 0 && step < 108 ? 1 : 0, y: step >= 108 ? 1 : 0, dash: step === 108 })
  run.events.length = 0
  const view = camera(run, dt)
  assert.ok(run.enemies.length <= 3400)
  if (step < 0) continue
  let count = 0
  for (const e of run.enemies) if (e.hp > 0 && inView(view, e.x, e.y)) count++
  counts.push(count)
  dip = count >= 2000 ? 0 : dip + 1
  longest = Math.max(longest, dip)
}
const stats = {
  seed,
  weapon: run.weapon,
  ticks: counts.length,
  killsIncludingWarmup: run.kills,
  min: Math.min(...counts),
  average: Math.round(counts.reduce((a, b) => a + b) / counts.length),
  max: Math.max(...counts),
  percentAt2K: +((100 * counts.filter((n) => n >= 2000).length) / counts.length).toFixed(2),
  longestDipSeconds: +(longest / 60).toFixed(3),
}
console.log('Legion density over six simulated seconds at 60 Hz', stats)
if (process.env.TRACE) writeFileSync(process.env.TRACE, JSON.stringify({ ...stats, counts }) + '\n')
assert.equal(counts.length, 360)
assert.ok(stats.max >= 2000)
if (stats.percentAt2K < 90 || stats.longestDipSeconds > 2)
  console.warn('Investigate Legion density and recovery.')
