import { icon } from './icons.js'
import {
  MODS,
  POWER_PER_RANK,
  HASTE_PER_RANK,
  modRanks,
  rankIds,
  hasBlast,
  criticalChance,
  freezeChance,
} from './modifiers.js'
import { canReroll, levelBands } from './progression.js'
import { sideSpells, linkRanks } from './sideSpells.js'
import { strip, rewardFrame, utilityIcon } from './uiArt.js'
import { techniqueGlyphs, rankBar } from './techniqueArt.js'
export { rankBar }
import './modUI.css'

// Extend the workshop's existing rune art on the same 16-pixel grid.
const glyphs = {
  ...techniqueGlyphs,
  fork: ['#ffda64', 'fork'],
  power: [
    '#ff8868',
    'M11 1h4v4h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1h1v2H7v-1H6v-1H5v1H4v1H3v1H1v-2h1v-1h1v-1h1v-1H3V9H2V7h2v1h1V7h1V6h1V5h1V4h1V3h1V2h1zM12 3v1h-1v1h-1v1H9v1H8v1H7v1h1V8h1V7h1V6h1V5h1V4h1V3z',
  ],
  haste: ['#86f3de', 'dash'],
  velocity: [
    '#6fd8ff',
    'M9 3h4v1h2v2h1v4h-1v2h-2v1H3v-2h5v-1H4V9H0V7h7V6H5V5h4zM11 6v1h-1v2h1v1h2V9h1V7h-1V6zM0 3h4v2H0zM0 11h2v2H0z',
  ],
  magnify: [
    '#ff9ada',
    'M4 0h5v1h2v2h1v6h-1v1h1v1h2v1h1v1h1v2h-1v1h-2v-1h-1v-1h-1v-2h-1v-1H9v1H3v-1H1V9H0V4h1V2h1V1h2zM4 2v1H3v1H2v4h1v1h1v1h4V9h1V8h1V4H9V3H8V2zM5 3h2v2h2v2H7v2H5V7H3V5h2z',
  ],
  crit: ['#ff697c', 'nova'],
  precision: [
    '#ffbe65',
    'M7 0h2v2h2v1h2v2h1v2h2v2h-2v2h-1v2h-2v1H9v2H7v-2H5v-1H3v-2H2V9H0V7h2V5h1V3h2V2h2zM5 4v1H4v2h1v2H4v2h1v1h2v-1h2v1h2v-1h1V9h-1V7h1V5h-1V4H9v1H7V4zM7 7h2v2H7z',
  ],
  vitality: ['#ff6e95', 'heart'],
  agility: [
    '#b6fa98',
    'M14 1h2v3h-1v1h-2v1h-2v1h3v1h-1v1h-2v1H8v1h3v1h-1v1H8v1H5v1H1v-3h1V9h1V7h1V6h2V5h3V4h2V3h2V2h1z',
  ],
  quickstep: ['#aeafff', 'clock'],
  recall: ['#54ffec', 'recall'],
  pierce: ['#baff6d', 'pierce'],
  blast: ['#ff815c', 'blast'],
  chain: ['#cf8aff', 'chain'],
  ricochet: ['#ff85cf', 'ricochet'],
  homing: [
    '#ffe99c',
    'M0 13h3v-1h2v-2h1V7h1V5h2V4h2V3h-1V1h6v6h-2V6h-1V5h-2v1h-1v1H9v2H8v3H7v1H6v1H4v1H0zM1 2h1V1h1v1h1v1h1v1H4v1H3v1H2V5H1V4H0V3h1zM11 11h1v-1h2v1h1v2h-1v1h-2v-1h-1z',
  ],
  frost: ['#82cfff', 'frost'],
  ember: ['#ff8051', 'ember'],
  toxin: ['#a3f452', 'toxin'],
  fragmentation: [
    '#6dfad1',
    'M7 1h2v2h1v2H9v3H7V5H6V3h1zM0 5h2v1h2v1h1v3H3V9H2V8H1V7H0zM14 5h2v2h-1v1h-1v1h-1v1h-2V7h1V6h2zM7 10h2v1h1v3H9v1H7v-1H6v-3h1zM1 12h3v2H1zM12 12h3v2h-3z',
  ],
  orbit: ['#ff9cef', 'orbit'],
  knockback: [
    '#ffab68',
    'M6 1h3v2h1V2h2v1h1v1h2v6h-1v2h-1v3H5v-2H4v-1H3v-1H2v-1H1V9H0V6h2v1h1v1h1V3h1V2h1zM6 4v3h1V4zM9 4v3h1V4zM12 5v2h1V5zM5 8v1h4v2h1V8z',
  ],
  mirror: ['#7deeff', 'prism'],
  echo: ['#c7a3ff', 'eclipse'],
  singularity: ['#f58bfa', 'vortex'],
  corpse: ['#ffe7c0', 'skull'],
  absolute: [
    '#73e2ff',
    'M7 0h2v2h1v2h1v5h-1v2H9v5H7v-5H6V9H5V4h1V2h1zM7 3v5h1V3zM0 5h1v1h2v2h1v2h1v2h1v3H4v-1H3v-1H2v-2H1V9H0zM16 5h-1v1h-2v2h-1v2h-1v2h-1v3h2v-1h1v-1h1v-2h1V9h1z',
  ],
  inferno: [
    '#ff7552',
    'M8 0h2v1h1v2h1v3h1V4h1v2h1v2h1v4h-1v2h-2v1h-2v1H5v-1H3v-1H1v-2H0V9h1V7h1V5h1v3h1V6h1V4h2V3h1zM7 6v3H6v2H5v2h1v1h4v-1h1v-3h-1v1H9V8H8V6z',
  ],
  overcharge: [
    '#fff278',
    'M6 0h4v2h2v1h2v2h1v2h1v3h-2V6h-1V5h-1V4h-1V3H5v1H4v1H3v1H2v4H0V7h1V5h1V3h2V2h2zM8 4h3v1h-1v1H9v1h4v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H4v-2h1v-2h1v-2H3V9h1V8h1V7h1V6h1V5h1zM12 12h2v2h-2zM2 11h2v2H2z',
  ],
  vampirism: [
    '#ff5477',
    'M7 0h2v2h1v2h1v2h1v1h1v2h1v4h-1v1h-1v1h-2v1H6v-1H4v-1H3v-1H2V9h1V7h1V6h1V4h1V2h1zM5 9H4v3h1v1h1v1h2v-2H6v-1H5z',
  ],
  phantom: [
    '#9dffc5',
    'M5 0h6v1h2v2h1v2h1v10h-2v-1h-1v-1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v1H3v1H1V5h1V3h1V1h2zM4 5v4h2V5zM10 5v4h2V5z',
  ],
  celestial: ['#ffffb4', 'star'],
  reaction: [
    '#ff9363',
    'M4 0h3v1h1v2H7v1H6v2H5v2h1v1h1v1h3V8h1V7h3v1h1v1h1v3h-1v1h-1v1h-3v-1h-1v-1H7v1H6v1H5v1H2v-1H1v-1H0v-3h1V9h1V8h1V5h1V4H3V1h1zM2 10v3h3v-3zM12 9v3h2V9zM12 1h2v2h-2z',
  ],
  horizon: [
    '#d59cff',
    'M5 1h6v1h2v1h1v2h1v1h-2V5h-1V4h-2V3H6v1H4v1H3v2h5v1h4V7h4v2h-3v1H6V9H2v1H0V8h1V5h1V3h1V2h2zM1 11h2v1h1v1h2v1h4v-1h2v-2h3v1h-1v2h-1v1h-2v1H5v-1H3v-1H2v-1H1z',
  ],
}

