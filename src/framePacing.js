// Phaser's built-in fps.limit discards the remainder at each draw. A 90 Hz
// display would then fall to 45 FPS, and rounding can halve a 60 Hz display.
// Keep the remainder for scheduling only, handing the game the actual time
// since its last draw. Slow displays and frames after wake always run.
const frameMS = 1000 / 60
export class MobileCadence {
  constructor() {
    this.reset()
  }
  reset() {
    this.credit = this.elapsed = 0
    this.interval = frameMS
    this.idle = undefined
  }
  advance(delta, idle = false) {
    if (idle !== this.idle) {
      // An input must reach the first active frame immediately. Never
      // charge the player for time spent waiting at the wave prompt.
      this.reset()
      this.idle = idle
      return delta
    }
    const budget = idle ? frameMS * 4 : frameMS
    this.elapsed += delta
    this.credit += delta
    // A 60 Hz panel can deliver 14, 19, 17 ms. Dropping every short
    // callback turns that into 40 FPS. Look for consistently faster
    // refreshes before throttling, without banking time through stalls.
    const stalled = delta > budget * 3
    this.interval = stalled ? frameMS : this.interval * 0.75 + delta * 0.25
    const throttle = idle || this.interval < 15
    // Some mobile browsers expose whole-millisecond timestamps. Two
    // 120 Hz callbacks can add up to 16 ms and should still draw on time.
    if (throttle && this.credit < budget - 1) return null
    // A 120 Hz panel can alternate an 8 ms refresh and a 25 ms gap.
    // Carry the surplus into the next short refresh, even when two callbacks
    // together span 33 ms. Discard any backlog from a single long stall.
    const elapsed = this.elapsed
    // Limit both accumulated time and debt. An unthrottled 16 ms clock
    // must not build up debt that freezes rendering on a switch to 120 Hz.
    this.credit = stalled ? 0 : Math.max(-1, Math.min(budget, this.credit - budget))
    this.elapsed = 0
    return elapsed
  }
}

// Actual wall-clock render frames are independent of simulation time, which
// can pause, advance one tick at a time, or run at 35% speed.
export class FramePacing {
  constructor(mobile = false) {
    this.mobile = mobile
    this.fast = this.compact = false
    this.pause()
  }
  pause() {
    this.last = null
    this.elapsed = this.frames = this.window = this.count = this.good = 0
  }
  frame(now, mode = 'auto') {
    if (mode !== 'auto') this.fast = this.compact = mode === 'fast'
    if (this.last === null || now - this.last > 500) {
      // Menus call pause() explicitly. A phone struggling to draw a
      // single frame in half a second needs immediate relief.
      if (this.mobile && mode === 'auto' && this.last !== null) this.fast = this.compact = true
      this.pause()
      this.last = now
      return
    }
    const dt = now - this.last
    this.last = now
    this.window += dt
    this.elapsed += dt
    this.frames++
    this.count++
    if (this.window >= 500) {
      const cadence = (this.count * 1000) / this.window
      if (mode === 'auto') {
        // Fall back quickly. Only test full detail again after a sustained
        // recovery so a single expensive burst won't repeatedly toggle it.
        if (this.fast && cadence < 54) this.compact = true
        if (cadence < 58) this.fast = true
        this.good = cadence > 59 ? this.good + this.window : 0
        if (this.good >= (this.compact ? 8000 : 15000)) {
          if (this.compact) this.compact = false
          else this.fast = false
          this.good = 0
        }
      }
      this.count = this.window = 0
    }
    if (this.elapsed >= 1000) {
      const fps = Math.round((this.frames * 1000) / this.elapsed)
      this.frames = this.elapsed = 0
      return fps
    }
  }
}
