import { modIds } from './modifiers.js'
import { MYTHICS } from './mythics.js'
import { REACTIONS } from './elements.js'
import { campaignFoes, campaignBosses } from './report.js'

export const FEATS = {
  bronze: {
    name: 'First bounty',
    description: 'Defeat a hunt boss and earn a Sigil.',
    reward: 'Bronze rod finish',
  },
  crown: {
    name: 'First dawn',
    description: 'Claim your last Mythic and secure a Campaign victory.',
    reward: 'Ascended crown',
  },
  golden: {
    name: 'Flawless Ash King',
    description:
      'Lose no hearts from the Ash King’s arrival to his defeat in waves 1–15. Wards and dashes count as safe.',
    reward: 'Golden spell trail',
  },
  prismatic: {
    name: 'Chain reaction',
    description: 'Trigger 500 reactions across Campaign and Endless runs.',
    reward: 'Prismatic projectiles',
  },
  eclipse: {
    name: 'Four pacts',
    description: 'Enable all four pacts on Orin’s screen, then win a Campaign.',
    reward: 'Eclipse Orin',
  },
  celestial: {
    name: 'Among the stars',
    description: 'Continue into Endless and clear wave 30.',
    reward: 'Celestial casting',
  },
}
export const CATALOG = {
  modifiers: modIds,
  mythics: Object.keys(MYTHICS),
  reactions: Object.keys(REACTIONS),
  enemies: campaignFoes,
  bosses: campaignBosses,
}

export function nextFeat(profile) {
  const near = profile.reactions >= 400
  const order = [
    'bronze',
    'crown',
    ...(near ? ['prismatic'] : []),
    'golden',
    'prismatic',
    'eclipse',
    'celestial',
  ]
  return order.find((id) => !profile.feats.includes(id)) ?? null
}

export function recordKey(difficulty, pacts = []) {
  return difficulty + '.' + ([...pacts].sort().join('.') || 'none')
}
