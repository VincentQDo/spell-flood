# Boss Bounties · Spell Flood 2.9.0

[How to fight each boss](../../README.md#boss-guide) · [Kill animation](boss-cache.png) · [Boss rewards](boss-loot.png) · [Compact phone](boss-compact.png) · [Landscape](boss-landscape.png) · [Victory](victory-small.png)

## How long should one mobile run take?

The old nine 30-second wave clocks allowed only 4½ minutes before cleanup and longer fights. In 2.9 the ten ordinary waves last 36–54 seconds each. The other five end as soon as the boss falls. This leaves time for six waves with all three Mythics equipped before the choice to continue in Endless.

Two references informed the target. [20 Minutes Till Dawn](https://store.steampowered.com/app/1966900/20_Minutes_Till_Dawn/) advertises 10–20 minute runs and boss Tomes. [Brotato](https://store.steampowered.com/app/1942280/Brotato/) uses short timed fights between shops. Its [standard wave table](https://brotato.wiki.spellsandguns.com/Waves#Duration) totals 17½ minutes over 20 waves. Spell Flood aims for a shorter mobile session with time to test the upgrades won from each boss.

## Paired Adept campaigns

We ran the [same movement and draft policy](../campaign-policy.mjs) on seeds 2100–2139. Simulated portrait viewport of 390 × 844, 60 simulation ticks per second, starter gear, automatic skill, no pacts or rerolls. The agent steers away from enemies and dashes around hazards. It favors defensive wave rewards. [2.8 baseline](../orin/pressure-28.json.gz) · [2.9 results](pressure-29.json.gz)

| Measure | 2.8 | 2.9 |
| --- | ---: | ---: |
| Completed campaigns | 30/40 | 24/40 |
| Median combat time among wins | 5:12 | 12:17 |
| Shortest to longest win | 4:40–6:49 | 10:38–15:04 |
| Wins among runs reaching the final wave | 30/35 | 24/31 |

The clock excludes menus, level choices, pauses and reward selection. Results describe one automated strategy. A phone’s render rate, battery life and human win rate need device testing.

| Wave | Cleared / entered | Mean seconds fighting the boss on clears | Reached second phase on clears |
| ---: | ---: | ---: | ---: |
| 3 | 40/40 | 19.8 | 40/40 |
| 6 | 40/40 | 28.4 | 39/40 |
| 9 | 37/38 | 46.3 | 37/37 |
| 12 | 31/33 | 39.6 | 31/31 |
| 15 | 24/31 | 39.9 | 24/24 |

Every boss in these 172 successful hunts released at least one attack. One wave-six Knight died before the phase change. The first two fights remain forgiving for a player who dodges reliably. Wave nine takes longest. Watch this fight on a low-damage build during phone testing.

An earlier pass let all 30 finalists beat the King. We increased late guard durability, reduced random heart drops and made clearly marked boss charges and ground attacks cost two hearts starting at wave 12 on Adept and Master. Wards absorb either hit and Apprentice retains single-heart damage. The shield, crown and fault-line warnings lock before their attack releases.

## Reproduce

Run these from the repository root with dependencies installed.

```sh
FRAME=390x844 STYLES=evade SEEDS=$(seq -s, 2100 2139) TRACE=/tmp/pressure.json npm run test:pressure
npm run test:bosses
npm run test:campaign
npm run bundle
npm run test:browser
```

With the built site running locally, use `npm run test:treasures` for the mobile chest, Sigil, Build, Mythic choice and victory exits. The browser test starts an actual fight from a controlled checkpoint with a one-HP Knight and a living guard. It checks the kill before the wave clock expires. The simulated campaigns above start from wave one at full enemy health.

## On a phone

1. Start a **new** Campaign. Continue an older save separately to verify it still shows nine waves.
2. Use a reroll before wave three. Kill the Knight with guards present. Check that the chest opens, the reroll returns, and Build shows a single +8% Boss Sigil. Background the app and resume during a reward.
3. Try a Frost build. Look for a clear turn away from a charge, a safe stop inside the crown and room to step sideways out of the late eruptions.
4. On waves 12 and 15, try refining one Mythic twice. Finish for a fresh start or continue into wave 16 with five Sigils and +40% damage.
