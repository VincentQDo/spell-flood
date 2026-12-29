# Combat sound in Spell Engineer 1.7

## What to listen for

Start with Settings → Sound test. Compare Fork’s fast split with the heavier Blast, the scattering fragments in Frost and the suction before Vortex. Test Thorn Rain for its delayed impact. Test Nova for the second hit at 200 ms and its longer decay. Previewing a different sound or leaving the panel fades the current take.

In Legion 2K press Enter, then Z after Nova fades. Press Q to swap Prism and Chain. The first impression changes with the leading rune. The active projectiles still sound like the spells that launched them. Use the Effects slider to set a comfortable level. Music is controlled separately.

## Design references

- [Blizzard’s Diablo IV sound team](https://news.blizzard.com/en-us/article/23731236/diablo-iv-quarterly-updateoctober-2021) describes separate cast, travel and impact layers for Firebolt. A Spell Engineer volley uses an attack and a short panned tail. The hit is selected on contact.
- [BOOM Library on transient design](https://www.boomlibrary.com/blog/why-sound-designers-need-a-different-transient-tool/) informed the separation of sharp attacks and low-frequency bodies. Nova gets a longer, deeper tail than a regular projectile.
- [Joshua Gouzy’s cannon sound redesign](https://krotos.studio/blog/horizon-forbidden-west-video-game-sound-design-weaponiser) demonstrates variation by layer. Three pre-mixed attacks per rune combine with independently chosen impacts and small playback-rate changes.
- [Epic’s concurrency guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/sound-concurrency-reference-guide) distinguishes cooldowns, voice limits, priority and fades. The mixer implements these directly in Web Audio.

These references informed the design. The combat material comes from original Sound recordings. Kenney’s three CC0 interface sounds are credited in the game.

## Runtime

The browser fetches one indexed stereo MP3 in advance. The first user gesture unlocks Web Audio and starts decoding. The bank is included in the portable HTML and Windows application. The source package includes the finished bank and cue index. No audio generator, remote asset server or build-time audio processing is needed to run the game.

- `src/soundBank.js` lists start and duration, in seconds, for 91 edited samples across 45 keys. There is a guard interval between takes.
- `src/combatMix.js` groups events on each rendered frame. Hit selection considers projectile material, reflection, killing blows, proximity and damage. Repeated events share group cooldowns. The clock for these cooldowns is the audio context.
- `src/sound.js` avoids immediate take repeats. Twelve slots are available for ordinary effects, with a total budget of sixteen and a 12 ms fade when replacing a voice. A special skill ducks supporting sounds. The compressor and soft limiter precede the Effects master level. Music remains an independent media stream.
- `src/sim.js` adds scalar metadata to hit events. The sound mixer never advances the simulation random generator.

## Verification

Run `npm test` for event and gameplay checks. Use `npm run bundle` and serve `dist` at `http://127.0.0.1:3000/`. Run `npm run test:audio` in a separate terminal. Set `PREVIEW` and `CHROMIUM` to override the default server and browser. The tests exercise the site, then a network-isolated portable HTML document.

The audio test taps the game’s destination with a parallel analyser. It checks the Effects slider, 18 sound-test pads, preview cancellation, campaign combat, Legion 2K, mute and recovery. The automated tests check for non-silent output and clean transitions. Sound quality was evaluated separately by listening to captured gameplay.

A ten-second Legion recording at 100% Effects with music off peaked at −4.53 dBFS and measured −19.96 dBFS RMS. Mono fold-down reduced the average level by 0.53 dB. A separate sound-test capture peaked at −5.74 dBFS. These measurements reflect the software output of one Chromium session. Device speakers and OS enhancements can change the result.

The 20-second Legion benchmark with audio enabled, Auto graphics and software Canvas at 960 × 540 averaged 57.1 FPS with 2,461 minimum, 2,989 average and 3,238 peak enemies in view. P95 frame time was 24.8 ms. The [1.6 comparison](performance-1.6.md) used the same test on this host. A physical GPU, Windows runtime and mobile audio hardware remain unverified.
