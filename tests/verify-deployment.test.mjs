import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { verifyDeployment } from '../scripts/verify-deployment.mjs'
import { createGameServer } from '../server/static-site.mjs'

const manifest = {
  name: 'Spell Flood',
  start_url: './',
  scope: './',
  display: 'standalone',
  icons: [192, 512].map((n) => ({
    sizes: n + 'x' + n,
    type: 'image/png',
    src: 'icons/spell-' + n + '.png',
  })),
}

async function fixture(t, overrides = {}) {
  const root = await mkdtemp(join(tmpdir(), 'spell-check-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const files = {
    'index.html':
      '<link href="./manifest.webmanifest"><link href="./assets/test.css"><script src="./assets/test.js"></script>',
    'rewards.html':
      '<link href="./manifest.webmanifest"><link href="./assets/test.css"><script src="./assets/test.js"></script>',
    'manifest.webmanifest': JSON.stringify(manifest),
    'icons/spell-192.png': 'small',
    'icons/spell-512.png': 'large',
    'assets/test.js': 'const game = true',
    'assets/test.css': 'body{}',
    'moonwell/mobs.pack': Buffer.from([255, 0, 1, 99]),
    'NOTICES.txt': 'Attribution',
    ...overrides,
  }
  const worker = '// fixture worker\n'
  const names = Object.keys(files).sort()
  const hash = createHash('sha256').update(worker)
  for (const name of names) {
    await mkdir(join(root, dirname(name)), { recursive: true })
    await writeFile(join(root, name), files[name])
    hash.update(name).update(files[name])
  }
  const rev = hash.digest('hex').slice(0, 20)
  await writeFile(
    join(root, 'sw.js'),
    'const revision = "' + rev + '"\nconst files = ' + JSON.stringify(names) + '\n' + worker,
  )
  return root
}

test('verify the complete build and reject stale inventory or contents', async (t) => {
  const root = await fixture(t)
  assert.equal((await verifyDeployment({ root })).count, 10)
  await writeFile(join(root, 'assets/test.js'), 'const changed = true')
  await assert.rejects(verifyDeployment({ root }), /Stale offline cache revision/)
  await writeFile(join(root, 'assets/new.js'), 'new')
  await assert.rejects(verifyDeployment({ root }), /inventory differs/)
})

test('reject accidental publishing of private files even if indexed by the worker', async (t) => {
  for (const name of [
    '.env',
    'assets/backup.js.map',
    'saves.json',
    'credentials.txt',
    'admin.html',
  ]) {
    const root = await fixture(t, { [name]: 'private' })
    await assert.rejects(verifyDeployment({ root }), /Unexpected dist entry/)
  }
  const root = await fixture(t)
  await symlink(join(root, 'index.html'), join(root, 'assets/link.js'))
  await assert.rejects(verifyDeployment({ root }), /Unexpected dist entry/)
  const leaked = await fixture(t, { 'assets/test.js': 'const VERCEL_TOKEN = "never-print-me"' })
  await assert.rejects(verifyDeployment({ root: leaked }), {
    message: 'Possible credential in assets/test.js',
  })
})

test('verify app scope, launcher icons and local HTML links', async (t) => {
  for (const patch of [{ scope: '/' }, { icons: manifest.icons.slice(0, 1) }]) {
    const root = await fixture(t, {
      'manifest.webmanifest': JSON.stringify({ ...manifest, ...patch }),
    })
    await assert.rejects(verifyDeployment({ root }), /manifest|icon/)
  }
  for (const page of ['index.html', 'rewards.html']) {
    const root = await fixture(t, {
      [page]: '<script src="https://elsewhere.invalid/x.js"></script>',
    })
    await assert.rejects(verifyDeployment({ root }), /asset in the HTML/)
  }
})

test('do not request external plain HTTP or URLs carrying credentials', async () => {
  for (const url of [
    'file:///tmp',
    'http://remote.invalid',
    'https://foo:secret@remote.invalid',
    'https://remote.invalid/?token=secret',
  ]) {
    await assert.rejects(verifyDeployment({ url }), {
      message: 'Expected an HTTPS base URL without credentials, query or fragment',
    })
  }
})

test('hosted verification requests the scope root and checks actual media bytes and MIME types', async (t) => {
  const root = await fixture(t)
  const serve = createGameServer(root)
  let mode = 'ok'
  const hits = []
  const server = createServer(async (req, res) => {
    hits.push(req.url)
    if (!req.url.startsWith('/game/')) return res.writeHead(404).end()
    req.url = req.url.slice('/game'.length)
    if (req.url === '/index.html') return res.writeHead(307, { location: '/game/' }).end()
    if (req.url === '/moonwell/mobs.pack') {
      if (mode === 'auth') return res.writeHead(302, { location: '/login' }).end()
      if (mode === 'stale')
        return res.writeHead(200, { 'Content-Type': 'application/octet-stream' }).end('stale')
    }
    if (mode === 'mime' && req.url === '/sw.js') {
      return res
        .writeHead(200, { 'Content-Type': 'text/html' })
        .end(await readFile(join(root, 'sw.js')))
    }
    serve.emit('request', req, res)
  })
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/game'
  assert.equal((await verifyDeployment({ root, url })).count, 10)
  assert.ok(hits.includes('/game/'))
  assert.ok(!hits.includes('/game/index.html'))
  mode = 'auth'
  await assert.rejects(verifyDeployment({ root, url }), /HTTP 302/)
  assert.ok(!hits.includes('/login'))
  mode = 'stale'
  await assert.rejects(verifyDeployment({ root, url }), /Content mismatch/)
  mode = 'mime'
  await assert.rejects(verifyDeployment({ root, url }), /MIME type/)
})
