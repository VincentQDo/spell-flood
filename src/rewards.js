// Campaign rewards are separate from level offers. The seed chooses cards.
// A unique receipt identifies the attempt for idempotent victory credit.
import { MODS, rankIds, allIds } from './modifiers.js'
import { nearestShrine } from './sites.js'

function catalog(rows) {
  return Object.fromEntries(
    rows.map(([id, name, color, desc]) => [id, { id, name, color, desc, icon: id }]),
  )
}

export const TREASURES = catalog([
  ['chalice', 'Healing Chalice', '#ff96ae', 'Heal up to 2 missing hearts now. Unavailable in Drought.'],
  ['shield', 'Spectral Shield', '#83d9ff', 'Block one hit next wave, before spending your ward.'],
  ['thunder', 'Bottled Thunder', '#ffe674', 'Cast your primary weapon 20% faster next wave.'],
  ['crystal', 'Fate Crystal', '#ecaaef', 'Recover one spent reroll now, up to 3.'],
  ['compass', 'Golden Compass', '#ffc550', 'Double pickup range and track an unlit shrine next wave.'],
  ['blood', 'Berserker’s Blood', '#ff7e74', 'Spend 1 heart now for +25% damage next wave.'],
  ['hourglass', 'Hourglass', '#67f7dc', 'Recharge your hero skill 40% faster next wave.'],
  ['lens', 'Crystal Lens', '#acbeff', 'Reserve a Normal choice in your next eligible level offer.'],
])

export const RELICS = catalog([
  ['glass', 'Glass Heart', '#ff9eae', 'Deal 50% more damage while at exactly 1 heart.'],
  ['feather', 'Phoenix Feather', '#ffab56', 'Survive one lethal hit with 2 hearts and 1.5s of invulnerability.'],
  ['boots', 'Thunder Boots', '#d89cff', 'Dash through foes to strike up to 6 for 25 base damage each.'],
  ['lantern', 'Void Lantern', '#c29bff', 'Every 50 kills, pull up to 12 moving foes toward the last kill.'],
  ['winter', 'Eternal Winter', '#9deaff', 'Frost or Absolute Zero. Frozen kills chill up to 6 nearby foes for 1s.'],
  ['dice', 'Gambler’s Dice', '#f7ca7d', 'First weapon crit per volley has a 15% chance to repeat at 40% power. 1s cooldown.'],
  ['crown', 'Blood Crown', '#ff8979', 'Lose 2 maximum hearts for +25% damage. Requires 4 maximum hearts.'],
  ['grimoire', 'Cursed Grimoire', '#e93e9c', 'Deal 20% more damage. Enemies move 10% faster.'],
])

const normal = allIds.filter((id) => MODS[id].rarity === 'normal')
const openNormals = (run) => normal.filter((id) => run.mods[id] < MODS[id].max)
export const relicWave = (wave) => wave === 3 || wave === 6 || wave === 9

function newReceipt() {
  const words = crypto.getRandomValues(new Uint32Array(4))
  return Array.from(words, (n) => n.toString(16).padStart(8, '0')).join('')
}

export function newRewards(receipt) {
  return {
    version: 1,
    receipt: receipt ?? newReceipt(),
    legacy: !!receipt,
    pending: null,
    relics: [],
    treasure: null,
    lens: null,
    shield: false,
    spent: false,
    counter: 0,
    dash: null,
    diceUntil: 0,
  }
}

export function resetRewards(run, treasure = null) {
  const r = run.rewards
  r.legacy = false
  r.pending = null
  r.treasure = treasure
  r.shield = treasure === 'shield'
  r.dash = null
  r.diceUntil = 0
  run.updateStats()
}

// Stable across reloads, completely independent of loot, movement and XP.
function drawStream(run, salt) {
  let n = run.seed ^ Math.imul(run.wave, 0x85ebca6b) ^ salt
  return (list) => {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
    return list[((n ^ (n >>> 16)) >>> 0) % list.length]
  }
}

function lensTarget(run) {
  return drawStream(run, 0x1e45)(openNormals(run))
}

