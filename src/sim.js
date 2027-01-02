import {
  FINAL_WAVE,
  formationWave,
  extendPlan,
  huntStart,
  heavyAttacks,
  waveDuration,
} from './campaignPacing.js'
// Positions are in arena or scrolling-world units. Times are seconds. The renderer
// owns its particles and consumes events without affecting the simulation.
import { advanceBossPose, hasBossMask, hitBoss, shotRadius, shotTargets } from './bossHits.js'
import { hitPriority } from './hitFeedback.js'
import { regionAt, rescue } from './sites.js'
import { restoreRoutes, routeAt, shapePlan } from './routes.js'
import {
  bossArrowSpeed,
  bossChargeSpeed,
  advanceSweep,
  changePhase,
  nextBossAttack,
  rematch,
  startSweep,
} from './bossPatterns.js'
import { clipPath, freeBody, slideBody, wallHit } from './terrain.js'
import { detour } from './navigation.js'
import { approach, encounterView, outside } from './arrivals.js'
import { HEROES, activateSkill, tickSkill, resetSkill } from './heroes.js'
import { weaponFor, weaponInterval } from './weapons.js'
import {
  boltRange,
  boltRadius,
  boltSpeed,
  castCraft,
  castWeapon,
  compactShots,
  craftDamage,
  moveCraftShot,
  tickCraft,
} from './spellcraft.js'
import { SpatialHash, PLAYER_EDGE, ENEMY_EDGE } from './spatial.js'
import { captureBattle, restoreBattle, captureSandbox, restoreSandbox } from './battleSave.js'

import {
  description,
  resetElements,
  applyElement,
  tickElements,
  igniteShot,
  layField,
  launchPrism,
  seek,
  spread,
} from './elements.js'
import { MOB_STATS, pursueMob, releaseMob, mobDamage } from './mobs.js'
import { readProgress, saveProgress, surgePercent } from './progression.js'
import { relicWave, rewardDamage } from './rewards.js'
import { secondLight, thunderStrike } from './relicCombat.js'
import { HASTE_PER_RANK, POWER_PER_RANK } from './modifiers.js'

export const RUNES = {
  fork: { name: 'Fork', color: '#ffd263', desc: 'Split into a fan of three shards.' },
  recall: {
    name: 'Recall',
    color: '#54ffec',
    desc: 'Pull the spell back through foes to your hands.',
  },
  blast: { name: 'Blast', color: '#ff815c', desc: 'Explode on impact and push foes away.' },
  frost: {
    name: 'Frost',
    color: '#82cfff',
    desc: 'Chill a pack. Chilled enemies take 50% more damage.',
  },
  chain: { name: 'Chain', color: '#cf8aff', desc: 'Arc to up to four nearby foes.' },
  pierce: { name: 'Pierce', color: '#baff6d', desc: 'Drive a lance through a line of foes.' },
  vortex: {
    name: 'Vortex',
    color: '#ff85cf',
    desc: 'Pull moving foes into a damaging spiral. Bosses resist the pull.',
  },
  orbit: {
    name: 'Orbit',
    color: '#ffeaa2',
    desc: 'Two stars circle you, then launch at the nearest foes.',
  },
  ricochet: {
    name: 'Ricochet',
    color: '#45f1c6',
    desc: 'Bounce a saw between foes. Trigger the next rune up to four times.',
  },
  ember: {
    name: 'Ember',
    color: '#ff6445',
    desc: 'Light a burning pool. Shots crossing it ignite enemies.',
  },
  toxin: {
    name: 'Toxin',
    color: '#a3f452',
    desc: 'Poison a pack. Stack venom three times and spread it on death.',
  },
  prism: {
    name: 'Prism',
    color: '#ff9cef',
    desc: 'Release three seeking crystals. Each carries the next rune.',
  },
}

// Keep the six original campaign rewards in order. Double drops let each
// hero reach the complete roster of spells before entering the final zone.
export function earnedRunes(order, clears) {
  return order
    .slice(0, Math.min(8, clears + 2))
    .concat(order.slice(8, 8 + [2, 3, 5, 6].filter((w) => w <= clears).length))
}

const COMBOS = {
  fork: {
    vortex: 'Three shards drag enemies into separate clusters.',
    orbit: 'Each shard summons two stars. Walk through a pack.',
    recall: 'Three shards fan out on impact. Move to steer their return.',
    blast: 'Each shard explodes. Fire into the front of a pack.',
    frost: 'Split on impact into three chilling bursts.',
    chain: 'Each shard calls lightning. Split near a crowd.',
    pierce: 'Each shard launches a lance down its own lane.',
  },
  recall: {
    vortex: 'Catching the bolt pulls enemies toward you. Dash away!',
    orbit: 'Catch the returning bolt to summon two orbiting stars.',
    fork: 'Catch your bolt to fire three shards at the nearest foe.',
    blast: 'Catch your bolt to blast enemies away from you.',
    frost: 'Catch your bolt to chill enemies around you.',
    chain: 'Catch your bolt to cast lightning from your hands.',
    pierce: 'Catch your bolt to lance the nearest foe.',
  },
  blast: {
    vortex: 'Blast foes apart, then draw them back to the center.',
    orbit: 'Push the pack away while your two stars wind up.',
    fork: 'Explode on impact, then fire three shards through the gap.',
    recall: 'Explode on impact, then pull a bolt back to you.',
    frost: 'Blast foes apart, then chill the area.',
    chain: 'Blast a pack, then arc lightning through survivors.',
    pierce: 'Blast the front line, then lance through the rear.',
  },
  frost: {
    vortex: 'Chill the crowd, then pull it in for extra damage.',
    orbit: 'Chill a pack so your orbiting stars hit harder.',
    fork: 'Chill a pack, then fire three shards through it.',
    recall: 'Chill a pack, then pull a bolt through the chilled foes.',
    blast: 'Chill a pack before the explosion for extra damage.',
    chain: 'Chill the area before lightning strikes for extra damage.',
    pierce: 'Chill a pack, then lance through the weakened line.',
  },
  chain: {
    vortex: 'The last lightning strike pulls nearby enemies together.',
    orbit: 'Lightning jumps through the pack. Two stars circle you.',
    fork: 'Lightning jumps between foes. Three shards fly from the last.',
    recall: 'Lightning jumps between foes. Recall from the final strike.',
    blast: 'Lightning jumps between foes. The last strike explodes.',
    frost: 'Lightning jumps between foes. The last strike chills a pack.',
    pierce: 'Lightning jumps between foes. The last strike fires a lance.',
  },
  pierce: {
    vortex: 'Each lance hit pulls nearby foes into its path.',
    orbit: 'Summon two stars per lance hit. Line up a crowd.',
    fork: 'Each lance hit fires three shards deeper into the pack.',
    recall: 'Each lance hit sends a bolt back to you.',
    blast: 'Each lance hit detonates. Line up foes for overlapping blasts.',
    frost: 'Each lance hit chills the surrounding area.',
    chain: 'Each lance hit calls down a new arc of lightning.',
  },
  vortex: {
    fork: 'Pull a pack together and fire three shards through it.',
    recall: 'Group foes, then steer the returning bolt through them.',
    blast: 'Pull enemies into the center before the blast.',
    frost: 'Gather a pack, then chill it to slow its escape.',
    chain: 'Pull foes together to close gaps between lightning jumps.',
    pierce: 'Drag a crowd into a line and lance through it.',
    orbit: 'Group enemies so the two stars can slice through the pack.',
  },
  orbit: {
    fork: 'Two stars circle you, then each fires a fan on impact.',
    recall: 'Both stars fly out, then return. Move to bend their paths.',
    blast: 'Each star explodes when it strikes after leaving orbit.',
    frost: 'Each star chills a pack after leaving orbit.',
    chain: 'Launch two stars that each spark a chain of lightning.',
    pierce: 'Launch two stars that each fire a lance on impact.',
    vortex: 'Your stars fly out, then pull enemies in where they hit.',
  },
}

export function describe(a, b) {
  if (a === 'frost' && b === 'blast')
    return 'Blast chilled foes to shatter them into ice splinters.'
  return COMBOS[a]?.[b] ?? description(a, b)
}

export const PERKS = [
  ['power', 'Overcharge', '+30% spell damage.', 5],
  ['haste', 'Quickdraw', '+25% automatic cast speed.', 4],
  ['heart', 'Vital Spark', 'Gain 1 max heart and heal 2 hearts.', 4],
  ['dash', 'Windstep', 'Dash 25% sooner with longer invulnerability.', 2],
  ['reach', 'Wide Arc', '25% wider spells and longer lightning jumps.', 3],
  ['twin', 'Twin Star', 'Every third cast fires a second bolt.', 1],
  ['surge', 'Slipstream', 'Fire a bonus spell when you dash.', 1],
  ['ward', 'Aegis', 'Block the first hit of every wave.', 1],
  ['frostbite', 'Cold Snap', 'Your opening bolts slow enemies for 2 seconds.', 1],
  ['echo', 'Mirror Cast', 'Every fourth cast also fires with reversed runes.', 1],
].map(([id, name, desc, limit]) => ({ id, name, desc, limit }))

