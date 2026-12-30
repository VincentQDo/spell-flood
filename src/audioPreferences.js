export const soundProfiles = {
  mobile: 'Mobile',
  balanced: 'Balanced',
  cinematic: 'Cinematic',
}

export function validProfile(value) {
  return typeof value === 'string' && Object.hasOwn(soundProfiles, value)
}

export function audioPreferences(saved, touch) {
  return {
    soundProfile: validProfile(saved.soundProfile)
      ? saved.soundProfile
      : touch
        ? 'mobile'
        : 'balanced',
    haptics: saved.haptics === true,
  }
}

// One short pulse per significant player action. Pick the strongest event of a
// frame and drop bursts during the cooldown instead of queuing delayed taps.
const pulses = { dash: 10, block: 12, skill: 15, perfect: 18, hurt: 21, nova: 24 }

export class HapticFeedback {
  constructor(device) {
    this.device = device
    this.supported = device.maxTouchPoints > 0 && typeof device.vibrate === 'function'
    this.next = 0
    this.end = this.nextImpact = 0
  }

  combat(events, now) {
    if (now < this.next) return
    let duration = 0
    for (const event of events) {
      // One firm tick for a connected finisher, never one per victim.
      const impact =
        event.type === 'melee' &&
        !event.echo &&
        !event.returning &&
        event.targets > 0 &&
        (event.heavy || event.charged) &&
        now >= this.nextImpact
      const ms = impact ? 8 : pulses[event.type]
      if (ms > duration) duration = ms
    }
    if (duration === 8) this.nextImpact = now + 420
    if (duration) this.pulse(duration, now)
  }

  pulse(duration, now) {
    if (!this.supported || now < this.next) return
    this.next = now + 120
    try {
      if (this.device.vibrate(duration)) this.end = now + duration
    } catch {
      // Some browsers expose vibration but deny access in embedded games.
    }
  }

  cancel(now) {
    if (this.end <= now) return
    this.end = 0
    try {
      this.device.vibrate(0)
    } catch {
      // Losing focus can also revoke access.
    }
  }
}
