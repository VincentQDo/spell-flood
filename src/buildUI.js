import { activeRewards, rewardDamage } from './rewards.js'
import { treasureIcon } from './treasureArt.js'
import { HEROES } from './heroes.js'
import { icon } from './icons.js'
import {
  MODS,
  modRanks,
  activeMods,
  volleySize,
  hasTechniques,
  meleeText,
  strikes,
} from './modifiers.js'
import { modIcon, rankBar } from './modUI.js'
import { surgePercent } from './progression.js'
import './buildUI.css'
import { weaponIcon } from './uiArt.js'
import { meleeShape } from './melee.js'
import { weaponFor, weaponInterval } from './weapons.js'

const tiers = [
  ['normal', 'Normal', 'Stack ranks to strengthen your build.'],
  ['rare', 'Rare', 'Change the way your attacks hit.'],
  ['unique', 'Unique', 'Each of these powers has one rank.'],
]

// Prioritize the defining behaviors of a spell on the small HUD. Full ranks
// are available with one tap, even with every modifier equipped.
const featured = ['fork', 'recall', 'blast', 'pierce', 'chain', 'mirror', 'echo', 'orbit']
export function buildButton(run, touch, keyLabel) {
  const ranks = modRanks(run.mods)
  const ids = activeMods(ranks)
  const visible = [
    ...featured.filter((id) => ranks[id]),
    ...ids.filter((id) => !featured.includes(id)),
  ].slice(0, 3)
  const count = ids.length - visible.length
  const label = 'My build, ' + ids.length + ' active modifiers'
  const summary = visible.map((id) => MODS[id].name + ' rank ' + ranks[id]).join(', ')
  const badges = visible
    .map(
      (id) =>
        `<span class="build-chip mod-${MODS[id].rarity}" title="${MODS[id].name} · Rank ${ranks[id]}">${modIcon(id)}<b>${ranks[id]}</b></span>`,
    )
    .join('')
  return `<button id="buildButton" class="plate row" data-do="build" title="${label}" aria-label="${label}${summary ? ', ' + summary : ''}">
    ${run.hero === 'tempest' ? '<span class="momentum">Build<i aria-hidden="true"></i></span>' : '<span>Build</span>'}<span class="build-chips" aria-hidden="true">${badges || icon('fork')}${count ? '<span>+' + count + '</span>' : ''}</span>
    ${!touch && keyLabel ? '<kbd>' + keyLabel + '</kbd>' : ''}<i class="castbar"></i>
  </button>`
}

const combos = [
  ['pierce', 'recall', 'Returning bolts can pass through the same pack again.'],
  ['pierce', 'blast', 'Each enemy pierced triggers another explosion.'],
  ['fork', 'recall', 'Each bolt turns back toward your current position.'],
  ['mirror', 'echo', 'Your repeat volley also fires behind you.'],
  ['frost', 'absolute', 'Frozen enemies shatter on death.'],
  ['ember', 'inferno', 'Each burn can ignite nearby foes.'],
  ['crit', 'celestial', 'More critical hits call down more stars.'],
  ['precision', 'crit', 'Your critical hits deal extra damage.'],
  ['homing', 'chain', 'Homing marks foes. Lightning hitting a mark splits into three rays.'],
  ['toxin', 'chain', 'Lightning jumps can spread venom.'],
  ['blast', 'chain', 'Hits explode and send lightning into the pack.'],
  ['blast', 'frost', 'Explode on a chilled foe to scatter ice splinters.'],
  ['ember', 'frost', 'Heat and cold combine to scald and slow the pack.'],
  ['toxin', 'blast', 'Explosions can detonate poison stacks.'],
  ['ember', 'toxin', 'Ignite a poisoned foe to trigger a second blast.'],
  ['blast', 'singularity', 'Explosions pull foes into a tighter group.'],
  ['blast', 'reaction', 'Blast kills set off another explosion.'],
  ['blast', 'recall', 'Return hits also trigger an explosion.'],
  ['recall', 'horizon', 'Returning bolts orbit you when caught.'],
  ['mirror', 'fork', 'Your rear volley fires the same fan of bolts.'],
  ['echo', 'fork', 'The delayed volley repeats the whole fan.'],
  ['homing', 'fork', 'Each bolt steers toward a target.'],
  ['haste', 'overcharge', 'Faster casts reach the charged volley sooner.'],
  ['power', 'vampirism', 'Extra damage helps you reach the healing threshold.'],
  ['agility', 'recall', 'Move sideways to sweep return shots across more foes.'],
  ['quickstep', 'recall', 'Dash sideways to redirect your returning bolts.'],
  ['magnify', 'pierce', 'Wider shots can hit more foes as they pass through.'],
]
function synergy(id, ranks) {
  const combo = combos.find(([a, b]) => (id === a && ranks[b]) || (id === b && ranks[a]))
  if (!combo) return ''
  let [a, b, text] = combo
  if (hasTechniques(ranks))
    text =
      {
        piercerecall: 'Cleave through the pack again on the return.',
        forkrecall: 'The entire fan sweeps back a second time.',
        mirrorecho: 'Delayed attacks cover your back, too.',
        recallhorizon: 'Each return leaves an orbiting star.',
        mirrorfork: 'Your rear sweep matches your forward fan.',
        echofork: 'The delayed swing repeats the full fan.',
        homingfork: 'Extend the reach of every strike in your fan.',
        hasteovercharge: 'Attack faster to reach the charged beat sooner.',
        agilityrecall: 'Step sideways before the second sweep to catch more foes.',
        quicksteprecall: 'Dash before the return to move the second sweep.',
        magnifypierce: 'Wider strikes can cleave through a larger group.',
      }[a + b] || text
  const other = id === a ? b : a
  return `<p class="build-synergy">${modIcon(other)}<b>${MODS[other].name}</b> · ${text}</p>`
}

