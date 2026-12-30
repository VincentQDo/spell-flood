// The same catalogue powers the campaign, editor, save validation and Grimoire.
const tiers = {
  normal: [
    ['fork', 'Fork', 10, 'Fire three bolts in a fan. Each extra rank adds one bolt.'],
    ['power', 'Power', 10, 'Deal 15% more damage per rank.'],
    ['haste', 'Haste', 8, 'Cast 10% faster per rank.'],
    ['velocity', 'Velocity', 5, 'Bolts travel 15% faster per rank.'],
    ['magnify', 'Magnify', 5, 'Increase projectile size by 15% per rank.'],
    ['crit', 'Critical Strike', 10, 'Add 5% critical chance per rank.'],
    ['precision', 'Precision', 5, 'Add 25% critical damage per rank.'],
    ['vitality', 'Vitality', 5, 'Gain one maximum heart and heal one heart.'],
    ['agility', 'Agility', 5, 'Move 10% faster per rank.'],
    ['quickstep', 'Quickstep', 5, 'Reduce dash cooldown by 10% per rank.'],
  ],
  rare: [
    [
      'recall',
      'Recall',
      1,
      'Bolts turn back after impact or at full range. They can hit again on the return.',
    ],
    ['pierce', 'Pierce', 1, 'Pass through foes and trigger each hit. Works both ways with Recall.'],
    ['blast', 'Blast', 5, 'Explode at each impact. Extra ranks widen the blast.'],
    ['chain', 'Chain', 5, 'Lightning jumps to one more nearby foe per rank.'],
    ['ricochet', 'Ricochet', 5, 'Bounce off a wall once per rank.'],
    ['homing', 'Homing', 3, 'Turn toward foes. With Chain, mark them for splitting lightning.'],
    ['frost', 'Frost', 5, 'Chill enemies on hit. Extra ranks increase freezing power.'],
    ['ember', 'Ember', 5, 'Ignite foes for burning damage that grows with each rank.'],
    ['toxin', 'Poison', 5, 'Apply venom on hit. Extra ranks strengthen the poison.'],
    ['fragmentation', 'Fragmentation', 3, 'Release two shards per rank when a bolt breaks.'],
    ['orbit', 'Orbit', 5, 'Add one orbiting star per rank.'],
    ['knockback', 'Knockback', 3, 'Push enemies back farther with each rank.'],
  ],
  unique: [
    ['mirror', 'Mirror Universe', 1, 'Fire a matching volley behind you.'],
    ['echo', 'Temporal Echo', 1, 'Repeat each volley after 0.3 seconds at reduced damage.'],
    ['singularity', 'Singularity', 1, 'Pull foes into your blasts. Adds a small blast on its own.'],
    ['corpse', 'Corpse Detonation', 1, 'Defeated foes explode and damage their neighbors.'],
    ['absolute', 'Absolute Zero', 1, 'Freeze foes and shatter them into ice shards on death.'],
    ['inferno', 'Inferno', 1, 'Ignite foes and spread fire to nearby enemies.'],
    ['overcharge', 'Overcharge', 1, 'Every fifth volley deals triple damage.'],
    [
      'vampirism',
      'Vampirism',
      1,
      'Heal 1 heart per 600 damage. Cooldown 8s in Campaign, 3s in Sandbox.',
    ],
    ['phantom', 'Phantom Trail', 1, 'Leave damaging afterimages behind your bolts.'],
    ['celestial', 'Celestial Rain', 1, 'Critical strikes call down falling stars.'],
    ['reaction', 'Chain Reaction', 1, 'Blast kills cause a second explosion. Adds a small blast.'],
    [
      'horizon',
      'Event Horizon',
      1,
      'Some shots return and orbit you. Recall brings them all back.',
    ],
  ],
}
export const MODS = Object.fromEntries(
  Object.entries(tiers).flatMap(([rarity, entries]) =>
    entries.map(([id, name, max, desc]) => [id, { id, name, max, desc, rarity }]),
  ),
)
export const modIds = Object.keys(MODS)
export const maxRanks = Object.fromEntries(modIds.map((id) => [id, MODS[id].max]))
// Keep the shared catalogue stable for old presets and ranged reward seeds.
// Extra keys identify a melee draft even outside a live run.
const techniques = [
  ['reach', 'Long Reach', 'normal', 3, 'Extend melee reach by 12% per rank.'],
  ['heavy', 'Heavy Hands', 'normal', 3, 'Drive ordinary foes farther back on each strike.'],
  ['execute', 'Executioner', 'rare', 1, 'Finish non-boss foes below 15% health on contact.'],
  ['counter', 'Counterstrike', 'rare', 1, 'A perfect dodge triggers an immediate close strike.'],
  ['bloodlust', 'Bloodlust', 'rare', 1, 'A melee kill speeds up attacks by 18% for 2 seconds.'],
  ['fissure', 'Earthsplitter', 'unique', 1, 'Fracture the ground for a delayed aftershock.'],
  ['arms', 'Thousand Arms', 'unique', 1, 'Two spectral arms join each attack.'],
  [
    'unstoppable',
    'Unstoppable',
    'unique',
    1,
    'Heavy beats briefly guard against body contact. Charges still hurt.',
  ],
  ['storm', 'Blade Storm', 'unique', 1, 'Every fifth swing whips a storm around you.'],
]
for (const [id, name, rarity, max, desc] of techniques) MODS[id] = { id, name, rarity, max, desc }
export const allIds = Object.keys(MODS)
export const meleeHero = (hero) => hero === 'knightess' || hero === 'tempest'
export const hasTechniques = (ranks) => ranks?.reach !== undefined
export const rankIds = (ranks) => (hasTechniques(ranks) ? allIds : modIds)
export const maxMelee = Object.fromEntries(allIds.map((id) => [id, MODS[id].max]))
export const maxFor = (hero) => (meleeHero(hero) ? maxMelee : maxRanks)

