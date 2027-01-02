import '../../src/style.css'
import { wavePanel } from '../../src/waveUI.js'
import { mythicGallery } from '../../src/mythicUI.js'
import '../../src/uiArt.css'
import { treasureIcon } from '../../src/treasureArt.js'
import { mythicPower } from '../../src/mythics.js'
import { routes } from '../../src/routes.js'
import { shrines } from '../../src/sites.js'
import { scenario } from './scenarios.js'
import { playDemo } from './combat.js'
import './study.css'

// A self-contained playtest. The only mutable choices belong to this page.
// Never call claimReward, write a checkpoint or mount a live game.
const root = document.querySelector('#study')
const reference = document.querySelector('#reference')
const over = document.querySelector('#over')
const triggers = {
  comet: 'Every 4th Rod cast marks the ground. A star hits that spot 0.35s later.',
  gate: 'Every 5th Rod cast opens a gate behind the foe. A fan of bolts fires back.',
  path: 'Dash through up to 6 foes to hit them and slow them for 1 second.',
  crown: 'Starfall fires a fourth ring of bolts after 0.75 seconds.',
}
const rank = ['', 'I', 'II']
let sample, wave, selected, screen, blessing, route, details, stop
function reset(n) {
  wave = n
  sample = scenario(n)
  selected = sample.cards[0]
  screen = 'choose'
  blessing = 0
  route = null
  details = false
  render()
}

function toolbar() {
  return `<nav aria-label="Playtest controls">
    <span>Playtest <small>Unsaved</small></span>
    ${[3, 12].map((n) => `<button data-action="wave" data-id="${n}" aria-pressed="${n === wave}">Wave ${n}</button>`).join('')}
    <button data-action="compare">Current UI</button>
  </nav>`
}

function choice() {
  const { cards, payout } = sample
  const first = wave === 3
  const { name, id, color, power } = selected
  const current = sample.run.rewards.ranks[id]
  const from = first ? '' : mythicPower(id, current)
  const upgrade = first ? 'Rank I' : 'Rank I → II'
  const gain = first ? `${power} power` : `${from} → ${power} power`
  const label = `${name}. ${upgrade}. ${gain}. ${triggers[id]} This run, including Endless.`
  const options = cards
    .map(
      (card) => `
    <button data-action="preview" data-id="${card.id}" style="--tint:${card.color}"
      aria-pressed="${card === selected}" aria-label="Preview ${card.name}, ${upgrade}, ${card.desc}">
      ${treasureIcon(card)}
      <span>${card.name}</span>
    </button>`,
    )
    .join('')
  return `<header>
    <small>Oathbreaker slain · Wave ${wave}</small>
    <h2>${first ? 'Choose a Rod power' : 'Improve one power'}</h2>
    <div class="paid"><b>Already earned</b> +${payout.score.toLocaleString('en-US')} pts${payout.reroll ? ' · +1 reroll' : ''}<br>
    Boss bonus <b>+${payout.total}%</b> total damage this run</div>
  </header>
  <div class="options" style="--count:${cards.length}">${options}</div>
  <article class="focus" style="--tint:${color}" aria-live="polite">
    <div class="power"><h3>${name}</h3><span>${upgrade}</span></div>
    <canvas width="320" height="104" role="img" aria-label="${label}"></canvas>
    <p>${triggers[id]}</p>
    ${first ? '' : `<div class="gain"><span>Now <b>${from}</b></span> → <span>Offered <b>${power}</b> power</span></div>`}
    <button class="numbers" data-action="details" aria-expanded="${details}">${details ? 'Hide details' : 'Details +'}</button>
    ${details ? `<div class="details">${selected.desc} ${first ? 'Only primary casts count.' : 'Timing stays the same.'}</div>` : ''}
  </article>
  <footer>
    <button class="take" data-action="take" aria-label="${first ? 'Take' : 'Improve'} ${label}">${first ? 'Take' : 'Improve'} ${name}</button>
    <p>This run, including Endless · Choose a route next</p>
  </footer>`
}

function owned() {
  const cards = wave === 3 ? [selected] : sample.cards
  return cards
    .map((card) => {
      const n = card === selected ? card.rank : sample.run.rewards.ranks[card.id]
      return `<div class="item" style="--tint:${card.color}">${treasureIcon(card)}
      <span>${card.name} · Rank ${rank[n]}<p>${card.describe(mythicPower(card.id, n))}</p></span></div>`
    })
    .join('')
}

