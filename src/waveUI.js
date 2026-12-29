import { wavePlan } from './sim.js'
import { formationFor } from './formations.js'
import { icon } from './icons.js'
import { rewardCard, rewardOffer, activeRewards, TREASURES, RELICS } from './rewards.js'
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
  ['king', 'Ash King', 'Watch for faster attacks at half health.'],
]
export const specialists = [
  ['burrower', 'Rift maw', 'Escape the circle before it erupts.'],
  ['gunner', 'Stingtail', 'Slip between its three shots.'],
  ['warder', 'Shield crab', 'Slow it to disable its shield aura.'],
  ['summoner', 'Bone cantor', 'Stop it before the portals open.'],
]
const priority = [
  ...foes.slice(5).reverse(),
  ...specialists.slice().reverse(),
  ...foes.slice(0, 5).reverse(),
]
function forecast(run, asset) {
  const wave = run.wave + 1
  const plan = wavePlan(run.seed, wave)
  const present = new Set(plan.map((e) => e.type))
  const featured = priority.filter(([id]) => present.has(id)).slice(0, 3)
  const group = formationFor(run.seed, wave)
  const first = featured[0]
  const portraits = featured
    .map(
      ([id, name]) =>
        `<span title="${name}" class="threat"><i class="foe" style="background-image:url('${asset('sprites/' + id + '.png')}')"></i>${name}</span>`,
    )
    .join('')
  return `<div class="forecast">
    <div><strong>Wave ${wave} · ${group.name}</strong>
    <p>${first && ['knight', 'king'].includes(first[0]) ? first[1] + ' · ' + first[2] : group.hint}</p></div>
    <div class="threats">${portraits}</div>
  </div>`
}

const risk = new Set(['blood', 'grimoire', 'crown'])
function cardView(run, id, index, relic) {
  const card = rewardCard(run, id)
  return `<button data-do="claim-${id}" data-wave="${run.wave}" class="prize" style="--jewel:${card.color};--delay:${index * 55}ms">
    ${rewardFrame(relic ? 'relic' : 'treasure')}
    <span class="prize-key" aria-hidden="true">${index + 1}</span>
    <span class="prize-icon">${treasureIcon(card)}</span>
    <span class="prize-details">
    ${risk.has(id) ? '<small>Trade-off</small>' : ''}
    <strong>${card.name}</strong><span>${card.desc}</span></span>
  </button>`
}

export function wavePanel(run, { asset, number, temper }) {
  const offer = rewardOffer(run)
  const relic = offer.kind === 'relic'
  const victory = offer.kind === 'victory'
  const legacy = offer.kind === 'legacy'
  const heading = victory
    ? 'The Ash King falls'
    : legacy
      ? 'Wave complete'
      : relic
        ? 'Choose a Relic'
        : 'Choose a treasure'
  const slots = run.rewards.relics.length
  const subtitle = relic
    ? 'For this run · Slot ' + (slots + 1) + ' of 3'
    : victory
      ? 'Your victory is secure.'
      : legacy
        ? 'Previous rules · Rewards collected'
        : 'Pick one · Move when ready'
  return `<div class="prize-top">
    <button class="prize-tool" data-do="build" aria-label="My build">${icon('fork')}<span>Build</span></button>
    <div><div class="prize-label">Wave ${run.wave} cleared${run.waveHits === 0 ? ' · Flawless +150' : ''}</div>
    <h2>${heading}</h2></div>
    <button class="prize-tool" data-do="pause" aria-label="Pause">${utilityIcon('pause')}</button>
  </div>
  <div class="prize-stats"><span>${icon('heart')}${run.player.hp}/${run.player.maxHp}</span><span>Level ${run.level}</span><span>${number(run.score)} pts</span></div>
  ${temper ? `<div class="temper-note">${temper}</div>` : ''}
  <div class="prize-prompt">${subtitle}</div>
  ${
    offer.choices.length
      ? `<div class="prize-list">${offer.choices.map((id, i) => cardView(run, id, i, relic)).join('')}</div>`
      : `<div class="victory-actions">${
          victory
            ? `<div class="victory-seal">${icon('crown')}</div>
      <p>Finish here or carry your build into Endless.${run.rewards.legacy ? '' : ' Continue to choose a Relic.'}</p>
      <button data-do="finish">Finish</button>`
            : ''
        }
      <button data-do="next">${victory ? 'Continue' : 'Next wave'} ${icon('play')}</button>
    </div>`
  }
  ${forecast(run, asset)}`
}

export function rewardSummary(run) {
  const active = activeRewards(run)
  const recent =
    active.find((c) => c.id === run.rewards.treasure) ||
    active.find((c) => c.id === run.rewards.relics.at(-1))
  return recent ? `<span class="ready-loot">${treasureIcon(recent)}${recent.name}</span>` : ''
}

export function rewardIndex(page) {
  const entries = page ? RELICS : TREASURES
  const other = page ? 'Treasures' : 'Relics'
  const tip = page
    ? 'Choose at waves 3 and 6. Continue after wave 9 for a third. Keep them for this run.'
    : 'Choose one after ordinary waves in place of a free heart. Heroes under Drought cannot take a Chalice.'
  return `<header><button class="prize-tool" data-do="back" aria-label="Back">${icon('close')}</button>
    <h2>${page ? 'Relics' : 'Treasures'}</h2><button class="prize-tool" data-do="catalog-${1 - page}">${other}</button></header>
    <p>${tip}</p><div class="reward-examples" role="region" aria-label="Reward effects" tabindex="0">${Object.values(
      entries,
    )
      .map(
        (card) =>
          `<div style="--jewel:${card.color}">${treasureIcon(card)}<span><b>${card.name}</b>${card.desc}</span></div>`,
      )
      .join('')}</div>`
}
