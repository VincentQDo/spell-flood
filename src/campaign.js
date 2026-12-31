import {
  FINAL_WAVE,
  MAX_SIGILS,
  bossGoal,
  bossHealth,
  huntStart,
  heavyAttacks,
  killGoal,
  waveDuration,
} from './campaignPacing.js'
import { migrateCampaign } from './legacySave.js'
import { worldSize as world, defaultZoom } from './viewport.js'
import { Run, RUNES, plannedWave } from './sim.js'
import { completeSkippedActs, routeAt } from './routes.js'
import { tickHazard } from './hazards.js'
import { campaignRanks } from './modifiers.js'
import { advance, collectXP, enableProgress } from './progression.js'
import { newRewards, resetRewards, saveRewards, restoreRewards } from './rewards.js'
import { initSites, tickSites, regionAt } from './sites.js'
import { saveSites, restoreSites } from './worldState.js'
import { CombatLog } from './report.js'
import { captureLog, restoreLog } from './battleSave.js'
import { encounterView, entrance, outside } from './arrivals.js'
import { formationFor, bearing } from './formations.js'
import {
  guarded,
  escortPoints,
  strengthenEnemy,
  rewardPacts,
  savePacts,
  restorePacts,
} from './pacts.js'

const boss = (enemy) => enemy.type === 'knight' || enemy.type === 'king'
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))

function restoreObjective(run, data) {
  if (!run.objectives) return
  const { kills, bossSpawns } = data ?? {}
  if (
    !Number.isInteger(kills) ||
    kills < 0 ||
    kills > run.kills ||
    !Number.isInteger(bossSpawns) ||
    bossSpawns < 0 ||
    bossSpawns > run.leaders.length ||
    (bossSpawns && kills < bossGoal(run, bossSpawns))
  )
    throw Error('Invalid wave objective')
  run.startKills = run.kills - kills
  run.bossSpawns = bossSpawns
  if (run.huntIndex >= 0 && bossSpawns && !run.boss && kills <= run.killGoal)
    throw Error('Missing hunt boss')
  if (run.status === 'reward' && ((!run.huntWon && !run.quotaWon) || run.enemies.length))
    throw Error('Unfinished wave objective')
}

// Rebase a 1.x or 2.0 battle without replaying the first half of the wave.
// All geometry moves by the same amount, including locked warning endpoints.
function migrateArena(run, ranks) {
  const ox = world.width / 2 - 640
  const oy = world.height / 2 - 366
  function move(item) {
    if (item.x !== undefined) {
      item.x += ox
      item.y += oy
    }
    if (item.tx !== undefined) {
      item.tx += ox
      item.ty += oy
    }
    if (item.endX !== undefined) {
      item.endX += ox
      item.endY += oy
    }
  }
  move(run.player)
  for (const enemy of run.enemies) {
    move(enemy)
    for (const path of enemy.aim) move(path)
    enemy.speed *= 1.4
  }
  for (const list of [
    run.shots,
    run.marks,
    run.spirits,
    run.drops,
    run.pools,
    run.gems,
    run.craftState?.trails,
    run.craftState?.echoes,
  ])
    if (list) for (const item of list) move(item)
  enableProgress(run, ranks)
  // Old wave-end perks become a free upgrade and no longer open a slot editor.
  if (run.choices.length) {
    run.choices = []
    run.chests++
    advance(run)
  }
  run.region = regionAt(run.player.x, run.player.y)
}

export class Campaign extends Run {
  constructor(seed = 777, difficulty = 'normal', hero = 'hero', restoring = false) {
    super(seed, difficulty, 'hero')
    this.campaign = true
    this.fxCount = {}
    this.hitBudgetSpent = false
    this.rules = restoring ? 0 : 211
    this.routes = []
    this.finalWave = restoring ? 9 : FINAL_WAVE
    // Restores opt in only if their original save contains the kill counter.
    this.objectives = !restoring
    this.prepareSchedule()
    if (!restoring) this.rewards = newRewards()
    this.formation = formationFor(this.seed, this.wave)
    this.pacts = []
    this.pactRemainders = { score: 0, xp: 0 }
    this.world = world
    this.zoomIndex = defaultZoom
    this.unlocked = Object.keys(RUNES)
    this.player.x = world.width / 2
    this.player.y = world.height / 2
    this.log = new CombatLog()
    initSites(this)
    if (!restoring) enableProgress(this, campaignRanks(this.hero))
  }