export function modIcon(id) {
  const [color, shape] = glyphs[id]
  const glyph = techniqueGlyphs[id]
    ? `<path fill="#160d31" stroke="#160d31" stroke-width="1.5" d="${shape}"/><path fill="#7b446d" transform="translate(0 1)" d="${shape}"/><path fill-rule="evenodd" d="${shape}"/><path fill="none" stroke="#fff6bf" stroke-opacity=".8" stroke-width=".6" stroke-dasharray="2 11" d="${shape}"/>`
    : `<path fill-rule="evenodd" d="${shape}"/>`
  const svg = shape.startsWith('M')
    ? `<svg class="icon" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor">${glyph}</svg>`
    : icon(shape)
  return `<span aria-hidden="true" class="mod-glyph" style="--glyph:${color}">${svg}${strip('icons/hud/modifiers/' + id, 'mw-icon')}</span>`
}

function seal(id) {
  return `<span class="mod-seal" aria-hidden="true">
    <svg viewBox="0 0 48 40" shape-rendering="crispEdges" fill="currentColor">
      <path opacity=".4" d="M22 1h4v2h-4zM17 3h5v1h-5zM26 3h5v1h-5zM14 5h3v1h-3zM31 5h3v1h-3zM10 8h3v1h-3zM35 8h3v1h-3zM8 12h2v2H8zM38 12h2v2h-2zM7 16h1v8H7zM40 16h1v8h-1zM8 26h2v2H8zM38 26h2v2h-2zM10 31h3v1h-3zM35 31h3v1h-3zM14 34h3v1h-3zM31 34h3v1h-3zM17 36h5v1h-5zM26 36h5v1h-5zM22 37h4v2h-4z"/>
      <path d="M23 0h2v1h1v1h-1v2h-2V2h-1V1h1zM23 40v-1h-1v-1h1v-2h2v2h1v1h-1v1zM2 17h1v2h2v1H3v2H2v-2H0v-1h2zM45 17h1v2h2v1h-2v2h-1v-2h-2v-1h2zM4 12h1v1H4zM43 26h1v1h-1zM10 27h1v1h-1zM37 13h1v1h-1zM8 5h1v1H8zM39 34h1v1h-1z"/>
      <path fill="#101436" stroke="currentColor" stroke-width=".8" d="M20 7h8v2h4v3h3v4h2v8h-2v4h-3v3h-4v2h-8v-2h-4v-3h-3v-4h-2v-8h2v-4h3V9h4z"/>
      <path opacity=".16" d="M21 8h6v2h4v3h3v4h2v6h-2v4h-3v3h-4v2h-6v-2h-4v-3h-3v-4h-2v-6h2v-4h3v-3h4z"/>
      <path fill="#ffffdf" d="M14 7h1v2h2v1h-2v2h-1v-2h-2V9h2zM33 27h1v2h2v1h-2v2h-1v-2h-2v-1h2z"/>
    </svg>${modIcon(id)}${strip('icons/menu/modifiers/' + id, 'mw-seal')}</span>`
}

