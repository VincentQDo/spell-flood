// All sounds pass through this small, shared chain. Never allocate filters
// per projectile, and never rebuild the graph during a profile change.
const profiles = {
  // Hz, shelf dB, presence dB, compressor threshold dB, ratio, seconds, trim
  mobile: [134, -1.7, 2.6, -13, 3.15, 0.005, 0.236],
  balanced: [45, 0.0, 0.0, -8, 2.65, 0.007, 0.208],
  cinematic: [32, 2.2, 0.6, -6, 1.95, 0.016, 0.195],
}

export function buildProfileChain(ctx, lead, battle, output) {
  const highpass = ctx.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.Q.value = -3
  const body = ctx.createBiquadFilter()
  body.type = 'lowshelf'
  body.frequency.value = 235
  const presence = ctx.createBiquadFilter()
  presence.type = 'peaking'
  presence.frequency.value = 1740
  presence.Q.value = 0.72
  const glue = ctx.createDynamicsCompressor()
  glue.knee.value = 10
  glue.release.value = 0.092
  const trim = ctx.createGain()
  lead.connect(highpass)
  battle.connect(highpass)
  highpass.connect(body).connect(presence).connect(glue).connect(trim).connect(output)

  const params = [
    highpass.frequency,
    body.gain,
    presence.gain,
    glue.threshold,
    glue.ratio,
    glue.attack,
    trim.gain,
  ]
  let previous
  return function applyProfile(name) {
    const profile = Object.hasOwn(profiles, name) ? profiles[name] : profiles.balanced
    if (profile === previous) return
    for (let i = 0; i < params.length; i++) {
      const param = params[i]
      if (!previous) param.value = profile[i]
      else {
        param.cancelScheduledValues(ctx.currentTime)
        param.setTargetAtTime(profile[i], ctx.currentTime, 0.025)
      }
    }
    previous = profile
  }
}

// Keep the upper-mid crack and glass accents comfortable with the
// phone preset's presence boost. Meteor and pull rely on their attack.
export function evolutionGain(profile, key) {
  if (profile === 'mobile') return key === 'stormweaver' || key === 'frostkeeper' ? 0.55 : 0.67
  return profile === 'cinematic' ? 0.78 : 0.72
}
