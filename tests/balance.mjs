// Deterministic replay, no browser, dependencies, debug stat edits or hidden spawns.
import assert from 'node:assert/strict'
import { Run, RUNES } from '../src/sim.js'

const modes = { relaxed: 'Apprentice', normal: 'Adept', hard: 'Master' }
const seeds = Array.from({ length: 48 }, (_, i) => 777 + 20537 * i)
const campaignSeeds = seeds.slice(0, 12)
const starters = [{ name: 'Fork → Recall' }, { name: 'Recall → Fork', reverse: true }]
const lateBuilds = [
  ['blast', 'fork'],
  ['frost', 'fork'],
  ['blast', 'chain'],
  ['frost', 'chain'],
  ['chain', 'frost'],
].map((late) => ({ name: late.map((id) => RUNES[id].name).join(' → '), late }))
const change = lateBuilds[3]
const dt = 1 / 60

function input(run, style) {
  if (style === 'Idle') return {}
  const p = run.player
  const t = run.time * 0.45
  let x = 640 + 450 * Math.cos(t) - p.x
  let y = 365 + 210 * Math.sin(t) - p.y
  const len = Math.hypot(x, y) || 1
  x /= len
  y /= len
  if (style === 'Orbit') return { x, y }

  let dash = false
  for (const e of run.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y) || 1
    if (d < e.r + 58 && e.age > 0.5) dash = true
    if (style === 'Evade' && d < e.r + 150) {
      const weight = (1.7 * (1 - d / (e.r + 150))) / d
      x += (p.x - e.x) * weight
      y += (p.y - e.y) * weight
    }
  }
  // React to visible danger. Do not inspect the spawn plan or future attacks.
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

function start(seed, mode, order) {
  const run = new Run(seed, mode)
  if (order.reverse) run.runes.reverse()
  return run
}

// Only legal selections from the same three offers, with fixed priorities.
function upgrade(run, style, order) {
  if (order.late) {
    const [a, b] = run.wave < 3 ? ['blast', 'fork'] : order.late
    assert.ok(run.unlocked.includes(a) && run.unlocked.includes(b))
    run.runes = [a, b]
  }
  const priority = ['power', 'haste', 'ward', 'twin', 'echo', 'reach', 'heart', 'frostbite', 'dash']
  if (style === 'Evade') priority.unshift('surge')
  else priority.push('surge')
  const ranks = run.choices.map((c) => priority.indexOf(c.id))
  assert.ok(ranks.every((n) => n >= 0))
  run.choose(ranks.indexOf(Math.min(...ranks)))
}

function opening(seed, mode, style, order) {
  const run = start(seed, mode, order)
  let dashes = 0
  for (let i = 0; i < 1800 && run.status === 'playing'; i++) {
    run.step(dt, input(run, style))
    for (const event of run.events) if (event.type === 'dash') dashes++
    run.events.length = 0
  }
  return {
    plan: run.schedule,
    hits: run.waveHits,
    kills: run.kills,
    deaths: Number(run.status === 'dead'),
    dashes,
  }
}

function campaign(seed, mode, style, order) {
  const run = start(seed, mode, order)
  let frames = 0
  while (run.status !== 'dead' && run.status !== 'won') {
    if (run.status === 'reward') upgrade(run, style, order)
    run.step(dt, input(run, style))
    run.events.length = 0
    if (++frames > 60 * 1200) throw new Error('Campaign exceeded 20 minutes on seed ' + seed)
  }
  return run.status === 'won' ? 9 : run.wave - 1
}

const sum = (ns) => ns.reduce((a, b) => a + b, 0)
const avg = (ns) => (sum(ns) / ns.length).toFixed(2)
const row = (...cells) => console.log('| ' + cells.join(' | ') + ' |')

row('Tier', 'Input', 'Mean hits', 'Mean kills', 'Deaths', 'Mean dashes', 'Fewer hits A / tie / B')
row('---', '---', '---', '---', '---', '---', '---')
for (const [mode, name] of Object.entries(modes)) {
  for (const style of ['Idle', 'Orbit', 'Orbit + dash', 'Evade']) {
    const pairs = seeds.map((seed) => starters.map((order) => opening(seed, mode, style, order)))
    const tally = [0, 0, 0]
    for (const [a, b] of pairs) {
      assert.deepEqual(a.plan, b.plan)
      tally[1 + Math.sign(a.hits - b.hits)]++
    }
    const stat = (key, fn = avg) => [0, 1].map((i) => fn(pairs.map((pair) => pair[i][key]))).join(' / ')
    row(
      name,
      style,
      stat('hits'),
      stat('kills'),
      stat('deaths', sum),
      stat('dashes'),
      tally.join(' / '),
    )
  }
}

const recorded = new Map()
function campaignCell(mode, style, order) {
  const key = [mode, style, order.name].join('/')
  if (!recorded.has(key)) {
    const cleared = campaignSeeds.map((seed) => campaign(seed, mode, style, order))
    recorded.set(key, cleared.filter((n) => n === 9).length + ' · ' + avg(cleared))
  }
  return recorded.get(key)
}

console.log()
row('Tier', 'Loadout', 'Idle', 'Orbit', 'Evade')
row('---', '---', '---', '---', '---')
for (const [mode, name] of Object.entries(modes)) {
  for (const order of [...starters, change]) {
    const results = ['Idle', 'Orbit', 'Evade'].map((style) => campaignCell(mode, style, order))
    row(name, order === change ? 'Change runes' : order.name, ...results)
  }
}

console.log()
row('From wave 4', 'Apprentice idle', 'Adept orbit', 'Master orbit', 'Master evade')
row('---', '---', '---', '---', '---')
for (const order of lateBuilds) {
  row(
    order.name,
    campaignCell('relaxed', 'Idle', order),
    campaignCell('normal', 'Orbit', order),
    campaignCell('hard', 'Orbit', order),
    campaignCell('hard', 'Evade', order),
  )
}

// A larger paired sample for the strategy that prompted the Chain adjustment.
console.log()
row('From wave 4', 'Master orbit wins in 48', 'Mean waves cleared')
row('---', '---', '---')
for (const order of lateBuilds.slice(2)) {
  const cleared = seeds.map((seed) => campaign(seed, 'hard', 'Orbit', order))
  row(order.name, cleared.filter((n) => n === 9).length, avg(cleared))
}