const categories = ['normal', 'rare', 'unique']
function tierName(tier) {
  return tier.charAt(0).toUpperCase() + tier.slice(1)
}

function caption(mod, rank, ranks) {
  const { id, max } = mod
  const next = { ...ranks, [id]: rank }
  const totals = {
    fork: `${rank + 2} bolts`,
    power: `+${Math.round(rank * POWER_PER_RANK * 100)}% damage`,
    haste: `+${Math.round(rank * HASTE_PER_RANK * 100)}% cast speed`,
    velocity: `+${rank * 15}% speed`,
    magnify: `+${rank * 15}% width`,
    crit: `${criticalChance(next)}% crit chance`,
    precision: `${(2 + 0.25 * rank).toFixed(2)}× crit damage`,
    vitality: `+${rank} ${rank === 1 ? 'heart' : 'hearts'}`,
    agility: `+${rank * 10}% move speed`,
    quickstep: `−${rank * 10}% cooldown`,
    fragmentation: `${rank * 2} shards`,
    ricochet: `${rank} ${rank === 1 ? 'bounce' : 'bounces'}`,
    orbit: `${rank} ${rank === 1 ? 'star' : 'stars'}`,
    chain: `${rank} ${rank === 1 ? 'jump' : 'jumps'}`,
    frost: `${freezeChance(next)}% freeze chance`,
  }
  return totals[id] || (rank === max ? 'Max rank' : 'Stackable')
}

