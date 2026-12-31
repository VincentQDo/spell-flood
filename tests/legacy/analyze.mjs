// Run from anywhere, using committed trace archives by default.
// For a new run, pass a directory containing the raw .jsonl files.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { join } from 'node:path'
const dir = process.argv[2]
const get = (name) => {
  const url = new URL(name + '.jsonl.gz', import.meta.url)
  const txt = dir ? readFileSync(join(dir, name + '.jsonl')) : gunzipSync(readFileSync(url))
  if (
    dir &&
    (!name.startsWith('base-') || /^base-(tour|steer)/.test(name)) &&
    process.argv.includes('--archive')
  )
    writeFileSync(url, gzipSync(txt, { level: 9 }))
  return String(txt).trim().split('\n').map(JSON.parse)
}
const median = (list) => {
  const sorted = list.toSorted((a, b) => a - b)
  const mid = sorted.length / 2
  return list.length ? (sorted[Math.floor(mid)] + sorted[Math.ceil(mid) - 1]) / 2 : null
}
const wins = (traces) => traces.filter((r) => r.outcome === 'won' || r.outcome === 'clear')
const time = (r) => r.rows.reduce((s, w) => s + w.time, 0)
function compare(name, a, b) {
  assert.deepEqual(
    a.map((r) => r.seed),
    b.map((r) => r.seed),
  )
  const paired = wins(a).flatMap((r) => {
    const updated = wins(b).find((t) => t.seed === r.seed)
    return updated ? [time(updated) - time(r)] : []
  })
  const part = (traces) => ({
    wins: wins(traces).length,
    timeout: traces.filter((r) => r.outcome === 'timeout').length,
    hp8: median(
      traces
        .filter((r) => r.rows[7]?.clear || r.rows[7]?.status === 'reward')
        .map((r) => r.rows[7].hp)
        .filter(Number.isFinite),
    ),
    lost9: traces.filter(
      (r) => r.rows.at(-1).wave === 9 && (r.outcome === 'dead' || r.rows.at(-1).status === 'dead'),
    ).length,
  })
  return {
    name,
    samples: a.length,
    old: part(a),
    candidate: part(b),
    paired: paired.length,
    seconds: median(paired)?.toFixed(2),
  }
}
const base = String(gunzipSync(readFileSync(new URL('../hunt/campaign.jsonl.gz', import.meta.url))))
  .trim()
  .split('\n')
  .map((line) => {
    const { seed, rows } = JSON.parse(line)
    return { seed, rows, outcome: rows.at(-1).clear ? 'won' : rows.at(-1).status }
  })
const updated = [...get('new-center'), ...get('new-center-B')]
console.log(JSON.stringify(compare('archive', base, updated)))
for (const name of [
  'center',
  'thorn',
  'glimmer',
  'cinder',
  'sun',
  'circuit',
  'center-extra',
  'orbit-extra',
  'steer-extra',
  'tour-extra',
  'circuit-extra',
]) {
  const control = get('base-' + name)
  const next = get('new-' + name).slice(0, control.length)
  console.log(JSON.stringify(compare(name, control, next)))
}
for (const name of ['circuit', 'circuit-extra'])
  console.log(
    JSON.stringify(compare('reduced pulse ' + name, get('new-' + name), get('tuned-' + name))),
  )
for (const name of ['pulse', 'act', 'wave']) {
  console.log(JSON.stringify(compare(name + ' control', get('base-sun'), get('base-' + name))))
}
const summarize = (traces) => ({
  n: traces.length,
  clears: wins(traces).length,
  timeout: traces.filter((r) => r.outcome === 'timeout').length,
  medHits: median(traces.map((t) => t.hits)),
  medTime: median(wins(traces).map((t) => t.seconds))?.toFixed(1),
  medDamage: median(wins(traces).map((t) => t.damage)),
})
for (const [label, traces] of Object.entries(Object.groupBy(get('split'), (r) => r.label)))
  console.log(label, JSON.stringify(summarize(traces)))
for (const [label, traces] of Object.entries(Object.groupBy(get('pacts'), (r) => r.label)))
  console.log(
    label,
    JSON.stringify(summarize(traces)),
    traces.map((t) => (t.outcome === 'clear' ? 'W' : t.rows.at(-1)[0])).join(','),
  )
