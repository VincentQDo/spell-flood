// Normal Campaign, starter loadout, no pacts or rerolls. A death is a data point.
// SEEDS=777,45,5923 STYLES=idle,orbit,evade HERO=hero node tests/pressure-campaign.mjs
import { Campaign } from '../src/campaign.js'
import { MODS } from '../src/modifiers.js'
import { collectXP, learn } from '../src/progression.js'

const seeds = (process.env.SEEDS || '777,45,5923').split(',').map(Number)
const styles = (process.env.STYLES || 'idle,orbit,evade').split(',')
const hero = process.env.HERO || 'hero'
const rarityFirst = process.env.DRAFT === 'rarity'
if (!seeds.every(Number.isSafeInteger)) throw Error('SEEDS must be comma-separated integers')
const dt = 1 / 60
// Use the same upgrade priorities as tests/campaign.mjs for every movement style.
const priority = (
  'pierce fork blast recall homing echo corpse mirror vampirism power haste vitality ' +
  'overcharge frost orbit magnify toxin phantom chain quickstep crit'
).split(' ')

function input(run, style) {
  if (style === 'idle') return {}
  const p = run.player
  const t = run.time * 0.45
  let x = run.world.width / 2 + 650 * Math.cos(t) - p.x
  let y = run.world.height / 2 + 360 * Math.sin(t) - p.y
  const len = Math.hypot(x, y) || 1
  x /= len
  y /= len
  if (style === 'orbit') return { x, y } // One thumb, no dash or aim adjustments.
  if (style !== 'evade') throw Error('Unknown style ' + style)

  let dash = false
  for (const e of run.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y) || 1
    if (d < e.r + 58 && e.age > 0.5) dash = true
    if (d < e.r + 150) {
      const weight = (1.7 * (1 - d / (e.r + 150))) / d
      x += (p.x - e.x) * weight
      y += (p.y - e.y) * weight
    }
  }
  for (const w of run.warnings) {
    if (w.progress < 0.78 || w.kind === 'arrow') continue
    const dx = w.tx - w.x,
      dy = w.ty - w.y
    const projection = ((p.x - w.x) * dx + (p.y - w.y) * dy) / (dx * dx + dy * dy || 1)
    const k = Math.max(0, Math.min(1, projection))
    if (Math.hypot(p.x - w.x - dx * k, p.y - w.y - dy * k) < 34 + w.r) dash = true
  }
  for (const s of run.shots) {
    if (s.hostile && Math.hypot(p.x - s.x, p.y - s.y) < 70) dash = true
  }
  return { x, y, dash }
}

// Count exposure once per tick even if multiple bodies or projectiles overlap.
function near(run) {
  const p = run.player
  const close = (e) => (p.x - e.x) ** 2 + (p.y - e.y) ** 2 < (p.r + e.r + 48) ** 2
  return (
    run.enemies.some((e) => e.age >= 0.5 && close(e)) ||
    run.shots.some((s) => s.hostile && close(s))
  )
}

function play(seed, style) {
  const run = new Campaign(seed, 'normal', hero)
  if (run.hero !== hero) throw Error('Unknown hero ' + hero)
  const rows = []
  const picks = { normal: 0, rare: 0, unique: 0 }
  let nearSec = 0,
    bossSec = 0,
    previousPerfects = 0
  while (run.elapsed < 900) {
    if (!run.skill && run.enemies.length) run.useSkill()
    run.step(dt, input(run, style))
    collectXP(run, dt)
    run.events.length = 0
    if (near(run)) nearSec += dt
    if (run.boss) bossSec += dt
    while (run.offer) {
      const { kind, choices } = run.offer
      const id =
        (rarityFirst && choices.find((k) => MODS[k].rarity !== 'normal')) ||
        priority.find((k) => choices.includes(k)) ||
        choices.find((k) => MODS[k].rarity === 'unique') ||
        choices[0]
      if (!learn(run, kind === 'all' ? 'all' : id)) throw Error('Invalid offer')
      for (const k of kind === 'all' ? choices : [id]) picks[MODS[k].rarity]++
    }
    if (run.status === 'playing') continue
    const clear = run.status !== 'dead'
    rows.push({
      wave: run.wave,
      clear,
      hits: run.waveHits,
      perfects: run.perfects - previousPerfects,
      nearSec,
      bossSec,
      level: run.level,
      rare: picks.rare,
      unique: picks.unique,
    })
    if (!clear || run.wave === 9) return rows
    previousPerfects = run.perfects
    run.startWave()
    nearSec = bossSec = 0
  }
  throw Error('Timeout for ' + [hero, seed, style])
}

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0)
const mean = (rows, key) => +(sum(rows, key) / rows.length).toFixed(2)
console.log(
  'Normal, auto skill, no rerolls or pacts.',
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
  for (let wave = 1; wave <= 9; wave++) {
    const attempts = rows.filter((r) => r.wave === wave)
    if (!attempts.length) break
    const cleared = attempts.filter((r) => r.clear)
    const bossSec = wave % 3 === 0 && cleared.length ? mean(cleared, 'bossSec') : '-'
    const row = { wave, cleared: cleared.length + '/' + attempts.length, bossSec }
    for (const key of ['hits', 'nearSec', 'perfects', 'level', 'rare', 'unique']) {
      row[key] = mean(attempts, key)
    }
    table.push(row)
  }
  console.table(table)
}
