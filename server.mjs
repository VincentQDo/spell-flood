// Local static server. The ready-to-play download needs only Node and dist/.
import { createServer } from 'node:http'
import { createReadStream, readdirSync, statSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
}

// Only regular files in the build can be requested. Never resolve a URL
// against the working directory or follow a symlink into the project.
const files = new Map()
function index(dir, prefix = '/') {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const path = join(dir, entry.name)
    const url = prefix + entry.name
    if (entry.isDirectory()) index(path, url + '/')
    else if (entry.isFile()) files.set(url, path)
  }
}
const root = fileURLToPath(new URL('./dist/', import.meta.url))
if (statSync(root, { throwIfNoEntry: false })?.isDirectory()) index(root)
if (!files.has('/index.html') || !files.has('/sw.js')) {
  console.error(
    'Missing dist build. Run npm ci and npm start in the source project, or extract the complete local ZIP.',
  )
  process.exit(1)
}
files.set('/', files.get('/index.html'))

// Media players, especially on iOS, probe an MP3 with a single byte range.
function byteRange(header, size) {
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(header)
  if (!parts || (!parts[1] && !parts[2])) return null
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]))
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1
  return start <= end ? { start, end } : null
}

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD')
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
  let path
  try {
    path = files.get(decodeURIComponent(req.url.split('?', 1)[0]))
  } catch {
    return res.writeHead(400).end()
  }
  if (!path) return res.writeHead(404).end()
  const size = statSync(path, { throwIfNoEntry: false })?.size
  if (size == null) return res.writeHead(404).end()
  const headers = {
    'Content-Type': types[extname(path)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    'Accept-Ranges': 'bytes',
    'Content-Length': size,
  }
  let range
  if (req.headers.range && req.method === 'GET') {
    range = byteRange(req.headers.range, size)
    if (!range) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end()
    headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + size
    headers['Content-Length'] = range.end - range.start + 1
  }
  res.writeHead(range ? 206 : 200, headers)
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(path, range)
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
})

const lan = process.argv.includes('--lan')
const port = Number(process.env.PORT || 3000)
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('Invalid PORT. Use a number from 1 to 65535.')
  process.exit(1)
}
server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? 'Port ' + port + ' is busy. Stop the other server or set PORT.'
      : error.message,
  )
  process.exitCode = 1
})
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  const actualPort = server.address().port
  console.log('Spell Flood  http://localhost:' + actualPort + '/')
  if (lan) {
    for (const address of Object.values(networkInterfaces()).flat()) {
      if (address.family === 'IPv4' && !address.internal)
        console.log('Same network  http://' + address.address + ':' + actualPort + '/')
    }
    console.log('LAN play uses HTTP. Use HTTPS on your phone for offline installation.')
  }
  console.log('Press Ctrl+C to stop.')
})