const MONSTER = {
  ...MOB_STATS,
  //           radius, health, speed, points
  wisp: [14, 14, 73, 10],
  bat: [12, 12, 148, 15],
  archer: [16, 36, 78, 25],
  brute: [25, 108, 79, 40],
  mage: [16, 46, 62, 35],
  knight: [32, 440, 97, 250],
  king: [44, 1450, 86, 800],
  moth: [39, 1100, 110, 1000],
  dragon: [43, 1960, 108, 1600],
}

const MODES = {
  relaxed: { hp: 7, speed: 0.84, health: 0.8, warning: 1.16 },
  normal: { hp: 5, speed: 1, health: 1, warning: 1 },
  hard: { hp: 4, speed: 1.17, health: 1.3, warning: 0.86 },
}

const TAU = Math.PI * 2
const RED = '#ff585e'
const EPSILON = 1e-8 // avoid losing a frame at 60 Hz due to accumulated decimal error
const fxBudget = { hit: 22, death: 36, reaction: 12, spores: 8, arc: 20, element: 18 }
const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi)
const dist2 = (x, y, e) => (x - e.x) ** 2 + (y - e.y) ** 2
const inRange = (x, y, e, r) => dist2(x, y, e) < (r + e.r) ** 2
const boss = (e) =>
  e.type === 'knight' || e.type === 'king' || e.type === 'moth' || e.type === 'dragon'

// Center limits leave space for the frame and HUD in the fixed arenas.
const ARENA = Object.freeze({
  width: 1280,
  height: 720,
  px: 82,
  py: 105,
  px2: 1198,
  py2: 630,
  ex: 24,
  ey: 38,
  ex2: 1256,
  ey2: 680,
})

// Separate streams mean a drop or a rerolled build cannot change a spawn.
export function generator(seed) {
  let n = seed >>> 0
  const next = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
  // A suspension must preserve the next roll without consuming it.
  next.state = () => n
  return next
}

// Packs arrive together. Splitting an incoming pack or using it to trigger
// recall against an approaching brute is the central decision in wave one.
export function wavePlan(seed, wave, finalWave = 9) {
  const routeWave = finalWave === FINAL_WAVE ? wave : 0
  if (routeWave) wave = formationWave(wave)
  const roll = generator(seed + wave * 64781)
  const endless = Math.max(0, wave - 9)
  if (endless) wave = 7 + ((endless - 1) % 3)
  const plan = []
  function group(time, type, count = 1, opposite = false) {
    const side = Math.floor(roll() * 4)
    const anchor = 0.18 + 0.64 * roll()
    for (let i = 0; i < count; i++) {
      const edge = opposite && i % 2 ? (side + 2) % 4 : side
      const u = clamp(anchor + (i - (count - 1) / 2) * 0.056, 0.07, 0.93)
      const x = edge === 0 ? 24 : edge === 2 ? 1256 : 1280 * u
      const y = edge === 1 ? 38 : edge === 3 ? 680 : 86 + u * 565
      plan.push({ time: time + 0.08 * i, type, x, y })
    }
  }

  const count = [0, 11, 11, 9, 12, 13, 11, 14, 15, 10][wave]
  for (let i = 0; i < count; i++) {
    const t = (i * 29) / count
    group(t, 'wisp', (i % 3 === 1 ? 4 : 3) + Math.floor((wave - 1) / 3), i % 4 === 3)
  }
  const packs = {
    1: { brute: [6, 20] },
    2: { brute: [2, 14, 24], bat: [5, 11, 18, 26] },
    3: { brute: [1, 21], bat: [4, 15, 24], knight: [9] },
    4: { brute: [1, 11, 19, 26], bat: [3, 10, 20, 25], archer: [3, 7, 13, 21, 24] },
    5: { brute: [2, 8, 12, 21, 25], bat: [1, 8, 11, 17, 23], archer: [1, 6, 8, 15, 17, 24, 26] },
    6: { brute: [0, 14, 22], bat: [3, 13, 19, 27], archer: [3, 7, 17, 26], knight: [7] },
    7: {
      brute: [0, 4, 9, 12, 17, 22],
      bat: [1, 10, 14, 16, 23, 25],
      archer: [4, 10, 18, 23, 26],
      mage: [2, 8, 14, 19, 24],
    },
    8: {
      brute: [1, 4, 7, 10, 15, 19, 25],
      bat: [2, 6, 9, 13, 18, 22, 27],
      archer: [0, 5, 11, 16, 20, 24, 27],
      mage: [1, 5, 8, 14, 17, 22, 26],
    },
    9: { brute: [1, 16], bat: [3, 10, 20], archer: [5, 18], mage: [2, 13, 23], king: [20] },
  }
  for (const [type, times] of Object.entries(packs[wave])) {
    for (const t of times) group(t, type, type === 'bat' ? (wave >= 6 ? 3 : 2) : 1, true)
  }
  // Introduce one counter at a time after the opening wave. Appending
  // entries preserves the original random stream for existing enemy packs.
  const extras = [
    {},
    {},
    { burrower: [12] },
    { burrower: [5, 23] },
    { gunner: [9, 19], burrower: [14] },
    { warder: [2, 16], gunner: [8, 22] },
    { warder: [5, 18], burrower: [13], gunner: [23] },
    { summoner: [4, 19], warder: [8, 23], gunner: [13] },
    { summoner: [3, 17], warder: [7, 22], gunner: [4, 12, 20], burrower: [10, 24] },
    { warder: [6, 18], gunner: [3, 15], burrower: [9, 25], summoner: [10] },
  ]
  // Teach one shield crab before pairing them with summoners. Replace
  // individual spawns so old checkpoints keep their cursor and bearings.
  const opening = !endless && (routeWave || wave) <= 7
  for (const [type, times] of Object.entries(extras[wave])) {
    for (const t of times) {
      if (opening && type === 'warder' && (wave < 7 || t !== times[0])) group(t, 'wisp')
      else if (opening && type === 'summoner') group(t, 'archer')
      else group(t, type)
    }
  }
  if (endless) {
    const packs = Math.min(22, 4 + endless)
    for (let i = 0; i < packs; i++)
      group(
        1 + (i * 27) / packs,
        ['bat', 'wisp', 'brute', 'gunner'][i % 4],
        i % 4 < 2 ? 6 : 2,
        true,
      )
    if (wave !== 9) group(16, 'knight')
    if (endless >= 5) group(6, 'king')
  }
  if (routeWave) extendPlan(routeWave, plan, group)
  return plan.sort((a, b) => a.time - b.time)
}

export function plannedWave(run, wave = run.wave) {
  return shapePlan(wavePlan(run.seed, wave, run.finalWave), wave, routeAt(run, wave))
}

export class Run {
  constructor(seed = 777, difficulty = 'normal', hero = 'hero') {
    this.world = null
    this.seed = seed
    this.difficulty = difficulty
    this.mode = MODES[difficulty] ?? MODES.normal
    this.hero = 'hero'
    this.weapon = weaponFor(this.hero).id
    this.weaponCasts = 0
    this.awakened = false
    this.runes = [...HEROES[this.hero].pair]
    this.unlockOrder = [
      ...this.runes,
      ...Object.keys(RUNES).filter((id) => !this.runes.includes(id)),
    ]
    this.unlocked = this.runes.slice()
    this.player = {
      x: 640,
      y: 366,
      hp: this.mode.hp,
      maxHp: this.mode.hp,
      r: 13,
      dx: 1,
      dy: 0,
      moving: false,
      invuln: 0,
      dash: 0,
      cooldown: 0,
      dashCD: 1.65,
      haste: 0,
      ward: 0,
    }
    this.perfects = 0
    this.wave = this.kills = this.score = this.elapsed = this.uid = 0
    this.duration = 30
    this.castCD = 1
    this.events = []
    this.choices = []
    this.upgrades = []
    this.levels = Object.fromEntries(PERKS.map((u) => [u.id, 0]))
    this.updateStats()
    this.player.hp = this.player.maxHp
    this.startWave()
  }

  get world() {
    return this.grid?.world ?? null
  }

  set world(size) {
    this.grid = size ? new SpatialHash(size) : null
    this.bounds = size
      ? {
          width: size.width,
          height: size.height,
          px: PLAYER_EDGE,
          py: PLAYER_EDGE,
          px2: size.width - PLAYER_EDGE,
          py2: size.height - PLAYER_EDGE,
          ex: ENEMY_EDGE,
          ey: ENEMY_EDGE,
          ex2: size.width - ENEMY_EDGE,
          ey2: size.height - ENEMY_EDGE,
        }
      : ARENA
    if (this.grid && this.enemies) this.reindex()
  }

  get spellReach() {
    return this.grid ? 1.7 : 1
  }

