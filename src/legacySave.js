// Read the retired parts of a v1–6 checkpoint under their original rules.
// The current readers then validate the shared fields, world and battle.
// The input is never modified. Version 7 never enters this conversion.
import {
  priorHeroes,
  priorHero,
  wasMelee,
  legacyBattle,
  validOldZoom,
  oldCaps,
  oldMeleeCaps,
  techniques,
  oldUniques,
  check,
  record,
  integer,
} from './legacyCatalog.js'
import { checkOldRewards } from './legacyRewards.js'
import { MODS, modIds, modRanks, legacyEligible as eligible, starterRanks } from './modifiers.js'
import { deal } from './progression.js'
import { validateArmory } from './armory.js'

const rods = ['gate', 'comet']
const timers = { gate: 5, comet: 5, halo: 6, relay: 4, bloom: 6, twin: 5 }
const priorSpells = (pair) =>
  Array.isArray(pair) &&
  pair.length === 2 &&
  pair[0] !== pair[1] &&
  pair.every((id) => typeof id === 'string' && Object.hasOwn(timers, id))
const weapon = (hero, id) => priorHero(hero) && priorHeroes[hero].weapons.includes(id)

export function migrateArmory(data) {
  check(record(data) && record(data.heroes) && record(data.temper))
  for (const [hero, gear] of Object.entries(data.heroes))
    check(record(gear) && weapon(hero, gear.weapon) && priorSpells(gear.sideSpells))
  for (const [id, tier] of Object.entries(data.temper))
    check(integer(tier, 3) && Object.keys(priorHeroes).some((hero) => weapon(hero, id)))
  return validateArmory({ heroes: {}, pacts: data.pacts, temper: {} })
}

function migrateGear(gear, hero, level, sandbox) {
  if (gear === undefined) return
  check(record(gear) && weapon(hero, gear.weapon) && integer(gear.temper, 3) && integer(gear.casts))
  check(priorSpells(gear.spells) && Array.isArray(gear.timers) && gear.timers.length === 2)
  check(
    typeof gear.awakened === 'boolean' &&
      gear.timers.every((t, i) => Number.isFinite(t) && t >= 0 && t <= timers[gear.spells[i]]),
  )
  // A matching auto-spell keeps its timer even if the player used it in the
  // other slot. Replacement spells retain the remaining cooldown fraction.
  const matched = rods.map((id) => gear.spells.indexOf(id))
  const unused = [0, 1].filter((i) => !matched.includes(i))
  return {
    weapon: 'astrolabe',
    temper: 0,
    casts: gear.weapon === 'astrolabe' ? gear.casts : 0,
    awakened: sandbox ? gear.awakened : level >= [10, 8, 6, 4][gear.temper],
    spells: [...rods],
    timers: matched.map((i) => {
      const index = i < 0 ? unused.shift() : i
      return gear.timers[index] * (5 / timers[gear.spells[index]])
    }),
  }
}

function oldRanks(source, caps) {
  check(record(source))
  for (const [id, n] of Object.entries(source))
    check(Object.hasOwn(caps, id) && integer(n, caps[id]))
  return Object.fromEntries(Object.keys(caps).map((id) => [id, source[id] ?? 0]))
}

// First retain every legal shared rank. Only then allocate displaced ranks.
// Stable catalog order makes conversion independent of key order and RNG.
function convertRanks(old, starter) {
  const source = { ...old }
  if (starter && priorHeroes[starter].starter.every((id) => source[id])) {
    for (const id of priorHeroes[starter].starter) source[id]--
    for (const id of priorHeroes.hero.starter) source[id]++
  }
  const ranks = modRanks(source, 'hero')
  const tiers = ['normal', 'rare', 'unique']
  let overflow = 0
  for (const id of Object.keys(source)) {
    const target = techniques[id] ?? id
    const count = source[id] - (techniques[id] ? 0 : Math.min(source[id], MODS[id].max))
    for (let i = 0; i < count; i++) {
      let to = eligible(ranks, target) ? target : null
      for (let t = tiers.indexOf(MODS[target].rarity); !to && t >= 0; t--) {
        const open = (key) => MODS[key].rarity === tiers[t] && eligible(ranks, key)
        to = modIds.find((key) => !ranks[key] && open(key)) ?? modIds.find(open)
      }
      if (to) ranks[to]++
      else overflow++
    }
  }
  return { ranks, overflow }
}

export function migratePreset(source) {
  return convertRanks(oldRanks(source, oldMeleeCaps)).ranks
}

function migrateOffer(book, old, caps, ranks) {
  const { level, offer } = book
  if (offer === null) return null
  check(record(offer) && Array.isArray(offer.choices))
  const { kind, choices } = offer
  const pool = offer.legacyPool === true || book.mods.reach === undefined ? oldCaps : caps
  const open = Object.keys(pool).filter((id) => old[id] < pool[id])
  const uniques = open.filter((id) => oldUniques.includes(id))
  const special = kind !== 'chest' && level % 50 === 0 && uniques.length > 0
  const valid = special ? uniques : open
  if (special) check(kind === (level % 100 === 0 ? 'all' : 'choose'))
  else check(kind === 'level' || kind === 'chest')
  check(
    choices.length > 0 && choices.length === (special ? uniques.length : Math.min(3, open.length)),
  )
  check(new Set(choices).size === choices.length && choices.every((id) => valid.includes(id)))

  const draft = deal(ranks, level, () => 0, kind === 'chest', [], eligible)
  if (!draft || draft.kind === 'choose' || draft.kind === 'all') return draft
  // Reserve legal choices first, including the supporting slots, so replacing
  // one capped card cannot knock an unchanged card out of the hand.
  const result = draft.choices.map((_, i) => (eligible(ranks, choices[i]) ? choices[i] : null))
  for (let i = 0; i < result.length; i++) {
    if (result[i]) continue
    const target = techniques[choices[i]] ?? choices[i]
    const available = (id) => eligible(ranks, id) && !result.includes(id)
    const tier = MODS[target]?.rarity ?? MODS[draft.choices[i]].rarity
    result[i] = available(target)
      ? target
      : (modIds.find((id) => MODS[id].rarity === tier && available(id)) ??
        draft.choices.find(available))
  }
  return { kind: draft.kind, choices: result }
}

