// Footprints in wildlands.png pixels, mapped 1:4 exactly as in worldArt.
// Keep the high silhouettes above the foundations walkable from behind.
const footprints = [
  // The five gates, then the five pairs of inner pillars and the torii.
  [982, 557, 1066, 622],
  [470, 225, 554, 293],
  [1493, 229, 1579, 293],
  [469, 993, 555, 1059],
  [1495, 989, 1577, 1062],
  [919, 637, 936, 657],
  [1110, 632, 1128, 653],
  [912, 862, 931, 883],
  [1121, 857, 1139, 878],
  [434, 320, 454, 341],
  [570, 320, 590, 341],
  [1460, 418, 1480, 435],
  [1592, 418, 1612, 435],
  [434, 1105, 454, 1127],
  [570, 1105, 590, 1127],
  [1504, 1064, 1568, 1090],
  // Freestanding carved plinths and pillars beyond the five plazas.
  [1604, 122, 1636, 150],
  [1554, 208, 1586, 236],
  [722, 241, 754, 269],
  [61, 257, 93, 285],
  [1397, 373, 1429, 401],
  [715, 385, 747, 413],
  [1702, 478, 1734, 506],
  [1648, 523, 1680, 551],
  [1643, 689, 1675, 717],
  [647, 719, 679, 747],
  [1526, 763, 1558, 791],
  [1749, 823, 1781, 851],
  [1577, 1025, 1609, 1053],
  [280, 1030, 312, 1058],
  [1234, 1057, 1266, 1085],
  [1669, 1372, 1701, 1400],
  [1078, 1394, 1110, 1422],
  [2021, 66, 2039, 84],
  [1377, 291, 1395, 310],
  [1751, 332, 1769, 354],
  [1879, 346, 1897, 362],
  [1231, 523, 1249, 537],
  [1086, 597, 1104, 608],
  [1985, 627, 2003, 644],
  [1614, 771, 1632, 792],
  [816, 800, 834, 814],
  // Central runestones, sentinels and the basalt altar.
  [1031, 444, 1077, 459],
  [883, 791, 899, 810],
  [1149, 791, 1165, 810],
  [473, 1088, 551, 1099],
  // Contiguous courses of masonry from art/arena/wildlands.py ruin().
  // Skip loose rocks, collapsed single slabs, leaves and other ground cover.
  [1178, 38, 1209, 52],
  [503, 94, 550, 114],
  [171, 141, 187, 168],
  [840, 218, 902, 240],
  [1711, 236, 1728, 286],
  [1257, 310, 1289, 330],
  [654, 347, 686, 361],
  [784, 371, 801, 410],
  [989, 361, 1020, 381],
  [1302, 381, 1334, 401],
  [1970, 390, 2001, 404],
  [2015, 392, 2032, 406],
  [101, 424, 118, 438],
  [131, 423, 163, 438],
  [968, 443, 1030, 459],
  [-3, 459, 74, 474],
  [1828, 524, 1860, 538],
  [1089, 524, 1166, 545],
  [1160, 542, 1177, 578],
  [873, 548, 890, 587],
  [928, 580, 974, 594],
  [988, 572, 1005, 592],
  [129, 598, 161, 613],
  [754, 619, 785, 634],
  [1715, 666, 1732, 704],
  [372, 694, 449, 716],
  [524, 710, 556, 726],
  [815, 721, 847, 737],
  [738, 734, 770, 754],
  [326, 739, 343, 759],
  [442, 764, 519, 784],
  [1963, 795, 1979, 814],
  [133, 840, 150, 888],
  [227, 829, 274, 849],
  [1261, 830, 1278, 850],
  [747, 840, 824, 855],
  [342, 845, 404, 867],
  [572, 855, 589, 897],
  [808, 869, 839, 879],
  [853, 858, 870, 878],
  [395, 897, 472, 917],
  [1052, 948, 1069, 980],
  [1117, 963, 1134, 994],
  [1117, 993, 1134, 1013],
  [557, 976, 589, 990],
  [796, 1030, 813, 1060],
  [1352, 1052, 1383, 1067],
  [1693, 1080, 1724, 1101],
  [1738, 1088, 1770, 1102],
  [354, 1158, 371, 1209],
  [1983, 1168, 2029, 1190],
  [702, 1186, 719, 1208],
  [826, 1207, 842, 1226],
  [11, 1237, 73, 1253],
  [1768, 1251, 1785, 1284],
  [259, 1268, 276, 1282],
  [1932, 1296, 2008, 1312],
  [64, 1344, 81, 1364],
  [64, 1379, 81, 1393],
  [355, 1356, 372, 1381],
  [667, 1377, 684, 1397],
  [1445, 1388, 1507, 1409],
  [1303, 1392, 1335, 1412],
  [851, 1398, 913, 1418],
  [297, 1439, 328, 1448],
  [1206, 1439, 1223, 1459],
  [1236, 1438, 1283, 1459],
  [1477, 1459, 1494, 1513],
  [380, 1475, 426, 1490],
  [1101, 1487, 1118, 1532],
  [824, 1484, 870, 1504],
  [1813, 1487, 1830, 1536],
  [940, 616, 987, 638],
  [1051, 618, 1068, 638],
  [1081, 622, 1098, 636],
  [926, 884, 958, 898],
  [1062, 883, 1094, 897],
  [872, 709, 889, 723],
  [871, 782, 888, 816],
  [1154, 690, 1171, 704],
  [1160, 793, 1177, 811],
]