function treasureOffer(run) {
  const draw = drawStream(run, 0x762b1329)
  const wounded = run.player.hp < run.player.maxHp
  const healing = wounded && !run.pacts.includes('drought')
  const groups = [
    healing ? ['shield', 'chalice'] : ['shield'],
    ['thunder', ...(run.player.hp > 1 ? ['blood'] : [])],
    ['hourglass'],
  ]
  if (!run.homecoming) groups.push(['compass'])
  const build = []
  if (run.rerolls < 3 && rankIds(run.mods).some((id) => run.mods[id] < MODS[id].max)) build.push('crystal')
  if (!run.rewards.lens && openNormals(run).length) build.push('lens')
  if (build.length) groups.push(build)

  // Guarantee protection when wounded. Keep healing and shielding from
  // crowding out other styles, then shuffle the order to vary placement.
  const choices = wounded ? [draw(groups.shift())] : []
  const positions = [[0], [0, 1], [0, 1, 2]]
  while (choices.length < 3) {
    const group = draw(groups)
    groups.splice(groups.indexOf(group), 1)
    choices.splice(draw(positions[choices.length]), 0, draw(group))
  }
  return choices
}

function relicOffer(run) {
  const draw = drawStream(run, 0x43614201)
  const m = run.mods
  const pool = Object.keys(RELICS).filter((id) => {
    if (run.rewards.relics.includes(id)) return false
    if (id === 'winter') return m.frost || m.absolute
    if (id === 'dice') return m.crit || m.precision || m.celestial
    if (id === 'crown') return run.player.maxHp >= 4
    return true
  })
  const choices = []
  while (pool.length && choices.length < 3) {
    const id = draw(pool)
    choices.push(id)
    pool.splice(pool.indexOf(id), 1)
  }
  return choices
}

function dealReward(run, continuing = false) {
  const wave = run.wave
  if (wave === 9 && !continuing) return { wave, kind: 'victory', choices: [] }
  if (run.rewards.legacy) return { wave, kind: 'legacy', choices: [] }
  if (relicWave(wave)) return { wave, kind: 'relic', choices: relicOffer(run) }
  return { wave, kind: 'treasure', choices: treasureOffer(run) }
}

export function settleRewards(run) {
  if (run.rewards && run.status === 'reward' && !run.offer)
    run.rewards.pending ??= dealReward(run)
}

export function rewardOffer(run) {
  return run?.status === 'reward' && !run.offer ? run.rewards?.pending ?? null : null
}

export function claimReward(run, id, wave = run.wave) {
  const offer = rewardOffer(run)
  if (!offer || wave !== run.wave || offer.wave !== wave) return false
  const r = run.rewards
  if (offer.kind === 'victory') {
    if (id === 'finish') {
      r.pending = null
      run.status = 'won'
      return true
    }
    if (id !== 'continue') return false
    if (r.legacy) run.startWave()
    else r.pending = dealReward(run, true)
  } else if (offer.kind === 'legacy') {
    if (id !== 'next') return false
    run.startWave()
  } else {
    if (!offer.choices.includes(id)) return false
    if (offer.kind === 'relic') {
      if (r.relics.length >= 3 || r.relics.includes(id)) return false
      r.relics.push(id)
      run.startWave()
      run.player.hp = Math.min(run.player.hp, run.player.maxHp)
    } else {
      if (id === 'chalice') run.heal(2)
      if (id === 'blood') run.player.hp--
      if (id === 'crystal') run.rerolls++
      if (id === 'lens') r.lens = lensTarget(run)
      run.startWave(id)
    }
  }
  return true
}

export function rewardCard(run, id) {
  const card = TREASURES[id] ?? RELICS[id]
  const { hp, maxHp } = run.player
  if (id === 'chalice') return { ...card, desc: 'Heal now. ' + hp + ' → ' + Math.min(maxHp, hp + 2) + ' hearts.' }
  if (id === 'blood') return { ...card, desc: hp + ' → ' + (hp - 1) + ' hearts now. +25% damage next wave.' }
  if (id === 'crown') return { ...card, desc: maxHp + ' → ' + (maxHp - 2) + ' max hearts. +25% damage this run.' }
  if (id === 'lens') {
    const target = MODS[lensTarget(run)]
    if (target) return { ...card, name: 'Lens of ' + target.name }
  }
  if (id === 'compass') {
    const shrine = nearestShrine(run)
    if (shrine) return { ...card, desc: 'Double pickup range next wave. Nearest shrine · ' + shrine.name }
  }
  return card
}

