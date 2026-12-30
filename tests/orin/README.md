# Orin Reforged · Campaign trials

[Roadmap #71](https://git.bitsrate.com/vinceqdo/spell-flood/issues/71) · [Wave budgets](wave-stats.md) · [Tiers and Rod tests](../../docs/rod-balance.md) · [Fork in slow motion](fork.mp4) · [Mythic probe](mythic-probe.md) · [Scale and frame time](scale-and-load.md) · [Device test sheet](hardware.md)

## What changed in testing

The first candidate punished a player who already knew how to dodge. On seeds 2100–2129 the evasive policy cleared 16/30 campaigns. The average winning King fight lasted 50.4 seconds. Bosses inherited the old health ramp on top of the new attacks. We reduced that extra multiplier to 1.19 on the first Knight, 1.08 on the rematch and 1.09 on the King. Bosses now close distance until 230 units away instead of drifting behind at 525. Range, charge speed and the warning clock still govern the attack. These changes were measured together, so we cannot assign the improvement to either one alone.

The same policy then won 21/30, with 39.8 seconds against the King. It won 9/10 held-out runs. A weak final build can still take a long time. Watch seed **2126** on a phone before making a further cut. The player opted for movement and hearts, killed the King with no extra Fork and no Unique, and survived 18 releases.

## Paired results

Normal (Adept), 390 × 844, logical 652 × 1412 at 0.75×, starter gear, no pacts or rerolls. Three policies each ran every seed from 2100 through 2139 inclusive on both 2.7 and 2.8. Idle stands still. Orbit follows an ellipse without Dash. Evade steers away from bodies and dashes through imminent threats. All use Starfall when ready, pick combo cards first and choose defensive clear rewards. The movement and pick rules are in [campaign-policy.mjs](../campaign-policy.mjs). The simulation runs at 60 Hz. These results measure the scripts, not human win rates or rendered FPS.

| Build and policy | W1 | W2 | W3 | W4 | W5 | W6 | W7 | W8 | W9 | Win rate, 95% Wilson interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2.7 idle | 37 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0% (0–9%) |
| 2.8 idle | 40 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0% (0–9%) |
| 2.7 orbit | 40 | 39 | 30 | 23 | 18 | 16 | 6 | 1 | 1 | 2.5% (0.4–13%) |
| 2.8 orbit | 40 | 36 | 20 | 12 | 5 | 3 | 1 | 0 | 0 | 0% (0–9%) |
| 2.7 evade | 40 | 40 | 40 | 40 | 40 | 40 | 39 | 36 | 32 | 80% (65–90%) |
| 2.8 evade | 40 | 40 | 40 | 40 | 40 | 40 | 39 | 35 | 30 | 75% (60–86%) |

On paired evasive runs 27 seeds won both, five won only on 2.7, three won only on 2.8 and five lost both. That difference is too small to call a general shift in player difficulty. The larger change is how early a predictable circle fails. A human one-thumb session is important here. Judge whether the Knight's lock reads early enough before increasing early pressure.

### Threat during the evasive runs

Per attempt, **near** counts seconds within 48 units of a body or hostile shot, **low** counts seconds below two hearts. Cleanup is time beyond the 30-second schedule on clears, including a living boss. Hit totals include deaths and use the simulation's damage source labels.

| Wave | Cleared / reached | Hits | Near (s) | Low (s) | Mean / worst cleanup (s) | Incoming hits by source |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 40/40 | 0.2 | 0.3 | 0.0 | 0.2 / 1.0 | brute/charge 7 |
| 2 | 40/40 | 0.3 | 0.6 | 0.0 | 0.8 / 3.6 | brute/charge 8, bat/contact 3, wisp/contact 1, burrower/circle 1 |
| 3 | 40/40 | 0.8 | 0.9 | 0.2 | 0.8 / 6.0 | knight/charge 17, knight/arrow 9, burrower/circle 6, brute/charge 1 |
| 4 | 40/40 | 0.4 | 0.8 | 0.0 | 1.6 / 5.5 | brute/charge 8, archer/arrow 6, burrower/circle 1, gunner/arrow 1 |
| 5 | 40/40 | 0.8 | 1.1 | 0.0 | 1.9 / 7.8 | archer/arrow 17, brute/charge 9, bat/contact 2, wisp/contact 2, gunner/arrow 1 |
| 6 | 40/40 | 1.1 | 1.3 | 0.6 | 6.2 / 22.7 | knight/charge 13, brute/charge 12, knight/arrow 10, archer/arrow 3, gunner/arrow 2, bat/contact 2, burrower/circle 1 |
| 7 | 39/40 | 2.1 | 1.8 | 0.5 | 3.7 / 13.6 | mage/circle 31, brute/charge 18, bat/contact 14, archer/arrow 14, wisp/contact 5, gunner/arrow 3, brute/contact 1 |
| 8 | 35/39 | 2.8 | 2.5 | 1.3 | 5.2 / 21.4 | mage/circle 44, archer/arrow 20, brute/charge 16, bat/contact 9, gunner/arrow 9, burrower/circle 7, wisp/contact 3, brute/contact 2 |
| 9 | 30/35 | 3.1 | 1.9 | 2.2 | 28.9 / 70.7 | king/circle 57, king/charge 14, mage/circle 9, brute/charge 6, king/arrow 6, bat/contact 5, gunner/arrow 3, archer/arrow 3, wisp/contact 2, king/contact 2, burrower/circle 2 |

### Boss encounters on clears

Times in seconds. Entry starts when the boss engages. Warning is the absolute wave clock at the first aim. Releases count completed aim states. A fan is a single decision. Recovery measures the King's explicit recovery state. Timing and release columns below are medians.

| Wave | Entry | Warning | Kill from entry | Releases | Mean hits from boss | Mean time after boss death |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 9.53 | 10.18 | 15.87 | 5.5 | 0.7 | 5.3 |
| 6 | 7.53 | 8.18 | 27.49 | 10.5 | 0.6 | 1.2 |
| 9 | 20.53 | 21.18 | 35.97 | 10 | 2.5 | 0.0 |

The King reached phase two on 29/30 wins. Median explicit recovery time was 3.9 seconds. Six first Knights died more than ten seconds before the wave ended (2102, 2105, 2109, 2112, 2116 and 2136). All six waves ended exactly at 30 seconds. The remaining time includes scheduled arrivals. No rematch or King clear required over ten seconds chasing survivors.

### Three reproducible wins

| Seed | Build highlights | King active | Releases | Hits taken all run |
| --- | --- | ---: | ---: | ---: |
| 2139 | Blast early, then Homing, Mirror, Echo and Haste VII | 13.7 s | 3 | 4 |
| 2103 | Blast, Overcharge, Vampirism, Haste VI and Power VI | 35.6 s | 10 | 10 |
| 2126 | Pierce, Frost II, Agility V, Vitality V, Haste I | 69.1 s | 18 | 10 |

Of 30 winning builds, 23 finished with starter Fork I, 10 took no Unique and six did both. The defensive policy favors Thunderpath, Winter Halo and Second Light. It cannot establish their popularity or the relative strength of every Mythic. The final pick on wave 9 has no effect on the preceding King fight.

## Additional checks

Each cell reports cleared waves for seeds **777, 45, 5923**, in order. A dash means that policy was omitted. See the [original three 2.7 traces](pressure-27.json). The anchor repeats the settings above. Other rows change just the named option, except both (offensive clear picks plus rarity-first XP), all (all four pacts) and Endless (Apprentice through 18). Landscape uses 844 × 390 and desktop uses 1280 × 720. Different aspect ratios change approach geometry even at the same scale.

| Scenario | Idle | Orbit | Evade |
| --- | --- | --- | --- |
| all | — | — | 4, 5, 6 |
| anchor | 1, 1, 1 | 3, 4, 6 | 7, 8, 9 |
| both | — | — | 9, 8, 9 |
| desktop | 1, 1, 1 | 2, 3, 4 | 8, 8, 9 |
| drought | — | — | 9, 6, 7 |
| endless | — | — | 18, 17, 18 |
| guard | — | — | 8, 7, 8 |
| hard | — | — | 6, 3, 6 |
| landscape | 1, 1, 1 | 2, 3, 6 | 9, 7, 9 |
| offense | — | — | 7, 6, 8 |
| rarity | — | — | 9, 7, 8 |
| relaxed | — | — | 9, 9, 9 |

Two Apprentice runs cleared wave 18. The third died on 18. All three reached level 45. Keep testing replayed boss combinations on Adept. Late synthetic checkpoint coverage is in [wave budgets](wave-stats.md). The three-seed rows are smoke checks. Do not infer a ranking of pacts or a dominant drafting policy.

## Reproduce

[Raw compressed JSON](pressure-28.json.gz) contains the 120 attempts from 2.7 (`61f9c9d`), the first 90 candidate attempts (`candidate`), the 120 paired 2.8 attempts (gameplay at `d65252a`) and extra scenarios. It preserves each wave's observed decisions and outcomes. The earlier 2.7 driver logged fewer fields. Replay uses deterministic input functions rather than stored pointer events. Failed runs are included. No scripted attempt in these tables timed out.

```sh
gzip -dc tests/orin/pressure-28.json.gz > /tmp/paired.json
FRAME=390x844 SEEDS=$(seq -s, 2100 2139) STYLES=idle,orbit,evade TRACE=/tmp/check.json npm run test:pressure
FRAME=390x844 SEEDS=2139,2103,2126 STYLES=evade TRACE=/tmp/routes.json npm run test:pressure
FRAME=390x844 DRAFT=rarity REWARDS=offense STYLES=evade npm run test:pressure
FRAME=390x844 PACTS=crosswind,retinue,iron,drought STYLES=evade npm run test:pressure
FRAME=390x844 WAVES=18 DIFFICULTY=relaxed STYLES=evade npm run test:pressure
```

## Mobile evidence

The [normal reward](wave-2.png), [boss reward](boss-loot.png), [Mythic preview](preview.png) and [victory choice](victory-landscape.png) were captured in touch-emulated Chromium from production assets. [Fork in slow motion](fork.mp4) shows the real simulation at half speed with five stationary test targets. Tests covered preview without mutation, reload, hotkeys, rank claims, legacy saves, Finish and Endless. See [save recovery](../../docs/save-migration.md) before testing with an older profile.

Physical touch, speaker clarity, haptics, thermal stability and hardware GPU frame times remain open on the [sign-off sheet](hardware.md).

### Layout comparisons

| Scenario | Portrait | Landscape |
| --- | --- | --- |
| Normal award | [320 × 568](compact.png) · [390 × 844](wave-2.png) | |
| First boss | [320 × 568](boss-compact.png) · [390 × 844](boss-loot.png) | [844 × 390](boss-landscape.png) |
| Victory | [320 × 568](victory-small.png) | [844 × 390](victory-landscape.png) |
| Guaranteed Unique | [Level 10](milestone.png) | |

The UI shots start at constructed legal checkpoints so the geometry and choices are repeatable. The scripted portable test separately plays a full opening wave in real time. The PWA upgrade test switches between real 2.7 and 2.8 builds using synthetic old saves on one local origin.

The [Orin pact screen](orin320.png) and [Sandbox Mythic picker](mythics320.png) now use the same safe viewport as rewards. Run `node tests/orin-layout.mjs` with `PREVIEW` pointing to the local build. It checks 44 CSS pixel touch targets, card visibility, pact persistence and Mythic selection on 320 × 568, 390 × 844 and 844 × 390 screens.
