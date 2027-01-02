import './style.css'
import { loadSizes, saveSizes } from './settings.js'
import defaults from '../src/bossSizes.json' with { type: 'json' }
import { Campaign } from '../src/campaign.js'
import { setModifiers } from '../src/rankStats.js'
import { bosses } from '../src/encounterPoses.js'
import { bossMask, bossImpact, fillBossMask, bossBoltRadius, hitBossMask } from '../src/bossHits.js'
import { createSpellCache } from '../src/spellFusion.js'
import { drawShot } from '../src/spellArt.js'
import { bodyHalf } from '../src/bodyScale.js'
import { HeroPose } from '../src/heroPose.js'
import { clipMeta, drawClip, frameAt, artStats } from '../src/moonwell.js'
import { wallHit, solid } from '../src/terrain.js'
import { shrines } from '../src/sites.js'
import { boltRadius, boltSpeed, boltRange } from '../src/spellcraft.js'
import { worldScale } from '../src/viewport.js'

const $ = (id) => document.getElementById(id)
const canvas = $('mapView')
const ctx = canvas.getContext('2d')
const map = new Image()
map.src = '/arena/wildlands.png'
map.onerror = () => {
  $('loading').textContent = 'Map unavailable. Restart the editor.'
}
const run = new Campaign(777)
setModifiers(run, { fork: 1 })
const spell = createSpellCache().resolve(run)
const hero = new HeroPose(run)
const player = run.player
const targets = {
  knight: run.spawn('knight', 4290, 3072),
  king: run.spawn('king', 4290, 3072),
}
const poses = {
  movement: 'Movement',
  arrival: 'Arrival',
  windup: 'Windup',
  primary: 'Main attack',
  secondary: 'Special attack',
  change: 'Phase change',
  recovery: 'Recovery',
}
const sizes = loadSizes()
const type = () => $('type').value
const target = () => targets[type()]
const clip = () => bosses[type()][$('pose').value]
const scale = () => sizes[type()] / 100
const currentFrame = () => $('frame').valueAsNumber - 1
let center,
  zoom = 1.26,
  mask,
  shot,
  drag,
  mark
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
let elapsed = 0,
  lastTime = 0

for (const [index, place] of shrines.entries()) $('map').add(new Option(place.name, index))
$('map').value = '4'
for (const [value, label] of Object.entries(poses)) $('pose').add(new Option(label, value))

function clearShot() {
  shot = mark = null
  $('result').textContent = ''
}

function recenter() {
  center = shrines[$('map').value]
  Object.assign(player, { x: center.x - 200, y: center.y + 35 })
  for (const boss of Object.values(targets)) Object.assign(boss, { x: center.x + 145, y: center.y })
  clearShot()
}

function syncSize() {
  $('size').value = sizes[type()]
  $('percent').textContent = sizes[type()] + '%'
  $('fight').href = '/?boss=' + type()
  for (const b of document.querySelectorAll('[data-size]'))
    b.setAttribute('aria-pressed', Number(b.dataset.size) === sizes[type()])
  clearShot()
}

function resize(value) {
  sizes[type()] = value
  const saved = saveSizes(sizes)
  $('storage').textContent = saved
    ? 'Saved on this computer. Start a new fight to try this size.'
    : 'Browser storage blocked. Only the preview will use your edits.'
  $('fight').hidden = !saved
  syncSize()
}

function setPlaying(next) {
  if (next && mark) clearShot()
  playing = next
  $('animate').textContent = playing ? 'Pause' : 'Play'
}
function scrub(index) {
  const times = clipMeta(clip()).ms
  const frame = (index + times.length) % times.length
  $('frame').value = frame + 1
  elapsed = times.slice(0, frame).reduce((a, b) => a + b, 0) / 1000
  clearShot()
}
function poseChanged() {
  const b = bosses[type()]
  $('pose').querySelector('[value=primary]').textContent =
    b === bosses.knight ? 'Sundering Arc' : 'Meteor Rain'
  $('pose').querySelector('[value=secondary]').textContent =
    b === bosses.knight ? 'Shield Flare' : 'Crown Orbit'
  $('frame').max = clipMeta(clip()).n
  scrub(0)
  syncSize()
}

