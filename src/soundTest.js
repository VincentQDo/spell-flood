import { EVOLUTIONS } from './evolutionCatalog.js'
import { RUNES } from './sim.js'
import { HEROES } from './heroes.js'
import { WEAPONS } from './weapons.js'
import { weaponIcon } from './uiArt.js'
import { soundProfiles } from './audioPreferences.js'
import { icon } from './icons.js'
import './soundTest.css'

const bars = [6, 14, 24, 10, 34, 22, 42, 14, 26, 10, 6]
  .map((height, i) => `<i style="height:${height}px;animation-delay:${i * 25}ms"></i>`)
  .join('')
const wave = `<span class="test-wave" aria-hidden="true">${bars}</span>`
const banks = { weapons: 'Rod', spells: 'Spells', skills: 'Skills', warnings: 'Warnings' }
const outputs = { mobile: 'Phone speakers', balanced: 'Headphones', cinematic: 'Big speakers' }

function hint(settings) {
  if (settings.mute) return 'Unmute to hear previews.'
  if (!settings.sfx) return 'Raise effects volume to hear previews.'
  return 'Play a sound, then switch mixes to compare.'
}

const muteLabel = (mute) => icon(mute ? 'mute' : 'sound') + (mute ? 'Unmute' : 'Mute')

function previewButton(id, color, art, name, detail = '') {
  return `<button class="test-sample" data-do="preview-${id}" data-sample="${id}" style="--tone:${color}">
    ${art}<span class="test-caption">${name}${detail ? '<small>' + detail + '</small>' : ''}</span>
    ${icon('play', 'test-play')}
  </button>`
}

function warningButtons() {
  // Echo the actual danger shapes. These still work as a visual guide when muted.
  const warnings = [
    [
      'charge',
      'Charge',
      'Step aside',
      '#ffb271',
      '<path d="M5 12h54M5 28h54"/><path d="m20 15 5 5-5 5m10-10 5 5-5 5m10-10 5 5-5 5"/>',
    ],
    [
      'arrow',
      'Volley',
      'Slip between shots',
      '#ff8887',
      '<path d="M8 20h45M8 20 50 5M8 20l42 15M47 14l7 6-7 6M42 3l9 1-5 8M42 37l9-1-5-8"/>',
    ],
    [
      'circle',
      'Blast',
      'Leave the circle',
      '#ff91ce',
      '<circle cx="32" cy="20" r="17"/><circle cx="32" cy="20" r="10"/><circle cx="32" cy="20" r="2"/>',
    ],
  ]
  return warnings
    .map(([id, name, tip, color, shape]) =>
      previewButton(
        'warn_' + id,
        color,
        `<svg viewBox="0 0 64 40" aria-hidden="true" stroke="currentColor" stroke-width="2.5" fill="none">${shape}</svg>`,
        name,
        tip,
      ),
    )
    .join('')
}