function description(mod, rank, ranks) {
  // The opening unlock and subsequent upgrades grant different bolt counts.
  if (mod.id === 'fork' && rank > 1)
    return `Fire ${rank + 2} bolts in a fan. Each extra rank adds one bolt.`
  if (mod.id === 'magnify')
    return hasBlast(ranks)
      ? 'Each rank adds 15% bolt width and 5% Blast radius.'
      : 'Bolts grow 15% wider per rank. Add Blast for +5% radius per rank.'
  if (mod.id === 'blast' && ranks.magnify)
    return `Explode on impact. Amplify adds ${ranks.magnify * 5}% to Blast radius.`
  if (mod.id === 'precision' && criticalChance(ranks))
    return `Add 0.25× to crit damage per rank. Crit chance is ${criticalChance(ranks)}%.`
  if (mod.id === 'crit' && criticalChance(ranks) < 15)
    return 'Add 5% crit chance per rank. At 15%, Precision can appear.'
  if (mod.id === 'ricochet')
    return ranks.pierce
      ? 'Full power off walls. At full range, seek a nearby foe at 65% power.'
      : 'Full power off walls. On hit or at range, seek a nearby foe at 65%.'
  if (mod.id === 'absolute' && ranks.frost)
    return `Freeze chance rises to ${freezeChance({ ...ranks, absolute: 1 })}%. Frozen foes shatter on death.`
  if (mod.id === 'horizon' && ranks.fragmentation)
    return ranks.recall
      ? 'Returning bolts orbit you, then scatter shards.'
      : 'Some bolts return, orbit you, then scatter shards.'
  return mod.desc
}

function sparkle() {
  return `<span aria-hidden="true" class="mod-sparks">${Array.from(
    { length: 16 },
    (_, i) =>
      `<i style="left:${3 + ((i * 31) % 94)}%;animation-delay:${(i % 7) * 90}ms;bottom:${12 + ((i * 17) % 52)}%;"></i>`,
  ).join('')}</span>`
}

function head(kicker, heading, paused = false) {
  const label = paused ? 'Pause' : 'Back'
  return `<div class="mod-top">
    ${paused ? '<button class="square mod-exit mod-info" data-do="odds" title="Upgrade odds" aria-label="Upgrade odds">' + icon('book') + '</button>' : ''}
    <span class="mod-kicker">${icon('star')}${kicker}${icon('star')}</span>
    <h2>${heading}</h2>
    <button class="square mod-exit" data-do="${paused ? 'pause' : 'back'}" aria-label="${label}" title="${label}">${utilityIcon(paused ? 'pause' : 'close')}</button>
  </div>`
}

export function oddsPanel(level, rules = 211) {
  const rows = levelBands
    .map(
      ([start, end, ...weights]) =>
        `<tr class="${level >= start && level <= end ? 'here' : ''}"><th>${end === Infinity ? start + '+' : start + '–' + end}</th>${weights.map((n) => '<td>' + n + '%</td>').join('')}</tr>`,
    )
    .join('')
  const guarantees = [
    ...(rules === 211
      ? [
          ['5', '2 Rares · Pick 1'],
          ['15, 25…', '1 Rare'],
        ]
      : [['5, 15, 25…', '1 Rare']]),
    ['10, 20, 30…', '1 Unique'],
    ['50', 'Choose any Unique'],
    ['100', 'Claim all remaining Uniques'],
    ['Boss clear', 'Mythic or refinement'],
  ]
  return `${head(level ? 'Level ' + level : 'Grimoire', 'Upgrade odds')}
  <div class="rewards-info">
    <div><h3>Odds per regular offer</h3>
    <table><thead><tr><th>Level</th><th>Normal</th><th>Rare</th><th>Unique</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div><h3>Guaranteed choices</h3>
    <table><tbody>${guarantees.map(([levels, what]) => '<tr><th>' + levels + '</th><td>' + what + '</td></tr>').join('')}</tbody></table></div>
  </div>
  <p>On regular offers, only the first card rolls for rarity. Others are Normal while available. Rerolls keep tiers. Precision appears at 15% crit chance.</p>
  <p>Take a Mythic on waves 3, 6 and 9. Refine one every third wave after that. All upgrades last through Endless.</p>`
}

