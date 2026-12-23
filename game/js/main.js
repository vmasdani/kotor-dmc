// The game itself: one page, one Game. Where things are in this file:
//   STAGES, ENEMY_KINDS        arena stages (?stage=<id>) and every enemy kind (campaigns use them too)
//   OUTFITS, WEAPONS, *_KEY    Tab-menu choices and their localStorage keys
//   PlayerBolt, PlantedCharge  the player's shots
//   FX                         every visual effect (g.fx.*)
//   Game                       load (constructor: stage / campaign / story loadout), the frame loop, hits,
//                              tokens, styles (setMoveset), `force` and `saber` (see usePowers)
//   PhotoMode, OptionsMenu     pause screens
//   loadoutPreview, menuFigure, PLANET_LORE, startMenu   the start menu (no ?stage / ?campaign / ?map)
// The other files: see CLAUDE.md at the project root.
import * as THREE from 'three';
import { AnimLib } from './anim.js';
import { Input, LAYOUT_KEY } from './input.js';
import { padDiagram } from './paddiagram.js';
import { fxMat, fxSprite, fxTex, makeBoltVisual } from './kfx.js';
import { Player, CHARGE_STEP, STYLE_FORM, GADGETS, GADGET_NAMES, GADGET_ICONS, GADGET_KEY, defaultGadget, equippedGadgets, toggleGadget } from './player.js';
import { Trooper, Bolt } from './enemy.js';
import { SHIICHO_ACTIONS, STAFF_BINDINGS, STAFF_ACTIONS, DEFAULT_BINDINGS, ACTIONS, STYLE_RANKS, TUNING, DMC5_BINDINGS, DMC5_ACTIONS, LANDINGS, DANTE_BINDINGS, DANTE_ACTIONS, KALINA_BINDINGS, KALINA_ACTIONS,
  VERGIL_BINDINGS, YAMATO_BINDINGS, FORCEEDGE_BINDINGS, VERGIL_ACTIONS, YAMATO_ACTIONS, FORCEEDGE_ACTIONS, V_BINDINGS, NIMAN_ACTIONS,
  BALROG_BINDINGS, BALROG_ACTIONS, BALROG_KICK_BINDINGS, BALROG_KICK_ACTIONS } from './moves.js';
import { ClipBrowser } from './browser.js';
import { NERO_BONES, setNeroHandedness } from './stick.js';
import { Robe } from './robe.js';
import { droidModel, setDroids, droidIcon } from './specials.js';
import { fetchModels, fetchRetry, SABER_COLORS, KModel, KAnimator, makeProp, addSaberBlade, HOOKED } from './kotor.js';
import { GameAudio, trackLabel } from './audio.js';
import { ArenaWorld, KotorWorld } from './world.js';
import { Fighter, FIGHTERS } from './boss.js';
import { CAMPAIGNS, Campaign, campaignStage, BEST_KEY, loadSave, gameOf, HERO_K1 } from './campaign.js';
import { K2_KINDS, K2_MAPS } from './campaign_k2.js';
import { K2B_KINDS, K2B_MAPS } from './campaign_k2b.js';
import { K2C_KINDS, K2C_MAPS } from './campaign_k2c.js';
import { btnTag, btnTags, STYLES, styleIcon, styleOfForm, DpadView, StyleTutor, StyleBook, storyLoadout, teamArmor, gunOf, isStoryLoadout, LOADOUT_KEY, LOADOUT_OPTS, TUTOR_ALWAYS_KEY, isTutorAlways } from './loadout.js';
import { maybeShield, SAP, SHOT_SAP } from './eshield.js';
import { staleWatch } from './stalemate.js';
import { loadLife, lifeModels, fetchSome } from './life.js';
import { PALACE_MAPS, palaceStage, Palace, palaceUrl, loadRun, clearRun, runInfo, loadoutChoices, cycleLoadout, loadoutValue, firstArea, LAST_FLOOR, palaceStages } from './palace.js';

// spawn points come from kotor_map.ps1 (centre of the largest walkable room)
const MAPS = {
  m14aa: { name: 'Dantooine', bg: 0x9fb4c8, fog: [60, 260] },
  m01aa: { name: 'Endar Spire', bg: 0x05060a, fog: [30, 90] },
  // Star Forge viewing platform: Malak at his spot from sta_m45ad.git (KOTOR coords + facing), no troopers
  m45ad: { name: 'Star Forge (Malak)', bg: 0x03040a, fog: [40, 170], boss: { pos: [202.176, 247.608, 0.157], dir: [0, -1] } },
  m03af: { name: 'Taris Swoop Platform', bg: 0x1a1c24, fog: [40, 160] },
  m05ab: { name: 'Taris Upper Sewers', bg: 0x0a0c0a, fog: [25, 110] },
  // Taris as KOTOR plays it (campaign.js tarisUpper / tarisLower / tarisSewers)
  m03ae: { name: "Taris Javyar's Cantina", bg: 0x0c0d10, fog: [25, 110] },
  m11aa: { name: 'Taris Hidden Bek Base', bg: 0x0c0d10, fog: [25, 110] },
  m12aa: { name: 'Ebon Hawk', bg: 0x03040a, fog: [30, 120] },
  m02af: { name: 'Taris Hideout', bg: 0x0c0d10, fog: [20, 80] },
  m02aa: { name: 'Taris Upper City Apartments', bg: 0x0c0d10, fog: [25, 110] },
  m02ac: { name: 'Taris Upper City South', bg: 0x2a3446, fog: [60, 260] },
  m02ab: { name: 'Taris Upper City North', bg: 0x2a3446, fog: [60, 260] },
  m04aa: { name: 'Taris Undercity', bg: 0x14120e, fog: [35, 150] },
  m05aa: { name: 'Taris Lower Sewers', bg: 0x0a0c0a, fog: [25, 110] },
  m10ac: { name: 'Black Vulkar Base Garage', bg: 0x0c0d10, fog: [30, 130] },
  m41aa: { name: 'Lehon Central Beach', bg: 0x9fc4dc, fog: [80, 400] },
  m41ab: { name: 'Lehon South Beach', bg: 0x9fc4dc, fog: [80, 400] },
  m41ac: { name: 'Lehon North Beach', bg: 0x9fc4dc, fog: [80, 400] },
  m43aa: { name: "The One's Settlement", bg: 0x8fb0c8, fog: [60, 260] },
  m44ab: { name: 'Temple Catacombs', bg: 0x0a0806, fog: [25, 110] },
  m41ad: { name: 'Lehon Temple Exterior', bg: 0x9fc4dc, fog: [80, 400] },
  m14ad: { name: 'Dantooine Sandral Grounds', bg: 0x9fb4c8, fog: [60, 260] },
  m14ac: { name: 'Dantooine Grove', bg: 0x9fb4c8, fog: [60, 260] },
  m17aa: { name: 'Tatooine Anchorhead', bg: 0xd2bd92, fog: [60, 320] },
  m18ac: { name: 'Tatooine Eastern Dune Sea', bg: 0xd8c08e, fog: [80, 420] },
  // Dantooine and Tatooine as KOTOR plays them (campaign.js dantEnclave / dantFeud / dantCave /
  // dantRuins, tatAnchorhead / tatDunes)
  m13aa: { name: 'Dantooine Jedi Enclave', bg: 0x9fb4c8, fog: [40, 180] },
  m50aa: { name: 'Yavin Station', bg: 0x05060a, fog: [25, 110] },
  m14ab: { name: 'Dantooine Matale Grounds', bg: 0x9fb4c8, fog: [60, 260] },
  m14ae: { name: 'Dantooine Crystal Cave', bg: 0x080a0c, fog: [20, 90] },
  m15aa: { name: 'Dantooine Ruins', bg: 0x0a0a08, fog: [25, 110] },
  m16aa: { name: 'Dantooine Sandral Estate', bg: 0x0c0d10, fog: [25, 100] },
  m17ab: { name: 'Tatooine Docking Bay', bg: 0xd2bd92, fog: [40, 160] },
  m17ac: { name: "Tatooine Yuka Laka's Droid Shop", bg: 0x1a140e, fog: [15, 60] },
  m17ad: { name: 'Tatooine Hunting Lodge', bg: 0x1a140e, fog: [15, 60] },
  m17ae: { name: 'Tatooine Swoop Registration', bg: 0x1a140e, fog: [15, 60] },
  m17af: { name: 'Tatooine Cantina', bg: 0x1a140e, fog: [15, 60] },
  m18aa: { name: 'Tatooine Dune Sea', bg: 0xd8c08e, fog: [80, 420] },
  m18ab: { name: 'Tatooine Sand People Territory', bg: 0xd8c08e, fog: [80, 420] },
  m23ad: { name: 'Kashyyyk Chieftain\'s Hall', bg: 0x14180c, fog: [30, 140] },
  m40ac: { name: 'Leviathan Hangar', bg: 0x06080c, fog: [30, 140] },
  m45ac: { name: 'Star Forge Deck Three', bg: 0x05060c, fog: [30, 150] },
  m40ad: { name: 'Leviathan Bridge', bg: 0x05060a, fog: [30, 120] },
  m42aa: { name: 'Lehon Rakatan Settlement', bg: 0x8fb0c8, fog: [60, 260] },
  m45aa: { name: 'Star Forge Deck', bg: 0x03040a, fog: [40, 170] },
  m01ab: { name: 'Endar Spire Starboard', bg: 0x05060a, fog: [30, 90] },
  m09aa: { name: 'Taris Sith Base', bg: 0x06070a, fog: [30, 100] },
  m09ab: { name: "Taris Governor's Quarters", bg: 0x06070a, fog: [25, 80] },
  m03aa: { name: 'Taris Lower City', bg: 0x14161c, fog: [40, 170] },
  m10aa: { name: 'Black Vulkar Base', bg: 0x0c0d10, fog: [30, 130] },
  m10ab: { name: 'Black Vulkar Base Lower Level', bg: 0x0c0d10, fog: [30, 130] },
  m08aa: { name: "Davik's Estate", bg: 0x0c0b0a, fog: [30, 130] },
  m27aa: { name: 'Manaan Sith Base', bg: 0x0a0c10, fog: [30, 130] },
  m28aa: { name: 'Hrakert Station', bg: 0x060b10, fog: [25, 110] },
  m20aa: { name: 'Sand People Enclave', bg: 0x2a1c12, fog: [25, 110] },
  m24aa: { name: 'Kashyyyk Upper Shadowlands', bg: 0x0e140a, fog: [25, 120] },
  m40aa: { name: 'Leviathan Detention Block', bg: 0x05060a, fog: [30, 120] },
  m44aa: { name: 'Temple of the Ancients', bg: 0x0a0806, fog: [30, 130] },
  m44ac: { name: 'Temple Summit', bg: 0x0a0806, fog: [30, 130] },
  m45ab: { name: 'Star Forge Deck Two', bg: 0x03040a, fog: [40, 170] },
  m40ab: { name: 'Leviathan Command Deck', bg: 0x05060a, fog: [30, 120] },
  m25aa: { name: 'Kashyyyk Lower Shadowlands', bg: 0x0a0f08, fog: [20, 100] },
  m35aa: { name: 'Korriban Sith Academy', bg: 0x0a0605, fog: [30, 130] },
  m36aa: { name: 'Korriban Valley of the Dark Lords', bg: 0x6a3a26, fog: [60, 260] },
  m26ad: { name: 'Manaan Docking Bay', bg: 0x0a1418, fog: [40, 180] },
  m26ae: { name: 'Ahto City East Central', bg: 0x0c1820, fog: [40, 170] },
  m28ab: { name: 'Manaan Sea Floor', bg: 0x02080c, fog: [12, 70] },
  m28ac: { name: 'Hrakert Kolto Control', bg: 0x060a0c, fog: [25, 100] },
  m28ad: { name: 'Hrakert Rift', bg: 0x02060a, fog: [12, 80] },
  m22aa: { name: 'Kashyyyk Czerka Landing Port', bg: 0x18200e, fog: [40, 180] },
  m22ab: { name: 'Kashyyyk Great Walkway', bg: 0x18200e, fog: [40, 180] },
  m23aa: { name: 'Rwookrrorro', bg: 0x18200e, fog: [40, 180] },
  m33aa: { name: 'Korriban Dreshdae', bg: 0x181210, fog: [40, 170] },
  m33ab: { name: 'Korriban Academy Approach', bg: 0x181210, fog: [30, 130] },
  m34aa: { name: 'Korriban Shyrack Cave', bg: 0x060504, fog: [20, 100] },
  m37aa: { name: 'Tomb of Ajunta Pall', bg: 0x080504, fog: [25, 110] },
  m38aa: { name: 'Tomb of Tulak Hord', bg: 0x080504, fog: [25, 110] },
  m38ab: { name: 'Tomb of Marka Ragnos', bg: 0x080504, fog: [25, 110] },
  m39aa: { name: 'Tomb of Naga Sadow', bg: 0x080504, fog: [25, 110] },
  // KOTOR 2 (its files are built only with a KOTOR 2 install: setup.ps1, kotor2 step)
  ...K2_MAPS, ...K2B_MAPS, ...K2C_MAPS, // KOTOR 2 (campaign_k2.js)
  ...PALACE_MAPS, // areas only the Bloody Palace plays (palace.js)
};

// KOTOR-style stages (?stage=<id>): fixed map, loadout and waves, then an optional boss.
// Before Dantooine Revan is no Jedi yet: vibroblade + blaster, no Force powers (Devil Bringer
// off); from Dantooine on: Jedi robe, lightsaber, powers.
// waves: [[enemy kind, count], ...] per wave. at: player start (KOTOR x, y; default: map spawn).
// bossAt: KOTOR spot + facing from the module's .git (default: in front of the player).
// allies: teammates (boss.js FIGHTERS with ally). music: the module's own battle track
// (MusicBattle in its .git -> ambientmusic.2da).
const STAGES = {
  endar: { name: 'Endar Spire', map: 'm01aa', outfit: 'pmbbm', saber: false, force: false, allies: ['trask'], music: 'mus_bat_sithbs.mp3',
    waves: [[['trooper', 2]], [['trooper', 2], ['sithBlade', 1]], [['trooper', 2], ['sithBlade', 2]]] },
  taris: { name: 'Taris: Swoop Platform', map: 'm03af', outfit: 'pmbbm', saber: false, force: false, allies: ['bastila', 'carth'], music: 'mus_bat_gang.mp3',
    waves: [[['vulkarGun', 2], ['vulkar', 1]], [['vulkar', 2], ['vulkarGun', 2]]], boss: 'brejik' },
  vulkarbase: { name: 'Taris: Black Vulkar Base', map: 'm10ac', outfit: 'pmbbm', saber: false, force: false, at: [107.7, 42],
    allies: ['carth', 'mission'], music: 'mus_bat_gang.mp3',
    waves: [[['vulkar', 2], ['vulkarGun', 1]], [['vulkar', 1], ['vulkarGun', 1], ['twilekGuard', 1]]], boss: 'kandon',
    bossAt: { pos: [107.66, 54.52, 0.79], dir: [0, -1] } },
  // the Upper City cantina's duel ring (user: a stage of its own): the five duelists one at a time from the far corner
  // (spawnAt: tar02_wpopparena2), then Bendak Starkiller's death match. One against one: no allies
  duelring: { name: 'Taris: The Duel Ring', map: 'm02ae', outfit: 'pmbbm', saber: false, force: false, at: [209.6, 100],
    allies: [], music: 'mus_bat_gang.mp3', spawnAt: { pos: [190.5, 99.9, 0], dir: [1, 0] },
    waves: [[['duelDuncan', 1]], [['duelGerlon', 1]], [['duelIce', 1]], [['duelMarl', 1]], [['duelTwitch', 1]]], boss: 'bendak',
    bossAt: { pos: [190.5, 99.9, 0], dir: [1, 0] } },
  dantooine: { name: 'Dantooine: Mandalorian Raiders', map: 'm14ad', outfit: 'pmbim', saber: true, force: true, at: [474.7, 113.2], // the raiders' camp floor (z 56; 462,118 was a hilltop)
    allies: ['bastila', 'carth'], music: 'mus_bat_acad.mp3',
    waves: [[['mando', 2], ['mandoBlade', 1]], [['mando', 2], ['mandoBlade', 2]], [['mando', 3], ['mandoBlade', 2]]] },
  juhani: { name: 'Dantooine: The Grove', map: 'm14ac', outfit: 'pmbim', saber: true, force: true, at: [431, 380],
    allies: ['bastila', 'carth'], music: 'mus_bat_acad.mp3',
    waves: [], boss: 'juhani', bossAt: { pos: [441.386, 380.159, 62.531], dir: [-1, 0] } },
  tatooine: { name: 'Tatooine: Dark Jedi Ambush', map: 'm17aa', outfit: 'pmbim', saber: true, force: true, at: [151, 70],
    allies: ['carth', 'canderous'], music: 'mus_bat_townint.mp3',
    waves: [[['darkJedi', 1], ['darkJediDbl', 1]], [['darkJedi', 2], ['darkJediDbl', 1]]] },
  calo: { name: 'Tatooine: Calo Nord', map: 'm18ac', outfit: 'pmbim', saber: true, force: true, at: [300, 280], // by the rock ruins, not mid-dune
    allies: ['mission', 'canderous'], music: 'mus_bat_desert.mp3',
    waves: [[['walrus', 2], ['rodian', 1]], [['walrus', 1], ['rodian', 2]]], boss: 'calo',
    bossAt: { pos: [320, 285, 81.8], dir: [-0.97, -0.24] } },
  kashyyyk: { name: 'Kashyyyk: Slavers & Chuundar', map: 'm23ad', outfit: 'pmbim', saber: true, force: true, at: [24, 16],
    allies: ['zaalbar', 'mission'], music: 'mus_bat_kash.mp3',
    waves: [[['czerka', 2], ['czerkaA', 1]], [['czerka', 2], ['wookie', 2]]], boss: 'chuundar',
    bossAt: { pos: [13.98, 6.97, 3.79], dir: [0.56, 0.83] } },
  leviathan: { name: 'Leviathan: Saul Karath', map: 'm40ad', outfit: 'pmbim', saber: true, force: true, at: [262, 55],
    allies: ['carth', 'canderous'], music: 'mus_bat_sithbs.mp3',
    waves: [[['trooper', 2], ['sithBlade', 1]], [['trooper', 2], ['darkJedi', 1]]], boss: 'saul',
    bossAt: { pos: [276.36, 54.81, 9.0], dir: [-1, 0] } },
  // Lehon north beach: young rancors hunting the Rakata (save them), then the big one
  lehon: { name: 'Lehon: Rancors on the Beach', map: 'm41ad', outfit: 'pmbim', saber: true, force: true, at: [176, 128],
    allies: ['juhaniAlly', 'rakataAlly', 'rakataAlly'], music: 'mus_bat_ruins.mp3',
    waves: [[['rancorS', 2]], [['rancorS', 3]]], boss: 'rancor', bossAt: { pos: [220.11, 157.39, 36.94], dir: [-0.71, -0.71] } },
  starforge: { name: 'Star Forge: Assault', map: 'm45aa', outfit: 'pmbim', saber: true, force: true,
    allies: ['juhaniAlly', 'jolee'], music: 'mus_bat_slehey.mp3',
    waves: [[['trooper', 2], ['sithBlade', 2]], [['darkJedi', 1], ['darkJediF', 1], ['trooper', 2]], [['darkJediF', 2], ['darkJediDbl', 1]]] },
  // the final duel: alone
  malak: { name: 'Star Forge: Darth Malak', map: 'm45ad', outfit: 'pmbim', saber: true, force: true,
    allies: [], music: 'mus_bat_malak.mp3',
    waves: [], boss: 'malak', bossAt: { pos: [202.176, 247.608, 0.157], dir: [0, -1] } },
};
// stage enemy kinds: ranged (Trooper AI) or melee (Fighter AI, boss.js FIGHTERS)
const ENEMY_KINDS = {
  trooper: { ranged: { body: 'n_sithsoldier', gun: 'w_blstrrfl_001', hp: 100 } },
  vulkarGun: { ranged: { body: 'n_swoopgang', gun: 'w_blstrpstl_001', hp: 70 } },
  mando: { ranged: { body: 'n_mandalorian', gun: 'w_blstrrfl_001', hp: 130 } },
  vulkar: { melee: 'vulkar' },
  // the duel ring's fighters (campaign.js FIGHTERS.duel*): gunslingers among them, all on the Fighter AI
  duelDuncan: { melee: 'duelDuncan' }, duelGerlon: { melee: 'duelGerlon' }, duelIce: { melee: 'duelIce' },
  duelMarl: { melee: 'duelMarl' }, duelTwitch: { melee: 'duelTwitch' },
  mandoBlade: { melee: 'mandoBlade' },
  sithBlade: { melee: 'sithBlade' },
  rancorS: { melee: 'rancorS' },
  twilekGuard: { ranged: { body: 'n_twilekf', head: 'twilek_f02', gun: 'w_hvyblstr_001', hp: 90 } },
  darkJedi: { melee: 'darkJedi' },
  darkJediF: { melee: 'darkJediF' },
  darkJediDbl: { melee: 'darkJediDbl' },
  wookie: { melee: 'wookie' },
  rakata: { melee: 'rakata' },
  walrus: { ranged: { body: 'n_walrusman', gun: 'w_hvyblstr_001', hp: 90 } },
  sithOfficer: { ranged: { body: 'n_sithcomm', head: 'n_sithoffmh', gun: 'w_blstrpstl_001', hp: 85 } },
  sithOfficerF: { ranged: { body: 'n_sithcomf', head: 'n_sithofffh', gun: 'w_blstrpstl_001', hp: 75 } },
  warDroid: { melee: 'warDroid' },
  assassinDroid: { melee: 'assassinDroid' },
  twilekGunner: { ranged: { body: 'n_twilekm', head: 'twilek_m', gun: 'w_hvyblstr_001', hp: 95 } },
  sithAppren: { melee: 'sithAppren' },
  rodian: { ranged: { body: 'n_rodian', gun: 'w_blstrpstl_001', hp: 80 } },
  // Davik's estate (tar_m08aa): Duros guards, his Trandoshan bounty hunter, Davik himself
  duros: { ranged: { body: 'n_duros', gun: 'w_blstrpstl_001', hp: 80 } },
  trandoshan: { ranged: { body: 'n_trandoshan', gun: 'w_blstrrfl_001', hp: 150 } },
  // Yavin Station: Suvam Tan's Trandoshans (campaign.js yavin), the gunners; the blades are FIGHTERS.trandoBlade
  trandoGun: { ranged: { body: 'n_trandoshan', tex: 'p_trndoshan', gun: 'w_hvrptbltr_001', hp: 150 } },
  trandoBlade: { melee: 'trandoBlade' },
  // in his armour (tar08_davik082 wears g_a_class6007: PMBEM, texture variation 7; user)
  // name: who he is in a scene's lines (campaign _speakerEnt; user: his line showed one of his Twi'lek slaves, tags davikslave*)
  davik: { ranged: { name: 'Davik Kang', body: 'pmbem', tex: 'pmbe07', head: 'n_davikh', gun: 'w_hvyblstr_001', hp: 220 } },
  // Dantooine
  kathHound: { melee: 'kathHound' },
  kathHoundB: { melee: 'kathHoundB' },
  // Manaan Sith base: the Selkath trainees (n_selkath, no head), Mark IV assault droids
  selkath: { melee: 'selkath' },   // own rig + clips (anim_selkath): Fighters, not human-clip gunners
  selkathH: { melee: 'selkathH' },
  mkFour: { melee: 'mkFour' },
  selkathCrazed: { melee: 'selkathCrazed' },
  // Tatooine Sand People: gaffi stick warriors, rifle and repeating-blaster gunners
  tusken: { melee: 'tusken' },
  tuskenG: { ranged: { body: 'n_tusken', gun: 'w_blstrrfl_001', hp: 90 } },
  tuskenH: { ranged: { body: 'n_tusken', gun: 'w_rptnblstr_001', hp: 120 } },
  // Kashyyyk Shadowlands beasts
  kataarn: { melee: 'kataarn' },
  kinrath: { melee: 'kinrath' },
  czerka: { ranged: { body: 'n_czerkaoff', head: 'comm_w_m', gun: 'w_blstrrfl_001', hp: 90 } },
  czerkaA: { ranged: { body: 'n_czerkaoff', head: 'comm_a_m', gun: 'w_blstrrfl_001', hp: 90 } },
  // Korriban (campaign.js fighters): academy students, Yuthura, the Valley's tuk'ata, a second terentatek
  sithStudent: { melee: 'sithStudent' },
  sithStudentB: { melee: 'sithStudentB' },
  sithStudentF: { melee: 'sithStudentF' },
  yuthura: { melee: 'yuthura' },
  tukata: { melee: 'tukata' },
  tukataQueen: { melee: 'tukataQueen' },
  terentatekS: { melee: 'terentatekS' },
  // Taris (campaign.js fighters / the modules' own .utc looks): the apartment raid's Sith officer
  // (Sith_Mal_Black), the Undercity patrol leader (Sith_Soldier_02 red armour), Davik's bounty hunter
  sithPatrolOfc: { ranged: { body: 'n_sithcomm', head: 'comm_b_m', tex: 'n_sithcomm01', gun: 'w_blstrrfl_001', hp: 110 } },
  trooperLead: { ranged: { body: 'n_sithsoldier', tex: 'n_sithsoldier02', gun: 'w_blstrrfl_001', hp: 140 } },
  bountyHunter: { ranged: { body: 'n_smuggler', head: 'comm_b_m', tex: 'n_smuggler01', gun: 'w_blstrpstl_001', hp: 100 } },
  rakghoul: { melee: 'rakghoul' }, rakghoulA: { melee: 'rakghoulA' },
  gamorrean: { melee: 'gamorrean' }, gamorreanB: { melee: 'gamorreanB' }, gamorreanC: { melee: 'gamorreanC' }, gamorreanD: { melee: 'gamorreanD' },
  gamorreanBoss: { melee: 'gamorreanBoss' }, probeDroid: { melee: 'probeDroid' },
  // Dantooine ruins: the Builders' guardian droids (campaign.js fighter)
  spyderDroid: { melee: 'spyderDroid' },
  // Manaan: the Sith hangar guards on the docks (g_sithtroop02 / 06: Sith_Mal_White, uniform and
  // comm_w_m head), the firaxa sharks (campaign.js fighters)
  sithAgent: { ranged: { body: 'n_sithcomm', head: 'comm_w_m', gun: 'w_blstrrfl_001', hp: 95 } },
  firaxa: { melee: 'firaxa' }, firaxaBull: { melee: 'firaxaBull' },
  // Patrol Captain Dehno on the Great Walkway (kas22_dehno_01, Czerka_Commander)
  czerkaCapt: { ranged: { body: 'n_czerkaoff', head: 'comm_b_m', gun: 'w_blstrrfl_001', hp: 150 } },
  // Korriban (campaign.js fighters): Dreshdae's Sith students, the Shyrack cave, the Valley tombs' droids
  sithStudentF2: { melee: 'sithStudentF2' }, sithStudentT: { melee: 'sithStudentT' },
  shyrack: { melee: 'shyrack' }, shyrackAlpha: { melee: 'shyrackAlpha' }, tukataDire: { melee: 'tukataDire' },
  ...K2_KINDS, ...K2B_KINDS, ...K2C_KINDS, // KOTOR 2 (campaign_k2.js)
  mkOne: { melee: 'mkOne' }, mkTwo: { melee: 'mkTwo' },
  warDroid3: { melee: 'warDroid3' }, warDroid4: { melee: 'warDroid4' }, warDroid5: { melee: 'warDroid5' },
  // Lehon: the One's tribe (campaign.js fighter)
  rakataBlack: { melee: 'rakataBlack' },
};

