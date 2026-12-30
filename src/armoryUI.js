import { heroPortrait } from './heroArt.js'
import { isMelee } from './melee.js'
import { weaponFor, weaponsFor } from './weapons.js'
import { showcases } from './showcases.js'
import { weaponIcon } from './uiArt.js'
import { awakeningLevels, trials } from './armory.js'
import { sideSpells, linkRanks, isLinked, slotLevels, slotOpen } from './sideSpells.js'
import { PACTS, pactBonus, pactHealth, pactSpeed } from './pacts.js'
import { HEROES } from './heroes.js'
import { MODS } from './modifiers.js'
import { modIcon } from './modUI.js'
import { icon } from './icons.js'
import './armory.css'

const spellIcon = (id) => modIcon(sideSpells[id].glyph)
const pactLabel = (n) => n + (n === 1 ? ' pact' : ' pacts')
const links = (id) => sideSpells[id].links.map((key) => MODS[key].name).join(' · ')

export function armoryEntry(hero, gear, pacts) {
  const w = weaponFor(hero, gear.weapon)
  return `<button class="gear-entry" data-do="armory" style="--tone:${w.color}">
    ${weaponIcon(w.id, 'hud')}<span><strong>${w.name}</strong><small>${pacts ? pactLabel(pacts.length) + ' · Campaign' : gear.awakened ? 'Awakened' : 'Base weapon'}</small></span>
    <span class="side-pair">${gear.sideSpells.map(spellIcon).join('')}</span>
    <b>Armory ${icon('play')}</b></button>`
}

const trialText = (tier) => {
  if (tier === trials.length) return 'Fully tempered · Earned all three marks.'
  const { wave, pacts } = trials[tier]
  return `Clear wave ${wave}${pacts ? ' with ' + pactLabel(pacts) : ''} to awaken at Lv ${awakeningLevels[tier + 1]} next run.`
}

function weaponPane(gear, armory, sandbox) {
  const w = weaponFor(gear.hero, gear.weapon)
  const tier = armory.temper[w.id] || 0
  const rack = weaponsFor(gear.hero)
    .map(
      (item) => `<button class="weapon-pick" style="--tone:${item.color}"
    aria-pressed="${w.id === item.id}" data-do="weapon-${item.id}">${weaponIcon(item.id)}<strong>${item.name}</strong></button>`,
    )
    .join('')
  const trial = sandbox
    ? `<div class="demo-line"><button class="wake-switch" data-do="awakening" aria-pressed="${gear.awakened}">Awakening <b>${gear.awakened ? 'On' : 'Off'}</b></button><button data-do="showcase">Load ${showcases[w.id].name} build</button></div>`
    : `<div class="temper"><div>${[1, 2, 3].map((n) => `<span class="${n <= tier ? 'lit' : ''}">${icon('star')}</span>`).join('')}<strong>Temper ${tier}/3</strong></div><p>${trialText(tier)}</p></div>`
  return `<div class="weapon-rack">${rack}</div>
    <div class="arm-showcase" style="--tone:${w.color}">
      <div class="arm-art"><img class="weapon-icon" alt="${HEROES[gear.hero].name} with ${w.name}" src="${heroPortrait(gear.hero, w.id)}"><span>${w.power} power · ${isMelee(w.id) ? 'Melee' : '×' + w.speed + ' bolt speed'}</span></div>
      <div class="arm-copy" aria-live="polite">
        <h3>${w.name}</h3><p>${w.description}</p>
        <strong>${icon('star')} Awakening · ${sandbox ? (gear.awakened ? 'Active' : 'Off') : 'Lv ' + awakeningLevels[tier]}</strong>
        <p>${w.surge}</p>
      </div>
    </div>${trial}`
}

function spellsPane(gear, slot, sandbox) {
  const id = gear.sideSpells[slot]
  const spell = sideSpells[id]
  const slots = gear.sideSpells
    .map(
      (key, i) => `<button class="art-slot" aria-pressed="${slot === i}" data-do="spellslot-${i}">
    ${spellIcon(key)}<span><small>${sandbox ? 'Slot ' + (i + 1) : 'Lv ' + slotLevels[i]} · Auto</small>${sideSpells[key].name}</span></button>`,
    )
    .join('')
  const list = Object.entries(sideSpells)
    .map(
      ([
        key,
        item,
      ]) => `<button class="art-pick" aria-pressed="${id === key}" data-do="sidespell-${key}">
    ${spellIcon(key)}<span>${item.name}</span>${gear.sideSpells.includes(key) ? `<b>${gear.sideSpells.indexOf(key) + 1}</b>` : ''}</button>`,
    )
    .join('')
  return `<div class="art-slots">${slots}</div><div class="spell-rack">${list}</div>
    <div class="arm-copy spell-copy" style="--tone:${spell.color}" aria-live="polite">
      <h3>${spell.name} · ${spell.cooldown}s</h3><p>${spell.text}</p>
      <strong>${links(id)}</strong>
      <p>At 3 combined ranks · ${spell.boost}</p>
    </div>`
}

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
    <p>Each pact adds ${pactHealth}% enemy health and ${pactSpeed}% speed. Applies to new Campaigns.</p></div>`
}

export function armoryPanel({ gear, section, slot, sandbox }, armory, { btn, close }) {
  const tabs = { weapons: 'Weapons', spells: 'Side spells' }
  if (!sandbox) tabs.pacts = `Pacts · ${gear.pacts.length}`
  const tabRow = Object.entries(tabs)
    .map(
      ([key, label]) =>
        `<button class="arm-tab" data-do="gearpage-${key}" aria-pressed="${key === section}">${label}</button>`,
    )
    .join('')
  const content =
    section === 'weapons'
      ? weaponPane(gear, armory, sandbox)
      : section === 'spells'
        ? spellsPane(gear, slot, sandbox)
        : pactPane(gear.pacts)
  return `${close}<h2>${HEROES[gear.hero].name}’s armory</h2>
    <div class="arm-tabs">${tabRow}</div>
    <div class="arm-content">${content}</div>
    <div class="arm-footer">${btn('back', 'Cancel')}${btn('equip', sandbox ? 'Use in preset' : 'Equip ' + HEROES[gear.hero].name, 'check', 'gold')}</div>`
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
  return `${close}<h2>My armory</h2>
    <div class="arm-copy live-weapon" style="--tone:${w.color}"><img class="weapon-icon" alt="" src="${heroPortrait(run.hero, w.id)}">
    <div><h3>${w.name}</h3><p>${w.description}</p><p><strong>${run.awakened ? 'Awakened' : run.sandbox ? 'Off' : 'Lv ' + awakeningLevels[run.temper]}</strong> · ${w.surge}</p></div></div>
    <div class="active-spells">${cards}</div>
    ${run.pacts?.length ? `<p>+${pactBonus(run.pacts)}% · ${run.pacts.map((id) => PACTS[id].name).join(' · ')}</p>` : ''}
    ${btn('back', 'My build', 'book', 'gold')}`
}
