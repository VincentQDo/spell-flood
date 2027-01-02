import { migrateSandbox } from './legacySave.js'
import { setSandboxMythics } from './rewards.js'
import { enableProgress, readProgress, saveProgress } from './progression.js'
import { Wildlands, crowdSizes } from './wildlands.js'
import { Sandbox } from './sandbox.js'
import { saveSites, restoreSites } from './worldState.js'
import { RUNES, generator } from './sim.js'
import { REACTIONS } from './elements.js'
import { captureLog, restoreLog } from './battleSave.js'

// A horde may have 3,400 enemies. Keep progress independent of the transient
// crowd so the synchronous localStorage write stays small on a phone.
const counts = ['score', 'kills', 'bosses', 'perfects', 'reactions', 'casts', 'waveHits', 'elites']
const timers = ['time', 'skill', 'nova', 'nextHeart', 'nextCharge', 'nextFissure']
const stats = ['x', 'y', 'dx', 'dy', 'hp', 'haste', 'ward', 'cooldown']
const config = ['hero', 'power', 'threat', 'immortal', 'seed']
const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k]]))
export function saveExpedition(run) {
  if (!run.sandbox || !run.world || run.practiceBoss || run.status !== 'playing') return null
  const boss = run.nextBoss === Infinity ? run.boss : null
  return {
    ...(run.mods
      ? { version: 7, kind: 'sandbox', mythics: [...(run.rewards?.relics ?? [])] }
      : { version: 1, runes: [...run.runes], zoomIndex: 3 }),
    ...saveProgress(run),
    ...pick(run, [...config, 'legion', ...counts, ...timers]),
    ...(run.population ? { population: run.population } : {}),
    slowMotion: !!run.slowMotion,
    skin: run.skin ?? 0,
    loot: run.loot.state(),
    roll: run.roll.state(),
    player: pick(run.player, stats),
    reactionCounts: { ...run.reactionCounts },
    ...saveSites(run),
    nextBoss: boss ? run.time : Number.isFinite(run.nextBoss) ? run.nextBoss : run.time,
    bossHP: boss ? [boss.hp, boss.maxHp] : null,
    bossEntry: boss ? pick(boss, ['x', 'y', 'age', 'approaching', 'phase', 'enraged']) : null,
    log: captureLog(run.log),
  }
}

function check(ok) {
  if (!ok) throw new Error('Invalid expedition save')
}
const finite = (v, min = 0, max = 1e9) => Number.isFinite(v) && v >= min && v <= max
const count = (v) => Number.isSafeInteger(v) && v >= 0