const BINDINGS_KEY_BASE ='kotordmc.bindings.v6'; // v6: DMC5 animation set (+ '.dmc4' without it)
const MIRROR_KEY = 'kotordmc.mirror.v1';
const GRIP_KEY_BASE = 'kotordmc.grips.v7'; // v7: Blue Rose on mount 55 (+ handedness, + set)
const FIRE_KEY = 'kotordmc.enemyFire.v1';
// difficulty (user: named like KOTOR's Jedi ranks; for now it only makes enemies tougher: their health, so a
// longer fill of the health bar). hp: what every enemy's health is multiplied by (boss.js, enemy.js); teammates keep theirs
export const DIFFICULTIES = [
  // (user) as DMC5's: Apprentice = Devil Hunter, Jedi Knight = Son of Sparda, Jedi Master = Dante Must Die. DMC5 keeps an
  // enemy's health and cuts the player's damage instead (x0.75 on Son of Sparda, x0.5 on Dante Must Die: the DMC wikis),
  // the same hits to kill as health x1 / x1.33 / x2. (Was x1 / x1.7 / x2.5, the user's first numbers.)
  { id: 'apprentice', name: 'Apprentice', hp: 1, dmc: 'Devil Hunter' },
  { id: 'knight', name: 'Jedi Knight', hp: 4 / 3, dmc: 'Son of Sparda' },
  { id: 'master', name: 'Jedi Master', hp: 2, dmc: 'Dante Must Die' },
];
const DIFF_KEY = 'kotordmc.difficulty.v1';
// camera distance behind the player (user: DMC5's camera sits closer than the old 5.5 m). Near is the default; Far is the old one
const CAM_KEY = 'kotordmc.camDist.v1';
const CAM_DISTS = { near: { name: 'Near (DMC5)', d: 3.8 }, mid: { name: 'Middle', d: 4.6 }, far: { name: 'Far', d: 5.5 } };
const camChoice = () => (CAM_DISTS[localStorage.getItem(CAM_KEY)] ? localStorage.getItem(CAM_KEY) : 'near');
const difficulty = () => DIFFICULTIES.find((d) => d.id === localStorage.getItem(DIFF_KEY)) || DIFFICULTIES[1];
const POWERS_KEY = 'kotordmc.freePowers.v1'; // free play Force powers switch ('0' = off)
const WAVE_KEY = 'kotordmc.waveSize.v1';
const MOVESET_KEY = 'kotordmc.moveset.v1';
const DUMMY_KEY = 'kotordmc.dummies.v1';
const MOVENAMES_KEY = 'kotordmc.moveNames.v1'; // show move names (Rebellion, Combo B...): off by default
const STYLE_LABEL = { nero: 'Nero', dante: 'Dante', staff: 'Dante · Shii-Cho', yamato: 'Vergil · Yamato', forceedge: 'Vergil · Force Edge', niman: 'V',
  balrog: 'Dante · Echani (punch)', balrogKick: 'Dante · Echani (kick)' };
// bodies with their own head: the Sith armour's helmet; canon Revan's hood and mask are part of his
// torso mesh (KOTOR's N_DarthRevanH head is an empty stub: nothing renders)
const NO_HEAD = new Set(['n_sithsoldier', 'n_darthrevanm', 'k2/spacesuit01', 'k2/p_mandalorebb']);
// Darth Revan's mask (kotor.js HOOKED, on n_darthrevanm's own head): a small file fetched with every load; an install
// built before it shows him unmasked
async function loadHooked() {
  if (!('revmask2hook' in HOOKED)) HOOKED.revmask2hook = (await fetchSome(['v_revmask2_dur'])).v_revmask2_dur || null;
}
// the player's head: PMHC04, KOTOR's white male head 4, the face usually taken as canon Revan's
const PLAYER_HEAD = 'pmhc04';
// KOTOR 2 is optional: were its files built? (GET: serve.ps1 and the launcher abort HEAD requests)
const hasK2 = () => fetchRetry('assets/kotor/mod/k2/101per.json').then((r) => r.ok).catch(() => false);
// weapons taken away, Echani only (loadout.js `fists`). B stays: Echani's B moves are kicks and punches (user: B in the
// Batu Rem cell fight)
const FISTS_OFF = ['gun', 'rev'];
const UNARMED_OFF = ['melee', 'gun', 'devil', 'rev', 'buster', 'formLeft', 'formRight', 'formUp', 'formDown'];
const OUTFIT_KEY = 'kotordmc.outfit.v1', WEAPON_KEY = 'kotordmc.weapon.v1', SABER_KEY = 'kotordmc.saberColor.v1';
// Vergil Force Edge (Juyo) sabers, one colour per hand: right purple, left blue by default
const FE_RIGHT_KEY = 'kotordmc.feSaberRight.v1', FE_LEFT_KEY = 'kotordmc.feSaberLeft.v1';
const feColor = (key, def) => (SABER_COLORS[localStorage.getItem(key)] ? localStorage.getItem(key) : def);
// player body models (medium build): PMBB clothes, PMBI Jedi robe, PMBJ dark hooded robe
// n_darthrevanm: canon Revan, the masked, hooded Dark Lord of KOTOR's flashbacks (Unique_Darth_Revan_Male_CUTSCN)
const OUTFITS = { n_darthrevanm: 'Masked Sith Lord (hood and mask)' /* (user) the name is a spoiler */, pmbim: 'Jedi robe', pmbjm: 'Dark Jedi robe', pmbbm: 'Clothes (Endar Spire)', pmbcm: 'Light armor (class 4)',
  pmbdm: 'Combat suit (class 5)', pmbem: 'Medium armor (class 6)', pmbfm: 'Heavy armor (class 7)', pmbgm: 'Battle armor (class 8)',
  pmbhm: 'Powered armor (class 9)' };
// stage outfits, chosen on the start menu: soldier stages (before Dantooine) and Jedi stages
const SOLDIER_OUTFIT_KEY = 'kotordmc.outfitSoldier.v1', JEDI_OUTFIT_KEY = 'kotordmc.outfitJedi.v1';
// stage weapons, also chosen on the start menu / Options: soldier stages default to the vibroblade, Jedi to the saber
const SOLDIER_WEAPON_KEY = 'kotordmc.weaponSoldier.v1', JEDI_WEAPON_KEY = 'kotordmc.weaponJedi.v1';
const WEAPONS = { saber: { model: 'w_lghtsbr_001', saber: true, name: 'Lightsaber' }, vibro: { model: 'w_vbroswrd_001', name: 'Vibroblade' } };
const $ = (id) => document.getElementById(id);
const _ray = new THREE.Raycaster(), _camDir = new THREE.Vector3(), _sunOff = new THREE.Vector3(8, 16, 6);
const _tcA = new THREE.Vector3(); // talk camera scratch
const _nearM = new THREE.Vector3(); // enemyNear: a big body's nearest point

window.addEventListener('error', (e) => { document.body.dataset.error = String(e.message); showError(e.message); });
window.addEventListener('unhandledrejection', (e) => { document.body.dataset.error = String(e.reason); showError(String(e.reason)); });
function showError(msg) { const el = $('loading'); el.style.display = 'flex'; el.classList.remove('pic'); el.textContent = 'Error: ' + msg; }
// the loading screen (user): the step being loaded, a bar and "n / LOAD_STEPS" (skeleton, DMC5, Dante, Vergil, V,
// KOTOR models, the area, its people: steps a page skips just move the bar on)
const LOAD_STEPS = 8;
const LOAD_ORDER = ['skeleton', 'dmc5', 'dante', 'vergil', 'v', 'kotor', 'area', 'people'];
function loadStep(key, text) {
  const n = LOAD_ORDER.indexOf(key) + 1;
  if ($('loadText')) $('loadText').textContent = text;
  if ($('loadBar')) $('loadBar').firstChild.style.width = (100 * (n - 1) / LOAD_STEPS) + '%';
  if ($('loadCount')) $('loadCount').textContent = n + ' / ' + LOAD_STEPS;
}
// behind it, the game's own loading screen of the area this page loads (the start menu's level pictures)
function loadPic() {
  const qs = new URLSearchParams(location.search);
  let map = null;
  try {
    if (CAMPAIGNS[qs.get('campaign')]) map = CAMPAIGNS[qs.get('campaign')].parts?.[Math.max(0, +qs.get('part') || 0)]?.map;
    else if (qs.get('palace')) map = palaceStage(qs.get('palace'), +qs.get('floor') || 1, !!qs.get('rest'))?.map;
    else if (qs.get('stage')) map = STAGES[qs.get('stage')]?.map;
    else map = qs.get('map');
  } catch { map = null; }
  if (!map) return;
  const el = $('loading'), k2 = map.startsWith('k2/');
  const img = new Image();
  // the game's logo over the picture's top panel (style.css; tools/load_screens.ps1 builds it: none on older builds)
  // (absolute: a url() in a custom property is read against the stylesheet, not the page)
  const logo = new URL(`assets/kotor/${k2 ? 'k2/load/kotor2logo' : 'load/logo_sw_02'}.png`, location.href).href;
  img.onload = () => { el.style.setProperty('--pic', `url("${img.src}")`); el.style.setProperty('--logo', `url("${logo}")`); el.classList.add('pic'); el.classList.toggle('k2', k2); };
  img.onerror = () => { if (!img.src.endsWith('/default.png')) img.src = `assets/kotor/${k2 ? 'k2/' : ''}load/default.png`; };
  img.src = levelPic(map);
}

// Nero's shots (user: straight and fast, no homing blob): a KOTOR blaster bolt in the gun's colour, aimed
// once as it leaves the barrel. A charged one is bigger per level and bursts where it lands, hitting
// everything in the blast.
class PlayerBolt {
  constructor(game, from, dir, target, def, level) {
    this.g = game; this.def = def; this.level = level; this.target = target;
    this.speed = level ? 60 : 80;
    this.color = game.gun.color;
    const aim = target && target.hittable ? target.chestPos(new THREE.Vector3()).sub(from) : dir.clone().setY(0);
    this.vel = aim.normalize().multiplyScalar(this.speed);
    this.r = level ? 0.16 + 0.08 * level : 0.09;
    this.group = makeBoltVisual(this.color, 1.1 + 0.35 * level, 0.24 + 0.16 * level);
    this.group.position.copy(from);
    this.group.lookAt(from.clone().add(this.vel));
    game.scene.add(this.group);
    this.left = Math.min(60, game.world.wallDist?.(from, this.vel.clone().normalize(), 60) ?? 60); // metres to the wall
    this.dead = false;
  }
  update(dt) {
    const g = this.g, p = this.group.position, d = this.vel.clone().normalize();
    const step = Math.min(this.left, this.speed * dt);
    // the first enemy along this step's stretch
    let hit = null, at = step;
    for (const e of g.enemies) {
      if (!e.hittable) continue;
      const c = e.chestPos(new THREE.Vector3()).sub(p), along = Math.max(0, Math.min(step, c.dot(d)));
      if (along <= at && c.addScaledVector(d, -along).length() < this.r + 0.6) { hit = e; at = along; }
    }
    p.addScaledVector(d, at);
    this.left -= at;
    if (hit || this.left <= 0.01) this.burst(hit);
  }
  burst(hit) {
    const g = this.g, p = this.group.position, rad = this.level ? 1.2 + 0.5 * this.level : 0.7;
    for (const e of g.enemies) {
      if (!e.hittable) continue;
      const c = e.chestPos(new THREE.Vector3());
      const d = c.distanceTo(p);
      if (d > rad) continue;
      const dir = new THREE.Vector3(c.x - p.x, 0, c.z - p.z);
      if (dir.lengthSq() < 1e-4) dir.copy(this.vel).setY(0);
      dir.normalize();
      e.takeHit({ dmg: this.def.dmg * (d < this.r + 0.8 ? 1 : 0.6), dir, push: this.def.push || 0, juggle: this.def.juggle, stun: 0.6, gun: true, heavy: this.level > 0 });
      g.onHit(e, this.def, false);
      if (e === this.target) hit = e;
    }
    // from level 2 (user) it sticks to one enemy: the target, or who stood in the way. Nero's, not Dante's volley
    if (hit && this.level > 1 && !this.def.volley) plantCharge(g, hit, this.def, this.level);
    g.fx.flash(p.clone(), this.color, rad * 0.6);
    g.fx.impact(p.clone(), this.color, this.level ? 1.5 : 0.9);
    if (this.level) { g.audio.sfx('hitBlast', 0.7); g.shake(0.1 + 0.05 * this.level); }
    this.kill();
  }
  kill() {
    this.dead = true;
    this.g.scene.remove(this.group);
    this.group.traverse((o) => { if (!o.isSprite) o.geometry?.dispose(); o.material?.dispose(); });
  }
}

// Ataru's Kalina Ann (user: like a grenade launcher): a rocket that flies straight, a flame at its tail and a smoke trail,
// and blows up on the first enemy or wall in its way, or at its range: everyone within def.blastR is thrown (full damage near
// the middle, 0.7 at the edge). The charged one (def.big, High Explosive) slower, bigger and with a bigger blast
const ROCKET_SMOKE = 0.03;
class Rocket {
  constructor(g, from, dir, target, def) {
    this.g = g; this.def = def; this.target = target; this.dead = false;
    this.speed = def.big ? 30 : 38;
    const aim = target && target.hittable ? target.chestPos(new THREE.Vector3()).sub(from) : dir.clone().setY(0);
    this.vel = aim.normalize().multiplyScalar(this.speed);
    const s = def.big ? 1.5 : 1;
    this.group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 0.34 * s, 8).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x5a5e62, metalness: 0.5, roughness: 0.5 }));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035 * s, 0.1 * s, 8).rotateX(Math.PI / 2).translate(0, 0, 0.22 * s),
      new THREE.MeshStandardMaterial({ color: 0xb03020, metalness: 0.3, roughness: 0.5 }));
    this.flame = fxSprite('fx_flare02', 0xffa040, 0.55 * s);
    this.flame.position.z = -0.24 * s;
    const glow = fxSprite('fx_flare01', 0xff7020, 1.1 * s, 0.6);
    glow.position.z = -0.3 * s;
    this.group.add(body, tip, this.flame, glow);
    this.group.position.copy(from);
    this.group.lookAt(from.clone().add(this.vel));
    g.scene.add(this.group);
    this.left = Math.min(50, g.world.wallDist?.(from, this.vel.clone().normalize(), 50) ?? 50); // metres to the wall
    this.smokeT = 0;
  }
  update(dt) {
    const g = this.g, p = this.group.position, d = this.vel.clone().normalize();
    const step = Math.min(this.left, this.speed * dt);
    let hit = null, at = step;
    for (const e of g.enemies) {
      if (!e.hittable) continue;
      const c = e.chestPos(new THREE.Vector3()).sub(p), along = Math.max(0, Math.min(step, c.dot(d)));
      if (along <= at && c.addScaledVector(d, -along).length() < 0.7) { hit = e; at = along; }
    }
    p.addScaledVector(d, at);
    this.left -= at;
    this.flame.material.rotation = Math.random() * Math.PI * 2;
    this.flame.scale.setScalar((this.def.big ? 0.8 : 0.55) * (0.8 + 0.4 * Math.random()));
    // smoke: soft grey puffs left behind, swelling and fading
    for (this.smokeT -= dt; this.smokeT <= 0; this.smokeT += ROCKET_SMOKE) {
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x9a948c, alphaMap: fxTex('fx_flare02'), transparent: true, opacity: 0.5, depthWrite: false }));
      puff.position.copy(p).addScaledVector(d, -0.3);
      const big = this.def.big ? 1.4 : 1;
      g.fx.add(puff, 0.7, (it, k) => { puff.scale.setScalar(big * (0.25 + 0.9 * k)); puff.material.opacity = 0.45 * (1 - k); puff.position.y += 0.004; });
    }
    if (hit || this.left <= 0.01) this.explode(hit);
  }
  explode(hit) {
    const g = this.g, at = this.group.position.clone(), def = this.def, R = def.blastR || 2.4;
    this.kill();
    for (const e of g.enemies) {
      if (!e.hittable) continue;
      const c = e.chestPos(new THREE.Vector3()), dist = c.distanceTo(at);
      if (e !== hit && dist > R) continue;
      const dir = new THREE.Vector3(c.x - at.x, 0, c.z - at.z);
      if (dir.lengthSq() < 0.01) dir.copy(this.vel).setY(0);
      e.takeHit({ dmg: def.dmg * (e === hit || dist < 1 ? 1 : 0.7), dir: dir.normalize(), push: def.push || 6, launch: def.big ? 7 : 4, juggle: def.juggle, stun: def.big ? 1.2 : 0.8, gun: true, heavy: true,
        sap: def.big ? SHOT_SAP : undefined }); // High Explosive breaks shields, as a full Charge Shot
      g.onHit(e, def, false);
    }
    const s = R / 2.4;
    const ball = fxSprite('fx_flare02', 0xff6a28, 1), wave = fxSprite('fx_lensring', 0xffa070, 1);
    ball.position.copy(at); wave.position.copy(at);
    g.fx.add(ball, 0.5, (it, k) => { ball.scale.setScalar(R * (1 + 2 * Math.sqrt(k))); ball.material.opacity = 1 - k * k; });
    g.fx.add(wave, 0.45, (it, k) => { wave.scale.setScalar(R * 2 * (0.2 + 0.8 * Math.sqrt(k))); wave.material.opacity = 0.9 * (1 - k); });
    for (let i = 0; i < (def.big ? 10 : 6); i++) { // the smoke the blast leaves
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x5c5650, alphaMap: fxTex('fx_flare02'), transparent: true, opacity: 0.6, depthWrite: false }));
      const o = new THREE.Vector3((Math.random() - 0.5) * R, Math.random() * R * 0.4, (Math.random() - 0.5) * R);
      puff.position.copy(at).add(o);
      g.fx.add(puff, 1.2, (it, k) => { puff.scale.setScalar(R * (0.6 + 0.9 * k)); puff.material.opacity = 0.55 * (1 - k); puff.position.y += 0.01; });
    }
    g.fx.flash(at.clone(), 0xfff0d0, 0.6 * s);
    g.fx.sparks(at.clone(), 0xff9a50, Math.round(24 * s), 8, 0.16, 0.5);
    const floor = g.world.floorAt(at.x, at.z, at.y);
    if (floor !== null && at.y - floor < 2.5) g.fx.groundQuake(new THREE.Vector3(at.x, floor, at.z), 0xff6a28, R, 0.6);
    g.audio.sfx('grenade', 1, def.big ? 0.8 : 1);
    g.hitstop = Math.max(g.hitstop, def.big ? 0.07 : 0.04);
    g.shake(def.big ? 0.45 : 0.25);
  }
  kill() {
    this.dead = true;
    this.g.scene.remove(this.group);
    this.group.traverse((o) => { if (!o.isSprite) o.geometry?.dispose(); o.material?.dispose(); });
  }
}

// What Nero's charged bolt (level 2 and 3) and his held Overture leave on their target (user: more payoff): a small red light that blips like one of
// KOTOR's mines, faster and faster, then blows up and throws whoever is near. Another charged bolt on a marked enemy adds
// its level; one who dies first goes off at once.
const CHARGE_FUSE = 2.5, CHARGE_RED = 0xff2a1a;
const CHARGE_LV = [{ mul: 0.9, r: 2.4 }, { mul: 1.6, r: 3 }, { mul: 2.4, r: 3.8 }]; // mul: of the bolt's own damage
function plantCharge(g, e, def, level) {
  const on = (g.blobs || []).find((b) => b.host === e && !b.dead);
  if (on) {
    on.level = Math.min(3, on.level + level);
    if (def.blast || !on.def.blast) on.def = def;
  }
  else (g.blobs ||= []).push(new PlantedCharge(g, e, def, level));
}
class PlantedCharge {
  constructor(g, host, def, level) {
    this.g = g; this.host = host; this.def = def; this.level = level;
    this.t = 0; this.fuse = CHARGE_FUSE; this.phase = 0.99; // the first blip at once
    this.dead = false;
    this.glow = fxSprite('fx_flare02', CHARGE_RED, 1);
    this.core = fxSprite('fx_flare02', 0xffd0c0, 1);
    this.group = new THREE.Group();
    this.group.add(this.glow, this.core);
    for (const s of this.group.children) { s.material.depthTest = false; s.renderOrder = 5; } // shows through the body it sits in
    this.at = host.chestPos(new THREE.Vector3());
    this.group.position.copy(this.at);
    g.scene.add(this.group);
  }
  update(dt) {
    const e = this.host, g = this.g;
    if (e.removed && !e.dead) return this.kill(); // taken away by the story, or another area
    if (!e.removed) e.chestPos(this.at);
    this.group.position.copy(this.at);
    this.t += dt;
    if (e.dead) this.fuse = Math.min(this.fuse, this.t + 0.25);
    const k = Math.min(1, this.t / this.fuse), was = Math.floor(this.phase);
    this.phase += dt * (2 + 10 * k * k); // blinks per second
    if (Math.floor(this.phase) > was) g.audio.sfx('mineBeep', 0.6, 1 + 0.25 * k, 0);
    // lit for the blip, all but out in between
    const b = Math.max(0, 1 - (this.phase % 1) / 0.55), big = 1 + 0.2 * (this.level - 1);
    this.glow.scale.setScalar((0.9 + 1.3 * b) * big);
    this.glow.material.opacity = 0.2 + 0.8 * Math.sqrt(b);
    this.core.scale.setScalar(0.45 * big);
    this.core.material.opacity = Math.sqrt(b);
    if (k >= 1) this.explode();
  }
  explode() {
    const g = this.g, L = CHARGE_LV[this.level - 1], at = this.at, dmg = this.def.blast ? this.def.blast[this.level - 1]
      : this.def.plantByLv ? this.def.plantByLv[this.level - 1] * (this.def.plantMul || 1) : this.def.dmg * L.mul; // blast: the hand-planted one's own, by level; plantByLv: the charged bolt's (moves.js)
    this.kill();
    for (const e of g.enemies) {
      if (!e.hittable) continue;
      const c = e.chestPos(new THREE.Vector3()), d = c.distanceTo(at);
      if (e !== this.host && d > L.r) continue;
      const dir = new THREE.Vector3(c.x - at.x, 0, c.z - at.z);
      if (dir.lengthSq() < 0.01) dir.set(e.pos.x - g.player.pos.x, 0, e.pos.z - g.player.pos.z);
      if (dir.lengthSq() < 1e-4) dir.copy(g.player.facing());
      e.takeHit({ dmg: dmg * (e === this.host ? 1 : 0.7), dir: dir.normalize(), push: 6, launch: 5 + this.level, stun: 1.2,
        sap: this.def.blast ? SAP.blast[this.level - 1] * (e === this.host ? 1 : 0.7) : this.level >= 3 ? SHOT_SAP : undefined }); // a level 3 Charge Shot breaks shields too
      g.onHit(e, { kind: 'gun', name: 'Detonation', dmg, noStop: true }, false);
    }
    const ball = fxSprite('fx_flare02', 0xff5a28, 1), wave = fxSprite('fx_lensring', 0xffa070, 1);
    ball.position.copy(at); wave.position.copy(at);
    g.fx.add(ball, 0.45, (it, k) => { ball.scale.setScalar(L.r * (1.2 + 2.2 * Math.sqrt(k))); ball.material.opacity = 1 - k * k; });
    g.fx.add(wave, 0.4, (it, k) => { wave.scale.setScalar(L.r * 2 * (0.2 + 0.8 * Math.sqrt(k))); wave.material.opacity = 0.9 * (1 - k); });
    g.fx.flash(at.clone(), 0xfff0d0, 0.5 + 0.15 * this.level);
    g.fx.sparks(at.clone(), 0xff9a50, 20 + 10 * this.level, 8, 0.16, 0.5);
    const floor = g.world.floorAt(at.x, at.z, at.y);
    if (floor !== null) g.fx.groundQuake(new THREE.Vector3(at.x, floor, at.z), CHARGE_RED, L.r, 0.6);
    g.audio.sfx('grenade', 1, 1);
    g.hitstop = Math.max(g.hitstop, 0.05);
    g.shake(0.25 + 0.12 * this.level);
    g.addStyle(25 + 15 * this.level, 'Detonation');
  }
  kill() {
    if (this.dead) return;
    this.dead = true;
    this.g.scene.remove(this.group);
    for (const s of this.group.children) s.material.dispose();
  }
}