const pairHint = {
  fork: 'Pairs with Recall',
  recall: 'Pairs with Fork',
  pierce: 'Pairs with Blast',
  blast: 'Pairs with Frost',
  chain: 'Pairs with Poison',
  ricochet: 'Pairs with Pierce',
  homing: 'Pairs with Chain',
  frost: 'Pairs with Blast',
  ember: 'Pairs with Frost',
  toxin: 'Pairs with Chain',
  fragmentation: 'Pairs with Fork',
  orbit: 'Pairs with Agility',
  knockback: 'Pairs with Recall',
}
function rewardCard(mod, ranks, key, link, opening) {
  const { id, rarity, name, max } = mod
  const next = ranks[id] + 1
  if (opening && !link) link = pairHint[id]
  const rankText = opening
    ? `Rank ${ranks[id]} → ${next} / ${max}`
    : rarity === 'unique'
      ? 'One of a kind · Lasts this run'
      : max === 1
        ? 'Single rank'
        : `Rank ${next}/${max}  ·  ${caption(mod, next, ranks)}`
  return `<button class="mod-offer mod-frame mod-${rarity}" data-do="learn-${id}" data-mod-id="${id}">
    ${rewardFrame(rarity)}
    ${rarity === 'unique' ? sparkle() : ''}
    <span aria-hidden="true" class="mod-key">${key}</span>
    ${seal(id)}
    ${link ? `<span class="link-note">${link}</span>` : ''}
    <span class="mod-badge">${rarity === 'unique' ? icon('crown') : ''}${tierName(rarity)}</span>
    <span class="mod-name">${name}</span>
    <span class="mod-effect">${description(mod, next, ranks)}</span>
    <span class="mod-rank">${rankText}</span>
    ${rankBar(mod, next)}
  </button>`
}

function pageButtons(page, count) {
  return `<div class="mod-pages"><button class="square" aria-label="Previous page" data-do="modpage-${(page + count - 1) % count}">${icon('play')}</button>
    <span aria-live="polite">${page + 1} / ${count}</span>
    <button class="square" aria-label="Next page" data-do="modpage-${(page + 1) % count}">${icon('play')}</button></div>`
}

export function linkHint(spells, ranks, mod) {
  const key = spells.find((id) => sideSpells[id].links.includes(mod))
  if (!key) return ''
  const total = linkRanks(key, ranks)
  if (total >= 3) return ''
  return sideSpells[key].name + ' ' + (total + 1) + '/3' + (total === 2 ? ' ★' : '')
}

export function rewardPanel({
  level,
  ranks,
  choices,
  spells = [],
  rerolls = 0,
  kind = 'level',
  page = 0,
  bossLoot = false,
  rules = 0,
}) {
  const current = modRanks(ranks)
  const options = choices.map((id) => MODS[id])
  if (kind === 'all') {
    return `${head(`Level ${level} · Milestone`, 'All uniques', true)}
      <div class="mod-bounty mod-unique${options.length > 12 ? ' expanded' : ''}">${sparkle()}${options
        .map((mod) => `<span class="mod-frame">${modIcon(mod.id)}${mod.name}</span>`)
        .join('')}</div>
      <button class="btn gold mod-grant" data-do="grantall">${icon('crown')}${options.length === 1 ? 'Claim unique' : 'Claim all ' + options.length}</button>`
  }
  const choose = kind === 'choose'
  const milestone = choose || (kind === 'level' && level % 5 === 0)
  const opening = rules === 211 && level === 5 && kind === 'level'
  const kicker =
    rules === 211 && level === 10 && kind === 'level'
      ? 'Lv 10 · Evolve next'
      : bossLoot
        ? `Level ${level} · Mythic next`
        : kind === 'chest'
          ? 'Treasure chest'
          : `Level ${level}${milestone ? ' · Milestone' : ''}`
  const pages = Math.ceil(options.length / 3)
  const start = choose ? Math.min(page, pages - 1) * 3 : 0
  const mayRoll = rerolls > 0 && canReroll(current, kind, choices)
  const footer = choose
    ? pages > 1
      ? pageButtons(page, pages)
      : ''
    : `<button class="btn mod-reroll" data-do="reroll" ${mayRoll ? '' : 'disabled'}>${icon('swap')}Reroll · ${rerolls} left</button>`
  return `${head(kicker, choose ? 'Choose any unique' : 'Choose an upgrade', true)}
    <div class="mod-offers">${options
      .slice(start, start + 3)
      .map((mod, i) => rewardCard(mod, current, i + 1, linkHint(spells, current, mod.id), opening))
      .join('')}</div>
    ${footer}`
}

