// The order here is shared by the level 10 decision, Grimoire and Sandbox.
export const EVOLUTIONS = {
  starcaller: {
    name: 'Starcaller',
    color: '#ffdb74',
    icon: 'star',
    desc: 'Drop a meteor for 36 power. Hit up to 7 more foes, hardest near the center.',
    synergy: 'Amplify widens the outer blast. Twin Comet follows up.',
  },
  stormweaver: {
    name: 'Stormweaver',
    color: '#61faff',
    icon: 'chain',
    desc: 'Strike for 25 power. Jump to 4 more foes, losing power at each hop.',
    synergy: 'Chain extends reach. Poison conducts the strike.',
  },
  voidbinder: {
    name: 'Voidbinder',
    color: '#d9a0ff',
    icon: 'vortex',
    desc: 'Hit for 24 power. Gather up to 7 nearby foes for 15 each.',
    synergy: 'Singularity pulls harder. Recall sweeps the group.',
  },
  pyromancer: {
    name: 'Pyromancer',
    color: '#ffa34d',
    icon: 'ember',
    desc: 'Scorch up to 6 foes for 12 each. A fire patch lights bolts for 0.75s.',
    synergy: 'Ember boosts burn damage. Poison triggers Flashover.',
  },
  frostkeeper: {
    name: 'Frostkeeper',
    color: '#ade1ff',
    icon: 'frost',
    desc: 'Chill up to 8 foes for 19 each. Briefly suppress crab shields.',
    synergy: 'Blast shatters chilled foes. Ember triggers Thermal shock.',
  },
}
export const evolutionIds = Object.keys(EVOLUTIONS)
export const isEvolution = (id) => typeof id === 'string' && Object.hasOwn(EVOLUTIONS, id)
