const $ = (id) => document.getElementById(id)
const pressed = (button, value) => button.setAttribute('aria-pressed', String(value))
function button(parent, text, handle) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = handle
  $(parent).append(b)
  return b
}
const makeCanvas = (n) => {
  const el = document.createElement('canvas')
  el.width = el.height = n
  return el
}
const ctx = $('screen').getContext('2d')
const totalFrames = items
  .flatMap((i) => Object.values(i.tracks))
  .reduce((n, t) => n + t.ms.length, 0)
for (const [label, value] of [
  ['Frames', totalFrames],
  ['Sheets', items.length],
  ['Paintings', plates.length],
]) {
  const box = document.createElement('span')
  box.innerHTML = '<b>' + value.toLocaleString('en-US') + '</b>' + label
  $('stats').append(box)
}
let section,
  selected,
  track,
  facing = 'SE',
  elapsed = 0,
  frame = 0,
  last = -1
let mat = 0,
  ghost = false,
  compare = false,
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
let time = performance.now(),
  thumbs = 0
const visible = new Set()
const observer = new IntersectionObserver(
  (changes) => {
    for (const { target, isIntersecting } of changes) {
      if (isIntersecting) visible.add(target)
      else visible.delete(target)
    }
  },
  { root: $('library') },
)
const tabs = ['Heroes', 'Bosses', 'Weapons', 'Signatures', 'Effects', 'Particles', 'Concepts']
for (const tab of tabs) button('nav', tab, () => collection(tab))
for (const [label, file] of plates) {
  const figure = document.createElement('figure')
  const cap = document.createElement('figcaption')
  const title = document.createElement('h3')
  title.textContent = label
  const link = document.createElement('a')
  link.download = file.split('/').pop()
  link.href = pathFor(file)
  link.textContent = 'Save PNG ↓'
  const image = new Image()
  image.loading = 'lazy'
  image.alt = label
  image.src = link.href
  cap.append(title, link)
  figure.append(cap, image)
  $('concepts').append(figure)
}

function collection(tab, next) {
  section = tab
  for (const b of $('nav').children) pressed(b, b.textContent === tab)
  $('desk').hidden = tab === 'Concepts'
  $('concepts').hidden = !$('desk').hidden
  $('help').textContent =
    tab === 'Concepts'
      ? 'Concept artwork for color, silhouette and motion.'
      : 'Space to play or pause   ·   ← → to step   ·   C to compare'
  if ($('desk').hidden) return
  $('search').value = ''
  const choices = items.filter((i) => i.section === section)
  const actors = [...new Set(choices.map((i) => i.actor))]
  $('filter').replaceChildren(new Option('All', ''), ...actors.map((a) => new Option(a, a)))
  $('filter').hidden = actors.length === 1
  populate()
  choose(
    next ?? choices.find((i) => i.name === 'Sundering arc' || i.name === 'Starfall') ?? choices[0],
  )
}
function populate() {
  observer.disconnect()
  visible.clear()
  const list = $('library')
  list.replaceChildren()
  list.scrollTop = 0
  const needle = $('search').value.trim().toLowerCase()
  for (const item of items) {
    if (item.section !== section || ($('filter').value && item.actor !== $('filter').value))
      continue
    if (!(item.actor + ' ' + item.name + ' ' + item.note).toLowerCase().includes(needle)) continue
    const t = item.tracks.SE ?? item.tracks['']
    const b = button('library', '', () => choose(item))
    b.dataset.key = item.id
    const tile = makeCanvas(144)
    tile.track = t
    observer.observe(tile)
    const info = document.createElement('div')
    info.textContent = item.name
    const desc = document.createElement('small')
    desc.textContent = item.actor + '  ·  ' + t.ms.length + ' frames'
    info.append(desc)
    b.append(tile, info)
    pressed(b, item === selected)
  }
  if (!list.children.length) list.textContent = 'No matches in ' + section.toLowerCase() + '.'
}
$('search').oninput = $('filter').onchange = populate

