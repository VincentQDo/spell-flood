import { destination } from './sites.js'
import { scales } from './worldArt.js'
import { icon } from './icons.js'

export const expeditionTools = () => `<aside id="survey">
<button data-do="atlas" title="World map and shrines" aria-label="World map and shrines"><canvas id="tracker" width="144" height="108"></canvas><span id="quest"></span></button>
<div class="row"><button aria-label="Zoom out" data-do="zoom-out">−</button><span id="zoomLevel"></span><button aria-label="Zoom in" data-do="zoom-in">+</button></div>
</aside>`
function marker(c, x, y, size, fill, stroke) {
  c.beginPath()
  c.moveTo(x, y - size)
  c.lineTo(x + size, y)
  c.lineTo(x, y + size)
  c.lineTo(x - size, y)
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = stroke
  c.lineWidth = 2
  c.stroke()
}
// A new HUD gets its own cached, dimmed map. Resample the full terrain just
// once, even if the hero changes direction or tracks another shrine.
const panels = new WeakMap()
const count = new Intl.NumberFormat('en-US')
function createPanel(root, img) {
  const map = document.createElement('canvas')
  map.width = 144
  map.height = 108
  const c = map.getContext('2d')
  c.drawImage(img, 0, 0, map.width, map.height)
  c.fillStyle = '#05042861'
  c.fillRect(0, 0, map.width, map.height)
  const panel = {
    map,
    context: root.querySelector('#tracker').getContext('2d'),
    hud: document.getElementById('hud'),
    foes: document.getElementById('visibleFoes'),
    quest: root.querySelector('#quest'),
    zoom: root.querySelector('#zoomLevel'),
    plus: root.querySelector('[data-do=zoom-in]'),
    minus: root.querySelector('[data-do=zoom-out]'),
  }
  panels.set(root, panel)
  return panel
}
function tracker(run, panel, v, changed) {
  const { x, y } = run.player
  const b = run.boss
  if (
    !changed &&
    panel.x === x &&
    panel.y === y &&
    panel.vx === v.x &&
    panel.vy === v.y &&
    panel.vw === v.w &&
    panel.vh === v.h &&
    panel.bx === b?.x &&
    panel.by === b?.y
  )
    return
  panel.x = x
  panel.y = y
  panel.vx = v.x
  panel.vy = v.y
  panel.vw = v.w
  panel.vh = v.h
  panel.bx = b?.x
  panel.by = b?.y
  const c = panel.context
  c.drawImage(panel.map, 0, 0)
  const f = 144 / run.world.width
  const dest = destination(run)
  for (const s of run.sites) {
    const sx = s.x * f,
      sy = s.y * f
    if (s === dest) marker(c, sx, sy, 9, '#06092b', '#fff6bb')
    marker(c, sx, sy, 6, s.active ? '#081529' : s.color, s.active ? s.color : '#150f30')
  }
  if (b) marker(c, b.x * f, b.y * f, 4, '#ff3948', '#321533')
  c.strokeStyle = '#d9fbffac'
  c.lineWidth = 1.5
  c.strokeRect(v.x * f, v.y * f, v.w * f, v.h * f)
  c.beginPath()
  c.arc(x * f, y * f, 4.5, 0, Math.PI * 2)
  c.fillStyle = '#fff7b1'
  c.fill()
  c.strokeStyle = '#060a27'
  c.lineWidth = 2
  c.stroke()
}
// Synchronize readouts with the frame actually displayed. The count uses enemy
// centers inside the current viewport, not the number simulated or assigned to a wave.
export function survey(run, img) {
  const v = run.view
  if (!v || (run.lastSurvey + 0.125 > run.time && run.lastZoom === run.zoomIndex)) return
  const root = document.getElementById('survey')
  if (!root) return
  const panel = panels.get(root) ?? createPanel(root, img)
  run.lastZoom = run.zoomIndex
  run.lastSurvey = run.time
  const playerX = (run.player.x - v.x) / v.w
  const playerY = (run.player.y - v.y) / v.h
  const portrait = v.h > v.w
  panel.hud.classList.toggle('north-edge', playerY < 0.175)
  panel.hud.classList.toggle('south-edge', playerY > (portrait ? 0.67 : 0.81))
  root.classList.toggle('faded', portrait ? playerY < 0.28 : playerX < 0.19 && playerY < 0.53)
  if (panel.visible !== run.visible) {
    panel.visible = run.visible
    panel.foes.firstChild.data = count.format(run.visible)
  }
  const progress = run.homecoming ? 5 : run.litSites
  const changed =
    panel.progress !== progress || panel.zoomIndex !== run.zoomIndex || panel.beacon !== run.beacon
  if (panel.progress !== progress) {
    panel.progress = progress
    panel.quest.textContent = run.homecoming
      ? 'Ascended'
      : run.litSites === 4
        ? 'Return home'
        : 'Shrines  ' + run.litSites + '/4'
  }
  if (panel.zoomIndex !== run.zoomIndex) {
    panel.zoomIndex = run.zoomIndex
    panel.zoom.textContent = Math.round(v.zoom * 100) + '%'
    panel.plus.disabled = run.zoomIndex === scales.length - 1
    panel.minus.disabled = run.zoomIndex === 0
  }
  panel.beacon = run.beacon
  tracker(run, panel, v, changed)
}
export function atlas(run, { btn, close }) {
  const dest = destination(run),
    v = run.view
  const pos = ({ x, y }) =>
    `left:${(100 * x) / run.world.width}%;top:${(100 * y) / run.world.height}%`
  const pin = (s, i) =>
    `<button class="atlas-pin ${s.active ? 'lit' : ''}" style="${pos(s)};--ink:${s.color}" aria-label="Track ${s.name}" aria-pressed="${s === dest}" data-do="pin-${i}">${icon(s.active ? 'check' : s.glyph)}</button>`
  const legend = (s, i) =>
    `<button class="row place" style="--ink:${s.color}" aria-pressed="${s === dest}" data-do="pin-${i}">${icon(s.active ? 'check' : s.glyph)}<span>${s.name}<small>${s.reward}</small></span></button>`
  const tip = run.homecoming
    ? 'The Moonwell is awake. Survive the horde with all five blessings.'
    : run.litSites === 4
      ? 'Four shrines lit. Return to the Moonwell for a star pulse every 15 seconds.'
      : 'Walk into all four outer shrines, then return to the Moonwell.'
  return `${close}<div class="eyebrow">${run.sandbox ? 'Sandbox' : 'Campaign'} · ${run.sites[run.region].name}</div>
 <h2>World map</h2>
 <p>${tip}</p>
 <div class="world-layout fill"><div class="world-chart">
   <div class="view-box" style="${pos(v)};width:${(100 * v.w) / run.world.width}%;height:${(100 * v.h) / run.world.height}%"></div>
   ${run.sites.map(pin).join('')}
   <i class="you" style="${pos(run.player)}"></i>
 </div>
 <div class="places">${run.sites.map(legend).join('')}</div></div>
 <p>Choose a shrine to track it. The gold dot marks your position.</p>
 <div class="row">${run.beacon >= 0 ? btn('pin-auto', 'Nearest shrine', 'swap') : ''}${btn('back', 'Resume', 'play', 'gold')}</div>`
}
