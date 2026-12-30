# Orin Reforged · device sign-off

**Pending physical testing.** Copy this sheet for each release candidate. Mark each row **Pass**, **Fail**, **Blocked** or **Unsupported**, with a link to its evidence. Leave the issue open for missing devices, missing measurements and unresolved failures. Record a retest against a new revision separately.

## Session record

| Session | Model and GPU | OS, browser version | Browser or installed | CSS viewport, orientation, DPR, refresh Hz | Renderer, backing pixels | Battery, charging, power mode, temperature |
| --- | --- | --- | --- | --- | --- | --- |
| iPhone · Safari | | | browser | | Auto | |
| iPhone · Home Screen | | | installed | | Auto | |
| Android · Chrome | | | browser | | Auto | |
| Android · Home Screen | | | installed | | Auto | |
| Desktop | | | browser | 1920 × 1080 | hardware WebGL 2 | |

Record date, tester code, build commit, displayed version, first-line revision from `dist/sw.js`, test origin, seed from the export, difficulty, pacts, mix, graphics setting and Auto Starfall. Export before changing origin or installing. Use a dedicated test profile. Keep player backups private and attach only synthetic examples. Use a stable HTTPS origin for phone installation and offline updates. Plain HTTP on a trusted LAN is suitable for the separate connectivity test.

**Existing evidence** · [Measured silhouettes and software timing](scale-and-load.md) · [Boss pose and safe-gap sheet](bosses.png) · [Wave budgets](wave-stats.md) · [2.7 scripted baseline](pressure-27.json) · [2.8 scripted traces](pressure-28.json.gz) · [Rod comparisons](../../docs/rod-balance.md) · [Recovery guide](../../docs/save-migration.md) · [Earlier audio observations](../resonance.md)

## [#38 · Touch and visibility](https://git.bitsrate.com/vinceqdo/spell-flood/issues/38)

Use both phone families in both launch modes. Cover 320 × 568, 360 px portrait, 390 × 844, 844 × 390 and desktop across Canvas and WebGL where supported. Label any emulated sizes. Repeat with browser bars extended, larger system text, safe-area cutouts, reduced motion and sound muted. Capture touches and frame timing for any stutter in a separate reproduction.

- [ ] Drag slowly along each diagonal, circle at full speed, reverse across a locked charge lane and follow the map into a corner. Vary stick distance. Verify gradual speed, smooth camera motion, buffered Dash and immediate steering after it.
- [ ] Keep the steering thumb down. Tap Dash, Starfall and Build with the other thumb. Release each finger first in separate attempts. Add a third contact, cancel a drag with an OS gesture, then return. No pointer theft, phantom actions or stuck stick. Verify button centers and edges, and list targets smaller than 44 × 44 CSS px.
- [ ] Track a shrine on the map and return. Check both modes, Photo, Continue and Retry at 0.75×. Try a second terrain touch, pinch, wheel and old shortcuts. Browser accessibility zoom still works. No in-game zoom controls or prompts remain.
- [ ] Rotate while dragging, dashing, viewing a reward and during a boss warning. Pause, inspect **Build → Test spell**, return, background, lock, unlock and reopen. Movement resumes only after fresh input. Check keys and pointers release. A tap in combat cannot pick a newly opened reward. A double tap cannot select the next hand.
- [ ] With full effects and both thumbs on screen, point out an escape route during the wave 3 charge, wave 6 five-ray Shield Flare, wave 9 Crown Orbit and two overlapping Endless threats. Repeat muted and with reduced motion. Record the warning, obscuring element, direction and outcome of each miss.

| Session and size | Gesture or threat | Expected and observed | Clip with touch positions, frame times | Result |
| --- | --- | --- | --- | --- |
| | | | | |

## [#39 · Frame timing](https://git.bitsrate.com/vinceqdo/spell-flood/issues/39)

**Score each 100 and 200 case separately.** Warm up first, then collect three uninterrupted samples of at least 60 seconds each, including a warm-device repeat. Use Auto on phones. Confirm hardware WebGL 2 at 1920 × 1080 on desktop. Keep normal HUD, sound, controls, damage, drops, saves, warnings and 0.75× projection. Turn off recording while timing. Record first-use hitches separately. Repeat rotation separately if it interrupts play.

