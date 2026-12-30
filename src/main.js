import './style.css'
import { claimReward, rewardOffer } from './rewards.js'
import {
  wavePanel,
  rewardSummary,
  rewardIndex,
  foes as regularFoes,
  specialists,
} from './waveUI.js'
import { creditVictory } from './victory.js'
import { spellPreviewPanel, mountSpellPreview } from './spellPreview.js'
import './spellPreview.css'
import { Campaign } from './campaign.js'
import { scales, defaultZoom, phoneFrame } from './viewport.js'
import { stickVector } from './stick.js'
import { CombatLog, report } from './report.js'
import { ELITES } from './mobs.js'
import { icon } from './icons.js'
import { logo } from './logo.js'
import { Wildlands, crowdSizes } from './wildlands.js'
import { survey, atlas, expeditionTools } from './cartography.js'
import './wildlands.css'
import { bolt, presets, presetName, presetRanks, sandboxTools, workshop } from './workshop.js'
import {
  upgradeBindings,
  bindingScreen,
  bindingAction,
  captureKey,
  resetCapture,
  matches,
  keyLabel,
  moveLabel,
} from './controls.js'
import { Sound } from './sound.js'
import { soundTest, updateSoundTest, selectSampleBank } from './soundTest.js'
import { audioPreferences, HapticFeedback, validProfile } from './audioPreferences.js'
import { startEngine } from './engine.js'
import { HeroMotion } from './motion.js'
import { HEROES } from './heroes.js'
import { roster, portrait } from './roster.js'
import './onslaught.css'
import { createStore, decodeBackup, slotFor, snapshot, restore, modes as slots } from './saves.js'
import { startOffline, offlineInfo, installGame, retryOffline } from './offline.js'
import './device.css'
import './mobile.css'
import './progression.css'
import { rewardPanel, modPanel, oddsPanel } from './modUI.js'
import { buildButton, buildSheet, inspectBuild } from './buildUI.js'
import './openWorld.css'
import { MODS, activeMods, loadoutName, modRanks, maxFor, attackSummary } from './modifiers.js'
import {
  enableProgress,
  collectXP,
  xpCost,
  nextMilestone,
  surgePercent,
  learn,
  reroll,
  setModifiers,
} from './progression.js'

import {
  trials,
  equip,
  selectedGear,
  emptyArmory,
  validateArmory,
  recordTemper,
  awakeningLevels,
} from './armory.js'
import { armoryPanel, equipmentInfo } from './armoryUI.js'
import { weaponFor } from './weapons.js'
import { showcases } from './showcases.js'
import { sideSpells, slotLevels, isLinked } from './sideSpells.js'

import { utilityIcon, bindPressArt } from './uiArt.js'
import { abilityArt, bindHudArt, heartArt, updateBuffs, stickFrame, meterFrame } from './hudArt.js'
import './uiArt.css'

bindPressArt()
const $ = (id) => document.getElementById(id)
const home = $('home'),
  battle = $('battle'),
  over = $('over'),
  stage = $('stage')
const bosses = { knight: 'Oathbreaker', king: 'The Ash King' }
const campaignTip = [
  'Collect the glowing gems to level up.',
  'Escape the violet circle before the Rift maw erupts.',
  'Dodge across the knight’s charge, then close in.',
  'Dash through a shot to fire your build back at the enemy.',
  'Chill shield crabs to break their protective auras.',
  'The Oathbreaker returns with a tougher shield.',
  'Green circles call reinforcements. Stop the Bone cantor.',
  'Watch the arc at your feet. It fills as Dash recharges.',
  'The Ash King attacks faster below half health.',
]
const formatTime = (seconds) => {
  const ticks = Math.floor(seconds * 100 + 1e-7)
  return (
    Math.floor(ticks / 6000) +
    ':' +
    String(Math.floor(ticks / 100) % 60).padStart(2, '0') +
    '.' +
    String(ticks % 100).padStart(2, '0')
  )
}
const formatter = new Intl.NumberFormat('en-US')
const number = (n) => formatter.format(n)
const modes = { relaxed: 'Apprentice', normal: 'Adept', hard: 'Master' }
// A CSS custom property resolves relative URLs against the built stylesheet.
const asset = (file) => window.offline?.[file] || new URL(file, document.baseURI).href
const store = createStore()
const { read } = store
let storage = store.available()
function write(key, value) {
  const success = store.write(key, value)
  if (!success && storage) {
    storage = false
    toast('Storage full or blocked. Export a backup from Settings → Saves.')
    updateOffline()
  }
  return success
}
const touch = navigator.maxTouchPoints > 0
const haptics = new HapticFeedback(navigator)
const savedSettings = read('settings', {}) ?? {}
const settings = {
  music: 50,
  sfx: 60,
  mute: false,
  difficulty: 'normal',
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  numbers: true,
  target: true,
  autoSkill: false,
  graphics: 'auto',
  showFPS: false,
  ...savedSettings,
  ...audioPreferences(savedSettings, touch),
}
const graphicsModes = {
  auto: ['Auto', 'Uses hardware WebGL 2 or adapts Canvas to target 60 FPS.'],
  gpu: ['GPU', 'WebGL 2 with full effects and a 1080p pixel budget.'],
  full: ['Full', 'Canvas with full effects and a 720p pixel budget.'],
  fast: ['Fast', 'Reduces effects and resolution to save power.'],
}
if (!Object.hasOwn(graphicsModes, settings.graphics)) settings.graphics = 'auto'
if (!Number.isInteger(settings.zoomIndex) || !scales[settings.zoomIndex])
  settings.zoomIndex = defaultZoom
upgradeBindings(settings)
const savedHero = read('hero', 'hero')
let hero = Object.hasOwn(HEROES, savedHero) ? savedHero : 'hero'
let candidate, gearEditor
let armory
try {
  armory = validateArmory(read('armory', emptyArmory()))
} catch {
  armory = emptyArmory()
}
const records = read('records', {})
// Earlier releases only offered Orin. Credit victories from those saves.
const legacyWins = (table) =>
  Object.values(table).reduce(
    (n, entry) => n + (Number.isSafeInteger(entry?.wins) ? entry.wins : 0),
    0,
  )
const progress = read('mastery', {
  hero: { campaign: legacyWins(records) },
})
for (const info of Object.values(progress)) if (info.campaign) info.ascended = true
const sound = new Sound(settings)
let run = null,
  screen = 'home',
  checkpoint = read('save', null)
let engine,
  loading = false,
  toastTimer,
  ready = false,
  tab = 0
const keys = new Set()
let drag = null,
  dash = false,
  pinch = null
const fingers = new Map()
const pad = { x: 0, y: 0 }

function resize() {
  const root = document.documentElement
  const insets = getComputedStyle(root)
  const inset = (side) => parseFloat(insets.getPropertyValue('--safe-' + side)) || 0
  const width = innerWidth - inset('left') - inset('right')
  const height = innerHeight - inset('top') - inset('bottom')
  const css = root.style
  css.setProperty('--height-ratio', height / width)
  css.setProperty('--safe-width', width + 'px')
  css.setProperty('--safe-height', height + 'px')
  css.setProperty('--scale', Math.min(width / 1280, height / 720))
  css.setProperty('--menu-scale', Math.min(width / 1190, height / 720))
  css.setProperty('--port-scale', Math.min(width / 640, height / 1040))
  // Mobile browser bars and fullscreen changes can resize the stage mid-drag.
  // Keep the active pointer until it is actually released or cancelled.
  if (drag) placeStick()
}
resize()
window.addEventListener('resize', resize)
document.body.classList.toggle('reduced', settings.reduced)
$('over').style.setProperty('--atlas', `url("${asset('bolts.png')}")`)
$('sky').style.setProperty('--night', `url("${asset('night.png')}")`)
for (let i = 0; i < (touch ? 35 : 93); i++) {
  const star = document.createElement('i'),
    mote = i > (touch ? 24 : 64),
    s = 1 + Math.floor(Math.random() * 3)
  star.className = mote ? 'mote' : 'twinkle'
  star.style.cssText = `left:${mote ? 50 + Math.random() * 50 : Math.random() * 98}%;top:${mote ? 67 + Math.random() * 34 : Math.random() * 80}%;width:${s}px;height:${s}px;animation-duration:${3 + Math.random() * 5}s;animation-delay:-${Math.random() * 7}s`
  $('sky').append(star)
}
logo($('logo'))
$('logo').insertAdjacentHTML(
  'afterend',
  `<svg id="jewel" viewBox="0 0 110 36" shape-rendering="crispEdges"><path fill="#ffca60" d="M0 16h17v-3h5v3h9v-3h6v-3h5v-4h5V2h16v4h5v4h5v3h6v3h9v-3h5v3h17v4H93v3h-5v-3h-9v3h-6v3h-5v4h-5v4H47v-4h-5v-4h-5v-3h-6v-3h-9v3h-5v-3H0z"/><path fill="#191438" d="M48 5h14v5h5v5h6v6h-6v5h-5v5H48v-5h-5v-5h-6v-6h6v-5h5z"/><path fill="#2c7fff" d="M52 7h6v4h4v4h4v6h-4v4h-4v4h-6v-4h-4v-4h-4v-6h4v-4h4z"/><path fill="#67f6ff" d="M52 7h6v4h4v4h4v3H55v10h-3v-4h-4v-4h-4v-5h4v-4h4z"/><path fill="#fff" d="M51 12h5v5h-5z"/></svg>`,
)
const btn = (action, label, key = '', cl = '') =>
  `<button class="btn ${cl}" data-do="${action}">${key ? utilityIcon(key, action) : ''}<span>${label}</span>${cl.includes('main') ? '<i></i>' : ''}</button>`
const square = (action, label, key, cl = '') =>
  `<button aria-label="${label}" title="${label}" class="square ${cl}" data-do="${action}">${utilityIcon(key, action)}</button>`