export function soundTest(settings, { asset, btn, bolt, close, touch, vibrate }) {
  const mixes = Object.entries(soundProfiles)
    .map(
      ([id, name]) =>
        `<button data-do="mix-${id}" aria-pressed="${settings.soundProfile === id}">${name}<small>${outputs[id]}</small></button>`,
    )
    .join('')
  const groups = Object.entries(banks)
    .map(
      ([id, name]) =>
        `<button data-do="samplebank-${id}" aria-pressed="${id === 'weapons'}" aria-controls="test-${id}">${name}</button>`,
    )
    .join('')
  const weapons =
    [WEAPONS.astrolabe]
      .map((w) =>
        previewButton('weapon_' + w.id, w.color, weaponIcon(w.id), w.name, HEROES[w.hero].name),
      )
      .join('') +
    Object.entries(EVOLUTIONS)
      .map(([id, e]) => previewButton(id, e.color, icon(e.icon), e.name, 'Fourth cast'))
      .join('')
  const spells = Object.entries(RUNES)
    .map(([id, r]) => previewButton(id, r.color, bolt(id), r.name))
    .join('')
  const skills =
    [['hero', HEROES.hero]]
      .map(([id, h]) => {
        const img = `<img src="${asset('skills/' + id + '.png')}" width="48" height="48" alt="">`
        return previewButton(id, h.color, img, h.skill, h.name)
      })
      .join('') + previewButton('nova', '#ffe287', icon('nova', 'test-star'), 'Nova', 'Full build')
  const panes = Object.entries({ weapons, spells, skills, warnings: warningButtons() })
    .map(
      ([id, pads]) =>
        `<div class="test-bank fill" id="test-${id}" role="group" aria-label="${banks[id]}" ${id === 'weapons' ? '' : 'hidden'}>${pads}</div>`,
    )
    .join('')
  return `${close}
    <div class="row test-heading">${wave}<h2>Sound test</h2>${wave}</div>
    <div class="test-mixes fill" role="group" aria-label="Output mix">${mixes}</div>
    <div class="test-groups fill" role="group" aria-label="Sound groups">${groups}</div>
    ${panes}
    <p id="test-feedback" role="status">${hint(settings)}</p>
    <div class="test-controls row fill">
      <label class="row">Effects<input type="range" min="0" max="100" step="5" data-set="sfx" value="${settings.sfx}"><output>${settings.sfx}%</output></label>
      ${vibrate ? `<button id="test-haptics" data-do="haptics" aria-pressed="${settings.haptics}">Vibration <span aria-hidden="true">${settings.haptics ? 'On' : 'Off'}</span></button>` : ''}
      <button class="row" id="test-mute" data-do="mute" title="Toggle all audio${touch ? '' : ' (M)'}">${muteLabel(settings.mute)}</button>
      ${btn('back', 'Done', 'check', 'gold')}
    </div>`
}

export function selectSampleBank(settings, bank) {
  if (!Object.hasOwn(banks, bank)) return
  const panel = document.getElementById('over')
  for (const button of panel.querySelectorAll('.test-groups button')) {
    const active = button.dataset.do === 'samplebank-' + bank
    button.setAttribute('aria-pressed', String(active))
    document.getElementById(button.getAttribute('aria-controls')).hidden = !active
  }
  panel.querySelector('.test-sample[aria-current]')?.removeAttribute('aria-current')
  updateSoundTest(settings)
}

// Update in place so keyboard focus and slider drags survive.
export function updateSoundTest(settings, id, played) {
  const panel = document.getElementById('over')
  const feedback = panel.querySelector('#test-feedback')
  const heading = panel.querySelector('.test-heading')
  const selected = panel.querySelector('.test-sample[aria-current]')
  for (const button of panel.querySelectorAll('.test-mixes button')) {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.do === 'mix-' + settings.soundProfile),
    )
  }
  const haptics = panel.querySelector('#test-haptics')
  if (haptics) {
    haptics.setAttribute('aria-pressed', String(settings.haptics))
    haptics.querySelector('span').textContent = settings.haptics ? 'On' : 'Off'
  }
  if (!id) {
    const mute = panel.querySelector('#test-mute')
    if (mute.textContent !== (settings.mute ? 'Unmute' : 'Mute'))
      mute.innerHTML = muteLabel(settings.mute)
    if (settings.sfx && !settings.mute && selected) return
  }
  selected?.removeAttribute('aria-current')
  if (!played || settings.mute || !settings.sfx) {
    heading.style.removeProperty('--tone')
    feedback.textContent =
      id && !settings.mute && settings.sfx ? 'Preview unavailable. Try again.' : hint(settings)
    return
  }
  const sample = panel.querySelector('[data-do="preview-' + id + '"]')
  sample.setAttribute('aria-current', 'true')
  heading.style.setProperty('--tone', sample.style.getPropertyValue('--tone'))
  const name = sample.querySelector('.test-caption').firstChild.textContent
  feedback.textContent = name + ' · ' + soundProfiles[settings.soundProfile] + ' mix'
  for (const side of heading.querySelectorAll('.test-wave')) side.innerHTML = bars
}
