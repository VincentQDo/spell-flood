// node tests/knight-visibility.mjs [first seed] [count]
// Set TRACE=... to export per-tick geometry and per-seed damage and builds.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { hunt } from './knight/run.mjs'

const first = Number(process.argv[2] ?? 2100)
const count = Number(process.argv[3] ?? 12)
assert(Number.isSafeInteger(first) && Number.isSafeInteger(count) && count > 0)
const sum = (rows, fn) => rows.reduce((n, row) => n + Number(fn(row)), 0)
const seconds = (ticks) => +(ticks / 60).toFixed(2)
const pct = (frames, key) =>
  frames.length ? +((100 * sum(frames, (f) => !f[key])) / frames.length).toFixed(2) : null
function longest(frames, key) {
  let streak = 0,
    longest = 0
  for (const f of frames) {
    streak = f[key] ? 0 : streak + 1
    longest = Math.max(streak, longest)
  }
  return seconds(longest)
}
function stats(frames) {
  return {
    ticks: frames.length,
    centerOut: sum(frames, (f) => !f.center),
    bodyOut: sum(frames, (f) => !f.body),
    range: sum(frames, (f) => f.range),
    eligible: sum(frames, (f) => f.eligible),
    selected: sum(frames, (f) => f.selected),
    meanAdds: +(sum(frames, (f) => f.adds) / frames.length).toFixed(2),
    peakAdds: frames.reduce((peak, f) => Math.max(peak, f.adds), 0),
    warning: sum(frames, (f) => f.lanes > 0),
    visible: sum(frames, (f) => f.visibleLanes > 0),
    hits: sum(frames, (f) => f.hits),
    damage: sum(frames, (f) => f.damage),
    hearts: sum(frames, (f) => f.hearts),
  }
}
const output = {
  hz: 60,
  difficulty: 'Adept',
  motion: 'evade',
  draft: 'combo first',
  reward: 'defense',
  autoStarfall: true,
  views: [],
}
for (const [width, height] of [
  [430, 932],
  [932, 430],
]) {
  const rows = [],
    all = [],
    summary = []
  for (let seed = first; seed < first + count; seed++) {
    const { row, frames } = hunt(seed, width, height)
    const active = frames.filter((f) => f.phase !== 'approach')
    for (const f of frames) f.hits = f.damage = f.hearts = 0
    // Credit a lethal hit to the final living frame. Do not add a fictitious
    // post-kill frame to either the visibility or the recovery denominator.
    for (const h of row.hits) {
      const f = frames[Math.min(frames.length - 1, h.tick - row.spawn)]
      f.hits++
      f.damage += h.damage
    }
    for (const loss of row.losses) {
      const f = frames[loss.tick - row.spawn]
      if (f) f.hearts += loss.hearts
    }
    for (const c of row.charges)
      if (c.land) {
        const recovery = []
        for (let i = c.land - row.spawn; frames[i]?.phase === 'chargeRecovery'; i++)
          recovery.push(frames[i])
        c.recovery = stats(recovery)
      }
    const overview = {
      seed,
      spawn: seconds(row.spawn),
      body: seconds(row.firstBody),
      entry: seconds(row.entry),
      kill: row.kill ? seconds(row.kill) : row.outcome,
      duel: seconds(active.length),
      proxyOut: pct(active, 'proxy'),
      centerOut: pct(active, 'center'),
      bodyOut: pct(active, 'body'),
      longestCenter: longest(active, 'center'),
      longestBody: longest(active, 'body'),
      knight: sum(row.losses, (l) => (l.source === 'knight' ? l.hearts : 0)),
    }
    rows.push({ ...row, overview, frames })
    summary.push(overview)
    all.push(...active)
  }
  const phases = {}
  for (const phase of new Set(all.map((f) => f.phase)))
    phases[phase] = stats(all.filter((f) => f.phase === phase))
  const total = stats(all)
  const landings = rows.flatMap((r) => r.charges).filter((c) => c.land)
  const charges = {
    landed: landings.length,
    centerOut: sum(landings, (c) => !c.center),
    bodyOut: sum(landings, (c) => !c.body),
    noOpportunity: sum(landings, (c) => !c.recovery.eligible),
    noHits: sum(landings, (c) => !c.recovery.hits),
  }
  console.log(width + ' × ' + height + ' · times in seconds, out columns in %')
  console.table(summary)
  console.table({ ...phases, total })
  console.log(charges)
  output.views.push({ width, height, rows, phases, total, charges })
}
if (process.env.TRACE) writeFileSync(process.env.TRACE, JSON.stringify(output) + '\n')
