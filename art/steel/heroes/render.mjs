// Run from the repository root with node art/steel/heroes/render.mjs.
// Import the exact in-game pose code in Chromium. No server or internet needed.
import { chromium } from 'playwright'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const directory = 'art/steel/heroes'
const executablePath =
  process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.route('**/*', (route) => {
    const name = new URL(route.request().url()).pathname.slice(1)
    if (!name)
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Spell Flood</title>',
      })
    if (!/^(art|src|public|node_modules)\//.test(name)) return route.abort()
    return route.fulfill({ path: name })
  })
  await page.exposeFunction('writePlate', (name, url) => {
    writeFileSync(join(directory, name + '.png'), Buffer.from(url.split(',')[1], 'base64'))
  })
  await page.goto('http://spell-flood.test/')
  console.log(await page.evaluate(render))
  if (process.argv.includes('--stress')) console.log(await page.evaluate(stress))
} finally {
  await browser.close()
}

async function render() {
  const { HEROES } = await import('/src/heroes.js')
  const { weaponsFor } = await import('/src/weapons.js')
  const { clipMeta } = await import('/src/moonwell.js')
  const { equippedFrame, heroPortrait, heroFrameStats } = await import('/src/heroFrames.js')
  const { phoneFrame } = await import('/src/viewport.js')
  const { HeroPose } = await import('/src/heroPose.js')
  const ids = Object.keys(HEROES)
  const actors = Object.values(HEROES)
  const directions = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']
  const names = ['Hover', 'Hunt', 'March', 'Glide', 'Spring']
  const accents = ['Stardust', 'Leaf', 'Ember', 'Petal', 'Discharge']
  const cream = '#fff6d8',
    dim = '#adb6d6',
    mint = '#82f5de'
  const img = async (url) => {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  }
  for (const [name, font] of [
    ['Pixel', 'jersey-10'],
    ['Sans', 'space-grotesk'],
  ]) {
    const url = '/node_modules/@fontsource/' + font + '/files/' + font + '-latin-400-normal.woff2'
    document.fonts.add(await new FontFace(name, 'url(' + url + ')').load())
  }
  let c,
    plates = 0,
    samples = 0
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function label(x, y, text, size = 18, color = dim, font = 'Sans', align = 'left') {
    c.fillStyle = color
    c.font = size + 'px ' + font
    c.textAlign = align
    c.fillText(text, x, y)
  }
  function plate(title, deck, width, height, color = mint) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    c = canvas.getContext('2d')
    c.imageSmoothingEnabled = false
    rect(0, 0, width, height, '#0d1024')
    rect(40, 32, 8, 68, color)
    label(66, 72, title, 58, cream, 'Pixel')
    label(67, 100, deck, 19)
    label(width - 264, 65, 'SPELL FLOOD', 36, color, 'Pixel')
    label(width - 263, 92, 'HERO STUDIES    /    2.7', 17)
  }
  async function save(name) {
    await window.writePlate(name, c.canvas.toDataURL())
    c.canvas.width = c.canvas.height = 0
    plates++
  }
  function cell(x, y, w, h, i) {
    rect(x, y, w - 4, h - 4, i % 2 ? '#151934' : '#1d2241')
  }
  function tile(w, action = 'Idle', face = 1, index = 0, beat = 1, calm = false) {
    const p = new HeroPose({ hero: w.hero, weapon: w.id, player: { x: 0, y: 0 }, time: 0 })
    const meta = clipMeta(p.path(action, face))
    const frame = index === 'strike' ? meta.releaseFrame : Math.round(index * (meta.n - 1))
    samples++
    return equippedFrame(w.hero, w.id, action, face, frame, meta, beat, calm)
  }
  // Coordinates denote the character's feet, independent of crop and pose.
  function show(tile, x, y, scale) {
    c.drawImage(
      tile.image,
      x + tile.dx * scale,
      y + tile.dy * scale,
      tile.w * scale,
      tile.h * scale,
    )
  }
  function centered(tile, x, y, scale) {
    c.drawImage(
      tile.image,
      Math.round(x - (tile.w * scale) / 2),
      Math.round(y - (tile.h * scale) / 2),
      tile.w * scale,
      tile.h * scale,
    )
  }

  plate(
    'The fifteen loadouts',
    'The actual equipped portraits shown in Heroes & gear and the Armory.',
    1360,
    1430,
  )
  for (const [i, hero] of ids.entries()) {
    for (const [j, w] of weaponsFor(hero).entries()) {
      const x = 40 + j * 428,
        y = 132 + i * 252
      cell(x, y, 428, 252, i + j)
      const image = await img(heroPortrait(hero, w.id))
      const scale = Math.max(3, Math.floor(182 / image.width))
      const s = image.width * scale
      c.drawImage(image, x + 212 - s / 2, y + 103 - s / 2, s, s)
      label(
        x + 212,
        y + 228,
        HEROES[hero].name + '   /   ' + w.name,
        29,
        w.color,
        'Pixel',
        'center',
      )
    }
  }
  await save('index')

  plate(
    'Return to the original silhouettes',
    'Front-facing studies at a common world scale. The center column shows the older directional art.',
    1360,
    1170,
  )
  for (const [j, title] of [
    'Original sprite',
    '2.6 directional strip',
    '2.7 equipped model',
  ].entries()) {
    label(346 + j * 378, 155, title, 21, cream, 'Sans', 'center')
  }
  for (const [i, hero] of ids.entries()) {
    const { name, color } = HEROES[hero]
    const y = 174 + i * 192
    label(40, y + 103, name, 32, color, 'Pixel')
    const original = await img('/public/sprites/' + hero + '.png')
    const motion = await img('/art/motion/heroes/' + name + '/Idle-S.png')
    for (let j = 0; j < 3; j++) {
      const x = 160 + j * 378
      cell(x, y, 378, 192, i + j)
      rect(x + 64, y + 159, 250, 1, '#4c587f')
    }
    c.drawImage(original, 0, 0, 48, 48, 347 - 96, y + 159 - 40 * 4, 192, 192)
    c.drawImage(motion, 0, 0, 96, 96, 725 - 96, y + 159 - 75 * 2, 192, 192)
    show(tile(weaponsFor(hero)[0], 'Idle', 2), 1103, y + 159, 4)
  }
  await save('compare')

  const phoneScale = (width, height, zoom) =>
    (width / phoneFrame(width, height).width) * Math.max(0.72, zoom) * 2 * 1.18
  const zooms = [
    phoneScale(390, 844, 0.375),
    phoneScale(390, 844, 0.75),
    phoneScale(844, 390, 0.75),
    phoneScale(844, 390, 1),
  ]
  plate(
    'Readable at a glance',
    'Native CSS pixel sizes at the stated viewport widths. The enlarged model is for detail checks.',
    1352,
    1608,
  )
  for (const [i, name] of [
    '390 • 38%',
    '390 • 75%',
    '844 • 75%',
    '844 • 100%',
    'Detail',
  ].entries()) {
    label(393 + i * 199, 147, name, 18, cream, 'Sans', 'center')
  }
  for (const [i, w] of ids.flatMap(weaponsFor).entries()) {
    const y = 164 + i * 94
    const t = tile(w, 'Idle', 1, 0.12)
    cell(40, y, 1276, 94, i)
    label(62, y + 54, w.name, 29, w.color, 'Pixel')
    for (const [j, scale] of [...zooms, 2].entries()) centered(t, 393 + j * 199, y + 45, scale)
  }
  await save('phone')

  for (const [i, actor] of actors.entries()) {
    const rack = weaponsFor(ids[i])
    const w = rack[0]
    const study = actor.name.toLowerCase()
    plate(
      actor.name + '    /    ' + names[i],
      actor.title +
        '    •    ' +
        actor.skill +
        '    /    ' +
        accents[i] +
        ' accents    /    Eight samples per action',
      1600,
      1535,
      actor.color,
    )
    const roles = ['Idle', 'Walk', 'Run', 'Dash', 'Skill', 'Hurt', 'Victory', 'Kneel']
    for (const [row, role] of roles.entries()) {
      const y = 126 + row * 171
      label(40, y + 87, role, 30, actor.color, 'Pixel')
      for (let j = 0; j < 8; j++) {
        const x = 154 + j * 176
        cell(x, y, 176, 171, j + row)
        const t = tile(w, role, row === 0 ? 2 : 0, j / 7)
        show(t, x + 75, y + 126, 3)
      }
    }
    await save(study + '-motion')
    plate(
      actor.name + '    /    Grip and facing',
      'Top row of each pair shows the ready stance. The lower row shows the release frame.',
      1744,
      1260,
      actor.color,
    )
    for (let j = 0; j < 8; j++)
      label(274 + 182 * j, 150, directions[j], 24, cream, 'Pixel', 'center')
    for (const [k, w] of rack.entries()) {
      for (let row = 0; row < 2; row++) {
        const y = 166 + 174 * (k * 2 + row)
        for (const [a, line] of w.name.split(' ').entries())
          label(40, y + 69 + a * 25, line, 25, w.color, 'Pixel')
        label(40, y + 125, row ? 'Strike' : 'Ready', 16)
        for (let j = 0; j < 8; j++) {
          const x = 182 + 182 * j
          cell(x, y, 182, 174, row + j)
          const t = row ? tile(w, 'Technique', j, 'strike') : tile(w, 'Idle', j, 0.12)
          show(t, x + 90 + (j >= 3 && j <= 5 ? 18 : -18), y + 102, 2)
        }
      }
    }
    await save(study + '-grips')
    for (const w of rack) {
      const meta = clipMeta('loadouts/' + w.id + '/E')
      plate(
        w.name + '    /    ' + actor.name,
        'All ' +
          meta.n +
          ' technique frames. The gold underline marks the simulation release. The final row shows the next beat.',
        1668,
        1068,
        w.color,
      )
      for (let frame = 0; frame < meta.n; frame++) {
        const x = 40 + (frame % 8) * 199,
          y = 132 + Math.floor(frame / 8) * 177
        cell(x, y, 199, 177, frame + Math.floor(frame / 8))
        if (frame === meta.releaseFrame) rect(x, y + 169, 195, 4, '#ffce63')
        label(
          x + 12,
          y + 23,
          String(frame + 1).padStart(2, '0'),
          16,
          frame === meta.releaseFrame ? '#ffce63' : dim,
        )
        show(tile(w, 'Technique', 0, frame / (meta.n - 1)), x + 70, y + 129, 3)
      }
      for (const [j, sample] of ['Idle', 0.2, 0.4, 0.5, 'strike', 0.75, 0.9, 'Idle'].entries()) {
        const x = 40 + j * 199,
          y = 859
        cell(x, y, 199, 177, j)
        label(
          x + 10,
          y + 22,
          sample === 'Idle' ? 'Carry' : sample === 'strike' ? 'Release' : '',
          16,
          w.color,
        )
        show(
          sample === 'Idle' ? tile(w, 'Idle', 1, 0.1) : tile(w, 'Technique', 1, sample, 2),
          x + 70,
          y + 129,
          3,
        )
      }
      await save(w.id)
    }
  }
  const ground = await img('/public/arena/zone1.png')
  const mob = await img('/public/sprites/bat.png')
  plate(
    'Footfalls and drifting magic',
    'Walk and run accents on a dark tile and bright grass. The last two samples show reduced motion.',
    1638,
    1470,
  )
  for (let k = 0; k < 8; k++)
    label(250 + k * 182, 150, k >= 6 ? 'Reduced' : k * 16 + '%', 17, cream, 'Sans', 'center')
  for (const [i, hero] of ids.entries()) {
    const w = weaponsFor(hero)[0]
    for (const [row, mode] of ['Walk', 'Run'].entries()) {
      const y = 162 + (i * 2 + row) * 125
      label(40, y + 59, actors[i].name, 26, actors[i].color, 'Pixel')
      label(40, y + 84, accents[i], 16)
      for (let k = 0; k < 8; k++) {
        const x = 158 + k * 182
        cell(x, y, 182, 125, k)
        if (row) {
          c.drawImage(ground, 332, 232, 178, 121, x, y, 178, 121)
          c.fillStyle = '#fff4be40'
          c.fillRect(x, y, 178, 121)
          for (let m = 0; m < 4; m++)
            c.drawImage(
              mob,
              0,
              0,
              mob.height,
              mob.height,
              x + (m % 2 ? 137 : 0),
              y + (m > 1 ? 80 : 0),
              41,
              41,
            )
        }
        const t = tile(w, mode, 0, 0.16 * (k % 6), 1, k >= 6)
        show(t, x + 85, y + 89, 2)
      }
    }
  }
  await save('accents')
  return { plates, samples, cache: heroFrameStats() }
}