function description(id, m) {
  if (hasTechniques(m) && meleeText(id, m[id])) return meleeText(id, m[id])
  switch (id) {
    case 'fork':
      return `Fire ${m.fork + 2} bolts in a fan with each volley.`
    case 'power':
      return `Deal ${m.power * 15}% more damage.`
    case 'haste':
      return `Cast ${m.haste * 10}% faster.`
    case 'velocity':
      return `Bolts travel ${m.velocity * 15}% faster.`
    case 'magnify':
      return `Bolts are ${m.magnify * 15}% larger.`
    case 'crit':
      return `Gain ${m.crit * 5}% critical strike chance.`
    case 'precision':
      return `Critical hits deal ${2 + 0.25 * m.precision}× damage.`
    case 'quickstep':
      return `Reduce dash cooldown by ${m.quickstep * 10}%.`
    case 'agility':
      return `Move ${m.agility * 10}% faster.`
    case 'chain':
      return `Lightning jumps to up to ${m.chain} nearby ${m.chain === 1 ? 'enemy' : 'enemies'}.`
    case 'frost':
      return `Chill targets with a ${12 * m.frost}% chance to freeze.`
    case 'ricochet':
      return `Bounce off walls up to ${m.ricochet} ${m.ricochet === 1 ? 'time' : 'times'} per bolt.`
    case 'vitality':
      return `Gain ${m.vitality} extra ${m.vitality === 1 ? 'heart' : 'hearts'}. Heal a heart with each rank.`
    case 'orbit':
      return `${m.orbit} ${m.orbit === 1 ? 'star orbits' : 'stars orbit'} you and damage${m.orbit === 1 ? 's' : ''} nearby foes.`
    case 'fragmentation':
      return `Release ${2 * m.fragmentation} shards when a bolt breaks.`
    default:
      return MODS[id].desc
  }
}
const activeAttribute = (id, selected) =>
  `data-do="inspect-${id}" aria-pressed="${id === selected}"`
function badge(id, ranks, selected) {
  const mod = MODS[id]
  const rank = ranks[id]
  const label = mod.name + ', rank ' + rank + ' of ' + mod.max
  return `<button class="build-slot" ${activeAttribute(id, selected)} aria-label="${label}" title="${label}">
    ${modIcon(id)}<span class="build-name">${mod.name}</span><b>${rank}<small>/${mod.max}</small></b>
  </button>`
}
function details(id, ranks, selected) {
  const { name, max, rarity } = MODS[id]
  return `<div class="build-detail mod-${rarity}" data-effect="${id}" ${id !== selected ? 'hidden' : ''}>
    <h3>${modIcon(id)}${name}<span class="mw-owned">Rank ${ranks[id]}/${max}${rankBar(MODS[id], ranks[id])}</span></h3>
    <p>${description(id, ranks)}</p>
    ${synergy(id, ranks)}
  </div>`
}

