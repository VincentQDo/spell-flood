// Standalone art lab. Its only inputs are the generated catalog and local
// sprite strips. No game imports, audio, analytics or persistent storage.
'use strict'
const byId = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d')
const tau = Math.PI * 2
const center = [160,128]
const radius = 13 / 2.5
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const title = name => name.split('-').map(s => s[0].toUpperCase() + s.slice(1)).join(' ')
const { encounters, mobs, landmarks, strips } = study
const studies = [...encounters, ...mobs, ...landmarks]
const images = new Map()
const keys = new Set()
let current, phases, steps, duration, time, playing = true
let person, world, pointer, previous

for (const [name, items] of [
  ['Encounters', encounters], ['Regional packs and champions', mobs], ['Proposed events', landmarks],
]) {
  const group = document.createElement('optgroup')
  group.label = name
  for (const item of items) {
    const champion = item.action && (mobs.indexOf(item) + 1) % 4 === 0
    group.append(new Option(item.name + (champion ? ' • Guardian' : ''), studies.indexOf(item)))
  }
  byId('subject').append(group)
}

function source(key) {
  if (!images.has(key)) {
    const image = new Image()
    image.src = (strips[key].motion ? '../motion/' : './atlas/') + key + '.png'
    images.set(key, image)
  }
  return images.get(key)
}

function length(key) {
  return strips[key].ms.reduce((a, b) => a + b)
}

function cell(key, ms) {
  let i = 0
  for (const hold of strips[key].ms) {
    if (ms + 1e-7 < hold) break
    ms -= hold
    i++
  }
  return Math.min(i, strips[key].ms.length - 1)
}

function draw(key, ms, x, y, scale = 1, flip = false) {
  const img = source(key)
  if (!img.naturalWidth) return
  const {w, h} = strips[key]
  c.save()
  c.translate(x, y)
  c.scale(flip ? -scale : scale, scale)
  c.drawImage(img, cell(key, ms) * w, 0, w, h, -w/2, -h/2, w, h)
  c.restore()
}

function add(name, key, total = length(key), attack = -1) {
  source(key)
  phases.push({name, key, start: duration, total, attack})
  let progress = 0
  for (const hold of strips[key].ms) {
    steps.push(duration + Math.ceil(total * progress / length(key) - 1e-7))
    progress += hold
  }
  duration += total
}

function reset() {
  phases = []
  duration = 0
  steps = []
  time = 0
  const item = current = studies[Number(byId('subject').value)]
  byId('encounter').hidden = !item.poses
  if (item.poses) {
    const p = item.poses
    if (item === encounters[1]) add('Lantern moths • Find the gap', mobs[12].action, 1200)
    add('Arrival', p.arrival)
    add('Movement', p.movement)
    item.warnings.forEach(({key}, index) => {
      const button = byId(index ? 'second' : 'first')
      button.textContent = title(key.split('/').at(-1))
      const pose = index ? p.secondary : p.primary
      if (index) add('Phase change', p.change)
      source(key)
      const start = duration
      add('Windup', p.windup, 720, index)
      add(title(pose.split(/-0[45]-/).at(-1)), pose, 420, index)
      for (const n of [0,180,360,540,720,810,900,1000]) steps.push(start + n)
      add('Recovery', p.recovery)
    })
    add('Defeat', p.defeat)
    source(p.finish)
    source(p.crest)
    byId('note').textContent = [
      'Leave the lane before commitment. Shield Flare is a proposed follow-up.',
      'Watch the moths part. Follow the bright wing tips, then turn with the second gap.',
      'Step off the first line. Wait for the right branch to cool before doubling back.',
      'Check the spaces between the concentric rings and the three landing sites.',
    ][encounters.indexOf(item)]
  } else if (item.action) {
    add('Travel • Attack', item.action)
    add('Defeat', item.defeat)
  } else add('Event study', item.aura)
  steps = [...new Set(steps)].sort((a,b) => a-b)
  byId('time').max = duration - 1
  resetProbe()
}

function resetProbe() {
  const corner = current.poses ? Number(byId('corner').value) : 0
  world = corner === 0 ? center : [corner%2 ? 63 : 257, corner<3 ? 63 : 193]
  person = [world[0], world[1]+42]
}

