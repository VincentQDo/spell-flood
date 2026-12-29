# Spell Fusion release checks

The comparison starts from [2.2.1](https://git.bitsrate.com/vinceqdo/spell-flood/src/tag/v2.2.1). The new build is [25d2fbe](https://git.bitsrate.com/vinceqdo/spell-flood/commit/25d2fbedef812eedef811b73216c60f9ea016f3f). Later test and report changes are tracked in [PR 21](https://git.bitsrate.com/vinceqdo/spell-flood/pulls/21). All outcomes here are scripted. They do not estimate human win rates.

## Campaign

Use Node 24. Run the scripts from the repository root. The old checkout runs the first command without `TRACE`. See the [previous report](arsenal.md) for the old policy and limits.

```sh
export SEEDS=777,45,5923,1255,9871,259,619,991,17,41 STYLES=orbit,evade DRAFT=rarity
TRACE=/tmp/defense.json npm run test:pressure
REWARDS=offense TRACE=/tmp/offense.json npm run test:pressure
STYLES=idle npm run test:pressure
ZOOM=38 npm run test:pressure
ZOOM=100 npm run test:pressure
ZOOM=38,100 npm run test:pressure
FRAME=390x844 npm run test:pressure
STYLES=evade WAVES=12 npm run test:pressure
npm run test:campaign
npm run test:arsenal -- --base
npm run test:arsenal
for seed in 777 45 5923; do node tests/arsenal.mjs --hard --base --seed "$seed"; done
```

Orin, untempered Moonwell Rod, Adept, automatic skill, no pacts, no rerolls. The 60 Hz controller takes the first Rare or Unique offered, then follows [combo preferences](campaign-policy.mjs). Orbit circles without dashing. Evade also steers away from bodies and reacts to incoming attacks. Idle stands still. Offscreen reinforcements are ineligible for early skill use. A comma-separated zoom alternates every two seconds. `TRACE` writes a local per-seed record with selected cards, reward offers, hits, healing, boss time, cleanup, first near-contact, visible population and outcomes.

| Run | Orbit clears | Evade clears | Evade hits per run | Ash King seconds on wins |
| --- | ---: | ---: | ---: | ---: |
| 2.2.1, 75% | 2/10 | 10/10 | 5.0 | 19.38 |
| 2.3, 75%, recovery first | 0/10 | 10/10 | 6.1 | 29.60 |
| 2.3, 75%, damage first | 0/10 | 7/10 | 4.6 | 18.28 |
| 2.3, 38% | 0/10 | 10/10 | 5.6 | 29.90 |
| 2.3, 100% | 0/10 | 10/10 | 5.9 | 29.19 |
| 2.3, alternating 38% and 100% | 0/10 | 10/10 | 6.4 | 29.30 |
| 2.3, portrait 390 × 844 | 1/10 | 9/10 | 4.9 | 28.45 |

The defensive policy picks healing, then shielding, then cast rate. It prioritizes Phoenix Feather among Relics. The offensive policy spends hearts before taking Thunder or Hourglass and prefers Blood Crown or Cursed Grimoire. See the helper for exact tie breaks. The policies exercise different risks. They cannot establish a causal effect for one card. The A/B rows measure complete builds. Intermediate results below help explain changes during development.

- With recovery first, evasive clears ended at level 20 with 3.2 Rare and 2.5 Unique selections on average. The old mean of 6.3 Rare picks included three chest opportunities. Keep guaranteed level milestones and avoid replacing those chests with extra draft power.
- The same ten runs took Shield on 32 of 32 offers, Chalice on 13 of 13 and Feather on 8 of 8. Healing from treasures restored 18 hearts in total. Damage-first runs took Blood 16/16, Thunder 15/15 and Crown 8/8. They finished the last fight faster, but seed 1255 fell in wave five and 777 and 41 in wave nine. The defensive bot spent 20.11 seconds on average past the last wave timer. Watch long defensive fights in player feedback before buffing all builds.
- All ten idle runs lost before clearing wave three. Active steering remained valuable after a Unique. The defensive Continue path cleared wave 10 in all ten runs, then lost two attempts in wave 11. Eight completed wave 12.
- The near-contact clock measures whether a living enemy or hostile shot comes within 48 units of contact. The first such moment per wave had a median between 6.3 and 7.3 seconds for evasive play across the four desktop views. Zooming out did not improve the clear rate over default. The portrait cohort lost one more run.
- In a development run before bounding distant lead prediction and delaying auto skills through arrival, the same desktop recovery policy cleared 10/10 with 27.43 seconds against the King. A retreating target beyond range could draw a volley in the wrong direction. The [entry regressions](../src/arrivals.test.js) check that bolts still travel forward during catch-up.

## Compatibility and controls

`npm test` includes seven [synthetic checkpoints](legacy-saves.json) generated from 2.2.1. Recreate them with `node tests/legacy-fixtures.mjs /path/to/2.2.1`. They cover a returning bolt, rerolled milestone, paid clear, chest with XP behind it, victory, Endless and Sandbox. Interruption between mastery and record writes is tested separately. The legacy chest leaves the subsequent XP choice intact. Old waves retain old rewards until a fresh wave starts.

`npm run test:treasures` covers the actual UI. At wave two, inspect Fork, replay the spell, pause and reload. The same cards must remain, and one press of 2 must enter wave three ready. Also check wave-three Relics, both wave-nine exits and the offline legacy path. Viewports are 320 × 568, 390 × 844, 844 × 390 and 1280 × 720. At the smallest size, a first pass shrank the Grimoire controls to 36 px. The revised catalog keeps a fixed header above a scrollable list. Test relic and treasure buttons for at least 44 CSS pixels.

`npm run test:mobile` installs the production build at a nested URL, repairs an evicted asset, shuts down the origin and restarts Chromium offline in the same profile. It checks the 67-file cache, audio range requests, simultaneous movement and dash, backup and restore, blocked storage, both playable saves, a one-heart Blood payment and the migrated boss payout. Account storage and service workers remain local. Keep a pre-update export for rollback. A 2.2.1 build cannot be relied on to interpret 2.3 reward data.

The [upgrade and rollback test](upgrade-pwa.mjs) served both production builds in turn on the same local origin. A first test reopened the old version by closing the tab before the browser finished installing the new worker. Wait for **Update ready**, close every game tab and installed copy, then reopen and check the version. Chromium reached 2.3.0 with a 2.2.1 boss chest open, claimed the chest and its queued XP offline and entered wave four. Switching the site back to 2.2.1 and importing the original export restored the checkpoint exactly. The browser retained a single cache after each switch.

## Rendering and density

[Art contact sheet](../docs/spell-fusions.png) · [Encounter notes](../docs/encounters.md)

The renderer test exercised 100 distinct builds and revisited the evicted first one. There were 101 compositions, 101 atlas uploads, five evictions and zero failures. The cache held 1,572,864 bytes of source pixels. A repeated 128-head draw used one instanced draw and zero new uploads. Cold timing varies considerably on the software renderer.

```sh
for seed in 777 45 5923; do SEED=$seed node tests/legion-sim.mjs; done
node tests/legion-sim.mjs /path/to/2.2.1
npm run package:local
node scripts/portable.mjs
npm run test:local
npm run test:browser
npm run test:mobile
node tests/upgrade-pwa.mjs /path/to/2.2.1/dist
# Start node server.mjs --local in a separate terminal for these suites
npm run test:treasures
npm run test:armory
npm run test:progression
node tests/movement.mjs
node tests/mobile-render.mjs
npm run test:webgl
HEADED=1 npm run test:legion
```

The fixed-step run uses Cataclysm, all 34 modifiers maxed, Nova, skill, dash, a moving player, 38% zoom, 72 warm-up ticks and 360 measured simulation ticks. Count living enemy centers inside the actual camera, including dips immediately after bursts.

| Version and seed | Minimum | Average | Peak | Ticks with at least 2,000 | Longest dip |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.2.1 · 777 | 2,186 | 2,664 | 2,919 | 100% | 0 s |
| 2.3 · 777 | 1,782 | 2,698 | 3,355 | 98.61% | 0.067 s |
| 2.3 · 45 | 1,890 | 2,742 | 3,357 | 99.17% | 0.050 s |
| 2.3 · 5923 | 1,887 | 2,737 | 3,341 | 99.44% | 0.033 s |

The first offscreen implementation spent only 49.7% of the sample at 2K. The final approach shortens hidden travel for Legion reinforcements while retaining the 3,400 ceiling and half-second entry grace. The new simulation briefly dips below the old density after heavy bursts.

**Hardware verification remains open.** This Linux environment exposes no GPU device. SwiftShader runs WebGL in software. The 2.2.1 baseline sampled only one or two frame intervals per run, too few for a meaningful p95 comparison. The final browser test used a 1920 × 1080 viewport and buffer with a 1.2 second warm-up. SwiftShader produced just two measured intervals in the six-second test, 0.3 fps and 0.3 seconds of game time. The measured 5,218 ms p95 and p99 are unsuitable for comparison with so few frames. Both samples exceeded 33 ms. The minimum was 2,196 visible and the mean was 2,294. The joint 2K and 60 fps target was missed on software. A simulation tick measures gameplay state independently of browser frame rate. Run three matched trials on desktop hardware at 1920 × 1080 and check sustained Auto mode for a full campaign on physical phones. Record frame times, density, GPU, browser, device and thermal changes.

## Release evidence

| Item | Evidence |
| --- | --- |
| Test output | [Build log and campaign results](../docs/spell-fusion/build.txt) |
| Weapon identity | [Six simulated casts, 2.2.1 and 2.3 side by side](../docs/spell-fusion/fusion-before-after.mp4) using the same combat trace in both drawing paths |
| Treasure | [Portrait](../docs/spell-fusion/wave-2.png) and [offline](../docs/spell-fusion/offline-treasure.png) |
| Boss reward | [Landscape](../docs/spell-fusion/boss-landscape.png) |
| My Build | [Shield inspection](../docs/spell-fusion/build-claimed.png) and [max-rank spell test](../docs/spell-fusion/test-spell.png) |
| Small-screen Grimoire | [320 × 568 Relic list](../docs/spell-fusion/relic-book.png) with a fixed header and a scrollable list |

A clean lockfile install passed 243 game tests and four server tests. Mobile browser automation verified both screen orientations, renderer changes and the save flows above. The controlled 60-frame movement run recorded zero stalled frames. Simulated WebGL context loss recovered via Canvas and switched back to WebGL. The browser checks also downloaded 1920 × 1080 and 1280 × 720 photos. The standalone file completed an entire wave with external assets blocked.

At seed 777, all 15 weapons cleared Adept without pacts, with 285 card selections and 1,652 checkpoint reloads. With all four pacts, eight cleared, with 370 selections and 1,677 reloads. The early combined build before the final distant-aim and automatic skill fixes cleared five with all pacts. The changes keep automatic hero skills from being wasted on packs outside the camera. No blanket damage, XP or rarity adjustments were needed. For comparison, 2.2.1 cleared 12/15 and 3/15 respectively. The complete matrix matters because the same seed can be unusually good for every weapon.

### Difficulty across all heroes

The separate campaign suite uses each hero’s starter weapon and the combo-first policy on 777, 45 and 5923. It has no pacts, rerolls or gear boosts. Every loss here occurred during combat.

| Mode | 2.2.1 clears | 2.3.0 clears |
| --- | ---: | ---: |
| Apprentice | 15/15 | 15/15 |
| Adept | 13/15 | 12/15 |
| Master | 2/15 | 0/15 |

All three Adept losses were against the final wave on seed 45. On Master the five starters reached waves 6–9. Expanding Master to all 15 weapons produced two wins on 777, none on 45 and three on 5923. Bulwark cleared twice. Briartrap, Bell and Needle each cleared once. These are weapon IDs from the arsenal runner. A single fixed controller can miss strong combinations or badly misplay the last encounter. Keep Master as the high-pressure choice for now. Investigate starter performance and seed 45 first if experienced players also get stuck.

The release comparison combined the reward and entry changes. No isolated camera-only or old-chest-plus-treasure builds were retained. Physical hand-play, long-session heat, cellular interruptions and a hardware 60 fps measurement need a device. The reported controls and gameplay checks used Playwright, direct simulation, and visual inspection of the generated captures.

### Packaging and rollback

Run `npm ci` with Node 24, then the build and verification commands above. The web archive contains the contents of `dist`. Serve it at the same origin to retain local saves. The local ZIP includes a separate server with no runtime dependencies beyond Node. Extract it first, then run `node server.mjs` or `node server.mjs --lan --port 4000`. Plain HTTP on a phone over LAN supports online play. Installable offline mode needs HTTPS or localhost. The portable HTML embeds assets directly. Browser storage can be different when opened as a file.

Before updating, export a 2.2.1 backup from Settings → Saves. To roll back, restore the earlier static build on the original origin, close open game tabs and reopen online to refresh the service worker. Restore the old backup in a separate test profile first. Keep the new backup separately. Never clear the player's storage as an update step.