// Optional continuity test through multiple complete GPU page rotations.
// Emulates rapid swaps in one WebGL context with no actor prewarming.
async function stress() {
  const { WEAPONS } = await import('/src/weapons.js')
  const { HeroPose } = await import('/src/heroPose.js')
  const { heroFrameStats } = await import('/src/heroFrames.js')
  const { GLPaint } = await import('/src/glPaint.js')
  const rig = document.createElement('canvas')
  rig.width = rig.height = 192
  const gl = rig.getContext('webgl2')
  const c = new GLPaint(gl)
  const weapons = Object.values(WEAPONS)
  const actions = ['Idle', 'Walk', 'Run', 'Skill', 'Technique']
  const initial = c.atlas
  let allocated = 0
  const allocate = gl.createTexture.bind(gl)
  gl.createTexture = () => {
    allocated++
    return allocate()
  }
  let maxBytes = 0,
    maxFrames = 0,
    draws = 0
  for (let i = 0; i < 12000; i++) {
    const w = weapons[i % weapons.length]
    const p = new HeroPose({ hero: w.hero, weapon: w.id, player: { x: 0, y: 0 }, time: 0 })
    p.clip(actions[Math.floor(i / 15) % 5], Math.floor(i / 75) % 8)
    p.frame = Math.floor(i / 600) % p.meta.n
    c.begin()
    p.draw(c, 96, 96, 1)
    c.flush()
    const cache = heroFrameStats()
    maxBytes = Math.max(maxBytes, cache.bytes)
    maxFrames = Math.max(maxFrames, cache.count)
    if (cache.bytes > cache.maxBytes || cache.count > cache.maxFrames)
      throw Error('Pose budget exceeded')
    if (i % 128 === 0) {
      gl.finish()
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error')
    }
    draws++
  }
  if (allocated || initial !== c.atlas || !c.generation.some(Boolean))
    throw Error('Expected reuse of one atlas')
  gl.finish()
  return {
    draws,
    maxFrames,
    maxBytes,
    allocated,
    generations: [...c.generation],
    error: gl.getError(),
  }
}
