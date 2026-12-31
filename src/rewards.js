// Campaign rewards are separate from level offers. The seed chooses cards.
// A unique receipt identifies the attempt for idempotent victory credit.
import {
  MODS,
  eligible,
  legacyEligible,
  hasBlast,
  criticalChance,
  HASTE_PER_RANK,
  POWER_PER_RANK,
  modIds,
} from './modifiers.js'
import { linkRanks, sideSpells } from './sideSpells.js'
import { setModifiers } from './rankStats.js'
import { MYTHICS, mythicPower, validMythics } from './mythics.js'
import { FINAL_WAVE, MAX_SIGILS, SIGIL_PERCENT } from './campaignPacing.js'
import { blessingText, nearestShrine } from './sites.js'
import { routeWave, routes, routeChoices, routeDetails } from './routes.js'

export { MYTHICS }

function catalog(rows) {
  return Object.fromEntries(
    rows.map(([id, name, color, desc]) => [id, { id, name, color, desc, icon: id }]),
  )
}

// Existing effects can finish on an imported attempt. Never draft these.
const TREASURES = catalog([
  ['shield', 'Spectral Shield', '#83d9ff', 'Block one hit next wave, before spending your ward.'],
  ['thunder', 'Bottled Thunder', '#ffe674', 'Cast your primary weapon 20% faster next wave.'],
  [
    'compass',
    'Golden Compass',
    '#ffc550',
    'Double pickup range and track an unlit shrine next wave.',
  ],
  ['blood', 'Berserker’s Blood', '#ff7e74', 'Spend 1 heart now for +25% damage next wave.'],
  ['hourglass', 'Hourglass', '#67f7dc', 'Recharge your hero skill 40% faster next wave.'],
  ['lens', 'Crystal Lens', '#acbeff', 'Reserve a Normal choice in your next eligible level offer.'],
])

const normal = modIds.filter((id) => MODS[id].rarity === 'normal')
const rare = modIds.filter((id) => MODS[id].rarity === 'rare')
const openNormals = (run, allowed = eligible) => normal.filter((id) => allowed(run.mods, id))
export const relicWave = (wave) => wave > 0 && wave % 3 === 0

function newReceipt() {
  const words = crypto.getRandomValues(new Uint32Array(4))
  return Array.from(words, (n) => n.toString(16).padStart(8, '0')).join('')
}

export function newRewards(receipt = newReceipt()) {
  return {
    version: 2,
    receipt,
    claimed: 0,
    pending: null,
    relics: [],
    ranks: {},
    mastery: 0,
    bounties: 0,
    dash: null,
    strike: null,
    // Only a converted save may have one of these active.
    legacy: false,
    continued: false,
    treasure: null,
    lens: null,
    shield: false,
  }
}

export function setSandboxMythics(run, ids) {
  if (!run.sandbox || !validMythics(ids)) return false
  // Editing only the spell ranks must not cancel a queued star or a dash.
  const current = run.rewards?.relics
  if (current?.length === ids.length && ids.every((id, i) => current[i] === id)) return true
  // Sandbox saves only the preview selection. It never gets a Campaign receipt.
  run.rewards = ids.length
    ? {
        ...newRewards('sandbox'),
        relics: [...ids],
        ranks: Object.fromEntries(ids.map((id) => [id, 1])),
      }
    : undefined
  return true
}

export function resetRewards(run) {
  const r = run.rewards
  delete r.victoryMythic
  r.pending = r.treasure = r.dash = r.strike = null
  r.legacy = r.continued = r.shield = false
  // Called immediately before startWave increments the wave.
  r.claimed = run.wave
  run.updateStats()
}

// Draw without replacement, independently of movement, XP and combat streams.
function drawStream(run, salt) {
  let n = run.seed ^ Math.imul(run.wave, 0x85ebca6b) ^ salt
  return (list) => {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
    return list[((n ^ (n >>> 16)) >>> 0) % list.length]
  }
}

function hand(draw, groups, pools) {
  const choices = []
  const add = (pool) => {
    const options = pool.filter((id) => !choices.includes(id))
    if (!options.length) return false
    choices.push(draw(options))
    return true
  }
  for (const group of groups) add(group)
  for (const pool of pools) {
    while (choices.length < 3 && add(pool)) {
      // A partially exhausted pool falls through to the next one.
    }
  }
  return choices
}

const attack = ['power', 'haste', 'crit', 'precision']
const defense = ['vitality', 'quickstep', 'agility']

