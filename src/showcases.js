import { validateRanks } from './modifiers.js'

// Distinct Sandbox starting points for each weapon. Every recipe activates
// both links and still has room for experimentation in the rank editor.
const recipes = {
  astrolabe: [
    'Star Loom',
    'gate',
    'relay',
    { fork: 3, recall: 1, pierce: 1, velocity: 2, crit: 8, celestial: 1, echo: 1, chain: 2 },
  ],
  sundial: [
    'High Noon',
    'comet',
    'halo',
    { fork: 3, blast: 4, ember: 4, inferno: 1, magnify: 4, knockback: 2, reaction: 1 },
  ],
  rift: [
    'Ink River',
    'gate',
    'bloom',
    { fork: 4, pierce: 1, recall: 1, velocity: 1, phantom: 1, singularity: 1, blast: 3, mirror: 1 },
  ],
  longbow: [
    'Far Sight',
    'relay',
    'gate',
    { fork: 3, velocity: 5, pierce: 1, crit: 9, precision: 4, celestial: 1, haste: 4 },
  ],
  briartrap: [
    'Greenwake',
    'bloom',
    'comet',
    { fork: 2, toxin: 5, blast: 4, ember: 2, corpse: 1, frost: 2, singularity: 1 },
  ],
  hawk: [
    'Crossfire',
    'twin',
    'gate',
    { fork: 3, recall: 1, pierce: 1, velocity: 3, homing: 3, mirror: 1, echo: 1, phantom: 1 },
  ],
  maul: [
    'Crater',
    'comet',
    'bloom',
    { fork: 4, blast: 5, power: 5, reaction: 1, knockback: 3, fragmentation: 3, corpse: 1 },
  ],
  bulwark: [
    'Ice Wall',
    'halo',
    'twin',
    { orbit: 5, frost: 5, absolute: 1, blast: 3, vitality: 2, vampirism: 1, ricochet: 3 },
  ],
  glaive: [
    'Sun Wheel',
    'halo',
    'gate',
    { fork: 4, pierce: 1, recall: 1, velocity: 2, magnify: 4, orbit: 4, horizon: 1, ember: 3 },
  ],
  fan: [
    'Petal Gale',
    'bloom',
    'twin',
    { fork: 7, mirror: 1, homing: 3, frost: 4, blast: 3, absolute: 1, haste: 4 },
  ],
  lantern: [
    'Blue Flame',
    'twin',
    'comet',
    { fork: 3, homing: 3, ember: 4, blast: 3, toxin: 4, inferno: 1, reaction: 1 },
  ],
  bell: [
    'Stillwater',
    'halo',
    'bloom',
    { fork: 4, frost: 5, blast: 4, absolute: 1, singularity: 1, echo: 1, magnify: 3 },
  ],
  tonfa: [
    'Live Wire',
    'relay',
    'twin',
    { quickstep: 3, agility: 3, chain: 5, orbit: 3, haste: 5, overcharge: 1, vampirism: 1 },
  ],
  drum: [
    'Drumroll',
    'relay',
    'comet',
    { haste: 6, blast: 5, chain: 4, echo: 1, overcharge: 1, power: 3, corpse: 1 },
  ],
  needle: [
    'Skylance',
    'relay',
    'gate',
    { fork: 3, pierce: 1, velocity: 5, chain: 5, homing: 3, toxin: 4, recall: 1, mirror: 1 },
  ],
}
export const showcases = Object.fromEntries(
  Object.entries(recipes).map(([weapon, [name, a, b, ranks]]) => [
    weapon,
    { name, sideSpells: [a, b], mods: validateRanks(ranks) },
  ]),
)
