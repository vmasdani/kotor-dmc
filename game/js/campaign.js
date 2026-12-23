// Campaign stages (?campaign=<id>[&part=<n>]): play a stretch of a KOTOR module from its start to
// its end point, objective by objective, instead of wave survival.
//
// A campaign has parts (one KOTOR module each; the next part loads with a page reload, run stats
// carry over in sessionStorage). A part has:
//   doors:  { key: [kotorX, kotorY, bearing] } from the module's .git Door List
//   locked: door keys shut for good (red force field). Only the doors KOTOR itself locks (the module's
//           door 'locked' flag; user: too many locked doors), plus story gates a later step opens
//   steps:  run in order. Every door named in a step's `opens` is shut until that step is done.
// Step fields (KOTOR coordinates):
//   type  'interact' (stand in the yellow ring), 'reach', 'clear' (kill what it spawns),
//         'boss' (one Fighter), 'exit' (reach, then the next part or the results)
//   obj   objective text          at / r   goal spot + radius (interact / reach / exit / boss spawn)
//   trigger [x, y, r]            clear: fight when the player walks in (default: at once). Its `spawn`
//                                 enemies stand at their spots before that, at ease (dormant: no AI, not
//                                 targets) and turn on the player there (user: there before the objective)
//                                 (a later fight's enemies wait for their own step if an earlier route passes
//                                 them, _passes; coming near a waiting enemy starts the fight too, _closeBy)
//   drops  force field doors (their tags) that go down for good when the step is done; a part's `dropped`:
//          down from its start, `fieldsBy`: the teammate who opens them on the way (life.js)
//   spawn [[kind, x, y], ...]     clear: ENEMY_KINDS ids at KOTOR spots (the module's own spawns)
//   say / then                    dialogue before the step starts / after it ends: [speaker, text] lines, or
//                                 KOTOR conversation nodes { d: dlg, who: speaker, e: [entry numbers] } whose
//                                 words and voice-over setup builds from your install (tools/kotor_dlg.py).
//                                 `own` instead of `who`: only names the lines without a speaker tag
//   opens [door keys]             gates opened when it is done
//   freeze [fighterIds]           clear / boss: these teammates are held in a Force stasis for the fight, from the end
//                                 of its `say` until the step is done (Malak on the Leviathan freezes Carth and Bastila)
//   yieldAt  fraction             clear / boss: its enemies can't be killed; once all are down to this share of their
//                                 health they get away and the step is done (the Twin Suns, met again on Goto's yacht)
//   join [[fighterId, x, y]]      teammates who join when the step starts; leave: [fighterId] after it
//   from [[kind, npc], ...]       clear: these ambient NPCs (resref / tag) turn into enemies where they stand
//   fromNpc  npc                  boss: the boss is this NPC, where it stands (its spot replaces `at`)
//   type 'scene': `actions`, run in order (see Campaign._act): NPCs walk, shoot, duel, die; lines
//         are said; a blast door seals. The step ends after the last action.
// Part fields: people (true = the module's neutral NPCs walk around, life.js), skip [resref / tag]
// (NPCs not placed at the start: scene actors, party members, the ones a step turns hostile),
// play { hero, tag, outfit, head, saber, force, styles } (the part is played as a teammate with those
// styles only; tag: whose conversation lines are the player's),
// outfit (forced player body, e.g. the Sith armour disguise: n_sithsoldier, no head),
// meanwhile: true (a scene somewhere else, e.g. Malak on his bridge: you and the party are not shown).
// Campaign fields force (true = a Jedi: Force moves, spectral sabers; false = soldier: droids, blaster) and
// saber (true = lightsaber in hand, false = vibroblade; a part may set its own). Read at run time as
// game.force / game.saber (main.js), nothing else.
// Campaign field game: 'k2' = KOTOR 2 (default KOTOR 1): own menu and own save. Its files come from the
// KOTOR 2 install and are all named k2/... (setup.ps1, kotor2 step). Part fields for it: cast (extra
// digest records: people the module's scripts spawn, who are not in its .git).
// Death: back to the last checkpoint (the start of the current step), its enemies reset.
// Save (localStorage, saveKey: one per game): written at every checkpoint and part change; ?resume=1 picks it up.
import { styleOfForm, teamArmor } from './loadout.js';
import { TUNING } from './moves.js';
import { MOVIES, partMovies, MoviePlayer } from './movies.js';
import * as THREE from 'three';
import { bossShield } from './eshield.js';
import { tint, untint, STASIS_FORCE } from './stalemate.js';
import { Fighter, FIGHTERS } from './boss.js';
import { Minimap } from './minimap.js';
import { Life, fetchSome } from './life.js';
import { fetchRetry, Lips } from './kotor.js';
import { KoltoTank } from './kolto.js';
import { K2_CAMPAIGNS, K2_SPEAKERS } from './campaign_k2.js';
import { K2B_CAMPAIGNS, K2B_SPEAKERS } from './campaign_k2b.js';
import { K2C_CAMPAIGNS, K2C_SPEAKERS } from './campaign_k2c.js';

// people the modules' scripts place (part field `cast`), KOTOR 1. No height: life.js puts them on the floor
const one = (tag, model, pos, face, more = {}) => ({ resref: tag, tag, fac: 2, model, female: false, creature: false, mode: 'idle', pos, face, ...more });
const CARTH = (pos, face) => one('carth', 'p_carthbb', pos, face, { head: 'p_carthh' });
const BASTILA = (pos, face) => one('bastila', 'p_bastilabb', pos, face, { head: 'p_bastilah', female: true });
const MISSION = (pos, face) => one('mission', 'p_missionbb', pos, face, { head: 'p_missionh', female: true });
const ZAALBAR = (pos, face) => one('zaalbar', 'p_zaalbar', pos, face);
const CANDEROUS = (pos, face) => one('cand', 'p_candbb', pos, face, { head: 'p_candh' });
const JUHANI = (pos, face) => one('juhani', 'p_juhanibb', pos, face, { head: 'p_juhanih', female: true });
const JOLEE = (pos, face) => one('jolee', 'p_joleebb', pos, face, { head: 'p_joleeh' });
const HK47 = (pos, face) => one('hk47', 'p_hk47', pos, face, { anim: 'anim_hk47' });
const T3M4 = (pos, face) => one('t3m4', 'p_t3m3', pos, face, { creature: true });
const MALAK = (tag, pos, face) => one(tag, 'n_darthmalak', pos, face, { anim: 'anim_malak' });
const SAUL = (tag, pos, face) => one(tag, 'n_admrlsaulkar', pos, face, { head: 'ad_saul' });
const OFFICER = (tag, pos, face) => one(tag, 'n_sithcomm', pos, face, { head: 'n_sithoffmh' });

const FORCE_FIELDS = false; // red force fields on locked doors / gates (doors + opens data kept)

// campaign-only fighters
// Republic soldiers fighting beside you (n_repsold + rep_soldier helmet, blaster pistols)
FIGHTERS.repSoldier = { name: 'Republic Soldier', body: 'n_repsold', head: 'rep_soldier', anim: 'anim_male', weapon: 'w_blstrrfl_001',
  ally: true, walk: 2.4, allyDmg: 7, cool: 0.7,
  ranged: { range: 13, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.1 }, { clip: 'b5a2', hit: 0.45, speed: 1.1 }] } };
// tar_m09ab: the Dark Jedi apprentice meditating at the top of the Sith base (tar09_darkjed001)
FIGHTERS.darkJediAp = { ...FIGHTERS.sithAppren, name: 'DARK JEDI', hp: 420, boss: true, armor: true, dmgMul: 0.85 };
FIGHTERS.darkJediBoss = { ...FIGHTERS.darkJedi, name: 'DARK JEDI', hp: 420, boss: true, dmgMul: 0.85, cool: 0.6 };
FIGHTERS.bastilaBoss = { ...FIGHTERS.bastila, ally: false, allyDmg: undefined, name: 'BASTILA SHAN', hp: 650, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.5, walk: 2.4 };
// Lehon Temple: the Sith Master who trains on droids (unk44_darkjed443, red saber) and the fallen
// Bastila at the summit (unk44_evilbast: the dark Jedi robe, red double-bladed saber)
FIGHTERS.templeMaster = { ...FIGHTERS.sithAppren, name: 'SITH MASTER', weapon: 'w_lghtsbr_001', saber: 'red', hp: 450, boss: true,
  armor: true, dmgMul: 0.9, cool: 0.55, walk: 2.5 };
// she wears KOTOR's dark Jedi robe (unk44_evilbast's armour slot: the robe body of her appearance row, PFBIM / PFBI02); her
// bare body p_bastilaba had her fight in her underwear on the Temple summit and the Star Forge (user)
FIGHTERS.bastilaFallen = { ...FIGHTERS.bastilaBoss, body: 'pfbim', tex: 'pfbi02', saber: 'red' };
// the swoop race prize (user): KOTOR's slave outfit on the platform (tar03_bastila: Party_NPC_Bastila_SLAVE, her bare
// body with p_bastilabas01), in the cage and in the fight after
FIGHTERS.bastilaSlave = { ...FIGHTERS.bastila, body: 'p_bastilaba', tex: 'p_bastilabas01' };

// Dantooine: Sherruk, the Mandalorian raiders' leader (dan14_sherruk: two vibroswords, 156 hp in KOTOR)
FIGHTERS.sherruk = { ...FIGHTERS.mandoBlade, name: 'SHERRUK', weapon: 'w_vbroswrd_001', hp: 500, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.55, walk: 2.4 };
// Jedi Enclave: the training master the Padawan spars with in the hangar (a Jedi robe, blue saber,
// pulls the blows: low damage)
FIGHTERS.jediSpar = { name: 'JEDI TRAINING MASTER', body: 'pmbim', head: 'pmhc01', anim: 'anim_male', weapon: 'w_lghtsbr_001', saber: 'blue',
  hp: 380, walk: 2.5, boss: true, armor: true, dmgMul: 0.55, cool: 0.55 };
// Crystal Cave (danm14ae): the kinrath brood around the eggs, and the big one guarding them
FIGHTERS.kinrathQueen = { ...FIGHTERS.kinrath, name: 'KINRATH MATRIARCH', scale: 1.6, hp: 520, boss: true, armor: true, dmgMul: 0.85, cool: 0.6,
  reach: 2.6, chest: 1.2, radius: 1.1, attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 12, speed: 1 }, { clip: 'g0a2', hit: 0.45, dmg: 12, speed: 1 }] };
// Star Map ruins (danm15): the Builders' guardian droids (dan15_guarda / guardb, Droid_Spyder:
// c_drdspyder rig + anim_drdspyder, claws up close, a blaster at range)
FIGHTERS.spyderDroid = { name: 'Guardian Droid', body: 'c_drdspyder', anim: 'anim_drdspyder', hp: 130, walk: 2.2, armor: true, dmgMul: 0.7, cool: 0.9,
  reach: 2.0, chest: 0.9, radius: 0.9,
  attacks: [{ clip: 'g0a1', hit: 0.5, dmg: 9, speed: 1 }, { clip: 'g0a2', hit: 0.5, dmg: 9, speed: 1 }],
  ranged: { range: 13, shots: 1, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }] } };

// Yavin Station: Suvam Tan's Trandoshan "customers" (yav47_trand01-04: two with a pair of vibroswords, two with heavy
// repeating blasters; Trandoshan skins 1 and 2 of appearance.2da). The blades fight on the Fighter AI, the guns are main.js
// ENEMY_KINDS.trandoGun
FIGHTERS.trandoBlade = { name: 'Trandoshan Mercenary', body: 'n_trandoshan', tex: 'p_trndoshan02', anim: 'anim_male', weapon: 'w_vbroswrd_001',
  hp: 150, walk: 2.2, armor: true, dmgMul: 0.75, cool: 0.75 };

// Manaan Sith base: the Sith master training the Selkath (man27_sithmas: Dark Jedi Master, double saber)
FIGHTERS.sithMaster = { ...FIGHTERS.darkJediDbl, name: 'SITH MASTER', hp: 650, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.5, walk: 2.4 };

// Hrakert Station: the Mark IV shield droid guarding the west lab (man28_shield, 330 hp in KOTOR)
FIGHTERS.shieldDroid = { ...FIGHTERS.mkFour, name: 'SHIELD DROID', scale: 1.15, hp: 600, boss: true, armor: true, dmgMul: 0.9, cool: 0.6,
  ranged: { ...FIGHTERS.mkFour.ranged, shots: 3 } };
// Darth Bandon, Malak's apprentice (g_bandon001: red saber, with two Dark Jedi g_darkjedi003/004)
FIGHTERS.bandon = { name: 'DARTH BANDON', body: 'n_darthband', head: 'darthband_h', anim: 'anim_male', weapon: 'w_lghtsbr_001', saber: 'red',
  hp: 750, walk: 2.6, boss: true, armor: true, dmgMul: 1, cool: 0.45 };

// Tatooine: the Sand People chieftain (tat20_09chief: Alien_Sand_People_Chief, gaffi stick)
// Tatooine: HK-47, bought at Yuka Laka's (tat17_08hk47_01): his own rig and clips (anim_hk47, no
// supermodel), a blaster rifle
FIGHTERS.hk47 = { name: 'HK-47', body: 'p_hk47', anim: 'anim_hk47', weapon: 'w_blstrrfl_001', ally: true, walk: 2.4, allyDmg: 12, cool: 0.45,
  ranged: { range: 15, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.2 }, { clip: 'b5a2', hit: 0.45, speed: 1.2 }] } };
// Tatooine, the Eastern Dune Sea's cave (tat18_kraytdrag): the bull krayt dragon on the Star Map. Its model has no
// attack clips (KOTOR's mines and Komad do the killing); the roar (ctaunt) is its lunge here, and blasters barely
// scratch the hide (tat18_11komad_01 E51)
// hull (user: its hitbox only covered the middle; it is ~30 m from snout to tail tip): capsules along its bones, head to
// tail tip (and the tail's side spikes), and the four legs; radii from how far its skin sits from each bone
const kraytChain = (l) => l.slice(1).map((b, i) => [l[i][0], b[0], l[i][1], b[1]]);
const kraytLeg = (u, f, c) => [[u, f, 1.6, 1.1], [f, c, 1.1, 0.9]];
FIGHTERS.krayt = { name: 'KRAYT DRAGON', body: 'c_kraytdragon', anim: 'anim_kraytdragon', hp: 900 /* (user) was 1500: as the rancor */, walk: 2.2, boss: true, armor: true,
  reach: 5, chest: 2.6, radius: 2.6, dmgMul: 1, cool: 1.1, attacks: [{ clip: 'ctaunt', hit: 0.4, dmg: 20, speed: 1.5 }],
  hull: [
    ...kraytChain([['kdb_tng_tip', 1.3], ['kdb_head', 2.4], ['kdb_necktop', 2.0], ['kdb_midneck', 1.9], ['kdb_baseneck', 2.5], ['kdb_uprtorso', 2.8],
      ['kdb_torso', 3.0], ['kdb_torsobase', 3.0], ['kdb_hip', 3.0], ['kdb_basetail', 2.6], ['kdb_btail_01', 2.2], ['kdb_btail_02', 1.9],
      ['kdb_btail_03', 1.6], ['kdb_btail_04', 1.3], ['kdb_btail_05', 1.0], ['kdb_btail_06', 0.8], ['kdb_btail_07', 0.7]]),
    ...kraytChain([['kdb_btail_04', 1.0], ['kdb_btail_08', 0.9], ['kdb_btail_09', 0.8], ['kdb_btail_10', 0.6]]),
    ...kraytLeg('kdb_fbicepu', 'kdb_f_forearm', 'kdb_f_clawbase'), ...kraytLeg('kdb_f_lbicepu', 'kdb_f_lforearm', 'kdb_f_lclawbase'),
    ...kraytLeg('kdb_bbicepu', 'kdb_b_forearm', 'kdb_b_clawbase'), ...kraytLeg('kdb_bbicepu_l', 'kdb_b_forearm_l', 'kdb_b_clawbase_l'),
  ] };
FIGHTERS.tuskenChief = { ...FIGHTERS.tusken, name: 'SAND PEOPLE CHIEFTAIN', tex: 'n_tusken05', scale: 1.08, hp: 600, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.5, walk: 2.6 };

// Kashyyyk Lower Shadowlands: the Mandalorian raiders' commander (kas25_mandcomm) and the
// terentatek (kas25_wraid, c_terantanak rig + anim_terantanak)
FIGHTERS.mandoCommander = { ...FIGHTERS.mandoBlade, name: 'MANDALORIAN COMMANDER', weapon: 'w_vbroswrd_001', hp: 520, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.55, walk: 2.4 };
FIGHTERS.terentatek = { name: 'TERENTATEK', body: 'c_terantanak', anim: 'anim_terantanak', hp: 1100, walk: 2.6, boss: true, armor: true,
  reach: 3.2, chest: 2.2, radius: 1.4, dmgMul: 1, cool: 0.8,
  attacks: [{ clip: 'g0a1', hit: 0.55, dmg: 16, speed: 1 }, { clip: 'g0a2', hit: 0.55, dmg: 16, speed: 1 }] };

// Korriban. Sith Academy students and masters (kor35_sithteach*, N_SithComM / N_SithComF bodies with
// comm_* heads, red sabers), the duelling-ring champion (kor35_sithduel), Uthar Wynn (Unique_Uthar:
// n_sithcomm + n_utharh) and Yuthura Ban (Unique_Yuthura_Ban: n_sithcomf + n_uthurah, a Twi'lek),
// the Valley's tuk'ata (c_tukata, own rig + anim_tukata), and the two terentateks in the Tomb of Naga
// Sadow (kor39_rancor uses the Creature_Terantanak appearance)
FIGHTERS.sithStudent = { ...FIGHTERS.darkJedi, name: 'Sith Student', body: 'n_sithcomm', head: 'comm_a_m', hp: 110, dmgMul: 0.65, cool: 0.8 };
FIGHTERS.sithStudentB = { ...FIGHTERS.sithStudent, head: 'comm_b_m' };
FIGHTERS.sithStudentF = { ...FIGHTERS.darkJediF, name: 'Sith Student', body: 'n_sithcomf', head: 'n_sithofffh', hp: 100, dmgMul: 0.6, cool: 0.75 };
FIGHTERS.sithDuelist = { ...FIGHTERS.sithStudent, name: 'ACADEMY CHAMPION', head: 'comm_w_m', hp: 420, boss: true, dmgMul: 0.9, cool: 0.5, walk: 2.6 };
FIGHTERS.uthar = { name: 'UTHAR WYNN', body: 'n_sithcomm', head: 'n_utharh', anim: 'anim_male', weapon: 'w_lghtsbr_001', saber: 'red',
  hp: 800, walk: 2.5, boss: true, armor: true, dmgMul: 1, cool: 0.45 };
FIGHTERS.yuthura = { name: 'Yuthura Ban', body: 'n_sithcomf', head: 'n_uthurah', anim: 'anim_female', weapon: 'w_dblsbr_001', saber: 'red',
  hp: 300, walk: 2.6, armor: true, dmgMul: 0.85, cool: 0.55 };
FIGHTERS.tukata = { name: "Tuk'ata", body: 'c_tukata', anim: 'anim_tukata', hp: 85, walk: 3.2, dmgMul: 0.6, cool: 0.75,
  reach: 1.9, chest: 0.8, radius: 0.7,
  attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 8, speed: 1.1 }, { clip: 'g0a2', hit: 0.45, dmg: 8, speed: 1.1 }] };
FIGHTERS.tukataQueen = { ...FIGHTERS.tukata, name: "Tuk'ata Queen", scale: 1.3, hp: 200, armor: true, dmgMul: 0.8, cool: 0.8 };
FIGHTERS.terentatekS = { ...FIGHTERS.terentatek, name: 'Terentatek', hp: 550, boss: false, scale: 0.9 };

// Taris creatures (own rigs: anim_rakghoul / anim_gammorean / anim_drdprobe, tools setup creature loop)
FIGHTERS.rakghoul = { name: 'Rakghoul', body: 'c_rakghoul', anim: 'anim_rakghoul', hp: 70, walk: 3.0, dmgMul: 0.55, cool: 0.7,
  reach: 1.9, chest: 1.2, radius: 0.6,
  attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 8, speed: 1.1 }, { clip: 'g0a2', hit: 0.45, dmg: 8, speed: 1.1 }] };
FIGHTERS.rakghoulA = { ...FIGHTERS.rakghoul, name: 'Rakghoul', scale: 1.15, hp: 130, armor: true, dmgMul: 0.75 };
FIGHTERS.gamorrean = { name: 'Gamorrean', body: 'c_gammorean', anim: 'anim_gammorean', hp: 120, walk: 2.2, armor: true, dmgMul: 0.75, cool: 0.9,
  reach: 2.2, chest: 1.4, radius: 0.8,
  attacks: [{ clip: 'g0a1', hit: 0.5, dmg: 10, speed: 1 }, { clip: 'g0a2', hit: 0.5, dmg: 10, speed: 1 }] };
FIGHTERS.gamorreanB = { ...FIGHTERS.gamorrean, tex: 'c_gammorean02' };
FIGHTERS.gamorreanC = { ...FIGHTERS.gamorrean, tex: 'c_gammorean03' };
FIGHTERS.gamorreanD = { ...FIGHTERS.gamorrean, tex: 'c_gammorean04' };
FIGHTERS.gamorreanBoss = { ...FIGHTERS.gamorrean, name: 'GAMORREAN SLAVER CHIEF', tex: 'c_gammorean04', scale: 1.15, hp: 380, boss: true, dmgMul: 0.9, cool: 0.7 };
FIGHTERS.probeDroid = { name: 'Assault Probe Droid', body: 'c_drdprobe', anim: 'anim_drdprobe', hp: 110, walk: 2.0, dmgMul: 0.7, cool: 0.9,
  chest: 1.3, ranged: { range: 15, shots: 2, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }] } };
// Taris, the Upper City cantina's duel ring (tar_m02ae): the five duelists in Ajuur's order, looks from their
// .utc (appearance.2da) and the weapons they carry there, and Bendak Starkiller, out of retirement for one death
// match (tar02_bendak021: Alien_Mandalorian_03, his own blaster pistol). Ice carries a heavy pistol and a
// vibroblade; she fights with the blade, as the female clip set has no pistol shots
const DUEL_SHOTS = [{ clip: 'b5a1', hit: 0.45, speed: 1.2 }, { clip: 'b5a2', hit: 0.45, speed: 1.2 }];
// Deadeye Duncan is the joke of the ring (user): he loses night after night. Little health, a slow shuffle, long
// rests, no follow-up blows, and his hits barely sting
FIGHTERS.duelDuncan = { name: 'DEADEYE DUNCAN', body: 'n_commm', tex: 'n_commm01', head: 'n_deadeyeh', anim: 'anim_male', weapon: 'w_shortswrd_001',
  hp: 70, walk: 1.2, boss: true, joke: true, dmgMul: 0.12, cool: 2.6 };
FIGHTERS.duelGerlon = { name: 'GERLON TWO-FINGERS', body: 'n_commm', tex: 'n_commm01', head: 'comm_w_m', anim: 'anim_male', weapon: 'w_blstrpstl_001',
  hp: 320, walk: 2.2, boss: true, dmgMul: 0.65, cool: 0.7, ranged: { range: 14, shots: 1, attacks: DUEL_SHOTS } };
// Ice in her light armour (tar02_ice021 wears g_a_class4001: body C of her appearance row, PFBCM / PFBC01; user)
FIGHTERS.duelIce = { name: 'ICE', body: 'pfbcm', tex: 'pfbc01', head: 'comm_w_f2', anim: 'anim_female', weapon: 'w_vbroshort_001',
  hp: 380, walk: 2.6, boss: true, armor: true, dmgMul: 0.75, cool: 0.55 };
FIGHTERS.duelMarl = { name: 'MARL', body: 'n_commm', tex: 'n_commm01', head: 'old_w_m', anim: 'anim_male', weapon: 'w_vbrdblswd_001',
  hp: 440, walk: 2.3, boss: true, armor: true, dmgMul: 0.85, cool: 0.55 };
FIGHTERS.duelTwitch = { name: 'TWITCH', body: 'n_rodian', anim: 'anim_male', weapon: 'w_hvyblstr_001',
  hp: 480, walk: 2.7, boss: true, armor: true, dmgMul: 0.85, cool: 0.45, ranged: { range: 15, shots: 2, attacks: DUEL_SHOTS } };
FIGHTERS.bendak = { name: 'BENDAK STARKILLER', body: 'n_mandalorian', tex: 'n_mandalorian03', anim: 'anim_male', weapon: 'w_blstrpstl_001',
  hp: 720, walk: 2.5, boss: true, armor: true, dmgMul: 1, cool: 0.45, ranged: { range: 16, shots: 2, attacks: DUEL_SHOTS } };

// Manaan sea floor and Hrakert Rift: the firaxa sharks (man28_firixa*, Creature_Firixa: c_firixa rig +
// anim_firixa, jaws only). The big one in the Rift is the mod's: the brood KOTOR's survivors talk
// about (man28_sur3: "children coming to protect their mother")
FIGHTERS.firaxa = { name: 'Firaxa Shark', body: 'c_firixa', anim: 'anim_firixa', hp: 110, walk: 3.0, dmgMul: 0.65, cool: 0.8,
  reach: 2.5, chest: 1.3, radius: 1.1,
  attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 9, speed: 1 }, { clip: 'g0a2', hit: 0.45, dmg: 9, speed: 1 }] };
FIGHTERS.firaxaBull = { ...FIGHTERS.firaxa, name: 'Firaxa Bull', scale: 1.4, hp: 260, armor: true, dmgMul: 0.85, cool: 0.75, reach: 3.0, radius: 1.4 };

// Kashyyyk, Chieftain's hall (kas_m23ad): Freyyr, back from exile with Bacca's blade, fights his son
// beside you (KOTOR: kas23_chuunda_01 E124, the Freyyr path); Rwookrrorro's warriors who rise against
// Czerka at the landing port afterwards (kas22_wookfht_01: "Death to all slavers!")
FIGHTERS.freyyr = { ...FIGHTERS.wookie, name: 'Freyyr', ally: true,
  walk: 2.3, allyDmg: 16, cool: 0.6 };
// met in the Shadowlands, he takes you for slavers first (kas25_freyyr_01 E82-86)
FIGHTERS.freyyrWild = { ...FIGHTERS.wookie, name: 'FREYYR', hp: 480, boss: true, armor: true, dmgMul: 0.85, cool: 0.6, walk: 2.5 };
FIGHTERS.wookieAlly = { ...FIGHTERS.wookie, name: 'Wookiee Warrior', ally: true,
  walk: 2.4, allyDmg: 10, cool: 0.7 };

// Korriban, Dreshdae (korr_m33aa): Xor, the slaver who hunts Juhani (kas_xor1: Unique_Xor, n_commm +
// n_xorh, a blaster pistol), the Sith students who pick fights in the colony (k33b_siththug2: N_SithComF
// + comm_b_f, k33b_siththug3: a Twi'lek head)
FIGHTERS.xor = { name: 'XOR', body: 'n_commm', head: 'n_xorh', anim: 'anim_male', weapon: 'w_blstrpstl_001',
  hp: 480, walk: 2.4, boss: true, armor: true, dmgMul: 0.9, cool: 0.5,
  ranged: { range: 14, shots: 2, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.2 }, { clip: 'b5a2', hit: 0.45, speed: 1.2 }] } };
FIGHTERS.sithStudentF2 = { ...FIGHTERS.sithStudentF, head: 'comm_b_f' };
FIGHTERS.sithStudentT = { ...FIGHTERS.sithStudent, head: 'twilek_m' };
// the Shyrack cave (korr_m34aa): shyracks (Creature_Shyrack_01 / 02 = the c_verkaal rig with the
// c_shyrack01 / 02 skins, own clips: anim_verkaal), the dire tuk'ata (k34_enc_dire), Thalia May and
// her two renegades (kor34_thaliamay: N_SithComF + comm_b_f, a red saber; kor34_sithrebel1 / 2:
// Twi'lek Sith with blaster pistols) fighting beside you
FIGHTERS.shyrack = { name: 'Shyrack', body: 'c_verkaal', tex: 'c_shyrack01', anim: 'anim_verkaal', hp: 60, walk: 3.0, dmgMul: 0.55, cool: 0.75,
  reach: 1.8, chest: 0.8, radius: 0.6,
  attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 7, speed: 1.1 }, { clip: 'g0a2', hit: 0.45, dmg: 7, speed: 1.1 }] };
FIGHTERS.shyrackAlpha = { ...FIGHTERS.shyrack, name: 'Shyrack Alpha', tex: 'c_shyrack02', scale: 1.3, hp: 170, armor: true, dmgMul: 0.75 };
FIGHTERS.tukataDire = { ...FIGHTERS.tukata, name: "Dire Tuk'ata", scale: 1.15, hp: 140, armor: true, dmgMul: 0.75 };
FIGHTERS.thaliaAlly = { name: 'Thalia May', body: 'n_sithcomf', tex: 'n_sithcomf01', head: 'comm_b_f', anim: 'anim_female',
  weapon: 'w_lghtsbr_001', saber: 'red', ally: true, walk: 2.4, allyDmg: 11, cool: 0.6 };
FIGHTERS.rebelAlly = { name: 'Renegade Sith', body: 'n_sithcomm', head: 'twilek_m', anim: 'anim_male', weapon: 'w_blstrpstl_001',
  ally: true, walk: 2.4, allyDmg: 8, cool: 0.5,
  ranged: { range: 13, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.2 }, { clip: 'b5a2', hit: 0.45, speed: 1.2 }] } };
// the Valley tombs. Ajunta Pall's (korr_m37aa): the Mark I droids on the bridge (kor37_bridge1-4,
// Droid_Mark_One: c_drdmkone + anim_drdmkone, a blaster and claws) and Shaardan, who waits at the
// entrance for the sword (kor37_shaardan: Unique_Shaardan, n_sithcomm + n_shaardanh; the module's
// Shaardan carries no weapon, the mod gives him a student's red saber)
FIGHTERS.mkOne = { name: 'Mark I Droid', body: 'c_drdmkone', anim: 'anim_drdmkone', hp: 90, walk: 2.0, armor: true, dmgMul: 0.65, cool: 0.9,
  reach: 1.9, chest: 0.9, radius: 0.7,
  attacks: [{ clip: 'g0a1', hit: 0.5, dmg: 8, speed: 1 }, { clip: 'g0a2', hit: 0.5, dmg: 8, speed: 1 }],
  ranged: { range: 13, shots: 1, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }] } };
FIGHTERS.shaardan = { ...FIGHTERS.sithStudent, name: 'SHAARDAN', tex: 'n_sithcomm01', head: 'n_shaardanh', hp: 420, boss: true, armor: true,
  dmgMul: 0.9, cool: 0.5, walk: 2.6 };
// Tulak Hord's (korr_m38aa area): Jorak Uln, the academy's old headmaster (kor38b_jorakuln: Unique_Jorak,
// n_sithcomm + n_jorakh, a double-bladed saber), and Mekel, his last student (kor38b_mekel:
// Unique_MekelH, n_sithcomm + n_mekelh, a red saber), who turns on him with you
FIGHTERS.jorak = { name: 'JORAK ULN', body: 'n_sithcomm', head: 'n_jorakh', anim: 'anim_male', weapon: 'w_dblsbr_001', saber: 'red',
  hp: 700, walk: 2.4, boss: true, armor: true, dmgMul: 0.95, cool: 0.5 };
FIGHTERS.mekelAlly = { name: 'Mekel', body: 'n_sithcomm', tex: 'n_sithcomm01', head: 'n_mekelh', anim: 'anim_male',
  weapon: 'w_lghtsbr_001', saber: 'red', ally: true, walk: 2.4, allyDmg: 10, cool: 0.6 };
// Marka Ragnos's (korr_m38ab area): the war droids on the stairs (kor38a_wardroid / 4 / 5: Droid_War_03 /
// 04 / 05, c_drdwar with the c_drdwar03-05 skins), the Mark II droids it built (kor38a_wardroid2 / 3:
// c_drdmktwo + anim_drdmktwo, claws only) and the Mark VII prototype assassin droid itself
FIGHTERS.warDroid3 = { ...FIGHTERS.warDroid, tex: 'c_drdwar03' };
FIGHTERS.warDroid4 = { ...FIGHTERS.warDroid, tex: 'c_drdwar04', hp: 160 };
FIGHTERS.warDroid5 = { ...FIGHTERS.warDroid, tex: 'c_drdwar05', hp: 180, armor: true };
FIGHTERS.mkTwo = { name: 'Mark II Droid', body: 'c_drdmktwo', anim: 'anim_drdmktwo', hp: 120, walk: 2.2, armor: true, dmgMul: 0.7, cool: 0.85,
  reach: 2.0, chest: 1.0, radius: 0.7,
  attacks: [{ clip: 'g0a1', hit: 0.5, dmg: 9, speed: 1 }, { clip: 'g0a2', hit: 0.5, dmg: 9, speed: 1 }] };
FIGHTERS.ragnosDroid = { ...FIGHTERS.assassinDroid, name: 'MARK VII ASSASSIN DROID', scale: 1.1, hp: 650, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.55, ranged: { ...FIGHTERS.assassinDroid.ranged, shots: 2 } };

// Leviathan hangar: Malak meets Revan before the Ebon Hawk (lev40_darthmalak). KOTOR doesn't let
// you beat him there; here "beaten" is the moment Bastila steps in (lev40_carth), so a lighter fight
FIGHTERS.malakLev = { ...FIGHTERS.malak, hp: 600, respawn: false, dmgMul: 0.9 };

FIGHTERS.rakataBlack = { ...FIGHTERS.rakata, name: 'Black Rakata', tex: 'n_rakata03' };
FIGHTERS.theOne = { ...FIGHTERS.rakata, name: 'THE ONE', scale: 1.1, hp: 700, boss: true, armor: true, dmgMul: 1, cool: 0.5, walk: 2.5 };

// who says a conversation node, by the speaker tag in the .dlg (an item's `who` overrides it)
const SPEAKERS = {
  unk41_blk1: 'Black Rakata', unk41_holo: 'Elder Sentry', unk43_theone: 'The One',
  darthmalak400: 'Darth Malak', sta_bastila: 'Bastila Shan', sta45c_malak: 'Darth Malak',
  man26_sithsolar: 'Sith Soldier', man26_repsolar: 'Republic Soldier', man28_sur3: 'Kono Nolan', man28_sur4: 'Sami',
  kas22_czguard_01: 'Czerka Guard', kas22_czguard_02: 'Czerka Guard', kas23_freyyr_01: 'Freyyr',
  k33_shastudent1: 'Hopeful', k33_shastudent2: 'Hopeful', k33_shastudent3: 'Hopeful',
  kor33_lasfriend1: "Lashowe's Friend", kor33_lasfriend2: "Lashowe's Friend",
  k33b_siththug2: 'Sith Student', k33b_siththug3: 'Sith Student',
  kor33b_victim1: 'Hopeful', kor33b_murdered: 'Hopeful', kas_xor1: 'Xor',
  kor38b_mekel: 'Mekel', kor38b_gastrig: 'Nerve Toxin', end_trask: 'Trask Ulgo', carth: 'Carth Onasi', trooper1: 'Sith Soldier', bith: 'Ixgil',
  bountyhunt022: 'Bounty Hunter', bountyhunt023: 'Bounty Hunter', bulliedmer021: 'Indebted Man',
  tar03_vulkcut0: 'Black Vulkar', tar03_bekcs0: 'Hidden Bek', republicso: 'Republic Soldier',
  mission: 'Mission Vao', bastila: 'Bastila Shan', cand: 'Canderous Ordo', kandonark101: 'Kandon Ark', kandonark102: "Kandon's Bodyguard",
  vulkarmech01: 'Vulkar Mechanic', raceannoun031: 'Race Announcer', brejik031: 'Brejik', bastilla03: 'Bastila Shan',
  sithcommander: 'Sith Commander', sithtrooper1: 'Sith Soldier', saulkarath402: 'Saul Karath',
  jolee: 'Jolee Bindo', sithmaster: 'Sith Master', sta45a_malak: 'Darth Malak', sta45b_malak: 'Darth Malak',
  k_sta_darkjedi1: 'Dark Jedi',
  man27_sithdip: 'Sith Diplomat', man27_shasa: 'Shasa', man27_seljed1: 'Selkath Apprentice', man27_seljed2: 'Selkath Apprentice',
  man27_seljed3: 'Selkath Apprentice', man27_seljed4: 'Selkath Apprentice', man27_sithmas: 'Dark Jedi Master',
  g_bandon: 'Darth Bandon', zaalbar: 'Zaalbar', kas25_mandcomm: 'Mandalorian Commander', kas25_wraid: 'Ritual Beast',
  receptioni091: 'Receptionist', darkjediap091: 'Dark Jedi', calo081: 'Calo Nord', calo082: 'Calo Nord', hudrow081: 'Hudrow',
  dan13_vandar: 'Vandar Tokare', dan13_dorak: 'Dorak', dan13_vrook: 'Vrook Lamar', dan13_zhar: 'Zhar Lestin',
  dan14ab_mand01: 'Mandalorian Raider', dan14_victim: 'Settler', dan14_ahlan: 'Ahlan Matale', juhani: 'Juhani',
  dan16_rahasia: 'Rahasia Sandral', dan16_nurik: 'Nurik Sandral', dan16_shen: 'Shen Matale',
  hk47: 'HK-47', tat17_darkjedi01: 'Dark Jedi',
  tar05_zaalbar: 'Zaalbar', gadonthek112: 'Gadon Thek', zaerdra111: 'Zaerdra', t3m4: 'T3-M4',
  admrlsaulkar: 'Saul Karath', darthmalak: 'Darth Malak', stunt12_saul: 'Saul Karath', stunt12_malak: 'Darth Malak', stunt12_calonord: 'Calo Nord',
  stunt14_malak: 'Darth Malak', stunt14_saul: 'Saul Karath', stunt14_bandon: 'Darth Bandon',
  admiraldodonna: 'Admiral Dodonna', dodonna: 'Admiral Dodonna', yoda: 'Vandar Tokare', sta_carth: 'Carth Onasi',
  yav47_suvam: 'Suvam Tan', yav47_trand01: 'Trandoshan Mercenary', yav47_trand02: 'Trandoshan Mercenary' };

const T = 'Trask Ulgo', C = 'Carth Onasi', CC = 'Carth Onasi (comm)', M = 'Mission Vao', B = 'Bastila Shan',
  K = 'Canderous Ordo', DK = 'Davik Kang', CN = 'Calo Nord';

// Black Vulkar base main level (tar_m10aa .git Door List), used by two parts
const VK_MAIN = {
  v0: [153.24, 57.0, 0], v1: [153.24, 71.25, 0], v2: [118.85, 92.82, 0], v3: [170.11, 105.91, 1.57], v4: [173.1, 101.44, 0],
  v5: [172.76, 88.06, 0], v6: [184.35, 88.06, 0], v7: [180.61, 98.01, 1.57], v8: [184.35, 115.06, 0], v9: [173.1, 115.06, 0],
  v10: [196.93, 115.06, 0], v11: [173.1, 125.19, 0], v12: [155.48, 134.93, 1.57], v13: [102.6, 119.07, 0], v14: [102.6, 108.94, 0],
  v15: [137.83, 139.83, 0], v16: [196.18, 144.34, 0], v17: [160.55, 145.44, 0], v18: [94.36, 114.0, -1.57], v19: [153.23, 92.83, -3.14],
  v20: [130.74, 92.82, 0], v21: [184.35, 125.19, 0], v22: [196.17, 125.19, 0], v23: [153.24, 42.75, 0],
};

// Hrakert Station's doors (man_m28aa): the way in, and the way back out to the sub (manRift's last part)
const HRAKERT_DOORS = {
  // m0: the door the mercenary keeps shut (east out of the dock room)
  m0: [141.99, 173.07, 1.57],
  d17: [188.72, 168.93, -3.14], d0: [183.85, 130.78, 1.57], d1: [155.11, 125.9, -1.57], d2: [138.37, 125.9, -1.57],
  d18: [129.97, 117.53, -3.14], d3: [121.63, 125.9, -1.57], d4: [110.38, 125.9, -1.57], d5: [102.01, 117.53, 0],
  d9: [94.11, 109.64, 1.57], d10: [84.36, 99.8, 0], d22: [65.38, 115.14, 1.57], d6: [84.36, 82.11, -3.14],
  d14: [84.36, 67, -3.14], d19: [107.9, 82.96, -3.14], d7: [135.65, 82.96, 0], d15: [135.65, 67.84, -3.14],
  d8: [163.4, 82.96, 0], d20: [183.01, 87.83, 1.57], d16: [212.35, 78.11, -3.14], d21: [164.86, 116.15, -3.14],
  d23: [207.47, 168.93, -3.14], d24: [207.47, 106.31, -3.14],
};
const HRAKERT_LOCKED = ['d22', 'd14', 'd19', 'd16', 'd21', 'd23', 'd24'];
export const CAMPAIGNS = {
  endar: {
    name: 'Endar Spire Escape', blurb: 'Wake up, gear up and fight off the ship before it breaks apart',
    outfit: 'pmbbm', saber: false, sword: 'w_shortswrd_001' /* KOTOR's own starting gear (user) */, force: false, music: 'mus_bat_sithbs.mp3', par: 540,
    parts: [
      {
        // end_m01aa as KOTOR plays it: Republic soldiers fighting boarders all over the ship, a
        // Jedi killed by a Dark Jedi at the bridge corridor (the fight is with him), the bridge
        // crew holding out, and Darth Bandon at the starboard airlock: Trask holds him off behind
        // a blast door, nobody fights Bandon here
        map: 'm01aa', title: 'Endar Spire: Command Module', at: [17, 20.5], face: [1, 0], allies: ['trask'],
        people: ['end_weld'],
        doors: {
          d0: [46.57, 50.81, 0], d1: [29.18, 67.02, -3.14], d2: [14.51, 101.27, 0], d3: [18.6, 115.24, -3.14],
          d4: [40.8, 20.71, 1.57], d5: [21.12, 20.71, 1.57], d6: [42.28, 109.23, 0], d7: [29.18, 135.62, 0],
          d8: [47.42, 120.13, -1.57], d9: [42.28, 99.06, -3.14], d10: [49.43, 120.13, -1.57], d11: [39.56, 135.62, -3.14],
          d12: [29.18, 106.03, 0], d13: [43.86, 66.96, 0], d14: [39.56, 125.38, -3.14],
        },
        // d6: shut until Trask's "something behind here" (end_cut01 opens it on Bandon)
        locked: ['d1', 'd2', 'd3', 'd9', 'd6'],
        steps: [
          { type: 'interact', obj: 'Grab your gear from the footlocker', at: [10.8, 21.87], r: 2.2, label: 'FOOTLOCKER', gear: true,
            say: [{ d: 'end_trask01', who: T, e: [55, 73] }],
            opens: ['d5'] },
          { type: 'clear', obj: 'Fight past the boarding party', trigger: [29, 21, 4.5],
            say: [{ d: 'end_room3', who: T, e: [4, 5] }],
            spawn: [['trooper', 37.1, 21.3], ['sithBlade', 39.0, 19.8]], opens: ['d4'] },
          { type: 'clear', obj: 'Clear the starboard hall', trigger: [46, 23, 5], join: [['repSoldier', 47.06, 21.08]],
            spawn: [['trooper', 46.78, 33.27], ['trooper', 45.2, 40], ['sithBlade', 53.7, 38.0]], opens: ['d0'], leave: ['repSoldier'] },
          { type: 'clear', obj: 'Clear the storage bay', trigger: [46, 54, 4],
            say: [{ d: 'end_trask01', who: CC, e: [32] }, { d: 'end_trask01', who: T, e: [33, 34] }],
            spawn: [['sithBlade', 43.96, 62.92], ['sithBlade', 47.56, 60.54], ['trooper', 48.4, 63.5]], opens: ['d13'] },
          { type: 'clear', obj: 'Fight through the crew deck', trigger: [38, 83, 4.5],
            say: [{ d: 'end_trask01', who: T, e: [0] }],
            join: [['repSoldier', 37.1, 79.84], ['repSoldier', 37.54, 81.46], ['repSoldier', 28.01, 71.64]],
            spawn: [['trooper', 27.4, 73.6], ['sithBlade', 29.3, 92], ['trooper', 16.6, 84.5], ['sithBlade', 15.4, 94], ['trooper', 30, 96]],
            opens: ['d12'], leave: ['repSoldier'] },
          { type: 'scene', obj: 'Reach the bridge corridor', trigger: [29, 110, 3.5],
            actions: [['spawn', 'end_jedi01'], ['spawn', 'end_darkjedi01'], ['arm', 'end_jedi01', 'w_lghtsbr_001', 'blue'], ['arm', 'end_darkjedi01', 'w_lghtsbr_001', 'red'],
              // KOTOR (end_cut04): the two cut each other down; Trask keeps you out of it
              ['say', [{ d: 'end_cut04', who: T, e: [0] }]],
              ['duel', 'end_darkjedi01', 'end_jedi01', 4.5], ['strike', 'end_jedi01', 'end_darkjedi01'], ['die', 'end_jedi01'], ['wait', 1.2],
              ['say', [{ d: 'end_cut04', who: T, e: [4] }]]] },
          { type: 'clear', obj: 'Clear the bridge corridor', trigger: [26, 120, 4],
            spawn: [['sithBlade', 18.33, 121.69], ['trooper', 17.52, 119.33], ['trooper', 20.5, 123]], opens: ['d7'] },
          { type: 'clear', obj: 'Reach the bridge', trigger: [29, 139, 3],
            join: [['repSoldier', 33.14, 155.82], ['repSoldier', 35.77, 159.22]],
            spawn: [['trooper', 29.74, 145.5], ['trooper', 31.86, 143], ['sithBlade', 32.4, 156.54], ['trooper', 35.41, 160.49], ['sithBlade', 41.37, 144]],
            then: [{ d: 'end_trask01', who: T, e: [1, 2] }],
            opens: ['d11', 'd14'], leave: ['repSoldier'] },
          { type: 'reach', obj: 'Get to the starboard airlock', at: [43.3, 118.3], r: 3 },
          { type: 'scene', obj: 'Get to the starboard airlock',
            // KOTOR (end_cut01): Bandon behind the door, Trask holds him off
            actions: [['spawn', 'end_bandon'], ['arm', 'end_bandon', 'w_lghtsbr_001', 'red'],
              ['say', [{ d: 'end_cut01', who: T, e: [1] }]],
              ['door', 'd6', 'open'], ['wait', 0.8], ['walk', 'end_bandon', 42.22, 104.8, 1.1, true, 'slow'],
              ['say', [{ d: 'end_cut01', who: T, e: [3] }]],
              ['swap', 'trask', 'trask_actor'], ['walk', 'trask_actor', 42.22, 107.2, 4.5], ['seal', 'd6'],
              ['remove', 'trask_actor'], ['remove', 'end_bandon'], ['wait', 0.6]],
            opens: ['d8', 'd10'] },
          { type: 'exit', obj: 'Through the airlock', at: [48.6, 120.13], r: 1.6 },
        ],
      },
      {
        map: 'm01ab', title: 'Endar Spire: Starboard Section', at: [50.6, 120.26], face: [1, 0], allies: [],
        doors: { e0: [82.32, 48.96, 0], e1: [79.6, 65.11, 0], e2: [47.57, 120.13, 1.57], e3: [62.21, 81.35, -3.14], e4: [76.89, 81.26, -3.14] },
        locked: ['e2', 'e3'],
        steps: [
          { type: 'clear', obj: 'Find the escape pods', trigger: [60, 110, 5],
            say: [{ d: 'end_carth001', who: CC, e: [6, 7] }],
            spawn: [['trooper', 65.34, 92.95], ['sithBlade', 60.3, 99.3], ['trooper', 73.1, 94.8]], opens: ['e4'] },
          { type: 'clear', obj: 'Clear the maintenance bay', trigger: [77.5, 78.5, 3.5],
            spawn: [['trooper', 75.95, 74.15], ['trooper', 80.32, 73.01], ['sithBlade', 78, 69.5]], opens: ['e1'] },
          { type: 'clear', obj: 'Break the Sith squad', trigger: [80, 62.5, 3],
            say: [{ d: 'end_carth001', who: CC, e: [3] }],
            spawn: [['trooper', 83.06, 50.66], ['trooper', 77.86, 51.47], ['sithBlade', 83.49, 55.52], ['sithBlade', 78.47, 55.64], ['trooper', 80.63, 52.12]],
            opens: ['e0'] },
          { type: 'exit', obj: 'Reach the escape pod', at: [84.4, 42.8], r: 2, join: [['carth', 80.33, 44.73]],
            then: [{ d: 'end_carth001', who: C, e: [1, 0] }] },
        ],
      },
    ],
  },
  // Taris as KOTOR plays it, chained by the save: Upper City -> Lower City & Undercity -> Sewers ->
  // Black Vulkar Base -> Swoop Platform -> Sith Base -> Davik's Estate. Fights only where KOTOR has
  // them; the rest is the city going about its day (people: the modules' own NPCs). Lines are
  // KOTOR's own conversation nodes (setup builds words + voices from your install).
  tarisUpper: {
    name: 'Taris: Upper City', blurb: 'Wake up in the hideout, the Sith raid next door, Davik\'s bounty hunters, the elevator down',
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_tarisup.mp3', par: 420,
    parts: [
      {
        // tar_m02af, the hideout: Carth (tar02_carth022) fills you in
        map: 'm02af', title: 'Taris: The Hideout', at: [83.5, 141.5], face: [0.85, 0.5], allies: ['carth'],
        steps: [
          { type: 'scene', obj: 'Talk to Carth',
            actions: [['say', [{ d: 'tar02_carth022', who: C, e: [12, 13, 15, 17, 22, 40, 44] }]]] },
          { type: 'exit', obj: 'Leave the apartment', at: [89.6, 135.4], r: 1.6 },
        ],
      },
      {
        // tar_m02aa, the apartment block: a Sith officer (trooper1) and two war droids raid the
        // aliens hiding next door (tar02_preraid), shoot Ixgil and turn on you; the Duros thanks
        // you (tar02_postraid). A Sith soldier's armour is your disguise for the rest of the Upper
        // City (user: the regular Sith trooper armour, helmet on)
        map: 'm02aa', title: 'Taris: Upper City Apartments', at: [92.2, 132.4], face: [-0.3, -1], allies: ['carth'], people: true,
        steps: [
          { type: 'scene', obj: 'Leave the apartment block', trigger: [90.5, 128.5, 5],
            actions: [['face', 'g_sithtroop002', 'n_bith001'], ['say', [{ d: 'tar02_preraid', e: [0, 1] }]], ['shoot', 'g_sithtroop002', 'n_bith001'],
              ['wait', 0.6], ['say', [{ d: 'tar02_preraid', e: [3] }]], ['face', 'g_sithtroop002', 'player'], ['say', [{ d: 'tar02_preraid', e: [5, 6] }]]] },
          { type: 'clear', obj: 'Fight the Sith raiders',
            from: [['sithPatrolOfc', 'g_sithtroop002'], ['warDroid', 'g_wardroid002'], ['warDroid', 'g_wardroid003']],
            then: [{ d: 'tar02_postraid', who: 'Duros', e: [1, 4] }] },
          { type: 'interact', obj: 'Take the Sith armour', at: [89, 124.2], r: 2, label: 'SITH ARMOUR' },
          { type: 'exit', obj: 'Head out into the Upper City', at: [112.5, 83.6], r: 2 },
        ],
      },
      {
        // tar_m02ac, Upper City South: Davik's bounty hunters dragging off a man who missed a
        // payment (tar02_bountyh022). In a Sith uniform they still won't back down (node 12)
        map: 'm02ac', title: 'Taris: Upper City South', at: [90, 126.5], face: [0, -1], allies: ['carth'], people: true, outfit: 'n_sithsoldier',
        steps: [
          { type: 'scene', obj: 'Cross to the north side', trigger: [186, 104, 9],
            actions: [['say', [{ d: 'tar02_bountyh022', e: [0, 1, 2, 3, 4, 5, 6, 7, 12, 13] }]]] },
          { type: 'clear', obj: 'Stop the bounty hunters', from: [['bountyHunter', 'tar02_bountyh022'], ['walrus', 'tar02_bountyh023']],
            then: [{ d: 'tar02_bullmerc21', who: 'Indebted Man', tag: 'bulliedmer021', e: [1, 10] }] },
          { type: 'exit', obj: 'Go to the Upper City North', at: [187.5, 116], r: 2 },
        ],
      },
      {
        // tar_m02ab, Upper City North: the uniform gets you past the elevator guard (tar02_sithguard)
        map: 'm02ab', title: 'Taris: Upper City North', at: [221.25, 64], face: [0, 1], allies: ['carth'], people: true, outfit: 'n_sithsoldier',
        steps: [
          { type: 'reach', obj: 'Find the elevator to the Lower City', at: [118, 128], r: 3 },
          { type: 'scene', obj: 'Find the elevator to the Lower City',
            actions: [['face', 'tar02_sithguard', 'player'], ['say', [{ d: 'tar02_sithguard', who: 'Sith Guard', e: [10] }]]] },
          { type: 'exit', obj: 'Take the elevator down', at: [128.8, 131.25], r: 1.6 },
        ],
      },
    ],
  },
  tarisLower: {
    name: 'Taris: Lower City & Undercity', blurb: 'The swoop gang war, Canderous\' salvage crew, the crashed pod, the Sith search party',
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_gang.mp3', par: 600,
    parts: [
      {
        // tar_m03aa: Black Vulkars gunning down Hidden Beks by the elevator (tar03_cutdlg), then
        // Vulkars on the way to the Undercity elevator (tar03_vulkar031)
        map: 'm03aa', title: 'Taris: Lower City', at: [402.6, 138.5], face: [0, 1], allies: ['carth'], people: true, skip: ['tar03_davagent'],
        steps: [
          { type: 'scene', obj: 'Find the way to the Undercity', trigger: [397, 150, 9],
            actions: [['say', [{ d: 'tar03_cutdlg', e: [1, 2] }]], ['shoot', 'tar03_vulkar031', 'tar03_hidden031'], ['wait', 0.3],
              ['shoot', 'tar03_vulkar032', 'tar03_hidden032'], ['wait', 0.3], ['shoot', 'tar03_vulkar035', 'tar03_hidden033'], ['wait', 0.5],
              ['face', 'tar03_vulkar031', 'player'], ['say', [{ d: 'tar03_cutdlg', e: [6] }]]] },
          { type: 'clear', obj: 'Fight off the Black Vulkars',
            from: [['vulkar', 'tar03_vulkar031'], ['vulkarGun', 'tar03_vulkar032'], ['vulkar', 'tar03_vulkar035']] },
          { type: 'clear', obj: 'Head for the Undercity elevator', trigger: [314, 218, 9],
            say: [{ d: 'tar03_vulkar031', who: 'Black Vulkar', e: [0] }],
            from: [['vulkar', 'tar03_blackv034'], ['vulkarGun', 'tar03_blackv035']], spawn: [['vulkar', 300, 222]] },
          { type: 'exit', obj: 'Ask the Hidden Beks about Bastila', at: [357.5, 198.3], r: 2 },
        ],
      },
      {
        // tar_m11aa, the Hidden Bek base: Gadon Thek (tar11_gadon112) and his guard Zaerdra. Bastila is
        // the prize of the swoop race; his terms are the stolen accelerator, and Mission knows the way in
        map: 'm11aa', title: 'Taris: Hidden Bek Base', at: [70.6, 31], face: [0, 1], allies: ['carth'], people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Speak with Gadon Thek', trigger: [64, 74.5, 4],
            actions: [['face', 'zaerdra111', 'player'], ['face', 'gadonthek112', 'player'],
              ['say', [{ d: 'tar11_gadon112', e: [22, 23, 42, 43, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 57, 58, 59, 61, 62, 63, 64, 66, 67, 68, 69, 70, 71] }]]] },
          { type: 'exit', obj: 'Head down to the Undercity', at: [70.6, 29.5], r: 2 },
        ],
      },
      {
        // tar_m04aa, the Undercity: rakghouls on Canderous' salvage crew (tar04_cand043), out the
        // main gate to a crashed Republic pod and its last survivor (tar04_republicso), a Sith
        // search party (tar04_sithpatrol), a rakghoul nest, and Mission at the sewer gate (tar04_mission)
        map: 'm04aa', title: 'Taris: The Undercity', at: [183.5, 166.4], face: [1, 0], allies: ['carth'], people: true,
        steps: [
          { type: 'clear', obj: 'Help the salvage team', trigger: [172, 222, 13],
            spawn: [['rakghoulA', 173.68, 202.61], ['rakghoul', 174.47, 211.96], ['rakghoul', 181.04, 206.77], ['rakghoul', 153.56, 207.32],
              ['rakghoulA', 146.03, 201.44], ['rakghoul', 146.57, 209.26]],
            help: ['canderous043', 'daviktroop041', 'daviktroop042', 'daviktroop043'],
            // meeting him as the rakghouls hit (user: "make conversation"; KOTOR has no lines for it, his first one fits),
            // the rest once they are down
            say: [{ d: 'tar04_cand043', who: K, tag: 'canderous043', e: [0] }],
            then: [{ d: 'tar04_cand043', who: K, tag: 'canderous043', e: [1, 2, 4] }] },
          { type: 'reach', obj: 'Go out through the main gate', at: [253, 201], r: 3 },
          { type: 'scene', obj: 'Find the crashed escape pod', trigger: [316, 238, 8],
            actions: [['face', 'tar04_republicso', 'player'], ['say', [{ d: 'tar04_republicso', who: 'Republic Soldier', e: [0, 4, 5, 6, 7] }]],
              ['die', 'tar04_republicso']] },
          { type: 'clear', obj: 'Fight off the rakghouls',
            spawn: [['rakghoulA', 327.1, 247.3], ['rakghoul', 318.9, 249.6], ['rakghoul', 318.7, 231.5], ['rakghoul', 316.4, 248.5]] }, // on the walkmesh
          { type: 'clear', obj: 'Deal with the Sith search party', trigger: [311.2, 176.7, 11],
            say: [{ d: 'tar04_sithpatrol', who: 'Sith Patrol Leader', e: [0, 2, 3] }],
            from: [['trooperLead', 'tar04_sithpatlea'], ['trooper', 'g_sithtroop002'], ['trooper', 'g_sithtroop002']],
            spawn: [['sithBlade', 306, 170], ['trooper', 315.7, 183.8]] },
          { type: 'clear', obj: 'Clear the rakghoul nest', trigger: [276, 122, 11],
            spawn: [['rakghoulA', 268.14, 114.48], ['rakghoul', 267, 133.92], ['rakghoul', 270.86, 126.39], ['rakghoul', 280.5, 124.67], ['rakghoul', 279.7, 112.2],
              ['rakghoul', 317.77, 139.78], ['rakghoul', 323.09, 138.49]] },
          { type: 'scene', obj: 'Reach the sewer gate', join: [['mission', 286, 119]],
            actions: [['say', [{ d: 'tar04_mission', who: M, e: [11, 14, 15, 16, 6] }]]] },
          { type: 'exit', obj: 'Into the sewers', at: [288.8, 116.7], r: 1.8 },
        ],
      },
    ],
  },
  tarisSewers: {
    name: 'Taris: The Sewers', blurb: 'Gamorrean slavers, rakghoul dens, Zaalbar, the sewer rancor, the way into the Vulkar base',
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_gang.mp3', par: 540,
    parts: [
      {
        // tar_m05aa, the lower sewers: Gamorrean raiders, the rakghoul den, the slavers' camp, Zaalbar's cell
        // pass: the force field door (KOTOR links it to tar_m05ab) is the way on into the sewers
        pass: ['tar05_forcefield'],
        map: 'm05aa', title: 'Taris: Lower Sewers', at: [295, 128.5], face: [-1, 0], allies: ['carth', 'mission'], people: ['c_drdmktwo002'],
        steps: [
          { type: 'clear', obj: 'Fight into the sewers', trigger: [258, 116, 11],
            spawn: [['gamorreanD', 260.99, 123.97], ['gamorrean', 266.92, 118.64], ['gamorreanD', 243.19, 118.99], ['gamorrean', 248.41, 124.33]] },
          { type: 'clear', obj: 'Push through the rakghoul den', trigger: [205, 166, 10],
            spawn: [['rakghoulA', 200.51, 171.74], ['rakghoul', 202.59, 166.97], ['rakghoul', 202.34, 177.1], ['rakghoul', 201.85, 174.02], ['rakghoul', 199.85, 168.84]] },
          { type: 'clear', obj: "Break the slavers' camp", trigger: [233, 180, 9],
            spawn: [['gamorreanBoss', 245.34, 191.29], ['gamorrean', 237.86, 192.55], ['gamorreanB', 237.75, 182.18], ['gamorreanB', 245.29, 180.71], ['gamorreanB', 230.44, 172.11]] },
          // Mission and the old lock, then Zaalbar, his lifedebt and the way on (missdoor_dlg, which KOTOR hangs on the cell door)
          { type: 'interact', obj: 'Free Zaalbar', at: [237, 190.2], r: 2, label: 'CELL DOOR',
            then: [{ d: 'missdoor_dlg', e: [2, 3] }] },
          { type: 'scene', obj: 'Meet Zaalbar', trigger: [231, 191.5, 4.5],
            actions: [['spawn', 'tar05_zaalbar'], ['face', 'tar05_zaalbar', 'player'],
              ['say', [{ d: 'missdoor_dlg', e: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 19, 21, 23, 24, 25, 27, 28, 29] }]],
              ['remove', 'tar05_zaalbar']] },
          { type: 'exit', obj: 'Head for the upper sewers', at: [281.76, 130.82], r: 2, join: [['zaalbar', 226, 191]] },
        ],
      },
      {
        // tar_m05ab, the upper sewers: rakghouls, Gamorreans, an assault probe droid, the rancor
        // (tar05_stampy), two Vulkar sentries at the base elevator
        map: 'm05ab', title: 'Taris: Upper Sewers', at: [71, 370], face: [1, 0], allies: ['carth', 'mission', 'zaalbar'],
        steps: [
          { type: 'clear', obj: 'Clear the sewer junction', trigger: [95, 370, 10],
            spawn: [['rakghoul', 87.35, 362.19], ['rakghoul', 88.93, 363.32], ['rakghoul', 100.8, 378.11], ['gamorreanD', 89.82, 360.72], ['gamorreanD', 102.83, 376.33]] },
          { type: 'clear', obj: 'Fight down the long tunnel', trigger: [145, 390, 10],
            spawn: [['gamorreanC', 125.12, 390.67], ['gamorreanC', 164.8, 390.97], ['probeDroid', 187.5, 383.34]] },
          { type: 'clear', obj: 'Beat the Gamorrean raiders', trigger: [206, 396, 9],
            spawn: [['gamorreanB', 219.57, 414.7], ['gamorrean', 216.93, 413.52], ['gamorreanD', 216.29, 410.87]] },
          { type: 'boss', obj: 'Defeat the rancor', boss: 'rancor', at: [247.18, 310.71], face: [-1, 0], trigger: [222, 320, 10] },
          { type: 'clear', obj: 'Take out the Vulkar sentries', trigger: [272, 310.6, 7],
            spawn: [['vulkar', 285.53, 312.01], ['vulkarGun', 285.72, 309.44]] },
          { type: 'exit', obj: 'Into the Black Vulkar base', at: [287.5, 310.6], r: 1.8 },
        ],
      },
    ],
  },
  vulkarBase: {
    name: 'Taris: Black Vulkar Base', blurb: 'Lift code, garage passcard, Kandon Ark, the prototype accelerator',
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_gang.mp3', par: 780,
    parts: [
      {
        // tar_m10aa as KOTOR has it: Vulkar patrols and guard droids, the cantina (waitress, bar
        // droid: neutral) with its bouncer droids, the pool hall gang, and a Vulkar from the old days
        // cowering at the back (tar10_vulkcoward2, tar10_vulksur2) who tells how to reach the garage
        map: 'm10aa', title: 'Black Vulkar Base: Main Level', at: [153.2, 64], face: [0, 1], allies: ['carth', 'mission'], people: true,
        doors: VK_MAIN,
        locked: ['v10', 'v12', 'v15', 'v20'], // v10 / v12 / v15: the Garage Lift part's gates (opened there)
        steps: [
          { type: 'clear', obj: 'Fight into the main hall', trigger: [153.2, 74, 3],
            spawn: [['vulkarGun', 154.2, 78.4], ['vulkarGun', 140.5, 97.7]] },
          // he has locked himself in behind the security door (ptar_security, locked in KOTOR too)
          { type: 'interact', obj: 'Slice the security door at the back', at: [130.74, 92.82], r: 2.6, label: 'SECURITY DOOR', opens: ['v20'] },
          { type: 'scene', obj: 'Find the Vulkar hiding at the back', trigger: [130, 84, 4],
            actions: [['spawn', 'tar10_vulkcoward2'], ['face', 'tar10_vulkcoward2', 'player'],
              ['say', [{ d: 'tar10_vulksur2', who: 'Cowering Vulkar', e: [0, 1, 2, 3, 8, 9, 11] }]]] },
          { type: 'clear', obj: 'Raid the pool hall', trigger: [118, 97, 5],
            spawn: [['twilekGunner', 101.56, 103.13], ['twilekGunner', 111.36, 90.51], ['vulkar', 106.6, 105.2], ['vulkar', 109.2, 88.3], ['vulkarGun', 103.7, 101.4],
              ['vulkar', 106.6, 92.5], ['vulkarGun', 103.6, 105]] },
          { type: 'clear', obj: 'Take the central lift', trigger: [153, 100, 5],
            spawn: [['assassinDroid', 151.1, 94], ['assassinDroid', 155.9, 94.1]], opens: ['v19'] },
          { type: 'exit', obj: 'Ride down to the lower level', at: [153.2, 89.5], r: 1.5 },
        ],
      },
      {
        // tar_m10ab: the mechanics' side (north) and the spice labs; mechanics and lab techs are no
        // fighters. The mechanics keep their authorization cards in the locker room (tar10_vulkmech01)
        // start just outside the lift: its door (tar10_elevator) links to tar_m10aa, so it stays shut
        // and the player started inside it, trapped (user: the first door never opened)
        map: 'm10ab', title: 'Black Vulkar Base: Lower Level', at: [91.8, 107], face: [0, 1], allies: ['carth', 'mission'], people: true,
        doors: {
          w0: [46.47, 77.89, 1.57], w1: [67.22, 80.88, 0], w2: [78.47, 80.88, 0], w3: [89.72, 80.88, 0], w4: [100.97, 80.88, 0], w5: [112.22, 80.88, 0],
          w6: [125.35, 94.01, -1.57], w7: [125.55, 115.01, 0], w8: [114.3, 115.01, 0], w9: [103.05, 115.01, 0], w10: [91.79, 115.01, 0],
          w11: [64.39, 121.01, 0], w13: [56.16, 126.06, 1.57], w14: [114.29, 104.89, 0],
        },
        locked: ['w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w8', 'w9', 'w10', 'w11'],
        steps: [
          { type: 'scene', obj: 'Ask the mechanic about the garage', trigger: [100, 116, 4],
            actions: [['face', 'vulkarmech01', 'player'], ['say', [{ d: 'tar10_vulkmech01', e: [1, 7, 8, 9, 13] }]]], opens: ['w14'] },
          { type: 'clear', obj: 'Clear the guard post', trigger: [116, 99, 4],
            spawn: [['vulkarGun', 120, 95], ['vulkar', 112, 92], ['assassinDroid', 118.8, 100.41]], opens: ['w6'] },
          { type: 'clear', obj: 'Storm the barracks', trigger: [129, 94, 3],
            spawn: [['vulkarGun', 132.45, 97.39], ['vulkarGun', 143.31, 97.39], ['vulkarGun', 138.29, 90.29],
              ['vulkar', 137.94, 97.41], ['vulkar', 132.61, 90.49], ['vulkar', 143.35, 90.41]] },
          { type: 'interact', obj: 'Search the lockers for an authorization card', at: [141, 94], r: 2, label: 'LOCKER' },
          { type: 'clear', obj: 'Get past the guards at the corridor', trigger: [126, 116, 5],
            spawn: [['vulkarGun', 126.1, 118], ['vulkar', 126.1, 120.8]] },
          { type: 'exit', obj: 'Ride the lift back up', at: [91.8, 106.4], r: 1.5 }, // at the shut lift door
        ],
      },
      {
        map: 'm10aa', title: 'Black Vulkar Base: The Garage Lift', at: [153.2, 89.5], face: [0, 1], allies: ['carth', 'mission'],
        doors: VK_MAIN,
        locked: ['v20'],
        steps: [
          // the cantina's bouncer droids and cook turn on you, the patrol droids in the north wing,
          // then the authorization card switches off the garage lift's laser turrets
          { type: 'clear', obj: 'Fight through the cantina', trigger: [176, 98, 5],
            spawn: [['assassinDroid', 181.9, 93.8], ['assassinDroid', 176.5, 100], ['vulkarGun', 176.2, 108], ['assassinDroid', 181.9, 113.6]], opens: ['v10'] },
          { type: 'clear', obj: 'Push through the north wing', trigger: [197, 117, 3],
            spawn: [['assassinDroid', 197.1, 113.6], ['assassinDroid', 196.6, 120.1]], opens: ['v12'] },
          { type: 'interact', obj: 'Use the authorization card on the lift turrets', at: [151, 135], r: 2, label: 'SECURITY PANEL',
            then: [{ d: 'tar10_vulkelev', who: 'Security System', e: [0, 3] }], opens: ['v15'] },
          { type: 'exit', obj: 'Take the garage lift', at: [137.83, 142], r: 1.3 },
        ],
      },
      {
        // tar_m10ac: the garage gang and patrol droids, junk droids (neutral), and Kandon Ark with his
        // bodyguard and two guards at the accelerator; he talks (tar10_kandon01) before the fight
        // start outside the lift (its door links to tar_m10aa and stays shut; user: trapped inside it)
        map: 'm10ac', title: "Black Vulkar Base: Kandon's Garage", at: [65.4, 93.6], face: [0, -1], allies: ['carth', 'mission'], people: true,
        doors: {
          x0: [58.45, 46.15, 0], x1: [69.7, 46.15, 0], x2: [92.57, 46.15, 0], x3: [99.16, 96.4, 0], x4: [41.39, 94.6, -1.57], x5: [50.31, 99.54, 0],
          x6: [41.39, 105.85, -1.57], x7: [105.14, 81.4, -1.57], x8: [117.89, 81.4, -1.57], x9: [106.07, 46.15, 0], x11: [101.5, 50.16, -1.57],
        },
        locked: ['x9'],
        steps: [
          { type: 'clear', obj: 'Clear the garage floor', trigger: [75, 88, 8],
            spawn: [['vulkar', 43.3, 88.3], ['vulkarGun', 48, 88.3], ['mkFour', 102, 86.6], ['warDroid', 111.4, 93]] },
          { type: 'clear', obj: 'Fight down to the lower garage', trigger: [65, 55, 6],
            spawn: [['vulkarGun', 71.6, 49.9], ['vulkarGun', 57.6, 50.7], ['vulkar', 61.6, 50.6]], opens: ['x2'] },
          { type: 'clear', obj: "Break the accelerator's guard", trigger: [92, 50, 4],
            spawn: [['vulkarGun', 98.7, 51], ['vulkar', 98.5, 48.3], ['vulkarGun', 94.2, 51.5], ['vulkar', 93.6, 48.4]], opens: ['x11'] },
          { type: 'boss', obj: 'Defeat Kandon Ark', boss: 'kandon', fromNpc: 'kandonark101', at: [107.66, 54.52], face: [-1, 0], trigger: [103, 54, 5],
            from: [['twilekGuard', 'kandonark102'], ['vulkarGun', 'kandonguard02'], ['vulkarGun', 'kandonguard02']],
            say: [{ d: 'tar10_kandon01', e: [0] }, { d: 'tar10_kandon01', e: [30] }, { d: 'tar10_kandon01', e: [1, 2, 3, 10, 11, 12] }] },
          { type: 'interact', obj: 'Take the prototype accelerator', at: [107.66, 56], r: 2, label: 'ACCELERATOR', exit: true },
        ],
      },
    ],
  },
  swoop: {
    name: 'Taris: Swoop Platform', blurb: 'Bring the accelerator to the Beks, win the race, then Brejik',
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_gang.mp3', par: 480,
    parts: [
      {
        // tar_m03aa: out of the Black Vulkar base door (its two guards, tar03_vulkguard: "This is Black
        // Vulkar turf!"), east to the Hidden Bek base, where the Beks take you on to the race. The Lower City
        // has no other fights (KOTOR: the gangs only shoot it out in the cutscene)
        map: 'm03aa', title: 'Taris Lower City', at: [452, 150], face: [-1, 0], allies: ['carth', 'mission'], people: true,
        doors: {
          L0: [189.25, 221.2, 1.57], L1: [402.58, 134.82, -3.14], L2: [464.05, 150.07, -1.57], L3: [199.7, 221.2, 1.57],
          L4: [359.02, 197.55, -1.48], L5: [402.58, 164.97, 0], L6: [307.12, 208.67, -3.14], L7: [350.68, 173.57, 1.66],
          L8: [346.7, 173.19, 1.66], L9: [307.12, 203.74, 0], L10: [402.58, 172.45, 0], L11: [471.46, 150.07, -1.57], L12: [364.32, 198.0, -1.48],
        },
        locked: ['L2', 'L7'],
        steps: [
          { type: 'clear', obj: 'Deal with the Vulkars at the base door',
            say: [{ d: 'tar03_vulkar031', who: 'Black Vulkar', e: [0] }],
            from: [['vulkar', 'tar03_vulkguard'], ['vulkarGun', 'tar03_vulkguard']] },
          { type: 'interact', obj: 'Bring the accelerator to the Hidden Bek base', at: [357.5, 198.3], r: 2.5, label: 'HIDDEN BEK BASE', exit: true,
            then: [{ d: 'tar03_hidbek031', who: 'Hidden Bek', e: [2] }] },
        ],
      },
      {
        // the accelerator handed over (tar11_gadon112 from E81): you ride, on the prototype itself
        map: 'm11aa', title: 'Taris: Hidden Bek Base', at: [70.6, 31], face: [0, 1], allies: ['carth', 'mission'], people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Give Gadon the accelerator', trigger: [64, 74.5, 4], exit: true,
            actions: [['face', 'zaerdra111', 'player'], ['face', 'gadonthek112', 'player'],
              ['say', [{ d: 'tar11_gadon112', own: 'Gadon Thek', e: [81, 6, 9, 10, 11, 12, 13, 14, 16, 17] }]]] },
        ],
      },
      {
        // tar_m03af: the race is won. The announcer hands over to Brejik, who won't give up the prize;
        // Bastila breaks her neural disruptor and the Vulkars attack (tar03_brejik031). You are on
        // your own at the track in KOTOR (no party), Bastila fights beside you, then talks (tar03_bastila)
        map: 'm03af', title: 'Taris Swoop Platform', at: [203, 221.2], face: [1, 0], allies: [], people: true, skip: ['tar03_bastila'],
        // Brejik walks up in KOTOR (a script spawns him) and Bastila is in her cage: both there for the talk, so
        // their lines show their faces (user), not the announcer's. She joins from the same spot once it is over
        cast: [one('tar03_brejik031', 'n_commm', [225, 218.6], [-1, 0.3], { head: 'n_brejikh' }),
          one('bastilla03', 'p_bastilaba', [219.75, 215.42], [-0.3, 1], { head: 'p_bastilah', tex: 'p_bastilabas01', female: true })],
        doors: { S0: [254.05, 221.2, 1.57], S1: [199.7, 221.2, 1.57] },
        locked: ['S0', 'S1'],
        steps: [
          { type: 'scene', obj: 'Claim the prize', trigger: [214, 220, 4],
            actions: [['face', 'raceannoun031', 'player'], ['face', 'tar03_brejik031', 'player'],
              ['say', [{ d: 'tar03_brejik031', e: [0, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15, 19, 20, 21] }]],
              // she breaks out (user: the cage open): its bars burst, the base stays
              ['hideProp', 'tar03_bastcage', 'burst'],
              ['remove', 'bastilla03'], ['remove', 'tar03_brejik031']] },
          { type: 'clear', obj: 'Fight off the Black Vulkars',
            join: [['bastilaSlave', 219.75, 215.42]],
            from: [['vulkar', 'tar03_bastguard']],
            spawn: [['vulkar', 225.16, 216.14], ['vulkarGun', 226.71, 214.9],
              ['vulkarGun', 241.29, 221.68], ['vulkar', 243.52, 221.47], ['twilekGunner', 237.29, 226]] },
          { type: 'boss', obj: 'Defeat Brejik', boss: 'brejik', at: [226.05, 222.77], face: [-1, 0],
            spawn: [['vulkar', 232.73, 218], ['vulkarGun', 242.71, 219.22]],
            then: [{ d: 'tar03_bastila', who: B, e: [1, 2, 5, 6, 7, 8, 9, 11, 12, 15] }] },
          { type: 'exit', obj: 'Leave the platform with Bastila', at: [242.71, 219.22], r: 1.5 },
        ],
      },
      {
        // back in the hideout: Carth and Bastila over who leads (tar02_carbast), then a runner with word
        // from Canderous Ordo (tar02_messenger: in the corridor outside in KOTOR)
        map: 'm02af', title: 'Taris: Back at the Hideout', at: [83.5, 141.5], face: [0.85, 0.5], allies: ['carth', 'bastila'],
        cast: [one('tar02_messenger', 'n_twilekm', [88.4, 137.4], [-0.6, 0.8], { head: 'twilek_m' })], skip: ['tar02_messenger'],
        steps: [
          { type: 'scene', obj: 'Work out a way off Taris',
            actions: [['say', [{ d: 'tar02_carbast', e: [0, 1, 3, 4, 5, 6, 7, 10, 11, 12, 13] }]]] },
          { type: 'scene', obj: 'See who is at the door', trigger: [87, 139, 3],
            actions: [['spawn', 'tar02_messenger'], ['face', 'tar02_messenger', 'player'],
              ['say', [{ d: 'tar02_messenger', who: "Twi'lek Runner", e: [1, 4, 7, 5] }]]] },
          { type: 'exit', obj: 'Go and meet Canderous Ordo', at: [89.6, 135.4], r: 1.6 },
        ],
      },
      {
        // tar_m03ae, Javyar's cantina: Canderous wants off Taris too (tar03_cand031). He has the ship, you
        // get the Sith launch codes. The earlier scenes there (Calo Nord, Mission) are over
        map: 'm03ae', title: "Taris: Javyar's Cantina", at: [137.5, 109.7], face: [-1, 0], allies: ['carth', 'bastila'], people: true,
        skip: ['calo031', 'mission031', 'zaalbar031', 'rodian033', 'rodian034'],
        cast: [one('canderous031', 'p_candbb', [91, 105.7], [1, 0], { head: 'p_candh' })],
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: "Find Canderous Ordo in Javyar's cantina", trigger: [94, 106, 3.5],
            actions: [['face', 'canderous031', 'player'],
              ['say', [{ d: 'tar03_cand031', own: K, e: [13, 15, 16, 17, 48, 49, 18, 19, 20, 24, 25, 26, 27, 29] }]]] },
          { type: 'exit', obj: 'Leave the cantina', at: [139.6, 109.7], r: 2 },
        ],
      },
      {
        // tar_m02ab: Janice Nall's droid shop (tar02_janice021) and the droid made for Davik, T3-M4
        // (storet3m4). He opens the door of the Sith base at the north end (tar02_sithdoor)
        map: 'm02ab', title: "Taris: Janice Nall's Droids", at: [126.5, 128.5], face: [-0.3, -1], allies: ['carth', 'bastila'], people: true,
        steps: [
          { type: 'scene', obj: 'Buy the droid from Janice Nall', trigger: [99, 62.6, 4],
            actions: [['face', 'janice021', 'player'], ['say', [{ d: 'tar02_janice021', who: 'Janice Nall', e: [8, 9, 27, 36] }]],
              ['face', 'storet3m4', 'player'], ['wait', 0.6], ['walk', 'storet3m4', 110.5, 66, 2, false]] },
          { type: 'exit', obj: 'Take T3-M4 to the Sith base', at: [112.5, 225.4], r: 2.5 },
        ],
      },
    ],
  },
  tarisSith: {
    name: 'Taris: Sith Base', blurb: 'Droid halls, the security control room, the Sith Governor',
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_sithbs.mp3', par: 600,
    parts: [
      {
        // tar_m09aa as KOTOR has it: the receptionist (tar09_recept091), the patrol at the front desk,
        // war droids in the halls, the barracks, the security room techs, the shield droid and
        // turrets at the elevator (spawn spots = the module's own)
        map: 'm09aa', title: 'Taris: Sith Base', at: [0.65, -19.5], face: [0, 1], allies: ['carth', 'mission'], people: true,
        doors: {
          b0: [0.67, -22.27, 0], b1: [-8.67, -9.97, 1.57], b2: [0.67, -3.61, -3.14], b3: [4.97, 15.87, -1.57], b4: [-3.62, 4.63, 1.57],
          b5: [0.67, 28.63, 0], b6: [-10.72, 39.66, -2.71], b7: [-18.57, 32.01, 1.57], b8: [-42.33, 33.28, 2.46], b9: [-39.62, 18.03, 1.57],
          b10: [-31.01, 11.28, -1.57], b11: [32.36, 11.28, 1.57], b12: [36.65, -13.88, 0], b13: [10.01, -9.97, 1.57], b14: [19.91, 32.0, 1.57],
          b15: [36.66, -1.46, -3.14], b16: [-35.32, -1.46, -3.14], b17: [0.67, 42.78, -3.14],
        },
        locked: ['b16'],
        steps: [
          { type: 'scene', obj: 'Get past the reception', trigger: [0.67, -14, 3],
            actions: [['face', 'receptioni091', 'player'], ['say', [{ d: 'tar09_recept091', e: [1, 2, 0] }]]] },
          { type: 'clear', obj: 'Take out the patrol at the desk', trigger: [-6, -10, 6],
            spawn: [['trooper', -11.4, -9], ['trooper', -14.4, -10.1], ['trooper', -12.3, -12.1], ['sithOfficer', -15.8, -7.3]], opens: ['b2'] },
          { type: 'clear', obj: 'Fight through the droid corridor', trigger: [0.67, 2, 4],
            spawn: [['warDroid', 12.4, 14.2], ['warDroid', 12.6, 7], ['warDroid', -6.6, 12.1], ['warDroid', -13, 1.1], ['probeDroid', -8, 16.5]], opens: ['b5'] },
          { type: 'clear', obj: 'Clear the north hall', trigger: [0.67, 31.5, 3],
            spawn: [['warDroid', -1.6, 35.4], ['warDroid', 3.7, 35.8]], opens: ['b7'] },
          { type: 'clear', obj: 'Find the security control room', trigger: [-24, 30, 4],
            spawn: [['warDroid', -33.9, 24.5], ['warDroid', -28, 13.3], ['warDroid', -25.8, 6.5], ['trooper', -27.4, 8.1], ['trooper', -26.6, 15.8],
              ['sithOfficer', -23.3, 17.2]], opens: ['b9'] },
          { type: 'clear', obj: 'Take the security control room', trigger: [-43, 18, 3.5],
            spawn: [['sithOfficerF', -49.94, 20.15], ['sithOfficerF', -49.78, 15.99], ['sithOfficer', -55, 17.5], ['trooper', -57, 6],
              ['trooper', -56.97, 30.38], ['warDroid', -45.76, 29.37]] },
          { type: 'interact', obj: 'Lift the lockdown at the security console', at: [-50.25, 17.61], r: 2, label: 'SECURITY CONSOLE',
            opens: ['b14'] },
          { type: 'clear', obj: 'Push down the east wing', trigger: [28, 30, 4],
            spawn: [['warDroid', 34, 27.5], ['trooper', 30.1, 14.3], ['trooper', 28.8, 9.3], ['sithBlade', 27.3, 8.3]], opens: ['b15'] },
          { type: 'clear', obj: 'Destroy the shield droid at the elevator', trigger: [36.66, -3.5, 3],
            spawn: [['mkFour', 36.5, -7.2]], opens: ['b12'] },
          { type: 'exit', obj: 'Take the elevator up', at: [36.6, -16.6], r: 1.5 },
        ],
      },
      {
        // tar_m09ab: the Dark Jedi apprentice meditating (tar09_darkjedi91) guards the launch codes
        map: 'm09ab', title: "Taris: Sith Base, Upper Level", at: [66.6, -9.5], face: [0, 1], allies: ['carth', 'mission'], people: true,
        doors: { g0: [66.57, -1.9, 0], g1: [66.57, -11.68, 0] },
        locked: [],
        steps: [
          { type: 'reach', obj: 'Find the launch codes', at: [66.6, -4], r: 2, opens: ['g0'] },
          { type: 'boss', obj: 'Defeat the Dark Jedi', boss: 'darkJediAp', fromNpc: 'darkjediap091', at: [66.6, 3.9], face: [0, -1], trigger: [66.6, 0, 4],
            say: [{ d: 'tar09_darkjedi91', e: [0, 1, 5] }] },
          { type: 'interact', obj: 'Take the launch codes', at: [66.59, 8], r: 2, label: 'DATAPAD', exit: true },
        ],
      },
      {
        // with the launch codes back to Canderous (tar03_cand031 from E10): how you get into Davik's estate
        map: 'm03ae', title: "Taris: Javyar's Cantina", at: [137.5, 109.7], face: [-1, 0], allies: ['carth', 'bastila'], people: true,
        skip: ['calo031', 'mission031', 'zaalbar031', 'rodian033', 'rodian034'],
        cast: [one('canderous031', 'p_candbb', [91, 105.7], [1, 0], { head: 'p_candh' })],
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Bring Canderous the launch codes', trigger: [94, 106, 3.5], exit: true,
            actions: [['face', 'canderous031', 'player'],
              ['say', [{ d: 'tar03_cand031', own: K, e: [10, 11, 37, 38, 42, 43, 44, 45, 39] }]]] },
        ],
      },
      {
        // meanwhile, on the Leviathan's bridge (STUNT_03a, m40ab_c01): Malak has waited long enough
        map: 'm40ad', title: 'Meanwhile, aboard the Leviathan', at: [175, 55.1], face: [1, 0], allies: [], meanwhile: true,
        cast: [MALAK('darthmalak', [261.4, 56], [-0.4, -1]), SAUL('admrlsaulkar', [260.9, 53.8], [0.3, 1]), OFFICER('officer1', [267.8, 45.6], [0, 1]), OFFICER('officer2', [269.2, 64.7], [0, -1])],
        steps: [
          { type: 'scene', obj: 'Meanwhile, aboard the Leviathan', exit: true,
            actions: [['wait', 0.2], ['say', [{ d: 'st03a.m40ab_c01', shots: true, e: [2, 3, 4, 5, 6, 7, 8] }]]] },
        ],
      },
    ],
  },
  // the Upper City cantina's duel ring, a chapter of its own between the Sith Base and Davik's estate (user): the
  // launch codes are taken and every Taris style is learned by then. Carth and Mission watch from the cantina
  tarisDuel: {
    name: 'Taris: The Duel Ring', blurb: "Ajuur's duel ring: five duelists, then Bendak Starkiller's death match",
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_gang.mp3', par: 420,
    parts: [
      {
        // tar_m02ae, the Upper City cantina: Ajuur the Hutt runs the duel ring (tar02_duelorg021) and names you the
        // Mysterious Stranger; the announcer (tar02_duelann021) brings on the five duelists in his order, Deadeye Duncan,
        // Gerlon Two-Fingers, Ice, Marl and Twitch. The ring (room 07a) is one fighter against one: the party watches
        // from the cantina. Nobody dies in the stun duels (E11): the beaten go down, and the medic droid patches
        // you up between bouts (E26)
        map: 'm02ae', title: 'Taris: The Duel Ring', at: [138.5, 110], face: [-1, 0], allies: ['carth', 'mission'], people: true,
        cast: [],
        steps: [
          { type: 'scene', obj: 'Talk to Ajuur the Hutt', trigger: [109.8, 79.5, 3.5],
            actions: [['face', 'tar02_duelorg', 'player'],
              ['say', [{ d: 'tar02_duelorg021', own: 'Ajuur', tag: 'tar02_duelorg', e: [21, 24, 30, 12] }]]] }, // short: the name, the contract, the ring name, the first bout (user: not too long)
          // the announcer steps to his spot by the ring (tar02_wpannarena1) as soon as he has called the bout, and
          // back in when it is over: no walk to the door before every fight (user)
          { type: 'scene', obj: 'Step into the duel ring',
            actions: [['leave', 'carth'], ['leave', 'mission'], ['place', 'player', 209.6, 100, -1, 0],
              
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [1, 2, 4] }]]] },
          { type: 'boss', obj: 'Beat Deadeye Duncan', boss: 'duelDuncan', at: [190.5, 99.9], face: [1, 0], trigger: [200, 100, 25] },
          { type: 'scene', obj: 'Wait for the next match',
            actions: [['heal'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [18, 24] }]], ['clearDead'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [3, 6] }]]] },
          { type: 'boss', obj: 'Beat Gerlon Two-Fingers', boss: 'duelGerlon', at: [190.5, 99.9], face: [1, 0], trigger: [200, 100, 25] },
          { type: 'scene', obj: 'Wait for the next match',
            actions: [['heal'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [23] }]], ['clearDead'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [5] }]]] },
          { type: 'boss', obj: 'Beat Ice', boss: 'duelIce', at: [190.5, 99.9], face: [1, 0], trigger: [200, 100, 25] },
          { type: 'scene', obj: 'Wait for the next match',
            actions: [['heal'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [22] }]], ['clearDead'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [7, 8] }]]] },
          { type: 'boss', obj: 'Beat Marl', boss: 'duelMarl', at: [190.5, 99.9], face: [1, 0], trigger: [200, 100, 25] },
          { type: 'scene', obj: 'Wait for the title match',
            actions: [['heal'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [20, 21] }]], ['clearDead'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [9, 10, 11] }]]] },
          { type: 'boss', obj: 'Beat Twitch for the title', boss: 'duelTwitch', at: [190.5, 99.9], face: [1, 0], trigger: [200, 100, 25] },
          { type: 'scene', obj: 'Claim the title',
            actions: [['heal'],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [19] }]], ['clearDead'],
              ['place', 'player', 109.8, 79.5, 0, -1]] },
          // the champion, with nobody left to fight but Bendak, who has retired (E44, E45, E42)
          { type: 'scene', obj: 'Collect the purse from Ajuur', exit: true, join: [['carth', 111.5, 80.5], ['mission', 108, 80.5]],
            actions: [['face', 'tar02_duelorg', 'player'],
              ['say', [{ d: 'tar02_duelorg021', own: 'Ajuur', tag: 'tar02_duelorg', e: [44, 45, 42] }]]] },
        ],
      },
      {
        // the same cantina: Bendak Starkiller watching the duels (tar02_spbendak) has seen enough to come out of retirement
        // for a death match (tar02_bendak021 E23, E24, E18); Ajuur sets it up (tar02_duelorg021 E46 on). The announcer's
        // death match (E12-17), Bendak's fall (E31, E32), and Ajuur's purse with Bendak's blaster as a bonus (E54, E55, E60)
        map: 'm02ae', title: 'Taris: Death Match', at: [116, 93], face: [-1, 0], allies: ['carth', 'mission'], people: true,
        cast: [
          one('tar02_bendak021', 'n_mandalorian', [110.14, 93.47], [1, 0], { tex: 'n_mandalorian03' })],
        steps: [
          { type: 'scene', obj: 'Talk to Bendak Starkiller', trigger: [110.14, 93.47, 3.5],
            actions: [['face', 'tar02_bendak021', 'player'],
              ['say', [{ d: 'tar02_bendak021', own: 'Bendak Starkiller', tag: 'tar02_bendak021', e: [23, 24, 18] }]],
              ['walk', 'tar02_bendak021', 140, 110, 2.2, false]] },
          { type: 'scene', obj: 'Tell Ajuur about the death match', trigger: [109.8, 79.5, 3.5],
            actions: [['face', 'tar02_duelorg', 'player'],
              ['say', [{ d: 'tar02_duelorg021', own: 'Ajuur', tag: 'tar02_duelorg', e: [46, 48, 49, 51] }]],
              ['leave', 'carth'], ['leave', 'mission'], ['remove', 'tar02_bendak021'],
              ['place', 'player', 209.6, 100, -1, 0],
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [12, 13, 14, 15, 16, 17] }]]] },
          { type: 'boss', obj: 'Kill Bendak Starkiller', boss: 'bendak', at: [190.5, 99.9], face: [1, 0], trigger: [200, 100, 25] },
          { type: 'scene', obj: 'Hear the crowd',
            actions: [
              ['say', [{ d: 'tar02_duelann021', who: 'Duel Announcer', tag: 'tar02_duelann021', unseen: true, e: [31, 32] }]],
              ['place', 'player', 109.8, 79.5, 0, -1]] },
          { type: 'scene', obj: 'Collect the purse from Ajuur', exit: true, join: [['carth', 111.5, 80.5], ['mission', 108, 80.5]],
            actions: [['face', 'tar02_duelorg', 'player'],
              ['say', [{ d: 'tar02_duelorg021', own: 'Ajuur', tag: 'tar02_duelorg', e: [54, 55, 60] }]]] },
        ],
      },
    ],
  },
  davik: {
    name: "Taris: Davik's Estate", blurb: 'Break out of the guest wing, steal the Ebon Hawk, get past Calo Nord',
    outfit: 'pmbbm', saber: false, force: false, music: 'mus_bat_tarisup.mp3', par: 540,
    parts: [
      {
        // tar_m08aa: guest rooms (east), throne room (centre), west hall + torture room (north),
        // south barracks with the security console, junction, hangar (south). Doors = .git Door List order
        map: 'm08aa', title: "Davik's Estate", at: [81.4, 111], face: [0, -1], allies: ['carth', 'canderous'], people: true,
        skip: ['calo081', 'davik081', 'tar08_davikguest01'], // davik081: he only shows up in the hangar (user: not walking round the estate)
        doors: {
          D0: [81.36, 105.09, 0], D1: [105.13, 120.84, 0], D2: [69.35, 96.25, 0], D3: [45.74, 119.87, 1.57], D4: [69.35, 123.25, 0],
          D5: [74.61, 135.35, 1.57], D6: [91.11, 135.35, 1.57], D7: [33.74, 90.81, 1.57], D8: [28.48, 78.71, 0], D9: [13.66, 102.62, 0],
          D10: [34.86, 108.62, 1.57], D11: [48.36, 137.77, 0], D12: [37.11, 69.53, 1.57], D13: [28.48, 64.08, 0], D14: [92.61, 94.21, 0],
          D15: [81.36, 94.21, 0], D16: [92.59, 105.09, 0], D17: [34.86, 132.23, 1.57], D18: [34.86, 119.89, 1.57], D19: [72.74, 99.64, 1.57],
        },
        locked: ['D14', 'D15', 'D16', 'D17'],
        // KOTOR (tar_m08aa): Davik leaves you in the guest wing; Canderous says it's time
        // (tar08_davik081). Davik's guards hold every hall: walrusmen and assassin droids east, the
        // Trandoshan bounty hunter and probe droids by the torture room (Hudrow, Davik's old pilot,
        // has the Ebon Hawk's codes: tar08_hudrow081), the Rodian / Duros guards west and south.
        // In the hangar Davik and Calo Nord (tar08_davik082); Calo's last stand (tar08_calo082)
        steps: [
          { type: 'scene', obj: 'Get out of the guest wing',
            actions: [['say', [{ d: 'tar08_davik081', e: [22, 23] }]]], opens: ['D19'] },
          { type: 'reach', obj: "Cross Davik's throne room", at: [60, 104], r: 4, opens: ['D3'] },
          // in the hall past D3 and up its corridor north (user: they were in the side room behind D4, the module's spots,
          // out of reach)
          { type: 'clear', obj: 'Fight through the west hall', trigger: [44, 120, 5],
            spawn: [['walrus', 40.5, 120], ['walrus', 38.5, 117.5], ['walrus', 36.8, 124.5], ['assassinDroid', 39.5, 121.8]] },
          { type: 'clear', obj: "Get past Davik's bounty hunter", trigger: [50, 134, 5],
            spawn: [['trandoshan', 53.9, 132.9], ['probeDroid', 46, 148.8], ['probeDroid', 51.6, 144.6]], opens: ['D11'] },
          { type: 'interact', obj: 'Free the prisoner in the torture cage', at: [48.4, 147], r: 2, label: 'TORTURE CAGE',
            say: [{ d: 'tar08_hudrow081', e: [0, 7] }],
            then: [{ d: 'tar08_hudrow081', e: [9, 11] }],
            opens: ['D2', 'D7'] },
          { type: 'clear', obj: "Fight through Davik's guards", trigger: [30, 112, 7],
            spawn: [['rodian', 28.1, 116.9], ['rodian', 21.8, 118.9], ['assassinDroid', 32.6, 123.6], ['walrus', 26.6, 123], ['rodian', 29.5, 119.4],
              ['rodian', 23.2, 123.3], ['rodian', 26.7, 110], ['rodian', 16.6, 105], ['rodian', 32.7, 105.5], ['rodian', 20.6, 110.8]] },
          { type: 'clear', obj: 'Break into the south barracks', trigger: [28, 92, 5],
            spawn: [['duros', 24.9, 92.7], ['rodian', 25.1, 80.8], ['duros', 32, 80.8]], opens: ['D8', 'D12'] },
          { type: 'boss', obj: 'Defeat Calo Nord', boss: 'calo', at: [73.18, 60.72], face: [-1, 0], trigger: [55, 64, 7],
            spawn: [['davik', 71.19, 58.24]],
            say: [{ d: 'tar08_davik082', who: DK, e: [1, 3, 4, 5] }],
            then: [{ d: 'tar08_calo082', who: CN, e: [0, 3] }] },
          { type: 'exit', obj: 'Board the Ebon Hawk', at: [62, 52], r: 2 },
        ],
      },
    ],
  },
  dantEnclave: {
    name: 'Dantooine: The Jedi Enclave', blurb: "The Council's verdict, a sparring trial, kath hounds on the plains, raiders on the Matale grounds",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_enclave.mp3', par: 660,
    parts: [
      {
        // danm13, the Jedi Enclave: the Council (dan13_vandar / vrook / zhar / dorak) in the chamber at
        // the south end, where KOTOR starts the player (wp_pc_start). Their verdict on the shared
        // vision (dan13_vandar E119 on), then Zhar's task (dan13_zhar E39-41). The sparring match is
        // the mod's: the hangar is the one open floor. Out through the north door (from14a)
        map: 'm13aa', title: 'Dantooine: The Jedi Enclave', at: [94.1, 43.7], face: [0.6, -0.8], allies: [], people: true,
        doors: { h0: [215.92, 46.31, -3.14], h1: [243.03, 75.49, -1.57], h2: [215.92, 104.67, 0] },
        locked: ['h0', 'h1', 'h2'],
        steps: [
          { type: 'scene', obj: 'Stand before the Jedi Council', trigger: [96, 40, 5], gear: true,
            actions: [['face', 'dan13_vandar', 'player'], ['face', 'dan13_vrook', 'player'], ['face', 'dan13_zhar', 'player'], ['face', 'dan13_dorak', 'player'],
              ['say', [{ d: 'dan13_vandar', e: [119, 120, 136] }, { d: 'dan13_vandar', who: 'Vandar Tokare', e: [140, 146, 150] }]],
              ['say', [{ d: 'dan13_zhar', who: 'Zhar Lestin', e: [39, 40, 41] }]]] },
          { type: 'boss', obj: 'Spar with the training master in the hangar', boss: 'jediSpar', at: [176, 90], face: [-1, 0], trigger: [160, 78, 8] },
          { type: 'exit', obj: 'Leave the Enclave for the plains', at: [82.1, 123.8], r: 2 },
        ],
      },
      {
        // danm14aa, the courtyard and the plains: KOTOR's two kath hound packs (g_kathhound002 / 003 /
        // 007 at the wp_ambient spots) and the strays (g_kathhound011), then south to the Matale
        // grounds (from14be). The ruins door (man14aa_door04) stays locked until the Star Map
        map: 'm14aa', title: 'Dantooine: Courtyard and Plains', at: [109.8, 92.4], face: [1, 0.3], allies: ['bastila', 'carth'], people: true,
        doors: { r0: [344.07, 73.57, -2.64] },
        locked: ['r0'],
        steps: [
          { type: 'clear', obj: 'Drive off the kath hounds by the settlers', trigger: [222, 142, 10],
            spawn: [['kathHound', 230.5, 140.3], ['kathHound', 237.0, 145.9], ['kathHound', 235.3, 142.4], ['kathHoundB', 233.1, 145.3],
              ['kathHound', 206.3, 153.8]] },
          { type: 'clear', obj: 'Clear the pack on the east plains', trigger: [280, 100, 10],
            spawn: [['kathHound', 287.6, 92.6], ['kathHound', 294.1, 98.2], ['kathHound', 292.4, 94.7], ['kathHoundB', 290.2, 97.7],
              ['kathHound', 265.7, 107.8]] },
          { type: 'exit', obj: 'Head south to the Matale grounds', at: [287.1, 59.0], r: 2.5 },
        ],
      },
      {
        // danm14ab, the Matale grounds: KOTOR's cutscene of a Mandalorian (dan14ab_mand01) and his Duros
        // (dan14ab_duros01-03) shaking down a settler (dan14_victim, dan14ab_cut01), the Matale gate
        // droid (dan14_mdroid), the kath hound packs on the east pasture, out east (from14ce)
        map: 'm14ab', title: 'Dantooine: Matale Grounds', at: [151.4, 163.8], face: [1, -0.2], allies: ['bastila', 'carth'], people: true,
        doors: { m0: [332.77, 98.61, -1.57], m1: [349.8, 115.59, -3.14] },
        locked: ['m0', 'm1'],
        steps: [
          { type: 'scene', obj: 'See what the raiders want with the settler', trigger: [186, 158, 10],
            actions: [['face', 'dan14ab_mand01', 'dan14_victim'], ['face', 'dan14_victim', 'dan14ab_mand01'],
              ['say', [{ d: 'dan14ab_cut01', e: [0, 1, 3] }]]] },
          { type: 'clear', obj: 'Drive off the raiders',
            from: [['mando', 'dan14ab_mand01'], ['duros', 'dan14ab_duros01'], ['duros', 'dan14ab_duros02'], ['duros', 'dan14ab_duros03']] },
          { type: 'scene', obj: 'Speak to the droid at the Matale estate', trigger: [318, 104, 6],
            actions: [['face', 'dan14_mdroid', 'player'], ['say', [{ d: 'dan14_mdroid', who: 'Matale Droid', e: [11, 15] }]]] },
          { type: 'clear', obj: 'Save the Matale herds from the kath hounds', trigger: [468, 108, 10],
            spawn: [['kathHound', 477.6, 112.2], ['kathHound', 472.2, 106.2], ['kathHoundB', 476.5, 107.7], ['kathHound', 458.3, 126.9]] },
          { type: 'clear', obj: 'Clear the pack by the east trail', trigger: [468, 56, 10],
            spawn: [['kathHound', 469.2, 49.2], ['kathHound', 465.7, 52.9], ['kathHound', 475.1, 53.1]] },
          { type: 'exit', obj: 'Take the east trail toward the Sandral grounds', at: [512.4, 50.8], r: 2.5 },
        ],
      },
    ],
  },
  dantooine: {
    name: 'Dantooine: Mandalorian Raiders', blurb: 'Break the raider camp on the plains, then Sherruk and the darkness in the Grove',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_enclave.mp3', par: 600,
    parts: [
      {
        // dan_m14ad, Sandral Grounds, as KOTOR places it: the Sandral gate droid (dan14_sdroid, people)
        // at the estate, a kath hound pack on the plains (g_kathhound002 / 004), the Mandalorian and
        // Duros raiders' camp (dan14ad_mand01 / 02, dan14ad_duros01 / 03 / 04 at their POST_ spots,
        // with their footlocker), a second pack on the east trail (g_kathhound002 / 003), out to the
        // Grove (from14ce). Nobody in this module talks about the raiders: no lines
        map: 'm14ad', title: 'Dantooine: Sandral Grounds', at: [336.5, 150], face: [1, 0], allies: ['carth', 'bastila'], people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Drive off the kath hounds on the plains', trigger: [418, 120, 8],
            spawn: [['kathHound', 425.78, 117.84], ['kathHound', 430.02, 113.19], ['kathHound', 437.25, 113.07], ['kathHoundB', 437.56, 106.02]] },
          { type: 'clear', obj: 'Attack the raider camp', trigger: [466, 117, 7],
            spawn: [['mando', 474.7, 117.19], ['mandoBlade', 469.88, 118.87], ['duros', 480.54, 119.52], ['duros', 480.77, 117.15],
              ['duros', 478.36, 111.72], ['duros', 470.88, 113.14]] },
          { type: 'interact', obj: "Search the raiders' camp", at: [477.9, 108.4], r: 2, label: 'FOOTLOCKER' },
          { type: 'clear', obj: 'Fight through the hounds on the east trail', trigger: [505, 110, 7],
            spawn: [['kathHoundB', 505.84, 111.77], ['kathHoundB', 508.71, 111.39], ['kathHound', 505.2, 106.76]] },
          { type: 'exit', obj: 'Follow the raiders to the Grove', at: [530, 152], r: 2 },
        ],
      },
      {
        // dan_m14ac, the Grove: Sherruk (dan14_sherruk, spawned at POST_dan14_sherruk) holds the east
        // entrance with the placed raiders (dan14ac_mand01 / 02, dan14ac_duros01 / 02); he speaks,
        // then fights (dan14_sherruk). Juhani's maddened kath hounds in the middle. Juhani by the old
        // tree attacks without a word (dan14_cutjuh is a silent cutscene); beaten, she talks
        // (dan14_juhani from E54: the talk-down path) and leaves for the Enclave (dan14ac_wp_juhani_01)
        map: 'm14ac', title: 'Dantooine: The Grove', at: [371.28, 350.55], face: [-1, 0], allies: ['carth', 'bastila'],
        doors: {}, locked: [],
        steps: [
          { type: 'boss', obj: 'Defeat Sherruk', boss: 'sherruk', at: [359.55, 353.89], face: [1, 0], trigger: [363, 353, 7],
            say: [{ d: 'dan14_sherruk', who: 'Sherruk', e: [0, 1] }],
            spawn: [['mandoBlade', 362.33, 360.16], ['mando', 360.15, 350.8], ['duros', 357.07, 356.18], ['duros', 358.05, 351.52]] },
          { type: 'clear', obj: 'Clear the maddened hounds', trigger: [372, 400, 8],
            spawn: [['kathHoundB', 373.05, 406.14], ['kathHound', 373.69, 408.75], ['kathHound', 376.51, 405.09],
              ['kathHound', 370.87, 398.47], ['kathHound', 385.16, 397.13]] },
          { type: 'boss', obj: 'Face the darkness in the Grove', boss: 'juhani', fromNpc: 'dan14_juhani', at: [441.39, 380.16], face: [-1, 0],
            trigger: [434, 380, 7] },
          // she kneels and gives up: the beaten boss fades, Juhani stands where KOTOR put her and talks
          { type: 'scene', obj: 'Talk to Juhani',
            actions: [['wait', 2.5], ['clearDead'], ['spawn', 'dan14_juhani'], ['face', 'dan14_juhani', 'player'],
              ['say', [{ d: 'dan14_juhani', who: 'Juhani', e: [54, 62, 63, 3, 7, 10, 11, 21, 22, 32, 33, 44, 45, 47] }]],
              ['walk', 'dan14_juhani', 427.14, 383.42, 1.4, false]] },
          { type: 'exit', obj: 'Return to the Enclave', at: [379.9, 384.26], r: 2 },
        ],
      },
    ],
  },
  dantFeud: {
    name: 'Dantooine: The Sandral Feud', blurb: "Nurik Sandral's estate: his security droids, Rahasia's plea, Shen Matale in the cell",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_enclave.mp3', par: 540,
    parts: [
      {
        // danm16, the Sandral estate as KOTOR places it: Nurik (dan16_nurik) in the entry hall, the
        // plot door behind him (dan16_door05), Rahasia (dan16_rahasia001) in the east rooms, Shen
        // (dan16_shen) in the locked cell (dan16_door06), the security droids (dan16_room1-4,
        // dan16_sent1 / 2) at their own spots, Rahasia's key to the rear door (dan16_door07, E10),
        // out the back to the Sandral grounds (from14db)
        map: 'm16aa', title: 'Dantooine: The Sandral Estate', at: [45.4, 32.3], face: [0, 1], allies: ['bastila', 'carth'], people: true,
        doors: { e0: [45.41, 44.05, 0], c0: [37.91, 53.24, 0], r0: [27.21, 63.94, -1.57] },
        locked: [],
        steps: [
          { type: 'scene', obj: 'Speak with Nurik Sandral', trigger: [45.4, 36, 4],
            actions: [['face', 'dan16_nurik', 'player'], ['say', [{ d: 'dan16_nurik', e: [33, 35, 36, 37, 38] }]]] },
          { type: 'interact', obj: 'Slip into the estate', at: [45.4, 41.8], r: 1.8, label: 'ESTATE DOOR', opens: ['e0'] },
          { type: 'clear', obj: 'The security droids turn on you', trigger: [45.4, 48, 4],
            spawn: [['warDroid', 34.3, 48.6], ['warDroid', 56.5, 48.6], ['warDroid', 44.8, 56.1]] },
          { type: 'scene', obj: 'Find Rahasia', trigger: [55, 58, 4],
            actions: [['spawn', 'dan16_rahasia001'], ['face', 'dan16_rahasia001', 'player'],
              ['say', [{ d: 'dan16_rahasia', who: 'Rahasia Sandral', e: [18, 23, 28, 30, 0, 10, 1] }]]] },
          { type: 'clear', obj: 'Clear the droids in the east wing', trigger: [60, 66, 5],
            spawn: [['warDroid', 58.7, 57.8], ['warDroid', 61.7, 73.0], ['warDroid', 59.1, 76.5]] },
          { type: 'clear', obj: 'Clear the west wing', trigger: [31, 72, 6],
            spawn: [['warDroid', 28.8, 80.4], ['warDroid', 32.0, 70.7], ['warDroid', 28.9, 75.1], ['warDroid', 30.0, 86.2], ['warDroid', 21.8, 71.5]] },
          { type: 'interact', obj: "Open Shen's cell", at: [37.9, 51.4], r: 1.8, label: 'CELL DOOR', opens: ['c0'] },
          { type: 'scene', obj: 'Talk to Shen Matale',
            actions: [['spawn', 'dan16_shen'], ['face', 'dan16_shen', 'player'],
              ['say', [{ d: 'dan16_shen', who: 'Shen Matale', e: [14, 16, 17, 18, 0, 13] }]]] },
          { type: 'clear', obj: "Fight off Nurik's last droids", opens: ['r0'],
            spawn: [['warDroid', 44.7, 58.2], ['warDroid', 46.7, 66.6]] },
          { type: 'exit', obj: 'Take Shen out the rear door', at: [20.3, 64.0], r: 1.8 },
        ],
      },
    ],
  },
  dantCave: {
    name: 'Dantooine: Crystal Cave', blurb: "The kinrath cave north of the Enclave, its brood, and the crystals by a dead Mandalorian",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_enclave.mp3', par: 360,
    parts: [
      {
        // danm14ae, the crystal cave: KOTOR's kinrath (c_kinrath001 at the wp_ambient spots) along the
        // tunnel and around the egg clutches, a dead Mandalorian (dan14_deadman) and the lightsaber
        // crystals (sabercrystal*). The matriarch is the mod's
        map: 'm14ae', title: 'Dantooine: Crystal Cave', at: [15.3, 152.9], face: [1, 0.4], allies: ['bastila'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Push into the kinrath tunnel', trigger: [52, 165, 8],
            spawn: [['kinrath', 61.4, 167.6], ['kinrath', 57.3, 166.5], ['kinrath', 63.5, 170.2]] },
          { type: 'clear', obj: 'Clear the tunnel mouth', trigger: [88, 188, 8],
            spawn: [['kinrath', 94.4, 193.4], ['kinrath', 94.8, 190.7], ['kinrath', 98.0, 191.8]] },
          { type: 'boss', obj: 'Kill the kinrath matriarch at the nest', boss: 'kinrathQueen', at: [115, 190], face: [-1, 0], trigger: [104, 189, 7],
            spawn: [['kinrath', 109.4, 198.1], ['kinrath', 115.3, 197.3], ['kinrath', 118.7, 183.9], ['kinrath', 113.8, 183.4]] },
          { type: 'interact', obj: 'Take a lightsaber crystal', at: [110.0, 191.9], r: 2, label: 'LIGHTSABER CRYSTAL', exit: true,
            then: [{ d: 'dan_crystal01', who: 'Crystal Cave', e: [0] }] },
        ],
      },
      {
        // before the Council again: the saber is built, Juhani is back, the training is done (dan13_zhar
        // E64 / E20, dan13_vandar E117). Then what you and Bastila dreamed of: the ruins (E6-15)
        map: 'm13aa', title: 'Dantooine: Before the Council', at: [94.1, 43.7], face: [0.6, -0.8], allies: ['bastila', 'carth'], people: true,
        doors: { h0: [215.92, 46.31, -3.14], h1: [243.03, 75.49, -1.57], h2: [215.92, 104.67, 0] },
        locked: ['h0', 'h1', 'h2'],
        steps: [
          { type: 'scene', obj: 'Return to the Jedi Council', trigger: [98, 38, 5],
            actions: [['face', 'dan13_vandar', 'player'], ['face', 'dan13_vrook', 'player'], ['face', 'dan13_zhar', 'player'], ['face', 'dan13_dorak', 'player'],
              ['say', [{ d: 'dan13_zhar', who: 'Zhar Lestin', e: [64, 20] }, { d: 'dan13_vandar', who: 'Vandar Tokare', e: [117, 6, 7, 8, 9, 10, 15] }]]] },
          { type: 'exit', obj: 'Set out for the ruins', at: [82.1, 123.8], r: 2 },
        ],
      },
    ],
  },
  dantRuins: {
    name: 'Dantooine: The Star Map', blurb: "The ancient ruins: the Builders' Overseer droid, the proving grounds, the Star Map, an ambush on the way out",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_enclave.mp3', par: 540,
    parts: [
      {
        // danm15, the ruins: the Overseer (dan15_ancientdrd) in the crossroads speaks through
        // Bastila (dan15_ancientdrd E17 on), the guardian droids (dan15_guarda / guardb) in the east
        // and west proving grounds by their consoles (dan15_compb / compw), the sealed door
        // (man15_door03) opens when both are done (E0), the Star Map (dan15_starmap) and what Bastila
        // reads in it (dan15_bastila). The Dark Jedi ambush on the way out is the mod's
        map: 'm15aa', title: 'Dantooine: The Star Map', at: [147.6, 94.8], face: [0, 1], allies: ['bastila', 'carth'], people: true,
        doors: { s0: [147.46, 145.06, 0] },
        locked: [],
        steps: [
          { type: 'scene', obj: 'Approach the ancient droid', trigger: [147.5, 129, 3],
            actions: [['face', 'dan15_ancientdrd', 'player'],
              ['say', [{ d: 'dan15_ancientdrd', who: 'Overseer', e: [17] }, { d: 'dan15_ancientdrd', e: [19] },
                { d: 'dan15_ancientdrd', who: 'Overseer', e: [21, 24] }, { d: 'dan15_ancientdrd', e: [25] },
                { d: 'dan15_ancientdrd', who: 'Overseer', e: [7, 9, 10] }]]] },
          { type: 'clear', obj: 'Survive the west proving ground', trigger: [126, 135.5, 5],
            spawn: [['spyderDroid', 116.3, 141.3], ['spyderDroid', 117.4, 131], ['spyderDroid', 110.5, 135.5]] },
          { type: 'interact', obj: 'Solve the west console', at: [108.6, 135.1], r: 2, label: 'ANCIENT CONSOLE' },
          { type: 'clear', obj: 'Survive the east proving ground', trigger: [168, 135.5, 5],
            spawn: [['spyderDroid', 180.5, 135.2], ['spyderDroid', 177, 131], ['spyderDroid', 177, 140]] },
          { type: 'interact', obj: 'Solve the east console', at: [184.6, 135.6], r: 2, label: 'ANCIENT CONSOLE' },
          { type: 'scene', obj: 'Return to the Overseer', trigger: [147.5, 133, 6], opens: ['s0'],
            actions: [['face', 'dan15_ancientdrd', 'player'], ['say', [{ d: 'dan15_ancientdrd', who: 'Overseer', e: [0] }]]] },
          { type: 'interact', obj: 'Study the Star Map', at: [148.0, 187.5], r: 2.2, label: 'STAR MAP',
            then: [{ d: 'dan15_bastila', e: [2, 3, 7, 8, 10, 11] }] },
          { type: 'boss', obj: 'Dark Jedi! Fight your way out', boss: 'darkJediBoss', at: [147.5, 112], face: [0, 1], trigger: [147.5, 150, 4],
            spawn: [['darkJedi', 144.5, 110], ['darkJediF', 150.5, 110]] },
          { type: 'exit', obj: 'Leave the ruins', at: [147.5, 97.5], r: 2 },
        ],
      },
      {
        // the Council hears about the Star Map (dan13_vandar E54-61), confers, and sends you after the
        // other four (E63-83). Juhani asks to come along
        map: 'm13aa', title: "Dantooine: The Council's Mission", at: [94.1, 43.7], face: [0.6, -0.8], allies: ['bastila', 'carth'], people: true,
        cast: [JUHANI([100.2, 34.2], [0.9, -0.4])],
        doors: { h0: [215.92, 46.31, -3.14], h1: [243.03, 75.49, -1.57], h2: [215.92, 104.67, 0] },
        locked: ['h0', 'h1', 'h2'],
        steps: [
          { type: 'scene', obj: 'Tell the Council about the Star Map', trigger: [98, 38, 5],
            actions: [['face', 'dan13_vandar', 'player'], ['face', 'dan13_vrook', 'player'], ['face', 'dan13_zhar', 'player'], ['face', 'dan13_dorak', 'player'],
              ['say', [{ d: 'dan13_vandar', own: 'Vandar Tokare', e: [54, 59, 60, 61] }]], ['wait', 1.2],
              ['say', [{ d: 'dan13_vandar', own: 'Vandar Tokare', e: [63, 64, 65, 66, 67, 68, 71, 72, 73, 74, 76, 77, 78, 79, 80, 82, 83, 1] }]]] },
          // (user) the ship in the Enclave's hangar (k_dan_ebon_hawk_transition), not the door out to the plains (from14a)
          { type: 'exit', obj: 'Board the Ebon Hawk', at: [187.2, 75.2], r: 2.5 },
        ],
      },
    ],
  },
  yavin: {
    name: 'Yavin Station', blurb: "Suvam Tan's shop in orbit over Yavin IV, and the Trandoshan mercenaries who come to collect",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_sewers.mp3', par: 240,
    parts: [
      {
        // liv_m99aa (the area is m50aa), the Rodian trader's station. Suvam Tan answers the door from inside and lets you in
        // (yav47_suvam E202, E203, E207, E211, E212, E214); in the shop he sizes you up (E130, E131) when the Trandoshans he
        // works for are suddenly there (E9, E10, E13: yav47_trand01, they came in on their stealth units), two at his
        // counter (trand201 / trand202), two at the airlock behind you (trand206 / trand207). Afterwards his thanks and
        // his special stash (E14, E16, E17). Only this visit (user: "just meet Suvam Tan and fight the mercenaries")
        map: 'm50aa', title: 'Yavin Station', at: [7.1, 62], face: [0, 1], allies: ['bastila', 'carth'], people: true,
        doors: { a0: [7.209, 69.522, 0] },
        locked: ['a0'],
        steps: [
          { type: 'scene', obj: 'Signal the station', trigger: [7.1, 66, 3.5], opens: ['a0'],
            actions: [['say', [{ d: 'yav47_suvam', own: 'Suvam Tan', tag: 'yav47_suvam', e: [202, 203, 207, 211, 212, 214] }]]] },
          { type: 'scene', obj: 'Meet Suvam Tan', trigger: [10, 89, 4],
            actions: [['face', 'yav47_suvam', 'player'], ['say', [{ d: 'yav47_suvam', own: 'Suvam Tan', tag: 'yav47_suvam', e: [130, 131] }]]] },
          { type: 'clear', obj: 'Fight off the Trandoshan mercenaries',
            say: [{ d: 'yav47_suvam', own: 'Suvam Tan', tag: 'yav47_suvam', e: [9] }, { d: 'yav47_suvam', e: [10, 13] }],
            spawn: [['trandoBlade', 3.255, 91.97], ['trandoBlade', 10.529, 92.349], ['trandoGun', 7.584, 78.697], ['trandoGun', 4.579, 78.571]] },
          { type: 'scene', obj: 'Talk to Suvam Tan', exit: true,
            actions: [['face', 'yav47_suvam', 'player'], ['say', [{ d: 'yav47_suvam', own: 'Suvam Tan', tag: 'yav47_suvam', e: [14, 16, 17] }]]] },
        ],
      },
    ],
  },
  manAhto: {
    name: 'Manaan: Ahto City', blurb: "Roland Wann's bargain at the Republic Embassy, then the Sith hangar on the docks and their speeder to the base",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_ahto.mp3', par: 360,
    parts: [
      {
        // man_m26ae, East Central, as KOTOR plays it: in from West Central (from26c), a Sith soldier
        // and a Republic one trading threats on the plaza (man26_sithsolar, both squads standing by),
        // then the Republic Embassy: Roland Wann wants the stolen droid's data back from the Sith
        // base before he says a word about the ruins, and of his leads gives you the Sith hangar
        // passcard (man26_repdip). Selkath law: no fighting in Ahto City
        map: 'm26ae', title: 'Manaan: Ahto City, East Central', at: [16.2, 1.0], face: [1, 0], allies: ['bastila', 'juhaniAlly'], people: true,
        doors: {
          e3: [77.624, 81.942, 0], e5: [40.656, 95.815, 1.5708], e6a: [20.658, 45.0, -1.5708], e6b: [20.658, 39.0, -1.5708],
          e6c: [5.824, 39.0, 1.5708],
        },
        locked: ['e3', 'e5', 'e6a', 'e6b', 'e6c'],
        steps: [
          { type: 'scene', obj: 'Cross the plaza', trigger: [30, 0, 5],
            actions: [['face', 'man26_sithsolar', 'man26_repsolar'], ['face', 'man26_repsolar', 'man26_sithsolar'],
              ['say', [{ d: 'man26_sithsolar', e: [7, 8, 9, 10, 11, 12, 13] }]]] },
          { type: 'scene', obj: 'Find the Republic Embassy', trigger: [80.5, 71, 4],
            // KOTOR (man26_repdip): the Star Map has a price; the droid, the Sith embassy, the hangar
            // the visiting Sith masters use, and the spy's passcard to it
            actions: [['face', 'man26_repdip', 'player'],
              ['say', [{ d: 'man26_repdip', who: 'Roland Wann', e: [0, 12, 13, 17, 19, 20, 23, 73, 74, 75, 76] }]]] },
          { type: 'exit', obj: 'Head for the docking bay', at: [10.5, -2.1], r: 2.5 },
        ],
      },
      {
        // man_m26ad, the Docking Bay: the hangar the Selkath gave the Sith (man26ad_door01 / door02,
        // the second locked: the spy's passcard), its guards (g_darkjedi01 and the g_sithtroop
        // squad, hostile in the module), the landspeeder over the water to the Sith base
        // (lndspdr1, man26_speed). Next: the base itself (manaan)
        map: 'm26ad', title: 'Manaan: Docking Bay', at: [339, 201], face: [0, -1], allies: ['bastila', 'juhaniAlly'], people: true,
        doors: { h1: [424.078, 178.325, 2.8797], h2: [421.356, 168.169, 2.8797] },
        locked: [],
        steps: [
          { type: 'interact', obj: 'Open the Sith hangar with the passcard', at: [422.9, 174.5], r: 2, label: 'SITH HANGAR', opens: ['h2'] },
          { type: 'boss', obj: 'Take the Sith hangar', boss: 'darkJediBoss', at: [419.6, 156.1], face: [0, 1], trigger: [421, 163, 5],
            spawn: [['sithAgent', 407.0, 164.0], ['sithAgent', 416.3, 149.2], ['sithAgent', 402.8, 151.9], ['sithAgent', 434.7, 154.4]] },
          { type: 'interact', obj: 'Take the speeder to the Sith base', at: [424.9, 146.5], r: 2.5, label: 'SPEEDER', exit: true,
            then: [{ d: 'man26_speed', who: 'Speeder', e: [0, 2] }] },
        ],
      },
      {
        // meanwhile (STUNT_14): Malak sends his apprentice after Bastila. KOTOR plays it once Calo Nord is
        // dead; here Bandon comes first, so only Bandon's orders
        map: 'm40ad', title: 'Meanwhile, aboard the Leviathan', at: [175, 55.1], face: [1, 0], allies: [], meanwhile: true,
        cast: [MALAK('stunt14_malak', [284.1, 55], [-1, 0.2]), SAUL('stunt14_saul', [281.6, 57.6], [0.6, -0.6]),
          one('stunt14_bandon', 'n_darthband', [280.9, 54.6], [1, 0], { head: 'darthband_h' }), OFFICER('officer1', [293.5, 49.7], [0, 1]), OFFICER('officer2', [282.9, 60.9], [0, -1])],
        steps: [
          { type: 'scene', obj: 'Meanwhile, aboard the Leviathan', exit: true,
            actions: [['wait', 0.2], ['say', [{ d: 'stunt14', shots: true, e: [9, 14, 15] }]]] },
        ],
      },
    ],
  },
  manaan: {
    name: 'Manaan: Sith Base', blurb: 'Infiltrate the Sith embassy base, end the Selkath training, take their data',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_sithbs.mp3', par: 540,
    parts: [
      {
        // man_m27aa, the Sith base under the embassy, as KOTOR plays it: the security officer at the
        // desk sees through you and calls the diplomat over (man27_sithlieu); the alarm sends them and
        // the lobby war droids at you. Then the module's own guards: the Dark Jedi room, the Mark IV
        // pair behind the force field, the heavy troopers of the east corridor and barracks. Shasa and
        // her fellow Selkath apprentices (neutral) want proof the Sith are lying (man27_shasa); the
        // practice droids, then the Dark Jedi Master and his two loyal apprentices (man27_sithmas).
        // His datapad in the footlocker is the proof: Shasa's group leaves to warn Ahto City, and you
        // go back out the way you came in (the lift, to26b)
        map: 'm27aa', title: 'Manaan: Sith Base', at: [110, 35.5], face: [1, 0], allies: ['bastila', 'juhaniAlly'],
        people: true, skip: ['man27_diesel'],
        doors: {
          d40: [101.5, 35.57, 1.57], d18: [113.8, 26.23, 0], d19: [120.15, 35.56, 1.57], d5: [135.16, 39.87, 0],
          d3: [149.14, 18.81, 0], d35: [149.14, 3.88, 0], d4: [152.39, 11.34, 1.57], d10: [164.4, 11.34, 1.57],
          d29: [177.2, 11.32, 1.57], d11: [189.99, 11.34, 1.57], d36: [189.99, -11.16, 1.57], d32: [177.3, -50.17, 1.57],
          d16: [211.04, 32.06, 1.57], d15: [231.88, 32.06, 1.57], d13: [214.86, 23.81, 0], d37: [223.11, 6.79, 1.57],
          d28: [240.13, 15.05, 0], d12: [240.13, 2.95, 0], d17: [240.14, -6.83, 0], d14: [240.14, -28, 0],
        },
        locked: [],
        steps: [
          { type: 'scene', obj: 'Get past the security desk',
            // KOTOR (man27_sithlieu): the passcard is out of date; she calls Commander Grann, the
            // diplomat, over from the lift (post_man27_sithdip), and he sets the droids on you
            actions: [['face', 'man27_sthlieu', 'player'],
              ['say', [{ d: 'man27_sithlieu', who: 'Sith Security Officer', e: [0, 12, 3] }]],
              ['walk', 'man27_sithdip', 106.3, 36.0, 1.6], ['face', 'man27_sithdip', 'man27_sthlieu'], ['face', 'man27_sthlieu', 'man27_sithdip'],
              ['say', [{ d: 'man27_sithlieu', who: 'Sith Security Officer', e: [7] }, { d: 'man27_sithlieu', e: [8] },
                { d: 'man27_sithlieu', who: 'Sith Security Officer', e: [9] }, { d: 'man27_sithlieu', e: [10] }]]] },
          { type: 'clear', obj: 'Fight off the security detail',
            from: [['sithOfficerF', 'man27_sthlieu'], ['sithOfficer', 'man27_sithdip'], ['warDroid', 'pman_sithwara'], ['warDroid', 'pman_sithwarb'],
              ['warDroid', 'pman_sithwarc'], ['warDroid', 'pman_sithward']],
            then: [{ d: 'man27_alarm', who: 'Base Alarm', e: [0] }],
            opens: ['d19', 'd3'] },
          // the Dark Jedi room (darkjedim, g_darkjedi01, darkjedif: all Dark_Jedi_Male_01 in the .git)
          { type: 'clear', obj: 'Face the Dark Jedi', trigger: [149, 16, 4],
            spawn: [['darkJedi', 144.74, 11.57], ['darkJedi', 143.99, 8.79], ['darkJedi', 143.55, 13.93]],
            opens: ['d4', 'd10', 'd29'] },
          { type: 'clear', obj: 'Destroy the Mark IV assault droids', trigger: [180, 11, 5],
            spawn: [['mkFour', 185.68, 7.49], ['mkFour', 184.78, 15.2]], opens: ['d11'] },
          // man27_sht03 patrols the east corridor; G_SITHTROOP03 and the grenadier hold the east barracks
          { type: 'clear', obj: 'Break out of the east corridor', trigger: [194, 8, 5],
            // d13 here too: the way to the Selkath runs through it
            spawn: [['trooperLead', 193.1, -8.5], ['trooperLead', 187.0, -7.7], ['trooper', 182.5, -16.5]], opens: ['d16', 'd15', 'd13'] },
          { type: 'scene', obj: 'Find the missing Selkath', trigger: [233.5, 33, 3],
            // KOTOR (man27_shasa, man27aa_init01): the apprentices nearly raise the alarm, then Shasa
            // defends the Sith; Bastila brings up Taris, and Shasa gives you time to find proof
            actions: [['face', 'man27_shasa', 'player'], ['face', 'man27_seljed1', 'player'],
              ['say', [{ d: 'man27_shasa', e: [2, 3, 4] }, { d: 'man27_shasa', who: 'Shasa', e: [5, 9, 10, 11, 18, 19] },
                { d: 'man27_shasa', e: [20, 52] }, { d: 'man27_shasa', who: 'Shasa', e: [21, 37, 49, 50] }]]],
            opens: ['d28'] },
          // the training floor's practice droids (g_probedroid01, hostile)
          { type: 'clear', obj: 'Get through the practice room', trigger: [240, 12, 4],
            spawn: [['warDroid', 239.65, 8.25], ['warDroid', 239.0, 10.7]], opens: ['d12', 'd17'] },
          // KOTOR (man27_sithmas): the master knows you from Taris; Malak wants you dead, and his two
          // loyal apprentices (man27_seljed4 / seljed8) ask to fight beside him
          { type: 'boss', obj: 'Defeat the Dark Jedi Master', boss: 'sithMaster', fromNpc: 'man27_sithmas', at: [240.55, -22.3], face: [0, 1],
            trigger: [240, -12, 4],
            say: [{ d: 'man27_sithmas', e: [2, 3, 4, 5] }],
            from: [['selkath', 'man27_seljed4'], ['selkathH', 'man27_seljed8']], opens: ['d14'] },
          { type: 'interact', obj: "Search the master's footlocker", at: [237.8, -35.9], r: 2, label: 'FOOTLOCKER' },
          { type: 'scene', obj: 'Bring the datapad to Shasa', trigger: [238.5, 24, 4],
            // KOTOR (man27_shasa): the master's own datapad convinces them; they leave the embassy
            // to warn Ahto City
            actions: [['face', 'man27_shasa', 'player'],
              ['say', [{ d: 'man27_shasa', who: 'Shasa', e: [0] }, { d: 'man27_shasa', e: [22] }, { d: 'man27_shasa', who: 'Shasa', e: [23, 24] },
                { d: 'man27_shasa', e: [25] }, { d: 'man27_shasa', who: 'Shasa', e: [26] }, { d: 'man27_shasa', e: [29] },
                { d: 'man27_shasa', who: 'Shasa', e: [27] }]],
              ['walk', 'man27_shasa', 231.0, 32.0, 1.6, false], ['walk', 'man27_seljed1', 231.0, 31.0, 1.6, false],
              ['walk', 'man27_seljed2', 231.0, 33.0, 1.6, false], ['walk', 'man27_seljed3', 231.0, 32.0, 1.6], ['wait', 0.6],
              ['remove', 'man27_shasa'], ['remove', 'man27_seljed1'], ['remove', 'man27_seljed2'], ['remove', 'man27_seljed3']] },
          { type: 'exit', obj: 'Leave the base by the lift', at: [98.5, 34.5], r: 2.5 },
        ],
      },
    ],
  },
  hrakert: {
    name: 'Manaan: Hrakert Station', blurb: 'The silent rift station, its crazed crew, its droids gone rogue, the airlock out to the sea',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_hrakert.mp3', par: 600,
    parts: [
      {
        // man_m28aa, Hrakert Station, as KOTOR plays it: the last mercenary hiding behind the dock
        // door tells what happened (man28_merc); the patrol droids gone rogue in the east corridor
        // (man28_pdroid), the insane Selkath crew (man28_inssel) in the research wing, the south lab
        // and the west wing, a dead Jedi among them (man28_deadjed), the assault droids in the labs
        // (man28_adroid), the heavy sentry droid (man28_shield), a survivor locked in a locker
        // (man28_sur1) next to the environment suit, the south corridor droids (man28_pdroid3), and
        // the east airlock out to the sea floor (man28_airlock): the chapter ends there (user). The way back
        // to the sub, past Darth Bandon, is the Rift chapter's last part
        map: 'm28aa', title: 'Manaan: Hrakert Station', at: [131.87, 196.83], face: [0, -1], allies: ['bastila', 'juhaniAlly'],
        people: ['man28_merc'],
        doors: HRAKERT_DOORS, locked: HRAKERT_LOCKED,
        steps: [
          { type: 'scene', obj: 'Find out why the station went silent', trigger: [133.5, 183, 3],
            // the dead Jedi lies in the research wing; the mercenary (man28_merc) begs you to leave
            actions: [['spawn', 'man28_deadjed'], ['die', 'man28_deadjed'], ['face', 'man28_merc', 'player'],
              ['say', [{ d: 'man28_merc', who: 'Mercenary', e: [9, 10, 11, 12, 13, 14, 15, 16, 28, 29, 30] }]]],
            opens: ['m0', 'd17'] },
          { type: 'clear', obj: 'Take down the patrol droids', trigger: [188.7, 164, 4],
            spawn: [['warDroid', 188.8, 156.7], ['warDroid', 187.4, 134.9]], opens: ['d0'] },
          { type: 'clear', obj: 'Clear the research wing', trigger: [176, 129, 5],
            spawn: [['selkathCrazed', 164.34, 129.4], ['selkathCrazed', 166.44, 128.92], ['selkathCrazed', 160.85, 128.52], ['selkathCrazed', 164.99, 124.31]] },
          { type: 'interact', obj: 'Search the fallen Jedi', at: [165.55, 121.62], r: 2, label: 'FALLEN JEDI', opens: ['d1'] },
          { type: 'clear', obj: 'Fight through the labs', trigger: [150, 126, 5],
            spawn: [['warDroid', 145.96, 121.27], ['warDroid', 145.8, 131.28]], opens: ['d2', 'd18'] },
          { type: 'clear', obj: 'Clear the south lab', trigger: [130, 113, 5],
            spawn: [['selkathCrazed', 126.4, 104.38], ['selkathCrazed', 128.33, 107.31], ['selkathCrazed', 129.84, 104.18], ['selkathCrazed', 131.16, 104.68]],
            opens: ['d3', 'd4'] },
          { type: 'boss', obj: 'Destroy the heavy sentry droid', boss: 'shieldDroid', at: [99.95, 127.41], face: [0.83, -0.56], trigger: [109, 126, 4],
            opens: ['d5', 'd9'] },
          { type: 'scene', obj: 'Search the locker room', trigger: [102, 113, 3.5],
            // KOTOR (man28_sur1): the survivor won't leave the locker he sealed himself into
            actions: [['say', [{ d: 'man28_sur1', who: 'Survivor', e: [0, 13, 2, 9, 10] }]]] },
          { type: 'interact', obj: 'Take the environment suit', at: [99.8, 106.5], r: 2, label: 'ENVIRONMENT SUIT' },
          { type: 'clear', obj: 'Break through the west wing', trigger: [90, 110, 5],
            spawn: [['selkathCrazed', 87.16, 112.91], ['selkathCrazed', 86.3, 104.26], ['selkathCrazed', 70.05, 113.2], ['selkathCrazed', 72.71, 115.88],
              ['selkathCrazed', 85.7, 103.49], ['selkathCrazed', 88.5, 111.3]], opens: ['d10'] },
          { type: 'clear', obj: 'Push down the south corridor', trigger: [85, 92, 4],
            spawn: [['warDroid', 86.4, 87.2], ['warDroid', 142.7, 87.2]], opens: ['d7', 'd15'] },
          { type: 'clear', obj: 'Reach the east airlock', trigger: [135.6, 79, 4],
            spawn: [['selkathCrazed', 133.16, 73.08], ['selkathCrazed', 134.76, 77.16]] },
          { type: 'interact', obj: 'Cycle the airlock', at: [135.6, 71.1], r: 2, label: 'AIRLOCK', exit: true,
            then: [{ d: 'man28_airlock', who: 'Airlock Control', e: [2, 4, 5] }] },
        ],
      },
    ],
  },
  manRift: {
    name: 'Manaan: The Hrakert Rift', blurb: 'The survivors of kolto control, the harvester at the Rift, the Star Map, and Malak\'s apprentice waiting on the way out',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_hrakert.mp3', par: 480,
    parts: [
      // (user) no sea floor walk (man_m28ab, the firaxa trench): Hrakert's airlock leads straight into kolto control
      {
        // man_m28ac, Kolto Control, as KOTOR plays it: in at the sea floor door (from28bn), the insane
        // Selkath (man28_inssel), Kono Nolan and Sami sealed behind the force field (man28ac_force01).
        // Kono panics and starts the chamber's depressurization (man28_sur3, man28_warn); the manual
        // override at the panel (man28ac_comp01). Then their story: the giant firaxa in the Rift that
        // screamed the Selkath mad, the toxin, and Sami's other way: overload the harvester. Out the
        // airlock to the Rift (28c, man28_airlock)
        map: 'm28ac', title: 'Manaan: Kolto Control', at: [256, 110.1], face: [-1, 0], allies: ['bastila', 'juhaniAlly'],
        people: ['man28_sur3', 'man28_sur4'],
        doors: { ff: [217.036, 99.873, -3.1415], cn: [261.613, 109.879, -1.5708], cs: [235.57, 145.662, -1.5708], c: [216.959, 73.507, -3.1415] },
        locked: ['cn', 'cs', 'c'],
        steps: [
          { type: 'clear', obj: 'Clear the crazed Selkath', trigger: [248, 107, 7],
            spawn: [['selkathCrazed', 241.3, 102.3], ['selkathCrazed', 242.6, 101.0], ['selkathCrazed', 241.4, 100.4],
              ['selkathCrazed', 239.7, 101.5]] },
          { type: 'scene', obj: 'Find the survivors', trigger: [217, 102.5, 3],
            actions: [['face', 'man28_sur3', 'player'], ['face', 'man28_sur4', 'player'],
              ['say', [{ d: 'man28_sur3', e: [92, 100, 101, 102] }, { d: 'man28_warn', who: 'Station Computer', e: [9] }]]] },
          { type: 'interact', obj: 'Override the depressurization', at: [220.5, 107.0], r: 2, label: 'AIRLOCK CONTROL',
            then: [{ d: 'man28ac_comp01', who: 'Airlock Control', e: [0, 2, 3, 6, 7, 8] }], opens: ['ff'] },
          { type: 'scene', obj: 'Talk to the survivors', trigger: [217, 101.5, 3],
            // KOTOR (man28_sur3): Kono's apology, the monster in the Rift, the toxin and Sami's plan
            actions: [['face', 'man28_sur3', 'player'], ['face', 'man28_sur4', 'player'],
              ['say', [{ d: 'man28_sur3', who: 'Kono Nolan', e: [10] }, { d: 'man28_sur3', e: [11] }, { d: 'man28_sur3', who: 'Kono Nolan', e: [18, 20] },
                { d: 'man28_sur3', e: [21] }, { d: 'man28_sur3', who: 'Kono Nolan', e: [22] }, { d: 'man28_sur3', e: [23] },
                { d: 'man28_sur3', who: 'Kono Nolan', e: [24, 49, 50] }, { d: 'man28_sur3', e: [73, 74, 55, 56, 57] }]]] },
          // the Selkath from the south rooms (the module's second inssel group) come at the noise
          { type: 'clear', obj: 'Hold off the Selkath from the south rooms',
            spawn: [['selkathCrazed', 215.7, 134.5], ['selkathCrazed', 217.4, 135.8], ['selkathCrazed', 215.6, 135.6]] },
          { type: 'interact', obj: 'Cycle the airlock to the Rift', at: [217.3, 77.5], r: 2, label: 'AIRLOCK', exit: true,
            then: [{ d: 'man28_airlock', who: 'Airlock Control', e: [0, 1, 2, 3] }] },
        ],
      },
      {
        // man_m28ad, the Hrakert Rift, as KOTOR plays it: out of the airlock (from28c), the firaxa at
        // the Rift's edge (man28_firixa01 / 02), the harvester's control (man28d_comp, man28_puzzle):
        // overpressure the Hydrolium and the machine tears itself apart; the Progenitor calms and lets
        // you by (man28_safe) to the Star Map (man28_starmap). Back to the station door (from28d, man28_doorfb).
        // (user) no firaxa fights here (the two at the Rift's edge, the brood at the harvester): the machine route only
        map: 'm28ad', title: 'Manaan: Hrakert Rift', at: [82.5, 98.5], face: [0, 1], allies: ['bastila', 'juhaniAlly'],
        doors: { b: [82.369, 93.147, -3.1416] },
        locked: ['b'],
        steps: [
          { type: 'interact', obj: 'Overload the kolto harvester', at: [125.5, 106.5], r: 2, label: 'HARVESTER CONTROL',
            then: [{ d: 'man28_puzzle', who: 'Harvester Control', e: [0, 2, 14, 15, 9, 10, 11] }, { d: 'man28_safe', who: 'Hrakert Rift', e: [0] }] },
          { type: 'interact', obj: 'Reach the Star Map', at: [191.6, 108.4], r: 2.5, label: 'STAR MAP' },
          { type: 'exit', obj: 'Return to Hrakert Station', at: [74.0, 119.0], r: 2.5 },
        ],
      },
      {
        // back in man_m28aa through the east airlock (from28ae) with the Star Map: the droids in the south corridor,
        // then Darth Bandon waiting by the dock (man_k_h_bandon, wp_man28_bandon, Dark Jedi at enemy01b / 02b), and the
        // sub. In the Hrakert chapter this came straight after the airlock, before the Rift (user: fix the order)
        map: 'm28aa', title: 'Manaan: Hrakert Station, the Way Out', at: [135.6, 75.5], face: [0, 1], allies: ['bastila', 'juhaniAlly'],
        doors: HRAKERT_DOORS, locked: HRAKERT_LOCKED,
        steps: [
          { type: 'clear', obj: 'Head back to the sub', trigger: [165, 87, 4],
            spawn: [['warDroid', 178.5, 87.6], ['warDroid', 186.72, 97.58]] },
          { type: 'boss', obj: 'Defeat Darth Bandon', boss: 'bandon', at: [180.66, 173.29], face: [1, -0.5], trigger: [188.6, 165, 4],
            say: [{ d: 'man_k_h_bandon', e: [1, 2, 4, 5, 3] }],
            spawn: [['darkJedi', 179.9, 175.0], ['darkJedi', 179.9, 171.7]] },
          { type: 'exit', obj: 'Return to the sub', at: [131.7, 199], r: 2.5 },
        ],
      },
      {
        // meanwhile (STUNT_12): Saul Karath brings Malak the bounty hunter who saw you leave Taris
        map: 'm40ad', title: 'Meanwhile, aboard the Leviathan', at: [175, 55.1], face: [1, 0], allies: [], meanwhile: true,
        cast: [SAUL('stunt12_saul', [283.6, 56.8], [0.6, -0.8]), MALAK('stunt12_malak', [285.6, 54.8], [-1, 0.2]),
          one('stunt12_calonord', 'n_calonord', [282.7, 53.6], [1, 0.2]), OFFICER('officer1', [293.2, 49.6], [0, 1]), OFFICER('officer2', [282.8, 60.9], [0, -1])],
        steps: [
          { type: 'scene', obj: 'Meanwhile, aboard the Leviathan', exit: true,
            actions: [['wait', 0.2], ['say', [{ d: 'stunt12', shots: true, e: [6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21] }]]] },
        ],
      },
    ],
  },
  tatAnchorhead: {
    name: 'Tatooine: Anchorhead', blurb: "Malak's Dark Jedi waiting in the streets, then Yuka Laka's droid shop and HK-47",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_desert.mp3', par: 420,
    parts: [
      {
        // tat_m17aa, Anchorhead: in from the Czerka docking bay (tat17ab_tat17aa). KOTOR's three Dark
        // Jedi (tat17_darkjedi01-03) stand in the south street; the first speaks (tat17_darkjedi01
        // E1) and they attack. Then across town to Yuka Laka's droid shop (tat17ac_tat17aa)
        map: 'm17aa', title: 'Tatooine: Anchorhead', at: [95.2, 143.8], face: [1, -0.6], allies: ['bastila', 'carth'], people: true,
        skip: ['tat17_darkjedi02', 'tat17_darkjedi03'],
        doors: {}, locked: [],
        steps: [
          { type: 'boss', obj: "Malak's Dark Jedi are waiting", boss: 'darkJediBoss', fromNpc: 'tat17_darkjedi01', at: [150.7, 78.7], face: [0, 1],
            trigger: [148, 92, 9], say: [{ d: 'tat17_darkjedi01', e: [1] }],
            spawn: [['darkJedi', 152.3, 79.1], ['darkJediF', 149.3, 79.6]] },
          { type: 'exit', obj: "Go to Yuka Laka's droid shop", at: [225.0, 140.9], r: 2 },
        ],
      },
      {
        // tat_m17ac, the droid shop: Yuka Laka (tat17_08yuka_01) sells the HK-47 on the bench
        // (tat17_08hk47_01): his pitch (tat17_08yuka_01 E8 / 17 / 18), HK's own (tat17_08hk47_01), and
        // the after-sale exchange (E3-7, E11, E14). HK leaves the bench and joins the party
        map: 'm17ac', title: "Tatooine: Yuka Laka's Droid Shop", at: [4.5, -0.5], face: [-1, 0.6], allies: ['bastila'], people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Talk to Yuka Laka', trigger: [3, 1.5, 3],
            actions: [['face', 'tat17_08yuka_01', 'player'], ['say', [{ d: 'tat17_08yuka_01', who: 'Yuka Laka', e: [8, 17, 18] }]],
              ['face', 'tat17_08hk47_01', 'player'], ['say', [{ d: 'tat17_08hk47_01', who: 'HK-47', e: [0, 1, 18] }]],
              ['say', [{ d: 'tat17_08yuka_01', who: 'Yuka Laka', e: [3] }, { d: 'tat17_08yuka_01', e: [4] }, { d: 'tat17_08yuka_01', who: 'Yuka Laka', e: [5] },
                { d: 'tat17_08yuka_01', e: [6] }, { d: 'tat17_08yuka_01', who: 'Yuka Laka', e: [7] }, { d: 'tat17_08yuka_01', e: [11, 14] }]],
              ['remove', 'tat17_08hk47_01']] },
          { type: 'exit', obj: 'Head out to the Dune Sea with HK-47', at: [6.5, 3.6], r: 1.5, join: [['hk47', -3.9, 6.9]] },
        ],
      },
    ],
  },
  tatDunes: {
    name: 'Tatooine: The Dune Sea', blurb: 'Sand People ambushes in the open desert, Gamorrean hunters, the canyon camps up to the enclave gate',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_desert.mp3', par: 600,
    parts: [
      {
        // tat_m18aa, the Dune Sea: out of Anchorhead's gate (tat17aa_tat18aa). The Sand People
        // ambushes at KOTOR's own spots (tat18_wp_tuskam1-6, tuskam7-c), the Gamorrean hunters
        // (tat18_gurke / narka / ugzak spawn points), the Sand People guard post (g_tuskenmale003,
        // tat18_tusken09) at the way into their territory (tat18ab_tat18aa)
        map: 'm18aa', title: 'Tatooine: The Dune Sea', at: [37.2, 365.8], face: [1, -1], allies: ['hk47', 'bastila'], people: true,
        skip: ['g_tuskenmale003', 'tat18_tusken09', 'g_tuskenmale02'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Sand People ambush in the dunes', trigger: [140, 214, 14],
            spawn: [['tusken', 140.9, 213.9], ['tusken', 146.0, 215.4], ['tuskenG', 142.7, 220.1], ['tusken', 138.0, 218.7],
              ['tuskenG', 140.7, 226.3], ['tusken', 131.9, 221.3]] },
          { type: 'clear', obj: 'A second war party by the rocks', trigger: [131, 154, 12],
            spawn: [['tusken', 134.0, 150.1], ['tusken', 129.2, 148.5], ['tuskenH', 123.9, 154.2], ['tusken', 133.3, 153.9],
              ['tuskenG', 135.0, 157.7], ['tusken', 129.5, 155.5]] },
          { type: 'clear', obj: 'Gamorrean hunters', trigger: [281, 142, 12],
            spawn: [['gamorrean', 281.6, 135.5], ['gamorreanB', 281.2, 149.2], ['gamorreanC', 277.0, 146.1]] },
          { type: 'clear', obj: 'Break the Sand People guard post', trigger: [262, 88, 11],
            spawn: [['tusken', 260.7, 74.9], ['tusken', 266.2, 80.8], ['tuskenG', 263.5, 84.2], ['tusken', 258.5, 81.3], ['tuskenH', 255.5, 76.3]] },
          { type: 'exit', obj: 'Into Sand People territory', at: [261.0, 79.3], r: 2.5 },
        ],
      },
      {
        // tat_m18ab, Sand People territory: their camps at KOTOR's tat18_wp_tuskenc spots with the
        // gunner on the ridge (tat18_wp_tuskatk), the patrols at the tat18_tusken / tusken02 spots,
        // up to the enclave gate (tat20aa_tat18ab). The gate turrets aren't fighters here
        map: 'm18ab', title: 'Tatooine: Sand People Territory', at: [118.7, 285.0], face: [0, -1], allies: ['hk47', 'bastila'], people: true,
        skip: ['tat18_tusken', 'tat18_tusken02'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Raid the camp in the west canyon', trigger: [100, 234, 12],
            spawn: [['tusken', 100.7, 234.2], ['tusken', 96.6, 232.4], ['tuskenG', 96.9, 237.4], ['tuskenH', 128.5, 224.7]] },
          { type: 'clear', obj: 'Raid the camp by the dry wash', trigger: [107, 151, 12],
            spawn: [['tusken', 107.2, 149.3], ['tusken', 105.7, 154.0], ['tuskenG', 103.1, 150.8], ['tuskenH', 134.3, 133.1]] },
          { type: 'clear', obj: 'Raid the east camp', trigger: [190, 183, 12],
            spawn: [['tusken', 189.7, 181.5], ['tusken', 189.7, 185.3], ['tuskenG', 192.7, 182.5], ['tuskenG', 175.3, 157.0]] },
          { type: 'clear', obj: 'Fight up to the enclave gate', trigger: [160, 112, 14],
            spawn: [['tusken', 160.6, 117.7], ['tuskenG', 116.9, 102.0], ['tusken', 190.0, 98.5], ['tusken', 153.5, 87.3],
              ['tuskenH', 173.8, 76.9], ['tusken', 134.5, 62.0]] },
          { type: 'exit', obj: 'Reach the Sand People enclave', at: [155.2, 30.5], r: 2.5 },
        ],
      },
    ],
  },
  tatooine: {
    name: 'Tatooine: Sand People Enclave', blurb: 'The enclave and its chieftain, then the Dune Sea: an ambush, the krayt dragon and the Star Map, Calo Nord\'s trap',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_desert.mp3', par: 660,
    parts: [
      {
        // (user) the enclave first, straight from Sand People territory's last objective; then the Dune Sea
        // tat_m20aa, the Sand People enclave: every warrior is of the Tatooine Sand People faction (7),
        // hostile to outsiders. With no disguise and no HK-47 to translate there is no talking: the
        // first warrior at the entrance (tat20_09first_01: E1, E2) and the chieftain himself
        // (tat20_09chief_01: E79, E80, the no-translator path) end in a fight. Entry hall, south and
        // north rings (tat20_09warr_01..06, gaffi sticks), the chieftain's hall (tat20_09chief_01 with
        // the tat20_09warr_07 repeating blasters), Griff's guards (tat20_griffguard), Griff
        // (tat20_griff: Mission confronts him). Banthas and captive Jawas stand about (people)
        map: 'm20aa', title: 'Tatooine: Sand People Enclave', at: [-27.33, 66.73], face: [1, 0], allies: ['hk47', 'canderous'],
        people: ['tat20_bantha', 'tat20_06jawa_01', 'tat20_06jawa_02'],
        cast: [one('tat20_griff', 'n_twilekm', [43.2, 66.6], [-1, 0], { head: 'twilek_m' }), MISSION([39.2, 65.3], [1, 0.3])],
        doors: {
          d0: [11.86, 84.88, -3.14], d1: [30.01, 66.7, 1.57], d2: [38.72, 66.58, -1.57], d3: [4.29, 48.42, 0],
          d4: [8.04, 58.79, -1.57], d5: [-30.03, 66.64, 1.57], d6: [4.22, 84.88, -3.14], d7: [-37.53, 66.64, 1.57],
        },
        locked: [],
        steps: [
          { type: 'clear', obj: 'Fight into the enclave', trigger: [-20, 67, 5],
            say: [{ d: 'tat20_09first_01', who: 'Sand People Warrior', e: [1, 2] }],
            spawn: [['tuskenG', -18.02, 66.89], ['tusken', -13.42, 68.25], ['tusken', -6, 66], ['tusken', 1.3, 70.4]] },
          { type: 'clear', obj: 'Clear the north ring', trigger: [-8, 82, 6],
            spawn: [['tusken', -4.14, 88.53], ['tusken', -6.74, 84.59], ['tusken', -5.51, 85.24], ['tusken', 14.1, 89.42],
              ['tusken', 20.89, 89.92], ['tusken', 22.12, 90.07]] },
          { type: 'clear', obj: 'Clear the south ring', trigger: [-4, 47, 6],
            spawn: [['tusken', -6.91, 45.26], ['tusken', -8.5, 49.76], ['tusken', 7.02, 46.98], ['tusken', 14.17, 44.38]], opens: ['d3', 'd4'] },
          { type: 'boss', obj: 'Defeat the chieftain', boss: 'tuskenChief', fromNpc: 'tat20_09chief_01', at: [15.77, 63.74], face: [-1, 0],
            trigger: [9, 58, 5],
            say: [{ d: 'tat20_09chief_01', who: 'Sand People Chieftain', e: [79, 80] }],
            spawn: [['tuskenH', 18.69, 64.36], ['tuskenH', 13.5, 65.51], ['tuskenH', 8.97, 61.07], ['tuskenH', 8.7, 56.3]], opens: ['d1', 'd2'] },
          { type: 'clear', obj: "Get past Griff's guards", trigger: [28, 66.7, 4],
            spawn: [['tuskenG', 32.1, 63.3], ['tusken', 31.8, 70.5]] },
          { type: 'interact', obj: 'Free Griff', at: [41, 66.6], r: 2, label: 'PRISONER' },
          // a script brings Griff (and Mission, his sister) on in KOTOR: here too, so the talk has their faces (user)
          { type: 'scene', obj: 'Free Griff',
            actions: [['spawn', 'tat20_griff'], ['spawn', 'mission'], ['face', 'mission', 'tat20_griff'], ['face', 'tat20_griff', 'player'], ['say', [{ d: 'tat20_griff', who: 'Griff', e: [4] }, { d: 'tat20_griff', e: [24] }, { d: 'tat20_griff', who: 'Griff', e: [25] },
              { d: 'tat20_griff', e: [26] }, { d: 'tat20_griff', who: 'Griff', e: [27] }, { d: 'tat20_griff', e: [28] },
              { d: 'tat20_griff', who: 'Griff', e: [29] }, { d: 'tat20_griff', e: [30] }, { d: 'tat20_griff', who: 'Griff', e: [31] },
              { d: 'tat20_griff', e: [32] }, { d: 'tat20_griff', who: 'Griff', e: [33] }]]] },
          // back out the way in (tat20aa_exit, the door to tat_m18ab), on to the Dune Sea
          { type: 'exit', obj: 'Leave the enclave', at: [-27.49, 66.75], r: 2 },
        ],
      },
      {
        // tat_m18ac, the Dune Sea, as KOTOR has it: Komad Fortuna the krayt hunter, a hunter and the
        // dewbacks (people). The Sand People ambush party (tat18_tuskamb_01..04, repeating blasters)
        // at tat18_wp_ambush1..4. Calo Nord's ambush near Komad's landspeeder (bp_calo_ambush_2 with
        // two walrusmen and two Rodians, bp_calo_ambush1..4, at the ambush_jump_* spots), in his own
        // words (ambush_test; Canderous cuts in at E11). No lines after: Calo's ambush ends in the fight.
        // Before it, the Star Map as KOTOR places it: Komad has tracked a bull krayt dragon to the cave at the east end
        // (tat18_11komad_01: the lair looks dug out, the beast must die for the settlers' sake), the dragon at the cave
        // mouth (tat18_kraytdrag, tat18_wp_krayt), the Star Map at the back (k_tat_star_map, tat18_starspeak). Calo waits
        // by Komad's landspeeder for the way back (ambush_test E5: "you've led me on quite a chase"). Komad's banthas
        // and mines, which bring the dragon out in KOTOR, are left out: the dragon comes out to the fight
        // in from Sand People territory after the enclave (tat18ab_tat18ac)
        map: 'm18ac', title: 'Tatooine: Eastern Dune Sea', at: [124.04, 141.7], face: [0.8, 0.6], allies: ['hk47', 'canderous'],
        people: ['tat18_11komad_01', 'tat18_hunter_01', 'tat18_dewback'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Survive the Sand People ambush', trigger: [163, 168, 12],
            spawn: [['tuskenH', 177.3, 166.2], ['tuskenH', 168.9, 155.6], ['tuskenH', 168.0, 141.8], ['tuskenH', 168.8, 139.6]] },
          { type: 'scene', obj: 'Talk to the krayt hunter', trigger: [285.78, 257.77, 3.5],
            actions: [['face', 'tat18_11komad_01', 'player'],
              ['say', [{ d: 'tat18_11komad_01', own: 'Komad Fortuna', tag: 'tat18_11komad_01', e: [35, 36, 37, 38, 55, 52] }]],
              ['walk', 'tat18_11komad_01', 322, 301, 2.6, false]] }, // he comes along to the cave mouth (tat18_wp_kraytft)
          { type: 'boss', obj: 'Slay the krayt dragon', boss: 'krayt', at: [348.06, 321.7], face: [-0.8, -0.6], trigger: [330.3, 308.8, 10],
            say: [{ d: 'tat18_11komad_01', own: 'Komad Fortuna', tag: 'tat18_11komad_01', e: [11] }],
            then: [{ d: 'tat18_11komad_01', own: 'Komad Fortuna', tag: 'tat18_11komad_01', e: [27, 32] }] },
          { type: 'interact', obj: "Find the Star Map in the dragon's lair", at: [376.84, 340.44], r: 2.5, label: 'STAR MAP',
            then: [{ d: 'tat18_starspeak', e: [7, 8, 14, 15] }] },
          { type: 'boss', obj: 'Defeat Calo Nord', boss: 'calo', at: [298.1, 268.9], face: [-1, -1], trigger: [288, 256, 9],
            say: [{ d: 'ambush_test', who: CN, e: [5] }, { d: 'ambush_test', e: [11] }, { d: 'ambush_test', who: CN, e: [6, 7] }],
            spawn: [['walrus', 294.9, 268.3], ['rodian', 295.6, 267.1], ['walrus', 299.0, 264.6], ['rodian', 297.8, 264.4]] },
          // Komad's landspeeder (tat18_komadexit), back to Anchorhead and the Ebon Hawk
          { type: 'exit', obj: 'Return to Anchorhead', at: [288.8, 247.58], r: 2.5 },
        ],
      },
    ],
  },
  kasWalkway: {
    name: 'Kashyyyk: The Great Walkway', blurb: "Czerka's landing port, Patrol Captain Dehno, Malak's Dark Jedi on the walkway, an audience with Chuundar",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_kash.mp3', par: 600,
    parts: [
      {
        // kas_m22aa, the Czerka landing port, as KOTOR plays it: Janos Vaal meets you off the ramp
        // about the docking fee (kas22_janos_01), and the guard at the walkway gate warns you about
        // the katarns out there (kas22_czerkag_01). No fighting here
        map: 'm22aa', title: 'Kashyyyk: Czerka Landing Port', at: [61.5, 53.5], face: [1, 0.4], allies: ['zaalbar', 'mission'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Speak with the Czerka representative',
            // Zaalbar first: his home, and why he left it (22aa_zaalb01_01)
            actions: [['say', [{ d: '22aa_zaalb01_01', e: [23, 25, 26, 28, 29, 30, 33, 34, 35, 31, 32] }]], ['face', 'kas22_janos_01', 'player'],
              ['say', [{ d: 'kas22_janos_01', who: 'Janos Vaal', e: [62, 63] },
                { d: 'kas22_janos_01', who: 'Janos Vaal', e: [71, 84, 86] }]]] },
          { type: 'scene', obj: 'Head for the walkway gate', trigger: [158, 136, 5],
            actions: [['face', 'kas22_czerkag_01', 'player'], ['say', [{ d: 'kas22_czerkag_01', who: 'Czerka Guard', e: [3, 4, 5] }]]] },
          { type: 'exit', obj: 'Go out onto the Great Walkway', at: [165, 140.4], r: 2.5 },
        ],
      },
      {
        // kas_m22ab, the Great Walkway, the way to Rwookrrorro: the katarn-like kinrath nest by the
        // port door (kas22_kinrath_05, hostile), Patrol Captain Dehno's patrol over the Wookiee they
        // shot (kas22_dehno_01: he can be pushed into a fight, E21), the kinrath round the loop
        // (kas22_kinrath_07), Malak's Dark Jedi waiting by the village (kas22_darkjedi01-03, the
        // Tatooine trio's lines, tat17_darkjedi01), and the guards at Rwookrrorro's gate who take
        // Zaalbar to Chuundar (kas22_wookg2_01)
        map: 'm22ab', title: 'Kashyyyk: Great Walkway', at: [53.5, 273.5], face: [0.4, 1], allies: ['zaalbar', 'mission'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Walk out under the great trees',
            actions: [['wait', 0.6], ['say', [{ d: '22aa_zaalb02_01', e: [7, 8, 17, 10, 11, 14, 15] }]]] },
          { type: 'clear', obj: 'Fight off the kinrath by the port', trigger: [55, 278, 5],
            spawn: [['kinrath', 61.9, 285.5], ['kinrath', 57.9, 283.9], ['kinrath', 58.7, 287.0]] },
          { type: 'scene', obj: 'See what the Czerka patrol is up to', trigger: [71, 291, 5],
            actions: [['face', 'kas22_dehno_01', 'player'],
              ['say', [{ d: 'kas22_dehno_01', e: [2, 3] }, { d: 'kas22_dehno_01', who: 'Patrol Captain Dehno', e: [4, 5, 11] },
                { d: 'kas22_dehno_01', e: [12] }, { d: 'kas22_dehno_01', who: 'Patrol Captain Dehno', e: [13] },
                { d: 'kas22_dehno_01', e: [56, 61] }, { d: 'kas22_dehno_01', who: 'Patrol Captain Dehno', e: [20, 21] }]]] },
          { type: 'clear', obj: "Take down Dehno's patrol",
            from: [['czerkaCapt', 'kas22_dehno_01'], ['czerka', 'kas22_czguard_01'], ['czerkaA', 'kas22_czguard_02']] },
          { type: 'clear', obj: 'Clear the kinrath off the walkway', trigger: [130, 186, 7],
            spawn: [['kinrath', 134.8, 178.3], ['kinrath', 150.2, 191.5], ['kinrath', 128.6, 176.2]] },
          { type: 'boss', obj: "Defeat Malak's Dark Jedi", boss: 'darkJediBoss', fromNpc: 'kas22_darkjedi01', at: [184.9, 321.3], face: [0, -1],
            trigger: [171, 300, 6],
            say: [{ d: 'kas22_darkjedi01', who: 'Dark Jedi', e: [1] }],
            from: [['darkJedi', 'kas22_darkjedi02'], ['darkJediF', 'kas22_darkjedi03']] },
          { type: 'scene', obj: 'Enter Rwookrrorro', trigger: [221, 315, 4],
            // the guards know Zaalbar: the mad-claw goes before Chuundar now
            actions: [['face', 'kas22_wookg2_01', 'player'],
              ['say', [{ d: 'kas22_wookg2_01', who: 'Wookiee Guard', e: [2, 8] }, { d: 'kas22_wookg2_01', e: [9] },
                { d: 'kas22_wookg2_01', who: 'Wookiee Guard', e: [10] }, { d: 'kas22_wookg2_01', e: [11] },
                { d: 'kas22_wookg2_01', who: 'Wookiee Guard', e: [12, 15] }]],
              ['leave', 'zaalbar']] },
          { type: 'exit', obj: 'Go into the village', at: [228, 314.5], r: 2.5 },
        ],
      },
      {
        // kas_m23aa, Rwookrrorro: the villagers want nothing to do with outsiders (kas23_wookgem_01,
        // kas23_wookgef_01), and Chuundar's hall waits behind the guarded door (kas23ad_door)
        map: 'm23aa', title: 'Kashyyyk: Rwookrrorro', at: [74.5, 125.5], face: [0.3, -1], allies: ['mission', 'canderous'],
        people: true,
        doors: { h0: [95.439, 67.549, -1.117] }, locked: ['h0'],
        steps: [
          { type: 'scene', obj: "Find Chuundar's hall", trigger: [80.5, 117.5, 4],
            actions: [['face', 'kas23_wookgem_05', 'player'], ['face', 'kas23_wookgef_04', 'player'],
              ['say', [{ d: 'kas23_wookgem_01', who: 'Wookiee', e: [16] }, { d: 'kas23_wookgef_01', who: 'Wookiee', e: [13] }]]] },
          { type: 'scene', obj: "Find Chuundar's hall", trigger: [90, 72, 4],
            actions: [['face', 'kas23_wookgua_01', 'player'], ['say', [{ d: 'kas22_wookg2_01', who: 'Wookiee Guard', e: [5] }]]] },
          { type: 'exit', obj: 'Go before Chuundar', at: [93.7, 66.7], r: 2 },
        ],
      },
      {
        // kas_m23ad, the Chieftain's hall, as KOTOR plays it (kas23_chuunda_01 from E56): Chuundar
        // among his Czerka allies holds Zaalbar, tells how he had his brother called mad-claw and
        // exiled, and sends you down to the Shadowlands to kill another 'mad' Wookiee
        map: 'm23ad', title: "Kashyyyk: Chuundar's Hall", at: [40.5, 20], face: [-1, -0.3], allies: ['mission', 'canderous'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Hear out Chuundar', trigger: [27, 15, 5],
            actions: [['face', 'kas23_chuunda_01', 'player'], ['face', 'zaalbar', 'kas23_chuunda_01'],
              ['say', [{ d: 'kas23_chuunda_01', who: 'Chuundar', e: [56] }, { d: 'kas23_chuunda_01', e: [65] },
                { d: 'kas23_chuunda_01', who: 'Chuundar', e: [66, 67, 73, 74] }, { d: 'kas23_chuunda_01', e: [75] },
                { d: 'kas23_chuunda_01', who: 'Chuundar', e: [76, 89, 90, 82, 83, 92, 93, 94, 95] }, { d: 'kas23_chuunda_01', e: [115] },
                { d: 'kas23_chuunda_01', who: 'Chuundar', e: [105, 106, 107] }]]] },
          { type: 'exit', obj: 'Leave for the Shadowlands', at: [43.5, 21], r: 2.5 },
        ],
      },
      {
        // kas_m22ab again, south to the elevator basket: the guard lets you pass on Chuundar's word and
        // warns of vermin on the path (kas22_wookg1_01 E7-9), kinrath along it (kas22_kinrath_08),
        // Chorrawl's hunting party at the kinrath (kas22_kinrath_01-03, kas22_chorraw_01: Bacca's
        // sword, the mark of a chieftain), and the basket down (kas24aa_kas22ab)
        map: 'm22ab', title: 'Kashyyyk: Great Walkway', at: [224, 312], face: [-1, -0.2], allies: ['mission', 'canderous'],
        people: true, skip: ['kas22_darkjedi01', 'kas22_darkjedi02', 'kas22_darkjedi03', 'kas22_dehno_01', 'kas22_czguard_01', 'kas22_czguard_02'],
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Make for the Shadowlands basket', trigger: [158, 168, 5],
            actions: [['face', 'kas22_wookg1_01', 'player'], ['say', [{ d: 'kas22_wookg1_01', who: 'Wookiee Guard', e: [7, 8, 9] }]]] },
          { type: 'clear', obj: 'Clear the vermin off the path', trigger: [176, 82, 8],
            spawn: [['kinrath', 186.8, 61.8], ['kinrath', 202.9, 72.4], ['kinrath', 192.0, 72.1]] },
          { type: 'clear', obj: "Help Chorrawl's hunters with the kinrath", trigger: [219.9, 77.4, 7],
            from: [['kinrath', 'kas22_kinrath_01'], ['kinrath', 'kas22_kinrath_02'], ['kinrath', 'kas22_kinrath_03']],
            then: [{ d: 'kas22_chorraw_01', who: 'Chorrawl', e: [1, 17, 22, 24, 25, 27] }] },
          { type: 'exit', obj: 'Ride the basket down to the Shadowlands', at: [298.5, 97.5], r: 3 },
        ],
      },
    ],
  },
  kashyyyk: {
    name: 'Kashyyyk: Shadowlands', blurb: 'Down to the Star Map, past Czerka slavers, Mandalorians and the terentatek',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_kash.mp3', par: 720,
    parts: [
      {
        // kas_m24aa, Upper Shadowlands, as KOTOR plays it: down from the basket (Gorwooken waits
        // there), katarns at the trail triggers (kas24_katarnenc1 / 5: no creatures are placed, the
        // triggers spawn them), Jolee Bindo fighting off katarns in his clearing (kas24_joleetrig,
        // kas24_jolee_01), his camp under the log (kas24_joleehome, kas24_jolee_02: get the Czerka
        // poachers out). Commander Dern won't go (kas24_poffice_01) and his camp turns on you; then
        // Jolee opens the Czerka repulsor field to the lower Shadowlands (kas24_force_01)
        map: 'm24aa', title: 'Kashyyyk: Upper Shadowlands', at: [69.38, 148.72], face: [0, 1], allies: ['mission', 'canderous'],
        people: true,
        doors: { ff: [340.73, 163.48, -2.85] }, locked: [],
        steps: [
          { type: 'clear', obj: 'Fight off the katarns on the trail', trigger: [70.5, 166.9, 5],
            spawn: [['kataarn', 68.0, 175.0], ['kataarn', 65.4, 184.2]] },
          { type: 'scene', obj: 'Find who is fighting up ahead', trigger: [61, 214.3, 5],
            actions: [['face', 'jolee', 'player'], ['say', [{ d: 'kas24_jolee_01', e: [0] }]], ['remove', 'jolee']] },
          // the katarns round Jolee (kas24_katarn_01-04) turn on you; Jolee fights beside you and stays
          { type: 'clear', obj: 'Help the old man against the katarns', join: [['jolee', 77, 231.56]],
            from: [['kataarn', 'kas24_katarn_01'], ['kataarn', 'kas24_katarn_02'], ['kataarn', 'kas24_katarn_03'], ['kataarn', 'kas24_katarn_04']],
            then: [{ d: 'kas24_jolee_01', e: [13, 14, 17, 18] }] },
          { type: 'clear', obj: "Follow Jolee to his camp", trigger: [112, 224, 6],
            spawn: [['kataarn', 120.3, 218.5], ['kataarn', 126.0, 213.0]] },
          { type: 'scene', obj: "Follow Jolee to his camp", trigger: [147.2, 141, 4],
            // KOTOR (kas24_jolee_02): he knows you want the Star Map; his price is the poachers' camp
            actions: [['say', [{ d: 'kas24_jolee_02', who: 'Jolee Bindo', e: [23, 32, 38, 68, 71, 72, 73, 74, 80, 81] }]]] },
          { type: 'scene', obj: 'Get the Czerka poachers out of the Shadowlands', trigger: [236, 230, 9],
            actions: [['face', 'kas24_poffice_01', 'player'],
              ['say', [{ d: 'kas24_poffice_01', who: 'Commander Dern', e: [2, 3, 48, 49, 15, 16, 17, 13] }, { d: 'kas24_poffice_01', e: [14] }]]] },
          { type: 'clear', obj: 'Break the poachers\' camp',
            from: [['czerkaA', 'kas24_poffice_01'], ['czerka', 'kas24_pgener_01'], ['czerka', 'kas24_pgener_01'], ['czerkaA', 'kas24_pgener_01'],
              ['czerka', 'kas24_pgener_01'], ['czerkaA', 'kas24_pgener_01']],
            then: [{ d: 'kas24_jolee_02', who: 'Jolee Bindo', e: [7, 10, 12, 13] }] },
          { type: 'scene', obj: 'Reach the repulsor field in the east', trigger: [338, 171, 5],
            actions: [['say', [{ d: 'kas24_force_01', e: [3, 4, 14, 6, 7] }]]], opens: ['ff'] },
          { type: 'exit', obj: 'Descend to the lower Shadowlands', at: [340.6, 165], r: 2.5 },
        ],
      },
      {
        // kas_m25aa, Lower Shadowlands, as KOTOR plays it: Mandalorian stalkers ambush you at the
        // wounded Wookiee Grrrwahrr (kas25_mandalor05-07, kas25_hurt_01), more of them by his hunting
        // party's bodies (kas25_wp_mandenc*), their commander called in by his own swoop's signal
        // (kas25_bike_conv, bp_command_wp), the viper kinrath lair (kas25_kinrath). Revan's computer
        // at the Star Map tests you, and failing it sets the defense droids on you (kas25_comp_01,
        // kas25_defense*). Hanging a viper kinrath on the kshyy vine calls the Ritual Beast
        // (kas25_ritualvine, kas25_wraid: a terentatek), then back up the way you came
        map: 'm25aa', title: 'Kashyyyk: Lower Shadowlands', at: [184.83, 241.5], face: [-1, -1], allies: ['mission', 'jolee'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Find the wounded Wookiee', trigger: [147.6, 208.9, 6],
            actions: [['face', 'kas25_hurt_01', 'player'], ['say', [{ d: 'kas25_hurt_01', who: 'Grrrwahrr', e: [45] }]]] },
          { type: 'clear', obj: 'Fight off the Mandalorian ambush',
            from: [['mandoBlade', 'kas25_mandalor05'], ['mando', 'kas25_mandalor06'], ['mando', 'kas25_mandalor07']],
            then: [{ d: 'kas25_hurt_01', who: 'Grrrwahrr', e: [3, 5, 17, 18, 21, 22, 23, 24, 26] }] },
          { type: 'clear', obj: 'Hunt the Mandalorians by the bodies', trigger: [99.9, 163.2, 7],
            spawn: [['mandoBlade', 99.1, 156.5], ['mando', 100.9, 148.8], ['mando', 92.7, 152.0]] },
          { type: 'interact', obj: 'Signal from the Mandalorian swoop bike', at: [34.0, 110.6], r: 2, label: 'SWOOP BIKE' },
          { type: 'boss', obj: 'Defeat the Mandalorian commander', boss: 'mandoCommander', at: [23.38, 117.97], face: [1, 0],
            say: [{ d: 'kas25_bike_conv', e: [4, 9, 11] }],
            spawn: [['mando', 24.38, 119.15], ['mando', 24.64, 117.06]] },
          { type: 'clear', obj: 'Hunt the last Mandalorians', trigger: [66.7, 85.1, 7],
            spawn: [['mandoBlade', 77.2, 86.6], ['mando', 81.6, 84.4], ['mando', 73.5, 79.9]] },
          { type: 'clear', obj: 'Clear the viper kinrath lair', trigger: [91, 86, 6],
            spawn: [['kinrath', 99.3, 89.4], ['kinrath', 101.6, 81.6], ['kinrath', 118.3, 83.3]] },
          { type: 'scene', obj: 'Find the Star Map', trigger: [79, 27, 5],
            // KOTOR (kas25_comp_01): Jolee knows the obstinate machine; you refuse its evaluation
            actions: [['face', 'kas24_computer', 'player'],
              ['say', [{ d: 'kas25_comp_01', who: 'Computer', e: [0] }, { d: 'kas25_comp_01', e: [122] },
                { d: 'kas25_comp_01', who: 'Computer', e: [2, 8, 9, 12, 13, 14, 15, 20, 36] }]]] },
          { type: 'clear', obj: "Destroy the Star Map's defense droids",
            spawn: [['mkFour', 65.7, 38.2], ['mkFour', 67.4, 40.7], ['mkFour', 73.7, 27.5], ['mkFour', 75.8, 30.1]],
            then: [{ d: 'kas25_comp_01', who: 'Computer', e: [123, 124, 125, 53, 54, 55] }] },
          { type: 'interact', obj: 'Access the Star Map', at: [83.4, 22.9], r: 2.5, label: 'STAR MAP',
            then: [{ d: 'kas25_starspeak', e: [23, 24, 3, 4] }] },
          // Freyyr, Zaalbar's father (kas25_freyyr_01): mad with grief, then the truth about his sons and
          // the blade that can bring Chuundar down, in the Great Beast's hide
          { type: 'boss', obj: 'Find out what prowls the old paths', boss: 'freyyrWild', fromNpc: 'kas25_freyyr_01', at: [185.51, 156.66], face: [-0.38, -0.92], trigger: [181, 147, 7],
            say: [{ d: 'kas25_freyyr_01', own: 'Freyyr', e: [82, 84, 85, 86, 83] }] },
          { type: 'scene', obj: 'Hear Freyyr out',
            actions: [['wait', 2.2], ['clearDead'], ['spawn', 'kas25_freyyr_01'], ['face', 'kas25_freyyr_01', 'player'],
              ['say', [{ d: 'kas25_freyyr_01', own: 'Freyyr', e: [26, 30, 32, 33, 36, 38, 40, 41, 42, 43, 44, 45, 51, 52, 53, 54, 55, 56, 58, 59, 60, 61, 63, 64, 65] }]]] },
          { type: 'interact', obj: 'Hang a viper kinrath on the kshyy vine', at: [188.2, 44.3], r: 2, label: 'KSHYYY VINE',
            then: [{ d: 'kas25_ritualvine', e: [8, 9, 15, 17] }] },
          { type: 'boss', obj: 'Slay the Ritual Beast', boss: 'terentatek', at: [174.2, 72.6], face: [0.45, -0.9],
            say: [{ d: 'kas25_wraid_attk', e: [1] }] },
          { type: 'scene', obj: "Bring Freyyr the blade of Bacca's sword", trigger: [183, 150, 6],
            actions: [['spawn', 'kas25_freyyr_01'], ['face', 'kas25_freyyr_01', 'player'],
              ['say', [{ d: 'kas25_freyyr_01', own: 'Freyyr', e: [7, 10, 11, 12, 13, 14] }]], ['walk', 'kas25_freyyr_01', 189.5, 168.9, 2.4, false]] },
          { type: 'exit', obj: 'Return to the upper Shadowlands', at: [185.5, 244], r: 2.5 },
        ],
      },
    ],
  },
  kasChuundar: {
    name: "Kashyyyk: Chuundar's Fall", blurb: "Freyyr's return with Bacca's blade, Chuundar and his Czerka loyalists, the Wookiees rise against the port",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_kash.mp3', par: 480,
    parts: [
      {
        // kas_m23ad, as KOTOR plays the Freyyr path (kas23_chuunda_01 from E123): Freyyr walks in
        // with Bacca's blade, Zaalbar takes his father's side, and Chuundar calls on his Czerka
        // guards (kas23_czerkaloy) and his loyal Wookiees (kas23_wookguard2). After: Zaalbar
        // (kas23_postzaa_01), Freyyr (kas23_freyyr_01) and his guard (kas23_wookgrd_01)
        map: 'm23ad', title: "Kashyyyk: Chuundar's Hall", at: [40.5, 20], face: [-1, -0.3], allies: ['zaalbar', 'jolee'],
        people: true, skip: ['zaalbar', 'p_zaalbartemp'],
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Confront Chuundar', trigger: [27, 15, 5], join: [['freyyr', 38.5, 19.2]],
            actions: [['face', 'kas23_chuunda_01', 'player'],
              ['say', [{ d: 'kas23_chuunda_01', who: 'Chuundar', e: [123] }, { d: 'kas23_chuunda_01', e: [124] },
                { d: 'kas23_chuunda_01', who: 'Chuundar', e: [125, 126] }, { d: 'kas23_chuunda_01', e: [127, 131, 132] },
                { d: 'kas23_chuunda_01', who: 'Chuundar', e: [133] }]]] },
          { type: 'boss', obj: 'Defeat Chuundar', boss: 'chuundar', fromNpc: 'kas23_chuunda_01', at: [14, 7], face: [0.56, 0.83],
            from: [['czerka', 'kas23_czerkaloy'], ['czerkaA', 'kas23_czerkal003'], ['wookie', 'kas23_wookguard2'], ['wookie', 'kas23_wookguard2']],
            then: [{ d: 'kas23_postzaa_01', who: 'Zaalbar', e: [0] }, { d: 'kas23_freyyr_01', who: 'Freyyr', e: [14] },
              { d: 'kas23_wookgrd_01', who: 'Wookiee Guard', e: [3] }] },
          { type: 'exit', obj: 'Head back to the landing port', at: [43.5, 21], r: 2.5 },
        ],
      },
      {
        // kas_m22aa: with Chuundar gone the Wookiees turn on Czerka at the landing port (kas22_rebelcut,
        // the warriors' cries in kas22_wookfht_01, the guards left at the landing pad after,
        // kas22_wookgrd_01). Fighting through the port beside them is the mod's: KOTOR shows it in a
        // cutscene. The gate guards, the office, the cages, then back to the Ebon Hawk
        map: 'm22aa', title: 'Kashyyyk: Czerka Landing Port', at: [161.2, 137], face: [-0.4, -1], allies: ['zaalbar', 'jolee'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Drive Czerka out of the walkway gate', join: [['wookieAlly', 156.7, 136.9], ['wookieAlly', 155.8, 133.6]],
            say: [{ d: 'kas22_wookfht_01', who: 'Wookiee Warrior', e: [9, 6] }],
            from: [['czerka', 'kas22_czerkag_01'], ['czerkaA', 'kas22_czerka2_01'], ['czerka', 'kas22_czerkag_04']] },
          { type: 'clear', obj: 'Storm the Czerka office', trigger: [149.2, 97.3, 8],
            from: [['czerkaA', 'kas22_czerkas_01'], ['czerka', 'kas22_xczerka_01'], ['czerkaA', 'kas22_xglobal_03']] },
          { type: 'clear', obj: 'Break the guard post on the boardwalk', trigger: [110, 62, 8],
            say: [{ d: 'kas22_wookfht_01', who: 'Wookiee Warrior', e: [4] }],
            from: [['czerkaCapt', 'kas22_czerkam_01'], ['czerka', 'kas22_czerkam_01'], ['czerkaA', 'kas22_czerkag_03'], ['czerka', 'kas22_xglobal_02']] },
          { type: 'clear', obj: 'Free the Wookiee cages', trigger: [74.8, 57.4, 8],
            from: [['czerkaA', 'kas22_czerkag_02'], ['czerka', 'kas22_xglobal_01']],
            then: [{ d: 'kas22_wookgrd_01', who: 'Wookiee Warrior', e: [5] }] },
          { type: 'exit', obj: 'Return to the Ebon Hawk', at: [57.1, 51], r: 2.5 },
        ],
      },
    ],
  },
// Story order: Dreshdae and the way to the academy, then the academy's trials (the cave renegades,
// the tombs), then the existing 'korriban' campaign as the final test (Uthar, the Valley, Naga Sadow)
  korDreshdae: {
    name: 'Korriban: Dreshdae', blurb: "Xor's ambush at the docks, Sith students who kill for sport, Lashowe's gang, Yuthura and the academy gate",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_townint.mp3', par: 480,
    parts: [
      {
        // korr_m33aa, Dreshdae, as KOTOR plays it: Xor and his Rodian hunters jump Juhani at the
        // docking bay (kas_xor_dialog, k_xor_ambush_spawn / kas_xor1_spawn); the port authority lets
        // you into the colony (kor33_portauth, the locked port door k33a_dor_port); Shaardan bullying
        // three hopefuls (kor33_shaardan); a new student murdering a hopeful (kor33_murderer, k33b_way_sithmrd);
        // Lashowe's gang (kor33_lashowe); the three students fresh from their tests who want sport
        // (kor33_siththug1, k33b_way_leader / thug1-3); Yuthura Ban in the cantina (kor33_yuthura,
        // k33_way_yuthura), then out to the academy road (kor33a_kor33b)
        map: 'm33aa', title: 'Korriban: Dreshdae', at: [120.3, 174.6], face: [0, 1], allies: ['carth', 'juhaniAlly'], people: true,
        doors: { p0: [129.272, 158.769, 1.0472] },
        locked: ['p0'],
        steps: [
          { type: 'boss', obj: 'Fight off the ambush at the docking bay', boss: 'xor', at: [109.6, 188.7], face: [1, -0.3], trigger: [118, 184, 5],
            say: [{ d: 'kas_xor_dialog', e: [1] }],
            spawn: [['rodian', 104.3, 190.6], ['rodian', 106, 192]],
            then: [{ d: 'kas_xor_dialog', e: [2, 3, 5, 7, 8, 24, 25] }] },
          { type: 'scene', obj: 'See the port authority', trigger: [126.5, 163, 3.5],
            // KOTOR (kor33_portauth): he takes you for a Jedi who has left the order, and lets you through
            actions: [['face', 'kor33_portauthor', 'player'],
              ['say', [{ d: 'kor33_portauth', who: 'Port Authority', e: [21, 22, 23, 9] }]]],
            opens: ['p0'] },
          { type: 'scene', obj: 'Head into the colony', trigger: [143, 150, 5],
            // KOTOR (kor33_shaardan): the hopefuls fail his question, and he turns to you
            actions: [['face', 'kor33_shaardan', 'k33_shastudent1'],
              ['say', [{ d: 'kor33_shaardan', who: 'Shaardan', e: [0] }, { d: 'kor33_shaardan', e: [1] },
                { d: 'kor33_shaardan', who: 'Shaardan', e: [2, 3] }, { d: 'kor33_shaardan', e: [4, 5] },
                { d: 'kor33_shaardan', who: 'Shaardan', e: [6, 7] }, { d: 'kor33_shaardan', e: [8] },
                { d: 'kor33_shaardan', who: 'Shaardan', e: [9, 10] }]],
              ['face', 'kor33_shaardan', 'player'],
              ['say', [{ d: 'kor33_shaardan', who: 'Shaardan', e: [12, 13, 14, 16] }, { d: 'kor33_shaardan', e: [17] },
                { d: 'kor33_shaardan', who: 'Shaardan', e: [18, 20] }]]] },
          // KOTOR (kor33_murderer): a student with his new medallion kills a hopeful in the street,
          // then turns on the witness
          { type: 'clear', obj: 'Stop the murder in the street', trigger: [162, 184.6, 5],
            say: [{ d: 'kor33_murderer', who: 'Sith Student', e: [2] }, { d: 'kor33_murderer', e: [3] },
              { d: 'kor33_murderer', who: 'Sith Student', e: [4, 6] }, { d: 'kor33_murderer', e: [7] },
              { d: 'kor33_murderer', who: 'Sith Student', e: [8, 14, 11] }],
            spawn: [['sithStudent', 167.8, 188.9]] },
          { type: 'scene', obj: 'Walk on through Dreshdae', trigger: [182.1, 198.3, 4],
            // KOTOR (kor33_lashowe): she wants to be amused; stand up to her and she leaves
            actions: [['face', 'kor33_lashowe', 'player'], ['face', 'kor33_lasfriend1', 'player'], ['face', 'kor33_lasfriend2', 'player'],
              ['say', [{ d: 'kor33_lashowe', who: 'Lashowe', e: [71] }, { d: 'kor33_lashowe', e: [72] },
                { d: 'kor33_lashowe', who: 'Lashowe', e: [3, 4, 45] }, { d: 'kor33_lashowe', e: [46] },
                { d: 'kor33_lashowe', who: 'Lashowe', e: [47, 57] }, { d: 'kor33_lashowe', e: [58] },
                { d: 'kor33_lashowe', who: 'Lashowe', e: [34] }, { d: 'kor33_lashowe', e: [35] },
                { d: 'kor33_lashowe', who: 'Lashowe', e: [36] }, { d: 'kor33_lashowe', e: [37, 38] },
                { d: 'kor33_lashowe', who: 'Lashowe', e: [39] }]],
              ['walk', 'kor33_lashowe', 175, 210, 1.5, false], ['walk', 'kor33_lasfriend1', 176, 211, 1.5, false],
              ['walk', 'kor33_lasfriend2', 174, 211, 1.5], ['remove', 'kor33_lashowe'], ['remove', 'kor33_lasfriend1'], ['remove', 'kor33_lasfriend2']] },
          // KOTOR (kor33_siththug1): three students celebrating their acceptance want a fight
          { type: 'clear', obj: 'Deal with the students looking for sport', trigger: [198.5, 187.9, 4],
            say: [{ d: 'kor33_siththug1', who: 'Sith Student', e: [0] }, { d: 'kor33_siththug1', e: [1] },
              { d: 'kor33_siththug1', who: 'Sith Student', e: [2] }, { d: 'kor33_siththug1', e: [7] },
              { d: 'kor33_siththug1', who: 'Sith Student', e: [8, 9] }],
            spawn: [['sithStudent', 194.7, 189.7], ['sithStudentF2', 191.7, 189.5], ['sithStudentT', 193.1, 191.7], ['sithStudentB', 194.5, 193.2]] },
          { type: 'scene', obj: 'Find Yuthura Ban in the cantina', trigger: [255.7, 189, 4],
            // KOTOR (kor33_yuthura): she senses your power and takes you to the academy
            actions: [['say', [{ d: 'kor33_yuthura', who: 'Yuthura Ban', e: [63, 64, 7, 10, 34, 16, 17, 81] }]]] },
          { type: 'exit', obj: 'Take the road to the academy', at: [243.6, 161.9], r: 2.5 },
        ],
      },
      {
        // korr_m33ab, the academy approach: Mekel watching the hopefuls starve at attention for him
        // (kor33_mekel, kor33_mekfight1-3), the guard at the academy door lets a medallion through
        // (k33_academyguard, k33b_dor_academy). No fighting here in KOTOR
        map: 'm33ab', title: 'Korriban: Academy Approach', at: [12, 3], face: [1, 0], allies: ['carth', 'juhaniAlly'], people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Approach the academy', trigger: [66, 0, 5],
            actions: [['face', 'kor33_mekel', 'player'],
              ['say', [{ d: 'kor33_mekel', who: 'Mekel', e: [4, 7, 8] }]],
              ['face', 'kor33_mekfight1', 'player'],
              ['say', [{ d: 'kor33_mekfight1', who: 'Hopeful', e: [0, 3, 4, 8] }]]] },
          { type: 'scene', obj: 'Show the guard your medallion', trigger: [79, -1.5, 3],
            actions: [['face', 'k33_academyguard', 'player'],
              ['say', [{ d: 'k33_academyguard', who: 'Academy Guard', e: [9, 11, 12] }]]] },
          { type: 'exit', obj: 'Enter the Sith Academy', at: [81.5, -3], r: 2.5 },
        ],
      },
    ],
  },
  korShyrack: {
    name: 'Korriban: Shyrack Cave', blurb: "Shyracks and dire tuk'ata in the caves under the academy, Thalia May's renegades, the terentatek in the passage",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_valsith.mp3', par: 480,
    parts: [
      {
        // korr_m34aa, the Shyrack cave, as KOTOR plays it: the shyrack nests the triggers wake
        // (k34_trg_shywyrm1-4 / shywest1-4 at the k34_way_shywrm* / shywst* spots), the dire tuk'ata
        // (k34_way_tukdir1a / b), Thalia May and the students who fled Uthar rather than kill on his
        // whim (kor34_thaliamay: she asks you to kill the beast blocking their way out), the alpha
        // shyrack (k34_way_shywyrm) and the terentatek (kor34_monster) at the east passage.
        // Mod: the renegades fight beside you to the beast (in KOTOR they wait in their camp)
        map: 'm34aa', title: 'Korriban: Shyrack Cave', at: [12, 151], face: [1, 0], allies: ['carth', 'juhaniAlly'], people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Clear the shyracks in the entry tunnel', trigger: [48.9, 164.7, 7],
            spawn: [['shyrack', 61.1, 153.6], ['shyrack', 66.5, 149.2], ['shyrack', 58.7, 153.9]] },
          { type: 'clear', obj: 'Push through the shyrack nest', trigger: [110, 180, 7],
            spawn: [['shyrack', 110.7, 195.6], ['shyrack', 109.2, 183.8], ['shyrack', 116.4, 195.3], ['shyrack', 118.6, 186.2]] },
          { type: 'clear', obj: 'Push through the shyrack nest', trigger: [118, 140, 7],
            spawn: [['shyrack', 122.4, 135.4], ['shyrack', 123.6, 128.1], ['shyrack', 114, 137.5], ['shyrack', 110.7, 129.2]] },
          { type: 'scene', obj: 'Find who is hiding in the caves', trigger: [114, 106, 5],
            // KOTOR (kor34_thaliamay): they won't go back to be executed; the passage out is blocked
            actions: [['face', 'kor34_thaliamay', 'player'], ['face', 'kor34_sithrebel1', 'player'], ['face', 'kor34_sithrebel2', 'player'],
              ['say', [{ d: 'kor34_thaliamay', who: 'Thalia May', e: [1, 5, 7, 8, 9, 13, 14, 15, 17] }]],
              ['remove', 'kor34_thaliamay'], ['remove', 'kor34_sithrebel1'], ['remove', 'kor34_sithrebel2']] },
          { type: 'clear', obj: "Fight off the dire tuk'ata", trigger: [148, 164, 6],
            join: [['thaliaAlly', 113.3, 100], ['rebelAlly', 110.6, 98.8], ['rebelAlly', 112.7, 98.9]],
            spawn: [['tukataDire', 148.4, 174.2], ['tukataDire', 150.9, 158.9], ['tukata', 146.1, 169.1]] },
          { type: 'clear', obj: 'Clear the shyracks before the passage', trigger: [192, 140, 6],
            spawn: [['shyrack', 195, 132], ['shyrack', 195, 156.3], ['shyrack', 198.9, 149.2]] },
          { type: 'boss', obj: 'Slay the beast in the passage', boss: 'terentatek', at: [227.9, 136.9], face: [-1, 0], trigger: [212, 137, 5],
            spawn: [['shyrackAlpha', 214.9, 135.8]],
            then: [{ d: 'kor34_thaliamay', who: 'Thalia May', e: [20, 21, 22, 23] }], leave: ['thaliaAlly', 'rebelAlly'] },
          { type: 'exit', obj: 'Take the passage out of the caves', at: [245.3, 140.6], r: 2.5 },
        ],
      },
    ],
  },
  korTombs: {
    name: 'Korriban: Tombs of the Dark Lords', blurb: "Ajunta Pall's ghost and Shaardan's ambush, Jorak Uln's deadly test, Marka Ragnos's droid army",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_valsith.mp3', par: 720,
    parts: [
      {
        // korr_m37aa, the Tomb of Ajunta Pall, as KOTOR plays it: the sealed doors (k37_doorlocked),
        // the dire tuk'ata (k37_way_diretuka / b), the Mark I droids on the bridge the lever works
        // (kor37_bridge1-4, kor37_droidlever: mod, the droids wake and the lever opens the sealed door
        // beyond), Ajunta Pall's ghost by his sarcophagus (kor37_freedonnad, k37_way_freedon), the
        // three blades and the statue (k37_statue), and Shaardan waiting at the entrance to take the
        // sword (kor37_shaardan, k37_way_shaardan)
        map: 'm37aa', title: 'Korriban: Tomb of Ajunta Pall', at: [14, 18], face: [1, 0], allies: ['carth', 'juhaniAlly'], people: true,
        doors: {
          a0: [24.75, 18.0, -1.5708], s1: [44.25, 18.0, -1.5708], s2: [114.0, 24.0, -1.5708], f0: [132.0, 24.0, -1.5708],
          t0: [142.278, 23.775, -1.5708],
        },
        locked: ['s1', 's2'],
        steps: [
          { type: 'interact', obj: 'Open the sealed door', at: [42, 18], r: 2, label: 'SEALED DOOR', opens: ['s1'] },
          { type: 'clear', obj: "Kill the dire tuk'ata", trigger: [58, 19, 5],
            spawn: [['tukataDire', 66.1, 21.3], ['tukataDire', 69.5, 21]] },
          { type: 'clear', obj: 'Destroy the droids on the bridge', trigger: [70, 15, 4],
            from: [['mkOne', 'kor37_bridge1'], ['mkOne', 'kor37_bridge2'], ['mkOne', 'kor37_bridge3'], ['mkOne', 'kor37_bridge4']] },
          { type: 'interact', obj: 'Pull the lever', at: [107, 22.5], r: 2, label: 'LEVER', opens: ['s2'] },
          { type: 'scene', obj: 'Enter the burial chamber', trigger: [135.3, 24, 3],
            // KOTOR (kor37_freedonnad): Ajunta Pall remembers his fall and asks you to take his sword
            // away; one of the three blades in his sarcophagus is his, the riddle names it
            actions: [['say', [{ d: 'kor37_freedonnad', who: 'Ajunta Pall', e: [0, 1, 2, 3, 4, 5, 6, 7, 10, 12, 15, 18, 19, 21, 22, 23] }]]] },
          { type: 'interact', obj: 'Search the sarcophagus', at: [144.3, 23.7], r: 2, label: 'SARCOPHAGUS' },
          { type: 'interact', obj: 'Place the sword on the statue', at: [157, 24], r: 2, label: 'STATUE',
            then: [{ d: 'k37_statue', who: 'Statue', e: [0, 4] }] },
          { type: 'boss', obj: 'Defeat Shaardan', boss: 'shaardan', at: [19.9, 19.3], face: [1, 0], trigger: [32, 18, 5],
            say: [{ d: 'kor37_shaardan', who: 'Shaardan', e: [1, 3, 4, 6, 7, 12] }] },
          { type: 'exit', obj: 'Leave the tomb', at: [10, 18], r: 2.5 },
        ],
      },
      {
        // the Tomb of Tulak Hord (area m38aa, in korr_m38ab.rim), as KOTOR plays it: shyracks in the
        // side crypt (k38b_way_wyrma / b), dire tuk'ata in the halls (k38b_way_dire1a-2b) and the tuk'ata
        // queen (kor38b_tukataqun), the console that opens the gas door (k38b_plc_console,
        // k38b_dor_locked), the nerve toxin trap (kor38b_gastrig), and Jorak Uln's test: answer his
        // questions or Mekel dies; spare Mekel and the two of you turn on him (kor38b_jorakuln,
        // kor38b_mekel). Then Tulak Hord's sarcophagus. Mod: no blackout, the test is held where
        // Jorak stands
        map: 'm38aa', title: 'Korriban: Tomb of Tulak Hord', at: [14, 55.5], face: [1, 0], allies: ['carth', 'juhaniAlly'], people: true,
        skip: ['kor38b_mekel'],
        doors: {
          g0: [99.75, 75.0, -1.5708], d4: [119.25, 75.0, -1.5708], j0: [137.141, 75.0, -1.5708], d6: [147.416, 74.775, -1.5708],
        },
        locked: ['g0', 'j0'],
        steps: [
          { type: 'clear', obj: 'Clear the shyracks in the side crypt', trigger: [52, 30, 7],
            spawn: [['shyrack', 50.4, 16.8], ['shyrack', 55.1, 16.1], ['shyrackAlpha', 52.5, 25]] },
          { type: 'clear', obj: "Kill the dire tuk'ata in the hall", trigger: [54, 70, 6],
            spawn: [['tukataDire', 56.3, 74.7], ['tukataDire', 61.5, 73.9]] },
          { type: 'clear', obj: "Drive off the tuk'ata queen", trigger: [76, 74, 6],
            spawn: [['tukataQueen', 88.7, 74.8], ['tukataDire', 91.5, 74.5], ['tukataDire', 80.9, 73.9]] },
          { type: 'interact', obj: 'Work the console', at: [90.5, 75], r: 2, label: 'CONSOLE', opens: ['g0'] },
          { type: 'scene', obj: 'Go deeper into the tomb', trigger: [102, 75, 2.5],
            actions: [['say', [{ d: 'kor38b_jorakuln', e: [91, 92] }, { d: 'kor38b_jorakuln', who: 'Jorak Uln', e: [95, 96] }]], ['wait', 0.6]] },
          { type: 'scene', obj: "Face Jorak Uln's test", trigger: [116, 75, 3],
            actions: [['face', 'kor38b_jorakuln', 'player'],
              ['say', [{ d: 'kor38b_jorakuln', who: 'Jorak Uln', e: [0, 5] }, { d: 'kor38b_jorakuln', e: [6] },
                { d: 'kor38b_jorakuln', who: 'Jorak Uln', e: [7, 9, 10] }, { d: 'kor38b_jorakuln', e: [11] },
                { d: 'kor38b_jorakuln', who: 'Jorak Uln', e: [12, 20, 21, 22, 23] }, { d: 'kor38b_jorakuln', e: [24] },
                { d: 'kor38b_jorakuln', who: 'Jorak Uln', e: [25, 26, 27, 63, 64] }, { d: 'kor38b_jorakuln', e: [65] },
                { d: 'kor38b_jorakuln', who: 'Jorak Uln', e: [67] }]]] },
          { type: 'boss', obj: 'Defeat Jorak Uln', boss: 'jorak', fromNpc: 'kor38b_jorakuln', at: [121.8, 75], face: [-1, 0],
            join: [['mekelAlly', 130, 75]],
            then: [{ d: 'kor38b_mekel', who: 'Mekel', e: [0, 1, 3, 4] }], opens: ['j0'], leave: ['mekelAlly'] },
          { type: 'interact', obj: "Open Tulak Hord's sarcophagus", at: [147.5, 74.8], r: 2, label: 'SARCOPHAGUS', exit: true },
        ],
      },
      {
        // the Tomb of Marka Ragnos (area m38ab, in korr_m38aa.rim), as KOTOR plays it: the war droids
        // that guard their master's quiet on the stairs (kor38a_wardroid / 4 / 5, k38a_wardroid), the
        // sealed door (k38a_door_locked), and the Mark VII prototype assassin droid hiding in the tomb
        // (k38a_assassindrd): it wants its combat programming shut down; get it wrong and it fights,
        // with the two Mark II droids it built (kor38a_wardroid2 / 3)
        map: 'm38ab', title: 'Korriban: Tomb of Marka Ragnos', at: [17, 75], face: [1, 0], allies: ['carth', 'juhaniAlly'], people: true,
        skip: ['kor38a_trapdroid'],
        doors: { l0: [137.256, 75.14, -1.5708], d6: [147.416, 74.775, -1.5708] },
        locked: ['l0'],
        steps: [
          { type: 'clear', obj: 'Destroy the war droids at the foot of the stairs', trigger: [24, 75, 5],
            say: [{ d: 'k38a_wardroid', who: 'War Droid', e: [0] }],
            spawn: [['warDroid3', 29.5, 75], ['warDroid3', 45.3, 72.8], ['warDroid5', 47.1, 74.5]] },
          { type: 'clear', obj: 'Fight up the stairs', trigger: [58, 75, 5],
            spawn: [['warDroid3', 63.6, 76.9], ['warDroid3', 67.3, 72.7], ['warDroid5', 65.2, 74.7]] },
          { type: 'clear', obj: 'Fight up the stairs', trigger: [76, 75, 5],
            say: [{ d: 'k38a_wardroid', who: 'War Droid', e: [1] }],
            spawn: [['warDroid3', 81.3, 77.5], ['warDroid3', 85.4, 72.7], ['warDroid5', 83, 74.4]] },
          { type: 'clear', obj: 'Fight up the stairs', trigger: [94, 75, 5],
            spawn: [['warDroid3', 99.8, 76.8], ['warDroid3', 103.3, 74], ['warDroid5', 101.2, 74.3]] },
          { type: 'clear', obj: 'Break the last droid line', trigger: [112, 75, 5],
            say: [{ d: 'k38a_wardroid', who: 'War Droid', e: [2] }],
            spawn: [['warDroid4', 121.1, 72.7], ['warDroid4', 117.2, 77.1], ['warDroid5', 119, 74.3]] },
          { type: 'clear', obj: 'Destroy the guards at the sealed door', trigger: [128, 75, 5],
            spawn: [['warDroid4', 135.6, 72.5], ['warDroid5', 135.5, 77.2]], opens: ['l0'] },
          { type: 'scene', obj: 'Find what the droids are guarding', trigger: [141, 75, 3],
            // KOTOR (k38a_assassindrd): the escaped prototype asks you to remove its kill programming;
            // a mistake wakes its combat matrix
            actions: [['face', 'k38a_assassindrd', 'player'],
              ['say', [{ d: 'k38a_assassindrd', who: 'Assassin Droid', e: [2, 3, 4, 9, 10, 11, 14, 15, 17, 18] }]]] },
          { type: 'boss', obj: 'Destroy the Mark VII assassin droid', boss: 'ragnosDroid', fromNpc: 'k38a_assassindrd', at: [145.5, 74.7], face: [-1, 0],
            from: [['mkTwo', 'kor38a_wardroid2'], ['mkTwo', 'kor38a_wardroid3']] },
          { type: 'interact', obj: "Open Marka Ragnos's sarcophagus", at: [147.5, 74.7], r: 2, label: 'SARCOPHAGUS', exit: true },
        ],
      },
    ],
  },
  korriban: {
    name: 'Korriban: Sith Academy', blurb: 'Enter the Sith Academy as a prospect, cross the Valley of the Dark Lords, the final test in Naga Sadow\'s tomb',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_acad.mp3', par: 600,
    parts: [
      {
        // korr_m35aa, the Sith Academy, as KOTOR plays it: no fighting. Yuthura brings you before
        // Uthar with the other prospects (kor35_utharwynn: the welcome, Lashowe and Shaardan
        // sneering), students and masters go about the halls (people), and Uthar sends you to the
        // Valley for the final test
        map: 'm35aa', title: 'Korriban: Sith Academy', at: [121.3, 57.5], face: [0, 1], allies: ['carth', 'juhaniAlly'], people: true,
        doors: {
          d0: [121.5, 170.25, -3.14], d1: [32.25, 63, 0], d2: [188.25, 82.5, -3.14], d3: [188.25, 63, 0], d4: [121.5, 159.75, -3.14],
          d5: [121.5, 51.75, 0], d6: [136.35, 87.61, 2.36], d7: [106.64, 87.6, -2.36], d8: [121.5, 33.75, 0],
        },
        locked: ['d1'],
        steps: [
          { type: 'scene', obj: 'Present yourself to Master Uthar', trigger: [121, 66, 4.5],
            actions: [['face', 'kor35_utharwynn', 'player'], ['face', 'kor35_yuthura', 'kor35_utharwynn'],
              ['say', [{ d: 'kor35_utharwynn', who: 'Uthar Wynn', e: [98] }, { d: 'kor35_utharwynn', who: 'Yuthura Ban', e: [99] },
                { d: 'kor35_utharwynn', who: 'Shaardan', e: [135] }, { d: 'kor35_utharwynn', who: 'Lashowe', e: [134] },
                { d: 'kor35_utharwynn', who: 'Uthar Wynn', e: [100, 105, 106, 107, 108] }]]] },
          { type: 'reach', obj: 'Look around the academy', at: [121.5, 128], r: 4 },
          { type: 'scene', obj: 'Return to Master Uthar', trigger: [122, 78, 4],
            actions: [['face', 'kor35_utharwynn', 'player'], ['say', [{ d: 'kor35_utharwynn', who: 'Uthar Wynn', e: [91, 96, 93] }]]], opens: ['d4'] },
          { type: 'exit', obj: 'Head out to the Valley of the Dark Lords', at: [121.62, 157.72], r: 2.5 },
        ],
      },
      {
        // korr_m36aa, the Valley of the Dark Lords: Sith guards and archaeologists at the digs
        // (people; kor36_sithguard: "beware of the tuk'ata"), the tuk'ata packs that nest among
        // the tombs, to the Tomb of Naga Sadow (kor36_kor39, north-west)
        map: 'm36aa', title: 'Korriban: Valley of the Dark Lords', at: [38.3, 3.5], face: [0, 1], allies: ['carth', 'juhaniAlly'], people: true,
        music: 'mus_bat_valsith.mp3',
        doors: {
          d0: [24.23, 181.47, 1.3], d1: [120.32, 248.38, -1.58], d3: [13.78, 184.35, 1.3], d4: [17.62, 251.1, 1.71],
          d5: [131.13, 248.3, -1.58], d6: [145.18, 182.85, -1.17], d7: [37.28, -1.54, 2.82], d8: [33.79, -11.99, 2.82], d9: [135.21, 178.61, -1.17],
        },
        locked: [],
        steps: [
          { type: 'reach', obj: 'Go down into the valley', at: [75, 116], r: 5 },
          { type: 'scene', obj: 'Go down into the valley',
            actions: [['face', 'kor36_sithguard1', 'player'], ['say', [{ d: 'kor36_sithguard', who: 'Sith Guard', e: [5, 6] }]]] },
          { type: 'clear', obj: "Fight off the tuk'ata", trigger: [62, 170, 9],
            spawn: [['tukata', 52, 176], ['tukata', 47, 170], ['tukata', 56, 181], ['tukata', 44, 178]] },
          { type: 'clear', obj: "Get past the tuk'ata in the upper valley", trigger: [80, 215, 8],
            spawn: [['tukata', 72.41, 223.08], ['tukata', 88.08, 217.47], ['tukata', 65.53, 228.8], ['tukata', 96.11, 215.61]] },
          { type: 'clear', obj: "Drive off the tuk'ata pack at their nest", trigger: [98, 246, 8],
            spawn: [['tukataQueen', 108.21, 247.94], ['tukata', 112.66, 250.13], ['tukata', 113.17, 246.03], ['tukata', 101.27, 247.65],
              ['tukata', 94.02, 249.64]] },
          { type: 'exit', obj: 'Enter the Tomb of Naga Sadow', at: [36.47, 253.92], r: 2.5 },
        ],
      },
      {
        // korr_m39aa, the Tomb of Naga Sadow: Uthar sets the final test (kor39_utharwynn), the
        // terentateks in the south burial chamber, the Star Map deep inside (k39_plc_starmap), and
        // the test's last lesson: kill Yuthura. Refuse, and both turn on you. Alone (user, as KOTOR: the companions
        // are not permitted to join you in the final test)
        map: 'm39aa', title: 'Korriban: Tomb of Naga Sadow', at: [15.27, 107.23], face: [1, 0], allies: [],
        // Uthar and Yuthura wait at the entrance to set the test (KOTOR's script puts them there: not in the .git; user:
        // their faces were not shown, nobody stood there). They stay; the two you fight later are the boss step's own
        cast: [one('kor39_utharwynn', 'n_sithcomm', [20.5, 107.2], [-1, 0], { head: 'n_utharh' }),
          one('kor39_yuthura', 'n_sithcomf', [19.4, 105.6], [-1, 0.4], { head: 'n_uthurah', female: true })],
        music: 'mus_bat_valsith.mp3', hideProps: ['kor39_acidwall', 'kor39_acidwall2'],
        doors: {
          d0: [-3.8, 108, -1.57], d2: [52.5, 155.25, 0], d3: [52.5, 173.25, 0], d4: [116.95, 108, 1.57], d5: [6.75, 108, -1.57],
          d7: [70.5, 27.75, -3.14], d8: [80.25, 108, -1.57],
        },
        locked: [],
        steps: [
          { type: 'scene', obj: 'Hear out the final test',
            actions: [['face', 'kor39_yuthura', 'player'], ['face', 'kor39_utharwynn', 'player'], ['say', [{ d: 'kor39_utharwynn', who: 'Uthar Wynn', e: [3] }, { d: 'kor39_utharwynn', who: 'Yuthura Ban', e: [4] },
              { d: 'kor39_utharwynn', who: 'Uthar Wynn', e: [10, 11, 12] }, { d: 'kor39_utharwynn', who: 'Yuthura Ban', e: [13] }]]] },
          { type: 'reach', obj: 'Search the burial chamber to the south', at: [52.5, 58], r: 4 },
          { type: 'boss', obj: 'Slay the terentateks', boss: 'terentatek', at: [78.06, 48.72], face: [-1, 0],
            spawn: [['terentatekS', 78.37, 37.28]], opens: ['d8', 'd4'] },
          { type: 'interact', obj: 'Reach the Star Map', at: [127.5, 107.7], r: 2.5, label: 'STAR MAP' },
          { type: 'boss', obj: 'Defeat Uthar Wynn and Yuthura Ban', boss: 'uthar', at: [100, 108], face: [1, 0],
            say: [{ d: 'kor39_utharwynn', who: 'Uthar Wynn', e: [20] }, { d: 'kor39_utharwynn', who: 'Yuthura Ban', e: [21] },
              { d: 'kor39_utharwynn', who: 'Uthar Wynn', e: [25, 27, 28, 29] }, { d: 'kor39_utharwynn', who: 'Yuthura Ban', e: [30] },
              { d: 'kor39_utharwynn', who: 'Uthar Wynn', e: [31] }, { d: 'kor39_utharwynn', who: 'Uthar Wynn', e: [36] },
              { d: 'kor39_utharwynn', who: 'Yuthura Ban', e: [37] }],
            spawn: [['yuthura', 98, 105.5]] },
          { type: 'exit', obj: 'Return to the Ebon Hawk', at: [92, 108], r: 2.5 },
        ],
      },
    ],
  },
  leviathan: {
    name: 'Leviathan: Prison Break', blurb: 'Out of the cells, across the command deck, Saul Karath',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_sithbs.mp3', par: 720,
    parts: [
      {
        // the Ebon Hawk, caught in the Leviathan's tractor beam (STUNT_16 sc16_converse), and the plan
        // (ebo_m40aa lev40_carth): Juhani will hide from the search and come for the others
        map: 'm12aa', space: true, title: "Ebon Hawk: The Leviathan's Grip", at: [50.6, 49.5], face: [0, -1], allies: [],
        cast: [CARTH([48.2, 48.9], [1, 0.2]), BASTILA([53, 49.2], [-1, 0.1]), JUHANI([54.6, 47.8], [-1, 0.4]), MISSION([47, 50.8], [1, -0.4]), ZAALBAR([46, 46.2], [1, 0.6]),
          CANDEROUS([56, 46.2], [-1, 0.6]), JOLEE([50.4, 43.6], [0, 1])],
        steps: [
          { type: 'scene', obj: 'Plan for the Sith boarding party', exit: true,
            actions: [['wait', 0.5], ['say', [{ d: 'sc16_converse', e: [1, 2, 3, 4] }, { d: 'ebo40.lev40_carth', e: [1, 2, 4, 5, 6, 7, 8, 9, 14, 15, 34] }]]] },
        ],
      },
      {
        // lev_m40aa, the detention block, as KOTOR plays it: the commander hears the boarding report
        // (lev40_sithcomman), Saul Karath interrogates you through the torture room door while Carth
        // and Bastila hang in the torture cages (lev40_saul403), then the three of you come round
        // (lev40_bast400). A crewmate who slipped the search unlocks the cells from the brig computer
        // (lev40_brigcomp: "aft brig unsecured"); Carth knows where the gear is and Bastila plans the
        // break for the bridge. The only hostiles on the level (fac 1): the techs in the corridor east,
        // the officers at the starboard brig control and the patrol outside it (starguard), the guard
        // barracks (lev40_guard1). The commander and his two troopers are cutscene actors (neutral):
        // not placed. The lift to the command deck is east (plev_wpnpcext)
        map: 'm40aa', title: 'Leviathan: Detention Block', at: [22.48, 46.22], face: [0, 1], allies: [], people: true,
        skip: ['sithcommander', 'sithtrooper1', 'sithtrooper2', 'lev40_torturer'],
        doors: {
          d8: [17.95, 58, 1.57], d2: [24, 51.15, -3.14], d3: [31.75, 65.55, -3.14], d7: [17.95, 73.2, 1.57],
          d10: [37.8, 58, 1.57], d0: [64, 72.85, -3.14], d11: [64, 85.15, 0], d1: [108.85, 65, 1.57],
          d12: [104, 38.35, -3.14], d4: [126, 50.65, 0], d6: [137, 50.65, 0], d9: [137, 38.35, -3.14],
          d13: [126, 38.35, -3.14], d5: [180.2, 79, -1.57],
        },
        locked: ['d4', 'd6', 'd9', 'd13'],
        steps: [
          // the boarding report to the commander in the aft hall
          { type: 'scene', obj: 'Prisoners of the Leviathan',
            actions: [['say', [{ d: 'lev40_sithcomman', e: [0, 1, 4, 5] }]]] },
          // Saul at the torture room door (saulkarath401): Carth's old mentor, Telos, the
          // interrogation, Dantooine's fate; then he leaves to wait for Malak
          { type: 'scene', obj: 'Endure the interrogation',
            actions: [['face', 'saulkarath401', 'player'], ['face', 'carth', 'saulkarath401'], ['face', 'bastila', 'saulkarath401'],
              ['say', [{ d: 'lev40_saul403', who: 'Saul Karath', e: [1] }, { d: 'lev40_saul403', e: [2] },
                { d: 'lev40_saul403', who: 'Saul Karath', e: [3] }, { d: 'lev40_saul403', e: [4] },
                { d: 'lev40_saul403', who: 'Saul Karath', e: [5] }, { d: 'lev40_saul403', e: [6] },
                { d: 'lev40_saul403', who: 'Saul Karath', e: [8] }, { d: 'lev40_saul403', e: [9] },
                { d: 'lev40_saul403', who: 'Saul Karath', e: [13, 24, 25, 28, 30, 116] }, { d: 'lev40_saul403', e: [118] },
                { d: 'lev40_saul403', who: 'Saul Karath', e: [119, 34, 35, 69] }]],
              ['walk', 'saulkarath401', 31.6, 63.5, 1.4, true, 'slow'], ['remove', 'saulkarath401']] },
          // coming round in the cages (lev40_bast400), the cells unlocked from the brig computer,
          // out of the torture room: the gear, the bridge, the plan
          { type: 'scene', obj: 'Get out of the torture room',
            actions: [['face', 'carth', 'player'], ['face', 'bastila', 'player'],
              ['say', [{ d: 'lev40_bast400', e: [0, 1, 2, 6, 9, 10, 11, 28] }]],
              ['say', [{ d: 'lev40_brigcomp', who: 'Brig Computer', e: [9] }]], ['door', 'd2', 'open'],
              ['walk', 'carth', 26.22, 48.76, 1.4, false], ['walk', 'bastila', 24.41, 48.61, 1.4, false],
              ['say', [{ d: 'lev40_bast400', e: [48, 49, 50, 51, 52, 55, 56, 58] }]],
              ['remove', 'carth'], ['remove', 'bastila']],
            opens: ['d2'] },
          // the equipment room through the aft hall (lev40_wpequiproom); Carth and Bastila come along
          { type: 'interact', obj: 'Recover your gear', at: [12.54, 73.1], r: 2, label: 'EQUIPMENT', gear: true,
            join: [['carth', 26.22, 48.76], ['bastila', 24.41, 48.61]], opens: ['d10'] },
          // lev40_idletech x3 (unarmed techs in KOTOR) at their own spots
          { type: 'clear', obj: 'Fight through the techs\' corridor', trigger: [50, 72, 4],
            // d1 opens here: the brig control officers stand behind it
            spawn: [['trooper', 49.22, 80.38], ['trooper', 50.12, 78.86], ['trooper', 51.15, 80.26]], opens: ['d1'] },
          // the starboard brig control: officers sithcomm / sithcomf, the patrol starguard outside
          { type: 'clear', obj: 'Take the starboard brig control', trigger: [100, 79, 6],
            spawn: [['trooper', 114.82, 74.54], ['sithOfficerF', 104.12, 67.27], ['sithOfficer', 95.97, 62.18]], opens: ['d12'] },
          // the guard barracks behind the star door (lev40_guard1 x5, disruptor rifles)
          { type: 'clear', obj: 'Clear the guard barracks', trigger: [105, 46, 5],
            spawn: [['trooper', 102.12, 24.78], ['trooper', 106.62, 25.44], ['trooper', 107.39, 30.62], ['trooper', 101.81, 28.53],
              ['trooper', 102.14, 33.01]] },
          { type: 'exit', obj: 'Take the lift to the command deck', at: [175, 79], r: 2.5 },
        ],
      },
      {
        // lev_m40ab, the command deck, as KOTOR has it: the patrols on the west corridor (starguard /
        // starguard001 walk to the lift junction), the two barracks (lev40_sithstay / lev40_sithgo,
        // g_sithcomm003), the patrols on the central spine, and the bridge offices with three Dark
        // Jedi (g_darkjedi004). The bridge door is sealed by the intruder lockdown (lev40_bridgedoor);
        // a terminal (lev40_comp14) finds the way round: the storage room airlock (lev40_storage,
        // to m40ad). Side rooms (the droid bay's war droids, the north barracks) are left alone
        map: 'm40ab', title: 'Leviathan: Command Deck', at: [9.94, 54.64], face: [1, 0], allies: ['carth', 'bastila'], people: true,
        doors: { d14: [123, 75.15, 0], d11: [122.5, 92.8, -3.14], d16: [151.65, 55, -1.57] },
        locked: ['d14'],
        steps: [
          // sithguard1 / sithguard2 at the ends of their patrols (wp_sithguard1_02 / 2_02)
          { type: 'clear', obj: 'Get past the corridor patrols', trigger: [30, 55, 6],
            spawn: [['trooper', 35.04, 58.85], ['trooper', 35.05, 49.42]] },
          { type: 'clear', obj: 'Clear the west barracks', trigger: [41, 72, 5],
            spawn: [['sithOfficer', 54.4, 74.1], ['trooper', 44.3, 70.1], ['trooper', 48.5, 79.3], ['trooper', 64.5, 79.4],
              ['trooper', 66.5, 70.0]] },
          { type: 'clear', obj: 'Clear the inner barracks', trigger: [62, 64, 4],
            spawn: [['trooper', 66.8, 65.2], ['trooper', 67.1, 49.3], ['trooper', 58.5, 42.3]] },
          // the barracks terminal (lev40_comp14): bridge sealed, another way in
          { type: 'interact', obj: 'Slice the barracks terminal', at: [52.4, 59.2], r: 2, label: 'COMPUTER PANEL',
            then: [{ d: 'lev40_comp14', who: 'Computer Panel', e: [1, 4, 7, 8, 9] }] },
          // sithguard3 / sithguard4 at the ends of their patrols (wp_sithguard3_02 / 4_02)
          { type: 'clear', obj: 'Fight down the central spine', trigger: [72, 50, 6],
            spawn: [['trooper', 74.79, 51.21], ['trooper', 75.14, 59.36]] },
          { type: 'clear', obj: 'Defeat the Dark Jedi in the bridge offices', trigger: [97, 58, 5],
            spawn: [['darkJedi', 116.96, 71.02], ['darkJedi', 105.68, 66.3], ['darkJedi', 122.09, 66.57]] },
          { type: 'exit', obj: 'Through the storage room to the bridge', at: [123.05, 72.19], r: 2 },
        ],
      },
      {
        // lev_m40ad, the bridge: the security room (g_sithtroop003 x5), the long gangway to the
        // bridge door (lev40_bdgdoor), Saul Karath with his guards and two Dark Jedi (all neutral
        // until he's done talking: lev40_saul402), his dying words to Carth, and the bridge computer
        // (lev40_comp25) that opens the hangar's docking bay doors for the Ebon Hawk
        map: 'm40ad', title: 'Leviathan: The Bridge', at: [154.99, 55.09], face: [1, 0], allies: ['carth', 'bastila'], people: true,
        doors: {
          d0: [115, 61.15, 0], d4: [123, 75.15, 0], d8: [100.2, 68, -1.57], d5: [141.15, 55, -1.57],
          d1: [184.5, 63.3, 0], d6: [184.5, 70.5, 0], d9: [184.5, 79.5, 0],
        },
        locked: ['d9'],
        steps: [
          { type: 'clear', obj: 'Clear the bridge security room', trigger: [170, 55, 4],
            spawn: [['trooper', 187.97, 58.95], ['trooper', 185.86, 51.13], ['trooper', 177.17, 51.27], ['trooper', 170.29, 59.37],
              ['trooper', 179.42, 59.56]] },
          { type: 'boss', obj: 'Defeat Admiral Saul Karath', boss: 'saul', fromNpc: 'saulkarath402', at: [276.36, 54.81], face: [-1, 0],
            trigger: [244.9, 55, 4],
            say: [{ d: 'lev40_saul402', e: [21, 22, 23, 24, 25, 26, 27] }],
            from: [['trooper', 'lev40_saulguard'], ['trooper', 'lev40_saulguard'], ['trooper', 'lev40_saulguard'], ['trooper', 'lev40_saulguard'],
              ['darkJedi', 'lev40_sauljedi'], ['darkJedi', 'lev40_sauljedi']],
            then: [{ d: 'lev40_saul402', e: [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] }] },
          { type: 'interact', obj: 'Open the docking bay doors', at: [273.0, 61.1], r: 2, label: 'BRIDGE COMPUTER', exit: true,
            then: [{ d: 'lev40_comp25', who: 'Bridge Computer', e: [2, 4] }] },
        ],
      },
      // the m40ad part's last step is an `exit: true` interact, so it carries on into this one)
      {
        // lev_m40ac, the hangar deck, as KOTOR plays it: Canderous calls in from the Ebon Hawk
        // (lev40_candtrig), the Sith hold the barracks by the elevator (lev40_sithtroopa x6) and the
        // Dark Jedi wait in the side room for the ambush (lev40_wpambush: darkjedim, g_darkjedi02,
        // g_darkjedi03 the apprentice). The hangar control room's Dark Jedi pair, troopers and the
        // albino Sith officer (g_sithcomm02); its far door (lev40_hngcntrlb) is locked until it falls.
        // In the blast-door grid before the bay Malak stops you (lev40_wpmalak): the truth about
        // Revan (lev40_darthmalak), Bastila and Carth stand with you (lev40_carth), Bastila holds him
        // off behind the sealed doors and you run for the Ebon Hawk (lev40_hangar, to ebo_m40ad).
        // The Sith squad in the last corridor is the mod's (KOTOR's run to the ship is empty)
        map: 'm40ac', title: 'Leviathan: Hangar', at: [14.5, 155], face: [1, 0], allies: ['carth', 'bastila'], people: true,
        doors: {
          cntrlb: [141, 155, -1.57], a: [195, 161.55, 0], b: [208.9, 155, -1.57], c: [195, 148.45, -3.14],
          d: [215, 168.85, -3.14], e: [215, 141.15, 0], f: [221.2, 155, -1.57], h: [201, 175, -1.57], i: [229, 175, -1.57],
        },
        // KOTOR's locked blast doors round Malak's grid; c (south, the way round) opens after the fight
        locked: ['a', 'b', 'd', 'e', 'f', 'h', 'i'],
        steps: [
          { type: 'scene', obj: 'Make for the hangar',
            actions: [['say', [{ d: 'lev40_candtrig', who: 'Canderous Ordo (comm)', e: [0] }]]] }, // he calls from the Ebon Hawk: no face
          { type: 'clear', obj: 'Clear the barracks by the elevator', trigger: [38, 156, 4],
            spawn: [['trooper', 44.3, 163.6], ['trooper', 44.7, 167.3], ['trooper', 36.8, 170.3], ['trooper', 39.8, 171.9],
              ['trooper', 43.7, 172.0], ['trooper', 40.5, 168.9]] },
          { type: 'clear', obj: 'Break the Dark Jedi ambush', trigger: [54.4, 154.7, 4],
            spawn: [['darkJedi', 44.3, 141], ['darkJediF', 48.8, 140], ['sithAppren', 46.9, 142]] },
          { type: 'clear', obj: 'Take the hangar control room', trigger: [112, 155, 5],
            spawn: [['darkJedi', 128, 148.9], ['darkJediF', 123.6, 149.5], ['trooper', 122.2, 169], ['trooper', 127.9, 169],
              ['trooper', 121.9, 143.4], ['trooper', 128, 143.4], ['sithOfficer', 125.1, 128.1]],
            opens: ['cntrlb'] },
          // the reveal (lev40_darthmalak: Bastila's cry E40, his greeting E43-48, the Jedi trap E0-2,
          // Bastila's confession E13-15, the Council's programming E16, master versus apprentice E19-20).
          // (user) as KOTOR: he holds Carth and Bastila in stasis and duels you alone; he can't be beaten here
          // (yieldAt), and stays for what follows (yieldStay). They break free (the hangar's own lev40_carth:
          // m40ac., as the Ebon Hawk's lev40_carth is another talk, about Saul: user, Saul's lines in this
          // fight), Bastila holds him off behind the sealed door and only Carth runs with you (E2-12)
          { type: 'boss', obj: 'Face Darth Malak', boss: 'malakLev', at: [199, 155], face: [-1, 0], trigger: [188, 155, 4],
            say: [{ d: 'lev40_darthmalak', e: [40] }, { d: 'lev40_darthmalak', who: 'Darth Malak', e: [43, 44, 46, 47, 48] }, { movie: 'k1/31a' }, { d: 'lev40_darthmalak', who: 'Darth Malak', e: [0, 1, 2, 13] },
              { d: 'lev40_darthmalak', e: [14, 15] }, { d: 'lev40_darthmalak', who: 'Darth Malak', e: [16, 19, 20] }],
            freeze: ['carth', 'bastila'], yieldAt: 0.4, yieldStay: true,
            then: [{ d: 'm40ac.lev40_carth', e: [2, 3, 4, 6, 7, 8, 9, 10, 11, 12] }],
            opens: ['c'], leave: ['bastila'] },
          { type: 'clear', obj: 'Fight through to the docking bay', trigger: [235, 140, 4],
            spawn: [['trooper', 240, 155], ['trooper', 244, 153], ['trooper', 244, 157]] },
          { type: 'exit', obj: 'Get to the Ebon Hawk', at: [257, 155], r: 2.5 },
        ],
      },
      {
        // away on the Ebon Hawk: Carth tells the others who you were, and each of them answers (ebo_carth;
        // the lines for a man). HK-47 gets his memory back
        map: 'm12aa', space: true, title: 'Ebon Hawk: Who You Were', at: [50.6, 49.5], face: [0, -1], allies: [],
        cast: [CARTH([48.2, 48.9], [1, 0.2]), JUHANI([54.6, 47.8], [-1, 0.4]), MISSION([47, 50.8], [1, -0.4]), ZAALBAR([46, 46.2], [1, 0.6]),
          CANDEROUS([56, 46.2], [-1, 0.6]), JOLEE([53.2, 49.6], [-1, 0]), HK47([50.6, 43.6], [0, 1]), T3M4([47.6, 44.4], [0.5, 1])],
        steps: [
          { type: 'scene', obj: 'Face the crew', exit: true,
            actions: [['wait', 0.5], ['say', [{ d: 'ebo_carth', own: C,
              e: [2, 4, 5, 7, 9, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 26, 27, 30, 59, 60, 61, 62, 63, 41, 42, 43, 44, 46, 47, 48, 49, 50, 32, 34, 35] }]]] },
        ],
      },
      {
        // meanwhile (STUNT_18, m44aa_c02): Bastila in Malak's hands
        map: 'm44aa', title: "Meanwhile, in Malak's hands", at: [95.31, 39.21], face: [1, 0], allies: [], meanwhile: true,
        cast: [MALAK('darthmalak', [119.4, 41.4], [0.2, 1]), BASTILA([119.9, 43.6], [-0.2, -1]), one('guard1', 'c_drdwar', [118, 47], [0, -1], { creature: true }),
          one('guard2', 'c_drdwar', [121.6, 47], [0, -1], { creature: true })],
        steps: [
          { type: 'scene', obj: "Meanwhile, in Malak's hands", exit: true,
            actions: [['wait', 0.2], ['say', [{ d: 'm44aa_c02', shots: true, e: [5, 6, 8, 9, 11, 12] }]]] },
        ],
      },
    ],
  },
  lehonBeaches: {
    name: 'Lehon: The Rakatan Beaches', blurb: "The crash site, the One's raiders and war beasts, the temple shield, the Elders' hidden enclave",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_ruins.mp3', par: 540,
    parts: [
      {
        // the Star Forge at last (ebo_starforge): Carth sends word to the Republic, the Sith come, and the
        // ship falls toward the only planet there
        map: 'm12aa', space: true, title: 'Ebon Hawk: The Star Forge', at: [52.6, 74.2], face: [0, 1], allies: [],
        cast: [CARTH([51.3, 77.6], [0.4, -1]), JOLEE([54.2, 76.4], [-0.6, -1])],
        steps: [
          { type: 'scene', obj: 'Look upon the Star Forge', exit: true,
            actions: [['wait', 0.5], ['say', [{ d: 'ebo_starforge', e: [3, 4, 5, 6, 7] }]], ['wait', 1.4], ['say', [{ d: 'ebo_starforge', e: [0, 1, 2] }]]] },
        ],
      },
      {
        // unk_m41aa, Central Beach, where the Ebon Hawk came down: the One's raiding parties with
        // their rancor war beasts (the module's raid spots rak21-24 / r21-22 and b1-2 / r1-2), then
        // his envoys at the ship (unk41_blk1-5, unk41_blackrak): an audience with the One, or his war
        // beasts. Refused (KOTOR's own branch, E5-E7): "Release the war beasts!"
        map: 'm41aa', title: 'Lehon: Central Beach', at: [123.7, 159.3], face: [0.5, 1], allies: ['carth', 'canderous'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Fight off the Rakatan raiders', trigger: [136, 175.3, 6],
            spawn: [['rakataBlack', 137.5, 184.7], ['rakataBlack', 139.9, 181.9], ['rakataBlack', 136.9, 180.3], ['rakataBlack', 135.4, 182.6],
              ['rancorS', 140.4, 186.8], ['rancorS', 138.7, 177.4]] },
          { type: 'clear', obj: 'Break the second raiding party', trigger: [149, 165, 6],
            spawn: [['rakataBlack', 154.5, 163.7], ['rakataBlack', 148.6, 170.7], ['rancorS', 157.2, 172.5], ['rancorS', 146.2, 163.2]] },
          { type: 'scene', obj: 'Return to the Ebon Hawk', trigger: [125, 157, 6],
            actions: [['spawn', 'unk41_blk1'], ['spawn', 'unk41_blk2'], ['spawn', 'unk41_blk3'], ['spawn', 'unk41_blk4'], ['spawn', 'unk41_blk5'],
              ['face', 'unk41_blk1', 'player'],
              ['say', [{ d: 'unk41_blackrak', e: [2, 3] }, { d: 'unk41_blackrak', e: [18] }, { d: 'unk41_blackrak', e: [4, 5, 6, 7] }]]] },
          { type: 'clear', obj: 'Defeat the envoys and their war beasts',
            from: [['rakataBlack', 'unk41_blk1'], ['rakataBlack', 'unk41_blk2'], ['rakataBlack', 'unk41_blk3'], ['rakataBlack', 'unk41_blk4'],
              ['rakataBlack', 'unk41_blk5']],
            spawn: [['rancorS', 123.1, 146.3], ['rancorS', 125.3, 146.4]] },
          { type: 'exit', obj: 'Head east toward the temple', at: [160.6, 124], r: 3 },
        ],
      },
      {
        // unk_m41ad, the Temple Exterior: a Black Rakata war party with two war beasts on the path
        // (g_brakatan02 / 04 / 05 / 07, g_rancor04: hostile in the module), two more rancors on the
        // slope (g_rancor003), and the temple wrapped in its energy shield (unk41_shield_dlg). The
        // way on is south, down to the beach where the Elders hide
        map: 'm41ad', title: 'Lehon: Temple Exterior', at: [163.7, 132], face: [1, 0], allies: ['carth', 'canderous'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Fight through the Rakatan war party', trigger: [176, 129, 6],
            spawn: [['rakataBlack', 182.6, 125.0], ['rakataBlack', 181.3, 131.0], ['rakataBlack', 182.8, 127.7], ['rakataBlack', 183.7, 131.3],
              ['rancorS', 185.4, 131.1], ['rancorS', 189.1, 123.9]] },
          { type: 'clear', obj: 'Drive off the rancors on the slope', trigger: [208, 148, 7],
            spawn: [['rancorS', 207.5, 155.9], ['rancorS', 220.1, 157.4]] },
          { type: 'interact', obj: 'Approach the Temple of the Ancients', at: [254, 131.3], r: 2.5, label: 'ENERGY SHIELD',
            then: [{ d: 'unk41_shield_dlg', who: 'Energy Shield', e: [0] }] },
          { type: 'exit', obj: 'Go south to the beach', at: [193.8, 64.0], r: 3 },
        ],
      },
      {
        // unk_m41ab, South Beach: the young rancors on the sand (g_rancor003), and the Elders' gate
        // behind its ring of energy pillars, watched by a hologram sentry (unk41_holo) who knows Revan
        map: 'm41ab', title: 'Lehon: South Beach', at: [183.4, 135.8], face: [-1, 0.3], allies: ['carth', 'canderous'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Kill the rancors on the beach', trigger: [111.4, 168.3, 9],
            spawn: [['rancorS', 92.7, 180.3], ['rancorS', 102.5, 184.2]] },
          { type: 'scene', obj: 'Find the way through the pillars', trigger: [47.7, 112, 4],
            actions: [['say', [{ d: 'unk41_holo', e: [2, 7, 8] }]]] },
          { type: 'exit', obj: "Enter the Elders' enclave", at: [51.97, 97.23], r: 2.5 },
        ],
      },
      {
        // unk_m42aa, the Elder settlement: the Elder council (unk42_redelder) remembers Revan: the
        // priests of the Infinite Empire, keepers of the Temple, who will not wipe out the One's tribe
        // however much it hunts them. No fighting here, as in KOTOR
        map: 'm42aa', title: 'Lehon: The Elder Settlement', at: [52.7, 36.3], face: [0, 1], allies: ['carth', 'canderous'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Speak with the Elder council', trigger: [52.6, 39, 3],
            actions: [['face', 'unk42_redelder', 'player'],
              ['say', [{ d: 'unk42_redelder', who: 'Rakatan Elder', e: [40, 29, 30, 31, 22, 23, 24, 25, 14, 20, 21] }]]] },
          { type: 'exit', obj: 'Return to the beach', at: [52.6, 26.5], r: 2.5 },
        ],
      },
    ],
  },
  lehonOne: {
    name: 'Lehon: The One', blurb: "The One's patrol on the north beach, his war beasts in their cages, an Elder prisoner, and the temple ritual",
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_ruins.mp3', par: 540,
    parts: [
      {
        // unk_m41ac, North Beach: a Black Rakata patrol with two war beasts (blk1-4wp, rancor01-02wp)
        // that has seen you with the Elders (unk41_blackrak E19: "By order of the One you must die!"),
        // then the gate of the One's settlement (unk41_blkdoor -> unk_m43aa)
        map: 'm41ac', title: 'Lehon: North Beach', at: [158.9, 100.2], face: [0, 1], allies: ['carth', 'canderous'],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Deal with the Black Rakata patrol', trigger: [157, 146, 6],
            say: [{ d: 'unk41_blackrak', e: [19] }],
            spawn: [['rakataBlack', 161.8, 154.7], ['rakataBlack', 167.1, 151.8], ['rakataBlack', 163.9, 154.2], ['rakataBlack', 160.9, 156.9],
              ['rancorS', 161.0, 160.5], ['rancorS', 167.7, 157.7]] },
          { type: 'exit', obj: "Go to the One's settlement", at: [198.5, 199.6], r: 2.5 },
        ],
      },
      {
        // unk_m43aa, the One's settlement: the One remembers Revan's vow (unk43_theone E44-E63:
        // destroy the Elders, bring him their secrets); refused (E6, E7), he pulls the lever
        // (unk43_ranclever) that opens his war beasts' cages (unk43_cagegate) and fights with them
        // and his two guards (unk43_blk1 / 2). In the last cage an Elder scout (unk43_redpris) was
        // left to die. Going back out, the tribe turns on you (unk43_battle: "The Black Rakata shall
        // never fall to you!": the module's wanderers, unk43_blkwand002)
        map: 'm43aa', title: "Lehon: The One's Settlement", at: [202, 36], face: [-0.5, 1], allies: ['carth', 'canderous'],
        people: true, skip: ['unk43_blkwand002'],
        doors: { c1: [18.627, 121.792, 2.36], c2: [48.782, 121.792, -2.36], c3: [18.627, 151.947, 0.79], c4: [48.782, 151.947, -0.79] },
        locked: ['c1', 'c2', 'c3', 'c4'],
        steps: [
          { type: 'scene', obj: 'Meet the One', trigger: [42, 136.8, 5],
            actions: [['face', 'unk43_theone', 'player'],
              ['say', [{ d: 'unk43_theone', e: [44, 45, 46, 47, 51, 62, 63, 6, 7] }]],
              ['walk', 'unk43_theone', 15.5, 137, 2.2, true, 'slow'], ['wait', 0.4],
              ['door', 'c1', 'open'], ['door', 'c2', 'open'], ['door', 'c3', 'open'], ['door', 'c4', 'open'], ['wait', 0.6]] },
          { type: 'boss', obj: 'Defeat the One and his war beasts', boss: 'theOne', fromNpc: 'unk43_theone', at: [18.6, 136.4], face: [1, 0],
            from: [['rancorS', 'unk43_rancor1'], ['rancorS', 'unk43_rancor2'], ['rancorS', 'unk43_rancor3'], ['rancorS', 'unk43_rancor4'],
              ['rakataBlack', 'unk43_blk1'], ['rakataBlack', 'unk43_blk2']] },
          { type: 'scene', obj: 'Free the prisoner in the cage', trigger: [50, 150, 4],
            actions: [['face', 'unk43_redpris', 'player'],
              ['say', [{ d: 'unk43_redpris', who: 'Elder Scout', e: [1, 2, 4, 5, 6, 10, 11] }]],
              ['walk', 'unk43_redpris', 51.1, 136.8, 1.4], ['remove', 'unk43_redpris']] },
          { type: 'clear', obj: 'Fight your way out of the settlement', trigger: [125, 138, 8],
            say: [{ d: 'unk43_battle', who: 'Black Rakata', e: [1] }],
            spawn: [['rakataBlack', 136.3, 135.7], ['rakataBlack', 135.4, 153.5], ['rakataBlack', 183.0, 134.6]] },
          { type: 'clear', obj: 'Break the last of the tribe at the gate', trigger: [205.2, 67.7, 10],
            spawn: [['rakataBlack', 207.4, 43.7], ['rakataBlack', 208.3, 84.3], ['rakataBlack', 228.3, 58.1], ['rakataBlack', 187.8, 36.1],
              ['rakataBlack', 212.4, 67.7]] },
          { type: 'exit', obj: 'Leave by the gate', at: [202.4, 27.5], r: 2.5 },
        ],
      },
      {
        // unk_m41ad, the Temple Exterior again: two rancors on the path (r1 / r2), then the Elders'
        // guide begins the ritual at the shield's edge (unk41_guide_dlg); Jolee and Juhani come after
        // you, warned by a vision (E7-E10), and the three of you go in
        map: 'm41ad', title: 'Lehon: The Temple Shield', at: [163.7, 132], face: [1, 0], allies: [],
        people: true,
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Clear the path to the temple', trigger: [176, 129, 6],
            spawn: [['rancorS', 189.6, 130.8], ['rancorS', 186.8, 123.1]] },
          { type: 'scene', obj: "Meet the Elders' guide at the shield", trigger: [214.9, 130.4, 4],
            actions: [['say', [{ d: 'unk41_guide_dlg', who: 'Elder Guide', e: [1, 2, 6] }]]] },
          { type: 'scene', obj: "Meet the Elders' guide at the shield", join: [['jolee', 214.5, 147.2], ['juhaniAlly', 211.0, 145.1]],
            actions: [['say', [{ d: 'unk41_guide_dlg', e: [7, 8, 9, 10] }]]] },
          { type: 'exit', obj: 'Enter the Temple of the Ancients', at: [255.4, 131.3], r: 2.5 },
        ],
      },
    ],
  },
  lehonTemple: {
    name: 'Lehon: Temple of the Ancients', blurb: 'Climb the temple, face Bastila',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_ruins.mp3', par: 600,
    parts: [
      {
        // unk_m44aa, the Temple main floor, as KOTOR has it: the entrance seals behind you
        // (unk44_exitdoor) and the star door straight ahead is sealed too (unk44_stardoor, plot key
        // punk_stargem), so the way is round the outer corridors: the west wing Dark Jedi
        // (n_darkjedim001 / 002 with Mark I droids c_drdmktwo002), the Mark IV patrol droids
        // (unk44_sithptla-d), two Dark Jedi meditating who know Revan (unk44_darkjed441 / 442,
        // unk44_darkjed001), the Sith Master cutting down training droids behind them
        // (unk44_darkjed443, unk44_sithmast), the prototype shield droids at the east guard post
        // (unk44_shielddrd) and the catacomb stair (-> unk_m44ab, not in this campaign). Back round
        // the east corridor, through the star door past the sentry droids (westroom) and up the
        // stair to the summit (unk44_sw44aa24 -> m44ac)
        map: 'm44aa', title: 'Lehon: Temple Main Floor', at: [95.31, 39.21], face: [0, 1], allies: ['jolee', 'juhaniAlly'],
        people: ['unk44_darkjed441', 'unk44_darkjed442', 'unk44_darkjed443', 'unk44_traindroid'],
        doors: { star: [95.39, 44.98, 0], lock: [78.75, 67.5, -3.14], armory: [78.75, 56.25, -3.14] },
        locked: ['armory'],
        steps: [
          { type: 'clear', obj: 'Clear the guard room off the south corridor', trigger: [63.8, 42, 4],
            spawn: [['darkJedi', 60.52, 50.22]] },
          { type: 'clear', obj: 'Destroy the patrol droid in the west corridor', trigger: [52, 41, 5],
            spawn: [['mkFour', 49.26, 41.47]] },
          { type: 'clear', obj: 'Clear the west wing', trigger: [52.5, 61.9, 5],
            spawn: [['darkJedi', 59.91, 62.9], ['warDroid', 62.81, 60.1], ['darkJediF', 61.41, 73.8], ['warDroid', 58.7, 74.54]] },
          // the two meditating Dark Jedi (fac 5) recognise Revan (light side answer: E0, E2, E3), then attack
          { type: 'scene', obj: 'Find who is meditating in the temple', trigger: [66, 73.1, 3],
            actions: [['face', 'darkjedi441', 'player'], ['face', 'darkjedi442', 'player'],
              ['say', [{ d: 'unk44_darkjed001', who: 'Dark Jedi', e: [0, 2, 3] }]]] },
          { type: 'clear', obj: 'Defeat the Dark Jedi', from: [['darkJediF', 'darkjedi441'], ['darkJedi', 'darkjedi442']], opens: ['lock'] },
          // behind the next door the Sith Master (unk44_sithmast) slaughters a training droid
          // (unk44_traindroid, 1 hp), glad of a worthier opponent
          { type: 'scene', obj: 'Face the Sith Master', trigger: [78.75, 69.5, 3],
            actions: [['arm', 'darkjedi443', 'w_lghtsbr_001', 'red'], ['strike', 'darkjedi443', 'unk44_traindroid'],
              ['face', 'darkjedi443', 'player'], ['say', [{ d: 'unk44_sithmast', who: 'Sith Master', e: [3, 4] }]]] },
          { type: 'boss', obj: 'Defeat the Sith Master', boss: 'templeMaster', fromNpc: 'darkjedi443', at: [74.49, 61.79], face: [-1, 0] },
          { type: 'clear', obj: 'Destroy the prototype droids at the east guard post', trigger: [95.8, 100.5, 4],
            spawn: [['mkFour', 101.55, 94.85], ['mkFour', 98.43, 90.03]] },
          // the catacombs (unk_m44ab) aren't played here: going down their stair stands in for the
          // trip, and the sealed star door opens
    { type: 'exit', obj: 'Go down the catacomb stair', at: [90.02, 62.47], r: 3 },
        ],
      },
      {
        // unk_m44ab, the temple catacombs: two Mark IV guard droids (unk44guarddroid, hostile), the
        // locked passage beyond them, the floor-tile lock on the mass door (unk44_massdoor, floor
        // panels 01-09), and the Rakatan computer behind it that still knows Revan (unk44_lib_dlg):
        // the Star Maps and the Star Forge. Back up the stair
        map: 'm44ab', title: 'Lehon: Temple Catacombs', at: [58.2, 57], face: [0, 1], allies: ['jolee', 'juhaniAlly'],
        doors: { temp: [75.011, 82.514, 0], mass: [73.125, 97.5, 0] }, locked: [],
        steps: [
          { type: 'clear', obj: 'Destroy the guard droids', trigger: [58, 70, 6],
            spawn: [['mkFour', 67.0, 78.6], ['mkFour', 54.2, 78.5]], opens: ['temp'] },
          { type: 'interact', obj: 'Set the floor tiles', at: [73.2, 90.3], r: 2, label: 'FLOOR TILES', opens: ['mass'] },
          { type: 'interact', obj: 'Access the Rakatan computer', at: [73.2, 106.2], r: 2, label: 'RAKATAN COMPUTER',
            then: [{ d: 'unk44_lib_dlg', who: 'Rakatan Computer', e: [0, 10, 11, 12, 13] }] },
          { type: 'exit', obj: 'Climb back to the main floor', at: [58.2, 54.6], r: 2.5 },
        ],
      },
      {
        map: 'm44aa', title: 'Lehon: Temple Main Floor', at: [90, 64], face: [0, -1], allies: ['jolee', 'juhaniAlly'],
        doors: { star: [95.39, 44.98, 0], lock: [78.75, 67.5, -3.14], armory: [78.75, 56.25, -3.14] },
        locked: ['armory'],
        steps: [
          { type: 'scene', obj: 'Back up from the catacombs', actions: [['wait', 0.8]], opens: ['star'] },
          { type: 'clear', obj: 'Fight back round the east corridor', trigger: [128, 106, 6],
            spawn: [['mkFour', 142.71, 104.47]] },
          { type: 'clear', obj: 'Clear the rest of the east corridor', trigger: [142.4, 72, 6],
            spawn: [['mkFour', 142.21, 41.23]] },
          { type: 'clear', obj: 'Destroy the sentry droids behind the star door', trigger: [95.4, 46.5, 4],
            spawn: [['warDroid', 100.14, 50.79], ['warDroid', 90.91, 51.69]] },
          { type: 'exit', obj: 'Climb to the temple summit', at: [101.26, 73.3], r: 2.5 },
        ],
      },
      {
        // unk_m44ac, the Temple summit: Bastila, fallen to the dark side, waits at the far end
        // (unk44_evilbast). She asks Revan to join her (Jolee: escape before Malak comes); refuse and
        // she fights (light side answers throughout). Beaten, she tries once more, Jolee pleads with
        // her, and she vows to stand at Malak's side. Jolee: shut down the temple's energy shield at
        // the Rakatan computer up here (unk44_exittrig, unk44_comp), then back down the stair
        map: 'm44ac', title: 'Lehon: Temple Summit', at: [58.05, 58.51], face: [0, 1], allies: ['jolee', 'juhaniAlly'],
        people: ['unk44_evilbast'],
        doors: { d0: [58.12, 52.5, 0], d1: [58.12, 45, 0] }, locked: ['d0'],
        steps: [
          { type: 'boss', obj: 'Face Bastila', boss: 'bastilaFallen', fromNpc: 'bastilae', at: [109.24, 71.26], face: [-1, 0], trigger: [89, 71.4, 5],
            say: [{ d: 'unk44_evilbast', who: B, e: [152] }, { d: 'unk44_evilbast', e: [153] },
              { d: 'unk44_evilbast', who: B, e: [155, 157, 160, 162, 164, 170, 166] }],
            then: [{ d: 'unk44_evilbast', who: B, e: [30, 33, 34, 37, 39, 42, 44] }, { d: 'unk44_evilbast', e: [69] },
              { d: 'unk44_evilbast', who: B, e: [70, 48, 49] }] },
          { type: 'interact', obj: 'Shut down the temple shield', at: [125.4, 62.08], r: 2, label: 'RAKATAN COMPUTER',
            say: [{ d: 'unk44_exittrig', e: [0, 1] }],
            then: [{ d: 'unk44_comp', who: 'Rakatan Computer', e: [0, 2, 3] }] },
          { type: 'exit', obj: 'Head back down to the Ebon Hawk', at: [58.16, 54.11], r: 2.5 },
        ],
      },
      {
        // unk_m41aa, back at the ship: Carth asks after Bastila (unk41_carth)
        // at: KOTOR's pcstart (user: [128.5, 154] has no floor, and you stood in the void under the beach)
        map: 'm41aa', title: 'Lehon: Back at the Ebon Hawk', at: [123.7, 159.3], face: [-0.55, -0.85], allies: ['jolee', 'juhaniAlly'],
        cast: [CARTH([111.3, 141.3], [0.8, 0.5])],
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Tell Carth what happened to Bastila', trigger: [115, 144, 4.5], exit: true,
            actions: [['face', 'carth', 'player'], ['say', [{ d: 'unk41_carth', own: C, e: [38, 43, 44, 45, 46, 48, 49, 50, 52] }]]] },
        ],
      },
      {
        // the Republic fleet has come (STUNT_42, m12aa_c05): Admiral Dodonna and Master Vandar on the comm
        map: 'm12aa', space: true, title: 'Ebon Hawk: The Republic Fleet', at: [52.6, 74.2], face: [0, 1], allies: [],
        cast: [CARTH([51.3, 77.6], [0.4, -1]), JOLEE([54.2, 76.4], [-0.6, -1])],
        steps: [
          { type: 'scene', obj: 'Answer the Republic fleet', exit: true,
            actions: [['wait', 0.5], ['say', [
              { d: 'm12aa_c05', e: [0] },
              { d: 'm12aa_c05', who: 'Admiral Dodonna (comm)', e: [1] },
              { d: 'm12aa_c05', e: [2] },
              { d: 'm12aa_c05', who: 'Admiral Dodonna (comm)', e: [3] },
              { d: 'm12aa_c05', e: [4] },
              { d: 'm12aa_c05', who: 'Admiral Dodonna (comm)', e: [5] },
              { d: 'm12aa_c05', e: [6] },
              { d: 'm12aa_c05', who: 'Admiral Dodonna (comm)', e: [8] },
              { d: 'm12aa_c05', e: [11] },
              { d: 'm12aa_c05', who: 'Admiral Dodonna (comm)', e: [15] },
              { d: 'm12aa_c05', who: 'Vandar Tokare (comm)', e: [16] },
              { d: 'm12aa_c05', who: 'Admiral Dodonna (comm)', e: [17] },
              { d: 'm12aa_c05', who: 'Vandar Tokare (comm)', e: [18, 19] },
              { d: 'm12aa_c05', who: 'Admiral Dodonna (comm)', e: [21] },
              { d: 'm12aa_c05', e: [22] },
              { d: 'm12aa_c05', who: 'Vandar Tokare (comm)', e: [23] }]]] },
        ],
      },
    ],
  },
  starforge: {
    name: 'Star Forge: Final Assault', blurb: 'Deck by deck to Darth Malak',
    outfit: 'pmbim', saber: true, force: true, music: 'mus_bat_slehey.mp3', par: 780,
    parts: [
      {
        // sta_m45aa, deck one, as KOTOR plays it: the Jedi strike team lands with you (sta_jedi001-004,
        // k_sta_jedifem) and Dark Jedi come out of the lift (sta45a_sith01-04): the Jedi stay to hold
        // the bay. At the cross corridor a cutaway to Malak (k_sta_malak1): he sends the Star Forge's
        // battle droids, which burst in from both sides (sta45_droid_cut1-4) while more blast through
        // the far doors (sta45a_assault3). Down the west corridor to the south hall, where Dark Jedi
        // are cutting down the Jedi who went ahead (k_sta_darkjedi1-3 / k_sta_lightjedi1-3,
        // k_sta_jedidark), then the lift down to deck two (sta45a_west_45b)
        map: 'm45aa', title: 'Star Forge: Deck One', at: [68.49, 165], face: [0, -1], allies: ['juhaniAlly', 'jolee'],
        people: ['sta_jedi001', 'sta_jedi002', 'sta_jedi003', 'sta_jedi004', 'sta45a_sith01', 'sta45a_sith02', 'sta45a_sith03', 'sta45a_sith04',
          'sta45_droid_cut1', 'sta45_droid_cut2', 'sta45_droid_cut3', 'sta45_droid_cut4', 'sta45a_assault3',
          'k_sta_lightjedi1', 'k_sta_lightjedi2', 'k_sta_lightjedi3', 'k_sta_darkjedi1', 'k_sta_darkjedi2', 'k_sta_darkjedi3'],
        doors: {}, locked: [],
        steps: [
          // the Jedi Knight's briefing (Malak branch: E4, E5, E7), cut off by the Dark Jedi (E8, E9);
          // the Jedi meet them where KOTOR puts them (sta_way_sithjed2-4 / sta_way_jed5-7)
          { type: 'scene', obj: 'Land with the Jedi strike team',
            actions: [['face', 'sta_jedi001', 'player'],
              ['say', [{ d: 'k_sta_jedifem', who: 'Jedi Knight', e: [4, 5, 7] }]],
              ['arm', 'sta45a_sith01', 'w_lghtsbr_001', 'red'], ['arm', 'sta45a_sith02', 'w_lghtsbr_001', 'red'],
              ['arm', 'sta45a_sith03', 'w_lghtsbr_001', 'red'], ['arm', 'sta45a_sith04', 'w_lghtsbr_001', 'red'],
              ['walk', 'sta45a_sith01', 86.1, 163.7, 2.4, false], ['walk', 'sta45a_sith02', 89.4, 161.2, 2.4, false],
              ['walk', 'sta45a_sith03', 88.0, 156.9, 2.4],
              ['say', [{ d: 'k_sta_jedifem', who: 'Jedi Knight', e: [8, 9] }]],
              ['arm', 'sta_jedi001', 'w_lghtsbr_001', 'blue'], ['arm', 'sta_jedi002', 'w_lghtsbr_001', 'blue'],
              ['arm', 'sta_jedi003', 'w_lghtsbr_001', 'green'], ['arm', 'sta_jedi004', 'w_lghtsbr_001', 'blue'],
              ['walk', 'sta_jedi002', 84.4, 162.9, 2.4, false], ['walk', 'sta_jedi003', 87.6, 160.6, 2.4, false],
              ['walk', 'sta_jedi004', 86.3, 156.2, 2.4],
              ['duel', 'sta_jedi002', 'sta45a_sith01', 3]] },
          // the cutaway to Malak and his Sith Master, then the droids (fac 5 until the cutscene)
          { type: 'clear', obj: 'Destroy the battle droids at the cross corridor', trigger: [68.5, 58, 5],
            say: [{ d: 'k_sta_malak1', e: [2, 3, 4, 5, 6, 8] }],
            from: [['warDroid', 'sta45_droid_cut1'], ['warDroid', 'sta45_droid_cut2'], ['warDroid', 'sta45_droid_cut3'],
              ['warDroid', 'sta45_droid_cut4']] },
          { type: 'clear', obj: 'Hold off the droids blasting through the side doors',
            from: [['warDroid', 'sta45a_assault3'], ['warDroid', 'sta45a_assault3'], ['warDroid', 'sta45a_assault3'],
              ['warDroid', 'sta45a_assault3']] },
          // the south hall (sta_cutscene2): the Jedi who went ahead (8 hp in KOTOR) fall to Malak's
          // Dark Jedi, who turn on you
          { type: 'scene', obj: 'Find the Jedi who went ahead', trigger: [28.2, -57.3, 7],
            actions: [['arm', 'k_sta_lightjedi1', 'w_lghtsbr_001', 'blue'], ['arm', 'k_sta_lightjedi2', 'w_lghtsbr_001', 'green'],
              ['arm', 'k_sta_lightjedi3', 'w_lghtsbr_001', 'blue'], ['arm', 'k_sta_darkjedi1', 'w_lghtsbr_001', 'red'],
              ['arm', 'k_sta_darkjedi2', 'w_lghtsbr_001', 'red'], ['arm', 'k_sta_darkjedi3', 'w_lghtsbr_001', 'red'],
              ['duel', 'k_sta_darkjedi2', 'k_sta_lightjedi2', 3], ['strike', 'k_sta_darkjedi1', 'k_sta_lightjedi1'],
              ['strike', 'k_sta_darkjedi2', 'k_sta_lightjedi2'], ['strike', 'k_sta_darkjedi3', 'k_sta_lightjedi3'],
              ['face', 'k_sta_darkjedi1', 'player'], ['say', [{ d: 'k_sta_jedidark', e: [5] }]]] },
          { type: 'clear', obj: 'Defeat the Dark Jedi',
            from: [['darkJediF', 'k_sta_darkjedi1'], ['darkJediF', 'k_sta_darkjedi2'], ['darkJediF', 'k_sta_darkjedi3']] },
          { type: 'exit', obj: 'Descend to deck two', at: [-15.97, -78], r: 2.5 },
        ],
      },
      {
        // sta_m45ab, deck two: on the way in, a cutaway to Malak in the arena (k_sta45_malak2): the
        // droids failed, Revan is here, send all the troops and the apprentices. Sith troopers and Dark
        // Jedi come at you from the deck's own spawn points (sta_spawner_1-4 / sta_horde_spawn;
        // sta45b_trooper, k_sta_darkjedien, the apprentices sta45b_apprentic / appren001 / appren002)
        // along the cross corridor, the centre shaft and the arena. The lift (sta45b_sta45c) is behind
        // the turret door (sta_turret_door: "cannot be opened while the turrets are active"): the
        // defence computer in the east room (sta45_turretcomp) shuts the turrets down
        map: 'm45ab', title: 'Star Forge: Deck Two', at: [-15.97, -112], face: [0, -1], allies: ['juhaniAlly', 'jolee'],
        doors: { turret: [0.91, -201.11, 0.28] }, locked: [],
        steps: [
          { type: 'scene', obj: 'Push into deck two', trigger: [-16, -135, 5],
            actions: [['say', [{ d: 'k_sta45_malak2', e: [2, 3, 4, 5, 7, 8, 9, 10, 11] }]]] },
          // (user: too few, more to fight through, as KOTOR) its horde spawns keep sending troops: each spawn point
          // (sta_spawner_1-4 round sta_horde_spawn) sends a second wave as the first falls (no trigger: at once)
          { type: 'clear', obj: 'Fight through the cross corridor', trigger: [5, -136.7, 6],
            spawn: [['trooper', 16.9, -136.7], ['trooper', 22.3, -136.6], ['trooper', 33.1, -136.4], ['darkJediF', 37.2, -137.8],
              ['trooper', 25.6, -136.7], ['sithAppren', 37.2, -136.2]] },
          { type: 'clear', obj: 'Hold off the troops from the spawn points',
            spawn: [['darkJedi', 37.2, -137.8], ['trooper', 33.1, -136.4], ['trooper', 22.3, -136.6], ['darkJediF', 16.9, -136.7], ['trooper', 25.6, -136.7]] },
          { type: 'clear', obj: 'Push down the central shaft', trigger: [68.4, -160, 5],
            spawn: [['trooper', 68.2, -183.1], ['trooper', 66.5, -181.5], ['trooper', 70, -181.5], ['trooper', 66.5, -184.6], ['trooper', 70, -184.6],
              ['darkJedi', 68.2, -186]] },
          { type: 'clear', obj: 'Break the second wave in the shaft',
            spawn: [['sithAppren', 68.2, -183.1], ['sithAppren', 66.5, -184.6], ['trooper', 70, -181.5], ['trooper', 66.5, -181.5], ['darkJediF', 70, -184.6]] },
          { type: 'clear', obj: "Defeat Malak's apprentices in the arena", trigger: [68.4, -196, 6],
            spawn: [['darkJediF', 117.5, -207.2], ['darkJedi', 116, -205], ['darkJediDbl', 116, -209.4], ['trooper', 112, -204], ['trooper', 112, -210]] },
          { type: 'clear', obj: 'Fight off the reinforcements in the arena',
            spawn: [['trooper', 117.5, -207.2], ['trooper', 114, -205], ['trooper', 114, -209.4], ['darkJedi', 112, -207.2], ['sithAppren', 110, -205]] },
          // the computer also makes the Star Forge robes (sta45_turretcomp E6, E9: "GENERATING ROBES..."; user: they come
          // in this room, loadout.js starforge `until`): worn from here on
          { type: 'interact', obj: 'Shut down the turrets at the defence computer', at: [143, -176], r: 2, label: 'DEFENCE COMPUTER',
            then: [{ d: 'sta45_turretcomp', who: 'Star Forge Computer', e: [0, 2, 5, 6, 9, 18, 20] }], opens: ['turret'], gear: true },
          // the way back west to the lift crosses the turret field: the last troops wait there
          { type: 'clear', obj: 'Cut through the guards at the lift', trigger: [55, -205, 6],
            spawn: [['trooper', 43.5, -198.3], ['trooper', 44.5, -208.2], ['darkJediF', 28.7, -210.4], ['darkJedi', 26.9, -200.5],
              ['trooper', 13.1, -213.8], ['trooper', 10.6, -204]] },
          { type: 'exit', obj: 'Take the lift up to deck three', at: [-1.5, -192.77], r: 2.5 },
        ],
      },
      // m45ab part, change the last step's obj 'Take the lift up to Malak' to 'Take the lift up to deck three')
      {
        // sta_m45ac, deck three, as KOTOR plays it: a cutaway to Malak's hologram ordering Bastila to
        // kill Revan in the command centre (k_sta_lightcut). The Sith troopers in the lift corridor
        // (k_sta_trooperenc), reinforcements from the deck's spawn points (sta_horde_spawn), the three
        // Sith held in the stasis field before the freeze door (k_sta_sithfreeze*, sta_door_freeze:
        // here the field fails as you come up and they fight; KOTOR leaves them frozen unless
        // released). Bastila in the command centre (sta_way_bastila): her duel (k_sta_bastila E63-67),
        // beaten, the redemption (E0-27), Malak's Dark Jedi jumping in (k_sta_darkjedi, the
        // sta_sithjump points) with Bastila at your side, and she stays to turn the battle with her
        // Battle Meditation (k_sta_bastlast E31-33). East through the droid generator rooms
        // (k45_plc_*droid generators, sta_way_*droid spawns), shutting them down opens Malak's door
        // (k_sta_maldoor, k45_door_malak) to the lift (sta45c_sta45d)
        map: 'm45ac', title: 'Star Forge: Deck Three', at: [-0.5, -195.8], face: [0.3, -1], allies: ['juhaniAlly', 'jolee'], people: true,
        // the hologram, and Malak's Jedi-draining scene at the far door, not placed
        skip: ['sta45c_malak', 'sta_45darthmalak', 'sta_jedivic1', 'sta_jedivic2'],
        doors: { freeze: [-15.965, -107.298, 0], maldoor: [107.47, 3.088, -1.76] },
        locked: [],
        steps: [
          { type: 'scene', obj: 'Reach deck three',
            actions: [['say', [{ d: 'k_sta_lightcut', e: [2, 3, 4, 5, 6, 7, 8, 9, 10] }, { d: 'k_sta_lightcut', who: 'Darth Malak', e: [14, 15] }]]] },
          { type: 'clear', obj: 'Clear the troopers in the lift corridor', trigger: [6, -205, 5],
            spawn: [['trooper', 18.5, -201.8], ['trooper', -10.2, -220.9], ['trooper', -13.7, -210.8], ['trooper', 21.0, -212.2]] },
          { type: 'clear', obj: 'Stop the reinforcements in the cross corridor', trigger: [68, -145, 5],
            spawn: [['trooper', 35.8, -136.7], ['trooper', 30.5, -136.6], ['darkJediF', 25, -137]] },
          { type: 'clear', obj: 'Defeat the Sith breaking out of stasis', trigger: [-16, -128, 4],
            from: [['darkJedi', 'k_sta_sithfreeze'], ['darkJedi', 'k_sta_sithfreeze3'], ['darkJediDbl', 'k_sta_sithfreeze2']],
            // (user, as KOTOR) past the three at the command centre's door Revan is cut off from the others and faces
            // Bastila alone; they catch up after her (the regroup below)
            opens: ['freeze'], leave: ['juhaniAlly', 'jolee'] },
          { type: 'boss', obj: 'Face Bastila', boss: 'bastilaFallen', at: [-32.8, -39.3], face: [1, 0], trigger: [-16, -60, 5],
            say: [{ d: 'k_sta_bastila', e: [63] }, { d: 'k_sta_bastila', who: 'Bastila Shan', e: [64, 65] }, { d: 'k_sta_bastila', e: [66, 67] }] },
          // beaten, she talks: the light side path (E0, 4, 6, 13, 15, the Jedi code E18-21, E23, E27)
          { type: 'scene', obj: 'Reach Bastila',
            actions: [['wait', 2], ['clearDead'],
              ['say', [{ d: 'k_sta_bastila', who: 'Bastila Shan', e: [0, 4, 6, 13, 15, 18, 19, 20, 21, 23, 27] }]]] },
          { type: 'clear', obj: "Fight Malak's Dark Jedi beside Bastila", join: [['bastila', -30, -40]],
            say: [{ d: 'k_sta_darkjedi', who: 'Dark Jedi', e: [0] }, { d: 'k_sta_darkjedi', e: [1] }, { d: 'k_sta_darkjedi', who: 'Dark Jedi', e: [2] }],
            spawn: [['darkJedi', -15.9, -61.9], ['darkJediF', -13.8, -62.0], ['darkJediDbl', -18.2, -61.9]],
            then: [{ d: 'k_sta_bastlast', e: [31, 32, 33] }], leave: ['bastila'] },
          { type: 'scene', obj: 'Regroup with the others', join: [['juhaniAlly', -27.5, -42.5], ['jolee', -27.5, -37.5]], actions: [['wait', 0.6]] },
          { type: 'clear', obj: 'Destroy the droids at the first generators', trigger: [29, -41.1, 5],
            spawn: [['assassinDroid', 47.7, -30.2], ['mkTwo', 52.6, -42.4]] },
          { type: 'interact', obj: 'Shut down the assassin droid generator', at: [41, -24], r: 2, label: 'DROID GENERATOR',
            then: [{ d: 'k_sta_gen_assass', who: 'Droid Generator', e: [0, 3, 7] }] },
          { type: 'clear', obj: 'Push past the Mark IV and guardian droids', trigger: [60, -22, 5],
            spawn: [['mkFour', 64.7, -18.5], ['spyderDroid', 74.1, -28.0], ['spyderDroid', 70, -31]] },
          { type: 'clear', obj: 'Destroy the probe and war droids', trigger: [78, -6, 5],
            spawn: [['probeDroid', 76.4, -1.4], ['warDroid', 88.4, -6.4], ['warDroid', 90, -2]] },
          { type: 'interact', obj: 'Shut down the war droid generator', at: [94, -12], r: 2, label: 'DROID GENERATOR',
            then: [{ d: 'k_sta_gen_war', who: 'Droid Generator', e: [0, 3, 7] }, { d: 'k_sta_doorcomp', who: 'Star Forge Computer', e: [1] }],
            opens: ['maldoor'] },
          { type: 'exit', obj: 'Go on to face Malak', at: [114.5, 1.6], r: 2.5 },
        ],
      },
      {
        // sta_m45ad, the viewing platform: Malak alone among the captive Jedi he feeds on
        // (sta_plc_captive*), the party left behind the sealed door. His duel conversation
        // (k_sta_darthmalak): the greeting with light side answers, and his last words when he falls.
        // Then out by the lift (k45_door_end, k45d_map_elevato)
        map: 'm45ad', title: 'Star Forge: Darth Malak', at: [202.16, 257], face: [0, -1], allies: [], music: 'mus_bat_malak.mp3',
        people: ['sta_45darthmalak'], skip: ['sta_carth', 'sta_bastila'],
        cast: [one('sta_carth', 'p_carthbb', [229, 283.6], [-0.7, -0.7], { head: 'p_carthh' }), one('sta_bastila', 'p_bastilabb', [227.4, 285.2], [-0.5, -0.9], { head: 'p_bastilah', female: true })],
        doors: { end: [231.44, 287.05, -0.79] }, locked: [],
        steps: [
          { type: 'boss', obj: 'Defeat Darth Malak', boss: 'malak', fromNpc: 'sta_45darthmalak', at: [202.18, 247.61], face: [0, 1],
            say: [{ d: 'k_sta_darthmalak', who: 'Darth Malak', e: [20, 21, 34, 36, 37, 38, 31, 24] }],
            then: [{ d: 'k_sta_darthmalak', who: 'Darth Malak', e: [8, 9, 10, 11, 12, 13] }], opens: ['end'] },
          // Carth and Bastila at the lift (k_sta_carth): the fleet is through, time to go
          { type: 'scene', obj: 'Find Carth and Bastila', trigger: [226, 281.5, 6],
            actions: [['spawn', 'sta_carth'], ['spawn', 'sta_bastila'], ['face', 'sta_carth', 'player'], ['face', 'sta_bastila', 'player'],
              ['say', [{ d: 'k_sta_carth', e: [30, 42, 38] }]]] },
          { type: 'exit', obj: 'Escape the Star Forge', at: [238.4, 293.7], r: 2.5 },
        ],
      },
      {
        // unk_m41ad, the temple steps (STUNT_57, m41ad_c01): the Republic and the Jedi honour the crew
        map: 'm41ad', title: 'Lehon: The Saviors of the Republic', at: [256, 132], face: [1, 0], allies: [],
        cast: [one('yoda', 'n_yoda', [259, 131.2], [-1, 0]), one('dodonna', 'n_dodonna', [259, 132.8], [-1, 0], { head: 'n_dodonnah', female: true }),
          one('jedi1', 'n_jedicounf', [260.6, 131.9], [-1, 0], { head: 'pfhc01', female: true }),
          BASTILA([254.6, 130.7], [1, 0]), CARTH([254.6, 133.3], [1, 0]), JOLEE([253.2, 130.5], [1, 0]), JUHANI([253.2, 133.5], [1, 0]), MISSION([251.8, 130.9], [1, 0]),
          ZAALBAR([251.6, 132], [1, 0]), CANDEROUS([251.8, 133.2], [1, 0]), HK47([250.2, 130.8], [1, 0]), T3M4([250.2, 133], [1, 0])],
        doors: {}, locked: [],
        steps: [
          { type: 'scene', obj: 'Stand with your crew', exit: true,
            actions: [['wait', 0.8], ['say', [{ d: 'm41ad_c01', e: [2, 5, 8, 14] }]]] },
        ],
      },
    ],
  },
};

// KOTOR 2: campaign_k2.js, campaign_k2b.js, campaign_k2c.js
Object.assign(CAMPAIGNS, K2_CAMPAIGNS, K2B_CAMPAIGNS, K2C_CAMPAIGNS);
// speakers with no face to show (campaign _speakerEnt): machines, places, things that talk in KOTOR's conversations
const OBJECT_SPEAKER = /\b(computer|control|system|panel|terminal|console|shield|generator|alarm|statue|toxin|rift|cave|authority)\b/i;
const SCENE_RUN = 4.5; // m/s: a scene's 'walk' is a run (life.js: over 2.6 plays the run clip)
// scene actions whose people the scene camera looks at between two lines (campaign _act, main.js sceneCamera)
const SCENE_ACTS = new Set(['walk', 'duel', 'shoot', 'strike', 'arm', 'die', 'spawn', 'body', 'inTank']);
// speakers who are nobody in particular: the nearest person will do for them (campaign _speakerEnt)
const GENERIC_SPEAKER = /\b(guard|guards|soldier|student|hopeful|trooper|officer|commander|warrior|chieftain|mercenary|survivor|villager|wookiee|rakata|thug|patron|citizen|worker|captain|leader|sith|vulkar|bek|sand people|selkath|scientist|engineer|technician|pilot|prisoner|slave|apprentice|dark jedi|jedi|master|elder|scout|sentry|hunter|gang|member)\b/i;
const K1_SPEAKERS = { ...SPEAKERS }; // the two games share tags (KOTOR 2's 'carth' is the Admiral)
Object.assign(SPEAKERS, K2_SPEAKERS, K2B_SPEAKERS, K2C_SPEAKERS);
// who stands in the area from the start: a KOTOR 1 part that only names a cast shows that cast
const partPeople = (def, p) => p.people || (def.game !== 'k2' && p.cast ? p.cast.map((c) => c.tag) : false);

// KOTOR 1 and KOTOR 2 are separate stories with a save each
export const gameOf = (id) => CAMPAIGNS[id]?.game || 'k1';
// (user) who KOTOR 1's hero was is the story's secret: "Avner" until Malak says it on the Leviathan's bridge, Revan
// from the hangar after it (part 4 of the Leviathan) on. Everywhere outside the story (Bloody Palace, arena, free play): Avner
export const HERO_K1 = 'Avner';
const REVEAL = ['leviathan', 4];
export function k1Hero(id, partIdx) {
  const ids = Object.keys(CAMPAIGNS).filter((k) => gameOf(k) === 'k1'), i = ids.indexOf(id), r = ids.indexOf(REVEAL[0]);
  return i >= 0 && (i > r || (i === r && partIdx >= REVEAL[1])) ? 'Revan' : HERO_K1;
}
const saveKey = (game) => (game === 'k2' ? 'kotordmc.save.k2.v1' : 'kotordmc.save.v1');
// parts added in the middle of a chapter: saves from before count the old way. Per save version, the moves made
// after it: { chapter: old part number -> new }. A save without v is version 1
const shift = (from, by) => (p) => (p >= from ? p + by : p);
const MOVED = [
  [2, { tarisLower: shift(1, 1), swoop: shift(1, 1), leviathan: shift(0, 1), lehonBeaches: shift(0, 1) }],
  [3, { tarisUpper: shift(3, 2) }], // the Upper City cantina: the duel ring and Bendak's death match
  // ...moved to the swoop chapter, before T3-M4 (user): saves in the two ring parts go on to the Upper City North
  [4, { tarisUpper: (p) => (p >= 5 ? p - 2 : p >= 3 ? 3 : p), swoop: shift(5, 2) }],
  // ...and out again to a chapter of its own after the Sith Base (user): saves in the two ring parts go on to T3-M4
  [5, { swoop: (p) => (p >= 7 ? p - 2 : p >= 5 ? 5 : p) }],
  // the Rift chapter: no sea floor (its part 0) and the way back past Bandon after the Rift (user)
  [6, { manRift: (p) => (p <= 1 ? 0 : p === 2 ? 1 : p) }],
  // Tatooine: the enclave before the Dune Sea (user: Sand People territory ends at the enclave gate)
  [7, { tatooine: (p) => (p === 0 ? 1 : p === 1 ? 0 : p) }],
  // Nar Shaddaa: Mira breaks out through the tunnels in her own part, not across the docks (user)
  [8, { narJekk: (p) => (p >= 8 ? p - 1 : p) }],
];
const SAVE_V = MOVED[MOVED.length - 1][0];
export const loadSave = (game = 'k1') => {
  try {
    const s = JSON.parse(localStorage.getItem(saveKey(game)) || 'null');
    if (!s) return s;
    for (const [v, moves] of MOVED) {
      const m = (s.v || 1) < v && moves[s.campaign];
      if (m) s.part = m(s.part);
    }
    s.v = SAVE_V;
    return s;
  } catch { return null; }
};
export const BEST_KEY = 'kotordmc.campaignBest.';
const GRADES = ['D', 'C', 'B', 'A', 'S'];

// module NPCs a part's steps use (scene actors, NPCs that turn hostile): their models must load,
// and they stand still until their scene
function partActors(p) {
  const actors = new Set();
  if (p.tank) actors.add(p.tank);
  for (const s of p.steps) {
    for (const [, id] of s.from || []) actors.add(id);
    if (s.fromNpc) actors.add(s.fromNpc);
    for (const a of s.actions || []) {
      if (['spawn', 'walk', 'face', 'arm', 'remove', 'die', 'shoot', 'strike', 'duel', 'place', 'inTank', 'enlist'].includes(a[0]) && a[1] !== 'player') actors.add(a[1]);
      if (['shoot', 'strike', 'duel'].includes(a[0]) || (a[0] === 'face' && a[2] !== 'player')) actors.add(a[2]);
    }
  }
  return actors;
}

// stage-shaped description of one part (the loader reads models, map, loadout and music from it)
export function campaignStage(id, partIdx) {
  const def = CAMPAIGNS[id];
  if (!def || def.planned) return null;
  const p = def.parts[Math.min(partIdx, def.parts.length - 1)];
  const c = { ...def, ...p.play }; // played as a teammate: own body, head, weapon, styles
  const kinds = new Set(), fighters = new Set();
  for (const s of p.steps) {
    for (const [k] of s.spawn || []) kinds.add(k);
    if (s.boss) fighters.add(s.boss);
    for (const [f] of s.join || []) fighters.add(f);
    for (const a of s.actions || []) if (a[0] === 'enlist') fighters.add(a[2]);
  }
  for (const s of p.steps) for (const [k] of s.from || []) kinds.add(k);
  const actors = partActors(p);
  return { name: c.name + ': ' + p.title.replace(/^.*?: /, ''), map: p.map, outfit: p.outfit || c.outfit, forceOutfit: p.outfit || p.play?.outfit || null, play: p.play || null,
    game: c.game || null,
    saber: p.saber ?? c.saber, force: c.force, forceAt: p.steps.findIndex((s) => s.force) + 1 /* no Force before this step */, allies: p.allies || [], music: p.music || c.music, at: p.at,
    waves: [[...kinds].map((k) => [k, 1])], fighters: [...fighters], people: partPeople(def, p), actors: [...actors], models: p.models || [], hideRooms: p.hideRooms || null, space: !!p.space,
    cast: (p.cast || []).map((m) => { const d = teamArmor(id, m.model); return d ? { ...m, model: d.body, tex: d.tex } : m; }) /* teammates in the scenes wear their armour too */, head: c.head || null, hero: c.hero || k1Hero(id, partIdx), sword: c.sword || null };
}

// red force field texture: scanlines + bright rim (KOTOR force field look)
let _fieldTex = null;
function fieldTexture() {
  if (_fieldTex) return _fieldTex;
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 4) { x.fillStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(y * 0.4)})`; x.fillRect(0, y, 64, 2); }
  const g = x.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.12, 'rgba(255,255,255,0)'); g.addColorStop(0.88, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.9)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 128);
  _fieldTex = new THREE.CanvasTexture(cv);
  _fieldTex.wrapT = THREE.RepeatWrapping;
  return _fieldTex;
}

const $ = (id) => document.getElementById(id);
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const _v = new THREE.Vector3();

// mouth shapes for a line without a .lip file, in the format of one: [time, shape, ...]. KOTOR's 16 shapes:
// 0 ee, 1 eh, 2 schwa, 3 ah, 4 oh, 5 ooh, 6 y, 7 s, 8 f / v, 9 n, 10 th, 11 m / p / b (shut), 12 t / d,
// 13 sh, 14 l / r, 15 k / g
const LIP_OF = { a: 3, e: 1, i: 0, o: 4, u: 5, y: 6, s: 7, z: 7, c: 7, x: 7, f: 8, v: 8, n: 9, m: 11, p: 11, b: 11, t: 12, d: 12, j: 13, l: 14, r: 14, k: 15, g: 15, q: 15, h: 2, w: 5 };
function lipGuess(text, dur) {
  const shapes = [];
  for (const ch of text.toLowerCase()) {
    const s = LIP_OF[ch] ?? (/[\s.,;:!?-]/.test(ch) ? 11 : null);
    if (s != null && s !== shapes[shapes.length - 1]) shapes.push(s);
  }
  // about nine shapes a second reads as speech: more is a flutter
  const n = Math.max(1, Math.min(shapes.length, Math.round(dur * 9))), out = [];
  for (let i = 0; i < n; i++) out.push(+(dur * i / n).toFixed(2), shapes[Math.floor(i * shapes.length / n)] ?? 11);
  out.push(+dur.toFixed(2), 11);
  return out;
}

export class Campaign {
  constructor(game, id, partIdx) {
    this.game = game;
    this.id = id;
    this.def = CAMPAIGNS[id];
    this.partIdx = Math.min(partIdx, this.def.parts.length - 1);
    game.audio.locked = true; // the campaign picks the music (area theme / battle), not the menu track
    this.part = this.def.parts[this.partIdx];
    // run stats (carried across parts of one run, and across sessions by the save)
    const save = new URLSearchParams(location.search).get('resume') ? loadSave(gameOf(id)) : null;
    this.resume = save && save.campaign === id && save.part === this.partIdx ? save : null;
    this.run = this.resume?.run ? { ...this.resume.run }
      : { id, part: this.partIdx, time: 0, deaths: 0, dmg: 0, styleSum: 0, combatT: 0, kills: 0, hp: null };
    this.stepIdx = -1;
    this.step = null;
    this.active = null;   // per-step runtime state
    this.fields = {};     // door key -> { mesh, blocker }
    this.queue = [];      // dialogue lines being shown
    this.modal = null;    // 'talk' | 'results' | 'fade' while gameplay is paused
    this._ui();
  }

  // KOTOR (x, y) -> game position on the floor
  // (a spot just off the walkmesh used to fall back to KOTOR z = 0, metres under the floor on raised
  // areas: the beacon sank out of sight. Now: the nearest walkable floor, else the player's height)
  // snap: the spot itself has to be on the floor (an enemy), not only its height
  spot(kx, ky, snap = false) {
    const w = this.game.world, p = w.toGame(kx, ky, 0, new THREE.Vector3());
    let gy = w.groundAt(p.x, p.z);
    for (let r = 0.75; gy === null && r <= 4; r += 0.75) {
      for (let i = 0; i < 8 && gy === null; i++) {
        const a = i * Math.PI / 4;
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        gy = w.groundAt(x, z);
        if (gy !== null && snap) { p.x = x; p.z = z; }
      }
    }
    p.y = gy ?? this.game.player.pos.y;
    return p;
  }

  // ---------------------------------------------------------------- setup
  start() {
    const g = this.game, P = this.part;
    // facing at the start
    if (P.face) { g.player.yaw = Math.atan2(-P.face[0], P.face[1]); g.camYaw = g.player.yaw + Math.PI; }
    if (this.run.hp) g.player.hp = this.run.hp;
    // force fields: locked doors for good, gates until their step is done. Off (user: they made no
    // sense in the story and big open maps had none anyway): the minimap's route guides instead
    if (FORCE_FIELDS) {
      const gates = new Set(P.steps.flatMap((s) => s.opens || []));
      for (const k of [...(P.locked || []), ...gates]) if (P.doors[k] && !this.fields[k]) this.fields[k] = this._field(P.doors[k]);
    }
    // KOTOR conversations the part quotes (words + voice files, built by setup from the install)
    this.dlg = {};
    const names = new Set();
    const scan = (lines) => { for (const l of lines || []) if (l && l.d) names.add(l.d); };
    for (const s of P.steps) { scan(s.say); scan(s.then); for (const a of s.actions || []) if (a[0] === 'say') scan(a[1]); }
    this.dlgReady = Promise.all([...names].map((n) => fetchRetry('assets/kotor/dlg/' + n + '.json').then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j) this.dlg[n] = j; }).catch(() => {})));
    // the gestures KOTOR's conversations ask for (_stage), and extra clips a part's actors need
    const k2 = gameOf(this.id) === 2 || P.map.startsWith('k2/');
    fetchSome([k2 ? 'k2/anim_talk' : 'anim_talk', ...(P.clips || [])]).then((r) => { this.gestures = Object.values(r); });
    // the 16 mouth shapes of KOTOR's lip sync (_lipStart)
    fetchSome([k2 ? 'k2/anim_lips' : 'anim_lips']).then((r) => { this.lipClip = Object.values(r)[0]?.anims?.[0] || null; });
    // the area's own props and (people: true) its neutral NPCs
    // KOTOR's own music for the area (its .git, kotor_module.py): the area theme while exploring
    // (Taris hideout: Bastila's theme), the battle track only while enemies are up (user)
    const mus = g.lifeDigest?.music || {};
    this.musicDay = mus.day ? mus.day + '.mp3' : '';
    this.musicBattle = mus.battle ? mus.battle + '.mp3' : (P.music || this.def.music || '');
    if (!g.lifeDigest) this.musicDay = this.musicBattle; // no area data: the old single track
    this._music(false);
    if (g.lifeDigest && g.kotor) this.life = new Life(g, g.lifeDigest, g.kotor, { skip: P.skip, people: partPeople(this.def, P), hold: [...partActors(P)], hideProps: P.hideProps,
      props: !location.search.includes('noprops'), pass: P.pass }); // &noprops: area props off (diagnostics)
    // the part's door keys on KOTOR's own door models (life.js): locked ones stay shut
    this.kdoors = {};
    if (this.life) {
      for (const [k, d] of Object.entries(P.doors || {})) {
        const ld = this.life.doorNear(this.spot(d[0], d[1]), 1.5);
        if (ld) this.kdoors[k] = ld;
      }
      this.life.raiseFields(P.fieldsBy);
      for (const t of P.dropped || []) this.life.dropField(t); // taken down in an earlier part
      for (const t of P.cages || []) this.life.cageOn(t); // the player (or others) locked in force cages
      for (const t of P.open || []) this.life.propOff(t);
      for (const k of P.locked || []) if (this.kdoors[k]) this.life.setDoor(this.kdoors[k], 'shut');
    }
    // the Harbinger's kolto tank (kolto.js): it burst long ago; whole only in the security recording
    this.tank = P.tank ? new KoltoTank(g) : null;
    this.tank?.break();
    if (P.space) this._stars();
    // resumed from the save: earlier steps count as done (doors, party changes), the player
    // stands at the saved checkpoint
    if (this.resume) {
      const k = Math.min(this.resume.step || 0, P.steps.length - 1);
      for (let i = 0; i < k; i++) {
        const s = P.steps[i];
        if (s.gear) g.wearGear();
        for (const o of s.opens || []) this.open(o);
        for (const t of s.drops || []) this.life?.dropField(t);
        if (s.type === 'interact' && s.label === 'STAR MAP') this.life?.openStarMap(s.at[0], s.at[1]); // already opened
        for (const [id, kx, ky] of s.join || []) this._join(id, kx, ky);
        for (const id of s.leave || []) this._leave(id);
        for (const act of s.actions || []) {
          if (act[0] === 'leave' || act[0] === 'swap') this._leave(act[1]);
          if (act[0] === 'hideProp') this.life?.propOff(act[1]);
          if (act[0] === 'enlist') this._join(act[2], P.at[0], P.at[1]);
        }
      }
      this.stepIdx = k - 1;
      const at = this.resume.at;
      if (at) {
        g.player.pos.set(at[0], g.world.floorAt(at[0], at[2], at[1]) ?? at[1], at[2]);
        g.player.prev?.copy(g.player.pos);
        g.camTarget.set(at[0], at[1] + 1.3, at[2]);
        g.allies.forEach((al, i) => al.placeBeside(g.player, i)); // each its own spot (all on one, they stood fused)
      }
      if (this.resume.hp) g.player.hp = this.resume.hp;
    }
    // (KOTOR enters most areas right in front of a closed door)
    g.clearStart(!this.resume?.at && !P.cages);
    this.checkpoint = g.player.pos.clone();
    if (g.world?.nav) this.minimap = new Minimap(g);
    this._info();
    // the first lines need their conversations loaded. A chapter's new styles are taught as it starts,
    // or with the gear when it starts without any (_done)
    const first = !this.resume?.at && !(this.resume?.step > 0) ? partMovies(this.id, this.partIdx, this.def.parts.length, 'before') : [];
    this.movies(first, () => this.dlgReady.then(() => g.tutor.run(g.story && !g.story.gear ? g.story.fresh : [], () => this.next(), !!g.story?.freshNow && !this.resume?.at)));
  }

  _info() {
    const g = this.game;
    $('stageInfo').textContent = `${this.def.name} · part ${this.partIdx + 1}/${this.def.parts.length}${g.force ? '' : ' · no Force powers'} · ${g.gun.name}`;
  }

  // a ship under way: stars outside the windows (the hangar room round it is left out, hideRooms)
  _stars() {
    const n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.randomDirection().multiplyScalar(420).toArray(p, i * 3);
      const b = 0.25 + Math.random() ** 3 * 0.75, w = Math.random() * 0.2;
      c[i * 3] = b * (1 - w); c[i * 3 + 1] = b * (1 - w * 0.5); c[i * 3 + 2] = b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const s = this.stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
    s.frustumCulled = false;
    this.game.scene.add(s);
  }

  // KOTOR's prerendered movies (movies.js), then on
  movies(names, then) {
    if (!names?.length) { then(); return; }
    const was = this.modal;
    this.modal = 'movie';
    this.movie = new MoviePlayer(this.game, names, () => { this.movie = null; this.modal = was === 'movie' ? null : was; then(); });
  }

  _field([kx, ky, bearing], blast = false) {
    const g = this.game, w = g.world;
    const c = this.spot(kx, ky);
    const ax = -Math.cos(bearing), az = Math.sin(bearing); // door plane axis, KOTOR -> game (x flipped)
    const half = 1.9, h = 3.2;
    // blast = a sealed bulkhead (solid grey) instead of the red force field
    const mat = blast ? new THREE.MeshStandardMaterial({ color: 0x5a5f68, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ color: 0xff3a2a, map: fieldTexture(), transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, h), mat);
    mesh.position.set(c.x, c.y + h / 2, c.z);
    mesh.rotation.y = Math.atan2(-az, ax);
    g.scene.add(mesh);
    const blocker = w.addBlocker?.(c.x - ax * half, c.z - az * half, c.x + ax * half, c.z + az * half);
    return { mesh, blocker, fade: 0, blast };
  }

  open(key) {
    if (this.kdoors?.[key]?.state === 'shut') this.life.setDoor(this.kdoors[key], 'auto');
    const f = this.fields[key];
    if (!f || f.opening) return;
    f.opening = true;
    this.game.world.removeBlocker?.(f.blocker);
    this.game.audio.sfx?.('parryBlast', 0.5, 0.6);
  }

  _ui() {
    const hud = $('hud');
    const add = (id, html = '', parent = hud) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; parent.appendChild(d); return d; };
    this.el = {
      obj: add('campObj', '<b></b>'),
      mark: add('campMark', '<i></i><span></span>'),
      use: add('campUse', '<span></span><div><i></i></div>'),
      dlg: add('campDlg', '<b></b><p></p><ol></ol><small>A / Space ▶</small>', document.body),
      bars: add('talkBars', '<i></i><i></i>', document.body),
      fade: add('campFade', '', document.body),
      res: add('campRes', '', document.body),
    };
  }

  // ---------------------------------------------------------------- steps
  next() {
    const P = this.part;
    if (this.step) {
      for (const k of this.step.opens || []) this.open(k);
      for (const id of this.step.leave || []) this._leave(id);
    }
    this.stepIdx++;
    this.step = P.steps[this.stepIdx] || null;
    this.active = { started: false, enemies: [], hold: 0 };
    const pl = this.game.player;
    // in the air: the floor below, never a spot off the floor
    this.checkpoint = (pl.onGround || !pl._safe || pl._safe.w !== this.game.world ? pl.pos : pl._safe.p).clone();
    if (!this.step) return;
    this._placeDormant();
    this._save();
    this._showObj();
    this._styleMoment(() => { if (!this.step.trigger) this._begin(); });
  }

  // story loadout (loadout.js): the styles unlocked as this step begins, the ones it must be fought
  // with. A new style gets its tutorial and is put in hand: the fight ahead was picked for it
  _styleMoment(done) {
    const g = this.game, S = g.story;
    if (!S) { done(); return; }
    const ids = (S.moments?.[this.stepIdx] || []).filter((id) => !S.styles.has(id));
    for (const id of ids) S.styles.add(id);
    g.limitStyles(S.limits?.find((l) => this.stepIdx >= l.from && this.stepIdx <= l.to) || null);
    const open = ids.filter((id) => g.hasStyle(id));
    if (!open.length) { done(); return; }
    g.tutor.run(open, () => { g.player.selectStyle(open[open.length - 1]); done(); },
      !(this.resume?.at && (this.resume.step || 0) === this.stepIdx)); // not at every restart of this fight
  }

  // the objective shows once in the corner, then fades (user); the list stays in the Tab menu
  _showObj() {
    this.el.obj.querySelector('b').textContent = this.step?.obj || '';
    this._objT = 6;
  }

  // the Tab menu's list, newest first: this part, then the parts before it
  objectives() {
    const part = (p, n, now) => ({ title: p.title, items: p.steps.slice(0, n).map((s, i) => ({ text: s.obj, now: now && i === this.stepIdx })).reverse() });
    const cur = part(this.part, this.stepIdx + 1, !this.active?.finished);
    if (cur.items[0]?.now && this._left) cur.items[0].left = this._left;
    return [cur, ...this.def.parts.slice(0, this.partIdx).map((p) => part(p, p.steps.length, false)).reverse()];
  }

  // Tab menu: back to the last checkpoint, or to the start of this part, with full health. A reload from
  // the save, so whatever went wrong (a fall, a scene that hangs) is gone
  canRestart() { return !!this.step && this.modal !== 'results' && this.modal !== 'fade'; }
  restart(wholePart = false) {
    if (!this.canRestart()) return;
    if (wholePart) this._save(this.partIdx, 0, null);
    const key = saveKey(gameOf(this.id)), s = loadSave(gameOf(this.id));
    if (s) { s.hp = null; s.run = this.run; localStorage.setItem(key, JSON.stringify(s)); }
    location.search = `?campaign=${this.id}&part=${this.partIdx}&resume=1`;
  }

  // where the game is saved: the current checkpoint (start of this step)
  _save(partIdx = this.partIdx, stepIdx = this.stepIdx, at = this.checkpoint) {
    const P = this.def.parts[partIdx] || this.part;
    localStorage.setItem(saveKey(gameOf(this.id)), JSON.stringify({ v: SAVE_V, campaign: this.id, part: partIdx, step: stepIdx,
      at: at ? [at.x, at.y, at.z].map((v) => Math.round(v * 100) / 100) : null, hp: Math.max(this.game.player.hp, 40),
      run: this.run, name: this.def.name, title: P.title, obj: P.steps[stepIdx]?.obj || '', t: Date.now() }));
  }

  // the spawn lists of the part's coming triggered fights, placed dormant ahead of time (enemy.js /
  // boss.js `dormant`). A group whose spots overlap an earlier group still waiting (a second wave in
  // the same room) is placed once that one has started. Boss steps: their adds only (the boss itself
  // keeps its entrance and the boss bar). Only the current objective's fight and the one after it (user:
  // with objectives close together, the enemies of several later ones stood about doing nothing)
  _placeDormant() {
    const g = this.game, P = this.part;
    this.dormant ||= {};
    // the people of a coming scene stand where it will find them: the ones it places before anyone speaks
    // or moves (user: the caged Jedi was not in his cage until the talk began)
    for (let i = this.stepIdx; i < Math.min(P.steps.length, this.stepIdx + 2); i++) {
      const s = P.steps[i];
      if (s.type !== 'scene' || !s.trigger) continue;
      for (const act of s.actions || []) {
        if (act[0] === 'spawn') this.life?.get(act[1]);
        else if (act[0] !== 'face' && act[0] !== 'arm' && act[0] !== 'place') break;
      }
    }
    const taken = [];
    for (const [, list] of Object.entries(this.dormant)) for (const e of list) taken.push(e.pos);
    for (let i = this.stepIdx; i < Math.min(P.steps.length, this.stepIdx + 2); i++) {
      const s = P.steps[i];
      if ((s.type !== 'clear' && s.type !== 'boss') || !s.spawn?.length || this.dormant[i]) continue;
      if (s.type === 'clear' && !s.trigger) continue; // starts the moment its step does
      if (i === this.stepIdx && this.active.started) continue;
      const kinds = s.spawn.filter(([kind]) => !FIGHTERS[kind]?.boss);
      const spots = kinds.map(([, kx, ky]) => this.spot(kx, ky, true));
      if (spots.some((p) => taken.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1.2))) continue;
      if (i > this.stepIdx && this._passes(i, spots)) continue; // on the way there: not before its turn
      this.dormant[i] = kinds.map(([kind], j) => {
        const p = spots[j], yaw = Math.random() * Math.PI * 2;
        const e = g.spawnKindAt(kind, p.x, p.y, p.z, yaw);
        e.dormant = true;
        e._kind = kind;
        e.waitStep = i; // minimap: only the current objective's enemies
        return e;
      });
      taken.push(...spots);
    }
  }

  // where a step sends the player; null = it plays out on the spot
  _target(s) {
    const t = s.type === 'clear' ? s.trigger : s.trigger || s.at;
    return t ? this.spot(t[0], t[1]) : null;
  }

  // the walk from a to b, a point about every 1.5 m. Doors that are shut now (they open later) are
  // ignored when there is no way round them
  _walk(a, b) {
    const nav = this.game.world.nav, out = [{ x: a.x, z: a.z }];
    const pts = [...(nav?.route(a.x, a.z, b.x, b.z) || []), [b.x, b.z]];
    let x = a.x, z = a.z;
    for (const [px, pz] of pts) {
      const n = Math.max(1, Math.ceil(Math.hypot(px - x, pz - z) / 1.5));
      for (let k = 1; k <= n; k++) out.push({ x: x + (px - x) * k / n, z: z + (pz - z) * k / n });
      x = px; z = pz;
    }
    return out;
  }

  // the first of `spots` met along `pts`: within r metres, with open floor in between
  _meet(pts, spots, r) {
    const nav = this.game.world.nav;
    for (const p of pts) for (const q of spots) if (Math.hypot(p.x - q.x, p.z - q.z) < r && nav?.line(p.x, p.z, q.x, q.z)) return q;
    return null;
  }

  // would the player come past `spots` (step i's enemies) while still on an earlier step, walking to it
  // or fighting in it? Then they'd stand there before their time (the thugs of "Nar Shaddaa: Favors",
  // who come for the ship at the end, stood round the player at the start)
  _passes(i, spots) {
    const P = this.part;
    let at = this.game.player.pos;
    this._legs ||= {};
    for (let j = this.stepIdx; j < i; j++) {
      const s = P.steps[j], to = this._target(s);
      if (to) {
        // the first leg starts where the player is now, the later ones never change
        const leg = j === this.stepIdx ? (this._leg0?.j === j ? this._leg0 : (this._leg0 = { j, pts: this._walk(at, to) })).pts : (this._legs[j] ||= this._walk(at, to));
        if (this._meet(leg, spots, 13)) return true;
        at = to;
      }
      if (s.spawn && this._meet(s.spawn.map(([, kx, ky]) => this.spot(kx, ky)), spots, 9)) return true;
    }
    return false;
  }

  // the current fight, not started yet: the marker goes to its trigger, or to its first enemy when the
  // way leads past one before that (the marker used to sit behind them)
  _fightGoal(t) {
    const a = this.active, to = this.spot(t[0], t[1]), wait = this.dormant?.[this.stepIdx];
    if (!wait?.length) return to;
    if (!a.goal) {
      const pts = this._walk(this.game.player.pos, to).filter((p) => Math.hypot(p.x - to.x, p.z - to.z) > t[2]);
      a.goal = this._meet(pts, wait.map((e) => e.pos), 8)?.clone() || to;
    }
    return a.goal;
  }

  // close to one of the current fight's waiting enemies, nothing in between: it starts, trigger or not
  _closeBy() {
    const p = this.game.player.pos;
    return !!this.dormant?.[this.stepIdx]?.some((e) => Math.abs(e.pos.y - p.y) < 3 && this._meet([p], [e.pos], 8));
  }

  _begin() {
    const s = this.step, a = this.active, g = this.game;
    a.started = true;
    this._sceneActs = new Set(); this._lastTalkCam = null; // (the scene camera starts afresh each step)
    this._facer = null; // (a step's own: the Star Forge's Jedi Knight was left as the face of Malak's lines in the next one)
    // someone already at your side is not put there a second time (only soldiers come in numbers)
    a.joined = (s.join || []).map(([id, kx, ky]) =>
      (s.join.filter((j) => j[0] === id).length === 1 && g.allies.find((al) => !al.removed && al.cfg === FIGHTERS[id])) || this._join(id, kx, ky)).filter(Boolean);
    if (s.type === 'scene') { a.acts = (s.actions || []).slice(); a.st = {}; return; }
    const go = () => {
      // 'clear' spawns its list; a 'boss' step may bring adds in `spawn` too (all must fall)
      if (s.type === 'clear' || s.type === 'boss') {
        // the ones already standing there (dormant) wake; the rest come in as before
        const woke = this.dormant?.[this.stepIdx] || [];
        delete this.dormant?.[this.stepIdx];
        const pp = g.player.pos;
        for (const e of woke) {
          if (e.removed) continue;
          e.dormant = false;
          e.yaw = Math.atan2(pp.x - e.pos.x, pp.z - e.pos.z);
          a.enemies.push(e);
        }
        const left = [...woke.map((e) => e._kind)];
        for (const [kind, kx, ky] of s.spawn || []) {
          const w = left.indexOf(kind);
          if (w >= 0) { left.splice(w, 1); continue; } // woken above
          const p = this.spot(kx, ky, true);
          a.enemies.push(g.spawnKindAt(kind, p.x, p.y, p.z, Math.atan2(pp.x - p.x, pp.z - p.z)));
        }
        // ambient NPCs turning on the player where they stand. Several can share one tag (a pair of
        // guards): a live one is taken if there is one, else the next KOTOR spot with that tag (each
        // its own, also on a retry after a death)
        const used = {};
        for (const [kind, id] of s.from || []) {
          const k = used[id] = (used[id] ?? -1) + 1;
          const n = this.life?.get(id, false);
          let p, yaw;
          if (n) { p = n.pos.clone(); yaw = n.yaw; n.remove(); }
          else { const r = this.life?.record(id, k); if (!r) continue; p = this.spot(r.pos[0], r.pos[1]); yaw = Math.atan2(r.face?.[0] ? -r.face[0] : 0, r.face?.[1] ?? 1); }
          a.enemies.push(g.spawnKindAt(kind, p.x, p.y, p.z, yaw));
        }
      }
      if (s.type === 'boss') {
        let p = this.spot(s.at[0], s.at[1]);
        let yaw = s.face ? Math.atan2(-s.face[0], s.face[1]) : 0;
        const bn = s.fromNpc && this.life?.get(s.fromNpc);
        if (bn) { p = bn.pos.clone(); yaw = bn.yaw; bn.remove(); }
        const b = new Fighter(g, g.kotor, p.x, p.y, p.z, yaw, { ...FIGHTERS[s.boss], respawn: false });
        g.enemies.push(b);
        g.scene.add(b.group);
        bossShield(g, b, s.boss);
        g.boss = b;
        a.enemies.push(b);
      }
    };
    // the enemies are there while they talk (user), not dropped in after the last line
    go();
    // s.freeze: the teammates held still for the fight (user: Malak freezes Carth and Bastila), once the talk is over
    const freeze = () => { if (s.freeze) a.frozen = s.freeze.map((id) => g.allies.find((al) => al.cfg === FIGHTERS[id])).filter(Boolean); };
    if (s.say && !a.said) { a.said = true; this.talk(s.say, freeze); } else freeze();
  }

  // a letterboxed scene between its lines (user): the player stands and watches, the camera is on the scene
  watching() { return !this.modal && this.step?.type === 'scene' && !!this.active?.started && !this.active.finished; }
  // what that camera frames: the people acting since the last line, else the last one who spoke
  sceneShot() {
    const live = [...(this._sceneActs || [])].filter((n) => !n.removed && n.pos);
    if (live.length) return { ents: live };
    const t = this._lastTalkCam;
    return t?.ent && !t.ent.removed && !t.ent.dead ? t : null;
  }

  // teammates held in a step's Force stasis (s.freeze): KOTOR's stun stance, the light side's blue on the body,
  // no fighting (main.js runs only their idle). Follows active.frozen, so a retry or the next step lets them go
  _freezeTick() {
    const g = this.game, want = this.active?.frozen || [];
    for (const a of g.allies) {
      const on = want.includes(a) && !a.removed;
      if (on && !a.frozen) {
        a.frozen = true;
        a._stasisLit = tint(a, STASIS_FORCE, 0.5);
        g.fx.sparks?.(a.pos.clone().setY(a.pos.y + 1.2), 0x9fd4ff, 12, 3, 0.2);
        g.audio.sfx('parryBlast', 0.4, 0.6);
      } else if (!on && a.frozen) {
        a.frozen = false;
        untint(a._stasisLit);
        a._stasisLit = null;
        if (a.gesture?.[0] === 'paralyzed') a.gesture = null;
        a.state = null; a._idle?.(); // its state machine only picks a clip when the state changes
      }
      if (a.frozen && a.anim?.has?.('paralyzed')) a.gesture = ['paralyzed', true];
    }
  }

  _done() {
    const s = this.step;
    if (this.active.finished) return;
    this.active.finished = true;
    let down = 0;
    for (const t of s.drops || []) down += this.life?.dropField(t) || 0;
    if (down) { this.game.audio.sfx('blastPower', 0.5, 1.5); }
    if (s.type === 'boss') this.game.boss = null;
    this.active.frozen = null; // a scene's stasis ends with the fight (_freezeTick)
    const after = () => {
      for (const e of this.game.enemies) if (e.yielded && !e.removed) e.remove(); // yieldStay: gone once they have spoken
      this.game.enemies = this.game.enemies.filter((e) => !e.removed);
      if (s.type === 'exit' || s.exit) { this._endPart(); return; }
      // story loadout: this step hands over the clothes and weapons, then the chapter's new styles
      const G = this.game;
      // the Force comes (back) with this step: the kit changes, and the style in hand is taught again with it
      if (s.force && !G.force) {
        G.usePowers(true);
        this._info();
        if (G.story) { G.tutor.run([styleOfForm(G.player.form)], () => this.next(), true, true); return; }
      }
      if (s.gear && G.story?.gear) { G.wearGear(); G.tutor.run(G.story.fresh, () => this.next()); return; }
      this.next();
    };
    const film = MOVIES[`${this.id}:${this.partIdx}:${this.stepIdx}`];
    const then = () => (film ? this.movies(film, after) : after());
    if (s.then) this.talk(s.then, then); else then();
  }

  // townspeople fighting beside you during a clear step (`help`: Canderous' salvage crew): they
  // stand their ground and fire at the nearest of the step's enemies, a shot every second or so
  _helpers(ids, dt) {
    const g = this.game, foes = this.active.enemies.filter((e) => e.hittable && !e.dead);
    for (const id of ids) {
      const n = this.life?.get(id, false);
      if (!n || n.dead) continue;
      if (!n.helping) { n.helping = { cd: Math.random() }; n.mode = 'scripted'; n.goal = null; if (!n.prop) n.arm('w_blstrpstl_001'); if (!n.prop) n.arm('w_blstrrfl_001'); }
      const h = n.helping;
      h.cd -= dt;
      let t = null, best = 16;
      for (const e of foes) { const d = Math.hypot(e.pos.x - n.pos.x, e.pos.z - n.pos.z); if (d < best) { best = d; t = e; } }
      if (!t) { if (h.cd < -2) n.play('pause1'); continue; }
      n.face(t.pos);
      if (h.cd > 0) continue;
      h.cd = 0.9 + Math.random() * 0.7;
      n.play('b5a1', false, 1.2, true);
      const from = new THREE.Vector3(n.pos.x + Math.sin(n.yaw) * 0.5, n.pos.y + 1.35, n.pos.z + Math.cos(n.yaw) * 0.5);
      g.fx.tracer(from, new THREE.Vector3(t.pos.x, t.pos.y + 1.1, t.pos.z), 0xff4030);
      g.audio.sfx('blast', 0.45);
      const dir = new THREE.Vector3(t.pos.x - n.pos.x, 0, t.pos.z - n.pos.z).normalize();
      t.takeHit({ dmg: 5, dir, push: 0.3, stun: 0.3, gun: true });
    }
  }

  _join(id, kx, ky) {
    const g = this.game, cfg = FIGHTERS[id];
    if (!g.kotor?.[cfg.body]) return;
    const p = this.spot(kx, ky);
    const a = new Fighter(g, g.kotor, p.x, p.y, p.z, 0, cfg);
    g.allies.push(a);
    g.scene.add(a.group);
    return a;
  }

  _leave(id) {
    const g = this.game;
    for (const a of g.allies) if (a.cfg === FIGHTERS[id] || a.cfg.name === FIGHTERS[id]?.name) a.remove();
    g.allies = g.allies.filter((a) => !a.removed);
  }

  // area theme <-> battle music: battle as soon as an enemy is up; 2 s after the last
  // one falls the battle track's stinger ends it, then the theme
  _music(fight) {
    const g = this.game;
    const want = fight ? this.musicBattle || this.musicDay : this.musicDay;
    if (want === this._track) return;
    const was = this._track;
    this._track = want;
    if (!fight && was && was === this.musicBattle) g.audio.endBattle(want); // KOTOR's battle stinger, then the theme
    else g.audio.setTrack(want, false);
  }
  _musicTick(dt) {
    const g = this.game;
    const fight = (this.active?.enemies || []).some((e) => !e.dead && !e.removed) || (g.boss && !g.boss.dead);
    this._fightT = fight ? 2 : Math.max(0, (this._fightT || 0) - dt);
    this._music(this._fightT > 0);
  }

  // ---------------------------------------------------------------- per frame
  update(dt, input) {
    const g = this.game;
    this._freezeTick();
    this.life?.update(dt);
    this._lipTick(); // after everybody's own animation: it puts the face back at rest
    // letterbox for the whole of a scene, not only while somebody speaks (user: the wordless stretches,
    // people walking or shooting between two lines, played without the bars)
    const inScene = this.step?.type === 'scene' && this.active?.started && !this.active.finished;
    document.body.classList.toggle('talking', this.modal === 'talk' || this.modal === 'cut' || (inScene && this.modal !== 'movie' && this.modal !== 'results'));
    if (this.part.meanwhile) this._cutHide(true);
    this.tank?.update(dt);
    if (this.modal === 'movie') { this.movie?.tick(dt, input); return; }
    if (this.modal === 'cut' || this.modal === 'talk') this._unclip(dt);
    if (this.modal === 'cut') { this._cutTick(dt, input); return; }
    if (!this.modal || this.modal === 'results') this._musicTick(dt);
    if (this.modal === 'talk' && this._ln?.blank && (this._shotT += dt) >= this._ln.t) { this._advance(); return; }
    if (this.modal === 'talk') this._turnTo(dt);
    if (this.modal === 'talk') { if (input.uiPressed('jump') || input.uiPressed('melee')) this._advance(); return; }
    if (this.modal === 'results') { this._resultsInput(input); return; }
    if (this.modal === 'fade') return;

    this.run.time += dt;
    const alive = g.enemies.filter((e) => !e.dead && !e.removed && !e.dormant).length;
    if (alive) { this.run.combatT += dt; this.run.styleSum += g.style * dt; }
    for (const f of Object.values(this.fields)) {
      if (f.blast) continue;
      f.mesh.material.map.offset.y -= dt * 0.4;
      if (f.opening) { f.fade += dt * 2; f.mesh.material.opacity = 0.55 * Math.max(0, 1 - f.fade); f.mesh.scale.y = Math.max(0.01, 1 - f.fade); }
    }
    const s = this.step, a = this.active, pp = g.player.pos;
    let goal = null;
    if (s?.help && a.started && !a.finished && !this.modal) this._helpers(s.help, dt);
    if (s && !g.player.dead) {
      const near = (k, r) => { const p = this.spot(k[0], k[1]); return Math.hypot(p.x - pp.x, p.z - pp.z) < r; };
      if (s.type === 'clear' || s.type === 'boss') {
        if (!a.started) {
          const t = s.trigger || [s.at[0], s.at[1], 6];
          goal = this._fightGoal(t);
          if (near(t, t[2]) || this._closeBy()) this._begin();
        } else if (a.enemies.length && a.enemies.every((e) => e.dead || e.removed)) this._done();
        else if (s.yieldAt && a.enemies.length) {
          for (const e of a.enemies) e.yieldHp ||= Math.max(1, (e.maxHp || 100) * s.yieldAt);
          if (a.enemies.every((e) => e.dead || e.removed || e.hp <= e.yieldHp + 0.01)) {
            // yieldStay: they stay for the `then` lines, standing (dormant: no AI), and go after them (Malak, held off by Bastila)
            if (s.yieldStay) for (const e of a.enemies) { if (!e.dead && !e.removed) { e.dormant = true; e.yielded = true; } }
            else for (const e of a.enemies) if (!e.dead && !e.removed) { g.fx.flash(e.pos.clone().setY(e.pos.y + 1), 0xffffff, 0.8); g.fx.sparks?.(e.pos.clone().setY(e.pos.y + 1), 0xd0d8ff, 12, 4, 0.1); e.remove(); }
            this._done();
          }
        }
        const left = a.enemies.filter((e) => !e.dead && !e.removed).length;
        // no clock on the objective (user): the clear time only shows on the rank screen
        this._left = a.started && a.enemies.length ? `${left} left` : '';
      } else if (s.type === 'scene') {
        if (!a.started) {
          if (!s.trigger) this._begin();
          else { goal = this.spot(s.trigger[0], s.trigger[1]); if (near(s.trigger, s.trigger[2])) this._begin(); }
        } else if (!a.finished) {
          // run actions until one has to wait (a walk, a pause, a line of dialogue)
          while (a.acts.length && this._act(a.acts[0], dt, a.st)) { a.acts.shift(); a.st = {}; if (this.modal) break; }
          if (!a.acts.length && !this.modal) this._done();
        }
        this._left = '';
      } else {
        goal = this.spot(s.at[0], s.at[1]);
        if (!a.started) {
          this._begin();
          // the walk out at the end of a part (user: no long "leave from x" walks): over at once unless the way
          // out is right here. A part's first step is its whole point and is walked (and `walk: true` keeps one)
          if (s.type === 'exit' && this.stepIdx > 0 && !s.walk && Math.hypot(goal.x - pp.x, goal.z - pp.z) > 12) { this._done(); return; }
        }
        let inside = near(s.at, s.r || 2);
        // an exit at an area transition: the door is shut now (life.js), so walking up to it counts
        if (s.type === 'exit' && a.door === undefined) a.door = this.life?.shutDoorNear(goal, 4) || null;
        if (a.door && a.door.state !== 'shut') a.door = null;
        if (a.door) { goal = a.door.at; inside ||= Math.hypot(a.door.at.x - pp.x, a.door.at.z - pp.z) < 2.2; }
        if (s.type === 'interact') {
          a.hold = inside ? a.hold + dt : Math.max(0, a.hold - dt * 2);
          if (a.hold >= 1) {
            if (s.label === 'STAR MAP') this.life?.openStarMap(s.at[0], s.at[1]); // KOTOR's opening and its map of the stars
            this._done();
          }
        } else if (inside) this._done();
        this._left = '';
      }
    }
    // interact prompt
    const showUse = s?.type === 'interact' && a.hold > 0 && !a.finished;
    this.el.use.style.display = showUse ? 'block' : 'none';
    if (showUse) { this.el.use.querySelector('span').textContent = 'SEARCHING ' + (s.label || ''); this.el.use.querySelector('i').style.width = Math.min(100, a.hold * 100) + '%'; }
    this._objT = Math.max(0, (this._objT || 0) - dt);
    this.el.obj.classList.toggle('on', !!s && !a.finished && this._objT > 0);
    this._marker(goal, dt);
    this.minimap?.update(dt, goal);
  }

  // ---------------------------------------------------------------- scenes
  // One scene action; returns true when it is finished (st: its own scratch state).
  //   ['say', lines]                 dialogue box (modal)
  //   ['spawn', npc]                 place a skipped NPC from the module (it stays put)
  //   ['walk', npc, kx, ky, speed?, wait = true, 'slow'?]   ['face', npc, 'player' | npc]
  //                                  (a run, at least SCENE_RUN; 'slow': walked at its speed, a villain's entrance)
  //   ['arm', npc, weapon, saberColour?]          ['wait', s]      ['remove', npc]
  //   ['shoot', npc, victimNpc]      bolt + the victim drops     ['die', npc]
  //   ['duel', npcA, npcB, s]        the two trade blows for s seconds (attack clips)
  //   ['strike', npc, victimNpc]     one blow, the victim drops
  //   ['swap', allyId, npc]          a teammate leaves the party and becomes an NPC actor
  //   ['leave', allyId]              ['seal', doorKey]  a blast door slams shut (blocks the way)
  //   ['cut', shots, { hide }]       a cutscene: shots { t: s, cam: n, do: actions }; cam = KOTOR's own static camera
  //                                  of the area (.git CameraList); hide: the party isn't there. A / Y skips it
  //   ['place', npc | 'player', kx, ky, fx, fy]   stands there at once, facing [fx, fy]
  //   ['play', npc, clip, loop]     ['body', npc, model]   another body for the same person
  //   ['inTank', npc]  ['tank', 'start' | 'break']   the kolto tank (kolto.js)
  _act(act, dt, st) {
    const g = this.game, L = this.life, [op] = act;
    const npc = (id) => L?.get(id) || null;
    // who the wordless stretch is about (main.js sceneCamera, user: the camera on them, not behind the player):
    // the people the actions since the last line move, fight, shoot or arm
    if (SCENE_ACTS.has(op) && !st.seen) {
      st.seen = true;
      for (const id of op === 'duel' || op === 'shoot' || op === 'strike' ? [act[1], act[2]] : [act[1]]) {
        const n = id && id !== 'player' ? npc(id) : null;
        if (n) this._sceneActs.add(n);
      }
    }
    switch (op) {
      case 'say':
        if (!st.on) { st.on = true; this._sceneActs = new Set(); this.talk(act[1], () => { st.done = true; }); }
        return !!st.done;
      case 'spawn': npc(act[1]); return true;
      case 'walk': {
        const n = npc(act[1]);
        if (!n) return true;
        // people in a scene run (user: faster), at least SCENE_RUN; a villain's entrance (act[6] 'slow': Batu Rem's,
        // user) keeps its walk
        if (!st.on) { st.on = true; n.walkTo(this.spot(act[2], act[3]), act[6] === 'slow' ? act[4] || 1.4 : Math.max(act[4] || 0, SCENE_RUN)); }
        st.t = (st.t || 0) + dt;
        return act[5] === false || n.arrived() || st.t > 12;
      }
      case 'face': {
        const n = npc(act[1]);
        const t = act[2] === 'player' ? g.player : npc(act[2]);
        if (n && t) n.face(t.pos);
        if (n && act[2] === 'player') this._facer = n; // the talk close-up's best guess for an untagged speaker
        return true;
      }
      case 'arm': npc(act[1])?.arm(act[2], act[3]); return true;
      case 'wait': st.t = (st.t || 0) + dt; return st.t >= act[1];
      case 'remove': npc(act[1])?.remove(); return true;
      case 'hideProp': // ['hideProp', tag]: a prop of the area goes away (a force cage switched off)
        // 'burst' (Bastila's cage on the swoop platform): it breaks apart, a flash, sparks and a bang where it stood
        if (act[2] === 'burst') for (const p of L?.props || []) {
          if (p.rec.tag !== act[1]) continue;
          const at = p.model.root.getWorldPosition(new THREE.Vector3()); at.y += 1.2;
          g.fx.flash(at, 0xfff0c0, 1); g.fx.sparks?.(at, 0xd8d0c0, 28, 6, 0.12, 0.5);
          g.audio.sfx('grenade', 0.6, 1.3); g.shake?.(0.25);
        }
        if (L?.propOff(act[1])) g.audio.sfx('blastPower', 0.35, 1.5); // a cage: only its field
        return true;
      case 'die': npc(act[1])?.die(); return true;
      case 'movie': // ['movie', name, ...]: prerendered ones in the middle of a scene
        if (!st.on) { st.on = true; this.movies(act.slice(1), () => { st.done = true; }); }
        return !!st.done;
      case 'cut':
        if (!st.on) { st.on = true; this._cutStart(act[1], act[2] || {}, () => { st.done = true; }); }
        return !!st.done;
      case 'inTank': {
        const n = npc(act[1]), T = this.tank;
        if (n && T?.at) { n.pos.set(T.at.x, n.pos.y + 0.42, T.at.z); n.yaw = -Math.PI / 2; } // facing the way out
        return true;
      }
      case 'tank': this.tank?.[act[1]](); return true;
      case 'place': {
        const p = this.spot(act[2], act[3]), yaw = Math.atan2(-act[4], act[5]);
        if (act[1] === 'player') {
          g.player.pos.copy(p); g.player.prev?.copy(p); g.player.yaw = yaw; g.camYaw = yaw + Math.PI;
          // teammates beside the player: the first of a few spots with a clear line from the player and floor under it
          // (user: Atton stood inside the door frame after the Kreia and Sion scene)
          const W = g.world, eye = p.clone().setY(p.y + 1), q = new THREE.Vector3();
          const used = [];
          for (const [k, al] of g.allies.entries()) {
            const sd = k ? -1 : 1;
            let pick = null;
            for (const [f, r] of [[1.1, 1.8 * sd], [1.1, -1.8 * sd], [-1.2, 1.6 * sd], [-1.2, -1.6 * sd], [2, 0.8 * sd], [-2, 0]]) {
              q.set(p.x + Math.sin(yaw) * f + Math.cos(yaw) * r, p.y, p.z + Math.cos(yaw) * f - Math.sin(yaw) * r);
              if (used.some((u) => u.distanceTo(q) < 1)) continue;
              const fy = W.floorAt?.(q.x, q.z, p.y + 1);
              if (fy == null || Math.abs(fy - p.y) > 0.6) continue;
              if (W.clearLine && !W.clearLine(eye, q.clone().setY(fy + 1))) continue;
              const at = q.clone().setY(fy + 1); // not up against a wall or in a doorway: room on every side
              if (W.wallDist && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, z]) => W.wallDist(at, new THREE.Vector3(x, 0, z), 0.7) < 0.55)) continue;
              pick = q.clone().setY(fy); break;
            }
            al.pos.copy(pick || p);
            used.push(al.pos.clone());
            al.yaw = yaw;
          }
          return true;
        }
        const n = npc(act[1]);
        if (n) {
          if (n.dead) { n.dead = false; n.group.rotation.z = 0; } // placing someone stands them up (Kreia heals Tobin, 506kreia)
          n.goal = null; n.mode = 'scripted'; n.pos.copy(p); n.yaw = yaw; n.play('pause1');
        }
        return true;
      }
      case 'play': {
        const n = npc(act[1]);
        if (n) { this._learn(n); n.play(act[2], !!act[3], 1, true); }
        return true;
      }
      case 'chop': { // the blow: the saber's flash and sparks at the hand
        const n = npc(act[1]);
        if (n) {
          const p = n.pos.clone(); p.y += 1.15;
          g.fx.flash(p, 0xff4a30, 0.9); g.fx.sparks?.(p, 0xff8a50, 22, 4, 0.1, 0.4);
          g.audio.sfx('sabHitHeavy', 0.9); g.shake?.(0.3);
        }
        return true;
      }
      case 'body': {
        const o = npc(act[1]);
        if (!o || !L.K[act[2]]) return true;
        const n = L.spawn({ ...o.rec, model: act[2], gamePos: o.pos.clone() }, 'scripted');
        if (n) { n.yaw = o.yaw; o.remove(); }
        return true;
      }
      case 'shoot': {
        const n = npc(act[1]), v = npc(act[2]);
        if (n && v) {
          n.face(v.pos);
          n.play('b5a1', false, 1.2, true); // pistol / rifle shot clip (anim_male)
          const from = new THREE.Vector3(n.pos.x + Math.sin(n.yaw) * 0.5, n.pos.y + 1.35, n.pos.z + Math.cos(n.yaw) * 0.5);
          g.fx.tracer(from, new THREE.Vector3(v.pos.x, v.pos.y + 1.2, v.pos.z), 0xff4030);
          g.audio.sfx('blast', 0.7);
          v.die();
        }
        return true;
      }
      case 'strike': {
        const n = npc(act[1]), v = npc(act[2]);
        if (!n || !v) return true;
        if (!st.on) { st.on = true; n.face(v.pos); n.play('c2a1', false, 1, true); }
        st.t = (st.t || 0) + dt;
        if (st.t > 0.6 && !st.hit) { st.hit = true; v.die(); g.audio.sfx(n.prop?.userData.saber ? 'sabHitHeavy' : 'hitBlastFlesh', 0.7); }
        return st.t > 1;
      }
      case 'duel': {
        const a = npc(act[1]), b = npc(act[2]);
        if (!a || !b) return true;
        st.t = (st.t || 0) + dt;
        st.next = (st.next ?? 0) - dt;
        if (st.next <= 0) {
          // alternate swings; the other one recoils
          st.side = !st.side;
          const [x, y] = st.side ? [a, b] : [b, a];
          x.face(y.pos); y.face(x.pos);
          x.play(['c2a1', 'c2a2', 'c2a3', 'f2a1'][(Math.random() * 4) | 0], false, 1.1, true);
          y.play('c2d2', false, 1.3, true);
          g.audio.sfx('sabClash', 0.5);
          st.next = 0.75;
        }
        return st.t >= act[3];
      }
      case 'swap': {
        const al = g.allies.find((x) => x.cfg === FIGHTERS[act[1]]);
        if (al && L) {
          const c = al.cfg;
          const n = L.spawn({ resref: act[2], tag: act[2], model: c.body, head: c.head, pos: [0, 0, 0], gamePos: al.pos.clone(), face: [0, 1],
            anim: c.anim, creature: false }, 'scripted');
          if (n) { n.yaw = al.yaw; if (c.weapon) n.arm(c.weapon, c.saber); }
        }
        this._leave(act[1]);
        return true;
      }
      case 'leave': this._leave(act[1]); return true;
      case 'heal': g.player.hp = TUNING.maxHp; return true; // ['heal']: between bouts in the duel ring (Ajuur's medic droid)
      case 'enlist': { // ['enlist', npc, fighter]: someone met on the way joins the party where they stand
        const n = npc(act[1]), al = this._join(act[2], this.part.at[0], this.part.at[1]);
        if (al) { if (n) { al.pos.copy(n.pos); al.yaw = n.yaw; } (this.active.joined ||= []).push(al); n?.remove(); }
        return true;
      }
      case 'clearDead': { // ['clearDead']: the beaten fighters' bodies go (a boss who gets up and talks)
        for (const e of g.enemies) if (e.dead && !e.removed) e.remove();
        g.enemies = g.enemies.filter((e) => !e.removed);
        return true;
      }
      case 'door': { // ['door', key, 'open' | 'shut' | 'auto']: a KOTOR door in a scene
        const d = this.kdoors?.[act[1]];
        if (d) { this.life.setDoor(d, act[2] || 'open'); g.audio.sfx('parryBlast', 0.35, 0.7); }
        return true;
      }
      case 'seal': {
        const kd = this.kdoors?.[act[1]];
        if (kd) { this.life.setDoor(kd, 'shut'); g.audio.sfx('parryBlast', 0.8, 0.4); g.shake(0.3); return true; }
        const d = this.part.doors[act[1]];
        if (d && !this.fields[act[1]]) { this.fields[act[1]] = this._field(d, true); g.audio.sfx('parryBlast', 0.8, 0.4); g.shake(0.3); }
        return true;
      }
      default: return true;
    }
  }

  // ---------------------------------------------------------------- cutscenes
  _cutStart(shots, opts, then) {
    this.modal = 'cut';
    this.cut = { shots, opts, i: -1, t: 0, then };
    document.body.classList.add('talking');
    if (opts.footage) this._footage(opts.footage);
    this._cutShot(0);
  }
  // a security recording: drained colours, scan lines, a camera label and a running clock
  _footage(place) {
    const el = this.cut.tape = document.createElement('div');
    el.id = 'footage';
    el.innerHTML = '<i></i><b></b><span class="rec">REC</span><span class="cam"></span><span class="clk"></span>';
    document.body.appendChild(el);
    document.body.classList.add('footage');
    this.cut.place = place; this.cut.clock = 3 * 3600 + 12 * 60 + 41;
  }
  _cutShot(i) {
    const c = this.cut, s = c.shots[i];
    c.i = i; c.t = 0;
    if (c.tape && s.cam != null) {
      c.tape.querySelector('.cam').textContent = `${c.place}  CAM ${String(s.cam).padStart(2, '0')}`;
      const n = c.tape.querySelector('b'); n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); // static between cameras
    }
    if (s.cam != null) this.cutCam = this._kcam(s.cam) || this.cutCam;
    for (const a of s.do || []) this._act(a, 0, {});
  }
  _cutTick(dt, input) {
    const c = this.cut, g = this.game;
    // the party isn't in the picture: KOTOR shows what happened in another room
    if (c.opts.hide) this._cutHide(true);
    c.t += dt;
    if (c.tape) {
      c.clock += dt;
      const k = c.clock, z = (n) => String(Math.floor(n)).padStart(2, '0');
      c.tape.querySelector('.clk').textContent = `${z(k / 3600)}:${z(k / 60 % 60)}:${z(k % 60)}:${z(k % 1 * 25)}`;
    }
    if (input.uiPressed('jump') || input.uiPressed('melee')) { // skip: what is left happens at once
      if (this._vo) { this._vo.pause(); this._vo = null; } // and its voice stops (user)
      for (let i = c.i + 1; i < c.shots.length; i++) for (const a of c.shots[i].do || []) this._act(a, 0, {});
    } else if (c.t < c.shots[c.i].t) return;
    else if (c.i + 1 < c.shots.length) { this._cutShot(c.i + 1); return; }
    if (c.tape) { c.tape.remove(); document.body.classList.remove('footage'); }
    this.cut = this.cutCam = null;
    this.modal = null;
    document.body.classList.remove('talking');
    if (c.opts.hide) this._cutHide(false);
    c.then?.();
  }
  // one of the area's static cameras in game space
  _kcam(id) {
    const c = this.game.lifeDigest?.cams?.[id];
    if (!c) return null;
    const a = c[3] * Math.PI / 180, e = (c[4] - 90) * Math.PI / 180;
    const pos = this.game.world.toGame(c[0], c[1], c[2]);
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    return { pos, dir, look: dir.clone().add(pos), fov: c[5] };
  }
  // does that camera see one of these people? (the campaign stands some of them elsewhere than KOTOR does)
  _sees(cam, ents) {
    const ray = new THREE.Raycaster(), v = new THREE.Vector3(), solid = [...(this.game.world.colliders || []), ...(this.life?.props || []).map((p) => p.model.root)], cos = Math.cos(Math.min(75, cam.fov * 0.72) * Math.PI / 180);
    return ents.some((e) => {
      if (!e?.pos) return false;
      v.copy(e.pos).setY(e.pos.y + 1.4).sub(cam.pos);
      const d = v.length();
      if (d > 18 || d < 0.5) return false;
      v.divideScalar(d);
      if (!(v.dot(cam.dir) > cos)) return false;
      // nothing solid in between, looked at from both ends: a camera can stand inside a pillar, whose
      // faces only count from outside (glass and force fields don't hide anyone)
      const open = (from, dir) => {
        ray.set(from, dir); ray.far = d - 0.5;
        return !ray.intersectObjects(solid, true).some((h) => !h.object.material?.transparent && h.object.visible);
      };
      const head = e.pos.clone(); head.y += 1.4;
      return open(cam.pos, v) && open(head, v.clone().negate());
    });
  }
  // what KOTOR's conversation file stages with a line: its camera, and who makes which gesture
  _learn(ent) {
    if (!ent?.anim?.add || ent._learnt === this.gestures || !ent.anim.has('tlknorm') && ent.rec?.creature) return;
    ent._learnt = this.gestures;
    for (const s of this.gestures || []) ent.anim.add(s);
  }
  _gesture(ent, clip, loop) {
    // the player (who: 'player' in KOTOR's lines): their body plays it over the DMC pose (StickFigure.kGesture)
    if (ent === this.game.player) {
      const K = this.life?.K || this.game.kotor || {}, body = this.game.outfit || '';
      const set = /(^|\/)(pf|p_mira|p_kreia|p_bastila|p_mission|p_juhani|p_visas|p_handmaiden|p_brianna)/.test(body) ? K.anim_female : K.anim_male;
      if (ent.fig?.kGesture?.(clip, loop, set || K.anim_male, this.gestures)) (this._posed ||= new Set()).add(ent);
      return;
    }
    if (!ent) return;
    this._learn(ent);
    if (!ent.anim?.has(clip)) return;
    (this._posed ||= new Set()).add(ent);
    if (ent.play && ent.rec) ent.play(clip, loop, 1, true); else ent.gesture = [clip, loop];
  }
  _unpose() {
    for (const e of this._posed || []) { if (e === this.game.player) { e.fig?.kGesture?.(null); continue; } if (e.rec) { if (!e.dead && !e.removed && !e.goal) e.play('pause1'); } else { e.gesture = null; e.anim.play('pause1', { blend: 0.25 }); } }
    this._posed?.clear();
  }
  _stage(ln, ent) {
    const g = this.game, s = ln.s || {}, people = [g.player, ...g.allies, ...(this.life?.npcs || []).filter((n) => !n.removed)];
    this._unpose();
    const cam = s.c != null ? this._kcam(s.c) : null;
    const want = ln.blank ? people : [ent || g.player];
    this.cutCam = cam && this._sees(cam, want) ? cam : null;
    if (!ln.blank && !ln.player && ent && !ent.rec?.creature) this._gesture(ent, 'tlknorm', true); // KOTOR's own default while speaking
    for (const [who, clip, loop] of s.a || []) {
      const e = who === 'owner' ? ent : who === 'player' ? g.player : this.life?.get(who, false) || g.allies.find((x) => x.cfg?.name?.toLowerCase().startsWith(who));
      this._gesture(e, clip, !!loop);
    }
  }
  // (user: faces not shown, e.g. Uthar in the Tomb of Naga Sadow, spawned facing his arena's way with his back to the
  // camera) as a line starts, its speaker turns straight to whoever they talk to, and the player to the speaker:
  // at once, the camera cutting to them too (main.js talkCamera). Not in scenes played away from you, nor in KOTOR's
  // own camera shots, where a scene has placed everybody
  _faceUp(ent, to, ln) {
    const g = this.game;
    if (!ent || ln.away || this.cutCam) return;
    const look = (who, at) => {
      if (!who || !at || who === at || who.dead || at.pos.distanceTo(who.pos) > 25) return;
      const dx = at.pos.x - who.pos.x, dz = at.pos.z - who.pos.z;
      if (dx * dx + dz * dz > 0.05) who.yaw = Math.atan2(dx, dz);
    };
    if (ent === g.player) { look(g.player, to); look(to, g.player); return; }
    look(ent, to || g.player);
    look(g.player, ent);
  }
  // you and the teammate who speaks turn to each other (they kept whichever way they had been
  // walking, and talked with their backs to the camera). Not in scenes played away from you, nor in KOTOR's
  // own camera shots, where a scene has placed everybody
  _turnTo(dt) {
    const g = this.game, ent = this.talkCam?.ent, ln = this._ln;
    if (!ent || ln.away || this.cutCam) return;
    const turn = (who, to) => {
      const dx = to.pos.x - who.pos.x, dz = to.pos.z - who.pos.z;
      if (dx * dx + dz * dz < 0.05) return;
      const d = Math.atan2(dx, dz) - who.yaw;
      who.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 8));
    };
    const other = ent === g.player ? this.talkCam.to : ent;
    if (!other || other === g.player || other.pos.distanceTo(g.player.pos) > 25) return;
    turn(g.player, other);
    if (g.allies.includes(other)) turn(other, g.player);
  }
  // Nobody stands inside anybody else in a conversation or a cutscene (user: characters clipped into
  // each other). Whoever the scene did not place gives way: teammates to everybody, the player to the
  // people of the scene; two people the scene itself put together (a duel, a body on a slab) are left alone
  _unclip(dt) {
    const g = this.game, R = 0.8, k = Math.min(1, dt * 8);
    const P = [...g.allies.map((e) => [e, 0]), [g.player, 1],
      ...(this.life?.npcs || []).map((e) => [e, 2]), ...g.enemies.map((e) => [e, 2]), ...(g.boss ? [[g.boss, 2]] : [])]
      .filter(([e]) => e?.pos && !e.dead && !e.removed && !e.dormant);
    const push = (e, x, z) => {
      _v.copy(e.pos);
      e.pos.x += x; e.pos.z += z;
      g.world.constrain(e.pos, _v); // not through a wall, nor off the floor
      if (e === g.player) e.prev?.copy(e.pos);
    };
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const [a, pa] = P[i], [b, pb] = P[j];
      if (a === b || (pa === 2 && pb === 2) || Math.abs(a.pos.y - b.pos.y) > 1.5) continue;
      let dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d < 0.01) { dx = Math.cos(a.yaw || 0); dz = -Math.sin(a.yaw || 0); } else { dx /= d; dz /= d; } // on the same spot: sideways
      const m = (R - d) * k;
      if (pa === pb) { push(a, -dx * m / 2, -dz * m / 2); push(b, dx * m / 2, dz * m / 2); } else push(a, -dx * m, -dz * m); // a ranks lower: listed first
    }
  }
  // a scene played away from the player (shots: true) or in the dark (bright: true)
  get lit() { return this.modal === 'cut' ? !!this.cut?.opts.bright : this.modal === 'talk' && !!this._ln?.away; }
  _cutHide(on) {
    const g = this.game;
    for (const o of [g.player.fig.group, ...g.allies.map((a) => a.group)]) if (o) o.visible = !on;
  }

  _marker(goal, dt) {
    const g = this.game, m = this.el.mark;
    // (user: no beacon in the world, only this on-screen cursor with the distance)
    if (!goal) { m.style.display = 'none'; return; }
    // HUD diamond: on the goal when on screen, pinned to the screen edge when not
    _v.copy(goal); _v.y += 1.6;
    _v.project(g.camera);
    const W = innerWidth, H = innerHeight;
    let x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
    const behind = _v.z > 1;
    if (behind) { x = W - x; y = H - 40; }
    const mx = 40, my = 60;
    x = Math.max(mx, Math.min(W - mx, x)); y = Math.max(my, Math.min(H - my, y));
    const d = Math.hypot(goal.x - g.player.pos.x, goal.z - g.player.pos.z);
    m.style.display = 'block';
    m.style.transform = `translate(${x}px, ${y}px)`;
    m.querySelector('span').textContent = Math.round(d) + ' m';
  }

  // ---------------------------------------------------------------- death / checkpoint
  onDeath() {
    const g = this.game;
    this.run.deaths++;
    setTimeout(() => this._respawn(), 2500);
  }

  _respawn() {
    const g = this.game, a = this.active;
    // the current step starts over: its enemies go, bolts vanish
    for (const e of a.enemies) if (!e.removed) e.remove();
    g.enemies = g.enemies.filter((e) => !e.removed);
    // teammates who came in with this step go too: it brings them again (user: they stood there twice)
    for (const al of a.joined || []) al.remove();
    g.allies = g.allies.filter((al) => !al.removed);
    if (this.step?.type === 'boss') g.boss = null;
    for (const b of g.bolts) b.kill();
    g.bolts = [];
    g.tokens.clear();
    g.gunTokens.clear();
    g.player.respawn();
    g.player.pos.copy(this.checkpoint);
    g.player.prev?.copy(this.checkpoint);
    g.camTarget.set(this.checkpoint.x, this.checkpoint.y + 1.3, this.checkpoint.z);
    g.allies.forEach((al, i) => al.placeBeside(g.player, i));
    this.active = { started: false, enemies: [], hold: 0, said: true };
    if (this.step) this._placeDormant();
    if (this.step && !this.step.trigger && this.step.type !== 'reach' && this.step.type !== 'interact' && this.step.type !== 'exit' && this.step.type !== 'scene') this._begin();
    this._showObj();
  }

  onHurt(dmg) { this.run.dmg += dmg; }

  // ---------------------------------------------------------------- dialogue
  // conversation nodes -> lines { who, text, vo, tag, opts, pick } (nodes whose conversation isn't
  // built are skipped). KOTOR style (user): each NPC line is followed by the player's numbered
  // replies from the .dlg, the one that leads on to the next quoted line preselected
  _lines(lines) {
    const out = [];
    const hero = this.part?.play?.hero || this.def.hero || k1Hero(this.id, this.partIdx), names = this.def.game === 'k2' ? SPEAKERS : K1_SPEAKERS;
    const name = (t) => t.trim().replace(/<FullName>|<FirstName>/g, hero).replace(/\s*##\s*/g, ' '); // KOTOR's player-name tokens, and its subtitle breaks
    for (const l of lines) {
      if (Array.isArray(l)) { out.push({ who: l[0], text: l[1], vo: l[2] }); continue; }
      if (l.movie) { out.push({ movie: l.movie }); continue; }
      const D = this.dlg?.[l.d];
      if (!D) continue;
      for (const i of l.e || []) {
        const e = D.e[i];
        if (e && e[1].trim()) out.push({ who: l.who || names[e[0]] || e[0] || l.own || '', text: name(e[1]), vo: e[2], tag: e[0], d: l.d, i, D, s: e[4], away: l.shots, ...(l.unseen && { unseen: true }), ...(l.tag && !e[0] && { tag: l.tag }) }); // tag: for the lines the .dlg leaves untagged (the owner's), like own
        else if (e?.[4]?.c != null && l.shots) out.push({ blank: true, who: '', text: '', tag: e[0], s: e[4], t: e[4].t || 2.5, away: true }); // a shot without words
      }
      for (const i of l.r || []) {
        const r = D.r[i];
        if (r && r[0].trim()) out.push({ who: l.who || hero, text: name(r[0]), player: true, d: l.d, r: i });
      }
    }
    // the reply choices under each entry
    for (let k = 0; k < out.length; k++) {
      const ln = out[k];
      if (ln.i == null) continue;
      const ids = (ln.D.e[ln.i][3] || []).filter((j) => ln.D.r[j]?.[0]?.trim());
      if (!ids.length) continue;
      const nx = out[k + 1], same = nx && nx.d === ln.d;
      // an explicit reply line right after it is the choice itself (not spoken twice)
      let pick = same && nx.r != null ? ids.indexOf(nx.r) : -1;
      if (pick >= 0) out.splice(k + 1, 1);
      else if (same && nx.i != null) pick = ids.findIndex((j) => ln.D.r[j][1].includes(nx.i));
      // the last quoted line: its replies lead on to lines the story does not quote, so picking one was
      // followed by nothing (user: a choice, then the talk ends abruptly). Only replies that end the
      // conversation in KOTOR too are offered there; if there is none, no choice is shown
      let end = null;
      if (!same || (nx.i == null && nx.r == null)) { end = ids.filter((j) => !(ln.D.r[j][1] || []).length); if (!end.length) continue; }
      const seen = new Set(), opts = [];
      const pickText = name(ln.D.r[(end || ids)[end ? 0 : Math.max(0, pick)]][0]);
      for (const j of end || ids) { const t = name(ln.D.r[j][0]); if (!seen.has(t)) { seen.add(t); opts.push(t); } }
      ln.opts = opts;
      ln.pick = Math.max(0, opts.indexOf(pickText));
    }
    return out;
  }

  talk(lines, then) {
    this.queue = this._lines(lines);
    if (!this.queue.length) { then?.(); return; }
    this.afterTalk = then;
    this.modal = 'talk';
    this.el.dlg.style.display = 'block';
    document.body.classList.add('talking');
    this._advance(true);
  }

  // who is talking, for the close-up (user: almost every line should show a face, special cases such as the
  // narrator aside). In order: the line's speaker tag, or for the owner's own lines (no tag) the conversation's
  // name, which KOTOR mostly gives its owner's tag (dan13_vandar); a teammate / boss / enemy by name, the whole
  // name or a teammate's first word ('Carth' for Carth Onasi), or a teammate by its KOTOR tag; an NPC whose tag
  // holds a word of the name (Shasa: man26_shasa); the NPC the scene just turned toward the player; else the
  // nearest person: an NPC within 9 m, or the nearest soldier of a fight about to start (a guard's warning)
  _speakerEnt(ln) {
    const g = this.game, L = this.life, pp = g.player.pos;
    if (ln.player || (ln.tag && ln.tag === this.part?.play?.tag)) return g.player;
    if (/\((comm|through the Force)\)/i.test(ln.who || '')) return null; // over the communicator: nobody to look at
    if (ln.unseen) return null; // a voice with no one on screen (l.unseen: the duel ring's announcer, user: not shown)
    const who = (ln.who || '').toLowerCase();
    if (OBJECT_SPEAKER.test(who)) return null; // a computer, an airlock, a statue: no face, as the narrator
    const live = (e) => !!(e && !e.dead && !e.removed && e.pos);
    const nearest = (list) => list.filter(live).sort((a, b) => a.pos.distanceTo(pp) - b.pos.distanceTo(pp))[0] || null;
    const own = !ln.tag && ln.d ? ln.d.split('.').pop() : null; // 'ebo40.lev40_carth': the area's prefix off
    const cand = ln.tag ? L?.get(ln.tag, false) : own ? L?.get(own, false) : null, tagged = live(cand) ? cand : null;
    const fighters = [...g.allies, g.boss, ...g.enemies].filter(live);
    const fname = (f) => (f.cfg?.name || f.name || '').toLowerCase(), first = who.split(' ')[0]; // f.name: a named trooper (enemy.js)
    const byName = nearest(fighters.filter((f) => fname(f) === who)) || nearest(fighters.filter((f) => f.cfg?.ally && first.length >= 3 && fname(f).split(' ')[0] === first))
      || (ln.tag && FIGHTERS[ln.tag] && nearest(g.allies.filter((a) => a.cfg === FIGHTERS[ln.tag]))) || null;
    // both: the nearer one (a scene's NPC left standing at the entrance while the same person fights you as a boss)
    if (tagged && byName) return byName.pos.distanceTo(pp) < tagged.pos.distanceTo(pp) ? byName : tagged;
    if (tagged || byName) return tagged || byName;
    const words = who.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    const byTag = words.length ? nearest((L?.npcs || []).filter((n) => words.some((w) => (n.rec.tag || '').includes(w) || (n.rec.resref || '').includes(w)))) : null;
    if (byTag && byTag.pos.distanceTo(pp) < 40) return byTag;
    if (live(this._facer) && !ln.tag) return this._facer; // (owner lines only: a tagged speaker is somebody else)
    // a named person who isn't there gets nobody in their place (user: Yuthura's lines on the bartender, Brejik's on
    // the race announcer): only an untagged nobody in particular (a guard, a student) is taken to be whoever stands nearest
    if (ln.tag || !GENERIC_SPEAKER.test(who)) return null;
    const npc = nearest(L?.npcs || []);
    if (npc && npc.pos.distanceTo(pp) < 9) return npc;
    const foe = nearest(g.enemies.filter((e) => e !== g.boss && !e.cfg?.ally));
    return foe && foe.pos.distanceTo(pp) < 14 ? foe : null;
  }

  _advance(first = false) {
    const box = this.el.dlg, p = box.querySelector('p'), ol = box.querySelector('ol');
    const ln = this.queue.shift();
    this._lipEnd();
    if (!ln) {
      // (user: skipping the last line left its voice playing on)
      if (this._vo) { this._vo.pause(); this._vo = null; }
      this.modal = null;
      this.cutCam = null;
      this._unpose();
      box.style.display = 'none';
      document.body.classList.remove('talking');
      if (this.talkCam?.ent && this.talkCam.ent !== this.game.player) this._lastTalkCam = this.talkCam;
      this.talkCam = null;
      const f = this.afterTalk; this.afterTalk = null;
      f?.();
      return;
    }
    if (ln.movie) { // { movie: name }: a prerendered one between two lines
      this._vo?.pause(); this._vo = null;
      this.movies([ln.movie], () => this._advance());
      return;
    }
    this._ln = ln;
    box.style.visibility = ln.blank ? 'hidden' : '';
    this._shotT = 0;
    box.querySelector('b').textContent = ln.who;
    box.classList.toggle('mine', !!ln.player);
    ol.innerHTML = '';
    // the close-up (main.js talk camera): the speaker's face, seen past the listener
    let ent = this._speakerEnt(ln);
    // a speaker far from the player (the scene plays away from you, shots: true, or they call to you from
    // across a hall: user, Uthar from 27 m off as you leave the Star Map, no face shown): seen past whoever
    // stands nearest to them. (It used to be no close-up at all past 25 m unless the scene played away)
    // (the one you play speaking a line of theirs, tag = part.play.tag: as your own line, past whoever they talk to)
    const mine = ln.player || (ent && ent === this.game.player);
    let to = mine ? (this._lastEnt || (this._facer && !this._facer.removed ? this._facer : null)) : this.game.player;
    if (ent && ent !== this.game.player && ent.pos.distanceTo(this.game.player.pos) > 25)
      to = [...(this.life?.npcs || []), ...this.game.enemies, ...this.game.allies].filter((n) => n !== ent && !n.removed && !n.dead && n.pos && n.pos.distanceTo(ent.pos) < 25)
        .sort((a, b) => a.pos.distanceTo(ent.pos) - b.pos.distanceTo(ent.pos))[0] || this.game.player;
    this.talkCam = ent ? { ent, to } : null;
    if (!mine && ent) this._lastEnt = ent;
    this._stage(ln, ent);
    this._faceUp(ent, to, ln);
    if (ln.blank && !this.cutCam) { this._advance(); return; }
    // the line's KOTOR voice-over (assets/audio/vo, from the install)
    if (this._vo) { this._vo.pause(); this._vo = null; }
    if (ln.vo) {
      const a = new Audio('assets/audio/vo/' + ln.vo);
      a.volume = Math.min(1, (this.game.audio.sfxVol ?? 1) * 1.1);
      a.play().catch(() => {});
      this._vo = a;
      this._lipStart(ln, ent);
    }
    p.textContent = ln.text; // the whole line at once, like KOTOR (user: no typewriter)
    this._showOpts();
  }

  // The speaker's mouth moves with the voice (user: characters talking in the cutscenes). KOTOR's own
  // lip sync where the line has a .lip file; a line without one (alien speech, a few stock sounds)
  // gets its shapes from the letters of its text, spread over the recording
  _lipStart(ln, ent) {
    const model = ent?.model || ent?.fig?.k?.model;
    if (!model || !this.lipClip || !ln.vo) return;
    if (model._lips?.clip !== this.lipClip) { model._lips = new Lips(model, this.lipClip); model._lips.clip = this.lipClip; }
    if (model._lips.ok) this._lip = { lips: model._lips, keys: ln.s?.l || null, text: ln.text, vo: this._vo };
  }
  _lipEnd() { this._lip?.lips.rest(); this._lip = null; }
  _lipTick() {
    const L = this._lip;
    if (!L) return;
    if (this.modal !== 'talk' || L.vo !== this._vo || L.vo.ended) { this._lipEnd(); return; }
    if (!L.keys) { if (!(L.vo.duration > 0)) return; L.keys = lipGuess(L.text, L.vo.duration); }
    const k = L.keys, t = L.vo.currentTime;
    let i = 0;
    while (i + 2 < k.length && k[i + 2] <= t) i += 2;
    const last = i + 2 >= k.length;
    L.lips.pose(k[i + 1], last ? k[i + 1] : k[i + 3], last || t <= k[i] ? 0 : (t - k[i]) / Math.max(1e-3, k[i + 2] - k[i]));
  }

  // the player's replies, numbered like KOTOR's; the story's choice is already picked,
  // A / Space says it and goes on
  _showOpts() {
    const ln = this._ln, ol = this.el.dlg.querySelector('ol');
    if (!ln?.opts || ol.children.length) return;
    ln.opts.forEach((t, k) => { const li = document.createElement('li'); li.textContent = t; ol.appendChild(li); });
    ol.children[ln.pick]?.classList.add('pick');
  }

  // ---------------------------------------------------------------- end of a part / the run
  _endPart(seen = false) {
    const g = this.game;
    const last = seen ? [] : partMovies(this.id, this.partIdx, this.def.parts.length, 'after');
    if (last.length) { this.movies(last, () => this._endPart(true)); return; }
    this.run.kills += g.kills;
    const nextIdx = this.partIdx + 1;
    if (nextIdx < this.def.parts.length) {
      this.modal = 'fade';
      this.el.fade.textContent = this.def.parts[nextIdx].title;
      this.el.fade.classList.add('on');
      this._save(nextIdx, 0, null);
      setTimeout(() => { location.search = `?campaign=${this.id}&part=${nextIdx}&resume=1`; }, 1600);
      return;
    }
    this._results();
  }

  grades() {
    const r = this.run, par = this.def.par || 600;
    const by = (v, cuts) => { let i = 0; while (i < cuts.length && v >= cuts[i]) i++; return i; }; // 0 = D .. 4 = S
    const time = 4 - by(r.time / par, [1, 1.25, 1.6, 2]);
    const avgStyle = r.combatT > 0 ? r.styleSum / r.combatT : 0;
    const style = by(avgStyle, [60, 140, 260, 400]);
    const dmg = 4 - by(r.dmg, [50, 100, 200, 350]);
    let total = Math.round((time + style + dmg) / 3) - r.deaths;
    total = Math.max(0, Math.min(4, total));
    const sss = time === 4 && style === 4 && dmg === 4 && r.deaths === 0;
    return { time, style, dmg, avgStyle, total: sss ? 'SSS' : GRADES[total], totalIdx: sss ? 6 : total };
  }

  _results() {
    const ids = Object.keys(CAMPAIGNS).filter((k) => gameOf(k) === gameOf(this.id)), nid = ids[ids.indexOf(this.id) + 1];
    this.nextId = nid && !CAMPAIGNS[nid].planned ? nid : null;
    const g = this.grades(), r = this.run;
    const key = BEST_KEY + this.id;
    const best = JSON.parse(localStorage.getItem(key) || 'null');
    const better = !best || g.totalIdx > best.idx || (g.totalIdx === best.idx && r.time < best.time);
    if (better) localStorage.setItem(key, JSON.stringify({ rank: g.total, idx: g.totalIdx, time: r.time }));
    // the story goes on: Continue starts the next campaign in the chain (or there is nothing left)
    if (this.nextId) {
      const n = CAMPAIGNS[this.nextId];
      localStorage.setItem(saveKey(gameOf(this.id)), JSON.stringify({ v: SAVE_V, campaign: this.nextId, part: 0, step: 0, at: null, hp: null, run: null,
        name: n.name, title: n.parts[0].title, obj: n.parts[0].steps[0]?.obj || '', t: Date.now() }));
    } else localStorage.removeItem(saveKey(gameOf(this.id)));
    const row = (label, val, gr) => `<tr><td>${label}</td><td>${val}</td><td class="g g${gr}">${GRADES[gr]}</td></tr>`;
    this.el.res.innerHTML = `<h2>MISSION COMPLETE</h2><h3>${this.def.name}</h3>
      <table>${row('Clear time', fmtTime(r.time) + ` <small>(par ${fmtTime(this.def.par || 600)})</small>`, g.time)}
      ${row('Stylish', Math.round(g.avgStyle) + ' <small>avg style in combat</small>', g.style)}
      ${row('Damage taken', Math.round(r.dmg), g.dmg)}
      <tr><td>Deaths</td><td>${r.deaths}${r.deaths ? ' <small>(−1 rank each)</small>' : ''}</td><td></td></tr></table>
      <div class="rankBig r${g.total}">${g.total}</div>${better ? '<div class="newBest">NEW BEST</div>' : best ? `<div class="oldBest">best ${best.rank}</div>` : ''}
      <div class="btns">${this.nextId ? '<button data-a="next">Next mission <small>A / Space</small></button>' : ''}
      <button data-a="menu">Main menu <small>${this.nextId ? 'B / L' : 'A / Space'}</small></button><button data-a="retry">Retry <small>${this.game.input?.layout === 'B' ? 'LB' : 'X'} / K</small></button></div>`;
    this.el.res.querySelector('[data-a=menu]').onclick = () => { location.search = ''; };
    this.el.res.querySelector('[data-a=retry]').onclick = () => { location.search = '?campaign=' + this.id; };
    const nb = this.el.res.querySelector('[data-a=next]');
    if (nb) nb.onclick = () => { location.search = '?campaign=' + this.nextId + '&resume=1'; };
    this.el.res.style.display = 'flex';
    this.el.obj.style.display = 'none';
    this.el.mark.style.display = 'none';
    this.minimap?.hide();
    this.modal = 'results';
  }

  _resultsInput(input) {
    if (input.uiPressed('jump')) location.search = this.nextId ? '?campaign=' + this.nextId + '&resume=1' : '';
    else if (this.nextId && input.uiPressed('devil')) location.search = '';
    else if (input.uiPressed('gun')) location.search = '?campaign=' + this.id;
  }
}
