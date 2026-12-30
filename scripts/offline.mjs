// Stamp a worker with the exact production asset list, including Phaser-loaded
// art, dynamically selected songs, the launcher icons and third-party credits.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// The art archive stays in source control. Only Orin ships in game builds.
for (const folder of ['skills', 'sprites']) {
  for (const hero of ['knightess', 'kitsune', 'tempest', 'ranger'])
    fs.rmSync(path.join('dist', folder, hero + '.png'), { force: true })
}

const worker = fs.readFileSync('scripts/worker.js', 'utf8')
const digest = createHash('sha256').update(worker)
const files = fs
  .readdirSync('dist', { recursive: true })
  .filter((file) => file !== 'sw.js' && fs.statSync(path.join('dist', file)).isFile())
  .map((file) => file.split(path.sep).join('/'))
  .sort()
for (const file of files) digest.update(file).update(fs.readFileSync(path.join('dist', file)))
const revision = digest.digest('hex').slice(0, 20)
const preamble =
  'const revision = ' + JSON.stringify(revision) + '\nconst files = ' + JSON.stringify(files) + '\n'
fs.writeFileSync('dist/sw.js', preamble + worker)
console.log('Offline cache', revision, files.length, 'files')
