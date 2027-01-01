import { eliteScale } from './bodyScale.js'
import { clipMeta, drawClip, frameAt, getArt, prewarm } from './moonwell.js'
import {
  bosses,
  bossPose,
  eliteFinish,
  packSkins,
  regionalSkin,
  travelPose,
  travelTick,
  windupProgress,
} from './encounterPoses.js'

export const shrineArt = [
  'world/thornveil/verdant-oath',
  'world/glimmerfen/prism-spring',
  'world/cinder/caldera-altar',
  'world/sunpetal/petal-throne',
  'world/moonwell/vesper-well',
]
const lane = 'hazards/strips/H01-charge-lane'

export function warmRegions() {
  prewarm(shrineArt.flatMap((key) => [key, key + '-aura']))
  prewarm(packSkins.map((s) => s.action))
  prewarm(packSkins.map((s) => s.defeat))
}

export function warmBoss(type) {
  const b = bosses[type]
  if (!b || (type !== 'king' && type !== 'knight')) return
  prewarm([
    b.arrival,
    b.movement,
    b.windup,
    lane,
    b.primary,
    b.secondary,
    b.recovery,
    b.change,
    b.crest,
    b.defeat,
    b.finish,
  ])
}

// Use the same native strip for both cached crowd paths and the actor path.
// A missing or still decoding image falls back to the original sprite.
export function walker(e) {
  const skin = regionalSkin(e.type, e.id, e.homeland)
  return skin && getArt(skin.action) ? skin : null
}

export function drawShrine(c, i, active, dormant, t, calm) {
  const key = shrineArt[i]
  const aura = key + '-aura'
  c.save()
  c.globalAlpha = dormant ? 0.48 : active ? 0.68 : 1
  // The source anchor is the base at (48,97). Both layers are registered
  // to that exact point. The activation circle cuts through the pedestal.
  const drawn = drawClip(c, key, 0, 0, 0, 2)
  if (drawn && !dormant) {
    c.globalAlpha = active ? 1 : 0.68
    drawClip(c, aura, calm ? 2 : frameAt(aura, t, true), 0, 0, 2)
  }
  c.restore()
  return drawn
}

const durations = new Map()
function seconds(key) {
  if (!durations.has(key)) durations.set(key, clipMeta(key).ms.reduce((a, b) => a + b) / 1000)
  return durations.get(key)
}

export function actionFrame(e, skin, time) {
  if (e.state === 'move') return travelPose(e, travelTick(time))
  if (e.state === 'charge') return 6
  if (e.state === 'rest') return 7
  return frameAt(skin.action, windupProgress(e) * 0.47, false, 'attack')
}

// A source-in flash mask is shared by every actor using the strip. Weak keys
// let masks drop out with the corresponding source during a cache reset.
const flashes = new WeakMap()
function flashMask(img) {
  if (flashes.has(img)) return flashes.get(img)
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const mask = canvas.getContext('2d')
  mask.drawImage(img, 0, 0)
  mask.globalCompositeOperation = 'source-in'
  mask.fillStyle = '#fff'
  mask.fillRect(0, 0, canvas.width, canvas.height)
  flashes.set(img, canvas)
  return canvas
}

export function drawRegionalActor(scene, c, e) {
  const boss = bosses[e.type]
  const skin = boss || regionalSkin(e.type, e.id, e.homeland)
  if (!skin) return false
  let key = skin.action
  let frame
  if (boss) {
    let track = scene.bossTracks.get(e)
    if (!track) {
      warmBoss(e.type)
      track = {}
      scene.bossTracks.set(e, track)
    }
    const pose = bossPose(e, track)
    key = skin[pose.clip]
    const elapsed = pose.seconds ?? pose.progress * seconds(key)
    frame = frameAt(key, elapsed, pose.clip === 'movement')
    // A long fight can evict advance decodes. Keep a live boss on its
    // previous pose during a miss and refresh the finisher as health falls.
    if (getArt(key)) {
      track.key = key
      track.frame = frame
    } else if (track.key && getArt(track.key)) {
      key = track.key
      frame = track.frame
    } else if (getArt(skin.movement)) {
      key = skin.movement
      frame = frameAt(key, e.age, true)
    } else return false
    if (e.hp <= e.maxHp / 3 && !scene.api.settings.reduced) {
      getArt(skin.defeat)
      getArt(skin.finish)
    }
    if (pose.clip === 'change' && !scene.api.settings.reduced) {
      const crest = skin.crest
      drawClip(
        c,
        crest,
        frameAt(crest, elapsed, false),
        e.x,
        e.y - 4,
        skin.size / clipMeta(crest).h,
      )
    }
  } else frame = actionFrame(e, skin, scene.run.time)

  const flip = e.dx < 0
  const factor = e.elite ? eliteScale : 1
  const y = e.y + skin.shift * factor
  const scale = (skin.size * factor) / clipMeta(key).h
  if (!drawClip(c, key, frame, e.x, y, scale, flip)) return false
  if (e.flash) {
    c.save()
    c.globalAlpha =
      (scene.api.settings.reduced ? 0.32 : scene.dense ? 0.46 : 0.72) * (boss ? 0.55 : 1)
    drawClip(c, key, frame, e.x, y, scale, flip, flashMask)
    c.restore()
  }
  return true
}

