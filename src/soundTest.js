import { RUNES } from './sim.js'
import { HEROES } from './heroes.js'
import { icon } from './icons.js'
import './soundTest.css'

const bars = [6, 14, 24, 10, 34, 22, 42, 14, 26, 10, 6]
  .map((height, i) => `<i style="height:${height}px;animation-delay:${i * 25}ms"></i>`)
  .join('')
const wave = `<span class="test-wave" aria-hidden="true">${bars}</span>`

function hint(settings) {
  if (settings.mute) return 'Unmute to hear previews.'
  if (!settings.sfx) return 'Raise the effects volume to hear previews.'
  return 'Choose a spell to hear its launch and impact.'
}

const muteLabel = (mute) => icon(mute ? 'mute' : 'sound') + (mute ? 'Unmute' : 'Mute')

function previewButton(id, color, art, name, detail = '') {
  return `<button class="test-sample" data-do="preview-${id}" style="--tone:${color}">
    ${art}<span>${name}${detail ? '<small>' + detail + '</small>' : ''}</span>
    ${icon('play', 'test-play')}
  </button>`
}

export function soundTest(settings, { asset, btn, bolt, close, touch }) {
  const spells = Object.entries(RUNES)
    .map(([id, r]) => previewButton(id, r.color, bolt(id), r.name))
    .join('')
  const skills = Object.entries(HEROES)
    .map(([id, h]) => {
      const img = `<img src="${asset('skills/' + id + '.png')}" width="48" height="48" alt="">`
      return previewButton(id, h.color, img, h.skill, h.name)
    })
    .join('')
  return `${close}
    <div class="row test-heading">${wave}<h2>Sound test</h2>${wave}</div>
    <p id="test-feedback" role="status">${hint(settings)}</p>
    <div class="test-bank fill" role="group" aria-label="Spell sounds">
      <div class="eyebrow">Spell sounds</div>
      <div class="test-spells">${spells}</div>
    </div>
    <div class="test-bank fill" role="group" aria-label="Skills">
      <div class="eyebrow">Skills</div>
      <div class="test-skills">${skills}
        ${previewButton('nova', '#ffe287', icon('nova', 'test-star'), 'Nova', 'Full build')}
      </div>
    </div>
    <div class="test-controls row fill">
      <label class="row">Effects<input type="range" min="0" max="100" step="5" data-set="sfx" value="${settings.sfx}"><output>${settings.sfx}%</output></label>
      <button class="row" id="test-mute" data-do="mute" title="Toggle all audio${touch ? '' : ' (M)'}">${muteLabel(settings.mute)}</button>
      ${btn('back', 'Done', 'check', 'gold')}
    </div>`
}

// Update the active pad in place so the keyboard focus and slider drag survive.
export function updateSoundTest(settings, id, played) {
  const panel = document.getElementById('over')
  const feedback = panel.querySelector('#test-feedback')
  const heading = panel.querySelector('.test-heading')
  const selected = panel.querySelector('.test-sample[aria-current]')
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
  const hero = HEROES[id]
  feedback.textContent = hero
    ? hero.name + ' · ' + hero.skill
    : id === 'nova'
      ? 'Nova · Full build'
      : RUNES[id].name + ' · Launch and impact'
  for (const side of heading.querySelectorAll('.test-wave')) side.innerHTML = bars
}
