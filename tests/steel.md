# Steel & Sorcery verification

[2.7 roadmap and acceptance criteria](https://git.bitsrate.com/vinceqdo/spell-flood/issues/69) · [Hero poses](../art/steel/heroes/README.md) · [Weapon effects](../art/steel/effects/README.md)

## What to try in one minute

1. Open Heroes & gear. Choose Valka. Switch between Dawn Maul, Citadel and Sun Glaive. The held item changes immediately. Equip Sun Glaive, start Campaign and move away from the nearest approaching pack. The glaive should swing back toward it while you keep moving.
2. Open Sandbox → Presets → Raik → Armory → Storm Tonfa → Load Live Wire build. Keep moving and punch, then dash alongside the next group. Look for gold above Build during the brief dash bonus and cyan marks as moving strikes build speed.
3. Choose Boomerang. Inspect Build → Test strike. Watch the fan, the three contact lanes and the return. Tap Back and compare the same build with Sky Needle. At All 43 max check that turning through a pack still allows you to see enemy arrows.
4. Pick a ranged hero. The editor should list 34 effects. The actual core and wake should distinguish the three equipped weapons even after adding several elements. Continue Campaign to confirm your earlier choice stayed intact.

## Automated combat

The full suite ran **349 tests with zero failures**. The six melee weapons cover 43 individual modifiers and 903 unordered pairs each. That is 5,676 cases across the six, plus separate max-rank and focused interaction tests. Pair coverage exercises casting, finite state and draining queued hits. Assertions on individual mechanics cover overlapping lanes, bosses, directional hits, old saves, weapon identity, chained effects, contact guards, dash counters and strength limits. It does not exhaust the combinations of three or more ranks.

The nine-wave driver uses seeded Normal campaigns with a common pick policy at 60 simulation steps per second. The orbit and idle trials use seed 45. Orbit moves and uses skills without a dash. Idle does neither. Evade uses seed 5923, reacts to threats and uses skills. For Valka the skill waits for a target within 260 units. These are scripted runs. Differences between seeds, steering policies and random drops prevent interpreting them as human win rates.

| Weapon | Idle death wave | Orbit death wave | Evade result | Evade hits | Evade seconds |
| --- | ---: | ---: | --- | ---: | ---: |
| Moonwell Rod | 1 | 7 | Clear | 8 | 299 |
| Dawn Maul | 3 | 9 | Clear | 7 | 304 |
| Citadel | 3 | 9 | Clear | 3 | 326 |
| Sun Glaive | 3 | 9 | Clear | 3 | 297 |
| Storm Tonfa | 3 | 8 | Clear | 2 | 294 |
| Thunder Drum | 3 | 8 | Clear | 3 | 290 |
| Sky Needle | 3 | 7 | Clear | 3 | 293 |

A separate seed 777 run with the original arsenal skill timing cleared with these seven weapons, picked 133 cards and performed 814 checkpoint round trips. Evasion still matters. Keep an eye on Tonfa pressure, Needle boss damage and how forgiving the shield is for a first-time player before changing global enemy tuning.

## Browser and device coverage

Touch input in Chromium exercised 320 × 568, 390 × 844, 844 × 390 and 1280 × 720 layouts. The gear and max-rank tests checked visible buttons at their actual centers. They covered roster selection, switching weapons, Cancel, Continue after reload, equipment persistence, all three editor tabs, 43 ranked slots, all six melee previews, one ranged preview and the independence of the two saves. The [art boards](../art/steel/) include staged comparisons for review. The screenshots in the interface gallery come from the game. Canvas and software WebGL both passed the Auto renderer, rotation, safe-area, Sandbox, photo, resume and manual override checks. The final portable HTML loaded as a single intercepted document with the network disabled. Its offline run verified simultaneous drag and dash, saved melee strikes, 43 ranks and the strike preview. This browser blocks direct file URLs, so opening a local HTML file from a phone file manager remains unverified.

The native pixel rig was checked over 31,600 pose samples including both Tonfa hands. A 12,000-draw WebGL swap run reached 144 frames, 1,146,648 bytes of pixel data, four page rotations, zero new texture allocations after initialization and zero GL errors. The effect generator validated nonempty output in 45 WebGL comparisons. Review sheets are outside the production cache.

The production build has 287 precached files. The distribution went from roughly 41.5 MB to 31.4 MB on disk. The service-worker test loaded 2.6, updated on the same origin, paid a pending boss chest offline, reached wave four and restored the original export under 2.6. New 2.7 techniques require the newer reader. The Sandbox checkpoint is deliberately compact. The crowd and temporary attacks are rebuilt on resume.

## Performance remains open

The following are single eight-second samples in headless Chromium with a 390 × 844 touch viewport, device scale factor 2, Auto selecting software Canvas at 489 × 1059, 38% zoom, HUD, sound, input and local saves. The driver moves, dashes, uses Nova and triggers a skill. The HUD supplies the sampled in-view and projectile counts. Kills, reinforcements and camera movement change those counts. The renderer can draw multiple frames between HUD updates.

| Version and build | Crowd setting | Mean visible | Peak visible | Mean projectiles | Mean FPS | p95 frame time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.7 Raik, all 43 max | 100 | 89.1 | 129 | 113.3 | 24.7 | 98.7 ms |
| 2.7 Raik, all 43 max | 200 | 165.5 | 259 | 123.9 | 28.9 | 77.3 ms |
| 2.7 Raik, all 43 max | 500 | 443.6 | 648 | 122.3 | 26.0 | 66.5 ms |
| 2.6 Orin, Phantom Tide | 200 | 214.6 | 252 | 158.4 | 20.4 | 107.1 ms |
| 2.7 Orin, Phantom Tide | 200 | 211.4 | 249 | 159.6 | 19.7 | 91.9 ms |

The shared host did **not** sustain 60 FPS. The two Orin samples are close enough that a single run cannot establish an improvement or a regression. The browser recorded two Sandbox writes in each sample, with at most 2,046 characters in the 2.7 all-ranks runs. A real mobile GPU, speakers, haptic motor and thermal limits remain untested. Keep [#68](https://git.bitsrate.com/vinceqdo/spell-flood/issues/68) open. Test 60 seconds on each physical phone at 100 and 200 visible enemies, then stress 500 separately. Record the actual visible count, mean, p95, thermal state, steering and warning readability.

## Repeat locally

```sh
node --test --test-concurrency=3 src/*.test.js tests/local.test.mjs
node tests/steel-balance.mjs
node tests/arsenal.mjs --base maul bulwark glaive tonfa drum needle astrolabe
HERO_SWEEP=1 node --test src/heroRig.test.js
node art/steel/heroes/render.mjs --stress
node scripts/steel-effects.mjs
npm run build
node scripts/portable.mjs
node scripts/package-local.mjs
node tests/upgrade-pwa.mjs /path/to/2.6.0/dist
node tests/steel-offline.mjs
node release/Spell-Flood-Local/server.mjs --local --port 4932
```

In a second terminal with Chromium installed, set `CHROMIUM` if its path differs from `/usr/bin/chromium`. Use an isolated browser and leave the machine idle for the timing runs.

```sh
export PREVIEW=http://127.0.0.1:4932/
node tests/armory.mjs
node tests/steel-mobile.mjs
node tests/mobile-render.mjs
node tests/steel-crowd.mjs
HERO=hero PRESET=8 SAMPLES=200 node tests/steel-crowd.mjs
```
