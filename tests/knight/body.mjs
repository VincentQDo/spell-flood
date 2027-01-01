import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { bounds } from '../../scripts/body-pixels.mjs'
import { drawMargin, eliteScale } from '../../src/bodyScale.js'
import { bosses, bossPose } from '../../src/encounterPoses.js'
import { clipMeta, frameAt } from '../../src/moonwell.js'
import { inView } from '../../src/worldArt.js'

// Sample the original motion strips, before atlas cropping. Keep only the main
// connected silhouette of each frame, excluding stray sparks and transparent padding.
const silhouettes = new Map()
function pixels(key, frame) {
  if (!silhouettes.has(key)) {
    const path = new URL('../../art/motion/' + key + '.png', import.meta.url)
    const strip = PNG.sync.read(readFileSync(path))
    const frames = Array.from({ length: clipMeta(key).n }, (_, i) => bounds(strip, i).pixels)
    silhouettes.set(key, frames)
  }
  return silhouettes.get(key)[frame]
}

// Invert drawRegionalActor's translation, scale and facing to get the camera
// rectangle in the source cell. Count even a sliver of a body pixel on screen.
export function visibleFrame(view, boss, key, frame) {
  const { w, h, origin } = clipMeta(key)
  const skin = bosses[boss.type]
  const factor = boss.elite ? eliteScale : 1
  const scale = (skin.size * factor) / h
  const dx = boss.dx < 0 ? boss.x - (view.x + view.w) : view.x - boss.x
  const left = origin[0] * w + dx / scale
  const top = origin[1] * h + (view.y - boss.y - skin.shift * factor) / scale
  const right = left + view.w / scale
  const bottom = top + view.h / scale
  for (const index of pixels(key, frame)) {
    const x = index % w
    const y = (index - x) / w
    if (x + 1 > left && x < right && y + 1 > top && y < bottom) return true
  }
  return false
}

// Pass a fresh track per boss. Like the renderer, skip the pose clock outside
// the draw margin. Assume all strips have decoded in the fixed-step comparison.
export function visibleBody(view, boss, track) {
  if (boss.hp <= 0 || !inView(view, boss.x, boss.y, drawMargin(boss.type))) return false
  const pose = bossPose(boss, track)
  const key = bosses[boss.type][pose.clip]
  const elapsed = pose.seconds ?? pose.progress * (clipMeta(key).ms.reduce((a, b) => a + b) / 1000)
  track.key = key
  track.frame = frameAt(key, elapsed, pose.clip === 'movement')
  return visibleFrame(view, boss, key, track.frame)
}
