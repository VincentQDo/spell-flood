# A boss reward you can explain after one look

[Study #131](https://git.bitsrate.com/vinceqdo/spell-flood/issues/131) · Control from 2.11.1 · Seed 777

Open [the reward playtest](https://spell-flood.vercel.app/rewards.html) directly or choose **Sandbox → Bosses → Try boss rewards**. **Back to game** returns to the title screen. The study is separate from the campaign. Switch waves to restart an example. **Current UI** shows the existing reward screen and its play button opens the original gallery. Claims on that screen are disabled. **Back to playtest** returns to the proposed choice. No answers or game progress are collected.

| Example | Shipped | Proposed |
| --- | --- | --- |
| First hunt | ![Current wave 3](wave-3-390-current.png) | ![Rod choice](wave-3-390-comet.png) |
| Fourth hunt | ![Current wave 12](wave-12-390-current.png) | ![Refining an owned power](wave-12-390-comet.png) |

Landscape comparisons for wave 3 [current](wave-3-932-current.png) and [proposed](wave-3-932-comet.png), then wave 12 [current](wave-12-932-current.png) and [proposed](wave-12-932-comet.png).

## Five-minute first-player test

Show the proposed screen first to one person and the current screen first to another. Keep the phone orientation constant for each pair. Record the wave, orientation, first tap, answers in the player's own words and any hesitation. Use portrait 390 × 844 and landscape 932 × 430. Ask before explaining anything.

1. What did killing the boss already give you? What do you still need to do? Do you have to spend anything?
2. On wave 3, pick a power. When will you see it? How long do you keep it? Which cue will you watch for in a crowd? After picking the route, identify the effect in the loop.
3. On wave 12, which Twin Comet value do you own and what would you get? Open Build before picking a route. What changed? Check again in Victory preview.
4. Try the other screen. Which choice would you prefer and why? Would needing to choose a Dash power on wave 6 bother you if you rarely dash?

## Decisions to record on the ticket

| Decision | Hypothesis | Evidence still needed |
| --- | --- | --- |
| Automatic payout, #132 | Keep a short receipt for what the boss already paid. | Player can distinguish earned points, recovered reroll and cumulative damage from a spendable item. |
| Choice order, #133 | A guaranteed Rod reward makes the first choice useful without teaching a second control. | Test the cost of removing early Dash and Starfall picks. A fixed second slot restricts players who rarely dash. If this fails, compare choosing the next empty slot before changing any rules. |
| Offered power, #134 | Show current and proposed values together for a pending improvement. Show only the equipped value after claiming. | Player correctly identifies 20.3 now and 27.3 after, and can explain the fourth-cast trigger. |

No human results yet. The four loops illustrate the trigger and payoff. Recognition amid live enemies needs a later gameplay pilot. Gate the three dependent changes separately. The two activated shrines and a spent reroll are illustrative. The second scenario is an independent rank-I build, regardless of the wave 3 choice. Its 11 previous claims and the three equipped powers come from the reproduction in #130.

## Reproduce

From the project root with dependencies installed, start the normal local server. Both pages share the offline cache. The game loads the separate reward preview only when you open it. The standalone single-file game omits the preview.

```sh
npm start -- --local --port 5141
```

In another shell run `PREVIEW=http://127.0.0.1:5141/rewards.html node tests/reward-study/check.mjs`. Optionally set `CAPTURE_DIR` to save game-only captures. The test exercises both orientations, 320-pixel-wide controls, returning to the game, all four powers, reduced motion and re-enabling motion, the reference gallery, optional blessing, both owned summaries, reset and an untouched storage marker. Touch Chromium is emulation. Physical Safari and first-time player comprehension are pending.
