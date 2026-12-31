import { MODS } from './modifiers.js'
import { MYTHICS } from './mythics.js'
import { PACTS } from './pacts.js'
import { REACTIONS } from './elements.js'
import { EVOLUTIONS } from './evolutionCatalog.js'
import { routes } from './routes.js'
import { foes, specialists } from './waveUI.js'
import { FEATS, CATALOG, recordKey, nextFeat } from './profile.js'
import { recentGraph } from './report.js'
import { icon } from './icons.js'
import './journal.css'

const labels = {
  modifiers: 'Modifiers',
  mythics: 'Mythics',
  reactions: 'Reactions',
  enemies: 'Enemies',
  feats: 'Feats',
}
const monsters = Object.fromEntries(
  [...foes, ...specialists].map(([id, name, desc]) => [id, { name, desc }]),
)
const catalogs = {
  modifiers: MODS,
  mythics: MYTHICS,
  reactions: REACTIONS,
  enemies: monsters,
  feats: FEATS,
}
const n = (value) => Math.round(value).toLocaleString('en-US')
const time = (value) => Math.floor(value / 60) + 'm ' + Math.floor(value % 60) + 's'
const pacts = (row) => row.pacts.map((id) => PACTS[id].name).join(' · ') || 'No pacts'
const ranks = (items, book) =>
  Object.entries(items)
    .filter(([id, k]) => k && book[id])
    .map(([id, k]) => book[id].name + ' ×' + k)
    .join(' · ')
const mythics = (row) => ranks(row.mythics, MYTHICS) || 'No Mythics'
const path = (row) => EVOLUTIONS[row.evolution]?.name || 'Moonwell Rod'
const outcome = (row) => (row.endless ? 'Victory · Endless' : row.won ? 'Victory' : 'Defeat')
const metric = (value, label) => `<div><b>${value}</b><span>${label}</span></div>`
const button = (key, text, selected) =>
  `<button data-do="${key}" class="journal-choice" aria-pressed="${!!selected}">${text}</button>`
const footer = (btn, actions = '') => `<footer>${btn('back', 'Back')}${actions}</footer>`

export function recordBook(profile, { difficulty, filters }, { btn, modes }) {
  const data = profile.records[recordKey(difficulty, filters)]
  const old = profile.legacy[difficulty]
  return `<div class="record-links">${btn('history', 'Recent runs', 'recall')}${btn('collection', 'Collection', 'book', 'gold')}</div>
  <div class="journal-scroll">
  <div class="filters">${Object.entries(modes)
    .map(([k, m]) => button('scores-' + k, m, k === difficulty))
    .join('')}</div>
  <h3>Exact pact set</h3>
  <div class="filters">${button('filter-none', 'None', !filters.length)}${Object.entries(PACTS)
    .map(([k, p]) => button('filter-' + k, p.name, filters.includes(k)))
    .join('')}</div>
  ${data ? `<div class="journal-stats">${metric(n(data.score), 'Best score')}${metric(data.cleared, 'Waves cleared')}${metric(n(data.wins), 'Wins')}${metric(data.endlessWave || '–', 'Endless wave')}${metric(data.landmark || '–', 'Landmark')}${metric(n(data.endlessScore), 'Total in Endless')}</div>` : '<p>No completed runs with these settings.</p>'}
  ${old ? `<p>Legacy · Unknown pacts · ${n(old.score)} points · Wave ${old.wave} · ${old.wins} wins</p>` : ''}
  </div>`
}

export function recentRuns(profile, { btn, modes }) {
  return `<h2>Recent runs</h2><div class="journal-scroll">${
    profile.history
      .map(
        (row, i) => `
    <button class="journal-entry" data-do="past-${i}"><strong>${outcome(row)} · Wave ${row.wave} <b>${n(row.score)}</b></strong>
    <span>${modes[row.difficulty]} · ${time(row.elapsed)} · ${path(row)}</span>
    <span>${mythics(row)}</span></button>`,
      )
      .join('') ||
    '<p>Finish a campaign or fall in battle to record your first build. Your last ten attempts stay on this device.</p>'
  }</div>${footer(btn)}`
}