function choose(item) {
  selected = item
  document.documentElement.style.setProperty('--accent', item.color)
  for (const b of $('library').children) {
    const active = b.dataset.key === item.id
    pressed(b, active)
    if (
      active &&
      b.offsetTop + b.clientHeight >
        $('library').offsetTop + $('library').clientHeight + $('library').scrollTop
    )
      $('library').scrollTop = b.offsetTop - $('library').offsetTop
  }
  $('title').textContent = item.name
  $('note').textContent = item.note
  $('status').textContent =
    item.use === 'game' ? 'In game' : item.use === 'rehearsal' ? 'Rehearsal' : 'Study'
  $('direction').replaceChildren()
  if (item.tracks.SE)
    for (const d of ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
      button('direction', d, () => loadTrack(d))
  loadTrack(facing, true)
}
async function loadTrack(dir, reset = false) {
  facing = dir
  const t = (track = selected.tracks[dir] ?? selected.tracks[''])
  if (reset) {
    frame = playing ? 0 : t.preview
    elapsed = t.ms.slice(0, frame).reduce((a, b) => a + b, 0)
  }
  for (const b of $('direction').children) pressed(b, b.textContent === dir)
  $('slider').max = t.ms.length - 1
  $('compare').disabled = !t.old
  $('actor').textContent = selected.actor + '  /  ' + Math.round(duration(t)) + ' ms'
  $('strip').href = pathFor(t.key + '.png')
  $('strip').download = t.key.replaceAll('/', '-') + '.png'
  $('film').replaceChildren()
  last = -1
  $('legend').hidden = !(compare && t.old)
  $('legend').style.bottom = selected.tracks.SE ? '18%' : '6%'
  await art(t).decode()
  if (t !== track) return
  for (let i = 0; i < t.ms.length; i++) {
    const tile = makeCanvas(144)
    const b = button('film', pad(i + 1), () => step(i))
    b.prepend(tile)
    pressed(b, i === frame)
    b.title = Math.round(t.ms.slice(0, i).reduce((a, b) => a + b, 0)) + ' ms'
    sprite(tile.getContext('2d'), t, i, 72, 72, 144 / Math.max(t.w, t.h))
  }
  $('film').scrollLeft = 0
}
function play(value) {
  playing = value
  $('play').textContent = value ? 'Pause' : 'Play'
  $('play').setAttribute('aria-label', $('play').textContent)
}
function step(n) {
  play(false)
  frame = (n + track.ms.length) % track.ms.length
  elapsed = track.ms.slice(0, frame).reduce((a, b) => a + b, 0)
  const b = $('film').children[frame],
    strip = $('film')
  if (b)
    strip.scrollLeft = b.offsetLeft - strip.offsetLeft - (strip.clientWidth - b.clientWidth) / 2
}
$('play').onclick = () => play(!playing)
$('next').onclick = () => step(frame + 1)
$('prev').onclick = () => step(frame - 1)
$('ghost').onclick = () => pressed($('ghost'), (ghost = !ghost))
$('compare').onclick = () => {
  pressed($('compare'), (compare = !compare))
  $('legend').hidden = !(compare && track.old)
}
$('mat').onclick = () => (mat = (mat + 1) % 3)
$('slider').oninput = (e) => step(+e.target.value)
$('sheet').onclick = async () => {
  const i = items.indexOf(selected)
  const link = document.createElement('a')
  link.download = items[i].id + '.png'
  try {
    const page = await makeSheet(i)
    const blob = await new Promise((done) => page.toBlob(done))
    link.href = URL.createObjectURL(blob)
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  } catch {
    // file:// origins can taint canvas in some browsers. Use the pre-baked plate.
    link.href = 'boards/' + link.download
  }
  link.click()
}
document.addEventListener('keydown', (e) => {
  if ($('desk').hidden || e.ctrlKey || e.metaKey || /SELECT|INPUT/.test(e.target.tagName)) return
  if (e.key === 'ArrowLeft') step(frame - 1)
  else if (e.key === 'ArrowRight') step(frame + 1)
  else if (e.key === ' ') play(!playing)
  else if (e.key.toLowerCase() === 'c') $('compare').click()
  else return
  e.preventDefault()
})

function display(x, old, pair) {
  const t = old ? track.old : track
  const scale = Math.floor((pair ? 432 : 458) / Math.max(t.w, t.h))
  const y = selected.tracks.SE ? 238 : 268
  const i = old ? frameAt(t, (elapsed + 1e-5) / duration(track)) : frame
  if (ghost) {
    ctx.globalAlpha = 0.21
    if (i > 0) sprite(ctx, track, i - 1, x, y, scale, old)
    if (i < t.ms.length - 1) sprite(ctx, track, i + 1, x, y, scale, old)
    ctx.globalAlpha = 1
  }
  sprite(ctx, track, i, x, y, scale, old)
}
function draw(now) {
  requestAnimationFrame(draw)
  const dt = Math.min(now - time, 100)
  time = now
  if ($('desk').hidden || document.hidden || !track) return
  if (playing) {
    elapsed = (elapsed + dt * Number($('speed').value)) % duration(track)
    frame = frameAt(track, elapsed / duration(track))
  }
  if (frame !== last) {
    $('counter').textContent = pad(frame + 1) + ' / ' + track.ms.length
    $('slider').value = frame
    const film = $('film').children
    if (film[last]) pressed(film[last], false)
    if (film[frame]) pressed(film[frame], true)
    last = frame
  }
  const color = selected.color
  const gradient = ctx.createRadialGradient(480, 260, 0, 480, 260, 500)
  gradient.addColorStop(0, mat === 0 ? color + '2f' : mat === 1 ? '#fffced' : '#414353')
  gradient.addColorStop(1, mat === 0 ? '#101223' : mat === 1 ? '#bcbdd0' : '#232430')
  ctx.fillStyle = '#0d1022'
  ctx.fillRect(0, 0, 960, 536)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 960, 536)
  ctx.fillStyle = mat === 1 ? '#171c2a27' : color + '32'
  for (let x = 16; x < 960; x += 32) for (let y = 12; y < 536; y += 32) ctx.fillRect(x, y, 2, 2)
  if (compare && track.old) {
    ctx.fillRect(480, 66, 1, 376)
    display(240, true, true)
    display(720, false, true)
  } else display(480, false, false)
  if (now - thumbs < 66) return
  thumbs = now
  for (const tile of visible) {
    const t = tile.track
    const c = tile.getContext('2d')
    c.clearRect(0, 0, 144, 144)
    const pose = playing ? frameAt(t, (now / Math.max(duration(t), 750)) % 1) : t.preview
    sprite(c, t, pose, 72, 72, 144 / Math.max(t.w, t.h))
  }
}
const initial = items.find((item) => item.id === location.hash.slice(1))
if (!location.search.includes('export')) {
  collection(initial?.section ?? 'Bosses', initial)
  play(playing)
  requestAnimationFrame(draw)
}
