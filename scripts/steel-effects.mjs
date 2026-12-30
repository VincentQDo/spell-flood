// Run with node scripts/steel-effects.mjs. Render the game painters directly
// without starting a server, writing dist, or reaching out to any CDN.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { join } from 'node:path'

const directory = 'art/steel/effects'
mkdirSync(directory, { recursive: true })
const executablePath = process.env.CHROMIUM ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.route('**/*', async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1)
    if (!file) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Study</title>' })
    const path = /^(art|src|node_modules)\//.test(file) ? file : 'public/' + file
    if (!existsSync(path)) throw Error('Missing ' + path)
    await route.fulfill({ path })
  })
  await page.exposeFunction('savePlate', (name, png) => {
    writeFileSync(join(directory, name + '.png'), Buffer.from(png.split(',')[1], 'base64'))
  })
  await page.goto('http://spell-flood.test/')
  console.log(await page.evaluate(render))
} finally {
  await browser.close()
}

async function render() {
  const { WEAPONS } = await import('/src/weapons.js')
  const { maxRanks, maxMelee, modRanks } = await import('/src/modifiers.js')
  const { drawSorcery } = await import('/src/sorcery.js')
  const { telegraph } = await import('/src/arrivalArt.js')
  const { paintSkill } = await import('/src/heroArt.js')
  const { composeWake, drawShot, HorizonArt, horizonBolt } = await import('/src/spellArt.js')
  const { WeaponFx } = await import('/src/weaponFx.js')
  const { meleeShape, isMelee } = await import('/src/melee.js')
  const { createSpellCache } = await import('/src/spellFusion.js')
  const { BattleFeedback, paintLaunch, paintContact } = await import('/src/combatFeel.js')
  const { getArt, clipMeta } = await import('/src/moonwell.js')
  const { effectKeys } = await import('/src/combatFx.js')
  const { equippedFrame } = await import('/src/heroFrames.js')
  const { GLPaint } = await import('/src/glPaint.js')
  const { createSpellDemo } = await import('/src/spellPreview.js')
  const spells = createSpellCache()
  const weapons = Object.values(WEAPONS)
  const ranged = weapons.filter(w => !isMelee(w.id))
  const melee = weapons.filter(w => isMelee(w.id))
  const cream = '#fff6d8', dim = '#adb6d6', mint = '#82f5de'
  const slots = new Map()
  const frame = (w, mods = {}, awakened = false) =>
    spells.resolve({ hero: w.hero, weapon: w.id, mods, awakened })
  const picture = async (file) => {
    const img = new Image()
    img.src = file
    await img.decode()
    return img
  }
  for (const [name, font] of [['Pixel', 'jersey-10'], ['Sans', 'space-grotesk']]) {
    const url = '/node_modules/@fontsource/' + font + '/files/' + font + '-latin-400-normal.woff2'
    document.fonts.add(await new FontFace(name, 'url(' + url + ')').load())
  }
  for (const w of ranged) {
    for (const s of [frame(w), frame(w, {}, true), frame(w, maxRanks, true)]) {
      const original = await picture('/art/moonwell/atlas/' + s.wakeKey + '.png')
      slots.set(s.key, composeWake(original, s.sheet, s))
    }
  }
  for (let i = 0; !getArt(effectKeys.hit) || !getArt(effectKeys.lightning); i++) {
    if (i > 500) throw Error('The impact atlas did not decode')
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  const ground = await picture('/arena/zone1.png')
  const bat = await picture('/sprites/bat.png')
  const brute = await picture('/sprites/brute.png')
  const make = (width, height) => Object.assign(document.createElement('canvas'), { width, height })
  let c, plates = 0
  function rect(x, y, width, height, color) {
    c.fillStyle = color
    c.fillRect(x, y, width, height)
  }
  function label(x, y, text, size = 19, color = dim, font = 'Sans') {
    c.font = size + 'px ' + font
    c.fillStyle = color
    c.fillText(text, x, y)
  }
  function plate(title, deck, color = mint, width = 1392, height = 914) {
    c = make(width, height).getContext('2d')
    c.imageSmoothingEnabled = false
    rect(0, 0, width, height, '#0d1024')
    rect(40, 32, 8, 68, color)
    label(66, 72, title, 58, cream, 'Pixel')
    label(67, 100, deck, 19, dim)
    label(width - 287, 65, 'SPELL FLOOD', 36, color, 'Pixel')
    label(width - 286, 92, 'COMBAT STUDIES    /    2.7', 17)
  }
  async function save(name) {
    await window.savePlate(name, c.canvas.toDataURL())
    plates++
  }
  function cell(x, y, w, h, index, caption = '') {
    rect(x, y, w, h, index % 2 ? '#151934' : '#1d2241')
    if (caption) label(x + 13, y + h - 12, caption, 17)
  }
  function at(x, y, scale, paint) {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    paint(c)
    c.restore()
  }
  function portrait(w, x, y, scale, face = 0, beat = 1) {
    const meta = clipMeta('loadouts/' + w.id + '/' + ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][face])
    const tile = equippedFrame(w.hero, w.id, 'Technique', face, meta.releaseFrame, meta, beat)
    c.drawImage(tile.image, x + tile.dx * scale, y + tile.dy * scale, tile.w * scale, tile.h * scale)
  }
  function flight(ctx, s, i, calm = false, trim = 0, radius = 6) {
    const bolt = { kind: 'bolt', id: i, craft: { phase: 'out' }, x: 0, y: 0, vx: 1, vy: 0, r: radius }
    drawShot(ctx, bolt, null, 0, calm, null, s, slots.get(s.key), trim)
  }
  function flash(w, t, landing, calm = false) {
    const fb = new BattleFeedback()
    const origin = { x: 0, y: 0 }
    fb.cast({ ...origin, angle: 0, facing: 0, primary: w.id })
    fb.hit({ ...origin, vx: 1, damage: w.power, weapon: w.id }, null, origin)
    fb.advance(0, origin, calm)
    fb.launch.age = t * fb.launch.life
    fb.contact.age = t * fb.contact.life
    if (landing) paintContact(c, fb.contact, calm)
    else paintLaunch(c, fb.launch, calm, 1)
  }
  function header(y, number, message, w) {
    label(40, y, number, 19, w.color)
    label(78, y, message, 19, cream)
  }
  for (const w of ranged) {
    plate(w.name, 'Release   /   Signature wake   /   Awakened at full ranks   /   Impact', w.color)
    portrait(w, 965, 97, 2)
    header(147, '01', 'Release     •     130 ms', w)
    header(317, '02', 'Flight     •     All eight phases of the assembled wake', w)
    header(629, '03', 'Full ranks     •     Prismatic Chaos', w)
    header(777, '04', 'Impact     •     180 ms', w)
    for (let i = 0; i < 4; i++) {
      const x = 40 + i * 328
      const t = i * 0.28
      for (const impact of [false, true]) {
        const y = impact ? 787 : 158
        cell(x, y, 322, 114, i, Math.round(t * (impact ? 180 : 130)) + ' ms')
        at(x + (impact ? 169 : 113), y + 57, 1.32, () => flash(w, t, impact))
      }
      cell(x, 642, 322, 95, i)
      at(x + 231, 689, 2, (ctx) => flight(ctx, frame(w, maxRanks, true), i))
    }
    for (let i = 0; i < 8; i++) {
      const x = 40 + i % 4 * 328
      const y = 328 + Math.floor(i / 4) * 131
      cell(x, y, 322, 126, i + Math.floor(i / 4), String(i + 1).padStart(2, '0'))
      at(x + 247, y + 63, 2.38, (ctx) => flight(ctx, frame(w), i))
    }
    await save(w.id)
  }

  const elements = ['ember', 'frost', 'chain', 'toxin']
  plate('The elemental spectrum', 'Four ingredients, sixteen recipes, nine moving silhouettes.', mint, 1560, 1600)
  for (const [j, w] of ranged.entries()) label(258 + j * 143, 150, w.name, 17, w.color)
  for (let mask = 0; mask < 16; mask++) {
    const y = 167 + mask * 88
    const ranks = Object.fromEntries(elements.map((id, i) => [id, (mask >> i) & 1]))
    cell(40, y, 1480, 84, mask)
    label(53, y + 49, frame(ranged[0], ranks).name || 'Signature', 21, cream)
    for (const [j, w] of ranged.entries()) {
      const style = frame(w, ranks)
      c.drawImage(style.sheet, 0, 0, 32, 32, 273 + j * 143, y + 2, 80, 80)
    }
  }
  await save('elements')

  // Sample each strike in the same world units as the campaign. The dashed
  // guide records geometry once and never appears during play.
  function event(w, beat = 1, mods = {}, angle = 0, awakened = false, returning = false) {
    const run = { mods: modRanks(mods, w.hero), spellReach: 1.7, awakened }
    return {
      ...meleeShape(run, w.id, beat), x: 0, y: 0, angle, weapon: w.id, color: w.color, beat,
      targets: 1, returning, style: frame(w, mods, awakened),
    }
  }
  function strike(ctx, e, t = 0.12, calm = false, dense = false) {
    const fx = new WeaponFx()
    fx.strike(e, e.style)
    fx.advance(t * fx.live[0].life)
    fx.draw(ctx, null, calm, dense)
    return fx.live[0].life
  }
  function trace(e) {
    c.save()
    c.beginPath()
    if (e.shape === 'line') c.rect(0, -e.width, e.r, 2 * e.width)
    if (e.shape === 'ring') c.arc(0, 0, e.r, 0, Math.PI * 2)
    if (e.shape === 'disk') c.arc(e.r - e.width, 0, e.width, 0, Math.PI * 2)
    if (e.shape === 'arc') {
      c.moveTo(0, 0)
      c.arc(0, 0, e.r, -e.span / 2, e.span / 2)
      c.closePath()
    }
    c.strokeStyle = mint
    c.lineWidth = 3
    c.setLineDash([8, 6])
    c.stroke()
    c.restore()
  }
  function crowd(x, y, width, height, n, daylight) {
    c.save()
    c.beginPath()
    c.rect(x, y, width, height)
    c.clip()
    c.drawImage(ground, x, y, width, height)
    rect(x, y, width, height, daylight ? '#ffecb545' : '#080e29ab')
    for (let i = 0; i < n; i++) {
      const b = i % 3 === 2
      const size = b ? 48 : 40
      const posX = x + (i * 163 + i * i * 11 + 18) % width - 18
      const posY = y + (i * 97 + i * i * 7 + 7) % height - 18
      c.drawImage(b ? brute : bat, i % 8 * size, 0, size, size, posX, posY, size, size)
    }
    c.restore()
  }
  for (const w of melee) {
    const heavy = w.id === 'maul' || w.id === 'glaive' ? 2 : 3
    const normal = event(w)
    const hit = event(w, heavy, {}, 0, true)
    const scale = 80 / hit.r
    plate(w.name, 'Base   /   Awakened beat ' + heavy + '   /   Reverse strike   /   Dense, full ranks', w.color, 1392, 1180)
    portrait(w, 965, 97, 2, 0, heavy)
    header(146, '01', 'Base footprint      •      Teal dashes mark the hit test', w)
    header(430, '02', 'Awakened      •      Contact to recovery, in reading order', w)
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 438
      cell(x, 159, 430, 231, i, ['Geometry', 'Reduced motion', 'Fast'][i])
      at(x + (normal.shape === 'ring' ? 215 : 150), 266, 91 / normal.r, () => {
        strike(c, normal, 0.16, i === 1, i === 2)
        if (!i) trace(normal)
        rect(-6, -6, 12, 12, mint)
      })
    }
    for (let i = 0; i < 12; i++) {
      const x = 40 + i % 6 * 219
      const y = 444 + Math.floor(i / 6) * 222
      const t = i / 12
      const cx = x + (hit.shape === 'ring' || hit.rear ? 107 : 75)
      cell(x, y, 213, 216, i + Math.floor(i / 6))
      let life
      at(cx, y + 99, scale, () => { life = strike(c, hit, t) })
      label(x + 12, y + 205, String(i + 1).padStart(2, '0'), 15, w.color)
      label(x + 130, y + 205, Math.round(t * life * 1000) + ' ms', 15)
    }
    header(924, '03', 'Fork + Recall     /     Frostfire     /     Prismatic Chaos     /     Full ranks in Fast', w)
    for (let i = 0; i < 4; i++) {
      const x = 40 + i * 328
      cell(x, 937, 322, 220, i)
      if (i >= 2) crowd(x, 937, 322, 220, i === 2 ? 10 : 38, i === 2)
      const mods = [{ fork: 1, recall: 1 }, { frost: 1, ember: 1 }, { ...maxRanks, fork: 2 }, maxMelee][i]
      const e = event(w, heavy, mods, [Math.PI, -Math.PI / 2, -Math.PI / 4, Math.PI / 4][i], true, !i)
      at(x + 161, 1047, 91 / e.r, () => strike(c, e, 0.13, false, i === 3))
      portrait(w, x + 161, 1067, 1.1, [4, 6, 7, 1][i], heavy)
    }
    await save(w.id)
  }

  // Compare actual GPU commands against Canvas without reading the browser UI.
  const tile = make(218, 160)
  const gl = tile.getContext('webgl2', { preserveDrawingBuffer: true })
  if (!gl) throw Error('The renderer comparison requires WebGL 2')
  const g = new GLPaint(gl)
  const pixels = new Uint8Array(tile.width * tile.height * 4)
  let glFrames = 0, maxInstances = 0
  function renderPair(x, y, scale, offset, paint) {
    at(x + offset, y + 80, scale, paint)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    g.begin()
    g.setTransform(scale, 0, 0, scale, offset, 80)
    paint(g)
    g.flush()
    gl.readPixels(0, 0, tile.width, tile.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    if (!pixels.some(Boolean) || gl.getError() || g.depth) throw Error('Invalid WebGL frame')
    maxInstances = Math.max(maxInstances, g.instances)
    glFrames++
    c.drawImage(tile, x + 220, y)
  }
  plate('Cut, crush, thrust', 'First contact, sweep, recovery and silhouette in Canvas and WebGL 2.', mint, 1392, 1290)
  for (const [i, w] of melee.entries()) {
    const y = 152 + i * 188
    label(40, y - 3, w.name, 21, w.color)
    for (let j = 0; j < 3; j++) {
      const x = 40 + j * 438
      const t = [0, 0.44, 0.76][j]
      const e = event(w, 1)
      cell(x, y + 3, 432, 157, i + j)
      if (!i) label(x + 166, y - 3, '2D     /     GL', 16)
      renderPair(x, y, 67 / e.r, e.shape === 'ring' ? 109 : 70, (ctx) => strike(ctx, e, t))
    }
  }
  await save('melee-pair')

  plate('Wake comparisons', 'Left to right     /     Signature, awakened and reduced motion      /      Canvas then WebGL 2', mint, 1392, 1830)
  for (const [i, w] of ranged.entries()) {
    const y = 152 + i * 187
    label(40, y - 4, w.name, 21, w.color)
    for (let j = 0; j < 3; j++) {
      const x = 40 + j * 438
      const s = j === 1 ? frame(w, maxRanks, true) : frame(w)
      cell(x, y + 3, 432, 157, i + j)
      renderPair(x, y, 1.58, j === 2 ? 117 : 167, (ctx) => flight(ctx, s, 2, j === 2))
    }
  }
  await save('ranged-pair')
  plate('The grayscale test', 'Two zoom levels per column. Each group compares base, full ranks, Fast and reduced motion.', mint, 1392, 1210)
  for (const [j, title] of ['Base', 'Awakened', 'Fast', 'Reduced'].entries()) {
    label(246 + j * 278, 146, title, 20, cream)
  }
  for (const [i, w] of ranged.entries()) {
    const y = 165 + i * 114
    label(40, y + 59, w.name, 20, w.color)
    c.filter = 'grayscale(1)'
    for (let j = 0; j < 4; j++) {
      const x = 218 + j * 278
      crowd(x, y, 272, 110, j === 2 ? 12 : 0, i % 2 === 0)
      const s = j === 0 ? frame(w) : frame(w, maxRanks, true)
      at(x + 81, y + 56, 0.375, ctx => flight(ctx, s, 2, j === 3, j === 2 ? 46 : 0, 14))
      at(x + 225, y + 56, 0.75, ctx => flight(ctx, s, 2, j === 3, j === 2 ? 46 : 0, 14))
    }
    c.filter = 'none'
  }
  await save('grayscale')

  const bolts = await picture('/bolts.png')
  const king = await picture('/sprites/king.png')
  const faces = ['East', 'South-east', 'South', 'South-west', 'West', 'North-west', 'North', 'North-east']
  function warning(x, y, w, h) {
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    telegraph(c, {
      kind: 'charge', source: 'knight', x, y: y + h * 0.33, tx: x + w, ty: y + h * 0.72,
      r: 12, progress: 0.57,
    }, 0.69)
    telegraph(c, {
      kind: 'circle', source: 'king', x: x + w * 0.75, y: y + h * 0.38,
      r: 36, progress: 0.84,
    }, 0.74)
    c.restore()
  }
  plate('Eight directions', 'Base strikes on the first beat. The held weapon turns with the attack.', mint, 1664, 1450)
  for (const [i, w] of melee.entries()) {
    const y = 164 + i * 214
    label(40, y - 7, w.name, 21, w.color)
    for (let j = 0; j < 8; j++) {
      const x = 40 + j * 198
      const e = event(w, 1, {}, j * Math.PI / 4)
      cell(x, y, 194, 178, i + j, faces[j])
      at(x + 97, y + 77, 67 / e.r, () => strike(c, e))
      portrait(w, x + 97, y + 91, 1.12, j)
    }
  }
  await save('directions')

  plate('Pressure and timing', 'Four attack states for each weapon, then the same weapon under a charge warning.', mint, 1440, 1510)
  for (const [i, w] of melee.entries()) {
    const y = 163 + i * 225
    const beat = w.id === 'maul' || w.id === 'glaive' ? 2 : 3
    label(40, y - 9, w.name, 21, w.color)
    for (let j = 0; j < 5; j++) {
      const x = 40 + j * 272
      const e = event(w, j < 2 ? j + 1 : beat, j === 4 ? { fork: 1, recall: 1 } : {}, 0, j >= 2)
      const tags = ['First beat', 'Second beat', 'Awakened', w.hero === 'tempest' ? 'Dash follow-up' : 'Counterstrike', 'Ash King']
      cell(x, y, 267, 189, i + j, tags[j])
      const center = e.shape === 'ring' || e.rear ? x + 132 : x + 101
      if (j === 4) {
        crowd(x, y, 267, 150, 18, false)
        c.drawImage(king, 0, 0, king.height, king.height, x + 161, y + 30, 90, 90)
      }
      at(center, y + 81, 71 / e.r, () => strike(c, { ...e, dash: j === 3 && w.hero === 'tempest', counter: j === 3 && w.hero === 'knightess' }, 0.13, false, j === 4))
      if (w.id === 'needle' && j >= 2) {
        drawSorcery(c, { kind: 'arc', age: 0.04, life: 0.28, seed: 0, x: center + 65, y: y + 81,
          tx: center + 123, ty: y + 23, color: w.color }, false)
      }
      if (j === 4) warning(x, y, 267, 150)
      portrait(w, center, y + 99, 1.43, 0, e.beat)
    }
  }
  await save('pressure')

  // Accent studies intentionally isolate one simulation event at a time.
  const setups = [
    ['Fork + Blast', 'maul', { fork: 1, recall: 1, blast: 1 }, 1],
    ['Recall', 'maul', { fork: 1, recall: 1, blast: 1 }, 11],
    ['Mirrored Echo', 'glaive', { fork: 1, mirror: 1, echo: 1 }, 19],
    ['Twelve thrusts', 'needle', { fork: 10 }, 1],
    ['Celestial Rain', 'tonfa', { crit: 10, celestial: 1 }, 22],
    ['Shard bloom', 'needle', { fragmentation: 3 }, 5],
    ['Blast', 'bulwark', { blast: 1 }, 1],
    ['Singularity', 'bulwark', { singularity: 1 }, 1],
    ['Phantom Trail', 'glaive', { phantom: 1 }, 1],
    ['Event Horizon', 'drum', { recall: 1, horizon: 1, fork: 10 }, 14],
  ]
  plate('Layering a strike', 'Compound attacks with quiet ground on the left, then enemy charge and landing warnings.', mint, 1440, 1420)
  for (const [i, [name, id, mods, ticks]] of setups.entries()) {
    const w = WEAPONS[id]
    const demo = createSpellDemo({ hero: w.hero, weapon: id, awakened: true, mods })
    const events = []
    const { run } = demo
    for (let k = 0; k < ticks; k++) {
      demo.step()
      events.push(...run.events)
    }
    const hit = events.findLast(e => e.type === 'melee')
    const x = 40 + (i % 2) * 685
    const y = 160 + Math.floor(i / 2) * 252
    label(x, y - 8, name, 21, w.color)
    label(x + 340, y - 8, w.name, 17, dim)
    for (let j = 0; j < 2; j++) {
      const left = x + j * 339
      cell(left, y, 334, 210, i + j)
      if (j) crowd(left, y, 334, 210, 24, false)
      const px = left + (hit.shape === 'ring' || mods.mirror ? 167 : 110)
      const py = y + 105
      at(px, py, mods.fork === 10 ? 0.34 : 0.38, () => {
        c.translate(-run.player.x, -run.player.y)
        strike(c, { ...hit, style: frame(w, mods, true) }, 0.18, false, !!j)
        const horizon = new HorizonArt()
        for (const shot of run.shots) {
          if (horizonBolt(shot)) horizon.collect(shot)
          else drawShot(c, shot, bolts, run.time, false, null, frame(w, mods, true))
        }
        horizon.draw(c, run.player, frame(w, mods, true), false)
        const burst = events.find(e => e.type === (mods.singularity ? 'vortex' : 'burst'))
        if (burst) drawSorcery(c, { ...burst, kind: mods.singularity ? 'vortex' : 'blast', age: 0.1, life: 0.49, seed: 1 }, false)
        if (mods.celestial) {
          const flash = events.find(e => e.type === 'lightning')
          if (!flash) throw Error('Missing Celestial Rain critical')
          paintSkill(c, { ...flash, age: 0.07, life: 0.32 }, false)
        }
        if (mods.phantom) {
          const trail = events.filter(e => e.type === 'element')
          for (const f of trail) {
            c.beginPath()
            c.arc(f.x, f.y, f.r, 0, Math.PI * 2)
            c.lineWidth = 5
            c.strokeStyle = f.color
            c.stroke()
          }
        }
      })
      if (j) warning(left, y, 334, 210)
      portrait(w, px, py + 16, 1.32)
    }
  }
  await save('combinations')

  // Pose a phone-size scene with the accepted release or strike from each
  // real five-cast demo. Backdrop mobs are static, with a fixed per-hero count.
  for (const w of weapons) {
    const near = isMelee(w.id)
    const mods = near ? { fork: 1, recall: 1, ember: 1, frost: 1 } : { fork: 2 }
    const demo = createSpellDemo({ hero: w.hero, weapon: w.id, awakened: true, mods })
    for (let i = 0; i < 8; i++) demo.step()
    const { run } = demo
    const s = frame(w, mods, true)
    c = make(390, 844).getContext('2d')
    c.imageSmoothingEnabled = false
    crowd(0, 0, 390, 844, 100, false)
    rect(0, 0, 390, 844, '#0e103126')
    const scale = 0.48
    const px = near ? 195 : 102
    const py = 422
    at(px, py, scale, (ctx) => {
      ctx.translate(-run.player.x, -run.player.y)
      if (near) {
        const copy = createSpellDemo({ hero: w.hero, weapon: w.id, awakened: true, mods })
        copy.step()
        const e = copy.run.events.find(e => e.type === 'melee')
        if (!e) throw Error('Missing primary ' + w.id)
        strike(ctx, { ...e, style: s }, 0.18, false, true)
      } else {
        for (const shot of run.shots)
          drawShot(ctx, shot, null, run.time, false, null, s, slots.get(s.key), 28)
      }
    })
    portrait(w, px, py + 17, 1.6)
    rect(0, 0, 390, 82, '#0a1029df')
    label(18, 36, w.name, 35, w.color, 'Pixel')
    label(18, 62, '390 x 844    /    100 silhouettes    /    Dense', 15, cream)
    await save('phone-' + w.id)
  }
  return { plates, glFrames, maxInstances, cache: spells.stats }
}
