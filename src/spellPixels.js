// Original pixel silhouettes facing right, authored at their display grid.
// Layer each weapon over the wake, then engrave the face. Coordinates use
// integer pixels to keep all four poses crisp at the widest camera zoom.
export function drawFusionStrip(style) {
  const sheet = document.createElement('canvas')
  sheet.width = 128
  sheet.height = 32
  const context = sheet.getContext('2d')
  const image = context.createImageData(128, 32)
  image.data.set(spellPixels(style))
  context.putImageData(image, 0, 0)
  return sheet
}

export function spellPixels(style) {
  const pixels = new Uint8ClampedArray(128 * 32 * 4)
  for (let frame = 0; frame < 4; frame++) stamp(pixels, style, frame)
  return pixels
}

const rgb = (color) => parseInt(color.substring(1), 16)
function stamp(pixels, style, frame) {
  const { weapon, mask, power, pierced, awake, crown, surge } = style
  const body = rgb(style.color),
    rim = rgb(style.rim),
    wake = rgb(style.wake)
  const shade = ((rim & 0xfefefe) >> 1) + 0x160d23
  const ink = 0x1e153b,
    white = 0xfffcef,
    gold = 0xffd25c
  const light = power === 2 ? 0xffffff : white
  const pulse = [1, 2, 1, 0][frame]
  const left = frame * 32
  function dot(x, y, col) {
    if (x < 0 || y < 0 || x > 31 || y > 31) return
    let i = (left + x + y * 128) * 4
    pixels[i++] = col >> 16
    pixels[i++] = (col >> 8) & 255
    pixels[i++] = col & 255
    pixels[i] = 255
  }
  function line(col, x, y, ...points) {
    for (let i = 0; i < points.length; i += 2) {
      const dx = points[i] - x,
        dy = points[i + 1] - y
      const n = Math.max(1, Math.abs(dx), Math.abs(dy))
      for (let j = 0; j <= n; j++)
        dot(x + Math.round((dx * j) / n), y + Math.round((dy * j) / n), col)
      x += dx
      y += dy
    }
  }
  // Fill pixel centers between alternating polygon intersections.
  function shape(col, ...path) {
    for (let y = 1; y < 31; y++) {
      const cuts = []
      for (let i = 0, j = path.length - 2; i < path.length; j = i, i += 2) {
        const a = path[i + 1],
          b = path[j + 1]
        if (a > y !== b > y)
          cuts.push(Math.round(path[i] + ((y - a) * (path[j] - path[i])) / (b - a)))
      }
      cuts.sort((a, b) => a - b)
      for (let i = 0; i < cuts.length; i += 2)
        for (let x = cuts[i]; x <= cuts[i + 1]; x++) dot(x, y, col)
    }
    line(col, ...path, path[0], path[1])
  }
  function jewel(x, y, r, col) {
    shape(col, x - r, y, x, y - r, x + r, y, x, y + r)
  }
  if (mask & 1) {
    shape(0xff5725, 2 + pulse, 9, 12, 12, 7, 10, 20, 13, 19, 21, 2, 24 - pulse, 9, 19, 0, 15, 8, 16)
    shape(0xffdf5a, 3 + pulse, 15, 13, 14, 14, 18, 6 - pulse, 21, 10, 17)
    dot(3 + frame, 8 + pulse, gold)
  }

  // Keep a different contour even when viewed without color or enchantments.
  switch (weapon.id) {
    case 'astrolabe': // A cyan half-moon cradles a pulsing four-point star.
      shape(shade, 23, 3, 13, 10, 11, 17, 15, 23, 24, 29, 9, 26, 4, 17, 9, 6)
      shape(rim, 21, 4, 11, 11, 9, 16, 12, 22, 20, 28, 9, 24, 5, 16, 9, 7)
      line(0x96ffff, 18, 5, 9, 10, 7, 16, 9, 22, 16, 26)
      jewel(19, 16, 7 + pulse, mask ? body : 0x40dbff)
      line(light, 18, 9, 18, 23)
      line(light, 11, 16, 28, 16)
      jewel(18, 16, 4, light)
      break
    case 'sundial':
      // Teeth rotate at the corners and tick by two pixels on a four-frame loop.
      for (let i = 0; i < 8; i++) {
        const a = ((i + frame / 4) * Math.PI) / 4
        jewel(16 + Math.round(13 * Math.cos(a)), 16 + Math.round(13 * Math.sin(a)), 2, gold)
      }
      jewel(16, 16, 14, shade)
      jewel(16, 16, 12, body)
      shape(rim, 5, 11, 11, 5, 21, 5, 27, 11, 27, 21, 21, 27, 11, 27, 5, 21)
      jewel(16, 16, 9, shade)
      jewel(16, 16, 7, body)
      line(light, 7, 12, 12, 7, 20, 7, 24, 11)
      jewel(16, 16, 4, light)
      break
    case 'rift':
      shape(shade, 2, 5, 16, 8, 21, 13, 11, 19, 8, 16, 3, 16, 6, 14, 3, 12)
      shape(body, 3, 6, 16, 9, 20, 13, 15, 16, 8, 15)
      shape(rim, 11, 17, 21, 11, 29, 15, 20, 24, 17, 20)
      line(light, 6, 9, 14, 13, 26, 15, 19, 19)
      line(shade, 17, 20, 21, 16, 26, 16)
      break
    case 'longbow':
      shape(shade, 2, 9, 9, 10, 14, 15, 22, 15, 22, 17, 14, 17, 9, 22, 2, 23, 7, 16)
      shape(body, 3, 10, 9, 11, 13, 15, 13, 17, 9, 21, 3, 22, 8, 16)
      shape(rim, 15, 8, 30, 16, 15, 24, 19, 16)
      shape(shade, 17, 22, 28, 16, 21, 16)
      line(light, 6, 16, 27, 16, 18, 11)
      line(light, 8, 15, 19, 15)
      break
    case 'briartrap':
      for (const d of [-1, 1]) {
        shape(
          rim,
          5,
          16 + d * 10,
          18,
          16 + d * 5,
          26,
          16 + d * 11,
          24,
          16 + d,
          15,
          16 + d,
          9,
          16 + d * 2,
        )
        line(shade, 8, 16 + d * 8, 18, 16 + d * 3, 24, 16 + d * 7)
      }
      jewel(16, 16, 9, shade)
      jewel(16, 16, 7, body)
      line(light, 12, 17, 15, 13, 20, 15, 18, 19, 15, 18)
      break
    case 'hawk':
      shape(rim, 2, 4, 20, 7, 28, 15, 18, 21, 8, 28, 13, 18, 5, 21, 10, 15, 3, 12, 9, 12)
      shape(shade, 14, 16, 23, 14, 27, 15, 12, 24)
      shape(body, 6, 6, 19, 8, 24, 12, 11, 10)
      line(light, 5, 6, 18, 8, 26, 14, 16, 14, 10, 17)
      break
    case 'maul':
      shape(shade, 2, 13, 14, 13, 14, 19, 2, 19)
      line(light, 3, 15, 13, 15)
      shape(rim, 11, 8, 14, 5, 23, 5, 27, 8, 27, 24, 23, 27, 14, 27, 11, 24)
      shape(shade, 12, 12, 26, 12, 26, 20, 12, 20)
      shape(body, 15, 8, 22, 8, 22, 24, 15, 24)
      line(light, 12, 10, 15, 7, 22, 7, 25, 10, 25, 22)
      jewel(18, 16, 3, light)
      break
    case 'bulwark':
      shape(rim, 6, 5, 19, 5, 28, 11, 28, 21, 19, 27, 6, 27, 9, 16)
      shape(shade, 9, 7, 19, 7, 25, 12, 25, 20, 19, 25, 9, 25, 12, 16)
      shape(body, 12, 9, 18, 9, 23, 13, 23, 19, 18, 23, 12, 23, 15, 16)
      line(light, 8, 6, 19, 6, 27, 12, 27, 19)
      line(light, 15, 11, 21, 16, 15, 21)
      break
    case 'glaive':
      shape(rim, 4, 3, 18, 5, 27, 12, 27, 20, 18, 27, 4, 29, 15, 22, 18, 16, 15, 10)
      shape(shade, 8, 5, 19, 8, 23, 13, 23, 19, 18, 24, 10, 26, 17, 21, 20, 16, 17, 11)
      line(light, 10, 5, 18, 6, 26, 13, 26, 19, 18, 26, 12, 27)
      jewel(14, 16, 5, body)
      break
    case 'fan':
      shape(body, 5, 16, 17, 3, 25, 6, 28, 12, 27, 21, 21, 27, 16, 28)
      for (const y of [5, 10, 16, 22, 27])
        line(shade, 7, 16, 26 - Math.round(Math.abs(y - 16) * 0.6), y)
      line(light, 18, 4, 24, 7, 27, 12, 26, 20, 21, 25, 17, 27)
      jewel(7, 16, 4, rim)
      break
    case 'lantern':
      shape(
        rim,
        1,
        4 + pulse,
        12,
        9,
        19,
        7,
        25,
        10,
        29,
        15,
        26,
        21,
        21,
        25,
        12,
        24,
        3,
        29 - pulse,
        8,
        19,
        2,
        15,
        8,
        14,
      )
      shape(body, 5, 9, 16, 12, 16, 9, 23, 11, 26, 16, 22, 22, 15, 21, 8, 24, 13, 17)
      shape(0x92ffff, 12, 15, 19, 11, 24, 16, 19, 21, 12, 18)
      jewel(18, 16, 4, light)
      break
    case 'bell':
      shape(body, 5, 13, 11, 8, 19, 8, 25, 4, 25, 28, 19, 24, 11, 24, 5, 19)
      shape(shade, 21, 10, 25, 5, 25, 27, 21, 22)
      line(light, 7, 14, 11, 10, 19, 10, 23, 7)
      line(rim, 9, 20, 18, 20, 20, 22)
      jewel(26, 16, 3, light)
      break
    case 'tonfa':
      for (const y of [10, 22]) {
        shape(rim, 4, y - 2, 24, y - 2, 27, y, 24, y + 2, 4, y + 2)
        shape(body, 10, y - 5, 13, y - 5, 13, y + 5, 10, y + 5)
        line(light, 6, y - 1, 24, y - 1)
      }
      break
    case 'drum':
      shape(body, 6, 10, 10, 6, 22, 6, 26, 10, 26, 22, 22, 26, 10, 26, 6, 22)
      shape(shade, 7, 11, 25, 11, 25, 21, 7, 21)
      line(light, 7, 10, 11, 7, 21, 7, 25, 10)
      line(rim, 7, 12, 12, 20, 16, 12, 20, 20, 25, 12)
      line(light, 8, 22, 24, 22)
      break
    case 'needle':
      shape(rim, 2, 16, 11, 12, 19, 14, 30, 16, 19, 18, 11, 20)
      line(shade, 8, 16, 10, 14, 13, 16, 10, 18, 8, 16)
      line(light, 13, 16, 29, 16)
      line(body, 10, 11, 5, 9, 2, 10)
      line(body, 10, 21, 5, 23, 2, 22)
      break
  }

  if (pierced) {
    shape(rim, 22, 11, 31, 16, 22, 21, 24, 16)
    line(light, 22, 16, 29, 16)
  }
  if (mask & 2) {
    shape(0x50baff, 12, 9, 19, 5, 26, 10, 19, 8, 15, 12)
    line(0xeaffff, 12, 9, 19, 5, 26, 10)
    line(0xb2fcff, 18, 11, 19, 6)
    shape(0x82efff, 16, 23, 23, 20, 27, 18, 22, 24)
    line(white, 17, 23, 22, 23, 26, 19)
  }
  if (mask & 4) {
    line(wake, 1, 13 + pulse, 9, 10, 7, 15, 17, 13, 14, 18, 20, 16)
    line(mask === 15 ? 0xc464ff : white, 0, 12 + pulse, 8, 9, 6, 14, 17, 12)
    line(wake, 5, 23, 10, 18, 3, 18, 8, 14)
  }
  if (mask & 8) {
    for (const [x, y] of [
      [4, 19 + pulse],
      [10, 24 - pulse],
      [25, 14],
    ]) {
      jewel(x, y, 3, 0x54852a)
      jewel(x, y, 2, 0xcafa4f)
      dot(x - 1, y - 1, white)
    }
  }
  if (awake) {
    line(ink, 13, 6, 10, 10, 10, 22, 13, 26)
    line(gold, 12, 5, 9, 10, 9, 22, 12, 27)
    line(white, 11, 5, 8, 10, 8, 22, 11, 27)
    jewel(9, 16, 3, shade)
    jewel(9, 16, 2, gold)
    dot(9, 15, white)
  }
  if (crown) {
    shape(surge ? 0xffed67 : 0xf0a23c, 11, 2, 15, 5, 17, 1, 19, 5, 23, 2, 21, 7, 13, 7)
    line(surge ? white : gold, 13, 6, 21, 6)
    dot(17, 5, shade)
    if (surge) {
      jewel(6, 6, 1 + pulse, gold)
      jewel(25, 25, 1 + pulse, gold)
      dot(6, 6, white)
      dot(25, 25, white)
    }
  }
  const size = 1 + power + (pulse === 2 ? 1 : 0)
  jewel(17, 16, size, light)
  line(light, 16 - size, 16, 18 + size, 16)
  // Power opens the core into a cross-flare at ranks III and VII.
  if (power) {
    line(light, 17, 12 - power, 17, 20 + power)
    line(light, 12 - power, 16, 22 + power, 16)
    if (power === 2) {
      dot(17, 8, light)
      dot(17, 24, light)
      jewel(17, 16, 4, light)
    }
  }
  // Keep one identifying edge outside the shared fusion overlays. A
  // maxed build should still distinguish a bow from a quill without hue.
  const signature = rgb(weapon.color)
  switch (weapon.id) {
    case 'astrolabe':
      jewel(27, 16, 3, 0x7cfcff)
      line(light, 25, 16, 30, 16)
      line(0x83ffff, 7, 12, 6, 17, 9, 22)
      break
    case 'sundial':
      line(gold, 20, 4, 27, 9, 29, 17, 25, 25, 18, 28)
      jewel(16, 28, 2, gold)
      break
    case 'rift':
      line(signature, 2, 3 + pulse, 15, 8, 20, 12)
      line(light, 22, 17, 28, 15, 22, 21)
      line(signature, 24, 24, 18, 28, 21, 25)
      break
    case 'longbow':
      shape(signature, 1, 5, 10, 11, 11, 15, 4, 12)
      shape(signature, 1, 27, 10, 21, 11, 17, 4, 20)
      line(light, 18, 9, 30, 16, 18, 23)
      break
    case 'briartrap':
      shape(signature, 17, 9, 26, 5 - pulse, 30, 10, 26, 8, 22, 12)
      shape(signature, 17, 23, 26, 27 + pulse, 30, 22, 26, 24, 22, 20)
      break
    case 'hawk':
      shape(signature, 2, 2, 16, 4, 25, 11, 13, 8)
      shape(signature, 1, 30, 16, 27, 25, 21, 13, 24)
      line(light, 4, 4, 14, 7, 24, 11)
      break
    case 'fan':
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.35 + (pulse - 1) * 0.05
        const x = 7 + Math.round(21 * Math.cos(a))
        const y = 16 + Math.round(21 * Math.sin(a))
        jewel(x, y, 3, signature)
        line(light, x - 3, y, x + 1, y)
      }
      break
    case 'lantern':
      shape(0x9effff, 3, 5 + pulse, 15, 11, 12, 13)
      shape(0x9effff, 3, 27 - pulse, 15, 21, 12, 19)
      line(light, 23, 10, 27, 16, 23, 22)
      break
    case 'bell':
      shape(signature, 23, 6, 27, 3, 27, 29, 23, 26)
      line(light, 26, 5, 26, 27)
      jewel(29, 16, 2, gold)
      break
  }
  dot(3 + frame, 12 - pulse, wake)
  dot(5 - frame, 19 + pulse, wake)
  if (style.prismatic) {
    const tints = [0x83eaff, 0xffb6fa, 0xffdf87, 0xa4ffcc]
    for (let i = 0; i < 4; i++) {
      line(tints[(i + frame) % 4], 7 + i * 4, 9, 10 + i * 4, 8)
      line(tints[(i + frame + 2) % 4], 7 + i * 4, 22, 10 + i * 4, 23)
    }
  }
  // Outline only transparent neighbors. Don't erode a one-pixel facet.
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const i = (left + x + 128 * y) * 4 + 3
      if (pixels[i]) continue
      if (
        (x && pixels[i - 4] === 255) ||
        (x < 31 && pixels[i + 4] === 255) ||
        (y && pixels[i - 512] === 255) ||
        (y < 31 && pixels[i + 512] === 255)
      ) {
        dot(x, y, ink)
        pixels[i] = 254
      }
    }
}
