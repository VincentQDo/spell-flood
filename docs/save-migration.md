# Saves, upgrades and rollback

## Updating from 2.10

1. On the phone where you play, open **Settings → Saves → Export save** before updating. Save the JSON file outside the browser. A different hostname, port, browser profile or installed app can have separate storage.
2. Open the same game address online. Once the offline badge shows **Update ready**, close all windows of Spell Flood, including any installed app. Reopen it and check the version on the title screen. Wait for the offline badge to show readiness before going offline.
3. Continue a saved Campaign with its original rules. Start **New run** to choose routes, a blessing and a rod evolution. A new attempt starts with Orin, the Moonwell Rod, Fork I and Velocity I. Your collection, records, history and appearance carry over.
4. **Export save** on 2.11 keeps the new journal. Keep that file separate from the old one. **Export pre-2.11 backup**, when available, recovers the older data from this device. On a different device or address, open Saves from the title screen, import your file and check the listed slots before confirming replacement.
5. If storage is blocked or full, export before closing the tab. The game keeps unsaved changes in that tab. A newer Campaign save in another tab takes priority. Reload the older tab before continuing.

## 2.11 save contract

| Source | What opens on 2.11 |
| --- | --- |
| 2.8 and earlier | The original nine-wave schedule and pending choices. See the Orin conversion below for older characters and gear. |
| 2.9 and 2.9.1 | Timed fifteen-wave rules. |
| 2.10 | Kill quotas, existing spellbook, old shrine benefits, automatic fourth-cast star, pending refinement or secured victory and continued Endless run. |
| A fresh 2.11 Campaign | The checkpoint carries `rules: 211`, route choices, blessing state, evolution choice and the current hand. |
| Original Campaign already in Endless | The prior win stays paid. If the Campaign score was never stored independently, the report shows it as unknown. |
| Sandbox and temporary practice | Sandbox keeps its own checkpoint. History practice skips both slots and all Campaign credit. |

Campaign and Sandbox keep checkpoint version 7. Unmarked Campaign saves never opt into new rules. Backup formats 1–3 remain readable. A backup with a 2.11 journal uses format 4. The importer checks the whole file before confirmation and rejects files above 2 MiB. Settings, ranks, equipped items, reaction counts, routes, pact combinations, offers, IDs and history entries are validated locally. A failed import leaves the live data untouched.

The new `speng1.profile` uses schema 1. It stores the following data.

- `history` keeps ten distinct resolved receipts in insertion order, newest first. A secured victory and its eventual Endless defeat share one row. Abandoning an unfinished attempt adds no row. Retry creates a new receipt. Each row stores level outcomes, equipped ranks, Mythic refinements, awakening, evolution, pact IDs, routes, combat totals and up to twenty one-second damage and kill samples. A partial marker identifies earlier saves missing counters. No battle state or enemy arrays enter history.
- `records` splits three difficulties by sixteen exact sorted pact combinations. The Campaign score freezes at victory. The deepest Endless wave, last completed landmark and final Endless score are tracked separately. `legacy` preserves scores with unknown historical rules or pacts. The existing `records` and `mastery` keys continue recording aggregate results and paid receipts.
- `active` is either empty or holds one receipt and its highest credited reaction count. Checkpointing the same wave twice does not add reactions twice. The victory, record and history changes are journaled with the checkpoint. An interrupted transaction restores the previous values on startup. The tab checks for changes to the saved Campaign and profile before writing.
- `discoveries`, `feats`, `looks` and `reactions` are local. The collection has 62 entries across 34 modifiers, 6 Mythics, 5 reactions, 11 enemies and 6 feats. A defeated boss updates its enemy entry. Rank variants and dormant content add no entries. The percentage rounds the combined count once. Future content can raise the denominator while preserving earlier discoveries. Unlocks and equipped appearances never increase player power.

The ten-result regression fixture in [profile.test.js](../src/profile.test.js) measured 13,791 UTF-8 bytes with maximum modifier ranks, full reaction and enemy logs, three Mythics, all four pacts and twenty samples per row. The test budget is 24 KiB for that fixture. Browser quotas and character accounting vary. Full battle snapshots, offline assets and rollback copies consume additional space. A transaction temporarily stores the prior values of changed keys.

