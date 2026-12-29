# Play Spell Flood locally or host it on Vercel

Spell Flood is a static browser game. The server sends the page, sounds, images and scripts. Your device runs the game and keeps the saves. There is no database, account service or API key to configure.

## Quickest start with the ready-to-play Local ZIP

1. Install [Node.js 24 LTS](https://nodejs.org/) if you don't already have Node.
2. Extract the whole Local ZIP. Keep `server.mjs` and the `dist` folder together.
3. Open a terminal in that folder. On Windows, open the folder in Explorer, type `cmd` in the address bar and press Enter.
4. Run `node server.mjs`. The ZIP already contains the production build, so no package installation is needed.
5. Open [localhost on port 3000](http://localhost:3000/) on that computer. Use Ctrl+C to stop the server.

For a quick desktop game without a server, open the separate portable HTML file. Use the server or the HTTPS site for PWA installation and a stable browser save location.

## From source

Install [Node.js 24 LTS](https://nodejs.org/) and [Git](https://git-scm.com/downloads). In a terminal run

```sh
git clone https://github.com/VincentQDo/spell-flood.git
cd spell-flood
npm ci
npm start
```

Open [http://localhost:3000/](http://localhost:3000/). The start command rebuilds the game and runs the static server. After a successful build, `node server.mjs` skips rebuilding. Use `npm run dev` for editing source with live reload. The development server does not install an offline worker.

## Play on a phone on the same Wi-Fi

1. Connect the phone and computer to the same trusted network. Stop the previous server with Ctrl+C.
2. In the extracted Local ZIP run `node server.mjs --lan`. In the source checkout use `npm start -- --lan` after `npm ci`.
3. If the firewall asks, allow Node on the private network. Open the printed **Same network** address on the phone, such as `http://192.168.1.23:3000/`. Use the address printed for your Wi-Fi adapter. On a phone, localhost refers to the phone itself.
4. Keep the computer awake and the terminal open. Anyone who can reach that port can play while LAN mode is on. Avoid public Wi-Fi and do not forward the port on the router. Guest Wi-Fi may isolate devices.
5. Stop with Ctrl+C. If port 3000 is busy, stop the other server or change the PORT environment variable. A different port has separate saves.

LAN HTTP works for playing. Offline installation needs HTTPS or localhost on the same device. Use Vercel below if you want to install on a phone and play away from home.

## Deploy on Vercel

For a personal, non-commercial project, Vercel's [Hobby plan](https://vercel.com/docs/plans/hobby) is free within its limits. Check the [terms](https://vercel.com/legal/terms) before commercial use. The game needs only static hosting. A custom domain is optional.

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
