import { knightScale, kingScale } from './bossSize.js'

// World-unit silhouettes and stable pivots from scripts/measure-bodies.mjs.
// The hit center stays on the torso. Draw dimensions include cell padding.
// A decoding strip and the local fallback share the same visible foot line.
const heights = {
  bat: 54,
  wisp: 54,
  archer: 68,
  brute: 87,
  mage: 70,
  burrower: 67,
  warder: 75,
  summoner: 76,
  gunner: 76,
  knight: 195 * knightScale,
  king: 187 * kingScale,
}
export function bodyHalf(e) {
  return (heights[e.type] ?? 90) * (e.elite ? 0.56 : 0.5)
}

function frame(size, shift) {
  return { size, shift }
}
export const fallback = {
  bat: frame(111, -1),
  bat2: frame(108, 0),
  bat3: frame(108, -3),
  wisp: frame(72, 3),
  wisp2: frame(72, 2),
  wisp3: frame(65, 1),
  brute: frame(108, 1),
  archer: frame(78, 1),
  gunner: frame(96, 1),
  summoner: frame(96, 3),
  burrower: frame(92, 1),
  warder: frame(111, 3),
  mage: frame(85, -1),
  knight: frame(230 * knightScale, 3 * knightScale),
  king: frame(222 * kingScale, 2 * kingScale),
}
export const eliteScale = 1.12

// Include the longest attack pose, shadow, crown and status markers.
export const drawMargin = (type) =>
  type === 'knight'
    ? 272 * knightScale
    : type === 'king'
      ? 228 * kingScale
      : type === 'brute'
        ? 112
        : 100
