import { worldSize as world, defaultZoom } from './viewport.js'
import { Run, RUNES, wavePlan } from './sim.js'
import { campaignRanks } from './modifiers.js'
import { advance, enableProgress } from './progression.js'
import { initSites, tickSites, regionAt } from './sites.js'
import { saveSites, restoreSites } from './worldState.js'
import { CombatLog } from './report.js'
import { captureLog, restoreLog } from './battleSave.js'
import { sendEscorts, strengthenEnemy, rewardPacts, savePacts, restorePacts } from './pacts.js'

const boss = (enemy) => enemy.type === 'knight' || enemy.type === 'king'
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))

// Rebase a 1.x or 2.0 battle without replaying the first half of the wave.
// All geometry moves by the same amount, including locked warning endpoints.
function migrateArena(run) {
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
  enableProgress(run)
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
    super(seed, difficulty, hero)
    this.campaign = true
    this.pacts = []
    this.pactRemainders = { score: 0, xp: 0 }
    this.world = world
    this.zoomIndex = defaultZoom
    this.unlocked = Object.keys(RUNES)
    this.player.x = world.width / 2
    this.player.y = world.height / 2
    this.log = new CombatLog()
    initSites(this)
    if (!restoring) enableProgress(this, campaignRanks(hero))
  }

  get boss() {
    return this.enemies.find((e) => e.hp > 0 && boss(e))
  }

  startWave() {
    // Run's constructor starts wave one before the map is attached.
    if (!this.world) return super.startWave()
    const { x, y, dx, dy } = this.player
    this.nextBloom = Math.max(0, this.nextBloom - this.time)
    this.nextPulse = Math.max(0, this.nextPulse - this.time)
    super.startWave()
    Object.assign(this.player, { x, y, dx, dy })
    this.schedule = wavePlan(this.seed, this.wave)
    this.lastSurvey = -1
    this.pulse = null
  }

  // Use the same deterministic sequence of packs on every screen. The
  // original lanes define bearings, with packs arriving around the moving
  // player instead of spawning thousands of units back at the starting point.
  spawnScheduled(entry) {
    const { type, x, y } = entry
    const heading = Math.atan2((y - 360) / 322, (x - 640) / 616)
    const distance = type === 'king' || type === 'knight' ? 625 : this.wave === 1 ? 410 : 515
    const leader = this.arrive(type, heading, distance)
    if (this.pacts.length) sendEscorts(this, entry, leader, heading)
    // Keep one schedule entry per old spawn, so previously saved wave
    // cursors still match. Later waves also send a flanking pack around
    // the formation. It arrives from a different angle and slightly later.
    if (type === 'wisp' && this.wave > 1) {
      const interval = this.wave < 4 ? 3 : this.wave < 7 ? 2 : 1
      if (this.spawnIndex % interval === 0) {
        this.arrive(this.spawnIndex % 5 === 0 ? 'bat' : 'wisp', heading + 2.1, 595)
      }
    }
  }

  arrive(type, heading, distance) {
    const p = this.player,
      b = this.bounds
    const lead = p.moving ? 140 : 0
    let dx = distance * Math.cos(heading) + p.dx * lead
    let dy = distance * Math.sin(heading) + p.dy * lead
    // Reflect an entry lane at the map edge instead of piling foes on the
    // player. Clamp only after reflection to avoid distorting the pack.
    if (p.x + dx < b.ex || p.x + dx > b.ex2) dx = -dx
    if (p.y + dy < b.ey || p.y + dy > b.ey2) dy = -dy
    return this.spawn(type, clamp(p.x + dx, b.ex, b.ex2), clamp(p.y + dy, b.ey, b.ey2))
  }

  spawn(type, x, y) {
    const e = super.spawn(type, x, y)
    e.speed *= 1.4
    // Focus durability on the enemies that telegraph attacks. Thin packs
    // remain good fuel for blasts and other on-kill effects.
    const depth = this.difficulty === 'relaxed' ? 0 : clamp(this.wave - 2, 0, 7)
    const pack = type === 'bat' || type === 'wisp'
    const multiplier = boss(e) ? 1.3 + 0.04 * depth : 1 + (pack ? 0.025 : 0.075) * depth
    e.maxHp = e.hp = Math.min(95000, Math.round(e.maxHp * multiplier))
    if (pack) e.speed *= 1 + depth * 0.026
    if (this.pacts.length) strengthenEnemy(this.pacts, e)
    return e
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
      this.time >= this.duration ? 225 : e.type === 'wisp' || e.type === 'bat' ? 295 : 525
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
      const fast = Math.max(620, this.walkSpeed * 1.42)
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
      ...savePacts(this),
      ...saveSites(this),
      pulse: this.pulse && { ...this.pulse },
      log: captureLog(this.log),
    }
  }

  static loadCampaign(data) {
    const run = super.loadCampaign(data)
    if (data.version < 6) migrateArena(run)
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
    // Cosmetic projectile IDs from any school can be present after migration.
    run.unlocked = Object.keys(RUNES)
    run.reindex()
    return run
  }
}
