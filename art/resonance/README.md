# Resonance sound workshop

[Listen to a scripted sound check](../../tests/resonance/soundcheck.mp3) · [Measurements and the playtest guide](../../tests/resonance.md)

## Source material

Three original non-musical effects sessions were generated for Spell Flood using Sound. This directory preserves **edited production sources** in 48 kHz mono FLAC. The weapon session supplies the 15 attack families and extra material such as the charged cannon. Guardians supplies mechanical movement, draw and release sounds, crumbling armor and stone. Treasures supplies water, coins, glass and the sound of opening a vault. There is no dependency on the generation service.

`source/moonwell.mp3` and `source/moonwell.json` preserve the previous 2.5.0 bank and its cue map. It was designed from two earlier original Sound recordings. The five hero signatures are remasters of that material. Kenney's three separate CC0 interface effects and the four original music tracks are unchanged. See [NOTICES](../../public/NOTICES.txt).

Only the combined MP3 and its index ship with the game. The archive in this directory and the listening sample in `tests/resonance` stay out of the PWA.

## Build and listen

The outputs are checked in. To change a sound, use Python 3.10 or later, NumPy, SciPy and FFmpeg with libmp3lame. Run from the repository root.

```sh
python3 art/resonance/build.py
npm run test:mix
REEL=/tmp/spell-flood.wav npm run test:mix
ffmpeg -i /tmp/spell-flood.wav -b:a 192k /tmp/soundcheck.mp3
```

1. Find the source marker in `build.py`. The start and duration are in seconds. If the clip has two attacks, stop the marker before the second one.
2. Adjust the family recipe. Keep the body recognizable and vary the detail or tail. A tilde references a cell of the old bank. Body, secondary contact and tail are combined offline. The different cells are authored edits, not independent recordings.
3. Review the MP3 at normal listening volume. Check the initial attack, the end fade and two successive volleys. Commit `public/sfx/arsenal.mp3` together with `src/soundBank.js`. The asset builder checks peak, attack, duplicate source edits, release tails, and the gap before each decoded cell. The browser pass checks all offsets again using the runtime decoder.
4. Open **Settings → Sound test** and tap the same weapon several times. Playback avoids consecutive uses of one take. Switch the mix and compare the sound through your usual speakers. Use a real fight to check whether a warning still comes through.

| Family | Variations |
| --- | ---: |
| 15 weapons × 4 | 60 |
| 8 impact materials × 5 | 40 |
| 5 hero skills × 5 | 25 |
| Enemy warnings, releases, boss entrances, phases and falls | 39 |
| 5 defeat materials × 5 | 25 |
| 5 regions × 3 | 15 |
| 6 progression cues × 4 and 2 new cues × 2 | 28 |
| 5 fourth casts × 2 | 10 |
| Charged, dash ready, dash and surge | 12 |
| Returning support cues | 57 |
| **Total across 97 cue names** | **311** |

## Runtime

Each cell has a 48 ms guard before its start. The mixer decodes one mono sprite. A 32 kHz decoder caps its PCM memory at about 18.9 MiB on typical devices. If the browser lacks that offline context it uses the playback context. Playback rate and positioning happen on the audio clock. Recall travels back toward the center. The cast family comes from the accepted primary weapon. A frame full of child projectiles cannot cycle the launch identity.

A shared high-pass filter, bass shelf, presence adjustment and compressor feed the effects ceiling. Parameters move toward the selected setting with a 25 ms time constant. Mobile emphasizes the attack near 1.7 kHz. Balanced keeps the shelves flat. Cinematic lets the initial transient through with a slower compressor attack. Effects use a soft peak ceiling of 0.70 and music has its own volume control. There are 16 active voice slots. Four are held back from routine casts and hits. Stolen voices fade within 12 ms. Warnings observe live attacks so that a freeze, death or pause cannot trigger a stale strike.
