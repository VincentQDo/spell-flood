# Spell Flood 2.11.1 · Legacy of the Moonwell

[Play Spell Flood](https://spell-flood.vercel.app/) · [Install on a phone](#install-and-play-on-a-phone) · [Deploy from Forgejo](HOSTING.md#deploy-on-vercel)

Guide **Orin** through 15 waves, defeat the Ash King and see how far your spell carries you in Endless. Or jump straight into **Sandbox** and try a fully upgraded build.

Both modes use the **Moonwell Rod**, one pool of 34 modifiers and the same 8192 × 6144 world. The camera follows Orin at a fixed **0.75×**. Rotate your phone to change the shape of the view. Enemies and bosses now have larger silhouettes. The thin ring at a boss’s feet shows where contact hurts.

**Practice a boss** in **Sandbox → Bosses** or jump straight to [Oathbreaker](https://spell-flood.vercel.app/?boss=knight) or [The Ash King](https://spell-flood.vercel.app/?boss=king). The quick fights give you three bolts, invincibility and no crowd. Replay or switch bosses without replacing a saved run. The solid parts of each moving boss now take projectile hits, including weapons and capes. [Compare the boss reward screens](https://spell-flood.vercel.app/rewards.html) in a separate, unsaved example.

**Tune boss sizes locally** with `npm run editor`. On the same computer, open `http://127.0.0.1:4174/admin` to compare Orin and both bosses, inspect the shot hitbox and play at the chosen size. [Workshop guide](editor/README.md)

**Coming from 2.10?** Continue your saved run with its original shrines, automatic star and reward order. A fresh Campaign introduces route choices, one active outer blessing and a choice of five fourth casts. [Review the new playtests](tests/legacy/README.md).

**Coming from 2.9?** Resume keeps your wave timers, current cards and progress. Start a fresh Campaign for kill objectives, the close-range boss bonus and new wave drafts. Walls and projectile changes apply in both modes. [See the phone tests and campaign results](tests/hunt/README.md).

**Coming from 2.8?** Continuing a saved campaign keeps the original nine-wave route, including its boss timing and victory. Start a fresh Campaign for the five boss hunts and the new rewards. [See the playtest results](tests/bounties/README.md).

**Coming from 2.7?** Export your save before updating. Old heroes and weapons convert to Orin and the Moonwell Rod. [See what carries over and how to recover your original save](docs/save-migration.md).

[Play locally](#play-on-your-phone-or-computer) · [Boss guide](#boss-guide) · [Mythics](#wave-rewards-and-mythics) · [Modifier list](#all-34-modifiers)

## Play on your phone or computer

Install [Node.js 24](https://nodejs.org/). From the source folder run `npm ci` once, then choose a command.

| Play where? | Command |
| --- | --- |
| On this computer with the default settings | `npm start` |
| On your home network | `npm run lan` |
| On your network using port 4000 | `npm run lan -- --port 4000` |

On your phone, join the same Wi-Fi and open the printed **Phone** address. Leave the terminal open. Press **Ctrl+C** to stop.

**Using the ready-to-play Local ZIP?** Extract it and double-click **Play on LAN.cmd** on Windows or run `node server.mjs --lan` in that folder. No npm install needed.

### Set your own defaults

Edit [server.config.json](server.config.json) to choose a port and allow LAN play every time. For example, use the following settings.

```json
{
  "port": 4000,
  "lan": true
}
```

Save and restart with `npm start`, or run `node server.mjs` if already built. The shipped defaults are port 3000 and local access only. Use LAN mode only on a trusted network. **Export your save before changing the address or port.** Each browser origin has separate storage.

[Hosting guide, connection troubleshooting and save transfers](HOSTING.md)

The server reads the config at startup. Run `node server.mjs --help` for one-time overrides. For a fast restart after building, run `node server.mjs --lan --port 4000`. Use the printed address on your phone. Its own `localhost` points back to the phone.

**LAN play works over HTTP.** Offline installation on a phone requires a secure origin, typically HTTPS. The server only serves files. Simulation, graphics, sound and saves all run on the device. There is no account, API or database to set up.

## Install and play on a phone

Open the hosted game over HTTPS. On the title screen, **Offline ready** means the service worker has verified the game files. Open the installed copy while connected at least once and wait for that status before disconnecting.

- **iPhone and iPad** — In Safari, use **Share → Add to Home Screen**. Enable **Open as Web App** if offered.
- **Android** — In Chrome, use **Install app** or **Add to Home screen**. The game also offers **Settings → Saves → Install game** when the browser supplies an installation prompt.
- **Fullscreen** — The battlefield adapts to the available phone viewport in portrait and landscape. The mobile camera follows your hero, and controls account for cutouts and the home indicator. Use the fullscreen button where supported. Launching the installed app from the home screen also removes the browser toolbar. The operating system controls any remaining system bars.
- **Touch** — Drag anywhere away from buttons with one thumb. Use the other to dash or cast your skill. Switching apps pauses combat.
- **Offline repairs and updates** — If a download is incomplete, tap the status below the title menu and choose **Retry download** while connected. To upgrade, stay online until the badge says **Update ready**. Close every Spell Flood tab and the installed copy. Reopen the game and check for **v2.11.1** and **Offline ready**. If the old version still appears, let the download finish before closing and reopening again.

The service worker caches the code, art, fonts, music and sound effects in Cache Storage. Saves use localStorage. Some phones give the installed app a separate storage area. Before installing, export a backup in **Settings → Saves**, then import it from the installed game's title screen if needed.

## Your first campaign

1. Select **Campaign**. Drag away from the buttons to move. Orin automatically leads the nearest visible target in range. **Fork I** gives you three bolts and **Velocity I** speeds them up. Keep moving sideways to catch enemies in the outer lanes.
2. Dash through hostile shots to reflect your spell. Two cyan wings at Orin’s feet mean Dash is ready. A perfect dodge cuts two seconds from **Starfall**’s ten-second cooldown. Cast it inside a pack to fire three rotating rings over 0.75 seconds.
3. Collect gems, choose a level-up, then take a separate upgrade for each wave you clear. Inspect your ranks in **Build**. **Test spell** shows five casts against practice targets while the battle stays paused. **Rod** explains the automatic spells and their links.
4. Beat the Ash King on wave 9, then face two stronger rematches. Refine a Mythic on wave 15 before choosing **Finish run** or **Continue to Endless**. Both choices credit one victory. Endless keeps your position, blessings, ranks and Mythics. A new Campaign starts fresh.

### The rod grows with you

| Level | Automatic unlock | How to strengthen it |
| ---: | --- | --- |
| 3 | **Backdraft** opens a gate behind the target and fires back through it. | Three combined ranks in Recall, Pierce and Velocity add an opposite gate. |
| 7 | **Comet Well** scorches up to four foes. | Three combined ranks in Blast, Ember and Power widen its crater and raise the limit to eight. |
| 10 | **Evolution** adds a power to every fourth rod cast. Pick one after your level 10 card. | Haste reaches the fourth cast sooner. Twin Comet can add a second, delayed star. |

Backdraft and Comet Well each have a five-second cooldown. The rod’s cast counter advances only on successful primary attacks. Echoes, reflected shots, skills and bonus fans leave it alone.

### Choose your fourth cast

| Evolution | What changes | Try it with |
| --- | --- | --- |
| Starcaller | An immediate meteor strikes the target and nearby enemies. | Amplify and Twin Comet |
| Stormweaver | Lightning leaps between visible foes. | Chain and Poison |
| Voidbinder | A gravity well pulls the pack into your path. | Recall and Singularity |
| Pyromancer | Crossing a burning patch ignites your bolts. | Ember and Poison |
| Frostkeeper | A burst chills the pack and suppresses shields. | Blast or Ember |

Preview before committing. Each decision lasts through Endless. Use **Sandbox → Presets** to try a different power or the original star. [Compare release poses](art/legacy/evolutions).

### Which upgrade should I take?

- **For packs**, take Fork. Every rank after the first adds a lane while keeping a center bolt aimed at the target. Even fans alternate the extra side. In a wall of enemies, going from three lanes to four can put Blast on a whole new row.
- **For a lone boss**, try Power or Haste. Each adds 12% of the base damage or cast rate per rank. If the side bolts miss a distant target, those upgrades still improve the center lane.
- **For a return path**, pair Blast with Recall. Each bolt explodes on impact, turns back and can explode again. Add Pierce to hit each foe once on each leg. Sidestep after firing to sweep the return through a different pack.

An attack carries its learned effects together. Bolt colors combine Ember, Frost, Chain and Poison. Triggered effects appear on contact. Starfall and reflected fans use your build too. At Fork V, Mirror Universe and Temporal Echo produce **28 bolts** across two releases. When the projectile pool fills, primary fire waits for the entire fan. Radial casts can merge adjacent rays and preserve their combined power.

[Rod diagrams, damage comparisons and reward examples](docs/rod-balance.md)

### Difficulty and pacts

Choose **Settings → New run difficulty** before starting. Apprentice gives seven hearts and longer warnings. Adept gives five. Master gives four, with faster and tougher enemies. On Adept and Master, wait for an aimed attack to lock before changing direction.

For extra pressure, open **Orin** on the title screen. Each optional pact adds 35% enemy health and 6% speed. The bonuses below add together. Changes apply to the next new Campaign.

| Pact | Challenge | Extra kill XP and points |
| --- | --- | ---: |
| Crosswind | Swift Duskwings flank Ironhorns. | 10% |
| Royal Guard | Shield crabs escort bosses and the first Ironhorn of each wave. | 10% |
| Cold Iron | Ironhorns and Hollow bows resist 40% of damage until slowed or chilled. | 15% |
| Drought | Between-wave healing stops. Collect hearts and visit Sunpetal Vale during battle. | 15% |

## Taking cover

The five gates, standing masonry, stone plinths and large pillars block movement and bolts. Check the pale shapes on the world map. Ground markings, low rubble, plants and glowing shrine centers stay open. At close range a stone edge glows gold, or turquoise if you have Ricochet.

- Drag along a face to slide past it. Dash stops at stone. Leave room to turn.
- Take cover from arrows and charges. Their warning lines stop at the wall. Ground strikes and area effects can reach around it.
- Try **Pierce + Blast + Ricochet + Recall**. Lure a pack between Orin and the Moonwell gate just north of spawn. Piercing bolts hit on the way out, detonate against stone and can hit the pack again after bouncing. Keep the path back to Orin clear.
- A rear gate for Backdraft or Moon Gate opens on the same side of a wall as its target.

## Escaping a pack

[See the mobile playtest and comparison with 2.9.0](tests/pursuit/README.md)

Enemies walk in from beyond the camera at their own speed. Pulling away never speeds them up. You can outrun ordinary packs, then double back for the gems. Watch for marked charges, Swift elites and optional speed pacts. A caster you leave offscreen can finish an attack it already warned you about.

**Shield crabs** first appear one at a time on wave 7. Royal Guard can bring escorts earlier. The blue ring protects *other enemies* inside it, reducing their damage taken by 35%. The effect never stacks. Shoot the crab from outside the ring. Pierce can reach it through the pack.

- **Slashed shield** — Starfall slows every visible crab and disables its shield for four seconds, even through a crowd. Chill also shuts it down while active.
- **Cracked shield** — At half health the shield breaks for good.

## Boss guide

Fill the kill bar to clear an ordinary wave. Every third wave, filling it summons a boss. Follow the gold edge marker and distance readout, then defeat the boss to clear the wave immediately. Get within **4 m** to deal **15% more damage to the boss**. Look for the gold +15% DMG indicator. Remaining enemies flee without granting XP, points or kills.

| Waves | First clear | Second clear | Summon boss |
| --- | ---: | ---: | ---: |
| 1–3 | 35 | 55 | 12 |
| 4–6 | 90 | 105 | 24 |
| 7–9 | 175 | 200 | 44 |
| 10–12 | 215 | 230 | 45 |
| 13–15 | 240 | 250 | 65 |

In Endless, reach the goal **and defeat every boss**. The goal starts at 255 and grows by five each wave up to 320. A lone boss appears halfway through the goal. Pairs arrive at one third and two thirds.

On Adept and Master from wave 12 onward, boss charges and marked ground attacks, including Crown Orbit, take **two hearts**. Shots and ordinary contact still take one. Wards absorb a full hit. Apprentice keeps one-heart hits. A frozen boss gets a short break between freezes. Chill still works.

| Wave | Watch for | What to do |
| ---: | --- | --- |
| 3 | **Oathbreaker** alternates a charge and an arrow fan. | Step across the marked lane, then close in during recovery so several bolts connect. Keep Dash ready for the fan. |
| 6 | **Oathbreaker** follows the charge with Shield Flare. Five rays aim ahead of your escape. | Wait for the second warning to lock, then reverse direction. Below half health the fan shifts sides. Read the new lines each time. |
| 9 | **Ash King** opens with Crown Orbit, then fires arrows and charges. Below half health he opens with meteors and reverses the orbit. | Move into the clear center, leave the outer circle or follow the gap in the red ring. The sweep lasts 2.4 seconds. Use the 1.3-second recovery for Starfall. |
| 12 | **Oathbreaker Ascendant** trades every other flare for a line of eruptions along your path. | Wait for the circles to lock, then step across the line. |
| 15 | **Ash King Reborn** adds a five-circle fault line and a faster volley. Below half health he strings meteors, charges and the reversed sweep together. | Keep a clear route to the side. Save Dash for the charge and brake inside the crown’s safe hub. |

[Compare enemy sizes](tests/orin/silhouettes.png) · [See the boss poses and Crown Orbit path](tests/orin/bosses.png)

## Wave rewards and Mythics

Every wave gives a choice that lasts **for the rest of this run**, including Endless. Clearing a wave pulls in outstanding XP first. Finish any level-up choices, take your wave reward, then move or dash when ready.

**Ordinary clears** usually offer an attack rank, a survival or movement rank, and a third choice tailored to your build. When possible, that third choice finishes a side spell link that needs one more rank. If one group runs out, another Normal can fill its place. Rares and improvements to equipped Mythics fill later gaps. Rod Mastery grants 1% base rod damage when all those pools are empty.

**Every hunt** opens a chest automatically. The Boss Sigil adds **8% to all damage** for the run. Five stack to +40% through Endless. Check your total in **Build → Boss Sigil**. Each boss kill also grants 1,000 bonus points and restores one spent reroll, up to three. The clear heals one heart. On the wave before a hunt and on the hunt itself, get one extra heart if your health is still at or below half your maximum, rounded up. Drought blocks both heals.

**Waves 3, 6 and 9** each offer a new Mythic. When possible, the choices include a Rod, Dash and Starfall option. **Waves 12 and 15** let you refine one of your three Mythics. Ranks II and III each add 35% of the original power, rounded to the nearest point. You can focus both upgrades on one Mythic or split them. Later ranks add two power each.

**After the chests on waves 3, 6, 9 and 12**, choose one of two paths for the next three waves. Siege puts ranged foes on opposing flanks. Use stone for cover. Stampede adds charging packs. Leave room for a sidestep. Corruption marks poison pools. Move before the ring closes or kill its caster. Your path favors certain upgrades and never locks the rest of the pool.

**Endless** starts on wave 16. Crossfire, Breakers and Blight rotate every five waves. Check Build for the active condition and the next landmark. Every boss still gives points and a reroll if you have room. Finish the whole wave to take the regular reward, with another Mythic refinement every third wave.

| Mythic | Trigger | Rank I effect |
| --- | --- | --- |
| Twin Comet | Every fourth rod cast | A 20.3-power star lands after 0.35 seconds, even before awakening. |
| Moon Gate | Every fifth rod cast | An 11-power fan fires back through the target. |
| Thunderpath | Dash through enemies | Strike up to six foes for 35 power and slow them for one second. |
| Second Light | Perfect dodge | Fire a 14-power fan at the nearest foe once per dash. |
| Crown of Embers | Starfall | Add a fourth rotating pulse at 0.75 seconds with 15 power per bolt. |
| Winter Halo | Starfall | Hit up to eight nearby foes for 40 power and chill them for 1.5 seconds. |

## Levels, gems and guaranteed rewards

In Campaign, defeated enemies drop XP gems. Get close to draw them in, or keep dodging and the gems will come to you. Clearing a wave collects the remaining gems. Ordinary gems give 1 XP, tougher enemies worth at least 40 points give 2, and bosses give 6. On ordinary waves, every seven kills grant 1 extra XP immediately. Collect any level-ups first, then choose your wave reward.

Start at level 1. The next level costs **14 + 4 × your current level** XP, capped at 94 XP. Combat pauses for the choice. Pick one card to equip it immediately. Each run starts with **three rerolls** for level offers. A reroll preserves every card’s rarity and favors different cards when possible. The special pick-any and take-all rewards skip rerolls.

Open **Grimoire → Odds** to see the odds and milestones.

### Odds per regular offer

The first card rolls for rarity once. The other two cards are Normal while available. Each milestone replaces the random roll with a guarantee. Reroll to change the options within their tiers.

| Level reached | Normal | Rare | Unique |
| --- | ---: | ---: | ---: |
| 2–10 | 90% | 9% | 1% |
| 11–25 | 86% | 12% | 2% |
| 26–50 | 81% | 16% | 3% |
| 51–75 | 75% | 20% | 5% |
| 76+ | 70% | 23% | 7% |

### Milestones

When milestones overlap, use the last matching row.

| Level reached | Guaranteed reward |
| --- | --- |
| Levels ending in 5 | One Rare option |
| Level 5 only | Choose **one** of two different Rares and one Normal while available. |
| Multiples of 10 | One Unique option |
| Multiples of 50 | Choose any remaining Unique |
| Multiples of 100 | Equip all remaining Uniques |

Each offer uses distinct cards. Maxed ranks and collected Uniques leave the pool. If a tier runs out, the game fills open slots from available tiers. You may see fewer than three cards near completion. After you max every rank, XP continues to count without interrupting combat for empty rewards.

## All 34 modifiers

Open the XP bar to inspect ranks during a run, or see the catalog in the Grimoire. Normal upgrades raise stats. Rares change how your spells travel or hit. Every Unique has one rank and can coexist with every other Unique.

### Normal

| Modifier | Max rank | Effect |
| --- | ---: | --- |
| Power | 10 | +12% damage per rank. |
| Haste | 8 | +12% cast rate per rank. |
| Velocity | 5 | +15% bolt speed and +5% range per rank. |
| Amplify | 5 | +15% bolt width and +5% explosion radius per rank. Wider hits help Pierce. Requires an explosion source for the radius bonus. |
| Critical Strike | 10 | +5 percentage points of critical chance per rank. |
| Precision | 5 | Add 0.25× damage per rank to the base 2× critical multiplier. New offers require at least 15% critical chance, including Celestial Rain. |
| Vitality | 5 | Gain a maximum heart and heal one heart. Drought blocks between-wave healing. |
| Agility | 5 | +10% movement speed per rank. |
| Quickstep | 5 | −10% dash cooldown per rank. |

### Rare

| Modifier | Max rank | Effect |
| --- | ---: | --- |
| Fork | 5 | Fire three bolts at rank I, then one more per rank up to seven. |
| Recall | 1 | Turn back toward the moving hero after a hit or at the edge of a flight. |
| Pierce | 1 | Pass through enemies and strike each once per leg. |
| Blast | 5 | Explode on impact. Ranks widen the blast. In Campaign, overlapping explosions on the same foe deal 25% splash damage for 0.15 seconds after the first. |
| Chain | 5 | Jump to one additional nearby enemy per rank. |
| Ricochet | 5 | Each rank adds one bounce. Walls reflect at full power. A hit or range limit can redirect to a fresh nearby enemy at 65% power. Pierce delays redirects until range. |
| Homing | 3 | Steer toward enemies. Chain lightning that jumps to a marked enemy splits into three rays. |
| Frost | 5 | Chilled foes take 20% more damage in Campaign and 50% more in Sandbox. Each rank adds 12 percentage points of freeze chance. |
| Ember | 5 | Ignite targets. Burn damage increases with rank. |
| Poison | 5 | Stack up to three doses of venom. Higher ranks strengthen each dose. |
| Fragmentation | 3 | Release two short-lived shards per rank when a bolt breaks. |
| Orbit | 5 | Add one star per rank circling your hero. |
| Knockback | 3 | Push moving enemies farther with each rank. Bosses resist displacement. |

### Unique

| Modifier | Effect |
| --- | --- |
| Mirror Universe | Fire a matching volley behind you. |
| Temporal Echo | Repeat the volley after 0.3 seconds at 60% power. |
| Singularity | Pull enemies into explosions. Supplies a small blast without Blast. |
| Corpse Detonation | Defeated enemies damage their neighbors. |
| Absolute Zero | Frozen enemies shatter into five ice shards on death. Adds 20 percentage points to freeze chance, up to 80% with Frost V. |
| Inferno | Spread fire from burning enemies. Can ignite one hit in three without Ember. |
| Overcharge | Every fifth volley deals triple damage. |
| Vampirism | Heal one heart per 600 actual damage while wounded, with an eight-second cooldown in Campaign and three seconds in Sandbox. |
| Phantom Trail | Leave damaging afterimages along the flight path. |
| Celestial Rain | Gain 5 percentage points of critical chance. Critical hits call down a strike from above. |
| Chain Reaction | Enemies killed by explosions trigger a secondary blast. Supplies a small blast without Blast. |
| Event Horizon | Returning bolts circle Orin once. A third can return without Recall. Fragmentation releases shards when the orbit ends. |

## Sandbox

A fresh Sandbox opens with **Boomerang**, invincibility and both automatic spells. Try the return path immediately. Tap **Presets → Edit ranks** and remove Pierce to see how the bolts turn at the first enemy. Add it again and move sideways as your volley returns. **Presets → Mythics** lets you test up to three boss rewards together.

- Choose from ten presets, including **Phantom Tide** and **All 34 max**. **Apply & play** changes the current build. Changing threat or crowd size shows **Restart & play** instead.
- **Training** holds pressure at one. **Onslaught** and **Cataclysm** increase it every 12 and 9 seconds respectively, up to five. Turn off **Invincible** to see how long you survive.
- **Boss bounties** grant 1,000 bonus points, heal one missing heart and immediately ready Dash, Starfall and Nova. Onslaught and Cataclysm bosses resist rapid bursts in the opening seconds. Training keeps its original durability.
- **Crowd** offers Auto, 100, 200 or 500. **2K crowd** is an additional stress setting. These control population. The **in view** counter counts living, active enemy centers inside the camera. Your position, screen shape and kill rate affect that number.
- **Nova** fires your build in rings. Tap the clock for 0.35× speed. **Pause → Report** shows damage, defeats and reactions. Photo mode can step through the action and save a PNG.

## Map and navigation

Tap the minimap or press **G** to open the world map. Pick a shrine for guidance. Campaign, Sandbox and Photo mode use the same fixed zoom. Pinching, scrolling and old zoom preferences leave the battlefield scale unchanged.

Visit all four outer shrines, then return to the Moonwell. Each outer shrine heals up to two hearts, refreshes your skill and any Nova cooldown, grants 1.5 seconds of protection and releases a damaging pulse. In a fresh Campaign the first outer shrine equips its blessing. Other visits unlock alternatives. At a boss chest you can switch once to another discovered blessing. Only one outer blessing applies at a time. Moonwell pulses work alongside it. Sandbox and older campaigns keep the original cumulative bonuses and timed Sunpetal healing.

| Shrine | Direction from the Moonwell | Blessing |
| --- | --- | --- |
| Thornveil Wood | Northwest | Walk 20% faster. |
| Glimmerfen | Northeast | Recharge your hero skill 50% faster. |
| Cinder Scar | Southwest | Deal 20% more damage. |
| Sunpetal Vale | Southeast | Recover one heart once per wave when alive at half health or less. |
| Moonwell Crossroads | Center, after all four | Fully heal, release a large pulse and gain another star pulse every 15 seconds. |

## Controls

| Action | Keyboard | Pointer or touch |
| --- | --- | --- |
| Move while Orin auto-aims | WASD or arrows | Drag away from buttons |
| Dash in your facing direction | Space or Shift | Tap Dash |
| Open or close My build | Q | Tap Build or Back |
| Cast Starfall | Z | Tap the skill emblem |
| Pick a level or wave card | 1, 2 or 3 on the current page | Tap a card |
| Inspect modifiers | Tab to the XP bar and press Enter | Tap the XP bar |
| Open Sandbox or set up a build | F2 | Choose Sandbox or tap Presets |
| Select a Sandbox preset | 1–9, 0 | Tap a preset |
| Cast Nova in Sandbox | Enter | Tap Nova |
| Take a Sandbox photo | C, then Save PNG | Tap the camera, then Save PNG |
| Open or close the world map | G | Tap the minimap or Resume |
| Pause or resume | Esc or P | Tap pause or Resume |
| Restart a campaign | R, then confirm | Pause, then Restart |
| Mute or toggle fullscreen | M or F | Title screen icons |

**Settings → Controls** lets you reassign movement, dash, build, skill and pause. Choosing an assigned key exchanges the bindings. Arrow keys, Shift and Escape always work. **Settings → Auto skill** casts when the skill is ready and enemies are present. Nova remains manual.

## Graphics and sound

**Auto** targets 60 FPS. On phones it uses hardware WebGL 2 when available, with a 540–720p pixel budget. **GPU** requests full effects with a 1080p budget. **Full** uses Canvas with a 720p budget. **Fast** reduces effects and uses a 540p budget, keeping hardware WebGL 2 on phones that support it. All four show the same area of the map.

If the game seems stuck at 30 FPS, turn on **Settings → Show FPS**. Wait up to three seconds for **Browser** to show the animation rate in the menu. Play for a few seconds, then pause and reopen Settings to compare it with **Combat**, the most recent second of play. The game measures both locally. If both are near 30, try turning off Low Power Mode under **Settings → Battery** on iPhone, then reopen the game and measure again. Safari controls how often it offers a frame. If Browser is near 60 and Combat is much lower, try **Fast**. The in-game counter shows the active renderer and resolution.

The simulation runs at 60 ticks per second. The rendering goal is 60 FPS with 100–200 visible enemies, with 500 as a stress test. The shared cloud machine fell short using software Canvas. **Physical phone and hardware GPU verification remains open.** [Read the measurements and reproduce the checks](tests/orin/scale-and-load.md).

In **Settings → Sound test**, replay a warning on Mobile, Balanced and Cinematic to compare the mixes. Music and effects have separate volume controls. Touch devices with vibration support offer optional haptics. **Reduced motion** softens movement effects.

## What carries over

**Grimoire → Records** separates Campaign scores by difficulty and exact pact set. Campaign score freezes at victory. Continuing adds a separate Endless total, deepest wave and highest completed landmark. Old totals with unknown pacts stay in Legacy. Finishing a run shows the attack that ended it and a report with whole-run damage and a graph of recent activity.

**Recent runs** remembers ten resolved attempts in order on this device. Retry starts a new run from wave 1 with the same seed, difficulty and pacts under the current rules. Practice opens a temporary Sandbox copy with your evolution, ranks and Mythic improvements. Both side spells are available. Sigils, pacts, route and shrine bonuses stay in Campaign. Editing or leaving practice preserves both save slots.

**Collection** lists each modifier, Mythic, enemy, reaction and feat. Read counters before you meet a monster. The percentage reflects the current catalogue, so it can fall when more entries arrive. Earned entries stay earned. Choose **Orin → Looks** to preview and equip rewards.

| Feat | Reward |
| --- | --- |
| Earn a boss bounty | Bronze rod finish |
| Win a Campaign | Ascended crown |
| Lose no hearts during a Campaign Ash King duel | Golden spell trail |
| Trigger 500 reactions across campaigns and continuations | Prismatic projectiles |
| Win with all four pacts | Eclipse Orin |
| Clear Endless wave 30 | Celestial casting |

Looks, records and discoveries have no combat bonus. Every fresh run starts with Fork I and Velocity I.

## Saves and updates

Campaign and Sandbox save separately in localStorage during play, on pause, when backgrounded and at key decisions. Campaign keeps the battle and pending rewards. Sandbox keeps Orin’s position, build, cooldowns, shrine progress and boss state. The surrounding crowd reforms on resume.

Use **Settings → Saves → Export save** before switching devices, changing address or port, clearing site data or updating. Import from the title screen. Confirming an import replaces local progress and settings. Private browsing, a full device or blocked storage can prevent progress from persisting.

A 2.11 export includes the journal and both checkpoints. Keep it for the current version. If you need to roll back, use **Export pre-2.11 backup** where available or the backup made before updating. Version 2.10 cannot read the new decisions or journal. [Offline upgrade rehearsal](tests/legacy/README.md).

On conversion, the game keeps a recovery copy when storage permits. Download it from **Export old save** on the notice or **Settings → Saves → Export pre-2.8 backup**. Keep a current export too. Converted saves retain historical records and map retired ranks into the current pool. An existing temporary bonus can finish its old duration. New Unique choices grant only their stated ability. [Migration details and rollback steps](docs/save-migration.md)

## Development and verification

Use Node.js 22.12+ or 24 and npm. Run `npm ci`, then `npm run dev` for Vite with live updates. The development server uses a separate port and skips the service worker. The game uses Phaser 3.90 with WebGL 2 and Canvas rendering.

| Command | Purpose |
| --- | --- |
| `npm run build` | Generate the static site, art packs and offline files in `dist/`. |
| `npm run preview` | Preview the most recent build locally. |
| `npm run package:local` | Prepare `release/Spell-Flood-Local/` with LAN sharing off by default. |
| `npm run bundle` | Build the site and the portable `release/Spell-Flood.html`, including assets and notices. |
| `npm run ci` | Build, run the simulation and hosting tests, then verify the offline inventory. |
| `npm run verify:deploy -- https://spell-flood.vercel.app/` | Compare the local build with the anonymous production responses. |
| `npm test` | Check simulation, camera, progression, rendering, saves and migration. |
| `npm run test:local` | Test the Node server after a build. |
| `npm run test:rod` | Compare the starter with Fork, Haste and Power against several targets. |
| `npm run test:bosses` | Verify boss warnings, phase changes, hit geometry and checkpoint continuity. |
| `npm run test:pursuit` | Check the first crab hint, touch Starfall and a saved suppression effect against a running local build. |
| `node tests/mobile-cadence.mjs` | Replay uneven, 30 Hz and 120 Hz browser timing against a running build. Check the Settings readout and battery hint. |
| `node tests/mobile-render.mjs` | Check mobile Auto, Fast, rotation and photo export on Canvas and software WebGL against a running build. |
| `node tests/hunt-mobile.mjs` | Check touch collisions, Ricochet, boss tracking and save continuity against a running build. |
| `node tests/hunt-balance.mjs 2100 40` | Replay 40 seeded phone campaigns and print one JSON record per run. |
| `npm run test:pressure` | Simulate Campaign runs with different movement policies. |
| `npm run test:upgrade -- /path/to/2.7/dist` | Check offline updates and rollback against a separately built 2.7 site. |
| `npm run test:journal` | Exercise records, practice, retries and looks on six screen sizes against a running build. |
| `npm run test:crowd` | Exercise Sandbox through the browser against a running server. Set `PREVIEW` for another URL and `CHROMIUM` for a custom browser path. |
| `node scripts/moonwell.mjs --report` | Regenerate the runtime art packs and write their inventory to `release/moonwell-selection.json`. |

Merge reviewed changes on Forgejo. The GitHub mirror passes `main` to Vercel, which runs `npm run ci` before publishing. To playtest before merging, use a [preview branch](HOSTING.md#playtest-a-branch-on-vercel). For self-hosting, publish the entire `dist/` folder together over HTTPS. Serve `sw.js` as JavaScript with revalidation and `manifest.webmanifest` as `application/manifest+json`. Use a stable address to keep local saves accessible. See the [hosting guide](HOSTING.md) for Vercel and the [desktop notes](desktop/README.md) for Electron on Windows.

[Campaign balance checks](tests/orin/README.md) · [Scale and load checks](tests/orin/scale-and-load.md) · [Rod measurements](docs/rod-balance.md) · [Save migration](docs/save-migration.md)

## Credits and licenses

The game develops the Boomerang concept from the supplied Spell Engineer proposal. OpenAI image generation produced the original night and dawn illustrations. The [editable art sources](art/) draw the pixel sprites, arenas, spell atlas, perk icons and skill emblems. The interface lettering, icons and combat effects are drawn in the source modules.

**Music** — Sound created four original instrumental tracks for the title (`moon.mp3`), campaign (`fight.mp3`), Sandbox (`eclipse.mp3`) and post-victory waves (`rift.mp3`).

**Effects** — The [Resonance bank](art/resonance/README.md) layers three new original Sound recordings with material from the earlier two Sound recordings. Its 297 playable variations use custom edits, filtering, mixing and in-game stereo placement. The book and recruitment sounds use three samples from Kenney.nl’s [50 RPG Sound Effects](https://opengameart.org/content/50-rpg-sound-effects) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Phaser and EventEmitter3 use the MIT license. Jersey 10, Silkscreen and Space Grotesk use the SIL Open Font License 1.1. See [third-party notices](public/NOTICES.txt) for the complete license texts and individual sample names.
