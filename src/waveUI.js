import { heavyAttacks, SIGIL_PERCENT, FINAL_WAVE, killGoal } from './campaignPacing.js'
import { wavePlan } from './sim.js'
import { formationFor } from './formations.js'
import { icon } from './icons.js'
import { rewardCard, rewardOffer, activeRewards, MYTHICS } from './rewards.js'
import { mythicPreview } from './mythicUI.js'
import { linkHint, modIcon } from './modUI.js'
import { MODS } from './modifiers.js'
import { treasureIcon } from './treasureArt.js'
import { rewardFrame, utilityIcon } from './uiArt.js'
import './waveUI.css'

// The Grimoire and the reward preview share names and advice. Order by
// threat for the preview, which only samples types present in the wave.
export const foes = [
  ['wisp', 'Ember imp', 'Circle around the pack.'],
  ['bat', 'Duskwing', 'Turn as it cuts across your path.'],
  ['brute', 'Ironhorn', 'Dodge its charge sideways.'],
  ['archer', 'Hollow bow', 'Sidestep its red sight line.'],
  ['mage', 'Hex keeper', 'Leave the marked circles.'],
  ['knight', 'Oathbreaker', 'Dodge across its charge.'],
  ['king', 'Ash King', 'Follow the gap in the crown sweep.'],
]
export const specialists = [
  ['burrower', 'Rift maw', 'Escape the circle before it erupts.'],
  ['gunner', 'Stingtail', 'Slip between its three shots.'],
  [
    'warder',
    'Shield crab',
    'Shoot from outside. It shields allies until half health. Chill or Starfall disables it.',
  ],
  ['summoner', 'Bone cantor', 'Stop it before the portals open.'],
]
const priority = [
  ...foes.slice(5).reverse(),
  ...specialists.slice().reverse(),
  ...foes.slice(0, 5).reverse(),
]
function forecast(run, asset) {
  const wave = run.wave + 1
  const plan = wavePlan(run.seed, wave, run.finalWave)
  const present = new Set(plan.map((e) => e.type))
  const featured = priority.filter(([id]) => present.has(id)).slice(0, 3)
  const group = formationFor(run.seed, wave)
  const first = featured[0]
  const danger = heavyAttacks(run, wave)
  const advice = danger
    ? 'Charges and circles cost 2 hearts.'
    : wave === 6
      ? 'Reverse to escape Shield Flare.'
      : first?.[2]
  const hint = wave === 7 ? 'Starfall drops crab shields for 4s.' : group.hint
  const boss = first && ['knight', 'king'].includes(first[0])
  const goal = !run.objectives
    ? ''
    : boss && wave <= run.finalWave
      ? `${killGoal(wave)} kills → ${first[1]}`
      : `${killGoal(wave)} kills${boss ? ' + all bosses' : ''}`
  const tip = boss ? (goal ? advice : first[1] + ' · ' + advice) : hint
  const portraits = featured
    .map(
      ([id, name]) =>
        `<span title="${name}" class="threat"><i class="foe" style="background-image:url('${asset('sprites/' + id + '.png')}')"></i>${name}</span>`,
    )
    .join('')
  return `<div class="forecast">
    <div><strong>Wave ${wave} · ${goal || group.name}</strong>
    <p>${goal ? group.name + ' · ' : ''}${tip}</p></div>
    <div class="threats">${portraits}</div>
  </div>`
}

function cardView(run, id, index) {
  const card = rewardCard(run, id)
  const mythic = Object.hasOwn(MYTHICS, id)
  const mod = MODS[id]
  const link = mod && linkHint(run.sideSpells, run.mods, id)
  const tier = card.rarity[0].toUpperCase() + card.rarity.slice(1)
  const rank = card.rank - 1 + ' → ' + card.rank + (card.max ? '/' + card.max : '')
  return `<button data-do="claim-${id}" data-wave="${run.wave}" data-receipt="${run.rewards.receipt}"
    class="prize" style="--jewel:${card.color};--delay:${index * 55}ms">
    ${rewardFrame(mythic ? 'relic' : card.rarity)}
    <span class="prize-key" aria-hidden="true">${index + 1}</span>
    <span class="prize-icon">${mod ? modIcon(id) : treasureIcon(card)}</span>
    <span class="prize-details">
      <strong>${card.name}</strong>
      <span>${card.desc}</span>
      <small>${tier} · ${mythic ? card.style + ' · ' : ''}<b class="prize-rank">Rank ${rank}</b>${link ? ' · <b class="prize-link">' + link + '</b>' : ''}</small>
    </span>
  </button>`
}