const runeOrder = [
  'fork',
  'recall',
  'blast',
  'frost',
  'chain',
  'pierce',
  'vortex',
  'orbit',
  'ricochet',
  'ember',
  'toxin',
  'prism',
]
function unlocks(pair, wave, reward, version) {
  const count = wave - Number(!reward)
  const order = [...pair, ...runeOrder.filter((id) => !pair.includes(id))]
  const old = order.slice(0, Math.min(version === 1 ? 6 : 8, count + 2))
  if (version >= 4) old.push(...order.slice(8, 8 + [2, 3, 5, 6].filter((n) => n <= count).length))
  return old
}

function convert(data, sandbox) {
  const { version, wave, spellbook: book, player } = data
  const hero = !sandbox && version < 3 ? 'hero' : data.hero
  check(priorHero(hero) && record(player))
  const result = { ...data, hero: 'hero', player: { ...player } }
  if (sandbox) check(data.rewards === undefined)
  const caps = wasMelee(hero) ? oldMeleeCaps : oldCaps
  if (!sandbox) check(Array.isArray(data.upgrades) && data.upgrades.length <= 8)
  if (book !== undefined) check(record(book))
  const old = oldRanks(book === undefined ? {} : book.mods, caps)
  const starter = !sandbox && version === 6 && book?.gear ? hero : null
  const { ranks, overflow } = convertRanks(old, starter)
  if (book !== undefined) {
    const gear = migrateGear(book.gear, hero, book.level, sandbox)
    const offer = migrateOffer(book, old, caps, ranks)
    if (sandbox) check(book.offer === null)
    result.spellbook = { ...book, gear, mods: ranks, offer }
  }
  // Equipment never grants HP, but Valka, Vitality and the retired Blood
  // Crown did. Convert once with integer hearts, never revive a dead player.
  const base = sandbox
    ? data.power === 'run'
      ? 5
      : 9
    : { relaxed: 7, normal: 5, hard: 4 }[data.difficulty] +
      data.upgrades.filter((id) => id === 'heart').length
  const crown = !sandbox && data.rewards?.relics?.includes('crown')
  const before = base + old.vitality + Number(hero === 'knightess') - (crown ? 2 : 0)
  check(before >= 2 && integer(player.hp, before) && player.hp > 0)
  result.player.hp = Math.max(1, Math.round((player.hp * (base + ranks.vitality)) / before))
  if (!sandbox) {
    checkOldRewards(data, old, caps, before)
    result.rodOverflow = overflow + Number(!!book?.offer && !result.spellbook.offer)
  }
  let unlocked = runeOrder
  if (!sandbox && version < 6) {
    const reward = data.status === 'reward'
    unlocked = unlocks(priorHeroes[hero].runes, wave, reward, version)
    check(
      Array.isArray(data.unlocked) &&
        data.unlocked.length === unlocked.length &&
        unlocked.every((id, i) => id === data.unlocked[i]),
    )
    check(
      Array.isArray(data.runes) &&
        data.runes.length === 2 &&
        data.runes[0] !== data.runes[1] &&
        data.runes.every((id) => unlocked.includes(id)),
    )
    // Authenticate the source pair above. The old arena reader still needs
    // a pair from Orin's unlock order. Keep the actual spell for rebasing.
    result.arenaRanks = starterRanks(data.runes)
    result.unlocked = unlocks(priorHeroes.hero.runes, wave, reward, version)
    result.runes = hero === 'hero' ? [...data.runes] : [...priorHeroes.hero.runes]
  }
  const context = {
    hero,
    unlocked,
    weapon: book?.gear?.weapon ?? priorHeroes[hero].weapons[0],
    dice: !!data.rewards?.relics.includes('dice'),
    thunder: data.rewards?.treasure === 'thunder',
    dashRatio:
      (1 - 0.1 * ranks.quickstep) / ((1 - 0.1 * old.quickstep) * (hero === 'kitsune' ? 0.8 : 1)),
  }
  if (version === 5 || (!sandbox && version === 6)) {
    check(record(data.battle))
    result.battle = { ...data.battle, [legacyBattle]: context }
  } else if (sandbox) {
    check(validOldZoom(data.zoomIndex))
    check(Number.isFinite(data.skill) && data.skill >= 0 && data.skill <= priorHeroes[hero].skill)
    check(Number.isFinite(player.cooldown) && player.cooldown >= 0 && player.cooldown <= 3)
    result.skill = data.skill * (10 / priorHeroes[hero].skill)
    result.player.cooldown = Math.min(3, player.cooldown * context.dashRatio)
    delete result.zoomIndex
    delete result.mythics
  }
  return result
}

export function migrateCampaign(data) {
  return [1, 2, 3, 4, 5, 6].includes(data?.version) ? convert(data, false) : data
}
export function migrateSandbox(data) {
  return [1, 5, 6].includes(data?.version) ? convert(data, true) : data
}