function slot(mod, value, i, selected) {
  const rank = value > 0 ? (mod.max === 1 ? icon('check') : value) : ''
  return `<button data-do="modpage-${i}" data-mod-id="${mod.id}" class="mod-slot ${value ? 'mod-active' : ''}" aria-label="${mod.name}, rank ${value} of ${mod.max}" aria-pressed="${selected}">
    ${modIcon(mod.id)}
    <span class="mod-label">${mod.name}</span>
    ${rank ? `<span class="mod-counter">${rank}</span>` : ''}
  </button>`
}

function inspector(mod, ranks, editable) {
  const { id, name, max } = mod
  const value = ranks[id]
  const state = max === 1 ? (value ? 'Equipped' : 'Not equipped') : `Rank ${value}/${max}`
  return `<div class="mod-inspector mod-frame">
    ${seal(id)}
    <div class="mod-details" aria-live="polite">
      <span class="mod-name">${name}</span>
      <span class="mod-effect">${description(mod, value, ranks)}</span>
    </div>
    <div class="mod-stepper">
      ${editable ? `<button class="square" data-do="minus-${id}" ${value === 0 ? 'disabled' : ''} aria-label="Decrease ${name} rank">−</button>` : ''}
      <span>${state}${rankBar(mod, value)}</span>
      ${editable ? `<button class="square" data-do="plus-${id}" ${value === max ? 'disabled' : ''} aria-label="Increase ${name} rank">+</button>` : ''}
    </div>
  </div>`
}

export function modPanel({
  ranks,
  category = 'normal',
  page = 0,
  editable = false,
  saved = false,
}) {
  const current = modRanks(ranks)
  const modifiers = rankIds(current).map((id) => MODS[id])
  const list = modifiers.filter((mod) => mod.rarity === category)
  const selected = list[page] || list[0]
  const owned = (mods) => mods.filter((mod) => current[mod.id] > 0).length
  const count = owned(modifiers)
  const tabs = categories
    .map((tier) => {
      const mods = modifiers.filter((mod) => mod.rarity === tier)
      return `<button class="mod-${tier} mod-cat" data-do="modcat-${tier}" aria-pressed="${tier === category}">${tierName(tier)} <span>${owned(mods)}/${mods.length}</span></button>`
    })
    .join('')
  const maxed = modifiers.every((mod) => current[mod.id] === mod.max)
  const actions = editable
    ? `<div class="mod-actions">
    <button class="btn" data-do="modall" ${maxed ? 'disabled' : ''}>Max all</button>
    <button class="btn" data-do="modclear" ${!count ? 'disabled' : ''}>Clear</button>
    <button class="btn" data-do="modsave">Save</button>
    <button class="btn" data-do="modload" ${saved ? '' : 'disabled'}>Load</button>
    <button class="btn gold" data-do="modapply">${icon('check')}Apply</button>
  </div>`
    : ''
  return `${head(`${count}/${modifiers.length} equipped`, editable ? 'Edit modifiers' : 'Modifiers')}
    <div class="mod-tabs">${tabs}</div>
    <div class="mod-workspace mod-${category}">
      <div class="mod-grid${list.length > 12 ? ' expanded' : ''}">${list.map((mod, i) => slot(mod, current[mod.id], i, mod === selected)).join('')}</div>
      ${inspector(selected, current, editable)}
    </div>
    ${actions}`
}