export function wavePanel(run, { asset, number }) {
  const offer = rewardOffer(run)
  const slots = run.rewards.relics
  const victory = offer.kind === 'victory'
  const title = {
    victory: 'The Ash King falls',
    mythic: 'Choose a Mythic',
    improve: 'Refine a Mythic',
    upgrade: 'Grow your spell',
  }[offer.kind]
  const featured = run.rewards.victoryMythic ?? slots.at(-1)
  const bounty = run.huntWon && run.rewards.bounties && !victory
  const label = bounty
    ? (run.schedule[run.huntIndex].type === 'king' ? 'Ash King' : 'Oathbreaker') + ' slain · +1,000'
    : 'Wave ' + run.wave + ' cleared' + (run.waveHits === 0 ? ' · Flawless +150' : '')
  const preview = victory || slots.length || offer.choices.some((id) => Object.hasOwn(MYTHICS, id))
  const pick = offer.kind === 'mythic' ? 'Slot ' + (slots.length + 1) + '/3' : 'Pick one'
  return `<div class="prize-top">
    <button class="prize-tool" data-do="build" aria-label="My build">${icon('fork')}<span>Build</span></button>
    <div><div class="prize-label">${label}</div>
    <h2>${title}</h2></div>
    <button class="prize-tool" data-do="pause" aria-label="Pause">${utilityIcon('pause')}</button>
  </div>
  <div class="prize-stats">${bounty ? `<b class="compact-sigil">Boss Sigil · +${SIGIL_PERCENT}% damage</b>` : ''}<span>${icon('heart')}${run.player.hp}/${run.player.maxHp}</span><span>Level ${run.level}</span><span>${number(run.score)} pts</span>
    ${preview ? `<button class="prize-tool see-mythics" data-do="gallery" aria-label="Preview Mythics">${icon('play')} ${slots.length}/3</button>` : ''}</div>
  <div class="prize-prompt${bounty ? ' sigil-earned' : ''}">${bounty ? 'Boss Sigil · +' + SIGIL_PERCENT + '% damage this run' : victory ? 'Victory secured' : pick + ' · Lasts this run'}</div>
  ${
    victory
      ? `${mythicPreview(featured, run.rewards.ranks[featured])}
    <div class="victory-actions">
    <p>${slots.map((id) => MYTHICS[id].name).join(' · ')}<br>Keep this build in Endless. A new run starts fresh.</p>
    <button data-do="finish">Finish run</button>
    <button data-do="next">Continue to Endless ${icon('play')}</button></div>`
      : `<div class="prize-list">${offer.choices.map((id, i) => cardView(run, id, i)).join('')}</div>
    ${forecast(run, asset)}`
  }`
}

export function rewardSummary(run) {
  const recent = activeRewards(run).at(-1)
  return recent ? `<span class="ready-loot">${treasureIcon(recent)}${recent.name}</span>` : ''
}

export function rewardIndex(page, finalWave = FINAL_WAVE) {
  const entries = page
    ? Object.values(MYTHICS)
    : Object.values(MODS).filter((m) => m.rarity === 'normal' && !['reach', 'heavy'].includes(m.id))
  const tip = page
    ? finalWave === FINAL_WAVE
      ? `Bosses grant +${SIGIL_PERCENT}% damage each through wave ${FINAL_WAVE}. Pick Mythics on 3, 6 and 9, then refine one every third wave.`
      : 'Pick Mythics on waves 3, 6 and 9. Refine one every third wave in Endless.'
    : 'Each clear offers attack, defense and a pick for your build while available. Three linked ranks boost a side spell. Start fresh each run.'
  return `<header><button class="prize-tool" data-do="back" aria-label="Back">${icon('close')}</button>
    <h2>${page ? 'Mythics' : 'Wave ranks'}</h2><button class="prize-tool" data-do="catalog-${1 - page}">${page ? 'Ranks' : 'Mythics'}</button></header>
    <p>${tip}</p><div class="reward-examples" role="region" aria-label="Reward effects" tabindex="0">${entries
      .map(
        (card) =>
          `<div style="--jewel:${card.color || '#a0efff'}">${page ? treasureIcon(card) : modIcon(card.id)}<span><b>${card.name}</b>${card.desc}</span></div>`,
      )
      .join('')}</div>`
}
