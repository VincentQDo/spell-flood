// A silent motion study. Every visible pose comes from the same source PNGs as
// the game. Frame numbers drive all clocks so encoding speed cannot alter timing.
const film = document.createElement('canvas')
film.width = 1280
film.height = 720
const pen = film.getContext('2d', { alpha: false })
const actors = ['Orin', 'Briar', 'Valka', 'Yuzu', 'Raik']
const cast = items.filter((i) => i.section === 'Bosses')
const magic = items.filter((i) => i.section === 'Effects' && i.actor === 'Spell FX')
const streams = items.filter((i) => i.section === 'Particles')
const colors = ['#ffa170', '#95e5ff', '#99eda2', '#e1a1ff', '#ffd185', '#ff92b1']
const take = (item, dir = '') => item.tracks[dir]
const title = (word, x, y, size, color, align = 'left', display = false) => {
  pen.textAlign = align
  pen.fillStyle = color
  pen.font = size + 'px ' + (display ? 'Jersey' : 'Grotesk')
  pen.fillText(word, x, y)
}
const reelImages = new Map()
const actorsIn = (section, actor) => items.filter((i) => i.section === section && i.actor === actor)
const heroTracks = actors.map((actor) => {
  const hero = actorsIn('Heroes', actor)
  const hit = actorsIn('Weapons', actor)[0]
  const [dash, aura] = actorsIn('Signatures', actor)
  return [
    hero[2].tracks.E,
    hero[3].tracks.E,
    hit.tracks.E,
    hero[5].tracks.SE,
    hero[7].tracks.S,
    take(dash),
    take(aura),
  ]
})
const bossTracks = [0, 3, 1, 2].map((n) => {
  const rows = cast.slice(n * 8, n * 8 + 8)
  return [0, 2, 3, 6, 5, 7]
    .map((i) => take(rows[i]))
    .concat(take(actorsIn('Signatures', rows[0].actor)[0]))
})
const effects = [0, 1, 2, 5, 6, 7, 8, 10, 13, 19, 28, 30, 35, 36, 38, 41].map((i) => magic[i])
const embers = streams.filter((_, i) => i % 3 === 0)
async function setupReel() {
  await Promise.all([document.fonts.load('24px Grotesk'), document.fonts.load('72px Jersey')])
  for (const track of [
    ...heroTracks.flat(),
    ...bossTracks.flat(),
    ...[...effects, ...embers].map((i) => take(i)),
  ]) {
    const img = art(track)
    reelImages.set(track, img)
  }
  await Promise.all([...reelImages.values()].map((img) => img.decode()))
  return 4 * 270
}
function pose(t, q, x, y, zoom) {
  const i = frameAt(t, Math.max(0, Math.min(0.9999, q)))
  const { w, h } = t
  pen.imageSmoothingEnabled = false
  pen.drawImage(
    reelImages.get(t),
    i * w,
    0,
    w,
    h,
    Math.round(x - (w * zoom) / 2),
    Math.round(y - (h * zoom) / 2),
    w * zoom,
    h * zoom,
  )
}
function card(x, y, w, h, color) {
  pen.fillStyle = '#121629'
  pen.fillRect(x, y, w, h)
  const g = pen.createRadialGradient(x + w / 2, y + h / 2, 1, x + w / 2, y + h / 2, w * 0.61)
  g.addColorStop(0, color + '28')
  g.addColorStop(1, color + '00')
  pen.fillStyle = g
  pen.fillRect(x, y, w, h)
  pen.fillStyle = color
  pen.fillRect(x, y, w, 3)
}
function drawReel(frame) {
  const part = Math.floor(frame / 270)
  const t = (frame % 270) / 60
  const textColor = '#fff5dc'
  const accent = ['#95eae0', '#ffaf77', '#bfadff', '#ffd281'][part]
  pen.fillStyle = '#090c1a'
  pen.fillRect(0, 0, 1280, 720)
  title('S P E L L   F L O O D      /      A F T E R G L O W', 40, 52, 17, accent)
  title(
    ['Five spellcasters', 'The crown and the blade', 'Beyond the veil', 'Anatomy of impact'][part],
    38,
    114,
    70,
    textColor,
    'left',
    true,
  )
  title(
    ['Heroes', 'Campaign bosses', 'Rehearsal bosses', 'Spells & particles'][part],
    1240,
    60,
    24,
    accent,
    'right',
  )
  title('0' + (part + 1) + '    /    04', 1240, 102, 21, '#acb0c8', 'right')
  if (part === 0) {
    for (let i = 0; i < 5; i++) {
      const x = 160 + i * 240
      const [run, dash, attack, skill, victory, wake, ring] = heroTracks[i]
      const color = items.find((it) => it.actor === actors[i]).color
      card(x - 117, 150, 234, 452, color)
      pen.save()
      pen.beginPath()
      pen.rect(x - 117, 154, 234, 448)
      pen.clip()
      pen.fillStyle = '#090b1760'
      pen.beginPath()
      pen.ellipse(x, 430, 64, 11, 0, 0, Math.PI * 2)
      pen.fill()
      const age = t - i * 0.065
      if (age < 1) pose(run, ((age + 2) % 0.8) / 0.8, x - 22, 365, 2.4)
      else if (age < 1.5) {
        const q = (age - 1) * 2
        pose(wake, q, x - 38, 391, 1.65)
        pose(dash, q, x - 22 + 43 * Math.sin(q * Math.PI * 0.82), 365, 2.4)
      } else if (age < 2.4) pose(attack, (age - 1.5) / 0.9, x, 365, 2.4)
      else if (age < 3.6) {
        const q = (age - 2.4) / 1.2
        pose(ring, q, x, 371, 2.5)
        pose(skill, q, x, 365, 2.4)
      } else pose(victory, (age - 3.6) / 0.82, x, 365, 2.4)
      pen.restore()
      title(actors[i], x, 544, 46, color, 'center', true)
      title(actorsIn('Heroes', actors[i])[5].name, x, 573, 19, textColor, 'center')
    }
  } else if (part < 3) {
    for (let i = 0; i < 2; i++) {
      const b = (part - 1) * 2 + i
      const ts = bossTracks[b]
      const x = 338 + i * 604
      const item = cast.find((it) => it.tracks[''] === ts[2])
      card(x - 298, 150, 596, 452, item.color)
      const n = Math.floor(t / 0.75)
      const q = t / 0.75 - n
      if (n === 4) pose(ts[6], q, x, 352, 3)
      pose(ts[n], q, x, 352, 3)
      title(item.actor, x, 555, 42, item.color, 'center', true)
      title(
        ['Arrival', 'Windup', item.name, 'Recovery', 'Phase change', 'Defeat'][n],
        x,
        585,
        20,
        textColor,
        'center',
      )
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const j = i + (t >= 2.25 ? 8 : 0)
      const x = 188 + (i % 4) * 302,
        y = i < 4 ? 264 : 493
      const item = effects[j]
      card(x - 148, y - 114, 296, 222, colors[j % 6])
      const q = (t % 2.25) / 2.25
      pose(take(item), q, x, y - 11, 1.5)
      title(item.name, x, y + 90, 20, textColor, 'center')
    }
  }
  for (let i = 0; i < 16; i++) pose(take(embers[i]), (t * 1.1 + i * 0.085) % 1, 65 + i * 76, 642, 2)
  pen.fillStyle = '#282640'
  pen.fillRect(40, 688, 1200, 4)
  pen.fillStyle = accent
  pen.fillRect(40, 688, (1200 * t) / 4.5, 4)
  return film
}