const close = square('back', 'Back', 'close', 'close')
function nav() {
  $('navigation').innerHTML =
    btn('start', checkpoint ? 'Continue campaign' : 'Campaign', 'play', 'main gold') +
    btn('sandbox', 'Sandbox' + (touch ? '' : '<kbd>F2</kbd>'), 'nova', 'main laboratory') +
    `<button class="btn main select-hero" data-do="heroes" style="--hero:${HEROES[hero].color}">${portrait(hero, asset, '', selectedGear(armory, hero).weapon)}<span>Heroes &amp; gear</span><b>${HEROES[hero].name}</b></button>` +
    '<div class="row subnav">' +
    btn('guide', 'Grimoire', 'book') +
    btn('settings', 'Settings', 'gear') +
    '</div>' +
    (checkpoint ? '<button data-do="fresh" id="fresh">New run</button>' : '')
  if (store.has('sandbox')) {
    const button = $('navigation').querySelector('[data-do=sandbox]')
    button.classList.add('has-run')
    button.setAttribute('aria-description', 'Saved run available')
  }
  $('tools').innerHTML =
    square('mute', settings.mute ? 'Unmute' : 'Mute', settings.mute ? 'mute' : 'sound') +
    square(
      'full',
      document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
      document.fullscreenElement ? 'exit' : 'full',
    )
  if (touch && !document.fullscreenEnabled)
    $('tools').querySelector('[data-do=full]').disabled = true
}
nav()
document.addEventListener('fullscreenchange', nav)
function toast(text) {
  clearTimeout(toastTimer)
  $('toast').innerText = text
  $('toast').classList.add('show')
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2100)
}
function resetInput() {
  keys.clear()
  fingers.clear()
  pinch = null
  if (run) run.player.buffered = false
  releaseStick()
  dash = false
}
// Preserve the last composited frame while a menu is open. Waking the
// timer resets elapsed time, so there is no catch-up after long pauses.
function syncRenderer() {
  if (!engine) return
  const { loop } = engine.game
  if (!loop.running) {
    loop.resetDelta()
    loop.wake()
  }
}
// Menus use the pixel-art stage. A short tablet window or unusual safe area
// can leave part of a tall panel outside it. Fit only on open and rotation.
let fitFrame
function fitDialog() {
  cancelAnimationFrame(fitFrame)
  if (over.hidden) return
  fitFrame = requestAnimationFrame(() => {
    const panel = over.firstElementChild
    if (!panel) return
    panel.style.scale = panel.style.translate = ''
    const r = panel.getBoundingClientRect()
    const insets = getComputedStyle(document.documentElement)
    const inset = (side) => (parseFloat(insets.getPropertyValue('--safe-' + side)) || 0) + 6
    const left = inset('left'),
      right = innerWidth - inset('right')
    const top = inset('top'),
      bottom = innerHeight - inset('bottom')
    if (r.left >= left && r.right <= right && r.top >= top && r.bottom <= bottom) return
    const scale = Math.min(1, (right - left) / r.width, (bottom - top) / r.height)
    const unit = over.getBoundingClientRect().width / over.offsetWidth
    const x = ((left + right) / 2 - (r.left + r.right) / 2) / unit
    const y = ((top + bottom) / 2 - (r.top + r.bottom) / 2) / unit
    panel.style.scale = String(scale)
    panel.style.translate = x + 'px ' + y + 'px'
  })
}
window.addEventListener('resize', fitDialog)
document.fonts.ready.then(fitDialog)

let unmountPreview
let selectedEffect
function ui(name, html = '', width = '') {
  const focusKey = document.activeElement?.dataset.do
  const preserveFocus = screen === name && document.activeElement.matches('button:focus-visible')
  if (unmountPreview) {
    unmountPreview()
    unmountPreview = undefined
  }
  if (screen === 'controls' && name !== 'controls') resetCapture()
  if (screen === 'soundtest' && name !== 'soundtest') sound.stopPreview()
  if (name !== screen && (screen === 'play' || screen === 'soundtest'))
    haptics.cancel(performance.now())
  screen = name
  document.body.classList.toggle('sandbox', !!run?.sandbox)
  document.body.classList.toggle('exploring', !!run?.world)
  document.body.dataset.screen = name
  if (!run) ready = false
  document.body.classList.toggle('victory', name === 'won')
  if (name === 'won') $('sky').style.setProperty('--dawn', `url("${asset('dawn.png')}")`)
  home.hidden = !!run
  battle.hidden = !run
  document.body.classList.toggle('game', !!run)
  over.hidden = !html
  home.inert = battle.inert = !!html
  over.innerHTML = html
    ? `<section role="dialog" aria-modal="true" aria-labelledby="panelHeading" class="panel ${width}">${html}</section>`
    : ''
  if (html) over.querySelector('h2').id = 'panelHeading'
  fitDialog()
  if (preserveFocus && focusKey)
    over.querySelector('[data-do="' + focusKey + '"]')?.focus({ preventScroll: true })
  resetInput()
  if (run)
    sound.play(
      ['dead', 'won', 'sandboxend'].includes(name)
        ? 'moon'
        : run.sandbox
          ? 'eclipse'
          : run.wave > 9
            ? 'rift'
            : 'fight',
      !['ready', 'play'].includes(name),
    )
  else sound.play('moon')
  syncRenderer()
}
function menu() {
  run = null
  engine?.clear()
  nav()
  ui('home')
}
function saveSettings() {
  write('settings', settings)
  sound.refresh()
  document.body.classList.toggle('reduced', settings.reduced)
  nav()
}
function graphicsStatus() {
  if (settings.graphics === 'fast') return 'Low power · Adaptive Canvas'
  if (settings.graphics === 'full') return 'Full detail · Canvas'
  if (!engine) return 'Checking WebGL 2 support…'
  if (engine.mobile && settings.graphics === 'auto')
    return engine.gpuHardware
      ? 'WebGL 2 · Adaptive 540–720p equivalent · 1080p photos'
      : 'Canvas · Adaptive 540–720p equivalent · 720p photos'
  if (!engine.gpuAvailable) return 'WebGL 2 unavailable · Using adaptive Canvas'
  if (engine.gpuHardware) return 'Hardware WebGL 2 · 1080p gameplay and photos'
  return settings.graphics === 'gpu'
    ? 'Software WebGL 2 · 1080p may run slowly'
    : 'Adaptive Canvas · Only software WebGL 2 is available'
}
function settingsMenu() {
  const level = [
    'Seven hearts, slower foes and longer warnings.',
    'Five hearts and standard enemy speed.',
    'Four hearts and faster, tougher foes.',
  ]
  const difficulty = Object.keys(modes)
  const slider = (k, title) =>
    `<label class="row spread fill">${title}<input type="range" min="0" max="100" step="5" data-set="${k}" value="${settings[k]}"><output>${settings[k]}%</output></label>`
  const toggle = (k, title) =>
    `<button data-do="opt-${k}" class="row spread fill toggle" aria-pressed="${settings[k]}"><span>${title}</span><span class="${settings[k] ? 'on' : ''}">${settings[k] ? 'On' : 'Off'}</span></button>`
  const graphics = Object.entries(graphicsModes)
    .map(([id, [title]]) => {
      const selected = settings.graphics === id
      return `<button class="tab ${selected ? 'selected' : ''}" aria-pressed="${selected}" data-do="graphics-${id}">${title}</button>`
    })
    .join('')
  ui(
    'settings',
    `${close}<h2>Settings</h2>
    <div class="group col fill">${slider('music', 'Music')}${slider('sfx', 'Effects')}
      <div class="row sound-access">${btn('soundtest', 'Sound test', 'sound')}${toggle('mute', 'Mute all')}</div>
    </div>
    <div class="fill group play-options">${toggle('reduced', 'Reduced motion')}${toggle('numbers', 'Damage numbers')}${toggle('target', 'Show spell target')}${toggle('autoSkill', 'Auto skill')}</div>
    <div class="group col fill world-options">
      <div class="row"><button class="tab camera-setting" data-do="camera" aria-label="Camera zoom">Zoom ${Math.round(scales[settings.zoomIndex] * 100)}%</button>
      <div class="row tabs" role="group" aria-label="Graphics quality" aria-describedby="graphics-hint graphics-status">${graphics}</div>
      ${toggle('showFPS', 'Show FPS')}</div>
      <div aria-live="polite"><p id="graphics-hint">${graphicsModes[settings.graphics][1]}</p>
      <span id="graphics-status">${graphicsStatus()}</span></div>
    </div>
    <div class="col fill difficulty-options"><div class="eyebrow">New run difficulty</div><div class="row tabs">${difficulty.map((d) => `<button class="tab ${settings.difficulty === d ? 'selected' : ''}" data-do="level-${d}">${modes[d]}</button>`).join('')}</div>
    <p>${level[difficulty.indexOf(settings.difficulty)]}</p></div>
    <div class="row settings-links">${btn('device', 'Saves')}${btn('controls', 'Controls')}${btn('credits', 'Credits')}${btn('back', 'Done', 'check', 'gold')}</div>`,
  )
}
let fromSettings = false,
  pendingImport
function updateOffline() {
  const info = offlineInfo()
  if (info.state === 'ready') sound.retryBank()
  const label = storage ? info.label : 'Saves blocked'
  $('offlineBadge').dataset.state = storage ? info.state : 'warning'
  $('offlineBadge').innerHTML =
    icon(!storage ? 'heart' : info.state === 'ready' ? 'check' : 'save') + label
  $('offlineBadge').setAttribute('aria-label', label + ' · Offline play and saves')
  if (screen === 'device') deviceMenu()
}
function deviceMenu() {
  storage = store.available()
  const info = offlineInfo()
  const offlineButton = info.canInstall
    ? btn('install', 'Install game', 'save', 'gold')
    : info.state === 'missing'
      ? btn('retryoffline', 'Retry download', 'recall')
      : ''
  const count = Object.keys(slots).filter((key) => store.has(key)).length
  const summary = storage
    ? count
      ? count + ' saved ' + (count === 1 ? 'run' : 'runs') + ' · Select a mode to continue'
      : 'Autosave is on'
    : 'Storage unavailable · Tab only'
  ui(
    'device',
    `${close}<h2>Offline &amp; saves</h2>
    <div class="group col fill">
      <h3 id="offline-title" data-state="${info.state}">${info.title}</h3>
      <p>${info.help}</p>${offlineButton}
    </div>
    <div class="group col fill">
      <div class="eyebrow">On this device</div>
      <div class="summary">${summary}</div>
      <p>${storage ? 'Each mode saves separately. Export before clearing site data or changing browsers or devices.' : 'Export a backup before closing. Allow site storage or free up space to keep progress.'}</p>
      <div class="transfer row">${btn('export', 'Export save', 'save')}${!run ? btn('import', 'Import save', 'book') : ''}</div>
      ${run ? '<p>Return to the main menu to import.</p>' : ''}
    </div>
    ${btn('back', 'Done', 'check', 'gold')}`,
    'device-panel',
  )
}
function exportSave() {
  const blob = new Blob([JSON.stringify(store.backup())], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'Spell-Flood-' + new Date().toISOString().slice(0, 10) + '.json'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
function chooseSave() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    try {
      if (file.size > 2 * 1024 * 1024) throw Error()
      const data = decodeBackup(await file.text())
      if (run || screen !== 'device') return
      pendingImport = data
      const count = Object.keys(slots).filter((key) => data[key]).length
      ui(
        'importsave',
        `${close}<h2>Restore backup?</h2>
        <p>This file contains ${count} saved ${count === 1 ? 'run' : 'runs'}${data.save ? ', including campaign wave ' + data.save.wave : ''}.</p>
        <p>Restoring replaces this device’s runs, records, hero progress and settings. Export first to keep a copy.</p>
        <div class="row">${btn('back', 'Cancel')}${btn('restore', 'Replace saves', 'check', 'gold')}</div>`,
      )
    } catch {
      toast('Invalid backup. Your saves are unchanged.')
    }
  }
  input.click()
}
function importSave() {
  if (screen !== 'importsave' || run || !pendingImport) return
  try {
    store.replace(pendingImport)
    location.reload()
  } catch {
    toast('Cannot import. Check storage space and site permissions.')
  }
}
startOffline(updateOffline)

