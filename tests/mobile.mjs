// Test the production PWA under a nested path, including a cold start with
// Chromium completely restarted, no network and the origin server shut down.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm, readFile, readdir, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, extname } from 'node:path'
import { chromium } from 'playwright'
import { Campaign } from '../src/campaign.js'

const root = new URL('../dist/', import.meta.url)
const files = []
for (const file of await readdir(root, { recursive: true })) {
  if ((await stat(new URL(file, root))).isFile()) files.push(file.replaceAll('\\', '/'))
}
assert.ok(files.includes('sw.js'))
const cacheFiles = files
  .filter((f) => f !== 'sw.js')
  .map((f) => (f === 'index.html' ? '' : f))
  .sort()
const types = {
  '.pack': 'application/octet-stream',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}
const server = createServer(async (req, res) => {
  // Reproduce hosts that enforce a canonical directory URL.
  if (req.url.split('?')[0] === '/game/index.html')
    return res.writeHead(307, { Location: '/game/' }).end()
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
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.text().includes('Using fallback art')) errors.push(m.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && res.status() !== 416) errors.push(res.url() + ' ' + res.status())
  })
  const result = await page.goto(base + (offline ? '?launch=home' : ''))
  if (offline) assert.ok(result.fromServiceWorker())
  await page.waitForSelector('#offlineBadge[data-state=ready]')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.waitForSelector('#world canvas', { state: 'attached' })
}

// Only install fixtures from the menu. A live battle's pagehide handler
// checkpoints itself and would otherwise overwrite the requested setup.
async function offlineResume(fixture) {
  if (fixture) {
    await page.evaluate((save) => {
      // Each installed save is a different device fixture. An existing
      // attempt watermark belongs to the replaced checkpoint.
      localStorage.removeItem('speng1.profile')
      localStorage.setItem('speng1.save', JSON.stringify(save))
    }, fixture)
  }
  const response = await page.reload()
  assert.ok(response.fromServiceWorker())
  await page.waitForSelector('#offlineBadge[data-state=ready]')
  if ((await page.locator('body').getAttribute('data-screen')) === 'migration') await tap('menu')
  await tap('start')
}

