# Spell Flood 2.6.0 · Resonance

[16-second sound check](resonance/soundcheck.mp3) · [Audio sources](../art/resonance/README.md) · [Mixer and capture readings](resonance/review.json) · [Frame samples](resonance/samples.json)

## Start with your phone

Open **Settings → Sound test → Weapons**. Tap Moonwell Rod and switch between Mobile and Balanced. Listen for the crystal attack. Next try **Warnings** and compare the charge, arrow fan and falling blast. The last click warns you that the attack is about to land. In combat, moving clear of the attack before the final window can prevent that click. Try the sounds again with one earbud or a single speaker.

In Sandbox, make a build with Fork, Recall and Blast. Listen for one primary release, a detonation at contact and the returning sweep. Add ten Power and Overcharge. The same weapon should sound heavier while retaining its attack. A reflection does not launch an imaginary second weapon. Try a dash with sound muted and watch the two wings return to the ring under your hero. Enabling Reduced motion preserves that signal.

## What you hear

The clip is a scripted listening comparison rendered through the game's Web Audio mixer in Chromium, without music. The opening pair compares unmodified and charged Moonwell Rod. Thistle Bow, Dawn Maul, Dream Chime and Sky Needle follow. At 4.49 seconds the five hero skill previews begin. At 10.56 seconds listen for the Oathbreaker, charge and dash. At 12.26 seconds listen for Ash King, the circle warning, parry, collapse and a Unique reward.

| Profile | Peak at 100% effects | Energy retained in mono | Charged vs base |
| --- | ---: | ---: | ---: |
| Mobile | 0.625 | 97.9% | +4.5 dB |
| Balanced | 0.483 | 98.0% | +5.5 dB |
| Cinematic | 0.423 | 98.1% | +5.8 dB |

Identical choices of takes in all three renders. The comparison uses the first 220 ms of each shot, before impact. The second cast has Fork 3, Power 10 and a charge. Mono retention compares the energy of the channel average with mean channel energy. In a separate live pass, the title track played during 42 profile changes. A forced suspend discarded the pending attack. A new resume brought back the music. Max priority retained all four reserved slots after new hits filled the budget.

The mono source bank contains 297 variations and replaces the previous 91. The heavy hit, dash and surge used to have 54.4%, 66.9% and 69.8% of their attack energy below 180 Hz. The corresponding edits measured 26.8%, 48.5% and 49.8%. Measurements use the mean across takes, a mono downmix and the first 120 ms at 48 kHz. The new charged layer measured 32.9%. Speaker audibility still requires a listening test.

## What you see

| Capture | Check |
| --- | --- |
| [Weapons](resonance/weapons.png) and [warnings](resonance/warnings.png) | 390 × 844 touch layout, profile selection, finger targets and vibration off by default. |
| [Yuzu in portrait](resonance/portrait.png) and [landscape](resonance/meteor.png) | Simultaneous circles, dashed arrow tracks and solid charge lanes with dark outer edges. The cyan ring is still visible. |
| [Orin and Oathbreaker](resonance/starfall.png) | 42 shots, with the boss above friendly projectiles. Follow the shield and attack outline. |
| [Silkstep](resonance/silkstep.png) | First successful parry in a moving 69-shot volley. |
| [Reduced motion](resonance/calm.png) | Fast, 37.5% zoom, 146 visible enemies, 34 active shots. Check shape cues without motion. |
| [Briar at maximum ranks](resonance/horde.png) | One surviving boss and 173 projectiles after a mass defeat. |
| [Falling crown](resonance/crown.png) and [broken oath](resonance/oath.png) | The two bosses have different endings even with the particle queue full. |

Scripted Phaser encounters use the game's real assets, with the HUD hidden for the arena shots. Yuzu used Canvas and Orin used WebGL 2 via SwiftShader. Fast was also exercised in Canvas. These images preceded the small-crowd Canvas selection change and the final reserved-event fixes. Both fixes have separate regression checks. The highest resident pose-strip reading in the captures was 33,491,616 bytes of the 33,554,432 byte limit. It excludes general browser memory and other textures.

## Frame timing

