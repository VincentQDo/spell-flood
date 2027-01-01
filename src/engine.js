import { evolutionLife, paintEvolution } from './evolutionArt.js'
import { paintHazard } from './hazardArt.js'
import { bodyHalf, eliteScale, fallback } from './bodyScale.js'
import { resetArt } from './moonwell.js'
import Phaser from 'phaser'
import { approachCues, crownGuide, specialWarning, telegraph, releaseCues } from './arrivalArt.js'
import {
  BattleFeedback,
  dashMeter,
  denseBattle,
  hitMaterial,
  paintContact,
  paintLaunch,
  recoilPose,
} from './combatFeel.js'
import { drawRegionalActor, warmRegions, warmBoss, queueDefeat, drawDefeat } from './regionalArt.js'
import { queueBounty, drawBounty } from './bountyFx.js'
import { standardFrame, phoneFrame } from './viewport.js'
import { probeGL } from './glBatch.js'
import { GLPaint } from './glPaint.js'
import { FramePacing, MobileCadence } from './framePacing.js'
import { Crowd, reducedScale } from './crowd.js'
import {
  camera,
  terrain,
  paintCrowd,
  worldFX,
  guideHero,
  inView,
  worldSkin,
  beaconLabel,
} from './worldArt.js'
import { HEROES } from './heroes.js'
import { paintActiveSkill, paintSkill, warmSkills, companions } from './heroArt.js'
import { HeroPose, drawPose } from './heroPose.js'
import { paintImpact, paintSpark, paintSpellAccent, sparkFamily, warmImpacts } from './combatFx.js'
import { MODS, allIds } from './modifiers.js'
import { RUNES } from './sim.js'
import {
  addTrails,
  HorizonArt,
  horizonBolt,
  fusionForShot,
  drawShot,
  drawTrails,
  bloom,
  corona,
  spellWake,
} from './spellArt.js'
import { createSpellCache } from './spellFusion.js'
import {
  warmElements,
  paintElements,
  paintFields,
  paintWardBadges,
  badges,
  faultWarning,
} from './elementArt.js'
import { REACTIONS } from './elements.js'
import { drawSorcery, warmSorcery } from './sorcery.js'
import { shatter, drawShard, impact } from './impact.js'
const TAU = Math.PI * 2
const feet = {
  hero: 15,
  dragon: 36,
  burrower: 13,
  warder: 15,
  summoner: 17,
  gunner: 17,
  wisp: 8,
  wisp2: 8,
  wisp3: 8,
  bat2: 9,
  bat3: 9,
  brute: 18,
  archer: 11,
  bat: 9,
  mage: 15,
  knight: 22,
  king: 31,
  moth: 31,
}
const focus = {
  hero: [24, -10],
}
const glowCache = new Map()
function glowTexture(color) {
  if (!glowCache.has(color)) {
    const s = document.createElement('canvas')
    s.width = s.height = 96
    const g = s.getContext('2d', { willReadFrequently: true }),
      f = g.createRadialGradient(48, 48, 0, 48, 48, 48)
    f.addColorStop(0, color)
    f.addColorStop(1, color + '00')
    g.fillStyle = f
    g.fillRect(0, 0, 96, 96)
    glowCache.set(color, s)
  }
  return glowCache.get(color)
}
function glow(c, x, y, r, color, alpha = 0.5) {
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = alpha
  c.drawImage(glowTexture(color), x - r, y - r, r * 2, r * 2)
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
}
function ellipse(c, x, y, r, h, color, width = 0) {
  c.beginPath()
  c.ellipse(x, y, r, h, 0, 0, TAU)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function mark(c, x, y, size, color) {
  c.fillStyle = color
  c.fillRect(Math.round(x - size), Math.round(y - size * 0.25), size * 2, Math.ceil(size * 0.5))
  c.fillRect(Math.round(x - size * 0.25), Math.round(y - size), Math.ceil(size * 0.5), size * 2)
}
// Cache per tint instead of per damage total. Endgame volleys produce
// thousands of distinct integers and can churn a whole-label texture cache.
const damageAtlas = new Map()
function damageText(c, x, y, value, color) {
  if (!Number.isSafeInteger(value) || value < 0) return label(c, x, y, value, color, 23)
  if (c.damage) return c.damage(x, y, value, color)
  let glyphs = damageAtlas.get(color)
  if (!glyphs) {
    if (damageAtlas.size >= 48) damageAtlas.delete(damageAtlas.keys().next().value)
    const sheet = document.createElement('canvas')
    sheet.width = 240
    sheet.height = 29
    const g = sheet.getContext('2d', { willReadFrequently: true })
    const widths = []
    for (let i = 0; i < 10; i++) {
      label(g, 24 * i + 12, 22, i, color, 23)
      widths.push(Math.round(g.measureText(i).width))
    }
    glyphs = { sheet, widths }
    damageAtlas.set(color, glyphs)
  }
  const text = String(value)
  const { sheet, widths } = glyphs
  let width = 0
  for (let i = 0; i < text.length; i++) width += widths[text.charCodeAt(i) - 48]
  x -= width / 2
  for (let i = 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 48
    c.drawImage(sheet, digit * 24, 0, 24, 29, x + widths[digit] / 2 - 12, y - 22, 24, 29)
    x += widths[digit]
  }
}
function label(c, x, y, v, color, size = 26) {
  c.lineWidth = 4
  c.strokeStyle = '#090924'
  c.font = size + 'px "Jersey 10"'
  c.textAlign = 'center'
  c.strokeText(v, x, y)
  c.fillStyle = color
  c.fillText(v, x, y)
}
function blit(c, img, x, y, frame, flip, key, elite) {
  const s = img.height
  const body = fallback[key]
  const factor = elite ? eliteScale : 1
  const size = body ? body.size * factor : 2 * s
  y += (body?.shift ?? 0) * factor
  if (flip) c.scale(-1, 1)
  c.drawImage(img, frame * s, 0, s, s, (flip ? -x : x) - size / 2, y - size / 2, size, size)
  if (flip) c.scale(-1, 1)
}
// The same nearest-enemy query drives aim and the next primary bolt.
// Leave the center open so a warning, sprite or health bar is still visible.
function aimBrackets(c, e, progress, calm) {
  if (!e) return
  const x = Math.round(e.x),
    y = Math.round(e.y)
  const margin = calm ? 0 : Math.round(6 * (1 - progress))
  const w = Math.round(e.r * 1.36) + 6 + margin,
    h = e.r + 6 + margin
  c.save()
  c.globalAlpha = calm ? 0.9 : 0.56 + 0.44 * progress
  c.lineJoin = 'miter'
  c.beginPath()
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      const ex = x + dx * w,
        ey = y + dy * h
      c.moveTo(ex - 10 * dx, ey)
      c.lineTo(ex, ey)
      c.lineTo(ex, ey - 10 * dy)
    }
  }
  c.lineWidth = 6
  c.strokeStyle = '#150b2b'
  c.stroke()
  c.lineWidth = 3
  c.strokeStyle = '#ffdc73'
  c.stroke()
  c.restore()
}
function item(c, d, t) {
  const heart = d.kind === 'heart',
    color = heart ? '#ff5084' : '#ffdf62'
  const y = Math.round(d.y + Math.sin(t * 5 + d.id) * 4)
  glow(c, d.x, y, 35, color, 0.55)
  if (d.life < 2 && Math.sin(t * 19) < 0) return
  ellipse(c, d.x, y, 16, 16, '#121032')
  ellipse(c, d.x, y, 15, 15, color, 2)
  const bitmap = heart
    ? ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']
    : ['001110', '001100', '011000', '011110', '000100', '001000', '010000']
  c.fillStyle = color
  for (const [j, row] of bitmap.entries())
    for (let i = 0; i < row.length; i++)
      if (row[i] === '1') c.fillRect(Math.round(d.x + (i - 3.5) * 3), y + (j - 3) * 3, 3, 3)
}
// Tiny faceted shards share two prelit tiles. Each pickup costs one sprite
// on both Canvas and GL, even when a whole wave flies into the player.
const crystals = []
function gem(c, d, time, calm) {
  const rank = d.value >= 5 ? 1 : 0
  let tile = crystals[rank]
  if (!tile) {
    tile = crystals[rank] = document.createElement('canvas')
    tile.width = tile.height = 48
    const g = tile.getContext('2d', { willReadFrequently: true })
    const colors = rank
      ? ['', '#220d39', '#af4824', '#ff9b26', '#ffe050', '#ffffd2']
      : ['', '#090836', '#125fd4', '#25adff', '#56fcff', '#edffff']
    const rows = [
      '000010000',
      '000151000',
      '001554100',
      '015544310',
      '154443321',
      '014333210',
      '001332100',
      '000121000',
      '000010000',
    ]
    glow(g, 24, 24, 24, colors[3], 0.67)
    for (const [j, row] of rows.entries()) {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '0') continue
        g.fillStyle = colors[row[i]]
        g.fillRect(15 + i * 2, 15 + j * 2, 2, 2)
      }
    }
  }
  const r = rank ? 32 : 22
  const rise = calm ? 0 : Math.sin(time * 4 + d.y * 0.13) * 2
  c.drawImage(tile, Math.round(d.x) - r, Math.round(d.y + rise) - r, r * 2, r * 2)
}
class Arena extends Phaser.Scene {
  constructor(api, mobile) {
    super('arena')
    this.api = api
    this.mobile = mobile
    this.frame = standardFrame
  }
  preload() {
    const load = (name, file) => this.load.image(name, this.api.asset(file))
    load('bolts', 'bolts.png')
    load('wildlands', 'arena/wildlands.png')
    for (const id in feet) load(id, 'sprites/' + id + '.png')
    this.load.on('loaderror', (file) => this.api.error(file.key))
  }
  create() {
    this.mapImage = this.textures.get('wildlands').getSourceImage()
    this.specials = []
    this.frontBosses = []
    this.crowd = {}
    this.bolts = this.textures.get('bolts').getSourceImage()
    this.art = {}
    for (const id in feet) {
      const img = this.textures.get(id).getSourceImage()
      this.art[id] = img
      if (HEROES[id]) continue
      const mask = document.createElement('canvas')
      mask.width = img.width
      mask.height = img.height
      const c = mask.getContext('2d', { willReadFrequently: true })
      c.drawImage(img, 0, 0)
      c.globalCompositeOperation = 'source-in'
      c.fillStyle = '#fff'
      c.fillRect(0, 0, img.width, img.height)
      this.art[id + 'flash'] = mask
    }
    this.installRenderer()
    if (this.mobile) {
      const resize = () => {
        this.frameDirty = true
        if (this.run && !document.hidden && !this.game.loop.running) this.game.loop.wake()
      }
      window.addEventListener('resize', resize)
      this.events.once('shutdown', () => window.removeEventListener('resize', resize))
    }
    this.clear()
    // Don't allocate the 48 MiB sprite atlas on a phone's title screen.
    if (!this.mobile) this.selectRenderer()
    this.events.on('render', (renderer) => {
      if (this.run) this.renderBattle(renderer.currentContext)
    })
    this.api.ready(this)
    // Bake the first Nova in small idle slices. Browsers without idle
    // callbacks build exactly the same frames lazily when first displayed.
    if (window.requestIdleCallback && !this.api.settings.reduced) {
      let index = 0
      const prime = (idle) => {
        const until = performance.now() + 2
        while (index < 32 && idle.timeRemaining() > 1 && performance.now() < until) {
          // Keep texture transfers out of the first Nova when idle time permits.
          const cache = this.gpuActive ? this.gpu : null
          if (index < 16) warmElements(index, cache)
          else warmSorcery(index - 16, cache)
          index++
        }
        if (index < 32) window.requestIdleCallback(prime)
      }
      window.requestIdleCallback(prime)
    }
  }
  installRenderer() {
    this.game.canvas.dataset.renderer = 'canvas'
    this.gpuActive = false
    this.gpuAvailable = false
    this.gpuHardware = false
    try {
      const device = probeGL(this.mobile)
      if (!device) return
      this.device = device
      this.gpuAvailable = true
      this.gpuHardware = device.hardware
      device.canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault()
        this.gpuAvailable = false
        this.gpu = null
        this.selectRenderer()
        if (!this.game.loop.running) this.game.loop.wake()
      })
      device.canvas.addEventListener('webglcontextrestored', () => {
        this.gpuAvailable = true
        this.selectRenderer()
        if (!this.game.loop.running) this.game.loop.wake()
      })
    } catch (error) {
      console.warn('WebGL 2 unavailable', error)
    }
  }
  get outputCanvas() {
    return this.gpuActive ? this.device.canvas : this.game.canvas
  }
  capturePhoto(callback) {
    // Mobile WebGL only keeps pixels until the browser composites the frame.
    // Repaint the frozen pose in the same task as the readback, without a tick.
    if (this.mobile && this.gpuActive) this.renderBattle(this.game.context)
    this.outputCanvas.toBlob(callback, 'image/png')
  }
  selectRenderer() {
    const mode = this.api.settings.graphics ?? 'auto'
    const useHardware = mode === 'auto' || (this.mobile && mode === 'fast')
    let enabled = this.gpuAvailable && (mode === 'gpu' || (useHardware && this.gpuHardware))
    if (enabled && !this.gpu) {
      try {
        this.gpu = new GLPaint(this.device.gl)
        if (!this.device.canvas.isConnected) this.game.canvas.after(this.device.canvas)
      } catch (error) {
        console.warn('Falling back to Canvas', error)
        enabled = this.gpuAvailable = false
      }
    }
    if (enabled === this.gpuActive) return
    this.gpuActive = enabled
    this.game.canvas.hidden = enabled
    this.device.canvas.hidden = !enabled
    if (enabled) this.fast = false
  }
  renderBattle(context) {
    if (this.gpuActive) {
      const gpu = this.gpu
      try {
        gpu.begin()
        this.paint(gpu)
        gpu.flush()
        return
      } catch (error) {
        console.warn('WebGL drawing failed, switching to Canvas', error)
        this.gpuAvailable = false
        this.selectRenderer()
        this.setOutput(1)
      }
    }
    this.paint(context)
  }
  clear() {
    resetArt()
    this.run = this.landscape = null
    this.frame = standardFrame
    this.setOutput(1)
    this.clock = this.shake = this.red = 0
    this.fx = []
    this.sparkPool ??= []
    this.sparkIndex = 0
    this.ranks = null
    this.labels = new Map()
    this.heroFx = []
    this.heroPose = null
    this.elementFx = []
    this.cleaves = []
    this.fallen = []
    this.bounties = []
    this.clearedCircles = []
    this.bossTracks = new WeakMap()
    this.reactionAt = -10
    this.starAt = -1
    this.lastCast = -1
    this.feedback = new BattleFeedback()
    this.dense = false
    this.fast = false
    this.pacing = new FramePacing(this.mobile)
    this.spells = []
    this.fxSeed = 0
    this.trails = new Map()
    this.spellCache ??= createSpellCache()
    this.spellCache.clear()
  }
  start(run) {
    this.clear()
    this.run = run
    this.heroPose = new HeroPose(run)
    warmSkills(run.hero)
    warmImpacts()
    this.ranks = run.mods
    this.featherSpent = run.rewards?.spent
    if (run.status === 'playing' && run.time === 0 && run.campaign) {
      if (run.wave === run.finalWave + 1) this.accent('endless', run.player, 124, 0.62)
      if (run.rewards?.treasure === 'blood') this.accent('blood', run.player, 73, 0.45)
    }
    warmRegions()
    this.api.motion?.reset(run.player)
    this.syncFrame()
    this.selectRenderer()
    if (this.api.settings.graphics === 'fast') this.fast = true
    camera(run, 0, false, this.frame)
    // A 2048 × 1536 pixel readback and a full software terrain copy
    // every frame cost more than native drawing for the smaller phone
    // presets. Decide once at entry so a spawn cannot cause a readback.
    this.useCrowdBatch = !this.mobile || run.legion || run.stock?.population >= 350
    if (!this.useCrowdBatch) this.batch = null
    if (this.useCrowdBatch && !this.gpuActive && this.api.settings.graphics !== 'full') {
      // Prepare both backing resolutions at the fixed world scale.
      // Switching down during a burst must never decode the terrain then.
      this.batch ??= new Crowd(this.mapImage)
      for (const scale of [reducedScale, 1]) {
        this.batch.resize(scale, this.frame)
        this.batch.prepare(this.art, feet, run.view.zoom)
      }
    }
    this.face = false
    this.lastCD = 0
  }
  syncFrame() {
    if (this.mobile) {
      if (this.frameDirty || this.frame === standardFrame) {
        this.frameDirty = false
        this.frame = phoneFrame(
          document.documentElement.clientWidth,
          document.documentElement.clientHeight,
        )
        return true
      }
    } else if (this.frame !== standardFrame) {
      this.frame = standardFrame
      return true
    }
    return false
  }
  // Keep spell art in its own budget so a shower of debris can't hide it.
  spell(kind, e, life) {
    const calm = this.api.settings.reduced
    const max = this.fast ? 18 : calm ? 22 : 68
    // Fork/Chain can retrace the same link several times in a single tick.
    // Consolidate coincident bolts, leaving both damage and knockback intact.
    if (this.dense && (kind === 'vortex' || kind === 'blast' || kind === 'frost')) {
      for (let i = this.spells.length - 1; i >= 0; i--) {
        const prev = this.spells[i]
        if (prev.age > 0.09) break
        if (prev.kind === kind && Math.abs(prev.x - e.x) + Math.abs(prev.y - e.y) < 24) return
      }
    }
    if (kind === 'arc') {
      for (let i = this.spells.length - 1; i >= 0; i--) {
        const prev = this.spells[i]
        if (prev.age > 0.065) break
        if (prev.kind !== 'arc') continue
        if (
          Math.abs(prev.x - e.x) +
            Math.abs(prev.y - e.y) +
            Math.abs(prev.tx - e.tx) +
            Math.abs(prev.ty - e.ty) <
            12 ||
          Math.abs(prev.x - e.tx) +
            Math.abs(prev.y - e.ty) +
            Math.abs(prev.tx - e.x) +
            Math.abs(prev.ty - e.y) <
            12
        )
          return
      }
    }
    while (this.spells.length >= max) {
      const oldest = this.spells.findIndex((f) => f.kind !== 'nova' && f.kind !== 'evolution')
      if (oldest < 0) break
      this.spells.splice(oldest, 1)
    }
    this.spells.push({ ...e, kind, age: 0, life, seed: this.fxSeed++ })
  }
  addEffect(kind, data, life) {
    if (
      this.fx.length >= (this.fast ? 112 : 490) &&
      kind !== 'ghost' &&
      !(kind === 'text' && data.id === undefined)
    )
      return
    data.kind = kind
    data.age = 0
    data.life = life
    this.fx.push(data)
    if (kind === 'text' && data.id !== undefined) this.labels.set(data.id, data)
  }
  accent(accent, point, r, life) {
    this.spell('accent', { accent, x: point.x, y: point.y, r }, life)
  }
  sparks(x, y, color, n, speed = 150) {
    if (this.api.settings.reduced) n = Math.floor(n * 0.4)
    else if (this.fx.length > 300 || this.dense) n = Math.ceil(n * 0.54)
    n = Math.min(n, (this.fast ? 76 : 440) - this.fx.length)
    if (n <= 0) return
    const family = sparkFamily(color)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = (0.25 + Math.random()) * speed
      const f = this.sparkPool.pop() || {}
      f.x = x
      f.y = y
      f.color = color
      f.dx = Math.cos(a) * v
      f.dy = Math.sin(a) * v
      f.particle = family + (this.sparkIndex++ & 7)
      this.addEffect('spark', f, 0.18 + Math.random() * 0.27)
    }
  }
  handle(e) {
    const { type, x, y, color, enemy } = e
    if (
      (type === 'hit' || type === 'element' || type === 'spores' || type === 'death') &&
      !inView(this.run.view, x, y, 200)
    )
      return
    const big = enemy === 'king' || enemy === 'knight' || enemy === 'moth' || enemy === 'dragon'
    const text = (v, color) =>
      this.addEffect('text', { x: x + Math.random() * 14 - 7, y: y - 26, v, color }, 0.53)
    switch (type) {
      case 'rescue':
        this.accent('shrine', e, 60, 0.4)
        if (!this.api.settings.reduced) this.sparks(x, y, color, 8, 125)
        break
      case 'evolution':
        this.spell('evolution', e, evolutionLife)
        break
      case 'shrine':
        this.accent('shrine', e, 115, 0.62)
        this.sparks(x, y, color, 36, 255)
        break
      case 'cleave':
        this.cleaves.push({ ...e, life: 0.36, age: 0 })
        break
      case 'sitePulse':
        this.accent('sitePulse', e, 232, 0.57)
        this.sparks(x, y, color, 25, 272)
        break
      case 'fissure':
        this.heroFx.length < 48 && this.sparks(x, y, '#ffb344', 12, 190)
        this.elementFx.push({ ...e, rune: 'fissure', age: 0, life: 0.55 })
        break
      case 'element':
      case 'spores':
      case 'reaction': {
        const reaction = type === 'reaction'
        if (reaction && this.clock - this.reactionAt > 0.75 && !this.api.settings.reduced) {
          this.reactionAt = this.clock
          this.addEffect(
            'text',
            {
              x,
              y: Math.max(115, y - 45),
              v: REACTIONS[e.reaction].name,
              color,
            },
            0.77,
          )
        }
        const batch = this.elementFx
        if (batch.length >= (this.fast || this.api.settings.reduced ? 13 : 38)) {
          if (!reaction) break
          batch.shift()
        }
        if (this.dense)
          for (let i = batch.length - 1; i >= 0; i--) {
            const f = batch[i]
            if (f.age > 0.08) break
            if (
              f.rune === e.rune &&
              f.reaction === e.reaction &&
              Math.abs(f.x - x) + Math.abs(f.y - y) < 52
            )
              return
          }
        batch.push({ ...e, age: 0, life: reaction ? 0.42 : type === 'spores' ? 0.36 : 0.28 })
        break
      }
      case 'thunder':
        this.accent('thunder', e, 254, 0.36)
        this.sparks(x, y, '#91edff', 34, 410)
        this.addEffect('ring', { x, y, r: 254, color: '#54d1ff' }, 0.5)
        this.shake = 0.17
        break
      case 'skill':
      case 'skillMark':
      case 'deflect':
      case 'skillPulse':
      case 'lightning':
        if (this.heroFx.length < 48)
          this.heroFx.push({
            ...e,
            age: 0,
            seed: this.fxSeed++,
            life:
              type === 'skillMark'
                ? e.duration
                : type === 'skill'
                  ? 0.72
                  : type === 'lightning' || type === 'deflect'
                    ? 0.32
                    : 0.52,
          })
        if (type === 'skill') this.sparks(x, y, color, 22, 235)
        if (type === 'lightning') this.sparks(x, y, color, 10, 168)
        break
      case 'hit': {
        if (
          this.run.hero === 'hero' &&
          this.run.skillActive &&
          !this.api.settings.reduced &&
          this.clock >= this.starAt &&
          this.heroFx.length < 42
        ) {
          this.starAt = this.clock + 0.18
          this.heroFx.push({
            type: 'starCore',
            hero: 'hero',
            x,
            y,
            age: 0,
            life: 0.54,
            angle: 0,
            color: HEROES.hero.color,
            r: 68,
          })
        }
        const player = this.run.player
        this.feedback.hit(e, this.run.view, player)
        // Reserve the winner before budgeting lesser contacts. Saturating
        // the FX queue cannot hide a reflected bolt or a critical finish.
        const room = this.fx.length < (this.fast ? 48 : this.dense ? 135 : 230)
        if (room && !this.api.settings.reduced) {
          this.sparks(x, y, color, 1)
          if (this.feedback.best !== e)
            this.addEffect(
              'impact',
              {
                x,
                y,
                color,
                accent: e.boosted ? 'freeze' : 'hit',
                angle: Math.atan2(y - player.y, x - player.x),
              },
              0.135,
            )
        }
        if (this.api.settings.numbers) {
          // Coalesce simultaneous hits on a target so damage remains legible.
          const label = this.labels.get(e.id)
          if (label && label.age < 0.12) {
            label.v += e.damage
            label.color = '#ffcd61'
          } else if (room) {
            this.addEffect(
              'text',
              {
                id: e.id,
                v: e.damage,
                x,
                y: Math.max(98, y - 22),
                color: e.boosted ? '#95eaff' : '#fff7c5',
              },
              0.53,
            )
          }
        }
        break
      }
      case 'boss':
        warmBoss(enemy)
        break
      case 'bounty':
        queueBounty(this.bounties, e)
        break
      case 'death': {
        // Lethal hit and death share an ID. Missing/trimmed hit events
        // must not inherit the last foe's element.
        const hit = this.feedback.lethal
        const tint = big ? '#ffd753' : hit?.id === e.id ? hitMaterial(hit).color : '#ff879e'
        if (!big && this.fx.length > (this.fast ? 36 : this.dense ? 125 : 200)) break
        if ((big || !this.api.settings.reduced) && !queueDefeat(this, e)) {
          const moving =
            enemy === 'moth' || enemy === 'dragon'
              ? e.state === 'aim' || e.state === 'charge'
              : e.state === 'move' || e.state === 'charge'
          const frame = (moving ? 4 : 0) + (Math.floor(this.clock * (moving ? 11 : 6) + e.id) % 4)
          let piece = 0
          for (const f of shatter(this.art[worldSkin(enemy, e.id)], x, y, frame, e.flip, big)) {
            if (!big && this.fx.length > 230 && piece++ % 2) continue
            this.addEffect('shard', f, f.life)
          }
        }
        if (!this.api.settings.reduced) {
          this.sparks(x, y, tint, big ? 20 : 5, big ? 260 : 137)
          if (big || !this.dense || e.elite)
            this.addEffect('ring', { x, y, color: tint, r: big ? 160 : 28 }, 0.26)
        }
        if (big) this.shake = 0.22
        break
      }
      case 'dash':
        this.spell('portal', { ...e, hero: this.run.hero }, 0.3)
        this.sparks(x, y, '#84fffd', 14)
        break
      case 'hurt':
        this.heroPose.event(e)
        this.shake = 0.22
        this.red = 0.32
        this.sparks(x, y, '#ff495a', 16)
        break
      case 'perfect':
        this.accent('perfect', e, 81, 0.3)
        this.sparks(x, y, '#ffeb85', 14, 163)
        this.addEffect('ring', { x, y, r: 64, color: '#ffeb85' }, 0.26)
        this.addEffect(
          'text',
          { x, y: y - 35, v: e.parried ? 'Reflected! +50' : 'Perfect! +50', color: '#ffe47b' },
          0.77,
        )
        break
      case 'eclipse':
        this.addEffect('ring', { x, y, r: 238, color: '#ed64e3' }, 0.51)
        this.sparks(x, y, '#f3b8ff', 40, 377)
        break
      case 'vortex':
        this.spell('vortex', this.run.mods?.singularity ? { ...e, accent: 'singularity' } : e, 0.56)
        break
      case 'block':
        this.accent('block', e, 68, 0.42)
        text('Blocked!', '#8affff')
        break
      case 'heal':
        if (!this.featherSpent && this.run.rewards?.spent) {
          this.featherSpent = true
          this.accent('feather', e, 118, 0.53)
        }
        text('+' + e.amount + ' HP', '#ff8cae')
        break
      case 'pickup':
        if (e.kind === 'haste') text('Quickcast!', '#ffdb6e')
        break
      case 'burst':
        if (e.caster !== undefined) {
          // Circle damage is instantaneous. Keep its fading residue separate
          // from damaging zones and the budget for friendly particles.
          if (this.clearedCircles.length === 24) this.clearedCircles.shift()
          this.clearedCircles.push({ x, y, r: e.r, age: 0, life: 0.24 })
          if (e.source === 'king') {
            const actor = this.run.enemies.find((b) => b.id === e.caster)
            if (actor) {
              const track = this.bossTracks.get(actor) ?? {}
              track.attack = 'circle'
              this.bossTracks.set(actor, track)
            }
          }
          this.sparks(x, y, color, 8, 230)
          break
        }
        if (e.rune === 'fork') this.spell('fan', e, 0.21)
        else if (e.rune) this.spell(e.rune, e, e.rune === 'blast' ? 0.49 : 0.62)
        else this.addEffect('ring', { ...e }, 0.32)
        this.sparks(x, y, color, e.rune ? 5 : 15, 230)
        break
      case 'arc':
        this.spell('arc', e, 0.31)
        break
      case 'gate':
        this.spell('gate', e, 0.25)
        break
      case 'nova':
        this.spell('nova', e, 0.89)
        this.sparks(x, y, '#ffe08c', 30, 340)
        this.shake = 0.18
        break
      case 'cast': {
        this.heroPose.event(e)
        this.feedback.cast(e)
        if (e.charged || this.clock - this.lastCast >= 0.13) {
          this.lastCast = this.clock
          const style = this.run.mods && this.spellCache.resolve(this.run)
          this.spell(
            'cast',
            {
              x,
              y: y + 24,
              charged: e.charged,
              color: style?.color || RUNES[e.rune]?.color || '#94eeff',
              second: style?.wake || RUNES[e.second]?.color || '#fee88b',
            },
            0.32,
          )
        }
        // Cast origins can be remote, and strafing can face away from the shot.
        const angle = e.angle ?? (this.face ? Math.PI : 0)
        if (!this.dense && !this.api.settings.reduced)
          this.sparks(x + 24 * Math.cos(angle), y - 9 + 16 * Math.sin(angle), '#fff8c5', 3, 95)
        break
      }
    }
  }
  update(time, delta) {
    if (!this.run) return
    this.selectRenderer()
    const mode = this.api.settings.graphics ?? 'auto'
    const adaptive = this.mobile && mode === 'auto'
    const changed = this.syncFrame()
    const hero = this.api.motion ?? this.run.player
    if (changed) camera(this.run, 0, true, this.frame, hero)
    const dt = this.run.photo
      ? 1 / 60
      : Math.min(0.1, delta / 1000) * (this.run.slowMotion ? 0.35 : 1)
    const playing = this.api.tick(dt)
    if (!this.run) return
    if (!playing) this.pacing.pause()
    else if (!this.run.photo) {
      let pacingMode = mode === 'gpu' ? 'auto' : mode
      if (!adaptive && this.gpuActive && mode !== 'fast') pacingMode = 'full'
      const fps = this.game.awaitingInput
        ? undefined
        : this.pacing.frame(performance.now(), pacingMode)
      if (fps !== undefined) this.run.fps = fps
    }
    // Resize paused frames too. A rotation, backend switch or photo can
    // happen while the simulation sleeps. Photos always use full detail.
    if (this.gpuActive) {
      // Reduce pixel count before trimming secondary effects.
      const auto = adaptive && !this.run.photo
      const fast = mode === 'fast' && !this.run.photo
      this.fast = fast || (auto && this.pacing.compact)
      const scale = fast || (auto && this.pacing.fast) ? reducedScale : auto ? 1 : 1.5
      this.gpu.resize(scale, this.frame)
    } else {
      const lighter = !this.run.photo && (adaptive || mode !== 'full')
      this.fast = !!lighter && this.pacing.fast
      this.setOutput(lighter && this.pacing.compact ? reducedScale : 1)
    }
    if (!playing) return
    this.clock += dt
    this.heroPose.advance(this.run, dt, this.api.settings.reduced)
    if (this.run.mods && this.ranks !== this.run.mods) {
      if (this.run.campaign && this.ranks) {
        const gained = (id) => this.run.mods[id] > this.ranks[id]
        const rarity = allIds.some((id) => gained(id) && MODS[id].rarity === 'unique')
          ? 'unique'
          : allIds.some((id) => gained(id) && MODS[id].rarity === 'rare')
            ? 'rare'
            : null
        if (rarity) this.accent(rarity, this.run.player, 118, 0.54)
      }
      this.ranks = this.run.mods
    }
    this.shake = Math.max(0, this.shake - dt)
    this.red = Math.max(0, this.red - dt)
    const p = this.run.player
    if (Math.abs(p.dx) > 0.04) this.face = p.dx < 0
    if (
      !this.api.settings.reduced &&
      this.lastCD > 0 &&
      p.cooldown === 0 &&
      this.run.status === 'playing'
    ) {
      this.sparks(hero.x, hero.y + 23, '#8ffbff', 7, 72)
    }
    this.lastCD = p.cooldown
    if (p.dash && !this.api.settings.reduced)
      this.addEffect(
        'ghost',
        {
          x: hero.x,
          y: hero.y,
          key: this.heroPose.key,
          frame: this.heroPose.frame,
        },
        0.22,
      )
    // Apply a short, continuous recoil to the entire scene so the hero
    // stays planted on the ground even during a hit or heavy cast.
    const calm = this.api.settings.reduced
    const still = this.run.photo || calm
    this.feedback.advance(dt, p, still)
    const recoil = still ? 0 : this.shake * 12
    if (dt > 0)
      camera(
        this.run,
        dt,
        calm,
        this.frame,
        hero,
        recoil ? recoil * Math.sin(this.clock * 67) : this.feedback.kickX,
        recoil ? recoil * Math.sin(this.clock * 83) : this.feedback.kickY,
      )
    this.expire(this.cleaves, dt)
    this.expire(this.fallen, dt)
    this.expire(this.bounties, dt)
    this.expire(this.clearedCircles, dt)
    this.dense = denseBattle(this.run, this.fast, this.fx.length, this.dense)
    addTrails(
      this.trails,
      this.run.shots,
      dt,
      calm,
      this.dense,
      this.spellCache.resolve(this.run),
      this.run.mods,
    )
    this.expire(this.spells, dt)
    this.expire(this.heroFx, dt)
    this.expire(this.elementFx, dt)
    this.expire(this.fx, dt)
  }
  expire(batch, dt) {
    let n = 0
    for (const f of batch) {
      f.age += dt
      if (f.age < f.life) batch[n++] = f
      else if (f.kind === 'spark') this.sparkPool.push(f)
      else if (f.kind === 'text' && f.id !== undefined && this.labels.get(f.id) === f)
        this.labels.delete(f.id)
    }
    batch.length = n
  }
  actor(c, e, isHero, t, position = e) {
    const k = isHero ? this.run.hero : worldSkin(e.type, e.id)
    const walking = isHero
      ? e.moving
      : k === 'moth' || k === 'dragon'
        ? e.state === 'aim' || e.state === 'charge'
        : e.state === 'move' || e.state === 'charge'
    const frame = (walking ? 4 : 0) + (Math.floor(t * (walking ? 11 : 6) + (e.id || 0)) % 4)
    const { x, y } = position
    const half = isHero ? 0 : bodyHalf(e)
    const flip = isHero ? this.face : e.dx < 0
    if (isHero) {
      glow(c, x, y, 55, e.haste ? '#ffda34' : HEROES[k].color, 0.32)
      if (e.ward) ellipse(c, x, y, 38, 39, '#8ffbff99', 3)
      if (e.invuln)
        c.globalAlpha = this.api.settings.reduced ? 0.75 : Math.sin(t * 36) < 0 ? 0.52 : 1
      if (this.heroPose.draw(c, x, y, this.run.view.zoom, undefined, glow, HEROES[k].color)) {
        c.globalAlpha = 1
        if (e.haste) mark(c, x + 20, y - 33, 6, '#ffdb60')
        return
      }
    } else {
      if (e.age < 0.38) c.globalAlpha = 0.5 + e.age
      ellipse(c, x, y + half - 4, half * 0.73, Math.min(13, half * 0.2), '#03062188')
      if (e.slow) ellipse(c, x, y + half, e.r + 6, 10, '#7eeaff', 2)
    }
    if (k === 'dragon') glow(c, x, y, 118, e.enraged ? '#ff962b' : '#45dcff', 0.52)
    if (k === 'moth') {
      glow(c, x, y, 105, e.enraged ? '#ed58cc' : '#8464e5', 0.45)
    }
    const regional = !isHero && drawRegionalActor(this, c, e)
    if (!regional) blit(c, this.art[k], x, y, frame, flip, k, e.elite)
    if (k === 'dragon' && walking) glow(c, x + (flip ? -16 : 16), y, 49, '#70eeff', 0.72)
    if (k === 'moth') glow(c, x, y + 8, 27, walking ? '#ff4cd9' : '#40e7ff', 0.56)
    c.globalAlpha = 1
    if (
      !this.run.photo &&
      (k === 'knight' || k === 'king' || k === 'brute') &&
      e.state !== 'charge'
    ) {
      // The thin ring is the contact radius, independent of blade and cape.
      ellipse(c, x, y, e.r, e.r, '#150c23b0', 4)
      ellipse(c, x, y, e.r, e.r, e.enraged ? '#ff9974cc' : '#ffedac9c', 2)
    }
    if (isHero) {
      const [offset, dy] = focus[k]
      glow(
        c,
        x + (flip ? -offset : offset),
        y + dy,
        19,
        k === 'hero' ? '#4edaff' : HEROES[k].color,
        0.6,
      )
      if (e.haste) mark(c, x + 20, y - 33, 6, '#ffdb60')
    } else if (e.flash && !regional) {
      c.globalAlpha = this.api.settings.reduced ? 0.32 : this.dense ? 0.46 : 0.72
      blit(c, this.art[k + 'flash'], x, y, frame, flip, k, e.elite)
      c.globalAlpha = 1
    }
    if (
      !this.run.photo &&
      !isHero &&
      e.hp < e.maxHp &&
      k !== 'king' &&
      k !== 'knight' &&
      k !== 'moth' &&
      k !== 'dragon'
    ) {
      const r = e.r - 1
      c.fillStyle = '#110d21'
      c.fillRect(x - r - 2, y - half - 9, r * 2 + 4, 7)
      c.fillStyle = e.slow ? '#87e7ff' : '#ff6581'
      c.fillRect(x - r, y - half - 7, (2 * r * e.hp) / e.maxHp, 3)
    }
    if (!this.run.photo && !isHero && (e.elite || e.venom || e.marked || e.burn))
      badges(c, e, y - half - (e.state === 'aim' ? 29 : 0))
    if (!this.run.photo && e.state === 'aim') label(c, x, y - half - 11, '!', '#ff7a52', 31)
  }
  setOutput(scale) {
    const canvas = this.game.canvas
    const { width, height } = this.frame
    if (canvas.width === width * scale && canvas.height === height * scale) return
    this.scale.resize(width * scale, height * scale)
    // Desktop uses the original stage sizing.
    canvas.style.width = '1280px'
    canvas.style.height = '720px'
  }
  paint(c) {
    const run = this.run,
      t = this.clock,
      p = run.player,
      hero = this.api.motion ?? p,
      calm = this.api.settings.reduced
    const fast = this.fast && this.useCrowdBatch && !this.gpuActive && !run.photo
    const style = this.spellCache.resolve(run)
    const wake = spellWake(style)
    const { width, height } = this.frame
    const output = c.canvas.width / width
    c.save()
    c.setTransform(output, 0, 0, output, 0, 0)
    c.imageSmoothingEnabled = false
    if (!this.hurtEdge && !c.vignette) {
      c.save()
      c.translate(width / 2, height / 2)
      c.scale(width / 720, height / 720)
      this.hurtEdge = c.createRadialGradient(0, 0, 276, 0, 0, 472)
      this.hurtEdge.addColorStop(0, '#ff204000')
      this.hurtEdge.addColorStop(1, '#ff2040')
      c.restore()
    }
    if (fast) {
      c.scale(run.view.zoom, run.view.zoom)
      c.translate(-run.view.x, -run.view.y)
    } else terrain(c, run, this.mapImage, t, calm, glow)
    if (fast) {
      // Full can be switched to Auto or Fast from a paused game.
      this.batch ??= new Crowd(this.mapImage)
      this.batch.resize(output, this.frame)
      this.batch.draw(this, c, run, t, feet)
      terrain(c, run, null, t, calm, glow)
    }
    if (!calm)
      for (const f of this.fallen)
        if (!f.boss && inView(run.view, f.x, f.y, f.size)) drawDefeat(c, f)
    paintFields(c, run, t, calm)
    for (const f of this.spells) {
      if (
        !inView(run.view, f.x, f.y, Math.max(f.r || 0, 420)) &&
        (f.kind !== 'arc' || !inView(run.view, f.tx, f.ty, 420))
      )
        continue
      if (f.kind === 'evolution' || paintSpellAccent(c, f, calm)) continue
      if (f.kind === 'nova') corona(c, f.x, f.y, t, 1 - f.age / f.life, calm, true)
      else if (['fan', 'gate', 'cast', 'portal'].includes(f.kind)) bloom(c, f, calm)
      else drawSorcery(c, f, calm)
    }
    paintElements(c, this.elementFx, calm, this.dense)
    const activeSkill = paintActiveSkill(c, run, hero, calm)
    for (const f of this.heroFx) paintSkill(c, f, calm, activeSkill)
    if (run.shots.some((s) => s.orbitTime > 0)) corona(c, hero.x, hero.y, t, 1, calm)
    drawTrails(c, this.trails, calm, this.dense, this.fast, run.view)
    ellipse(c, hero.x, hero.y + 28, 19, 7, '#08092199')
    const warnings = run.photo ? null : run.warnings
    if (fast) this.batch.foreground(this, c, run, t, feet)
    else paintCrowd(this, c, run, t, feet)
    if (!run.photo) paintWardBadges(c, run)
    // The benchmark samples every painted frame. HUD text refreshes at 8 Hz.
    globalThis.spellFloodFrameProbe?.(run.visible, run.time, run, this)
    beaconLabel(c, run, t, calm)
    if (run.gems) {
      const view = run.view
      for (const d of run.gems) if (!view || inView(view, d.x, d.y, 32)) gem(c, d, t, calm)
    }
    for (const d of run.drops) if (inView(run.view, d.x, d.y, 60)) item(c, d, t)
    const target =
      !run.photo && this.api.settings.target && run.time > 0 && run.status === 'playing'
        ? run.weaponTarget()
        : null
    if (target) aimBrackets(c, target, 1 - run.cast / run.castInterval, calm)
    for (const f of this.fx)
      if (f.kind === 'ghost' && !calm) {
        c.globalAlpha = (1 - f.age / f.life) * 0.45
        const scale = 1.18
        drawPose(c, f.key, f.frame, f.x, f.y, 1, scale, this.heroPose.weapon, this.heroPose.looks)
      }
    c.globalAlpha = 1
    const horizon = (this.horizon ??= new HorizonArt())
    // Dense volleys share an additive layer. Paint every projectile over
    // the combined glow to keep individual sprite silhouettes visible.
    // A dense wake can sit exactly over an incoming arrow. During a lock,
    // shorten only friendly tails and leave the threat layer at full contrast.
    const danger =
      this.dense &&
      !run.photo &&
      (warnings?.length ||
        run.hazard ||
        this.frontBosses.some((e) => e.pattern === 'sweep' || e.pattern === 'orbit'))
    if (this.dense && !this.fast && !calm && !danger) {
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 0.28
      for (const s of run.shots)
        if (!s.hostile && !horizonBolt(s) && inView(run.view, s.x, s.y, 64)) {
          const light = glowTexture(fusionForShot(s, style)?.color ?? s.color)
          const size = Math.min(56, Math.round(15 + s.r * 2))
          c.drawImage(light, Math.round(s.x) - size, Math.round(s.y) - size, size * 2, size * 2)
        }
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
    }
    if (danger) c.globalAlpha = 0.68
    for (const s of run.shots) {
      if (horizonBolt(s)) horizon.collect(s)
      else if (!s.hostile && inView(run.view, s.x, s.y, wake ? 200 : 64))
        drawShot(
          c,
          s,
          this.bolts,
          t,
          calm,
          this.fast || this.dense || calm ? null : glow,
          style,
          wake,
          danger ? 66 : this.fast ? 46 : this.dense ? 28 : 0,
        )
    }
    if (danger) c.globalAlpha = 1
    horizon.draw(c, run.player, style, calm)
    // Leave telegraphs and the player above all friendly impact fragments.
    for (const f of this.fx) {
      if (f.kind === 'ghost' || !inView(run.view, f.x, f.y, f.r || 160)) continue
      const q = 1 - f.age / f.life
      c.globalAlpha = Math.min(1, q * 1.5)
      // Damage totals stay behind hazards and the hero. Pickup and
      // reflection messages still appear in the foreground.
      if (f.kind === 'text') {
        if (!run.photo && typeof f.v === 'number')
          damageText(c, Math.round(f.x), Math.round(f.y - 59 * f.age), f.v, f.color)
      } else if (f.kind === 'shard') drawShard(c, f)
      else if (f.kind === 'impact') {
        if (!paintImpact(c, f.accent, f, calm, 33) && !calm) impact(c, f)
      } else if (f.kind === 'spark') paintSpark(c, f, calm, this.fast)
      else if (f.kind === 'ring') {
        const r = f.r * (1 - q * q)
        ellipse(c, f.x, f.y, r, r, f.color + '28')
        ellipse(c, f.x, f.y, r, r, f.color, q * 5)
      }
    }
    c.globalAlpha = 1
    for (const f of this.spells) if (f.kind === 'evolution') paintEvolution(c, f, calm)
    paintLaunch(c, this.feedback.launch, calm, run.view.zoom)
    paintContact(c, this.feedback.contact, calm)
    for (const f of this.fallen)
      if (f.boss && inView(run.view, f.x, f.y, f.size)) drawDefeat(c, f, calm)
    for (const f of this.bounties) drawBounty(c, f, run.view, hero, calm, this.fast || this.dense)
    for (const boss of this.frontBosses) this.actor(c, boss, false, t)
    worldFX(c, this, run, t, calm)
    // Keep incoming attacks visible through the player's own volleys.
    if (run.world && !run.photo) approachCues(c, run, this.mobile)
    const scale = Math.max(1, 0.9 / run.view.zoom)
    if (!run.photo) {
      if (run.hazard) paintHazard(c, run.hazard, this.fast || this.dense)
      releaseCues(c, this.specials, this.clearedCircles, calm, scale)
      // A locked field can remain visible after its caster leaves the view.
      for (const e of run.enemies) if (e.type === 'king' && e.hp > 0) crownGuide(c, e)
    }
    if (warnings?.length) {
      for (const w of warnings) {
        if (w.source === 'fissure') faultWarning(c, w, calm)
        else if (!run.world || !specialWarning(c, run.view, w))
          telegraph(c, w, scale, calm, warnings.length > 1)
      }
    }
    glow(c, hero.x, hero.y, 95, '#60e4ff', 0.35)
    companions(c, run, t, calm, glow, hero)
    if (!run.photo) dashMeter(c, hero, p, run.view.zoom)
    c.save()
    c.translate(hero.x, hero.y)
    if (!calm && this.heroPose.action === 'Technique' && !this.heroPose.preparing)
      recoilPose(c, this.feedback.launch)
    c.translate(-hero.x, -hero.y)
    this.actor(c, p, true, t, hero)
    c.restore()
    if (!run.photo)
      for (const f of this.fx) {
        if (f.kind !== 'text' || typeof f.v === 'number' || !inView(run.view, f.x, f.y, 160))
          continue
        c.globalAlpha = Math.min(1, (1 - f.age / f.life) * 1.5)
        label(c, Math.round(f.x), Math.round(f.y - 59 * f.age), f.v, f.color, 23)
      }
    c.globalAlpha = 1
    // Hostile ammunition stays readable, even under an entire Nova.
    for (const s of run.shots)
      if (s.hostile && inView(run.view, s.x, s.y, 64)) drawShot(c, s, this.bolts, t, calm, glow)
    guideHero(c, run, t, calm, hero)
    if (!run.photo && (this.red || p.hp === 1)) {
      c.setTransform(output, 0, 0, output, 0, 0)
      c.globalAlpha = Math.min(
        0.84,
        this.red * 2 + (p.hp === 1 ? 0.31 + (calm ? 0 : Math.sin(t * 4) * 0.09) : 0),
      )
      c.translate(width / 2, height / 2)
      c.scale(width / 720, height / 720)
      c.fillStyle = c.vignette || this.hurtEdge
      c.fillRect(-362, -362, 724, 724)
    }
    c.restore()
  }
}
// Keep Phaser's updates, completed-frame events and rendering at the same
// cadence. The simulation still runs fixed 1/60 s ticks from elapsed time.
class MobileGame extends Phaser.Game {
  step(time, delta) {
    const cadence = (this.cadence ??= new MobileCadence())
    this.awaitingInput = document.body.dataset.screen === 'ready'
    const elapsed = cadence.advance(delta, this.awaitingInput)
    if (elapsed === null && !this.pendingDestroy) return
    super.step(time, elapsed ?? 0)
    if (!this.loop.running) cadence.reset()
  }
}

export function startEngine(api) {
  const mobile = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches
  const Game = mobile ? MobileGame : Phaser.Game
  return new Game({
    type: Phaser.CANVAS,
    clearBeforeRender: false,
    width: 1280,
    height: 720,
    parent: 'world',
    backgroundColor: '#080923',
    pixelArt: true,
    roundPixels: true,
    scene: new Arena(api, mobile),
    banner: false,
    audio: { noAudio: true },
    input: { mouse: false, touch: false, keyboard: false, gamepad: false },
    fps: { target: 60, smoothStep: false },
  })
}
