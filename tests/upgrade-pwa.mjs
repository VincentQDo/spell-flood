// Build both revisions, then run node tests/upgrade-pwa.mjs /path/to/2.7.0/dist.
// Use an isolated browser profile. The two servers share one origin in turn.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createGameServer } from '../server/static-site.mjs'
import fixtures from './fixtures/saves-2.7.json' with { type: 'json' }

assert.ok(process.argv[2], 'Provide the path to the 2.7.0 dist directory')
const previous = createGameServer(process.argv[2])
const candidate = createGameServer(
  process.argv[3] ?? fileURLToPath(new URL('../dist/', import.meta.url)),
)
let active = previous
const server = createServer((req, res) => {
  if (req.url === '/')
    return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<p>Test host</p>')
  if (!req.url.startsWith('/game/')) return res.writeHead(404).end()
  req.url = req.url.slice('/game'.length)
  active.emit('request', req, res)
})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  const url = 'http://127.0.0.1:' + server.address().port
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  context.setDefaultTimeout(90000)
  const errors = []
  context.on('weberror', (error) => errors.push(error.error().message))
  let page
  const tap = (action) => page.locator(`[data-do="${action}"]:visible:not([inert] *)`).first().tap()
  const screen = (name) => page.waitForSelector(`body[data-screen="${name}"]`)
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('speng1.save')))
  async function open(version) {
    page = await context.newPage()
    page.on('pageerror', (e) => console.error(e.message))
    page.on('response', (res) => {
      if (res.status() >= 400) console.warn(res.status(), res.url())
    })
    await page.goto(url + '/game/')
    console.log('Opened', await page.locator('#version span').textContent(), 'on', url)
    try {
      await page.waitForSelector('#offlineBadge[data-state=ready]', { state: 'attached' })
    } catch (error) {
      console.error(await page.locator('#offlineBadge').getAttribute('data-state'))
      console.error(await page.evaluate(() => caches.keys()))
      throw error
    }
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    assert.equal(await page.locator('#version span').innerText(), version)
  }
  async function switchBuild(build, version) {
    active = build
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => null))
    await page.waitForSelector('#offlineBadge[data-state=update]', { state: 'attached' })
    assert.equal(
      await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting),
      true,
    )
    console.log('Worker installed, closing the previous game')
    await page.close()
    // Watch activation from outside the worker scope. Reopening the game
    // while the replacement still waits can keep the old copy in use.
    const probe = await context.newPage()
    await probe.goto(url)
    await probe.evaluate(async () => {
      window.gameWorker = await navigator.serviceWorker.getRegistration('/game/')
    })
    await probe.waitForFunction(() => {
      const reg = window.gameWorker
      return reg?.active?.state === 'activated' && !reg.waiting && !reg.installing
    })
    await probe.close()
    await open(version)
    const names = await page.evaluate(() => caches.keys())
    assert.equal(names.length, 1)
  }

  await open('v2.7.0')
  const initial = { ...fixtures.backup.saves, save: fixtures.campaigns.glaive }
  await page.evaluate((saves) => {
    for (const [key, value] of Object.entries(saves))
      if (value != null) localStorage.setItem('speng1.' + key, JSON.stringify(value))
  }, initial)
  await page.reload()
  await tap('start')
  await screen('ready')
  // The 2.7 game may rewrite viewport dimensions to this phone on resume.
  const before = { ...initial, save: await save() }
  assert.equal(before.save.hero, 'knightess')
  await switchBuild(candidate, 'v2.10.0')
  await screen('migration')
  const [download] = await Promise.all([page.waitForEvent('download'), tap('original')])
  const backup = await readFile(await download.path())
  const original = JSON.parse(backup)
  assert.deepEqual(original.saves.save, before.save)
  assert.deepEqual(original.saves.sandbox, before.sandbox)
  await tap('menu')
  const after = await save()
  assert.equal(after.hero, 'hero')
  assert.equal(after.version, 7)
  assert.equal(after.spellbook.gear.weapon, 'astrolabe')
  assert.equal(after.spellbook.mods.mirror, 1)
  assert.equal(after.spellbook.mods.pierce, 1)
  assert.deepEqual(after.battle.enemies, before.save.battle.enemies)
  assert.equal(after.battle.shots.filter((s) => !s.hostile).length, 0)
  assert.equal(after.battle.loot, before.save.battle.loot)
  console.log('Original archived. Converted wave and hostile events match the active 2.7 frame.')
  await context.setOffline(true)
  for (let i = 0; i < 2; i++) {
    await page.reload()
    await tap('start')
    await screen('ready')
    assert.deepEqual(await save(), after)
    console.log('Resumed Campaign offline, pass', i + 1)
  }
  await tap('pause')
  await tap('menu')
  await tap('sandbox')
  await screen('resume')
  await tap('continue-sandbox')
  await screen('pause')
  const sandbox = await page.evaluate(() => JSON.parse(localStorage.getItem('speng1.sandbox')))
  assert.equal(sandbox.hero, 'hero')
  assert.equal(sandbox.roll, before.sandbox.roll)
  console.log('2.7 → 2.10 converted both slots and resumed offline without replaying a frame.')
  await context.setOffline(false)
  await switchBuild(previous, 'v2.7.0')
  await tap('device')
  const upload = page.waitForEvent('filechooser')
  await tap('import')
  await (
    await upload
  ).setFiles({ name: 'export.json', mimeType: 'application/json', buffer: backup })
  await screen('importsave')
  await tap('restore')
  await page.waitForSelector('#offlineBadge[data-state=ready]', { state: 'attached' })
  assert.deepEqual(await save(), before.save)
  await tap('start')
  await screen('ready')
  assert.deepEqual(errors, [])
  console.log('Rolled back to 2.7 and restored the original melee checkpoint from the archive.')
} finally {
  await browser.close()
  server.close()
}
