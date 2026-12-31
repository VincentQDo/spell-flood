// The original Spell Flood palette plus a handful of metal and crystal ramps.
// Compositing uses packed RGBA pixels, without per-pixel CSS or canvas calls.
export const SIZE = 96
export const FOOT_X = 48
export const FOOT_Y = 64
const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1
function pack(hex) {
  const v = parseInt(hex, 16)
  return (
    (littleEndian ? 0xff000000 | ((v >> 16) & 255) | (v & 0xff00) | (v << 16) : (v << 8) | 255) >>>
    0
  )
}
function ramp(keys, values) {
  return Object.fromEntries(values.split(' ').map((hex, i) => [keys[i], pack(hex)]))
}
export const INK = pack('110d24')
const base = {
  '#': INK,
  '@': pack('09091b'),
  ...ramp('abcdef', '692944 a5493c dd762e ffb539 ffe676 fffacf'),
  ...ramp('ABCDEF', '1a3276 1165a0 159ebe 26ebe2 9ffffe f3ffff'),
  ...ramp('uvwxyz', '621031 a51c3d e52f36 ff642a ffaf4a ffe689'),
  ...ramp('ghijk', '371632 66283b 954136 c86536 efa348'),
  ...ramp('HIJKLMN', '37274d 554269 736597 928cc1 b2b7df d6e8ff f8ffff'),
  ...ramp('PQRSTU', '793041 a84943 d57352 f2a868 ffc887 ffeeac'),
}
const palette = (cloth, accent) => ({
  ...base,
  ...ramp('0123456', cloth),
  ...ramp('mnopqrs', accent),
})
export const colors = {
  hero: palette(
    '211036 351a64 572a98 8342cc af6bec df9cff ffdeff',
    '370c65 7b149e b637e2 f664f9 ff90f8 fbc7ff fffbff',
  ),
  ranger: palette(
    '0f2737 0d4644 087058 17995e 49c969 9deb6d efffa0',
    '430e30 7c2432 a54232 d26232 ff8937 ffc578 fffcee',
  ),
  knightess: palette(
    '661339 99183d da2540 f9423d ff7050 ffaf6f fff2c1',
    '5c2956 983f71 af6a80 d596a2 ffd6a3 fff4d6 fffff4',
  ),
  kitsune: palette(
    '582349 8a3965 ae5b7b e6958b ffd6a3 fff4d6 fffff4',
    '741b63 a71e6d d92475 ff4b84 ff8ebb ffbece fff2e8',
  ),
  tempest: palette(
    '161945 1d307a 164dbe 1b77e4 2fa7ff 69ddff d8ffff',
    '3e58ac 657cf1 20aaf7 1de8ff 73faff afffff ffffff',
  ),
}

// A tiny integer painter shared by the browser and the contact sheet generator.
const eclipsePalette = palette(
  '111125 191940 273360 355a8c 7199c2 b2f4ff ffffff',
  '202245 324872 4c8db4 69cedd 92f0fb d3ffff f9ffff',
)
export function panel(hero, flip, eclipse = false) {
  const palette = eclipse && hero === 'hero' ? eclipsePalette : colors[hero]
  const rgba = new Uint32Array(SIZE * SIZE)
  let clipped = false
  const dot = (x, y, key) => {
    const col = palette[key]
    if (!col) return
    x = Math.round(x)
    y = Math.round(y)
    if (flip) x = 2 * FOOT_X - x
    if (x <= 0 || y <= 0 || x >= SIZE - 1 || y >= SIZE - 1) {
      clipped = true
      return
    }
    rgba[y * SIZE + x] = col
  }
  function stamp(x, y, piece) {
    x = Math.round(x)
    y = Math.round(y)
    for (let j = 0; j < piece.length; j++) {
      const row = piece[j]
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') dot(x + i, y + j, row[i])
    }
  }
  function line(x, y, tx, ty, key, r = 0) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(tx - x), Math.abs(ty - y))))
    for (let i = 0; i <= n; i++) {
      const a = x + ((tx - x) * i) / n,
        b = y + ((ty - y) * i) / n
      if (r === 0) dot(a, b, key)
      else
        for (let j = -r; j <= r; j++)
          for (let k = -r; k <= r; k++) if (j * j + k * k <= r * r + 1) dot(a + j, b + k, key)
    }
  }
  function oval(x, y, rx, ry, key) {
    for (let j = -ry; j <= ry; j++) {
      const span = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.18)) ** 2))
      for (let i = -span; i <= span; i++) dot(x + i, y + j, key)
    }
  }
  function star(x, y, key, r = 2) {
    line(x - r, y, x + r, y, key)
    line(x, y - r, x, y + r, key)
    dot(x, y, 'N')
  }
  // Mark empty neighbors without spreading from already written outlines.
  function finish() {
    for (let i = SIZE + 1; i < rgba.length - SIZE - 1; i++) {
      if (!rgba[i] || rgba[i] === INK) continue
      if (!rgba[i - 1]) rgba[i - 1] = INK
      if (!rgba[i + 1]) rgba[i + 1] = INK
      if (!rgba[i - SIZE]) rgba[i - SIZE] = INK
      if (!rgba[i + SIZE]) rgba[i + SIZE] = INK
    }
    return { rgba, clipped }
  }
  return { dot, line, stamp, oval, star, finish }
}
