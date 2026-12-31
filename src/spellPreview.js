import { evolutionLife, paintEvolution } from './evolutionArt.js'
import { EVOLUTIONS } from './evolutionCatalog.js'
import { paintFields } from './elementArt.js'
import { Run } from './sim.js'
import { HEROES } from './heroes.js'
import { enableProgress } from './progression.js'
import { tickElements } from './elements.js'
import { weaponFor } from './weapons.js'
import { modRanks, hasBlast, freezeChance } from './modifiers.js'
import { drawSorcery } from './sorcery.js'
import { worldFX } from './worldArt.js'
import { BattleFeedback, paintLaunch, paintContact } from './combatFeel.js'
import { addTrails, HorizonArt, horizonBolt, drawShot, drawTrails, spellWake } from './spellArt.js'
import { HeroPose } from './heroPose.js'
import { createSpellCache, fullBolt, spellName } from './spellFusion.js'
export { spellName }

const width = 1440
const height = 516
const fullView = { x: 0, y: 0, w: width, h: height }
const lane = height / 2
const dt = 1 / 60
const distant = [
  [683, lane],
  [927, lane - 14],
  [1178, lane + 19],
  [804, lane - 135],
]

const clustered = [
  [701, lane],
  [825, lane - 85],
  [868, lane + 71],
  [1023, lane + 12],
]
const targets = (run) => (run.evolution ? clustered : distant)

// Only copy gameplay primitives. No shared cooldowns, random streams,
// side spells, campaign callbacks, rewards, snapshots or input handlers.
export function createSpellDemo(source) {
  const run = new Run(4231, 'normal', source.hero)
  run.world = { width, height }
  run.weapon = weaponFor(run.hero, source.weapon).id
  run.awakened = !!source.awakened
  run.evolution = source.evolution ?? null
  run.looks = source.looks
  enableProgress(run, modRanks(source.mods, run.hero))
  const points = targets(run)
  run.player.x = 340
  run.player.y = lane
  run.cast = 0
  for (const [x, y] of points) {
    const target = run.spawn('brute', x, y)
    target.hp = target.maxHp = 1e9
  }
  let frame = 0,
    settling = 0
  return {
    run,
    ended: false,
    step() {
      if (this.ended) return
      run.events.length = 0
      run.elapsed = run.time = ++frame * dt
      // Anchor the targets between steps even after a knockback or pull.
      for (const [i, e] of run.enemies.entries()) {
        const returnRate = run.evolution === 'voidbinder' ? 0.08 : 1
        e.x += (points[i][0] - e.x) * returnRate
        e.y += (points[i][1] - e.y) * returnRate
        e.flash = Math.max(0, e.flash - dt)
        e.chill = Math.max(0, e.chill - dt)
        e.frozen = Math.max(0, (e.frozen ?? 0) - dt)
      }
      run.reindex()
      // Keep the live weapon cadence, including bonus haste.
      if (run.casts < 5) run.moveHero(dt, {})
      tickElements(run, dt)
      run.moveShots(dt)
      const done = run.casts === 5 && !run.craftState.echoes.length && !run.shots.some(fullBolt)
      this.ended = (done && ++settling >= 18) || frame >= 720
    },
  }
}

