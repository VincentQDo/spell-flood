import { icon } from './icons.js'
import { EVOLUTIONS, evolutionIds, isEvolution } from './evolutionCatalog.js'
import { mountSpellPreview } from './spellPreview.js'
import './evolution.css'

const original = {
  name: 'Original star',
  color: '#c59aff',
  icon: 'star',
  desc: 'Drop the original 29-power star on every foe within its radius.',
  synergy: 'Try it with Singularity to gather a larger group.',
}

export function evolutionGuide() {
  return `<div class="rod-guide"><strong>After the Lv 10 card, choose one power for every fourth cast</strong>
    <div>${Object.values(EVOLUTIONS)
      .map((e) => `<span style="color:${e.color}">${icon(e.icon)} ${e.name}</span>`)
      .join('')}</div>
    <p>Try each power in Sandbox → Presets. Skills and echoes don’t count toward the fourth cast.</p></div>`
}

export function evolutionPanel(source, sandbox = false) {
  const paths = sandbox ? [...evolutionIds, 'original'] : evolutionIds
  return `<div class="rod-choices" aria-label="Fourth cast" role="group">
      ${paths
        .map((id) => {
          const e = EVOLUTIONS[id] ?? original
          return `<button data-evolution="${id}" style="--tone:${e.color}" aria-pressed="false">${icon(e.icon)}${e.name}</button>`
        })
        .join('')}
    </div>
    <div class="rod-intro"><h2>${sandbox ? 'Test a power' : 'Evolve your rod'}</h2>
      <span>Every fourth cast · ${sandbox ? 'Sandbox' : 'For this run'}</span>
      <button class="square" data-do="${sandbox ? 'back' : 'pause'}" aria-label="${sandbox ? 'Back' : 'Pause'}">${icon(sandbox ? 'close' : 'pause')}</button>
    </div>
    <div class="rod-effect" aria-live="polite"></div>
    <div class="demo-stage">
      <canvas width="1440" height="516" data-preview-canvas role="img" aria-label="Preview five rod casts with your modifiers"></canvas>
      <span data-preview-count></span>
    </div>
    <div class="demo-controls">
      <button class="btn" data-preview="toggle"><span>Pause</span></button>
      <button class="btn" data-preview="replay"><span>Replay</span></button>
      <button class="btn gold" data-confirm-path></button>
    </div>`
}

// The live game is paused. Each tab gets a new, isolated five-cast demo,
// and only the gold confirmation button dispatches a game action.
export function mountEvolution(source, reduced, asset, sandbox = false) {
  const panel = document.querySelector('.evolution-panel')
  const buttons = [...panel.querySelectorAll('[data-evolution]')]
  const text = panel.querySelector('.rod-effect')
  const confirm = panel.querySelector('[data-confirm-path]')
  let dispose
  function select(id) {
    dispose?.()
    const path = EVOLUTIONS[id] ?? original
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.evolution === id)
    text.innerHTML = `<p>${path.desc}</p><p style="color:${path.color}">${path.synergy}</p>`
    confirm.dataset.do = (sandbox ? 'path-' : 'evolve-') + id
    confirm.textContent = (sandbox ? 'Use ' : 'Evolve · ') + path.name
    dispose = mountSpellPreview(
      {
        hero: source.hero,
        weapon: source.weapon,
        mods: source.mods,
        looks: source.looks,
        awakened: true,
        evolution: id === 'original' ? null : id,
      },
      reduced,
      asset,
    )
    buttons.find((b) => b.dataset.evolution === id).focus({ preventScroll: true })
  }
  for (const b of buttons) b.onclick = () => select(b.dataset.evolution)
  const initial = sandbox
    ? isEvolution(source.evolution)
      ? source.evolution
      : 'original'
    : evolutionIds[0]
  select(initial)
  function shortcut(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
    const index = /^Digit[1-6]$/.test(event.code) ? Number(event.code[5]) - 1 : -1
    if (!buttons[index]) return
    event.preventDefault()
    select(buttons[index].dataset.evolution)
  }
  panel.addEventListener('keydown', shortcut)
  return () => {
    dispose?.()
    panel.removeEventListener('keydown', shortcut)
    for (const b of buttons) b.onclick = null
  }
}
