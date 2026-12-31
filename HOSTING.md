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

The permanent player link is **https://spell-flood.vercel.app/**. Anyone with the link can play without signing in. Share that address. Individual build URLs can include account or team names. For your own domain add a hostname to the same Vercel project under **Settings → Domains**, follow the DNS instructions, verify HTTPS and update `PUBLIC_GAME_URL`. [Move saves](#keep-your-saves-when-moving) before changing the address.

Forgejo is the source of truth. The workflows use Node 24 and a standalone [Vercel Build Output](https://vercel.com/docs/build-output-api) containing only the verified game and static routing rules. The artwork archive, source and local configuration stay out of the upload. A GitHub mirror is optional. Check [Vercel plan limits](https://vercel.com/docs/plans/hobby) for traffic and commercial use.

### Set up Forgejo Actions once

1. Connect a [dedicated runner](ops/runner/README.md) labelled `spell-flood`. Use an isolated VM. Without an online runner checks wait in the queue.
2. In repository **Settings → Actions → Variables**, set `VERCEL_ORG_ID` to the Vercel team ID, `VERCEL_PROJECT_ID` to the ID of the existing `spell-flood` project, and `PUBLIC_GAME_URL` to `https://spell-flood.vercel.app/`. The first two IDs are visible in Vercel team and project settings. These three variables have been configured for this repository.
3. Put a dedicated expiring [Vercel access token](https://vercel.com/account/tokens) in **Settings → Actions → Secrets** as `VERCEL_TOKEN`. Choose the narrowest project or team scope available. Rotate it before expiry. Keep it out of variables, commits, URLs and logs. Never copy a CLI session token.
4. Limit repository write access to trusted maintainers. Review workflow and dependency changes before merge. A repository secret can be referenced by workflows written by anyone with push access. Keep fork approvals enabled. Avoid running untrusted code on a persistent runner.

### Release and verify

Pull requests into `main` and pushes to `main` run [Check Spell Flood](.forgejo/workflows/check.yml). It installs the locked dependencies, builds the game, runs the Node tests and checks asset types, launcher icons, offline inventory and checksums. It needs no hosting credentials. Before a mobile release also run `npm run test:mobile` on a machine with Chromium. Set `CHROMIUM` to the executable path if necessary.

1. Merge the reviewed revision. Wait for a successful check on `main`.
2. In **Actions → Publish Spell Flood → Run workflow**, select `main`. The [workflow](.forgejo/workflows/production.yml) rebuilds and rechecks it, then checks that the commit is still current. Only the publish step receives the Vercel token. Run one release at a time.
3. The final step anonymously compares the bytes and content types of every file at the public address. It retries while the CDN updates. A failure here means the deployment may already be live. Inspect the public game and the deployment in Vercel.
4. On a phone, wait for **Offline ready**, install to the home screen, open online once and check a cold start in airplane mode. For updates, close all game tabs and reopen online.

**Rollback** — In the Vercel project open **Deployments**, find the last known good production build and choose **Instant Rollback** or **Promote to Production** as available. Verify from a clean checkout of that build. Revert the problematic change on Forgejo before the next release. Players may need to close all game tabs and reconnect to update their offline copy. A deployment rollback does not revert local save data.

### Manual release from a trusted checkout

Use this if a runner is unavailable. Start from the reviewed main commit with Node 24, npm and the [Vercel CLI](https://vercel.com/docs/cli). Sign into the team that owns the existing project. The staging directory must be new.

```sh
npm ci
npm run ci
stage=$(mktemp -d)
node scripts/stage-vercel.mjs "$stage/spell-flood"
vercel login
(cd "$stage/spell-flood" && vercel deploy --project spell-flood --prod --prebuilt)
npm run verify:deploy -- https://spell-flood.vercel.app/
```

If the CLI suggests creating a project, stop and check the selected account and scope. For a server you operate, use the [Caddy and Docker guide](ops/self-host/README.md) with the same verified `dist/` directory.

## Keep your saves when moving

The old Spell Engineer and new Spell Flood versions share local save keys on the same browser and origin. Moving from localhost to a LAN address, from a preview to production, or to a new domain starts a separate storage area. An installed app can also have separate storage.

On the old copy select **Settings → Saves → Export save**. Keep the JSON file. Open the destination game and use **Settings → Saves → Import save**. Review and confirm. Importing replaces that copy's local progress. Spell Flood accepts old Spell Engineer backups. There is no cloud sync.
