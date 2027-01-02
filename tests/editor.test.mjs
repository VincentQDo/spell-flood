import assert from 'node:assert/strict'
import { request } from 'node:http'
import test from 'node:test'
import { editorPort, startEditor } from '../server/editor.mjs'
import { createGameServer } from '../server/static-site.mjs'

test('the editor has no LAN flag and accepts only valid local ports', () => {
  assert.equal(editorPort([]), 4174)
  assert.equal(editorPort(['--port', '4159']), 4159)
  for (const args of [['--lan'], ['--host', '0.0.0.0'], ['--port', '99999'], ['-p', '2e3']])
    assert.throws(() => editorPort(args))
})

test('only a direct loopback request can read the editor and its assets', async (t) => {
  const files = new Map([
    ['/admin', Buffer.from('editor')],
    ['/assets/private.js', Buffer.from('test')],
  ])
  const server = await startEditor(0, files)
  t.after(() => server.close())
  const { address, port } = server.address()
  assert.equal(address, '127.0.0.1')
  const get = (path, headers, method = 'GET') =>
    new Promise((resolve, reject) => {
      const req = request({ host: address, port, path, headers, method }, (res) => {
        res.resume()
        resolve(res.statusCode)
      })
      req.on('error', reject)
      req.end()
    })
  for (const path of files.keys()) {
    assert.equal(await get(path), 200)
    assert.equal(await get(path, { host: 'localhost:' + port }, 'HEAD'), 200)
    for (const headers of [
      { host: 'elsewhere.example:' + port },
      { host: '127.0.0.1:1' },
      { origin: 'https://elsewhere.example' },
      { 'sec-fetch-site': 'cross-site' },
      { 'x-forwarded-host': 'example.test' },
      { 'x-forwarded-for': '127.0.0.1' },
      { forwarded: 'for=127.0.0.1' },
    ])
      assert.equal(await get(path, headers), 403)
    assert.equal(await get(path, {}, 'POST'), 405)
  }
  assert.equal(await get('/editor/index.html'), 404)
  assert.equal(await get('/server/editor.mjs'), 404)
})

test('the published game server has no editor entry or source', async (t) => {
  const game = createGameServer('dist')
  t.after(() => game.close())
  await new Promise((resolve) => game.listen(0, '127.0.0.1', resolve))
  for (const path of [
    '/admin',
    '/admin/',
    '/editor/index.html',
    '/editor/main.js',
    '/server/editor.mjs',
  ]) {
    const res = await fetch('http://127.0.0.1:' + game.address().port + path)
    assert.equal(res.status, 404, path)
  }
})

test('public browser bundles contain no editor tools or private settings', async () => {
  const { readFile, readdir } = await import('node:fs/promises')
  for (const name of await readdir('dist/assets')) {
    if (name.endsWith('.js')) {
      const script = await readFile('dist/assets/' + name, 'utf8')
      assert.ok(!script.includes('spell-flood.boss-sizes.1'), name)
      assert.ok(!script.includes('Boss workshop'), name)
    }
  }
})
