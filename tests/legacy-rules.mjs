// A fresh 2.11 fixture projected back to its original 2.10 field set.
// Use before removing objective/finalWave to exercise older timed routes.
export function legacyRules(data) {
  delete data.rules
  delete data.routes
  delete data.blessing
  delete data.switchedWave
  delete data.rescueWave
  delete data.spellbook.gear.evolution
  delete data.spellbook.gear.evolutionPending
  delete data.battle.hazard
  delete data.battle.hazardReady
  return data
}
