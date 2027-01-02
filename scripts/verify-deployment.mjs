// Compare the actual offline inventory with the files going to the static host.
// The optional URL repeats the check as an anonymous player, without redirects.
import { createHash } from 'node:crypto'
import { lstat, readFile, readdir } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const types = {
  '.html': ['text/html'],
  '.webmanifest': ['application/manifest+json', 'application/json'],
  '.js': ['text/javascript', 'application/javascript'],
  '.css': ['text/css'],
  '.txt': ['text/plain'],
  '.mp3': ['audio/mpeg', 'audio/mp3'],
  '.woff2': ['font/woff2', 'application/font-woff2'],
  '.png': ['image/png'],
  '.pack': ['application/octet-stream', 'binary/octet-stream'],
}

// Keep the deployable formats explicit. A file in public/ can otherwise make
// it into *both* dist/ and the offline inventory without any warning.
const allowed = [
  /^(index\.html|rewards\.html|manifest\.webmanifest|NOTICES\.txt|sw\.js)$/,
  /^assets\/[\w-]+\.(js|css|woff2)$/,
  /^(bolts|dawn|night)\.png$/,
  /^(eclipse|fight|moon|rift)\.mp3$/,
  /^sfx\/[\w-]+\.mp3$/,
  /^moonwell\/[\w-]+\.pack$/,
  /^(arena|icons|moonwell|perks|skills|sprites)(\/[\w-]+)*\/[\w-]+\.png$/,
]

// Defense in depth for accidental credential copies in text. Never echo
// matched content, source lines, arbitrary filenames or user-provided URLs.
const secrets = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /https?:\/\/[^\s/"'@]+:[^\s/"'@]+@/i,
  /\b(?:gh[pousr]_|github_pat_|npm_|vcp_|nfp_)[A-Za-z0-9_-]{20,}/,
  /\b(?:vercel_token|netlify_auth_token|cloudflare_api_token|forgejo_token|[\w-]*accesskey)["']?\s*[=:]/i,
]

function check(ok, reason) {
  if (!ok) throw new Error(reason)
}

async function inventory(root) {
  check((await lstat(root)).isDirectory(), 'Expected a dist directory')
  const files = []
  async function visit(prefix) {
    for (const entry of await readdir(join(root, prefix), { withFileTypes: true })) {
      const path = prefix + entry.name
      if (entry.isDirectory() && /^[\w-]+$/.test(entry.name)) await visit(path + '/')
      else {
        check(entry.isFile() && allowed.some((rule) => rule.test(path)), 'Unexpected dist entry')
        files.push(path)
      }
    }
  }
  await visit('')
  return files.sort()
}

function validateShell(html, manifest, files) {
  check(
    manifest?.name === 'Spell Flood' &&
      Array.isArray(manifest.icons) &&
      manifest.start_url === './' &&
      manifest.scope === './' &&
      ['standalone', 'fullscreen'].includes(manifest.display),
    'Invalid app manifest or scope',
  )
  for (const size of ['192x192', '512x512']) {
    check(
      manifest.icons?.some((icon) => icon.sizes === size && icon.type === 'image/png'),
      'Missing launcher icon size ' + size,
    )
  }
  for (const icon of manifest.icons) check(files.includes(icon.src), 'Missing launcher icon')
  const refs = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)]
    .map((match) => match[1].replace(/^\.\//, ''))
    .filter((path) => !path.startsWith('data:'))
  check(
    refs.includes('manifest.webmanifest') &&
      refs.some((path) => path.endsWith('.js')) &&
      refs.some((path) => path.endsWith('.css')) &&
      refs.every((path) => files.includes(path)),
    'Missing or external asset in the HTML shell',
  )
}

function hostingBase(value) {
  const base = URL.parse(value)
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(base?.hostname)
  check(
    base &&
      !base.username &&
      !base.password &&
      !base.search &&
      !base.hash &&
      (base.protocol === 'https:' || (local && base.protocol === 'http:')),
    'Expected an HTTPS base URL without credentials, query or fragment',
  )
  if (!base.pathname.endsWith('/')) base.pathname += '/'
  return base
}

async function verifyRemote(root, files, base) {
  // Scope root is the PWA's canonical shell. Some hosts redirect index.html.
  const queue = files.slice()
  const stop = new AbortController()
  async function worker() {
    while (queue.length) {
      const file = queue.shift()
      const url = new URL(file === 'index.html' ? '' : file, base)
      const response = await fetch(url, {
        redirect: 'manual',
        cache: 'no-cache',
        credentials: 'omit',
        signal: AbortSignal.any([stop.signal, AbortSignal.timeout(20000)]),
      })
      const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
      check(response.status === 200, file + ' returned HTTP ' + response.status)
      check(types[extname(file)].includes(type), 'Unexpected MIME type for ' + file)
      check(response.headers.get('vary') !== '*', 'Uncacheable response for ' + file)
      const bytes = await readFile(join(root, file))
      check(
        bytes.equals(new Uint8Array(await response.arrayBuffer())),
        'Content mismatch for ' + file,
      )
    }
  }
  try {
    await Promise.all(Array.from({ length: 4 }, worker))
  } finally {
    // Stop the other requests if a single file points at a bad deployment.
    stop.abort()
  }
}

export async function verifyDeployment({ root = 'dist', url } = {}) {
  const base = url === undefined ? null : hostingBase(url)
  const files = await inventory(root)
  for (const required of [
    'index.html',
    'rewards.html',
    'manifest.webmanifest',
    'NOTICES.txt',
    'sw.js',
  ]) {
    check(files.includes(required), 'Missing ' + required)
  }
  const worker = await readFile(join(root, 'sw.js'), 'utf8')
  const header = /^const revision = "([a-f0-9]{20})"\nconst files = (.+)\n/.exec(worker)
  check(header, 'Missing offline cache inventory')
  const assets = files.filter((file) => file !== 'sw.js')
  check(header[2] === JSON.stringify(assets), 'Offline cache inventory differs from dist')
  const revision = createHash('sha256').update(worker.slice(header[0].length))
  for (const file of files) {
    const bytes = await readFile(join(root, file))
    check(bytes.length, 'Empty file ' + file)
    if (/\.(html|webmanifest|js|css|txt)$/.test(file)) {
      const text = bytes.toString('utf8')
      check(!secrets.some((pattern) => pattern.test(text)), 'Possible credential in ' + file)
    }
    if (file !== 'sw.js') revision.update(file).update(bytes)
  }
  check(revision.digest('hex').slice(0, 20) === header[1], 'Stale offline cache revision')
  let manifest
  try {
    manifest = JSON.parse(await readFile(join(root, 'manifest.webmanifest'), 'utf8'))
  } catch {
    throw new Error('Invalid app manifest')
  }
  for (const page of ['index.html', 'rewards.html']) {
    validateShell(await readFile(join(root, page), 'utf8'), manifest, files)
  }
  if (base) await verifyRemote(root, files, base)
  return { count: files.length, revision: header[1] }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2)
    check(args.length <= 1, 'Usage: node scripts/verify-deployment.mjs [HTTPS_BASE_URL]')
    const { count, revision } = await verifyDeployment({ url: args[0] })
    console.log(
      'Verified',
      count,
      args.length ? 'local and hosted files' : 'local files',
      '· cache',
      revision,
    )
  } catch (error) {
    console.error('Deployment check failed.', error.code ?? error.message)
    process.exitCode = 1
  }
}