// Each occurrence buys a ticket in the seeded draw. A completed link never
// biases the hand, and neither a lucky hit nor tapping Build can reroll it.
function supportRanks(run) {
  const m = run.mods
  const { path, light, gate, comet } = run.rewards.ranks
  const tickets = ['magnify', 'velocity', 'haste', 'power', 'crit']
  if (hasBlast(m)) tickets.push('magnify', 'magnify', 'magnify')
  if (m.pierce) tickets.push('magnify', 'magnify')
  if (m.recall || m.ricochet || m.horizon) tickets.push('velocity', 'velocity')
  if (m.celestial || m.precision) tickets.push('crit', 'crit')
  if (eligible(m, 'precision')) tickets.push('precision', 'precision')
  if (m.overcharge || gate || comet) tickets.push('haste', 'haste')
  if (path || light) tickets.push('quickstep', 'quickstep')
  const favors = routes[run.route]?.favors
  if (favors) tickets.push(...favors, ...favors)
  return tickets
}

function upgrades(run) {
  // The old timed route keeps its exact draw order for pending 2.8/2.9
  // hands, including Precision at 5%. Never trust arbitrary saved cards.
  const available = openNormals(run, run.objectives ? eligible : legacyEligible)
  const open = (list) => list.filter((id) => available.includes(id))
  const groups = [open(attack), open(defense)]
  const pools = [available, rare.filter((id) => eligible(run.mods, id)), run.rewards.relics]
  if (run.objectives) {
    // Complete a three-rank link if the attack slot hasn't already done it.
    const finishers = run.sideSpells
      .filter((id) => linkRanks(id, run.mods) === 2)
      .flatMap((id) => sideSpells[id].links)
    groups.push(open(finishers))
    pools.unshift(open(supportRanks(run)))
  } else groups.push(open(['velocity', 'magnify']))
  const choices = hand(drawStream(run, 0x762b1329), groups, pools)
  return choices.length ? choices : ['mastery']
}

function mythics(run) {
  const available = Object.keys(MYTHICS).filter((id) => !run.rewards.relics.includes(id))
  const groups = ['Rod', 'Dash', 'Starfall'].map((style) =>
    available.filter((id) => MYTHICS[id].style === style),
  )
  return hand(drawStream(run, 0x43614201), groups, [available])
}

function dealReward(run) {
  const { wave, rewards: r } = run
  const offer = (kind, choices) => ({ wave, receipt: r.receipt, kind, choices })
  if (routeWave(run) && r.claimed === wave) return offer('route', routeChoices(run.seed, wave))
  if (wave === run.finalWave && r.claimed === wave) return offer('victory', [])
  if (!relicWave(wave)) return offer('upgrade', upgrades(run))
  if (r.relics.length === 3) return offer('improve', [...r.relics])
  return offer('mythic', mythics(run))
}

export function settleRewards(run) {
  if (run.campaign && run.status === 'reward' && !run.offer && !run.evolutionPending && run.rewards)
    run.rewards.pending ??= dealReward(run)
}

export function rewardOffer(run) {
  return run?.campaign && run.status === 'reward' && !run.offer && !run.evolutionPending
    ? (run.rewards?.pending ?? null)
    : null
}

function matchesHand(actual, expected) {
  return (
    actual?.kind === expected.kind &&
    actual.wave === expected.wave &&
    actual.receipt === expected.receipt &&
    Array.isArray(actual.choices) &&
    actual.choices.length === expected.choices.length &&
    actual.choices.every((id, i) => id === expected.choices[i])
  )
}

export function claimReward(run, id, wave = run.wave, receipt = run.rewards?.receipt) {
  const offer = rewardOffer(run)
  const r = run.rewards
  if (
    !offer ||
    wave !== run.wave ||
    receipt !== r.receipt ||
    run.player.hp <= 0 ||
    !matchesHand(offer, dealReward(run))
  )
    return false
  if (offer.kind === 'route') {
    if (!offer.choices.includes(id) || run.routes.length !== wave / 3 - 1) return false
    run.routes.push(id)
    run.startWave()
    return true
  }
  if (offer.kind === 'victory') {
    if (id === 'finish') {
      r.pending = null
      run.status = 'won'
    } else if (id === 'continue') run.startWave()
    else return false
    return true
  }
  if (r.claimed >= wave || !offer.choices.includes(id)) return false
  if (id === 'mastery') r.mastery++
  else if (Object.hasOwn(MYTHICS, id)) {
    if (!r.ranks[id]) r.relics.push(id)
    r.ranks[id] = (r.ranks[id] ?? 0) + 1
  } else {
    setModifiers(run, { ...run.mods, [id]: run.mods[id] + 1 })
  }
  r.claimed = wave
  // The completed build is itself a resumable checkpoint. A converted 2.7
  // Continue already paid the win, so claiming that hand skips this screen.
  if (wave === run.finalWave && !r.continued) {
    r.victoryMythic = id
    r.pending = dealReward(run)
  } else if (routeWave(run)) r.pending = dealReward(run)
  else run.startWave()
  return true
}

