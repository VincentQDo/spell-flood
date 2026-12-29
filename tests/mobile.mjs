// Test the production PWA under a nested path, including a cold start with
// Chromium completely restarted, no network and the origin server shut down.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm, readFile, readdir, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, extname } from 'node:path'
import { chromium } from 'playwright'

const root = new URL('../dist/', import.meta.url)
const files = []
for (const file of await readdir(root, { recursive: true })) {
  if ((await stat(new URL(file, root))).isFile()) files.push(file.replaceAll('\\', '/'))
}
assert.ok(files.includes('sw.js'))
const cacheFiles = files.filter((f) => f !== 'sw.js').sort()
const types = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}
const server = createServer(async (req, res) => {
  const file = req.url.slice('/game/'.length).split('?')[0] || 'index.html'
  if (!files.includes(file)) return res.writeHead(404).end()
  res.writeHead(200, {
    'Content-Type': types[extname(file)] || 'text/plain',
    'Cache-Control': 'no-store',
  })
  res.end(await readFile(new URL(file, root)))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:' + server.address().port + '/game/'
const profile = await mkdtemp(join(tmpdir(), 'spell-offline-'))
const errors = []
let context, page
const tap = (action) =>
  page
    .locator('[data-do="' + action + '"]:visible:not([inert] *)')
    .first()
    .tap()
const screen = (name) =>
  page.waitForSelector('body[data-screen="' + name + '"]', { state: 'attached' })
const read = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('speng1.' + k)), key)
const capture = async (name) => {
  if (process.env.CAPTURE_DIR)
    await page.screenshot({ path: join(process.env.CAPTURE_DIR, name + '.png') })
}
async function launch(offline) {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    headless: true,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
    offline,
  })
  page = context.pages()[0]
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    if (res.status() >= 400 && res.status() !== 416) errors.push(res.url() + ' ' + res.status())
  })
  const result = await page.goto(base + (offline ? '?launch=home' : ''))
  if (offline) assert.ok(result.fromServiceWorker())
  await page.waitForSelector('#offlineBadge[data-state=ready]')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.waitForSelector('#world canvas', { state: 'attached' })
}
try {
  await launch(false)
  const cached = await page.evaluate(async () => {
    const name = (await caches.keys()).find((n) => n.startsWith('spell-flood:'))
    const cache = await caches.open(name)
    return (await cache.keys()).map((r) => r.url)
  })
  assert.deepEqual(
    cached.sort(),
    cacheFiles.map((f) => base + f),
  )
  const session = await context.newCDPSession(page)
  const { installabilityErrors: installErrors } = await session.send('Page.getInstallabilityErrors')
  console.log('Install checks', JSON.stringify(installErrors))
  assert.deepEqual(installErrors, [])
  console.log('Complete cache with', cached.length, 'assets')
  await capture('installed')
  // A partially evicted download must not silently advertise offline readiness.
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((n) => n.startsWith('spell-flood:'))
    await (await caches.open(name)).delete('./dawn.png')
  })
  await page.reload()
  await page.waitForSelector('#offlineBadge[data-state=missing]')
  await tap('device')
  await tap('retryoffline')
  await page.waitForSelector('#offline-title[data-state=ready]')
  await tap('back')
  console.log('Eviction warning and offline repair passed.')
  await tap('settings')
  await tap('level-relaxed')
  await tap('opt-target')
  await tap('back')
  await tap('start')
  await screen('ready')
  await tap('build')
  await screen('build')
  assert.equal(await page.locator('.build-slot').count(), 2)
  await tap('inspect-velocity')
  assert.match(await page.locator('.build-detail:visible h3').innerText(), /Velocity[\s\S]*Rank 1/i)
  await capture('starter')
  await tap('back')
  await screen('ready')
  // Play with two simultaneous thumbs, then background while still moving.
  const dispatch = (type, touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = { x: 62, y: 640, id: 0 }
  const moved = { ...finger, x: 102 }
  const dash = await page.locator('#dash').boundingBox()
  await dispatch('touchStart', [finger])
  await dispatch('touchMove', [moved])
  await dispatch('touchStart', [
    moved,
    { id: 1, x: dash.x + dash.width / 2, y: dash.y + dash.height / 2 },
  ])
  await page.waitForSelector('#dash.waiting')
  await capture('dual')
  await page.waitForTimeout(850)
  // Simulated time can trail the wall clock on a busy software renderer.
  await page.waitForFunction(() => Number(document.getElementById('visibleFoes').textContent) > 0)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  await screen('pause')
  await dispatch('touchEnd', [])
  const state = await read('save')
  assert.equal(state.version, 6)
  assert.ok(
    state.player.x > 4096 && state.time > 0.3 && (state.battle.enemies.length || state.kills > 0),
  )
  assert.equal(state.spellbook.mods.fork, 1)
  assert.equal(state.spellbook.mods.velocity, 1)
  assert.equal(state.spellbook.mods.recall, 0)
  assert.ok(!('runes' in state))
  await context.close()
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  console.log('Server stopped. Restarting browser offline with a mid-wave save.')
  await launch(true)
  console.log('Restarted, verifying audio playback')
  const media = await page.evaluate(async () => {
    const statuses = []
    for (const range of ['bytes=0-1', 'bytes=-5', 'bytes=999999999-']) {
      const r = await fetch('./fight.mp3', { headers: { Range: range } })
      statuses.push([r.status, (await r.arrayBuffer()).byteLength])
    }
    const audio = new Audio('./eclipse.mp3')
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () =>
          reject(
            Error(
              'Music timeout, readyState ' +
                audio.readyState +
                ', networkState ' +
                audio.networkState,
            ),
          ),
        12000,
      )
      audio.preload = 'auto'
      audio.oncanplay = () => {
        clearTimeout(timer)
        resolve()
      }
      audio.onerror = () => reject(Error('Offline music could not load'))
      audio.load()
    })
    const sound = new AudioContext()
    const decoded = await sound.decodeAudioData(
      await (await fetch('./sfx/arsenal.mp3')).arrayBuffer(),
    )
    await sound.close()
    return [statuses, audio.duration, decoded.duration]
  })
  assert.deepEqual(media[0], [
    [206, 2],
    [206, 5],
    [416, 0],
  ])
  assert.ok(media[1] > 1 && media[2] > 1)
  console.log('Music ready and effects decoded')
  assert.equal((await read('settings')).target, false)
  await tap('start')
  await screen('ready')
  assert.match(await page.locator('.prompt').innerText(), /resume/i)
  assert.deepEqual(await read('save'), state)
  await tap('pause')
  await tap('menu')
  await tap('device')
  const download = page.waitForEvent('download')
  await tap('export')
  const backup = await readFile(await (await download).path())
  assert.equal(JSON.parse(backup).saves.save.time, state.time)
  await tap('back')
  await tap('fresh')
  await tap('new')
  await screen('ready')
  await tap('pause')
  await tap('menu')
  assert.equal((await read('save')).time, 0)
  await tap('device')
  const upload = page.waitForEvent('filechooser')
  await tap('import')
  await (await upload).setFiles({ name: 'save.json', mimeType: 'application/json', buffer: backup })
  await screen('importsave')
  await tap('restore')
  await page.waitForSelector('#offlineBadge[data-state=ready]')
  assert.deepEqual(await read('save'), state)
  console.log(
    'Offline launch, music, FX, range requests, movement, dash, resume, backup and restore passed.',
  )
  await page.setViewportSize({ width: 844, height: 390 })
  await tap('sandbox')
  await screen('play')
  await page.waitForSelector('#visibleFoes')
  await tap('nova')
  await page.waitForSelector('#nova.waiting')
  await capture('sandbox')
  await tap('pause')
  await tap('menu')
  const sandbox = await read('sandbox')
  assert.equal(sandbox.version, 6)
  assert.ok(sandbox.kind === 'sandbox' && sandbox.nova > 0)
  assert.deepEqual(await read('save'), state)
  await tap('sandbox')
  await screen('resume')
  await tap('continue-sandbox')
  await screen('pause')
  assert.equal((await read('sandbox')).time, sandbox.time)
  await tap('back')
  await screen('play')
  await tap('build')
  await screen('build')
  await tap('mods')
  await tap('modall')
  await tap('modapply')
  await screen('build')
  assert.equal(await page.locator('.build-slot').count(), 34)
  await tap('inspect-fork')
  await capture('full-build')
  await tap('back')
  await screen('play')
  await tap('pause')
  await tap('menu')
  assert.deepEqual(await read('save'), state)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
  })
  await page.reload()
  await page.waitForSelector('#offlineBadge[data-state=warning]')
  await tap('device')
  assert.match(await page.locator('.summary').innerText(), /Tab only/)
  assert.deepEqual(errors, [])
  console.log('Storage permission warning passed.')
  console.log('Offline Sandbox, Nova, resume and full build passed with the campaign intact.')
} finally {
  if (context) await context.close()
  server.close()
  await rm(profile, { recursive: true, force: true })
  if (errors.length) console.error(errors)
}
