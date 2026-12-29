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
    ['vampirism', 'Vampirism', 1, 'Heal 1 heart per 600 damage. Cooldown 8s in Campaign, 3s in Sandbox.'],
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
export function modRanks(source = {}) {
  return Object.fromEntries(
    modIds.map((id) => [
      id,
      Number.isInteger(source?.[id]) ? Math.max(0, Math.min(source[id], MODS[id].max)) : 0,
    ]),
  )
}
export const activeMods = (ranks) => modIds.filter((id) => ranks?.[id] > 0)
export function validateRanks(source) {
  if (
    !source ||
    typeof source !== 'object' ||
    Array.isArray(source) ||
    Object.entries(source).some(
      ([k, v]) => !Object.hasOwn(MODS, k) || !Number.isInteger(v) || v < 0 || v > MODS[k].max,
    )
  )
    throw Error('Invalid modifier ranks')
  return modRanks(source)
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
export const campaignRanks = (hero) => modRanks(startingBuilds[hero])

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
    : 'Basic bolt'
}
