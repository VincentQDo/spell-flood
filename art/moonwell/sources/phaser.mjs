// Phaser 3 • scene helper for the included runtime.json. There is no Phaser dependency at import time.
// Keys are relative to atlas/ without the .png suffix. Request only the art you need.
export function queueClip(scene, manifest, id, base = '') {
  const clip = manifest[id]
  if (!clip) throw new Error('Unknown animation key ' + id)
  if (!scene.textures.exists(id)) {
    scene.load.spritesheet(id, base + clip.url, {
      frameWidth: clip.w,
      frameHeight: clip.h,
      endFrame: clip.n - 1
    })
  }
}

// Compile frame boundaries once. Caller owns the time source, hit logic and sprite lifetime.
export function timeline(clip, segment, loop = clip.loop) {
  const frames = segment ? clip.segments?.[segment] : clip.ms.map((_, i) => i)
  if (!frames?.length) throw new Error('Missing frame sequence ' + segment)
  let duration = 0
  const ends = frames.map(i => (duration += clip.ms[i]))
  function at(elapsedMs) {
    const t = Math.max(0, elapsedMs)
    const pos = loop ? t % duration : t
    for (let i = 0; i < ends.length; ++i) {
      if (pos < ends[i]) return frames[i]
    }
    return frames[frames.length - 1]
  }
  return { duration, at }
}

export function makePreview(scene, manifest, id, x, y, options = {}) {
  const clip = manifest[id]
  const track = timeline(clip, options.segment, options.loop)
  const image = scene.add.image(x, y, id, track.at(0)).setOrigin(...clip.origin)
  function seek(elapsedMs) {
    const frame = track.at(elapsedMs)
    if (image.frame.name !== frame) image.setFrame(frame)
    return image
  }
  return { image, seek, duration: track.duration }
}
