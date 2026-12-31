// The same catalogue powers the campaign, editor, save validation and Grimoire.
const tiers = {
  normal: [
    ['power', 'Power', 10, 'Deal 12% more damage per rank.'],
    ['haste', 'Haste', 8, 'Cast 12% faster per rank.'],
    ['velocity', 'Velocity', 5, 'Bolts fly 15% faster and 5% farther per rank.'],
    ['magnify', 'Amplify', 5, 'Widen bolts by 15% and increase Blast radius by 5% per rank.'],
    ['crit', 'Critical Strike', 10, 'Add 5% critical chance per rank.'],
    [
      'precision',
      'Precision',
      5,
      'Add 0.25× to critical damage per rank. Appears at 15% crit chance.',
    ],
    ['vitality', 'Vitality', 5, 'Gain one maximum heart and heal one heart.'],
    ['agility', 'Agility', 5, 'Move 10% faster per rank.'],
    ['quickstep', 'Quickstep', 5, 'Reduce dash cooldown by 10% per rank.'],
  ],
  rare: [
    ['fork', 'Fork', 5, 'Fire three bolts in a fan. Each extra rank adds one bolt, up to seven.'],
    [
      'recall',
      'Recall',
      1,
      'Return at range or after the last hit or bounce. Hit again on the way back.',
    ],
    ['pierce', 'Pierce', 1, 'Pass through foes and trigger each hit. Works both ways with Recall.'],
    ['blast', 'Blast', 5, 'Explode at each impact. Extra ranks widen the blast.'],
    ['chain', 'Chain', 5, 'Lightning jumps to one more nearby foe per rank.'],
    [
      'ricochet',
      'Ricochet',
      5,
      'Bounce once per rank. Walls keep full power. Close redirects deal 65%.',
    ],
    ['homing', 'Homing', 3, 'Turn toward foes. With Chain, mark them for splitting lightning.'],
    ['frost', 'Frost', 5, 'Chill foes on hit. Add 12% freeze chance per rank.'],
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
    ['absolute', 'Absolute Zero', 1, 'Add 20% freeze chance. Frozen foes shatter on death.'],
    ['inferno', 'Inferno', 1, 'Ignite foes and spread fire to nearby enemies.'],
    ['overcharge', 'Overcharge', 1, 'Every fifth volley deals triple damage.'],
    [
      'vampirism',
      'Vampirism',
      1,
      'Heal 1 heart per 600 damage. Cooldown 8s in Campaign, 3s in Sandbox.',
    ],
    ['phantom', 'Phantom Trail', 1, 'Leave damaging afterimages behind your bolts.'],
    [
      'celestial',
      'Celestial Rain',
      1,
      'Add 5% critical chance. Critical strikes call down falling stars.',
    ],
    ['reaction', 'Chain Reaction', 1, 'Blast kills cause a second explosion. Adds a small blast.'],
    [
      'horizon',
      'Event Horizon',
      1,
      'One in three bolts returns to orbit you. Recall brings them all back.',
    ],
  ],
}
export const MODS = Object.fromEntries(
  Object.entries(tiers).flatMap(([rarity, entries]) =>
    entries.map(([id, name, max, desc]) => [id, { id, name, max, desc, rarity }]),
  ),
)
export const modIds = Object.keys(MODS)
export const POWER_PER_RANK = 0.12
export const HASTE_PER_RANK = 0.12
// Percentages are shared by combat rolls and the corresponding previews.
export const criticalChance = (m) => 5 * ((m.crit || 0) + (m.celestial || 0))
export const freezeChance = (m) => 12 * (m.frost || 0) + 20 * (m.absolute || 0)
export const hasBlast = (m) => !!(m.blast || m.singularity || m.reaction || m.corpse)

// Saved offers may already contain Precision with just one crit source.
export function legacyEligible(ranks, id) {
  return (
    Object.hasOwn(ranks, id) &&
    ranks[id] < MODS[id].max &&
    (id !== 'precision' || !!(ranks.crit || ranks.celestial))
  )
}
export const eligible = (ranks, id) =>
  legacyEligible(ranks, id) && (id !== 'precision' || criticalChance(ranks) >= 15)
export const maxRanks = Object.fromEntries(modIds.map((id) => [id, MODS[id].max]))
export const allIds = modIds
export const rankIds = () => modIds
export const maxFor = () => maxRanks

export function modRanks(source = {}, hero) {
  const ids = modIds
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

// These two ranks belong to the rod. They do not consume a draft.
export const campaignRanks = () => modRanks({ fork: 1, velocity: 1 })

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

// A mirrored fan counts twice. Returns and delayed copies are separate beats.
export function attackSummary(ranks) {
  const n = volleySize(ranks)
  return n + (n === 1 ? ' bolt' : ' bolts') + ' / cast'
}