$('type').onchange = poseChanged
$('pose').onchange = poseChanged
$('flip').onchange = clearShot
$('map').onchange = $('place').onclick = recenter
$('size').oninput = () => resize($('size').valueAsNumber)
$('reset').onclick = () => resize(defaults[type()])
for (const b of document.querySelectorAll('[data-size]'))
  b.onclick = () => resize(Number(b.dataset.size))
$('export').onclick = () => {
  const data = new Blob([JSON.stringify(sizes, null, 2) + '\n'], { type: 'application/json' })
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(data)
  anchor.download = 'bossSizes.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
}
$('animate').onclick = () => setPlaying(!playing)
for (const [id, delta] of [
  ['prev', -1],
  ['next', 1],
]) {
  $(id).onclick = () => {
    setPlaying(false)
    scrub(currentFrame() + delta)
  }
}
$('frame').oninput = () => {
  setPlaying(false)
  scrub(currentFrame())
}
for (const mode of ['close', 'world'])
  $(mode).onclick = () => {
    zoom = mode === 'world' ? worldScale : 1.26
    for (const id of ['close', 'world']) $(id).setAttribute('aria-pressed', id === mode)
    recenter()
  }

// Convert pointer positions through the same camera used to paint the scene.
function point(event) {
  const rect = canvas.getBoundingClientRect()
  return {
    x: center.x + (((event.clientX - rect.left) / rect.width - 0.5) * canvas.width) / zoom,
    y: center.y + (((event.clientY - rect.top) / rect.height - 0.5) * canvas.height) / zoom,
  }
}
canvas.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0 || !mask) return
  const p = point(event)
  const actor =
    Math.hypot(p.x - player.x, p.y - player.y) <= 52
      ? player
      : bossImpact(mask, p.x, p.y, p.x, p.y, 8) === 0
        ? target()
        : null
  drag = { id: event.pointerId, actor, p, dx: actor?.x - p.x, dy: actor?.y - p.y }
  canvas.setPointerCapture(event.pointerId)
}
canvas.onpointermove = (event) => {
  if (!drag?.actor || event.pointerId !== drag.id) return
  const p = point(event)
  if (Math.hypot(p.x - drag.p.x, p.y - drag.p.y) < 5 && !drag.moved) return
  drag.moved = true
  const actor = drag.actor
  const x = p.x + drag.dx,
    y = p.y + drag.dy
  if (
    Math.abs(x - center.x) > canvas.width / (2 * zoom) - 48 ||
    Math.abs(y - center.y) > canvas.height / (2 * zoom) - 48 ||
    solid(x, y, actor.r)
  )
    return
  Object.assign(actor, { x, y })
  clearShot()
}
canvas.onpointerup = (event) => {
  if (drag?.id !== event.pointerId) return
  if (!drag.moved) fire(point(event))
  drag = null
}
canvas.onlostpointercapture = () => {
  drag = null
}
$('shoot').onclick = () => fire(target())
window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && event.target === document.body) {
    event.preventDefault()
    fire(target())
  }
})

function fire(to) {
  const a = Math.atan2(to.y - player.y, to.x - player.x)
  clearShot()
  shot = {
    id: 0,
    kind: 'bolt',
    craft: { phase: 'out' },
    x: player.x,
    y: player.y,
    vx: Math.cos(a),
    vy: Math.sin(a),
    r: boltRadius(run),
    left: boltRange(run),
  }
  hero.event({ type: 'cast', primary: run.weapon, facing: a })
  $('result').textContent = 'Firing…'
}

function circle(x, y, r, color, stroke = 0) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  if (stroke) {
    ctx.lineWidth = stroke
    ctx.strokeStyle = color
    ctx.stroke()
  } else {
    ctx.fillStyle = color
    ctx.fill()
  }
}