export function activeRewards(run) {
  const r = run?.rewards
  if (!r) return []
  const cards = r.relics.map((id) => {
    const card = RELICS[id]
    if (id === 'feather' && r.spent) return { ...card, desc: 'Spent. Already revived this run.' }
    if (id === 'lantern') return { ...card, desc: r.counter + '/50 kills. ' + card.desc }
    return card
  })
  if (r.lens) cards.push({ ...TREASURES.lens, name: 'Lens of ' + MODS[r.lens].name })
  if (r.treasure && r.treasure !== 'lens' && run.status === 'playing') {
    const card = TREASURES[r.treasure]
    const desc = {
      shield: r.shield ? '1 block remaining this wave.' : 'Spent. Hit blocked.',
      blood: '+25% damage this wave.',
      crystal: 'One reroll recovered.',
      chalice: 'Healing received.',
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
  const angle = Math.round(Math.atan2(dy, dx) * 4 / Math.PI)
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
  const r = run.rewards
  if (!r) return 1
  return (
    1 +
    (r.treasure === 'blood' ? 0.25 : 0) +
    (r.relics.includes('crown') ? 0.25 : 0) +
    (r.relics.includes('grimoire') ? 0.2 : 0) +
    (run.player.hp === 1 && r.relics.includes('glass') ? 0.5 : 0)
  )
}

export function saveRewards(run) {
  const { pending, dash, relics } = run.rewards
  return {
    ...run.rewards,
    relics: [...relics],
    dash: dash && { ...dash },
    pending: pending && { ...pending, choices: [...pending.choices] },
  }
}

// Old checkpoints preserve the old chest and clear heal through this wave.
// A deterministic legacy receipt also survives an interrupted first migration.
export function restoreRewards(run, data) {
  const rolling = run.shots.some(s => s.craft?.diceGroup)
  if (data === undefined) {
    if (rolling) throw Error('Missing Campaign rewards')
    const seed = (run.seed < 0 ? 'n' : 'p') + Math.abs(run.seed).toString(36)
    run.rewards = newRewards('legacy' + seed + run.hero + run.difficulty)
    return
  }
  const check = ok => { if (!ok) throw Error('Invalid Campaign rewards') }
  check(data?.version === 1 && typeof data.receipt === 'string' && /^[a-z0-9]{1,64}$/i.test(data.receipt))
  const { receipt, legacy, relics, treasure, lens, shield, spent, counter, diceUntil, dash, pending } = data
  check([legacy, shield, spent].every(v => typeof v === 'boolean'))
  check(Array.isArray(relics) && relics.length <= Math.min(3, Math.floor((run.wave - 1) / 3)))
  check(new Set(relics).size === relics.length && relics.every(id => typeof id === 'string' && Object.hasOwn(RELICS, id)))
  check(!spent || relics.includes('feather'))
  check(!rolling || relics.includes('dice'))
  check(!relics.includes('dice') || run.mods.crit || run.mods.precision || run.mods.celestial)
  check(!relics.includes('winter') || run.mods.frost || run.mods.absolute)
  check(Number.isInteger(counter) && counter >= 0 && counter < 50 && (!counter || relics.includes('lantern')))
  check(Number.isFinite(diceUntil) && diceUntil >= 0 && diceUntil <= run.time + 1 && (!diceUntil || relics.includes('dice')))
  check(treasure === null || (typeof treasure === 'string' && Object.hasOwn(TREASURES, treasure) &&
    run.wave > 1 && !relicWave(run.wave - 1) && run.status === 'playing'))
  check(!shield || treasure === 'shield')
  check(treasure !== 'chalice' || !run.pacts.includes('drought'))
  check(lens === null || (normal.includes(lens) && Object.hasOwn(run.mods, lens) && run.wave > 1))
  check(!legacy || (!relics.length && !treasure && !lens))
  check(legacy || (!run.chests && run.offer?.kind !== 'chest'))
  const r = run.rewards = { ...newRewards(receipt), legacy, relics: [...relics],
    treasure, lens, shield, spent, counter, diceUntil }
  if (dash !== null) {
    check(run.status === 'playing' && relics.includes('boots') && run.player.dash > 0)
    check(Number.isFinite(dash?.x) && Number.isFinite(dash?.y) &&
      Math.hypot(dash.x - run.player.x, dash.y - run.player.y) <= 200)
    r.dash = { x: dash.x, y: dash.y }
  }
  run.updateStats()
  check(run.player.maxHp >= 2 && run.player.hp <= run.player.maxHp)
  if (run.status === 'reward' && !run.offer) {
    const expected = dealReward(run, run.wave === 9 && pending?.kind === 'relic')
    check(pending?.wave === run.wave && pending.kind === expected.kind &&
      Array.isArray(pending.choices) && pending.choices.length === expected.choices.length &&
      expected.choices.every((id, i) => pending.choices[i] === id))
    r.pending = expected
  } else check(pending === null)
}
