// Only needed to authenticate a saved 2.7 hand before changing the player's
// stats. Rebuild against the historical health, pact, rank and shrine state.
import { check, record, integer, oldNormals } from './legacyCatalog.js'
const relics = ['glass', 'feather', 'boots', 'lantern', 'winter', 'dice', 'crown', 'grimoire']
const treasures = [
  'chalice',
  'shield',
  'thunder',
  'crystal',
  'compass',
  'blood',
  'hourglass',
  'lens',
]
const boss = (n) => [3, 6, 9].includes(n)

function oldHand(data, ranks, caps, maxHp) {
  const { wave, rewards: r, spellbook, player } = data
  if (wave === 9 && r.pending?.kind !== 'relic') return ['victory', []]
  if (r.legacy) return ['legacy', []]
  const choices = []
  let n = data.seed ^ Math.imul(wave, 0x85ebca6b) ^ (boss(wave) ? 0x43614201 : 0x762b1329)
  function draw(pool) {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
    return pool[((n ^ (n >>> 16)) >>> 0) % pool.length]
  }
  if (boss(wave)) {
    const pool = relics.filter((id) => {
      if (r.relics.includes(id)) return false
      if (id === 'winter') return ranks.frost || ranks.absolute
      if (id === 'dice') return ranks.crit || ranks.precision || ranks.celestial
      return id !== 'crown' || maxHp >= 4
    })
    while (pool.length && choices.length < 3)
      choices.push(pool.splice(pool.indexOf(draw(pool)), 1)[0])
    return ['relic', choices]
  }
  const wounded = player.hp < maxHp
  const groups = [
    wounded && !data.pacts?.includes('drought') ? ['shield', 'chalice'] : ['shield'],
    player.hp > 1 ? ['thunder', 'blood'] : ['thunder'],
    ['hourglass'],
  ]
  if (!data.shrines?.[4]) groups.push(['compass'])
  const open = (id) => ranks[id] < caps[id]
  const build = []
  if (spellbook.rerolls < 3 && Object.keys(caps).some(open)) build.push('crystal')
  if (!r.lens && oldNormals.some(open)) build.push('lens')
  if (build.length) groups.push(build)
  if (wounded) choices.push(draw(groups.shift()))
  const positions = [[0], [0, 1], [0, 1, 2]]
  while (choices.length < 3) {
    const group = groups.splice(groups.indexOf(draw(groups)), 1)[0]
    choices.splice(draw(positions[choices.length]), 0, draw(group))
  }
  return ['treasure', choices]
}

export function checkOldRewards(data, ranks, caps, maxHp) {
  const { rewards: r, wave, spellbook: book, status, battle, player } = data
  if (r === undefined) return
  check(
    record(r) &&
      r.version === 1 &&
      typeof r.receipt === 'string' &&
      /^[a-z0-9]{1,64}$/i.test(r.receipt),
  )
  check([r.legacy, r.shield, r.spent].every((v) => typeof v === 'boolean'))
  const { relics: ids, pending, lens, treasure, dash } = r
  check(Array.isArray(ids) && ids.length <= Math.min(3, Math.floor((wave - 1) / 3)))
  check(ids.every((id) => relics.includes(id)) && new Set(ids).size === ids.length)
  check(!r.spent || ids.includes('feather'))
  check(!ids.includes('dice') || ranks.crit || ranks.precision || ranks.celestial)
  check(!ids.includes('winter') || ranks.frost || ranks.absolute)
  check(integer(r.counter, 49) && (!r.counter || ids.includes('lantern')))
  check(
    Number.isFinite(r.diceUntil) &&
      r.diceUntil >= 0 &&
      r.diceUntil <= data.time + 1 &&
      (!r.diceUntil || ids.includes('dice')),
  )
  check(
    treasure === null ||
      (treasures.includes(treasure) && wave > 1 && !boss(wave - 1) && status === 'playing'),
  )
  check(!r.shield || treasure === 'shield')
  check(treasure !== 'chalice' || !data.pacts?.includes('drought'))
  check(lens === null || (oldNormals.includes(lens) && Object.hasOwn(caps, lens) && wave > 1))
  check(!r.legacy || (!ids.length && !treasure && !lens))
  check(r.legacy || (!book.chests && book.offer?.kind !== 'chest'))
  if (dash !== null) {
    check(status === 'playing' && ids.includes('boots') && battle.player.dash > 0)
    check(
      Number.isFinite(dash?.x) &&
        Number.isFinite(dash.y) &&
        Math.hypot(dash.x - player.x, dash.y - player.y) <= 200,
    )
  }
  if (status === 'reward' && !book.offer) {
    const [kind, choices] = oldHand(data, ranks, caps, maxHp)
    check(
      pending?.wave === wave &&
        pending.kind === kind &&
        Array.isArray(pending.choices) &&
        pending.choices.length === choices.length &&
        choices.every((id, i) => pending.choices[i] === id),
    )
  } else check(pending === null)
}
