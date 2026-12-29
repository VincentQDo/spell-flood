// Package the production build and just the Node files needed to serve it.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serverSettings } from '../server/settings.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = path.join(root, 'release', 'Spell-Flood-Local')
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const { port } = serverSettings([], {})

function write(name, text) {
  fs.writeFileSync(path.join(output, name), text)
}

function windowsLauncher(command) {
  return [
    '@echo off',
    'cd /d "%~dp0" || exit /b 1',
    command + ' %*',
    'if errorlevel 1 pause',
    '',
  ].join('\r\n')
}

const scripts = { start: 'node server.mjs', lan: 'node server.mjs --lan' }
const files = ['dist', 'server.mjs', 'server/settings.mjs', 'server/static-site.mjs', 'HOSTING.md']
for (const name of [...files, 'dist/index.html', 'dist/sw.js']) {
  fs.accessSync(path.join(root, name))
}

// Remove stale build assets from the previous package, leaving other releases alone.
fs.rmSync(output, { recursive: true, force: true })
for (const name of files) {
  fs.cpSync(path.join(root, name), path.join(output, name), {
    recursive: true,
    filter: (file) => !path.basename(file).startsWith('.') && !fs.lstatSync(file).isSymbolicLink(),
  })
}

// The release starts private even if the developer normally plays over Wi-Fi.
write('server.config.json', JSON.stringify({ port, lan: false }, null, 2) + '\n')
write(
  'package.json',
  JSON.stringify({ name: 'spell-flood-local', version, private: true, scripts }, null, 2) + '\n',
)
write('Play.cmd', windowsLauncher(scripts.start))
write('Play on LAN.cmd', windowsLauncher(scripts.lan))
write(
  'README.txt',
  `Spell Flood ${version}

Extract the entire ZIP. Install Node.js 24 from https://nodejs.org/.
The game is already built. No npm install is needed.

On this computer
  Double-click Play.cmd on Windows or run node server.mjs in this folder.
  Open the printed address in your browser.

On a phone or another device on the same trusted network
  Double-click Play on LAN.cmd on Windows or run node server.mjs --lan.
  Open the Phone address for your Wi-Fi or Ethernet adapter on the other device.
  Leave the computer awake and the terminal open. Press Ctrl+C to stop.

To use port 4000 once, run node server.mjs --lan --port 4000.
To keep your settings, edit port and lan in server.config.json and restart.
Changing address or port changes where the browser stores your saves.
Export a backup first from Settings > Saves.

LAN HTTP supports play. Offline installation on a phone requires HTTPS.
See HOSTING.md for details.
`,
)
console.log('Local package ready in ' + output)