let packPage = true
function guide() {
  const tabs = ['Basics', 'Combos', 'Enemies', 'Records']
  const combos = [
    [
      'fork',
      'recall',
      'Returning fan',
      'Fire three bolts. Move sideways to pull them back through a second pack.',
    ],
    [
      'blast',
      'pierce',
      'Rolling thunder',
      'Explode on every foe you pass through. Recall lets you hit them again.',
    ],
    ['frost', 'blast', 'Shatter', 'Blast chilled foes to release a spray of ice shards.'],
    ['ember', 'frost', 'Thermal shock', 'Combine burn and chill to scald groups of enemies.'],
    ['toxin', 'chain', 'Conduction', 'Spread poison through a crowd with lightning.'],
  ]
  const synergy = `<div class="reaction-list col fill"><p>Every bolt carries your build. Fire, frost, poison and lightning share one shape.</p>${combos.map(([a, b, name, hint]) => `<div class="group combo-hint" style="--tint:#9ceeff"><span class="recipe-pair row">${icon(a)} ${MODS[a].name} + ${icon(b)} ${MODS[b].name}</span><span class="formula"><strong>${name}</strong><span>${hint}</span></span></div>`).join('')}</div>`
  const controls = `<div class="how">
 <div class="row"><div class="lesson">${icon('crown')}<h3>Explore the map</h3><p>Survive nine waves to defeat the Ash King. Visit shrines for extra powers. Tap the map to track one.</p></div>
 <div class="lesson">${icon('fork')}<h3>Stack your spells</h3><p>Bolts target the closest enemy. Collect gems to level up. Your attacks, skills and reflections use your full build.</p></div>
 <div class="lesson">${icon('dash')}<h3>Dash to reflect</h3><p>Dash through a hit for 50 points. Catch a shot to fire it back. Hearts heal you. Lightning speeds up casting.</p></div></div>
 <div class="keys row">${touch ? '<span>Drag to move</span><span>Pinch to zoom</span><span>Tap your build to see ranks</span>' : `<span><kbd>${moveLabel(settings)}</kbd> Move</span><span><kbd>${keyLabel(settings, 'dash')}</kbd> Dash</span><span><kbd>${keyLabel(settings, 'build')}</kbd> Build</span><span><kbd>${keyLabel(settings, 'skill')}</kbd> Skill</span><span><kbd>Esc</kbd> Pause</span>`}</div>
 <p>Every fifth level guarantees a Rare or Unique while available. Try any build in Sandbox.</p></div>`
  const foes = packPage ? specialists : regularFoes
  const elites = `<div class="champions"><h3>Elite packs</h3>${Object.values(ELITES)
    .map(
      (e) =>
        `<div style="--tint:${e.color}">${icon('crown')}<span>${e.name}</span><p>${e.desc}</p></div>`,
    )
    .join('')}</div>`
  const bestiary = `<div class="bestiary ${packPage ? 'packs' : ''}">${foes.map(([k, name, hint]) => `<div class="row"><div class="foe" style="background-image:url('${asset('sprites/' + k + '.png')}')"></div><div><h3>${name}</h3><p>${hint}</p></div></div>`).join('')}${packPage ? elites : ''}</div>`
  const scores = `<div class="col fill records"><div class="row eyebrow"><span>Difficulty</span><span>Best score</span><span>Wave</span><span>Wins</span></div>${Object.entries(
    modes,
  )
    .map(
      ([k, m]) =>
        `<div class="row group"><span>${m}</span><span>${number(records[k]?.score || 0)}</span><span>${records[k]?.wave || '–'}</span><span>${records[k]?.wins || 0}</span></div>`,
    )
    .join(
      '',
    )}<p>Finish a run to record your score. Clear a wave without taking damage for 150 bonus points.</p></div>`
  ui(
    'guide',
    `${close}<h2>Grimoire</h2><div class="row tabs fill">${tabs.map((t, i) => `<button class="tab ${i === tab ? 'selected' : ''}" data-do="tab-${i}">${t}</button>`).join('')}</div>
 <div class="page">${[controls, synergy, bestiary, scores][tab]}</div><div class="row">${btn('back', 'Back')}${tab < 2 ? btn('mods', 'Modifiers', 'fork', 'gold') + btn('odds', 'Odds', 'star') + btn('catalog-0', 'Loot') : ''}${tab === 2 ? btn('foes', packPage ? 'Other foes & bosses' : 'New foes & elites', 'skull') : ''}</div>`,
    'wide',
  )
}
function credits() {
  ui(
    'credits',
    `${close}<div class="eyebrow">Version 2.7.0</div><h2>Spell Flood</h2>
 <p>Based on the Boomerang concept in the original Spell Engineer plan. Built in Phaser with custom pixel sprites, arena art and spell effects.</p>
 <p>Title and victory illustrations created with OpenAI image generation. Original score and combat recordings created with Sound.</p>
 <p>Additional interface sounds from Kenney.nl via OpenGameArt.org, released under CC0.</p>
 <p>Set in Jersey 10, Silkscreen and Space Grotesk.</p>${btn('back', 'Back')}`,
  )
}

let nextSave = 0
function checkpointRun() {
  if (!run) return
  const slot = slotFor(run)
  const data = snapshot(run)
  if (slot === 'save') checkpoint = data
  write(slot, data)
  nextSave = performance.now() + 4000
}
let pendingStart
function offerResume(key, start) {
  const data = read(key, null)
  if (!data) return start()
  pendingStart = start
  const title = slots[key]
  const who = HEROES[data.hero]?.name || 'Orin'
  const time = formatTime(Number(data.time) || 0)
  const detail = data.spellbook
    ? activeMods(data.spellbook.mods).length + ' modifiers'
    : 'Saved build'
  ui(
    'resume',
    `${close}<div class="eyebrow">${title}</div><h2>Continue playing?</h2>
    <div class="row group fill">${portrait(Object.hasOwn(HEROES, data.hero) ? data.hero : 'hero', asset, '', data.spellbook?.gear?.weapon)}
    <div>${who} · ${detail}<p>${time} · ${number(data.kills)} defeated</p></div></div>
    <p>The horde reforms around your saved position. A fresh start replaces this Sandbox save.</p>
    <div class="row">${btn('replace', 'Start fresh')}${btn('continue-' + key, 'Continue', 'play', 'gold')}</div>`,
  )
}
function continueSlot(key) {
  if (!engine) {
    if (loading) ready = { resume: key }
    return toast(loading ? 'Loading your saved journey…' : 'The map could not load.')
  }
  const data = read(key, null)
  try {
    run = restore(key, data)
  } catch {
    return toast('This save could not be read. You can start fresh.')
  }
  run.zoomIndex = settings.zoomIndex
  if (run.sandbox) {
    clearTimeout(introTimer)
    $('announcement').innerHTML = ''
    enableProgress(run)
    prepareWorldChart()
    run.ascended = !!progress[run.hero]?.ascended
    nextSave = performance.now() + 4000
    engine.start(run)
    buildHud()
    ui('play')
    return pause()
  }
  loadWave(data)
}
function loadWave(data) {
  run.zoomIndex = settings.zoomIndex
  prepareWorldChart()
  enableProgress(run)
  if (run.status === 'reward') {
    settleCampaign()
    $('announcement').innerHTML = ''
    run.ascended = !!progress[run.hero]?.ascended
    engine.start(run)
    buildHud()
    if (run.offer) return showOffer(true)
    waveClear()
  } else prepare()
}
function begin(seed, difficulty, chosen = hero) {
  if (!engine) {
    if (!loading) toast('The map could not load. Reload to try again.')
    else {
      ready = true
      toast('Lighting the torches…')
    }
    return
  }
  if (checkpoint && !seed) {
    try {
      run = Campaign.loadCampaign(checkpoint)
    } catch {
      return toast('Unreadable checkpoint. Export a backup or choose New run.')
    }
  }
  if (!run || seed) {
    const previous = seed && run?.campaign ? run : null
    run = new Campaign(
      seed || 1 + Math.floor(Math.random() * 999999),
      difficulty || settings.difficulty,
      chosen,
    )
    const loadout = previous || selectedGear(armory, chosen)
    run.pacts = [...(previous?.pacts ?? armory.pacts)]
    equip(run, loadout, armory.temper[loadout.weapon] || 0)
  }
  loadWave(checkpoint)
}
let resumeScreen = 'play',
  introTimer
function prepare() {
  enableProgress(run)
  run.zoomIndex = settings.zoomIndex
  run.ascended = !!progress[run.hero]?.ascended
  run.events.length = 0
  engine.start(run)
  checkpointRun()
  buildHud()
  if (run.offer) return showOffer(true)
  ui('ready')
  clearTimeout(introTimer)
  announceWave()
}
function announceWave() {
  const title = run.sites[run.region]?.name || 'Moonwell'
  const subtitle = waveLabel()
  const tips = campaignTip[run.wave - 1] || 'The horde grows tougher with every wave.'
  if (run.time > 0) {
    $('announcement').innerHTML =
      `<div class="nameplate"><div class="eyebrow">${subtitle}</div>${title}</div>
      <div class="prompt plate"><div class="action">${touch ? 'Drag' : 'Move'} to resume</div>
      <p>${formatTime(run.elapsed)} · ${number(run.kills)} defeated · ${run.player.hp} hearts</p></div>`
    return
  }
  const help = touch
    ? run.hero === 'tempest'
      ? 'Strike while moving · Dash to prime a hit'
      : run.hero === 'knightess'
        ? 'Get close to swing · Sunward blocks hits'
        : 'Pinch to zoom · Tap the map to track shrines'
    : `<kbd>${moveLabel(settings)}</kbd> Move &nbsp; <kbd>${keyLabel(settings, 'dash')}</kbd> Dash &nbsp; <kbd>${keyLabel(settings, 'build')}</kbd> Build &nbsp; <kbd>${keyLabel(settings, 'skill')}</kbd> ${HEROES[run.hero].skill}`
  $('announcement').innerHTML =
    `<div class="nameplate"><div class="eyebrow">${subtitle}</div>${title}</div>
    <div class="prompt plate"><div class="action">${touch ? 'Drag to move' : 'Move to begin'}</div>
    <div>${run.wave === 1 ? help : tips}</div><p>${rewardSummary(run)}${weaponFor(run.hero, run.weapon).name} · ${run.pacts.length ? run.pacts.length + (run.pacts.length === 1 ? ' pact · ' : ' pacts · ') : ''}${loadoutName(run.mods)}</p></div>`
}
function go() {
  if (screen !== 'ready') return
  screen = 'play'
  document.body.dataset.screen = screen
  $('announcement').innerHTML = ''
}
function notice(text, duration = 1850) {
  clearTimeout(introTimer)
  $('announcement').innerHTML = `<div class="flash">${text}</div>`
  introTimer = setTimeout(() => ($('announcement').innerHTML = ''), duration)
}
function dodgeCount() {
  return run.perfects + ' perfect dodge' + (run.perfects === 1 ? '' : 's')
}
function pause() {
  if (!['ready', 'play', 'pause', 'reward', 'levelup'].includes(screen)) return
  if (screen !== 'pause') {
    resumeScreen = screen
    checkpointRun()
  }
  if (run.sandbox)
    return ui(
      'pause',
      `${close}<div class="eyebrow">Sandbox · ${presetName(run.mods)}</div>
  <h2>Paused</h2>
  <p>${performanceLine()}</p><p>${loadoutName(run.mods)}</p>
  <div class="row quickstats"><span>${number(run.kills)} defeated</span><span>${run.bosses} ${run.bosses === 1 ? 'boss' : 'bosses'}</span><span>${formatTime(run.elapsed)}</span></div>
  <div class="col pausebuttons">${btn('back', 'Resume', 'play', 'gold')}${btn('workshop', 'Change build', 'tools')}<div class="row">${btn('build', 'My build', 'fork')}${btn('graph-damage', 'Report', 'book')}</div>${btn('settings', 'Settings', 'gear')}
  <div class="row">${btn('again', 'Restart')}${btn('menu', 'Save & quit')}</div></div>
  <p>${touch ? 'Tap the clock for slow motion. Pinch to zoom.' : 'Press 1–9 or 0 to switch builds. Scroll to zoom.'}</p>`,
    )
  const note = storage
    ? 'Saved on this device · ' +
      (run.offer
        ? 'Choosing an upgrade'
        : run.status === 'reward'
          ? 'Choosing a reward'
          : formatTime(run.elapsed))
    : 'Storage unavailable. Export a backup before closing this tab.'
  const tag = waveLabel()
  ui(
    'pause',
    `${close}<div class="eyebrow">${modes[run.difficulty]} · ${tag}</div>
    <h2>Paused</h2><p>Level ${run.level} · ${loadoutName(run.mods)}</p>
    <div class="row quickstats"><span>${formatTime(run.elapsed)}</span><span>${run.kills} defeated</span><span>${dodgeCount()}</span></div>
    <div class="col pausebuttons">${btn('back', 'Resume', 'play', 'gold')}${btn('build', 'My build', 'fork')}${btn('guide', 'Grimoire', 'book')}${btn('settings', 'Settings', 'gear')}
    <div class="row">${btn('restart', 'Restart')}${btn('menu', 'Save & quit')}</div></div>
    <p>${note}</p>`,
  )
}
let buildFrom, mapFrom
function waveLabel() {
  return run.wave > 9 ? 'Wave ' + run.wave : 'Wave ' + run.wave + ' / 9'
}
function openBuild() {
  const fromPreview = screen === 'spellpreview'
  if (!['modifiers', 'equipment', 'spellpreview'].includes(screen)) buildFrom = screen
  if (['play', 'ready'].includes(screen)) checkpointRun()
  ui('build', buildSheet(run, { close, btn, number, asset }), 'build-panel')
  if (fromPreview) {
    if (selectedEffect) inspectBuild(selectedEffect)
    over.querySelector('[data-do="preview-spell"]').focus({ preventScroll: true })
  }
}
function returnTo(name) {
  if (name === 'pause') {
    screen = 'pause'
    return pause()
  }
  if (name === 'reward') return waveClear()
  if (name === 'ready') announceWave()
  ui(name)
}
let oddsFrom,
  bookFrom,
  category,
  modPage,
  modDraft,
  offerPage = 0
