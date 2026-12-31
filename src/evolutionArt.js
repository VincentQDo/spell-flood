// One bounded drawing command per accepted fourth cast. The camera, weapon
// demo and reference sheets all use the same shapes and simulation clock.
export const evolutionLife = 0.38
const tau = Math.PI * 2

function stroke(c, ink, width) {
  c.strokeStyle = ink
  c.lineWidth = width
  c.stroke()
}

function diamond(c, x, y, w, h, ink) {
  c.fillStyle = ink
  c.beginPath()
  c.moveTo(x, y - h)
  c.lineTo(x + w, y)
  c.lineTo(x, y + h)
  c.lineTo(x - w, y)
  c.closePath()
  c.fill()
}

function meteor(c, r, p, calm) {
  const drop = calm ? 0 : Math.max(0, 1 - 5 * p)
  const y = -r * 0.76 * drop
  const x = -y * 0.35
  if (!calm && p < 0.48) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + r * 0.52, y - r * 1.5)
    stroke(c, '#ffb9548c', 23)
    stroke(c, '#fff1a9', 7)
  }
  const burst = Math.max(0, p - 0.12)
  if (burst > 0) {
    const reach = r * Math.min(1, 0.28 + burst)
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      const dx = Math.cos(a) * reach,
        dy = Math.sin(a) * reach
      c.moveTo(dx * 0.64, dy * 0.64)
      c.lineTo(dx, dy)
    }
    stroke(c, '#ffbd63', 8)
    stroke(c, '#fff7c7', 3)
  }
  const w = r * (0.12 + 0.07 * Math.sin(Math.PI * p))
  diamond(c, x, y, w * 1.3, w * 1.8, '#a4502688')
  diamond(c, x, y, w, w * 1.5, '#ffcd54')
  diamond(c, x, y, w * 0.54, w, '#fff8c5')
}

function lightning(c, path, p, calm) {
  const [x0, y0] = path
  c.beginPath()
  c.moveTo(19, -69)
  c.lineTo(-8, -25)
  c.lineTo(11, -25)
  c.lineTo(0, 0)
  for (let i = 2; i < path.length; i += 2) {
    const x = path[i - 2] - x0,
      y = path[i - 1] - y0
    const dx = path[i] - x0 - x,
      dy = path[i + 1] - y0 - y
    const offset = (calm ? 0.06 : 0.1 - 0.06 * p) * (i % 4 ? 1 : -1)
    c.lineTo(x + dx * 0.52 + offset * dy, y + dy * 0.52 - offset * dx)
    c.lineTo(x + dx * 0.43 - offset * dy, y + dy * 0.43 + offset * dx)
    c.lineTo(x + dx, y + dy)
  }
  stroke(c, '#123286bf', 13)
  stroke(c, '#51edff', 8)
  stroke(c, '#e5ffff', 3)
  for (let i = 0; i < path.length; i += 2)
    diamond(c, path[i] - x0, path[i + 1] - y0, 7, 13, '#d9ffff')
}

function collapse(c, r, p, calm) {
  const radius = r * (0.33 + 0.67 * (1 - p) ** 2)
  if (!calm) {
    c.beginPath()
    c.arc(0, 0, radius, 0, tau)
    stroke(c, '#bc79e5a8', 5)
  }
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    c.moveTo(-radius * 0.16, -radius * 0.94)
    c.lineTo(0, -radius * 0.72)
    c.lineTo(radius * 0.16, -radius * 0.94)
    if (!calm) {
      c.moveTo(0, -radius * 0.72)
      c.lineTo(0, -radius * 1.24)
    }
    stroke(c, '#734393', 10)
    stroke(c, '#f1baff', 5)
    c.rotate(tau / 6)
  }
}

function coals(c, r, p) {
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9
    const x = Math.cos(a) * r * 0.79,
      y = Math.sin(a) * r * 0.79
    const h = (i % 3 === 1 ? 25 : 15) * (0.65 + 0.55 * Math.sin(Math.PI * p))
    const height = y - p * r * 0.39
    diamond(c, x, height, h * 0.58, h, '#ff792d')
    diamond(c, x, height + 3, h * 0.29, h * 0.72, '#ffefa2')
  }
}

function flake(c, r, p) {
  const reach = r * Math.min(1, 0.48 + p)
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    c.moveTo(0, -reach * 0.18)
    c.lineTo(0, -reach * 0.52)
    c.moveTo(0, -reach * 0.61)
    c.lineTo(0, -reach)
    c.moveTo(-reach * 0.22, -reach * 0.85)
    c.lineTo(0, -reach * 0.61)
    c.lineTo(reach * 0.22, -reach * 0.85)
    stroke(c, '#337ecaa0', 11)
    stroke(c, '#bef4ff', 5)
    c.rotate(tau / 6)
  }
}

export function paintEvolution(c, effect, calm) {
  const { x, y, r, evolution, age, life, path } = effect
  const t = Math.min(1, age / life)
  const p = calm ? 0.44 : t
  c.save()
  c.translate(x, y)
  c.globalAlpha = Math.min(calm ? 0.68 : 0.92, (1 - t) * 1.6)
  switch (evolution) {
    case 'starcaller':
      meteor(c, r, p, calm)
      break
    case 'stormweaver':
      lightning(c, path, p, calm)
      break
    case 'voidbinder':
      collapse(c, r, p, calm)
      break
    case 'pyromancer':
      coals(c, r, p)
      break
    case 'frostkeeper':
      flake(c, r, p)
      break
  }
  c.restore()
}
