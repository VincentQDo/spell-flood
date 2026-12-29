// One offline origin, shared across application versions and install locations.
const { app, BrowserWindow, Menu, nativeImage, protocol, screen, session, dialog } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const title = 'Spell Flood'
const origin = 'spell://game/'
// Keep the original Windows profile and app ID when the display title changes.
const profile = path.join(app.getPath('appData'), 'Spell Engineer')
fs.mkdirSync(profile, { recursive: true })
app.setPath('userData', profile)
app.setPath('sessionData', profile)
app.setAppUserModelId('SpellEngineer.Desktop')
protocol.registerSchemesAsPrivileged([
  { scheme: 'spell', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
])

const mime = {
  '.pack': 'application/octet-stream',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
}
const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self'", "media-src 'self'",
  "connect-src 'self'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'none'",
].join('; ')

function serveGame() {
  // Only allow files from this build. Never resolve user-provided paths on disk.
  const files = new Map()
  const root = path.join(__dirname, 'game')
  for (const name of fs.readdirSync(root, { recursive: true })) {
    if (!mime[path.extname(name)]) continue
    const url = new URL(name.split(path.sep).join('/'), origin)
    files.set(url.href, path.join(root, name))
  }

  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_wc, _perm, done) => done(false))
  ses.setPermissionCheckHandler(() => false)
  ses.webRequest.onBeforeRequest(({ url }, done) => {
    done({ cancel: !files.has(url) && !url.startsWith('data:') && !url.startsWith('blob:' + origin) })
  })
  ses.protocol.handle('spell', async (request) => {
    const file = files.get(request.url)
    if (!file || request.method !== 'GET') return new Response(null, { status: 404 })
    const headers = {
      'Content-Type': mime[path.extname(file)],
      'Content-Security-Policy': policy,
      'X-Content-Type-Options': 'nosniff',
    }
    const bytes = await fs.promises.readFile(file)
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '')
    // Chromium can seek into looping background tracks.
    if (range && file.endsWith('.mp3')) {
      const start = Number(range[1])
      const end = Math.min(range[2] ? Number(range[2]) : bytes.length - 1, bytes.length - 1)
      if (start > end) return new Response(null, { status: 416 })
      headers['Accept-Ranges'] = 'bytes'
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + bytes.length
      headers['Content-Length'] = String(end - start + 1)
      return new Response(bytes.subarray(start, end + 1), { status: 206, headers })
    }
    headers['Content-Length'] = String(bytes.length)
    return new Response(bytes, { headers })
  })
}

let win
async function launch() {
  Menu.setApplicationMenu(null)
  serveGame()
  const work = screen.getPrimaryDisplay().workAreaSize
  const scale = Math.min(1, (work.width - 32) / 1280, (work.height - 60) / 720)
  const sheet = nativeImage.createFromPath(path.join(__dirname, 'game', 'sprites', 'hero.png'))
  const side = sheet.getSize().height
  win = new BrowserWindow({
    title,
    icon: sheet.crop({ x: 0, y: 0, width: side, height: side }),
    backgroundColor: '#060929',
    width: Math.round(1280 * scale),
    height: Math.round(720 * scale),
    useContentSize: true,
    minWidth: 640,
    minHeight: 400,
    webPreferences: {
      sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, webviewTag: false, devTools: false,
    },
  })
  const wc = win.webContents
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.on('will-navigate', (event) => event.preventDefault())
  wc.on('before-input-event', (event, key) => {
    if (key.type !== 'keyDown' || key.isAutoRepeat) return
    if (key.key === 'F11' || (key.alt && key.key === 'Enter')) {
      event.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })
  await win.loadURL(origin + 'index.html')
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(launch).catch((err) => {
    dialog.showErrorBox(title, 'Extract the complete game folder and try again.\n' + err.message)
    app.quit()
  })
}
