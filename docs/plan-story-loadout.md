# Story loadout plan: styles and outfits by chapter

Status: built for KOTOR 1, and for KOTOR 2 (`game/js/loadout.js`).

## The option
- Start menu > Loadout, and Options: **Campaign loadout: Story / Unlock all**. Default: Story.
- Story: the chapter decides outfit, weapon and styles. Unlock all: as the game works today.
- Arena stages and free play always have everything.
- Replaying an earlier chapter gives that chapter's loadout, not everything earned later.

KOTOR 1 itself has no lightsaber forms, so *when* a style unlocks is the mod's choice.
Outfits follow the story.

## Styles and outfits, KOTOR 1
Each row lists what is new; earlier styles stay, except at the Jedi change (below). Most styles unlock
in the middle of a chapter, right before the fight they suit (next section).

| Chapter | New style | Outfit |
|---|---|---|
| Endar Spire | Soresu, Shii-Cho (guard droid) | Underwear (`pmbam`) until the footlocker step, then clothes (`pmbbm`) |
| Taris: Upper City | Ataru | Clothes; Sith armour where it is already forced |
| Taris: Lower City & Undercity | Echani | Light armor (`pmbcm`) |
| Taris: Sewers | Djem So (long sword) | Light armor |
| Taris: Black Vulkar Base | Niman (droid) | Combat suit (`pmbdm`) |
| Taris: Swoop Platform | - | Clothes |
| Taris: Sith Base | Makashi (quarterstaff) | Medium armor (`pmbem`) |
| Taris: Davik's Estate | - | Clothes |
| Dantooine: Jedi Enclave | **Jedi change**: Shii-Cho, Echani, then Soresu | Clothes before the Council, Jedi robe (`pmbim`) from the sparring match |
| Dantooine: Raiders | Ataru | Jedi robe |
| Dantooine: Sandral Feud, Crystal Cave, Star Map | - | Jedi robe |
| Manaan (all parts) | Makashi | Jedi robe (no sea suit yet: its model has not been looked up) |
| Tatooine (all parts) | Djem So | Jedi robe, also in the Sand People enclave: this campaign fights its way in, so no disguise |
| Kashyyyk (all parts) | Niman (Force), in the Shadowlands | Jedi robe |
| Korriban (all parts) | Juyo: all 8 | Dark robe (`pmbim`, texture 2) |
| Leviathan | all | Underwear in the cells until the gear is recovered, then Jedi robe |
| Lehon (all parts) | all | Jedi robe (Knight, texture 3) |
| Star Forge | all | Star Forge Robes (`pmbjm`, texture 2) |

**Jedi change:** training starts over with a lightsaber. Shii-Cho (a double-bladed staff, King Cerberus moves) is the first form, Soresu and
Echani carry over (Soresu from the first raiders on), the rest return one planet at a time.

## When a style unlocks
A style comes with its tutorial as the objective begins, and is put in hand: the fight ahead was picked
for it. The tutorial says why in one line. Replaying or resuming a chapter keeps what came before.

| KOTOR 1 | Style | Fight |
|---|---|---|
| Endar Spire, start | Soresu | - |
| Endar Spire, last hall | Shii-Cho | Sith squad with rifles, whose bolts the guard droid stops |
| Upper City, apartments | Ataru | officer and droids |
| Lower City, street | Echani | gang fight |
| Lower Sewers, slavers' camp | Djem So | Gamorreans with axes |
| Vulkar Base, barracks | Niman (droid) | a room full of gunners |
| Sith Base, upper level | Makashi | duel with the first Dark Jedi |
| Dantooine, after the Council | Shii-Cho, Echani | sparring match, Shii-Cho only |
| Dantooine, Matale grounds | Soresu | raiders with blasters |
| Dantooine, the Grove | Ataru | Sherruk and his band |
| Manaan, Sith hangar | Makashi | Dark Jedi |
| Tatooine, Dune Sea | Djem So | Gamorrean hunters |
| Kashyyyk, poachers' camp | Niman (Force) | six rifles, Jolee on your side |
| Korriban, Dreshdae | Juyo | four Sith students |

| KOTOR 2 | Style | Fight |
|---|---|---|
| Peragus, start | Soresu | - |
| Mining Tunnels, excavation | Ataru | droids in an open cave |
| Dormitories, shift control | Djem So | excavation droid, thick plating |
| Harbinger, command deck | Makashi | first Sith assassins |
| Peragus, the ramp | Niman | three waves of rifles |
| Citadel, the cell | Echani | hands only |
| Restoration Zone, camp | Shii-Cho | five mercenaries |
| Underground Base | Juyo | tank droid |