  step(dt, input) {
    if (this.status !== 'playing' || this.evolutionPending || !(dt > 0)) return
    this.fxCount = {}
    this.hitBudgetSpent = false
    super.step(dt, input)
  }

  prepareSchedule() {
    this.duration = this.finalWave === FINAL_WAVE ? waveDuration(this.wave) : 30
    if (!this.objectives || this.finalWave !== FINAL_WAVE) this.rules = 0
    completeSkippedActs(this)
    this.route = routeAt(this)
    this.hazard = null
    this.hazardReady = 0
    this.schedule = plannedWave(this)
    this.huntIndex =
      this.finalWave === FINAL_WAVE && huntStart(this.wave) ? this.schedule.findIndex(boss) : -1
    this.killGoal = this.objectives && this.finalWave === FINAL_WAVE ? killGoal(this.wave) : 0
    this.startKills = this.kills
    this.leaders = this.schedule.filter(boss)
    this.bossSpawns = 0
  }

  get waveKills() {
    return this.kills - this.startKills
  }

  get nextBossGoal() {
    return this.bossSpawns < this.leaders.length ? bossGoal(this, this.bossSpawns + 1) : 0
  }

  get quotaWon() {
    return (
      this.killGoal > 0 &&
      this.huntIndex < 0 &&
      this.waveKills >= this.killGoal &&
      this.bossSpawns === this.leaders.length &&
      !this.boss
    )
  }

  // The boss counter is separate from the pack cursor so loading during a
  // killing Starfall cannot summon another copy or pay a second bounty.
  get huntWon() {
    if (this.huntIndex < 0) return false
    return (this.killGoal ? this.bossSpawns > 0 : this.spawnIndex > this.huntIndex) && !this.boss
  }

  bossDefeated(enemy) {
    if (this.player.hp <= 0) return
    if (this.finalWave !== FINAL_WAVE) {
      this.log?.defeatedBoss?.(enemy, this.wave, false)
      return
    }
    const r = this.rewards
    const sigil = this.huntIndex >= 0 && r.bounties < MAX_SIGILS
    if (sigil) r.bounties++
    this.log?.defeatedBoss?.(enemy, this.wave, sigil)
    const reroll = this.rerolls < 3
    if (reroll) this.rerolls++
    this.score += 1000
    this.emit('bounty', enemy, { enemy: enemy.type, sigil, reroll })
  }

  get boss() {
    return this.enemies.find((e) => e.hp > 0 && boss(e))
  }

  startWave() {
    // Run's constructor starts wave one before the map is attached.
    if (!this.world) return super.startWave()
    if (this.rewards) resetRewards(this)
    const { x, y, dx, dy } = this.player
    this.nextBloom = Math.max(0, this.nextBloom - this.time)
    this.nextPulse = Math.max(0, this.nextPulse - this.time)
    super.startWave()
    Object.assign(this.player, { x, y, dx, dy })
    this.prepareSchedule()
    this.formation = formationFor(this.seed, this.wave)
    this.lastSurvey = -1
    this.pulse = null
  }

  directCampaign(dt) {
    if (!this.killGoal) return
    const gate = this.nextBossGoal
    if (gate && this.waveKills >= gate) {
      if (this.spawnScheduled(this.leaders[this.bossSpawns], true)) this.bossSpawns++
    }
    // Pack timing is derived from the wave clock, including after a save.
    // Only three pairs can arrive after the quota. Circling an unseen boss
    // should not become an unlimited source of gems.
    const chasing = this.waveKills >= this.killGoal
    const exhausted = this.spawnIndex === this.schedule.length
    const age = this.time + 1e-8 - (chasing ? this.duration : 0)
    if (chasing && (!exhausted || age < 5 || age >= 20)) return
    const interval = chasing ? 5 : exhausted ? 1 : 2
    if (Math.floor(age / interval) === Math.floor((age - dt) / interval)) return
    this.reinforce(chasing, exhausted)
  }