// every dash trail (FX.dashTrail) off for now (user: trying the moves without them); false brings them back
const DASH_TRAILS_OFF = true;
class FX {
  constructor(scene) { this.scene = scene; this.items = []; }
  add(obj, life, update) { this.scene.add(obj); this.items.push({ obj, life, max: life, update }); }
  update(dt) {
    for (const it of this.items) {
      it.life -= dt;
      it.update?.(it, 1 - it.life / it.max);
      // (sprites share one geometry across three.js: never dispose it)
      if (it.life <= 0) {
        this.scene.remove(it.obj);
        it.obj.traverse((o) => { if (!o.isSprite) o.geometry?.dispose(); o.material?.dispose(); });
      }
    }
    this.items = this.items.filter((i) => i.life > 0);
  }
  // player blaster shot: a bolt that flies a -> b fast, muzzle flash at a, impact at b
  // (KOTOR's bolt sprite fx_laser_01, kfx.js; player / ally shots amber, enemy bolts red)
  tracer(a, b, color = 0xffa030) {
    const dir = new THREE.Vector3().subVectors(b, a), dist = dir.length();
    if (dist < 0.05) return;
    dir.divideScalar(dist);
    const bolt = makeBoltVisual(color, 1.1, 0.24);
    bolt.position.copy(a);
    bolt.lookAt(b);
    const life = Math.max(0.05, dist / 90); // ~90 m/s
    this.add(bolt, life, (it, k) => { bolt.position.copy(a).addScaledVector(dir, dist * k); });
    this.muzzle(a, color);
    // impact where it lands, when it gets there
    const hit = b.clone();
    setTimeout(() => this.impact(hit, color, 0.8), life * 1000);
  }
  // KOTOR muzzle flash (v_muzflash_01: fx_muzflash + fx_flare02)
  muzzle(p, color = 0xffa030) {
    const m = fxSprite('fx_muzflash', color, 0.55);
    m.material.rotation = Math.random() * Math.PI * 2;
    m.position.copy(p);
    this.add(m, 0.07, (it, k) => { m.material.opacity = 1 - k; });
    this.flash(p, color, 0.14);
  }
  // KOTOR blaster impact (v_blaster_imp: fx_flare02 + spark particles)
  impact(p, color = 0xff4020, size = 1) {
    this.flash(p, color, 0.16 * size);
    this.sparks(p, color, Math.round(6 * size), 5 * size, 0.12);
  }
  // spark particles with KOTOR's spark sprite
  sparks(p, color, n, speed, size, life = 0.25) {
    const pts = [], vel = [];
    for (let i = 0; i < n; i++) {
      pts.push(p.x, p.y, p.z);
      vel.push((Math.random() - 0.5) * 2 * speed, Math.random() * speed, (Math.random() - 0.5) * 2 * speed);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.PointsMaterial({ map: fxTex('spark'), color, size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const P = new THREE.Points(geo, mat);
    let last = 0;
    this.add(P, life, (it, k) => {
      const dt = (k - last) * it.max; last = k;
      const a = geo.attributes.position.array;
      for (let i = 0; i < n; i++) {
        vel[i * 3 + 1] -= 12 * dt;
        a[i * 3] += vel[i * 3] * dt; a[i * 3 + 1] += vel[i * 3 + 1] * dt; a[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 1 - k * k;
    });
  }
  // Vergil's Summoned Swords: a pale blue spectral blade streaks from beside him to the target
  // size: the blade's scale (Dante's summoned swords 0.6, user: smaller)
  spectralBlade(a, b, color = 0x8fc8ff, size = 1) {
    const len = 1.1;
    const m = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, len).translate(0, 0, -len / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    // the blade stays see-through, the light round it glows (user): two crossed halos, a flare at the tip
    const halo = fxMat('fx_laser_01', color), plane = () => new THREE.PlaneGeometry(0.55, len * 1.5).rotateX(-Math.PI / 2).translate(0, 0, -len / 2);
    const side = new THREE.Mesh(plane(), halo);
    side.rotation.z = Math.PI / 2;
    const tip = fxSprite('fx_flare02', color, 0.75);
    tip.position.z = -len * 0.85;
    m.add(blade, new THREE.Mesh(plane(), halo), side, tip);
    m.scale.setScalar(size);
    m.position.copy(a);
    m.lookAt(b);
    m.rotateY(Math.PI); // box points along -Z after the translate: tip leads
    const from = a.clone(), to = b.clone();
    this.add(m, 0.16, (it, k) => { m.position.lerpVectors(from, to, Math.min(1, k * 1.25)); const o = k > 0.8 ? (1 - k) * 5 : 1; blade.material.opacity = 0.5 * o; halo.opacity = 0.85 * o; tip.material.opacity = 0.8 * o; });
    this.flash(a, color, 0.1);
  }
  // Force Charge move: an expanding pale-blue sphere of light + a flat shock ring + a quick flash,
  // and KOTOR's flare burst (fx_flare08 / fx_flare02), one fx_lensring shock ring per bar spent and
  // a spray of sparks (lv = bars spent: everything grows with it)
  exceedBurst(p, size = 1, lv = 1, orange = false) { // orange: Tomboy hit burst
    const redK = this.redCharge || orange;
    const col = redK ? 0xff5a30 : 0x7fb8ff;
    const fl = fxSprite(redK ? 'fx_flare08' : 'fx_flare02', redK ? 0xffffff : 0xcfe4ff, 1);
    fl.position.copy(p);
    fl.material.rotation = Math.random() * Math.PI;
    this.add(fl, 0.3 + 0.08 * lv, (it, k) => { fl.scale.setScalar(size * (1.5 + 2.5 * lv) * (0.5 + k)); fl.material.opacity = 1 - k; });
    for (let i = 0; i < lv; i++) {
      const r = fxSprite('fx_lensring', col, 0.1), delay = i * 0.07;
      r.position.copy(p);
      this.add(r, 0.38 + delay, (it, k) => {
        const t = Math.max(0, (k * it.max - delay) / 0.38);
        r.visible = t > 0;
        r.scale.setScalar(size * (0.4 + (2.2 + lv) * (1 - (1 - t) * (1 - t))));
        r.material.opacity = 0.9 * (1 - t);
      });
    }
    this.sparks(p, col, 6 + 6 * lv, 4 + 2 * lv, 0.14 + 0.04 * lv, 0.35);
    const add = (geo, op, color, grow, flat) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide }));
      m.position.copy(p);
      if (flat) m.rotation.x = -Math.PI / 2;
      this.add(m, 0.32, (it, k) => { m.scale.setScalar(size * (0.3 + grow * (1 - (1 - k) * (1 - k)))); m.material.opacity = op * (1 - k); });
    };
    const red = this.redCharge; // soldier Overcharge: red
    add(new THREE.SphereGeometry(0.5, 16, 12), 0.55, red ? 0xffb09a : 0xbfe2ff, 1.2, false);
    add(new THREE.RingGeometry(0.42, 0.5, 40), 0.8, red ? 0xff5a3a : 0x8fc8ff, 2.6, true);
    this.flash(p, red ? 0xff7a5a : 0xa8d8ff, 0.45 * size);
  }
  // rising whirlwind (Echani Rising Dragon / Real Impact's flying uppercut, user): a cone of
  // three spiral ribbons, wide at the feet and narrowing upward (user: pointing up, not a funnel),
  // spinning around the fighter and following them up
  // (get(): their position each frame), embers thrown off as it climbs
  whirlwind(get, color = 0xffb070, life = 0.75) {
    const g = new THREE.Group(), mats = [];
    const mk = (geo, op) => {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      m.userData.op = op; mats.push(m); g.add(new THREE.Mesh(geo, m));
    };
    for (let s = 0; s < 3; s++) {
      const ph = (s * 2 * Math.PI) / 3, pts = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40, a = ph + t * Math.PI * 3.2, r = 1.05 - 0.75 * t;
        pts.push(new THREE.Vector3(Math.cos(a) * r, t * 2.6, Math.sin(a) * r));
      }
      mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.035 + 0.01 * s, 5, false), 0.85);
    }
    mk(new THREE.CylinderGeometry(0.3, 1.05, 2.6, 28, 1, true).translate(0, 1.3, 0), 0.16);
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    white.userData.op = 0.5; mats.push(white);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 2.2, 20, 1, true).translate(0, 1.1, 0), white));
    g.position.copy(get());
    let emb = 0;
    this.add(g, life, (it, k) => {
      g.position.copy(get());
      g.rotation.y = -k * 21 * life; // the same spin rate however long it lives
      g.scale.set(0.8 + 0.4 * k, 0.7 + 0.5 * k, 0.8 + 0.4 * k);
      const f = Math.min(1, k * 8) * (1 - k * k);
      for (const m of mats) m.opacity = m.userData.op * f;
      if (k > emb && k < 0.8) { emb = k + 0.12; this.sparks(g.position.clone().setY(g.position.y + 0.6 + Math.random()), color, 8, 5, 0.12, 0.4); }
    });
  }
  // Djem So ground slam (Tomboy Split landing, user): a shockwave rolling out over the floor -
  // two flat rings racing outward, a ground flash, dust and embers thrown up
  // k: strength (ring / flash brightness, sparks), 1 = full
  groundQuake(p, color = 0xff8a30, radius = 5, k = 1) {
    const at = p.clone().setY(p.y + 0.08);
    for (const [delay, op0, w] of [[0, 0.9, 0.18], [0.08, 0.6, 0.1]]) {
      const op = op0 * Math.min(1, k);
      const m = new THREE.Mesh(new THREE.RingGeometry(1 - w, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true,
        opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.position.copy(at);
      this.add(m, 0.45 + delay, (it, k) => {
        const t = Math.max(0, (k * it.max - delay) / 0.45);
        m.visible = t > 0;
        m.scale.setScalar(0.3 + radius * (1 - (1 - t) * (1 - t)));
        m.material.opacity = op * (1 - t);
      });
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    disc.position.copy(at);
    const dop = 0.5 * Math.min(1, k);
    this.add(disc, 0.3, (it, t) => { disc.scale.setScalar(radius * 0.6 * (0.4 + t)); disc.material.opacity = dop * (1 - t); });
    this.flash(p.clone().setY(p.y + 0.4), color, 2.2 * k);
    this.sparks(p.clone().setY(p.y + 0.2), 0xffc080, Math.round(26 * k), 8, 0.16, 0.5);
    this.sparks(p.clone().setY(p.y + 0.2), 0x8a7a6a, Math.round(18 * k), 5, 0.22, 0.6); // dust
  }
  // Rapid Slash: a spectral streak along the dash path (a glow band crossed with a bright core)
  // (noFlash: one segment of a trail drawn while moving, player.js updateTrailDash)
  // hot: Tomboy Streak's flight (user: the jump trail glares orange like the blade)
  dashTrail(a, b, noFlash = false, hot = false) {
    if (DASH_TRAILS_OFF) return; // (user: "try removing all dash trails": Stinger, Djem So, Rapid Slash...)
    const len = a.distanceTo(b);
    if (len < (noFlash ? 0.2 : 0.5)) return;
    const g = new THREE.Group();
    g.position.lerpVectors(a, b, 0.5);
    g.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); // local +X along a -> b
    const mats = [];
    const layers = hot ? [[1.1, 0.6, 0xff6a10, false], [1.1, 0.6, 0xff6a10, true], [0.35, 0.8, 0xffa040, false], [0.14, 1, 0xfff2d8, false]]
      : [[0.9, 0.3, 0x5fa8ff, false], [0.9, 0.3, 0x5fa8ff, true], [0.1, 0.95, 0xe8f4ff, false]];
    for (const [w, op, col, flat] of layers) {
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
      if (flat) m.rotation.x = Math.PI / 2;
      mat.userData.op = op;
      mats.push(mat);
      g.add(m);
    }
    this.add(g, 0.55, (it, k) => { for (const m of mats) m.opacity = m.userData.op * (1 - k); g.scale.set(1, 1 + k * 1.5, 1 + k * 1.5); });
    if (!noFlash) this.flash(b, hot ? 0xff8a30 : 0x8fc8ff, 0.35);
  }
  // Yamato Rapid Slash: a zig-zag of spatial cuts left along the dash path (a -> b, chest height):
  // thin white-core / blue-glow strokes snapping side to side, drawn in one after another from the
  // start, then fading; a slash flare where each stroke turns
  zigzagCuts(a, b) {
    const len = a.distanceTo(b);
    if (len < 1) return;
    const n = Math.max(4, Math.min(9, Math.round(len / 1.4)));
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, sx = -dz, sz = dx; // side axis
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, side = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * (0.7 + Math.random() * 0.4);
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t + sx * side, a.y + (b.y - a.y) * t + (Math.random() - 0.5) * 0.7, a.z + (b.z - a.z) * t + sz * side));
    }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[i + 1], d = p.distanceTo(q), delay = i * 0.025;
      const g = new THREE.Group();
      g.position.lerpVectors(p, q, 0.5);
      g.lookAt(q); g.rotateY(Math.PI / 2); // local +X along p -> q
      const mats = [];
      for (const [w, op, col] of [[0.32, 0.45, 0x4a90ff], [0.05, 1, 0xf2f8ff]]) {
        const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        mat.userData.op = op;
        mats.push(mat);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(d, w), mat);
        g.add(m);
        const m2 = m.clone(); m2.rotation.x = Math.PI / 2; g.add(m2); // crossed: visible from any side
      }
      g.scale.x = 0.01;
      this.add(g, 0.7 + delay, (it, k) => {
        const t = k * (0.7 + delay) - delay;              // seconds since this stroke appeared
        if (t < 0) return;
        const grow = Math.min(1, t / 0.05), fade = Math.max(0, 1 - Math.max(0, t - 0.15) / 0.5);
        g.scale.x = grow;
        for (const m of mats) m.opacity = m.userData.op * fade;
      });
      if (i > 0 && i % 2 === 0) this.heavySlash(p, 0x6fb0ff);
    }
  }
  // Force Push: three translucent ripples rush forward from the hand, widening as they go
  forcePush(a, dir) {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 6, 28),
        new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.copy(a);
      m.lookAt(a.clone().add(dir));
      const from = a.clone(), delay = i * 0.06;
      this.add(m, 0.42 + delay, (it, k) => {
        const t = Math.max(0, (k * (0.42 + delay) - delay) / 0.42);
        m.visible = t > 0;
        m.position.copy(from).addScaledVector(dir, t * 7);
        m.scale.setScalar(1 + t * 5);
        m.material.opacity = 0.5 * (1 - t);
      });
    }
  }
  // heavy sword hit (Yamato Combo B): a bright cut line across the target (fx_laser_01 stretched,
  // random angle), KOTOR's flare burst (fx_flare08), a shock ring (fx_lensring) and sparks
  heavySlash(p, color = 0x9fd0ff) {
    const cut = fxSprite('fx_laser_01', 0xffffff, 1);
    cut.material.rotation = Math.random() * Math.PI;
    cut.position.copy(p);
    this.add(cut, 0.22, (it, k) => { cut.scale.set(0.35 * (1 - k), 0.6 + 3.4 * Math.min(1, k * 4), 1); cut.material.opacity = 1 - k * k; });
    const glow = fxSprite('fx_laser_01', color, 1);
    glow.material.rotation = cut.material.rotation;
    glow.position.copy(p);
    this.add(glow, 0.3, (it, k) => { glow.scale.set(0.9 * (1 - k * 0.5), 0.8 + 3.6 * Math.min(1, k * 3), 1); glow.material.opacity = 0.8 * (1 - k); });
    const fl = fxSprite('fx_flare08', color, 1);
    fl.position.copy(p);
    this.add(fl, 0.25, (it, k) => { fl.scale.setScalar(1.8 + 2.2 * k); fl.material.opacity = 1 - k; });
    const r = fxSprite('fx_lensring', color, 0.2);
    r.position.copy(p);
    this.add(r, 0.3, (it, k) => { r.scale.setScalar(0.3 + 2.6 * (1 - (1 - k) * (1 - k))); r.material.opacity = 0.8 * (1 - k); });
    this.sparks(p, color, 14, 6, 0.18, 0.3);
  }
  // light flash: KOTOR's star flare (fx_flare02), tinted, over a soft core glow
  flash(p, color, size) {
    const m = fxSprite('fx_flare02', color, size * 6);
    m.material.rotation = Math.random() * Math.PI;
    m.position.copy(p);
    this.add(m, 0.14, (it, k) => { m.material.opacity = 1 - k; m.scale.setScalar(size * (6 + 6 * k)); });
    const c = fxSprite('fx_flare01', 0xffffff, size * 3, 0.8);
    c.position.copy(p);
    this.add(c, 0.08, (it, k) => { c.material.opacity = 0.8 * (1 - k); });
  }
  hitSpark(p, strong) {
    const n = strong ? 14 : 8, pts = [], vel = [];
    for (let i = 0; i < n; i++) {
      pts.push(p.x, p.y, p.z);
      vel.push((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.PointsMaterial({ map: fxTex('spark'), color: strong ? 0xff8030 : 0xffffff, size: strong ? 0.3 : 0.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const P = new THREE.Points(geo, mat);
    let last = 0;
    this.add(P, 0.22, (it, k) => {
      const dt = (k - last) * it.max; last = k;
      const a = geo.attributes.position.array;
      for (let i = 0; i < n; i++) { a[i * 3] += vel[i * 3] * dt; a[i * 3 + 1] += vel[i * 3 + 1] * dt; a[i * 3 + 2] += vel[i * 3 + 2] * dt; }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 1 - k;
    });
    this.flash(p, strong ? 0xff7020 : 0xffffff, strong ? 0.35 : 0.22);
  }
  devilArm(a, b) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1, 8).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ color: 0x40d8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(a);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.add(m, 0.3, (it, k) => { m.scale.set(1, len * Math.min(1, k * 3), 1); m.material.opacity = 1 - k * k; });
  }
  // Snatch, soldier: a grappling hook flies out on a cable, then reels back in
  grapple(a, b) {
    const from = a.clone(), to = b.clone();
    const cableMat = new THREE.LineBasicMaterial({ color: 0x9aa0a8 });
    const geo = new THREE.BufferGeometry().setFromPoints([from, from.clone()]);
    const cable = new THREE.Line(geo, cableMat);
    const hook = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x7a7f88, metalness: 0.8, roughness: 0.35 }));
    hook.lookAt(to.clone().sub(from).add(hook.position));
    const g = new THREE.Group();
    g.add(cable, hook);
    const tip = new THREE.Vector3();
    this.add(g, 0.45, (it, k) => {
      // out in the first 40%, then reel back
      const u = k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6;
      tip.lerpVectors(from, to, u);
      geo.attributes.position.setXYZ(1, tip.x, tip.y, tip.z);
      geo.attributes.position.needsUpdate = true;
      hook.position.copy(tip);
      hook.lookAt(tip.clone().add(to.clone().sub(from)));
    });
    this.flash(from, 0xffe0a0, 0.08);
  }
  // Snatch, Jedi: a thin see-through blue rope of Force (user)
  // Buster: a blue light that stays on the held enemy while live() says so
  gripGlow(at, live) {
    const a = fxSprite('fx_flare02', 0x4fa8ff, 1), r = fxSprite('fx_lensring', 0x8fd0ff, 1);
    let w = 0, last = 0;
    const step = (it, k) => {
      const t = k * it.max, dt = t - last; last = t;
      if (live()) { w = Math.min(1, w + dt / 0.1); const p = at(); a.position.copy(p); r.position.copy(p); } else w = Math.max(0, w - dt / 0.15);
      a.scale.setScalar(3.2 + 0.4 * Math.sin(t * 30)); a.material.opacity = 0.75 * w;
      r.scale.setScalar(1.9 + 0.2 * Math.sin(t * 18)); r.material.opacity = 0.6 * w;
    };
    this.add(a, 2.5, step);
    this.add(r, 2.5);
  }
  forceSnatch(a, b) {
    // thrown out in the first quarter, then it fades; a slight wave along it runs out as it pulls tight
    const from = a.clone(), dir = new THREE.Vector3().subVectors(b, a), side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    const N = 14, mats = [[0.012, 0xcfe6ff, 0.6], [0.03, 0x4a9dff, 0.28]].map(([r, color, op]) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
      return { r, op, mat, mesh: new THREE.Mesh(new THREE.BufferGeometry(), mat) };
    });
    const rope = new THREE.Group();
    for (const m of mats) { m.mesh.frustumCulled = false; rope.add(m.mesh); }
    this.add(rope, 0.4, (it, k) => {
      const out = Math.max(0.02, Math.min(1, k * 4)), amp = 0.12 * Math.max(0, 1 - k * 2.5), pts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        pts.push(from.clone().addScaledVector(dir, u * out).addScaledVector(side, amp * Math.sin(u * Math.PI) * Math.sin(u * 9 - k * 20)));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      for (const m of mats) {
        m.mesh.geometry.dispose();
        m.mesh.geometry = new THREE.TubeGeometry(curve, N * 2, m.r, 5);
        m.mat.opacity = m.op * (1 - k * k);
      }
    });
  }
  // force lightning: one jagged bolt, redrawn every frame by the caller for a crackle
  lightning(a, b) {
    const n = 10, pts = [];
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    for (let i = 0; i <= n; i++) {
      const p = a.clone().addScaledVector(d, i / n);
      if (i > 0 && i < n) p.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(len * 0.12));
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    for (const [c, op] of [[0xd8e4ff, 1], [0x8a5cff, 0.6]]) {
      const mat = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
      this.add(new THREE.Line(geo, mat), 0.06, (it, k) => { mat.opacity = op * (1 - k); });
    }
    if (Math.random() < 0.5) this.flash(b, 0x9a7cff, 0.18);
  }
  shockwave(p) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.6, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x80c0ff, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(p.x, 0.05, p.z);
    this.add(m, 0.4, (it, k) => { m.scale.setScalar(1 + k * 7); m.material.opacity = 1 - k; });
  }
  revSpark(player) {
    const p = player.fig.bonePos(NERO_BONES.swordMount, new THREE.Vector3()); // Red Queen grip
    this.flash(p, 0xff6a00, 0.25);
  }
}

