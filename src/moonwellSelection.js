// The source library contains paintings and design studies as well as sprites.
// A runtime key is relative to art/moonwell/atlas, without the PNG extension.
const landmarks = /\/(verdant-oath|prism-spring|caldera-altar|petal-throne|vesper-well)(-aura)?$/
export function selection(key) {
  if (/^icons\/(hud|menu)\/weapons\/(?!astrolabe$)/.test(key)) return 'reference'
  if (/^ui\/sigils\/(?!(starfall|dash|nova)$)/.test(key)) return 'reference'
  if (/^ui\/cooldown\/(forest|rose)\//.test(key)) return 'reference'
  if (key.startsWith('bolts/') && !key.startsWith('bolts/astrolabe/')) return 'reference'
  if (key.startsWith('effects/strips/skill-') && !key.startsWith('effects/strips/skill-orin-'))
    return 'reference'
  if (/^effects\/motion\/(dash|aura)-(?!orin$)/.test(key)) return 'reference'
  if (/^effects\/sheets\/1[0-3]-/.test(key)) return 'reference'
  if (/^effects\/motion\/crest-(eclipse|wyrm)$/.test(key)) return 'rehearsal'
  if (key.startsWith('world/')) return landmarks.test(key) ? 'game' : 'reference'
  if (/^effects\/strips\/fx-(52|53|55)-/.test(key)) return 'rehearsal'
  if (/^mobs\/strips\/M(04|08|12|16)-/.test(key)) return 'rehearsal'
  if (key.startsWith('bosses/') && !/^bosses\/strips\/B0[14]-/.test(key)) return 'rehearsal'
  if (key.startsWith('hazards/') && !key.startsWith('hazards/strips/H01-')) return 'rehearsal'
  if (key.endsWith('/fx-32-silkstep')) return 'reference'
  if (/^(ui|icons)\//.test(key)) return 'interface'
  // HeroRig paints equipped poses from local pieces. Old strip timings remain available.
  return /^(bolts|effects|mobs|bosses|hazards)\//.test(key) ? 'game' : 'reference'
}

// UI strips need independent, synchronous URLs for CSS. Group the remaining
// PNGs by play context so the PWA can cache compressed bytes in a few requests.
export function packFor(key) {
  if (key.startsWith('effects/motion/')) return 'accents'
  const end = key.indexOf('/')
  const group = key.slice(0, end)
  if (group === 'heroes' || group === 'bolts' || group === 'loadouts') {
    return group + '-' + key.slice(end + 1, key.indexOf('/', end + 1))
  }
  if (group === 'effects') {
    if (key.includes('/skill-')) return 'skills'
    if (key.includes('/particles/')) return 'particles'
  }
  return group
}