**The software renderer missed the 60 FPS target. Physical phone results are open in [#53](https://git.bitsrate.com/vinceqdo/spell-flood/issues/53).** Chromium 156.0.8078.79, Debian Linux, four shared CPU cores. A touch viewport of 390 × 844 at DPR 2 used adaptive Canvas at 489 × 1059, 50% zoom. Six measured seconds of movement, dash, skill and Nova in each case. The harness runs the simulation and arena without menu, HUD or audio work. The figures are active shots, including ones crossing the edge.

| Build | Mean in view | Mean shots | Peak shots | FPS | p95 frame (ms) | Strips (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Phantom Tide | 99.60 | 170.23 | 251 | 26.36 | 71.4 | 26.06 |
| Phantom Tide | 199.97 | 179.88 | 258 | 23.07 | 84.0 | 26.33 |
| Phantom Tide | 500 | 199.06 | 281 | 18.65 | 107.3 | 25.77 |
| All 34 max, instant replacements | 100 | 175.48 | 226 | 17.78 | 107.0 | 31.36 |
| All 34 max, instant replacements | 200 | 175.75 | 224 | 17.40 | 115.9 | 31.80 |
| All 34 max, instant replacements | 500 | 176.83 | 221 | 17.11 | 120.3 | 31.30 |

All six samples stayed inside the pose cache limit with no failed asset decodes. Timing samples precede the last event-cap and audio recovery fixes. The sustained run keeps targets alive. The replacement run immediately replaces kills, a much heavier workload than the campaign director. In a same-session rerun of 2.5.0, Phantom Tide averaged 26.60, 21.05 and 17.41 FPS. Shared host variation is high. The two earlier 2.6 renderer experiments also appear in the JSON. The small-crowd path avoids an extra 12 MiB full-map readback and software terrain copy on mobile Canvas. Large Sandbox packs keep the batch renderer. Hardware WebGL is still preferred in Auto.

```sh
PHONE=1 PRESET=8 TRACE=/tmp/phantom.json npm run test:motion
PHONE=1 CHURN=1 TRACE=/tmp/replacement.json npm run test:motion
```

On a physical device use **Settings → Show FPS**, then **Sandbox → Presets → 100 → Phantom Tide → Restart & play**. Warm up, move continuously for 60 seconds, cast and dash across the pack. Repeat for 200, 500 and All 34 max. Record actual visible enemies, active shots, renderer, device, OS, browser and power mode. The target for 100 and 200 is at least 59 average FPS, p95 no more than 18.5 ms and 95% simultaneous frame and crowd coverage. Use a browser performance trace for frame percentiles. Record 500 separately. Compare phone speakers, headphones, menu music ducking, optional vibration, tab switching and wake after locking the device.

## Recovery

Keep the same origin for an update. Export a backup in **Settings → Saves** before switching versions. Replace the entire site with the new build and wait for **Update ready**. Close every tab or installed window for that origin before reopening. To roll back, build tag `2.5.0` and publish its full `dist` folder on that origin, then close and reopen after the update. Restore the old export if required. Keep the original backup, since imports replace local progress.

## Build and browser validation

The local package uses Node 24.22.3 with no server dependency installation. Chromium runs with Playwright and no external game services. Build the static game and standalone HTML using `npm run bundle` and generate the local folder with `node scripts/package-local.mjs`. Start the server from that build, then reopen it after replacing the files. It indexes the file list on startup.

| Resource | 2.6.0 |
| --- | ---: |
| Offline cache manifest | 307 assets, 41,473,928 bytes |
| Increase from 2.5.0 | 1,186,826 bytes |
| Effects bank on disk | 2,381,612 bytes |
| Decoded combat sprite at 32 kHz | 19,045,460 bytes |
| Previous stereo sprite at 48 kHz | 19,331,472 bytes |
| Standalone HTML | 54,503,600 bytes |
| Local ZIP | 39,173,767 bytes |

The cache figures sum uncompressed file sizes and exclude the worker and browser metadata. Browser fallback decoding may use the device output rate. The single-file version embeds assets. The local ZIP contains 317 files, all checked against the packaged directory. The cache identifier is `95e0ffe9343a820a9d67`.

- `npm run test:mix` checks all 297 browser-decoded cells, mono energy, attack levels, priority slots, three output profiles, context suspension and a simulated read-only media volume control.
- `npm run test:audio` checks each preview, actual campaign and Sandbox output, mute, leaving Sound test and all six progression cues. Touch checks exercise 320 × 568, 390 × 844 and 844 × 390, plus desktop key navigation. Haptic calls are simulated. The portable check streams exactly one document over loopback and rejects any additional resource.
- `node tests/upgrade-pwa.mjs /path/to/2.5.0/dist` tests the same-origin update, a pending chest, an offline reward and a rollback with the exact original export.
- `npm run test:mobile` restarts Chromium with its origin server stopped, then checks offline media ranges, cache repair, Campaign and Sandbox independence, reward ordering, import/export and denied storage. Upgrade and cold-start passes used the first 2.6 package before the final audio recovery and event-slot changes.
- `npm run test:webgl` and `node tests/mobile-render.mjs` exercise the renderer switch, resolution, context restoration and orientation paths. SwiftShader is a software GPU.

The tests make no claim about physical phone loudness, vibration strength, sustained thermals or 60 FPS. On iOS especially, check media volume, switching back from the lock screen and installation over HTTPS.

### Final review results

314 Node checks passed, including the local server's four checks and regressions for late parries, crowded boss deaths and audio retry. The phone control and reward suites passed on the review build. All 36 sound pads produced audio in both the web and standalone checks. The standalone run served the one exported HTML document on loopback with all other requests blocked. Direct file navigation is blocked by this test browser.

In the 1,000-plus enemy audio stress case, the original short analyser window missed readings during long software frames. The final meter keeps about 340 ms of history at 48 kHz for that case and samples four seconds of active audio. All 15 readings were active before mute, all eight were silent during mute, and all 26 were active after unmuting. This is an audibility check only. It does not establish smooth gameplay at that count.

Both Canvas and WebGL 2 passed portrait and landscape edge coverage, HUD checks, Sandbox, photo, resume and manual override. Forced context loss preserved progress on Canvas, and restoration returned to WebGL. The 1920 × 1080 and 1280 × 720 photo downloads passed. Browser suites ran separately where contention caused timeouts. The updated analyser affects tests only.
