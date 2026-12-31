// One map unit is four combat units. The world map, compass and simulation
// all share these coordinates. All progress belongs to a single expedition.
export const shrines = [
  {
    name: 'Thornveil Wood',
    reward: 'Movement speed +20%',
    color: '#62ffc7',
    x: 2048,
    y: 1536,
    glyph: 'dash',
  },
  {
    name: 'Glimmerfen',
    reward: 'Skills recharge 50% faster',
    color: '#77eaff',
    x: 6144,
    y: 1536,
    glyph: 'chain',
  },
  {
    name: 'Cinder Scar',
    reward: 'All damage +20%',
    color: '#ff8558',
    x: 2048,
    y: 4608,
    glyph: 'blast',
  },
  {
    name: 'Sunpetal Vale',
    reward: 'Regain a heart every 8s',
    color: '#ff91cb',
    x: 6144,
    y: 4608,
    glyph: 'heart',
  },
  {
    name: 'Moonwell Crossroads',
    reward: 'Star pulses every 15s',
    color: '#ffe48c',
    x: 4096,
    y: 3072,
    glyph: 'nova',
  },
]
export function regionAt(x, y) {
  if (Math.hypot(x - 4096, y - 3072) < 1190) return 4
  return (x > 4096 ? 1 : 0) + (y > 3072 ? 2 : 0)
}
export const siteRadius = 185
export const rescueEffect = 'At half HP or less, +1 heart once per wave'

export function blessingText(run, i) {
  const reward = run.sites[i].reward
  return run.rules === 211 && run.blessing === 3 && i === 3
    ? reward + (run.rescueWave === run.wave ? ' · Used' : ' · Ready')
    : reward
}

export function equipBlessing(run, i) {
  run.blessing = i
  run.siteHaste = i === 0
  run.sitePower = i === 2
  run.sites[3].reward = rescueEffect
}

export function switchBlessing(run, i) {
  if (
    run.rules !== 211 ||
    run.status !== 'reward' ||
    !run.rewards?.pending ||
    run.offer ||
    run.evolutionPending ||
    run.wave % 3 !== 0 ||
    run.switchedWave === run.wave ||
    i === run.blessing ||
    !Number.isInteger(i) ||
    i < 0 ||
    i > 3 ||
    !run.sites[i].active
  )
    return false
  equipBlessing(run, i)
  run.switchedWave = run.wave
  return true
}

export function rescue(run) {
  const p = run.player
  if (
    run.rules !== 211 ||
    run.status !== 'playing' ||
    run.blessing !== 3 ||
    run.rescueWave === run.wave ||
    p.hp <= 0 ||
    p.hp * 2 > p.maxHp
  )
    return
  run.rescueWave = run.wave
  run.heal(1)
  run.emit('rescue', p, { color: run.sites[3].color })
}

export function initSites(run) {
  run.sites = shrines.map((s) => ({ ...s, active: false }))
  run.litSites = 0
  run.blessing = -1
  run.switchedWave = run.rescueWave = 0
  if (run.rules === 211) run.sites[3].reward = rescueEffect
  run.sitePower = run.siteHaste = false
  run.nextPulse = run.nextBloom = Infinity
  run.pulse = null
  run.beacon = -1
  run.homecoming = false
  run.region = 4
}
function pulse(run, r) {
  const { x, y } = run.player
  run.pulse = { x, y, r, reach: 0 }
  run.emit('sitePulse', { x, y }, { r, color: '#ffdb68' })
}
function activate(run, i) {
  const site = run.sites[i]
  site.active = true
  if (run.beacon === i) run.beacon = -1
  if (i === 4) {
    run.homecoming = true
    run.nextPulse = run.time + 15
  } else run.litSites++
  if (run.rules === 211) {
    if (i < 4 && run.blessing < 0) equipBlessing(run, i)
  } else {
    if (i === 0) run.siteHaste = true
    if (i === 2) run.sitePower = true
    if (i === 3) run.nextBloom = run.time + 8
  }
  run.player.invuln = Math.max(run.player.invuln, 1.5)
  run.heal(i === 4 ? run.player.maxHp : 2)
  run.skill = run.nova = 0
  run.emit('shrine', site, { site: i, color: site.color })
  pulse(run, i === 4 ? 1500 : 550)
}
export function tickSites(run, dt) {
  const p = run.player
  if (p.hp <= 0) return
  run.region = regionAt(p.x, p.y)
  if ((run.rules === 211 ? run.blessing === 1 : run.sites[1].active) && run.skill > 0)
    run.skill = Math.max(0, run.skill - 0.5 * dt)
  if (run.rewards?.treasure === 'hourglass' && run.skill > 0)
    run.skill = Math.max(0, run.skill - 0.4 * dt)
  if (run.time >= run.nextBloom) {
    run.nextBloom = run.time + 8
    run.heal(1)
  }
  for (let i = 0; i < run.sites.length; i++) {
    const s = run.sites[i]
    if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 > siteRadius ** 2) continue
    if (run.beacon === i) run.beacon = -1
    if (!s.active && (i !== 4 || run.litSites === 4)) activate(run, i)
  }
  if (run.blessing === 3) rescue(run)
  if (run.time >= run.nextPulse) {
    run.nextPulse = run.time + 15
    pulse(run, 980)
  }
  // Deal damage along a moving front instead of resolving 1,000 hits in a single tick.
  const wave = run.pulse
  if (!wave) return
  const { x, y, r } = wave
  const last = wave.reach
  wave.reach = Math.min(r, last + (dt * r) / 0.82)
  for (const e of run.enemies) {
    if (e.hp <= 0 || e.approaching || e.wave === wave) continue
    const d = (e.x - x) ** 2 + (e.y - y) ** 2
    if (d > (wave.reach + e.r) ** 2 || d < Math.max(0, last - e.r - 15) ** 2) continue
    e.wave = wave
    run.damage(e, 220, '#ffdb68')
  }
  if (wave.reach >= r) run.pulse = null
}
export function destination(run) {
  if (run.beacon >= 0) return run.sites[run.beacon]
  return nearestShrine(run)
}

export function nearestShrine(run) {
  if (run.homecoming) return null
  if (run.litSites === 4) return run.sites[4]
  const p = run.player
  let best = Infinity,
    target = null
  for (let i = 0; i < 4; i++) {
    const s = run.sites[i]
    if (s.active) continue
    const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2
    if (d < best) {
      best = d
      target = s
    }
  }
  return target
}