function routeChoice() {
  return `<header><small>${selected.name} · Rank ${rank[selected.rank]} equipped</small>
    <h2>Choose your route</h2><p>Waves ${wave + 1}–${wave + 3}</p></header>
    <div class="routes">${sample.routes
      .map(
        (r) => `
    <button class="item" data-action="route" data-id="${r.id}" style="--tint:${routes[r.id].color}">
      ${treasureIcon({ ...routes[r.id], id: r.id })}<span>${r.name}<p>${r.hint}</p></span>
    </button>`,
      )
      .join('')}</div>
    <div class="extras"><button data-action="build">Build</button>
      <button data-action="blessing">Blessing · ${shrines[blessing].name}</button></div>`
}

function nextScreen() {
  switch (screen) {
    case 'route':
      return routeChoice()
    case 'blessing':
      return `<header><small>Optional · Two shrines lit</small><h2>Choose a blessing</h2></header>
      <div class="routes">${shrines
        .slice(0, 2)
        .map(
          (s, i) => `
      <button class="item" style="--tint:${s.color}" data-action="equip" data-id="${i}">
      <span>${s.name}${i === blessing ? ' ✓' : ''}<p>${s.reward}</p></span></button>`,
        )
        .join('')}</div>
      <button data-action="routeBack">Keep current blessing</button>`
    case 'build':
    case 'victory':
      return `<header><small>Owned powers</small><h2>${screen === 'build' ? 'Your build' : 'Victory preview'}</h2></header>
      <div class="routes">${owned()}</div>
      <button data-action="${screen === 'build' ? 'routeBack' : 'done'}">Back</button>`
    default:
      return `<header><small>Playtest complete</small><h2>${route.name} selected</h2>
      <p>${shrines[blessing].name} · ${shrines[blessing].reward}</p></header>
      <div class="focus" style="--tint:${selected.color}">
      <h3>${selected.name} · Rank ${rank[selected.rank]}</h3>
      <canvas width="320" height="104" role="img" aria-label="${selected.describe(selected.power)}"></canvas>
      <p>${selected.describe(selected.power)}</p></div>
      <div class="extras"><button data-action="victory">Victory preview</button>
      <button class="take" data-action="reset">Try again</button></div>`
  }
}

function render(focusAction) {
  stop?.()
  root.innerHTML =
    toolbar() +
    `<div class="study-panel ${screen}">${screen === 'choose' ? choice() : nextScreen()}</div>`
  const canvas = root.querySelector('canvas')
  if (canvas) stop = playDemo(canvas, selected.id)
  const focus = focusAction ? root.querySelector(focusAction) : root.querySelector('h2')
  if (focus) {
    if (focus.tagName === 'H2') focus.tabIndex = -1
    focus.focus({ preventScroll: true })
  }
  if (!focusAction) root.scrollTop = 0
}

// Reuse the shipped panel and gallery as a read-only reference. No clicks
// from the reference may submit a claim or leave the comparison.
function compare(id) {
  const { run } = sample
  const gallery = id !== undefined
  document.body.dataset.screen = gallery ? 'gallery' : 'reward'
  const panel = gallery
    ? mythicGallery(run.rewards.pending.choices, run.rewards.ranks, id, '')
    : wavePanel(run, { asset: (path) => path, number: (n) => n.toLocaleString('en-US') })
  over.innerHTML = `<section class="panel prize-panel ${gallery ? 'gallery-panel' : ''}">${panel}</section>`
  for (const b of over.querySelectorAll('button')) {
    if (!b.dataset.do?.startsWith('gallery') && b.dataset.do !== 'back')
      b.setAttribute('aria-disabled', 'true')
  }
  if (!reference.open) reference.showModal()
}
reference.addEventListener('close', () => {
  document.body.removeAttribute('data-screen')
  over.replaceChildren()
})
reference.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.action === 'close') return reference.close()
  if (b.dataset.do === 'back') return compare()
  if (b.dataset.do?.startsWith('gallery')) compare(b.dataset.do.split('-')[1] || '')
})

root.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (!button) return
  const { action, id } = button.dataset
  switch (action) {
    case 'wave':
      return reset(Number(id))
    case 'reset':
      return reset(wave)
    case 'compare':
      return compare()
    case 'preview':
      selected = sample.cards.find((c) => c.id === id)
      return render('[data-action=preview][aria-pressed=true]')
    case 'details':
      details = !details
      return render('[data-action=details]')
    case 'take':
      screen = 'route'
      break
    case 'routeBack':
      screen = 'route'
      break
    case 'route':
      route = routes[id]
      screen = 'done'
      break
    case 'equip':
      blessing = Number(id)
      screen = 'route'
      break
    default:
      screen = action
  }
  render()
})
reset(3)
