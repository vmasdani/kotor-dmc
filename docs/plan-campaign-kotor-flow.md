# Campaign rework plan: closer to the real KOTOR flow

Status: PLAN, nothing built yet. Taris first, Endar Spire fixes, engine pieces they need,
Niman soldier droids. Other planets get the same treatment later (sketch at the end).

Principle: same formula as now (point to point, objectives, fights), but each campaign follows
what actually happens in KOTOR at that spot. Fights only where KOTOR has fights. Everything
in between is walking through a living place (people, patrols, objects), shortened by a dash.
The Sith on Taris (and Korriban) are an occupying power, not a horde: patrols walk past you and
only the scripted encounters turn hostile.

Data source: the modules' own .git / .utc files (spawn spots, appearances, factions).
Faction ids in the .git: 1 = hostile, 2 / 4 = friendly, 5 = neutral. Most Sith patrols on
Taris are faction 2 (not hostile) in the game data; that backs the "civilised" rule.

---------------------------------------------------------------------------------------------
## A. Engine pieces (shared by every reworked campaign)

1. **No timer on the objective.** campaign.js update() writes `fmtTime(run.time)` into the
   objective line: drop it (keep "N left" for fights). run.time still counts for the rank
   screen (par grade stays).

2. **Dash (traversal sprint).** Out of combat only (no enemy aggroed / within ~20 m):
   L3 click or Shift toggles a sprint at ~1.8x runSpeed with the weapon-sheathed run clip; it
   drops on its own when a fight starts, on attack, or when the stick is released. Optional:
   auto-sprint after 1.5 s of uninterrupted running out of combat. Camera FOV +4 deg while
   sprinting.

3. **Save / Continue.** localStorage `kotordmc.save`:
   `{ campaign, part, step, checkpoint:[kx,ky], hp, run (stats), flags:{disguise,...}, chain }`.
   Written at every checkpoint (step start) and every part change. Main menu gets
   "Continue" on top. Loading a save: load the part, fast-forward steps 0..step-1
   (apply their opens / join / leave / flags without spawning), put the player at the
   checkpoint. The finished campaign writes the next one in the chain, so Continue walks the
   whole story in order.

4. **Ambient NPCs.** New `npcs` list per part (and helper to pull them from the .git):
   `[fighterOrModel, kx, ky, behaviour]` with behaviours `idle` (stand, idle clip, face
   something), `walk` (loop between KOTOR waypoints / given points, steering on the nav grid),
   `patrol` (Sith pairs walking a route, never aggro unless a step flags them), `talk` (two
   NPCs facing each other, talk clips), `cower` (scared civilians). Not hittable, no HP bar,
   player and allies pass through softly (push apart). Fighter gets `ambient: true` (no AI
   targeting). Cap ~20 active, cull by distance. Use full N_CommM / N_CommF bodies + heads,
   not the low-poly L_* "lite" appearances.

5. **Placeables.** world.js loads the module .git Placeable List (utp -> placeables.2da ->
   model) as static props: crates, terminals, footlockers, the escape pod wreck, and the
   **Star Map** on Korriban / Kashyyyk / Tatooine / Dantooine / Manaan (missing today). Needs a
   stage_assets/setup step to stage placeable models + textures (add to setup.ps1, release rule).