async function offlineRewards() {
  // Start one simulation tick before a real clear and verify one permanent rank.
  const run = new Campaign(6)
  run.time = run.elapsed = run.duration - 1 / 60
  run.kills = run.killGoal
  run.spawnIndex = run.schedule.length
  run.player.hp = 3
  await page.setViewportSize({ width: 390, height: 844 })
  await offlineResume(run.saveCampaign())
  await screen('ready')
  await tap('dash')
  await screen('reward')
  const pending = await read('save')
  const offer = pending.rewards.pending
  assert.equal(offer.kind, 'upgrade')
  assert.equal(offer.wave, 1)
  assert.equal(new Set(offer.choices).size, 3)
  const choice = offer.choices.find((id) => id !== 'vitality')
  assert.equal(pending.player.hp, 3)
  const cards = () =>
    page
      .locator('[data-do^="claim-"]')
      .evaluateAll((buttons) => buttons.map((button) => button.dataset.do.slice('claim-'.length)))
  assert.deepEqual(await cards(), offer.choices)
  await page.waitForSelector('.prize .mw-icon.mw-on')
  await page.waitForSelector('.prize-tool[data-do="pause"] .mw-tap.mw-on')
  await capture('offline-treasure')
  await tap('pause')
  await screen('pause')
  await tap('back')
  await screen('reward')
  assert.deepEqual(await cards(), offer.choices)
  await offlineResume()
  await screen('reward')
  assert.deepEqual(await cards(), offer.choices)
  assert.deepEqual(await read('save'), pending)
  await tap('claim-' + choice)
  await screen('ready')
  const claimed = await read('save')
  assert.equal(claimed.wave, 2)
  assert.equal(claimed.time, 0)
  assert.equal(claimed.player.hp, 3)
  assert.equal(claimed.score, pending.score)
  assert.equal(claimed.rewards.receipt, pending.rewards.receipt)
  assert.equal(claimed.rewards.treasure, null)
  assert.equal(claimed.spellbook.mods[choice], pending.spellbook.mods[choice] + 1)
  assert.equal(claimed.rewards.pending, null)
  await offlineResume()
  await screen('ready')
  assert.deepEqual(await read('save'), claimed)
  await tap('pause')
  await tap('menu')
  console.log('Offline upgrade order, single rank and next-wave resume passed.')

  // A real 2.2.1 chest has an XP level queued behind it. The old boss
  // choices must survive before the single new Mythic decision.
  const fixtures = JSON.parse(await readFile(new URL('./legacy-saves.json', import.meta.url)))
  const { save, expected } = fixtures.chest
  await offlineResume(save)
  await screen('levelup')
  const offered = () =>
    page
      .locator('[data-do^="learn-"]')
      .evaluateAll((buttons) => buttons.map((button) => button.dataset.modId))
  assert.deepEqual(await offered(), ['homing', 'power', 'vitality'])
  await page.waitForSelector('.mod-offer .mw-seal.mw-on')
  await page.waitForSelector('.mod-offer .mw-rank.mw-on')
  await tap('pause')
  await screen('pause')
  await tap('back')
  await screen('levelup')
  assert.deepEqual(await offered(), ['homing', 'power', 'vitality'])
  await capture('offline-upgrades')
  await tap('learn-' + ['homing', 'power', 'vitality'][0])
  const earned = await read('save')
  assert.equal(earned.spellbook.offer.kind, 'level')
  assert.equal(earned.spellbook.chests, 0)
  await offlineResume()
  await screen('levelup')
  assert.deepEqual(await offered(), earned.spellbook.offer.choices)
  await tap('learn-' + earned.spellbook.offer.choices[0])
  await screen('reward')
  const prize = (await read('save')).rewards.pending
  assert.equal(prize.kind, 'mythic')
  assert.deepEqual(await cards(), prize.choices)
  await tap('claim-' + prize.choices[0])
  await screen('ready')
  const migrated = await read('save')
  assert.equal(migrated.wave, 4)
  assert.equal(migrated.score, expected.score)
  assert.equal(migrated.rewards.legacy, false)
  assert.deepEqual(migrated.rewards.relics, [prize.choices[0]])
  assert.equal(migrated.spellbook.offer, null)
  await tap('pause')
  await tap('menu')
  console.log('Offline legacy chest, queued level and migration passed.')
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
    const cache = await caches.open(name)
    if (!(await cache.delete('./moonwell/bosses.pack'))) throw Error('Missing boss pack')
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
  await page.waitForSelector('#skill .mw-tap.mw-on')
  await page.waitForSelector('#dash .mw-ring.mw-on')
  await page.waitForSelector('.mw-hint.mw-on')
  await capture('ready-390')
  await page.setViewportSize({ width: 360, height: 780 })
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '32px')
    document.documentElement.style.setProperty('--safe-bottom', '20px')
    window.dispatchEvent(new Event('resize'))
  })
  // Measure CSS pixels after the game's stage transform. Allow rounding
  // from Chromium's fractional layout units at this particular scale.
  const smallTargets = () =>
    page.locator('#hud button:visible, #xp:visible').evaluateAll((buttons) =>
      buttons
        .filter((button) => {
          const rect = button.getBoundingClientRect()
          return Math.min(rect.width, rect.height) < 43.5
        })
        .map((button) => button.dataset.do),
    )
  assert.deepEqual(await smallTargets(), [])
  await capture('cutout-360')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => {
    const style = document.documentElement.style
    style.removeProperty('--safe-top')
    style.setProperty('--safe-left', '35px')
    style.setProperty('--safe-right', '35px')
    window.dispatchEvent(new Event('resize'))
  })
  assert.deepEqual(await smallTargets(), [])
  await capture('cutout-844')
  await page.evaluate(() => {
    document.documentElement.style.removeProperty('--safe-left')
    document.documentElement.style.removeProperty('--safe-right')
    document.documentElement.style.removeProperty('--safe-bottom')
  })
  await page.setViewportSize({ width: 390, height: 844 })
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
  await page.waitForSelector('#stick .mw-pad.mw-on')
  const heading = await page
    .locator('#stick .mw-pad')
    .evaluate((pad) => parseFloat(pad.style.backgroundPositionX))
  assert.ok(Math.abs(heading - 100 / 12) < 0.01)
  assert.equal(await page.locator('.mw-hint').isVisible(), false)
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
  assert.equal(state.version, 7)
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
  const alias = await page.evaluate(async () => {
    const res = await fetch('./index.html?launch=bookmark', { redirect: 'error' })
    return [res.status, (await res.text()).includes('<title>Spell Flood</title>')]
  })
  assert.deepEqual(alias, [200, true])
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
  await page.waitForSelector('#skill .mw-tap.mw-on')
  await page.waitForSelector('.mw-hint.mw-on')
  assert.equal(await page.locator('#dash .mw-flash').evaluate((el) => el.getAnimations().length), 0)
  await capture('resume-offline')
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
  assert.equal(sandbox.version, 7)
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
  await page.waitForFunction(
    () => document.querySelectorAll('.build-slot .mw-icon.mw-on').length === 34,
  )
  await capture('full-build')
  await tap('back')
  await screen('play')
  await tap('pause')
  await tap('menu')
  assert.deepEqual(await read('save'), state)
  console.log('Offline Sandbox, Nova, resume and full build passed with the campaign intact.')
  await offlineRewards()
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
} finally {
  if (context) await context.close()
  server.close()
  await rm(profile, { recursive: true, force: true })
  if (errors.length) console.error(errors)
}
