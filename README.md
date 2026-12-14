# KOTOR × DMC: an unofficial fan mod

Play as Revan with Devil May Cry movesets (Nero, Dante, Vergil) against Knights of the Old
Republic enemies, in KOTOR's own areas, in your browser.

> **Unofficial, non-commercial fan project.** Not affiliated with, endorsed or sponsored by
> Lucasfilm, Disney, Aspyr, BioWare, or Capcom. *Star Wars: Knights of the Old Republic* and
> *Devil May Cry* are trademarks of their respective owners.
>
> **No game content is included.** This download contains only original code and conversion
> tools. The setup step builds the models, maps, textures, animations and audio on your own
> computer from **your own legally owned copies** of the games. Never share the files it
> generates (`game/assets/`, `extracted/`).

## What you need

| | Required for |
|---|---|
| **Star Wars: Knights of the Old Republic** (PC; Steam or GOG) | characters, enemies, areas, music, voices |
| **Devil May Cry 5** (PC, Steam) | skeleton and Nero / Dante / Vergil animations, Nero's voice |
| **Windows 10/11** with PowerShell 5.1 (built in) | the setup and the local server |
| **Python 3.10+** ([python.org](https://www.python.org/downloads/)) with `pip install numpy mmh3 zstandard` | DMC5 conversion |
| *Optional:* **vgmstream CLI** ([vgmstream.org](https://vgmstream.org/)); setup offers to download it into `tools\vgmstream\` | Nero's voice lines |
| A current desktop browser (Chrome, Edge, Firefox) | playing |

## Setup

1. Unzip the release anywhere and install Python (see above).
2. Double-click **`KotorDMC.exe`**. It finds your Steam / GOG installs (or press **Browse...**)
   and shows how many of the required game files it found in each folder.
3. Press **Build game files**. This takes a while and needs about 1.5 GB of free space.
4. When the build finishes, the game opens in your browser. Next time, press **Play**. Keep the
   launcher window open while you play: it is the local server.

Windows may warn about an unknown publisher (the exe is unsigned). It is built from
`launcher/Launcher.cs` by `tools/build_launcher.ps1`, so you can build it yourself instead.

Without the exe: right-click `setup.ps1` → **Run with PowerShell**, then double-click
`start.bat` (opens http://localhost:8080/).

Run `setup.ps1` again any time to rebuild. Your game folders are remembered in
`setup.config.json` (local only).

## Controls

Press **H** or **Start** in game. Gamepad recommended. **Tab / Back** opens the options menu.

## For contributors

- `game/`: the web game (three.js). `tools/`: format readers and converters. `launcher/`: the
  Windows launcher (`powershell -File tools\build_launcher.ps1` builds `KotorDMC.exe`).
- `make_release.ps1` builds `dist/` from an allowlist of code and docs only, and refuses to
  finish if it finds game data, binaries, or personal paths.
- Never commit anything from `game/assets/` or `extracted/` (see `.gitignore`).

## Takedown

If you represent a rights holder and want something changed or removed, open an issue or
contact the maintainer. It will be handled promptly.

## Licence

The original code in this repository is under the MIT licence (`LICENSE`). The licence covers
this code only, never any game content. Third-party credits are in `NOTICE.md`.
