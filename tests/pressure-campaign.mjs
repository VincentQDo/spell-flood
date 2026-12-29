// Normal Campaign, starter loadout, no pacts or rerolls. A death is a data point.
// SEEDS=777,45,5923 STYLES=idle,orbit,evade HERO=hero node tests/pressure-campaign.mjs
import { Campaign } from '../src/campaign.js'
import { MODS } from '../src/modifiers.js'
import { collectXP, learn } from '../src/progression.js'

import { choose, input, settle } from './campaign-policy.mjs'
import { phoneFrame, scales, standardFrame } from '../src/viewport.js'
import { encounterView } from '../src/arrivals.js'
import { inView } from '../src/worldArt.js'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const policy = process.env.REWARDS || 'defense'
const last = Number(process.env.WAVES || 9)
const frame = process.env.FRAME
  ? phoneFrame(...process.env.FRAME.split('x').map(Number))
  : standardFrame
const zooms = (process.env.ZOOM || '75')
  .split(',')
  .map((n) => scales.findIndex((z) => Math.round(z * 100) === Number(n)))
if (
  zooms.includes(-1) ||
  !['offense', 'defense'].includes(policy) ||
  !Number.isInteger(last) ||
  last < 1
)
  throw Error('Invalid options')
const pacts = process.env.PACTS?.split(',') || []
const details = []
const seeds = (process.env.SEEDS || '777,45,5923').split(',').map(Number)
const styles = (process.env.STYLES || 'idle,orbit,evade').split(',')
const hero = process.env.HERO || 'hero'
const rarityFirst = process.env.DRAFT === 'rarity'
if (!seeds.every(Number.isSafeInteger)) throw Error('SEEDS must be comma-separated integers')
const dt = 1 / 60
// Count exposure once per tick even if multiple bodies or projectiles overlap.
function near(run) {
  const p = run.player
  const close = (e) => (p.x - e.x) ** 2 + (p.y - e.y) ** 2 < (p.r + e.r + 48) ** 2
  return (
    run.enemies.some((e) => !e.approaching && e.age >= 0.5 && close(e)) ||
    run.shots.some((s) => s.hostile && close(s))
  )
}

function play(seed, style) {
  const run = new Campaign(seed, 'normal', hero)
  run.pacts = [...pacts]
  run.frame = frame
  const start = {
    seed,
    hero,
    weapon: run.weapon,
    difficulty: run.difficulty,
    pacts,
    style,
    policy,
    rarityFirst,
    frame,
    zooms,
    hz: 60,
  }
  let upgrades = [],
    peak = 0,
    first = null,
    healed = {},
    step = 0
  const heal = run.heal.bind(run)
  run.heal = (amount) => {
    const before = run.player.hp
    heal(amount)
    const source = run.status === 'reward' ? 'clear' : 'combat'
    healed[source] = (healed[source] || 0) + run.player.hp - before
  }
  if (run.hero !== hero) throw Error('Unknown hero ' + hero)
  const rows = []
  const picks = { normal: 0, rare: 0, unique: 0 }
  let nearSec = 0,
    bossSec = 0,
    previousPerfects = 0
  while (run.elapsed < Math.max(last * 100, 900)) {
    run.zoomIndex = zooms[Math.floor(step++ / 120) % zooms.length]
    if (!run.skill && run.enemies.some((e) => !e.approaching && e.hp > 0)) run.useSkill()
    run.step(dt, input(run, style))
    collectXP(run, dt)
    run.events.length = 0
    if (near(run)) {
      nearSec += dt
      first ??= run.time
    }
    const view = encounterView(run)
    peak = Math.max(peak, run.enemies.filter((e) => e.hp > 0 && inView(view, e.x, e.y)).length)
    if (run.boss && !run.boss.approaching) bossSec += dt
    while (run.offer) {
      const { kind, choices } = run.offer
      const id = choose(run.offer, rarityFirst)
      upgrades.push(id)
      if (!learn(run, kind === 'all' ? 'all' : id)) throw Error('Invalid offer')
      for (const k of kind === 'all' ? choices : [id]) picks[MODS[k].rarity]++
    }
    if (run.status === 'playing') continue
    const clear = run.status !== 'dead'
    rows.push({
      wave: run.wave,
      clear,
      hits: run.waveHits,
      cleanup: Math.max(0, run.time - run.duration),
      first,
      peak,
      healed,
      upgrades,
      kills: run.kills,
      score: run.score,
      perfects: run.perfects - previousPerfects,
      nearSec,
      bossSec,
      level: run.level,
      rare: picks.rare,
      unique: picks.unique,
    })
    previousPerfects = run.perfects
    const row = rows.at(-1)
    const before = run.player.hp
    if (clear) row.rewards = settle(run, policy, last > 9)
    if (run.player.hp > before) healed.treasure = run.player.hp - before
    if (!clear || row.wave >= last) {
      details.push({ ...start, rows })
      return rows
    }
    first = null
    peak = 0
    healed = {}
    upgrades = []
    nearSec = bossSec = 0
  }
  throw Error('Timeout for ' + [hero, seed, style])
}

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0)
const mean = (rows, key) => +(sum(rows, key) / rows.length).toFixed(2)
console.log(
  'Adept, auto skill, no rerolls.',
  { pacts, policy, frame, zooms },
  rarityFirst ? 'Rarity first.' : 'Combo first.',
  hero,
  'seeds',
  seeds.join(','),
)
console.log(
  'Wave means include deaths. Near = seconds within 48 units of contact with a mob or hostile shot.',
)
console.log(
  'Boss = seconds alive on cleared boss waves. Level and Rare/Unique picks are cumulative.',
)
for (const style of styles) {
  const runs = seeds.map((seed) => play(seed, style))
  console.log(
    style,
    'per seed [waves cleared, hits, near seconds]',
    runs.map((rows) => [sum(rows, 'clear'), sum(rows, 'hits'), +sum(rows, 'nearSec').toFixed(2)]),
  )
  const rows = runs.flat()
  const table = []
  for (let wave = 1; wave <= last; wave++) {
    const attempts = rows.filter((r) => r.wave === wave)
    if (!attempts.length) break
    const cleared = attempts.filter((r) => r.clear)
    const bossSec = wave % 3 === 0 && cleared.length ? mean(cleared, 'bossSec') : '-'
    const row = { wave, cleared: cleared.length + '/' + attempts.length, bossSec }
    for (const key of [
      'hits',
      'nearSec',
      'perfects',
      'level',
      'rare',
      'unique',
      'cleanup',
      'peak',
    ]) {
      row[key] = mean(attempts, key)
    }
    table.push(row)
  }
  console.table(table)
}

if (process.env.TRACE) {
  const revision = execFileSync('git', ['describe', '--always', '--dirty'], {
    encoding: 'utf8',
  }).trim()
  writeFileSync(process.env.TRACE, JSON.stringify({ revision, details }, null, 2) + '\n')
}
