# Campaign wave budgets · Orin Reforged 2.8.0

[Issue #85](https://git.bitsrate.com/vinceqdo/spell-flood/issues/85) · [Campaign playtests](README.md) · [Rod damage experiments](../../docs/rod-balance.md)

The largest jump in scheduled health before the King is **wave 7**. The wave brings 189 enemies after 96 on wave 6. Its two Bone cantors can also summon reinforcements. On wave 9 the field thins to 130 enemies, yet the King alone accounts for 6,669 of 20,209 HP. A build that clears packs quickly still needs reliable damage against one target.

## Adept without pacts

These are measured spawn totals for seed 777 on the normal difficulty, using the 390 × 844 phone frame. The schedule and flanks come from the actual [wave planner](../../src/sim.js) and [Campaign](../../src/campaign.js). The probe spawns all scheduled enemies in sequence without letting them attack or die. Each wave lasts at least 30 seconds. Surviving enemies extend it.

- **Plan** counts scheduled entries. **Flanks** counts the extra imps and Duskwings added at entry. **Foes** is the total across the wave. Some foes can die before later groups arrive. Each living Bone cantor may summon up to four additional imps during battle. Those conditional spawns are excluded.
- **Base XP** counts every scheduled kill and flank, including six XP per boss. **Level** accumulates that XP from wave 1, without any summons or pacts. Rank and Mythic picks leave XP unchanged. The wave 60 row is a separate late checkpoint.
- **Total HP** includes **Boss HP**. **HP/s** is total health divided by 30, rounded for comparison. It ignores armor, overkill, arrival time, summons and cleanup. It is a workload estimate. Observed combat damage and survival belong in the playtests.
- A valid unblocked hit from any enemy costs **one heart**. A second immediate hit is blocked by the 1.1-second protection window. The hit value stays fixed on all difficulties and with pacts. Heart capacity, speed, enemy HP and warning durations affect difficulty.

| Wave | Plan | Flanks | Foes | Base XP | Level | Boss HP | Total HP | HP/s | Hearts per hit | Clear reward |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 39 | 0 | 39 | 41 | 3 | 0 | 734 | 24 | 1 | Rank |
| 2 | 49 | 12 | 61 | 64 | 5 | 0 | 1,158 | 39 | 1 | Rank |
| 3 | 41 | 9 | 50 | 57 | 6 | 543 | 1,561 | 52 | 1 | Mythic |
| 4 | 72 | 27 | 99 | 105 | 9 | 0 | 3,074 | 102 | 1 | Rank |
| 5 | 82 | 28 | 110 | 119 | 11 | 0 | 4,539 | 151 | 1 | Rank |
| 6 | 72 | 24 | 96 | 107 | 13 | 1,400 | 5,913 | 197 | 1 | Mythic |
| 7 | 114 | 75 | 189 | 200 | 16 | 0 | 13,025 | 434 | 1 | Rank |
| 8 | 131 | 80 | 211 | 225 | 18 | 0 | 19,558 | 652 | 1 | Rank |
| 9 | 77 | 53 | 130 | 142 | 20 | 6,669 | 20,209 | 674 | 1 | Mythic |
| 10 | 137 | 81 | 218 | 238 | 22 | 4,018 | 31,000 | 1,033 | 1 | Rank |
| 11 | 160 | 92 | 252 | 275 | 25 | 4,497 | 40,697 | 1,357 | 1 | Rank |
| 12 | 107 | 65 | 172 | 190 | 27 | 9,329 | 36,598 | 1,220 | 1 | Mythic +2 |
| 13 | 147 | 87 | 234 | 258 | 30 | 5,672 | 48,229 | 1,608 | 1 | Rank |
| 14 | 171 | 92 | 263 | 295 | 33 | 18,135 | 73,547 | 2,452 | 1 | Rank |
| 15 | 122 | 71 | 193 | 218 | 36 | 26,368 | 68,469 | 2,282 | 1 | Mythic +2 |
| 16 | 162 | 93 | 255 | 286 | 39 | 22,709 | 88,389 | 2,946 | 1 | Rank |
| 17 | 181 | 98 | 279 | 315 | 42 | 25,303 | 109,798 | 3,660 | 1 | Rank |
| 18 | 132 | 71 | 203 | 232 | 44 | 36,468 | 101,472 | 3,382 | 1 | Mythic +2 |
| 60 | 170 | 89 | 259 | 296 | — | 190,000 | 1,191,162 | 39,705 | 1 | Mythic +2 |

## Individual health and speed on Adept

Each occupied cell shows **HP / movement speed** in world units per second after all permanent spawn multipliers, rounded to one decimal for speed. A dash means that enemy has no scheduled appearance in that wave. A double King entry gives the health and speed **per King**. The tables exclude pacts. Orin starts at 355 units per second.

| Wave | Ember imp | Duskwing | Ironhorn | Hollow bow | Hex keeper |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 14 / 102.2 | — | 108 / 110.6 | — | — |
| 2 | 14 / 102.2 | 12 / 207.2 | 108 / 110.6 | — | — |
| 3 | 15 / 106.6 | 12 / 216.1 | 120 / 112.4 | — | — |
| 4 | 21 / 120.8 | 18 / 244.9 | 178 / 124.2 | 60 / 122.7 | — |
| 5 | 25 / 125.6 | 22 / 254.6 | 221 / 126.1 | 74 / 124.5 | — |
| 6 | 31 / 130.5 | 26 / 264.6 | 280 / 127.9 | 94 / 126.3 | — |
| 7 | 45 / 145.9 | 39 / 295.8 | 429 / 139.7 | 143 / 137.9 | 183 / 109.7 |
| 8 | 56 / 151.2 | 48 / 306.6 | 548 / 141.6 | 183 / 139.8 | 233 / 111.1 |
| 9 | 69 / 156.6 | 60 / 317.5 | 695 / 143.4 | 232 / 141.6 | 296 / 112.5 |
| 10 | 78 / 161.5 | 66 / 327.3 | 773 / 147.8 | 258 / 146.0 | 329 / 116.0 |
| 11 | 87 / 166.3 | 74 / 337.1 | 866 / 152.2 | 288 / 150.3 | 369 / 119.5 |
| 12 | 98 / 171.1 | 83 / 346.9 | 971 / 156.7 | 323 / 154.7 | 415 / 123.0 |
| 13 | 109 / 176.0 | 94 / 356.7 | 1,092 / 161.1 | 364 / 159.1 | 465 / 126.4 |
| 14 | 122 / 180.8 | 105 / 366.5 | 1,226 / 165.5 | 409 / 163.4 | 522 / 129.9 |
| 15 | 137 / 185.6 | 118 / 376.3 | 1,374 / 169.9 | 458 / 167.8 | 586 / 133.4 |
| 16 | 154 / 190.4 | 132 / 386.1 | 1,536 / 174.4 | 512 / 172.2 | 654 / 136.8 |
| 17 | 170 / 195.3 | 147 / 395.9 | 1,711 / 178.8 | 570 / 176.5 | 729 / 140.3 |
| 18 | 190 / 200.1 | 162 / 405.7 | 1,900 / 183.2 | 633 / 180.9 | 810 / 143.8 |
| 60 | 2,231 / 239.2 | 1,913 / 484.9 | 22,341 / 219.0 | 7,447 / 216.2 | 9,516 / 171.9 |

| Wave | Rift maw | Stingtail | Shield crab | Bone cantor | Oathbreaker | Ash King |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | — | — | — | — | — | — |
| 2 | 56 / 114.8 | — | — | — | — | — |
| 3 | 62 / 116.7 | — | — | — | 543 / 138.1 | — |
| 4 | 92 / 129.0 | 91 / 130.5 | — | — | — | — |
| 5 | — | 113 / 132.5 | 194 / 114.9 | — | — | — |
| 6 | 144 / 132.8 | 142 / 134.4 | 246 / 116.6 | — | 1,400 / 157.1 | — |
| 7 | — | 219 / 146.8 | 377 / 127.3 | 246 / 115.0 | — | — |
| 8 | 284 / 146.9 | 278 / 148.7 | 481 / 129.0 | 315 / 116.5 | — | — |
| 9 | 360 / 148.8 | 354 / 150.7 | 612 / 130.7 | 400 / 118.0 | — | 6,669 / 156.1 |
| 10 | — | 393 / 155.3 | 680 / 134.7 | 444 / 121.6 | 4,018 / 181.5 | — |
| 11 | 448 / 158.0 | 441 / 160.0 | 761 / 138.8 | 497 / 125.3 | 4,497 / 186.9 | — |
| 12 | 505 / 162.6 | 496 / 164.6 | 856 / 142.8 | 558 / 128.9 | — | 9,329 / 170.6 |
| 13 | — | 557 / 169.3 | 961 / 146.8 | 627 / 132.5 | 5,672 / 197.8 | — |
| 14 | 636 / 171.8 | 624 / 173.9 | 1,078 / 150.9 | 705 / 136.2 | 6,368 / 203.2 | 11,767 / 180.2 |
| 15 | 712 / 176.4 | 700 / 178.5 | 1,208 / 154.9 | 788 / 139.8 | — | 2 × 13,184 / 185.0 |
| 16 | — | 782 / 183.2 | 1,351 / 158.9 | 881 / 143.5 | 7,974 / 214.1 | 14,735 / 189.8 |
| 17 | 888 / 185.6 | 871 / 187.8 | 1,505 / 162.9 | 982 / 147.1 | 8,885 / 219.5 | 16,418 / 194.6 |
| 18 | 985 / 190.2 | 968 / 192.5 | 1,671 / 167.0 | 1,090 / 150.7 | — | 2 × 18,234 / 199.4 |
| 60 | 11,584 / 227.3 | 11,378 / 230.1 | 19,651 / 199.6 | 12,825 / 180.2 | — | 2 × 95,000 / 238.4 |

### How movement and damage change in a fight

Ordinary entry takes about 0.36 seconds from outside the camera. Bosses and their shield escorts take about 0.55 seconds. Enemies cannot take damage while approaching. The contact grace period lasts 0.5 seconds after entry. [Formations](../../src/formations.js) change bearings. [Arrival geometry](../../src/arrivals.js) reflects a blocked approach at a map edge. Neither changes the health tables.

The listed speeds describe an ordinary local pursuit. Distant foes accelerate to catch up and ease back as they close. In range, Hollow bows and Hex keepers can strafe at 70% speed. Stingtails and Bone cantors can strafe at 72%. A slow reduces ordinary pursuit to 38% or a boss to 63%. Charge and projectile speeds have their own rules.

| Adept attack | Warning | Speed or duration | Unblocked damage |
| --- | ---: | --- | ---: |
| Ironhorn charge | 0.72 s | 945 units/s | 1 heart |
| Boss charge | 0.72 s | 1,106 units/s | 1 heart |
| Hollow bow | 0.64 s | 447.3 units/s | 1 heart |
| Stingtail fan | 0.84 s | 411.8 units/s | 1 heart |
| Boss arrows | 0.64 s | 362.1 units/s | 1 heart |
| Shield Flare | 0.90 s | 362.1 units/s | 1 heart |
| Rift maw exit | 1.03 s | At the marked exit | 1 heart |
| Hex keeper or King meteor | 1.08 s | At the marked circles | 1 heart |
| Crown Orbit | 1.20 s | 2.40 s sweep at 1.16 radians/s | At most 1 heart per sweep |
| Bone cantor portals | 1.18 s | Two imps per successful summon | 0 direct |

The first Oathbreaker spawns offscreen at 9 seconds on wave 3. Its charge recovery is 1.1 seconds. The wave 6 rematch enters at 7 seconds, rests just 0.38 seconds after a charge, then aims Shield Flare and leaves 1.1 seconds of recovery. The King enters the wave 9 schedule at 20 seconds. The gap in Crown Orbit reverses below half health. A second boss delays its next warning while the first is aiming, charging or sweeping. Existing arrows and regular enemies remain dangerous during those gaps. See [boss patterns](../../src/bossPatterns.js) and [specialists](../../src/mobs.js).

## What changed since 2.7

The 2.7 column uses the same no-pact spawn probe against the merged 2.7 source. The middle column is a calculation that changes only the boss multiplier, retaining 2.7 Endless growth, the two rounding steps and the 95,000 HP cap. The last HP column is measured directly in 2.8. The first nine waves keep the 2.7 schedule, flank counts, ordinary enemy HP and ordinary movement speeds. Waves without bosses have identical budgets through wave 9.

| Wave | 2.7 HP | Boss change only | 2.8 HP | Change from 2.7 |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 1,629 | 1,561 | 1,561 | -4.2% |
| 6 | 6,405 | 5,913 | 5,913 | -7.7% |
| 9 | 23,206 | 20,209 | 20,209 | -12.9% |
| 10 | 34,576 | 32,611 | 31,000 | -10.3% |
| 11 | 47,410 | 45,097 | 40,697 | -14.2% |
| 12 | 47,256 | 42,388 | 36,598 | -22.6% |
| 13 | 61,411 | 58,243 | 48,229 | -21.5% |
| 14 | 102,053 | 91,782 | 73,547 | -27.9% |
| 15 | 102,995 | 87,791 | 68,469 | -33.5% |
| 16 | 129,626 | 116,069 | 88,389 | -31.8% |
| 17 | 162,842 | 147,418 | 109,798 | -32.6% |
| 18 | 161,116 | 138,718 | 101,472 | -37.0% |
| 60 | 1,771,167 | 1,771,167 | 1,191,162 | -32.7% |

The first Oathbreaker went from 611 to 543 HP, the rematch from 1,892 to 1,400, and the King from 9,666 to 6,669. The rematch trades recovery time for an extra dodge decision after the charge. Lower health limits the number of repeats required to finish a fight. The table isolates health changes only.

Endless cycles the layouts of waves 7, 8 and 9 from wave 10 onward. It adds up to 22 further groups, an Oathbreaker at 16 seconds on the first two layouts, and a King at 6 seconds from wave 14. The third layout still has its usual King at 20 seconds. Waves 15 and 18 therefore schedule two Kings. Rewards use **absolute** wave numbers. Wave 10 grants an ordinary upgrade even with an Oathbreaker present. Wave 12 grants +2 power to a chosen equipped Mythic and each subsequent third wave repeats that improvement.

## Difficulty and pact comparisons

The first three columns after wave show total HP without pacts. The remaining columns use **Adept** with the named pacts. Numbers in parentheses are total enemies including pact escorts. Drought has the same population as unmodified Adept.

| Wave | Apprentice | Adept | Master | Drought | Royal Guard | All four |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 579 | 734 | 946 | 995 | 1,251 (41) | 2,348 (45) |
| 2 | 920 | 1,158 | 1,499 | 1,567 | 1,823 (63) | 3,429 (69) |
| 3 | 1,179 | 1,561 | 2,059 | 2,097 | 2,669 (54) | 4,880 (58) |
| 4 | 2,100 | 3,074 | 4,419 | 4,119 | 4,541 (101) | 8,436 (109) |
| 5 | 2,675 | 4,539 | 7,202 | 6,152 | 6,676 (112) | 12,360 (122) |
| 6 | 3,153 | 5,913 | 10,181 | 7,991 | 9,319 (100) | 16,891 (106) |
| 7 | 5,863 | 13,025 | 24,225 | 17,628 | 18,646 (191) | 34,212 (203) |
| 8 | 7,744 | 19,558 | 38,384 | 26,469 | 27,767 (213) | 50,788 (227) |
| 9 | 8,008 | 20,209 | 41,417 | 27,268 | 30,572 (134) | 54,992 (138) |
| 10 | 12,225 | 31,000 | 61,013 | 41,803 | 45,475 (222) | 83,408 (238) |
| 11 | 16,878 | 40,697 | 77,295 | 54,870 | 58,978 (256) | 108,230 (274) |
| 12 | 16,750 | 36,598 | 67,058 | 49,373 | 53,997 (176) | 98,404 (188) |
| 13 | 22,272 | 48,229 | 85,679 | 65,086 | 70,274 (238) | 129,580 (258) |
| 14 | 36,508 | 73,547 | 127,067 | 99,350 | 108,080 (269) | 197,613 (291) |
| 15 | 36,840 | 68,469 | 114,866 | 92,426 | 102,212 (199) | 185,134 (211) |
| 16 | 46,854 | 88,389 | 144,506 | 119,337 | 130,281 (261) | 239,270 (285) |
| 17 | 58,748 | 109,798 | 176,259 | 148,295 | 160,487 (285) | 294,371 (311) |
| 18 | 57,778 | 101,472 | 159,563 | 137,071 | 150,607 (209) | 273,824 (225) |
| 60 | 781,985 | 1,191,162 | 1,514,883 | 1,541,613 | 1,700,787 (265) | 2,985,860 (289) |

- **Apprentice, Adept and Master** start with 7, 5 and 4 hearts. Their HP multipliers are 0.8, 1 and 1.3. Their speed multipliers are 0.84, 1 and 1.17. Warning times multiply by 1.16, 1 and 0.86.
- Each [pact](../../src/pacts.js) adds 35% enemy HP and 6% speed. Drought prevents between-wave healing, including the one-heart recovery every third clear. Royal Guard adds two Shield crabs to the first Ironhorn and two to each boss. Crosswind adds two Swift Duskwings per Ironhorn at 1.4× their modified speed, capped at 1,000.
- HP totals are health printed on the enemies. A nearby active Shield crab reduces damage to other types by 35% inside 145 units. Cold Iron reduces damage to Ironhorns and Hollow bows by 40%. The stronger reduction wins. An unmodified 20-power bolt deals 13 under the shield or 12 against Cold Iron, before the remaining HP limit. Slow or chill the source to disable its protection.

## Calculation order

For wave `w`, let `z = min(2, floor((w − 1) / 3))`, `d = clamp(w − 2, 0, 7)` and `e = max(0, w − 9)`. Use difficulty growth `g` of 0.013, 0.037 or 0.07 in ascending difficulty order.

1. **Run.spawn** multiplies species health by `1 + 0.25z` (Oathbreaker uses `1 + 0.85z`), the difficulty HP factor and `1 + gd² + e(0.29 + 0.028e)`. Round and cap at 95,000. The 2.7 Endless term was `e(0.45 + 0.045e)`.
2. **Campaign.spawn** applies a second multiplier. Use depth zero here on Apprentice. Imps and Duskwings get `1 + 0.025d`, other non-bosses get `1 + 0.075d`. The first Oathbreaker gets 1.19, later Oathbreakers 1.08 and the King 1.09. The old boss factor was `1.30 + 0.04d`. Round and cap again. Apply the pact bonus last with a final round and cap.
3. **Movement** multiplies species speed by the difficulty factor, `1 + 0.09z + min(0.8, 0.04e + 0.45gd)` and the 1.4 world factor. Imps and Duskwings gain another `1 + 0.026d` using zero depth for that last factor on Apprentice. Pacts apply last.

The fixed HP formulas do not use Orin’s chosen cards, damage or level. Catch-up pursuit and aim prediction do respond to Orin’s movement.

## Reproduce the spawn and reload checks

Run the following from the repository root. Set `OLD` to the root of a separate 2.7 checkout to include the original totals. Without it the script checks only 2.8. All **228** current combinations passed here, covering 19 waves, three difficulties and four pact profiles. Each synthetic checkpoint contains the full wave, with one HP removed from each foe. The check compares IDs, species, current and maximum HP, exact speed, elite status and the schedule cursor after a JSON round trip. It also checks one-heart contact, protection from a second hit and between-wave healing. This isolates save handling and spawn math. It does not establish whether a human player can survive the wave.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { Campaign } from './src/campaign.js'
import { phoneFrame } from './src/viewport.js'
import { snapshot, restore } from './src/saves.js'
import { PACTS } from './src/pacts.js'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const old = process.env.OLD ? await import(pathToFileURL(resolve(process.env.OLD, 'src/campaign.js'))) : null
const profiles = { none: [], drought: ['drought'], royal: ['retinue'], all: Object.keys(PACTS) }
const isBoss = e => e.type === 'king' || e.type === 'knight'
const sum = (list, key) => list.reduce((n,e) => n + key(e), 0)
const stats = run => run.enemies.map(e => [e.id, e.type, e.hp, e.maxHp, e.speed, e.elite])
function probe(wave, difficulty, pacts, Class = Campaign) {
  const run = new Class(777, difficulty)
  run.frame = phoneFrame(390,844)
  run.pacts = pacts
  run.wave = wave - 1
  run.startWave()
  for (const entry of run.schedule) {
    run.spawnIndex++
    assert.ok(run.spawnScheduled(entry))
  }
  const bodies = run.enemies
  const hp = sum(bodies,e=>e.maxHp)
  const bosses = bodies.filter(isBoss)
  const xp = sum(bodies,e=>isBoss(e)?6:e.points>=40?2:1)
  const flanks = bodies.length - run.schedule.length
  if (Class === Campaign) {
    run.time = run.duration
    run.elapsed = wave * run.duration
    // Leave every actor alive and wounded to distinguish reload from a fresh spawn.
    for (const e of bodies) e.hp--
    const saved = JSON.parse(JSON.stringify(snapshot(run)))
    const loaded = restore('save', saved)
    assert.deepEqual(stats(loaded), stats(run))
    assert.equal(loaded.spawnIndex, run.schedule.length)
    for (const type of new Set(bodies.map(e=>e.type))) {
      const before = loaded.player.hp = loaded.player.maxHp
      loaded.player.invuln = 0
      loaded.hurt(type)
      loaded.hurt(type)
      assert.equal(loaded.player.hp, before - 1)
    }
    loaded.player.hp = 2
    loaded.clearWave()
    assert.equal(loaded.player.hp, 2 + Number(wave % 3 === 0 && !pacts.includes('drought')))
  }
  return {
    wave, base: run.schedule.length, flanks, count: bodies.length, hp,
    boss: sum(bosses,e=>e.maxHp), xp, formation: run.formation.name,
    stats: Object.fromEntries(bodies.map(e=>[e.type,[e.maxHp,+e.speed.toFixed(1)]])),
    roster: bodies.reduce((t,e)=>{t[e.type]=(t[e.type]??0)+1;return t},{}),
    last: +run.schedule.at(-1).time.toFixed(2),
  }
}
for (const wave of [...Array.from({length:18},(_,i)=>i+1),60]) {
  const data = {wave}
  for(const mode of ['relaxed','normal','hard']){
    data[mode] = Object.fromEntries(Object.entries(profiles).map(([id,pacts])=>[id,probe(wave,mode,pacts)]))
  }
  if(old) data.old = probe(wave,'normal',[],old.Campaign)
  const {relaxed, normal, hard} = data
  console.log(JSON.stringify({
    wave,
    full: normal.none,
    prior: data.old && [data.old.hp, data.old.boss],
    packs: [relaxed.none.hp, hard.none.hp, normal.drought.hp, normal.royal.hp, normal.all.hp],
    adds: [normal.royal.count, normal.all.count],
  }))
}
JS
```
