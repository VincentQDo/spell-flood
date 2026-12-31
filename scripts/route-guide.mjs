// Rebuild the route studies from the actual Phaser scene and warning passes.
// The rehearsal has its own origin and no access to player saves.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'

const output = new URL('../art/legacy/routes/', import.meta.url)
const executablePath =
  process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
})
try {
  await mkdir(output, { recursive: true })
  await server.listen()
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  })
  await page.route('**/route-study', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <!doctype html><meta name="viewport" content="width=device-width">
    <style>
    @font-face{font-family:block;src:url('/node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2')}
    @font-face{font-family:label;src:url('/node_modules/@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2')}
    body{margin:0;overflow:hidden}
    </style><body data-screen="play"><div id="world"></div>`,
    }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'route-study')
  await page.evaluate(async () => {
    const { startEngine } = await import('/src/engine.js')
    const { Campaign } = await import('/src/campaign.js')
    const { generator } = await import('/src/sim.js')
    const { setModifiers } = await import('/src/progression.js')
    const { artStats } = await import('/src/moonwell.js')
    const { castWeapon, castCraft } = await import('/src/spellcraft.js')
    const { camera } = await import('/src/worldArt.js')
    const { tickHazard, windup } = await import('/src/hazards.js')
    const { encounterView } = await import('/src/arrivals.js')
    const { routes } = await import('/src/routes.js')
    await Promise.all([document.fonts.load('32px block'), document.fonts.load('13px label')])
    const settings = { numbers: false, reduced: false, graphics: 'full' }
    const scene = await new Promise((ready, error) =>
      startEngine({
        ready,
        error,
        settings,
        asset: (file) => '/' + file,
        tick: () => false,
      }),
    )
    scene.game.loop.sleep()

    const canvas = (width, height) =>
      Object.assign(document.createElement('canvas'), { width, height })
    const frame = canvas(320, 568)
    const ctx = frame.getContext('2d')
    const snapshot = async (id, row, col) => {
      const dense = row > 0 && col > 0
      const calm = (settings.reduced = row === 2)
      settings.graphics = calm ? 'fast' : 'full'
      Math.random = generator(211)
      const random = generator(399)
      const run = new Campaign(117)
      run.wave = 3
      run.routes = [id]
      run.startWave()
      const p = run.player
      const x = 5620,
        y = 3050
      Object.assign(p, { x, y })
      const unit = (type, ax, ay) => Object.assign(run.spawn(type, x + ax, y + ay), { age: 2 })
      const enemy = unit(routes[id].enemies[0], -295, -87)
      if (dense) {
        setModifiers(run, {
          ...run.mods,
          fork: 5,
          blast: 2,
          ember: 1,
          chain: 2,
          frost: 2,
          mirror: 1,
          recall: 1,
          echo: 1,
        })
        for (let i = 0; i < 90; i++) {
          const angle = i * 2.39996323
          const radius = 180 + 288 * random()
          const dx = radius * Math.cos(angle),
            dy = radius * Math.sin(angle) * 0.77
          if (Math.hypot(dx + 295, dy + 87) > 74) unit(i % 4 ? 'wisp' : 'bat', dx, dy)
        }
      }
      scene.start(run)
      const buffer = canvas(scene.frame.width, scene.frame.height)
      const g = buffer.getContext('2d')
      scene.clock = run.time = 2 + col * 0.08
      scene.dense = dense
      encounterView(run)
      if (col) {
        const progress = col === 1 ? 0.15 : col === 2 ? 0.91 : 1
        if (id === 'corruption') {
          tickHazard(run, 1 / 60)
          if (col === 3) {
            p.y -= 132
            p.x += 45
          }
          run.time += windup * progress
          tickHazard(run, windup * progress)
        } else {
          run.telegraph(enemy, id === 'siege' ? 'arrow' : 'charge')
          enemy.timer = enemy.windup * (1 - progress)
          if (col === 3) {
            run.release(enemy)
            if (id === 'siege') run.moveShots(0.61)
            else Object.assign(enemy, { x: enemy.x + enemy.dx * 260, y: enemy.y + enemy.dy * 260 })
          }
        }
      }
      if (col === 3 && id !== 'corruption') {
        p.y -= 132
        p.x += 45
      }
      castWeapon(run, enemy)
      if (dense) castCraft(run, 0.49, p, 3)
      for (const s of run.shots) {
        if (s.hostile) continue
        const age = dense ? 0.09 + random() * 0.29 : 0.2
        s.x += s.vx * age
        s.y += s.vy * age
      }
      for (const event of run.events) scene.handle(event)
      scene.heroPose.advance(run, 1 / 60, calm)
      camera(run, 0, calm, scene.frame)
      scene.paint(g)
      for (let n = 0; n < 300 && artStats().pending; n++)
        await new Promise((done) => setTimeout(done, 12))
      if (artStats().pending || artStats().failed.length) throw Error(JSON.stringify(artStats()))
      scene.paint(g)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(buffer, 0, 0, 320, 568)
      return frame
    }

    window.study = async (id, index) => {
      const sheet = canvas(1360, 892)
      const c = sheet.getContext('2d')
      const accent = routes[id].color
      const label = (text, x, y, color = '#e9ebff', font = '15px label') => {
        c.font = font
        c.fillStyle = color
        c.fillText(text, x, y)
      }
      c.fillStyle = '#090e28'
      c.fillRect(0, 0, 1360, 892)
      c.fillStyle = accent
      c.fillRect(0, 0, 1360, 5)
      label('SPELL FLOOD   /   ROUTES   /   0' + index, 28, 34, accent)
      label(routes[id].name, 28, 82, '#fff2cd', '54px block')
      label(routes[id].hint, 292, 78, '#bed4ff', '32px block')
      const lock =
        id === 'siege' ? 'DASHED SIGHT LINE' : id === 'stampede' ? 'CHARGE LANE' : 'CLOSING RING'
      const release =
        id === 'siege' ? 'ARROW IN FLIGHT' : id === 'stampede' ? 'LATERAL ESCAPE' : 'LIVE POOL'
      const labels = ['BASE ROD', lock, 'FINAL WARNING', release]
      for (let i = 0; i < 4; i++) label(labels[i], 28 + 328 * i, 116, '#fbe3ab', '16px label')
      for (let row = 0; row < 3; row++) {
        const top = 128 + 238 * row
        for (let col = 0; col < 4; col++) {
          const image = await snapshot(id, row, col)
          const left = 28 + 328 * col
          c.fillStyle = '#383d68'
          c.fillRect(left - 1, top - 1, 322, 202)
          c.drawImage(image, 0, 184, 320, 200, left, top, 320, 200)
        }
        label(
          ['01   OPEN GROUND', '02   DENSE VOLLEY', '03   DENSE   /   FAST   /   REDUCED MOTION'][
            row
          ],
          28,
          top + 222,
          accent,
          '13px label',
        )
      }
      label('MOONWELL ROD   /   320 × 568   /   1:1 COMBAT CROP', 28, 871, '#a8acd3', '14px label')
      return sheet.toDataURL().split(',')[1]
    }
  })
  for (const [index, route] of ['siege', 'stampede', 'corruption'].entries()) {
    const png = await page.evaluate(
      ([route, index]) => window.study(route, index + 1),
      [route, index],
    )
    await writeFile(new URL(route + '.png', output), Buffer.from(png, 'base64'))
    console.log('Wrote ' + route + '.png')
  }
} finally {
  await browser.close()
  await server.close()
}