Fights with a style of their own (`limit` in `loadout.js`): the cell, the sparring match on Dantooine,
and the first two bouts against the handmaidens, whose rule in KOTOR 2 is hands and feet only. The bout
against all five is free.

## Styles and outfits, KOTOR 2
The hero is Meetra Surik, the Exile. She wakes up without the Force: the first steps of Peragus use the soldier kit (Overcharge, drones). Her Force powers come with the talk with Kreia in the morgue, before the first droids, and stay from then on; Soresu's tutorial is shown again with its Force moves. She never wears armor: it
would get in the way of the Force. She has no lightsaber until Bao-Dur helps her build one, right after the first look at Nar Shaddaa.

| Chapter | New style | Outfit |
|---|---|---|
| Peragus: Administration Level | Soresu | Underwear (`k2/pfbam`) |
| Peragus: Mining Tunnels | Ataru | Underwear until the emergency supplies, then miner's uniform (`k2/pfbcm`) |
| Peragus: Dormitories | Djem So | Miner's uniform; space suit outside on the asteroid |
| Harbinger | Makashi | Miner's uniform |
| Peragus: Escape | Niman | Miner's uniform |
| Citadel Station | Echani | Station clothes; bare hands in the cell |
| Citadel: the Exchange, Czerka | - | Station clothes |
| Telos: Restoration Zone | Shii-Cho | Padawan robe |
| Telos: Underground Base | Juyo: all 8 | Norris robe |
| Telos: Secret Academy | - | Gray Jedi robe |
| Nar Shaddaa: Refugee Sector, Favors, Jekk'Jekk Tarr | - | Baran Do novice robe; lightsaber from Favors on |
| Nar Shaddaa: Goto's Yacht | - | Matukai apprentice robe |
| Dxun: Jungle, Mandalorian Camp | - | Matukai adept robe |
| Onderon: Iziz | - | Ossus Keeper robe |
| Dantooine: Khoonda, Enclave Ruins | - | Jedi Knight robe |
| Dantooine: Battle of Khoonda | - | Baran Do Sage robe |
| Korriban: Sith Academy, Secret Tomb | - | Dark Jedi robe |
| Dxun: Tomb of Freedon Nadd | - | none: played as teammates |
| Onderon: Siege of the Palace | - | Arca Jeth's robe |
| The Last Council | - | Gray Jedi robe |
| Telos: Battle of Citadel Station, the Ravager | - | Padawan robe |
| Malachor V: surface, Trayus Academy | - | Jedi Master robe |

### Parts played as a teammate
A part with `play` in the campaign file swaps the hero for a teammate, with a few styles that fit and no Force
(except Visas). These limits also hold when
everything is unlocked.

| Part | Teammate | Styles |
|---|---|---|
| Jekk'Jekk Tarr: the hunters at the Ebon Hawk | Atton | Ataru, Echani |
| Jekk'Jekk Tarr: the cantina, the duel with Hanharr | Mira | Soresu, Ataru |
| Goto's Yacht: the rescue | Atton | Ataru, Echani |
| Dantooine: the lost clan | Mandalore | Djem So, Ataru |
| Dxun: the Sith camp | Mandalore | Djem So, Ataru |
| Dxun: Freedon Nadd's tomb | Visas Marr (with the Force) | Makashi, Niman |
| Siege of the Palace: east wing | Atton | Ataru, Echani |
| Malachor V: the fight with Hanharr | Mira | Soresu, Ataru |
| Trayus Academy: the first fight with Sion | Atton | Ataru, Echani |

## Blasters by chapter

The pistol is Nero's and Dante's, the rifle Vergil's. Each set is a pair of KOTOR's own models with its own
bolt colour; damage is the same for all of them. A chapter that is not listed keeps the set before it. The
table is `GUNS` / `GUN_AT` in `game/js/loadout.js`. A plain blaster at the start and a heavy one on Citadel
Station are the user's decision, the rest is a first choice.

KOTOR 1:

| From chapter (campaign id) | Set |
| --- | --- |
| endar | blaster |
| tarisLower | holdout |
| vulkarBase | ion |
| swoop | holdout |
| tarisSith | ion |
| davik | heavy |
| dantEnclave | blaster |
| dantooine | heavy |
| dantCave | sonic |
| dantRuins | ion |
| manAhto | heavy |
| manaan | ion |
| tatAnchorhead | disruptor |
| kasWalkway | bowcaster |
| korDreshdae | sonic |
| korTombs | disruptor |
| leviathan | heavy |
| lehonBeaches | sonic |
| lehonTemple | ion |
| starforge | assault |

