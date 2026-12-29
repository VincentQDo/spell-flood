# Spell Flood for Windows x64

## Play

Extract the complete ZIP and open `Spell Flood.exe`. Keep its companion files together. The game runs locally without a server. F11 and Alt+Enter request fullscreen. Closing the window exits.

Spell Flood reuses the original `%APPDATA%\Spell Engineer` folder for desktop saves and settings. If you played Spell Engineer on the same Windows account, your progress carries over automatically. Close the game before backing up that folder. Extract each update to a fresh program folder. To transfer a browser save, use **Settings → Saves → Export save** in your browser and import the backup in the desktop game.

## Build

From the game root, use the regular web build and Python 3.10 or newer. No desktop dependencies are added to the game's npm project.

```sh
npm ci
npm run build
python3 desktop/build.py
```

The script checks the version in `dist/index.html`, downloads the official Electron 45.8.2 Windows x64 distribution, and verifies its SHA-256 against the checksum published in the official `electron@45.8.2` npm package. It replaces the stock sample app with `resources/app`, copies the game and licenses, renames the stock executable, and checks the resulting ZIP for corruption. The executable still carries the stock Electron metadata and icon. The application window uses the hero sprite.

To package offline after building the game, supply the official runtime archive directly.

```sh
python3 desktop/build.py --archive /path/to/electron-v45.8.2-win32-x64.zip --output release
```

The default output is `release/Spell-Flood-<version>-Windows-x64.zip`. Packaging works on Linux or Windows. It creates a portable folder with no installer, updater or game-specific signing certificate. Windows can display reputation warnings for unfamiliar downloads.

## Verify

On Windows 10 or 11 x64, extract the archive and test launch with networking disconnected, keyboard input, audio, fullscreen, the photo download and a save across restarts. Repeat from another folder to check profile continuity. The release still needs a Windows playtest before claiming Windows compatibility.

For a Linux-only smoke check, extract the official matching Linux x64 Electron distribution, verify it against its npm checksum and extract the Windows game ZIP into a separate folder. Run the following from the game root.

```sh
node desktop/check.mjs /path/to/linux/electron "/path/to/Spell Flood/resources/app"
```

The test uses the project's existing Playwright dependency, a fresh temporary profile and headless software rendering. It checks the offline origin, browser preferences, settings, campaign combat, music playback, effect decoding, Sandbox, zoom and a relocated restart. Playwright's Linux harness can launch with the Chromium OS sandbox disabled. The distributed shell itself requests sandboxing and context isolation, keeps web security enabled and disables renderer access to Node. This Linux test cannot establish Windows runtime behavior or hardware performance.

## Maintenance

Keep `spell://game/` and the profile name stable to retain saves. The shell serves an allowlist of packaged files, blocks external requests, prevents navigation and denies popups. When upgrading Electron, update the release number and SHA-256 in `build.py` from the new official npm package's `checksums.json`. Recheck security updates and sign the game with a publisher certificate before broad distribution.
