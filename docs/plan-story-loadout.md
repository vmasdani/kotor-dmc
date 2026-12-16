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
Each row lists what is new; earlier styles stay, except at the Jedi change (below).

| Chapter | New style | Outfit |
|---|---|---|
| Endar Spire | Soresu | Underwear (`pmbam`) until the footlocker step, then clothes (`pmbbm`) |
| Taris: Upper City | Ataru | Clothes; Sith armour where it is already forced |
| Taris: Lower City & Undercity | Teräs Käsi | Light armor (`pmbcm`) |
| Taris: Sewers | Djem So (long sword) | Light armor |
| Taris: Black Vulkar Base | Niman (droid) | Combat suit (`pmbdm`) |
| Taris: Swoop Platform | - | Clothes |
| Taris: Sith Base | Makashi (quarterstaff) | Medium armor (`pmbem`) |
| Taris: Davik's Estate | - | Clothes |
| Dantooine: Jedi Enclave | **Jedi change**: Shii-Cho, Soresu, Teräs Käsi | Clothes before the Council, Jedi robe (`pmbim`) from the sparring match |
| Dantooine: Raiders | Ataru | Jedi robe |
| Dantooine: Sandral Feud, Crystal Cave, Star Map | - | Jedi robe |
| Manaan (all parts) | Makashi | Jedi robe (no sea suit yet: its model has not been looked up) |
| Tatooine (all parts) | Djem So | Jedi robe, also in the Sand People enclave: this campaign fights its way in, so no disguise |
| Kashyyyk (all parts) | Niman (Force) | Jedi robe |
| Korriban (all parts) | Juyo: all 8 | Dark robe (`pmbim`, texture 2) |
| Leviathan | all | Underwear in the cells until the gear is recovered, then Jedi robe |
| Lehon (all parts) | all | Jedi robe (Knight, texture 3) |
| Star Forge | all | Star Forge Robes (`pmbjm`, texture 2) |

**Jedi change:** training starts over with a lightsaber. Shii-Cho is the first form, Soresu and
Teräs Käsi carry over, the rest return one planet at a time.

## Styles and outfits, KOTOR 2
The hero is Meetra Surik, the Exile. She is a Jedi from the start, so she has her Force powers in every chapter. She never wears armor: it
would get in the way of the Force. She has no lightsaber until Bao-Dur helps her build one, right after the first look at Nar Shaddaa.

| Chapter | New style | Outfit |
|---|---|---|
| Peragus: Administration Level | Soresu | Underwear (`k2/pfbam`) |
| Peragus: Mining Tunnels | Ataru | Underwear until the emergency supplies, then miner's uniform (`k2/pfbcm`) |
| Peragus: Dormitories | Djem So | Miner's uniform; space suit outside on the asteroid |
| Harbinger | Makashi | Miner's uniform |
| Peragus: Escape | Niman | Miner's uniform |
| Citadel Station | Teräs Käsi | Station clothes; bare hands in the cell |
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
| Jekk'Jekk Tarr: the hunters at the Ebon Hawk | Atton | Ataru, Teräs Käsi |
| Jekk'Jekk Tarr: the cantina, the duel with Hanharr | Mira | Ataru, Juyo |
| Goto's Yacht: the rescue | Atton | Ataru, Teräs Käsi |
| Dantooine: the lost clan | Mandalore | Djem So, Ataru |
| Dxun: the Sith camp | Mandalore | Djem So, Ataru |
| Dxun: Freedon Nadd's tomb | Visas Marr (with the Force) | Makashi, Niman |
| Siege of the Palace: east wing | Atton | Ataru, Teräs Käsi |
| Malachor V: the fight with Hanharr | Mira | Ataru, Juyo |
| Trayus Academy: the first fight with Sion | Atton | Ataru, Teräs Käsi |

## Styles on screen
- Top left, under the name: a D-pad with two pads per direction, inner = tap, outer = double tap.
  Only the style in use is lit, with its name below. Locked pads are faint.
- A locked direction does nothing except flash its pad.
- A new style shows a tutorial screen: its name, D-pad direction, strengths and main moves. It comes
  at the start of the chapter, or with the gear where the chapter starts unarmed.
- Each tutorial is shown once (saved in the browser). **Always show tutorials** (Loadout menu and
  Options, off by default) shows it again every time. Makashi and Niman have one for the soldier and
  one for the Jedi, because their moves change with the Force.

| D-pad | Tap | Double tap |
|---|---|---|
| Left | Soresu | Djem So |
| Right | Ataru | Shii-Cho |
| Up | Makashi | Niman |
| Down | Juyo | Teräs Käsi |

When only the double-tap style is unlocked, a single tap selects it.

## Decided (2026-12-16)
1. One style per chapter.
2. Dantooine starts the styles over.
3. No Sand People disguise.
4. Dark robe on Korriban.

## Left to do
- Manaan's sea suit: find the model.