  reinforce(chasing, exhausted) {
    // A small detachment ahead gives a fleeing player new targets, leaving
    // the pack behind them at its original position and speed. Even Endless
    // must leave room in the checkpoint for escorts and scheduled bosses.
    if (this.enemies.length > (exhausted ? 400 : 96)) return
    const view = encounterView(this)
    const refill = exhausted && !chasing
    let nearby = 0
    for (const e of this.enemies) {
      if (e.hp > 0 && !outside(view, e.x, e.y, refill ? 240 : 40)) nearby++
      if (nearby >= (refill ? 12 : 1)) return
    }
    const { dx, dy } = this.player
    const heading = Math.atan2(dy, dx)
    const angles = chasing ? [-0.5, 0.5] : [-0.6, 0.6, -1.3, 1.3]
    for (const [index, offset] of angles.entries()) {
      const type = this.wave > 1 && (chasing || index === 1) ? 'bat' : 'wisp'
      const point = entrance(this, heading + offset, type)
      if (point) this.spawn(point.type, point.x, point.y).approaching = true
    }
  }

  // Resolve the complete group first. A blocked entrance consumes neither
  // the save cursor, enemy IDs nor random draws.
  spawnScheduled(entry, objectiveBoss = false) {
    // Keep the seeded cursor and flank bearings unchanged even when the
    // player summons a leader much earlier or later than its old time.
    if (this.killGoal && boss(entry) && !objectiveBoss) return true
    const heading = bearing(this, entry)
    const guards = guarded(this, entry)
    const leader = entrance(this, heading, entry.type, guards ? 92 : 0)
    if (!leader) return false
    const escorts = escortPoints(this, entry, leader, heading, guards)
    if (!escorts) return false
    if (entry.type === 'wisp' && this.wave > 1) {
      const interval = this.wave < 4 ? 3 : this.wave < 7 ? 2 : 1
      if (this.spawnIndex % interval === 0) {
        const type = this.spawnIndex % 5 === 0 ? 'bat' : 'wisp'
        const flank = entrance(this, heading + 2.1, type)
        if (!flank) return false
        escorts.push(flank)
      }
    }
    // Leave space for two guarded leaders even if a player outruns every
    // Endless pack. A blocked regular spawn retries once a slot is free.
    if (this.killGoal && !objectiveBoss && this.enemies.length + escorts.length + 1 > 506)
      return false
    let leaderSpeed
    for (const point of [leader, ...escorts]) {
      const e = this.spawn(point.type, point.x, point.y)
      e.approaching = true
      if (point === leader) leaderSpeed = e.speed
      if (point.type === 'warder' && guards) {
        // Royal Guard escorts march at a fixed formation pace from birth.
        e.speed = leaderSpeed
        if (boss(entry)) e.escort = true
      }
      if (point.swift) {
        e.elite = 'swift'
        // Cursed Grimoire plus four pacts can exceed the battle save limit.
        e.speed = Math.min(1000, e.speed * 1.4)
      }
    }
    return true
  }

  spawn(type, x, y) {
    const e = super.spawn(type, x, y)
    e.speed *= 1.4
    // Focus durability on the enemies that telegraph attacks. Thin packs
    // remain good fuel for blasts and other on-kill effects.
    const depth = this.difficulty === 'relaxed' ? 0 : clamp(this.wave - 2, 0, 7)
    const lateArmor = heavyAttacks(this) ? 1 + 0.1 * clamp(this.wave - 11, 1, 4) : 1
    const pack = type === 'bat' || type === 'wisp'
    const legacy = type === 'king' ? 1.09 : this.wave < 6 ? 1.19 : 1.08
    const multiplier = boss(e)
      ? this.finalWave === FINAL_WAVE
        ? bossHealth(this.wave, type)
        : legacy
      : lateArmor * (1 + (pack ? 0.025 : 0.075) * depth)
    e.maxHp = e.hp = Math.min(95000, Math.round(e.maxHp * multiplier))
    // Ordinary packs stay slower than Orin's base walk (355), even in
    // Endless. Optional speed pacts and Swift elites can exceed this.
    if (pack) e.speed = Math.min(320, e.speed * (1 + depth * 0.026))
    if (this.pacts.length) strengthenEnemy(this.pacts, e)
    return e
  }

