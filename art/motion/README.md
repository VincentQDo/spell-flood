# Spell Flood 2.5 · Afterglow

[Open the animation viewer](index.html) in a local copy of the repository. For a single file to carry on your phone, run `node scripts/motion-gallery.mjs --portable` from the project root and open `release/Afterglow.html`. The viewer has no access to game saves.

Select a hero or boss, choose a facing and try **Compare** at ¼ speed. The left actor uses the original 2.4 PNG and its authored holds. The right actor uses the new poses at the same fraction of the action. **Onion skin** shows a faint silhouette one frame before and after the current pose. Pause and tap individual frames or use the left and right keys. The game fits each animation to live movement, attack and recovery timing, so a fast attack can skip some of the poses visible here.

## Reference art

| Collection | Strips | Frames in 2.4 | Frames in 2.5 | Example sheet |
| --- | ---: | ---: | ---: | --- |
| Five heroes, nine actions, eight directions | 360 | 4,584 | 9,168 | [Yuzu casting](boards/heroes-yuzu-skill.png) |
| Fifteen weapon techniques | 120 | 1,920 | 3,840 | [Dawn Maul](boards/loadouts-maul.png) |
| Four bosses, eight actions each | 32 | 256 | 896 | [Meteor Rain](boards/bosses-strips-b04-ash-king-04-meteor-rain.png) |
| Impact, skill and particle effects | 101 | 806 | 2,248 | [Thermal shock](boards/effects-strips-fx-11-thermal-shock.png) |
| Dash trails, skill auras and transformation crests | 14 | 0 | 358 | [Thunder Cut](boards/effects-motion-dash-raik.png) |
| **Total** | **627** | **7,566** | **16,510** | [207 sheets](boards/) |

Hero and weapon sheets sample eight poses in each of eight directions. The bright tick on a technique marks the exact release. Boss and effect sheets show every pose in order with the start time. Use **Strip PNG** to export every frame on the original transparent canvas. The three large [concept paintings](concepts/) are visual development work created with OpenAI image generation. The actual gameplay frames come from the original Spell Flood drawing programs and rigs. The viewer uses [Jersey 10](../moonwell/fonts/jersey-OFL.txt) and [Space Grotesk](../moonwell/fonts/grotesk-OFL.txt).

The **Oathbreaker** and **Ash King** appear in play. The Eclipse Moth, Thunder Wyrm, Shield Flare and Crown Orbit are studies in the [encounter rehearsal](../moonwell/rehearsal.html). Use its time slider to check warnings against the hero probe. The 2.5 art pass does not add attacks or change damage, invulnerability, loot, spawns or saves.

## Build and verify

The PNGs and catalogs are checked in. Ordinary development only needs npm. To redraw the actors or effects from source, use Node 24, Python 3.10+ and Pillow 10.1+ from the repository root. The sheet exporter and browser checks use Playwright with Chromium. Set `CHROMIUM` if the browser lives outside `/usr/bin/chromium`. The optional reel requires FFmpeg with libx264.

```sh
node art/motion/sources/heroes.mjs
python3 -B art/motion/sources/guardians.py
python3 -B art/motion/sources/effects.py
node scripts/rehearsal-data.mjs
node scripts/motion-gallery.mjs --portable
node scripts/print-motion.mjs
node scripts/print-motion.mjs --reel
node tests/rehearsal.mjs
node tests/afterglow.mjs
node tests/afterglow.mjs --portable
node scripts/moonwell.mjs --report
npm test
```

`src/motionLibrary.js` maps original asset keys to the replacement frames and clocks. The old PNGs remain available for comparison. The build emits one version per playable key. It excludes the viewer, the studies, the drawings in `boards/` and all the concept paintings from the offline game.

`scripts/motionGrid.mjs` trims transparent margins from each frame, inserts transparent gutters and arranges each clip on a texture up to 2048 × 2048. Every frame retains its two source offsets. Both renderers use these offsets with the untrimmed pivot, including reflections and white hit masks. The crop cache in `node_modules/.cache` is keyed by source bytes and frame count. Bump its directory version after changing the packing algorithm.

The live decoded art cache still has a 32 MiB limit. This is a working set of decoded strips. Browser caches, compressed packs, the frame buffer and WebGL texture pages are additional memory. See [device measurements](../../tests/afterglow.md).
