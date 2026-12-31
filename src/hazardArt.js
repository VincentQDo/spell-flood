import { hazardRadius, windup } from './hazards.js'

// The rim is always the collision radius. A closing outer ring signals
// windup. Hatched teeth and a broken edge signal a live pool, even muted.
export function paintHazard(c, field, fast) {
  const { x, y, phase, remaining, hit } = field
  const r = hazardRadius
  const live = phase === 'live'
  c.save()
  c.translate(x, y)
  if (hit) c.globalAlpha *= 0.4
  c.beginPath()
  c.arc(0, 0, r, 0, 2 * Math.PI)
  c.fillStyle = live ? '#8015d2a0' : '#58149547'
  c.fill()
  c.strokeStyle = '#2c083e'
  c.lineWidth = 8
  c.stroke()
  c.lineWidth = 4
  c.strokeStyle = '#f0a8ff'
  if (!live) {
    c.stroke()
    c.beginPath()
    c.arc(0, 0, r + (36 * remaining) / windup, 0, 2 * Math.PI)
    c.lineWidth = 8
    c.strokeStyle = '#2c083e'
    c.stroke()
    c.lineWidth = 4
    c.strokeStyle = '#fff2ff'
    c.stroke()
  } else {
    const count = fast ? 8 : 16
    const span = (2 * Math.PI) / count
    for (let i = 0; i < count; i++) {
      // Explicit arcs give both Canvas and WebGL the same broken edge.
      c.beginPath()
      c.arc(0, 0, r, 0, span * 0.72)
      c.strokeStyle = '#f0a8ff'
      c.stroke()
      c.beginPath()
      c.strokeStyle = '#fff0ff'
      c.moveTo(0, r - 2)
      c.lineTo(10, r - 17)
      c.stroke()
      c.rotate(span)
    }
  }
  c.restore()
}
