# Play Spell Flood locally or host it on Vercel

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

For a personal, non-commercial project, Vercel's [Hobby plan](https://vercel.com/docs/plans/hobby) is free within its limits. Check the [terms](https://vercel.com/legal/terms) before commercial use. The game needs only static hosting. A custom domain is optional.

The import steps below require a GitHub copy of the project. The source repository is on [Forgejo](https://git.bitsrate.com/vinceqdo/spell-flood).

1. Sign in at [Vercel New Project](https://vercel.com/new) with GitHub. Connect the GitHub integration if asked. You can grant it access just to `VincentQDo/spell-flood`.
2. Find **spell-flood** and select **Import**. Leave the root at the repository root, `./`. Use `main` for production.
3. Vercel reads `vercel.json`. Check the values below. Leave environment variables empty.

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Install | `npm ci` |
| Build | `npm run build` |
| Output | `dist` |
| Node.js | 24.x or a Vite-compatible version from 22.12 onward |

4. Select **Deploy**. When ready, open the assigned production HTTPS address. The local Node server is unnecessary on Vercel. Keep clean URLs off and avoid catch-all redirects. Offline installation requests the exact `index.html` path and rejects redirects.
5. On the phone, wait until the game reports **Offline ready**. In Safari use **Share → Add to Home Screen**. In Android Chrome choose **Install app** or **Add to Home screen**. Open the installed game once online and wait for readiness there too. Close it, enable airplane mode and reopen to verify.
6. Future pushes to the connected production branch trigger a rebuild. Keep using the stable production URL. To install an update, load online, close all game tabs and installed copies, then reopen.

See [Vercel's Git deployment guide](https://vercel.com/docs/git) and [Vite integration](https://vercel.com/docs/frameworks/frontend/vite).

## Keep your saves when moving

The old Spell Engineer and new Spell Flood versions share local save keys on the same browser and origin. Moving from localhost to a LAN address, from a preview to production, or to a new domain starts a separate storage area. An installed app can also have separate storage.

On the old copy select **Settings → Saves → Export save**. Keep the JSON file. Open the destination game and use **Settings → Saves → Import save**. Review and confirm. Importing replaces that copy's local progress. Spell Flood accepts old Spell Engineer backups. There is no cloud sync.
