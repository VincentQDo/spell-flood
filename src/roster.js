import { HEROES } from './heroes.js'
import { MODS, activeMods, starterRanks } from './modifiers.js'
import { modIcon } from './modUI.js'
import { icon } from './icons.js'
import './roster.css'

export const banner = { hero: 1, ranger: 5, knightess: 3, kitsune: 5, tempest: 6 }

export function portrait(id, asset, cls = '') {
  return `<i aria-hidden="true" class="avatar ${cls}" style="background-image:url('${asset('sprites/' + id + '.png')}')"></i>`
}

export function roster(id, progress, { asset, btn, close, key, note }) {
  const hero = HEROES[id],
    wins = progress[id] || {}
  const crew = Object.entries(HEROES)
    .map(
      ([k, h]) =>
        `<button style="--hero:${h.color}" aria-pressed="${k === id}" data-do="choose-${k}">${portrait(k, asset)}${h.name}${progress[k]?.ascended ? icon('crown') : ''}</button>`,
    )
    .join('')
  const marks = `<span class="${wins.campaign ? 'earned' : ''}">${icon('crown')} Campaign wins · ${wins.campaign || 0}</span>`
  return `${close}<h2>Choose your hero</h2>
    <div class="crew fill">${crew}</div>
    <div class="profile fill" style="--hero:${hero.color}">
      <div class="altar" style="--backdrop:url('${asset('arena/zone' + banner[id] + '.png')}')">
        <div class="eyebrow">${hero.title}</div>
        <div class="seal">${portrait(id, asset, 'showpiece')}</div>
        <div class="signature">${activeMods(starterRanks(hero.pair))
          .map((r) => `<span >${modIcon(r)} ${MODS[r].name}</span>`)
          .join(' + ')}</div>
      </div>
      <div class="identity"><h3>${hero.name} ${wins.ascended ? icon('crown') : ''}</h3>
        <div class="trait"><strong>Passive</strong><p>${hero.passive}</p></div>
        <div class="trait"><strong>${hero.skill}</strong> <kbd>${key}</kbd> <small>${hero.cooldown}s</small><p>${hero.desc}</p></div>
      </div>
    </div>
    <div class="achievements fill"><div class="row">${marks}</div><p>${wins.ascended ? 'Ascended · Your hero wears a celestial crown.' : 'Beat the campaign with ' + hero.name + ' to earn a crown in battle.'}</p></div>
    <div class="spread row fill rosterfoot"><p>${note}</p>${btn('recruit', 'Choose ' + hero.name, 'check', 'gold')}</div>`
}
