# 2.11 Moonwell Rod checks

## First guaranteed Rare

`node tests/evolution-balance.mjs` deals through level 5 for 1,000 evenly spaced seeds from 1 to 999999, choosing the first card on earlier hands. Every Rare appears in both positions. The third card remains a selectable Normal. Only one card is learned.

| Rare | First | Second |
| --- | ---: | ---: |
| Fork | 74 | 73 |
| Recall | 79 | 70 |
| Pierce | 76 | 77 |
| Blast | 74 | 71 |
| Chain | 80 | 82 |
| Ricochet | 72 | 73 |
| Homing | 86 | 70 |
| Frost | 73 | 78 |
| Ember | 77 | 86 |
| Toxin | 79 | 72 |
| Fragmentation | 75 | 78 |
| Orbit | 81 | 85 |
| Knockback | 74 | 85 |

Run `node tests/rare-opening.mjs 32` on the candidate. To compare, copy the same script and `tests/campaign-policy.mjs` into the tests folder of a separate 2.10.0 checkout. This controller evades near the center, dashes, uses the skill and favors defensive wave picks. It uses no pacts or rerolls. Broad picks use the left card and combo picks prefer interactions. All 32 seeds from 2100 to 2131 per policy reached and defeated the wave 3 boss. Ownership is measured on entry to wave 3. Times are mean simulation seconds among successes. Boss time starts after approach.

| Rules and policy | Recall | Pierce | Blast | Boss time | Level 10 time | Losses by level 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.10 broad | 3 | 3 | 3 | 26.54 | 163.01 | 0 |
| 2.11 broad | 3 | 3 | 3 | 26.54 | 162.84 | 1 |
| 2.10 combo | 3 | 3 | 3 | 31.67 | 166.54 | 0 |
| 2.11 combo | 4 | 7 | 5 | 27.62 | 162.06 | 0 |

The extra choice made the preferred combinations easier to find and shortened the combo controller's first boss fight by about four seconds. A single loss in 32 trials gives little evidence about player survival. Later waves and other controllers can favor different combinations.

## Fourth cast

The same `tests/evolution-balance.mjs` script replays a level 10 checkpoint at cast 19 using six seeds, seven builds, four scenes and seven versions of the fourth cast. The controls use the original star and the normal volley with no fourth-cast effect. All 1,176 primary releases succeeded, with one evolution event per evolved cast, one independent Gate and Comet per equipped release and at most 67 live shots. Foes have high health and stay still except for pulls and knockback. Each trial lasts five simulation seconds. There are no extra attacks from enemy movement, the director or side spells.

The table shows mean **extra damage** relative to the identical volley without a fourth-cast effect, rounded to whole points. The first numeric column measures immediate boss damage. The others include the next five seconds of burn, elemental reactions, Echo, Recall, body movement and terrain interactions.

| Fourth cast | Boss on release | Boss | Pack | Line | Stone gate |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original star | 33 | 33 | 377 | 29 | 145 |
| Starcaller | 41 | 41 | 179 | 38 | 112 |
| Stormweaver | 29 | 29 | 87 | 87 | 76 |
| Voidbinder | 28 | 28 | 133 | 26 | 201 |
| Pyromancer | 14 | 57 | 640 | 74 | 131 |
| Frostkeeper | 26 | 37 | 568 | 48 | 179 |

Starcaller front-loads damage against a boss, Stormweaver reaches a spaced line, and Voidbinder has its best result at a choke. The pack test deliberately rewards reaction chains and standing in fire. Pyromancer and Frostkeeper both amplify the volley there. An isolated Pyromancer pulse on a target standing in the field dealt 44 over five seconds with no Ember and 108 with Ember V. The original star dealt 29 in both cases. A moving or short-lived enemy can escape much of that burn. Use campaign runs to judge overall balance.

## Regression and device checks

- `node --test src/evolutions.test.js src/combatMix.test.js` exercises the decision sequence, invalid saves, damage, reactions, barriers, collision, Echo, Mythics, five-cast preview and warning priority. A frame with an evolved fourth cast, a boss lock and 400 death events keeps the boss cue above a single evolution lead. Mixer tests also cover draining pending feedback on pause, a 16-voice limit, four foreground reservations and stolen-voice fades.
- `npm run test:mix` rendered 311 sound cells with 19,790,420 decoded bytes. On the combined fixture, peaks were 0.578 Mobile, 0.477 Balanced and 0.462 Cinematic. Mono energy retention was 97.6%, 97.9% and 98.0%. These are offline measurements.
- Run `tests/progression.mjs`, `tests/reward-audio.mjs` and `tests/audio-controls.mjs` with Node and `PREVIEW` set to the local preview URL. These cover touch choices, reload, Sound test and suspension. See the [contact sheets](../art/legacy/evolutions/README.md) for the staged phone frames. Physical phone speaker intelligibility, vibration and sustained frame rate still need a device check.
