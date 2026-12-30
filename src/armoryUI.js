import { heroPortrait } from './heroArt.js'
import { weaponFor } from './weapons.js'
import { awakeningLevel } from './armory.js'
import { sideSpells, linkRanks, isLinked, slotLevels, slotOpen } from './sideSpells.js'
import { PACTS, pactBonus, pactHealth, pactSpeed } from './pacts.js'
import { MODS } from './modifiers.js'
import { modIcon } from './modUI.js'
import { icon } from './icons.js'
import './armory.css'

const spellIcon = (id) => modIcon(sideSpells[id].glyph)
const links = (id) => sideSpells[id].links.map((key) => MODS[key].name).join(' · ')

function pactPane(ids) {
  return `<div class="pact-list">${Object.entries(PACTS)
    .map(
      ([id, pact]) =>
        `<button class="pact-card" data-do="pact-${id}" aria-pressed="${ids.includes(id)}">
      <strong>${icon(ids.includes(id) ? 'check' : 'skull')}${pact.name}<b>+${pact.bonus}%</b></strong><p>${pact.description}</p>
    </button>`,
    )
    .join('')}</div>
    <div class="pact-total"><strong>+${pactBonus(ids)}% kill XP and points</strong>
    <p>Each pact adds ${pactHealth}% enemy health and ${pactSpeed}% speed. Current runs keep their pacts.</p></div>`
}

export function orinPanel(ids, { btn, close }) {
  return `${close}<h2>Orin · Moonwell Rod</h2>
    <div class="arm-copy live-weapon" style="--tone:#c59aff">
      <img class="weapon-icon" src="${heroPortrait('hero', 'astrolabe')}" alt="">
      <div><h3>Starfall · 10s</h3>
      <p>Fire three rings of your spell. A perfect dash restores 2s of cooldown.</p>
      <strong>Lv 3 Backdraft · Lv 7 Comet Well · Lv 10 Awakening</strong>
      <p>Once awakened, every fourth cast drops a star.</p></div>
    </div>
    <div class="eyebrow">Optional pacts · Next campaign</div>
    ${pactPane(ids)}
    <div class="arm-footer">${btn('back', 'Cancel')}${btn('savepacts', 'Done', 'check', 'gold')}</div>`
}

export function equipmentInfo(run, { btn, close }) {
  const w = weaponFor(run.hero, run.weapon)
  const cards = run.sideSpells
    .map((id, index) => {
      const spell = sideSpells[id]
      const open = slotOpen(run, index)
      const linked = isLinked(id, run.mods)
      const status = !open
        ? 'Lv ' + slotLevels[index]
        : run.sideTimers[index] > 0.21
          ? run.sideTimers[index].toFixed(1) + 's'
          : 'Ready'
      return `<div class="arm-copy" style="--tone:${spell.color}"><h3>${spellIcon(id)}${spell.name}<b>${status}</b></h3>
      <p>${spell.text} (${spell.cooldown}s)</p>
      <strong>${linked ? 'Linked' : Math.min(linkRanks(id, run.mods), 3) + '/3'} · ${links(id)}</strong><p>${spell.boost}</p></div>`
    })
    .join('')
  return `${close}<h2>Moonwell Rod</h2>
    <div class="arm-copy live-weapon" style="--tone:${w.color}"><img class="weapon-icon" alt="" src="${heroPortrait(run.hero, w.id)}">
    <div><h3>${w.name}</h3><p>${w.description}</p><p><strong>${run.awakened ? 'Awakened' : run.sandbox ? 'Off' : 'Lv ' + awakeningLevel}</strong> · ${w.surge}</p></div></div>
    <div class="active-spells">${cards}</div>
    ${run.pacts?.length ? `<p>+${pactBonus(run.pacts)}% · ${run.pacts.map((id) => PACTS[id].name).join(' · ')}</p>` : ''}
    ${btn('back', 'My build', 'book', 'gold')}`
}
