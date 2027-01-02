import { createReadStream, lstatSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
}

// Use request paths only as lookup keys. Never join user input to a disk path.
export function indexFiles(root) {
  const files = new Map()
  function visit(directory, prefix) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
      const path = join(directory, entry.name)
      const url = prefix + entry.name
      if (entry.isDirectory()) visit(path, url + '/')
      else if (entry.isFile()) files.set(url, path)
    }
  }

  if (lstatSync(root, { throwIfNoEntry: false })?.isDirectory()) visit(root, '/')
  return files
}

function indexBuild(root) {
  const files = indexFiles(root)
  if (!files.has('/index.html') || !files.has('/sw.js')) {
    throw new Error(
      'Missing dist build. Run npm ci and npm start in the source project, or extract the complete local ZIP.',
    )
  }
  files.set('/', files.get('/index.html'))
  return files
}

// iOS probes audio with a range request. Both endpoints are inclusive.
function parseByteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header)
  if (!match) return null
  const [, first, last] = match
  if (!first && !last) return null

  // A missing first byte means "the last N bytes" of the file.
  const start = first ? Number(first) : Math.max(0, size - Number(last))
  const end = first && last ? Math.min(size - 1, Number(last)) : size - 1
  return start <= end ? { start, end } : null
}

export function sendFile(req, res, path) {
  const file = lstatSync(path, { throwIfNoEntry: false })
  if (!file?.isFile()) return res.writeHead(404).end()

  const headers = {
    'Content-Type': contentTypes[extname(path)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    'Accept-Ranges': 'bytes',
    'Content-Length': file.size,
  }
  if (req.method === 'HEAD') return res.writeHead(200, headers).end()

  let range
  if (req.headers.range) {
    range = parseByteRange(req.headers.range, file.size)
    if (!range) return res.writeHead(416, { 'Content-Range': `bytes */${file.size}` }).end()
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${file.size}`
    headers['Content-Length'] = range.end - range.start + 1
  }

  res.writeHead(range ? 206 : 200, headers)
  const stream = createReadStream(path, range)
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
}

export function createGameServer(root) {
  const files = indexBuild(resolve(root))
  return createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    }

    let url
    try {
      url = decodeURIComponent(req.url.split('?', 1)[0])
    } catch {
      return res.writeHead(400).end()
    }
    const path = files.get(url)
    if (!path) return res.writeHead(404).end()
    sendFile(req, res, path)
  })
}
