// Shared immutable pixel cells for WebGL, Canvas, the title and the Armory.
// Paint only poses that are actually used. No sprite fetch or placeholder draw.
import { FOOT_X, FOOT_Y, SIZE } from './heroPixels.js'
import { paintHero } from './heroRig.js'
import { weaponFor } from './weapons.js'

const portraits = new Map()
const frames = new Map()
const maxFrames = 144
const maxBytes = 2 * 1024 * 1024
let used = 0

export function heroFrameStats() {
  return { bytes: used, count: frames.size, maxFrames, maxBytes }
}

export function cropPose(pixels) {
  let left = SIZE,
    right = 0,
    top = SIZE,
    bottom = 0
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!pixels[y * SIZE + x]) continue
      if (x < left) left = x
      if (y < top) top = y
      if (x > right) right = x
      if (y > bottom) bottom = y
    }
  }
  return { left, top, w: right - left + 1, h: bottom - top + 1 }
}

function bake(pose, square = false) {
  const crop = cropPose(pose.rgba)
  let { left, top, w, h } = crop
  if (square) {
    const side = Math.max(w, h) + 2
    left -= Math.floor((side - w) / 2)
    top -= Math.floor((side - h) / 2)
    w = h = side
  }
  const image = document.createElement('canvas')
  image.width = w
  image.height = h
  const ctx = image.getContext('2d')
  const pixels = ctx.createImageData(w, h)
  const dst = new Uint32Array(pixels.data.buffer)
  for (let row = 0; row < crop.h; row++) {
    const i = (crop.top + row) * SIZE + crop.left
    dst.set(pose.rgba.subarray(i, i + crop.w), (row + crop.top - top) * w + crop.left - left)
  }
  ctx.putImageData(pixels, 0, 0)
  return {
    image,
    w,
    h,
    dx: left - FOOT_X,
    dy: top - FOOT_Y,
    gx: pose.grip[0] - FOOT_X,
    gy: pose.grip[1] - FOOT_Y,
    bytes: w * h * 4,
  }
}

const finishKey = (looks) =>
  (looks?.bronze ? 1 : 0) + (looks?.eclipse ? 2 : 0) + (looks?.celestial ? 4 : 0)
export function heroPortrait(hero, weaponID, looks) {
  if (typeof document === 'undefined') return ''
  const weapon = weaponFor(hero, weaponID)
  const key = weapon.id + '/' + finishKey(looks)
  if (!portraits.has(key)) {
    const art = paintHero(weapon.hero, weapon.id, 'Idle', 1, 0.12, 0.5, 1, false, looks)
    portraits.set(key, bake(art, true).image.toDataURL())
  }
  return portraits.get(key)
}

export function equippedFrame(hero, id, action, face, frame, meta, beat = 1, calm = false, looks) {
  // Only tonfas alternate hands. Other beats can share the same pose.
  const hand = id === 'tonfa' && action === 'Technique' ? beat % 2 : 1
  const key =
    id +
    '/' +
    action +
    '/' +
    face +
    '/' +
    frame +
    '/' +
    hand +
    (calm ? '/calm' : '') +
    '/' +
    finishKey(looks)
  const cached = frames.get(key)
  if (cached) {
    frames.delete(key)
    frames.set(key, cached)
    return cached
  }
  const phase = frame / (meta.loop ? meta.n : meta.n - 1)
  const release = meta.releaseFrame === undefined ? 0.5 : meta.releaseFrame / (meta.n - 1)
  const tile = bake(paintHero(hero, id, action, face, phase, release, hand, calm, looks))
  while (frames.size >= maxFrames || used + tile.bytes > maxBytes) {
    const oldest = frames.keys().next().value
    const victim = frames.get(oldest)
    used -= victim.bytes
    frames.delete(oldest)
    // GL has a copy in its own fixed atlas. Free the old backing store.
    victim.image.width = victim.image.height = 0
  }
  used += tile.bytes
  frames.set(key, tile)
  return tile
}
