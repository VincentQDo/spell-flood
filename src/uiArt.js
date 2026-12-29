import { artUrl, clipMeta } from './moonwell.js'
import { weaponIcon as fallbackWeapon } from './weaponArt.js'
import { icon } from './icons.js'

// Load a strip once even when a build shows the same glyph in several places.
// Keeping the URL in one CSS rule also keeps portable data URLs out of innerHTML.
// Until a whole, correctly sized strip loads, the existing art stays visible.
const sheets = new Map()
let styles
function load(key, meta) {
  if (sheets.has(key) || typeof document === 'undefined') return
  const src = artUrl(key)
  if (!src) return
  sheets.set(key, false)
  const image = new Image()
  image.onload = () => {
    if (image.naturalWidth !== meta.n * meta.w || image.naturalHeight !== meta.h) return
    const selector = `.mw-strip[data-art="${key}"]`
    styles ??= document.head.appendChild(document.createElement('style')).sheet
    const rule = styles.insertRule(selector + '{}')
    styles.cssRules[rule].style.backgroundImage = `url("${src}")`
    sheets.set(key, true)
    for (const el of document.querySelectorAll(selector)) el.classList.add('mw-on')
  }
  image.src = src
}

const offset = (frame, n) => (100 * frame) / (n - 1) + '%'
export function strip(key, classes = '', frame = 0) {
  const data = clipMeta(key)
  if (!data || data.n < 2) return ''
  load(key, data)
  const { n, ms } = data
  const style = `background-size:${n * 100}% 100%;background-position-x:${offset(frame, n)};--frames:${n};--length:${ms[0] * n}ms;--end:${offset(n, n)};--art-width:${data.w}px`
  return `<span aria-hidden="true" class="mw-strip ${classes}${sheets.get(key) ? ' mw-on' : ''}" data-art="${key}" style="${style}"></span>`
}

export function weaponIcon(id, size = 'menu') {
  const art = strip(`icons/${size}/weapons/${id}`, 'mw-icon')
  if (!art) return fallbackWeapon(id)
  return `<span class="weapon-icon mw-weapon">${fallbackWeapon(id).replace('class="weapon-icon"', '')}${art}</span>`
}

export function rewardFrame(kind) {
  return strip(`ui/rewards/${kind}-card`, 'mw-card') + strip(`ui/rewards/${kind}-row`, 'mw-row')
}

export function rankKey({ rarity, max }) {
  const standard = { normal: 10, rare: 5, unique: 1 }
  return `ui/ranks/${rarity}/rank${standard[rarity] === max ? '' : '-' + max}`
}

const utilities = {
  pause: 'pause',
  gear: 'settings',
  book: 'book',
  camera: 'camera',
  map: 'map',
  save: 'export',
  tools: 'preset',
  clock: 'slow',
}
export function utilityIcon(key, action) {
  let name = utilities[key]
  if (key === 'play' && ['back', 'photo'].includes(action)) name = 'resume'
  if (action === 'graph-damage') name = 'report'
  if (!name) return icon(key)
  return `<span class="icon mw-utility">${icon(key)}${strip('ui/utility/' + name, 'mw-tap')}</span>`
}

// Only the artwork reacts to a press. Pointer capture, cast buffering, keyboard
// shortcuts, disabled state and the action itself stay with the existing button.
const held = new Map()
function finishPress(id, release) {
  const press = held.get(id)
  if (!press) return
  const { node, animation, meta } = press
  animation.cancel()
  held.delete(id)
  if (release && node.isConnected && !document.body.classList.contains('reduced')) {
    const count = meta.n - meta.release
    node.animate(
      { backgroundPositionX: [offset(meta.release, meta.n), offset(meta.n, meta.n)] },
      { duration: count * meta.ms[0], easing: `steps(${count})` },
    )
  }
}

export function bindPressArt() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      const button = e.target.closest('button')
      if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return
      const node = button.querySelector('.mw-tap.mw-on')
      if (!node?.animate || document.body.classList.contains('reduced')) return
      const meta = clipMeta(node.dataset.art)
      finishPress(e.pointerId, false)
      const animation = node.animate(
        { backgroundPositionX: ['0%', offset(meta.press, meta.n)] },
        { duration: meta.press * meta.ms[0], easing: `steps(${meta.press})`, fill: 'forwards' },
      )
      held.set(e.pointerId, { node, animation, meta })
    },
    true,
  )
  window.addEventListener('pointerup', (e) => finishPress(e.pointerId, true), true)
  window.addEventListener('pointercancel', (e) => finishPress(e.pointerId, false), true)
  window.addEventListener('blur', () => {
    for (const id of held.keys()) finishPress(id, false)
  })
}
