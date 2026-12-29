"""Package a Vite production build and an unmodified official Electron runtime for Windows x64."""

import argparse
import hashlib
import json
import re
import shutil
import tempfile
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ELECTRON = "45.8.2"
ARCHIVE = f"electron-v{ELECTRON}-win32-x64.zip"
URL = f"https://github.com/electron/electron/releases/download/v{ELECTRON}/{ARCHIVE}"
# From checksums.json in the official npm package electron@45.8.2.
EXPECTED = "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3"
TITLE = "Spell Flood"
PREFIX = TITLE + "/"
APP = PREFIX + "resources/app/"


def verify(file):
    digest = hashlib.sha256()
    with file.open("rb") as stream:
        for part in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(part)
    if digest.hexdigest() != EXPECTED:
        raise ValueError(f"Expected the official {ARCHIVE}. Checksum mismatch for {file}.")


def package(archive, dest, web, version):
    info = dict(name="spell-flood", productName=TITLE, main="main.cjs", version=version, private=True)
    player_readme = f"""{TITLE} {version} for Windows x64

Extract this entire folder before playing. Double-click {TITLE}.exe.
Use F11 or Alt+Enter to switch between windowed and fullscreen play.
Close the window to quit. No installation or internet connection is needed.

Settings and saves live in %APPDATA%\\Spell Engineer for this Windows account.
Spell Flood keeps the original folder so your earlier saves still work.
Browser saves are separate.
For a backup, open Settings, choose Saves and click Export save.

Game credits and licenses are in resources\\app\\game\\NOTICES.txt.
This desktop build uses Electron {ELECTRON}. See LICENSE and LICENSES.chromium.html.
"""
    with zipfile.ZipFile(archive) as src, zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED,
                                                          compresslevel=5) as out:
        for member in sorted(src.namelist()):
            if member == "resources/default_app.asar" or member.endswith("/"):
                continue
            name = f"{TITLE}.exe" if member == "electron.exe" else member
            with src.open(member) as inp, out.open(PREFIX + name, "w") as target:
                shutil.copyfileobj(inp, target, 1024 * 1024)
        out.writestr(PREFIX + "Read me.txt", player_readme.replace("\n", "\r\n"))
        out.writestr(APP + "package.json", json.dumps(info, indent=2) + "\n")
        out.write(HERE / "main.cjs", APP + "main.cjs")
        for file in sorted(web.rglob("*")):
            if file.is_symlink():
                raise ValueError(f"Unexpected link in web build: {file}")
            if file.is_file():
                out.write(file, APP + "game/" + file.relative_to(web).as_posix())
    with zipfile.ZipFile(dest) as built:
        required = [PREFIX + name for name in [f"{TITLE}.exe", "LICENSE", "LICENSES.chromium.html"]]
        required.extend(APP + name for name in ["package.json", "main.cjs", "game/index.html",
                                               "game/NOTICES.txt", "game/sprites/hero.png"])
        for member in required:
            if built.getinfo(member).file_size < 1:
                raise ValueError(f"Empty archive member {member}")
        corrupt = built.testzip()
        if corrupt:
            raise ValueError(f"Corrupt archive member {corrupt}")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--archive", type=Path, help=f"Local, verified {ARCHIVE} for offline packaging")
    cli.add_argument("--output", type=Path, default=ROOT / "release", help="Output directory")
    args = cli.parse_args()
    web = ROOT / "dist"
    version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        cli.error(f"Unexpected version {version}")
    index = (web / "index.html").read_text(encoding="utf-8")
    if f'id="version"><span>v{version}<' not in index:
        cli.error("The web build and package version disagree. Run npm run build first.")
    for asset in re.findall(r'(?:src|href)="\./(assets/[^"]+)"', index):
        if not (web / asset).is_file():
            cli.error(f"Missing {asset}. Run npm run build first.")
    args.output.mkdir(parents=True, exist_ok=True)
    destination = args.output / f"{TITLE.replace(' ', '-')}-{version}-Windows-x64.zip"
    with tempfile.TemporaryDirectory(dir=args.output) as temp:
        archive = args.archive or Path(temp) / ARCHIVE
        if not args.archive:
            print(f"Downloading {URL}", flush=True)
            urllib.request.urlretrieve(URL, archive)
        verify(archive)
        print(f"Verified Electron {ELECTRON}. Packaging game v{version}...", flush=True)
        partial = Path(temp) / destination.name
        package(archive, partial, web, version)
        partial.replace(destination)
    print(f"Verified ZIP contents. Wrote {destination}")


if __name__ == "__main__":
    main()
