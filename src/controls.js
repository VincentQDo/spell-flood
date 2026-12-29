import './controls.css'
import { icon } from './icons.js'

const defaults = {
  up: 'KeyW',
  left: 'KeyA',
  down: 'KeyS',
  right: 'KeyD',
  dash: 'Space',
  build: 'KeyQ',
  skill: 'KeyZ',
  pause: 'KeyP',
}
const names = {
  up: 'Move up',
  left: 'Move left',
  down: 'Move down',
  right: 'Move right',
  dash: 'Dash',
  build: 'My build',
  skill: 'Hero skill',
  pause: 'Pause',
}
const actions = Object.keys(defaults)
const directions = ['up', 'left', 'down', 'right']
const alternate = {
  up: ['ArrowUp'],
  left: ['ArrowLeft'],
  down: ['ArrowDown'],
  right: ['ArrowRight'],
  dash: ['ShiftLeft', 'ShiftRight'],
  pause: ['Escape'],
}
const otherLabels = {
  up: 'Up arrow',
  left: 'Left arrow',
  down: 'Down arrow',
  right: 'Right arrow',
  dash: 'Shift',
  skill: '–',
  pause: 'Esc',
}

// Physical codes are stable across layouts and modifier states. Only display
// our own short, HTML-safe labels, even when settings came from local storage.
const labels = new Map([
  ['Space', 'Space'],
  ['Minus', '-'],
  ['Equal', '='],
  ['BracketLeft', '['],
  ['BracketRight', ']'],
  ['Backslash', '\\'],
  ['Semicolon', ';'],
  ['Quote', '&#39;'],
  ['Comma', ','],
  ['Period', '.'],
  ['Slash', '/'],
  ['Backquote', '&#96;'],
  ['Home', 'Home'],
  ['End', 'End'],
  ['PageUp', 'PgUp'],
  ['PageDown', 'PgDn'],
  ['NumpadMultiply', 'N*'],
  ['NumpadAdd', 'N+'],
  ['NumpadSubtract', 'N-'],
  ['NumpadDecimal', 'N.'],
  ['NumpadDivide', 'N/'],
])
// Leave M, F, R and 1–3 available for mute, fullscreen, restart and rewards.
for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  if (!'MFR'.includes(letter)) labels.set('Key' + letter, letter)
}
for (const digit of '0456789') labels.set('Digit' + digit, digit)
for (const digit of '0123456789') labels.set('Numpad' + digit, 'N' + digit)

// Older saves may have reassigned Z. Fill the first free letter without
// taking away a movement key, including after a subsequent key swap.
export function upgradeBindings(settings) {
  const saved = settings.bindings
  if (saved?.swap) {
    saved.build ??= saved.swap
    delete saved.swap
  }
  if (!saved || labels.has(saved.skill)) return
  const claimed = actions.filter((a) => a !== 'skill').map((a) => primary(settings, a))
  saved.skill = [...'ZVCBGTHYUIOJKL'].map((x) => 'Key' + x).find((code) => !claimed.includes(code))
}

function primary(settings, action) {
  const code = settings.bindings?.[action]
  return labels.has(code) ? code : defaults[action]
}

function owner(settings, code) {
  return actions.find((action) => primary(settings, action) === code)
}

export function matches(settings, action, code) {
  if (primary(settings, action) === code || alternate[action]?.includes(code)) return true
  return false
}

export function keyLabel(settings, action) {
  return labels.get(primary(settings, action))
}

export function moveLabel(settings) {
  const keys = directions.map((a) => keyLabel(settings, a))
  return keys.join(keys.every((k) => k.length === 1) ? '' : ' ')
}

let listening = null
let notice = ''

export function resetCapture() {
  listening = null
  notice = ''
}

export function bindingAction(action, settings) {
  const target = action.slice('bind-'.length)
  if (target === 'reset') {
    delete settings.bindings
    resetCapture()
    notice = 'Default controls restored.'
  } else if (actions.includes(target)) {
    listening = listening === target ? null : target
    notice = ''
  }
}

export function captureKey(e, settings) {
  if (!listening || e.metaKey || e.ctrlKey || e.altKey) return false
  if (e.repeat) return true
  const code = e.code
  if (code === 'Escape') {
    resetCapture()
    return true
  }
  if (!labels.has(code)) {
    const fixed = actions.find((action) => alternate[action]?.includes(code))
    notice = fixed
      ? `${otherLabels[fixed]} is reserved for ${fixed === 'dash' ? 'dashing' : 'movement'}. Esc cancels.`
      : 'That key is reserved. Try another key or press Esc to cancel.'
    return true
  }

  // Preserve a usable control for every action, even on a full key exchange.
  const previous = primary(settings, listening)
  const other = owner(settings, code)
  const bindings = { ...settings.bindings, [listening]: code }
  notice = `Press ${labels.get(code)} to ${names[listening].toLowerCase()}.`
  if (other && other !== listening) {
    bindings[other] = previous
    notice = `Keys swapped. Press ${labels.get(code)} to ${names[listening].toLowerCase()} and ${labels.get(previous)} to ${names[other].toLowerCase()}.`
  }
  settings.bindings = bindings
  listening = null
  return true
}

const arrow = `<svg class="icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" shape-rendering="crispEdges">
  <path d="M7 1h2v2h2v2h2v2h2v2h-4V7H9v8H7V7H5v2H1V7h2V5h2V3h2z"/>
</svg>`

export function bindingScreen(settings) {
  const hint = listening
    ? `Press a key to ${names[listening].toLowerCase()}. Esc cancels.`
    : 'Select an action, then press a key. Reusing a key swaps actions.'
  const rows = actions.map((action) => {
    const waiting = listening === action
    const key = keyLabel(settings, action)
    const other = otherLabels[action] || '–'
    return `<button data-do="bind-${action}" class="bind-row" aria-pressed="${waiting}">
      <span>${directions.includes(action) ? arrow : icon(action === 'skill' ? 'star' : action === 'build' ? 'book' : action)}${names[action]}</span>
      <kbd>${waiting ? 'Press key' : key}</kbd>
      <span>${other}</span>
    </button>`
  })
  return `<button data-do="back" class="square close" aria-label="Back">${icon('close')}</button>
    <h2>Keyboard controls</h2>
    <p class="bind-hint" role="status">${notice || hint}</p>
    <div class="bindings fill">
      <div class="bind-row eyebrow"><span>Action</span><span>Key</span><span>Also works</span></div>
      ${rows.join('')}
    </div>
    <div class="row">
      <button class="btn" data-do="bind-reset">${icon('recall')}Restore defaults</button>
      <button class="btn gold" data-do="back">${icon('check')}Done</button>
    </div>`
}
