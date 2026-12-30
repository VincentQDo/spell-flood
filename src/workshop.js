import { crowdSizes } from './wildlands.js'
import {
  activeMods,
  maxRanks,
  maxMelee,
  maxFor,
  hasTechniques,
  rankIds,
  modRanks,
  attackSummary,
} from './modifiers.js'
import { RUNES } from './sim.js'
import { HEROES } from './heroes.js'
import { icon } from './icons.js'
import { abilityArt } from './hudArt.js'
import { utilityIcon } from './uiArt.js'
import { rows } from './spellArt.js'
import './workshop.css'
import { showcases } from './showcases.js'
import { armoryEntry } from './armoryUI.js'

export function sandboxTools(slow, touch) {
  return `<button class="plate row loadouts" data-do="workshop">${utilityIcon('tools')}Presets${touch ? '' : '<kbd>F2</kbd>'}</button>
 <button class="plate row" id="nova" data-do="nova" title="Nova · Fire your full build in a ring" aria-label="Cast Nova">${abilityArt('nova', icon('nova'))}<span id="novaText">Nova</span>${touch ? '' : '<kbd>Enter</kbd>'}<i></i></button>
 <button class="plate row" id="pace" data-do="pace" title="Toggle slow motion" aria-label="Toggle slow motion" aria-pressed="${slow}">${utilityIcon('clock')}<span id="paceLabel">${slow ? '0.35×' : '1×'}</span></button>`
}

export const bolt = (id) =>
  `<i class="mini-shot" aria-hidden="true" style="--rows:${rows.length};--index:${rows.indexOf(id)};--tone:${RUNES[id].color}"></i>`
// Each preset is a full rank snapshot. Applying one also clears absent effects.
export const presets = [
  ['Boomerang', 'recall', { fork: 1, recall: 1, blast: 3, pierce: 1 }],
  [
    'Stormsplitter',
    'chain',
    { fork: 4, chain: 5, homing: 2, velocity: 3, echo: 1, mirror: 1, overcharge: 1 },
  ],
  [
    'Winter Spiral',
    'frost',
    { fork: 2, frost: 5, blast: 2, singularity: 1, absolute: 1, homing: 3 },
  ],
  ['Starfall', 'prism', { fork: 5, haste: 3, crit: 10, precision: 4, celestial: 1, echo: 1 }],
  ['Venom Bloom', 'toxin', { fork: 2, toxin: 5, blast: 3, corpse: 1, reaction: 1, vampirism: 1 }],
  ['Solar Flare', 'ember', { fork: 3, ember: 5, pierce: 1, blast: 3, inferno: 1, phantom: 1 }],
  [
    'Gravity Well',
    'vortex',
    { fork: 3, blast: 5, knockback: 2, singularity: 1, horizon: 1, recall: 1, orbit: 5 },
  ],
  [
    'Shattershot',
    'ricochet',
    { fork: 3, ricochet: 4, velocity: 5, fragmentation: 3, homing: 2, frost: 3, absolute: 1 },
  ],
  [
    'Phantom Tide',
    'orbit',
    { fork: 4, mirror: 1, orbit: 4, haste: 5, phantom: 1, pierce: 1, echo: 1 },
  ],
  ['All 34 max', 'blast', maxRanks],
].map(([name, art, ranks]) => ({ name, art, mods: modRanks(ranks) }))

const ultimate = presets.at(-1)
const namedBuilds = [...presets, ...Object.values(showcases)]
const maxName = (mods) => 'All ' + rankIds(mods).length + ' max'
export function presetRanks(index, hero) {
  const choice = presets[index]
  return modRanks(choice === ultimate ? maxFor(hero) : choice.mods, hero)
}
export function presetName(mods) {
  const melee = hasTechniques(mods)
  if (melee && rankIds(mods).every((id) => mods[id] === maxMelee[id])) return maxName(mods)
  return (
    namedBuilds.find(
      (p) =>
        (!melee || p !== ultimate) &&
        (melee || !hasTechniques(p.mods)) &&
        rankIds(mods).every((id) => (p.mods[id] || 0) === (mods[id] || 0)),
    )?.name || 'Custom'
  )
}

export function workshop(draft, { close, btn, touch, hasKey, portrait, asset }, restart) {
  const current = presetName(draft.mods)
  const picks = presets
    .map(({ name, art }, i) => {
      if (presets[i] === ultimate) name = maxName(draft.mods)
      const key = (i + 1) % 10
      return `<button class="spellpick" data-do="preset-${i}" aria-pressed="${current === name}" style="--tone:${RUNES[art].color}">${bolt(art)}<span class="combo">${name}</span>${touch || hasKey('Digit' + key) ? '' : '<kbd>' + key + '</kbd>'}</button>`
    })
    .join('')
  const crew = Object.entries(HEROES)
    .map(
      ([id, h]) =>
        `<button class="lab-hero" data-do="castas-${id}" aria-pressed="${draft.hero === id}" style="--hero:${h.color}">${portrait(id, asset, '', id === draft.hero ? draft.weapon : undefined)}${h.name}</button>`,
    )
    .join('')
  const choice = (key, title, options) =>
    `<div class="lab-choice"><div class="eyebrow">${title}</div><div class="lab-group">${Object.entries(
      options,
    )
      .map(
        ([id, name]) =>
          `<button class="tab" data-do="${key}-${id}" aria-pressed="${draft[key] === id}">${name}</button>`,
      )
      .join('')}</div></div>`
  const toggle = (id, name, value) =>
    `<button class="lab-toggle" data-do="${id}" aria-pressed="${value}">${name}<b>${value ? 'On' : 'Off'}</b></button>`
  return `${close}<h2>Sandbox</h2>
    <div class="lab-tags">${current} · ${activeMods(draft.mods).length} modifiers · ${attackSummary(draft.mods)}</div>
    <div class="presets fill">${picks}</div>
    <div class="lab-crew fill">${crew}</div>
    ${armoryEntry(draft.hero, draft)}
    <div class="lab-options fill">${choice('power', 'Cast power', { run: 'Standard', max: 'Boosted', chaos: 'Chaos' })}${choice('threat', 'Enemy threat', { training: 'Training', onslaught: 'Onslaught', cataclysm: 'Cataclysm' })}</div>
    <div class="lab-group lab-size fill" role="group" aria-label="Sandbox crowd size">
      <span class="eyebrow">Crowd</span>
      ${[0, ...crowdSizes].map((size) => `<button class="tab" data-do="population-${size}" aria-pressed="${!draft.legion && (draft.population || 0) === size}">${size || 'Auto'}</button>`).join('')}
    </div>
    <div class="lab-flags fill">${toggle('immortal', 'Invincible', draft.immortal)}${toggle('crowd', '2K crowd', draft.legion)}</div>
    <div class="lab-actions fill">${btn('mods', 'Edit ranks', 'tools')}${btn('apply', restart ? 'Restart & play' : 'Apply & play', 'play', 'gold')}</div>`
}
