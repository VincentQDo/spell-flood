// Copy this driver and campaign-policy.mjs to a clean 2.10.0 checkout for the control.
import { Campaign } from '../src/campaign.js'
import { input, choose, settle } from './campaign-policy.mjs'
import * as cards from '../src/progression.js'
import { phoneFrame } from '../src/viewport.js'
import { detour } from '../src/navigation.js'

const dt = 1 / 60
const paths = {
  center: [],
  orbit: [],
  steer: [],
  tour: [3, 2, 0, 1, 4],
  thorn: [0],
  glimmer: [1],
  cinder: [2],
  sun: [3],
  circuit: [3, 2, 0, 1, 4],
  pulse: [3],
  act: [3],
  wave: [3],
}
const seconds = (n) => Math.round(n * 100) / 100
function move(run, target, path) {
  // Separate the value of steering and the value of Dash. This keeps
  // the same collision avoidance as the center and circuit controllers.
  if (!target && (path === 'steer' || path === 'tour'))
    return { ...input(run, 'evade'), dash: false }
  if (!target) return input(run, path === 'orbit' ? 'orbit' : 'evade')
  const p = { ...run.player, r: 13 }
  if (detour(p, target)) return { x: p.dx, y: p.dy }
  const x = target.x - p.x,
    y = target.y - p.y,
    d = Math.hypot(x, y) || 1
  return { x: x / d, y: y / d }
}
function play(seed, path, evolution, route) {
  const run = new Campaign(seed)
  run.frame = phoneFrame(390, 844)
  const rows = [],
    order = paths[path]
  let visit = 0,
    rescued = 0,
    arrival = null
  for (let wave = 1; wave <= run.finalWave; wave++) {
    let blank = 0,
      fighting = 0,
      first = null
    const start = run.kills,
      picks = []
    while (run.status === 'playing' && run.time < 210) {
      if (!run.skill && run.weaponTarget()) run.useSkill()
      run.step(dt, move(run, run.sites[order[visit]], path))
      if (run.sites[order[visit]]?.active && ++visit === order.length)
        arrival = seconds(run.elapsed)
      const p = run.player
      if (['pulse', 'act', 'wave'].includes(path) && visit) {
        run.nextBloom = Infinity
        const window = path === 'act' ? Math.ceil(wave / 3) : path === 'wave' ? wave : 0
        if (window > rescued && p.hp > 0 && p.hp <= p.maxHp / 2) {
          run.heal(1)
          rescued = window
        }
      }
      cards.collectXP(run, dt)
      run.events.length = 0
      while (run.offer || run.evolutionPending) {
        if (picks.length > 50) throw Error('Draft stalled')
        if (run.evolutionPending) {
          if (!cards.chooseEvolution(run, evolution)) throw Error('Unknown evolution ' + evolution)
          picks.push(evolution)
        } else {
          const id = choose(run.offer)
          cards.learn(run, id)
          picks.push(id)
        }
      }
      if (!run.weaponTarget()) blank += dt
      else first ??= seconds(run.time)
      if (run.boss && !run.boss.approaching) fighting += dt
    }
    const row = {
      wave,
      hp: run.player.hp,
      kills: run.kills - start,
      hits: run.waveHits,
      level: run.level,
      time: seconds(run.time),
      first,
      blank: seconds(blank),
      boss: seconds(fighting),
      status: run.status,
      picks,
      blessing: run.blessing,
      damage: run.log?.damage,
    }
    rows.push(row)
    if (run.status !== 'reward') break
    row.rewards = settle(run, 'defense', false, route)
  }
  return {
    seed,
    rules: run.rules || 210,
    path,
    arrival,
    outcome: run.status === 'playing' ? 'timeout' : run.status,
    lastHit: run.lastHit,
    rows,
  }
}
const [path = 'center', start = '2100', count = '32', step = '1', evolution = 'starcaller', route] =
  process.argv.slice(2)
if (!Object.hasOwn(paths, path)) throw Error('Unknown path ' + path)
for (let i = 0; i < +count; i++)
  console.log(JSON.stringify(play(+start + i * step, path, evolution, route)))
