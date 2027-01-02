// Version 5 adds the live battle to the existing progression header. Store
// value data only. The encounter schedule, perk definitions, presentation
// and input state are rebuilt locally and never taken from an imported file.
import { restoreHazard } from './hazards.js'
import { standardFrame } from './viewport.js'
import { restoreBossPattern } from './bossPatterns.js'
import { priorHeroes, wasMelee, legacyBattle, validOldZoom } from './legacyCatalog.js'
import { REACTIONS } from './elements.js'
import { CombatLog, campaignFoes, campaignBosses } from './report.js'

const clocks = [
  'cast',
  'casts',
  'castInterval',
  'skill',
  'skillIndex',
  'skillActive',
  'dotTick',
  'reactions',
  'spawnIndex',
]
// An absent clock is the 2.6 default. Save only the active weapon's state,
// never its cached geometry, spatial query buffers or presentation events.
const closeClocks = { momentum: 5, guard: 0.17, rush: 2, dashCharge: 0.85 }
const meters = ['dash', 'cooldown', 'invuln', 'haste', 'ward']
const flags = ['moving', 'buffered', 'dodged']
const copy = (obj) => ({ ...obj })

function captureShot(s) {
  const shot = { ...s }
  if (!s.hostile) {
    // New bolts derive their effects from the spellbook. Only a legacy
    // projectile mid-flight needs its old effect list during migration.
    if (s.craft && !s.runes.length) delete shot.runes
    else shot.runes = [...s.runes]
    shot.hit = [...s.hit]
    if (s.craft) shot.craft = copy(s.craft)
    // A dead target is equivalent to no target when seek runs next.
    if (s.target?.hp > 0) shot.target = s.target.id
    else delete shot.target
  }
  return shot
}

export function captureBattle(run) {
  const battle = {
    loot: run.loot.state(),
    player: {},
    lastHit: run.lastHit && copy(run.lastHit),
    reactionCounts: copy(run.reactionCounts),
    spirits: run.spirits.map(copy),
    marks: run.marks.map(copy),
    pools: run.pools.map(copy),
    drops: run.drops.map(copy),
    // A manual skill can defeat an enemy between ticks, just as the
    // browser backgrounds. The next simulation tick would remove it.
    enemies: run.enemies
      .filter((e) => e.hp > 0)
      .map((e) => {
        const enemy = { ...e, aim: e.aim.map(copy) }
        if (run.world) {
          // Cell membership is reconstructed from positions. Only a pulse
          // still travelling across the map can hit another enemy after load.
          delete enemy.cell
          delete enemy.slot
          delete enemy.wave
          if (run.pulse && run.pulse === e.wave) enemy.pulsed = true
        }
        if (e.trail) enemy.trail = copy(e.trail)
        if (e.bossClock) enemy.bossClock = copy(e.bossClock)
        return enemy
      }),
    shots: run.shots.map(captureShot),
  }
  if (run.campaign) {
    if (run.status === 'playing' && (run.route === 'corruption' || run.route === 'blight')) {
      battle.hazardReady = run.hazardReady
      battle.hazard = run.hazard && copy(run.hazard)
    }
    const { width, height } = run.frame ?? standardFrame
    if (width !== 1280 || height !== 720) battle.viewport = { width, height }
  }
  if (run.craftState?.wave === run.wave) {
    const { casts, drain, cooldown, echoes, trails } = run.craftState
    battle.craft = { casts, drain, cooldown, echoes: echoes.map(copy), trails: trails.map(copy) }
  }
  for (const key of clocks) battle[key] = run[key]
  for (const key of [...meters, ...flags]) battle.player[key] = run.player[key]
  if (run.trial || run.rift) {
    battle.roll = run.roll.state()
    battle.boss = run.boss?.hp > 0 ? run.boss.id : null
  }
  if (run.trial) {
    battle.initialRunes = [...run.initialRunes]
    battle.splits = [...run.splits]
    battle.nextFlare = run.nextFlare
    battle.flare = run.flare && copy(run.flare)
  }
  if (run.rift) {
    battle.nextCurse = run.nextCurse === Infinity ? null : run.nextCurse
    battle.speedBonus = run.speedBonus
    battle.totalSpeedBonus = run.totalSpeedBonus
    battle.storm = run.storm.map(copy)
  }
  return battle
}

