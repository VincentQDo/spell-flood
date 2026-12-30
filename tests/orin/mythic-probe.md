# Mythic damage probe · 2.8.0

For [issue #79](https://git.bitsrate.com/vinceqdo/spell-flood/issues/79) we tested each of the six rank I Mythics against the same Orin with no Mythic. **All six increased damage in both starter and mid-build fixtures.** Second Light was strongest against the isolated target for both builds. Winter Halo gave the largest early gain against the cluster, adding 920 to the starter’s 2,280 damage. The result depends on which mechanics have a chance to trigger.

Run `node tests/orin/mythic-probe.mjs` from the repository root for the starter and return builds. Add `--full --repeat --json` to include the saturated build, check exact replay equality and export every counter as JSON. The full run passed twice per case, covering 42 cases and 84 combat samples. No browser, hardware timing or live save is involved.

## Setup

Each sample starts a fresh Campaign at seed 54 on Adept, using wave 9 without its normal spawn schedule. One Ash King body stands 95 units east of Orin. The cluster adds six more at fixed offsets. Each target has 10 million HP and stays in recovery. All bodies retain their normal collision, contact and boss resistance rules. No enemy attacks, pacts, shrines, drops or level choices intervene.

Orin auto-fires for 720 ticks at 60 Hz. He casts Starfall at 0 and 10 seconds and dashes through the center target once every two seconds, beginning at 1 second and alternating direction. Every sample recorded two Starfalls, six dashes, six perfect dodges, no HP loss and no kills. This intentionally favors dodge triggers. Damage includes every hit resolved by the cutoff. Projectile travel, delayed strikes and pending Echoes continue only within the 12-second window.

| Build | Level | Ranks and active spells |
| --- | ---: | --- |
| Starter | 1 | Fork I and Velocity I. No side spells or awakening. |
| Return | 10 | Fork II, Velocity I, Recall I, Pierce I, Blast II, Power III and Haste II. Both automatic spells, linked Backdraft and Comet Well, awakened rod. |
| Maximum | 30 | All 34 modifiers capped, both linked automatic spells and awakened rod. Artificial stress setup. |

## Reading the tables

**Rod** counts accepted primary casts. **Triggers** counts distinct damage ticks for instant effects, or successful Mythic fan activations for Moon Gate, Second Light and Crown of Embers. **Fans** counts their actual emitted casts including delayed copies. A ring counts as one cast. **Hits** and **Direct** count contacts and HP removed by spells tagged with that Mythic. **Total** includes all damage, including every splash, reaction, critical, side spell and change in ordinary fire. **Δ** compares Total to the corresponding control. **Peak** is the largest end-of-tick shot array, including secondary effects.

## One stationary target

| Build | Mythic | Rod | Triggers | Fans | Hits | Direct | Total | Δ | Peak |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Starter | Control | 12 | 0 | 0 | 0 | 0 | 1,080 | 0 | 48 |
| Starter | Twin Comet | 12 | 3 | 0 | 3 | 60 | 1,140 | +60 | 48 |
| Starter | Moon Gate | 12 | 2 | 2 | 6 | 66 | 1,146 | +66 | 48 |
| Starter | Thunderpath | 12 | 6 | 0 | 6 | 210 | 1,290 | +210 | 48 |
| Starter | Second Light | 12 | 6 | 6 | 18 | 252 | 1,332 | +252 | 48 |
| Starter | Crown of Embers | 12 | 2 | 2 | 6 | 90 | 1,170 | +90 | 63 |
| Starter | Winter Halo | 12 | 2 | 0 | 2 | 80 | 1,280 | +200 | 48 |
| Return | Control | 15 | 0 | 0 | 0 | 0 | 5,582 | 0 | 96 |
| Return | Twin Comet | 15 | 3 | 0 | 3 | 84 | 5,696 | +114 | 96 |
| Return | Moon Gate | 15 | 3 | 3 | 17 | 255 | 5,867 | +285 | 100 |
| Return | Thunderpath | 15 | 6 | 0 | 6 | 288 | 5,949 | +367 | 96 |
| Return | Second Light | 15 | 6 | 6 | 44 | 836 | 6,574 | +992 | 104 |
| Return | Crown of Embers | 15 | 2 | 2 | 17 | 340 | 6,012 | +430 | 120 |
| Return | Winter Halo | 15 | 2 | 0 | 2 | 108 | 5,724 | +142 | 96 |
| Maximum | Control | 21 | 0 | 0 | 0 | 0 | 586,995 | 0 | 269 |
| Maximum | Twin Comet | 21 | 5 | 0 | 5 | 510 | 587,669 | +674 | 269 |
| Maximum | Moon Gate | 21 | 2 | 4 | 141 | 13,839 | 578,019 | -8,976 | 269 |
| Maximum | Thunderpath | 21 | 6 | 0 | 6 | 1,176 | 588,570 | +1,575 | 269 |
| Maximum | Second Light | 20 | 3 | 6 | 200 | 20,710 | 546,700 | -40,295 | 281 |
| Maximum | Crown of Embers | 20 | 1 | 2 | 68 | 61,067 | 582,824 | -4,171 | 277 |
| Maximum | Winter Halo | 21 | 2 | 0 | 2 | 449 | 587,619 | +624 | 269 |

## Seven stationary targets

| Build | Mythic | Rod | Triggers | Fans | Hits | Direct | Total | Δ | Peak |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Starter | Control | 12 | 0 | 0 | 0 | 0 | 2,280 | 0 | 28 |
| Starter | Twin Comet | 12 | 3 | 0 | 18 | 360 | 2,640 | +360 | 28 |
| Starter | Moon Gate | 12 | 2 | 2 | 6 | 66 | 2,346 | +66 | 28 |
| Starter | Thunderpath | 12 | 6 | 0 | 6 | 210 | 2,490 | +210 | 28 |
| Starter | Second Light | 12 | 6 | 6 | 18 | 252 | 2,532 | +252 | 28 |
| Starter | Crown of Embers | 12 | 2 | 2 | 26 | 390 | 2,670 | +390 | 33 |
| Starter | Winter Halo | 12 | 2 | 0 | 14 | 560 | 3,200 | +920 | 28 |
| Return | Control | 15 | 0 | 0 | 0 | 0 | 33,665 | 0 | 96 |
| Return | Twin Comet | 15 | 3 | 0 | 19 | 532 | 34,917 | +1,252 | 96 |
| Return | Moon Gate | 15 | 3 | 3 | 40 | 600 | 34,870 | +1,205 | 100 |
| Return | Thunderpath | 15 | 6 | 0 | 6 | 288 | 34,581 | +916 | 96 |
| Return | Second Light | 15 | 6 | 6 | 82 | 1,558 | 37,335 | +3,670 | 104 |
| Return | Crown of Embers | 15 | 2 | 2 | 94 | 1,880 | 37,101 | +3,436 | 120 |
| Return | Winter Halo | 15 | 2 | 0 | 14 | 756 | 36,768 | +3,103 | 104 |
| Maximum | Control | 21 | 0 | 0 | 0 | 0 | 13,042,000 | 0 | 268 |
| Maximum | Twin Comet | 21 | 5 | 0 | 30 | 2,940 | 13,206,785 | +164,785 | 268 |
| Maximum | Moon Gate | 21 | 3 | 6 | 959 | 85,274 | 13,711,241 | +669,241 | 268 |
| Maximum | Thunderpath | 21 | 6 | 0 | 6 | 1,176 | 13,049,139 | +7,139 | 268 |
| Maximum | Second Light | 21 | 3 | 6 | 998 | 65,241 | 13,841,394 | +799,394 | 289 |
| Maximum | Crown of Embers | 20 | 1 | 2 | 379 | 373,463 | 15,080,335 | +2,038,335 | 276 |
| Maximum | Winter Halo | 21 | 2 | 0 | 14 | 3,143 | 13,171,591 | +129,591 | 271 |

## Limitations and follow-up

- Winter Halo’s 80 direct starter damage became a 200-point gain on the single target. Chilling increases subsequent damage. A tagged subtotal alone misses that benefit.
- In the maximum single-target case Moon Gate, Second Light and Crown of Embers reduced total damage by 1.5%, 6.9% and 0.7% respectively. Each still dealt direct damage. Second Light and Crown each coincided with one fewer primary cast. Only three of six perfect dodges emitted a Second Light fan. Crown emitted one fourth pulse across two Starfalls. At saturation, competing casts can run out of room, and adding shots also changes which strikes crit or receive Overcharge. This test does not separate those causes. All six showed positive differences in the saturated cluster.
- The seven-body arrangement is an artificial stress test. Several mechanics favor tightly clustered stationary targets. Enemies cannot die or attack, so this probe cannot estimate kill times, protection from slows, the value of kill effects or practical survival. It also cannot measure frame costs or establish a universal best Mythic. Use [Campaign runs](README.md) and [rendering checks](scale-and-load.md) alongside these numbers.
