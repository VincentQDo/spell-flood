// A tiny immutable tile strip shared by Canvas and GLPaint. Draw the lid
// separately so the same chest can spring open without a frame sequence.
const tiles = [
  [
    '  ###############  ',
    ' #wyyyyyyyyyyyyyo# ',
    '#wywggywwwwwgyggyo#',
    '#wyokrrrrrrrrrkoyo#',
    '#ygo#kkkkkkkkk#ogo#',
    '#yygyyyyyyyyyygggo#',
    ' #ooooooooooooooo# ',
  ],
  [
    '#wwyyyyyyyyyyyyyyo#',
    '#yggggggoooggggggo#',
    '#yo#rrroywyorrr#go#',
    '#yo#kkoywcygokk#go#',
    '#yo#kkkogcgokkk#go#',
    '#yo#kkkkogokkkk#go#',
    '#ygyyyyyyyyyyyyygo#',
    ' #gooooooooooooog# ',
    '  ###         ###  ',
  ],
  ['   #   ', '  #w#  ', ' #wcy# ', '#wccys#', ' #yys# ', '  #s#  ', '   #   '],
  ['   y   ', '   w   ', '  ywy  ', 'ywwwwwy', '  ywy  ', '   w   ', '   y   '],
  [
    'okrrrrrggrrrrrko',
    'ogggyygwwgyygggo',
    'oyywywwccwwywyyg',
    'gwygwwyccywwgywg',
    'oyyogyyssyygggyo',
    'ogyggogyggoyyygo',
  ],
]
const strips = []
const cell = 24
function makeStrip(king) {
  const strip = document.createElement('canvas')
  strip.width = cell * tiles.length
  strip.height = cell
  const g = strip.getContext('2d')
  const palette = {
    '#': '#170e32',
    k: '#3d2059',
    r: king ? '#ca4270' : '#594bbe',
    o: '#863b1a',
    g: '#e58025',
    y: '#ffdc58',
    w: '#ffffed',
    c: king ? '#ff9cda' : '#7affff',
    s: king ? '#da2597' : '#328bdd',
  }
  tiles.forEach((tile, i) => {
    for (const [j, row] of tile.entries()) {
      for (let k = 0; k < row.length; k++) {
        if (row[k] === ' ') continue
        g.fillStyle = palette[row[k]]
        g.fillRect(cell * i + 2 + k, j + 2, 1, 1)
      }
    }
  })
  return strip
}
function stamp(c, strip, index, x, y, size, height) {
  const tile = tiles[index]
  const w = size * tile[0].length,
    h = height ?? size * tile.length
  c.drawImage(
    strip,
    index * cell + 2,
    2,
    tile[0].length,
    tile.length,
    Math.round(x - w / 2),
    Math.round(y - h / 2),
    w,
    h,
  )
}

// An Endless double kill can show both caches even if all the regular
// spark slots were spent on the lethal volley. No simulation references.
export function queueBounty(batch, e) {
  if (batch.length >= 2) batch.shift()
  batch.push({ x: e.x, y: e.y, king: e.enemy === 'king', age: 0, life: 0.7 })
}

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export function drawBounty(c, f, view, hero, calm, fast) {
  const strip = (strips[+f.king] ??= makeStrip(f.king))
  // A ranged kill can occur beyond the camera. Keep the prize just inside
  // the viewport and leave room above a point-blank kill for the lid.
  const x = clamp(f.x, view.x + 74, view.x + view.w - 74)
  const y = clamp(f.y - 66, view.y + 122, view.y + view.h - 80)
  const t = f.age / f.life
  const fade = Math.min(1, (1 - t) * 4)
  const open = calm ? 1 : clamp((t - 0.09) / 0.22, 0, 1)
  const size = f.king ? 5 : 4
  const lift = size * (1 - (1 - open) ** 2) * 6
  c.save()
  c.globalAlpha = fade
  if (open) stamp(c, strip, 4, x, y - 3 * size - lift / 2, size, Math.ceil(lift))
  stamp(c, strip, 0, x, y - size * 6 - lift, size)
  stamp(c, strip, 1, x, y + size, size)
  if (calm) {
    stamp(c, strip, 2, x, y - 6 * size, size)
  } else if (open) {
    const count = fast ? 4 : f.king ? 9 : 7
    for (let i = 0; i < count; i++) {
      // Burst upward first, then follow the moving hero. The stagger ends
      // before the menu opens, even for the outermost gem.
      const step = (i + 0.5) / count
      const u = clamp((t - 0.11 - step * 0.19) / 0.66, 0, 1)
      if (!u || u === 1) continue
      const a = (step - 0.5) * 3.5
      const arc = Math.sin(Math.PI * u) * (i % 2 ? 90 : 130)
      const pull = u * u * u
      const dx = x + (hero.x - x) * pull + Math.sin(a) * arc
      const dy = y + (hero.y - y) * pull - (1 - pull) * 22 - Math.cos(a) * arc
      c.globalAlpha = Math.min(fade, u * 9, (1 - u) * 8)
      stamp(c, strip, 2, dx, dy, i % 2 ? 3 : 4)
      if (!fast) stamp(c, strip, 3, dx - 14, dy - 10, 2)
    }
  }
  c.restore()
}
