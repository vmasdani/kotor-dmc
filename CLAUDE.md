# KOTOR x DMC: map of the project

Browser game (three.js, plain ES modules, no build step). Every asset is built on the player's machine
from their own KOTOR 1 / KOTOR 2 / DMC installs; `game/assets/` and `extracted/` are git-ignored and never
released.

## Run and test

- `start.bat` or `powershell -File serve.ps1 -Port <n>`, then `http://localhost:<n>/index.html`.
- URLs: no query = start menu; `?stage=<id>` arena (STAGES, main.js); `?campaign=<id>&part=<n>` story;
  `?map=<module>` free play.
- A page error lands in `document.body.dataset.error`; `dataset.ready` is set once the game runs.
- No node on this machine: check changes by loading the page.

## The two player flags

`game.force` (a Jedi: Force moves, spectral sabers; without it droids and blaster) and `game.saber`
(lightsaber in hand; without it vibroblade and guard droid). Configs say `force: true/false`,
`saber: true/false` (STAGES in main.js, CAMPAIGNS, a part, a part's `play`). A step's `force: true` turns
the Force on mid-part. They are independent: KOTOR 2's Exile has the Force long before her lightsaber.
Ask these two, never the weapon id or whether the model in the hand has blades (stick.js may, for the
prop it is drawing).

## game/js

| File | What |
| --- | --- |
| main.js | Game (load, frame loop, hits, styles), FX, STAGES, ENEMY_KINDS, options, start menu. Index at its top |
| player.js | Player: input to actions, FORMS (the seven forms), guard / parry / guard droid, summoned swords |
| moves.js | which clip each action plays, combat tuning (DMC5_BINDINGS) |
| stick.js | StickFigure: the player's body, weapons in hand / on the back, trails; TrooperFigure |
| specials.js | Spiral Swords, sword shield, attack drones, small droid models (DROIDS) |
| familiars.js | Niman (V): unseen Force attacks / the soldier's droid |
| enemy.js | ranged trooper, laser sight, bolts |
| boss.js | FIGHTERS: melee enemies, bosses, teammates |
| eshield.js | enemy energy shields, BREAKERS (each style's shield-breaking moves) |
| stalemate.js | Niman: enemies are stunned instead of killed, the cane finishes them; Y's short stasis hold |
| campaign.js | campaign format (header), KOTOR 1 CAMPAIGNS, class Campaign (steps, dormant enemies, scenes, talk, save) |
| campaign_k2.js, _k2b.js, _k2c.js | KOTOR 2 chapters, in story order; add to campaign.js's tables |
| loadout.js | story loadout: styles and outfit per chapter, STYLES (icons), tutorials |
| palace.js | Bloody Palace (`?palace=k1\|k2&floor=n[&rest=1]`): floor tables per game, run save, rest areas, its loadout |
| life.js | a module's props, doors, neutral NPCs |
| world.js, nav.js | area meshes, collision, wallDist / clearLine; walkmesh grid and A* |
| kotor.js, kfx.js, anim.js, robe.js | KOTOR models and animation, lip sync (Lips), effect sprites, DMC clips, robe cloth |
| audio.js | sfx, voices (voiceFor), music |
| minimap.js, movies.js, kolto.js, browser.js, input.js, paddiagram.js | as named |

## Assets and tools

- `setup.ps1` runs everything in `tools/` in order (paths from `setup.config.json`). A new asset must be
  added there, or a fresh install will lack it.
- `tools/kotor_extract.ps1 list|extract <gameDir|archive> <outDir> <regex>` (through `-File`: ONE pattern),
  `kotor_tpc.ps1` (textures; PNG rows are bottom-first), `kotor_mdl.ps1`, `kotor_anim.ps1`,
  `kotor_module.py`, `kotor_dlg.py`, `kotor_audio.py`, `stage_assets.ps1`, `load_screens.ps1`,
  `icon_djemso.py`. KOTOR 2 files are all named `k2/...`.
- `make_release.ps1 -Version x.y.z -Zip -Exe` builds `dist\` from an allowlist and scans it.

## Conventions

- Comments say why, and `(user)` marks a decision the user made: keep those.
- Line endings are mixed per file (LF or CRLF): keep each file's own. `setup.ps1` has a BOM.
- Commit only when asked.
