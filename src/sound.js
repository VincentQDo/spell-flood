import { buildProfileChain } from './mixProfiles.js'
import { bank } from './soundBank.js'
import { CombatMix, audition } from './combatMix.js'

const menu = {
  guide: ['bookOpen', 0.42, 1],
  tab: ['bookFlip1', 0.3, 1.18],
  recruit: ['drawKnife1', 0.46, 1],
}
const button = {
  click: 0.29,
  move: 0.072,
  back: 0.26,
  reward_normal: 0.58,
  reward_rare: 0.71,
  reward_unique: 0.89,
  reward_treasure: 0.74,
  reward_relic: 0.81,
  reward_level: 0.52,
  reward_evolution: 0.78,
  reward_feat: 0.61,
}
// Keep the effects ceiling below 0.70. The loudest shipped music peak is
// -3.5 dBFS and the music slider tops out at 0.4 (under 0.27 combined peak contribution).
const limit = 16
const accents = 4
const clamp = (x, min, max) => Math.min(max, Math.max(min, x))

// Leave headroom for the separate music stream. A soft ceiling handles
// sub-frame peaks before the player's Effects level is applied.
function knee() {
  const curve = new Float32Array(4097)
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 2048 - 1) * 3,
      a = Math.abs(x)
    curve[i] = a <= 0.47 ? x : Math.sign(x) * (0.47 + 0.23 * Math.tanh((a - 0.47) / 0.23))
  }
  return curve
}
export class Sound {
  constructor(settings) {
    this.settings = settings
    this.track = 'moon'
    this.songs = {}
    this.songGains = new WeakMap()
    this.buffers = {}
    this.active = new Set()
    this.last = Object.create(null)
    this.recent = Object.create(null)
    this.mix = new CombatMix(this)
    this.previewId = 0
    this.preload = this.read('arsenal').catch(() => null)
  }
  async read(name) {
    const file = 'sfx/' + name + '.mp3'
    const res = await fetch(window.offline?.[file] || './' + file)
    if (!res.ok) throw Error(String(res.status))
    return res.arrayBuffer()
  }
  retryBank() {
    if (!this.ctx || !this.unavailable) return
    this.unavailable = false
    this.ready = this.load('bank', 'arsenal')
  }
  async load(key, name) {
    try {
      const prefetched = key === 'bank' ? await this.preload : null
      const bytes = prefetched ?? (await this.read(name))
      // Live decode resamples to the output device, which can be 96 kHz.
      // Decode this long mono sprite once at 32 kHz (~18 MiB on every device).
      let decoder = this.ctx
      if (key === 'bank' && decoder.sampleRate > 32000) {
        try {
          decoder = new OfflineAudioContext(1, 1, 32000)
        } catch {
          // Older WebKit can still play the bank using the device decoder.
        }
      }
      this.buffers[key] = await decoder.decodeAudioData(bytes)
      if (key === 'bank') this.preload = null
      return true
    } catch (error) {
      if (key === 'bank') {
        this.unavailable = true
        this.preload = null
      }
      console.warn('Sound unavailable', name, error)
      return false
    }
  }
  connect(c) {
    this.ctx = c
    this.bus = c.createGain()
    this.battle = c.createGain()
    this.lead = c.createGain()
    const ceiling = c.createWaveShaper()
    ceiling.curve = knee()
    this.applyProfile = buildProfileChain(c, this.lead, this.battle, ceiling)
    ceiling.connect(this.bus).connect(c.destination)
  }
  unlock() {
    try {
      if (!this.ctx) {
        this.connect(new AudioContext({ latencyHint: 'interactive' }))
        // An OS interruption can suspend the clock while the page stays
        // visible. Discard pending cues before the next gesture resumes it.
        this.ctx.onstatechange = () => {
          const state = this.ctx.state
          if (state === 'running') this.refresh()
          else this.silence()
        }
        this.ready = this.load('bank', 'arsenal')
        for (const [key, [name]] of Object.entries(menu)) this.load(key, name)
      }
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')
        this.ctx.resume().catch(() => {})
      this.started = true
      this.refresh()
    } catch {}
  }
  play(track, soft = false) {
    if (this.started && (track !== this.track || (soft && !this.soft))) {
      this.stopBattle()
    }
    this.track = track
    this.soft = soft
    this.refresh()
  }
  refresh() {
    if (!this.started) return
    const { mute, music, sfx, soundProfile } = this.settings
    this.applyProfile(soundProfile)
    const silent = mute || document.hidden || this.interrupted
    const target = silent ? 0 : sfx / 100
    this.bus.gain.setTargetAtTime(clamp(target, 0, 1), this.ctx.currentTime, 0.005)
    if (!target) this.stopEffects()
    for (const key in this.songs) if (key !== this.track) this.songs[key].pause()
    if (!this.track) return
    let song = this.songs[this.track]
    if (!song) {
      song = this.songs[this.track] = new Audio(
        window.offline?.[this.track + '.mp3'] || './' + this.track + '.mp3',
      )
      song.loop = true
    }
    const level = clamp((this.soft ? 0.12 : 0.4) * (music / 100), 0, 0.4)
    let gain = this.songGains.get(song)
    if (!gain) {
      try {
        song.volume = level
      } catch {
        // Some media elements expose only a read-only volume.
      }
      // Some iPhones expose volume but always return 1. Keep the music
      // slider and menu ducking usable without decoding a whole song.
      if (song.volume === 1 && this.ctx.createMediaElementSource) {
        try {
          gain = this.ctx.createGain()
          gain.gain.value = level
          this.ctx.createMediaElementSource(song).connect(gain).connect(this.ctx.destination)
          this.songGains.set(song, gain)
        } catch {
          // A browser may disallow Web Audio access to local media.
        }
      }
    } else gain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.012)
    if (silent || !music) song.pause()
    else if (song.paused) song.play().catch(() => {})
  }
  stopEffects() {
    this.stopPreview()
    this.stopBattle()
    for (const a of this.active) this.fade(a)
  }
  silence() {
    if (!this.started) return
    this.stopEffects()
    for (const song of Object.values(this.songs)) song.pause()
  }
  get interrupted() {
    return this.started && this.ctx.state !== 'running'
  }
  get audible() {
    return (
      !!this.ctx &&
      !this.interrupted &&
      !this.settings.mute &&
      this.settings.sfx > 0 &&
      !document.hidden
    )
  }
  cue(key) {
    if (!this.audible) return
    const t = this.ctx.currentTime
    if (t - (this.recent[key] ?? -1) < (key === 'move' ? 0.085 : 0.046)) return
    this.recent[key] = t
    if (menu[key]) {
      const [, volume, rate] = menu[key]
      if (this.buffers[key])
        this.start(this.buffers[key], 0, this.buffers[key].duration, volume, rate, 0, 2, 0, 'menu')
    } else if (Object.hasOwn(button, key)) {
      // A committed reward outlasts the transition from the draft to play.
      const priority = key.startsWith('reward_') ? 3 : 2
      this.voice(key, button[key], 1, 0, priority, 0, 'menu')
    }
  }
  combat(run) {
    if (!this.audible || !this.buffers.bank) return
    if (this.run !== run) {
      this.stopBattle()
      this.run = run
    }
    this.mix.frame(run, this.ctx.currentTime)
  }
  preview(key, failed) {
    if (!this.audible || !Object.hasOwn(bank, key)) return false
    this.stopPreview()
    this.retryBank()
    const id = this.previewId
    const start = () => {
      if (id !== this.previewId || !this.audible) return
      if (!this.buffers.bank) return failed?.()
      audition(key, (clip, gain, rate, delay = 0, pan = 0) =>
        this.voice(clip, gain, rate, pan, 3, delay, 'preview'),
      )
    }
    if (this.buffers.bank) start()
    else this.ready.then(start)
    return true
  }
  stopPreview() {
    this.previewId++
    for (const a of this.active) if (a.group === 'preview') this.fade(a)
  }
  stopBattle() {
    for (const a of this.active) if (a.group === 'combat') this.fade(a)
    this.mix.reset()
    this.run = null
    this.focusEnd = 0
    const t = this.ctx.currentTime
    this.battle.gain.cancelScheduledValues(t)
    this.battle.gain.setValueAtTime(1, t)
  }
  // Duck only supporting layers. Later, smaller cues cannot cancel Nova's hold.
  focus(hold, depth) {
    const t = this.ctx.currentTime,
      end = t + hold
    if (t < this.focusEnd && depth >= this.depth) return
    this.depth = depth
    this.focusEnd = end
    const g = this.battle.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(depth, t, 0.009)
    g.setTargetAtTime(1, end, 0.093)
  }
  voice(
    clip,
    volume,
    pitch = 1,
    pan = 0,
    priority = 0,
    delay = 0,
    group = 'combat',
    travel = false,
  ) {
    const takes = bank[clip]
    if (!Array.isArray(takes) || !this.buffers.bank) return
    let i = 0
    if (takes.length > 1) {
      const last = this.last[clip] ?? -1
      i = Math.floor(Math.random() * (takes.length - (last >= 0 ? 1 : 0)))
      if (last >= 0 && i >= last) i++
      this.last[clip] = i
    }
    const [offset, len] = takes[i]
    // Let a boss's final crash resolve through the short wave-clear transition.
    if (group === 'combat' && (clip === 'king_fall' || clip === 'knight_fall')) group = 'finish'
    const variance = group === 'menu' || priority >= 3 ? 0 : priority === 2 ? 0.025 : 0.071
    const speed = pitch * (1 + (Math.random() * 2 - 1) * variance)
    this.start(this.buffers.bank, offset, len, volume, speed, pan, priority, delay, group, travel)
  }
  fade(a) {
    const t = this.ctx.currentTime
    a.gain.gain.cancelScheduledValues(t)
    a.gain.gain.setTargetAtTime(0, t, 0.003)
    a.node.stop(this.interrupted ? t : Math.min(t + 0.012, a.end))
    this.active.delete(a)
  }
  start(buffer, offset, duration, volume, rate, pan, priority, delay, group, travel = false) {
    const c = this.ctx
    if (!buffer || !Number.isFinite(rate + volume + pan)) return
    const time = c.currentTime + delay
    // The last four voices are available only to priority feedback.
    if (this.active.size >= (priority >= 2 ? limit : limit - accents)) {
      let victim
      for (const a of this.active) {
        if (a.priority > priority) continue
        if (
          !victim ||
          a.priority < victim.priority ||
          (a.priority === victim.priority && a.end < victim.end)
        )
          victim = a
      }
      if (!victim) return
      this.fade(victim)
    }
    const node = c.createBufferSource(),
      gain = c.createGain()
    const end = time + duration / rate
    node.buffer = buffer
    node.playbackRate.value = rate
    gain.gain.setValueAtTime(volume, time)
    gain.gain.setValueAtTime(volume, end - 0.008)
    gain.gain.linearRampToValueAtTime(0, end)
    node.connect(gain)
    const target = priority >= 2 ? this.lead : this.battle
    let stereo
    if (Math.abs(pan) > 0.04 && c.createStereoPanner) {
      stereo = c.createStereoPanner()
      const angle = clamp(pan, -0.82, 0.82)
      if (travel) {
        const back = travel === 'return'
        stereo.pan.setValueAtTime(back ? angle : angle * 0.1, time)
        stereo.pan.linearRampToValueAtTime(back ? 0 : angle, Math.min(end, time + 0.118))
      } else stereo.pan.value = angle
      gain.connect(stereo).connect(target)
    } else gain.connect(target)
    const a = { node, gain, priority, end, group }
    this.active.add(a)
    node.onended = () => {
      this.active.delete(a)
      node.disconnect()
      gain.disconnect()
      stereo?.disconnect()
    }
    node.start(time, offset)
    node.stop(end)
  }
}
