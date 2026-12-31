# Play and host Spell Flood

[Play on Vercel](https://spell-flood.vercel.app/) · [Deploy from Forgejo](#deploy-on-vercel) · [Use your own server](ops/self-host/README.md) · [Transfer a save](#keep-your-saves-when-moving)

Spell Flood is a static browser game. The server sends the page, sounds, images and scripts. Your device runs the game and keeps the saves. There is no database, account service or API key to configure.

## Play from a phone or another computer

1. Connect the computer and phone to the same trusted home network. The computer can use Ethernet while the phone uses Wi-Fi.
2. Install [Node.js 24 LTS](https://nodejs.org/) on the computer. Use one of the two options below.
3. When the server starts, open the full address labeled **Phone** on the other device. An example is `http://192.168.1.23:4000/`. Use your actual address and port. **localhost** on your phone points to the phone itself.
4. Keep the computer awake and the terminal open. Stop with **Ctrl+C**.

### Option A · Ready-to-play Local ZIP

Extract the whole ZIP. On Windows, double-click **Play on LAN.cmd**. On any operating system, run the following command from the extracted folder. No package installation is needed.

```sh
node server.mjs --lan
```

For a different port just for today, use `node server.mjs --lan --port 4000`. To use your saved settings, run `node server.mjs` or double-click **Play.cmd**. On Windows you can open a terminal in the right folder by typing `cmd` in Explorer's address bar and pressing Enter.

### Option B · From the Forgejo source

If you already have the repository, open its folder, update your checkout and skip cloning.

```sh
git clone https://git.bitsrate.com/vinceqdo/spell-flood.git
cd spell-flood
npm ci
npm run lan
```

Run `npm ci` on first setup and when dependencies change. Both `npm start` and `npm run lan` build the game before serving it. After the first build you can run `node server.mjs` directly for a fast restart. Rebuild after changing gameplay or assets.

## Change the port and LAN setting permanently

Open **[server.config.json](server.config.json)** next to `server.mjs` in a text editor. For example, to share on port 4000, save this file.

```json
{
  "port": 4000,
  "lan": true
}
```

Stop the old server with **Ctrl+C** and restart with `node server.mjs` or `npm start`. The server reads this file at startup. No JavaScript edits or rebuild are needed for a settings change.

| Setting | Default | What it controls |
| --- | --- | --- |
| `port` | `3000` | A whole number from 1 to 65535. An unused port above 1023 is easiest. |
| `lan` | `false` | `false` listens only on this computer. `true` listens on all IPv4 interfaces, including Wi-Fi and Ethernet. |

Use numbers and booleans without quotes. To get the original defaults back, set `port` to `3000` and `lan` to `false`. If you want to share only occasionally, leave the file unchanged.

### One-time overrides

| Goal | Source checkout | Already built or Local ZIP |
| --- | --- | --- |
| Use saved settings | `npm start` | `node server.mjs` |
| Share on the saved port | `npm run lan` | `node server.mjs --lan` |
| Share on port 4000 | `npm run lan -- --port 4000` | `node server.mjs --lan --port 4000` |
| Force computer only | `npm start -- --local` | `node server.mjs --local` |

Command-line flags win for that run. If you have a `PORT` environment variable, it overrides the saved port unless you also pass `--port`. Run `node server.mjs --help` for examples. Use the double dash in npm commands to forward flags to the game server. Vite's development and preview servers have their own settings. Use the commands above for playing.

### If a phone cannot connect

- **Only a localhost address appears.** Start with `npm run lan` or `node server.mjs --lan`. Wait for the **Phone** line.
- **Several addresses appear.** Use the one labeled with your Wi-Fi or Ethernet adapter. Skip virtual machines, containers and VPNs. Include `http://` and the printed port.
- **Port already in use.** Stop the previous process or try `node server.mjs --lan --port 4001`. Check the address printed on startup.
- **The address works on the computer but times out on the phone.** Allow Node.js on private networks in your firewall. Check that the phone is using Wi-Fi and that neither device is on an isolated guest network. Avoid disabling the firewall or forwarding the port on your router.
- **The game plays but will not install offline.** Local-network HTTP supports gameplay. An offline installation needs HTTPS or localhost on the same device. Use Vercel below for phone installation.

Anyone who can reach the port can load the game in LAN mode. Use a trusted network. The server only serves files from `dist/`. It does not upload players' saves or sync devices. Changing the address or port gives the browser a separate save location, so [export a backup first](#keep-your-saves-when-moving).

## Deploy on Vercel

Share **https://spell-flood.vercel.app/** with players. The game is public and runs on the device. Keep this production address stable so the installed app and saves continue to work. Deployment-specific links can include account or team names.

[Forgejo](https://git.bitsrate.com/vinceqdo/spell-flood) owns the code, issues, pull requests and releases. Its built-in push mirror sends `main` to [GitHub](https://github.com/VincentQDo/spell-flood). The Vercel GitHub App builds that branch on the existing `spell-flood` project. This path needs no Actions runner or Vercel token in either repository.

**Cost** — Keep the project on [Vercel Hobby](https://vercel.com/docs/plans/hobby) for personal, non-commercial use. Use the included domain and standard build resources. This static game needs no paid services. Check team usage before sharing widely. Exceeding a free allowance can interrupt service. Keep the [self-hosting option](ops/self-host/README.md) available if the limits or terms stop fitting the project.

### Playtest a branch on Vercel

1. Check that the [mirror filter](#configure-or-repair-the-connection) includes `preview/*`. Only push work that can appear on the public GitHub mirror. Vercel protects the preview itself with sign-in.
2. Start a branch from current `main` with a name like `preview/boss-tuning`. Push your changes to Forgejo. For an existing feature branch based on current `main`, you can publish the current commit with `git push forgejo HEAD:refs/heads/preview/boss-tuning`. Repeat that command to refresh the preview.
3. Open the **spell-flood** project in Vercel, go to **Deployments** and filter by **Preview**. Match the branch and commit, wait for **Ready**, then open **Visit**. Use the branch URL for repeated testing on a phone. Each origin has [separate saves](#keep-your-saves-when-moving).
4. Merge the tested change on Forgejo when ready. Only `main` updates the public game. Regular `feature/*` branches stay on Forgejo to conserve the free build allowance.

If a preview is missing, check that the branch reached GitHub first. You can also use the [manual release steps](#manual-release-from-a-trusted-checkout) without `--prod` to create a one-off preview. Skip the production verification command for that run.

### Release from Forgejo

1. Before merging, check the PR head locally with Node 24. Run `npm ci` and `npm run ci`. For mobile changes, run `npm run test:mobile` with Chromium installed. Set `CHROMIUM` to its executable path if needed.
2. Merge the reviewed change into Forgejo `main`. The mirror runs on push with an eight-hour fallback. **Make all changes on Forgejo.** Mirroring can overwrite changes made directly to GitHub. Open issues and pull requests stay on Forgejo.
3. Check that GitHub `main` has the same commit as Forgejo `main`. In Vercel **Deployments**, look for that commit and a successful production build. [vercel.json](vercel.json) installs locked dependencies, runs `npm run ci` and publishes only `dist/`. A failed test or offline inventory check stops publication. Both preview and production builds run these checks.
4. From a clean checkout of that same commit, verify the live game. This last check is manual. It compares each file's bytes and content type against the anonymous HTTPS response.

```sh
npm ci
npm run ci
npm run verify:deploy -- https://spell-flood.vercel.app/
```

On a phone, wait for **Offline ready**, install the game, open online once and check a cold start in airplane mode. To pick up an update, close all game tabs and reopen online.

### Configure or repair the connection

- **Forgejo** — In repository **Settings → Mirror Settings**, edit the existing push mirror to `git@github.com:VincentQDo/spell-flood.git`. Use SSH, branch filter `main,preview/*`, **Sync when new commits are pushed** and an eight-hour interval. Keep the existing key. A new mirror generates its own key. [Forgejo mirror guide](https://forgejo.org/docs/v15.0/user/repo-mirror/)
- **GitHub** — Add the mirror's public key in the destination repository under **Settings → Deploy keys** with **Allow write access**. Keep the private key on Forgejo. Select **Synchronize Now** in Forgejo and inspect the last sync time and any reported error. If replacing a mirror, retire its old key once the new one is verified.
- **Vercel** — Give the [Vercel GitHub App](https://github.com/apps/vercel) access to the mirror. Connect it in the existing project's **Settings → Git**. Confirm `main` is the production branch, Node 24 is selected, and fork protection is enabled. Leave the project root at the repository root. Keep the free plan and existing domain. [Git deployment guide](https://vercel.com/docs/git)
- **Build filter** — Keep the project’s **Ignored Build Step** in sync with [vercel.json](vercel.json). The custom command below allows production and opt-in previews and skips the old bootstrap commit. Vercel skips a build when the command exits with status 0.

```sh
case "$VERCEL_GIT_COMMIT_REF" in main|preview/?*) [ "$VERCEL_GIT_COMMIT_SHA" = 8b77ae7eef0942e9244ffc4780191dc4937d335a ] ;; *) exit 0 ;; esac
```

**Rollback** — In Vercel **Deployments**, select the last known good release and choose **Instant Rollback** or **Promote to Production** as available. Verify the restored build and check whether automatic promotion needs to be resumed after rollback. Revert the bad change on Forgejo, then confirm the next successful production commit. Hosting rollback leaves local saves in place.

### Manual release from a trusted checkout

If mirroring or Git builds are unavailable, start from a reviewed commit with Node 24, npm and the [Vercel CLI](https://vercel.com/docs/cli). Sign in to the team that owns the existing project. The staging command writes only verified static files and hosting rules to a fresh directory.

```sh
npm ci
npm run ci
stage=$(mktemp -d)
node scripts/stage-vercel.mjs "$stage/spell-flood"
vercel login
(cd "$stage/spell-flood" && vercel deploy --project spell-flood --prod --prebuilt)
npm run verify:deploy -- https://spell-flood.vercel.app/
```

If the CLI suggests creating a project, stop and check the selected account and scope. For your own server, use the [Caddy and Docker guide](ops/self-host/README.md) with the same verified `dist/` directory.

## Keep your saves when moving

The old Spell Engineer and new Spell Flood versions share local save keys on the same browser and origin. Moving from localhost to a LAN address, from a preview to production, or to a new domain starts a separate storage area. An installed app can also have separate storage.

On the old copy select **Settings → Saves → Export save**. Keep the JSON file. Open the destination game and use **Settings → Saves → Import save**. Review and confirm. Importing replaces that copy's local progress. Spell Flood accepts old Spell Engineer backups. There is no cloud sync.
