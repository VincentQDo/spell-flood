# Legacy of the Moonwell • 2.11 candidate

The [player guide](../../README.md) covers the new rules. The gameplay build under review is `2f82b0a` on [PR #119](https://git.bitsrate.com/vinceqdo/spell-flood/pulls/119). Production stays at 2.10.0 until release review. The numbers here describe scripted play on a desktop host. A sustained 60 FPS phone run remains an open target.

## Play it on a phone

1. Export a backup in Settings → Saves before changing versions. A saved 2.10 attempt still uses the old shrine, automatic star and reward sequence. Start fresh to try the paths. Your first rank in Fork and Velocity never depends on your profile.
2. Reach Sunpetal, lose enough health to see the one-heart rescue, then visit Cinder. Check Build and try switching your active blessing at the next hunt chest. Check the blessing picker in [portrait](blessings-small.png) and [landscape](blessings-short.png). After claiming a Mythic, reopen the same [route choice](route-small.png) in [landscape](route-short.png). The selected blessing stays locked for that chest. Pause on [the fourth-cast choice](rod-320.png), rotate to [landscape](rod-844.png), reopen and finish the same selection once.
3. Play the next three waves. Find cover against marked firing lanes, dodge sideways between chargers, or interrupt the poison caster. Try the [encounter studies](../../art/legacy/routes), [evolution frames](../../art/legacy/evolutions) and [six looks](../../art/legacy/looks) for visual comparisons. Check whether an incoming charge stays legible over the fourth cast, with the sound on and muted.
4. Compare [victory on a small screen](victory-small.png) and [landscape](victory-landscape.png). Continuing keeps the win. Inspect the [report](combat-320.png), [Grimoire](guide-320.png), [ten attempts](history-568.png), [collection](collection-390.png) and [looks](looks-320.png). Practice a previous build, then reload and check both real saves. Retry should bring back the seed, difficulty and pacts. Ranks, Mythics and blessings reset.
5. Watch the first two waves with one thumb, then the wave 9 boss and paired leaders past wave 15. Record input style and whether a hit followed a missed signal, an unavailable dash, a frame stall or a blocked escape. Try a speaker at low volume, headphones, vibration off, reduced motion, lock and unlock, a call interrupting the game, and a cold airplane-mode launch.

## Campaign balance

Node 24.22.3, 390 × 844 view, 60 fixed simulation steps per second. [Policy](../campaign-policy.mjs) and [driver](../legacy-balance.mjs) started at `fe8d475`. The later steer and tour variants turn off only Dash after travel. All runs keep the original seed. Each campaign uses defensive wave rewards, an available Starfall on a visible target, no rerolls, Adept and no pacts unless specified. The main controller takes Starcaller and the first route offered. It steers around enemies and dashes through danger. Travel uses terrain detours without Dash. Decisions take zero simulated time. Combat times exclude reading, pauses and menus.

**Matched 80 attempts.** The two blocks 2100–2139 and 2200–2239 reproduced the [2.10 archive](../hunt/campaign.jsonl.gz) at tag 8b77ae7. It had 42 victories. The candidate had 45. Among 34 seeds won by both, the median change in combat duration was −13.01 seconds. Neither version hit the 210-second wave timeout. Wave 9 still took 11 attempts in each sample. Wave 15 ended eight more in the candidate. Median effective damage on a candidate win was 392,952. Seed 2100 won. Seed 2101 died to the King's circle on wave 9.

Across these 80 candidate starts, the level 5 picks included 15 Pierce, 12 Blast, 10 Homing, nine Recall and eight Fork. This policy chose Corruption 106 times, Siege 89 and Stampede 82. The defensive Mythic order took Thunderpath 80 times, Second Light 70, Winter Halo 60 and Moon Gate 11. This is a biased build distribution. [Rare and fourth-cast trials](../evolutions.md) test alternatives independently.

### Shrine experiment

Seeds 2100–2131. Times are the median difference between the candidate and 2.10 on shared victories. HP is the candidate median after clearing wave 8 among those who cleared it. The center sample is a subset of the 80 attempts.

| Opening | 2.10 wins | 2.11 wins | Shared wins | Seconds | HP |
| --- | ---: | ---: | ---: | ---: | ---: |
| Center | 18 | 19 | 14 | −30.83 | 8 |
| Thornveil | 21 | 24 | 19 | +1.81 | 8 |
| Glimmerfen | 22 | 27 | 21 | −5.20 | 8 |
| Cinder | 25 | 24 | 21 | −18.02 | 7 |
| Sunpetal | 32 | 25 | 25 | −10.69 | 7 |
| All four and home | 32 | 30 | 30 | +20.58 | 8 |

**Decision.** Keep the instant boons and a single equipped blessing. On the old Sunpetal path, canceling regeneration after activation gave 18 wins, adding one rescue per act reached 20, and a rescue once per wave reached 24. The integrated version won 25. All four single starts are competitive in this sample. The full route runs Sunpetal → Cinder → Thornveil → Glimmerfen → Moonwell. It takes 42.28–43.30 seconds compared with about seven for one shrine. It won 30 of 32, with losses on 2124 and 2128.

A separate build reduced the repeating 980-radius pulse from 220 to 42 damage. It won 29 instead of 30 and 9 instead of 9 on the independent sample. Paired combat durations increased by 15.58 and 26.54 seconds. We rejected that change. Finishing the circuit is valuable, especially with active dodging. The trial gives little reason to trade away the payoff for a longer fight.

The independent set uses 12 seeds beginning at 8711 with a stride of 7919. No controller timed out.

| Input | 2.10 wins | 2.11 wins |
| --- | ---: | ---: |
| Fixed orbit without Dash | 0 | 0 |
| Steer without Dash | 1 | 1 |
| Full circuit then steer without Dash | 11 | 1 |
| Steer with Dash | 4 | 4 |
| Full circuit then steer with Dash | 12 | 9 |

Orbit died nine times on wave 2 and three on wave 3 in the candidate, including six wisp contacts. The steer and tour controllers both won seed 16630. On 8711 they fell to a wave 6 charge and wave 8 circle respectively. The loss of stacked regeneration hurts players relying on the tour without Dash. Test this on a phone before further changing early enemy speed or sustain. A fixed orbit ignores incoming fire, and neither steering script plans a detour around a warning. These inputs cannot estimate player win rates.

### Decisions from the same checkpoint

[Branch driver](../legacy-boundaries.mjs) on seeds 2100–2105. Both options at every reached path choice are restored from the same saved chest and followed to the next hunt. The campaign is also copied at level 10. Each copy chooses one evolution and plays through wave 15 or death. The reference player uses the same card policy. No trial timed out.

| Path | Three waves cleared | Median hits | Levels gained | Kills/min | First target, s | Cover, s | Boss, s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Siege | 14/15 | 4 | 8 | 224 | 0.75 | 21.17 | 37.73 |
| Stampede | 12/13 | 4 | 8 | 247 | 0.75 | 8.62 | 27.78 |
| Corruption | 15/16 | 3.5 | 8 | 236 | 0.81 | 13.60 | 37.41 |

Cover counts time with stone between Orin and at least one active archer. It is a proxy, even if another enemy has a clear shot. Boss time starts after approach. Exposures vary with the act offered. Siege and Stampede each lost once to a King circle. Corruption lost once to a burrower. Keep their distinct pressure and check odd-numbered pairs on more seeds before tuning by route.

| Fourth cast | Won | Median hits | Median seconds on wins | Median damage on wins |
| --- | ---: | ---: | ---: | ---: |
| Starcaller | 5/6 | 14.5 | 525.3 | 391444 |
| Stormweaver | 5/6 | 17 | 497.7 | 383600 |
| Voidbinder | 4/6 | 16.5 | 523.1 | 388291 |
| Pyromancer | 5/6 | 11.5 | 511.2 | 393091 |
| Frostkeeper | 5/6 | 11 | 503.0 | 384047 |

Time and damage start at the copied decision. Hits include any earlier hits in that same wave. Voidbinder had one fewer clear. It also benefits most from terrain in the separate choke test. Keep the five distinct strengths pending a larger sample.

**Difficulty checks.** All 16 pact sets ran on seed 2100. Six cleared, including every individual pact and Retinue with Drought. Several combinations failed on wave 1. Treat stacked pacts and Master as high risk and retest those starts with human input. Evading cleared Apprentice and Adept on that seed. The weak draft cleared Apprentice. A fixed orbit fell by wave 3 on all difficulties. Apprentice seeds 2100 and 2102 cleared through Endless 35. The pact and difficulty rows are spot checks.

### Reproduction

Run from the repository root with Node 24. `node tests/legacy/analyze.mjs` reads the committed gzip archives. Each attempt keeps its outcome, including failed branches. To inspect a specific seed, decompress the corresponding JSONL file. In split traces each wave row is wave, HP, hits, seconds, route. The compressed tests never enter the offline build.

```sh
node tests/legacy/analyze.mjs
node tests/legacy-balance.mjs center 2100 40
node tests/legacy-balance.mjs center 2200 40
for route in center thorn glimmer cinder sun circuit
do
  node tests/legacy-balance.mjs "$route" 2100 32
done
for route in center orbit steer tour circuit
do
  node tests/legacy-balance.mjs "$route" 8711 12 7919
done
node tests/legacy-boundaries.mjs split
node tests/legacy-boundaries.mjs pacts
node tests/rare-opening.mjs 32
node tests/evolution-balance.mjs
```

In a separate checkout of 2.10.0, first run `node tests/hunt-balance.mjs 2100 40` and `node tests/hunt-balance.mjs 2200 40` with the old driver. Next copy the two files `tests/legacy-balance.mjs` and `tests/campaign-policy.mjs` from this branch and run the same opening commands. Run `pulse`, `act` and `wave` in place of `sun` on 2.10 only. For the rejected prototype only, in a throwaway copy of the candidate change the power in the final damage call of `tickSites` to `run.rules === 211 && r === 980 ? 42 : 220` and repeat both circuit samples. The shipped game contains no test switches.

## Performance and phone layout

Headless Chromium 156.0.8078.79 on the same Linux desktop host, phone emulation at 390 × 844 and DPR 2, Canvas and fixed 0.75× zoom. These short samples do not measure mobile hardware or thermal throttling. The goal is 59 FPS or better with a 95th percentile frame interval of at most 18.5 ms. At least 95% of frames also need both the timing and visibility targets. No dense sample passed every threshold.

**Dense Sandbox.** Five seconds after warmup with the heavy Rod, three Mythics and, on the candidate, all six looks. The game drives effects and camera. The fixture replaces reinforcements and boosts enemy health for sustained collisions. There is no HUD, save traffic or audio here. Counts below are rounded means in view. Cells give FPS and the 95th percentile interval in milliseconds. Each file includes the actual counts, render dimensions, missiles, launches, simulation and frame time distribution, long frames and misses. The Sandbox comparison was captured before moving its existing event limit to the shared combat code.

| Fixture | ≈97 visible | ≈196 visible | ≈491 visible |
| --- | ---: | ---: | ---: |
| [2.10](fps-210.json) | 57.84 / 22.7 | 48.43 / 36.5 | 44.05 / 38.9 |
| [Starcaller](fps-starcaller.json) | 57.53 / 20.8 | 54.55 / 25.2 | 41.66 / 41.0 |
| [Stormweaver](fps-stormweaver.json) | 59.42 / 19.9 | 55.80 / 22.9 | 45.60 / 37.1 |
| [Voidbinder](fps-voidbinder.json) | 59.63 / 19.9 | 57.88 / 21.7 | 41.89 / 41.6 |
| [Pyromancer](fps-pyromancer.json) | 58.53 / 21.6 | 51.51 / 26.1 | 33.03 / 59.9 |
| [Frostkeeper](fps-frostkeeper.json) | 57.25 / 23.7 | 55.07 / 25.0 | 38.86 / 44.5 |

**Endless.** Wave 40 seed 777, Stormweaver, six looks, three Mythics, simultaneous King and Knight, and a Summoner with Blight. Staged health, cooldowns and placement keep them visible. A pile of overlapping blasts overwhelmed the renderer with individual contact events. The candidate uses Sandbox's existing per-step limits in Campaign. Priority impacts can displace a lower-priority contact. Damage, discovery counts, rewards, incoming warnings and boss deaths are independent of the cap. The regression in [campaign.test.js](../../src/campaign.test.js) checks 500 hits, a parry, 50 defeated enemies and a boss reward in the same burst. The synthetic 500-enemy case still stalls on repeated area damage and chain searches. Neither a smaller initial spatial search nor caching the current damage bucket gave a consistent improvement. Both experiments were discarded.

| Average visible | [Before](fps-endless-before.json) FPS / p95 ms | [After](fps-endless.json) FPS / p95 ms | After simulation p95 ms | Warning / active pool frames |
| --- | ---: | ---: | ---: | ---: |
| 98 | 55.25 / 28.1 | 56.63 / 25.0 | 4.5 | 24 / 112 |
| 196 | 37.68 / 110.7 | 53.97 / 29.1 | 9.5 | 19 / 110 |
| 490 | 3.88 / 1645.3 | 15.89 / 242.6 | 218.3 | 10 / 57 |

**[Live Sandbox](live.json).** Production bundle, HUD, audio, WASD, abilities and active director. Phantom Tide with Stormweaver, seven seconds each. At population settings 100, 200 and 500 the averages in view were 37.76, 78.15 and 182.33. The highest setting peaked at 256 visible and averaged 139 friendly projectiles, 59.00 FPS and a 19.4 ms p95. Two storage writes occurred in each sample. Individual storage cost was not isolated. The tight frame budget and visibility gates still need hardware verification.

```sh
env PHONE=1 PRESET=heavy SECONDS=5 TRACE=/tmp/old.json node tests/moonwell-performance.mjs /path/to/2.10
env PHONE=1 PRESET=heavy SECONDS=5 EVOLUTION=stormweaver TRACE=/tmp/dense.json node tests/moonwell-performance.mjs
env ENDLESS=1 PHONE=1 SECONDS=5 TRACE=/tmp/endless.json node tests/moonwell-performance.mjs
env PREVIEW=http://127.0.0.1:5091/ SAMPLE_SECONDS=7 PRESET=8 EVOLUTION=stormweaver TRACE=/tmp/live.json node tests/steel-crowd.mjs
```

Repeat with each evolution ID from the table, in lowercase. For the before comparison copy the same motion fixture into the 7f3e864 source tree. Before release, run three warmed 60-second samples per count on a named phone, followed by a longer session. Record renderer, device, browser, thermal behavior, app switching, sound and haptics. Do not infer hardware WebGL FPS from software context recovery.

**Touch.** The journal test rotates through 320 × 568, 390 × 844, 568 × 320, 844 × 390, 768 × 1024 and 1280 × 720. Its panel and action-height checks passed. The route, reward and blessing buttons reached 44 px. The tightly packed Build inspector can still shrink loot targets to about 34 px at 568 × 320 with a full grid. Test that case, large text, browser bars and the phone's actual safe area before sign-off. Phone speaker separation, vibration, human recognition of simultaneous attack cues and the remaining manual combinations from #114 and #116 are open.

## Release rehearsal

`npm ci` in a clean checkout, then `npm run ci`. The candidate passed 458 tests and verified 227 static files, revision `69de0f4c96db58c8427b`. [Save formats, upgrade and rollback](../../docs/save-migration.md) cover checkpoint version 7, backup versions 1–4 and profile schema 1. Export before upgrading. The existing hosted 2.10.0 revision is `af7099d5b1b34aeb2b7a` at a903b2c. The deployed tree is identical to 4f8c8fc.

Use two terminals. Keep the preview local and run the destructive fixture setup only in isolated test profiles.

```sh
node scripts/portable.mjs
node scripts/package-local.mjs
(cd release && zip -qr ../Spell-Flood-Local.zip Spell-Flood-Local)
npm run preview -- --host 127.0.0.1 --port 5091
```

```sh
export PREVIEW=http://127.0.0.1:5091/
node tests/upgrade-2.10.mjs /path/to/production-2.10/dist dist
node tests/upgrade-pwa.mjs /path/to/2.7/dist dist
npm run test:mobile
npm run test:journal
npm run test:treasures
node tests/hunt-mobile.mjs
npm run test:progression
npm run test:pursuit
npm run test:webgl
npm run test:audio
npm run test:mix
npm run test:campaign
```

These checks passed on the branch. After the last chest styling change, the unit and deployment suite, reward UI and offline upgrade checks were repeated. The audio tests included the portable file. The mobile tests included offline play, both slots, the old chest, interrupted cache repair, denied storage and downloadable backups. A separate two-document regression stops the stale copy and reloads the newer progress. Both isolated upgrades tested rollback. WebGL 2 recovery and Canvas switching used SwiftShader. The production service worker was left untouched. Follow [hosting and rollback](../../HOSTING.md) after release approval, compare the hosted bytes to the release, and repeat the cold offline install on the intended phone. A server rollback cannot downgrade the saves on a user's device. Keep the pre-update export.
