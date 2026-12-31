import { equipBlessing, regionAt } from './sites.js'

// Site identifiers are implicit in the map. Saves store only discoveries,
// tracking and pulse timers, never the labels or geometry shown by the UI.
export function saveSites(run) {
  return {
    shrines: run.sites.map((s) => s.active),
    beacon: run.beacon,
    ...(run.rules === 211
      ? {
          blessing: run.blessing,
          switchedWave: run.switchedWave,
          rescueWave: run.rescueWave,
        }
      : {}),
    nextBloom: run.rules !== 211 && run.sites[3].active ? run.nextBloom : null,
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
  if (run.rules === 211) {
    const { blessing, rescueWave, switchedWave } = data
    const past = (v) => Number.isInteger(v) && v >= 0 && v <= run.wave
    check(data.nextBloom === null)
    check(
      run.litSites ? [0, 1, 2, 3].includes(blessing) && data.shrines[blessing] : blessing === -1,
    )
    check(past(switchedWave) && switchedWave % 3 === 0)
    check(
      !switchedWave || (run.litSites >= 2 && (switchedWave < run.wave || run.status === 'reward')),
    )
    check(past(rescueWave) && (!rescueWave || data.shrines[3]))
    check(!rescueWave || blessing === 3 || switchedWave >= rescueWave)
    equipBlessing(run, blessing)
    run.switchedWave = switchedWave
    run.rescueWave = rescueWave
  } else if (data.shrines[3]) {
    check(timer(data.nextBloom))
    run.nextBloom = data.nextBloom
  }
  if (run.homecoming) {
    check(timer(data.nextPulse))
    run.nextPulse = data.nextPulse
  }
}