const editingHero = () => (bookFrom === 'workshop' ? draft.hero : run?.hero || hero)
function openModifiers() {
  bookFrom = screen
  if (screen === 'play' || screen === 'ready') checkpointRun()
  category = 'normal'
  modPage = 0
  modDraft = modRanks(screen === 'workshop' ? draft.mods : run?.mods, editingHero())
  drawModifiers()
}
function drawModifiers() {
  const editable = !!run?.sandbox && bookFrom !== 'guide'
  ui(
    'modifiers',
    modPanel({
      ranks: modDraft,
      category,
      page: modPage,
      editable,
      saved: store.has('modPreset'),
    }),
    'mod-panel',
  )
}
function closeModifiers(apply = false) {
  if (apply && run?.sandbox) {
    clearTimeout(toastTimer)
    $('toast').classList.remove('show')
  }
  if (bookFrom === 'workshop') {
    if (apply) draft.mods = { ...modDraft }
    return showDraft()
  }
  if (apply && run?.sandbox) {
    setModifiers(run, modDraft)
    checkpointRun()
    buildHud()
  }
  if (bookFrom === 'guide') return guide()
  if (bookFrom === 'build') return openBuild()
  if (bookFrom === 'reward') return waveClear()
  if (bookFrom === 'pause') {
    screen = 'pause'
    return pause()
  }
  ui(bookFrom)
}
function showOffer(fresh = false) {
  const { kind, choices } = run.offer
  if (fresh) {
    offerPage = 0
    clearTimeout(introTimer)
    $('announcement').innerHTML = ''
    checkpointRun()
  }
  ui(
    'levelup',
    rewardPanel({
      level: run.level,
      ranks: run.mods,
      spells: run.sideSpells,
      choices,
      rerolls: run.rerolls,
      kind,
      page: offerPage,
    }),
    'mod-panel',
  )
}
function takeOffer(id) {
  if (screen !== 'levelup') return
  const before = run.mods
  const offeredLevel = run.offer.kind === 'level' ? run.level : 0
  if (!learn(run, id)) return
  const linked = run.sideSpells.find((key) => isLinked(key, run.mods) && !isLinked(key, before))
  if (offeredLevel === awakeningLevels[run.temper])
    toast(weaponFor(run.hero, run.weapon).name + ' awakened!')
  else if (slotLevels.includes(offeredLevel))
    toast(
      sideSpells[run.sideSpells[slotLevels.indexOf(offeredLevel)]].name + ' · Auto spell learned',
    )
  else if (linked) toast(sideSpells[linked].name + ' · Link complete')
  sound.stopPreview()
  sound.cue(id === 'all' ? 'reward_unique' : 'reward_' + MODS[id].rarity)
  motion.reset(run.player)
  if (run.offer) return showOffer(true)
  checkpointRun()
  buildHud()
  if (run.status === 'reward') return waveClear()
  ui('play')
  if (id === 'all' || MODS[id].rarity === 'unique') {
    const name = id === 'all' ? 'All Uniques' : MODS[id].name
    return notice(`${name} · Surge +${surgePercent(run)}% damage`, 1600)
  }
  notice(MODS[id].name + (MODS[id].max === 1 ? ' equipped' : ' · Rank ' + run.mods[id]), 950)
}
function settleCampaign() {
  if (recordTemper(armory, run)) write('armory', armory)
  // A recovery from an interruption after Continue can still need the
  // mastery or score increment, even with the last Relic choice open.
  if (run.wave === 9 && rewardOffer(run)?.kind === 'relic') payVictory()
}
function payVictory() {
  if (creditVictory(run, progress, records, write))
    toast(HEROES[run.hero].name + ' earned a celestial crown!')
}
function acceptReward(id, wave = run.wave) {
  if (screen !== 'reward') return
  const kind = rewardOffer(run)?.kind
  if (!claimReward(run, id, wave)) return
  if (kind === 'treasure' || kind === 'relic') sound.cue('reward_' + kind)
  if (run.status === 'won') return finish()
  if (kind === 'victory') payVictory()
  if (run.status === 'reward') {
    checkpointRun()
    return waveClear()
  }
  prepare()
}
function waveClear() {
  const tier = armory.temper[run.weapon] || 0
  const tempered = tier > run.temper && trials[tier - 1].wave === run.wave
  const newMark = tempered
    ? weaponFor(run.hero, run.weapon).name +
      ' · Awakens at Lv ' +
      awakeningLevels[tier] +
      ' next run'
    : null
  ui('reward', wavePanel(run, { asset, number, temper: newMark }), 'prize-panel')
}
function updateXP() {
  const strip = $('xp')
  if (!run.mods) {
    strip.hidden = true
    return
  }
  if (hudCache.mods !== run.mods) {
    strip.hidden = false
    strip.toggleAttribute('data-lab', !!run.sandbox)
    strip.setAttribute('aria-label', run.sandbox ? 'Edit modifiers' : 'View modifiers')
    $('xpMods').textContent = activeMods(run.mods).length + ' Mods'
    hudCache.mods = run.mods
    if (run.sandbox) {
      $('xpLevel').textContent = 'Edit build'
      $('xpCount').textContent = attackSummary(run.mods)
    } else {
      $('xpGoal').textContent = run.complete
        ? 'All ranks maxed'
        : nextMilestone(run.level, run.mods)
      $('xpLevel').textContent = 'Lv ' + run.level
    }
  }
  if (run.sandbox) {
    if (hudCache.reportAt == null || run.elapsed - hudCache.reportAt > 0.25) {
      hudCache.reportAt = run.elapsed
      const seconds = Math.min(5, Math.ceil(run.elapsed))
      const damage =
        run.log
          ?.last(run.elapsed, 'damage')
          .slice(-seconds)
          .reduce((a, b) => a + b, 0) || 0
      $('xpGoal').textContent = number(Math.round(damage / Math.max(1, seconds))) + ' DPS'
    }
  } else if (hudCache.xp !== run.xp || hudCache.playerLevel !== run.level) {
    hudCache.xp = run.xp
    hudCache.playerLevel = run.level
    const cost = xpCost(run.level)
    $('xpLevel').textContent = 'Lv ' + run.level
    $('xpCount').textContent = run.xp + ' / ' + cost + ' XP'
    hudCache.art.xp(meterFrame(run.xp / cost))
    $('xpTrack').firstChild.style.width = Math.min(100, (100 * run.xp) / cost) + '%'
  }
}
function back() {
  if (screen === 'spellpreview') return openBuild()
  if (screen === 'catalog') return guide()
  if (screen === 'armory') return gearEditor.sandbox ? showDraft() : heroes()
  if (screen === 'equipment') return openBuild()
  if (screen === 'odds') return oddsFrom === 'levelup' ? showOffer() : guide()
  if (screen === 'modifiers') return closeModifiers()
  if (screen === 'importsave') {
    pendingImport = null
    return deviceMenu()
  }
  if (screen === 'device') return fromSettings ? settingsMenu() : menu()
  if (screen === 'camera') return settingsMenu()
  if (screen === 'resume' || screen === 'heroes') return menu()
  if (screen === 'report' && run.status !== 'playing') return sandboxResult()
  if (screen === 'atlas') return returnTo(mapFrom)
  if (screen === 'build') return returnTo(buildFrom)
  if (screen === 'credits' || screen === 'controls' || screen === 'soundtest') return settingsMenu()
  if (screen === 'photo') return act('photo')
  if (screen === 'sandboxend') return menu()
  if (screen === 'workshop') {
    if (beforeEditor === 'pause') {
      screen = 'pause'
      return pause()
    }
    if (beforeEditor === 'sandboxend') return sandboxResult()
    return ui('play')
  }
  if (screen === 'pause') {
    if (resumeScreen === 'levelup') return showOffer()
    if (resumeScreen === 'reward') return waveClear()
    buildHud()
    if (resumeScreen === 'ready') announceWave()
    ui(resumeScreen)
    return
  }
  if (run) {
    screen = 'pause'
    return pause()
  }
  menu()
}
function defeatTip() {
  const { source, attack } = run.lastHit || {}
  const names = {
    ...bosses,
    wisp: 'Ember imp',
    bat: 'Duskwing',
    archer: 'Hollow bow',
    brute: 'Ironhorn',
    mage: 'Hex keeper',
    star: 'Falling star',
    fissure: 'Fissure',
    burrower: 'Rift maw',
    warder: 'Shield crab',
    summoner: 'Bone cantor',
    gunner: 'Stingtail',
  }
  const tip = {
    arrow:
      source === 'moth'
        ? 'Aim for a gap between the pink stars.'
        : 'Step across the dashed line before the shot lands.',
    circle:
      source === 'fissure'
        ? 'Turn back when the line of orange rings appears ahead of you.'
        : source === 'burrower'
          ? 'Move off the purple mark before the worm surfaces.'
          : 'Leave the circle before its inner ring reaches the edge.',
    charge: 'Dash sideways across the red lane as the charge begins.',
    contact:
      source === 'bat'
        ? 'Turn sharply as the bat dives.'
        : 'Dash through the enemy when it gets too close.',
  }
  return names[source]
    ? `<strong class="accent">${names[source]}</strong> · ${tip[attack]}`
    : 'Dash through enemies and shots to escape a tight spot.'
}
function finish() {
  if (run.sandbox) return sandboxResult()
  const won = run.status === 'won',
    d = run.difficulty,
    r = (records[d] ??= { score: 0, wave: 0, wins: 0 })
  const high = run.score > (r.score || 0)
  if (won) payVictory()
  else {
    r.score = Math.max(r.score || 0, run.score)
    r.wave = Math.max(r.wave || 0, run.wave)
    write('records', records)
  }
  checkpoint = null
  write('save', null)
  ui(
    run.status,
    `<div class="emblem">${icon(won ? 'crown' : 'skull')}</div><div class="eyebrow">${modes[d]} · ${run.wave > 9 ? 'Wave ' + run.wave : 'Wave ' + run.wave + ' / 9'}</div>
    <h2>${won ? 'The dawn returns' : 'Run over'}</h2>
    <p>${won ? 'The Ash King falls. For the first time in a century, morning reaches the Moonwell.' : defeatTip()}</p>
    <div class="row spread group fill results">
    <div><div class="eyebrow">Score</div>${number(run.score)}</div>
    <div><div class="eyebrow">Defeated</div>${number(run.kills)}</div>
    <div><div class="eyebrow">${high ? 'New best' : 'Best'}</div>${number(r.score)}</div></div>
    <div class="row quickstats"><span>${formatTime(run.elapsed)}</span><span>${dodgeCount()}</span></div>
    <div class="row">${btn('again', 'Retry seed', 'recall')}${btn('new', 'New run', 'play', 'gold')}</div>
    ${btn('menu', 'Main menu')}`,
  )
}
let hudCache = {}
function buildHud() {
  hudCache = {}
  $('hud').classList.remove('north-edge', 'south-edge')
  if (run.world) run.lastSurvey = -1
  $('hud').innerHTML =
    `<div class="row plate vital"><div id="health"></div><span id="buff"></span></div>
  <div class="plate row wave"><span id="waveName">${run.sandbox ? presetName(run.mods) : run.wave > 9 ? 'Wave ' + run.wave : 'Wave ' + run.wave + '<small> / 9</small>'}</span><i></i><span id="time"></span></div>
  ${run.world ? expeditionTools() : ''}
  <div class="row points">${run.world ? '<span class="plate row in-view" title="Living enemies inside the camera view"><span id="visibleFoes">…</span><small>in view</small></span>' : ''}<span class="plate row">${icon(run.sandbox ? 'skull' : 'star')}<span id="score"></span></span>${run.sandbox ? '<span id="pressure"></span>' : ''}${run.sandbox ? square('photo', hasKey('KeyC') ? 'Photo mode' : 'Photo mode (C)', 'camera') : ''}${square('pause', 'Pause (Esc)', 'pause')}</div>
  <div id="boss" hidden><span id="bossName"></span><div><i></i></div></div>
  <div class="hotbar row">${buildButton(run, touch, keyLabel(settings, 'build'))}
  <button class="plate row" id="skill" data-do="skill" aria-label="Cast ${HEROES[run.hero].skill}" title="${HEROES[run.hero].desc}" style="--hero:${HEROES[run.hero].color}">${abilityArt(run.hero, `<img width="38" height="38" src="${asset('skills/' + run.hero + '.png')}" alt="">`)}<span id="ability" data-name="${HEROES[run.hero].skill}"></span>${settings.autoSkill ? '<small class="automagic">Auto</small>' : ''}${touch ? '' : '<kbd>' + keyLabel(settings, 'skill') + '</kbd>'}<i class="meter"></i></button>
  <button class="plate row" id="dash" data-do="dash">${abilityArt('dash', icon('dash'))}Dash${touch ? '' : '<kbd>' + keyLabel(settings, 'dash') + '</kbd>'}<i></i></button>${run.sandbox ? sandboxTools(run.slowMotion, touch) : ''}</div>
  ${run.sandbox ? `<div class="hotbar row photo-tools">${btn('step', 'Step', 'step')}${btn('capture', 'Save PNG', 'save')}${btn('photo', 'Resume', 'play', 'gold')}</div>` : ''}`
  // Scope the changing fill percentages to the meter leaves. Setting them on
  // a button would invalidate all its descendants, including the SVG art.
  hudCache.art = bindHudArt(run.sandbox, touch)
  hudCache.skillMeter = $('skill').querySelector('.meter')
  hudCache.dashMeter = $('dash').querySelector('i')
  if (run.sandbox) hudCache.novaMeter = $('nova').querySelector('i')
  hudCache.momentumBar = $('buildButton').querySelector('.momentum i')
  hudCache.castMeter = $('buildButton').querySelector('.castbar')
  hudCache.castMeter.style.setProperty('--hero-accent', HEROES[run.hero].color)
  if (settings.showFPS) {
    $('survey').insertAdjacentHTML(
      'beforeend',
      `<div id="fps"><span id="shotCount">Render</span>
        <span title="Average rendered frames per second"><b>–</b> FPS</span>
        <span id="renderer"></span></div>`,
    )
    hudCache.shotCount = $('shotCount')
    hudCache.frameRate = $('fps').querySelector('b')
    hudCache.renderer = $('renderer')
  }
  hud()
}
function hud() {
  updateXP()
  const p = run.player
  if (hudCache.frameRate) {
    // Keep this readout on the survey cadence, out of the combat hot loop.
    if (run.sandbox && run.time >= (hudCache.nextShotCount || 0)) {
      hudCache.nextShotCount = run.time + 0.2
      hudCache.shotCount.textContent = run.shots.length + ' shots'
    }
    if (Number.isFinite(run.fps) && run.fps !== hudCache.fps) {
      hudCache.fps = run.fps
      hudCache.frameRate.textContent = Math.round(run.fps)
    }
    // Settings describe a preference. Reflect the actual output, including
    // software WebGL, context loss, and Auto switching Canvas resolution.
    const canvas = engine.outputCanvas
    if (canvas && (hudCache.height !== canvas.height || hudCache.gpu !== engine.gpuActive)) {
      hudCache.height = canvas.height
      hudCache.gpu = engine.gpuActive
      const renderer = !engine.gpuActive ? 'Canvas' : engine.gpuHardware ? 'WebGL 2' : 'Software GL'
      hudCache.renderer.textContent =
        renderer +
        ' · ' +
        (engine.mobile ? canvas.width + '×' + canvas.height : canvas.height + 'p')
      hudCache.renderer.title = renderer + ' · ' + canvas.width + ' × ' + canvas.height
    }
  }
  function update(k, v) {
    if (hudCache[k] !== v) {
      const el = $(k)
      if (k === 'score' || k === 'time' || k === 'ability' || k === 'novaText') {
        if (el.firstChild) el.firstChild.data = v
        else el.textContent = v
      } else el.innerHTML = v
      hudCache[k] = v
    }
  }
  if (hudCache.hp !== p.hp || hudCache.max !== p.maxHp) {
    const previous = hudCache.hp
    hudCache.hp = p.hp
    hudCache.max = p.maxHp
    $('health').setAttribute(
      'aria-label',
      run.immortal ? 'Invincible' : p.hp + ' of ' + p.maxHp + ' hearts',
    )
    update(
      'health',
      run.immortal ? icon('nova', 'nova-star') + 'Invincible' : heartArt(p, previous),
    )
  }
  updateBuffs(hudCache, !!p.ward && !run.immortal, Math.ceil(p.haste))
  if (run.sandbox) {
    const seconds = Math.floor(run.elapsed + 1e-9)
    if (seconds !== hudCache.seconds) {
      hudCache.seconds = seconds
      update('time', formatTime(seconds).slice(0, -3))
    }
  } else {
    const left = Math.ceil(run.duration - run.time)
    update('time', left > 0 ? '0:' + ('0' + left).slice(-2) : run.enemies.length + ' left')
  }
  const score = run.sandbox ? run.kills : run.score
  // In the Wildlands kills can change every tick. Refresh both adjacent
  // counters on the same survey frame, plus the initial and final states.
  if (
    hudCache.rawScore !== score &&
    (!run.world || run.lastSurvey + 0.125 <= run.time || run.status !== 'playing')
  ) {
    hudCache.rawScore = score
    update('score', number(score))
  }
  const chargeSkill = Math.ceil((100 * run.skill) / run.skillCD)
  if (hudCache.skill !== chargeSkill) {
    if (hudCache.skill === undefined || !!chargeSkill !== !!hudCache.skill) {
      const btn = $('skill')
      btn.classList.toggle('waiting', !!chargeSkill)
      btn.setAttribute('aria-disabled', String(!!chargeSkill))
      btn.classList.toggle('charged', !chargeSkill)
    }
    hudCache.art.skill(chargeSkill, settings.reduced)
    hudCache.skill = chargeSkill
    hudCache.skillMeter.style.setProperty('--ready', 100 - chargeSkill + '%')
  }
  update('ability', run.skill > 0 ? Math.ceil(run.skill) + 's' : HEROES[run.hero].skill)
  if (run.sandbox) {
    if (run.pressure !== hudCache.level) {
      if (hudCache.level && !run.photo)
        notice(
          'Pressure ' +
            run.pressure +
            ' · ' +
            (run.pressure === 5 ? 'Maximum threat' : 'Stronger packs'),
          1300,
        )
      hudCache.level = run.pressure
      update(
        'pressure',
        `<b>${threatName()}</b> <span class="threat-meter">${[1, 2, 3, 4, 5].map((i) => '<i class="' + (i <= run.pressure ? 'filled' : '') + '"></i>').join('')}</span>`,
      )
    }
    const nova = Math.ceil((100 * run.nova) / run.novaCD)
    if (nova !== hudCache.nova) {
      if (hudCache.nova === undefined || !!nova !== !!hudCache.nova) {
        const btn = $('nova')
        btn.classList.toggle('waiting', !!nova)
        btn.disabled = !!nova
      }
      hudCache.art.nova(nova, settings.reduced)
      hudCache.nova = nova
      hudCache.novaMeter.style.setProperty('--charge', 100 - nova + '%')
      update('novaText', nova ? Math.ceil(run.nova) + 's' : 'Nova')
    }
  }
  const cd = Math.ceil((100 * p.cooldown) / p.dashCD)
  if (hudCache.cd !== cd) {
    if (!!hudCache.cd !== !!cd) $('dash').classList.toggle('waiting', !!cd)
    hudCache.art.dash(cd, settings.reduced)
    hudCache.cd = cd
    hudCache.dashMeter.style.setProperty('--ready', 100 - cd + '%')
  }
  // The Wildlands director reserves a spawn time while no boss is alive.
  // Avoid searching thousands of ordinary enemies every animation frame.
  let boss
  if (!run.sandbox || run.nextBoss === Infinity) {
    const enemy = hudCache.bossEnemy?.hp > 0 ? hudCache.bossEnemy : run.boss
    if (!enemy?.approaching) boss = enemy
  }
  if (hudCache.boss !== (boss?.id ?? null)) {
    hudCache.boss = boss?.id ?? null
    hudCache.bossEnemy = boss
    hudCache.bossHP = null
    $('boss').hidden = !boss
    if (boss) update('bossName', bosses[boss.type])
  }
  if (hudCache.buffered !== !!p.buffered) {
    hudCache.buffered = !!p.buffered
    $('dash').classList.toggle('queued', !!p.buffered)
  }
  if (hudCache.momentumBar) {
    const flow = run.craftState?.wave === run.wave && run.craftState
    const steps = Math.ceil(flow?.momentum || 0)
    const primed = !!flow?.dashCharge
    if (steps !== hudCache.steps || primed !== hudCache.primed) {
      hudCache.steps = steps
      hudCache.primed = primed
      hudCache.momentumBar.style.setProperty('--filled', steps * 20 + '%')
      hudCache.momentumBar.classList.toggle('primed', primed)
    }
  }
  const charge = Math.max(0, Math.round(100 * (1 - run.cast / run.castInterval)))
  if (hudCache.charge !== charge) {
    hudCache.charge = charge
    hudCache.castMeter.style.setProperty('--charge', charge + '%')
  }
  if (boss) {
    const hp = Math.ceil((100 * boss.hp) / boss.maxHp)
    if (hudCache.bossHP !== hp) {
      hudCache.art.boss(meterFrame((100 - hp) / 100))
      hudCache.bossHP = hp
      $('boss').style.setProperty('--hp', hp + '%')
    }
  }
}
const motion = new HeroMotion()
let endDelay = 0
function tick(dt) {
  if (!run || !['play', 'ready', 'ending', 'photo'].includes(screen)) return false
  if (screen === 'photo') {
    if (!run.nextFrame) return false
    run.nextFrame = false
  }
  if (screen === 'ending') {
    endDelay -= dt
    if (endDelay > 0) return true
    if (run.status === 'reward') waveClear()
    else finish()
    return true
  }
  if (screen === 'play' || screen === 'photo') {
    const pressed = (action) => {
      for (const key of keys) if (matches(settings, action, key)) return 1
      return 0
    }
    const input = {
      x: pressed('right') - pressed('left') + pad.x,
      y: pressed('down') - pressed('up') + pad.y,
    }
    if (run.status === 'playing')
      motion.advance(
        run.player,
        dt,
        (step) => {
          if (
            settings.autoSkill &&
            run.skill === 0 &&
            (run.hero === 'knightess'
              ? run.nearest(run.player.x, run.player.y, null, 260)
              : run.enemies.some((e) => !e.approaching && e.hp > 0))
          )
            run.useSkill()
          run.step(step, { ...input, dash })
          if (run.log) run.log.peak = Math.max(run.log.peak, run.enemies.length)
          dash = false
          if (run.onDefeat && collectXP(run, step)) return false
          return run.status === 'playing'
        },
        screen === 'photo',
      )
  }
  if (screen === 'play') {
    sound.combat(run)
    if (settings.haptics && haptics.supported && run.events.length && !document.hidden)
      haptics.combat(run.events, performance.now())
  }
  for (const e of run.events) {
    engine.handle(e)
    if (e.parried && run.log) run.log.reflected++
    if (e.type === 'shrine') {
      const site = run.sites[e.site]
      nextSave = 0
      notice(site.name + ' · ' + site.reward, 2200)
    }
  }
  run.events.length = 0
  hud()
  if (run.status === 'reward') settleCampaign()
  if (run.offer) {
    // A fresh level can also offer a milestone choice or every Unique. Loading
    // a saved draft and paging or rerolling its cards never enter this path.
    if (screen === 'play' && run.offer.kind !== 'chest') sound.cue('reward_level')
    showOffer(true)
    return true
  }
  if (run.status === 'playing' && screen === 'play' && performance.now() >= nextSave)
    checkpointRun()
  if (run.status !== 'playing') {
    if (run.sandbox) run.photo = false
    checkpointRun()
    resetInput()
    endDelay = settings.reduced ? 0.1 : run.wave % 3 === 0 ? 0.55 : 0.32
    screen = 'ending'
    document.body.dataset.screen = screen
    $('announcement').innerHTML = ''
  }
  return true
}

