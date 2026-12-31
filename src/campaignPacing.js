// Clocks pace the seeded packs. Only 2.9 saves still use them as objectives.
// The last quota in each act summons a boss whose defeat ends that wave.
export const FINAL_WAVE = 15
export const SIGIL_PERCENT = 8
export const MAX_SIGILS = FINAL_WAVE / 3
const acts = [
  { kills: [35, 55, 12], clocks: [36, 40, 40], bossAt: 15, health: 1.65 },
  { kills: [90, 105, 24], clocks: [44, 46, 46], bossAt: 16, health: 1.7 },
  { kills: [175, 200, 44], clocks: [48, 50, 50], bossAt: 19, health: 1.4 },
  { kills: [215, 230, 45], clocks: [52, 52, 52], bossAt: 18, health: 2.3 },
  { kills: [240, 250, 65], clocks: [54, 54, 54], bossAt: 22, health: 2.25 },
]

const act = (wave) => acts[Math.floor((wave - 1) / 3)]
export const waveDuration = (wave) => act(wave)?.clocks[(wave - 1) % 3] ?? 54
export const huntStart = (wave) => (wave % 3 === 0 ? act(wave)?.bossAt : undefined)
export const killGoal = (wave) =>
  act(wave)?.kills[(wave - 1) % 3] ?? Math.min(320, 250 + 5 * (wave - FINAL_WAVE))

// In Endless, space the one or two leaders out across the quota.
export function bossGoal(run, count) {
  if (run.huntIndex >= 0) return run.killGoal
  return Math.ceil((run.killGoal * count) / (run.leaders.length + 1))
}

// The late rematches punish missed, clearly marked lanes. Projectiles
// and incidental contact still cost one heart and wards block a full hit.
export function heavyAttacks(run, wave = run.wave) {
  return run.finalWave === FINAL_WAVE && wave >= 12 && run.difficulty !== 'relaxed'
}

export function bossHealth(wave, type) {
  return act(wave)?.health ?? (type === 'king' ? 1.9 : 2.3)
}

// Reuse the first three acts' formations. Later acts mix siege lanes,
// summoners and fast flanks into them, with a rematch at the end of each.
export function formationWave(wave) {
  if (wave <= 9) return wave
  if (wave > FINAL_WAVE) return wave - (FINAL_WAVE - 9)
  return [7, 8, 6, 7, 8, 9][wave - 10]
}

const reinforcements = {
  10: ['gunner', 'archer', 'warder', 'burrower'],
  11: ['brute', 'warder', 'mage', 'summoner'],
  12: ['warder', 'gunner', 'brute', 'burrower'],
  13: ['summoner', 'burrower', 'summoner', 'brute'],
  14: ['gunner', 'mage', 'archer', 'warder'],
  15: ['summoner', 'warder', 'gunner', 'mage'],
}

export function extendPlan(wave, plan, group) {
  const duration = waveDuration(wave)
  const arrival = huntStart(wave)
  for (const entry of plan) {
    const boss = entry.type === 'king' || entry.type === 'knight'
    entry.time = boss && arrival ? arrival : entry.time * (duration / 30)
  }
  const mix = reinforcements[wave] ?? (wave > FINAL_WAVE ? reinforcements[14] : [])
  // Later encounters mix ranged lanes and close flanks. Killing the
  // leader stops further guards even when the march is still in progress.
  if (wave >= 10) {
    const flanks = wave >= 13 ? 5 : 3
    for (let i = 0; i < flanks; i++) {
      const t = 5 + (i * (duration - 6)) / flanks
      group(t, 'bat', 5, true)
      group(t + 0.5, i % 2 ? 'burrower' : 'brute', 2, true)
    }
    if (arrival) {
      group(duration - 7, 'gunner', 2, true)
      group(duration - 5, 'warder')
    }
  }
  const bursts = Math.ceil((duration - 30) / 5)
  for (let i = 0; i < bursts; i++) {
    const t = ((i + 1) * duration) / (bursts + 1)
    group(t, wave > 1 && i % 2 ? 'bat' : 'wisp', 3 + Math.floor(Math.min(wave, 15) / 4), true)
    if (mix[i]) group(t + 0.65, mix[i])
  }
}
