// npm run test:mix. Optional REEL=demo.wav writes the Mobile pass as stereo PCM.
// Use the game's real graph and event handlers. No test tones or music in the export.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const page = await browser.newPage()
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><button>Unlock</button>',
      })
    if (/^\/src\/[a-zA-Z]+\.js$/.test(path))
      return route.fulfill({ path: '.' + path, contentType: 'text/javascript' })
    if (/^\/(sfx\/)?[a-zA-Z0-9]+\.mp3$/.test(path))
      return route.fulfill({ path: 'public' + path, contentType: 'audio/mpeg' })
    return route.abort()
  })
  await page.goto('http://localhost/')
  const report = await page.evaluate(async (capture) => {
    const { Sound } = await import('/src/sound.js')
    const { bank } = await import('/src/soundBank.js')
    const { audition } = await import('/src/combatMix.js')
    const check = (value, message) => {
      if (!value) throw Error(message)
    }
    const settings = { music: 100, sfx: 100, mute: false, soundProfile: 'mobile' }
    const sound = new Sound(settings)
    window.liveSound = sound
    const hz = 48000,
      seconds = 16
    const context = () => new OfflineAudioContext(2, hz * seconds, hz)
    sound.connect(context())
    check(await sound.load('bank', 'arsenal'), 'Missing bank')
    const buffer = sound.buffers.bank
    const bytes = buffer.length * buffer.numberOfChannels * 4
    check(buffer.sampleRate === 32000 && bytes < 19 * 1024 * 1024, 'Unexpected decoded budget')
    const samples = buffer.getChannelData(0)
    const ranges = Object.values(bank).flat()
    check(ranges.length === 311, 'Update the audited cell count after editing the source')
    for (const [offset, duration] of ranges) {
      const start = Math.round(offset * buffer.sampleRate)
      const end = Math.round((offset + duration) * buffer.sampleRate)
      check(end < samples.length, 'Bank overrun')
      let attack = 0
      for (let i = start - 640; i < start - 160; i++)
        check(Math.abs(samples[i]) < 0.01, 'Missing guard at ' + offset)
      for (let i = start; i < start + 1440; i++) attack += samples[i] ** 2
      check(attack / 1440 > 0.0001, 'Silent onset at ' + offset)
    }
    const result = { bytes, cells: ranges.length, profiles: {} }
    // Use identical takes and variance in each profile.
    const random = Math.random
    for (const profile of ['mobile', 'balanced', 'cinematic']) {
      let seed = 285
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      const ctx = context()
      sound.connect(ctx)
      settings.soundProfile = profile
      sound.applyProfile(profile)
      sound.active.clear()
      sound.last = Object.create(null)
      sound.recent = Object.create(null)
      sound.stopBattle()
      const run = {
        status: 'playing',
        player: { x: 0, y: 0, hp: 6, r: 15 },
        mods: { power: 0 },
        enemies: [],
        events: [],
      }
      const frame = (...events) => {
        run.events = events
        sound.combat(run)
      }
      const cast = (primary, charged = false, angle = 0) =>
        frame({ type: 'cast', primary, charged, angle })
      const hit = (impactRune, x, critical = false) =>
        frame({ type: 'hit', impactRune, x, y: 0, damage: critical ? 64 : 8, critical })
      const preview = (key) =>
        audition(key, (clip, gain, rate, delay = 0, pan = 0) =>
          sound.voice(clip, gain, rate, pan, 3, delay, 'preview'),
        )
      const cue = (key) => sound.cue(key)
      // A scripted listening comparison of the rod, spell impacts, Starfall and Nova.
      const events = [
        [0.1, () => cast('astrolabe')],
        [0.38, () => hit('frost', 260)],
        [
          0.86,
          () => {
            run.mods = { power: 10, fork: 3 }
            cast('astrolabe', true, Math.PI)
          },
        ],
        [1.12, () => hit('blast', -240, true)],
        [1.32, () => frame({ type: 'burst', rune: 'recall', x: -420, y: 12 })],
        [1.55, () => hit('frost', -96, true)],
        [1.98, () => cast('astrolabe')],
        [2.22, () => hit('toxin', 120)],
        [2.55, () => cast('astrolabe', true)],
        [2.84, () => hit('pierce', 120, true)],
        [3.31, () => cast('astrolabe', false, Math.PI)],
        [3.54, () => hit('ember', -230)],
        [3.86, () => cast('astrolabe', true)],
        [4.07, () => hit('chain', 320, true)],
        [4.49, () => preview('hero')],
        ...['starcaller', 'stormweaver', 'voidbinder', 'pyromancer', 'frostkeeper'].map(
          (evolution, i) => [
            4.94 + i * 0.98,
            () => frame({ type: 'evolution', evolution, x: 230, y: 15 }),
          ],
        ),
        [5.58, () => preview('recall')],
        [6.68, () => preview('blast')],
        [7.99, () => preview('chain')],
        [9.33, () => preview('nova')],
        [10.56, () => sound.voice('knight_entry', 0.85, 1, -0.27, 2)],
        [11.18, () => preview('warn_charge')],
        [11.73, () => frame({ type: 'dash', angle: 0 })],
        [12.26, () => sound.voice('king_entry', 0.85, 1, 0.27, 2)],
        [12.94, () => preview('warn_circle')],
        [13.87, () => frame({ type: 'perfect' })],
        [14.15, () => frame({ type: 'death', enemy: 'king', x: 91, y: 40 })],
        [15.01, () => cue('reward_unique')],
      ]
      events.sort((a, b) => a[0] - b[0])
      const pauses = events.map(([t]) => ctx.suspend(t))
      const rendered = ctx.startRendering()
      for (const [i, [, play]] of events.entries()) {
        await pauses[i]
        play()
        check(sound.active.size <= 16, 'Voice limit exceeded')
        await ctx.resume()
      }
      const output = await rendered
      const left = output.getChannelData(0),
        right = output.getChannelData(1)
      const pcm = capture && profile === 'mobile' ? new Int16Array(left.length * 2) : null
      let peak = 0,
        sum = 0,
        mono = 0,
        power = 0,
        basic = 0
      for (let i = 0; i < left.length; i++) {
        const a = left[i],
          b = right[i]
        peak = Math.max(peak, Math.abs(a), Math.abs(b))
        sum += (a * a + b * b) / 2
        mono += ((a + b) / 2) ** 2
        if (i >= 0.1 * hz && i < 0.32 * hz) basic += a * a + b * b
        if (i >= 0.86 * hz && i < 1.08 * hz) power += a * a + b * b
        if (pcm) {
          pcm[2 * i] = Math.round(a * 32767)
          pcm[2 * i + 1] = Math.round(b * 32767)
        }
      }
      check(
        peak < 0.701 && peak > 0.19 && mono > sum * 0.76 && power > basic,
        profile + ' level or fold-down failure ' + [peak, mono / sum, power / basic],
      )
      result.profiles[profile] = {
        peak,
        monoEnergy: mono / sum,
        chargedDB: 10 * Math.log10(power / basic),
        rms: Math.sqrt(sum / left.length),
      }
      if (pcm) {
        const data = new Uint8Array(pcm.buffer)
        let raw = ''
        for (let i = 0; i < data.length; i += 8192)
          raw += String.fromCharCode(...data.subarray(i, i + 8192))
        result.audio = btoa(raw)
      }
    }
    Math.random = random
    // Real-time media is a separate path, excluded from the offline pass.
    window.liveSound = new Sound(settings)
    document.querySelector('button').onclick = () => window.liveSound.unlock()
    return result
  }, !!process.env.REEL)
  const { audio, ...stats } = report
  console.log(JSON.stringify(stats, null, 2))
  await page.locator('button').click()
  await page.waitForFunction(() => liveSound.buffers.bank && liveSound.songs.moon.currentTime > 0)
  const live = await page.evaluate(async () => {
    const s = window.liveSound
    const check = (v) => {
      if (!v) throw Error('Real-time switch regression')
    }
    const ctx = s.ctx,
      bus = s.bus,
      apply = s.applyProfile
    for (let i = 0; i < 42; i++) {
      s.settings.soundProfile = ['mobile', 'balanced', 'cinematic'][i % 3]
      s.refresh()
      s.preview('warn_circle')
      check(s.active.size === 3 && ctx === s.ctx && s.bus === bus && apply === s.applyProfile)
      check(!s.songs.moon.paused && s.songs.moon.volume === 0.4)
      await new Promise(requestAnimationFrame)
    }
    const stateChange = () =>
      new Promise((resolve) => ctx.addEventListener('statechange', resolve, { once: true }))
    await Promise.all([stateChange(), ctx.suspend()])
    check(!s.active.size && !s.preview('warn_charge') && s.songs.moon.paused)
    await Promise.all([stateChange(), ctx.resume()])
    check(!s.active.size && !s.songs.moon.paused)
    for (let i = 0; i < 24; i++) s.voice('ice', 0.4)
    check(s.active.size === 12)
    for (let i = 0; i < 4; i++) s.voice('warn_arrow', 0.7, 1, 0, 3)
    for (let i = 0; i < 24; i++) s.voice('heavy', 0.45)
    check(s.active.size === 16 && [...s.active].filter((a) => a.priority === 3).length === 4)
    s.voice('king_fall', 0.8, 1, 0, 3)
    s.stopBattle()
    check(s.active.size === 1)
    s.settings.mute = true
    s.refresh()
    check(!s.active.size && s.songs.moon.paused)
    // Some phone browsers ignore HTMLAudioElement.volume. Simulate one
    // and verify both the gain fallback and a menu transition on that path.
    const song = s.songs.moon
    Object.defineProperty(song, 'volume', { get: () => 1, set: () => {} })
    s.settings.mute = false
    s.refresh()
    const gain = s.songGains.get(song)
    check(Math.abs(gain.gain.value - 0.4) < 0.001)
    s.play('moon', true)
    await new Promise((resolve) => setTimeout(resolve, 200))
    check(Math.abs(gain.gain.value - 0.12) < 0.01)
    s.silence()
    check(!s.active.size && song.paused)
    await s.ctx.close()
    return true
  })
  assert.ok(live)
  if (audio) {
    const pcm = Buffer.from(audio, 'base64')
    const header = Buffer.alloc(44)
    header.write('RIFF')
    header.writeUInt32LE(36 + pcm.length, 4)
    header.write('WAVEfmt ', 8)
    header.writeUInt32LE(16, 16)
    header.writeUInt16LE(1, 20)
    header.writeUInt16LE(2, 22)
    header.writeUInt32LE(48000, 24)
    header.writeUInt32LE(48000 * 4, 28)
    header.writeUInt16LE(4, 32)
    header.writeUInt16LE(16, 34)
    header.write('data', 36)
    header.writeUInt32LE(pcm.length, 40)
    await writeFile(process.env.REEL, Buffer.concat([header, pcm]))
  }
} finally {
  await browser.close()
}
