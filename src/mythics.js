// Boss drops have one slot each. Endless adds power to existing hits, never
// more actors, timers or queued spells. The combat code and card text use
// the same coefficient, including Twin Comet's fractional base damage.
function mythic(id, name, style, icon, color, power, describe) {
  return Object.freeze({
    id,
    name,
    style,
    icon,
    color,
    power,
    describe,
    rarity: 'mythic',
    rank: 1,
    desc: describe(power),
  })
}

export const MYTHICS = Object.freeze({
  comet: mythic(
    'comet',
    'Twin Comet',
    'Rod',
    'crystal',
    '#f4bcff',
    20.3,
    (power) => `Every 4th rod cast drops a star after 0.35s for ${power} power.`,
  ),
  gate: mythic(
    'gate',
    'Moon Gate',
    'Rod',
    'lantern',
    '#c59fff',
    11,
    (power) => `Every 5th rod cast fires a reverse fan for ${power} power.`,
  ),
  path: mythic(
    'path',
    'Thunderpath',
    'Dash',
    'boots',
    '#ffd367',
    35,
    (power) => `Dash hits up to 6 foes for ${power} power and slows them for 1s.`,
  ),
  light: mythic(
    'light',
    'Second Light',
    'Dash',
    'feather',
    '#fff3b0',
    14,
    (power) => `Perfect dodge fires a fan for ${power} power once per dash.`,
  ),
  crown: mythic(
    'crown',
    'Crown of Embers',
    'Starfall',
    'crown',
    '#ff9469',
    15,
    (power) => `Starfall adds a 4th pulse at 0.75s with ${power} power per bolt.`,
  ),
  halo: mythic(
    'halo',
    'Winter Halo',
    'Starfall',
    'winter',
    '#84edff',
    40,
    (power) => `Starfall hits up to 8 foes for ${power} power and chills for 1.5s.`,
  ),
})

export function mythicPower(id, rank = 1) {
  const base = MYTHICS[id].power
  return base + Math.min(rank - 1, 2) * Math.round(base * 0.35) + Math.max(0, rank - 3) * 2
}

export function validMythics(ids) {
  return (
    Array.isArray(ids) &&
    ids.length <= 3 &&
    new Set(ids).size === ids.length &&
    ids.every((id) => typeof id === 'string' && Object.hasOwn(MYTHICS, id))
  )
}
