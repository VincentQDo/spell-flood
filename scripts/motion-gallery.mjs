// The field guide can be opened from a checkout or as a single offline HTML.
// Ship both revisions at their original resolution for a faithful A/B preview.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { motionClips } from '../src/motionLibrary.js'
import { selection } from '../src/moonwellSelection.js'
import library from '../art/moonwell/library.json' with { type: 'json' }
import previous from '../art/moonwell/runtime.json' with { type: 'json' }

const root = new URL('../art/motion/', import.meta.url)
const read = (path) => readFileSync(new URL(path, root))
const old = new Map(library.items.map((row) => [row.path.slice(6, -4), row]))
const groups = new Map()
const colors = {
  Orin: '#bc9aff',
  Briar: '#97eca1',
  Valka: '#ffd479',
  Yuzu: '#ff99ca',
  Raik: '#63ddff',
  Oathbreaker: '#ff956a',
  'Eclipse Moth': '#e8a5ff',
  'Thunder Wyrm': '#64e7f9',
  'Ash King': '#ff799f',
}
const source = 'concepts/'
const plates = [
  ['Hero signatures', source + '01-signatures.png'],
  ['Boss encounters', source + '02-bosses.png'],
  ['Elemental impacts', source + '03-impact.png'],
]

for (const [key, row] of Object.entries(motionClips)) {
  const ref = old.get(key)
  const [type, folder, action] = key.split('/')
  let section,
    group = key,
    name,
    actor,
    dir = '',
    note = row.note ?? ref?.note
  if (type === 'heroes' || type === 'loadouts') {
    section = type === 'heroes' ? 'Heroes' : 'Weapons'
    dir = ref.direction
    actor = ref.actor
    name = ref.weapon || ref.title.split(' · ')[1]
    note = note
      .split(
        /(?: Hold for| Main release| Release on| Three star pulses| Release at| Three discharges)/,
      )[0]
      .replace(/,? with the first.*frame 5\./, '.')
    group = key.slice(0, -dir.length - 1)
  } else if (type === 'bosses') {
    section = 'Bosses'
    ;[actor, name] = ref.title.split(' · ')
  } else {
    section = folder === 'particles' ? 'Particles' : folder === 'motion' ? 'Signatures' : 'Effects'
    const fields = row.title.split(' / ')
    actor = fields.length > 1 ? fields[0] : section === 'Particles' ? 'Particle' : 'Spell FX'
    name = fields.at(-1)
  }
  if (!groups.has(group)) {
    const slug = group.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    groups.set(group, {
      id: slug,
      section,
      actor,
      name,
      note,
      color: colors[actor] ?? '#76eada',
      use: selection(key),
      tracks: {},
    })
  }
  const track = ({ w, h, ms }) => ({ w, h, ms })
  groups.get(group).tracks[dir] = {
    key,
    ...track(row),
    old: previous[key] ? track(previous[key]) : null,
    release: row.releaseFrame,
    preview: row.previewFrame ?? Math.floor(row.n * 0.48),
  }
}
const data = { plates, items: [...groups.values()] }
const catalog = 'window.motion = ' + JSON.stringify(data) + '\n'
writeFileSync(new URL('catalog.js', root), catalog)
console.log(groups.size, 'boards for', Object.keys(motionClips).length, 'strips')
if (process.argv.includes('--portable')) {
  mkdirSync('release', { recursive: true })
  const url = (file) =>
    'data:' +
    (file.endsWith('woff2') ? 'font/woff2' : 'image/png') +
    ';base64,' +
    read(file).toString('base64')
  const sources = {}
  for (const key in motionClips) {
    sources[key + '.png'] = url(key + '.png')
    if (previous[key]) {
      const path = '../moonwell/atlas/' + key + '.png'
      sources[path] = url(path)
    }
  }
  for (const [, file] of plates) sources[file] = url(file)
  const css = read('studio.css')
    .toString()
    .replace(/\.\.\/moonwell\/fonts\/[\w.-]+\.woff2/g, url)
  let html = read('index.html')
    .toString()
    .replace('<link rel="stylesheet" href="studio.css">', () => '<style>' + css + '</style>')
  for (const file of ['catalog.js', 'sheets.js', 'studio.js']) {
    const script =
      file === 'catalog.js' ? catalog + 'window.files = ' + JSON.stringify(sources) : read(file)
    html = html.replace(`<script src="${file}"></script>`, () => '<script>' + script + '</script>')
  }
  const licenses = ['jersey', 'grotesk']
    .map((key) => read('../moonwell/fonts/' + key + '-OFL.txt'))
    .join('\n')
  writeFileSync('release/Afterglow.html', html + '\n<!--\n' + licenses + '\n-->\n')
}