const statIcons = {
  power: ['blood', '#ff967d'],
  haste: ['thunder', '#ffe674'],
  velocity: ['compass', '#ffc550'],
  magnify: ['lens', '#acbeff'],
  crit: ['dice', '#f7ca7d'],
  precision: ['crystal', '#ecaaef'],
  vitality: ['chalice', '#ff96ae'],
  agility: ['boots', '#d89cff'],
  quickstep: ['hourglass', '#67f7dc'],
}

function statChange(run, id, rank) {
  const change = (value, unit = '') => value(rank - 1) + ' → ' + value(rank) + unit
  switch (id) {
    case 'power':
      return (
        'Base damage ' +
        change((n) => Math.round(100 * (1 + POWER_PER_RANK * n)), '%') +
        '. Rod ' +
        change((n) => Math.round(20 * (1 + POWER_PER_RANK * n) * rewardDamage(run)), ' per bolt.')
      )
    case 'haste': {
      const speed = (n) => 1 + HASTE_PER_RANK * n
      return (
        change((n) => speed(n).toFixed(2), ' casts/s') +
        ' · ' +
        change((n) => (1 / speed(n)).toFixed(2), 's per cast.')
      )
    }
    case 'vitality':
      return (
        'Max hearts ' +
        run.player.maxHp +
        ' → ' +
        (run.player.maxHp + 1) +
        (run.pacts?.includes('drought') ? '. Drought prevents healing.' : '. Heal 1 heart.')
      )
    case 'quickstep':
      return 'Dash cooldown ' + change((n) => (1.65 * (1 - 0.1 * n)).toFixed(2), 's.')
    case 'agility':
      return 'Movement speed ' + change((n) => 100 + 10 * n, '%.')
    case 'velocity':
      return (
        'Speed ' + change((n) => 100 + 15 * n, '%') + ' · Range ' + change((n) => 100 + 5 * n, '%.')
      )
    case 'magnify':
      return (
        'Bolt width ' +
        change((n) => 100 + 15 * n, '%') +
        (hasBlast(run.mods)
          ? ' · Blast radius ' + change((n) => 100 + 5 * n, '%.')
          : '. With Blast, +5% radius.')
      )
    case 'crit':
      return 'Critical chance ' + change((n) => 5 * (n + run.mods.celestial), '%.')
    case 'precision':
      return (
        'Crit damage ' +
        change((n) => (2 + 0.25 * n).toFixed(2), '×') +
        ' at ' +
        criticalChance(run.mods) +
        '% crit chance.'
      )
    case 'fork':
      return 'Bolts per fan ' + change((n) => (n ? n + 2 : 1), '. Keep the aimed shot.')
    default:
      return MODS[id].desc
  }
}

function mythicCard(id, rank, preview) {
  const item = MYTHICS[id]
  const power = mythicPower(id, rank)
  const desc = item.describe(preview && rank > 1 ? `${mythicPower(id, rank - 1)}→${power}` : power)
  return { ...item, desc, power, rank }
}

export function rewardCard(run, id) {
  if (Object.hasOwn(MYTHICS, id)) return mythicCard(id, (run.rewards.ranks[id] || 0) + 1, true)
  if (id === 'mastery')
    return {
      id,
      name: 'Rod Mastery',
      color: '#ecaaef',
      icon: 'crystal',
      rank: run.rewards.mastery + 1,
      rarity: 'normal',
      desc: '+1% of base rod damage for this run.',
    }
  const rank = run.mods[id] + 1
  const [icon, color] = statIcons[id] ?? ['grimoire', '#92bbff']
  return { ...MODS[id], icon, color, rank, desc: statChange(run, id, rank) }
}