export function spellPreviewPanel(run, { close, btn }) {
  const m = modRanks(run.mods, run.hero)
  const count = m.fork ? m.fork + 2 : 1
  const weapon = weaponFor(run.hero, run.weapon)
  const name = spellName(run)
  const fans = [count + (count === 1 ? ' bolt' : ' bolts') + ' per fan']
  if (m.mirror) fans.push(count + ' more behind')
  if (m.echo) fans.push('Repeat after 0.3s')
  const traits = [
    m.velocity && `+${m.velocity * 15}% speed, +${m.velocity * 5}% range`,
    m.magnify && `+${m.magnify * 15}% width`,
    m.homing && 'Seek foes',
    m.pierce && 'Pierce targets',
    m.blast && 'Blast on hit',
    m.magnify && hasBlast(m) && `+${m.magnify * 5}% Blast radius`,
    m.chain && 'Chain lightning',
    m.ember && 'Burn',
    (m.frost || m.absolute) && `${freezeChance(m)}% freeze`,
    m.toxin && 'Poison',
    m.ricochet && 'Wall bounce 100%, nearby foe 65%',
    m.recall && 'Return to you',
    m.horizon && (m.recall ? 'Orbit on catch' : 'May return and orbit'),
    m.fragmentation && `${2 * m.fragmentation} shards on break`,
    m.overcharge && 'Triple damage on cast five',
  ].filter(Boolean)
  return `${close}
    <div class="demo-title"><span>${name === weapon.name ? 'Test spell' : weapon.name}${run.evolution ? ' · ' + EVOLUTIONS[run.evolution].name : run.awakened ? ' · Awakened' : ''}</span>
      <h2>${name}</h2>
    </div>
    <div class="demo-stage">
      <canvas width="${width}" height="${height}" data-preview-canvas role="img" aria-label="${HEROES[run.hero].name} using their weapon five times at four training targets"></canvas>
      <span data-preview-count></span>
    </div>
    <div class="demo-readout">
      <strong>${fans.join(' · ')}</strong>
      <p>${traits.join(' · ') || weapon.description}</p>
    </div>
    <div class="demo-controls">
      <button class="btn gold" data-preview="toggle"><span>Pause</span></button>
      <button class="btn" data-preview="replay"><span>Replay</span></button>
      ${btn('back', 'Back')}
    </div>
    <p class="demo-note">Rod only. Side spells, Starfall, Mythics and temporary bonuses are off. Chance effects may vary.</p>`
}

function drawTarget(c, e, x, y) {
  c.fillStyle = '#110f2c'
  c.fillRect(x - 34, y + 57, 68, 12)
  c.fillStyle = '#b87847'
  c.fillRect(x - 8, y + 20, 16, 38)
  const body = e.frozen ? '#8eefff' : e.flash ? '#fffcef' : '#eb7353'
  for (const [d, color] of [
    [51, '#160f32'],
    [45, '#ffc77a'],
    [38, body],
    [29, '#fff3ce'],
    [19, body],
    [9, '#472048'],
  ]) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, d, 0, Math.PI * 2)
    c.fill()
  }
  const colors = [e.burn && '#ff823c', e.chill && '#77ecff', e.venom && '#b6ff60'].filter(Boolean)
  colors.forEach((color, i) => {
    c.fillStyle = color
    c.fillRect(x + (i - (colors.length - 1) / 2) * 24 - 8, y - 78, 17, 17)
  })
}

function drawRange(c, run, trails, effects, style, bolts, reduced, pose, feedback, accents) {
  c.imageSmoothingEnabled = false
  c.clearRect(0, 0, width, height)
  c.fillStyle = '#778eb1'
  for (let x = 14; x < width; x += 57) c.fillRect(x, lane - 3, 26, 6)
  paintFields(c, run, run.time, reduced)
  for (const e of run.enemies) drawTarget(c, e, e.x, e.y)
  const p = run.player
  const wake = spellWake(style)
  worldFX(c, accents, run, run.time, reduced)
  paintLaunch(c, feedback.launch, reduced, 1)
  paintContact(c, feedback.contact, reduced)
  for (const e of effects) {
    if (e.type === 'evolution') continue
    if (e.kind) {
      c.globalAlpha = 1
      e.age = run.time - e.time
      drawSorcery(c, e, reduced)
      continue
    }
    c.globalAlpha = Math.max(0, 1 - (run.time - e.time) / 0.28)
    c.strokeStyle = e.color || style.color
    c.lineWidth = 7
    c.beginPath()
    const progress = reduced ? 0.7 : 1 - c.globalAlpha
    c.arc(e.x, e.y, (e.r || 68) * (0.2 + 0.8 * progress), 0, Math.PI * 2)
    c.stroke()
  }
  c.globalAlpha = 1
  drawTrails(c, trails, reduced, true, run.shots.length > 60)
  for (const s of run.shots) {
    if (horizonBolt(s)) accents.horizon.collect(s)
    else if ((fullBolt(s) && style.sheet) || bolts.naturalWidth)
      drawShot(c, s, bolts, run.time, reduced, null, style, wake)
    else {
      c.fillStyle = s.color
      c.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2)
    }
  }
  for (const e of effects)
    if (e.type === 'evolution') {
      e.age = run.time - e.time
      paintEvolution(c, e, reduced)
    }
  accents.horizon.draw(c, p, style, reduced)
  pose.draw(c, p.x, p.y + 28, 1, 2.1)
}