export function loadExpedition(data, legion = data?.legion) {
  data = migrateSandbox(data)
  if (data?.version === 5) return upgradeSandbox(Sandbox.loadSandbox(data))
  const legacy = data?.version === 1
  check(legacy || ([6, 7].includes(data?.version) && data.kind === 'sandbox' && data.spellbook))
  check(typeof legion === 'boolean' && data.legion === legion && Number.isSafeInteger(data.seed))
  check(data.hero === 'hero' && data.zoomIndex === undefined)
  if (data.version === 7) {
    const gear = data.spellbook.gear
    check(
      gear?.weapon === 'astrolabe' &&
        gear.temper === 0 &&
        gear.spells?.[0] === 'gate' &&
        gear.spells?.[1] === 'comet',
    )
  }
  check(
    ['run', 'max', 'chaos'].includes(data.power) &&
      ['training', 'onslaught', 'cataclysm'].includes(data.threat),
  )
  check(typeof data.immortal === 'boolean' && typeof data.slowMotion === 'boolean')
  check(data.population === undefined || (!legion && crowdSizes.includes(data.population)))
  const pair = legacy ? data.runes : undefined
  if (legacy)
    check(
      Array.isArray(pair) &&
        pair.length === 2 &&
        pair[0] !== pair[1] &&
        pair.every((k) => typeof k === 'string' && Object.hasOwn(RUNES, k)),
    )
  const run = new Wildlands({
    ...pick(data, config),
    pair,
    legion,
    population: data.population,
    resuming: true,
  })
  readProgress(run, data.spellbook)
  if (!run.mods) enableProgress(run)
  check(count(data.skin) && data.skin <= 6)
  run.skin = data.skin
  for (const key of ['roll', 'loot']) {
    check(count(data[key]) && data[key] <= 0xffffffff)
    run[key] = generator(data[key])
  }
  for (const key of counts) check(count(data[key]))
  for (const key of timers) check(finite(data[key]))
  Object.assign(run, pick(data, [...counts, ...timers]))
  run.elapsed = run.time
  run.slowMotion = data.slowMotion
  if (data.version === 7) check(setSandboxMythics(run, data.mythics))
  const p = data.player,
    b = run.bounds
  check(
    finite(p.x, b.px, b.px2) &&
      finite(p.y, b.py, b.py2) &&
      finite(p.dx, -1, 1) &&
      finite(p.dy, -1, 1),
  )
  check(count(p.hp) && p.hp > 0 && p.hp <= run.player.maxHp && count(p.ward) && p.ward <= 1)
  check(finite(p.cooldown, 0, 3) && finite(p.haste, 0, 6))
  Object.assign(run.player, pick(p, stats))
  run.player.invuln = 1.5
  restoreSites(run, data)
  for (const [key, value] of Object.entries(data.reactionCounts)) {
    check(Object.hasOwn(REACTIONS, key) && count(value))
    run.reactionCounts[key] = value
  }
  check(finite(data.nextBoss))
  run.nextBoss = data.nextBoss
  // A previously visible boss can be staged in the original location
  // before the reveal. Never replay its offscreen entrance on resume.
  const saved = data.bossEntry
  if (saved != null) {
    check(data.bossHP && run.nextBoss === run.time && typeof saved.approaching === 'boolean')
    check(finite(saved.x, b.ex, b.ex2) && finite(saved.y, b.ey, b.ey2))
    check(finite(saved.age, 0, run.time + 1))
    if (saved.phase !== undefined) check(count(saved.phase))
    if (saved.enraged !== undefined) check(typeof saved.enraged === 'boolean')
  }
  // Refilling the transient crowd must not spend future rolls on every
  // backup preview, import, or load. Keep the next saved roll intact.
  run.reindex()
  run.direct(true, saved)
  run.elites = data.elites
  run.roll = generator(data.roll)
  run.loot = generator(data.loot)
  if (data.bossHP) {
    const [hp, max] = data.bossHP
    check(finite(max, 1, 100000) && finite(hp, 1, max))
    const boss = run.boss
    if (boss) {
      Object.assign(boss, { hp, maxHp: max })
      if (saved?.phase !== undefined) boss.phase = saved.phase
      if (saved?.enraged !== undefined) boss.enraged = saved.enraged
    }
  }
  run.events.length = 0
  run.log = restoreLog(data.log)
  return run
}

// The old three arena layouts had their own enemy director. Carry over
// personal progress and refill the crowd around the translated player,
// exactly as when resuming any Sandbox checkpoint on the big map.
function upgradeSandbox(old) {
  const run = new Wildlands({ ...pick(old, config), pair: old.runes, resuming: true })
  enableProgress(run, old.mods)
  Object.assign(
    run,
    pick(old, [
      ...counts,
      ...timers.filter((k) => k !== 'nextCharge'),
      'slowMotion',
      'skin',
      'log',
      'loot',
      'reactionCounts',
      'elapsed',
    ]),
  )
  if (old.roll) run.roll = old.roll
  Object.assign(run.player, pick(old.player, stats))
  run.player.x += (run.world.width - 1280) / 2
  run.player.y += run.world.height / 2 - 366
  run.player.invuln = 1.5
  run.nextBoss = old.boss ? run.time : Number.isFinite(old.nextBoss) ? old.nextBoss : run.time + 5
  const roll = run.roll.state()
  const loot = run.loot.state()
  run.reindex()
  run.direct(true)
  run.roll = generator(roll)
  run.loot = generator(loot)
  run.elites = old.elites
  if (old.boss && run.boss) run.boss.hp = Math.ceil((run.boss.maxHp * old.boss.hp) / old.boss.maxHp)
  run.events.length = 0
  return run
}
