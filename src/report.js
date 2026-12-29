import { REACTIONS } from './elements.js'

const windowSize = 20
// Keep only the latest twenty one-second samples. Combat statistics use
// effective enemy health removed, excluding all damage beyond a killing blow.
export class CombatLog {
  constructor() {
    this.damage = 0
    this.reflected = 0
    this.elites = 0
    this.peak = 0
    this.samples = Array.from({ length: windowSize }, () => ({ time: -1 }))
  }
  hit(elapsed, damage, enemy) {
    const time = Math.max(0, Math.ceil(elapsed - 1e-8) - 1)
    const s = this.samples[time % windowSize]
    if (s.time !== time) {
      s.time = time
      s.damage = 0
      s.kills = 0
    }
    s.damage += damage
    this.damage += damage
    if (!enemy.hp) {
      s.kills++
      if (enemy.elite) this.elites++
    }
  }
  last(elapsed, metric) {
    const end = Math.max(0, Math.ceil(elapsed - 1e-8) - 1)
    return Array.from({ length: Math.min(end + 1, windowSize) }, (_, i) => {
      const time = Math.max(0, end - windowSize + 1) + i
      const s = this.samples[time % windowSize]
      return s.time === time ? s[metric] : 0
    })
  }
}
export function report(run, metric, { close, btn, number }) {
  const log = run.log
  const values = log.last(run.elapsed, metric)
  const peak = Math.max(...values)
  const mean = Math.round(log.damage / Math.max(1 / 60, run.elapsed))
  const totals = [
    [number(mean), 'Average DPS'],
    [number(log.elites), 'Elites defeated'],
    [number(log.peak), 'Most foes alive'],
    [number(log.reflected), 'Reflections'],
  ]
  const end = Math.ceil(run.elapsed - 1e-8)
  const graph = values
    .map(
      (v, i) =>
        `<i title="${Math.max(0, end - values.length + i)}–${Math.min(run.elapsed, end - values.length + i + 1).toFixed(1)}s · ${number(v)}" style="height:${peak ? (v / peak) * 100 : 0}%" class="${v === peak && v ? 'best' : ''}"></i>`,
    )
    .join('')
  const summary = Object.entries(REACTIONS)
    .map(
      ([id, r]) =>
        `<div style="--tint:${r.color}" class="${run.reactionCounts[id] ? 'active' : ''}"><b>${number(run.reactionCounts[id] || 0)}</b>${r.name}</div>`,
    )
    .join('')
  return `${close}<h2>Combat report</h2>
  <p>${number(log.damage)} damage dealt · ${number(run.kills)} defeated · ${run.elapsed.toFixed(1)}s</p>
  <div class="stats fill group">${totals.map(([n, label]) => `<div><strong>${n}</strong><span>${label}</span></div>`).join('')}</div>
  <div class="combat-chart fill">
    <div class="row spread"><span class="row tabs">${['damage', 'kills'].map((k) => `<button class="tab ${metric === k ? 'selected' : ''}" data-do="graph-${k}" aria-pressed="${metric === k}">${k === 'damage' ? 'Damage' : 'Kills'}</button>`).join('')}</span>
      <span>Peak in view &nbsp;<b>${number(peak)}</b></span></div>
    <div role="img" aria-label="${metric} in consecutive one-second intervals, ${values.join(', ')}" class="combat-bars">${graph}</div>
    <div class="row spread"><span>${Math.max(0, end - values.length)}s</span><span>${metric === 'damage' ? 'Damage' : 'Kills'} per second</span><span>${run.elapsed.toFixed(1)}s</span></div>
  </div>
  <div class="reactions-total fill">${summary}</div>
  ${btn('back', 'Back')}`
}