// Only explicitly listed keys and enum values can enter the runtime. Keep
// arrays bounded before traversing them, even on a hand-edited import.
function check(ok) {
  if (!ok) throw new Error('Invalid Spell Flood checkpoint')
}
function number(value, min = -1e9, max = 1e9) {
  check(Number.isFinite(value) && value >= min && value <= max)
  return value
}
function integer(value, max = Number.MAX_SAFE_INTEGER) {
  check(Number.isSafeInteger(value) && value >= 0 && value <= max)
  return value
}
function bool(value) {
  check(typeof value === 'boolean')
  return value
}
function oneOf(value, choices) {
  check(choices.includes(value))
  return value
}
function numbers(obj, keys) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj))
  const out = {}
  for (const key of keys) {
    // Shooting paths may extend beyond the 8192 × 6144 map boundary.
    const bound = ['x', 'y', 'tx', 'ty'].includes(key) ? 12288 : 1e9
    out[key] = number(obj[key], -bound, bound)
  }
  return out
}
function list(items, max, read) {
  check(Array.isArray(items) && items.length <= max)
  return Array.from(items, (item) => read(item))
}

function warning(a, sources) {
  const path = numbers(a, ['x', 'y', 'tx', 'ty', 'r'])
  path.kind = oneOf(a.kind, ['charge', 'circle', 'arrow'])
  if (a.source !== undefined) path.source = oneOf(a.source, sources)
  if (a.kind === 'arrow') check(Math.hypot(a.x - a.tx, a.y - a.ty) >= 1)
  number(path.r, 1, 256)
  return path
}

function enemy(e, id, types, time) {
  const enemy = numbers(e, [
    'x',
    'y',
    'r',
    'hp',
    'maxHp',
    'points',
    'speed',
    'slow',
    'chill',
    'flash',
    'age',
    'dx',
    'dy',
    'vx',
    'vy',
    'timer',
    'attackCD',
    'phase',
  ])
  enemy.id = id(e.id)
  enemy.type = oneOf(e.type, types)
  if (e.homeland !== undefined) enemy.homeland = integer(e.homeland, 4)
  enemy.state = oneOf(e.state, ['move', 'aim', 'charge', 'rest'])
  enemy.aim = list(e.aim, 24, (a) => warning(a, types))
  check(e.state === 'aim' ? enemy.aim.length > 0 : enemy.aim.length === 0)
  number(e.r, 1, 100)
  number(e.dx, -1, 1)
  number(e.dy, -1, 1)
  number(e.hp, 1, number(e.maxHp, 1, 100000))
  number(e.speed, 0, 1000)
  integer(e.phase)
  if (e.escort !== undefined) {
    check(e.type === 'warder')
    enemy.escort = bool(e.escort)
  }
  if (e.approaching !== undefined) {
    enemy.approaching = bool(e.approaching)
    if (enemy.approaching) {
      check(enemy.state === 'move')
      // An outrun enemy can approach for the entire wave.
      number(e.age, 0, time + 1)
    }
  }
  for (const key of ['endX', 'endY', 'windup', 'venom', 'poisonTime', 'burn', 'marked', 'reactAt'])
    if (e[key] !== undefined) enemy[key] = number(e[key])
  for (const key of ['contagious', 'enraged']) if (e[key] !== undefined) enemy[key] = bool(e[key])
  if (e.freezeGuard !== undefined) enemy.freezeGuard = number(e.freezeGuard, 0, 1.25)
  if (e.frozen !== undefined) enemy.frozen = number(e.frozen, 0, 1)
  if (e.splashAt !== undefined) enemy.splashAt = number(e.splashAt, 0, time)
  if (e.pulsed !== undefined) enemy.pulsed = bool(e.pulsed)
  if (e.venom) {
    integer(e.venom, 3)
    number(e.poisonTime, 0, 3)
  }
  if (e.state === 'aim') number(e.timer, 0, number(e.windup, 0.01, 10))
  if (e.state === 'charge') check(e.endX !== undefined && e.endY !== undefined)
  if (e.side !== undefined || e.type === 'moth') enemy.side = oneOf(e.side, [-1, 1])
  if (e.elite !== undefined) enemy.elite = oneOf(e.elite, ['swift', 'iron', 'brood'])
  if (e.trail !== undefined) enemy.trail = e.trail === null ? null : numbers(e.trail, ['x', 'y'])
  // Older saves rebuild this clock from the current attack on their next tick.
  if (e.bossClock !== undefined) {
    const clock = e.bossClock
    check((e.type === 'knight' || e.type === 'king') && clock && typeof clock === 'object')
    const out = { state: oneOf(clock.state, ['move', 'aim', 'charge', 'rest']) }
    if (clock.attack !== undefined)
      out.attack = oneOf(clock.attack, [null, 'circle', 'arrow', 'charge', 'orbit', 'flare'])
    for (const name of ['low', 'settle', 'pending'])
      if (clock[name] !== undefined) out[name] = bool(clock[name])
    for (const name of ['start', 'phase', 'walk', 'distance', 'guard'])
      if (clock[name] !== undefined) out[name] = number(clock[name], 0)
    enemy.bossClock = out
  }
  restoreBossPattern(enemy, e)
  return enemy
}