// Actions with their own sound should not layer a menu click over the cue.
const quietActions = new Set([
  'dash',
  'skill',
  'mute',
  'step',
  'nova',
  'preview',
  'mix',
  'samplebank',
  'haptics',
  'learn',
  'grantall',
])
function act(action) {
  const [a, k] = action.split('-')
  if (!quietActions.has(a)) sound.cue(['back', 'menu'].includes(a) ? 'back' : 'click')
  if (['guide', 'tab', 'recruit'].includes(a)) sound.cue(a)
  switch (a) {
    case 'odds':
      oddsFrom = screen
      return ui('odds', oddsPanel(run?.level), 'mod-panel odds-panel')
    case 'mods':
      return openModifiers()
    case 'modpage':
      if (screen === 'levelup') {
        offerPage = +k
        return showOffer()
      }
      modPage = +k
      return drawModifiers()
    case 'modcat':
      category = k
      modPage = 0
      return drawModifiers()
    case 'plus':
    case 'minus':
      modDraft[k] = Math.max(0, Math.min(MODS[k].max, modDraft[k] + (a === 'plus' ? 1 : -1)))
      return drawModifiers()
    case 'modall':
    case 'modclear':
      modDraft = modRanks(a === 'modall' ? maxFor(editingHero()) : {}, editingHero())
      return drawModifiers()
    case 'modsave':
      write('modPreset', { ...modDraft })
      toast(storage ? 'Build saved on this device' : 'Build saved for this session')
      return drawModifiers()
    case 'modload':
      modDraft = modRanks(read('modPreset', {}), editingHero())
      return drawModifiers()
    case 'modapply':
      return closeModifiers(true)
    case 'grantall':
      return takeOffer('all')
    case 'learn':
      return takeOffer(k)
    case 'reroll':
      if (screen === 'levelup' && reroll(run)) {
        checkpointRun()
        return showOffer()
      }
      return
    case 'finish':
      return acceptReward('finish')
    case 'device':
      fromSettings = screen === 'settings'
      return deviceMenu()
    case 'install':
      return installGame().catch(() => toast('Use the browser menu to install.'))
    case 'retryoffline':
      return retryOffline()
    case 'export':
      return exportSave()
    case 'import':
      if (!run) return chooseSave()
      return
    case 'restore':
      return importSave()
    case 'graph':
      return ui('report', report(run, k, { close, btn, number }), 'wide')
    case 'equipment':
      return ui('equipment', equipmentInfo(run, { btn, close }), 'wide arm-panel')
    case 'armory':
      return openArmory()
    case 'gearpage':
    case 'weapon':
    case 'spellslot':
    case 'sidespell':
    case 'pact':
    case 'awakening':
      return changeGear(a, k)
    case 'showcase': {
      if (!gearEditor.sandbox) return
      const build = showcases[gearEditor.gear.weapon]
      draft.mods = modRanks(build.mods, draft.hero)
      gearEditor.gear.sideSpells = [...build.sideSpells]
      gearEditor.gear.awakened = true
      confirmGear()
      return toast(build.name + ' loaded · Apply to play')
    }
    case 'equip':
      return confirmGear()
    case 'heroes':
      candidate = hero
      return heroes()
    case 'choose':
      candidate = k
      return heroes()
    case 'recruit':
      hero = candidate
      write('hero', hero)
      nav()
      return menu()
    case 'skill':
      if (!['ready', 'play'].includes(screen)) return
      go()
      if (run.useSkill()) hud()
      return
    case 'step':
      if (screen === 'photo') {
        run.nextFrame = true
        const capture = $('hud').querySelector('[data-do=capture]')
        capture.disabled = true
        engine.game.events.once('postrender', () => {
          capture.disabled = false
        })
        syncRenderer()
      }
      return
    case 'capture':
      return saveFrame()
    case 'photo':
      checkpointRun()
      if (run.sandbox) {
        run.photo = screen === 'play'
        run.nextFrame = false
        // Wait until the clean frame is on the canvas before allowing a save.
        const toolbar = $('hud').querySelector('.photo-tools')
        toolbar.hidden = true
        if (run.photo)
          engine.game.events.once('postrender', () => {
            toolbar.hidden = false
          })
        return ui(run.photo ? 'photo' : 'play')
      }
      return
    case 'atlas':
      if (screen === 'atlas') return returnTo(mapFrom)
      if (!run || !['play', 'ready'].includes(screen)) return
      checkpointRun()
      mapFrom = screen
      return ui('atlas', atlas(run, { btn, close }), 'wide')
    case 'pin':
      run.beacon = k === 'auto' ? -1 : +k
      run.lastSurvey = -1
      checkpointRun()
      returnTo(mapFrom)
      if (mapFrom === 'play')
        notice(
          run.beacon < 0 ? 'Tracking nearest shrine' : 'Tracking ' + run.sites[run.beacon].name,
          1350,
        )
      return
    case 'camera':
      return cameraMenu()
    case 'scale':
      setZoom(+k)
      return cameraMenu()
    case 'zoom':
      if (run && ['play', 'ready'].includes(screen)) setZoom(run.zoomIndex + (k === 'out' ? -1 : 1))
      return
    case 'sandbox':
      return offerResume(a, () => launchSandbox())
    case 'continue':
      return continueSlot(k)
    case 'replace':
      return pendingStart()
    case 'workshop':
      checkpointRun()
      return editBuild()
    case 'preset':
      if (!presets[+k]) return
      if (screen === 'play' && run?.sandbox) {
        setModifiers(run, presetRanks(+k, run.hero))
        buildHud()
        checkpointRun()
        notice(presetName(run.mods) + ' · ' + attackSummary(run.mods), 1000)
        return
      }
      draft.mods = presetRanks(+k, draft.hero)
      return showDraft()
    case 'castas':
      if (draft.hero !== k) Object.assign(draft, selectedGear(armory, k))
      draft.hero = k
      draft.mods = modRanks(draft.mods, k)
      return showDraft()
    case 'threat':
    case 'power':
      draft[a] = k
      return showDraft()
    case 'population':
      if (k !== '0' && !crowdSizes.includes(+k)) return
      draft.population = +k
      draft.legion = false
      return showDraft()
    case 'crowd':
      draft.population = 0
      draft.legion = !draft.legion
      return showDraft()
    case 'immortal':
      draft.immortal = !draft.immortal
      return showDraft()
    case 'apply':
      if (needsRestart()) return launchSandbox(draft)
      run.configure(draft)
      equip(run, draft)
      setModifiers(run, draft.mods)
      checkpointRun()
      buildHud()
      return ui('play')
    case 'nova':
      if (screen === 'play' && run.sandbox && run.fireNova()) hud()
      return
    case 'pace':
      run.slowMotion = !run.slowMotion
      $('pace').setAttribute('aria-pressed', run.slowMotion)
      $('paceLabel').textContent = run.slowMotion ? '0.35×' : '1×'
      return
    case 'build':
      return openBuild()
    case 'inspect':
      return inspectBuild(k)
    case 'start':
      return begin()
    case 'fresh':
      return ui(
        'fresh',
        `${close}<h2>New run?</h2><p>Start ${modes[settings.difficulty]} as ${HEROES[hero].name} with ${weaponFor(hero, selectedGear(armory, hero).weapon).name}?</p><p>This replaces your wave ${number(checkpoint.wave)} save · ${HEROES[checkpoint.hero]?.name || 'Orin'} with ${weaponFor(checkpoint.hero || 'hero', checkpoint.spellbook?.gear?.weapon).name}.</p><div class="row">${btn('back', 'Cancel')}${btn('new', 'Start run', 'play', 'gold')}</div>`,
      )
    case 'new':
      run = null
      checkpoint = null
      return begin()
    case 'again':
      if (run.sandbox) return launchSandbox({ ...currentBuild(), seed: run.seed })
      return begin(run.seed, run.difficulty, run.hero)
    case 'guide':
    case 'settings':
      tab = 0
      return a === 'guide' ? guide() : settingsMenu()
    case 'level':
      settings.difficulty = k
      saveSettings()
      return settingsMenu()
    case 'graphics':
      if (!Object.hasOwn(graphicsModes, k)) return
      settings.graphics = k
      saveSettings()
      return settingsMenu()
    case 'opt':
      settings[k] = !settings[k]
      saveSettings()
      return settingsMenu()
    case 'controls':
      return ui('controls', bindingScreen(settings), 'medium')
    case 'soundtest':
      return ui(
        'soundtest',
        soundTest(settings, { asset, btn, bolt, close, touch, vibrate: haptics.supported }),
        'medium',
      )
    case 'samplebank':
      if (screen !== 'soundtest') return
      sound.stopPreview()
      return selectSampleBank(settings, k)
    case 'mix': {
      if (screen !== 'soundtest' || !validProfile(k)) return
      settings.soundProfile = k
      saveSettings()
      // Replaying the same pad makes it easy to compare mixes without scrolling.
      const id = over.querySelector('.test-sample[aria-current]')?.dataset.sample
      return previewSound(id)
    }
    case 'haptics':
      if (screen !== 'soundtest' || !haptics.supported) return
      settings.haptics = !settings.haptics
      saveSettings()
      if (settings.haptics && !document.hidden) haptics.pulse(15, performance.now())
      else haptics.cancel(performance.now())
      return updateSoundTest(settings)
    case 'catalog':
      return ui('catalog', rewardIndex(+k), 'prize-panel catalog-panel')
    case 'preview':
      if (k === 'spell' && screen === 'build') {
        selectedEffect = over.querySelector('[data-effect]:not([hidden])')?.dataset.effect
        ui('spellpreview', spellPreviewPanel(run, { close, btn }), 'spell-preview-panel')
        unmountPreview = mountSpellPreview(run, settings.reduced, asset)
        return
      }
      if (screen === 'soundtest') previewSound(k)
      return
    case 'bind':
      bindingAction(action, settings)
      saveSettings()
      return ui('controls', bindingScreen(settings), 'medium')
    case 'credits':
      return credits()
    case 'tab':
      tab = +k
      return guide()
    case 'foes':
      packPage = !packPage
      return guide()
    case 'pause':
      return pause()
    case 'menu':
      return menu()
    case 'restart':
      return ui(
        'confirm',
        `${close}<h2>Restart campaign?</h2><p>Return to wave one with the same enemy sequence. This replaces your current checkpoint.</p>
      <div class="row">${btn('back', 'Cancel')}${btn('again', 'Restart', 'recall', 'gold')}</div>`,
      )
    case 'back':
      return back()
    case 'mute':
      settings.mute = !settings.mute
      saveSettings()
      if (screen === 'soundtest') return updateSoundTest(settings)
      sound.cue('click')
      if (screen === 'settings') settingsMenu()
      return
    case 'full':
      if (document.fullscreenElement) document.exitFullscreen()
      else if (document.documentElement.requestFullscreen)
        document.documentElement
          .requestFullscreen()
          .catch(() => toast('Fullscreen is unavailable in this window.'))
      else toast('Fullscreen is unavailable in this browser.')
      return
    case 'dash':
      go()
      dash = true
      return
    case 'next':
      if (screen === 'reward')
        return acceptReward(rewardOffer(run)?.kind === 'victory' ? 'continue' : 'next')
      return
  }
}
document.addEventListener('pointerover', (e) => {
  if (screen === 'soundtest') return
  const b = e.target.closest('button')
  if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) sound.cue('move')
})
// A second tap at the same position must not dash, move or choose the
// newly revealed Relic after dismissing a card with a single tap.
let lastPick
function repeatedPick(e) {
  return (
    lastPick &&
    e.timeStamp - lastPick.time < 320 &&
    Math.hypot(e.clientX - lastPick.x, e.clientY - lastPick.y) < 32
  )
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-do]')
  if (!b || b.disabled) return
  if (e.detail && repeatedPick(e)) return
  if (e.detail && screen === 'reward' && (b.dataset.wave || b.dataset.do === 'next'))
    lastPick = { time: e.timeStamp, x: e.clientX, y: e.clientY }
  if (e.detail) b.blur()
  if (e.detail && ['skill', 'dash', 'nova'].includes(b.dataset.do)) return
  if (b.dataset.wave) return acceptReward(b.dataset.do.slice(6), Number(b.dataset.wave))
  act(b.dataset.do)
})
document.addEventListener('input', (e) => {
  const k = e.target.dataset.set
  if (!k) return
  settings[k] = +e.target.value
  e.target.nextElementSibling.value = settings[k] + '%'
  saveSettings()
  if (screen === 'soundtest') return updateSoundTest(settings)
  if (k === 'sfx') sound.cue('click')
})
const directions = ['left', 'up', 'right', 'down']
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (!sound.started || sound.interrupted) sound.unlock()
  const k = e.code
  if (screen === 'controls' && captureKey(e, settings)) {
    e.preventDefault()
    saveSettings()
    ui('controls', bindingScreen(settings), 'medium')
    return
  }
  if (e.repeat && k !== 'Tab' && e.target.tagName !== 'INPUT') {
    e.preventDefault()
    return
  }
  if (screen === 'reward' && ['Digit1', 'Digit2', 'Digit3'].includes(k)) {
    e.preventDefault()
    const id = rewardOffer(run)?.choices[Number(k[5]) - 1]
    if (id) acceptReward(id)
    return
  }
  if (screen === 'levelup' && ['Digit1', 'Digit2', 'Digit3'].includes(k)) {
    e.preventDefault()
    const id = run.offer.choices[offerPage * 3 + (+k[5] - 1)]
    if (id && run.offer.kind !== 'all') takeOffer(id)
    return
  }
  if (screen === 'build' && matches(settings, 'build', k)) {
    e.preventDefault()
    return back()
  }
  if (run?.world && ['play', 'ready', 'atlas'].includes(screen) && k === 'KeyG' && !hasKey(k)) {
    e.preventDefault()
    return act('atlas')
  }
  if (
    run?.world &&
    ['play', 'ready'].includes(screen) &&
    ['Minus', 'Equal', 'NumpadAdd', 'NumpadSubtract'].includes(k) &&
    !hasKey(k)
  ) {
    e.preventDefault()
    return act(k === 'Minus' || k === 'NumpadSubtract' ? 'zoom-out' : 'zoom-in')
  }
  if (run?.sandbox && (screen === 'play' || screen === 'photo') && k === 'KeyC' && !hasKey(k)) {
    e.preventDefault()
    act('photo')
    return
  }
  if (screen === 'photo' && ['Escape', 'Space', 'ArrowRight'].includes(k)) {
    e.preventDefault()
    act(k === 'Escape' ? 'photo' : 'step')
    return
  }
  if (
    k === 'F2' &&
    (screen === 'home' ||
      (run?.sandbox && ['play', 'pause', 'workshop', 'sandboxend'].includes(screen)))
  ) {
    e.preventDefault()
    act(screen === 'home' ? 'sandbox' : screen === 'workshop' ? 'apply' : 'workshop')
    return
  }
  if (
    run?.sandbox &&
    ['play', 'workshop'].includes(screen) &&
    /^Digit[0-9]$/.test(k) &&
    !hasKey(k)
  ) {
    e.preventDefault()
    return act('preset-' + ((+k[5] + 9) % 10))
  }
  if (
    run?.sandbox &&
    screen === 'play' &&
    k === 'Enter' &&
    document.activeElement.tagName !== 'BUTTON'
  ) {
    e.preventDefault()
    return act('nova')
  }
  if (k === 'KeyM') {
    act('mute')
    return
  }
  if (k === 'KeyF') {
    act('full')
    return
  }
  if (
    matches(settings, 'pause', k) &&
    (k === 'Escape' || ['play', 'pause', 'ready', 'reward', 'levelup'].includes(screen))
  ) {
    e.preventDefault()
    if (['ready', 'play', 'reward', 'levelup'].includes(screen)) act('pause')
    else if (!over.hidden && !['dead', 'won'].includes(screen)) act('back')
    return
  }
  if (k === 'KeyR' && run && ['ready', 'play', 'pause'].includes(screen)) {
    if (run.sandbox) return act('again')
    if (screen !== 'pause') pause()
    act('restart')
    return
  }
  if (screen === 'play' || screen === 'ready') {
    if (matches(settings, 'skill', k)) {
      e.preventDefault()
      return act('skill')
    }
    if (matches(settings, 'build', k)) {
      e.preventDefault()
      return act('build')
    }
    const direction = directions.find((a) => matches(settings, a, k))
    if (direction || matches(settings, 'dash', k)) {
      e.preventDefault()
      go()
      if (direction) keys.add(k)
      else dash = true
    }
    if (k === 'Enter' && document.activeElement === document.body) go()
    return
  }
  if (k === 'Enter' && document.activeElement.tagName !== 'BUTTON') {
    const choice = {
      heroes: 'recruit',
      sandboxend: 'again',
      workshop: 'apply',
      home: 'start',
      confirm: 'again',
      pause: 'back',
      dead: 'again',
      won: 'new',
    }[screen]
    if (choice) {
      e.preventDefault()
      act(choice)
    }
  }
  if (
    ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(k) &&
    e.target.tagName !== 'INPUT'
  ) {
    const targets = [
      ...(over.hidden ? home : over).querySelectorAll('button:not(:disabled),input'),
    ].filter((target) => !target.closest('[hidden]'))
    const i = targets.indexOf(document.activeElement),
      dir = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1
    targets[i < 0 ? 0 : (i + dir + targets.length) % targets.length]?.focus()
    e.preventDefault()
  }
})
document.addEventListener('keyup', (e) => {
  keys.delete(e.code)
})
function releaseStick() {
  drag = null
  pad.x = pad.y = 0
  $('stick').hidden = true
}
function placeStick() {
  const rect = stage.getBoundingClientRect()
  const stick = $('stick')
  drag.scale = rect.width / 1280
  stick.style.left = (drag.x - rect.x) / drag.scale + 'px'
  stick.style.top = (drag.y - rect.y) / drag.scale + 'px'
  stick.hidden = false
  drag.radius = drag.touch ? stick.offsetWidth * 0.375 : innerHeight > innerWidth ? 103 : 43
  drawPad()
}
function drawPad() {
  hudCache.art.stick(stickFrame(pad.x, pad.y))
  const radius = drag.radius
  $('stick').firstChild.style.transform =
    `translate(${pad.x * radius * 0.9}px,${pad.y * radius * 0.9}px)`
}
function movePad(e) {
  if (!drag || drag.id !== e.pointerId) return
  const next = stickVector(
    e.clientX - drag.x,
    e.clientY - drag.y,
    drag.radius * drag.scale,
    drag.touch,
  )
  if (next.x === pad.x && next.y === pad.y) return
  pad.x = next.x
  pad.y = next.y
  drawPad()
}
function setZoom(index) {
  const next = Math.max(0, Math.min(scales.length - 1, index))
  if (!Number.isInteger(next)) return
  if (run) {
    run.zoomIndex = next
    run.lastSurvey = -1
  }
  if (settings.zoomIndex !== next) {
    settings.zoomIndex = next
    write('settings', settings)
  }
}
function cameraMenu() {
  ui(
    'camera',
    `${close}<div class="eyebrow">Campaign &amp; Sandbox</div><h2>Camera zoom</h2>
    <p>Lower zoom shows more of the map. Pinch with two fingers or use the map buttons while playing.</p>
    <div class="scale-grid fill">${scales.map((z, i) => `<button class="btn ${i === settings.zoomIndex ? 'gold' : ''}" data-do="scale-${i}" aria-pressed="${i === settings.zoomIndex}">${Math.round(z * 100)}%${i === defaultZoom ? ' · Default' : ''}</button>`).join('')}</div>
    ${btn('back', 'Done', 'check', 'gold')}`,
  )
}
function trackPointer(e) {
  movePad(e)
  const point = fingers.get(e.pointerId)
  if (!point) return
  point.x = e.clientX
  point.y = e.clientY
  if (!pinch) return
  const distance = pinchDistance()
  if (!distance) return
  const ratio = distance / pinch.distance
  if (ratio >= 1.18 || ratio <= 0.85) {
    setZoom(run.zoomIndex + (ratio > 1 ? 1 : -1))
    pinch.distance = distance
  }
}
function pinchDistance() {
  const [a, b] = [...fingers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}
document.addEventListener('pointerdown', (e) => {
  if (!sound.started || ['suspended', 'interrupted'].includes(sound.ctx?.state)) sound.unlock()
  if (!['play', 'ready'].includes(screen) || repeatedPick(e)) return
  const b = e.target.closest('button')
  if (b) {
    if (['skill', 'dash', 'nova'].includes(b.dataset.do)) act(b.dataset.do)
    return
  }
  if (e.button !== 0) return
  if (e.pointerType === 'touch' && fingers.size < 2) {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 2) {
      pinch = { distance: Math.max(20, pinchDistance()) }
      // A pinch from rest only zooms. A player already moving can keep
      // steering with the original thumb throughout a two-finger gesture.
      if (!pad.x && !pad.y) releaseStick()
      return
    }
  }
  if (drag || pinch) return
  go()
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch' }
  placeStick()
  if (e.target.hasPointerCapture?.(e.pointerId) === false) e.target.setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove', trackPointer)
let wheelAt = -1000
document.addEventListener(
  'wheel',
  (e) => {
    if (!run?.world || !['play', 'ready'].includes(screen) || e.ctrlKey || !e.deltaY) return
    e.preventDefault()
    if (performance.now() - wheelAt < 170) return
    wheelAt = performance.now()
    setZoom(run.zoomIndex + (e.deltaY < 0 ? 1 : -1))
  },
  { passive: false },
)
function release(e) {
  fingers.delete(e.pointerId)
  if (fingers.size < 2) pinch = null
  if (drag?.id === e.pointerId) releaseStick()
}
document.addEventListener('pointerup', release)
document.addEventListener('pointercancel', release)
document.addEventListener('lostpointercapture', release)
// A tap's release is the first trusted audio gesture in some mobile browsers.
document.addEventListener(
  'touchend',
  () => {
    if (sound.ctx?.state !== 'running') sound.unlock()
  },
  { passive: true },
)
function previewSound(id) {
  const played =
    id &&
    sound.preview(id, () => {
      if (screen === 'soundtest') updateSoundTest(settings, id, false)
    })
  updateSoundTest(settings, id, played)
}

function sleep() {
  haptics.cancel(performance.now())
  resetInput()
  if (screen === 'play') pause()
  else if (screen === 'photo') checkpointRun()
  else if (screen === 'ending') tick(1)
  sound.silence()
}
window.addEventListener('blur', sleep)
window.addEventListener('pagehide', sleep)
window.addEventListener('focus', () => sound.refresh())
window.addEventListener('pageshow', () => sound.refresh())
document.addEventListener('freeze', sleep)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sleep()
  sound.refresh()
})
loading = true
startEngine({
  tick,
  motion,
  settings,
  asset,
  error: (key) => {
    loading = false
    console.error('Loading failed', key)
  },
  ready: (scene) => {
    if (!loading) {
      toast('The map could not load. Reload to try again.')
      return
    }
    engine = scene
    if (screen === 'settings') $('graphics-status').textContent = graphicsStatus()
    scene.game.events.on('postrender', () => {
      if (run?.world && ['ready', 'play'].includes(screen)) survey(run, scene.mapImage)
      if (!['ready', 'play', 'ending'].includes(screen)) scene.game.loop.sleep()
    })
    loading = false
    if (ready) {
      $('toast').classList.remove('show')
      if (ready.resume) continueSlot(ready.resume)
      else if (typeof ready === 'object') launchSandbox(ready)
      else begin()
    }
  },
})