export function activeRewards(run) {
  const r = run?.rewards
  if (!r) return []
  const cards = r.relics.map((id) => mythicCard(id, r.ranks[id], false))
  if (r.bounties)
    cards.unshift({
      id: 'sigil',
      name: 'Boss Sigil',
      rank: r.bounties,
      icon: 'crown',
      color: '#ffd477',
      desc: '+' + r.bounties * SIGIL_PERCENT + '% to all damage this run.',
    })
  if (r.mastery)
    cards.push({
      ...rewardCard(run, 'mastery'),
      rank: r.mastery,
      desc: '+' + r.mastery + '% base rod damage.',
    })
  const current = routeDetails(run.route)
  if (current) {
    const span = current.favors
      ? 'Until wave ' +
        Math.ceil(run.wave / 3) * 3 +
        '. Favors ' +
        current.favors.map((id) => MODS[id].name).join(' and ') +
        '.'
      : 'Landmark at wave ' + Math.ceil(run.wave / 5) * 5 + '.'
    cards.push({ ...current, id: run.route, desc: current.hint + ' ' + span })
  }
  if (run.rules === 211 && run.blessing >= 0) {
    const shrine = run.sites[run.blessing]
    cards.push({
      id: ['thornveil', 'glimmerfen', 'cinder', 'sunpetal'][run.blessing],
      icon: ['boots', 'hourglass', 'blood', 'chalice'][run.blessing],
      color: shrine.color,
      name: shrine.name,
      desc: 'Equipped · ' + blessingText(run, run.blessing) + '. Change at a Mythic chest.',
    })
  }
  if (r.lens) cards.push({ ...TREASURES.lens, name: 'Lens of ' + MODS[r.lens].name })
  if (r.treasure && r.treasure !== 'lens' && run.status === 'playing') {
    const card = TREASURES[r.treasure]
    const desc =
      {
        shield: r.shield ? '1 block remaining this wave.' : 'Spent. Hit blocked.',
        blood: '+25% damage this wave.',
        compass: card.id === 'compass' && 'Double pickup range. ' + compassHint(run),
      }[card.id] ?? card.desc.replace('next wave', 'this wave')
    cards.unshift({ ...card, desc })
  }
  return cards
}

function compassHint(run) {
  const shrine = nearestShrine(run)
  if (!shrine) return 'All shrines lit.'
  const dx = shrine.x - run.player.x
  const dy = shrine.y - run.player.y
  const angle = Math.round((Math.atan2(dy, dx) * 4) / Math.PI)
  const bearing = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][(angle + 8) % 8]
  return shrine.name + ' · ' + bearing + ' · ' + Math.round(Math.hypot(dx, dy)) + ' units'
}

// Insert once, keeping the featured rarity and reroll slot types intact.
export function applyLens(run, offer) {
  if (!run.rewards?.lens || offer?.kind !== 'level') return
  const normals = openNormals(run)
  const choices = offer.choices
  const slot = choices.findIndex((id) => MODS[id].rarity === 'normal')
  if (slot < 0 && normals.length) return
  // If a different award capped the reserved rank, move forward in catalog
  // order, wrapping at Quickstep. Never add a fourth card or a free rank.
  const start = normal.indexOf(run.rewards.lens)
  const id = normals.find((key) => normal.indexOf(key) >= start) ?? normals[0]
  if (id && !choices.includes(id)) choices[slot] = id
  run.rewards.lens = null
}

export function rewardDamage(run) {
  return (
    (1 + (SIGIL_PERCENT / 100) * (run.rewards?.bounties ?? 0)) *
    (run.rewards?.treasure === 'blood' ? 1.25 : 1)
  )
}

export function saveRewards(run) {
  const { pending, dash, strike, relics, ranks } = run.rewards
  return {
    ...run.rewards,
    relics: [...relics],
    ranks: { ...ranks },
    dash: dash && { ...dash },
    strike: strike && { ...strike },
    pending: pending && { ...pending, choices: [...pending.choices] },
  }
}

const oldRelics = {
  boots: 'path',
  winter: 'halo',
  dice: 'gate',
  lantern: 'crown',
  glass: 'comet',
  crown: 'comet',
  grimoire: 'gate',
  feather: 'light',
}

// The frozen reader has already checked old choices and costs against the old
// build. Only active effects transfer. A spent charge cannot become a new one.
function convertRewards(run, data, overflow) {
  const seed = (run.seed < 0 ? 'n' : 'p') + Math.abs(run.seed).toString(36)
  const r = newRewards(data?.receipt ?? 'legacy' + seed + run.hero + run.difficulty)
  r.legacy = !data || data.legacy
  r.mastery = overflow
  r.claimed = run.wave - 1
  if (data) {
    for (const old of data.relics) {
      let id = oldRelics[old]
      if (r.ranks[id]) id = Object.keys(MYTHICS).find((key) => !r.ranks[key])
      r.relics.push(id)
      r.ranks[id] = 1
    }
    if (data.dash) r.dash = { ...data.dash }
    if (data.lens) r.lens = normal.includes(data.lens) ? data.lens : normal[0]
    if (!['chalice', 'crystal', 'lens'].includes(data.treasure)) r.treasure = data.treasure
    r.shield = data.shield
    r.continued = run.wave === 9 && data.pending?.kind === 'relic'
  }
  run.rewards = r
  run.updateStats()
  if (data) settleRewards(run)
}

