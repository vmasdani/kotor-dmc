# KOTOR × DMC: an unofficial fan mod

![Revan facing Darth Malak on the Star Forge with Vergil's Force Edge style: purple and blue sabers](docs/banner.png)
<sub>Revan against Darth Malak on the Star Forge, in Vergil's Force Edge style (Form VII, Juyo): a lightsaber in each hand, purple right, blue left.</sub>

Play as Revan with Devil May Cry movesets (Nero, Dante, Vergil) against Knights of the Old
Republic enemies, in KOTOR's own areas, in your browser.

> **Unofficial, non-commercial fan project.** Not affiliated with, endorsed or sponsored by
> Lucasfilm, Disney, Aspyr, BioWare, or Capcom. *Star Wars: Knights of the Old Republic* and
> *Devil May Cry* are trademarks of their respective owners.
>
> **No game content is included** (the screenshot above is from a local build). This download contains only original code and conversion
> tools. The setup step builds the models, maps, textures, animations and audio on your own
> computer from **your own legally owned copies** of the games. Never share the files it
> generates (`game/assets/`, `extracted/`).

## Characters and styles

Revan fights with the movesets of four Devil May Cry characters, each mapped to a lightsaber form:

- **Nero**: the young hothead with the Red Queen sword and the Devil Bringer arm. Revs his blade for charged hits, pulls enemies in, answers blows with heavier ones.
- **Dante**: the demon hunter. Acrobatic and aggressive, with the most styles: sword, saber throw and bare fists.
- **Vergil**: Dante's brother, the cold swordsman. Iaido draws with the Yamato, or two blades with the Force Edge.
- **V**: the poet with the cane. Fights from range with unseen Force attacks while he keeps walking.

Styles switch live on the D-pad (keys 1-4); a double tap picks the second style on that direction.

1. **Form I: Shii-Cho**, Dante (Sparda): wide sweeps for crowds, Round Trip saber throw, auto-blocks bolts. Double tap ▶ / 2.
2. **Form II: Makashi**, Vergil (Yamato): precise iaido cuts, Rapid Slash, Void Slash, Summoned Swords. ▲ / 3.
3. **Form III: Soresu**, Nero (Red Queen): the balanced default; Force Charge revs, Snatch, Force Lightning. ◀ / 1.
4. **Form IV: Ataru**, Dante (Rebellion): maximum offence, Swordmaster tricks and summoned swords. ▶ / 2.
5. **Form V: Djem So**, Nero (Tomboy): brute force, every hit heavy. Double tap ◀ / 1.
6. **Form VI: Niman**, V: unseen Force blades, lightning and Force Storm, cast on the move. Double tap ▲ / 3.
7. **Form VII: Juyo**, Vergil (Force Edge): two sabers, most damage dealt and taken. ▼ / 4.
8. **Teräs Käsi**, Dante (Balrog): unarmed, punch and kick modes, flares up the longer the combo runs. Double tap ▼ / 4.

## How to play

**You only need the launcher download and your own copies of the games. Nothing else to install.**
Python, the conversion tools and everything else are inside the download.

1. Own **Star Wars: Knights of the Old Republic** (PC, Steam or GOG) and **Devil May Cry 5**
   (PC, Steam), installed.
2. Download the latest `kotor-dmc-fanmod-*.zip` from
   [Releases](https://github.com/vmasdani/kotor-dmc/releases) and unzip it anywhere.
   Don't use GitHub's green "Code" button: that's the source code, without the launcher.
3. Double-click **`KotorDMC.exe`**. It finds your games (or press **Browse...**) and shows how
   many of the required game files it found in each folder.
4. Press **Build game files**. This takes a while, needs an internet connection and about
   1.5 GB of free space.
5. When the build finishes, the game opens in your browser. Next time, just press **Play**.
   Keep the launcher window open while you play.

Windows may say the publisher is unknown (the exe isn't signed): click **More info → Run anyway**.

## Controls

Press **H** or **Start** in game. Gamepad recommended. **Tab / Back** opens the options menu.

## For developers (running from source)

Players can skip this. From a source checkout you need Python 3.10+ with
`pip install numpy mmh3 zstandard`, then run `powershell -ExecutionPolicy Bypass -File setup.ps1`
(asks for anything it can't find) and `start.bat` (http://localhost:8080/).

- `game/`: the web game (three.js). `tools/`: format readers and converters. `launcher/`: the
  Windows launcher (`tools\build_launcher.ps1` builds `KotorDMC.exe`).
- `make_release.ps1 -Version x.y.z -Exe -Zip` builds the player download: code, the launcher and a
  bundled Python (`tools\build_runtime.ps1`: python.org embeddable build + numpy / mmh3 /
  zstandard wheels). It refuses to finish if it finds game data or personal paths.
- `make_release.ps1` builds `dist/` from an allowlist of code and docs only, and refuses to
  finish if it finds game data, binaries, or personal paths.
- Never commit anything from `game/assets/` or `extracted/` (see `.gitignore`).

## Takedown

If you represent a rights holder and want something changed or removed, open an issue or
contact the maintainer. It will be handled promptly.

## Licence

The original code in this repository is under the MIT licence (`LICENSE`). The licence covers
this code only, never any game content. Third-party credits are in `NOTICE.md`.
