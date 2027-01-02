// Reproduce the art review with "node scripts/measure-bodies.mjs".
// Only the checked-in constants are used in game. No image scans during play.
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { bounds } from './body-pixels.mjs'
import { bosses, packSkins } from '../src/encounterPoses.js'
import { paintHero } from '../src/heroRig.js'
import { SIZE } from '../src/heroPixels.js'

const median = (values) => {
  values.sort((a, b) => a - b)
  const mid = Math.floor(values.length / 2)
  return (values[mid] + values[values.length - 1 - mid]) / 2
}

const idle = []
for (let f = 0; f < 8; f++)
  for (let i = 0; i < 4; i++) {
    const { rgba } = paintHero('hero', 'astrolabe', 'Idle', f, i / 4)
    idle.push(bounds({ width: SIZE, height: SIZE, data: new Uint8Array(rgba.buffer) }, 0).h)
  }
console.log('Orin idle world height', median(idle) * 2.36)
function report(label, path, start, target, previous) {
  const png = PNG.sync.read(readFileSync(new URL('../' + path + '.png', import.meta.url)))
  const frames = []
  for (let i = start; i < (start ? 8 : png.height === 144 ? 28 : 4); i++)
    frames.push(bounds(png, i))
  const h = median(frames.map((v) => v.h))
  const size = Math.round((target * png.height) / h)
  const old = Math.round(((previous ?? png.height * 2) * h) / png.height)
  const shift = Math.round(target / 2 - (median(frames.map((v) => v.foot)) * size) / png.height)
  console.log(label, { h, old, target, size, shift })
}
const legacy = [42, 44, 42, 44, 42, 44, 42, 44, 76, 78, 72, 60, 76]
for (const [i, s] of packSkins.entries())
  report(
    s.action.slice(12, 15),
    'art/moonwell/atlas/' + s.action,
    0,
    i < 8 ? 54 : i === 11 ? 70 : 87,
    legacy[i],
  )
for (const [type, target] of Object.entries({
  bat: 54,
  bat2: 54,
  bat3: 54,
  wisp: 54,
  wisp2: 54,
  wisp3: 54,
  brute: 87,
  archer: 68,
  gunner: 76,
  summoner: 76,
  burrower: 67,
  warder: 75,
  mage: 70,
  knight: 195,
  king: 187,
})) {
  report(type, 'public/sprites/' + type, 4, target)
  if (type === 'knight' || type === 'king')
    report(type, 'art/motion/' + bosses[type].movement, 0, target, type === 'king' ? 174 : 138)
}