export const walls = footprints.map(([x, y, right, bottom]) => ({
  left: x * 4,
  top: y * 4,
  right: right * 4,
  bottom: bottom * 4,
}))

// A static broad phase shared by both modes. Most steps only visit one empty bin.
const CELL = 256,
  COLS = 32,
  ROWS = 24
const bins = new Array(COLS * ROWS).fill(null)
const col = (x) => Math.min(COLS - 1, Math.max(0, Math.floor(x / CELL)))
const row = (y) => Math.min(ROWS - 1, Math.max(0, Math.floor(y / CELL)))
for (const wall of walls) {
  for (let j = row(wall.top); j <= row(wall.bottom); j++)
    for (let i = col(wall.left); i <= col(wall.right); i++) (bins[i + j * COLS] ??= []).push(wall)
}

// Prefix counts let a long sight line or a projectile skip an entire empty
// rectangle in four reads. Leave the top row and left column at zero.
const stride = COLS + 1
const occupied = new Uint16Array(stride * (ROWS + 1))
for (let y = 0; y < ROWS; y++) {
  let inRow = 0
  for (let x = 0; x < COLS; x++) {
    if (bins[x + y * COLS]) inRow++
    const i = x + 1 + (y + 1) * stride
    occupied[i] = occupied[i - stride] + inRow
  }
}

// First contact of a swept square with a solid. Parallel motion on a face
// stays free, including a bounce or slide starting exactly at the contact.
export function wallHit(x, y, toX, toY, r = 0) {
  const dx = toX - x,
    dy = toY - y
  const x0 = col(Math.min(x, toX) - r),
    x1 = col(Math.max(x, toX) + r)
  const y0 = row(Math.min(y, toY) - r),
    y1 = row(Math.max(y, toY) + r)
  const top = y0 * stride,
    bottom = (y1 + 1) * stride
  if (
    occupied[bottom + x1 + 1] - occupied[bottom + x0] ===
    occupied[top + x1 + 1] - occupied[top + x0]
  )
    return null
  let first = Infinity,
    nx = 0,
    ny = 0
  for (let j = y0; j <= y1; j++) {
    for (let i = x0; i <= x1; i++) {
      const bin = bins[i + j * COLS]
      if (!bin) continue
      for (const w of bin) {
        const l = w.left - r - x,
          h = w.right + r - x
        const a = w.top - r - y,
          b = w.bottom + r - y
        if ((l >= 0 && dx < l) || (h <= 0 && dx > h) || (a >= 0 && dy < a) || (b <= 0 && dy > b))
          continue
        if ((!dx && (l >= 0 || h <= 0)) || (!dy && (a >= 0 || b <= 0))) continue
        const tx = dx ? (dx > 0 ? l : h) / dx : -Infinity
        const ty = dy ? (dy > 0 ? a : b) / dy : -Infinity
        const endX = dx ? (dx > 0 ? h : l) / dx : Infinity
        const endY = dy ? (dy > 0 ? b : a) / dy : Infinity
        const t = Math.max(tx, ty)
        if (t >= first || t > 1 || t >= Math.min(endX, endY)) continue
        if (t < 0) {
          // Oversize spells can start overlapping a face. Allow an exit.
          const nearest = Math.min(-l, h, -a, b)
          const faceX = nearest === -l ? -1 : nearest === h ? 1 : 0
          const faceY = faceX ? 0 : nearest === -a ? -1 : 1
          if (faceX * dx + faceY * dy >= 0) continue
          return { t: 0, nx: faceX, ny: faceY }
        }
        first = Math.max(0, t)
        nx = tx >= ty ? -Math.sign(dx) : 0
        ny = tx >= ty ? 0 : -Math.sign(dy)
      }
    }
  }
  return first === Infinity ? null : { t: first, nx, ny }
}