### Rehearse the update and rollback

Use clean, separate source directories. The canonical deployed 2.10 build is reproducible from `4f8c8fc` with offline revision `af7099d5b1b34aeb2b7a` and 227 files including the worker. The earlier 2.10.0 tag predates the canonical shell update. The 2.7 rehearsal uses `61f9c9d`. Each build needs its own dependencies. Set `CHROMIUM` if the executable is outside `/usr/bin/chromium`.

```sh
(cd /path/to/2.10 && npm ci && npm run build && npm run verify:deploy)
(cd /path/to/2.7 && npm ci && npm run build)
npm ci
npm run ci
node tests/upgrade-2.10.mjs /path/to/2.10/dist dist
node tests/upgrade-pwa.mjs /path/to/2.7/dist dist
```

[The PWA test](../tests/upgrade-2.10.mjs) uses a fresh mobile Chromium profile on an isolated loopback origin. It blocks an asset mid-update, cold-starts the old game offline, tests two open tabs, checks the replacement shell and revision, fetches every cached entry offline, probes an audio byte range, resumes both slots, starts fresh, exports and restores a 2.11 backup, then serves the original build again and imports the downloaded pre-update backup on 2.10. It prints both cache revisions. This checks storage and service-worker behavior in Chromium. Physical iOS and Android installation, touch, sound and device performance need separate checks.

The committed [fixture](../tests/fixtures/saves-2.10.json.gz) contains synthetic local game saves. [Its generator](../tests/fixtures/freeze-2.10.mjs) plays seed 2100 through victory and Continue using the 2.10 movement and draft controller. It also stages a shrine circuit with pacts, a Sandbox build, and two earlier campaigns. To regenerate the fixture, supply the source directories for `4f8c8fc`, `b346730` and `2.8.0` in that order. Each independent attempt gets a random receipt.

```sh
node tests/fixtures/freeze-2.10.mjs /path/to/2.10 /path/to/2.9.1 /path/to/2.8
node --test src/profile.test.js src/report.test.js src/saves.test.js src/upgrade.test.js src/legacySave.test.js
```

For a real rollback, use the [hosting recovery procedure](../HOSTING.md) to restore the tested deployment at the same address. Save the current 2.11 export first. Wait for **Update ready**, close every tab and reopen the game. Verify **v2.10.0**, then import the pre-2.11 file before resuming. Hosting rollback changes the served files only. The 2.10 reader cannot import journal format 4 or reconstruct 2.11 routes, evolution, blessing decisions, cosmetic selections, recent reports or split records. Use the 2.11 export again after returning to the newer build.

## Moving to Orin from before 2.8

The first launch on an older profile converts Campaign and Sandbox on this device. The notice includes **Export old save**. A second copy of that action lives under **Settings → Saves**. Download it before clearing site data, changing origin, moving phones or reverting to 2.7. Keep a current export too, since progress made after conversion is absent from the older file.

### Recovery on 2.7

1. On the original device and origin, open the new version while online. Allow the offline cache to finish. If the game says storage is full or blocked, export before closing that tab. A blocked tab can keep new progress only in memory.
2. Keep the pre-2.8 export for the old version. Use the ordinary export for the current version. Import validates both slots before presenting confirmation. A rejected file stays where it was selected on the device.
3. To roll back, close all tabs running the new build. Serve the previous 2.7 build, wait for its offline update, then close and reopen the game. Verify **v2.7.0** on the title screen. Import the pre-2.8 export through Saves before continuing. Older readers cannot decode format 3 or checkpoint 7.
4. A damaged local slot appears under `damaged` as raw text in the recovery export. The other slot can still be loaded. Replacing or importing a file does not delete the initial archive. Keep separate copies of any additional imports.

## Storage keys

All names below have the `speng1.` prefix. Files contain only local game data and use an explicit allowlist.