6. **Scene step type** (`type: 'scene'`): short scripted beats, gameplay paused or slowed,
   camera framing the spot. Actions: `walk` NPC to spot, `attack` NPC -> NPC (plays clip,
   victim dies), `say`, `hostile` (turn a group of ambient NPCs into a 'clear' step's enemies),
   `exit` (NPC walks off / despawns), `door` (blast door closes = blocker + mesh). Lets the
   game show "the Sith shoot the Aqualish, then turn on you" instead of enemies popping in.

7. **Appearance-accurate models.** Fighter defs get `tex` (texture override = appearance.2da
   `racetex` / `texa`) and the right head. New tool `tools/kotor_appear.py`: for every
   campaign boss / enemy, read its source .utc -> appearance row -> model, texture, head and
   diff against FIGHTERS. Known now: **Sand People chieftain = N_Tusken + texture N_Tusken05**
   (we use the plain warrior skin); Sand People rows 266-268 have N_Tusken02-04 skins for
   variety; Gamorreans 240-242 have c_Gammorean02-04. Run the audit over all campaigns and fix
   the rest it finds (governor, Sherruk, Mando commander, Sith master, Davik, Kandon, Uthar /
   Yuthura heads, Korriban students).

8. **Disguise.** `flags.disguise = 'sith'`: player body swaps to the Sith soldier armour
   (N_SithSoldier, helmet on), patrols and guards treat you as one of theirs (an elevator guard
   step passes). Loadout picks are restored when the flag clears.

---------------------------------------------------------------------------------------------
## B. Endar Spire corrections

What KOTOR actually does (end_m01aa .git):
- Republic soldiers (n_repsold) are fighting Sith all over the ship: crew deck
  (37.1,79.8 / 37.5,81.5 / 29.9,91.9 / 28.0,71.6), starboard hall (47.1,21.1).
- Bridge corridor (29-30.5, 119.9): a **Jedi (N_JediCounF) duels a Dark Jedi (N_SithAppren)**;
  the Jedi falls and the Dark Jedi turns on you and Trask. That is the real Dark Jedi fight.
- Bridge (29.7,144.5 / 31.9,142.0): Sith soldiers vs bridge crew (33.1,155.8 / 35.8,159.2).
- Starboard airlock (42.2, 100.6): **Darth Bandon** appears. Trask tells you to run, charges
  him, the blast door seals. Nobody fights Bandon here.

Changes:
- Crew deck / starboard hall: Republic soldier allies (ambient fighters) already fighting
  when you arrive; some fall, survivors stay.
- 'Break through to the bridge corridor' becomes: scene (Jedi vs Dark Jedi, Jedi dies) then
  boss step `darkJediEndar` = N_SithAppren body + its head, red **lightsaber** (not the
  apprentice's double vibroblade), ~350 hp, with the two Sith already there.
- Bridge step: the bridge crew are allies fighting beside you.
- Starboard airlock: the 'Defeat the Dark Jedi' boss step is **removed**. Replaced by a scene:
  Bandon (FIGHTERS.bandon model, not hittable) walks in through d6; Trask: "Darth Bandon,
  Malak's apprentice. Go, I'll hold him." Trask runs at him, blast door closes (d8 side),
  Trask leaves the party. Then 'Through the airlock'.
- Part 2 unchanged except the timer.

---------------------------------------------------------------------------------------------
## C. Taris

Canon order of the Taris campaigns (today's menu order is wrong: Sith Base comes after the swoop
race, before Davik):

  1. Upper City (NEW)  2. Lower City & Undercity (NEW)  3. Sewers (NEW)
  4. Black Vulkar Base (exists)  5. Swoop Platform (exists)  6. Sith Base (exists)
  7. Davik's Estate (exists)

Party: Carth from the start; Mission joins at the Undercity sewer gate; Zaalbar freed in the
Lower Sewers. Soldier loadout (vibroblade + blaster, no Force) as now.

### C1. Taris: Upper City (new campaign `tarisUpper`)

Part 1, m02af Hideout (no fight)
- Wake up in the apartment. Carth: crash, Bastila missing, the Sith have locked the planet
  down, lie low. Objective: leave the apartment. Footlocker placeable (gear) like Endar.

Part 2, m02ad Apartments  **FIGHT 1: the 3 Sith**
- Ambient: scared families in their doorways (84-86, 84-87), wounded civilians
  (124.2,89.6 / 108.2,140.4 / 137.5,125.5 / 88.8,97.0), maintenance droid (90.9,102.6).
- Scene at the end of the hall: Sith officer (85.3,143.6) and two troopers (80.2,137.9 /
  92.0,133.5) interrogating an Aqualish (85.4,144.8). They shoot him, notice you, attack.
- Clear: 3 Sith (officer + 2). These are the only Sith you fight in the Upper City.
- Exit to the street.

Part 3, m02ac Upper City (Zelka Forn's clinic side)  **FIGHT 2: the 2 bullies**
- Ambient: shoppers walking (98.8,109.8 / 83.9,116.5 / 79.1,108.0 / 118.2,106.2 /
  176.7,103.0 / 193.7,91.2 / 179.1,87.7 / 184.7,91.8), protocol droids, astromechs,
  Kebla Yurt's shop, Zelka Forn's clinic + medical droid.
- Sith patrol pairs walk their beat (96.6,92.1 + 93.4,92.0; 180.8,100.4 + 183.3,101.5)
  and ignore you.
- Scene: two thugs (a human smuggler 192.2,107.1 and an Aqualish 193.8,106.4) shaking down an
  old man (193.7,109.6) for credits. They turn on you. Clear: 2 thugs.
- The old man thanks you, points you on to the north side / the Lower City elevator.

Part 4, m02ab Upper City North  **Sith costume**
- Ambient: drunks (146-149, 102-104), Gorton's anti-alien rally and listeners (106-124,
  100-111), Janice Nall's droid shop + T3-M4 (95-108, 56-63), merchants, protocol droids,
  Sith patrol pairs (104.8-106.7, 93.5-93.7; 213-219, 104) walking.
- Costume: see open question Q1. Default plan: a lone Sith patrol pair in the far east
  alley (213.4,103.8 / 219.1,104.0) catches you without papers -> fight 2 Sith -> interact
  on the body: take the armour (flag disguise = sith).
- Disguised: walk past the elevator guard (127.8,129.2): scene, he waves you through.
- Exit: elevator to the Lower City.

### C2. Taris: Lower City & Undercity (new campaign `tarisLower`)

Note: the swoop-gang fights are in the Lower City in KOTOR; the Undercity is outcasts and
rakghouls, plus the Sith around the crashed pod.

Part 1, m03aa Lower City  **FIGHT 3: stray gang packs**
- Ambient: Lower City commoners, Hidden Bek guards at their door (357.4,199.6) neutral,
  Javyar's cantina door guard (351.9,175.5).
- Two or three Black Vulkar packs on the streets (one is the .git pair at 457.9,153.5 /
  458.4,145.9), hostile. The Bek base turrets stay off (not our fight).
- Exit: the Undercity elevator.

Part 2, m04aa Undercity  **FIGHT 4: rakghouls, FIGHT 5: the Sith at the pod**
- Ambient: the outcast village (huts, beggars, outcast 254.4,226.6, more from the .git),
  Canderous with three of Davik's thugs leaning on someone (170-177, 238-240): scene only,
  no fight (sets up Canderous for Davik's Estate).
- Rakghoul packs, from the .git:
  A (139-181, 192-213, one big rakghoul) west of the village,
  B (267-281, 112-134, the 47-hp alpha at 268.1,114.5),
  C (317-323, 133-140).
- Crash site: the escape pod wreck (placeable) with a dying Republic soldier (323.4,242.2):
  scene, he says the Vulkars dragged Bastila off.
- A Sith squad combing the wreck: patrol leader (298.8,177.0) + troopers (318.0,181.6 /
  317.4,165.1), plus 2-3 more to make it a proper platoon. Clear.
- Mission at the sewer gate: she joins (her brother-figure Zaalbar is in the sewers). Exit:
  into the Lower Sewers.

### C3. Taris: Sewers (new campaign `tarisSewers`)

Part 1, m05aa Lower Sewers  **FIGHTS: Gamorrean raiders + rakghouls**
- Rakghoul pack (236-245, 222-227); Gamorrean raider squads (243.7,210.3 pair;
  elite group 237-245, 180-193 with the 66-hp raider; leader group 293-296, 75-78).
- Free Zaalbar from the Gamorreans' cell (interact); he joins.
- Exit: up to the Upper Sewers.

Part 2, m05ab Upper Sewers  **FIGHTS + boss: the rancor**
- Rakghouls + kath hounds (87-103, 360-378), the assault probe droid (187.5,383.3),
  Gamorrean raiders (216-220, 410-415).
- Boss: the sewer rancor (247.2,310.7), FIGHTERS.rancor.
- Two Vulkars at the base door (285.5,312.0 / 285.7,309.4). Exit: into the Black Vulkar base
  (chains into vulkarBase).

### C4. Existing Taris campaigns
- Reorder: vulkarBase, swoop, tarisSith, davik.
- Pass through the same rules: timer off, ambient NPCs where the place is lived in
  (swoop platform crowd, Sith base clerks?), audit their bosses' models.

### Assets Taris needs (setup.ps1 + stage_assets, never in git)
- Maps: m02af, m02ad, m02ac, m02ab, m04aa, m05aa (m03aa, m05ab already staged).
- Bodies: n_duros, n_walrusman, n_smuggler, n_commm / n_commf + heads, n_twilekf,
  n_jedicounf (Endar), n_sithappren head, c_drdprobe, c_gammorean (+ 02-04 textures),
  c_rakghoul, droid NPCs (protocol, astromech).
- Creature-rig check (node-overlap test) for c_rakghoul, c_gammorean, c_drdprobe: each that
  fails gets its own anim_<x>.json via the setup.ps1 creature loop.
- Placeable models of the modules above.

---------------------------------------------------------------------------------------------
## D. Niman form, soldier version: droid assistants

Jedi Niman stays as built (unseen Force attacks). Without Force powers, Niman's familiars become
visible combat droids, mapped onto the same command shapes:

**Y = floating combat remote(s)** (KOTOR probe-droid model c_drdprobe, small, hover at the
shoulder; physical attacks, steel sparks):
- Y / Y Y: the remote darts to the target and rams it (the Phantom Cut hits and timing).
- Hold Y (charged): several remotes swarm the target and hammer it, last hit knocks away.
- Lock + forward + Y: remote drives straight through the target in a line (Piercer).
- Rapid: repeated Y taps chain fast ram hits (Hedgehog / rapid flurry slot).
- Launch / air versions reuse the ram with a lift.

**X = repeating blaster** (in V's casting hand; no lightning):
- X: 3-round burst (regular shot).
- Hold X: charged shot, one heavy bolt with knockback.
- Lock + forward + X (proposal): **Piercing Bolt**, a fast slug that passes through every
  enemy on a line (mirrors Griffon's Breakthrough line). Alternative: ion bolt that stuns
  droids and drops shields.

**Hold B (Force Storm slot):** proposal = orbital strike called down by the remotes (marker
circle, delayed blast), or a war droid dropped in; to decide later.

Movement-never-stops rule, arm-only overlays, alwaysGuard on lock-on, Final Attack all kept.

---------------------------------------------------------------------------------------------
## E. Other planets (after Taris; same rules)

- Korriban: the Academy (m35aa) is peaceful: students and masters walking, sparring, talking;
  you are a prospective student. Fights: duelling-ring champion (optional), the Valley
  (tuk'ata), the Tomb of Naga Sadow (terentateks), Uthar + Yuthura at the end. Star Map
  visible (placeables).
- Tatooine: chieftain model fix (texture); Anchorhead crowd if a part passes it.
- Then each remaining planet: cut to the sections that have fights in KOTOR, ambient NPCs and
  placeables everywhere else.

---------------------------------------------------------------------------------------------
## Open questions

Q1. Sith armour source. Options: (a) default above, a lone patrol pair in the Upper City North
    alley; (b) take it from the 3 Sith killed in the apartments (one fewer Sith fight);
    (c) no fight, steal it from a locker.
Q2. One "Taris" campaign with many parts, or the separate campaigns above chained by the save?
    (Plan assumes separate campaigns, each with its own rank screen.)
Q3. Lock + forward + X for soldier Niman: Piercing Bolt or ion bolt?

Build order: A1 + A2 + A3 (small), B, A6 scenes, A4 NPCs, A7 audit, C1, A8, C2, A5 placeables,
C3, D, then E.