class Game {
  async init() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    document.body.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0d14);
    this.scene.fog = new THREE.Fog(0x0b0d14, 25, 70);
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 2000); // far: KOTOR sky domes
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    });

    this.hemi = new THREE.HemisphereLight(0x9fb0ff, 0x202018, 0.9);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff4e6, 0); // only in scenes (campaign.lit): from beside the camera, no shadows
    this.scene.add(this.key, this.key.target);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(8, 16, 6);
    sun.castShadow = !location.search.includes('noshadow'); // &noshadow: no sun shadows (diagnostics)
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;      // no acne stripes on the area floors
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 50 });
    this.sun = sun;
    this.scene.add(sun, sun.target);

    this.arenaRadius = 30;

    // base skeleton: DMC5 Nero's bind pose in the game's bone layout (tools/dmc5_base_skel.py)
    loadPic();
    loadStep('skeleton', 'Loading skeleton…');
    const res = await fetchRetry('assets/nero_base.json');
    if (!res.ok) throw new Error('assets/nero_base.json: HTTP ' + res.status + ' (run setup.ps1 first)');
    // handedness: mirrored (default) = blaster in the left hand, sword in the right
    this.mirror = localStorage.getItem(MIRROR_KEY) !== '0';
    setNeroHandedness(this.mirror);
    const animData = await res.json();
    // DMC5 Nero motions retargeted onto that skeleton (tools/dmc5_retarget.py)
    this.useDmc5 = true;
    loadStep('dmc5', 'Loading DMC5 animations (19 MB)…');
    const r5 = await fetchRetry('assets/nero_dmc5.json');
    if (!r5.ok) throw new Error('assets/nero_dmc5.json: HTTP ' + r5.status + ' (run setup.ps1 first)');
    Object.assign(animData.banks, (await r5.json()).banks);
    try {
      // Devil Breaker set (pl0000_gt_4: Overture), built separately
      const rg = await fetchRetry('assets/nero_dmc5_gt.json');
      if (rg.ok) Object.assign(animData.banks, (await rg.json()).banks);
    } catch (err) { console.warn('Devil Breaker motions not loaded:', err); }
    {
      Object.assign(DEFAULT_BINDINGS, DMC5_BINDINGS);
      for (const [k, o] of Object.entries(DMC5_ACTIONS)) {
        const a = ACTIONS[k];
        ACTIONS[k] = { ...a, ...o, ex: o.ex ? { ...a?.ex, ...o.ex } : a?.ex }; // a: undefined for DMC5-only moves (Roulette Spin)
      }
      Object.assign(ACTIONS, LANDINGS);
    }
    // Two styles, swapped live (D-pad left / right): Nero and Dante (DMC5 only). Both banks are
    // loaded; each style keeps its own bindings + action table, copied into the shared
    // DEFAULT_BINDINGS / ACTIONS objects on a switch (setMoveset).
    const swapLR = (B) => {
      if (this.mirror) for (const [a, b] of [['rollL', 'rollR'], ['strafeL', 'strafeR']]) { const t = B[a]; B[a] = B[b]; B[b] = t; }
      return B;
    };
    this.movesets = { nero: { B: swapLR(structuredClone(DEFAULT_BINDINGS)), A: { ...ACTIONS } } };
    if (this.useDmc5) {
      try {
        loadStep('dante', 'Loading Dante animations (15 MB)…');
        const rd = await fetchRetry('assets/dante_dmc5.json');
        if (rd.ok) {
          Object.assign(animData.banks, (await rd.json()).banks);
          const A = { ...ACTIONS };
          for (const [k, o] of Object.entries(DANTE_ACTIONS)) A[k] = A[k] ? { ...A[k], ...o } : o;
          // Ataru (user): Kalina Ann with the blaster rifle's clips instead of Ebony & Ivory (the staff and Echani below keep those)
          const AK = { ...A };
          for (const [k, o] of Object.entries(KALINA_ACTIONS)) AK[k] = { ...A[k], ...o };
          this.movesets.dante = { B: swapLR({ ...structuredClone(DEFAULT_BINDINGS), ...structuredClone(DANTE_BINDINGS), ...structuredClone(KALINA_BINDINGS) }), A: AK };
          // Echani (double-tap down) = Balrog, two modes = two movesets on Dante's body: Nero's
          // base table (not Rebellion's sword moves), Ebony & Ivory, then the Balrog moves
          const mkTk = (BB, BA) => {
            const acts = { ...ACTIONS, shoot: { ...ACTIONS.shoot, ...DANTE_ACTIONS.shoot }, shootAir: { ...ACTIONS.shootAir, ...DANTE_ACTIONS.shootAir },
              chargeShot: { ...ACTIONS.chargeShot, ...DANTE_ACTIONS.chargeShot }, chargeShotAir: { ...ACTIONS.chargeShotAir, ...DANTE_ACTIONS.chargeShotAir } };
            // tk: every Echani move counts as one (flare multiplier, the dive landing slam), the ones
            // that only rename an inherited move too
            for (const [k, o] of Object.entries(BA)) acts[k] = acts[k] ? { ...acts[k], ...o, tk: true } : { ...o, tk: true };
            const B = { ...structuredClone(DEFAULT_BINDINGS), ...structuredClone(DANTE_BINDINGS), ...structuredClone(BB) };
            for (const k of Object.keys(B)) if (!B[k]) delete B[k];
            return { B: swapLR(B), A: acts };
          };
          this.movesets.balrog = mkTk(BALROG_BINDINGS, BALROG_ACTIONS);
          this.movesets.balrogKick = mkTk(BALROG_KICK_BINDINGS, BALROG_KICK_ACTIONS);
          // Shii-Cho (double-tap right) = the staff over Dante's table; the sword version if its clips are not built yet
          const rs = await fetchRetry('assets/dante_staff_dmc5.json').catch(() => null);
          if (rs?.ok) Object.assign(animData.banks, (await rs.json()).banks);
          this.staffClips = !!rs?.ok;
          const SA = { ...A }, staff = this.staffClips ? [STAFF_BINDINGS, STAFF_ACTIONS] : [{}, SHIICHO_ACTIONS];
          for (const [k, o] of Object.entries(staff[1])) SA[k] = SA[k] ? { ...SA[k], ...o } : o;
          this.movesets.staff = { B: swapLR({ ...structuredClone(DEFAULT_BINDINGS), ...structuredClone(DANTE_BINDINGS), ...structuredClone(staff[0]) }), A: SA };
        }
      } catch (err) { console.warn('Dante motions not loaded:', err); }
      // Vergil: two styles over the same banks, Yamato (D-pad up) and Force Edge (D-pad down)
      try {
        loadStep('vergil', 'Loading Vergil animations (9 MB)…');
        const rv = await fetchRetry('assets/vergil_dmc5.json');
        if (rv.ok) {
          Object.assign(animData.banks, (await rv.json()).banks);
          const mk = (B, A) => {
            const acts = { ...ACTIONS };
            for (const src of [VERGIL_ACTIONS, A]) for (const [k, o] of Object.entries(src)) acts[k] = acts[k] ? { ...acts[k], ...o } : o;
            const BB = { ...structuredClone(DEFAULT_BINDINGS), ...structuredClone(VERGIL_BINDINGS), ...structuredClone(B) };
            for (const k of Object.keys(BB)) if (!BB[k]) delete BB[k]; // null = "not in this style"
            return { B: swapLR(BB), A: acts };
          };
          this.movesets.yamato = mk(YAMATO_BINDINGS, YAMATO_ACTIONS);
          this.movesets.forceedge = mk(FORCEEDGE_BINDINGS, FORCEEDGE_ACTIONS);
        }
      } catch (err) { console.warn('Vergil motions not loaded:', err); }
      // V (Vergil's Niman form, double-tap up): his own banks, familiars do the fighting
      try {
        loadStep('v', 'Loading V animations (9 MB)…');
        const rV = await fetchRetry('assets/v_dmc5.json');
        if (rV.ok) {
          Object.assign(animData.banks, (await rV.json()).banks);
          const acts = { ...ACTIONS };
          for (const [k, o] of Object.entries(NIMAN_ACTIONS)) acts[k] = acts[k] ? { ...acts[k], ...o } : o;
          const BB = { ...structuredClone(DEFAULT_BINDINGS), ...structuredClone(V_BINDINGS) };
          for (const k of Object.keys(BB)) if (!BB[k]) delete BB[k];
          this.movesets.niman = { B: swapLR(BB), A: acts };
        }
      } catch (err) { console.warn('V motions not loaded:', err); }
    }
    const savedSet = localStorage.getItem(MOVESET_KEY);
    this.moveset = this.movesets[savedSet] ? savedSet : 'nero';
    this._bankNames = new Set(Object.keys(animData.banks));
    this._applyMoveset(this.moveset);
    this.lib = new AnimLib(animData, { mirror: this.mirror });
    this.lib.dmc5 = this.useDmc5; // weapon grip defaults depend on the animation set

    // KOTOR models (tools/kotor_extract.ps1 + kotor_mdl.ps1). Missing -> stick figures.
    loadStep('kotor', 'Loading KOTOR models…');
    const _qs = new URLSearchParams(location.search);
    this.stageId = _qs.get('stage');
    this.stage = STAGES[this.stageId] || null;
    // campaign (?campaign=<id>&part=<n>): one part = one module, loaded like a stage (map, loadout, models)
    this.campaignId = CAMPAIGNS[_qs.get('campaign')] ? _qs.get('campaign') : null;
    this.campaignPart = Math.max(0, +_qs.get('part') || 0);
    if (this.campaignId) { this.stage = campaignStage(this.campaignId, this.campaignPart); this.stageId = null; if (!this.stage) this.campaignId = null; }
    // Bloody Palace (?palace=k1|k2&floor=<n>[&rest=1], palace.js): a floor (and the next ones in the same area) or a rest area
    if (!this.campaignId && _qs.get('palace')) {
      const ps = palaceStage(_qs.get('palace'), +_qs.get('floor') || 1, !!_qs.get('rest'));
      if (ps) { this.stage = ps; this.stageId = null; }
    }
    // Force powers (Devil Bringer moves, Spiral Swords vs drones, Summoned Swords vs rifle): the
    // stage decides; free play has an Options switch (saved)
    this.force = this.stage ? this.stage.force && this._resumeStep() >= (this.stage.forceAt || 0) : localStorage.getItem(POWERS_KEY) !== '0';
    // KOTOR 2's Meetra (user): no Nero voice lines; Niman with the Force, but on Nero's animations
    this.nimanNero = this.stage?.game === 'k2';
    // story loadout: the chapter decides outfit, weapon and styles. The last style used stays if the
    // chapter has it, else the chapter's first one
    this.story = this.campaignId && isStoryLoadout() ? storyLoadout(this.campaignId, this.campaignPart, this._resumeStep()) : null;
    // a part played as a teammate: only their styles, in either loadout mode
    const pl = this.stage?.play;
    if (pl) this.story = { styles: new Set(pl.styles), fresh: [], outfit: pl.outfit, tex: null, bare: false, gear: null };
    // the Bloody Palace: every style (styles null), the outfit picked for the run with its skin
    if (this.stage?.palace) this.story = { styles: null, fresh: [], outfit: this.stage.outfit, tex: this.stage.tex, bare: false, gear: null };
    this.startStyle = null;
    if (this.story?.styles) {
      const open = [...this.story.styles].filter((s) => this.hasStyle(s)), set = this.moveset === 'balrogKick' ? 'balrog' : this.moveset;
      this.startStyle = open.find((s) => STYLES[s].moveset === set) || open[0] || null;
      if (this.startStyle && STYLES[this.startStyle].moveset !== this.moveset) this._applyMoveset(STYLES[this.startStyle].moveset);
    }
    if (this.moveset === 'niman') this._applyMoveset('niman'); // soldier V takes Nero's clips
    try {
      // outfit / melee weapon chosen in the Tab menu: Jedi robe + lightsaber by default
      this.outfit = OUTFITS[localStorage.getItem(OUTFIT_KEY)] ? localStorage.getItem(OUTFIT_KEY) : 'pmbim';
      this.weapon = WEAPONS[localStorage.getItem(WEAPON_KEY)] ? localStorage.getItem(WEAPON_KEY) : 'saber';
      this.saberColor = localStorage.getItem(SABER_KEY) || 'blue';
      // the stage's blaster and rifle (loadout.js): KOTOR models, the plain pair where one is missing
      this.gun = this.stage?.gun || gunOf(this.campaignId); // (the Bloody Palace: the one picked)
      // stage preset loadout overrides the Tab-menu choices (not saved)
      const st = this.stage;
      if (st) {
        const pickO = (key, def) => (OUTFITS[localStorage.getItem(key)] ? localStorage.getItem(key) : def);
        this.outfit = st.forceOutfit || (st.game === 'k2' ? st.outfit /* the outfits to pick in the menu are male bodies */ : st.force ? pickO(JEDI_OUTFIT_KEY, st.outfit) : pickO(SOLDIER_OUTFIT_KEY, st.outfit));
        const wk = localStorage.getItem(st.force ? JEDI_WEAPON_KEY : SOLDIER_WEAPON_KEY);
        const own = st.saber ? 'saber' : 'vibro';
        this.weapon = WEAPONS[wk] ? wk : own;
        if (this.story) { this.outfit = st.outfit; this.weapon = own; }
      }
      this.headId = this.stage?.head || PLAYER_HEAD; // KOTOR 2: the Exile's own face
      const names = [this.outfit, this.headId, 'n_sithsoldier', WEAPONS[this.weapon].model, ...(this.stage?.sword ? [this.stage.sword] : []), 'w_lghtsbr_001', 'w_blstrrfl_001', 'w_rptnblstr_001', 'w_dblsbr_001', 'w_vbrdblswd_001', 'w_vbroswrd_001', 'w_shortswrd_001', 'w_blstrpstl_001', 'w_blstrrfl_001', 'anim_trooper',
        'w_lngswrd_001', 'w_qtrstaff_001'];
      // (teamArmor: a teammate's armour body in a soldier chapter, boss.js)
      const fighter = (id) => { const f = FIGHTERS[id]; names.push(f.body, f.anim); if (f.head) names.push(f.head); if (f.weapon) names.push(f.weapon); const d = this.campaignId && teamArmor(this.campaignId, f.body); if (d) names.push(d.body); };
      if (st) {
        for (const w of st.waves) for (const [k] of w) { const d = ENEMY_KINDS[k]; if (d.ranged) { names.push(d.ranged.body, d.ranged.gun); if (d.ranged.head) names.push(d.ranged.head); } else fighter(d.melee); }
        if (st.boss) fighter(st.boss);
        for (const a of st.allies || []) fighter(a);
        for (const f of st.fighters || []) fighter(f); // campaign bosses / teammates who join later
        names.push(...(st.models || []));
      } else if (MAPS[this.requestedMap()]?.boss) fighter('malak');
      this.kotor = await fetchModels([...new Set(names)]);
      await loadHooked();
      Object.assign(this.kotor, await fetchSome([this.gun.pistol, this.gun.rifle].filter((n) => !this.kotor[n])));
      { const gm = this.stage?.game, dm = droidModel(gm); setDroids(gm, (await fetchSome([dm]))[dm]); } // the small droids (specials.js)
      // the story's outfits (files built before this feature may lack one: the plain outfit stays)
      const S = this.story;
      if (S && !st.forceOutfit) {
        Object.assign(this.kotor, await fetchSome([S.outfit, S.gear?.outfit].filter((n) => n && !this.kotor[n])));
        if (this.kotor[S.outfit]) this.outfit = S.outfit;
      }
    } catch (err) {
      console.warn('KOTOR models not loaded, using stick figures:', err);
      this.kotor = null;
    }

    // KOTOR area (tools/kotor_map.ps1): ?map=m01aa Endar Spire, default m14aa Dantooine
    // courtyard; ?arena forces the empty test arena.
    this.world = null;
    if (!location.search.includes('arena')) {
      const id = this.requestedMap();
      const look = MAPS[id] || { name: id, bg: 0x0a0b0e, fog: [30, 140] };
      this.mapId = id;
      loadStep('area', 'Loading ' + (this.stage?.name || look.name) + '…');
      try {
        const map = (await fetchModels(['map/' + id]))['map/' + id];
        const rooms = await fetchModels(map.rooms.map((r) => 'map/' + r.name));
        const rm = {};
        for (const r of map.rooms) if (!this.stage?.hideRooms?.includes(r.name)) rm[r.name] = rooms['map/' + r.name];
        this.world = new KotorWorld(this.scene, map, rm, this.stage?.at || map.spawn);
        this.scene.background.setHex(look.bg);
        this.scene.fog = new THREE.Fog(look.bg, look.fog[0], look.fog[1]);
      } catch (err) {
        console.warn('Map not loaded, using the arena:', err);
      }
    }
    if (!this.world) this.world = new ArenaWorld(this.scene, this.arenaRadius);

    this.input = new Input(this.renderer.domElement);
    this.fx = new FX(this.scene);
    this.audio = new GameAudio();
    this.audio.noVoice = this.nimanNero;
    if (this.stage?.palace) this.audio.locked = true; // the palace plays its areas' music itself (KOTOR 2's tracks are not in the picker's list)
    this.time = 0;
    this.hitstop = 0;
    this.shakeT = 0;
    this.camYaw = Math.PI; // camera behind player (player faces +Z)
    this.camPitch = 0.28;
    this.camDist = CAM_DISTS[camChoice()].d; // Options > Game > Camera distance
    this.camTarget = new THREE.Vector3(0, 1.3, 0);
    this.style = 0;
    this.recentMoves = [];
    this.tokens = new Set();    // melee swing tokens
    this.gunTokens = new Set(); // blaster shot tokens (troopers)
    this.bolts = [];
    this.enemies = [];
    this.kills = 0;
    // the off switch is a free play practice option: stages and campaigns always shoot back (a
    // stray LB press saved "off" and left every gunman walking around without firing)
    this.enemyFire = this.stage ? true : localStorage.getItem(FIRE_KEY) !== '0';
    this.hpMul = difficulty().hp;
    // default 1 trooper; 0 = no enemies (free play: practise combos up close, nothing in the way)
    const wv = localStorage.getItem(WAVE_KEY);
    this.waveSize = wv === null ? 1 : Math.max(0, Math.min(8, Math.round(+wv) || 0));

    this.dpad = new DpadView($('dpadView'), (id) => this.hasStyle(id));
    this.tutor = new StyleTutor(this);
    this.book = new StyleBook(); // Options > Styles (loadout.js)
    this.player = new Player(this);
    this.player.fig.nimanNero = this.nimanNero;
    if (this.startStyle) this.player.setForm(STYLES[this.startStyle].form);
    // Force Charge is a Force power: a soldier (no powers yet) overcharges the vibroblade's
    // power cell instead: same mechanic, named Overcharge, red instead of Force blue
    this.chargeName = this.force ? 'Force Charge' : 'Overcharge';
    this.player.fig.redCharge = this.fx.redCharge = !this.force;
    this.renderControls();
    this.hudExceed(0); // replace the static "FORCE CHARGE" label right away (soldier: Overcharge)
    const K = this.kotor;
    if (K) {
      const wdef = WEAPONS[this.weapon];
      // KOTOR 2: Meetra carries KOTOR's vibroblade model; KOTOR 1's 'vibro' is the longer vibrosword
      const blade = (!wdef.saber && K[this.stage?.sword]) || K[wdef.model];
      // a forced body (the Sith uniform disguise) keeps the player's head unless it has its own helmet (NO_HEAD)
      this.player.fig.attachKotor({ body: K[this.outfit] || K.pmbbm, head: NO_HEAD.has(this.outfit) ? null : K[this.headId] || K.pmhc01, sword: blade, gun: K[this.gun.pistol] || K.w_blstrpstl_001,
        saber: wdef.saber ? this.saberColor : null, dualGuns: this.moveset === 'staff' || this.moveset === 'balrog' || this.moveset === 'balrogKick', // (Ataru: Kalina Ann)
        // Vergil: Yamato double blade, Force Edge main + off-hand blade; sabers only as a Jedi
        gunY: K[this.gun.rifle] || K.w_blstrrfl_001, gunFE: K.w_rptnblstr_001, // Vergil: Force Edge carries the rifle (gunY); Yamato has no gun (summoned swords); gunFE: Ataru's Kalina Ann
        // soldier Yamato (user): the quarterstaff, collapsed like a hilt until the cut extends it
        vSaber: !!wdef.saber, yamato: wdef.saber ? K.w_dblsbr_001 : (K.w_qtrstaff_001 || K.w_vbrdblswd_001),
        // Niman's finisher (user: a single hilt, backhanded): a spectral saber on the player's lightsaber model, or on
        // KOTOR's (finSpectral) for a Jedi without hers (user); the soldier's vibroblade, carried on the back
        finSaber: wdef.saber ? K[wdef.model] : blade, finSteel: !wdef.saber, finSpectral: K.w_lghtsbr_001, finColor: this.saberColor,
        // soldier Djem So (Tomboy, user): KOTOR's long sword instead of the vibroblade
        longSword: wdef.saber ? null : K.w_lngswrd_001,
        fe1: wdef.saber ? K.w_lghtsbr_001 : this.stage?.sword ? blade : K.w_vbroswrd_001, fe2: wdef.saber ? K.w_lghtsbr_001 : K.w_shortswrd_001, feSpectral: wdef.saber ? null : K.w_lghtsbr_001, // (the Force without a lightsaber: the spectral main blade, stick.js sword2S; Revan with his saber cuts with the real one, user)
        feRight: feColor(FE_RIGHT_KEY, 'purple'), feLeft: feColor(FE_LEFT_KEY, 'blue') });
      if (this.outfit === this.story?.outfit) this.player.fig.k.model.retexture(this.story.tex);
      this.player.fig.bare = !!this.story?.bare;
      this.player.fig.staffClips = this.staffClips;
      this.player.fig.setWeaponSet(this.moveset, this.force);
      this.audio.saber = !!wdef.saber;
    }
    this.gripKey = GRIP_KEY_BASE + (this.mirror ? '.m' : '') + (this.useDmc5 ? '' : '.dmc4');
    const grips = JSON.parse(localStorage.getItem(this.gripKey) || 'null');
    if (grips) { Object.assign(this.player.fig.swordGrip, grips.sword); Object.assign(this.player.fig.gunGrip, grips.gun); }
    this.scene.add(this.player.fig.group);
    this.boss = null;
    this.waveIdx = -1;
    this.allies = [];
    if (this.stage && this.kotor) {
      // teammates start beside the player
      (this.stage.allies || []).forEach((id, i) => {
        const cfg = FIGHTERS[id];
        if (!this.kotor[cfg.body]) return;
        const pp = this.player.pos;
        const a = new Fighter(this, this.kotor, pp.x, pp.y, pp.z, 0, cfg);
        this.allies.push(a);
        a.placeBeside(this.player, i); // the third one used to share the first one's spot
        this.scene.add(a.group);
      });
      // a teammate's battle cry as the stage starts (KOTOR party voice set)
      // (an arena fight starts at once. In the campaign it was heard at every load, fight or not: boss.js _allyAI does it there)
      if (this.allies.length && !this.campaignId) setTimeout(() => { const a = this.allies[(Math.random() * this.allies.length) | 0]; this.audio.bark(a.voice, 'bat', 1, a); }, 2500);
    }
    this.campaign = null;
    // campaign: the area's props and people (tools/kotor_module.py digest); models that are not
    // staged are left out, the rest of the area still works
    if (this.campaignId && this.world instanceof KotorWorld && this.kotor) {
      loadStep('people', 'Loading the people of ' + (this.stage?.name || 'the area') + '…');
      this.lifeDigest = await loadLife(this.mapId);
      if (this.lifeDigest) {
        this.lifeDigest.creatures.unshift(...(this.stage.cast || [])); // people KOTOR's scripts spawn (first: they win over the area's own)
        const need = lifeModels(this.lifeDigest, { people: this.stage.people, actors: this.stage.actors }).filter((n) => !this.kotor[n]);
        Object.assign(this.kotor, await fetchSome(need));
      }
    }
    if (this.campaignId && this.world instanceof KotorWorld) {
      this.campaign = new Campaign(this, this.campaignId, this.campaignPart);
    } else if (this.stage) {
      if (this.stage.palace) { this.palace = new Palace(this); this.audio.setTrack(this.stage.music, false); }
      this.nextStageStep();
    } else {
      this.spawnBoss();
      if (!this.boss) this.spawnWave();
    }

    this.browser = new ClipBrowser(this);
    this.photo = new PhotoMode(this);
    this.options = new OptionsMenu(this); // Tab / Back pause menu (gamepad); Debug opens the browser
    // map picker: reloads with ?map=<id> (or ?arena)
    const ms = $('mapSel');
    for (const [id, m] of Object.entries(MAPS)) if (!id.startsWith('k2/') || id === this.mapId) ms.add(new Option(m.name, id));
    ms.add(new Option('Empty arena', 'arena'));
    hasK2().then((ok) => { if (ok) for (const [id, m] of Object.entries(MAPS)) if (id.startsWith('k2/') && id !== this.mapId) ms.add(new Option(m.name, id)); });
    ms.value = this.world instanceof KotorWorld ? this.mapId : 'arena';
    ms.onchange = () => { location.search = ms.value === 'arena' ? '?arena' : '?map=' + ms.value; };
    // stage picker: free play (map picker above) or a KOTOR stage with its preset loadout
    const ss = $('stageSel');
    ss.add(new Option('Free play', ''));
    for (const [id, s] of Object.entries(STAGES)) ss.add(new Option(s.name, id));
    ss.value = this.stage ? this.stageId : '';
    ss.onchange = () => { location.search = ss.value ? '?stage=' + ss.value : '?map=' + (localStorage.getItem('kotordmc.lastMap') || 'm14aa'); };
    if (!this.stage && this.mapId) localStorage.setItem('kotordmc.lastMap', this.mapId);
    // back to the start menu
    const mm = $('bMenu');
    if (mm) mm.onclick = () => { location.search = ''; };
    if (this.stage) $('mapSel').disabled = true; // stage map is fixed; outfit / weapon are the stage-type loadout
    this.stageHud();
    // troopers per wave: applies from the next wave
    const ws = $('waveSel');
    ws.add(new Option('None: no enemies (combo practice)', '0'));
    for (let i = 1; i <= 8; i++) ws.add(new Option(String(i), String(i)));
    ws.value = String(this.waveSize);
    ws.onchange = () => {
      const was = this.waveSize;
      this.waveSize = +ws.value;
      localStorage.setItem(WAVE_KEY, ws.value);
      if (this.stage || this.boss) return;
      if (this.waveSize === 0) {
        // clear the field now
        for (const e of this.enemies) if (!e.removed) e.remove();
        this.enemies = [];
        for (const b of this.bolts) b.kill();
        this.bolts = [];
        if (this.waveTimer) { clearTimeout(this.waveTimer); this.waveTimer = null; }
      } else if (was === 0) this.spawnWave();
    };
    // outfit / weapon / saber colour (reload: models are loaded at start)
    const pick = (id, entries, value, key) => {
      const s = $(id);
      for (const [v, label] of entries) s.add(new Option(label, v));
      s.value = value;
      s.onchange = () => { localStorage.setItem(key, s.value); location.reload(); };
    };
    const styleSets = Object.keys(this.movesets).filter((k) => Object.keys(STYLES).some((s) => STYLES[s].moveset === (k === 'balrogKick' ? 'balrog' : k) && this.hasStyle(s)));
    pick('movesetSel', styleSets.map((k) => [k, STYLE_LABEL[k]]), this.moveset, MOVESET_KEY);
    $('hudName').textContent = (this.stage?.hero || HERO_K1).toUpperCase() + ' (' + STYLE_LABEL[this.moveset] + ')';
    // in a stage, outfit / weapon save to that stage type's loadout (soldier or Jedi)
    const sj = this.stage ? (this.stage.force ? 'jedi' : 'soldier') : null;
    pick('outfitSel', Object.entries(OUTFITS), this.outfit, sj ? (sj === 'jedi' ? JEDI_OUTFIT_KEY : SOLDIER_OUTFIT_KEY) : OUTFIT_KEY);
    pick('weaponSel', Object.entries(WEAPONS).map(([k, w]) => [k, w.name]), this.weapon, sj ? (sj === 'jedi' ? JEDI_WEAPON_KEY : SOLDIER_WEAPON_KEY) : WEAPON_KEY);
    if (this.story) { // the chapter decides both
      for (const id of ['outfitSel', 'weaponSel']) $(id).disabled = true;
      const o = $('outfitSel');
      if (!o.value) { o.add(new Option('Story', '')); o.value = ''; }
    }
    // story / unlock all: a campaign comes back at its checkpoint
    const ls = $('loadoutSel');
    for (const [v, label] of Object.entries(LOADOUT_OPTS)) ls.add(new Option(label, v));
    ls.value = isStoryLoadout() ? 'story' : 'all';
    ls.onchange = () => {
      localStorage.setItem(LOADOUT_KEY, ls.value);
      if (this.campaignId) location.search = `?campaign=${this.campaignId}&part=${this.campaignPart}&resume=1`; else location.reload();
    };
    const ta = $('bTutor');
    ta.checked = isTutorAlways();
    ta.onchange = () => localStorage.setItem(TUTOR_ALWAYS_KEY, ta.checked ? '1' : '0');
    pick('saberSel', Object.keys(SABER_COLORS).map((c) => [c, c]), this.saberColor, SABER_KEY);
    pick('feRightSel', Object.keys(SABER_COLORS).map((c) => [c, c]), feColor(FE_RIGHT_KEY, 'purple'), FE_RIGHT_KEY);
    pick('feLeftSel', Object.keys(SABER_COLORS).map((c) => [c, c]), feColor(FE_LEFT_KEY, 'blue'), FE_LEFT_KEY);
    // music picker (KOTOR soundtrack, tools/kotor_audio.py) + volumes
    const bs = $('bgmSel');
    bs.add(new Option('Off', ''));
    this.audio.loadTracks(this.stage?.music).then((tracks) => {
      for (const t of tracks) bs.add(new Option(trackLabel(t), t));
      bs.value = this.audio.track;
    });
    bs.onchange = () => this.audio.setTrack(bs.value);
    $('musicVol').value = this.audio.musicVol;
    $('musicVol').oninput = (ev) => this.audio.setMusicVolume(+ev.target.value);
    $('sfxVol').value = this.audio.sfxVol;
    $('sfxVol').oninput = (ev) => this.audio.setSfxVolume(+ev.target.value);
    const mb = $('bMirror');
    mb.checked = this.mirror;
    mb.onchange = () => { localStorage.setItem(MIRROR_KEY, mb.checked ? '1' : '0'); location.reload(); };
    // training dummies (free play only): enemies stand still and never attack, for combo practice
    this.dummies = !this.stage && localStorage.getItem(DUMMY_KEY) === '1';
    const dm = $('bDummies');
    if (dm) {
      dm.checked = this.dummies;
      dm.disabled = !!this.stage;
      dm.onchange = () => { this.dummies = dm.checked; localStorage.setItem(DUMMY_KEY, dm.checked ? '1' : '0'); };
    }
    // move-name callouts: Tab menu setting, off by default
    this.showMoveNames = localStorage.getItem(MOVENAMES_KEY) === '1';
    const mn = $('bMoveNames');
    if (mn) { mn.checked = this.showMoveNames; mn.onchange = () => { this.showMoveNames = mn.checked; localStorage.setItem(MOVENAMES_KEY, mn.checked ? '1' : '0'); }; }
    $('loading').style.display = 'none';
    this.campaign?.start();
    this.clock = new THREE.Clock();
    if (location.search.includes('test')) { this.runTest(); return; }
    this.renderer.setAnimationLoop(() => this.frame());
    // every entrance (user): the level comes up out of black, once its first frames are drawn
    const fade = document.createElement('div');
    fade.id = 'enterFade';
    document.body.appendChild(fade);
    requestAnimationFrame(() => requestAnimationFrame(() => { fade.classList.add('out'); setTimeout(() => fade.remove(), 1400); }));
    document.body.dataset.ready = '1';
  }

  // Blue Rose charge ring: fills per level (blue, purple, red), pulses when full
  // Two of them (user), always in view: the charge shot's and the bomb's. held: seconds, null = this style has none
  // cool / coolOf: seconds until the bomb can be charged again, of how many
  // Echani's flare-up (player.js updateTkFlare): k 0..1 how full the ring is, null = another style; left: seconds of
  // the flare still to go, 0 = not yet; hits: towards it (Punch), null = Kick, where Y is held
  flareHud(k, left, hits) {
    const el = this._flareEl || (this._flareEl = $('flare'));
    el.style.display = k === null || this.campaign?.modal ? 'none' : '';
    if (k === null) return;
    const c = el.children[0];
    c.className = 'chg flare' + (left ? ' on' + (left <= 5 ? ' full' : '') : '') + (this.force ? ' force' : '');
    c.children[0].style.setProperty('--p', k.toFixed(3));
    const mid = left ? String(left) : hits !== null ? String(hits) : btnTag('Y', this.input.padName ? 'Y' : 'J');
    if (c._mid !== mid) { c._mid = mid; c.children[1].innerHTML = mid; }
  }
  // label: the B ring's name, gadget: its picture (Nero's vambrace on the arm: player.js GADGET_NAMES / GADGET_ICONS)
  chargeHud(shot, shotStep, bomb, bombStep, cool = 0, coolOf = 1, label = null, gadget = null) {
    const el = this._chargeEl || (this._chargeEl = $('charge'));
    const on = (shot !== null || bomb !== null) && !this.story?.bare;
    el.style.display = on ? 'flex' : 'none';
    if (!on) return;
    const em = el.children[1].children[2], name = (label || 'Bomb').toUpperCase();
    if (em.textContent !== name) em.textContent = name;
    const pad = !!this.input.padName, keys = [['X', pad ? (this.input.layout === 'B' ? 'LB' : 'X') : 'K'], ['B', pad ? 'B' : 'L']];
    [[shot, shotStep], [bomb, bombStep]].forEach(([held, step], i) => {
      const c = el.children[i];
      c.style.display = held === null ? 'none' : '';
      if (held === null) return;
      if (held < 0.15) held = 0; // a tap
      if (i === 1 && cool > 0) { // grey, filling up again
        c.className = 'chg cool';
        c.children[0].style.setProperty('--p', (1 - cool / coolOf).toFixed(3));
        const left = String(Math.ceil(cool));
        if (c._mid !== left) { c._mid = left; c.children[1].textContent = left; }
        return;
      }
      const lv = Math.min(3, Math.floor(held / step)), p = lv >= 3 ? 1 : (held % step) / step;
      // the Seeker Remote out on the field: its picture dimmed till it is back (user: an indicator)
      const out = i === 1 && gadget === 'punchline' && this.player?.remote && !this.player.remote.dead;
      c.className = 'chg l' + Math.min(3, lv + 1) + (lv >= 3 ? ' full' : '') + (out ? ' out' : '') + (c._blip > this.time ? ' blip' : '');
      c.children[0].style.setProperty('--p', p.toFixed(3));
      // the B ring at rest: the vambrace's picture, the button small in its corner
      const mid = lv ? 'I'.repeat(lv) : i === 1 && gadget ? gadgetIcon(gadget) + '<b class="gk">' + btnTag(...keys[i]) + '</b>' : btnTag(...keys[i]);
      if (c._mid !== mid) { c._mid = mid; c.children[1].innerHTML = mid; }
    });
  }

  // the Seeker Remote is back: the B ring flashes (player.js remoteBack)
  gadgetBlip() {
    const c = $('charge').children[1];
    c._blip = this.time + 0.6;
    this.gadgetSwap();
  }
  // Nero changed gadgets: the B ring's name flashes
  gadgetSwap() {
    const em = $('charge').children[1].children[2];
    em.classList.remove('swap'); void em.offsetWidth; em.classList.add('swap');
  }

  // ---------- stages ----------
  // next wave, then the boss, then stage clear (auto-advance to the next stage)
  nextStageStep() {
    if (this.palace) return this.palace.step();
    const st = this.stage;
    if (this.waveIdx + 1 < st.waves.length) {
      this.waveIdx++;
      for (const [kind, n] of st.waves[this.waveIdx]) for (let i = 0; i < n; i++) this.spawnKind(kind);
    } else if (st.boss && !this.boss) {
      this.spawnBoss();
    } else {
      this.stageDone = true;
      const ids = Object.keys(STAGES), next = ids[ids.indexOf(this.stageId) + 1];
      setTimeout(() => { location.search = next ? '?stage=' + next : ''; }, next ? 5000 : 7000); // last: back to the menu
    }
    this.stageHud();
  }
  // style tables -> the shared DEFAULT_BINDINGS / ACTIONS, plus the user's saved clip overrides
  _applyMoveset(m) {
    let S = this.movesets[m];
    // V's own Final Attack (the cane stab), kept for both games before the swaps below
    const vFin = m === 'niman' ? S.B.vFinal : null, vFinAir = m === 'niman' ? S.B.vFinalAir : null, vKill = m === 'niman' ? S.B.vFinalKill : null, vFork = m === 'niman' ? S.B.vFork : null;
    // soldier V (user): Nero's animations (his shooting and aiming), V's command logic; Final Attack: V's stab
    // with a backhanded vibroblade (user), set below
    if (m === 'niman' && (this.force === false || this.nimanNero) && this.movesets.nero) {
      const N = this.movesets.nero.B;
      S = { B: { ...structuredClone(N), vFinal: structuredClone(N.shoot), vFinalAir: structuredClone(N.shootAir || N.shoot) }, A: S.A };
    }
    // Niman walks, runs and strafes like Vergil (user), in both games
    if (m === 'niman' && this.movesets.yamato) {
      const B = { ...structuredClone(S.B) }, Y = this.movesets.yamato.B;
      for (const k of ['idle', 'walk', 'run', 'strafeF', 'strafeB', 'strafeL', 'strafeR']) B[k] = Y[k];
      // standing relaxed in a fight too, and no attack has a pose of its own (user). Final Attack was the step in
      // front of the target with the hit, nothing else; later (user: "cane finisher anim not playing?") it plays V's
      // own stab again, in both games, a backhanded blade in hand (stick.js caneLit), and on a stunned enemy DMC5's
      // kill (vFinalKill). The soldier too (user), with the vibroblade
      B.battleIdle = Y.idle;
      if (vFin) { B.vFinal = structuredClone(vFin); B.vFinalAir = structuredClone(vFinAir || vFin); }
      else B.vFinal = B.vFinalAir = Y.idle;
      if (vKill) B.vFinalKill = structuredClone(vKill);
      if (vFork) B.vFork = structuredClone(vFork);
      delete B.walkBattle; delete B.runBattle;
      S = { B, A: S.A };
    }
    for (const k of Object.keys(DEFAULT_BINDINGS)) delete DEFAULT_BINDINGS[k];
    Object.assign(DEFAULT_BINDINGS, structuredClone(S.B));
    for (const k of Object.keys(ACTIONS)) delete ACTIONS[k];
    Object.assign(ACTIONS, S.A);
    this.moveset = m;
    this.bindingsKey = BINDINGS_KEY_BASE + (this.useDmc5 ? '' : '.dmc4') + (m === 'nero' ? '' : '.' + m);
    // saved overrides whose bank is not loaded (old DMC4 banks) are ignored
    const saved = JSON.parse(localStorage.getItem(this.bindingsKey) || '{}');
    for (const [k, v] of Object.entries(saved)) if (!v || !this._bankNames.has(v.bank)) delete saved[k];
    this.bindings = { ...structuredClone(DEFAULT_BINDINGS), ...saved };
  }

  // can this style be used now? (its animations are there, and the story has unlocked it)
  hasStyle(id) { return !!this.movesets[STYLES[id].moveset] && (!this.story?.styles || this.story.styles.has(id)); }
  // the step a resumed part goes on at (campaign.js: the save of this very part), else 0
  _resumeStep() {
    const s = new URLSearchParams(location.search).get('resume') ? loadSave(gameOf(this.campaignId)) : null;
    return s && s.campaign === this.campaignId && s.part === this.campaignPart ? s.step || 0 : 0;
  }
  // story loadout: steps fought with a few styles only (loadout.js `limit`), bare-handed with `fists`.
  // null: over, everything back, the style used before too
  limitStyles(l) {
    const S = this.story, f = this.player.fig;
    if (!S || (S.lim || null) === l) return;
    const was = S.lim ? S.unlimited : { styles: S.styles, bare: S.bare, fists: S.fists, back: styleOfForm(this.player.form) };
    S.lim = l;
    S.unlimited = l ? was : null;
    S.styles = l ? new Set(l.only) : was.styles;
    S.bare = f.bare = l?.fists ? true : was.bare;
    S.fists = l?.fists ? true : was.fists;
    const go = l ? l.only[0] : was.back;
    if (go && this.hasStyle(go)) this.player.selectStyle(go);
    this.dpad?.update(this.player.form);
  }
  // story loadout: the step that hands over the gear (campaign.js `gear`)
  wearGear() {
    const s = this.story, K = this.kotor;
    if (!s?.gear) return;
    this.outfit = K?.[s.gear.outfit] ? s.gear.outfit : 'pmbbm';
    if (K) this.player.fig.setBody(K[this.outfit], NO_HEAD.has(this.outfit) ? null : K[this.headId] || K.pmhc01, s.gear.tex);
    this.player.fig.bare = s.bare = false;
    s.gear = null;
  }

  // live style switch (D-pad): Nero (Soresu / Djem So), Dante (Ataru / Shii-Cho), Vergil (Yamato, V = Niman), Force Edge
  setMoveset(m) {
    if (!this.movesets[m] || m === this.moveset) return;
    const p = this.player;
    if (p.action) p.endAction();
    p.anim.releaseOverlay();
    p.buffer = null;
    this._applyMoveset(m);
    localStorage.setItem(MOVESET_KEY, m);
    p.fig.setWeaponSet?.(m, this.force);
    const bb = this.bindings.battleIdle;
    p.anim.setBase(bb && this.lib.get(bb.bank, bb.clip));
    p.loco = '';
    p.setForm(STYLE_FORM[m], true);
    this.hudExceed(m === 'nero' ? p.exceed || 0 : 0); // gauge: Nero only
    $('hudName').textContent = (this.stage?.hero || HERO_K1).toUpperCase() + ' (' + STYLE_LABEL[m] + ')';
    const ms = $('movesetSel'); if (ms) ms.value = m;
  }

  stageHud() {
    const el = $('stageInfo');
    if (!el || !this.stage || this.campaign) return;
    if (this.palace) return this.palace.hud();
    const st = this.stage;
    const part = this.stageDone ? 'clear' : this.boss ? 'boss' : `wave ${this.waveIdx + 1}/${st.waves.length}`;
    el.textContent = `${st.name} · ${part}${st.force ? '' : ' · no Force powers'}`;
  }
  // one stage enemy near the player
  spawnKind(kind) {
    const pp = this.player.pos, at = this.stage?.spawnAt;
    // a stage with its own spawn spot (the duel ring: the opponent's corner, not somewhere in the crowd)
    if (at && this.world instanceof KotorWorld) {
      const p = this.world.toGame(at.pos[0], at.pos[1], at.pos[2]);
      return this.spawnKindAt(kind, p.x, p.y, p.z, Math.atan2(-at.dir[0], at.dir[1]));
    }
    const sp = this.world.randomPoint(pp.x, pp.z, 6, 12, pp.y);
    return this.spawnKindAt(kind, sp.x, sp.y, sp.z, Math.atan2(pp.x - sp.x, pp.z - sp.z));
  }
  // one stage enemy at a given spot (campaign: the module's own spawn points)
  spawnKindAt(kind, x, y, z, yaw) {
    const d = ENEMY_KINDS[kind];
    let e;
    if (d.ranged) {
      e = new Trooper(this, x, z, d.ranged);
      e.pos.y = y; e.yaw = yaw;
      this.scene.add(e.fig.group);
    } else {
      e = new Fighter(this, this.kotor, x, y, z, yaw, FIGHTERS[d.melee]);
      this.scene.add(e.group);
    }
    this.enemies.push(e);
    return maybeShield(this, e, kind);
  }

  requestedMap() {
    if (this.stage) return this.stage.map;
    const id = new URLSearchParams(location.search).get('map') || 'm14aa';
    return MAPS[id] ? id : 'm14aa';
  }

  // boss map: Malak at his KOTOR spot; the player starts facing him
  spawnBoss() {
    // free play: Malak on the Star Forge map (gets back up). Stages: the stage boss, stays down
    const st = this.stage;
    const cfg = st ? { ...FIGHTERS[st.boss], respawn: false, ...(st.bossCfg || {}) } : FIGHTERS.malak; // bossCfg: the Bloody Palace's stronger stand-ins
    const b = st ? st.bossAt : MAPS[this.mapId]?.boss;
    if ((!st && !b) || !this.kotor || !this.kotor[cfg.body]) return;
    let p, yaw;
    if (b && this.world instanceof KotorWorld) {
      p = this.world.toGame(b.pos[0], b.pos[1], b.pos[2]);
      yaw = Math.atan2(-b.dir[0], b.dir[1]); // KOTOR (x, y) facing -> game (-x, y)
    } else {
      // no KOTOR spot: in front of the player
      const pp = this.player.pos;
      p = this.world.randomPoint(pp.x, pp.z, 7, 10, pp.y);
      yaw = Math.atan2(pp.x - p.x, pp.z - p.z);
    }
    this.boss = new Fighter(this, this.kotor, p.x, p.y, p.z, yaw, cfg);
    this.enemies.push(this.boss);
    this.scene.add(this.boss.group);
    const pp = this.player.pos;
    this.player.yaw = Math.atan2(p.x - pp.x, p.z - pp.z);
    this.camYaw = this.player.yaw + Math.PI;
  }

  saveBindings() {
    const diff = {};
    for (const k in this.bindings) if (JSON.stringify(this.bindings[k]) !== JSON.stringify(DEFAULT_BINDINGS[k])) diff[k] = this.bindings[k];
    localStorage.setItem(this.bindingsKey, JSON.stringify(diff));
  }
  saveGrips() {
    localStorage.setItem(this.gripKey, JSON.stringify({ sword: this.player.fig.swordGrip, gun: this.player.fig.gunGrip }));
  }

  spawnWave() {
    const n = this.stage ? Math.max(1, this.waveSize) : this.waveSize; // 0 = no enemies (free play)
    const pp = this.player.pos;
    for (let i = 0; i < n; i++) {
      const sp = this.world.randomPoint(pp.x, pp.z, 6, 12, pp.y);
      const e = new Trooper(this, sp.x, sp.z);
      e.pos.y = sp.y;
      e.yaw = Math.atan2(pp.x - sp.x, pp.z - sp.z);
      this.enemies.push(e);
      this.scene.add(e.fig.group);
    }
  }

  // ---------- queries used by player/enemies ----------
  pickTarget(pos, facing, range, minDot = -1) {
    let best = null, bestScore = Infinity;
    for (const e of this.enemies) {
      if (!e.targetable) continue;
      const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z, d = Math.hypot(dx, dz);
      if (d > range) continue;
      const dot = d > 0.01 ? (dx * facing.x + dz * facing.z) / d : 1;
      if (dot < minDot) continue;
      const score = d * (1.6 - dot); // prefer close and in front
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }
  enemyNear(pos, range, maxDy) {
    let best = null, bd = range;
    for (const e of this.enemies) {
      if (!e.hittable) continue;
      const q = e.hull ? e.near(pos, _nearM) : e.pos; // a big body (the krayt's hull): anywhere on it
      const d = Math.hypot(q.x - pos.x, q.z - pos.z);
      if (d < bd && Math.abs(q.y - pos.y) < maxDy) { bd = d; best = e; }
    }
    return best;
  }
  // attack tokens: at most 2 melee swings and 2 blaster shots lined up at once. Separate pools,
  // so swordsmen swinging non-stop don't keep the gunmen from ever firing
  requestToken(e, pool = 'melee') {
    const s = pool === 'gun' ? this.gunTokens : this.tokens;
    if (s.size >= 2) return false;
    s.add(e);
    return true;
  }
  tokenFree(pool = 'melee') { return (pool === 'gun' ? this.gunTokens : this.tokens).size < 2; }
  releaseToken(e) { this.tokens.delete(e); this.gunTokens.delete(e); }
  plantCharge(e, def, level) { plantCharge(this, e, def, level); } // Nero's Overture, hold B (player.js)
  // Nero's charge shot blob (player.js fireGun)
  fireBlob(from, dir, target, def, level) {
    (this.blobs ||= []).push(new PlayerBolt(this, from, dir, target, def, level));
  }
  // Ataru's Kalina Ann (player.js fireGun)
  fireRocket(from, dir, target, def) {
    (this.blobs ||= []).push(new Rocket(this, from, dir, target, def));
  }

  fireBolt(from, to) {
    this.bolts.push(new Bolt(this.scene, from, to, this.world));
    this.fx.muzzle(from, 0xff4030);
    this.audio.sfx('blast', 0.45, 0.85); // trooper rifle: a bit lower and quieter
  }

  // ---------- events ----------
  onPlayerAction(name, def) {
    if (!this.showMoveNames) return;
    if (def.name) $('move').textContent = def.name;
    $('move').classList.remove('pop'); void $('move').offsetWidth; $('move').classList.add('pop');
  }
  onHit(e, def, exceed, buster = false) {
    const p = e.chestPos(new THREE.Vector3());
    this.fx.hitSpark(p, exceed || buster);
    // Tomboy (Nero's Djem So form): orange-hot cut, flare burst, a longer hit pause and an extra
    // power thump on every connecting hit
    if (def.tomboyFx) {
      // (user: no more glaring orange) the cut in the saber's colour, steel white for a soldier
      const sc = WEAPONS[this.weapon]?.saber ? (SABER_COLORS[this.saberColor] || SABER_COLORS.blue) : 0xe8eeff;
      this.fx.heavySlash(p, sc);
      this.fx.exceedBurst?.(p, 1.1, 2, false);
      this.audio.sfx('blastPower', 0.35, 0.8);
      this.hitstop = Math.max(this.hitstop, 0.13);
      this.shake(0.3);
    } else if (def.heavyFx) { this.fx.heavySlash(p, 0x9fd0ff); this.hitstop = Math.max(this.hitstop, 0.08); }
    if (buster) this.audio.sfx('slam', 0.9);
    // def.hitSfx: the move's own hit sound(s), played as-is (no lightsaber swap)
    else if (def.hitSfx) this.audio.sfxRaw(def.hitSfx[(Math.random() * def.hitSfx.length) | 0], 0.7);
    else if (def.tk) this.audio.sfxRaw(/drd|hk|droid|turret|warbot/i.test(e.cfg?.body || '') ? 'fistMetal' : Math.random() < 0.5 ? 'fistHit' : 'fistHit2', 1, def.heavyFx ? 0.75 : 1); // bare fists and feet
    else if (def.kind === 'gun') this.audio.sfx('hitBlast', 0.5);
    else this.audio.sfx(exceed || def.heavyFx ? 'hitHeavy' : Math.random() < 0.5 ? 'hitBlade' : 'hitBladeArmor', def.hitVol ?? 0.85); // hitVol: quieter repeat hits (Spiral Swords)
    // noStop: hits that land on their own while the player keeps playing (summoned swords, drones):
    // no hit pause, no camera shake (user: the pauses on every sword hit broke the flow)
    if (!def.noStop) {
      this.hitstop = Math.max(this.hitstop, def.kind === 'gun' ? 0.015 : exceed || buster ? 0.1 : def.hitPause ?? 0.055);
      if (def.kind !== 'gun') this.shake(exceed ? 0.25 : def.heavyFx ? 0.2 : 0.12);
    }
    const base = def.kind === 'gun' ? 6 : def.kind === 'devil' ? 60 : 22;
    this.addStyle(base * (exceed ? 1.6 : 1) * (e.air ? 1.3 : 1), def.name || 'Hit');
  }
  onKill() { this.kills++; this.addStyle(80, 'Kill'); }
  onPlayerHurt(dmg) {
    this.campaign?.onHurt(dmg);
    this.style = Math.max(0, this.style - 350);
    this.shake(0.3);
    $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on');
  }
  playerDied() {
    if (this.campaign) { this.campaign.onDeath(); return; } // back to the checkpoint
    this.palace?.died(); // the Bloody Palace goes on: up again on the same floor, the enemies as they are (user)
    setTimeout(() => this.player.respawn(), 2500);
  }
  addStyle(points, move) {
    // repetition penalty: same move used recently scores less (DMC-style variety)
    const reps = this.recentMoves.filter((m) => m === move).length;
    this.recentMoves.push(move);
    if (this.recentMoves.length > 6) this.recentMoves.shift();
    this.style = Math.min(1200, this.style + points * Math.pow(0.6, reps));
    this.styleHold = 2.5;
  }
  // Controls panel (H, Options > Controls): controller diagram + table cells for the chosen pad layout
  renderControls() {
    const B = this.input.layout === 'B';
    if ($('padDiagram')) $('padDiagram').innerHTML = padDiagram(this.input.layout, this.chargeName);
    if ($('hGun')) $('hGun').textContent = B ? 'LB' : 'X';
    if ($('hFire')) $('hFire').textContent = B ? 'X' : 'LB';
    if ($('hCharge')) $('hCharge').textContent = this.chargeName + ' (Nero only)';
  }
  // a new difficulty: saved, and the enemies already up get the new toughness at once (same share of health left)
  setDifficulty(d) {
    localStorage.setItem(DIFF_KEY, d.id);
    const k = d.hp / this.hpMul;
    this.hpMul = d.hp;
    for (const e of this.enemies) {
      if (e.dead || e.cfg?.ally) continue;
      e.maxHp *= k; e.hp *= k;
    }
  }
  setEnemyFire(on) {
    if (this.stage && !on) { return; }
    this.enemyFire = on;
    localStorage.setItem(FIRE_KEY, on ? '1' : '0');
    if (!on) {
      // cancel shots in progress and remove bolts already flying
      for (const e of this.enemies) e.dropAim();
      for (const b of this.bolts) b.kill();
      this.bolts = [];
    }
  }
  // free play switch: Force powers on / off, live. Off = soldier kit rules: Dante's hold B gives
  // attack drones instead of Spiral Swords, Vergil's Summoned Swords are drone shots and his sword
  // shield a ring of spinning drones, no Force Lightning / Push, Overcharge instead of Force Charge
  setPowers(on) {
    if (this.stage) { return; }
    localStorage.setItem(POWERS_KEY, on ? '1' : '0');
    this.usePowers(on);
  }
  // The two facts everything else asks about the player (user: one config, no checks of their own):
  //   force: a Jedi, the Force is there (a stage's `force`, a step's `force`, free play's switch). A plain field. Decides the
  //          Force moves and every summoned look: spectral sabers with it, droids without
  //   saber: the blade in hand is a lightsaber (a stage's `saber`, or the Tab menu's weapon in free play). Decides
  //          the guard (saber parry or guard droid), sheathing, the blade's colours
  // They are separate: KOTOR 2's Exile has the Force long before her lightsaber. Ask these, not the
  // weapon id or the model in the hand
  get saber() { return !!WEAPONS[this.weapon]?.saber; }
  // the switch itself; the story throws it too (campaign.js, a step's `force`)
  usePowers(on) {
    this.force = on;
    this.chargeName = on ? 'Force Charge' : 'Overcharge';
    const p = this.player;
    if (p) {
      p.fig.redCharge = this.fx.redCharge = !on;
      p.fig.setWeaponSet?.(this.moveset, on);
      if (this.moveset === 'niman') { // V's clips (Force) or Nero's (soldier)
        if (p.action) p.endAction();
        p.anim.releaseOverlay();
        this._applyMoveset('niman');
        const bb = this.bindings.battleIdle;
        p.anim.setBase(bb && this.lib.get(bb.bank, bb.clip));
        p.loco = '';
        p.setForm('niman'); // the HUD label: Niman (Force) / (Droid)
      }
      if (p.swordShield && !p.swordShield.dead) p.swordShield.held = false;
      if (p.spiral && !p.spiral.dead) p.spiral.kill(); // the next hold B summons the matching kind
      this.hudExceed(p.exceed || 0);
    }
    this.renderControls();
  }
  shake(s) { this.shakeT = Math.max(this.shakeT, s); }
  // Force Charge gauge: three pips under the style meter
  // part = revs (0-2) already put into the next bar: drawn as a partly filled bar
  hudExceed(lv, part = this.player?.revN || 0) {
    const el = $('exceed');
    if (!el) return;
    el.style.display = this.moveset === 'nero' && !this.player?.formDef?.tomboy ? '' : 'none'; // Nero only, not in Djem So
    el.classList.toggle('red', !this.force);
    // (also called while the Player is still being built, before chargeName is set)
    el.innerHTML = (this.chargeName || (this.force ? 'Force Charge' : 'Overcharge')).toUpperCase() + ' ' + [1, 2, 3].map((i) => i <= lv ? '<i class="on"></i>'
      : i === lv + 1 && part > 0 ? `<i class="part" style="--p:${Math.round(part / 3 * 100)}%"></i>` : '<i></i>').join('');
    el.classList.toggle('max', lv >= 3);
  }

  // Vergil's Focus gauge (player.js FOCUS), where Nero's Force Charge is: a bar with a mark at the first level
  hudFocus(on, v, lv) {
    const el = this._focusEl || (this._focusEl = $('focus'));
    if (!el) return;
    const w = Math.round(v * 100), key = on ? w + ':' + lv + this.force : '';
    if (key === this._focusKey) return;
    this._focusKey = key;
    el.style.display = on ? '' : 'none';
    el.className = 'lv' + lv + (this.force ? '' : ' red'); // the soldier's is red, as his Overcharge
    el.querySelector('b').style.width = w + '%';
  }

  // ---------- loop ----------
  // Headless smoke test: scripted inputs at a fixed 60 Hz step, then report state in the DOM.
  runTest() {
    const script = (f) => {
      const c = {}; let mx = 0, my = 0;
      if (f < 60) my = 1;
      if ([60, 85, 110].includes(f)) c.melee = true;
      if (f >= 150 && f < 260) c.lock = true;
      if (f >= 150 && f < 175) my = 1;
      if (f === 170) c.melee = true;
      if (f === 280) c.jump = true;
      if (f === 300 || f === 320) c.melee = true;
      if (f === 380) c.gun = true;
      if (f === 420) c.devil = true;
      if (f === 500 || f === 560) c.browser = true;
      if (f === 520) c.next = true;
      return { c, mx, my };
    };
    const inp = this.input;
    const log = [];
    let f = 0;
    inp.update = function () {
      const s = script(f);
      this.prev = this.cur; this.cur = s.c;
      this.move.x = s.mx; this.move.y = s.my;
      this.lookRate = { x: 0, y: 0 }; this.mouseLook = { x: 0, y: 0 };
    };
    for (f = 0; f < 640; f++) {
      this.frame(1 / 60);
      if (f % 40 === 0) log.push(f + ':' + (this.player.action || this.player.loco) + '@' + this.player.pos.x.toFixed(1) + ',' + this.player.pos.y.toFixed(1) + ',' + this.player.pos.z.toFixed(1));
    }
    document.body.dataset.test = JSON.stringify({
      ok: true, hp: this.player.hp, style: Math.round(this.style), kills: this.kills,
      enemyHp: this.enemies.map((e) => Math.round(e.hp)), log,
    });
  }

  // cloth on the robes (robe.js), after everybody's animation: the player, the team and the enemies
  stepRobes(dt) {
    const pm = this.player?.fig?.k?.model;
    if (pm) Robe.of(pm)?.update(dt);
    for (const f of this.allies) if (f.model) Robe.of(f.model)?.update(dt);
    for (const f of this.enemies) if (f.model && !f.removed) Robe.of(f.model)?.update(dt);
  }

  frame(fixedDt) {
    const rawDt = fixedDt ?? Math.min(0.05, this.clock.getDelta());
    const input = this.input;
    input.update();
    // unarmed (story loadout): walk and jump only, until the gear is found
    if (this.player?.fists && !this.campaign?.modal && !this.browser?.open) input.cur.gun = false; // Echani: no blaster either (user)
    if (this.story?.bare && !this.campaign?.modal) for (const n of this.story.fists ? FISTS_OFF : UNARMED_OFF) input.cur[n] = false;

    // the style book over the paused game (it reads the pad itself; B / Back closes it, back to Options)
    if (this.book.open) {
      input.enabled = false;
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // Tab / Back: Options (pause menu, gamepad-friendly); its Debug entry opens the clip browser.
    // Tab / Back in Debug closes it; in Options resumes.
    if (input.uiPressed('browser')) {
      if (this.browser.open) this.browser.toggle();
      else this.options.toggle();
    }
    if (this.options.open) {
      input.enabled = false;
      this.options.update();
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // Start / P: photo mode. Everything stays frozen where it is (no update at all, effects and
    // bolts included); the camera flies free; Y / H hides every overlay
    if (input.uiPressed('photo') && !this.browser.open) this.photo.toggle();
    if (this.photo.on) {
      input.enabled = false;
      this.photo.update(rawDt, input);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (input.uiPressed('help')) $('help').classList.toggle('hidden');
    if (input.uiPressed('toggleFire')) this.setEnemyFire(!this.enemyFire);

    if (this.browser.open) {
      input.enabled = false;
      this.browser.update(rawDt, input);
      this.updateCamera(rawDt, input, true);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // style tutorial: everything waits
    if (this.tutor.open) {
      input.enabled = false;
      this.tutor.update(input);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // campaign dialogue / results / part fade: gameplay paused, only the camera turns
    if (this.campaign?.modal) {
      input.enabled = false;
      // dialogue (user): nobody freezes mid-step; the player and the team settle into their idle
      if ((this.campaign.modal === 'talk' || this.campaign.modal === 'cut') && this.player && !this.player.dead) {
        const mv = input.move;
        input.move = { x: 0, y: 0 };
        this.player.update(rawDt, input);
        // the team and any enemies on the field idle in place (no fighting during the talk)
        for (const a of this.allies) a.idle ? a.idle(rawDt) : a.update(rawDt, this.player);
        for (const e of this.enemies) e.idle?.(rawDt);
        input.move = mv;
      }
      this.campaign.update(rawDt, input);
      const cm = this.campaign.modal; // (the letterbox class: campaign.js update)
      const cc = (this.campaign.modal === 'cut' || this.campaign.modal === 'talk') && this.campaign.cutCam;
      this.setFov(cc ? cc.fov : 0);
      this.hemi.intensity = this.campaign.lit ? 2.6 : 0.9; // a scene in a dark corner: faces have to be seen
      const talk = cm === 'talk' || cm === 'cut';
      this.key.intensity = this.campaign.lit ? 2.6 : talk ? 1.1 : 0;
      if (talk) { this.camera.getWorldDirection(this.key.position).negate(); this.key.position.y += 0.45; this.key.position.x += 0.3; }
      if (cc) { // a cutscene: KOTOR's own static cameras
        this._talkCamOn = false;
        this.fx.update(rawDt);
        this.camera.position.copy(cc.pos);
        this.camera.lookAt(cc.look);
      } else if (this.campaign.modal === 'talk' && this.campaign.talkCam) this.talkCamera(rawDt, this.campaign.talkCam);
      else { this._talkCamOn = false; this.updateCamera(rawDt, input, true); }
      this.updateHud();
      this.stepRobes(rawDt);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // a letterboxed scene between two lines (user): the player can't move or fight, only watch
    const watching = !!this.campaign?.watching?.();
    input.enabled = !watching;
    this.setFov(0);
    this.hemi.intensity = 0.9; this.key.intensity = 0;

    let dt = rawDt;
    if (this.hitstop > 0) { this.hitstop -= rawDt; dt = rawDt * 0.05; }
    this.time += dt;

    const mv = input.move;
    if (watching) input.move = { x: 0, y: 0 };
    this.player.update(dt, input);
    input.move = mv;
    staleWatch(this); // Niman's stun (stalemate.js)
    for (const e of this.enemies) if (!e.removed) e.update(dt, this.player);
    for (const a of this.allies) a.frozen ? a.idle(dt) : a.update(dt, this.player); // a.frozen: held in a scene's stasis (campaign.js freeze)
    for (const b of this.bolts) b.update(dt, this.player);
    this.bolts = this.bolts.filter((b) => !b.dead);
    if (this.blobs) { for (const b of this.blobs) b.update(dt); this.blobs = this.blobs.filter((b) => !b.dead); }
    this.enemies = this.enemies.filter((e) => !e.removed);
    if (this.campaign) this.campaign.update(dt, input); // objectives drive the spawns, no waves
    else if (this.enemies.filter((e) => !e.dead).length === 0 && !this.waveTimer) {
      if (this.stage) {
        if (!this.stageDone) this.waveTimer = setTimeout(() => { this.waveTimer = null; this.nextStageStep(); }, 1800);
      } else if (!this.boss && this.waveSize > 0) this.waveTimer = setTimeout(() => { this.spawnWave(); this.waveTimer = null; }, 1800);
    }
    this.fx.update(rawDt);
    this.palace?.update(rawDt);

    // style decay
    this.styleHold = Math.max(0, (this.styleHold || 0) - dt);
    if (this.styleHold <= 0) this.style = Math.max(0, this.style - 70 * dt);

    const shot = watching ? this.campaign.sceneShot() : null;
    if (shot?.ents) this.sceneCamera(rawDt, shot.ents);
    else if (shot) this.talkCamera(rawDt, shot);
    else { this._sceneCamOn = false; this.updateCamera(rawDt, input, false); }
    this.sun.target.position.copy(this.player.pos);
    this.sun.position.copy(this.player.pos).add(_sunOff);
    this.updateHud();
    this.stepRobes(dt);
    this.renderer.render(this.scene, this.camera);
  }

  // a cutscene camera's own field of view; 0 = back to the game's
  setFov(deg) {
    this._fov0 ??= this.camera.fov;
    const f = deg || this._fov0;
    if (this.camera.fov !== f) { this.camera.fov = f; this.camera.updateProjectionMatrix(); }
  }

  // how far the camera can go from a point before a wall or a closed door (user: at a start in front
  // of a door it looked at the door's back)
  camFree(from, dir, len) {
    _ray.set(from, dir);
    _ray.far = len;
    const hit = _ray.intersectObjects(this.world.colliders, false)[0];
    let d = hit ? hit.distance : len;
    for (const o of this.campaign?.life?.doors || []) {
      if (!o.model.root.visible || o.fullyOpen || Math.hypot(o.at.x - from.x, o.at.z - from.z) > len + 3) continue;
      const h = _ray.intersectObject(o.model.root, true).find((x) => x.object.visible);
      if (h && h.distance < d) d = h.distance;
    }
    return d;
  }
  // a start with no room behind it: some steps into the room, then the camera to the side that has
  // the most. move false (back at a checkpoint): the camera only
  clearStart(move = true) {
    const p = this.player, w = this.world, NEED = 4;
    if (!w.colliders?.length) return;
    w.group.updateMatrixWorld(true);
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch), o = new THREE.Vector3(), d = new THREE.Vector3();
    const room = (x, y, z, yaw) => this.camFree(o.set(x, y + 1.3, z), d.set(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp), this.camDist);
    let [x, y, z] = p.pos.toArray(), best = room(x, y, z, this.camYaw);
    const x0 = x, y0 = y, z0 = z, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    for (let s = 0.5; move && best < NEED && s <= 4; s += 0.5) {
      const nx = x0 + fx * s, nz = z0 + fz * s, ny = w.groundAt(nx, nz, y0 + 1.5);
      // on the floor with a step to spare ahead, and nobody standing there
      if (ny === null || Math.abs(ny - y0) > 0.6 + s * 0.4 || !w.nav?.line(x0, z0, nx + fx * 0.6, nz + fz * 0.6)) break;
      if ([...this.enemies, ...(this.campaign?.life?.npcs || [])].some((e) => !e.dead && Math.hypot(e.pos.x - nx, e.pos.z - nz) < 1.2)) break;
      const r = room(nx, ny, nz, this.camYaw);
      if (r > best + 0.2) { best = r; x = nx; y = ny; z = nz; }
    }
    if (x !== x0 || z !== z0) {
      p.pos.set(x, y, z);
      p.prev.copy(p.pos);
      p.groundY = y;
      for (const a of this.allies) { a.pos.x += x - x0; a.pos.z += z - z0; a.pos.y = w.groundAt(a.pos.x, a.pos.z, y + 1.5) ?? y; }
    }
    if (best < 3) {
      const yaw = this.camYaw;
      for (const a of [0.35, 0.7, 1.05, 1.4]) {
        for (const s of [a, -a]) { const r = room(x, y, z, yaw + s); if (r > best + 0.3) { best = r; this.camYaw = yaw + s; } }
        if (best >= NEED) break;
      }
    }
    this.camTarget.set(x, y + 1.3, z);
  }

  updateCamera(dt, input, free) {
    const ml = input.mouseLook, lr = input.lookRate;
    this.camYaw -= ml.x + lr.x * dt;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + ml.y + lr.y * dt, -0.2, 1.2);
    const p = this.player;
    // lock-on (DMC style): the camera stays where it is (no swing behind the player, Dark Souls
    // style) and the right stick keeps full control. It aims between the player and the target and backs off till
    // both fit on screen (user: "zoom to fit the player and the target")
    const tgt = new THREE.Vector3(p.pos.x, p.groundY + (p.pos.y - p.groundY) * 0.6 + 1.3, p.pos.z);
    let want = this.camDist;
    if (!free && p.locked) {
      const L = p.locked.pos, sep = Math.hypot(L.x - p.pos.x, L.z - p.pos.z);
      const pc = p.pos.y + 1.1, lc = L.y + 1.1; // chests
      tgt.lerp(new THREE.Vector3(L.x, lc, L.z), THREE.MathUtils.clamp(sep / 12, 0.15, 0.45));
      // high in the air (user: "player and enemy not visible"): the aim leaves the floor-damped height for their own,
      // between the two chests
      const air = Math.max(0, Math.min(p.pos.y, L.y) - p.groundY);
      if (air > 0.3) tgt.y = THREE.MathUtils.lerp(tgt.y, (pc + lc) / 2, Math.min(1, air / 2));
      // the distance at which half the gap (plus a margin round each of them) fills half the narrower view angle; and
      // the same upright, for the height between them; a little further still the higher they are
      const half = THREE.MathUtils.degToRad(this.camera.fov) / 2, hw = Math.min(half, Math.atan(Math.tan(half) * this.camera.aspect));
      const up = Math.max(Math.abs(pc - tgt.y), Math.abs(lc - tgt.y)) + 1.3;
      want = THREE.MathUtils.clamp(Math.max((sep * 0.5 + 1.6) / Math.tan(hw), up / Math.tan(half)) + Math.min(3, air * 0.35), this.camDist + 0.5, 18);
    }
    this.camTarget.lerp(tgt, 1 - Math.exp(-dt * 10));
    this._camD = (this._camD ?? want) + (want - (this._camD ?? want)) * (1 - Math.exp(-dt * (want > (this._camD ?? want) ? 4 : 2.5)));
    const cp = Math.cos(this.camPitch), d = this._camD;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * cp * d,
      this.camTarget.y + Math.sin(this.camPitch) * d,
      this.camTarget.z + Math.cos(this.camYaw) * cp * d);
    if (this.camera.position.y < p.groundY + 0.2) this.camera.position.y = p.groundY + 0.2;
    // keep the camera inside the ship: pull it in front of walls
    if (this.world.colliders.length) {
      const dir = _camDir.subVectors(this.camera.position, this.camTarget), len = dir.length();
      const free = this.camFree(this.camTarget, dir.divideScalar(len), len);
      // In at once (never through a wall), out again slowly and only after the way has stayed open for a
      // moment. The distance used to follow the ray frame by frame: in a narrow corridor it catches a door
      // frame, a lamp or a pillar and loses it again, and the camera jumped forward and back (user)
      const room = Math.max(0.3, free - 0.25), lim = this.camClip ?? len;
      if (free < len && room <= lim) { this.camClip = room; this.camOpenT = 0; }
      else if (lim < len) {
        this.camOpenT = (this.camOpenT || 0) + dt;
        if (this.camOpenT > 0.35) this.camClip = Math.min(free < len ? room : len, lim + dt * 2.5);
      }
      if ((this.camClip ?? len) >= len) this.camClip = null;
      else this.camera.position.copy(this.camTarget).addScaledVector(dir, this.camClip);
    }
    this.camera.lookAt(this.camTarget);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const s = this.shakeT * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
  }

  // KOTOR conversation camera (user): a close-up of the speaker's face, seen over the listener's
  // shoulder; it glides between speakers and hands back to the game camera after the talk
  // a scene's wordless stretch (campaign sceneShot, user: the camera on the people in it): a wide shot of them
  // from the player's side, held steady and easing after them as they move; cut to on the first frame
  sceneCamera(dt, ents) {
    const c = new THREE.Vector3();
    for (const e of ents) c.add(e.pos);
    c.divideScalar(ents.length);
    let spread = 0;
    for (const e of ents) spread = Math.max(spread, Math.hypot(e.pos.x - c.x, e.pos.z - c.z));
    const look = c.clone().setY(c.y + 1.2);
    const p = this.player.pos, dir = new THREE.Vector3(p.x - c.x, 0, p.z - c.z);
    if (dir.lengthSq() < 0.25) dir.set(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw)); // the player in the middle of it
    dir.normalize();
    const side = new THREE.Vector3(dir.z, 0, -dir.x), dist = Math.min(9, 3.2 + spread * 1.3);
    const want = look.clone().addScaledVector(dir, dist).addScaledVector(side, dist * 0.25);
    want.y += 0.9 + dist * 0.12;
    if (this.world.colliders.length) { // walls: in front of them
      const d = _camDir.subVectors(want, look), len = d.length();
      _ray.set(look, d.divideScalar(len));
      _ray.far = len + 0.2;
      const hit = _ray.intersectObjects(this.world.colliders, false)[0];
      if (hit) want.copy(look).addScaledVector(d, Math.max(1.2, hit.distance - 0.2));
    }
    const k = this._sceneCamOn ? 1 - Math.exp(-dt * 3) : 1;
    this._sceneCamOn = true;
    this._talkCamOn = false;
    this.camera.position.lerp(want, k);
    this._sceneLook = this._sceneLook && k < 1 ? this._sceneLook.lerp(look, k) : look.clone();
    this.camera.lookAt(this._sceneLook);
  }

  talkCamera(dt, tc) {
    const head = (ent) => {
      const m = ent.model || ent.fig?.k?.model;
      // head_g is the head bone, at the jaw: the face is just above it. headhook (the neck joint) sits
      // 5 to 9 cm lower. The aim used to be 10 cm UNDER the neck joint: the collar (user: too zoomed in,
      // a chest on screen once a wall pushed the camera close)
      const hg = m?.node?.('head_g'), n = hg || m?.node?.('headhook');
      if (n) { n.getWorldPosition(_tcA); _tcA.y += hg ? 0.04 : 0.11; return _tcA.clone(); }
      const h = /t3m4|astro/i.test(ent.rec?.model || '') ? 0.75 : 1.6; // an astromech has no head bone and is short
      return new THREE.Vector3(ent.pos.x, ent.pos.y + h, ent.pos.z);
    };
    const face = head(tc.ent);
    const lis = tc.to ? head(tc.to) : null;
    // toward the listener (or the speaker's front when there is none), a little to the side
    const dir = lis ? new THREE.Vector3(lis.x - face.x, 0, lis.z - face.z) : new THREE.Vector3(Math.sin(tc.ent.yaw ?? 0), 0, Math.cos(tc.ent.yaw ?? 0));
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
    dir.normalize();
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    const dist = Math.min(1.7, lis ? Math.max(0.9, face.distanceTo(lis) * 0.8) : 1.4);
    // walls: the first of these spots with open air up to it (over one shoulder, over the other, straight
    // on); else the roomiest, pulled in front of the wall but never closer than a face fills the screen
    // (it was 0.35 m: a neck and a collar)
    let want = null, room = -1;
    for (const sd of tc.side ? [tc.side, -tc.side, 0] : [0.45, -0.45, 0]) {
      const w = face.clone().addScaledVector(dir, dist).addScaledVector(side, sd);
      w.y += 0.08;
      let free = Infinity;
      if (this.world.colliders.length) {
        const d = _camDir.subVectors(w, face), len = d.length();
        _ray.set(face, d.divideScalar(len));
        _ray.far = len + 0.15;
        const hit = _ray.intersectObjects(this.world.colliders, false)[0];
        if (hit) { free = hit.distance - 0.15; w.copy(face).addScaledVector(d, Math.max(0.75, free)); }
      }
      if (free > room) { room = free; want = w; tc.side = sd || tc.side; }
      if (free === Infinity) break;
    }
    // a cut to each new speaker (user: no sway between them, it had glided between people who stand
    // together), then held steady on them, easing only after the head as it moves
    const k = this._talkCamOn && tc.ent === this._tcEnt && this.camera.position.distanceTo(want) < 5 ? 1 - Math.exp(-dt * 6) : 1;
    this._talkCamOn = true;
    this._tcEnt = tc.ent;
    this._tcLook ??= face.clone();
    this.camera.position.lerp(want, k);
    this._tcLook.lerp(face, k);
    this.camera.lookAt(this._tcLook);
  }

  updateHud() {
    const p = this.player;
    $('hp').style.width = (p.hp / TUNING.maxHp) * 100 + '%';
    let rank = STYLE_RANKS[0], next = null;
    for (let i = 0; i < STYLE_RANKS.length; i++) if (this.style >= STYLE_RANKS[i].min) { rank = STYLE_RANKS[i]; next = STYLE_RANKS[i + 1]; }
    const el = $('rank');
    const show = this.style > 15;
    el.style.opacity = show ? 1 : 0;
    if (el.dataset.r !== rank.name) { el.dataset.r = rank.name; $('rankLetter').textContent = rank.name; $('rankTitle').textContent = rank.title; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    const span = next ? next.min - rank.min : 200;
    $('rankBar').style.width = Math.min(100, ((this.style - rank.min) / span) * 100) + '%';
    $('lock').style.display = p.locked ? 'block' : 'none';
    if (p.locked) {
      const v = p.locked.chestPos(new THREE.Vector3()).project(this.camera);
      $('lock').style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px';
      $('lock').style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px';
    }
    $('pad').textContent = this.input.padName ? '🎮 ' + this.input.padName.slice(0, 40) : 'No gamepad (press any button on it)';
    // (user) no "Troopers down" count on the HUD: kills still count for the mission rank
    $('fire').textContent = 'Enemy fire: ' + (this.enemyFire ? 'ON' : 'OFF') + '  (F / Options)'; // the pad button is Nero's vambrace switch now
    $('fire').classList.toggle('off', !this.enemyFire);
  }
}

// ---------- Photo mode (Start / P) ----------
// The frame loop stops updating the game (main.js frame): every fighter, bolt and effect holds its
// pose. The camera starts where the game camera is and flies free: left stick / WASD moves along
// the view, right stick / mouse looks, A / RT / Space up, LT / C / Ctrl down, RB / Shift faster.
// Y / H hides every overlay (HUD, objective, minimap, this hint) for a clean shot.
// Start / P / B / Esc goes back; the game camera picks up from the player again
class PhotoMode {
  constructor(game) {
    this.g = game;
    this.on = false;
    this.clean = false;
    this.pos = new THREE.Vector3();
    addEventListener('keydown', (e) => { if (this.on && e.code === 'Escape') { this.toggle(); e.preventDefault(); } });
  }
  toggle() {
    const g = this.g;
    this.on = !this.on;
    if (this.on) {
      this.pos.copy(g.camera.position);
      this.yaw = g.camYaw; this.pitch = g.camPitch;
      this.clean = false;
    }
    document.body.classList.toggle('photo', this.on);
    document.body.classList.toggle('photoClean', this.on && this.clean);
    $('photoHint').classList.toggle('hidden', !this.on);
  }
  update(dt, input) {
    const g = this.g, c = input.cur;
    if (input.uiPressed('help') || input.uiPressed('melee')) {
      this.clean = !this.clean;
      document.body.classList.toggle('photoClean', this.clean);
    }
    if (input.uiPressed('devil')) { this.toggle(); return; } // B
    const ml = input.mouseLook, lr = input.lookRate;
    this.yaw -= ml.x + lr.x * dt;
    this.pitch = THREE.MathUtils.clamp(this.pitch + ml.y + lr.y * dt, -1.45, 1.45);
    const sp = (c.lock ? 12 : 4) * dt, cy = this.yaw, cp = Math.cos(this.pitch);
    // forward = toward what the camera looks at (the game camera sits at target + (sin yaw cp,
    // sin pitch, cos yaw cp) * d); the stick moves along it, strafes level
    const fx = -Math.sin(cy) * cp, fy = -Math.sin(this.pitch), fz = -Math.cos(cy) * cp;
    const mv = input.move;
    this.pos.x += (fx * mv.y + Math.cos(cy) * mv.x) * sp;
    this.pos.y += fy * mv.y * sp + ((c.jump || c.buster ? 1 : 0) - (c.photoDown ? 1 : 0)) * sp;
    this.pos.z += (fz * mv.y - Math.sin(cy) * mv.x) * sp;
    // stays within 60 m of the player
    const p = g.player.pos, d = this.pos.distanceTo(p);
    if (d > 60) this.pos.sub(p).multiplyScalar(60 / d).add(p);
    g.camera.position.copy(this.pos);
    g.camera.lookAt(this.pos.x + fx, this.pos.y + fy, this.pos.z + fz);
  }
}

// ---------- Options: pause menu (Tab / Back), driven like the start menu ----------
// D-pad / stick up-down = select, A / Enter = toggle or next, left-right = cycle back / forward,
// B / Esc / Back / Tab = resume. The rows sit on pages (user: "segment" it for easier navigation): Menu (resume,
// restarts, quit), Player (vambrace, styles, loadout, look), Game, Controls & sound; LB / RB, Q / E or a click turns them. Each row drives an existing control of the Debug panel (same
// handlers, settings stay in sync). Debug (clip browser, grips, bindings) is for keyboard + mouse.
// Nero's vambraces: the one he starts with, then one row each to carry it or not (player.js equippedGadgets).
// For the pause menu; game: the vambrace on his arm changes at once too
function vambraceRows(game) {
  const arm = () => { if (game?.player && !equippedGadgets().includes(game.player.gadget)) game.player.gadget = defaultGadget(); };
  return [
    { label: 'Nero\'s vambrace', sub: () => 'the one he starts with · in play, {G} switches between those carried',
      value: () => gadgetIcon(defaultGadget()) + GADGET_NAMES[defaultGadget()],
      step: (c, d) => {
        const on = equippedGadgets(), n = on[(on.indexOf(defaultGadget()) + (d || 1) + on.length) % on.length];
        localStorage.setItem(GADGET_KEY, n);
        if (game?.player) game.player.gadget = n;
      } },
    ...GADGETS.map((id) => ({ label: 'Carry ' + GADGET_NAMES[id], sub: 'Nero\'s vambraces · at least one',
      value: () => gadgetIcon(id) + (equippedGadgets().includes(id) ? 'Yes' : 'No'),
      step: () => { toggleGadget(id); arm(); } })),
  ];
}

class OptionsMenu {
  constructor(game) {
    this.g = game;
    this.open = false;
    this.idx = 0;
    this.prev = {};
    const el = this.el = document.createElement('div');
    el.id = 'opts';
    el.className = 'hidden';
    // the buttons are drawn next to what they do (user: LB by the first page, RB by the last, "easier and eye-catching"):
    // pad glyphs with a pad, keys without one (render)
    el.innerHTML = '<h2>Options <small class="optBack"></small></h2><div class="optTabs"></div><div class="optCols"><div class="optList"></div><div class="optObj"></div></div><div class="hint"></div><div class="padPrev"></div>';
    document.body.appendChild(el);
    this.objs = el.querySelector('.optObj');
    this.list = el.querySelector('.optList');
    this.padPrev = el.querySelector('.padPrev');
    const chk = (id, label) => ({ label, el: () => $(id), value: (c) => (c.checked ? 'On' : 'Off'),
      step: (c) => { c.checked = !c.checked; c.dispatchEvent(new Event('change')); } });
    // reload = the change needs a reload (models load at start): ◀ ▶ picks, A applies
    const sel = (id, label, reload = false) => ({ label, reload, el: () => $(id),
      value: (c) => (c.selectedOptions[0] ? c.selectedOptions[0].text : '-') + (reload && c.value !== c.dataset.saved ? ' · {A} apply (reloads)' : ''),
      step: (c, d) => {
        const n = c.options.length; if (!n) return;
        if (reload && c.dataset.saved === undefined) c.dataset.saved = c.value;
        c.selectedIndex = (c.selectedIndex + d + n) % n;
        if (!reload) c.dispatchEvent(new Event('change'));
      },
      apply: reload ? (c) => { if (c.dataset.saved !== undefined && c.value !== c.dataset.saved) { c.dispatchEvent(new Event('change')); return true; } return false; } : null });
    const rng = (id, label) => ({ label, el: () => $(id), value: (c) => Math.round(+c.value * 100) + '%',
      step: (c, d) => { c.value = String(Math.max(+c.min, Math.min(+c.max, +c.value + d * 0.1))); c.dispatchEvent(new Event('input')); } });
    this.tabs = ['Menu', 'Player', 'Game', 'Controls & sound'];
    this.tab = 0;
    // each row's page: `tab` below, set per block
    const page = (tab, rows) => rows.map((r) => ({ ...r, tab }));
    this.items = [
      ...page(0, [
      { label: 'Resume', act: () => this.toggle() },
      // campaign only; a second press confirms
      { label: 'Restart from checkpoint', show: () => game.campaign?.canRestart(), confirm: true, act: () => game.campaign.restart() },
      { label: 'Restart this part', show: () => game.campaign?.canRestart(), confirm: true, act: () => game.campaign.restart(true) },
      // the Bloody Palace (palace.js). A rest area: the loadout (user: picked at every rest), which the next floor puts
      // on (the portal there leads on)
      ...loadoutChoices(game.stage?.palace?.game || 'k1').map(([key, label]) => ({ label, sub: 'Bloody Palace loadout · from the next floor', show: () => !!game.palace?.rest,
        // value is read for hidden rows too: outside the palace there is no game.palace
        value: () => (game.palace ? loadoutValue(game.palace.id, key) : ''), step: (c, d) => game.palace && cycleLoadout(game.palace.id, key, d || 1) })),
      ...vambraceRows(game).map((r) => ({ ...r, show: () => !!game.palace?.rest })),
      { label: 'Restart this floor', show: () => !!game.palace && !game.palace.rest, confirm: true, act: () => { location.search = palaceUrl(game.palace.id, game.palace.floor); } },
      { label: 'Main menu', sub: () => (game.palace ? 'quit to the start menu · the Bloody Palace is saved' : 'quit to the start menu'), confirm: true, act: () => { location.search = ''; } },
      ]),
      ...page(1, [
      // Nero's vambraces (user: choose what to equip, DMC5's Devil Breakers): the ones carried, and the one he starts with
      ...vambraceRows(game),
      sel('movesetSel', 'Style'),
      // every style the player has, as its tutorial shows it, page by page (user)
      { label: 'Styles', sub: 'the moves of every style you have', act: () => {
        this.toggle();
        game.book.show({ ids: Object.keys(STYLES).filter((id) => game.hasStyle(id)), at: styleOfForm(game.player.form), pad: !!game.input.padName,
          layout: game.input.layout, force: game.force, extra: styleNumbers, onClose: () => this.toggle() });
      } },
      sel('loadoutSel', 'Campaign loadout (Story / Unlock all)', true),
      sel('weaponSel', 'Weapon', true),
      sel('outfitSel', 'Outfit', true),
      sel('saberSel', 'Lightsaber colour', true),
      sel('feRightSel', 'Force Edge saber, right hand', true),
      sel('feLeftSel', 'Force Edge saber, left hand', true),
      chk('bMirror', 'Mirror: sword in right hand (reloads)'),
      ]),
      ...page(2, [
      chk('bTutor', 'Always show tutorials'),
      { label: 'Difficulty', sub: () => 'enemy health · ' + difficulty().name + ' = x' + +difficulty().hp.toFixed(2) + ' (DMC5: ' + difficulty().dmc + ')',
        value: () => difficulty().name,
        step: (c, d) => { const i = DIFFICULTIES.indexOf(difficulty()); game.setDifficulty(DIFFICULTIES[(i + (d || 1) + DIFFICULTIES.length) % DIFFICULTIES.length]); } },
      { label: 'Camera distance', sub: 'how far behind you the camera sits', value: () => CAM_DISTS[camChoice()].name,
        step: (c, d) => {
          const ids = Object.keys(CAM_DISTS), id = ids[(ids.indexOf(camChoice()) + (d || 1) + ids.length) % ids.length];
          localStorage.setItem(CAM_KEY, id);
          game.camDist = CAM_DISTS[id].d;
        } },
      { label: 'Enemy fire', value: () => (game.enemyFire ? 'On' : 'Off'), step: () => game.setEnemyFire(!game.enemyFire) },
      { label: 'Force powers (free play)', value: () => (game.stage ? (game.force ? 'On' : 'Off') + ' · set by the stage' : game.force ? 'On' : 'Off'),
        step: () => game.setPowers(!game.force) },
      sel('waveSel', 'Enemies per wave (free play)'),
      chk('bDummies', 'Training dummies (free play)'),
      chk('bMoveNames', 'Show move names'),
      ]),
      ...page(3, [
      { label: 'Controller layout', pad: true,
        value: () => (game.input.layout === 'B' ? 'B · blaster on LB, vambrace on X' : 'A · blaster on X, vambrace on LB'),
        step: () => { game.input.setLayout(game.input.layout === 'B' ? 'A' : 'B'); game.renderControls(); } },
      // the controls panel on / off (Start is photo mode now: this is the pad's way to it)
      { label: 'Controls panel', value: () => ($('help').classList.contains('hidden') ? 'Off' : 'On'),
        step: () => { $('help').classList.toggle('hidden'); } },
      sel('bgmSel', 'Music'),
      rng('musicVol', 'Music volume'),
      rng('sfxVol', 'SFX volume'),
      { label: 'Debug tools (keyboard + mouse)', sub: 'clip browser, bindings, grips, map / outfit', act: () => { this.toggle(); game.browser.toggle(); } },
      ]),
    ];
    const bar = el.querySelector('.optTabs'), turn = (d) => { const k = document.createElement('i'); k.className = 'tabKey'; k.onclick = () => this.setTab(this.tab + d); return k; };
    this.tabKeys = [turn(-1), turn(1)];
    bar.appendChild(this.tabKeys[0]);
    this.tabEls = this.tabs.map((t, i) => {
      const b = document.createElement('span');
      b.textContent = t;
      b.onclick = () => this.setTab(i);
      bar.appendChild(b);
      return b;
    });
    bar.appendChild(this.tabKeys[1]);
    this.buttons = this.items.map((it, i) => {
      const b = document.createElement('button');
      b.onclick = () => { this.idx = i; this.activate(1); };
      b.onmouseenter = () => { if (this.idx !== i) this.armed = -1; this.idx = i; this.render(); };
      this.list.appendChild(b);
      return b;
    });
    addEventListener('keydown', (e) => {
      if (!this.open) return;
      const k = e.code;
      if (k === 'ArrowUp' || k === 'KeyW') this.move(-1);
      else if (k === 'ArrowDown' || k === 'KeyS') this.move(1);
      else if (k === 'ArrowLeft' || k === 'KeyA') this.activate(-1, true);
      else if (k === 'ArrowRight' || k === 'KeyD') this.activate(1, true);
      else if (k === 'Enter' || k === 'Space') this.activate(1);
      else if (k === 'Escape') this.toggle();
      else if (k === 'KeyQ') this.setTab(this.tab - 1);
      else if (k === 'KeyE') this.setTab(this.tab + 1);
      else return;
      e.preventDefault();
    });
  }
  toggle() {
    this.open = !this.open;
    this.el.classList.toggle('hidden', !this.open);
    this.armed = -1;
    if (this.open) {
      document.exitPointerLock?.(); this.prev = { a: true, b: true, lb: true, rb: true };
      if (!this.shown(this.idx)) this.idx = this.first();
      this.renderObjs(); this.render();
    }
  }
  // a row shows on its own page only, and when its `show` allows
  shown(i) { const it = this.items[i], s = it.show; return it.tab === this.tab && (!s || !!s()); }
  first() { const i = this.items.findIndex((_, j) => this.shown(j)); return i < 0 ? 0 : i; }
  setTab(t) {
    this.tab = (t + this.tabs.length) % this.tabs.length;
    this.idx = this.first();
    this.armed = -1;
    this.render();
  }
  move(d) {
    do this.idx = (this.idx + d + this.items.length) % this.items.length; while (!this.shown(this.idx));
    this.armed = -1;
    this.render();
  }
  // the mission's objectives on the right, newest first (campaign.js)
  renderObjs() {
    const C = this.g.campaign, list = C?.step ? C.objectives() : [];
    this.objs.classList.toggle('hidden', !list.length);
    this.objs.innerHTML = '<h3>Objectives' + (this.g.input.padName ? '<span class="objKey">' + padKey('RS') + ' scroll</span>' : '') + '</h3>';
    for (const p of list) {
      if (!p.items.length) continue;
      const h = document.createElement('h4'); h.textContent = p.title; this.objs.appendChild(h);
      for (const it of p.items) {
        const d = document.createElement('div');
        d.className = it.now ? 'now' : 'past';
        d.textContent = it.text + (it.left ? ' · ' + it.left : '');
        this.objs.appendChild(d);
      }
    }
    this.objs.scrollTop = 0;
  }
  activate(d, cycleOnly = false) {
    const it = this.items[this.idx];
    if (it.act) {
      if (cycleOnly) return;
      if (it.confirm && this.armed !== this.idx) { this.armed = this.idx; this.render(); return; }
      it.act(); return;
    }
    const c = it.el ? it.el() : null;
    if (it.el && (!c || c.disabled)) return;
    if (!cycleOnly && it.apply && it.apply(c)) return; // A on a changed reload row = apply
    it.step(c, d);
    this.render();
  }
  render() {
    const pad = !!this.g.input.padName, K = (p, k) => (pad ? padKey(p) : keyCap(k));
    this.tabKeys[0].innerHTML = K('LB', 'Q'); this.tabKeys[1].innerHTML = K('RB', 'E');
    this.el.querySelector('.optBack').innerHTML = K('B', 'Esc') + ' resume';
    this.el.querySelector('.hint').innerHTML = pad
      ? padKey('LB') + padKey('RB') + ' page · ' + padKey('D') + ' select · ' + padKey('A') + ' toggle / next · ' + padKey('◀') + padKey('▶') + ' change · ' + padKey('B') + ' resume'
      : keyCap('Q') + keyCap('E') + ' page · ' + keyCap('↑') + keyCap('↓') + ' select · ' + keyCap('Enter') + ' toggle / next · ' + keyCap('←') + keyCap('→') + ' change · ' + keyCap('Esc') + ' resume';
    this.tabEls.forEach((b, i) => b.classList.toggle('sel', i === this.tab));
    this.items.forEach((it, i) => {
      const b = this.buttons[i];
      b.style.display = this.shown(i) ? '' : 'none';
      const c = it.el ? it.el() : null;
      const val = it.value ? (it.el ? (c ? it.value(c) : '-') : it.value()) : '';
      // the selected row carries its own A (Enter); a value row's arrows light up as the left / right that change it
      const on = i === this.idx, a = on ? '<span class="rowKey' + (val ? '' : ' push') + '">' + K('A', 'Enter') + '</span>' : '';
      // the rows' own button names ("A: apply", the vambrace switch in a sub) drawn as marks too, through {A} / {G}
      const marks = (t) => t.replace(/\{A\}/g, K('A', 'Enter')).replace(/\{G\}/g, pad ? padKey(this.g.input.layout === 'B' ? 'X' : 'LB') : keyCap('R'));
      b.innerHTML = (this.armed === i ? it.label + '? Press again' : it.label) + (val ? '<span class="val"><b>◀</b> ' + marks(val) + ' <b>▶</b></span>' : '') + a + (it.sub ? '<small>' + marks(typeof it.sub === 'function' ? it.sub() : it.sub) + '</small>' : '');
      b.classList.toggle('sel', i === this.idx);
      b.classList.toggle('off', !!(c && c.disabled));
    });
    // controller diagram while the layout row is selected
    const diag = this.items[this.idx].pad;
    this.padPrev.innerHTML = diag ? padDiagram(this.g.input.layout, this.g.chargeName) : '';
    this.buttons[this.idx].scrollIntoView({ block: 'nearest' });
  }
  // gamepad polling (edge-triggered; the game's own input is disabled while open)
  update() {
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p);
    if (!pad) return;
    const b = (i) => !!pad.buttons[i]?.pressed;
    const st = { up: b(12) || pad.axes[1] < -0.6, down: b(13) || pad.axes[1] > 0.6, left: b(14) || pad.axes[0] < -0.6,
      right: b(15) || pad.axes[0] > 0.6, a: b(0), b: b(1), lb: b(4), rb: b(5) };
    const p = this.prev;
    if (Math.abs(pad.axes[3] || 0) > 0.3) this.objs.scrollTop += pad.axes[3] * 12;
    if (st.up && !p.up) this.move(-1);
    if (st.down && !p.down) this.move(1);
    if (st.left && !p.left) this.activate(-1, true);
    if (st.right && !p.right) this.activate(1, true);
    if (st.a && !p.a) this.activate(1);
    if (st.b && !p.b) this.toggle();
    if (st.lb && !p.lb) this.setTab(this.tab - 1);
    if (st.rb && !p.rb) this.setTab(this.tab + 1);
    this.prev = st;
  }
}

// the Options menu's button marks: a pad's (A / B coloured like the pad's, the bumpers and sticks grey pills) or a keycap
const padKey = (n) => (/^[ABXY]$/.test(n) ? btnTag(n) : `<kbd class="pb pbPill">${n === 'D' ? '✚' : n}</kbd>`);
const keyCap = (k) => `<kbd class="kk">${k}</kbd>`;

// Nero's vambrace pictures (player.js GADGET_ICONS: KOTOR 1's own, setup.ps1); the Seeker Remote's is the droid model itself,
// drawn once its skin has loaded (REMOTE_ICON, specials.js droidIcon: a few seconds in, tried again each second till it works).
// Kept between loads, one per game (KOTOR 2's remote is another model): the first load showed KOTOR's flat droid picture
// till then (user: "switched to robot cartoon at first load"); now nothing shows before the drawing, never the cartoon
let REMOTE_ICON = null, remoteTry = 0;
const remoteKey = () => 'kotordmc.remoteIcon.' + (window.game?.stage?.game === 'k2' ? 'k2' : 'k1') + '.v1';
const remoteIcon = () => {
  const now = performance.now();
  if (!REMOTE_ICON && window.game) REMOTE_ICON = localStorage.getItem(remoteKey());
  if (!REMOTE_ICON && window.game?.renderer && now > remoteTry) {
    if (!remoteTry) { remoteTry = now + 3000; return null; }
    remoteTry = now + 1000;
    try {
      REMOTE_ICON = droidIcon(window.game.renderer);
      if (REMOTE_ICON) try { localStorage.setItem(remoteKey(), REMOTE_ICON); } catch { /* storage full: drawn again next time */ }
    } catch (err) { console.warn('remote icon:', err); }
  }
  return REMOTE_ICON;
};
const gadgetIcon = (id) => {
  const src = id === 'punchline' ? remoteIcon() : 'assets/kotor/ui/' + GADGET_ICONS[id] + '.png';
  return src ? `<img class="gic" alt="" src="${src}" onerror="this.remove()">` : '';
};

// the mark of a shield-breaking move (user: a fist, like Bao-Dur's skill): KOTOR 2's own picture of his Shield Breaker
// feat; a row's third field in FORM_CARDS, true or the name of the move that does it (eshield.js BREAKERS)
const BRK_ICON = '<img class="sic brk" alt="" title="Shield breaker" src="assets/kotor/k2/ui/if_shieldbreak.png" onerror="this.outerHTML=\'<span class=brk>&#9994;</span>\'">';
// the styles' cards: seven lightsaber forms (Vergil: Makashi / Niman = V) (Nero: Soresu / Djem So = Tomboy; Dante: Ataru / Shii-Cho), each with a DMC hunter's soul
// what the style book shows of a card below, under the style's trait: its lore, its numbers, and the moves that
// break shields (with BRK_ICON)
const styleNumbers = (id) => {
  const c = FORM_CARDS.find((f) => f.form.includes(STYLES[id].name));
  if (!c) return '';
  const brk = c.abilities.filter((a) => a[2]).map(([n, , w]) => btnTags(typeof w === 'string' ? n + ' (' + w + ')' : n));
  return '<p class="bkLore">' + c.lore + '</p><div class="bkStats">' + c.stats.map((t) => '<span>' + btnTags(t) + '</span>').join('') + '</div>' +
    (brk.length ? '<p class="bkBrk">' + BRK_ICON + '<b>Breaks shields</b> ' + brk.join(' · ') + '</p>' : '');
};
const FORM_CARDS = [
  { key: 'D-pad ◀ / 1', title: 'Nero', form: 'Form III · Soresu', color: '#5fa8ff',
    lore: 'The defensive form. Born when blasters became common, Soresu keeps the blade tight to the body and turns every bolt and blow aside, outlasting the enemy until an opening comes. Its masters were said to be all but untouchable.',
    soul: 'A hot-headed outcast with a borrowed arm and something to prove. He takes the hit, revs the blade, and answers twice as hard: the wall that hits back.',
    stats: ['Damage taken −25%', 'Guard stops bolts from every side'],
    abilities: [['Red Queen combos', 'Y chains, pause combos B, C and D'], ['Force Charge', 'LT / E revs the blade: the next move becomes a Force move (Force Streak, Force High Roller, Force Split)', 'any Force move'],
      ['Charge Shot', 'hold X: the gun hand glows; release fires a big bolt, straight and fast, that bursts where it lands. From level 2 a charge sticks to the target, blinks red and blows up after a few seconds', 'the level 3 charge, as it blows up'], ['Vambraces', 'LB (layout B: X) changes the vambrace on the arm, B uses it. Seeker Remote: a remote circles the enemy and lunges into it; hold B: it rams and blows up. Gerbera: a laser that bounces off walls, with the stick a jump up and away; hold B: a long beam, in the air Petal Ray, a burst of ricocheting lasers'], ['Overture (Force Lightning)', 'B: arcs into up to 3 enemies (soldier, before Dantooine: a drone throws the electric strike); hold B, then let go: three charge levels (1.2 s each) for a bigger bomb; he lunges, plants an explosive charge on an enemy within arm\'s reach and kicks off; too far away and it misses'],
      ['Streak · High Roller · Split', 'lock-on + direction + Y'], ['Shuffle', 'lock-on, back then forward + Y: step back, lunge; charged = EX Shuffle for that level'],
      ['Calibur', 'in the air, lock-on, back then forward + Y: fly at the enemy and cut it away; charged = EX Calibur'],
      ['Snatch', 'lock-on + B: grappling hook, or a Force pull as a Jedi']] },
  { key: 'D-pad ◀ ◀ / 1 1 (double tap)', title: 'Nero · Tomboy', form: 'Form V · Djem So', color: '#ff8a30',
    lore: 'The brute-strength form. Djem So meets every blow head-on and answers with raw power: heavy, committed strikes that batter through a guard instead of slipping past it. Its masters held the ground and made the enemy break on them.',
    soul: 'Nero with the limiter off: the Tomboy breaker floods Red Queen with power and the blade grows a guard of its own. Every swing lands like a hammer, and there is no holding back to charge it.',
    stats: ['Damage x2.4', 'Air damage x1.8', 'Damage taken −5%', 'Guard: front only', 'No Force Charge / Overcharge'],
    abilities: [['Tomboy combo', 'Y Y Y ...: twelve swings, right and left, slow at first and faster each time, then the third strike and a two-hit finisher; every hit flares with a heavy pause', true],
      ['Tomboy Streak', 'lock-on button + Y (Djem So never locks on, the camera stays put): a dash through one enemy that launches it, Nero rising with it, then zigzagging back through it in the air, up to six passes; air Y or lock-on button + Y breaks off', true],
      ['Spin · Tomboy Split', 'in the air, Y: a spinning cut; Y again: a diving smash', true], ['Spinning Split', 'in the air, lock-on button + Y: a slow spin straight down that lands with a shockwave', true],
      ['Shield breaker', 'enemies with a light blue bar wear an energy shield: two Djem So blows break it (three on a heavy enemy, five on a boss). The other styles have one or two marked moves each, three to five of them; everything else wears it slowly', true],
      ['Cross-guard', 'a Jedi\'s saber grows two short vents at the hilt; a soldier swings KOTOR\'s long sword']] },
  { key: 'D-pad ▶ / 2', title: 'Dante', form: 'Form IV · Ataru', color: '#ff5a4a',
    lore: 'The aggressive form. Ataru draws on the Force to fuel acrobatics: leaps, flips and spinning strikes from every angle, overwhelming the foe before they can answer. Strong in the open, it leaves little room for defence.',
    soul: 'A grinning demon hunter who never stops moving and never takes anything seriously, least of all the fight. Hits harder, takes harder, and enjoys every second.',
    stats: ['Damage +38%', 'Air damage +25%', 'Speed +30%', 'Jump +10%', 'Damage taken +15%'],
    abilities: [['Rebellion combos', 'Y chains with their own pause branches'], ['Kalina Ann', 'X: a rocket that blows up where it hits; hold and release: High Explosive, one big charged rocket'],
      ['Swordmaster (Devil Sword Dante)', 'B (ground or air): summoned swords strike from behind Dante, like DSD; lock-on + back + B = Round Trip'],
      ['Spiral Swords', 'hold B: spinning Force swords for 10 s (blade droids as a soldier)'],
      ['Sword Lunge', 'lock-on + forward + B: six summoned swords fan out behind Dante and lunge into the target (a drone volley as a soldier)'],
      ['Dance Macabre', 'lock-on, back then forward + B'], ['Stinger · High Time · Helm Breaker', 'lock-on + direction + Y', 'Helm Breaker'],
      ['Drive · Over Drive', 'lock-on, back then forward + Y: wind up and cut a ground wave (keep Y held to ready it: bigger waves); Y again = Over Drive, two more', 'Over Drive, cuts and waves'],
      ['Force Charge', 'LT / E: the next move hits as a Force move']] },
  { key: 'D-pad ▶ ▶ / 2 2 (double tap)', title: 'Dante · King Cerberus', form: 'Form I · Shii-Cho', color: '#ffd166',
    lore: 'The first form, and the oldest. Shii-Cho was made for battlefields, not duels: wide, sweeping cuts that keep a ring of enemies at bay, and strikes meant to disarm rather than kill. Simple to learn, endless to master.',
    soul: 'Dante when the room is full: one long staff with a blade at each end, spinning so fast that nobody finds a way in. Why fight one when you can fight all of them?',
    stats: ['Damage −10%', 'Swings reach further and wider', 'Air damage +10%', 'Speed +10%', 'Cuts disarm troopers (3 s no fire)', 'Blocks blaster bolts by itself, lock-on or not'],
    abilities: [['Double blade', 'a double-bladed lightsaber (a quarterstaff as a soldier) with the staff moves of Dante\'s King Cerberus'],
      ['Combo A · Combo B', 'Y Y Y; Y Y (pause) Y Y Y Y: spinning cuts with a heavy finish'],
      ['Pole Spin', 'Y (pause) Y: plants the staff and swings round it; mash Y to stay up, then the finisher'],
      ['Whirlwind', 'lock-on, back then forward + Y: the staff spins all around you; mash Y to keep it going', 'the finisher'],
      ['Rush Vault', 'lock-on + forward + Y: charge in and vault through the enemy'],
      ['Revolver', 'in the air, Y Y: spin with the staff all the way down, then slam into the ground', 'the slam'],
      ['Disarm', 'a trooper cut by any Shii-Cho swing drops his aim and can\'t shoot for 3 s'],
      ['Auto-block', 'bolts are stopped from every side without lock-on: a saber sends them back; without one a small droid floats beside you and stops them'],
      ['Trickster', 'B (tap): dash in any direction; hold B = Spiral Swords (soldier: blade droids); air B = Sky Star (air dash, once per jump); lock-on + forward + B = Air Trick; lock-on, back then forward + B = Ground Trick (in the air: Air Trick). Shii-Cho is the Trickster form: no summoned swords'],
      ['Ebony & Ivory', 'X: twin blasters, one shot per press, as fast as you can press; hold and release: a charged volley of 2, 4 or 8 bolts']] },
  { key: 'D-pad ▲ / 3', title: 'Vergil · Yamato', form: 'Form II · Makashi', color: '#8fd0ff',
    lore: 'The duellist\'s form, made for blade against blade. Makashi is elegant and exact: economy of motion, perfect footwork, and a single precise cut where a wild swing would fail. A favourite of proud masters who walked close to the dark.',
    soul: 'A cold swordsman who craves power above all, drawing his blade only for the instant it cuts. Precise, patient, deadly.',
    stats: ['Damage +65%', 'Speed +10%', 'Focus: up to +20% damage and a spectral saber', 'Lightsaber guard stops bolts from every side with a quick spin'],
    abilities: [['Iaido', 'double-bladed saber that ignites only on the cut (as a soldier, a telescoping quarterstaff: a short hilt until the cut extends it); the opening hilt strikes stay dark'],
      ['Rapid Slash', 'lock-on + forward + Y: dash straight through the enemy, leaving a streak; keep Y held and, if the dash reaches the enemy, it becomes Rising Star: Vergil stops at it, launches it and rises after it'], ['Combo C', 'Y Y Y, pause, then keep pressing Y: a flurry of cuts for as long as Y keeps coming, then the finisher'], ['Summoned Swords', 'tap X: three spectral blades fly at the target (Force powers off: three-round rifle burst)'],
      ['Sword Shield', 'tap X = Summoned Swords; hold X: a turning ring of flat swords guards you for 5 s: stops bolts, blunts blows, cuts whoever comes close (soldier: drone shots and a spinning drone ring)'],
      ['Void Slash', 'lock-on, back then forward + Y: one huge cut that splits the space in front', true],
      ['Trick', 'B with the stick: dash; B alone = Trick Up; in the air, B = Trick Down (teleport to the ground); lock-on + B = Trick to the ground in front of the target'], ['Helm Splitter', 'in the air, lock-on + back + Y', true], ['Force Charge', 'LT / E']] },
  { key: 'D-pad ▲ ▲ / 3 3 (double tap)', title: 'V · Unseen Force', form: 'Form VI · Niman', color: '#9a7cff',
    lore: 'The moderate form, the diplomat\'s form. Niman balances every earlier form and leaves the mind free for the Force itself: its masters fought as much with telekinesis and lightning as with the blade, the saber only one tool among many.',
    soul: 'A poet who points with his cane and lets the Force do the cutting: spectral blades, lightning from an open hand, and he never stops walking while they land.',
    stats: ['Attacks cast on the move', 'Hold Y / X: charged', 'Guard always up on lock-on (all sides): a ring of sabers, a soldier\'s drones', 'Attacks stun instead of killing: the cane finishes'],
    abilities: [['Phantom Cuts', 'Y Y Y: spectral sabers appear at the target and cut it: cut, double cut, spinning cuts around it. paced like Shadow (a press during a move waits for it). Lock-on + forward + Y = Piercer (a spear of Force drives through the target); lock-on, back then forward + Y = Hedgehog (spikes burst all around it); lock-on + back + Y = rising cut; in the air, Y = air cut. What the cuts hit is held in stasis, pale blue, until the move\'s last cut (Stasis Field, only for the move)'],
      ['Phantom Blades', 'hold Y, release: a storm of spectral blades around the target, heavy last cut'],
      ['Force Lightning', 'X: three bolts from the hand; lock-on + forward + X = Griffon Strike, a lightning line through the target and everyone behind it; hold X, let go = Griffon Thunder: bolts strike down one after another along the ground from you to the target and past it, then a great bolt on the target. Three charge levels (the X ring): 1 = one line, 2 = two lines and it arcs on to 2 more enemies, 3 = three lines, it arcs on to 5 and the great bolt wears down the target\'s energy shield', 'level 3'],
      ['Final Attack', 'B: V appears before the nearest stunned enemy (else the one ahead; lock-on: the target). A stunned one gets DMC5\'s kill: he flips up and drives a backhanded blade down into it, the only way he ends a stunned enemy; anyone else a thrust. The blade: the lightsaber, or the vibroblade carried on the back (a soldier, a Jedi before her saber)'],
      ['Stalemate', 'V\'s attacks never kill: an enemy with no health left freezes, white with static, for 8 s (a boss 5 s). End it with the cane, or it wakes with a fifth of its health (a boss a tenth). Teammates leave it to you; another style kills it as always'],
      ['Royal Fork', 'lock-on + a circle of the stick + B (or lock-on + back + B): spectral sabers rain down on every stunned enemy, then one drops through each and ends them all (a soldier: a ring of drone fire rains on them)'],
      ['Soldier', 'without Force powers: droid fire and steel cuts; hold X: a charged shot, three levels']] },
  { key: 'D-pad ▼ / 4', title: 'Vergil · Force Edge', form: 'Form VII · Juyo', color: '#ff3a6a',
    lore: 'The most demanding form, often called the most vicious. Juyo channels raw emotion through strict discipline into unpredictable, relentless attacks. Few Jedi were permitted to learn it; it walks the edge of the dark side.',
    soul: 'A fallen son with his father\'s sword and nothing left to lose. Fury with discipline: two blades, no mercy.',
    stats: ['Damage +131%', 'Air damage +10%', 'Focus: up to +20% damage and a spectral saber', 'Damage taken +25%', 'Lightsaber guard stops bolts from every side with a quick spin'],
    abilities: [['Dual blades', 'red saber + short blue saber (vibrosword + short sword as a soldier); opening swings hit twice'],
      ['Force Push', 'B, from Dantooine on: a cone that blasts enemies off their feet'], ['Summoned Swords', 'tap X; hold X = Sword Shield (soldier: drone shots and a spinning drone ring)'], ['Trick', 'lock-on + B: to the ground in front of the target; in the air, B = Trick Down (teleport to the ground)'], ['Combo B', 'Y Y, pause, Y, then keep pressing Y: rapid forward thrusts, then a rising spin that lifts enemies, and its finisher'],
      ['Drive', 'lock-on, back then forward + Y: two quick swings with two waves, then the slow horizontal Over Drive cut: one wide wave, then a long recovery. Keep Y held through its wind-up to charge it', 'Over Drive'],
      ['Stinger / Million Stab', 'lock-on + forward + Y: Stinger. Keep Y held: Million Stab, a flurry of thrusts while it stays held, then the final stab'],
      ['Helm Breaker', 'in the air, lock-on + back + Y', true], ['Force Charge', 'LT / E']] },
  { key: 'D-pad ▼ ▼ / 4 4 (double tap)', title: 'Dante · Balrog', form: 'Echani', color: '#ff9a5a',
    lore: 'The unarmed art of the Echani, who hold that you only know someone once you have fought them. Fists, feet and balance against blade and blaster, for those who would fight with nothing in their hands.',
    soul: 'Dante with the sword left at home: bare hands, one fight in two styles, switching between boxing and capoeira mid-combo, and he burns hotter the longer he keeps hitting.',
    stats: ['Damage +10%', 'Two modes: Punch and Kick', 'Flare-up: x2 damage for 30 s'],
    abilities: [['Punch', 'Y Y Y Y jabs (Y Y, pause, Y = body blows); lock-on + forward + Y = hook, Y again = second strike; back then forward + Y = Corkscrew Blow; air Y = punch combo'],
      ['Kick', 'Y Y Y = Combo A; Y Y, pause, Y Y Y Y Y = Combo B (seven kicks); lock-on + forward + Y = Updraft; back then forward + Y = Whirlwind Kick; air Y = Friction (homing dive kick); hold Y = Heat Up', 'Heat Up'],
      ['Swordmaster (B)', 'Punch: B = Middle Break (one punch, then unseen blows keep landing on the target while you keep attacking), air B = Cruiser Dive, lock-on + forward + B = Minimum Dragon (B again: Rising Dragon, again: Divine Dragon), lock-on + back + B = Real Impact (flared only). Kick: B = Break Spiral (B again: more spins), air B = Firestorm, lock-on + back + B = Flint Wheel, lock-on + forward + B = Pyromania (flared only)', 'Real Impact'],
      ['Switch', 'lock-on + back + Y: change mode with the Switch move, on the ground or in the air'],
      ['Flare-up', 'Punch: every 10 hits (the ring at the bottom left fills up). Kick: Heat Up (hold Y), flared by the end of the dance (cancellable from there). 30 s: the fists burn (red as a soldier, blue as a Jedi) and every hit does x2 damage; the ring runs down']] },
];

// Loadout page preview: Revan turning slowly in the chosen soldier (vibroblade) or Jedi (robe +
// lightsaber in the chosen colour) outfit, KOTOR models in their rest pose.
function loadoutPreview(host) {
  const W = 340, H = 480;
  const box = document.createElement('div');
  box.id = 'loPreview';
  box.style.display = 'none';
  host.appendChild(box);
  const label = document.createElement('div');
  label.className = 'lbl';
  box.appendChild(label);
  let renderer = null, scene, camera, turn, K = null, mode = 'jedi', live = false;
  async function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(W, H);
    box.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(28, W / H, 0.1, 50);
    camera.position.set(0, 1.05, 4.6);
    camera.lookAt(0, 0.95, 0);
    scene.add(new THREE.HemisphereLight(0xdde6ff, 0x302820, 1.6));
    const sun = new THREE.DirectionalLight(0xfff2e0, 2.2); sun.position.set(2, 4, 3); scene.add(sun);
    turn = new THREE.Group(); scene.add(turn);
    label.textContent = 'Loading…';
    K = await fetchModels([...Object.keys(OUTFITS), PLAYER_HEAD, 'w_lghtsbr_001', 'w_vbroswrd_001']);
    await loadHooked();
    build();
    (function loop() { if (!live) return; turn.rotation.y += 0.012; renderer.render(scene, camera); requestAnimationFrame(loop); })();
  }
  function build() {
    if (!K) return;
    turn.clear();
    const key = mode === 'jedi' ? JEDI_OUTFIT_KEY : SOLDIER_OUTFIT_KEY, def = mode === 'jedi' ? 'pmbim' : 'pmbbm';
    const outfit = OUTFITS[localStorage.getItem(key)] ? localStorage.getItem(key) : def;
    const color = localStorage.getItem(SABER_KEY) || 'blue';
    const model = new KModel(K[outfit], NO_HEAD.has(outfit) ? null : K[PLAYER_HEAD]);
    turn.add(model.root);
    const wkey = localStorage.getItem(mode === 'jedi' ? JEDI_WEAPON_KEY : SOLDIER_WEAPON_KEY);
    const wid = WEAPONS[wkey] ? wkey : mode === 'jedi' ? 'saber' : 'vibro';
    const saber = !!WEAPONS[wid].saber;
    const wm = saber ? K.w_lghtsbr_001 : K.w_vbroswrd_001;
    const prop = makeProp(wm);
    prop.quaternion.copy(model.root.quaternion).invert();
    if (saber) addSaberBlade(prop, wm, color);
    model.node('rhand')?.add(prop);
    label.textContent = (mode === 'jedi' ? 'Jedi: ' : 'Soldier: ') + OUTFITS[outfit] + (saber ? ' · ' + color + ' lightsaber' : ' · vibroblade');
  }
  return {
    show(on) {
      box.style.display = on ? 'block' : 'none';
      live = on;
      if (on && !renderer) init();
      else if (on) { build(); (function loop() { if (!live) return; turn.rotation.y += 0.012; renderer.render(scene, camera); requestAnimationFrame(loop); })(); }
    },
    set(m) { mode = m || mode; build(); },
  };
}

// Start menu figures: beside each game's main menu two of its people take turns (KOTOR 1: Darth Revan,
// then Darth Malak; KOTOR 2: Darth Traya, then the Exile), in their own ready stance or idle clip, lightsaber
// lit where they carry one; the coloured smoke at their feet is CSS (#menuFig .smoke).
const MENU_FIGS = {
  // n_darthrevan: the masked Revan of the visions (n_darthrevanm / f are the unmasking scene's: an open hood, the mask a separate effect)
  k1: [{ body: 'n_darthrevan', anim: 'anim_female', saber: 'red' }, { body: 'n_darthmalak', anim: 'anim_malak', saber: 'red' }],
  k2: [{ body: 'k2/p_kreiaevilbb', anim: 'anim_female' },
    { body: 'k2/pfbnm', head: 'k2/pfhc07', tex: 'k2/pfbn01', anim: 'anim_female', saber: () => localStorage.getItem(SABER_KEY) || 'blue' }],
};
const MENU_FIG_RIM = { k1: 0x2f8fff, k2: 0x3fdc7a };
function menuFigure(host) {
  const box = document.createElement('div');
  box.id = 'menuFig';
  box.innerHTML = '<div class="smoke"><i></i><i></i><i></i><i></i></div>';
  host.appendChild(box);
  let renderer = null, scene, camera, rim, holder, cur = null, anim = null, last = 0, turn = 0, timer = 0;
  const made = new Map(), pick = {};
  function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    box.prepend(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x181410, 1.1));
    const key = new THREE.DirectionalLight(0xfff0dc, 1.9); key.position.set(-2.5, 3.5, 3); scene.add(key);
    rim = new THREE.DirectionalLight(0xffffff, 3.2); rim.position.set(2.5, 0.4, -2.5); scene.add(rim);
    holder = new THREE.Group(); holder.rotation.y = -0.25; scene.add(holder);
    (function loop(t) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      if (!box.offsetWidth || !anim) return; // hidden page, or still loading
      const w = box.clientWidth, h = box.clientHeight;
      if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      anim.update(dt);
      renderer.render(scene, camera);
    })(0);
  }
  async function make(f) {
    if (made.has(f)) return made.get(f);
    let m = null;
    try {
      const K = await fetchModels([f.body, f.anim, ...(f.head ? [f.head] : []), ...(f.saber ? ['w_lghtsbr_001'] : [])]);
      const model = new KModel(K[f.body], f.head ? K[f.head] : undefined);
      if (f.tex) model.retexture(f.tex);
      const a = new KAnimator(model, K[f.anim]);
      // frame them head to feet whatever their height (measured standing, before the saber is lit)
      a.play('pause1', { blend: 0 }); a.update(0);
      const bb = new THREE.Box3().setFromObject(model.root);
      if (f.saber) {
        const prop = makeProp(K.w_lghtsbr_001);
        prop.quaternion.copy(model.root.quaternion).invert();
        addSaberBlade(prop, K.w_lghtsbr_001, typeof f.saber === 'function' ? f.saber() : f.saber);
        model.node('rhand')?.add(prop);
        if (a.has('g2r1')) a.play('g2r1', { blend: 0 }); // the lightsaber ready stance
      }
      a.update(0);
      m = { model, a, h: Math.max(1.6, bb.max.y - bb.min.y) };
    } catch { /* not built: the menu goes without this one */ }
    made.set(f, m);
    return m;
  }
  async function show(game, i) {
    const list = MENU_FIGS[game], f = list[i % list.length];
    clearTimeout(timer);
    box.classList.remove('ready');
    const [m] = await Promise.all([make(f), new Promise((r) => setTimeout(r, anim ? 800 : 0))]); // the one before fades out first
    if (cur !== game || turn !== i) return;
    holder.clear(); anim = null;
    if (m) {
      holder.add(m.model.root);
      rim.color.setHex(MENU_FIG_RIM[game]);
      camera.position.set(0, m.h * 0.62, m.h * 3.3); // room above the head for a raised lightsaber
      camera.lookAt(0, m.h * 0.62, 0);
      anim = m.a;
      setTimeout(() => { if (cur === game && turn === i) box.classList.add('ready'); }, 250); // textures arrive a moment after the mesh
    }
    if (!m && list.length > 1) timer = setTimeout(() => { if (cur === game) show(game, ++turn); }, 1000); // not built: the other one
  }
  return {
    set(game) {
      if (game === cur) return;
      cur = game; turn = pick[game] ??= Math.floor(Math.random() * MENU_FIGS[game].length); // one per page load, at random (user: no cycling)
      if (!renderer) init();
      show(game, turn);
    },
  };
}
// What each planet (or ship) of the campaign list is, shown under its name on the level pages (user)
const PLANET_LORE = {
  k1: {
    'Endar Spire Escape': 'A Republic warship ambushed above Taris. It is going down, and Bastila is still aboard.',
    Taris: 'A city-world under Sith blockade: towers for the rich, swoop gangs below them, outcasts and rakghouls in the dark at the bottom.',
    Dantooine: 'Quiet grasslands and a hidden Jedi Enclave, where a soldier learns the Force has plans for them.',
    Manaan: 'An ocean world with one floating city, the only source of healing kolto. The Selkath keep it neutral, and the law is harsh.',
    Tatooine: 'Twin suns over endless dunes. Czerka mines it, the Sand People raid it, and a krayt dragon sleeps on something old.',
    Kashyyyk: 'The Wookiee homeworld: villages high in the wroshyr trees, slavers at the landing pad, the Shadowlands far below.',
    Korriban: 'The Sith homeworld. A cruel academy beside the Valley of the Dark Lords, whose tombs still test those who enter.',
    Leviathan: 'Admiral Saul Karath\'s flagship, the fist of Malak\'s fleet. Captured in open space, with the truth waiting on the bridge.',
    Lehon: 'The Unknown World of the Rakata, missing from every chart. Wrecked ships on its beaches, an ancient temple above them.',
    'Star Forge': 'A factory older than the Republic, fed by a star and by the dark side. Malak waits at its heart.',
  },
  k2: {
    Peragus: 'A fuel-mining station in an asteroid field. The miners are gone, the droids are not, and one cell is still locked.',
    Harbinger: 'A Republic cruiser docked silent at Peragus. Its crew is dead, and something aboard has not stopped walking.',
    'Citadel Station': 'The station in orbit over Telos, home of the effort to restore a bombed world. Czerka and the Exchange both want their share.',
    Telos: 'The surface the Sith burned: restoration zones, mercenaries, an old military base, and a secret under the polar ice.',
    'Nar Shaddaa': 'The Smugglers\' Moon. Refugees packed onto the docks, the Exchange above them, and every bounty hunter looking for a Jedi.',
    Dxun: 'Onderon\'s jungle moon: beasts, old battlefields of the Mandalorian Wars, and Mandalore\'s camp.',
    Onderon: 'The walled city of Iziz, a queen and a general at each other\'s throats, and the Sith behind one of them.',
    Dantooine: 'Years after Malak\'s bombardment: a ruined Enclave picked over by salvagers, and settlers who blame the Jedi.',
    Korriban: 'The academy stands empty and the valley is silent. What is left here waits in a cave, and in the mind.',
    'The Last Council': 'The last Jedi Masters gather in the rebuilt Enclave on Dantooine, to judge the Exile.',
    'The Ravager': 'Darth Nihilus\'s dead flagship over Telos, held together by his hunger alone.',
    'Malachor V': 'The graveyard world where the Mandalorian Wars ended. The Trayus Academy waits at its core.',
  },
};
// the level's picture: the game's own loading screen of its first area (tools/load_screens.ps1)
const levelPic = (map) => (map && map.startsWith('k2/') ? `assets/kotor/k2/load/${map.slice(3)}.png` : `assets/kotor/load/${map || 'default'}.png`);