| Key | Current writer | Reader and handling |
| --- | --- | --- |
| `save` | Campaign v7, rewards v2 | Campaign v1–4 arena checkpoints, v5 arena battles, v6 scrolling world including rewards v1 or no ledger, and v7 |
| `sandbox` | Sandbox v7 with Mythic IDs | Compact v1, v5 arena and compact v6. If the key is absent, try `wildlands`, then `legion`. A stored null suppresses both. |
| `settings`, `hero`, `modPreset`, `armory` | Validated preferences, Orin, shared ranks and pacts | Keep audio, controls, difficulty and graphics. Discard zoom. Retire equipment and temper after validating ownership. |
| `records`, `mastery`, `daily`, `trials`, `trialDefaults`, `lab`, `riftLevel` | Historical tables and preferences | Preserve historical hero keys and paid victory IDs. Reconcile a half-written 2.7 Continue against the old owner. |
| `profile` | Journal schema 1 | Bounded history, records, reaction count, active receipt, discoveries, feats and looks. |
| `pre211` | Optional pre-2.11 export | Captured once at startup for eligible older saves. Independent of the pre-2.8 export. |
| `pre28` | Original recovery export | Created once before the first migration or legacy import. Excluded from ordinary backups. |
| `transaction` | Temporary rollback journal | Stores previous values of changed keys. Next load restores the old values if the transaction failed or was interrupted. |
| `probe` | Availability check | Created and removed during the write check. |

The 2.11 reader accepts file formats 1–4 under both game names. Format 1 supports the old separate Sandbox keys. The backup format, checkpoint version and reward version are independent. Compact Sandbox saves restore the player's state and the live boss's health, position and rotation phase. They rebuild transient crowds and retain the next random rolls.

## Conversion expectations for pre-2.8 saves

- Every active hero and weapon becomes Orin and Moonwell Rod. Keep the attempt's wave, level, XP, pacts, difficulty, map state, attack warnings, hostile shots, movement and remaining cooldown proportions. Round HP to the nearest live heart at the new maximum. Discard retired abilities and detached attacks. Preserve legal Orin casts, current rod beat and an already-earned early awakening. Temper never benefits a new run.
- Replace an identifiable Campaign starter pair with Fork I and Velocity I. Explicit Sandbox ranks stay explicit. Convert Reach to Velocity, Heavy Hands to Magnify, Executioner to Pierce, Counterstrike to Recall, Bloodlust to Fork, Earthsplitter to Singularity, Thousand Arms to Mirror, Unstoppable to Absolute Zero and Blade Storm to Echo. Allocate overflow, including Fork VI–X, in catalog order at the same tier then lower tiers. Exhausted Campaign pools pay Rod Mastery. The full Maul fixture converts 139 ranks into 121 shared ranks and 18 Mastery.
- Preserve eligible pending level choices. Substitute ineligible slots in place without spending rerolls. Keep old single-wave effects only for their remaining duration, respect consumed shields and reserve an existing Lens for its eligible offer. Grant each earned relic a distinct Mythic in order. No second heal, blood cost or revive.
- An ordinary pending treasure becomes one upgrade hand. A pending boss relic or an unpaid wave-nine victory becomes one Mythic hand. A paid Continue enters Endless after that pick. The already-paid receipt remains on the original recipient.

## Reproduce the 2.7 conversion

With a separate checkout of merged 2.7 at `61f9c9dbf2`, run these from the current repository. The generator writes synthetic data only. It asserts that 2.7 can restore every Campaign before emitting the fixture and checks the damaged file is rejected. The 2.7 compact Sandbox refill consumed extra rolls, so compare its spellbook at source and assert full byte-stable snapshots after conversion.

```sh
node tests/fixtures/freeze-2.7.mjs /path/to/2.7
node --test src/legacySave.test.js src/upgrade.test.js src/saves.test.js
npm run build
node tests/upgrade-pwa.mjs /path/to/2.7/dist
```

Build 2.7 separately before running the last check. It uses a clean mobile Chromium context and a single local origin, switches service workers, downloads the old archive, resumes while offline, then restores that export on 2.7.
