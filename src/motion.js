// Keep hit detection, cooldowns and saves on the simulation clock. Only the
// renderer sees this pose, at most one tick behind the latest simulation.
const stepTime = 1 / 60

export class HeroMotion {
  reset(player) {
    this.elapsed = 0
    this.x = this.previousX = player.x
    this.y = this.previousY = player.y
  }

  advance(player, dt, step, exact = false) {
    this.elapsed += dt
    // Rounding at a tick boundary must not postpone it by a whole frame.
    while (this.elapsed + 1e-10 >= stepTime) {
      this.previousX = player.x
      this.previousY = player.y
      this.elapsed = Math.max(0, this.elapsed - stepTime)
      if (step(stepTime) === false) {
        // A reward or end of run interrupted the simulation.
        this.reset(player)
        return
      }
    }
    if (exact) {
      this.reset(player)
      return
    }
    const alpha = this.elapsed / stepTime
    this.x = this.previousX + (player.x - this.previousX) * alpha
    this.y = this.previousY + (player.y - this.previousY) * alpha
  }
}