  clearWave() {
    if (this.status !== 'playing' || this.player.hp <= 0) return
    if (this.killGoal && !this.huntWon && !this.quotaWon) return
    if (this.killGoal || this.huntWon || this.timerWon) {
      // Stragglers flee. They give no kills, score or XP.
      this.enemies.length = 0
      this.spawnIndex = this.schedule.length
      this.reindex()
    }
    this.hazard = null
    this.hazardReady = 0
    const r = this.rewards
    r.treasure = r.dash = r.strike = null
    r.shield = false
    this.updateStats()
    super.clearWave()
    // A wounded Orin gets one extra heart going into and coming out of
    // a hunt. Drought still vetoes healing. This is paid only at clear.
    if (
      this.killGoal &&
      this.wave <= FINAL_WAVE &&
      this.wave % 3 !== 1 &&
      this.player.hp <= Math.ceil(this.player.maxHp / 2)
    )
      this.heal(1)
    // Fold the last gems into XP before drawing the single wave reward.
    collectXP(this, 0)
  }

  rewardPacts(points, xp) {
    rewardPacts(this, points, xp)
  }

  heal(amount) {
    // clearWave changes status before healing. Pickups, shrines and life
    // drain during combat still work with Drought.
    if (this.status === 'reward' && this.pacts.includes('drought')) return
    super.heal(amount)
  }

  moveEnemies(dt) {
    tickSites(this, dt)
    super.moveEnemies(dt)
    if (this.route === 'corruption' || this.route === 'blight') tickHazard(this, dt)
  }

  // Older saves retain the rules of the route they started.
  get timerWon() {
    return (
      !this.killGoal &&
      this.time + 1e-8 >= this.duration &&
      this.spawnIndex === this.schedule.length &&
      !this.boss
    )
  }

  saveCampaign() {
    const data = super.saveCampaign()
    if (!data) return null
    return {
      ...data,
      ...(this.rules === 211 ? { rules: 211, routes: [...this.routes] } : {}),
      ...(this.finalWave === FINAL_WAVE ? { finalWave: FINAL_WAVE } : {}),
      ...(this.killGoal
        ? { objective: { kills: this.waveKills, bossSpawns: this.bossSpawns } }
        : {}),
      ...savePacts(this),
      ...saveSites(this),
      rewards: saveRewards(this),
      pulse: this.pulse && { ...this.pulse },
      log: captureLog(this.log),
    }
  }

  static loadCampaign(data) {
    data = migrateCampaign(data)
    if (data?.version === 7) {
      const gear = data.spellbook?.gear
      if (
        data.hero !== 'hero' ||
        gear?.weapon !== 'astrolabe' ||
        gear.temper !== 0 ||
        gear.spells?.[0] !== 'gate' ||
        gear.spells?.[1] !== 'comet'
      )
        throw Error('Invalid Orin loadout')
    }
    const run = super.loadCampaign(data)
    restoreObjective(run, data.objective)
    if (data.version < 6) {
      migrateArena(run, data.arenaRanks)
      run.log.partial = true
    } else {
      restorePacts(run, data)
      restoreSites(run, data)
      run.log = restoreLog(data.log)
      if (data.pulse != null) {
        const { x, y, r, reach } = data.pulse
        if (
          ![x, y, r, reach].every(Number.isFinite) ||
          x < 0 ||
          x > world.width ||
          y < 0 ||
          y > world.height ||
          ![550, 980, 1500].includes(r) ||
          reach < 0 ||
          reach > r
        )
          throw Error('Invalid shrine pulse')
        run.pulse = { x, y, r, reach }
      }
      for (const e of run.enemies) {
        if (e.pulsed && run.pulse) e.wave = run.pulse
        delete e.pulsed
      }
    }
    restoreRewards(run, data.rewards, data.version, data.rodOverflow)
    // Older builds could snapshot the instant after the last kill, before
    // turning gems and a newly dropped chest into their first pending offer.
    if (data.rewards === undefined && run.status === 'reward') collectXP(run, 0)
    // Cosmetic projectile IDs from any school can be present after migration.
    run.unlocked = Object.keys(RUNES)
    run.reindex()
    return run
  }
}
