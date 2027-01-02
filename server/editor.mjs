// This is a separate loopback-only process. No editor files are written to
// dist, public, the offline cache or the package served by npm run lan.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { resolve, extname } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { prepareMoonwell } from '../scripts/moonwell.mjs'
import { sendFile, indexFiles } from './static-site.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const loopback = '127.0.0.1'

function localRequest({ socket, headers }) {
  const { host, origin, 'sec-fetch-site': site } = headers
  const port = socket.localPort === 80 ? '' : ':' + socket.localPort
  return (
    socket.remoteAddress === loopback &&
    (host === loopback + port || host === 'localhost' + port) &&
    (!origin || origin === 'http://' + host) &&
    (!site || site === 'same-origin' || site === 'none') &&
    !Object.keys(headers).some((key) => /^(forwarded$|via$|x-forwarded-|x-real-ip$)/.test(key))
  )
}

export function editorPort(args = process.argv.slice(2)) {
  const { values } = parseArgs({ args, options: { port: { type: 'string', short: 'p' } } })
  const port = values.port ?? '4174'
  if (!/^\d+$/.test(port) || +port < 1 || +port > 65535)
    throw new Error('Use --port with a number from 1 to 65535.')
  return Number(port)
}

export async function buildEditor() {
  prepareMoonwell()
  // The preview and the fight share art, masks and drawing code. Only this
  // build substitutes the local practice scales and disables the PWA worker.
  const bundle = await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    define: { 'import.meta.env.PROD': 'false' },
    resolve: {
      alias: [{ find: './bossSize.js', replacement: resolve(root, 'editor/practiceSize.js') }],
    },
    build: {
      write: false,
      minify: false,
      rollupOptions: {
        input: ['index.html', 'editor/index.html', 'rewards.html'].map((file) =>
          resolve(root, file),
        ),
      },
    },
  })
  const files = new Map()
  for (const item of bundle.output) {
    const path = item.fileName === 'editor/index.html' ? '/admin' : '/' + item.fileName
    files.set(path, Buffer.from(item.type === 'asset' ? item.source : item.code))
  }
  files.set('/', files.get('/index.html'))
  return files
}

export async function startEditor(port, files) {
  files ??= await buildEditor()
  const art = indexFiles(resolve(root, 'public'))
  const site = createServer((req, res) => {
    if (!localRequest(req)) return res.writeHead(403).end()
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    const path = req.url.split('?', 1)[0]
    if (path === '/admin/') return res.writeHead(302, { Location: '/admin' }).end()
    if (art.has(path)) return sendFile(req, res, art.get(path))
    const file = files.get(path)
    if (!file) return res.writeHead(404).end()
    const type =
      {
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.woff2': 'font/woff2',
        '.html': 'text/html',
      }[extname(path)] ?? 'text/html'
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': file.length })
    res.end(req.method === 'HEAD' ? undefined : file)
  })
  site.listen(port, loopback)
  await once(site, 'listening')
  return site
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const port = editorPort()
    console.log('Building the local boss editor…')
    await startEditor(port)
    console.log('Boss editor   http://' + loopback + ':' + port + '/admin')
    console.log('Only on this computer. Press Ctrl+C to stop.')
  } catch (error) {
    console.error(
      error.code === 'EADDRINUSE'
        ? 'Port is busy. Try npm run editor -- --port 4175'
        : error.message,
    )
    process.exitCode = 1
  }
}
