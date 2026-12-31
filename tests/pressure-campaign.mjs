import { chooseEvolution } from '../src/progression.js'
// Normal Campaign, starter loadout, no pacts or rerolls. A death is a data point.
// SEEDS=777,45,5923 STYLES=idle,orbit,evade node tests/pressure-campaign.mjs
import { Campaign } from '../src/campaign.js'
import { MODS } from '../src/modifiers.js'
import { collectXP, learn } from '../src/progression.js'

import { choose, input, settle } from './campaign-policy.mjs'
import { phoneFrame, worldScale, standardFrame } from '../src/viewport.js'
import { encounterView } from '../src/arrivals.js'
import { inView } from '../src/worldArt.js'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const policy = process.env.REWARDS || 'defense'
const last = Number(process.env.WAVES || 15)
const frame = process.env.FRAME
  ? phoneFrame(...process.env.FRAME.split('x').map(Number))
  : standardFrame
if (!['offense', 'defense'].includes(policy) || !Number.isInteger(last) || last < 1)
  throw Error('Invalid options')
const pacts = process.env.PACTS?.split(',') || []
const details = []
const seeds = (process.env.SEEDS || '777,45,5923').split(',').map(Number)
const styles = (process.env.STYLES || 'idle,orbit,evade').split(',')
const hero = 'hero'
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
  const run = new Campaign(seed, process.env.DIFFICULTY || 'normal', hero)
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
    worldScale,
    hz: 60,
  }
  let offered = [],
    damage = {},
    low = 0,
    firstHit,
    firstPick,
    upgrades = [],
    peak = 0,
    first = null,
    healed = {},
    bosses = new Map()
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
    if (!run.skill && run.weaponTarget()) run.useSkill()
    const hits = run.waveHits
    run.step(dt, input(run, style))
    if (run.waveHits > hits) {
      firstHit ??= run.time
      const { source, attack } = run.lastHit
      const key = source + '/' + attack
      damage[key] = (damage[key] || 0) + 1
      for (const boss of bosses.values())
        if (boss.type === source && !boss.dead) {
          boss.hits++
          break
        }
    }
    if (run.player.hp < 2) low += dt
    collectXP(run, dt)
    run.events.length = 0
    if (near(run)) {
      nearSec += dt
      first ??= run.time
    }
    const view = encounterView(run)
    peak = Math.max(peak, run.enemies.filter((e) => e.hp > 0 && inView(view, e.x, e.y)).length)
    if (run.boss && !run.boss.approaching) bossSec += dt
    for (const e of run.enemies) {
      if (e.approaching || (e.type !== 'knight' && e.type !== 'king')) continue
      const record = bosses.get(e.id) ?? {
        type: e.type,
        start: run.time,
        attacks: 0,
        hits: 0,
        active: 0,
      }
      record.active += dt
      if (e.state === 'aim' && record.state !== 'aim') {
        record.attacks++
        record.warning ??= run.time
        if (e.pattern) record[e.pattern] = (record[e.pattern] ?? 0) + 1
      }
      if (e.state !== 'aim' && record.state === 'aim') record.released = (record.released ?? 0) + 1
      if (e.pattern === 'recovery') record.recovery = (record.recovery ?? 0) + dt
      if (e.enraged) record.phase2 = true
      record.state = e.state
      if (e.hp <= e.maxHp / 2) record.half = true
      bosses.set(e.id, record)
    }
    for (const e of bosses.values())
      if (!e.dead && !run.enemies.some((foe) => bosses.get(foe.id) === e && foe.hp > 0)) {
        e.dead = run.time
        e.ttk = e.dead - e.start
      }
    while (run.offer || run.evolutionPending) {
      if (run.evolutionPending) {
        if (!chooseEvolution(run, 'starcaller')) throw Error('Evolution stalled')
        continue
      }
      const { kind, choices } = run.offer
      const id = choose(run.offer, rarityFirst)
      firstPick ??= run.time
      offered.push([...choices])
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
      damage,
      low,
      firstHit,
      firstPick,
      offered,
      upgrades,
      hp: run.player.hp,
      time: run.time,
      kills: run.kills,
      score: run.score,
      perfects: run.perfects - previousPerfects,
      nearSec,
      bossSec,
      bosses: [...bosses.values()],
      level: run.level,
      rare: picks.rare,
      unique: picks.unique,
    })
    previousPerfects = run.perfects
    const row = rows.at(-1)
    const before = run.player.hp
    if (clear) row.rewards = settle(run, policy, last > run.finalWave)
    row.owned = { ...run.mods }
    row.mythics = [...run.rewards.relics]
    if (run.player.hp > before) healed.treasure = run.player.hp - before
    if (!clear || row.wave >= last) {
      details.push({ ...start, rows })
      return rows
    }
    first = null
    peak = 0
    healed = {}
    upgrades = []
    damage = {}
    low = 0
    offered = []
    firstHit = firstPick = undefined
    bosses.clear()
    nearSec = bossSec = 0
  }
  throw Error('Timeout for ' + [hero, seed, style])
}

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0)
const mean = (rows, key) => +(sum(rows, key) / rows.length).toFixed(2)
console.log(
  process.env.DIFFICULTY || 'normal',
  'Auto skill, no rerolls.',
  { pacts, policy, frame, worldScale },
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