// ---------- start menu: stage select or free play (shown when the URL picks neither) ----------
// KOTOR 1 or KOTOR 2 first (the last one played is preselected), then that game's own menu
const GAME_KEY = 'kotordmc.game.v1';
// each game's own main menu music, as its executable names it
const MENU_MUSIC = { k1: 'mus_theme_rep.mp3' /* the Republic theme (user) */, k2: 'k2/mus_sion.mp3' };
// plays the theme of the game the menu is on. Browsers allow sound only after a click, a key or a
// pad button, so a blocked start is tried again then (kick)
function menuMusic() {
  const a = new Audio();
  a.loop = true;
  a.volume = +(localStorage.getItem('kotordmc.musicVol') ?? 0.45);
  let cur = null;
  const kick = () => { if (cur && a.paused) a.play().catch(() => {}); };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, kick);
  return { a, kick, set(game) { if (game === cur) return; cur = game; a.src = 'assets/audio/bgm/' + MENU_MUSIC[game]; kick(); } };
}
function startMenu() {
  const m = $('menu');
  $('loading').style.display = 'none';
  m.style.display = 'flex';
  const pick = $('menuGame'), main = $('menuMain'), list = $('menuStages');
  const btn = (label, on, parent, sub = '') => {
    const b = document.createElement('button');
    b.innerHTML = label + (sub ? `<small>${sub}</small>` : '');
    b.onclick = on;
    parent.appendChild(b);
    return b;
  };
  const camp = $('menuCampaign');
  // a cycling choice: A / click = next, gamepad left / right = previous / next
  const cycBtn = (parent, label, get, cycle) => {
    const b = btn('', null, parent);
    const show = () => { b.innerHTML = `${label}: <b>${get()}</b><small>A / click: next · ◀ ▶ to cycle</small>`; };
    b.cycle = (d) => { cycle(d); show(); };
    b.onclick = () => b.cycle(1);
    b.show = show;
    show();
    return b;
  };
  // Nero's vambraces (user: choose what to equip): the one he starts with, and which are carried
  const vambraceBtns = (parent) => [
    cycBtn(parent, 'Nero\'s vambrace', () => GADGET_NAMES[defaultGadget()], (d) => {
      const on = equippedGadgets();
      localStorage.setItem(GADGET_KEY, on[(on.indexOf(defaultGadget()) + d + on.length) % on.length]);
    }),
    ...GADGETS.map((id) => cycBtn(parent, 'Carry ' + GADGET_NAMES[id], () => (equippedGadgets().includes(id) ? 'Yes' : 'No'), () => toggleGadget(id))),
  ];
  const music = menuMusic();
  const subs = [];
  // each game's own colours and corners (css: body.k1 blue, body.k2 green), with its menu music
  const theme = (game) => { document.body.classList.remove('k1', 'k2'); document.body.classList.add(game); music.set(game); };
  const fig = menuFigure(m);
  // level lists: the focused entry's picture, name and story on the right
  const detail = document.createElement('div');
  detail.id = 'lvDetail';
  detail.innerHTML = '<div class="pic"></div><h2></h2><div class="where"></div><p class="lore"></p><p class="text"></p><div class="meta"></div>';
  m.appendChild(detail);
  let shown = null;
  const showInfo = (info) => {
    if (!info || info === shown) return;
    shown = info;
    const pic = detail.querySelector('.pic'), url = levelPic(info.map);
    detail.querySelector('h2').innerHTML = info.title + (info.best ? `<span class="best">${info.best}</span>` : '');
    detail.querySelector('.where').textContent = info.where || '';
    detail.querySelector('.lore').textContent = info.lore || '';
    detail.querySelector('.text').textContent = info.text || '';
    detail.querySelector('.meta').textContent = info.meta || '';
    pic.classList.add('wait');
    const im = new Image(); // not in the page: a missing picture stays quiet and the default screen shows
    const put = (u) => { if (shown === info) { pic.style.backgroundImage = `url("${u}")`; pic.classList.remove('wait'); } };
    im.onload = () => put(url);
    im.onerror = () => put(levelPic(info.map?.startsWith('k2/') ? 'k2/default' : 'default'));
    im.src = url;
  };
  const withInfo = (b, info) => { b.info = info; for (const ev of ['focus', 'mouseenter']) b.addEventListener(ev, () => showInfo(info)); return b; };
  for (const p of [camp, list]) p.dataset.detail = '1';
  // one game's main menu + campaign list, rebuilt when KOTOR 1 / KOTOR 2 is picked
  const openGame = (game) => {
    localStorage.setItem(GAME_KEY, game);
    theme(game);
    fig.set(game);
    main.replaceChildren(); camp.replaceChildren();
    for (const x of subs.splice(0)) x.remove();
    // Continue: the last checkpoint of the campaign story (written by campaign.js)
    const sv = loadSave(game);
    if (sv && CAMPAIGNS[sv.campaign] && !CAMPAIGNS[sv.campaign].planned) {
      const b = btn('Continue', () => { location.search = `?campaign=${sv.campaign}&part=${sv.part}&resume=1`; }, main,
        `${sv.name}: ${(sv.title || '').replace(/^.*?: /, '')}${sv.obj ? ' · ' + sv.obj : ''}`);
      b.classList.add('continue');
    }
    btn('Campaign', () => { main.style.display = 'none'; camp.style.display = 'flex'; focus(camp); }, main, 'play through KOTOR areas start to end: objectives, checkpoints, mission rank');
    // Bloody Palace (palace.js): 100 floors and a last one, the loadout picked here with everything unlocked (user)
    const pal = document.createElement('div');
    pal.className = 'col';
    pal.dataset.detail = '1';
    pal.style.display = 'none';
    camp.after(pal);
    subs.push(pal);
    const ri = runInfo(game), saved = loadRun(game);
    const palInfo = (text) => ({ map: firstArea(game), title: 'Bloody Palace', where: `${LAST_FLOOR} floors · a boss every 10, then a rest area`, text,
      meta: [ri.best, 'always alone · death costs nothing but time'].filter(Boolean).join(' · ') });
    if (saved) withInfo(btn('Continue', () => { const r = loadRun(game); location.search = palaceUrl(game, r.floor, r.rest); }, pal, ri.run), palInfo('Go on from where the run was saved: every floor saves as it starts.'));
    const nb = btn(saved ? 'New run' : 'Start', () => {
      if (saved && !nb.armed) { nb.armed = true; nb.firstChild.textContent = 'New run? Press again'; return; }
      clearRun(game);
      location.search = palaceUrl(game, 1);
    }, pal, saved ? 'from floor 1: the saved run is replaced' : 'from floor 1');
    withInfo(nb, palInfo(game === 'k2' ? 'From Peragus to Malachor V and the Jedi Council chamber on Coruscant, ten floors a planet, then the last fight.'
      : 'From Taris to the Star Forge, ten floors a planet, then the last fight.'));
    // the loadout: ◀ ▶ or A cycles; the same choices come back in every rest area
    const loInfo = palInfo('Your loadout for the run: every outfit and style is open from the first floor. You can change it in every rest area.');
    const palCycler = (label, get, cycle) => withInfo(cycBtn(pal, label, get, cycle), loInfo);
    for (const [key, label] of loadoutChoices(game)) palCycler(label, () => loadoutValue(game, key), (d) => cycleLoadout(game, key, d));
    const colors = Object.keys(SABER_COLORS);
    palCycler('Lightsaber colour', () => localStorage.getItem(SABER_KEY) || 'blue',
      (d) => localStorage.setItem(SABER_KEY, colors[(colors.indexOf(localStorage.getItem(SABER_KEY) || 'blue') + d + colors.length) % colors.length]));
    // (a carried vambrace put away changes the first one's line too: all of them are redrawn)
    const vb = vambraceBtns(pal);
    for (const b of vb) { withInfo(b, loInfo); const c = b.cycle; b.cycle = (d) => { c(d); for (const o of vb) if (o !== b) o.show(); }; b.onclick = () => b.cycle(1); }
    // stage select (user: "to check maps"): a run started from the first floor of any ten, or the last floor. Each
    // entry lists its areas floor by floor (named as the campaign names them) and its boss
    const sel = document.createElement('div');
    sel.className = 'col';
    sel.dataset.detail = '1';
    sel.style.display = 'none';
    pal.after(sel);
    subs.push(sel);
    const areaTitle = {};
    for (const c of Object.values(CAMPAIGNS)) for (const pt of c.parts || []) if (pt.map && !areaTitle[pt.map]) areaTitle[pt.map] = (pt.title || '').replace(/^.*?: /, '');
    const areaName = (m) => areaTitle[m] || MAPS[m]?.name || m;
    const bossName = (id) => FIGHTERS[id]?.name || id;
    palaceStages(game).forEach((st, i) => {
      const range = st.from === st.to ? `Floor ${st.from}` : `Floors ${st.from}-${st.to}`;
      const parts = st.areas.map((a) => `${a.from === a.to ? a.from : a.from + '-' + a.to} ${areaName(a.map)}`).concat(`${st.to} ${bossName(st.boss)}`);
      const b = btn(`${i + 1}. ${range}: ${st.planet}`, () => {
        // a saved run moves to the floor picked: a second press confirms it
        if (loadRun(game) && !b.armed) { b.armed = true; b.firstChild.textContent = `${i + 1}. ${range}: replace the saved run? Press again`; return; }
        clearRun(game);
        location.search = palaceUrl(game, st.from);
      }, sel, parts.join(' · '));
      withInfo(b, { map: st.areas[0]?.map || st.bossMap, title: `${range}: ${st.planet}`, where: 'Bloody Palace · stage select', text: parts.join(' · '),
        meta: saved ? 'starts a run here: the saved run is replaced' : 'starts a run here' });
    });
    btn('Back', () => { sel.style.display = 'none'; pal.style.display = 'flex'; focus(pal); }, sel);
    btn('Stage select', () => { pal.style.display = 'none'; sel.style.display = 'flex'; focus(sel); }, pal, 'start from any ten floors, to see the areas');
    btn('Back', () => { pal.style.display = 'none'; main.style.display = 'flex'; focus(main); }, pal);
    btn('Bloody Palace', () => { main.style.display = 'none'; pal.style.display = 'flex'; focus(pal); }, main,
      (ri.run ? 'saved at ' + ri.run : `${LAST_FLOOR} floors of fights, a rest area every 10`) + (ri.best ? ' · ' + ri.best : ''));
    if (game === 'k1') btn('Arena stages', () => { main.style.display = 'none'; list.style.display = 'flex'; focus(list); }, main, 'KOTOR story fights in waves, with preset loadouts');
    // Campaigns are grouped by planet (the name before ':'). A planet with one campaign is a
    // single entry; a planet with several (Taris, Manaan) opens a sub-list of its parts.
    const campBtn = (id, c, label, parent, lore = '') => {
      const best = JSON.parse(localStorage.getItem(BEST_KEY + id) || 'null');
      const kit = c.force ? (c.saber ? 'lightsaber' : 'vibroblade') + ' · Force powers' : (c.sword === 'w_shortswrd_001' ? 'short sword' : 'vibroblade') + ' + blaster · no powers';
      const b = btn(`${label}${best ? ` <span class="best">${best.rank}</span>` : ''}`, c.planned ? () => {} : () => { location.search = '?campaign=' + id; },
        parent, (c.planned ? 'coming later · ' : '') + c.blurb + ' · ' + kit);
      if (c.planned) b.classList.add('planned');
      const np = c.parts?.length || 0;
      withInfo(b, { map: c.parts?.[0]?.map, title: c.name.replace(/^.*?:\s*/, ''), where: c.name.includes(':') ? c.name.split(':')[0].trim() : '',
        lore, text: c.blurb + '.', best: best?.rank, meta: (c.planned ? 'Coming later · ' : '') + kit + (np > 1 ? ` · ${np} areas` : '') });
    };
    const planets = [];
    for (const [id, c] of Object.entries(CAMPAIGNS)) {
      if (gameOf(id) !== game) continue;
      // grouped by planet; a chapter marked alone (KOTOR 2's last battles) keeps its own entry in story order
      const p = c.alone ? c.name : c.name.includes(':') ? c.name.split(':')[0].trim() : c.name;
      let g = planets.find((x) => x.name === p);
      if (!g) planets.push(g = { name: p, parts: [] });
      g.parts.push([id, c]);
    }
    planets.forEach((g, i) => {
      const lore = PLANET_LORE[game]?.[g.name] || PLANET_LORE[game]?.[g.name.split(':')[0].trim()] || ''; // (an alone chapter: its planet's)
      if (g.parts.length === 1) { const [id, c] = g.parts[0]; campBtn(id, c, `${i + 1}. ${c.name}`, camp, lore); return; }
      const sub = document.createElement('div');
      sub.className = 'col';
      sub.dataset.detail = '1';
      sub.style.display = 'none';
      camp.after(sub);
      subs.push(sub);
      g.parts.forEach(([id, c], j) => campBtn(id, c, `Part ${j + 1}: ${c.name.replace(/^.*?:\s*/, '')}`, sub));
      btn('Back', () => { sub.style.display = 'none'; camp.style.display = 'flex'; focus(camp); }, sub);
      const open = g.parts.filter(([, c]) => !c.planned).length;
      const gb = btn(`${i + 1}. ${g.name} ▸`, () => { camp.style.display = 'none'; sub.style.display = 'flex'; focus(sub); }, camp,
        `${g.parts.length} parts${open < g.parts.length ? ` (${open} playable)` : ''}: ` + g.parts.map(([, c]) => c.name.replace(/^.*?:\s*/, '')).join(' · '));
      withInfo(gb, { map: g.parts[0][1].parts?.[0]?.map, title: g.name, where: `${g.parts.length} parts${open < g.parts.length ? ` · ${open} playable` : ''}`,
        lore, text: g.parts.map(([, c], j) => `${j + 1}. ` + c.name.replace(/^.*?:\s*/, '')).join(' · '), meta: 'A / click: choose a part' });
    });
    btn('Back', () => { camp.style.display = 'none'; main.style.display = 'flex'; focus(main); }, camp);
    btn('Styles', () => {
      const pad = [...(navigator.getGamepads?.() || [])].some((p) => p);
      book.show({ ids: Object.keys(STYLES), pad, layout: localStorage.getItem(LAYOUT_KEY) === 'B' ? 'B' : 'A', force: true, extra: styleNumbers,
        onClose: () => { main.querySelectorAll('button')[idx]?.focus(); } });
    }, main, 'every style and its moves, page by page');
    btn('Loadout', () => { main.style.display = 'none'; lo.style.display = 'flex'; focus(lo); preview.show(true); }, main, 'campaign by story or everything unlocked, tutorials, lightsaber colour; outfits and weapons for arena stages and Unlock all');
    btn('Free play', () => { location.search = '?map=' + (game === 'k2' ? 'k2/101per' : localStorage.getItem('kotordmc.lastMap') || 'm14aa'); }, main, 'any map, any outfit and weapon, endless waves');
    btn('Back', () => { main.style.display = 'none'; pick.style.display = 'flex'; focus(pick); }, main, 'choose KOTOR 1 or KOTOR 2');
    pick.style.display = 'none'; main.style.display = 'flex'; focus(main);
  };
  Object.entries(STAGES).forEach(([id, s], i) => {
    const kit = s.force ? 'lightsaber · Force powers' : 'vibroblade + blaster · no powers';
    const b = btn(`${i + 1}. ${s.name}`, () => { location.search = '?stage=' + id; }, list, kit + (s.boss ? ' · boss: ' + FIGHTERS[s.boss].name : ''));
    withInfo(b, { map: s.map, title: s.name.replace(/^.*?:\s*/, ''), where: s.name.includes(':') ? s.name.split(':')[0].trim() : 'Arena stage',
      text: 'A story fight in waves, with its own loadout.' + (s.boss ? ' Boss: ' + FIGHTERS[s.boss].name + '.' : ''), meta: kit });
  });
  btn('Back', () => { list.style.display = 'none'; main.style.display = 'flex'; focus(main); }, list);
  // the styles: the style book (loadout.js), opened by the Styles button above
  const book = new StyleBook();
  // loadout: cycling buttons (click / A = next, gamepad left / right = previous / next)
  const lo = $('menuLoadout');
  const preview = loadoutPreview(m);
  const cycler = (label, opts, key, def, mode) => {
    const ids = Object.keys(opts);
    const b = btn('', null, lo);
    const show = () => { const v = ids.includes(localStorage.getItem(key)) ? localStorage.getItem(key) : def; b.innerHTML = label + ': <b>' + opts[v] + '</b><small>A / click: next · ◀ ▶ to cycle</small>'; return v; };
    b.cycle = (d) => { const i = ids.indexOf(show()); localStorage.setItem(key, ids[(i + d + ids.length) % ids.length]); show(); preview.set(mode); };
    b.addEventListener('focus', () => preview.set(mode));
    b.onclick = () => b.cycle(1);
    show();
  };
  cycler('Campaign', LOADOUT_OPTS, LOADOUT_KEY, 'story');
  cycler('Always show tutorials', { 0: 'Off', 1: 'On' }, TUTOR_ALWAYS_KEY, '1');
  cycler('Soldier outfit (Endar Spire, Taris)', OUTFITS, SOLDIER_OUTFIT_KEY, 'pmbbm', 'soldier');
  cycler('Jedi outfit (Dantooine on)', OUTFITS, JEDI_OUTFIT_KEY, 'pmbim', 'jedi');
  cycler('Soldier weapon', Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, w.name])), SOLDIER_WEAPON_KEY, 'vibro', 'soldier');
  cycler('Jedi weapon', Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, w.name])), JEDI_WEAPON_KEY, 'saber', 'jedi');
  cycler('Lightsaber colour', Object.fromEntries(Object.keys(SABER_COLORS).map((c) => [c, c])), SABER_KEY, 'blue', 'jedi');
  { const vb = vambraceBtns(lo); for (const b of vb) { const c = b.cycle; b.cycle = (d) => { c(d); for (const o of vb) if (o !== b) o.show(); }; b.onclick = () => b.cycle(1); } }
  cycler('Force Edge saber, right hand', Object.fromEntries(Object.keys(SABER_COLORS).map((c) => [c, c])), FE_RIGHT_KEY, 'purple', 'jedi');
  cycler('Force Edge saber, left hand', Object.fromEntries(Object.keys(SABER_COLORS).map((c) => [c, c])), FE_LEFT_KEY, 'blue', 'jedi');
  btn('Back', () => { lo.style.display = 'none'; main.style.display = 'flex'; focus(main); preview.show(false); }, lo);
  // gamepad: d-pad / stick up-down to move, A to choose, B back
  let idx = 0, cur = pick, prev = {};
  function focus(p) {
    cur = p; idx = 0;
    m.classList.toggle('withDetail', !!p.dataset.detail);
    m.classList.toggle('withFig', p === main);
    const first = p.querySelectorAll('button')[0];
    first.focus();
    showInfo(first.info);
  }
  const lastK2 = localStorage.getItem(GAME_KEY) === 'k2';
  const b1 = btn('KOTOR 1', () => openGame('k1'), pick, 'Knights of the Old Republic: from the Endar Spire to the Star Forge');
  for (const ev of ['focus', 'mouseenter']) b1.addEventListener(ev, () => theme('k1'));
  const b2 = btn('KOTOR 2', () => {}, pick, 'checking…');
  focus(pick);
  theme('k1');
  hasK2().then((ok) => {
    const small = b2.querySelector('small');
    if (!ok) { b2.classList.add('planned'); small.textContent = 'needs your own KOTOR 2: pick its folder in the launcher and build the game files'; return; }
    small.textContent = 'The Sith Lords';
    b2.onclick = () => openGame('k2');
    for (const ev of ['focus', 'mouseenter']) b2.addEventListener(ev, () => theme('k2'));
    if (lastK2 && cur === pick) { idx = 1; b2.focus(); theme('k2'); }
  });
  (function poll() {
    if (m.style.display === 'none') return;
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p);
    if (pad && book.open) { prev = { up: true, down: true, a: true, back: true, left: true, right: true }; } // the book reads the pad meanwhile
    else if (pad) {
      const b = (i) => !!pad.buttons[i]?.pressed;
      const st = { up: b(12) || pad.axes[1] < -0.6, down: b(13) || pad.axes[1] > 0.6, a: b(0), back: b(1),
        left: b(14) || pad.axes[0] < -0.6, right: b(15) || pad.axes[0] > 0.6 };
      const btns = [...cur.querySelectorAll('button')];
      if (st.down && !prev.down) idx = (idx + 1) % btns.length;
      if (st.up && !prev.up) idx = (idx - 1 + btns.length) % btns.length;
      if ((st.down && !prev.down) || (st.up && !prev.up)) btns[idx].focus();
      if ((st.a && !prev.a) || (st.down && !prev.down) || (st.up && !prev.up)) music.kick();
      if (st.a && !prev.a) btns[idx].click();
      if (st.back && !prev.back && cur !== pick) btns[btns.length - 1].click();
      if (btns[idx].cycle && st.left && !prev.left) btns[idx].cycle(-1);
      if (btns[idx].cycle && st.right && !prev.right) btns[idx].cycle(1);
      prev = st;
    }
    requestAnimationFrame(poll);
  })();
}

const _q = new URLSearchParams(location.search);
// in a game: its Options and results screens take that game's menu colours (css: body.k1 / body.k2)
const _k2 = _q.has('campaign') ? gameOf(_q.get('campaign')) === 'k2' : _q.get('palace') === 'k2' || (_q.get('map') || '').startsWith('k2/');
if (['stage', 'campaign', 'palace', 'map', 'arena', 'test'].some((k) => _q.has(k))) { document.body.classList.add(_k2 ? 'k2' : 'k1'); (window.game = new Game()).init(); } // window.game: for the console and tests
else startMenu();
