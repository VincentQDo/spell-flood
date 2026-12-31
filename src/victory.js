// Each slot carries its own last paid receipt. A restart after either
// write can finish the other half without replaying the first increment.
export function creditVictory(run, progress, records, write) {
  const id = run.rewards.receipt
  // An old Continue may already belong to the hero who defeated the King.
  // Recover the unpaid half of that receipt without also crediting Orin.
  const hero =
    Object.values(progress).find((entry) => entry.lastVictory === id) ?? (progress[run.hero] ??= {})
  const first = !hero.ascended
  if (hero.lastVictory !== id) {
    hero.campaign = Math.min(Number.MAX_SAFE_INTEGER, (hero.campaign ?? 0) + 1)
    hero.ascended = true
    hero.lastVictory = id
  }
  write?.('mastery', progress)
  const record = (records[run.difficulty] ??= {})
  if (record.lastVictory !== id) {
    record.wins = Math.min(Number.MAX_SAFE_INTEGER, (record.wins ?? 0) + 1)
    record.lastVictory = id
  }
  record.wave = Math.max(record.wave || 0, run.wave)
  record.score = Math.max(record.score || 0, run.score)
  write?.('records', records)
  return first
}
