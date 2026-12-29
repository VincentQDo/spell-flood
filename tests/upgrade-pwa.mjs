// Build both revisions, then run node tests/upgrade-pwa.mjs /path/to/2.3.0/dist.
// Use an isolated browser profile. The two servers share one origin in turn.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createGameServer } from '../server/static-site.mjs'
// This is the legacy pending chest after snapshot(restore(...)) on 71a6e12.
// The 2.3 serializer adds its reward ledger, which must survive rollback too.
import chest from './fixtures/chest-2.3.0.json' with { type: 'json' }
import fixtures from './legacy-saves.json' with { type: 'json' }

assert.ok(process.argv[2], 'Provide the path to the 2.3.0 dist directory')
const previous = createGameServer(process.argv[2])
const candidate = createGameServer(fileURLToPath(new URL('../dist/', import.meta.url)))
let active = previous
const server = createServer((req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<p>Test host</p>')
  if (!req.url.startsWith('/game/')) return res.writeHead(404).end()
  req.url = req.url.slice('/game'.length)
  active.emit('request', req, res)
})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
try {
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  const url = 'http://127.0.0.1:' + server.address().port
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  context.setDefaultTimeout(45000)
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
      await page.waitForSelector('#offlineBadge[data-state=ready]')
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
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), true)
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

  await open('v2.3.0')
  const { expected } = fixtures.chest
  await page.evaluate((s) => localStorage.setItem('speng1.save', JSON.stringify(s)), chest)
  await page.reload()
  await tap('device')
  const download = page.waitForEvent('download')
  await tap('export')
  const backup = await readFile(await (await download).path())
  assert.deepEqual(JSON.parse(backup).saves.save, chest)
  await tap('back')
  await tap('start')
  await screen('levelup')
  await switchBuild(candidate, 'v2.4.0')
  await context.setOffline(true)
  await tap('start')
  await screen('levelup')
  assert.deepEqual((await save()).spellbook.offer.choices, expected.offer.choices)
  await tap('learn-' + expected.offer.choices[0])
  const queued = (await save()).spellbook.offer
  assert.equal(queued.kind, 'level')
  await tap('learn-' + queued.choices[0])
  await screen('reward')
  await tap('next')
  await screen('ready')
  assert.equal((await save()).wave, 4)
  await tap('pause')
  await tap('menu')
  console.log('2.3.0 → 2.4.0 retained the boss chest, paid it offline and entered wave four.')

  await context.setOffline(false)
  await switchBuild(previous, 'v2.3.0')
  await tap('device')
  const upload = page.waitForEvent('filechooser')
  await tap('import')
  await (await upload).setFiles({ name: 'export.json', mimeType: 'application/json', buffer: backup })
  await screen('importsave')
  await tap('restore')
  await page.waitForSelector('#offlineBadge[data-state=ready]')
  assert.deepEqual(await save(), chest)
  await tap('start')
  await screen('levelup')
  await page.waitForSelector(`[data-do="learn-${expected.offer.choices[0]}"]`)
  assert.deepEqual(errors, [])
  console.log('Rolled back to 2.3.0 and restored the exact original checkpoint from its export.')
} finally {
  await browser.close()
  server.close()
}
