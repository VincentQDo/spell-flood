// Resolve once at dash end, before ordinary movement resumes. The dash origin
// lives on the reward record so a checkpoint halfway through preserves the path.
export function thunderStrike(run) {
  const start = run.rewards.dash
  run.rewards.dash = null
  const dx = run.player.x - start.x
  const dy = run.player.y - start.y
  const length = dx * dx + dy * dy
  const color = '#ce92ff'
  run.emit('arc', start, { tx: run.player.x, ty: run.player.y, color })
  let hits = 0
  for (const e of run.enemies) {
    if (e.hp <= 0 || e.approaching) continue
    const x = e.x - start.x
    const y = e.y - start.y
    const t = length ? Math.max(0, Math.min(1, (x * dx + y * dy) / length)) : 0
    if ((x - t * dx) ** 2 + (y - t * dy) ** 2 > 40 ** 2) continue
    run.damage(e, 25, color)
    if (++hits === 6) break
  }
}

export function relicKill(run, source) {
  const r = run.rewards
  const winter = source.frozen > 0 && r.relics.includes('winter')
  const pull = r.relics.includes('lantern') && ++r.counter === 50
  if (!winter && !pull) return
  if (pull) {
    r.counter = 0
    run.emit('vortex', source, { r: 220, color: '#c29bff' })
  }
  if (winter) run.emit('burst', source, { r: 80, color: '#9deaff', rune: 'frost' })
  let chills = winter ? 6 : 0
  let pulls = pull ? 12 : 0
  // Campaign only. Stable spawn order prevents different recipients after
  // rebuilding the spatial hash from a checkpoint.
  for (const e of run.enemies) {
    if (e.hp <= 0 || e.approaching) continue
    const d2 = (e.x - source.x) ** 2 + (e.y - source.y) ** 2
    if (chills && d2 <= 150 ** 2) {
      e.chill = Math.max(1, e.chill || 0)
      e.slow = Math.max(1, e.slow || 0)
      chills--
    }
    if (pulls && d2 <= 220 ** 2 && e.state === 'move' &&
      e.type !== 'knight' && e.type !== 'king') {
      e.x = (e.x + source.x) / 2
      e.y = (e.y + source.y) / 2
      run.grid.move(e)
      pulls--
    }
    if (!chills && !pulls) break
  }
}