function overlap(x, y, r) {
  const x0 = col(x - r),
    x1 = col(x + r),
    y0 = row(y - r),
    y1 = row(y + r)
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const bin = bins[i + j * COLS]
      if (bin)
        for (const w of bin)
          if (x > w.left - r && x < w.right + r && y > w.top - r && y < w.bottom + r) return w
    }
}

export function solid(x, y, r = 0) {
  return !!overlap(x, y, r)
}

// An old checkpoint, a summoned enemy or a burrow exit can be inside
// geometry. Pick the closest free face, including adjoining pieces of wall.
export function freeBody(body, edge = 24) {
  const { x, y, r } = body
  const w = overlap(x, y, r)
  if (!w) return
  eject(body, edge, x, y, r, w)
}

// Only bodies inside masonry need the search state and its closures.
function eject(body, edge, x, y, r, w) {
  let best = Infinity
  function consider(u, v) {
    const d = (x - u) ** 2 + (y - v) ** 2
    if (d >= best || u < edge || v < edge || u > 8192 - edge || v > 6144 - edge || solid(u, v, r))
      return
    best = d
    body.x = u
    body.y = v
  }
  function sides(w) {
    consider(w.left - r - 0.01, y)
    consider(w.right + r + 0.01, y)
    consider(x, w.top - r - 0.01)
    consider(x, w.bottom + r + 0.01)
  }
  sides(w)
  if (!Number.isFinite(best)) for (const other of walls) sides(other)
}

// Resolve the normal component first, then spend remaining tangential
// travel along the face. Two perpendicular contacts stop the whole move.
export function slideBody(body, x, y) {
  const { x: tx, y: ty, r } = body
  const hit = wallHit(x, y, tx, ty, r)
  if (!hit) return false
  const u = x + (tx - x) * hit.t + hit.nx * 0.001
  const v = y + (ty - y) * hit.t + hit.ny * 0.001
  const dx = hit.nx ? 0 : tx - u,
    dy = hit.ny ? 0 : ty - v
  const fraction = dx || dy ? (wallHit(u, v, u + dx, v + dy, r)?.t ?? 1) : 0
  body.x = u + dx * fraction
  body.y = v + dy * fraction
  return true
}

export function clipPath(path) {
  const { x, y, tx, ty, r } = path
  const hit = wallHit(x, y, tx, ty, r)
  if (hit) {
    path.tx = x + (tx - x) * hit.t
    path.ty = y + (ty - y) * hit.t
  }
  return path
}

// A rear gate must open on the same side of the masonry as its target.
// Its echo inherits this reachable point and the angle back to the foe.
export function gateAngle(target, point, facing, clearance) {
  const wall = wallHit(target.x, target.y, point.x, point.y, clearance)
  if (wall) {
    point.x = target.x + (point.x - target.x) * wall.t
    point.y = target.y + (point.y - target.y) * wall.t
    if (!wall.t) return facing + Math.PI
  }
  return Math.atan2(target.y - point.y, target.x - point.x)
}