export function modRanks(source = {}, hero) {
  const ids = hero ? (meleeHero(hero) ? allIds : modIds) : rankIds(source)
  return Object.fromEntries(
    ids.map((id) => [
      id,
      Number.isInteger(source?.[id]) ? Math.max(0, Math.min(source[id], MODS[id].max)) : 0,
    ]),
  )
}
export const activeMods = (ranks) => rankIds(ranks).filter((id) => ranks?.[id] > 0)
export function validateRanks(source, hero) {
  if (
    !source ||
    typeof source !== 'object' ||
    Array.isArray(source) ||
    Object.entries(source).some(
      ([k, v]) =>
        !Object.hasOwn(MODS, k) ||
        (hero && !Object.hasOwn(maxFor(hero), k)) ||
        !Number.isInteger(v) ||
        v < 0 ||
        v > MODS[k].max,
    )
  )
    throw Error('Invalid modifier ranks')
  return modRanks(source, hero)
}

// Campaign starts give each hero a pair of Normal ranks. Legacy saves and
// Sandbox presets still use their original, explicit modifier combinations.
const startingBuilds = {
  hero: { fork: 1, velocity: 1 },
  ranger: { fork: 1, crit: 1 },
  knightess: { power: 1, magnify: 1 },
  kitsune: { fork: 1, haste: 1 },
  tempest: { power: 1, haste: 1 },
}
export const campaignRanks = (hero) => modRanks(startingBuilds[hero], hero)

// Two older rune names now describe combinations of stackable effects.
export function starterRanks(pair) {
  const ranks = modRanks()
  for (const id of pair) {
    if (id === 'prism') ranks.fork = ranks.homing = 1
    else if (id === 'vortex') ranks.blast = ranks.singularity = 1
    else if (Object.hasOwn(MODS, id)) ranks[id] = 1
  }
  return ranks
}
export function volleySize(ranks) {
  return (ranks.fork ? ranks.fork + 2 : 1) * (ranks.mirror ? 2 : 1) * (ranks.echo ? 2 : 1)
}
export function loadoutName(ranks) {
  const ids = activeMods(ranks)
  return ids.length
    ? ids
        .slice(0, 3)
        .map((id) => MODS[id].name + (ranks[id] > 1 ? ' ' + ranks[id] : ''))
        .join(' + ') + (ids.length > 3 ? ' + ' + (ids.length - 3) + ' more' : '')
    : hasTechniques(ranks)
      ? 'Basic strike'
      : 'Basic bolt'
}

// A mirrored fan counts twice. Returns and delayed copies are separate beats.
export const strikes = (ranks) =>
  (ranks.fork ? ranks.fork + 2 : 1) * (ranks.mirror ? 2 : 1) + (ranks.arms ? 2 : 0)
export function attackSummary(ranks) {
  const close = hasTechniques(ranks)
  const n = close ? strikes(ranks) : volleySize(ranks)
  return n + (close ? ' strike' : ' bolt') + (n === 1 ? '' : 's') + (close ? ' / swing' : ' / cast')
}
const translations = {
  velocity: 'Recover sooner after a strike. Spells also travel faster.',
  magnify: 'Increase the size of each strike and spell.',
  haste: 'Attack and cast 10% faster per rank.',
  recall: 'Sweep back after each attack. Returning strikes can hit the same foe again.',
  pierce: 'Cut through deeper ranks of the crowd, including on the return.',
  ricochet: 'Redirect hits to nearby foes. Extra ranks add more rebounds.',
  homing: 'Track nearby foes. Chain splits when it hits a marked target.',
  fragmentation: 'Release shards at the point of contact.',
  mirror: 'Repeat each strike behind you.',
  echo: 'Repeat the attack after 0.3s at 60% damage.',
  overcharge: 'Every fifth attack deals triple damage.',
  phantom: 'Leave a damaging afterimage along your strike.',
  horizon: 'Returning strikes leave an orbiting star. Recall guarantees a return.',
}
export function meleeText(id, rank) {
  if (id === 'fork')
    return `Fan out into ${Math.max(1, rank) + 2} strikes. Each extra rank adds one strike.`
  return translations[id]
}