function stats(run, m, number, surge) {
  const bonus = (run.sandbox ? 1 : 1 + 0.3 * (run.levels?.power || 0)) * (run.sitePower ? 1.2 : 1)
  const crit = m.crit ? m.crit * 5 : m.precision || m.celestial ? 5 : 0
  const weapon = weaponFor(run.hero, run.weapon)
  const melee = hasTechniques(m)
  const interval = weaponInterval(run)
  const rate = 1 / (run.castCD * interval * (run.player.haste ? 0.68 : 1))
  const damage = (1 + 0.15 * m.power) * bonus * (1 + surge / 100) * rewardDamage(run)
  const dps = Math.round((run.log?.damage || 0) / Math.max(run.elapsed, 1 / 60))
  return [
    melee ? [strikes(m), 'Strikes / swing'] : [volleySize(m), 'Bolts / cast'],
    ['×' + damage.toFixed(2), 'Damage'],
    [crit + '%', 'Crit chance'],
    [rate.toFixed(2), melee ? 'Swings / sec' : 'Casts / sec'],
    melee
      ? [Math.round(meleeShape(run, weapon.id, (run.weaponCasts || 0) + 1).r), 'Reach']
      : ['×' + (weapon.speed * (1 + m.velocity * 0.15)).toFixed(2), 'Bolt speed'],
    [number(dps), 'Avg. DPS'],
  ]
    .map(([value, name]) => `<div><strong>${value}</strong><span>${name}</span></div>`)
    .join('')
}

export function buildSheet(run, { close, btn, number, asset }) {
  const ranks = modRanks(run.mods)
  const ids = activeMods(ranks)
  const hero = HEROES[run.hero]
  const surge = surgePercent(run)
  const selected = ids[0] || 'hero'
  const loot = activeRewards(run)
  const owned = loot.length
    ? `<div class="owned-rewards"><span>Relics ${run.rewards.relics.length}/3</span>${loot.map((card) => `<button style="--jewel:${card.color}" ${activeAttribute('loot' + card.id, selected)} aria-label="${card.name}">${treasureIcon(card)}<span>${card.name}</span></button>`).join('')}</div>`
    : ''
  const skill = asset
    ? `<img alt="" width="48" height="48" src="${asset('skills/' + run.hero + '.png')}">`
    : icon('star')
  const groups = tiers
    .map(([tier, label, hint]) => {
      const keys = ids.filter((id) => MODS[id].rarity === tier)
      const boost =
        tier === 'unique' && surge ? `<small class="build-surge">Surge +${surge}%</small>` : ''
      return `<div class="build-tier mod-${tier}">
      <h3>${label}<span>${keys.length}</span>${boost}</h3>
      ${keys.length ? `<div class="build-grid ${keys.length <= 3 ? 'named' : ''} ${keys.length <= 2 ? 'short' : ''}" style="--slots:${keys.length}">${keys.map((id) => badge(id, ranks, selected)).join('')}</div>` : `<p>${hint}</p>`}
    </div>`
    })
    .join('')
  return `${close}
    <header class="build-title">
      <button class="skill-recap" style="--hero:${hero.color}" ${activeAttribute('hero', selected)} aria-label="Inspect ${hero.skill}">${skill}<strong>${hero.name} · ${hero.skill}</strong></button>
      <h2>My build</h2>
      <button data-do="equipment" class="gear-summary">${weaponIcon(run.weapon, 'hud')}<span>${run.awakened ? '★ ' : ''}Armory</span></button>
    </header>
    <div class="stats build-stats">${stats(run, ranks, number, surge)}</div>
    <div class="build-tiers">${groups}${owned}</div>
    <footer class="build-footer">
      <div class="build-focus" aria-live="polite">
        ${loot.map((card) => `<div class="build-detail" data-effect="loot${card.id}" hidden style="--tier:${card.color}"><h3>${treasureIcon(card)}${card.name}</h3><p>${card.desc}</p></div>`).join('')}
        <div class="build-detail" data-effect="hero" style="--tier:${hero.color}" ${ids.length ? 'hidden' : ''}>
          <h3>${hero.skill}<span>${run.skillCD}s cooldown</span></h3>
          <p>${hero.desc}</p><p class="build-synergy">${hero.passive}</p>
        </div>
        ${ids.map((id) => details(id, ranks, selected)).join('')}
      </div>
      <div class="build-actions">${btn('preview-spell', hasTechniques(ranks) ? 'Test strike' : 'Test spell', 'play')}${btn('mods', run.sandbox ? 'Edit modifiers' : 'All modifiers', run.sandbox ? 'tools' : 'book', 'gold')}</div>
    </footer>`
}

// Keep focus and layout stable when tapping through equipped modifiers.
export function inspectBuild(id) {
  const panel = document.querySelector('.build-panel')
  if (!panel || !/^[a-z]+$/.test(id)) return
  if (!panel.querySelector('[data-effect="' + id + '"]')) return
  for (const el of panel.querySelectorAll('[data-effect]')) el.hidden = el.dataset.effect !== id
  for (const el of panel.querySelectorAll('[data-do^="inspect-"]'))
    el.setAttribute('aria-pressed', String(el.dataset.do === 'inspect-' + id))
}