1. In Sandbox enable Invincible, Cataclysm and Chaos, disable 2K crowd and slow motion. Choose 100, then 200. Run **Phantom Tide** and a separate **Edit ranks** case with Fork V, Recall I, Pierce I, Blast III, Chain III and Echo I. For the latter add Twin Comet, Moon Gate and Crown of Embers. Check the selections before every run.
2. Move continuously in a square, changing direction every 1.3 seconds. Cycle Starfall, Dash, Nova, Dash as available. Collect drops and observe kills and replacement waves. Record input delay and missing projectiles during a separate visual pass. Also run the controlled dense fixture. Label **All 34 max**, **500** and optional **2,000** separately as stress data.
3. Count only living, active enemy centers inside the projected rectangle. Exclude arrivals. Record total population and visible counts separately. A 100 setting with 75 active on screen misses the density criterion. Score every sample independently. Report insufficient density even when the frame rate is high.

**Pass per sample** requires mean ≥59 FPS, p95 interval ≤18.5 ms and ≥95% of all frames meeting **both** ≤18.5 ms and ≥95% of target active on screen, meaning ≥95 or ≥190 enemies. Keep the unrounded thresholds. Report all repeats, p99, worst, misses, per-surface time and reduced-resolution time. Report slow simulation, growing backlog or skipped warnings as separate failures. Do not average away a failed device or repeat.

### Reproducible Chromium checks

Serve the built site with `node server.mjs`. Set `PREVIEW` to the printed address. Set `CHROMIUM` if the local executable differs. These examples use a desktop with a display. Check the renderer in the trace. Removing `DESKTOP` runs Chromium phone emulation.

```sh
export PREVIEW=http://127.0.0.1:3000/
for build in 8 heavy; do
  HEADED=1 DESKTOP=1 GRAPHICS=gpu PRESET="$build" SAMPLES=100,200 \
    SAMPLE_SECONDS=60 REPEATS=3 STRICT_FPS=1 TRACE="live-$build.json" npm run test:crowd
done
for repeat in 1 2 3; do
  env HEADED=1 GRAPHICS=gpu COUNTS=100,200 SECONDS=60 STRICT_FPS=1 \
    TRACE="dense-$repeat.json" node tests/moonwell-performance.mjs
done
```

The [live driver](../steel-crowd.mjs) uses the production controls and counts saves and audio cues. The [dense driver](../moonwell-performance.mjs) runs a separate Vite fixture without saves. Its results are diagnostic. [Dense](ori-dense.json), [live](ori-live.json) and [heavy](ori-heavy.json) cloud traces show a software rendering shortfall. Phone timing still requires actual devices.

### Physical phone trace

Connect Safari Web Inspector or Chrome remote inspection to the phone. Use an isolated test run. After warming up, run the following snippet in the game's page console with 100 or 200 as the last argument. It attaches to the [per-frame observer](../../src/engine.js) for one sample. Start moving during the five-second lead-in. Keep the page foregrounded, avoid breakpoints and close timeline recording. Copy the summary and export `JSON.stringify(window.orinTrace)` before repeating. Reload to cancel an interrupted sample. If inspection is unavailable, mark numerical evidence pending. The HUD alone cannot show percentile timing.