const bossFinishDelay = 0.25

// Death snapshots hold only presentation data. Never retain the target, its
// spatial cell, or a reference to the run. Preserve a slot for a boss finish.
export function queueDefeat(scene, e) {
  const boss = bosses[e.enemy]
  const skin = boss || regionalSkin(e.enemy, e.id, e.homeland)
  if (!skin || (!boss && !getArt(skin.defeat))) return false
  // Boss geometry is always available, even on a cold or failed decode.
  if (boss && !scene.api.settings.reduced) getArt(skin.defeat)
  const limit = scene.fast || scene.dense ? 12 : 36
  if (scene.fallen.length >= limit) {
    if (!boss) return true
    const regular = scene.fallen.findIndex((f) => !f.boss)
    scene.fallen.splice(Math.max(0, regular), 1)
  }
  const finish = boss
    ? skin.finish
    : e.elite
      ? eliteFinish
      : !scene.fast && !scene.dense && e.id % 3 === 0
        ? skin.finish
        : null
  if (finish && !scene.api.settings.reduced) getArt(finish)
  const duration = seconds(skin.defeat)
  const delay = boss ? bossFinishDelay : 0
  const life = finish ? Math.max(duration, delay + seconds(finish)) : duration
  scene.fallen.push({
    x: e.x,
    y: e.y + skin.shift * (e.elite ? eliteScale : 1),
    flip: e.flip,
    age: 0,
    life,
    size: skin.size * (e.elite ? eliteScale : 1),
    key: skin.defeat,
    finish,
    boss: boss ? e.enemy : null,
  })
  return true
}

// The campaign can end before the final strip resolves. Start the two
// silhouettes on the lethal frame, not on a timer after the result screen.
// Each boss uses eight facets from a single death record and no FX slots.
function finale(c, f, calm) {
  if (f.age >= 0.52 || (f.boss !== 'king' && f.boss !== 'knight')) return
  const king = f.boss === 'king'
  const t = calm ? 0.26 : f.age / 0.52
  const reach = king ? 28 + 94 * (1 - t) ** 2 : 33 + 92 * (2 - t) * t
  c.save()
  const origin = f.y - (king ? 9 : bosses.knight.shift)
  c.translate(f.x, origin + (king ? -20 * t : 160 * t * t - 86 * t))
  c.globalAlpha = calm ? 0.78 : Math.min(1, (1 - t) * 2.6)
  for (let i = 0; i < 8; i++) {
    // Oathbreaker's plates fly apart. Ash King's scarlet crown collapses
    // into a vortex of embers. Keep the body visible through the center.
    const a = (i * Math.PI) / 4 + (king ? t * 1.75 : 0.36)
    const r = i % 2 ? reach : reach * 0.82
    c.save()
    c.translate(r * Math.cos(a), r * Math.sin(a))
    c.rotate(king ? a - 0.9 : a + t * (i % 2 ? 3 : -4))
    c.fillStyle = king ? '#ff5035' : '#799bc8'
    c.beginPath()
    c.moveTo(-9, -5)
    c.lineTo(king ? 19 : 7, -6)
    c.lineTo(king ? 2 : 13, 5)
    c.lineTo(-4, 7)
    c.fill()
    c.fillStyle = king ? '#ffed79' : '#d2faff'
    c.fillRect(-7, -5, king ? 16 : 12, 3)
    c.restore()
  }
  c.restore()
}

export function drawDefeat(c, f, calm = false) {
  if (f.boss) finale(c, f, calm)
  if (calm) return
  const key = f.key
  if (f.age < seconds(key))
    drawClip(c, key, frameAt(key, f.age, false), f.x, f.y, f.size / clipMeta(key).h, f.flip)
  const elapsed = f.age - (f.boss ? bossFinishDelay : 0)
  if (f.finish && elapsed >= 0 && elapsed < seconds(f.finish)) {
    drawClip(c, f.finish, frameAt(f.finish, elapsed, false), f.x, f.y, f.boss ? 1.8 : 0.58)
  }
}
