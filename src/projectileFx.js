// These marks appear at the origin, on the eight precomposed wake frames and
// once at the winning contact. No extra draw calls per flying projectile.
const tau = Math.PI * 2
const cream = '#fffbe1'
const ink = '#241743'
function gem(c, x, y, rx, ry, color) {
  c.beginPath()
  c.moveTo(x - rx, y)
  c.lineTo(x, y - ry)
  c.lineTo(x + rx, y)
  c.lineTo(x, y + ry)
  c.fillStyle = color
  c.fill()
}

function arc(c, x, y, radius, from, to, color, width) {
  c.beginPath()
  c.arc(x, y, radius, from, to)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function stroke(c, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function star(c, x, y, size, color) {
  gem(c, x, y, size, size * 0.26, color)
  gem(c, x, y, size * 0.26, size, color)
}

// All three phases share a strong silhouette. The first two are deliberately
// compact, leaving the longer travel and burst strokes to the actual hit.
export function projectileSignature(c, w, t, impact) {
  const r = (impact ? 21 : 14) + 12 * t
  const color = w.color
  const n = impact ? 6 : 4
  switch (w.id) {
    case 'astrolabe':
      c.rotate(t * 0.65)
      gem(c, 0, 0, r, r, ink)
      gem(c, 0, 0, r * 0.85, r * 0.85, color)
      star(c, 0, 0, 1.36 * r, cream)
      for (let i = 0; i < 4; i++) {
        c.rotate(tau / 4)
        star(c, r, r * 0.7, 5, '#aafaff')
      }
      break
    case 'sundial':
      c.rotate(t * 0.78)
      arc(c, 0, 0, r * 0.74, 0, tau, color, 5)
      for (let i = 0; i < 8; i++) {
        c.rotate(tau / 8)
        gem(c, r, 0, i % 2 ? 5 : r * 0.57, 3.5, i % 2 ? color : cream)
      }
      break
    case 'rift':
      c.rotate(-0.75)
      gem(c, 0, 0, r * 1.6, 10, color)
      gem(c, 0, 0, r * 1.4, 7, ink)
      gem(c, 0, 1, r * 1.24, 2.3, '#ffc2fe')
      for (let i = 0; i < n; i++) {
        const y = (i % 2 ? -1 : 1) * (r * 0.68 + (i % 3) * 4)
        gem(c, (i / n - 0.5) * r * 2, y, 7, 2.8, i % 3 ? color : cream)
      }
      break
    case 'longbow':
      gem(c, 0, 0, r * 2, 3, cream)
      for (let i = -1; i <= 1; i += 2) {
        c.save()
        c.rotate(i * 0.55)
        gem(c, r, i * 4, 13, 3, color)
        gem(c, r * 0.42, i * 10, 7, 2, cream)
        c.restore()
      }
      break
    case 'briartrap':
      for (let i = 0; i < n; i++) {
        c.rotate(tau / n)
        c.beginPath()
        c.moveTo(4, 0)
        c.lineTo(r * 0.55, -5)
        c.lineTo(r, 2)
        c.lineTo(r * 0.88, 8)
        stroke(c, color, 4)
        gem(c, r * 0.62, -7, 4, 7, cream)
      }
      break
    case 'hawk':
      for (let i = -1; i <= 1; i += 2) {
        c.save()
        c.scale(1, i)
        c.rotate(0.54)
        gem(c, -r * 0.6, 0, r, 5, color)
        gem(c, r * 0.65, 0, r * 0.7, 2.4, cream)
        gem(c, -r * 0.8, -8, r * 0.55, 2.6, color)
        c.restore()
      }
      break
    case 'fan':
      c.rotate(-0.77 * t)
      for (let i = 0; i < n; i++) {
        c.rotate(tau / n)
        gem(c, 0.79 * r, 0, r * 0.57, 6.5, color)
        gem(c, r * 0.65, 0, 7, 3, '#ffe5fa')
        gem(c, r * 1.35, 5, 4, 2, cream)
      }
      break
    case 'lantern':
      for (let i = 0; i < 3; i++) {
        c.rotate(tau / 3)
        arc(c, 0, 0, r * 0.83, 0, 1.53, color, 5)
        gem(c, r * 0.83, 0, 6, 10, '#c7ffff')
        gem(c, r * 0.83, 0, 3, 5, '#4a62f9')
      }
      break
    case 'bell':
      for (let i = -1; i <= 1; i += 2) {
        const a = i < 0 ? Math.PI : 0
        arc(c, 0, 0, r, a - 1, a + 1, color, 5)
        arc(c, 0, 0, r * 0.6, a - 1.21, a + 1.21, cream, 3)
        star(c, 0, r * i, 5, color)
      }
      break
  }
}

// The final 26 pixels of the usable trail survive even the calm-mode crop.
// Stagger the leading particle on each frame so the wake moves backward.
// Baked once per style. No particle allocation on a hit or cast.
export function goldWake(c, x, frame) {
  const q = (frame * 3) % 8
  for (let i = 0; i < 3; i++) {
    const px = x + 82 - i * 13 - q
    const py = 24 + (i % 2 ? 6 : -5)
    gem(c, px, py, 10 - i * 2, 3 - i * 0.6, '#ffc651')
    gem(c, px + 2, py, 5 - i, 1.3, '#ffffde')
  }
}
export function engraveWake(c, x, frame, style) {
  if (style.golden) goldWake(c, x, frame)
  const w = style.weapon
  const q = ((frame * 3) % 8) / 8
  const h = 24
  c.save()
  c.translate(x, 0)
  for (let i = 0; i < 3; i++) {
    const a = (i + q) / 3
    const px = Math.round(79 - a * 65)
    const py = Math.round((i % 2 ? 1 : -1) * (10 + 5 * Math.sin(a * tau)))
    const col = i === 0 ? cream : w.color
    const y = h + py
    switch (w.id) {
      case 'astrolabe':
        star(c, px, y, 5, col)
        gem(c, px - 3, h - py, 2, 2, '#9afffc')
        break
      case 'sundial':
        arc(c, px, h, 13, 2, 4.28, col, 2)
        gem(c, px, y, 3, 5, col)
        break
      case 'rift':
        c.fillStyle = col
        c.fillRect(px, y, 7, 2)
        c.fillStyle = ink
        c.fillRect(px + 3, y + 2, 9, 2)
        gem(c, px - 3, h - py, 4, 2, col)
        break
      case 'longbow':
        c.fillStyle = col
        c.fillRect(px - 8, h - 7, 14, 1)
        c.fillRect(px - 8, h + 6, 14, 1)
        break
      case 'briartrap':
        c.save()
        c.translate(px, y)
        c.rotate(py > 0 ? 0.72 : -0.72)
        gem(c, 0, 0, 8, 4, col)
        gem(c, 0, 0, 5, 1, '#438746')
        c.restore()
        break
      case 'hawk':
        c.beginPath()
        c.moveTo(px - 6, h - 11)
        c.lineTo(px + 6, h)
        c.lineTo(px - 6, h + 11)
        stroke(c, col, 2)
        break
      case 'fan':
        gem(c, px, y, 6, 4, w.color)
        gem(c, px, y + 1, 4, 2, cream)
        gem(c, px - 5, h - py, 3, 2, col)
        break
      case 'lantern':
        arc(c, px - 3, h, 10, 0.1, 1.8, '#d1ffff', 2)
        arc(c, px - 3, h, 10, 4.24, 6.18, '#d1ffff', 2)
        gem(c, px, y, 3, 4, col)
        break
      case 'bell':
        c.beginPath()
        c.ellipse(px, h, 5, 17, 0, 0, tau)
        stroke(c, col, 2)
        break
    }
  }
  c.restore()
}
