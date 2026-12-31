// Render the same pixel rig, bolt composer and look preview used by the game.
// All source assets live in this repository. Nothing is downloaded.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5185, watch: null, hmr: false },
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const page = await browser.newPage()
  await page.route('**/studio', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><html></html>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'studio')
  const images = await page.evaluate(async () => {
    const { drawLook } = await import('/src/lookPreview.js')
    const { FEATS } = await import('/src/profileCatalog.js')
    const { heroFrameStats } = await import('/src/heroFrames.js')
    const result = {}
    const load = async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      return img
    }
    const map = await load('/arena/wildlands.png')
    const foes = await Promise.all(
      ['wisp', 'bat', 'archer', 'brute', 'warder'].map((k) => load('/sprites/' + k + '.png')),
    )
    const tile = document.createElement('canvas')
    tile.width = 250
    tile.height = 124
    const sheet = document.createElement('canvas')
    sheet.width = 1120
    sheet.height = 888
    const c = sheet.getContext('2d')
    c.imageSmoothingEnabled = false
    const caption = (text, x, y, size = 14, tint = '#b5c4ef') => {
      c.fillStyle = tint
      c.font = 'bold ' + size + 'px sans-serif'
      c.fillText(text, x, y)
    }
    function draw(x, y, w, looks, frame, pose = 'Technique', face = 0, calm = false) {
      const ctx = tile.getContext('2d')
      ctx.clearRect(0, 0, 250, 124)
      drawLook(tile, looks, frame, pose, face, calm, false)
      c.drawImage(tile, x, y, w, Math.round((w * 124) / 250))
    }
    for (const [id, feat] of Object.entries(FEATS)) {
      const looks = { [id]: true }
      c.fillStyle = '#0c0e25'
      c.fillRect(0, 0, 1120, 888)
      caption('SPELL FLOOD    /    2.11    •    ORIN', 32, 35, 15, '#75dbff')
      caption(feat.reward, 32, 77, 34, '#fff3b4')
      caption(feat.name.toUpperCase(), 840, 70, 18, '#d6beff')
      for (let i = 0; i < 2; i++) {
        const x = 32 + 536 * i
        c.fillStyle = '#1e2245'
        c.fillRect(x, 98, 520, 262)
        caption(i ? 'FINISH   /   2×' : 'ORIGINAL   /   2×', x + 18, 124, 15)
        draw(x + 10, 116, 500, i ? looks : {}, 3)
      }
      for (let i = 0; i < 4; i++) {
        const x = 32 + i * 268
        c.fillStyle = '#14193d'
        c.fillRect(x, 390, 252, 138)
        caption(
          ['SHADE   /   0.75×', 'BLOOM   /   0.75×', 'CROWD   /   0.75×', 'REDUCED MOTION'][i],
          x,
          385,
        )
        c.drawImage(map, i === 1 ? 1460 : 916, i === 1 ? 1120 : 625, 90, 46, x, 390, 252, 138)
        if (i === 2)
          for (let j = 0; j < 35; j++) {
            const img = foes[j % foes.length],
              h = img.height
            c.drawImage(
              img,
              h * (j % 8),
              0,
              h,
              h,
              x + ((j * 71) % 201),
              390 + ((j * 47) % 87),
              h,
              h,
            )
          }
        draw(x + 15, 404, 222, looks, 3, 'Technique', 0, i === 3)
      }
      for (let i = 0; i < 8; i++) {
        const x = 32 + (i % 4) * 268,
          y = 580 + Math.floor(i / 4) * 150
        c.fillStyle = '#161c42'
        c.fillRect(x, y, 252, 124)
        caption(
          '0' +
            (i + 1) +
            '   /   ' +
            ['WINDUP', 'LIFT', 'DRAW', 'RELEASE', 'FOLLOW', 'TRAIL', 'RETURN', 'RECOVERY'][i],
          x,
          y - 8,
        )
        draw(x, y, 250, looks, i)
      }
      result[id] = sheet.toDataURL().split(',')[1]
    }
    const sizes = heroFrameStats()
    if (sizes.bytes > sizes.maxBytes || sizes.count > sizes.maxFrames)
      throw Error('Over pose budget')
    return result
  })
  for (const [key, src] of Object.entries(images))
    writeFileSync(new URL(key + '.png', import.meta.url), Buffer.from(src, 'base64'))
} finally {
  await browser.close()
  await server.close()
}
