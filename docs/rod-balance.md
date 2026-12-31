# Orin’s Moonwell Rod · 2.10

The coverage and damage probes below preserve the original 2.8 measurements. The [reward trace](#one-runs-reward-trace) uses the 2.10 campaign.

## Reading the new ranks

- **Amplify** keeps the save key `magnify`. Rank V adds 75% to bolt width and 25% to explosion radius. A wider bolt can clip more enemies with Pierce. The radius bonus applies to Blast, Singularity, Chain Reaction and Corpse Detonation. It adds no explosion by itself.
- **Velocity** adds 15% speed and 5% range per rank. Orin begins with one rank. Three ranks split across Velocity, Pierce and Recall add a second gate to Backdraft when it unlocks at level 3. Three combined ranks across Power, Ember and Blast give Comet Well a wider area and up to eight targets from level 7.
- **Ricochet** spends one bounce per wall reflection or nearby redirect. A wall gives a full-power bank shot. On impact or at the end of the bolt's range, a fresh nearby target can receive a 65% power redirect. Pierce defers those redirects until full range. The reduction does not compound, and wall reflections and Recall restore full power.
- **Precision** joins new offers at 15% critical chance. Critical Strike III or Critical Strike II plus Celestial Rain both qualify. Each rank adds 0.25× to the base 2× critical multiplier. Existing ranks remain active. Upgraded saves can claim their original pending hand even at 5% crit.
- **Absolute Zero** adds 20 percentage points to Frost’s 12 per rank, reaching 80% at Frost V. Frozen enemies shatter on death. **Event Horizon** releases Fragmentation’s shards when the orbit ends.

## What a rank buys

The rod releases three bolts at the start. Fork I supplies the two side bolts. Fork II through V each add one more. An odd-sized fan has matching sides. An even-sized one alternates the extra bolt with each accepted primary release. Echo repeats the release it came from, even when the next shot has already left the rod. A blocked attack spends no rod beat.

All lanes are spaced by 0.24 radians (13.75°). The diagram shows a foe straight ahead of Orin with the same spacing across ranks. Each column is one direction. The middle column stays on the predicted intercept.

```text
                                  target
                                    ↓
                        −3  −2  −1  0  +1  +2  +3
Fork I    · 3 bolts              ◇  ◆   ◇
Fork II   · 4 bolts A        ◇   ◇  ◆   ◇
                    B            ◇  ◆   ◇   ◇
Fork III  · 5 bolts          ◇   ◇  ◆   ◇   ◇
Fork IV   · 6 bolts A    ◇   ◇   ◇  ◆   ◇   ◇
                    B        ◇   ◇  ◆   ◇   ◇   ◇
Fork V    · 7 bolts      ◇   ◇   ◇  ◆   ◇   ◇   ◇
```

A direct bolt can carry every learned interaction. With Blast and Recall a bolt detonates on impact, turns toward Orin, and can hit and detonate again. It must leave the first victim before hitting that same foe a second time. Pierce lets it explode once on each eligible enemy per leg. Ricochet spends wall bounces before Recall. All of this also applies to reflected fans. Radial Starfall pulses share the same impact path and merge adjacent rays under load. Mirror and Echo bring a maximized seven-bolt fan to 28 bolts over two releases.

## Measurements

The isolated 60-second probes use seed 54 with Orin at level 1, Velocity I, and no active skill, side spells, enemies attacking, site bonuses, pacts, or awakening. Every body has enough health to survive. Total damage counts actual HP removed before the last tick. Bolts still in flight at the cutoff do not count. This setup isolates projectile effects. Campaign survival and boss phases require separate tests.

### Direct damage by target

Each cell is total damage over 3,600 ticks at 60 Hz. The first column uses the starter. The other columns each add exactly one rank to that starter.

| Target | Version | Starter | Fork II | Haste I | Power I |
| --- | --- | ---: | ---: | ---: | ---: |
| One brute at 450 | 2.7 | 1,200 | 0 | 1,300 | 1,380 |
| | 2.8 | 1,200 | 1,200 | 1,340 | 1,320 |
| Ash King at 450 | 2.7 | 1,200 | 2,400 | 1,300 | 1,380 |
| | 2.8 | 1,200 | 1,200 | 1,340 | 1,320 |
| Ash King at 750 | 2.7 | 1,200 | 0 | 1,300 | 1,380 |
| | 2.8 | 1,200 | 1,200 | 1,340 | 1,320 |
| Ash King at 125 | 2.7 | 3,600 | 4,800 | 3,960 | 4,140 |
| | 2.8 | 3,600 | 3,600 | 4,020 | 3,960 |
| 23 brutes at 450, 50 apart | 2.7 | 3,600 | 4,800 | 3,900 | 4,140 |
| | 2.8 | 3,600 | 4,800 | 4,020 | 3,960 |

At 450 units the original four-shot fan could miss the brute entirely while hitting the King twice. Now both enemies take a single direct hit per release. At close range three bolts can still overlap, rewarding the risk of moving in. The wall takes three hits per release at Fork I and four at Fork II. Damage rises by 33% for that first upgrade and by 17% from Fork IV to V. Haste adds 12 percentage points to cast rate per rank. The simulation carries fractional frame time into the next release. Haste I delivers 67 shots in this minute. Power I improves damage by 12% before rounding, so a 20-power bolt deals 22.

### Recall, Pierce and Blast together

The moving King crosses the aim line 450 units away with a 210-unit sinusoidal offset and top transverse speed of 210 units per second. The staggered pack has three rows of nine brutes at distances 300, 445 and 590. Each middle-row foe sits between two front-row foes.

| 2.8 scenario | Starting Fork | Base | Next Fork rank | Haste I | Power I |
| --- | --- | ---: | ---: | ---: | ---: |
| Wall | I | 21,664 | 36,748 | 24,226 | 23,684 |
| Wall | IV | 66,336 | 80,840 | 64,954 | 72,476 |
| Moving King | I | 2,604 | 2,778 | 2,816 | 2,898 |
| Moving King | IV | 3,460 | 3,750 | 3,584 | 3,844 |
| Staggered pack | I | 25,876 | 42,552 | 30,242 | 28,600 |
| Staggered pack | IV | 71,142 | 83,056 | 77,836 | 78,952 |

Fork’s coverage makes it especially valuable against packs with multiple overlapping blasts. A single moving foe benefits more consistently from Power. This supports the Rare price for Fork while keeping Power and Haste available as Normal choices.

One edge case merits tracking. At exactly 450 units, Haste I loses 2.1% total damage in the Fork IV wall scenario despite increasing direct hits from 1,062 to 1,188. Outgoing and returning blasts can overlap the existing 150 ms per-target splash reduction window. Sweeping that wall from 250 to 750 in steps of 50 produced a gain at 10 of 11 distances, and +11.0% overall. The protection still limits multiple blasts inside tightly packed crowds. Retain it for this pass.

## One run’s reward trace

The 2.10 test in `src/rewards.test.js` starts at seed 42 with Fork I and Velocity I. It sets the kill and boss counters directly, skips XP and Sigils, always picks the first card, then saves and reloads. This isolates the wave cards from combat and level-up choices.

| Wave | Offered cards | Claimed rank |
| ---: | --- | --- |
| 1 | Haste · Quickstep · Amplify | Haste I |
| 2 | Critical Strike · Quickstep · Power | Critical Strike I |
| 3 | Moon Gate · Second Light · Crown of Embers | Moon Gate I |
| 4 | Haste · Quickstep · Velocity | Haste II |
| 5 | Power · Vitality · Haste | Power I |
| 6 | Twin Comet · Second Light · Winter Halo | Twin Comet I |
| 7 | Critical Strike · Quickstep · Haste | Critical Strike II |
| 8 | Critical Strike · Agility · Power | Critical Strike III |
| 9 | Second Light · Winter Halo · Crown of Embers | Second Light I |
| 10 | Haste · Agility · Precision | Haste III |
| 11 | Precision · Vitality · Power | Precision I |
| 12 | Moon Gate · Twin Comet · Second Light | Moon Gate II |
| 13 | Power · Agility · Velocity | Power II |
| 14 | Power · Quickstep · Critical Strike | Power III |
| 15 | Moon Gate · Twin Comet · Second Light | Moon Gate III |
| 16 | Precision · Agility · Quickstep | Precision II |
| 17 | Haste · Quickstep · Critical Strike | Haste IV |
| 18 | Moon Gate · Twin Comet · Second Light | Moon Gate IV |

At victory on wave 15, this build casts 1.36 times per second with 15% critical chance and 2.25× critical damage. Moon Gate rises from 11 to 15 to 19 power. Continuing into Endless preserves all three Mythics and raises Moon Gate to 21 on wave 18. A fresh run starts with the two rod ranks again.

### When a pool runs out

- **XP** rolls the first slot and fills the others with Normals. Rerolls keep the previous slot tiers. A depleted tier falls back to Rare, then Normal, then Unique. Levels 50 and 100 use the remaining Uniques first. Every draw excludes capped cards and repeated IDs. No XP card appears once every rank is capped.
- **Ordinary clears** try an attack rank and a defensive or mobility rank. The third card first looks for a rank that completes a side spell link. Otherwise it draws from a pool weighted by the build. For example, Blast favors Amplify, Recall favors Velocity and Second Light favors Quickstep. Cards never repeat within one hand. Empty slots fill with other Normals, then Rares, then improvements to equipped Mythics. When no rank or Mythic remains, Rod Mastery adds one percentage point to base rod damage. Timed campaigns saved before 2.10 keep their original seeded wave draws.
- **Boss clears** offer a new Mythic while an empty slot remains. The draw samples each available style, then fills from distinct unowned items. With three slots filled, every third wave grants one refinement. The first two refinements per Mythic each add 35% of its base power rounded to an integer. Later ranks add 2 power each.

## Reproduction

Run these commands from the game root. The optional path points to the root of a second checkout containing 2.7 source. For machine-readable output set `JSON_REPORT=1`. The two full matrices contain 112 cases each. In these trials the 2.7 matrix accepted 6,888 primary casts, the 2.8 matrix accepted 6,916, and neither dropped a cast. The unit suite separately tests deliberate pool exhaustion.

```sh
node tests/orin-fork.mjs /path/to/2.7
node tests/orin-fork.mjs
node tests/orin-fork.mjs --wall
node --test src/spellcraft.test.js src/progression.test.js src/rewards.test.js src/mythics.test.js
```

The focused suite covers 324 rank, range, angle, motion and target combinations, all 34 shared effects alone and all 561 unordered pairs. It also covers 10,000 unguaranteed draws per XP band, the six Mythics in 120 acquisition orders, all 20 trios under load, and reward checkpoints through wave 18.