let draft, beforeEditor
function threatName() {
  return { training: 'Training', onslaught: 'Onslaught', cataclysm: 'Cataclysm' }[run.threat]
}
function performanceLine() {
  return `<span class="accent">${threatName()} ${run.pressure}/5</span> · ${number(run.reactions)} reactions · ${run.waveHits} hits taken`
}
function currentBuild() {
  return {
    hero: run.hero,
    weapon: run.weapon,
    awakened: run.awakened,
    sideSpells: [...run.sideSpells],
    threat: run.threat,
    mods: { ...run.mods },
    legion: !!run.legion,
    population: run.population,
    power: run.power,
    immortal: run.immortal,
  }
}
// A full portable map URI exceeds Chromium's CSS custom property size limit.
// Share one compact preview across the chart and the build editor.
function prepareWorldChart() {
  const style = $('stage').style
  if (style.getPropertyValue('--overworld')) return
  let src = asset('arena/wildlands.png')
  if (window.offline) {
    const preview = document.createElement('canvas')
    preview.width = 512
    preview.height = 384
    preview.getContext('2d').drawImage(engine.mapImage, 0, 0, preview.width, preview.height)
    src = preview.toDataURL()
  }
  style.setProperty('--overworld', `url("${src}")`)
}
function launchSandbox(
  options = { immortal: true, threat: 'onslaught', power: 'chaos', mods: presets[0].mods },
) {
  if (!engine) {
    if (loading) ready = options
    return toast(loading ? 'Opening the sandbox…' : 'Reload to try loading the sandbox again.')
  }
  const slow = run?.sandbox && run.slowMotion
  ready = false
  clearTimeout(introTimer)
  $('announcement').innerHTML = ''
  run = new Wildlands({
    hero,
    ...options,
    zoomIndex: settings.zoomIndex,
    frame: touch ? phoneFrame(innerWidth, innerHeight) : undefined,
  })
  enableProgress(run, options.mods)
  equip(run, options.weapon ? options : selectedGear(armory, run.hero))
  prepareWorldChart()
  run.log = new CombatLog()
  run.log.peak = run.enemies.length
  run.ascended = !!progress[run.hero]?.ascended
  run.slowMotion = !!slow
  engine.start(run)
  buildHud()
  checkpointRun()
  ui('play')
  notice(
    touch
      ? 'Tap Presets to try another build · Pinch to zoom'
      : moveLabel(settings) +
          ' · Move    /    ' +
          (hasKey('KeyG') ? 'Click map' : 'G · Map') +
          '    /    Scroll to zoom',
    2400,
  )
}
function hasKey(key) {
  return [...directions, 'build', 'pause', 'dash', 'skill'].some((action) =>
    matches(settings, action, key),
  )
}
function editBuild() {
  beforeEditor = screen
  draft = currentBuild()
  showDraft()
}
function needsRestart() {
  return (
    run.hero !== draft.hero ||
    draft.legion !== !!run.legion ||
    draft.population !== run.population ||
    draft.threat !== run.threat ||
    run.status !== 'playing'
  )
}
function showDraft() {
  const html = workshop(draft, { close, btn, touch, hasKey, portrait, asset }, needsRestart())
  ui('workshop', html, 'forge-panel')
}
function sandboxResult() {
  ui(
    'sandboxend',
    `${close}<div class="eyebrow">Sandbox · ${presetName(run.mods)}</div>
    <h2>Sandbox over</h2>
 <p>${performanceLine()}</p>
    <p>${defeatTip()}</p>
 <div class="row quickstats"><span>${number(run.kills)} defeated</span><span>${run.bosses} ${run.bosses === 1 ? 'boss' : 'bosses'}</span><span>${formatTime(run.elapsed)}</span></div>
 <div class="row">${btn('workshop', 'Change build', 'tools')}${btn('again', 'Replay', 'play', 'gold')}</div>
 <div class="row">${btn('menu', 'Main menu')}${btn('graph-damage', 'Report', 'book')}</div>`,
  )
}

