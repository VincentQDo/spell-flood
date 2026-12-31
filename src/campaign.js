import {
  FINAL_WAVE,
  MAX_SIGILS,
  bossHealth,
  huntStart,
  heavyAttacks,
  waveDuration,
} from './campaignPacing.js'
import { migrateCampaign } from './legacySave.js'
import { worldSize as world, defaultZoom } from './viewport.js'
import { Run, RUNES, wavePlan } from './sim.js'
import { campaignRanks } from './modifiers.js'
import { advance, collectXP, enableProgress } from './progression.js'
import { newRewards, resetRewards, saveRewards, restoreRewards } from './rewards.js'
import { initSites, tickSites, regionAt } from './sites.js'
import { saveSites, restoreSites } from './worldState.js'
import { CombatLog } from './report.js'
import { captureLog, restoreLog } from './battleSave.js'
import { entrance } from './arrivals.js'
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
    this.finalWave = restoring ? 9 : FINAL_WAVE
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

  prepareSchedule() {
    this.duration = this.finalWave === FINAL_WAVE ? waveDuration(this.wave) : 30
    this.schedule = wavePlan(this.seed, this.wave, this.finalWave)
    this.huntIndex =
      this.finalWave === FINAL_WAVE && huntStart(this.wave) ? this.schedule.findIndex(boss) : -1
  }

  // The spawn cursor and living enemies survive a checkpoint, including a
  // pause between a killing Starfall and the next simulation tick.
  get huntWon() {
    return this.huntIndex >= 0 && this.spawnIndex > this.huntIndex && !this.boss
  }

  bossDefeated(enemy) {
    if (this.finalWave !== FINAL_WAVE || this.player.hp <= 0) return
    const r = this.rewards
    const sigil = this.huntIndex >= 0 && r.bounties < MAX_SIGILS
    if (sigil) r.bounties++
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

  // Resolve the complete group first. A blocked entrance consumes neither
  // the save cursor, enemy IDs nor random draws.
  spawnScheduled(entry) {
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
    for (const point of [leader, ...escorts]) {
      const e = this.spawn(point.type, point.x, point.y)
      e.approaching = true
      if (point.type === 'warder' && boss(entry)) e.escort = true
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
    if (pack) e.speed *= 1 + depth * 0.026
    if (this.pacts.length) strengthenEnemy(this.pacts, e)
    return e
  }

  clearWave() {
    if (this.status !== 'playing' || this.player.hp <= 0) return
    if (this.huntWon) {
      // Escorts flee. They give no kills, score or XP.
      this.enemies.length = 0
      this.spawnIndex = this.schedule.length
      this.reindex()
    }
    const r = this.rewards
    r.treasure = r.dash = r.strike = null
    r.shield = false
    this.updateStats()
    super.clearWave()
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
  }

  pursue(e, dt) {
    // A hero sprinting across the continent must not leave a wave behind.
    // Bring distant packs back into the fight by running, never teleporting
    // or jumping a charge warning. Ease back to ordinary speed in combat.
    const x = this.player.x - e.x,
      y = this.player.y - e.y
    const d2 = x * x + y * y
    const near =
      this.time >= this.duration
        ? 225
        : boss(e)
          ? 230
          : e.type === 'wisp' || e.type === 'bat'
            ? 295
            : 525
    // A ready caster running behind a moving player can already be in
    // range. Let it attack before the catch-up movement takes over.
    if (
      e.type !== 'wisp' &&
      e.type !== 'bat' &&
      e.attackCD <= 0 &&
      d2 > near * near &&
      d2 <= 854 ** 2
    ) {
      super.pursue(e, 0)
      if (e.state === 'aim') return
    }
    if (d2 > near * near) {
      const d = Math.sqrt(d2)
      // Close excess camera distance quickly, then ease into ordinary
      // pursuit. Keep the charge itself and every attack clock unchanged.
      const fast = Math.max(780, this.walkSpeed * 1.6) + Math.max(0, d - 650) * 3.8
      const speed = e.speed + (fast - e.speed) * Math.min(1, (d - near) / 250)
      const step = speed * dt * (e.slow ? 0.66 : 1)
      e.dx = x / d
      e.dy = y / d
      e.x += e.dx * step
      e.y += e.dy * step
      return
    }
    super.pursue(e, dt)
  }

  saveCampaign() {
    const data = super.saveCampaign()
    if (!data) return null
    return {
      ...data,
      ...(this.finalWave === FINAL_WAVE ? { finalWave: FINAL_WAVE } : {}),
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
    if (data.version < 6) migrateArena(run, data.arenaRanks)
    else {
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