function toggle(next) {
  playing = next
  byId('play').textContent = next ? 'Pause' : 'Play'
}
function seek(ms) {
  toggle(false)
  time = (ms + duration) % duration
}
function attackId() {
  const second = phases.find(p => p.attack === 1)
  return second && time >= second.start ? 1 : 0
}
function jump(index, ms) {
  const section = phases.find(p => p.attack === index)
  if (section) seek(section.start + ms)
}
byId('subject').value = '1'
byId('subject').onchange = () => { reset(); toggle(true) }
byId('start').onclick = () => { reset(); toggle(true) }
byId('corner').onchange = resetProbe
byId('time').oninput = e => seek(Number(e.target.value))
byId('play').onclick = () => toggle(!playing)
byId('next').onclick = () => seek(steps.find(n => n > Math.floor(time)) ?? 0)
byId('prev').onclick = () => seek(steps.findLast(n => n < Math.floor(time)) ?? steps.at(-1))
byId('first').onclick = () => jump(0, 0)
byId('second').onclick = () => jump(1, 0)
for (const button of byId('jump').children) button.onclick = () => jump(attackId(), parseInt(button.textContent))
byId('calm').checked = matchMedia('(prefers-reduced-motion: reduce)').matches

function moveProbe(e) {
  const box = canvas.getBoundingClientRect()
  person = [(e.clientX-box.left)*320/box.width, (e.clientY-box.top)*256/box.height]
}
canvas.onpointerdown = e => {
  pointer = e.pointerId
  canvas.setPointerCapture(pointer)
  moveProbe(e)
}
canvas.onpointermove = e => { if (pointer === e.pointerId || e.buttons === 1) moveProbe(e) }
canvas.onlostpointercapture = () => { pointer = null }
window.addEventListener('keydown', e => keys.add(e.key.toLowerCase()))
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', () => keys.clear())

// Path2D uses a top-left origin with clockwise positive angles. A round
// outside stroke expands each boundary by the hero radius for the probe.
function footprint(shape) {
  const p = new Path2D()
  const {center,near,far,startRad,endRad} = shape
  switch (shape.shape) {
    case 'rect':
      p.rect(shape.x, shape.y, shape.w, shape.h)
      break
    case 'circle':
      p.arc(...center, shape.radius, 0, tau)
      break
    case 'ring':
      p.arc(...center, shape.outer, 0, tau)
      p.moveTo(center[0]+shape.inner, center[1])
      p.arc(...center, shape.inner, 0, tau, true)
      break
    case 'sector':
      p.arc(...center, far, startRad, endRad)
      p.arc(...center, near, endRad, startRad, true)
      break
    case 'segment': {
      const {start:a, end:b, halfWidth:r} = shape
      const angle = Math.atan2(b[1]-a[1], b[0]-a[0])
      p.arc(...a,r,angle+tau/4,angle+3*tau/4)
      p.arc(...b,r,angle-tau/4,angle+tau/4)
      break
    }
  }
  p.closePath()
  return p
}
for (const item of encounters) for (const h of item.warnings) h.paths = h.shapes.map(footprint)

function pattern(stage, elapsed, angle, calm) {
  const h = current.warnings[stage.attack]
  const time = stage.name === 'Windup' ? elapsed : 720 + elapsed
  const active = time >= 720 && time < 900
  const safe = time >= 900
  const state = safe ? 'Recovery' : active ? 'Active' : 'Warning'
  const secondGap = current === encounters[1] && stage.attack === 1
  c.save()
  c.rotate(angle + (secondGap ? tau/8 : 0))
  c.translate(-96,-96)
  draw(h.key, calm ? (safe ? 900 : active ? 720 : 540) : time,96,96)
  let contact = false
  h.paths.forEach((path, i) => {
    c.lineJoin = 'round'
    c.lineWidth = radius * 2
    c.setLineDash([])
    const x = 3*person[0], y = 3*person[1]
    if (c.isPointInPath(path, x, y) || c.isPointInStroke(path, x, y)) contact = true
    if (!byId('outline').checked) return
    c.strokeStyle = safe ? '#86dbc0' : active ? '#fff4d9' : '#fbc454'
    c.fillStyle = active ? '#ff236a4d' : '#ff915219'
    if (safe) {
      c.setLineDash([2,5])
      if (current === encounters[2] && i === 2) c.globalAlpha = 0.35
    } else if (!active) c.setLineDash([5,3])
    c.lineWidth = active ? 2 : 1
    if (!safe) c.fill(path)
    c.stroke(path)
    c.globalAlpha = 1
  })
  c.restore()
  byId('readout').textContent = state + ' · ' + Math.floor(time) + ' ms'
  byId('contact').textContent = !byId('hero').checked ? '' : safe || !contact ? 'Clear' : active ? 'Contact' : 'In path'
}

