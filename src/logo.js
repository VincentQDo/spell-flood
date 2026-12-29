// Custom block lettering. Each row contains pairs of inclusive x extents.
const type = {
  S: [
    '28',
    '19',
    '09',
    '0269',
    '02',
    '03',
    '15',
    '27',
    '49',
    '69',
    '79',
    '79',
    '0279',
    '09',
    '08',
    '17',
  ],
  P: [
    '08',
    '09',
    '09',
    '1379',
    '1379',
    '1379',
    '1379',
    '19',
    '18',
    '17',
    '13',
    '13',
    '13',
    '13',
    '04',
    '04',
  ],
  E: [
    '09',
    '09',
    '09',
    '1379',
    '13',
    '13',
    '17',
    '17',
    '17',
    '13',
    '13',
    '13',
    '1379',
    '09',
    '09',
    '09',
  ],
  L: [
    '04',
    '04',
    '13',
    '13',
    '13',
    '13',
    '13',
    '13',
    '13',
    '13',
    '13',
    '1379',
    '1379',
    '09',
    '09',
    '09',
  ],
  F: [
    '09',
    '09',
    '09',
    '1379',
    '13',
    '13',
    '17',
    '17',
    '17',
    '13',
    '13',
    '13',
    '13',
    '13',
    '04',
    '04',
  ],
  O: [
    '27',
    '18',
    '09',
    '0279',
    '0279',
    '0279',
    '0279',
    '0279',
    '0279',
    '0279',
    '0279',
    '0279',
    '0279',
    '09',
    '18',
    '27',
  ],
  D: [
    '07',
    '08',
    '09',
    '1369',
    '1379',
    '1379',
    '1379',
    '1379',
    '1379',
    '1379',
    '1379',
    '1379',
    '1369',
    '09',
    '08',
    '07',
  ],
}
export function logo(canvas) {
  const c = canvas.getContext('2d')
  const box = (x, y, w, h, col) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  function word(str, s, t, y, tones, bevel, depth) {
    const width = (str.length * 11 - 1) * s
    const pixels = []
    let base = (canvas.width - width) / 2
    for (const letter of str) {
      type[letter].forEach((r, i) => {
        for (let j = 0; j < r.length; j += 2) {
          const start = +r[j],
            end = +r[j + 1]
          for (let x = start; x <= end; x++) pixels.push([base + x * s, i])
        }
      })
      base += s * 11
    }
    // Stepped deep indigo casting and a chiseled edge
    const fill = (d, extra, col) =>
      pixels.forEach(([x, i]) =>
        box(x - extra, y + i * t + d - extra, s + 2 * extra, t + 2 * extra, col),
      )
    fill(10, 5, '#080820')
    fill(6, 4, '#171237')
    fill(0, 4, '#171237')
    fill(8, 1, depth)
    fill(5, 0, bevel)
    for (const [x, i] of pixels) {
      const col = tones[i < 1 ? 0 : i < 7 ? 1 : i < 8 ? 2 : i < 14 ? 3 : 4]
      box(x, y + i * t, s, t, col)
    }
    const ink = new Set(pixels.map(([x, i]) => i * canvas.width + x))
    for (const [x, i] of pixels) {
      const has = (u, v) => ink.has((i + v) * canvas.width + x + u * s)
      if (!has(-1, 0)) box(x, y + i * t, 2, t, tones[0])
      if (!has(1, 0)) box(x + s - 2, y + i * t, 2, t, tones[4])
      if (!has(0, -1)) box(x, y + i * t, s, 3, tones[0])
      if (!has(0, 1)) box(x, y + i * t + t - 2, s, 2, bevel)
    }
  }
  function star(x, y, r, col) {
    x = Math.round(x)
    y = Math.round(y)
    const a = r > 15 ? 4 : 2
    for (let i = -r; i <= r; i += a) {
      const w = Math.round((Math.pow(1 - Math.abs(i) / r, 3) * (r * 0.85)) / a) * a
      box(x - w - a / 2, y + i, 2 * w + a, a, col)
    }
    box(x - a / 2, y - a, a, 3 * a, '#fffbe5')
  }
  word(
    'SPELL',
    7,
    5,
    14,
    ['#fffef9', '#fffbdc', '#ffedb9', '#ffe399', '#ffc76e'],
    '#d88543',
    '#783455',
  )
  word(
    'FLOOD',
    8,
    6,
    115,
    ['#e0ffff', '#a4ffef', '#65f8ff', '#41d7ef', '#189cd5'],
    '#283bc2',
    '#262060',
  )
  const center = canvas.width / 2
  for (const d of [-1, 1]) {
    star(center + d * 225, 58, 20, '#65f8ff')
    star(center + d * 240, 30, 7, '#a4ffef')
    star(center + d * 238, 87, 5, '#e0ffff')
  }
}
