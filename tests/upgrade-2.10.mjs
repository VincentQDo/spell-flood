// Real PWA promotion + rollback. This runs on an isolated loopback origin,
// never on a production deployment or in a player's browser profile.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { createGameServer } from '../server/static-site.mjs'
import { decodeBackup } from '../src/saves.js'

const source = process.argv[2]
assert.ok(source, 'Pass the canonical 2.10 dist built from 4f8c8fc')
const target = process.argv[3] || 'dist'
const fixtures = JSON.parse(
  gunzipSync(await readFile(new URL('fixtures/saves-2.10.json.gz', import.meta.url))),
)
async function build(root) {
  const worker = await readFile(join(root, 'sw.js'), 'utf8')
  const revision = worker.match(/^const revision = "(.+)"/)[1]
  const files = JSON.parse(worker.split('\n')[1].slice('const files = '.length))
  return { revision, files, app: createGameServer(root) }
}
const old = await build(source)
assert.equal(old.revision, 'af7099d5b1b34aeb2b7a')
const candidate = await build(target)
assert.notEqual(old.revision, candidate.revision)
let active = old
let fail = false,
  blocked = 0
const server = createServer((req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('Host')
  if (!req.url.startsWith('/game/')) return res.writeHead(404).end()
  req.url = req.url.slice('/game'.length)
  if (req.url === '/index.html') return res.writeHead(308, { Location: '/game/' }).end()
  if (fail && req.url === '/dawn.png') {
    blocked++
    return res.writeHead(503).end()
  }
  res.setHeader('X-Test-Revision', active.revision)
  active.app.emit('request', req, res)
})
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + server.address().port
  const url = origin + '/game/'
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  context.setDefaultTimeout(90000)
  const errors = []
  context.on('weberror', (e) => {
    errors.push(e.error().message)
    console.error(errors.at(-1))
  })
  const probe = await context.newPage()
  await probe.goto(origin)
  let page
  const attached = { state: 'attached' }
  const state = (id) => page.waitForSelector('body[data-screen="' + id + '"]', attached)
  const tap = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible:not([inert] *)')
      .first()
      .tap()
  const read = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('speng1.' + k)), key)
  const ready = () => page.waitForSelector('#offlineBadge[data-state=ready]', attached)
  const download = async (button) => {
    const [file] = await Promise.all([page.waitForEvent('download'), tap(button)])
    return readFile(await file.path())
  }
  const upload = async (buffer) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), tap('import')])
    await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer })
    await state('importsave')
    await Promise.all([page.waitForEvent('load'), tap('restore')])
    await ready()
  }
  async function open(version) {
    page = await context.newPage()
    await page.goto(url)
    assert.equal(await page.locator('#version span').textContent(), 'v' + version)
    await ready()
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    console.log('Ready', version, active.revision, active.files.length, 'entries')
  }
  const update = () =>
    page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      await registration.update()
    })
  async function promote(build, version, other) {
    active = build
    await update()
    await page.waitForSelector('#offlineBadge[data-state=update]', attached)
    assert.ok(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting))
    await page.close()
    if (other) {
      assert.ok(await other.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting))
      assert.equal(await other.locator('#version span').textContent(), 'v2.10.0')
      await other.close()
    }
    await probe.evaluate(async (revision) => {
      const deadline = Date.now() + 20000
      for (;;) {
        const r = await navigator.serviceWorker.getRegistration('/game/')
        const keys = await caches.keys()
        if (
          keys.length === 1 &&
          keys[0].endsWith(revision) &&
          r?.active?.state === 'activated' &&
          !r.waiting &&
          !r.installing
        )
          break
        if (Date.now() >= deadline) throw Error('Activation did not finish ' + keys)
        await new Promise((r) => setTimeout(r, 100))
      }
    }, build.revision)
    const [html, mark] = await probe.evaluate(async (base) => {
      const cache = await caches.open((await caches.keys())[0])
      const response = await cache.match(base)
      return [await response.text(), response.headers.get('x-test-revision')]
    }, url)
    assert.equal(mark, build.revision)
    assert.ok(html.includes('v' + version + '<'), 'Unexpected shell in cache at ' + build.revision)
    await open(version)
    const keys = await page.evaluate(() => caches.keys())
    assert.deepEqual(keys, ['spell-flood:' + url + ':' + build.revision])
  }

  await open('2.10.0')
  const initial = {
    save: fixtures.live,
    sandbox: fixtures.sandbox,
    armory: { heroes: {}, temper: {}, pacts: ['drought', 'retinue'] },
    settings: { mute: true, autoSkill: true, reduced: true },
  }
  await page.evaluate((items) => {
    for (const [id, value] of Object.entries(items))
      localStorage.setItem('speng1.' + id, JSON.stringify(value))
  }, initial)
  await page.reload()
  await ready()
  await tap('device')
  const exported = JSON.parse(await download('export'))
  assert.equal(exported.format, 3)
  assert.deepEqual(exported.saves.save, fixtures.live)

  // A failed precache must leave the old copy active, including in a tab
  // opened after the failure. Retrying installs but waits for BOTH tabs.
  active = candidate
  fail = true
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    registration.addEventListener(
      'updatefound',
      () => {
        const worker = registration.installing
        worker.addEventListener('statechange', () => {
          window.attempt = worker.state
        })
      },
      { once: true },
    )
    await registration.update()
  })
  await page.waitForFunction(() => window.attempt === 'redundant')
  assert.ok(blocked)
  fail = false
  assert.equal(
    await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting),
    false,
  )
  await context.setOffline(true)
  const second = await context.newPage()
  await second.goto(url)
  assert.equal(await second.locator('#version span').textContent(), 'v2.10.0')
  await context.setOffline(false)
  console.log('Survived failed asset and offline cold launch with two tabs')
  await promote(candidate, '2.11.1', second)
  assert.equal(await read('profile'), null)
  assert.deepEqual(await read('sandbox'), fixtures.sandbox)
  await context.setOffline(true)
  await page.reload()
  await ready()
  const offline = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0])
    const entries = await cache.keys()
    const missing = []
    for (const request of entries) {
      const response = await fetch(request)
      if (response.status !== 200 || response.redirected) missing.push(request.url)
    }
    const bytes = await fetch('moon.mp3', { headers: { Range: 'bytes=0-1' } })
    return {
      count: entries.length,
      missing,
      code: bytes.status,
      length: (await bytes.arrayBuffer()).byteLength,
    }
  })
  assert.deepEqual(offline, { count: candidate.files.length, missing: [], code: 206, length: 2 })
  await tap('device')
  const before = await download('previous')
  assert.deepEqual(JSON.parse(before).saves, exported.saves)
  console.log('Verified every cached entry, audio range and pre-update export offline')
  await tap('back')
  await tap('start')
  await state('ready')
  const live = await read('save')
  assert.equal(live.rules, undefined)
  assert.equal(live.log.partial, true)
  assert.deepEqual(live.objective, fixtures.live.objective)
  assert.deepEqual(live.rewards, fixtures.live.rewards)
  assert.deepEqual(live.battle.enemies, fixtures.live.battle.enemies)
  await tap('pause')
  await tap('menu')
  await tap('sandbox')
  await state('resume')
  await tap('continue-sandbox')
  await state('pause')
  await tap('menu')
  assert.deepEqual((await read('sandbox')).mythics, fixtures.sandbox.mythics)
  await tap('fresh')
  await tap('new')
  await state('ready')
  const fresh = await read('save')
  assert.equal(fresh.rules, 211)
  assert.equal(fresh.hero, 'hero')
  assert.deepEqual(fresh.pacts, initial.armory.pacts)
  assert.equal(fresh.spellbook.gear.weapon, 'astrolabe')
  assert.deepEqual(
    Object.entries(fresh.spellbook.mods)
      .filter(([, n]) => n)
      .sort(),
    [
      ['fork', 1],
      ['velocity', 1],
    ],
  )
  await tap('pause')
  await tap('menu')
  await tap('device')
  const current = await download('export')
  const restored = decodeBackup(current.toString())
  await upload(current)
  assert.deepEqual(await read('save'), restored.save)
  assert.deepEqual(await read('profile'), restored.profile)
  console.log('Resumed both slots, started fresh, exported and restored 2.11 offline')
  await context.setOffline(false)
  await promote(old, '2.10.0')
  await tap('device')
  await upload(before)
  assert.deepEqual(await read('save'), exported.saves.save)
  assert.deepEqual(await read('sandbox'), exported.saves.sandbox)
  await context.setOffline(true)
  await page.reload()
  await tap('start')
  await state('ready')
  assert.deepEqual((await read('save')).objective, fixtures.live.objective)
  assert.deepEqual(errors, [])
  console.log('Restored pre-update backup on 2.10 and resumed the original wave offline')
} finally {
  await browser.close()
  server.close()
}