```js
((target) => {
  if (window.spellFloodFrameProbe) throw Error('A probe is already running')
  const startAfter = performance.now() + 5000
  const frames = []
  const surfaces = {}
  let start, last, initial
  window.spellFloodFrameProbe = (_, sim, run, scene) => {
    const now = performance.now()
    if (now < startAfter || !run.sandbox) return
    if (last === undefined) {
      start = last = now
      initial = { sim, kills: run.kills, casts: run.casts, seed: run.seed }
      return
    }
    const dt = now - last
    last = now
    const v = run.view
    let alive = 0, active = 0, hostile = 0
    for (const e of run.enemies) {
      if (e.hp <= 0) continue
      alive++
      if (!e.approaching && e.x >= v.x && e.x <= v.x + v.w &&
          e.y >= v.y && e.y <= v.y + v.h) active++
    }
    for (const shot of run.shots) if (shot.hostile) hostile++
    const surface = scene.outputCanvas.width + 'x' + scene.outputCanvas.height
    surfaces[surface] = (surfaces[surface] || 0) + dt
    const fx = scene.fx.length + scene.heroFx.length + scene.elementFx.length + scene.spells.length
    frames.push({ dt, active, alive, hostile, friendly: run.shots.length - hostile,
      fx, surface, scale: v.zoom, backlogMs: scene.api.motion.elapsed * 1000 })
    if (now - start < 60000) return
    delete window.spellFloodFrameProbe
    const sorted = frames.map(f => f.dt).sort((a,b) => a - b)
    const n = sorted.length
    const q = p => sorted[Math.ceil(p * n) - 1]
    const both = frames.filter(f => f.dt <= 18.5 && f.active >= 0.95 * target).length / n
    const fps = 1000 * n / (now - start)
    const summary = { target, seed: initial.seed, durationMs: now - start, n, fps,
      p95: q(.95), p99: q(.99), worst: q(1), misses: sorted.filter(t => t > 18.5).length,
      simultaneousPct: 100 * both, surfaceMs: surfaces, fixed: frames.every(f => f.scale === .75),
      casts: run.casts - initial.casts, kills: run.kills - initial.kills,
      steps: Math.round(60 * (sim - initial.sim)), maxBacklogMs: Math.max(...frames.map(f => f.backlogMs)),
      timingPass: fps >= 59 && q(.95) <= 18.5 && both >= .95 }
    window.orinTrace = { summary, frames }
    console.log(JSON.stringify(summary))
  }
})(100)
```

| Session, target, preset, repeat | Seconds and active count | FPS, p95, p99, worst, misses | Joint % | Backing pixels and seconds reduced | Steps, backlog, kills, casts, projectiles, FX | Raw trace and result |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

For a miss, profile a separate reproduction against the 16.67 ms frame budget. Check simulation and grid, fill and batches, atlas uploads, HUD, audio, saves and garbage collection. Repeat Build previews, suspend and restore the app, check WebGL context recovery and compare memory after the same route twice.

## [#53 · Listening and haptics](https://git.bitsrate.com/vinceqdo/spell-flood/issues/53)

Use the Mobile mix on both phones. Record music, effects and system volume, output and mono setting. Compare built-in speakers, mono playback and headphones at a comfortable volume. Spot-check Balanced and Cinematic. Use **Settings → Sound test**, then confirm under live music at 100 and 200 active enemies and separately at 500 stress. Record any missing transient, clipped peak, masking tail or delayed warning with its wave and build.

| Cue | What to verify | Speakers | Mono | Headphones | Dense combat and notes |
| --- | --- | --- | --- | --- | --- |
| Starter, fourth awakened beat, Backdraft | One release for three bolts, recognizable star and gate | | | | |
| Starfall, Blast, dense Recall | Impact stays clear without a repeated peak per target | | | | |
| Ordinary rank, Mythic, boss entry, perfect dodge | Identify each cue with music playing | | | | |
| Charge lock | Name the threat before release | | | | |
| Shield Flare | Identify the second warning after charge | | | | |
| King phase change and Crown Orbit reversal | Identify the transition and the sweep | | | | |

- [ ] Ask a second person to shuffle the three threat examples without showing the screen or names. Record the listener's first answer and whether there was time to react. Keep misses. Repeat visually with sound off and reduced motion. Confirm the cue never changes the damage window.
- [ ] Verify vibration starts off. Opt in where supported. Check one pulse per action, no per-victim buzzing and silence after pause. Mark unsupported vibration explicitly. Interrupt with another audio app, rotate, lock, resume and cold-open offline. Listen for doubled music, queued effects or missing cues.
- [ ] Attach the most distracting case and reproduction steps. Compare [mix tests](../resonance-mix.mjs), [voice priorities](../../src/sound.js) and [haptic rules](../../src/audioPreferences.js). Keep measurements under #39.

## [#86 · Human campaign runs](https://git.bitsrate.com/vinceqdo/spell-flood/issues/86)