export function restoreRewards(run, data, version, overflow = 0) {
  if (version < 7) return convertRewards(run, data, overflow)
  const check = (ok) => {
    if (!ok) throw Error('Invalid Campaign rewards')
  }
  check(
    data?.version === 2 &&
      typeof data.receipt === 'string' &&
      /^[a-z0-9]{1,64}$/i.test(data.receipt),
  )
  const {
    receipt,
    claimed,
    legacy,
    continued,
    relics,
    ranks,
    mastery,
    treasure,
    lens,
    shield,
    dash,
    strike,
    pending,
  } = data
  check([legacy, continued, shield].every((v) => typeof v === 'boolean'))
  const victory =
    run.status === 'reward' &&
    run.wave === run.finalWave &&
    !run.offer &&
    pending?.kind === 'victory'
  const route = routeWave(run) && run.status === 'reward' && pending?.kind === 'route'
  check(claimed === (victory || route ? run.wave : run.wave - 1))
  if (run.rules === 211 && run.switchedWave === run.wave) check(!!pending)
  check(
    !continued ||
      (run.finalWave === 9 &&
        run.status === 'reward' &&
        run.wave === 9 &&
        pending?.kind === 'mythic'),
  )
  check(validMythics(relics) && relics.length <= Math.floor(claimed / 3))
  check(
    ranks &&
      typeof ranks === 'object' &&
      !Array.isArray(ranks) &&
      Object.keys(ranks).length === relics.length,
  )
  check(relics.every((id) => Number.isInteger(ranks[id]) && ranks[id] > 0 && ranks[id] <= claimed))
  const totalRanks = relics.reduce((total, id) => total + ranks[id], 0)
  check(totalRanks <= claimed)
  if (route) check(totalRanks >= Math.floor(claimed / 3))
  check(Number.isSafeInteger(mastery) && mastery >= 0 && mastery <= claimed + 32)
  check(
    treasure === null ||
      (typeof treasure === 'string' &&
        Object.hasOwn(TREASURES, treasure) &&
        run.wave > 1 &&
        run.status === 'playing'),
  )
  check(!shield || treasure === 'shield')
  const bounties = data.bounties === undefined ? 0 : data.bounties
  const limit = run.finalWave === FINAL_WAVE ? Math.min(MAX_SIGILS, Math.floor(run.wave / 3)) : 0
  check(Number.isInteger(bounties) && bounties >= 0 && bounties <= limit)
  check(lens === null || (normal.includes(lens) && run.wave > 1))
  check(legacy || (!run.chests && run.offer?.kind !== 'chest'))
  const r = (run.rewards = {
    ...newRewards(receipt),
    bounties,
    legacy,
    continued,
    claimed,
    relics: [...relics],
    ranks: { ...ranks },
    mastery,
    treasure,
    lens,
    shield,
  })
  if (data.victoryMythic !== undefined) {
    check(victory && relics.includes(data.victoryMythic))
    r.victoryMythic = data.victoryMythic
  }
  const point = (value) => Number.isFinite(value?.x) && Number.isFinite(value?.y)
  if (dash !== null) {
    check(run.status === 'playing' && ranks.path && run.player.dash > 0 && point(dash))
    check(Math.hypot(dash.x - run.player.x, dash.y - run.player.y) <= 200)
    r.dash = { x: dash.x, y: dash.y }
  }
  if (strike !== null) {
    check(run.status === 'playing' && ranks.comet && point(strike))
    check(
      strike.x >= 0 &&
        strike.y >= 0 &&
        strike.x <= run.bounds.width &&
        strike.y <= run.bounds.height,
    )
    check(Number.isFinite(strike.delay) && strike.delay > 0 && strike.delay <= 0.35)
    r.strike = { x: strike.x, y: strike.y, delay: strike.delay }
  }
  for (const shot of run.shots) if (shot.craft?.mythic) check(ranks[shot.craft.mythic])
  for (const echo of run.craftState?.echoes ?? []) if (echo.mythic) check(ranks[echo.mythic])
  run.updateStats()
  check(run.player.maxHp >= 2 && run.player.hp <= run.player.maxHp)
  if (run.status === 'reward' && !run.offer && !run.evolutionPending) {
    const expected = dealReward(run)
    check(matchesHand(pending, expected))
    r.pending = expected
  } else check(pending === null)
}
