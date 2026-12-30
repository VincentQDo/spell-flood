# Moving to Orin in Spell Flood 2.8

The first launch on an older profile converts Campaign and Sandbox on this device. The notice includes **Export old save**. A second copy of that action lives under **Settings → Saves**. Download it before clearing site data, changing origin, moving phones or reverting to 2.7. Keep a current export too, since progress made after conversion is absent from the older file.

## Recovery

1. On the original device and origin, open the new version while online. Allow the offline cache to finish. If the game says storage is full or blocked, export before closing that tab. A blocked tab can keep new progress only in memory.
2. Keep the pre-2.8 export for the old version. Use the ordinary export for the current version. Import validates both slots before presenting confirmation. A rejected file stays where it was selected on the device.
3. To roll back, close all tabs running the new build. Serve the previous 2.7 build, wait for its offline update, then close and reopen the game. Verify **v2.7.0** on the title screen. Import the pre-2.8 export through Saves before continuing. Older readers cannot decode format 3 or checkpoint 7.
4. A damaged local slot appears under `damaged` as raw text in the recovery export. The other slot can still be loaded. Replacing or importing a file does not delete the initial archive. Keep separate copies of any additional imports.

## Storage and schema

All names below have the `speng1.` prefix. Files contain only local game data and use an explicit allowlist.

| Key | Current writer | Reader and handling |
| --- | --- | --- |
| `save` | Campaign v7, rewards v2 | Campaign v1–4 arena checkpoints, v5 arena battles, v6 scrolling world including rewards v1 or no ledger, and v7 |
| `sandbox` | Sandbox v7 with Mythic IDs | Compact v1, v5 arena and compact v6. If the key is absent, try `wildlands`, then `legion`. A stored null suppresses both. |
| `settings`, `hero`, `modPreset`, `armory` | Validated preferences, Orin, shared ranks and pacts | Keep audio, controls, difficulty and graphics. Discard zoom. Retire equipment and temper after validating ownership. |
| `records`, `mastery`, `daily`, `trials`, `trialDefaults`, `lab`, `riftLevel` | Historical tables and preferences | Preserve historical hero keys and paid victory IDs. Reconcile a half-written 2.7 Continue against the old owner. |
| `pre28` | Original recovery export | Created once before the first migration or legacy import. Excluded from ordinary backups. |
| `transaction` | Temporary rollback journal | Stores previous values of changed keys. Next load restores the old values if the transaction failed or was interrupted. |
| `probe` | Availability check | Created and removed during the write check. |

Backup format 3 reads file formats 1–3 under both game names. Format 1 supports the old separate Sandbox keys. The backup format, checkpoint version and reward version are independent. Compact Sandbox saves restore the player's state and the live boss's health, position and rotation phase. They rebuild transient crowds and retain the next random rolls.

## Conversion expectations

- Every active hero and weapon becomes Orin and Moonwell Rod. Keep the attempt's wave, level, XP, pacts, difficulty, map state, attack warnings, hostile shots, movement and remaining cooldown proportions. Round HP to the nearest live heart at the new maximum. Discard retired abilities and detached attacks. Preserve legal Orin casts, current rod beat and an already-earned early awakening. Temper never benefits a new run.
- Replace an identifiable Campaign starter pair with Fork I and Velocity I. Explicit Sandbox ranks stay explicit. Convert Reach to Velocity, Heavy Hands to Magnify, Executioner to Pierce, Counterstrike to Recall, Bloodlust to Fork, Earthsplitter to Singularity, Thousand Arms to Mirror, Unstoppable to Absolute Zero and Blade Storm to Echo. Allocate overflow, including Fork VI–X, in catalog order at the same tier then lower tiers. Exhausted Campaign pools pay Rod Mastery. The full Maul fixture converts 139 ranks into 121 shared ranks and 18 Mastery.
- Preserve eligible pending level choices. Substitute ineligible slots in place without spending rerolls. Keep old single-wave effects only for their remaining duration, respect consumed shields and reserve an existing Lens for its eligible offer. Grant each earned relic a distinct Mythic in order. No second heal, blood cost or revive.
- An ordinary pending treasure becomes one upgrade hand. A pending boss relic or an unpaid wave-nine victory becomes one Mythic hand. A paid Continue enters Endless after that pick. The already-paid receipt remains on the original recipient.

## Reproduction

With a separate checkout of merged 2.7 at `61f9c9dbf2`, run these from the current repository. The generator writes synthetic data only. It asserts that 2.7 can restore every Campaign before emitting the fixture and checks the damaged file is rejected. The 2.7 compact Sandbox refill consumed extra rolls, so compare its spellbook at source and assert full byte-stable snapshots after conversion.

```sh
node tests/fixtures/freeze-2.7.mjs /path/to/2.7
node --test src/legacySave.test.js src/upgrade.test.js src/saves.test.js
npm run build
node tests/upgrade-pwa.mjs /path/to/2.7/dist
```

Build 2.7 separately before running the last check. It uses a clean mobile Chromium context and a single local origin, switches service workers, downloads the old archive, resumes while offline, then restores that export on 2.7.