Play complete Adept campaigns without pacts on both phones. Include one-thumb steering with Auto Starfall and deliberate two-thumb evasion with manual skill timing. Include a first-time player if available. Preserve losses. Record the starting seed from an export and reuse a clean starting backup for paired comparisons. Separate human outcomes from [scripted runs](../pressure-campaign.mjs) and [bot decisions](../campaign-policy.mjs).

- [ ] Compare at least three winning routes, including a run with no additional Fork. Seek a low-roll run without an early strong Unique and a lucky synergy run. Log offers, choices, cap collisions, rerolls, owned ranks, hearts and deaths by wave. Continue one run through wave 10.
- [ ] Mark boss entry, first tell, attacks completed, hits by source, time of boss death and final cleanup separately. Investigate a median build skipping a full wave 3 cycle, two wave 6 decisions or the wave 9 phase change. Flag long pursuit, unavoidable overlap or more than 10 seconds chasing adds after a kill.
- [ ] Before explaining the boss, ask what the player saw, where they could move and why they died. Record the most frustrating moment and one change to test. Compare paired clear rates with intervals in the scripted report. Investigate idle survival past the first Knight or under 20 percentage points between circling and deliberate evasion. Two human runs cannot estimate a population win rate.

| Session, style, seed | Wave and offers → picks | Boss timing, hits, heals, low HP | Result and player's explanation | Frustration and next change |
| --- | --- | --- | --- | --- |
| | | | | |

## [#68 · Integrated release](https://git.bitsrate.com/vinceqdo/spell-flood/issues/68)

- [ ] Verify clean, previously tempered and two-slot profiles. Each new Campaign starts with Orin, Moonwell Rod, Fork I, Velocity I and the same untempered power on the big map. Check pacts, guide, editor, accessible controls, credits and both renderers. Sandbox edits stay separate.
- [ ] Use the [synthetic fixtures](../fixtures/saves-2.7.json) and [conversion expectations](../../src/legacySave.test.js). Import only a complete backup object such as `backup` or `legacy` from the fixture file. To isolate an individual case, copy `backup` and replace its `saves.save` with a Campaign from `campaigns` or `pending`. Preserve the original profile before import. Check retired attacks, high Fork, pending level, treasure, relic, partially credited victory and compact Sandbox. Compare HP, RNG, ranks, records and wave after two reloads. Verify damaged input rejection, blocked storage, quota failure and export recovery in a disposable profile.
- [ ] On a single HTTPS origin cache 2.7 with a reward pending. Serve the complete candidate. Wait for **Update ready**, close all tabs and installed windows, reopen and verify version and **Offline ready**. Export the old file. Disconnect, cold reopen, claim once, save and reopen. Verify scope, current cache, art strips, audio and consistent version in a second tab. Restore the original export under 2.7 on an isolated copy and compare settings, scores and resume. Follow the [rollback procedure](../../docs/save-migration.md). The [Chromium update test](../upgrade-pwa.mjs) separately covers a live melee checkpoint.
- [ ] Clear waves 1, 2, 4, 5, 7 and 8 for six run-long upgrades. Claim three distinct Mythics on 3, 6 and 9. Export at the final decision. On separate copies choose Finish and Endless. Verify one victory each, a multiple-boss Endless wave, death, Retry and New Campaign with no inherited build bonuses.
- [ ] Run the current [build and verification commands](../../README.md#development-and-verification). Save revision, commands, exit results and artifacts. Cover `npm test`, build, local server, mobile, browser, WebGL, progression, rod, bosses, treasure, audio, mix and upgrade. Run `npm run bundle` before portable and audio checks. Run `npm run package:local` and serve the packaged folder via `node server.mjs --lan` to a second device. Open `release/Spell-Flood.html` offline on desktop and mobile where supported. Record file counts, bytes, SHA-256 hashes, licenses and cache size for each distribution. Check shared effects are present and retired gear and reference boards excluded.
- [ ] Attach test session rows, trace files, touch clips, listening sheet and human play notes. Link #38, #39, #53 and #86 results. List unresolved devices, evidence gaps, owner and retest revision. Leave #68 open until physical acceptance is complete.
