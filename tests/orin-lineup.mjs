// Compare occupied size at 1 logical pixel per CSS pixel. Use actual loaded
// strips, equipment rig and battle geometry. Run against the Vite dev server.
import { chromium } from 'playwright'
import { writeFileSync, mkdirSync } from 'node:fs'
import { previewUrl } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const place = process.env.CAPTURE_DIR || 'tests/orin'
mkdirSync(place, { recursive: true })
try {
  const page = await browser.newPage()
  await page.route('**/lineup', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0;background:#0d1028"></body>',
    }),
  )
  await page.goto(new URL('lineup', previewUrl).href)
  const sheets = await page.evaluate(async () => {
    const { packSkins, bosses } = await import('/src/encounterPoses.js')
    const { clipMeta, drawClip, prewarm, artStats } = await import('/src/moonwell.js')
    const { equippedFrame } = await import('/src/heroFrames.js')
    const { worldScale } = await import('/src/viewport.js')
    const { crownGuide } = await import('/src/arrivalArt.js')
    const { crown } = await import('/src/bossPatterns.js')
    const keys = [bosses.knight, bosses.king].flatMap((b) => [
      b.windup,
      b.movement,
      b.primary,
      b.secondary,
      b.recovery,
      b.defeat,
    ])
    for (const s of packSkins) keys.push(s.action, s.defeat)
    prewarm(keys)
    for (let i = 0; i < 600 && artStats().pending; i++) await new Promise((r) => setTimeout(r, 50))
    if (artStats().failed.length || artStats().pending) throw Error(JSON.stringify(artStats()))
    const hero = equippedFrame('hero', 'astrolabe', 'Idle', 1, 0, clipMeta('heroes/Orin/Idle-SE'))
    const canvas = document.createElement('canvas')
    const c = canvas.getContext('2d')
    const out = {}
    function title(w, h, text) {
      canvas.width = w
      canvas.height = h
      c.fillStyle = '#0d1028'
      c.fillRect(0, 0, w, h)
      c.imageSmoothingEnabled = false
      c.textAlign = 'center'
      c.font = 'bold 19px sans-serif'
      c.fillStyle = '#ffda91'
      c.fillText(text, w / 2, 34)
      c.font = '14px sans-serif'
    }
    function line(y) {
      c.fillStyle = '#383b55'
      c.fillRect(15, y, canvas.width - 30, 1)
    }
    function text(s, x, y) {
      c.fillStyle = '#e1dcff'
      c.fillText(s, x, y)
    }
    function orin(x, y) {
      const a = 2.36 * worldScale
      c.drawImage(hero.image, x + hero.dx * a, y + hero.dy * a, hero.w * a, hero.h * a)
    }
    function paint(s, key, i, x, y, old) {
      const scale = ((old || s.size) * worldScale) / clipMeta(key).h
      if (!drawClip(c, key, i, x, y + (old ? 0 : s.shift * worldScale), scale)) throw Error(key)
    }
    function save(name) {
      out[name] = canvas.toDataURL().split(',')[1]
    }
    title(1080, 530, 'Spell Flood    /    Visible silhouettes at 0.75×')
    for (const [i, name] of [
      'Orin',
      'Guard',
      'Sporecap',
      'Illusionist',
      'Treant',
      'Oathbreaker',
      'Ash King',
    ].entries())
      text(name, [152, 280, 399, 521, 654, 787, 948][i], 77)
    for (const [n, y] of [244, 462].entries()) {
      line(y)
      text(n ? '2.8' : '2.7', 50, y - 34)
      orin(154, y)
      const list = [
        packSkins[0],
        packSkins[4],
        packSkins[11],
        packSkins[8],
        bosses.knight,
        bosses.king,
      ]
      for (const [i, s] of list.entries()) {
        const h = [54, 54, 70, 87, 148, 187][i]
        const prev = [30, 35, 45, 65, 50, 86][i]
        paint(
          s,
          s.movement || s.action,
          s.movement ? 7 : 0,
          [280, 399, 521, 654, 787, 948][i],
          y - ((n ? h : prev) * worldScale) / 2,
          n ? 0 : [42, 42, 60, 76, 138, 174][i],
        )
      }
    }
    save('silhouettes')
    title(970, 860, 'Regional strips    /    Travel, aim, late action and defeat at 0.75×')
    for (let i = 0; i < 4; i++) {
      const ids = [
        [0, 4, 8],
        [1, 5, 11],
        [2, 9, 12],
        [3, 7, 10],
      ][i]
      const x = 32 + i * 239
      text(['Thornveil', 'Glimmerfen', 'Cinder Scar', 'Sunpetal Vale'][i], x + 100, 78)
      for (const [j, id] of ids.entries()) {
        const s = packSkins[id]
        const y = 145 + j * 238
        text(s.action.slice(16, -7).replaceAll('-', ' '), x + 100, y - 21)
        for (const [k, f] of [1, 5, 7, 3].entries()) {
          const xx = x + 49 + (k % 2) * 100,
            yy = y + 40 + Math.floor(k / 2) * 90
          paint(s, k === 3 ? s.defeat : s.action, f, xx, yy)
        }
      }
    }
    save('regions')
    title(1440, 850, 'Boss tells and recovery    /    Crown Orbit timing')
    for (const [n, b] of [bosses.knight, bosses.king].entries()) {
      for (const [i, key] of [
        'movement',
        'windup',
        'primary',
        'secondary',
        'recovery',
        'defeat',
      ].entries()) {
        const x = 120 + i * 240,
          y = 147 + n * 210
        paint(b, b[key], key === 'defeat' ? 9 : 14, x, y)
        text(key === 'secondary' ? (n ? 'Crown Orbit' : 'Shield Flare') : key, x, y + 98)
      }
    }
    for (const [i, time] of [0, 1.2, 2.4].entries()) {
      c.save()
      c.translate(240 + 480 * i, 639)
      c.scale(0.6, 0.6)
      crownGuide(c, {
        pattern: 'sweep',
        timer: crown.duration - time,
        crownX: 0,
        crownY: 0,
        crownStart: -1.4,
      })
      c.restore()
      text(time + ' s', 240 + 480 * i, 813)
    }
    save('bosses')
    return out
  })
  for (const [key, data] of Object.entries(sheets))
    writeFileSync(place + '/' + key + '.png', Buffer.from(data, 'base64'))
} finally {
  await browser.close()
}