function frame(now) {
  const dt = Math.min(0.08, (now - (previous ?? now)) / 1000)
  previous = now
  if (playing) time = (time + dt*1000*Number(byId('rate').value)) % duration
  const angle = Number(byId('direction').value) * tau / 360
  const calm = byId('calm').checked
  const stage = phases.findLast(p => p.start <= Math.floor(time))
  const elapsed = time - stage.start
  const local = elapsed/stage.total * length(stage.key)
  const dx = Number(keys.has('d')) - Number(keys.has('a'))
  const dy = Number(keys.has('s')) - Number(keys.has('w'))
  const step = dt*355/2.5/Math.max(1,Math.hypot(dx,dy))
  person[0] = clamp(person[0]+dx*step, radius, 320-radius)
  person[1] = clamp(person[1]+dy*step, radius, 256-radius)
  c.setTransform(3,0,0,3,0,0)
  c.imageSmoothingEnabled = false
  c.fillStyle = '#0e1529'
  c.fillRect(0,0,320,256)
  c.fillStyle = '#222d49'
  for (let x=0;x<320;x+=16) c.fillRect(x,0,0.35,256)
  for (let y=0;y<256;y+=16) c.fillRect(0,y,320,0.35)
  c.fillStyle = '#354362'
  for (let x=0;x<320;x+=32) for (let y=0;y<256;y+=32) c.fillRect(x-1,y-1,2,2)
  c.save()
  c.translate(...world)
  byId('readout').textContent = 'Pose ' + (1 + cell(stage.key, local))
  byId('contact').textContent = ''
  const defeat = stage.name === 'Defeat'
  if (current.poses) {
    if (stage.key === mobs[12].action) {
      c.rotate(angle)
      for (const side of [-1,1]) for (let i=0;i<5;i++) {
        const gap = calm ? 31 : 14+Math.min(1,elapsed/720)*17
        draw(stage.key, (elapsed+i*120)%480, side*(gap+i*16), 30-i*18, 0.9, side>0)
      }
    } else {
      if (stage.attack >= 0) pattern(stage, elapsed, angle, calm)
      const turn = angle + (current === encounters[2] && stage.attack === 0 ? -tau/4 : 0)
      const distance = stage.attack < 0 ? 30 : 84
      if (stage.key === current.poses.change && !calm) draw(current.poses.crest, local, Math.sin(turn)*distance, -Math.cos(turn)*distance, 1.1)
      draw(stage.key, local, Math.sin(turn)*distance, -Math.cos(turn)*distance, 0.98, Math.sin(turn)>0)
      if (defeat && elapsed>=240) {
        const finish = current.poses.finish
        const tail = (elapsed-240) / (stage.total-240) * length(finish)
        draw(finish, tail, Math.sin(turn)*distance, -Math.cos(turn)*distance)
      }
    }
    if (byId('hero').checked) {
      c.beginPath()
      c.arc(person[0]-world[0], person[1]-world[1], radius, 0, tau)
      c.fillStyle = '#68f4dd'
      c.fill()
      c.strokeStyle = '#fffbe8'
      c.lineWidth = 1
      c.stroke()
    }
  } else {
    if (current.aura) draw(current.key, 0, 0,0,2)
    draw(stage.key, local, 0,0,2)
    if (defeat && current === mobs[3]) draw('effects/strips/fx-55-spirit-antlers', elapsed,0,0,1.6)
  }
  c.restore()
  byId('pose').textContent = stage.name
  byId('time').value = Math.floor(time)
  byId('clock').textContent = Math.floor(time) + ' ms'
  byId('heading').textContent = byId('direction').value + '°'
  byId('first').setAttribute('aria-pressed', attackId() === 0)
  byId('second').setAttribute('aria-pressed', attackId() === 1)
  requestAnimationFrame(frame)
}
reset()
requestAnimationFrame(frame)
