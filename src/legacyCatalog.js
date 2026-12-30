// Frozen 2.7 data for the importer. Never use these tables to populate a menu,
// construct a player, or roll new rewards.
export const priorHeroes = {
  hero: {
    weapons: ['astrolabe', 'sundial', 'rift'],
    skill: 10,
    starter: ['fork', 'velocity'],
    runes: ['fork', 'recall'],
  },
  ranger: {
    weapons: ['longbow', 'briartrap', 'hawk'],
    skill: 9,
    starter: ['fork', 'crit'],
    runes: ['pierce', 'fork'],
  },
  knightess: {
    weapons: ['maul', 'bulwark', 'glaive'],
    skill: 13,
    starter: ['power', 'magnify'],
    runes: ['blast', 'orbit'],
  },
  kitsune: {
    weapons: ['fan', 'lantern', 'bell'],
    skill: 12,
    starter: ['fork', 'haste'],
    runes: ['vortex', 'frost'],
  },
  tempest: {
    weapons: ['tonfa', 'drum', 'needle'],
    skill: 10,
    starter: ['power', 'haste'],
    runes: ['chain', 'recall'],
  },
}
export const priorHero = (id) => typeof id === 'string' && Object.hasOwn(priorHeroes, id)
export const wasMelee = (id) => id === 'knightess' || id === 'tempest'
export const validOldZoom = (n) => Number.isInteger(n) && n >= 0 && n <= 5
export const legacyBattle = Symbol('Old checkpoint, validated loadout')
export const oldCaps = {
  fork: 10,
  power: 10,
  haste: 8,
  velocity: 5,
  magnify: 5,
  crit: 10,
  precision: 5,
  vitality: 5,
  agility: 5,
  quickstep: 5,
  recall: 1,
  pierce: 1,
  blast: 5,
  chain: 5,
  ricochet: 5,
  homing: 3,
  frost: 5,
  ember: 5,
  toxin: 5,
  fragmentation: 3,
  orbit: 5,
  knockback: 3,
  mirror: 1,
  echo: 1,
  singularity: 1,
  corpse: 1,
  absolute: 1,
  inferno: 1,
  overcharge: 1,
  vampirism: 1,
  phantom: 1,
  celestial: 1,
  reaction: 1,
  horizon: 1,
}
export const techniques = {
  reach: 'velocity',
  heavy: 'magnify',
  execute: 'pierce',
  counter: 'recall',
  bloodlust: 'fork',
  fissure: 'singularity',
  arms: 'mirror',
  unstoppable: 'absolute',
  storm: 'echo',
}
export const oldMeleeCaps = {
  ...oldCaps,
  reach: 3,
  heavy: 3,
  execute: 1,
  counter: 1,
  bloodlust: 1,
  fissure: 1,
  arms: 1,
  unstoppable: 1,
  storm: 1,
}
export const oldNormals = [...Object.keys(oldCaps).slice(0, 10), 'reach', 'heavy']
export const oldUniques = [
  ...Object.keys(oldCaps).slice(22),
  'fissure',
  'arms',
  'unstoppable',
  'storm',
]
export const check = (ok) => {
  if (!ok) throw Error('Invalid legacy Spell Flood data')
}
export const record = (obj) => !!obj && typeof obj === 'object' && !Array.isArray(obj)
export const integer = (v, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(v) && v >= 0 && v <= max