KOTOR 2:

| From chapter (campaign id) | Set |
| --- | --- |
| peragus | blaster |
| perDorms | ion |
| harbinger | blaster |
| perEscape | ion |
| citadel | heavy |
| telosBase | ion |
| narRefugees | holdout |
| narJekk | disruptor |
| narYacht | ion |
| dxunJungle | sonic |
| dxunCamp | bowcaster |
| ondIziz | heavy |
| danKhoonda | sonic |
| danBattle | heavy |
| korValley | disruptor |
| dxunTomb | assault |
| danCouncil | disruptor |
| telSiege | assault |
| malSurface | disruptor |

Sets: blaster, holdout, heavy, ion, sonic, disruptor, bowcaster, assault.

## Guard on lock-on

With a lightsaber (KOTOR 1's protagonist from Dantooine, Meetra from the one she builds aboard the Ebon Hawk): the blade
guard, which parries bolts. Without one, in both games: the energy shield and the drawn blaster. A
bare-handed duel has neither.

## Enemy energy shields

Soldiers with kit and the heavier droids sometimes wear an energy shield (`game/js/eshield.js`): a second,
light blue bar and a force field. While it holds, hits do no damage, and only Djem So and Nero's Overture stagger. Its strength is
counted in solid Djem So hits: 5, 7 on the heavy ones, 11 on bosses. Overture burns it out in 2, 3 or 5 taps, or with one
planted charge of level 1, 2 or 3. Any other style takes about ten times as
many, blasters and teammates twice that. Nobody wears one while the story has Djem So locked (before the
Taris sewers, from Dantooine to the Tatooine dunes, before the Peragus dormitories). The second carrier of each stage part has one, then every third; none in the first chapter of each
game. A few bosses have one too.

## Cutscenes
Conversations are staged with what their `.dlg` files hold: the area's static cameras, who makes which gesture,
and how long a shot lasts (`tools/kotor_dlg.py`, `campaign.js` `_stage`). A camera that can't see the speaker is
passed over and the close-up of the mod is used instead. `['cut', shots]` plays shots without words, by KOTOR's
camera numbers: the kolto tank, Kreia going back to Sion, and the hand.

KOTOR 2's aliens have no recorded lines: the game picks a stock recording by race and mood (`alienvo.2da`), and
the build does the same.

KOTOR's prerendered movies play where the games' scripts play them (`game/js/movies.js`: before or after a part,
or after a step; `['movie', name]` inside a scene, `{ movie: name }` between two lines). A / Space skips one.
`tools/kotor_movies.ps1` converts them with the games' own Bink library and Windows' H.264 encoder. A missing
one is passed over.

## Styles on screen
- Top left, under the name: a D-pad with two pads per direction, inner = tap, outer = double tap.
  Only the style in use is lit, with its name below. Locked pads are faint.
- A locked direction does nothing except flash its pad.
- A new style shows a tutorial screen: its name, D-pad direction, strengths and main moves. It comes
  with the unlock (above), or with the gear where the chapter starts unarmed.
- A tutorial is shown at every unlock, but not again when a fight is restarted from its checkpoint.
  With **Always show tutorials** off, each is shown once (saved in the browser). The setting is in the Loadout
  menu and Options, on by default. Styles whose moves change with the Force
  (Soresu, Ataru, Makashi, Niman) have one for the soldier and one for the Jedi.

| D-pad | Tap | Double tap |
|---|---|---|
| Left | Soresu | Djem So |
| Right | Ataru | Shii-Cho |
| Up | Makashi | Niman |
| Down | Juyo | Echani |

When only the double-tap style is unlocked, a single tap selects it.

## Decided (2026-12-16)
1. One style per chapter; since 2026-12-17 at the fight that suits it, so the Endar Spire has two.
2. Dantooine starts the styles over.
3. No Sand People disguise.
4. Dark robe on Korriban.

## Left to do
- Manaan's sea suit: find the model.

## Force field doors

Locked force fields are solid. They drop when the step with KOTOR's own console for them is done
(`drops` in the campaign data) and stay down; on Telos, Bao-Dur takes them down as the party walks up
(`fieldsBy`). Peragus fuel depot: the fuel line, T3-M4 and the pumping station come on the second
visit (perEscape), because in KOTOR the fields there only open from their far side.

## Blaster button

The blaster fires when the button is let go: tap = shot, hold = charge shot only. The guard stays up
while charging.
