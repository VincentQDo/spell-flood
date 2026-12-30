// A tiny standalone manifest allows opening the art rehearsal from disk,
// without a web server, game bundle, network request or access to saves.
import { readFile, writeFile } from 'node:fs/promises'
import { bosses, creatures } from '../src/encounterPoses.js'
import { motionClips } from '../src/motionLibrary.js'
import { clipMeta } from '../src/moonwell.js'

const root = new URL('../art/moonwell/', import.meta.url)
const catalog = async file => JSON.parse(await readFile(new URL('atlas/' + file, root), 'utf8'))
const hazards = await catalog('hazards/frames.json')
const sites = await catalog('world/catalog.json')
const encounters = []
const strips = {}
const add = key => {
  const { w, h, ms } = clipMeta(key)
  strips[key] = { w, h, ms, ...(motionClips[key] ? { motion: true } : {}) }
  return key
}

for (const [name, boss] of Object.entries(bosses)) {
  const poses = {}
  for (const [pose, key] of Object.entries(boss)) if (pose !== 'size') poses[pose] = add(key)
  const pair = Object.entries(hazards).filter(([, row]) => {
    const creature = row.creature.toLowerCase().replaceAll(' ', '-')
    return boss.movement.endsWith('-' + creature + '-02-movement')
  }).sort(([a], [b]) => a.localeCompare(b))
  if (pair.length !== 2) throw Error('Expected two signature poses for ' + name)
  const warnings = pair.map(([file, row]) => ({
    key: add('hazards/' + file.slice(0, -4)), shapes: row.hitAreas,
  }))
  encounters.push({ name: pair[0][1].creature, poses, warnings })
}

const mobs = creatures.map(name => ({
  name: name.replaceAll('-', ' '),
  action: add('mobs/strips/' + name + '-action'),
  defeat: add('mobs/strips/' + name + '-defeat'),
}))
add('effects/strips/fx-55-spirit-antlers')
const landmarks = sites.filter(s => s.tags.includes('World event') && s.frames === 1).map(s => {
  const key = 'world/' + s.file.slice(0, -4)
  return { name: s.title, key: add(key), aura: add(key + '-aura') }
})
let output = '// Generated with node scripts/rehearsal-data.mjs\nconst study = {\n'
for (const [key, list] of Object.entries({ encounters, mobs, landmarks })) {
  output += '  ' + key + ': [\n' + list.map(row => '    ' + JSON.stringify(row) + ',').join('\n') + '\n  ],\n'
}
output += '  strips: {\n'
for (const [key, row] of Object.entries(strips))
  output += '    ' + JSON.stringify(key) + ': ' + JSON.stringify(row) + ',\n'
await writeFile(new URL('rehearsal-data.js', root), output + '  },\n}\n')