export function mountSpellPreview(source, reduced = false, asset = (file) => file) {
  const canvas = document.querySelector('[data-preview-canvas]')
  canvas.style.backgroundImage =
    'linear-gradient(#090f3270, #090f3270),url("' + asset('arena/zone1.png') + '")'
  const c = canvas.getContext('2d')
  const toggle = document.querySelector('[data-preview="toggle"]')
  const replay = document.querySelector('[data-preview="replay"]')
  const count = document.querySelector('[data-preview-count]')
  const bolts = new Image()
  const accents = { cleaves: [], horizon: new HorizonArt() }
  const cache = createSpellCache()
  const trails = new Map()
  const snapshot = {
    hero: source.hero,
    weapon: source.weapon,
    awakened: source.awakened,
    evolution: source.evolution,
    looks: source.looks,
    mods: modRanks(source.mods, source.hero),
  }
  let demo, style, playing, last, clock, request, effects, pose, feedback
  function paint() {
    drawRange(c, demo.run, trails, effects, style, bolts, reduced, pose, feedback, accents)
    const text = 'Cast ' + demo.run.casts + ' / 5'
    if (count.textContent !== text) count.textContent = text
  }
  function advance() {
    demo.step()
    const run = demo.run
    for (const f of accents.cleaves) f.age += dt
    while (accents.cleaves[0]?.age >= 0.36) accents.cleaves.shift()
    for (const e of run.events) {
      if (e.type === 'cleave') accents.cleaves.push({ ...e, life: 0.36, age: 0 })
      if (e.type === 'cast') {
        pose.event(e)
        feedback.cast(e)
      }
      if (e.type === 'hit') feedback.hit(e, fullView, run.player)
    }
    feedback.advance(dt, run.player, reduced)
    pose.advance(run, dt, reduced)
    addTrails(trails, run.shots, dt, reduced, true, style, run.mods)
    effects = effects.filter((e) => run.time - e.time < e.life)
    for (const e of run.events) {
      if (e.type === 'evolution') {
        if (effects.length >= 40) effects.shift()
        effects.push({ ...e, life: evolutionLife, time: run.time })
        continue
      }
      if (effects.length >= 40) continue
      const kind =
        e.type === 'burst' && e.rune === 'blast'
          ? 'blast'
          : e.type === 'arc' || e.type === 'vortex'
            ? e.type
            : null
      if (
        kind ||
        (e.type === 'element' && e.r) ||
        ['burst', 'gate', 'reaction', 'skillPulse', 'lightning'].includes(e.type)
      ) {
        const life = kind === 'blast' ? 0.49 : kind === 'vortex' ? 0.56 : 0.28
        effects.push({ ...e, kind, life, time: run.time, seed: effects.length })
      }
    }
  }
  function tick(now) {
    clock += Math.min((now - last) / 1000, 0.1) * 0.75
    last = now
    while (clock >= dt && !demo.ended) {
      advance()
      clock -= dt
    }
    paint()
    if (demo.ended) play(false)
    else request = requestAnimationFrame(tick)
  }
  function play(active) {
    cancelAnimationFrame(request)
    playing = active && !document.hidden
    toggle.querySelector('span').textContent = playing ? 'Pause' : 'Play'
    last = performance.now()
    if (playing) request = requestAnimationFrame(tick)
  }
  function start(active) {
    demo = createSpellDemo(snapshot)
    pose = new HeroPose(demo.run)
    feedback = new BattleFeedback()
    style = cache.resolve(demo.run)
    clock = 0
    effects = []
    accents.cleaves.length = 0
    trails.clear()
    // Show the first weapon contact even before reduced-motion users press Play.
    for (let i = 0; i < 8; i++) advance()
    paint()
    play(active)
  }
  function visibility() {
    if (document.hidden) play(false)
  }
  toggle.onclick = () => (demo.ended ? start(true) : play(!playing))
  replay.onclick = () => start(true)
  document.addEventListener('visibilitychange', visibility)
  bolts.onload = paint
  bolts.src = asset('bolts.png')
  start(!reduced)
  toggle.focus({ preventScroll: true })
  return () => {
    cancelAnimationFrame(request)
    bolts.onload = toggle.onclick = replay.onclick = null
    document.removeEventListener('visibilitychange', visibility)
    trails.clear()
    cache.clear()
  }
}