function shot(s, id, types, targets, run, old) {
  const out = numbers(s, ['x', 'y', 'r', 'life', 'vx', 'vy'])
  out.id = id(s.id)
  check(typeof s.color === 'string' && /^#[a-f0-9]{6}$/i.test(s.color))
  out.color = s.color
  number(s.r, 1, 100)
  number(s.life, 0, 10)
  out.hostile = bool(s.hostile)
  if (s.hostile) {
    out.kind = oneOf(s.kind, ['enemy'])
    out.source = oneOf(s.source, types)
    if (s.caster !== undefined) out.caster = integer(s.caster, run.uid)
    return out
  }
  out.kind = oneOf(s.kind, ['bolt', 'fork', 'pierce', 'orbit', 'recall', 'ricochet', 'prism'])
  out.runes = list(
    s.craft && s.runes === undefined ? [] : s.runes,
    s.kind === 'bolt' ? 2 : 1,
    (rune) => oneOf(rune, old?.unlocked ?? run.unlocked),
  )
  check(
    (s.kind !== 'bolt' || s.craft || out.runes.length > 0) &&
      new Set(out.runes).size === out.runes.length,
  )
  out.hit = new Set(list(s.hit, 512, (n) => integer(n, run.uid)))
  out.speed = number(s.speed, 1, 3000)
  // Extremely late Endless upgrades can exceed the historical limit.
  const bonus = s.craft?.mythic ? run.wave * 32 : 0
  out.power = number(s.power, 1, 960 + bonus)
  if (s.target !== undefined) {
    check(targets.has(s.target))
    out.target = targets.get(s.target)
  }
  if (s.craft !== undefined) {
    check(s.craft && s.kind === 'bolt')
    const c = s.craft
    out.craft = {
      phase: oneOf(c.phase, ['out', 'back', 'star', 'horizon']),
      slot: integer(c.slot, 4),
      angle: number(c.angle),
      walls: integer(c.walls, 5),
      trail: number(c.trail, 0, 0.1),
      seek: number(c.seek, 0, 0.1),
      separating: integer(c.separating, run.uid),
    }
    if (c.redirected !== undefined) {
      check(c.phase === 'out' && c.redirected === true)
      out.craft.redirected = true
    }
    if (c.mythic !== undefined) {
      check(!old && c.primary === undefined)
      out.craft.mythic = oneOf(c.mythic, ['gate', 'light', 'crown'])
    }
    if (c.primary !== undefined) {
      check(c.primary === (old?.weapon ?? run.weapon))
      out.craft.primary = c.primary
    }
    if (c.diceGroup !== undefined || c.diceAim !== undefined) {
      check(old?.dice && run.campaign && integer(c.diceGroup, s.id) > 0)
      out.craft.diceGroup = c.diceGroup
      out.craft.diceAim = number(c.diceAim, -8, 8)
    }
    out.art = oneOf(s.art, [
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
    ])
  } else if (s.art !== undefined) out.art = oneOf(s.art, ['frost', 'prism'])
  if (s.lit !== undefined) out.lit = bool(s.lit)
  if (s.parry !== undefined) out.parry = bool(s.parry)
  if (s.kind === 'orbit') {
    out.angle = number(s.angle)
    out.orbitTime = number(s.orbitTime)
  }
  if (s.kind === 'ricochet') out.bounces = oneOf(s.bounces, [1, 2, 3])
  if (s.kind === 'prism') out.delay = number(s.delay)
  return out
}

function meleeEcho(old, item) {
  check(wasMelee(old?.hero) && item.melee === old.weapon)
  const returning = bool(item.returning)
  const echo = bool(item.echo)
  check(returning || echo)
  return {
    melee: old.weapon,
    beat: number(integer(item.beat, 6), 1),
    angle: number(item.angle, -8, 8),
    power: number(item.power, 1, 600),
    charged: bool(item.charged),
    echo,
    returning,
    delay: number(item.delay, 0, returning ? 0.16 : 0.3),
  }
}

export function restoreBattle(run, battle, monsters, generator) {
  const old = battle?.[legacyBattle]
  const types = Object.keys(monsters)
  const sources = [...types, 'star', 'fissure']
  const ids = new Set()
  function id(n) {
    check(integer(n, run.uid) > 0 && !ids.has(n))
    ids.add(n)
    return n
  }
  Object.assign(run, numbers(battle, clocks))
  integer(run.spawnIndex, run.schedule.length)
  if (run.campaign && battle.viewport !== undefined) {
    const { width, height, zoomIndex } = battle.viewport
    check(old ? validOldZoom(zoomIndex) : zoomIndex === undefined)
    check(integer(width, 2048) >= 4 && integer(height, 2048) >= 4)
    run.frame = { width, height }
  }
  integer(run.casts)
  integer(run.reactions)
  integer(run.skillIndex, 4)
  number(run.skill, 0, old ? priorHeroes[old.hero].skill : run.skillCD)
  number(run.skillActive, 0, 4)
  number(run.cast, 0, 2)
  number(run.castInterval, 0.01, 1)
  number(run.dotTick, 0, 0.26)
  run.loot = generator(integer(battle.loot, 0xffffffff))
  Object.assign(run.player, numbers(battle.player, meters))
  for (const key of flags) run.player[key] = bool(battle.player[key])
  integer(run.player.ward, 1)
  number(run.player.invuln, 0, 240)
  number(run.player.haste, 0, 6)
  number(run.player.cooldown, 0, 3)
  number(run.player.dash, 0, 0.16)
  if (battle.lastHit !== null) {
    const hit = battle.lastHit
    check(hit)
    run.lastHit = {
      source: oneOf(hit.source, sources),
      attack:
        hit.attack === 'poison' &&
        (run.route === 'corruption' || run.route === 'blight') &&
        ['summoner', 'burrower'].includes(hit.source)
          ? hit.attack
          : oneOf(hit.attack, ['charge', 'circle', 'arrow', 'contact']),
    }
  }
  check(
    battle.reactionCounts &&
      typeof battle.reactionCounts === 'object' &&
      !Array.isArray(battle.reactionCounts),
  )
  for (const key of Object.keys(REACTIONS)) {
    const n = battle.reactionCounts[key]
    if (n !== undefined) run.reactionCounts[key] = integer(n)
  }
  run.spirits = list(battle.spirits, 2, (s) => numbers(s, ['x', 'y', 'angle']))
  run.marks = list(battle.marks, 5, (m) => numbers(m, ['x', 'y']))
  run.pools = list(battle.pools, 12, (p) => ({
    ...numbers(p, ['x', 'y']),
    r: number(p.r, 1, 256),
    life: number(p.life, 0, 2),
  }))
  run.drops = list(battle.drops, 128, (d) => ({
    ...numbers(d, ['x', 'y']),
    life: number(d.life, 0, 9),
    kind: oneOf(d.kind, ['heart', 'haste']),
    id: id(d.id),
  }))
  run.enemies = list(battle.enemies, run.campaign ? 512 : 256, (e) => enemy(e, id, types, run.time))
  const targets = new Map(run.enemies.map((e) => [e.id, e]))
  restoreHazard(run, battle, targets)
  run.shots = list(battle.shots, 1024, (s) => shot(s, id, types, targets, run, old))
  if (battle.craft !== undefined) {
    const flow = battle.craft
    check(flow)
    run.craftState = {
      wave: run.wave,
      casts: integer(flow.casts),
      drain: number(flow.drain, 0, 600),
      cooldown: number(flow.cooldown, 0, run.campaign ? 8 : 3),
      echoes: list(flow.echoes, 32, (echo) =>
        echo.melee !== undefined
          ? meleeEcho(old, echo)
          : {
              angle: number(echo.angle),
              power: number(echo.power, 1, 72 + (echo.mythic ? run.wave * 4 : 0)),
              ...(echo.hand === undefined ? {} : { hand: oneOf(echo.hand, [-1, 1]) }),
              ...(echo.fan === undefined ? {} : { fan: oneOf(echo.fan, [1, 3, 4, 5, 6, 7]) }),
              ...(echo.sides === undefined ? {} : { sides: oneOf(echo.sides, [1, 2]) }),
              ...(echo.mythic === undefined
                ? {}
                : { mythic: oneOf(echo.mythic, ['gate', 'light', 'crown']) }),
              ...(echo.x === undefined ? {} : numbers(echo, ['x', 'y'])),
              ...(echo.spokes === undefined ? {} : { spokes: number(integer(echo.spokes, 12), 1) }),
              ...(echo.parry === undefined ? {} : { parry: bool(echo.parry) }),
              delay: number(echo.delay, 0, 0.3),
            },
      ),
      trails: list(flow.trails, 256, (point) => ({
        ...numbers(point, ['x', 'y']),
        power: number(point.power, 0, old ? 300 : 300 + run.wave * 10),
        r: number(point.r, 1, 160),
        delay: number(point.delay, 0, 0.14),
      })),
    }
    for (const [key, limit] of Object.entries(closeClocks)) {
      if (flow[key] === undefined) continue
      check(wasMelee(old?.hero))
      number(flow[key], 0, limit)
    }
  }
  // Validate the entire old frame before dropping orphaned friendly events.
  // The symbol is attached only by the importer and cannot come from JSON.
  if (old) {
    run.skill *= 10 / priorHeroes[old.hero].skill
    run.player.cooldown = Math.min(run.player.dashCD, run.player.cooldown * old.dashRatio)
    const castRatio = run.cast / run.castInterval
    run.castInterval = (run.castCD * (run.player.haste ? 0.68 : 1)) / (old.thunder ? 1.2 : 1)
    run.cast = Math.min(run.castInterval, castRatio * run.castInterval)
    if (old.hero !== 'hero') run.skillActive = run.skillIndex = 0
    run.spirits = []
    run.marks = []
    if (old.weapon !== 'astrolabe') {
      // Retired primaries are orphaned. Orin's Starfall and reflected bolts
      // are still legal even when he had a different primary equipped.
      run.shots = run.shots.filter((s) => s.hostile || (old.hero === 'hero' && !s.craft?.primary))
      if (run.craftState) {
        run.craftState.echoes =
          old.hero === 'hero' ? run.craftState.echoes.filter((e) => e.spokes) : []
        run.craftState.trails = []
      }
    }
    for (const s of run.shots) {
      if (!s.craft) continue
      delete s.craft.diceGroup
      delete s.craft.diceAim
    }
  }
  // Constructors can emit new-boss events. Never replay those effects.
  run.events.length = 0
  if (!run.trial && !run.rift) return
  const reward = run.status === 'reward'
  run.roll = generator(integer(battle.roll, 0xffffffff))
  if (run.boss && battle.boss === null) {
    // Dead bosses are removed from the enemy list. A skill can also kill
    // one between ticks, just before the director presents its rewards.
    check(!run.enemies.some((e) => e.type === run.boss.type))
    run.boss.hp = 0
  } else if (run.boss) {
    const boss = targets.get(battle.boss)
    check(!reward && boss?.type === run.boss.type)
    run.boss = boss
  } else check(battle.boss === null)
  if (run.trial) {
    const initial = list(battle.initialRunes, 2, (r) => oneOf(r, run.unlocked))
    check(initial.length === 2 && initial[0] !== initial[1])
    if (reward) run.schedule.length = 0
    run.splits = list(battle.splits, 2, (n) => number(n, 0, run.elapsed + 1e-8))
    check(run.splits.length === run.wave - (reward ? 0 : 1))
    run.nextFlare = number(battle.nextFlare)
    if (battle.flare !== null) {
      run.flare = warning(battle.flare, sources)
      run.flare.progress = number(battle.flare.progress, 0, 1)
    }
  } else {
    if (run.nextCurse === Infinity) check(battle.nextCurse === null)
    else run.nextCurse = number(battle.nextCurse)
    run.speedBonus = integer(battle.speedBonus)
    run.totalSpeedBonus = integer(battle.totalSpeedBonus)
    run.storm = list(battle.storm, 24, (m) => ({
      ...warning(m, sources),
      source: oneOf(m.source, ['star', 'dragon']),
      windup: number(m.windup, 0.01, 10),
      timer: number(m.timer, 0, 10),
    }))
  }
}

export function captureLog(log = new CombatLog()) {
  const { damage, reflected, elites, peak, samples, partial, dodges, bosses, reactions } = log
  return {
    damage,
    reflected,
    elites,
    peak,
    samples: samples.map(copy),
    partial,
    dodges,
    bosses,
    reactions: copy(reactions),
    seen: [...log.seen],
    defeated: [...log.defeated],
    bounty: log.bounty,
    flawless: log.flawless,
    duel: log.duel && copy(log.duel),
  }
}

export function restoreLog(data) {
  const log = new CombatLog()
  check(data && data.samples?.length === log.samples.length)
  for (const key of ['damage', 'reflected', 'elites', 'peak']) log[key] = integer(data[key])
  log.samples = list(data.samples, log.samples.length, (item) => {
    check(item)
    if (item.time === -1) return { time: -1 }
    return { time: integer(item.time), damage: integer(item.damage), kills: integer(item.kills) }
  })
  // Older checkpoints have only the damage graph. Don't estimate past
  // reactions or grant flawless credit for a duel already in progress.
  if (data.partial === undefined) {
    log.partial = true
    return log
  }
  log.partial = bool(data.partial)
  log.dodges = integer(data.dodges)
  log.bosses = integer(data.bosses)
  log.bounty = bool(data.bounty)
  log.flawless = bool(data.flawless)
  const ids = (items, choices) => {
    const keys = list(items, choices.length, (item) => oneOf(item, choices))
    check(new Set(keys).size === keys.length)
    return keys
  }
  log.seen = ids(data.seen, campaignFoes)
  log.defeated = ids(data.defeated, campaignBosses)
  check(log.defeated.every((id) => log.seen.includes(id)))
  check(log.bosses >= log.defeated.length && (!log.bounty || log.bosses > 0))
  check(!log.flawless || log.defeated.includes('king'))
  if (data.duel !== null) {
    check(data.duel && log.seen.includes('king'))
    log.duel = { id: integer(data.duel.id), wounded: bool(data.duel.wounded) }
  }
  check(data.reactions && typeof data.reactions === 'object' && !Array.isArray(data.reactions))
  for (const [key, n] of Object.entries(data.reactions)) {
    check(Object.hasOwn(REACTIONS, key))
    log.reactions[key] = integer(n, 0xffffffff)
  }
  return log
}

const counters = ['uid', 'score', 'kills', 'perfects', 'waveHits', 'bosses', 'recruits', 'elites']
const point = (p) => numbers(p, ['x', 'y'])
const timer = (t) => (t === Infinity ? null : t)
const readTimer = (t) => (t === null ? Infinity : number(t, 0))

// The fixed sandbox arenas have small populations. Save them in full. The
// separate world director handles the much larger open-world populations.
export function captureSandbox(run) {
  const { x, y, dx, dy, hp } = run.player
  const data = {
    version: 5,
    arena: run.arena,
    hero: run.hero,
    seed: run.seed,
    power: run.power,
    threat: run.threat,
    immortal: run.immortal,
    skin: run.skin ?? 0,
    slowMotion: !!run.slowMotion,
    pair: [...run.runes],
    time: run.time,
    elapsed: run.elapsed,
    player: { x, y, dx, dy, hp },
    battle: captureBattle(run),
    log: captureLog(run.log),
    nova: run.nova,
    secondRing: timer(run.secondRing),
    nextHeart: run.nextHeart,
    nextFissure: run.nextFissure,
    fissure: run.fissure && { ...run.fissure, marks: run.fissure.marks.map(copy) },
    eggs: run.eggs.map(copy),
  }
  for (const key of counters) data[key] = run[key]
  if (run.nextBoss !== undefined) data.nextBoss = timer(run.nextBoss)
  if (run.arena !== 'final') {
    data.roll = run.roll.state()
    data.pack = run.pack
    data.nextPack = run.nextPack
  }
  return data
}

import { readProgress } from './progression.js'
export function restoreSandbox(Type, data, monsters, generator) {
  check(data?.version === 5 && Number.isSafeInteger(data.seed) && data.challenge === undefined)
  const { arena, hero, seed, threat, power, immortal, pair } = data
  oneOf(arena, ['horde', 'final', 'boss'])
  const run = new Type({ arena, hero, seed, threat, power, immortal, pair })
  check(
    run.sandbox && !run.world && run.hero === hero && run.threat === threat && run.power === power,
  )
  check(run.immortal === immortal && Array.isArray(pair) && pair.length === 2)
  check(pair.every((id, i) => run.runes[i] === id))
  readProgress(run, data.spellbook)
  run.skin = integer(data.skin, 6)
  run.slowMotion = bool(data.slowMotion)
  run.time = number(data.time, 0)
  run.elapsed = number(data.elapsed, run.time)
  for (const key of counters) run[key] = integer(data[key])
  const p = numbers(data.player, ['x', 'y', 'dx', 'dy', 'hp'])
  number(p.x, run.bounds.px, run.bounds.px2)
  number(p.y, run.bounds.py, run.bounds.py2)
  number(p.dx, -1, 1)
  number(p.dy, -1, 1)
  check(integer(p.hp, run.player.maxHp) > 0)
  Object.assign(run.player, p)
  restoreBattle(run, data.battle, monsters, generator)
  run.log = restoreLog(data.log)
  run.nova = number(data.nova, 0, run.novaCD)
  run.secondRing = readTimer(data.secondRing)
  run.nextHeart = number(data.nextHeart, 0)
  run.nextFissure = number(data.nextFissure, 0)
  run.eggs = list(data.eggs, 128, point)
  if (data.fissure !== null) {
    const f = data.fissure
    check(f && f.marks?.length === 3)
    run.fissure = {
      r: number(f.r, 1, 256),
      impact: number(f.impact),
      marks: list(f.marks, 3, point),
    }
  }
  if (arena !== 'final' || data.nextBoss !== undefined) run.nextBoss = readTimer(data.nextBoss)
  if (arena !== 'final') {
    run.roll = generator(integer(data.roll, 0xffffffff))
    run.pack = integer(data.pack)
    run.nextPack = number(data.nextPack, 0)
  }
  return run
}
