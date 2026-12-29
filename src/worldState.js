import { regionAt } from './sites.js'

// Site identifiers are implicit in the map. Saves store only discoveries,
// tracking and pulse timers, never the labels or geometry shown by the UI.
export function saveSites(run) {
  return {
    shrines: run.sites.map((s) => s.active),
    beacon: run.beacon,
    nextBloom: run.sites[3].active ? run.nextBloom : null,
    nextPulse: run.homecoming ? run.nextPulse : null,
  }
}

export function restoreSites(run, data) {
  const check = (ok) => {
    if (!ok) throw Error('Invalid world progress')
  }
  const timer = (v) => Number.isFinite(v) && v >= 0 && v <= 1e9
  run.region = regionAt(run.player.x, run.player.y)
  check(Array.isArray(data.shrines) && data.shrines.length === run.sites.length)
  run.sites.forEach((s, i) => {
    check(typeof data.shrines[i] === 'boolean')
    s.active = data.shrines[i]
  })
  run.litSites = data.shrines.slice(0, 4).filter(Boolean).length
  run.siteHaste = data.shrines[0]
  run.sitePower = data.shrines[2]
  run.homecoming = data.shrines[4]
  check(!run.homecoming || run.litSites === 4)
  check([-1, 0, 1, 2, 3, 4].includes(data.beacon))
  run.beacon = data.beacon
  if (data.shrines[3]) {
    check(timer(data.nextBloom))
    run.nextBloom = data.nextBloom
  }
  if (run.homecoming) {
    check(timer(data.nextPulse))
    run.nextPulse = data.nextPulse
  }
}
