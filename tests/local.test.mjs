// Exercise the same dependency-free server as the ready-to-play ZIP.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { serverSettings } from '../server/settings.mjs'

test('saved port and LAN settings work without any launch flags', () => {
  assert.deepEqual(serverSettings([], {}, { port: 4210, lan: false }), {
    port: 4210,
    lan: false,
    host: '127.0.0.1',
  })
  assert.deepEqual(serverSettings([], {}, { port: 4210, lan: true }), {
    port: 4210,
    lan: true,
    host: '0.0.0.0',
  })
})

test('one-off flags override PORT and saved defaults without changing them', () => {
  const saved = { port: 4210, lan: false }
  const env = { PORT: '4211' }
  assert.equal(serverSettings([], env, saved).port, 4211)
  for (const args of [['--port', '4212'], ['--port=4212'], ['-p', '4212']]) {
    assert.deepEqual(serverSettings(['--lan', ...args], env, saved), {
      port: 4212,
      lan: true,
      host: '0.0.0.0',
    })
  }
  assert.equal(serverSettings(['--local'], {}, { ...saved, lan: true }).host, '127.0.0.1')
  assert.deepEqual(saved, { port: 4210, lan: false })
})

test('reject invalid ports, mistyped flags and ambiguous network settings', () => {
  const saved = { port: 4210, lan: false }
  for (const value of ['0', '65536', '1.5', '4000x', '1e3', '']) {
    assert.throws(() => serverSettings(['--port', value], {}, saved), /port/)
  }
  assert.throws(() => serverSettings([], { PORT: 'bad' }, saved), /PORT/)
  assert.throws(() => serverSettings([], {}, { ...saved, lan: 'false' }), /server.config.json/)
  assert.throws(() => serverSettings(['--lan', '--local'], {}, saved), /choose either/i)
  assert.throws(() => serverSettings(['--lna'], {}, saved), /Unknown option/)
})

test(
  'local server offers the complete PWA and byte ranges, and only serves dist',
  { timeout: 30000 },
  async (t) => {
    const root = new URL('../dist/', import.meta.url)
    const files = await readdir(root, { recursive: true })
    const child = spawn(process.execPath, ['server.mjs', '--local'], {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    t.after(() => child.kill())
    const [output] = await once(child.stdout, 'data')
    const port = output.toString().match(/localhost:(\d+)/)[1]
    const get = (url, options) => fetch('http://127.0.0.1:' + port + url, options)
    const page = await get('/?launch=home')
    assert.match(await page.text(), /<title>Spell Flood<\/title>/)
    const manifest = await get('/manifest.webmanifest')
    assert.match(manifest.headers.get('content-type'), /^application\/manifest\+json/)
    assert.equal((await manifest.json()).name, 'Spell Flood')
    const sw = await get('/sw.js')
    assert.match(sw.headers.get('content-type'), /javascript/)
    assert.match(sw.headers.get('cache-control'), /no-cache/)
    const worker = await sw.text()
    const offline = JSON.parse(worker.match(/^const files = (.*)$/m)[1])
    for (const name of offline) {
      assert.ok(files.includes(name))
      const res = await get('/' + name, { method: 'HEAD' })
      assert.equal(res.status, 200, name)
      assert.ok(Number(res.headers.get('content-length')) > 0, name)
    }
    const track = await readFile(new URL('fight.mp3', root))
    for (const [range, start, end] of [
      ['0-1', 0, 2],
      ['-12', track.length - 12, track.length],
      [track.length - 5 + '-', track.length - 5, track.length],
    ]) {
      const r = await get('/fight.mp3', { headers: { Range: 'bytes=' + range } })
      assert.equal(r.status, 206)
      assert.equal(
        r.headers.get('content-range'),
        'bytes ' + start + '-' + (end - 1) + '/' + track.length,
      )
      assert.deepEqual(Buffer.from(await r.arrayBuffer()), track.subarray(start, end))
    }
    assert.equal((await get('/fight.mp3', { headers: { Range: 'bytes=999999999-' } })).status, 416)
    for (const url of [
      '/server.mjs',
      '/server.config.json',
      '/server/settings.mjs',
      '/.git/config',
      '/..%2fpackage.json',
      '/src/main.js',
      '/dist/index.html',
    ]) {
      assert.equal((await get(url)).status, 404)
    }
    assert.equal((await get('/%', {})).status, 400)
    assert.equal((await get('/', { method: 'POST' })).status, 405)
  },
)
