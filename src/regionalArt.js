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
  // Shield Flare and Crown Orbit have no corresponding live attack.
  prewarm([
    b.arrival,
    b.movement,
    b.windup,
    lane,
    b.primary,
    b.recovery,
    b.change,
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
  } else frame = actionFrame(e, skin, scene.run.time)

  const img = getArt(key)
  if (!img) return false
  const size = skin.size
  const flip = e.dx < 0
  drawClip(c, key, frame, e.x, e.y, size / img.height, flip)
  if (e.flash) {
    c.save()
    c.globalAlpha = scene.api.settings.reduced ? 0.32 : 0.78
    if (flip) c.scale(-1, 1)
    const s = img.height
    c.drawImage(
      flashMask(img),
      frame * s,
      0,
      s,
      s,
      (flip ? -e.x : e.x) - size / 2,
      e.y - size / 2,
      size,
      size,
    )
    c.restore()
  }
  return true
}

// Death snapshots hold only presentation data. Never retain the target, its
// spatial cell, or a reference to the run. Preserve a slot for a boss finish.
export function queueDefeat(scene, e) {
  const boss = bosses[e.enemy]
  const skin = boss || regionalSkin(e.enemy, e.id, e.homeland)
  if (!skin || !getArt(skin.defeat)) return false
  const limit = scene.fast || scene.dense ? 12 : 36
  if (scene.fallen.length >= limit) {
    if (!boss) return true
    scene.fallen.shift()
  }
  const finish = boss
    ? skin.finish
    : e.elite
      ? eliteFinish
      : !scene.fast && !scene.dense && e.id % 3 === 0
        ? skin.finish
        : null
  if (finish) getArt(finish)
  const life = seconds(skin.defeat)
  scene.fallen.push({
    x: e.x,
    y: e.y,
    flip: e.flip,
    age: 0,
    life,
    size: skin.size,
    key: skin.defeat,
    finish,
    boss: !!boss,
  })
  return true
}

export function drawDefeat(c, f) {
  const key = f.key
  drawClip(c, key, frameAt(key, f.age, false), f.x, f.y, f.size / clipMeta(key).w, f.flip)
  const elapsed = f.age - (f.boss ? 0.25 : 0)
  if (f.finish && elapsed >= 0 && elapsed < seconds(f.finish)) {
    drawClip(c, f.finish, frameAt(f.finish, elapsed, false), f.x, f.y, f.boss ? 1.8 : 0.58)
  }
}