// Stop the probe exactly where the moving bolt first grazes the visible body.
// A paused timeline freezes the target, never the diagnostic shot.
function advanceShot(dt, boss) {
  const { x, y, vx, vy, r } = shot
  const travel = Math.min(shot.left, dt * boltSpeed(run))
  const wall = wallHit(x, y, x + travel * vx, y + travel * vy, r)
  const step = travel * (wall?.t ?? 1)
  const hit = hitBossMask(mask, boss, x, y, x + step * vx, y + step * vy, bossBoltRadius(r))
  shot.x += vx * Math.min(1, hit) * step
  shot.y += vy * Math.min(1, hit) * step
  shot.left -= travel
  const ended =
    wall ||
    hit <= 1 ||
    shot.left <= 0 ||
    Math.abs(shot.x - center.x) > canvas.width / (2 * zoom) ||
    Math.abs(shot.y - center.y) > canvas.height / (2 * zoom)
  if (!ended) return
  const kind = hit <= 1 ? 'hit' : wall ? 'wall' : 'miss'
  $('result').dataset.kind = kind
  $('result').textContent = { hit: 'Hit', miss: 'Miss', wall: 'Blocked by wall' }[kind]
  if (kind !== 'miss') {
    mark = shot
    setPlaying(false)
  }
  shot = null
}

function paint(now) {
  const dt = Math.min(1 / 30, (now - lastTime) / 1000)
  lastTime = now
  const boss = target()
  const key = clip()
  if (playing) {
    elapsed += dt
    $('frame').value = frameAt(key, elapsed, true) + 1
    mark = null
  }
  const frame = currentFrame()
  $('frameNo').textContent = frame + 1 + ' / ' + clipMeta(key).n
  const { width, height } = canvas
  const left = center.x - width / (2 * zoom),
    top = center.y - height / (2 * zoom)
  ctx.imageSmoothingEnabled = false
  if (map.naturalWidth)
    ctx.drawImage(
      map,
      left / 4,
      top / 4,
      width / (4 * zoom),
      height / (4 * zoom),
      0,
      0,
      width,
      height,
    )
  ctx.save()
  ctx.scale(zoom, zoom)
  ctx.translate(-left, -top)
  const flip = $('flip').checked
  const size = scale()
  mask = bossMask(type(), key, frame, boss.x, boss.y, flip, size)
  const half = bodyHalf(boss) * size
  ctx.fillStyle = '#07052896'
  ctx.beginPath()
  ctx.ellipse(boss.x, boss.y + half - 4, half * 0.73, Math.min(13, half * 0.2), 0, 0, 2 * Math.PI)
  ctx.fill()
  const drawn = drawClip(
    ctx,
    key,
    frame,
    boss.x,
    boss.y + bosses[type()].shift * size,
    mask.sy,
    flip,
  )
  $('loading').hidden = drawn && map.naturalWidth > 0
  if (!drawn && artStats().failed.includes(key))
    $('loading').textContent = 'Boss artwork unavailable'
  if ($('mask').checked) {
    ctx.fillStyle = '#46ffd545'
    fillBossMask(ctx, mask)
  }
  if ($('contact').checked) {
    circle(boss.x, boss.y, boss.r, '#281326', 4)
    circle(boss.x, boss.y, boss.r, '#ffce77', 2)
  }
  hero.direction = boss.x < player.x ? 4 : 0
  hero.advance(run, dt)
  hero.draw(ctx, player.x, player.y, zoom)
  if ($('contact').checked) {
    const touching = Math.hypot(player.x - boss.x, player.y - boss.y) <= player.r + boss.r
    circle(player.x, player.y, player.r, touching ? '#ff647d' : '#ffce77', 2)
  }
  if (shot) advanceShot(dt, boss)
  if (shot || mark) {
    const { x, y, r } = shot || mark
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.moveTo(player.x, player.y)
    ctx.lineTo(x, y)
    ctx.strokeStyle = '#f4edffc9'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.setLineDash([])
    if (spell.sheet) drawShot(ctx, shot || mark, null, 0, true, null, spell)
    circle(x, y, bossBoltRadius(r), '#fff1ff', 1.6)
  }
  ctx.restore()
  const heightUnits = Math.round(mask.bottom - mask.top)
  $('area').textContent = !heightUnits
    ? 'Portal only'
    : Math.round(mask.right - mask.left) + ' × ' + heightUnits + ' units'
  // Median standing height in world units from scripts/measure-bodies.mjs.
  $('compare').textContent = !heightUnits
    ? 'No target'
    : (heightUnits / 77.88).toFixed(1) + '× Orin’s height'
  requestAnimationFrame(paint)
}

recenter()
poseChanged()
setPlaying(playing)
requestAnimationFrame(paint)