export function combatReport(row, graph, canReplay, { btn, modes, defeatTip }) {
  const dps = row.elapsed ? row.damage / row.elapsed : 0
  const reactions = Object.values(row.reactions).reduce((a, b) => a + b, 0)
  return `<h2>Combat report</h2>
  <div class="journal-scroll">
  <h3>${outcome(row)} · Wave ${row.wave} · ${modes[row.difficulty]}</h3>
  ${row.lastHit && (!row.won || row.endless) ? `<p>${defeatTip(row)}</p>` : ''}
  <div class="journal-stats">${metric(n(row.score), 'Score')}${metric(time(row.elapsed), 'In combat')}${metric(n(row.kills), 'Defeated')}${metric(n(row.damage), 'Damage')}${metric(n(dps), 'Avg DPS')}${metric(n(row.bosses), 'Bosses')}${metric(n(row.dodges), 'Perfect dodges')}${metric(n(reactions), 'Reactions')}${metric(n(row.reflected), 'Reflections')}</div>
  <p>Peak alive · ${n(row.peak)} foes across the map · ${n(row.elites)} elites defeated</p>
  ${row.endless ? `<p>Campaign secured · ${row.campaignScore == null ? 'Unknown' : n(row.campaignScore)} points before Endless</p>` : ''}
  ${row.partial ? '<p>Some totals are partial on resumed older runs.</p>' : ''}
  <h3>${path(row)}</h3><p>${mythics(row)}</p>
  <details><summary>Build, routes & seed</summary>
  <p>${ranks(row.mods, MODS)}</p>
  <p>${pacts(row)}</p>
  <p>${row.routes.map((k) => routes[k]?.name).join(' → ') || 'No routes chosen'}</p>
  <p>${ranks(row.reactions, REACTIONS) || 'No reactions'}</p>
  <p>Seed ${row.seed} · v${row.version} · Rules ${row.rules || 'legacy'} · ${row.finalWave} waves</p>
  </details>
  ${row.recent ? `<h3>Recent activity</h3>${recentGraph(row, graph, n)}` : ''}
  <p>${canReplay ? 'Retry starts at wave 1 with the current rules and the same pacts.' : 'Return to the main menu to retry or practice this build.'}</p>
  </div>${footer(btn, canReplay ? btn('practice', 'Practice') + btn('retryrow', 'Retry seed', '', 'gold') : '')}`
}

export function goal(profile) {
  const id = nextFeat(profile)
  if (!id) return 'All six feats complete'
  return (
    FEATS[id].name +
    ' · ' +
    (id === 'prismatic'
      ? Math.min(500, profile.reactions) + '/500'
      : id === 'eclipse'
        ? 'Select all four pacts under Orin'
        : FEATS[id].description)
  )
}

export function collection(profile, unseen, { btn }) {
  let total = 0,
    earned = 0
  const groups = Object.keys(labels)
    .map((group) => {
      const ids = group === 'feats' ? Object.keys(FEATS) : CATALOG[group]
      const known = group === 'feats' ? profile.feats : profile.discoveries[group]
      const count = ids.filter((k) => known.includes(k)).length
      total += ids.length
      earned += count
      const entries = ids
        .map((id) => {
          const seen = known.includes(id)
          if (unseen && seen) return ''
          const item = catalogs[group][id]
          const boss = group === 'enemies' && CATALOG.bosses.includes(id)
          const status =
            boss && profile.discoveries.bosses.includes(id)
              ? 'Defeated'
              : seen
                ? group === 'feats'
                  ? 'Earned'
                  : 'Found'
                : 'Unseen'
          const desc =
            group === 'feats' ? requirement(profile, id) + ' · ' + item.reward : item.desc
          const pair = item.pair ? item.pair.map((k) => MODS[k].name).join(' + ') + ' · ' : ''
          return `<details><summary><b>${item.name}</b> <span class="${seen ? 'found' : ''}">${status}</span></summary><p>${pair}${desc}${boss && seen && status !== 'Defeated' ? ' Still undefeated.' : ''}</p></details>`
        })
        .join('')
      return `<section class="journal-group"><h3>${labels[group]} · ${count} / ${ids.length}</h3>${entries || '<p>Complete</p>'}</section>`
    })
    .join('')
  return `<h2>Collection</h2><div class="journal-progress"><span>${earned} / ${total} · ${Math.round((100 * earned) / total)}%</span>${button('unseen', 'Unseen only', unseen)}</div><div class="journal-scroll">${groups}</div>${footer(btn)}`
}
function requirement(profile, id) {
  return (
    FEATS[id].description +
    (id === 'prismatic' ? ' · ' + Math.min(profile.reactions, 500) + '/500' : '')
  )
}
const glyphs = {
  bronze: 'star',
  crown: 'crown',
  eclipse: 'nova',
  golden: 'fork',
  prismatic: 'chain',
  celestial: 'star',
}
export function looksPanel(profile, draft, selected, { btn }) {
  const locked = selected && !profile.feats.includes(selected)
  return `<h2>Orin’s looks</h2>
  <div class="look-preview"><canvas width="250" height="124" aria-label="Orin and spell preview"></canvas><div><h3>${FEATS[selected]?.reward || 'Original look'}</h3><p>${locked ? 'Preview only · ' : ''}${selected ? requirement(profile, selected) : 'Default colors and spell effects.'}</p></div></div>
  <div class="journal-scroll"><div class="look-grid">${Object.entries(FEATS)
    .map(
      ([id, f]) =>
        `<button data-do="look-${id}" class="journal-entry" aria-pressed="${selected === id}"><strong>${icon(glyphs[id])} ${f.reward}</strong><span>${!profile.feats.includes(id) ? 'Locked' : draft[id] ? 'Equipped' : 'Off'}</span></button>`,
    )
    .join('')}</div></div>
  <footer>${btn('back', 'Cancel')}${btn('resetlook', 'Reset')}${btn('equiplook', 'Equip', '', 'gold')}</footer>`
}