function saveFrame() {
  if (screen !== 'photo') return
  const canvas = engine.outputCanvas
  const label = presetName(run.mods).replaceAll(' ', '-')
  const frame = Math.round(run.elapsed * 60)
  // The world is independent of the DOM toolbar, so only the arena is exported.
  canvas.toBlob((blob) => {
    if (!blob) return toast('Could not save this frame.')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = `Spell-Flood-${label}-${frame}.png`
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }, 'image/png')
}

// Gear edits stay in a separate draft until the player confirms them.
// Sandbox drafts never overwrite a hero's Campaign preferences.
function openArmory() {
  const sandbox = screen === 'workshop'
  const gear = sandbox
    ? { ...draft, sideSpells: [...draft.sideSpells] }
    : { hero: candidate, ...selectedGear(armory, candidate), pacts: [...armory.pacts] }
  gearEditor = { gear, sandbox, section: 'weapons', slot: 0 }
  drawArmory()
}
function drawArmory() {
  ui('armory', armoryPanel(gearEditor, armory, { btn, close }), 'wide arm-panel')
}
function changeGear(action, key) {
  const { gear, slot } = gearEditor
  switch (action) {
    case 'gearpage':
      gearEditor.section = key
      break
    case 'weapon':
      gear.weapon = key
      break
    case 'awakening':
      gear.awakened = !gear.awakened
      break
    case 'spellslot':
      gearEditor.slot = +key
      break
    case 'sidespell':
      if (gear.sideSpells[1 - slot] === key) gear.sideSpells[1 - slot] = gear.sideSpells[slot]
      gear.sideSpells[slot] = key
      break
    case 'pact':
      gear.pacts = gear.pacts.includes(key)
        ? gear.pacts.filter((id) => id !== key)
        : [...gear.pacts, key]
      break
  }
  drawArmory()
}
function confirmGear() {
  const { gear, sandbox } = gearEditor
  const { weapon, sideSpells } = gear
  if (sandbox) {
    Object.assign(draft, { weapon, sideSpells, awakened: gear.awakened })
    return showDraft()
  }
  armory.heroes[gear.hero] = { weapon, sideSpells }
  armory.pacts = gear.pacts
  write('armory', armory)
  act('recruit')
  toast(checkpoint ? 'Equipped for your next run' : weaponFor(gear.hero, weapon).name + ' equipped')
}

// Roster preferences only apply to new attempts. A checkpoint owns its hero.
function heroes() {
  const note = checkpoint
    ? 'Continue keeps ' + (HEROES[checkpoint.hero]?.name || 'Orin') + '. Choose New run to switch.'
    : 'Choose a hero for your next Campaign or Sandbox.'
  ui(
    'heroes',
    roster(candidate, progress, {
      gear: selectedGear(armory, candidate),
      weaponOf: (id) => selectedGear(armory, id).weapon,
      pacts: armory.pacts,
      asset,
      btn,
      close,
      key: touch ? 'Tap' : keyLabel(settings, 'skill'),
      note,
    }),
    'wide hero-panel',
  )
}