  get walkSpeed() {
    return (
      (this.grid ? 355 * (this.siteHaste ? 1.2 : 1) : 228) * (1 + 0.1 * (this.mods?.agility || 0))
    )
  }

  reindex() {
    if (!this.grid) return
    freeBody(this.player, PLAYER_EDGE)
    for (const e of this.enemies) freeBody(e)
    this.grid.rebuild(this.enemies)
  }

  // Candidates are a broad phase. Callers check live HP and exact distance.
  // Reuse an output array in hot loops, separate from any nested spell query.
  nearby(x, y, radius, out) {
    return this.grid ? this.grid.nearby(x, y, radius, out) : this.enemies
  }

  targets(x, y, radius, out) {
    return this.grid ? this.grid.nearby(x, y, radius + this.grid.maxRadius, out) : this.enemies
  }

  // Checkpoints are wave boundaries. Store IDs instead of functions, live
  // projectile sets or descriptions that could change between versions.
  snapshot() {
    if (this.status !== 'reward' && !(this.status === 'playing' && this.time === 0)) {
      throw new Error('Save at the start of a wave or while choosing a reward')
    }
    return this.#progress()
  }

  #progress() {
    const { hp, x, y, dx, dy } = this.player
    return {
      version: 4,
      ...saveProgress(this),
      hero: this.hero,
      perfects: this.perfects,
      seed: this.seed,
      difficulty: this.difficulty,
      wave: this.wave,
      status: this.status,
      elapsed: this.elapsed,
      time: this.time,
      uid: this.uid,
      score: this.score,
      kills: this.kills,
      waveHits: this.waveHits,
      player: { hp, x, y, dx, dy },
      runes: [...this.runes],
      unlocked: [...this.unlocked],
      upgrades: this.upgrades.map((u) => u.id),
      choices: this.choices.map((u) => u.id),
    }
  }

  saveCampaign() {
    if (this.trial || this.rift || this.sandbox || this.practice) return null
    if (this.world) {
      if (!this.campaign || !['playing', 'reward'].includes(this.status)) return null
      const { runes, unlocked, choices, ...header } = this.#progress()
      return { ...header, version: 7, battle: captureBattle(this) }
    }
    if (this.status === 'reward' || (this.status === 'playing' && !this.time && !this.skill))
      return this.snapshot()
    if (this.status !== 'playing') return null
    return { ...this.#progress(), version: 5, battle: captureBattle(this) }
  }

  saveChallenge() {
    if ((!this.rift && !this.trial) || this.hunt || this.practice) return null
    if (this.status !== 'playing' && this.status !== 'reward') return null
    return {
      ...this.#progress(),
      version: 5,
      challenge: this.trial ? 'trial' : 'rift',
      battle: captureBattle(this),
    }
  }

  saveSandbox() {
    if (!this.sandbox || this.world || this.status !== 'playing') return null
    return { ...captureSandbox(this), ...saveProgress(this) }
  }

  static loadSandbox(data) {
    return restoreSandbox(this, data, MONSTER, generator)
  }

  static restore(data) {
    return Run.#restore(data, false)
  }

  static loadCampaign(data) {
    return Run.#restore(data, data?.version >= 5, null, this)
  }

  static loadChallenge(data) {
    return Run.#restore(data, true, this)
  }

  static #restore(data, live, Challenge, Campaign = Run) {
    const check = (valid) => {
      if (!valid) throw new Error('Invalid Spell Flood checkpoint')
    }
    const finite = (value, lo, hi) => Number.isFinite(value) && value >= lo && value <= hi
    const list = (array, size) => Array.isArray(array) && array.length === size
    const scrolling = [6, 7].includes(data?.version) && Campaign !== Run
    check(live ? scrolling || data?.version === 5 : [1, 2, 3, 4].includes(data?.version))
    check(Number.isSafeInteger(data.seed))
    check(Challenge ? ['trial', 'rift'].includes(data.challenge) : data.challenge === undefined)
    const trial = data.challenge === 'trial'
    const stacked = !Challenge && !!data.spellbook
    const finalWave = trial ? 3 : Challenge ? 5 : stacked ? 1e6 : 9
    const hero = data.version < 3 ? 'hero' : data.hero
    check(typeof hero === 'string' && Object.hasOwn(HEROES, hero))
    const { difficulty, wave, status, time, elapsed, score, kills, uid, waveHits, player } = data
    const reward = status === 'reward'
    check(typeof difficulty === 'string' && Object.hasOwn(MODES, difficulty))
    check(reward || status === 'playing')
    check(Number.isInteger(wave) && wave >= 1 && wave <= finalWave - (reward ? 1 : 0))
    check([score, kills, uid, waveHits].every((n) => Number.isSafeInteger(n) && n >= 0))
    const run = !Challenge
      ? new Campaign(data.seed, difficulty, hero, true)
      : trial
        ? new Challenge(data.seed, difficulty, data.battle?.initialRunes, hero)
        : new Challenge(data.seed, difficulty, hero)
    if (scrolling && data.version === 7 && data.finalWave !== undefined) {
      check(data.finalWave === FINAL_WAVE)
      run.finalWave = data.finalWave
      run.objectives = data.objective !== undefined
    }
    if (scrolling) restoreRoutes(run, data)
    if (Challenge) check(trial ? run.trial : run.rift)
    const initial = run.upgrades.length
    if (scrolling) {
      check(
        run.campaign &&
          stacked &&
          Array.isArray(data.upgrades) &&
          data.upgrades.length <= Math.min(8, wave - 1),
      )
    } else if (stacked) {
      // Heroes from older campaigns keep every perk they had already earned.
      check(Array.isArray(data.upgrades) && data.upgrades.length <= Math.min(8, wave - 1))
      check(list(data.choices, 0) || (reward && wave < 9 && list(data.choices, 3)))
    } else check(list(data.upgrades, initial + wave - 1) && list(data.choices, reward ? 3 : 0))
    check(run.upgrades.every((u, i) => u.id === data.upgrades[i]))
    if (reward && !trial && !run.objectives) {
      const earliest =
        run.finalWave === FINAL_WAVE ? (huntStart(wave) ?? waveDuration(wave)) : run.duration
      check(finite(time, earliest - EPSILON, Number.MAX_SAFE_INTEGER))
    } else check(live || reward ? finite(time, 0, Number.MAX_SAFE_INTEGER) : time === 0)
    check(finite(elapsed, time - EPSILON, Number.MAX_SAFE_INTEGER))
    for (const id of data.upgrades.slice(initial)) {
      const perk = PERKS.find((u) => u.id === id)
      check(perk && run.levels[id] < perk.limit)
      run.levels[id]++
      run.upgrades.push(perk)
    }
    run.updateStats()
    readProgress(run, data.spellbook, wave, reward)
    // Version 1 had six runes. Grant the new unlocks earned before updating.
    const clears = wave - (reward ? 0 : 1)
    const expected = Challenge ? run.unlocked : earnedRunes(run.unlockOrder, clears)
    const previous =
      data.version < 4
        ? run.unlockOrder.slice(0, Math.min(data.version === 1 ? 6 : 8, clears + 2))
        : expected
    check(data.version === 1 || (Number.isSafeInteger(data.perfects) && data.perfects >= 0))
    run.perfects = data.version === 1 ? 0 : data.perfects
    if (!scrolling) {
      check(
        list(data.unlocked, previous.length) && previous.every((id, i) => data.unlocked[i] === id),
      )
      check(list(data.runes, 2) && data.runes[0] !== data.runes[1])
      for (const id of data.runes) check(previous.includes(id))
    }
    check(Number.isInteger(player?.hp) && finite(player.hp, 1, run.player.maxHp))
    const { hp, x, y, dx, dy } = player
    const b = scrolling ? run.bounds : ARENA
    check(
      finite(x, b.px, b.px2) && finite(y, b.py, b.py2) && finite(dx, -1, 1) && finite(dy, -1, 1),
    )
    run.wave = wave - 1
    run.startWave()
    Object.assign(run, { status, elapsed, time, uid, score, kills, waveHits })
    Object.assign(run.player, { hp, x, y, dx, dy })
    if (!scrolling) {
      run.runes = [...data.runes]
      run.unlocked = expected
    }
    // Do not call clearWave here. Its healing, score and unlock were already
    // awarded before the save, and the three offered cards must stay fixed.
    if (reward) run.spawnIndex = run.schedule.length
    for (const id of scrolling ? [] : data.choices) {
      const perk = PERKS.find((u) => u.id === id)
      check(perk && !run.choices.includes(perk) && run.levels[id] < perk.limit)
      run.choices.push(perk)
    }
    if (live) restoreBattle(run, data.battle, MONSTER, generator)
    return run
  }

  startWave() {
    this.wave++
    if (this.wave > 9) this.biome = 2
    resetSkill(this)
    resetElements(this)
    this.status = 'playing'
    this.schedule = this.world ? [] : wavePlan(this.seed, this.wave)
    this.loot = generator(this.seed + this.wave * 98747)
    this.time = this.spawnIndex = this.casts = this.waveHits = 0
    this.cast = 0.25
    this.castInterval = this.castCD
    this.lastHit = null
    this.shots = []
    this.enemies = []
    this.reindex()
    this.drops = []
    this.choices = []
    Object.assign(this.player, {
      x: this.bounds.width / 2,
      y: this.world ? this.bounds.height / 2 : 366,
      dx: 1,
      dy: 0,
      moving: false,
      dash: 0,
      cooldown: 0,
      invuln: 0,
      haste: 0,
      ward: this.levels.ward,
      dodged: false,
      buffered: false,
    })
  }

  emit(type, from, extra) {
    // Dense blasts can strike hundreds at once. Thin only cosmetic events,
    // never damage, score, sound cues for incoming attacks, or site progress.
    // The renderer reserves a boss finale even when ordinary deaths are capped.
    if (this.fxCount && fxBudget[type] && !(type === 'death' && boss(from))) {
      const count = this.fxCount[type] || 0
      if (count >= fxBudget[type]) {
        if (type === 'hit' && (extra?.reflected || extra?.critical || extra?.boosted)) {
          const candidate = { type, x: from.x, y: from.y, ...extra }
          const last = this.events[this.lastHitIndex]
          if (
            last?.type === 'hit' &&
            hitPriority(candidate, this.view, this.player) >
              hitPriority(last, this.view, this.player)
          )
            this.events[this.lastHitIndex] = candidate
        }
        return
      }
      this.fxCount[type] = count + 1
      if (type === 'hit' && count + 1 === fxBudget.hit) {
        this.hitBudgetSpent = true
        this.lastHitIndex = this.events.length
      }
    }
    this.events.push({ type, x: from.x, y: from.y, ...extra })
  }

  useSkill() {
    return activateSkill(this)
  }

  clearWave() {
    this.score += this.wave * 100 + (this.waveHits === 0 ? 150 : 0)
    this.shots.length = this.drops.length = this.pools.length = 0
    if (this.wave === 9 && (!this.mods || this.sandbox)) {
      this.status = 'won'
      this.emit('won', this.player)
      return
    }
    this.status = 'reward'
    if (!this.rewards || relicWave(this.wave)) this.heal(1)
    this.unlocked = earnedRunes(this.unlockOrder, this.wave)
    if (this.mods) {
      this.emit(this.wave === (this.finalWave ?? 9) ? 'won' : 'clear', this.player)
      return
    }
    const roll = generator(this.seed + this.wave * 48611)
    const eligible = PERKS.filter((u) => this.levels[u.id] < u.limit)
    while (this.choices.length < 3 && eligible.length) {
      this.choices.push(eligible.splice(Math.floor(roll() * eligible.length), 1)[0])
    }
    this.emit('clear', this.player)
  }

  updateStats() {
    this.castCD = 1 / (1 + 0.25 * this.levels.haste)
    this.player.dashCD = 1.65 * 0.75 ** this.levels.dash
    this.player.maxHp = this.mode.hp + this.levels.heart
    if (this.mods) {
      if (this.world && this.power)
        this.castCD = { run: 0.35, max: 0.235, chaos: 1 / 6 }[this.power]
      else if (this.power === 'chaos') this.castCD = 1 / 6
      this.castCD /= 1 + HASTE_PER_RANK * this.mods.haste
      this.player.dashCD *= 1 - 0.1 * this.mods.quickstep
      this.player.maxHp += this.mods.vitality
      if (this.rewards?.treasure === 'thunder') this.castCD /= 1.2
    }
  }

  choose(index) {
    if (this.status !== 'reward' || !Number.isInteger(index) || !this.choices[index]) return
    const u = this.choices[index]
    this.upgrades.push(u)
    this.levels[u.id]++
    this.updateStats()
    if (u.id === 'heart') this.heal(2)
    this.startWave()
  }

  spawn(type, x, y) {
    const [r, health, speed, points] = MONSTER[type]
    const zone = Math.min(2, Math.floor((this.wave - 1) / 3))
    // Opening packs ease new heroes into the controls. Deeper zones account
    // for compound upgrades, without scaling enemies to a player's own choices.
    const campaign = this.mods && !this.sandbox && !this.trial && !this.rift && !this.practice
    const depth = campaign ? Math.min(7, Math.max(0, this.wave - 2)) : 0
    const extra = campaign ? Math.max(0, this.wave - 9) : 0
    const growth = this.difficulty === 'relaxed' ? 0.013 : this.difficulty === 'hard' ? 0.07 : 0.037
    const threat = 1 + depth * depth * growth + extra * (0.29 + 0.028 * extra)
    const hp = Math.min(
      95000,
      Math.round(
        health * (1 + (type === 'knight' ? 0.85 : 0.25) * zone) * this.mode.health * threat,
      ),
    )
    const e = {
      id: ++this.uid,
      type,
      x,
      y,
      r,
      hp,
      maxHp: hp,
      points,
      speed:
        speed *
        this.mode.speed *
        (1 + zone * 0.09 + Math.min(0.8, 0.04 * extra + 0.45 * growth * depth)),
      state: 'move',
      slow: 0,
      chill: 0,
      flash: 0,
      age: 0,
      dx: x < (this.grid ? this.player.x : 640) ? 1 : -1,
      dy: 0,
      vx: 0,
      vy: 0,
      timer: 0,
      attackCD: 0.65,
      phase: 0,
      aim: [],
    }
    // Thousands of world enemies share the same movement and collision loops.
    // Reserve their optional fields in a fixed order so an element, a shrine
    // pulse or a charge does not change the object's shape halfway through.
    if (this.grid) {
      freeBody(e)
      e.approaching = false
      e.homeland = regionAt(x, y) // Fixed at spawn. Presentation only, independent of gameplay RNG.
      e.cell = e.slot = 0
      e.elite = e.wave = undefined
      e.cleaveAt = e.windup = e.endX = e.endY = undefined
      e.venom = e.poisonTime = e.contagious = undefined
      e.marked = e.burn = e.reactAt = undefined
    }
    this.enemies.push(e)
    this.grid?.add(e)
    if (boss(e)) this.emit('boss', e, { enemy: type })
    return e
  }

  step(dt, input = {}) {
    if (this.status !== 'playing' || this.evolutionPending || !(dt > 0)) return
    // A manual cast may have killed the boss between simulation ticks.
    if (this.player.hp > 0 && (this.huntWon || this.quotaWon)) return this.clearWave()
    this.time += dt
    this.elapsed += dt
    while (
      this.spawnIndex < this.schedule.length &&
      this.schedule[this.spawnIndex].time <= this.time + EPSILON
    ) {
      if (this.spawnScheduled(this.schedule[this.spawnIndex++]) === false) {
        this.spawnIndex--
        break
      }
    }
    this.directCampaign?.(dt)
    this.moveHero(dt, input)
    if (this.skill > 0 || this.skillActive > 0) tickSkill(this, dt)
    tickElements(this, dt)
    this.moveEnemies(dt)
    this.moveShots(dt)
    this.moveDrops(dt)
    if (this.grid) {
      // Compact in spawn order. The director and grid use this order to
      // resolve ties, so swapping in the last survivor is not equivalent.
      const enemies = this.enemies
      let kept = 0
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i]
        if (e.hp > 0) enemies[kept++] = e
      }
      enemies.length = kept
    } else this.enemies = this.enemies.filter((e) => e.hp > 0)
    if (this.player.hp <= 0) {
      this.status = 'dead'
      if (this.hazard) this.hazard = null
      this.emit('dead', this.player)
    } else if (
      this.huntWon ||
      this.quotaWon ||
      this.timerWon ||
      (!this.killGoal &&
        this.time + EPSILON >= this.duration &&
        !this.enemies.length &&
        this.spawnIndex === this.schedule.length)
    ) {
      this.clearWave()
    }
  }

  spawnScheduled({ type, x, y }) {
    this.spawn(type, x, y)
  }

  moveHero(dt, input) {
    const p = this.player
    const x = input.x || 0,
      y = input.y || 0
    const length = Math.hypot(x, y)
    p.invuln = Math.max(0, p.invuln - dt)
    p.dash = Math.max(0, p.dash - dt)
    if (!p.dash && this.rewards?.dash) thunderStrike(this)
    p.haste = Math.max(0, p.haste - dt)
    p.cooldown = Math.max(0, p.cooldown - dt)
    if (!p.dash && length) {
      p.dx = x / length
      p.dy = y / length
    }
    // A slightly early press survives until the last 8 ticks of cooldown pass.
    if (input.dash && p.cooldown <= 0.135) p.buffered = true
    if (p.buffered && p.cooldown <= EPSILON) {
      p.buffered = false
      p.dash = 0.16
      if (this.rewards?.ranks?.path) this.rewards.dash = { x: p.x, y: p.y }
      p.dodged = false
      p.invuln = Math.max(p.invuln, 0.3 + this.levels.dash * 0.07)
      p.cooldown = p.dashCD
      this.emit('dash', p, { angle: Math.atan2(p.dy, p.dx) })
      if (this.levels.surge) {
        if (this.mods) castCraft(this, Math.atan2(p.dy, p.dx), p)
        else this.castSpell(this.runes)
      }
    }
    p.moving = !!(length || p.dash)
    const speed = p.dash > 0 ? (this.grid ? 1140 : 870) : this.walkSpeed * Math.min(1, length)
    const b = this.bounds
    const oldX = p.x,
      oldY = p.y
    p.x = clamp(p.x + p.dx * dt * speed, b.px, b.px2)
    p.y = clamp(p.y + p.dy * dt * speed, b.py, b.py2)

    if (this.grid && p.moving) {
      slideBody(p, oldX, oldY)
      p.moving = Math.abs(p.x - oldX) + Math.abs(p.y - oldY) > 0.001
    }

    // Carry fractional frame time through an accepted release. Waiting for
    // a target or for projectile capacity never banks a burst of casts.
    const carry = this.cast > 0 && this.mods ? Math.max(0, dt - this.cast) : 0
    this.cast = Math.max(0, this.cast - dt)
    if (this.cast <= EPSILON && this.castSpell(this.runes)) {
      this.casts++
      if (!this.sandbox || !this.mods) {
        if (this.levels.twin && this.casts % 3 === 0) this.castSpell(this.runes, true)
        if (this.levels.echo && this.casts % 4 === 0)
          this.castSpell(this.mods ? this.runes : [...this.runes].reverse(), true)
      }
      const interval = this.mods ? weaponInterval(this) : 1
      this.castInterval = this.castCD * interval * (p.haste ? 0.68 : 1)
      this.cast = Math.max(0, this.castInterval - carry)
    }
  }

  nearest(x, y, ignore = null, range = Infinity) {
    if (this.grid) return this.grid.nearest(x, y, ignore, range)
    let best,
      distance = range ** 2
    for (const e of this.enemies) {
      if (e.hp <= 0 || ignore?.has(e.id)) continue
      const d = dist2(x, y, e)
      if (d <= distance) {
        best = e
        distance = d
      }
    }
    return best
  }

  weaponTarget(range = boltRange(this)) {
    const { x, y } = this.player
    // An old trailing pack must not draw casts off the narrow side of a
    // phone screen or trigger awakened stars across the entire continent.
    if (this.grid) {
      const view = encounterView(this)
      // Prefer room for a whole bolt. A foe pressed to the same wall
      // can still take a glancing hit on its near side.
      return (
        this.grid.nearest(x, y, null, range, view, boltRadius(this)) ??
        this.grid.nearest(x, y, null, range, view, 6)
      )
    }
    return this.nearest(x, y, null, range)
  }

  castSpell(runes, secondary = false) {
    const p = this.player
    let target = secondary ? this.nearest(p.x, p.y) : this.weaponTarget()
    if (!target) return false
    if (this.mods && !secondary) return castWeapon(this, target)
    if (secondary) target = this.nearest(p.x, p.y, new Set([target.id])) || target
    const travel = Math.min(0.48, Math.sqrt(dist2(p.x, p.y, target)) / boltSpeed(this))
    const angle = Math.atan2(
      target.y - p.y + target.vy * travel,
      target.x - p.x + target.vx * travel,
    )
    if (this.mods) return castCraft(this, angle)
    this.projectile('bolt', p.x, p.y, angle, runes)
    this.emit('cast', p, { rune: runes[0], second: runes[1], angle })
    return true
  }

  projectile(kind, x, y, angle, runes, skip) {
    const [baseSpeed, r, range, power] = {
      bolt: [650, 8, 1310, 20],
      fork: [510, 6, runes.length ? 215 : 560, 17],
      recall: [620, 8, 2180, 19],
      pierce: [815, 11, 615, 23],
      orbit: [665, 9, 1280, 13],
      ricochet: [770, 9, 1410, 16],
      prism: [630, 6, 1060, 13],
    }[kind]
    const speed = baseSpeed * this.spellReach
    const hit = new Set()
    if (skip) hit.add(skip.id)
    this.shots.push({
      id: ++this.uid,
      x,
      y,
      kind,
      speed,
      r: r * (1 + 0.25 * this.levels.reach) * this.spellReach,
      vx: speed * Math.cos(angle),
      vy: speed * Math.sin(angle),
      color: RUNES[kind === 'bolt' ? runes[0] : kind].color,
      hostile: false,
      life: range / baseSpeed,
      hit,
      power,
      runes: [...runes],
    })
    return this.shots.at(-1)
  }

  moveShots(dt) {
    // New branches start next tick. Acquiring a rank never restarts a cast.
    if (this.mods) tickCraft(this, dt)
    const count = this.shots.length
    const { width, height } = this.bounds
    const reach = this.spellReach
    for (let i = 0; i < count; i++) {
      const s = this.shots[i]
      const p = this.player
      s.life -= dt
      if (s.hostile) {
        if (s.life <= 0) continue // Owner was defeated earlier this tick.
        if (this.grid && wallHit(s.x, s.y, s.x + s.vx * dt, s.y + s.vy * dt, s.r)) {
          s.life = 0
          continue
        }
        s.x += s.vx * dt
        s.y += s.vy * dt
        if (inRange(s.x, s.y, p, s.r)) {
          // A perfect dash redirects the first hostile shot as a double-power
          // volley from its point of contact, including every equipped rank.
          if (p.dash > 0 && p.invuln > 0 && !p.dodged && p.hp > 0) {
            const enemy = this.nearest(s.x, s.y)
            const a = enemy ? Math.atan2(enemy.y - s.y, enemy.x - s.x) : Math.atan2(-s.vy, -s.vx)
            if (this.mods) {
              castCraft(this, a, s, 1, true)
              this.hurt(s.source, 'arrow', true)
              s.life = 0
              continue
            }
            const shot = this.projectile('bolt', s.x, s.y, a, [this.runes[1]])
            if (shot) {
              shot.parry = true
              shot.target = enemy
              shot.power = 40
              shot.speed = 920 * reach
              shot.life = 1.4
              shot.color = '#ffe987'
              shot.r += 2
              shot.vx = shot.speed * Math.cos(a)
              shot.vy = shot.speed * Math.sin(a)
              this.hurt(s.source, 'arrow', true)
            } else this.hurt(s.source, 'arrow')
          } else this.hurt(s.source, 'arrow')
          s.life = 0
        }
        if (s.x < 0 || s.x > width || s.y < 0 || s.y > height) s.life = 0
        continue
      }
      if (s.craft && this.mods) {
        moveCraftShot(this, s, dt)
        continue
      }
      igniteShot(this, s)
      if (s.parry || s.kind === 'prism' || s.kind === 'ricochet') seek(this, s, dt)
      if (s.orbitTime > 0) {
        s.orbitTime -= dt
        const spin = s.angle + ((0.84 - s.orbitTime) * TAU) / 0.84
        s.x = p.x + Math.cos(spin) * 92 * reach
        s.y = p.y + Math.sin(spin) * 92 * reach
        for (const e of shotTargets(this, s.x, s.y, s.r, this.grid?.shotTargets, s)) {
          if (e.hp <= 0 || s.hit.has(e.id)) continue
          if (
            this.grid && hasBossMask(e)
              ? hitBoss(this, e, s.x, s.y, s.x, s.y, shotRadius(s)) > 1
              : !inRange(s.x, s.y, e, s.r)
          )
            continue
          s.hit.add(e.id)
          if (s.lit) applyElement(this, e, 'ember')
          this.damage(e, 13, s.color, s)
        }
        if (s.orbitTime > 0) continue
        const enemy = this.nearest(s.x, s.y)
        const aim = enemy ? Math.atan2(enemy.y - s.y, enemy.x - s.x) : spin
        s.vx = Math.cos(aim) * s.speed
        s.vy = Math.sin(aim) * s.speed
        s.hit.clear()
      }
      const returning = s.kind === 'recall'
      const caught = returning && inRange(s.x, s.y, p, s.speed * dt)
      if (returning) {
        const angle = Math.atan2(p.y - s.y, p.x - s.x)
        s.vx = s.speed * Math.cos(angle)
        s.vy = s.speed * Math.sin(angle)
      }
      const x = s.x,
        y = s.y
      const wall = this.grid && wallHit(x, y, x + s.vx * dt, y + s.vy * dt, s.r)
      const step = dt * (wall ? wall.t : 1)
      s.x += s.vx * step
      s.y += s.vy * step
      // Let missed shots release their runes at the edge of the arena.
      if (!returning && (s.x < 0 || s.x > width || s.y < 0 || s.y > height)) s.life = 0
      let contact
      const angle = Math.atan2(s.vy, s.vx)
      // Fragments also sweep the boss silhouette. The retired arena
      // replay (no grid) keeps its original circular hit rules.
      const midX = (x + s.x) / 2,
        midY = (y + s.y) / 2
      const reachShot = s.r + Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) / 2
      for (const e of shotTargets(this, midX, midY, reachShot, this.grid?.shotTargets, s)) {
        if (e.hp <= 0 || s.hit.has(e.id)) continue
        if (this.grid && hasBossMask(e)) {
          const t = hitBoss(this, e, x, y, s.x, s.y, shotRadius(s))
          if (t > 1) continue
          if (
            !returning &&
            s.kind !== 'pierce' &&
            !(s.kind === 'fork' && s.runes[0] === 'recall')
          ) {
            s.x = x + (s.x - x) * t
            s.y = y + (s.y - y) * t
          }
        } else if (wall || !inRange(s.x, s.y, e, s.r)) continue
        s.hit.add(e.id)
        if (s.lit) applyElement(this, e, 'ember')
        if (s.kind === 'prism') e.marked = 2.5
        this.damage(e, s.power, s.color, s)
        if (s.kind === 'ricochet') {
          const next = this.nearest(e.x, e.y, s.hit, 440 * reach)
          const aim = next ? Math.atan2(next.y - e.y, next.x - e.x) : angle
          this.emit('element', e, { r: 38, color: RUNES.ricochet.color, rune: 'ricochet' })
          this.trigger(s.runes, e.x, e.y, aim, e)
          if (--s.bounces === 0 || !next) s.life = 0
          else {
            s.target = next
            s.vx = Math.cos(aim) * s.speed
            s.vy = Math.sin(aim) * s.speed
          }
          break
        }
        if (s.kind === 'bolt' && this.levels.frostbite) e.slow = Math.max(e.slow, 2)
        if (s.kind === 'pierce') {
          this.trigger(s.runes, s.x, s.y, angle, e)
          if (s.hit.size >= 5) {
            s.life = 0
            break
          }
        } else if (!returning && !(s.kind === 'fork' && s.runes[0] === 'recall')) {
          contact = e
          s.life = 0
          break
        }
      }
      if (wall && !contact) {
        s.life = 0
        continue
      }
      if (caught) {
        const target = this.nearest(p.x, p.y)
        const aim = target ? Math.atan2(target.y - p.y, target.x - p.x) : angle + Math.PI
        this.trigger(s.runes, p.x, p.y, aim)
        s.life = 0
      } else if (s.life <= 0 && !returning && s.kind !== 'pierce' && s.kind !== 'ricochet') {
        this.trigger(s.runes, s.x, s.y, angle, contact)
      }
    }
    if (this.mods) compactShots(this)
    else this.shots = this.shots.filter((s) => s.life > 0)
  }

  trigger(runes, x, y, angle, target) {
    if (!runes.length) return
    const [rune, ...rest] = runes
    const color = RUNES[rune].color
    const scale = 1 + 0.25 * this.levels.reach
    const width = scale * this.spellReach
    const b = this.bounds
    if (rune === 'prism') {
      launchPrism(this, x, y, angle, rest)
    } else if (rune === 'ricochet') {
      const shot = this.projectile('ricochet', x, y, angle, rest, target)
      if (shot) {
        shot.bounces = 3
        seek(this, shot, 0)
        igniteShot(this, shot)
        if (!shot.target && target?.hp > 0) {
          shot.hit.delete(target.id)
          shot.target = target
        }
      }
      this.emit('element', { x, y }, { r: 43, color, rune })
      this.trigger(rest, x, y, angle, target)
    } else if (rune === 'ember' || rune === 'toxin') {
      layField(this, rune, x, y, scale)
      this.trigger(rest, x, y, angle, target)
    } else if (rune === 'fork') {
      for (const offset of [-0.43, 0, 0.43]) {
        this.projectile('fork', x, y, angle + offset, rest, target)
      }
      this.emit('burst', { x, y }, { r: 28, color, rune, angle })
    } else if (rune === 'vortex') {
      const r = 158 * width
      this.emit('vortex', { x, y }, { r, color })
      for (const e of this.targets(x, y, r)) {
        if (e.hp <= 0 || !inRange(x, y, e, r)) continue
        this.damage(e, 16, color)
        if (!boss(e) && e.state === 'move') {
          e.x = clamp(x + (e.x - x) * 0.25, b.ex, b.ex2)
          e.y = clamp(y + (e.y - y) * 0.25, b.ey, b.ey2)
          this.grid?.move(e)
        }
      }
      this.trigger(rest, x, y, angle)
    } else if (rune === 'orbit') {
      // Attach the pair to the caster. Stagger separate casts so a burst
      // of forks or lances interleaves the stars around the whole circle.
      const p = this.player
      const offset = angle + this.uid * 1.2
      for (const a of [offset, offset + Math.PI]) {
        const orbit = 92 * this.spellReach
        const star = this.projectile(
          'orbit',
          p.x + orbit * Math.cos(a),
          p.y + orbit * Math.sin(a),
          a,
          rest,
        )
        if (!star) continue
        star.angle = a
        star.orbitTime = 0.84
        star.life += star.orbitTime
      }
      this.emit('orbit', p)
    } else if (rune === 'recall' || rune === 'pierce') {
      this.projectile(rune, x, y, angle, rest)
      this.emit('gate', { x, y }, { color, rune, angle })
      // A lethal first hit still counts as the first lance impact.
      if (rune === 'pierce' && target?.hp === 0) this.trigger(rest, x, y, angle)
    } else if (rune === 'chain') {
      const seen = new Set()
      for (let jump = 0; jump < 4; jump++) {
        const e = this.nearest(x, y, seen, (jump ? 125 : 300) * width)
        if (!e) break
        seen.add(e.id)
        this.emit('arc', { x, y }, { tx: e.x, ty: e.y, color })
        angle = Math.atan2(e.y - y, e.x - x)
        x = e.x
        y = e.y
        applyElement(this, e, 'chain')
        this.damage(e, 20, color)
      }
      this.trigger(rest, x, y, angle)
    } else {
      const frost = rune === 'frost'
      const r = (frost ? 135 : 98) * width
      this.emit('burst', { x, y }, { r, color, rune })
      for (const e of this.targets(x, y, r)) {
        if (e.hp <= 0 || !inRange(x, y, e, r)) continue
        const bonus = !frost && e.chill
        if (!frost) applyElement(this, e, 'blast')
        this.damage(e, frost ? 12 : bonus && !e.chill ? 42 : 28, color)
        if (frost) {
          e.slow = Math.max(e.slow, 2.3)
          e.chill = 2.3
          applyElement(this, e, 'frost')
        } else if (!boss(e) && e.state === 'move') {
          const a = Math.atan2(e.y - y, e.x - x)
          const push = 24 * this.spellReach
          e.x = clamp(e.x + Math.cos(a) * push, b.ex, b.ex2)
          e.y = clamp(e.y + Math.sin(a) * push, b.ey, b.ey2)
          this.grid?.move(e)
        }
      }
      this.trigger(rest, x, y, angle)
    }
  }

  // Aim is locked at the beginning of the warning. Moving across the painted
  // path is safe until progress reaches one. A kill cancels the whole attack.
  get warnings() {
    const warnings = []
    for (const e of this.enemies) {
      if (e.state !== 'aim' || e.hp <= 0 || e.pattern === 'orbit') continue
      const progress = clamp(1 - e.timer / e.windup, 0, 1)
      for (const a of e.aim) {
        const marker = { ...a, progress }
        if (e.pattern === 'flare') marker.flare = true
        if (this.world) {
          if (a.kind === 'arrow') clipPath(marker)
          marker.originX = e.x
          marker.originY = e.y
          marker.source ??= e.type
          marker.first = a === e.aim[0]
        }
        warnings.push(marker)
      }
    }
    return warnings
  }

  telegraph(e, kind) {
    const p = this.player
    const b = this.bounds
    const world = !!this.grid
    const monarch = e.type === 'king'
    const enraged = monarch && e.hp < e.maxHp / 2
    // Lock onto predictable movement once, at the start of the warning.
    // Braking or turning can then take the hero clear of the target.
    const forecast = this.campaign && this.difficulty !== 'relaxed'
    const lead = forecast
      ? (kind === 'circle' ? 0.97 : kind === 'charge' ? 0.82 : 0.72) * this.mode.warning
      : kind === 'arrow'
        ? 0.2
        : kind === 'charge'
          ? 0.46
          : 0.32
    const x = clamp(p.x + (p.moving ? p.dx * this.walkSpeed * lead : 0), b.px, b.px2)
    const y = clamp(p.y + (p.moving ? p.dy * this.walkSpeed * lead : 0), b.py, b.py2)
    const angle = Math.atan2(y - e.y, x - e.x)
    e.dx = Math.cos(angle)
    e.dy = Math.sin(angle)
    e.state = 'aim'
    e.aim = []
    e.windup = { charge: 0.72, arrow: 0.64, circle: 1.08 }[kind] * this.mode.warning
    e.timer = e.windup
    if (kind === 'charge') {
      const max = (boss(e) ? 660 : 535) * (world ? 1.4 : 1)
      const edgeX = ((world ? (e.dx > 0 ? b.ex2 : b.ex) : e.dx > 0 ? 1210 : 70) - e.x) / e.dx
      const edgeY = ((world ? (e.dy > 0 ? b.ey2 : b.ey) : e.dy > 0 ? 640 : 94) - e.y) / e.dy
      const travel = Math.min(max, edgeX > 0 ? edgeX : Infinity, edgeY > 0 ? edgeY : Infinity)
      const tx = e.x + e.dx * travel
      const ty = e.y + e.dy * travel
      const path = { kind, x: e.x, y: e.y, tx, ty, r: e.r }
      e.aim.push(world ? clipPath(path) : path)
    } else if (kind === 'arrow') {
      const half = monarch ? (enraged ? 5 : 3) : boss(e) ? 2 : 0
      for (let i = -half; i <= half; i++) {
        const a = angle + i * (monarch ? 0.35 : 0.27)
        const tx = e.x + Math.cos(a) * 1450,
          ty = e.y + Math.sin(a) * 1450
        e.aim.push({ kind, x: e.x, y: e.y, tx, ty, r: boss(e) ? 9 : 7 })
      }
    } else {
      const r = (monarch ? 94 : 70) * (world ? 1.35 : 1)
      e.aim.push({ kind, x, y, tx: x, ty: y, r })
      if (monarch) {
        const count = enraged ? 5 : 3
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU + e.phase
          const offset = world ? 280 : 207
          const sx = x + Math.cos(a) * offset,
            sy = y + Math.sin(a) * offset
          if (sx > 45 && sx < b.width - 45 && sy > 70 && sy < b.height - 65) {
            e.aim.push({ kind, x: sx, y: sy, tx: sx, ty: sy, r: r - 15 })
          }
        }
      }
    }
    this.emit('warn', e, { kind, source: e.type, caster: e.id })
  }

  release(e) {
    if (releaseMob(this, e)) return
    if (e.pattern === 'orbit') return startSweep(e)
    const flare = e.pattern === 'flare'
    if (flare) delete e.pattern
    const [first] = e.aim
    const kind = first.kind
    if (kind === 'charge') {
      e.state = 'charge'
      e.endX = first.tx
      e.endY = first.ty
      this.emit('charge', e)
    } else {
      e.state = 'rest'
      e.timer = flare ? 1.1 : 0.5
      if (kind === 'arrow') {
        const speed = boss(e)
          ? bossArrowSpeed(this, e)
          : 315 * this.mode.speed * (this.grid ? 1.42 : 1)
        for (const a of e.aim) {
          this.shots.push({
            id: ++this.uid,
            kind: 'enemy',
            hostile: true,
            source: e.type,
            caster: e.id,
            x: e.x,
            y: e.y,
            r: a.r,
            color: RED,
            life: 5,
            vx: ((a.tx - a.x) / 1450) * speed,
            vy: ((a.ty - a.y) / 1450) * speed,
          })
        }
      } else {
        for (const a of e.aim) {
          this.emit('burst', a, { r: a.r, color: RED, caster: e.id, source: e.type })
          if (inRange(a.x, a.y, this.player, a.r)) this.hurt(e.type, 'circle')
        }
      }
    }
    e.aim = []
    if (e.type === 'knight' && (kind === 'charge' || flare)) {
      e.attackCD = 0
      return
    }
    e.attackCD =
      e.type === 'king'
        ? e.hp < e.maxHp / 2
          ? 0.48
          : 0.9
        : e.type === 'knight'
          ? 1.1
          : e.type === 'mage'
            ? 2.1
            : 1.65
  }

  pursue(e, dt) {
    const world = !!this.grid
    const p = this.player
    const type = e.type
    // Far troops still advance every tick. They need neither predictive
    // flanking nor expensive angles until they approach attack range.
    if (world) {
      const x = p.x - e.x,
        y = p.y - e.y
      const squared = x * x + y * y
      const pack = type === 'wisp' || type === 'bat'
      if (detour(e, p, pack ? 480 : 890)) {
        const step = dt * e.speed * (e.slow ? (boss(e) ? 0.63 : 0.38) : 1)
        e.x += e.dx * step
        e.y += e.dy * step
        return
      }
      // A previous encounter does not let a caster start new attacks
      // from behind the camera. Committed attacks still finish normally.
      if (squared > 1120 ** 2 || (this.entryView && outside(this.entryView, e.x, e.y, 0))) {
        const inverse = 1 / Math.sqrt(squared)
        const step = dt * e.speed * (e.slow ? (boss(e) ? 0.63 : 0.38) : 1)
        e.dx = x * inverse
        e.dy = y * inverse
        e.x += e.dx * step
        e.y += e.dy * step
        return
      }
    }
    const scale = world ? 1.4 : 1
    // Bats cut across a kiting path, wisps flock in from different sides.
    // Beyond 350 units even the longer bat lead is capped.
    if (type === 'bat' || type === 'wisp') {
      const x = p.x - e.x,
        y = p.y - e.y
      const distance = x * x + y * y > 350 ** 2 ? 350 : Math.hypot(x, y)
      let angle
      if (p.moving && distance > 40) {
        const lead = Math.min(distance * 0.67, (type === 'bat' ? 166 : 80) * scale)
        angle = Math.atan2(p.y + lead * p.dy - e.y, p.x + lead * p.dx - e.x)
      } else angle = Math.atan2(y, x)
      const flank = type === 'bat' ? 0.52 : 0.23
      angle += (e.id % 2 ? -1 : 1) * flank * clamp((distance - 80) / 160, 0, 1)
      e.dx = Math.cos(angle)
      e.dy = Math.sin(angle)
      const speed = e.slow ? e.speed * 0.38 : e.speed
      e.x += e.dx * speed * dt
      e.y += e.dy * speed * dt
      return
    }
    if (pursueMob(this, e, dt)) return
    const ranged = type === 'mage' || type === 'archer'
    const distance = Math.hypot(p.x - e.x, p.y - e.y)
    let angle = Math.atan2(p.y - e.y, p.x - e.x)
    e.dx = Math.cos(angle)
    e.dy = Math.sin(angle)
    let speed = e.speed
    if (e.slow) speed *= boss(e) ? 0.63 : 0.38
    const inside = world || (e.x >= 66 && e.x <= 1214 && e.y >= 92 && e.y <= 642)
    if (ranged && inside && distance < 315 * scale && this.time < this.duration) {
      angle += (e.id % 2 ? 1 : -1) * (distance < 195 * scale ? 2.35 : 1.38)
      if (!world) speed *= 0.7
    }
    e.x += Math.cos(angle) * speed * dt
    e.y += Math.sin(angle) * speed * dt

    if (e.attackCD > 0 || (!world && (e.x < 66 || e.x > 1214 || e.y < 92 || e.y > 642))) return
    if (ranged && distance < 560 * scale) this.telegraph(e, type === 'mage' ? 'circle' : 'arrow')
    else if (type === 'brute' && distance < 450 * scale) {
      // Avoid overlapping horn charges in a moving flank. A held charge
      // receives its full ordinary warning whenever it gets the lane.
      if (
        (this.route === 'breakers' || this.route === 'stampede') &&
        this.enemies.some(
          (other) =>
            other.hp > 0 &&
            other !== e &&
            (other.type === 'brute' || boss(other)) &&
            (other.state === 'aim' || other.state === 'charge' || other.pattern === 'sweep'),
        )
      ) {
        e.attackCD = 0.2
        return
      }
      this.telegraph(e, 'charge')
    } else if ((type === 'knight' && distance < 540 * scale) || type === 'king') {
      if (this.world) nextBossAttack(this, e)
      else {
        // Maintain old arena encounters when importing a historical run.
        const attacks =
          type === 'knight'
            ? ['charge', 'arrow', 'charge']
            : e.hp < e.maxHp / 2
              ? ['circle', 'charge', 'arrow', 'charge', 'arrow']
              : ['arrow', 'charge', 'circle', 'charge']
        this.telegraph(e, attacks[e.phase++ % attacks.length])
      }
    }
  }

  moveEnemies(dt) {
    const bounds = this.bounds
    const view = this.world && encounterView(this)
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      const oldX = e.x,
        oldY = e.y
      e.age += dt
      if (e.approaching && view) {
        approach(this, e, view, dt)
        if (!e.approaching) this.log?.encounter?.(e, this.wave)
        continue
      }
      e.slow = Math.max(0, e.slow - dt)
      e.chill = Math.max(0, e.chill - dt)
      e.flash = Math.max(0, e.flash - dt)
      if (e.freezeGuard > 0) e.freezeGuard = Math.max(0, e.freezeGuard - dt)
      if (e.frozen > 0) {
        e.frozen = Math.max(0, e.frozen - dt)
        e.vx = e.vy = 0
        continue
      }
      e.timer -= dt
      if (e.state === 'aim') {
        if (e.timer <= 0) this.release(e)
      } else if (e.state === 'charge') {
        const step =
          dt * (boss(e) ? bossChargeSpeed(this) : 675 * this.mode.speed * (this.grid ? 1.4 : 1))
        if (Math.hypot(e.x - e.endX, e.y - e.endY) <= step) {
          e.x = e.endX
          e.y = e.endY
          e.state = 'rest'
          e.timer = this.world && e.type === 'knight' ? (rematch(this) ? 0.38 : 1.1) : 0.68
        } else {
          e.x += e.dx * step
          e.y += e.dy * step
        }
      } else if (e.state === 'rest') {
        if (e.pattern === 'sweep') advanceSweep(this, e, dt)
        else if (e.timer <= 0) {
          if (e.pattern) delete e.pattern
          e.state = 'move'
        }
      } else if (view && (e.type === 'king' || e.type === 'knight') && changePhase(e)) {
        // Both the simulation and presentation wait for the same reset.
      } else {
        e.attackCD -= dt
        this.pursue(e, dt)
      }
      if (this.grid) {
        if (e.type === 'burrower' && e.state === 'rest') freeBody(e)
        else if (
          (oldX !== e.x || oldY !== e.y) &&
          slideBody(e, oldX, oldY) &&
          e.state === 'charge'
        ) {
          e.state = 'rest'
          e.timer = 0.68
        }
      }
      e.x = clamp(e.x, bounds.ex, bounds.ex2)
      e.y = clamp(e.y, bounds.ey, bounds.ey2)
      // A burrow exit is a teleport. Feeding its displacement into the next
      // predictive aim would send a volley far beyond the stationary worm.
      if (this.grid && e.type === 'burrower' && e.state === 'rest') {
        e.vx = e.vy = 0
      } else {
        e.vx = (e.x - oldX) / dt
        e.vy = (e.y - oldY) / dt
      }
    }

    if (this.grid) this.grid.rebuild(this.enemies, dt)
    else this.separateArena(dt)
    // Positions and facing are final for the tick, including enemy separation.
    for (const e of this.grid?.bosses ?? this.enemies)
      if (hasBossMask(e) && e.hp > 0) advanceBossPose(e)
    for (const e of this.targets(this.player.x, this.player.y, this.player.r)) {
      if (e.hp > 0 && e.age >= 0.5 && inRange(e.x, e.y, this.player, e.r))
        this.hurt(e.type, e.state === 'charge' ? 'charge' : 'contact')
    }
  }

  separateArena(dt) {
    // A soft separation force keeps packs readable. Locked telegraphs and
    // charging enemies always stay on the original path.
    for (let i = 1; i < this.enemies.length; i++) {
      const a = this.enemies[i]
      for (let j = 0; j < i; j++) {
        const b = this.enemies[j]
        const dx = a.x - b.x,
          dy = a.y - b.y
        const min = a.r + b.r + 3
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01
        if (d >= min) continue
        const scale = ((min - d) / d) * Math.min(0.5, dt * 15)
        const sx = dx ? dx * scale : 0.25
        const sy = dy * scale
        if (a.state === 'move') {
          a.x += sx
          a.y += sy
        }
        if (b.state === 'move') {
          b.x -= sx
          b.y -= sy
        }
      }
    }
  }

  hurt(source, attack = 'contact', parried = false) {
    const p = this.player
    // A burn or reflected projectile can finish a hunt before a later
    // collision in the same tick. Escaping guards cannot take the kill back.
    if (p.hp <= 0 || this.huntWon || this.quotaWon) return
    if (p.invuln > 0) {
      // One bonus per dash, only during the short active movement window.
      if (p.dash > 0 && !p.dodged) {
        p.dodged = true
        this.perfects++
        this.score += 50
        this.skill = Math.max(0, this.skill - 2)
        this.log?.dodge?.(parried)
        this.emit('perfect', p, { parried })
        if (this.rewards?.ranks?.light) secondLight(this)
      }
      return
    }
    p.invuln = 1.1
    if (this.rewards?.shield) {
      this.rewards.shield = false
      this.emit('block', p)
      return
    }
    if (p.ward) {
      p.ward--
      this.emit('block', p)
      return
    }
    const heavy =
      (source === 'knight' || source === 'king') &&
      (attack === 'charge' || attack === 'circle') &&
      heavyAttacks(this)
    p.hp = Math.max(0, p.hp - (heavy ? 2 : 1))
    this.waveHits++
    this.log?.wounded?.()
    this.lastHit = { source, attack }
    this.emit('hurt', p)
    if (this.blessing === 3) rescue(this)
  }

  heal(amount) {
    const p = this.player
    const recovered = Math.min(amount, p.maxHp - p.hp)
    if (recovered > 0 && p.hp > 0) {
      p.hp += recovered
      this.emit('heal', p, { amount: recovered })
    }
  }

  closeBoss(e) {
    return (
      this.killGoal &&
      boss(e) &&
      (e.x - this.player.x) ** 2 + (e.y - this.player.y) ** 2 <= 400 ** 2
    )
  }

  damage(e, power, color, shot, critical = false) {
    if (e.hp <= 0 || e.approaching) return
    if (this.mods) power *= 1 + POWER_PER_RANK * this.mods.power
    if (this.rewards) power *= rewardDamage(this)
    if (this.closeBoss(e)) power *= 1.15
    if (this.surgeWave) power *= 1 + surgePercent(this) / 100
    power = mobDamage(this, e, power)
    if (this.grid && this.sitePower) power *= 1.2
    const level = this.sandbox && this.mods ? 0 : this.levels.power
    const damage = Math.round(
      power * (1 + level * 0.3) * (e.chill ? (this.campaign ? 1.2 : 1.5) : 1),
    )
    const before = e.hp
    e.hp = Math.max(0, e.hp - damage)
    this.log?.hit(this.elapsed, before - e.hp, e)
    e.flash = 0.09
    // A single blast can hit a dense pack hundreds of times. Skip allocating
    // cosmetic event payloads once the crowd has filled this tick's quota.
    // Late priority contacts still compete for the last cosmetic slot.
    if (!this.hitBudgetSpent || shot?.parry || critical || e.chill > 0) {
      const impactRune =
        shot &&
        (shot.art || (shot.lit ? 'ember' : shot.kind === 'bolt' ? shot.runes[0] : shot.kind))
      this.emit('hit', this.grid && shot && hasBossMask(e) ? shot : e, {
        damage,
        color,
        id: e.id,
        boosted: e.chill > 0,
        impactRune,
        weapon: shot?.craft?.primary,
        vx: shot?.vx,
        vy: shot?.vy,
        reflected: !!shot?.parry,
        critical,
        lethal: !e.hp,
      })
    }
    if (this.mods) craftDamage(this, e, before - e.hp)
    if (e.hp > 0) return
    if (e.type === 'king' || e.type === 'knight') {
      // Do not splice while a projectile iteration is in progress.
      for (const s of this.shots) if (s.hostile && s.caster === e.id) s.life = 0
    }
    this.emit('death', e, {
      enemy: e.type,
      flip: e.dx < 0,
      id: e.id,
      state: e.state,
      homeland: e.homeland,
      elite: e.elite,
    })
    if (this.hazard?.owner === e.id) this.hazard = null
    this.kills++
    this.onDefeat?.(e)
    spread(this, e)
    this.score += e.points
    const chance = this.loot()
    if (chance < 0.047 || (e.type === 'brute' && chance < 0.27)) {
      // Big late packs used to return several hearts each, on top of
      // the clear heal. Thin only heart drops, keeping the same loot stream.
      const roll = this.loot()
      const kind = roll < 0.45 ? 'heart' : 'haste'
      if (kind === 'heart' && this.campaign && this.difficulty !== 'relaxed') {
        const chance = heavyAttacks(this) ? 0.15 : 0.45 - 0.06 * clamp(this.wave - 4, 0, 3)
        if (roll >= chance) return
      }
      this.drops.push({
        id: ++this.uid,
        kind,
        x: clamp(e.x, this.bounds.px, this.bounds.px2),
        y: clamp(e.y, this.bounds.py, this.bounds.py2),
        life: 9,
      })
    }
  }

  moveDrops(dt) {
    const p = this.player
    for (const d of this.drops) {
      d.life -= dt
      if (d.kind === 'heart' && p.hp >= p.maxHp) continue
      const distance = Math.sqrt(dist2(p.x, p.y, d))
      if (distance < 30 && p.hp > 0) {
        if (d.kind === 'heart') this.heal(1)
        else p.haste = 6
        this.emit('pickup', d, { kind: d.kind })
        d.life = 0
      } else if (
        distance < (this.rewards?.treasure === 'compass' ? 360 : this.grid ? 180 : 105) &&
        distance > 0
      ) {
        const speed = this.grid ? 705 : 415
        d.x += ((p.x - d.x) / distance) * speed * dt
        d.y += ((p.y - d.y) / distance) * speed * dt
      }
    }
    this.drops = this.drops.filter((d) => d.life > 0)
  }
}
