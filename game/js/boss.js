// Melee fighters (FIGHTERS presets): stage bosses Brejik / Juhani / Malak and melee grunts
// (Black Vulkar, Mandalorian). anim_male / anim_female = s_male02 (+ s_male01) and
// s_female03 -> s_female02 -> s_female01 -> s_male02 clips, merged (tools/kotor_anim.ps1).
// Originally: Darth Malak (KOTOR n_darthmalak + his own animations, tools/kotor_anim.ps1 -> anim_malak.json).
// Walks slowly at the player (KOTOR 'walk' clip; KOTOR walks are in place, the game moves him),
// swings his saber with his KOTOR attack clips when close, staggers (light / heavy), kneels and
// dies, then gets back up after a while.
// Same interface as Trooper (targetable, hittable, takeHit, pullTo, grab, ...) so the player's
// moves treat him like any enemy. Launchers throw him up and air hits juggle him; he is too heavy
// to pull (Snatch) or carry (Buster).
import * as THREE from 'three';
import { KModel, KAnimator, makeProp, addSaberBlade, addTrailAnchor, stepPropTrails, removePropTrails } from './kotor.js';
import { TUNING, gunStagger, dmc5Hp } from './moves.js';
import { NERO_BONES, DmcPuppet } from './stick.js';
import { makeLaser, setLaser } from './enemy.js';
import { voiceFor } from './audio.js';
import { teamArmor } from './loadout.js';

const _v = new THREE.Vector3(), _dA = new THREE.Vector3(), _dB = new THREE.Vector3();
const _hp = new THREE.Vector3(), _ha = new THREE.Vector3(), _hb = new THREE.Vector3(), _hc = new THREE.Vector3(), _hd = new THREE.Vector3(), _hbest = new THREE.Vector3();
const LIGHT = ['c2d2', 'f2d1'];     // recoil and recover
const HEAVY = 'g1z1';               // knocked down, gets up
const RESPAWN = 8;                  // seconds after death until he stands again
const WALK_SPEED = 1.2;             // m/s, slow menacing walk
const REACH = 2.3;                  // starts a swing inside this distance
// teammates keep this far from each other and from the player (user: two stood fused in one body, and while
// fighting they walked into the player): _spread steps them apart. ALLY_SLOTS: where the i-th one is put beside the
// player (a part's start, a checkpoint), right / left / behind, a step further out after that
const ALLY_GAP = 1.4, ALLY_PLAYER_GAP = 1.3, ALLY_SPREAD_SPEED = 4;
const ALLY_SLOTS = [[1.6, -0.8], [-1.6, -0.8], [0, -2], [2.6, -2], [-2.6, -2]];
// attacks: hit time (s, from the right-hand speed peak, measured offline), damage, playback speed
const ATTACKS = [
  // damage halved after playtest ("too high"); all below the player's 15-damage knockdown
  { clip: 'c2a1', hit: 0.70, dmg: 8, speed: 1 },
  { clip: 'c2a2', hit: 0.30, dmg: 6, speed: 0.8 },
  { clip: 'c2a3', hit: 0.30, dmg: 6, speed: 0.8 },
  { clip: 'c2a4', hit: 0.33, dmg: 6, speed: 0.8 },
  { clip: 'c2a5', hit: 0.30, dmg: 6, speed: 0.8 },
  { clip: 'f2a1', hit: 1.00, dmg: 9, speed: 1 },
  { clip: 'f2a2', hit: 0.30, dmg: 6, speed: 0.8 },
  { clip: 'f2a3', hit: 0.90, dmg: 9, speed: 1 },
];

// Fighter presets. body/head/anim/weapon = model names in the loaded KOTOR set (game.kotor).
// boss: shows the boss bar. respawn: stands up again RESPAWN s after dying (free play Malak);
// stage fighters stay down. armor: super armour while swinging. dmgMul scales ATTACKS damage.
// bosses fight with DMC5's basic moves (user: it sets them apart from their own men; started with Malak). Vergil's
// Force Edge clips: one blade in the weapon hand (stick.js DmcPuppet). Each move is a string of clips played
// through: hits = the clip fractions where a cut lands (the player's own windows, moves.js FORCEEDGE_ACTIONS),
// end = where the next clip starts or the boss is free again, root = root motion scale (the Stinger's dash),
// stopAt = no nearer the player than that. far: a move to close the distance with, from mid range
const FE = 'vergil_forceedge';
export const DMC_VERGIL = [
  { name: 'Combo A', seq: [{ bank: FE, clip: 3, hits: [0.1, 0.24], dmg: 6, end: 0.5 }, { bank: FE, clip: 4, hits: [0.03, 0.14], dmg: 6, end: 0.48 },
    { bank: FE, clip: 5, hits: [0.03, 0.22], dmg: 9, end: 0.62 }] },
  { name: 'Combo B', seq: [{ bank: FE, clip: 6, hits: [0.11], dmg: 10, end: 0.42 }] },
  { name: 'Stinger', far: true, seq: [{ bank: FE, clip: 23, hits: [], end: 1, root: 5, stopAt: 1.6 },
    { bank: FE, clip: 25, hits: [0.05], dmg: 10, end: 0.5, root: 2.5, stopAt: 1.3 }] },
];

export const FIGHTERS = {
  malak: { name: 'DARTH MALAK', body: 'n_darthmalak', anim: 'anim_malak', weapon: 'w_lghtsbr_001', saber: 'red',
    hp: 800, walk: WALK_SPEED, boss: true, respawn: true, armor: true, dmgMul: 1, dmc: DMC_VERGIL }, // hp was 2000 ("our damage too low")
  brejik: { name: 'BREJIK', body: 'n_commm', head: 'n_brejikh', anim: 'anim_male', weapon: 'w_vbroswrd_001',
    hp: 450, walk: 1.6, boss: true, armor: true, dmgMul: 0.8 },
  juhani: { name: 'JUHANI', body: 'p_juhanibb', head: 'p_juhanih', anim: 'anim_female', weapon: 'w_lghtsbr_001', saber: 'blue',
    hp: 600, walk: 2.2, boss: true, armor: true, dmgMul: 0.9, cool: 0.6 },
  vulkar: { name: 'Black Vulkar', body: 'n_swoopgang', anim: 'anim_male', weapon: 'w_vbroswrd_001',
    hp: 70, walk: 2.2, dmgMul: 0.6 },
  mandoBlade: { name: 'Mandalorian', body: 'n_mandalorian', anim: 'anim_male', weapon: 'w_vbrdblswd_001',
    hp: 110, walk: 2.0, armor: true, dmgMul: 0.8 },
  sithBlade: { name: 'Sith Trooper', body: 'n_sithsoldier', anim: 'anim_male', weapon: 'w_vbroswrd_001',
    hp: 90, walk: 2.1, dmgMul: 0.6 },
  // later stages (models from each module's .utc / appearance.2da)
  darkJedi: { name: 'Dark Jedi', body: 'n_darkjedim', anim: 'anim_male', weapon: 'w_lghtsbr_001', saber: 'red',
    hp: 160, walk: 2.4, armor: true, dmgMul: 0.8, cool: 0.7 },
  darkJediF: { name: 'Dark Jedi', body: 'n_darkjedif', anim: 'anim_female', weapon: 'w_lghtsbr_001', saber: 'red',
    hp: 140, walk: 2.5, armor: true, dmgMul: 0.75, cool: 0.6 },
  darkJediDbl: { name: 'Dark Jedi', body: 'n_darkjedim', anim: 'anim_male', weapon: 'w_dblsbr_001', saber: 'red',
    hp: 180, walk: 2.3, armor: true, dmgMul: 0.85, cool: 0.7 },
  calo: { name: 'CALO NORD', body: 'n_calonord', anim: 'anim_male', weapon: 'w_hvyblstr_001',
    hp: 520, walk: 2.4, boss: true, armor: true, dmgMul: 0.9, cool: 0.5,
    ranged: { range: 16, shots: 2, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.1 }, { clip: 'b5a2', hit: 0.45, speed: 1.1 }] } },
  chuundar: { name: 'CHUUNDAR', body: 'n_wookiem', anim: 'anim_male', weapon: 'w_warblade_001',
    hp: 750, walk: 1.9, boss: true, armor: true, dmgMul: 1.15 },
  wookie: { name: 'Wookiee Warrior', body: 'n_wookiem', anim: 'anim_male', weapon: 'w_warblade_001',
    hp: 150, walk: 2.3, armor: true, dmgMul: 0.8 },
  saul: { name: 'ADMIRAL SAUL KARATH', body: 'n_admrlsaulkar', head: 'ad_saul', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    hp: 550, walk: 1.8, boss: true, armor: true, dmgMul: 1, cool: 0.6,
    ranged: { range: 14, shots: 1, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.2 }, { clip: 'b5a2', hit: 0.45, speed: 1.2 }] } },
  rakata: { name: 'Rakatan Warrior', body: 'n_rakata', anim: 'anim_male', weapon: 'w_qtrstaff_001',
    hp: 110, walk: 2.4, dmgMul: 0.75 },
  // Taris lower sewers: the rancor. Its own skeleton + clips (anim_rancor = c_rancor's animations,
  // renamed to the clip names above: walk/run/pause1, c2d2 recoil, g1y1 air, g1z1 stagger, die)
  rancor: { name: 'RANCOR', body: 'c_rancor', anim: 'anim_rancor', hp: 900, walk: 2.2, boss: true, armor: true,
    reach: 4.2, chest: 3.6, radius: 1.6, dmgMul: 1, cool: 0.9,
    attacks: [{ clip: 'g0a1', hit: 0.62, dmg: 14, speed: 1 }, { clip: 'g0a2', hit: 0.62, dmg: 14, speed: 1 }] },
  // Lehon beach: the young rancors hunting the Rakata = the big rancor model + clips, scaled down
  // (c_rancors is the same skeleton at ~1/3 size)
  rancorS: { name: 'Rancor', body: 'c_rancor', anim: 'anim_rancor', scale: 0.36, hp: 260, walk: 2.6, armor: true,
    reach: 2.9, chest: 1.6, radius: 0.9, dmgMul: 0.7, cool: 1,
    attacks: [{ clip: 'g0a1', hit: 0.62, dmg: 14, speed: 1.1 }, { clip: 'g0a2', hit: 0.62, dmg: 14, speed: 1.1 }] },
  // Dantooine kath hounds (c_khounda rig + its c-prefixed clips -> anim_khound, like the droids).
  // c_khoundb is a different rig, so the bigger hounds are c_khounda scaled up
  kathHound: { name: 'Kath Hound', body: 'c_khounda', anim: 'anim_khound', hp: 70, walk: 3.2, dmgMul: 0.55, cool: 0.8,
    reach: 1.8, chest: 0.7, radius: 0.6,
    attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 7, speed: 1.1 }, { clip: 'g0a2', hit: 0.45, dmg: 7, speed: 1.1 }] },
  kathHoundB: { name: 'Kath Hound Alpha', body: 'c_khounda', anim: 'anim_khound', scale: 1.3, hp: 130, walk: 3.0, dmgMul: 0.75, cool: 0.9,
    reach: 2.2, chest: 0.9, radius: 0.8, armor: true,
    attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 10, speed: 1 }, { clip: 'g0a2', hit: 0.45, dmg: 10, speed: 1 }] },
  // Manaan Sith base Mark IV assault droids (own rig, anim_drdmkfour; blaster clips only, no melee)
  mkFour: { name: 'Mark IV Droid', body: 'c_drdmkfour', anim: 'anim_drdmkfour', hp: 160, walk: 1.8, armor: true, dmgMul: 0.75, cool: 0.8,
    ranged: { range: 16, shots: 2, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }] } },
  // Hrakert Station: the crew driven mad (man28_inssel: Alien_Selkath_Insane, claws, no weapon)
  // Selkath have their own rig and clips (no human supermodel: anim_male left them slumped, user:
  // "like sleeping"): anim_selkath = n_selkath's c-prefixed clips renamed, g0a* claws, b0a* blaster
  selkathCrazed: { name: 'Crazed Selkath', body: 'n_selkath', anim: 'anim_selkath', hp: 90, walk: 2.7, dmgMul: 0.6, cool: 0.7,
    attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 8, speed: 1.1 }, { clip: 'g0a2', hit: 0.45, dmg: 8, speed: 1.1 }] },
  // Manaan Sith base trainees: blaster pistol / heavy blaster, claws up close
  selkath: { name: 'Selkath', body: 'n_selkath', anim: 'anim_selkath', weapon: 'w_blstrpstl_001', hp: 100, walk: 2.2, dmgMul: 0.6, cool: 0.8,
    attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 7, speed: 1 }],
    ranged: { range: 15, shots: 1, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }] } },
  selkathH: { name: 'Selkath', body: 'n_selkath', anim: 'anim_selkath', weapon: 'w_hvyblstr_001', hp: 120, walk: 2.1, dmgMul: 0.65, cool: 0.8,
    attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 7, speed: 1 }],
    ranged: { range: 15, shots: 2, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }] } },
  // Tatooine Sand People (n_tusken, gaffi stick w_gaffi_001; tat20_09warr / tat18_tusken .utc)
  tusken: { name: 'Sand Person', body: 'n_tusken', anim: 'anim_male', weapon: 'w_gaffi_001', hp: 85, walk: 2.5, dmgMul: 0.65, cool: 0.75 },
  // Kashyyyk Shadowlands creatures (own rigs, c-prefixed clips renamed: anim_kataarn / anim_kinrath)
  kataarn: { name: 'Kataarn', body: 'c_kataarn', anim: 'anim_kataarn', hp: 120, walk: 2.6, armor: true, dmgMul: 0.7, cool: 0.9,
    reach: 2.3, chest: 1.1, radius: 0.9,
    attacks: [{ clip: 'g0a1', hit: 0.5, dmg: 10, speed: 1 }, { clip: 'g0a2', hit: 0.5, dmg: 10, speed: 1 }] },
  kinrath: { name: 'Kinrath', body: 'c_kinrath', anim: 'anim_kinrath', hp: 75, walk: 3.2, dmgMul: 0.55, cool: 0.75,
    reach: 1.9, chest: 0.8, radius: 0.7,
    attacks: [{ clip: 'g0a1', hit: 0.45, dmg: 7, speed: 1.1 }, { clip: 'g0a2', hit: 0.45, dmg: 7, speed: 1.1 }] },
  // Black Vulkar base garage: Kandon Ark (Twi'lek, appearance 48 + head twilek_m)
  kandon: { name: 'KANDON ARK', body: 'n_twilekm', head: 'twilek_m', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    hp: 450, walk: 2.2, boss: true, armor: true, dmgMul: 0.9, cool: 0.5,
    ranged: { range: 14, shots: 1, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.3 }, { clip: 'b5a2', hit: 0.45, speed: 1.3 }] } },
  // Taris Sith base (tar_m09aa/ab .utc): war droids (own rig + clips, anim_drdwar = c_drdwar's
  // c-prefixed clips renamed like the rancor's), Sith apprentices, the governor
  warDroid: { name: 'War Droid', body: 'c_drdwar', anim: 'anim_drdwar', hp: 140, walk: 2.0, armor: true, dmgMul: 0.7, cool: 1,
    attacks: [{ clip: 'g0a1', hit: 0.6, dmg: 8, speed: 1 }],
    ranged: { range: 14, shots: 1, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }] } },
  // Black Vulkar base bouncers / patrols (tar_m10aa .utc): assassin droid rig, same clip scheme
  assassinDroid: { name: 'Assassin Droid', body: 'c_drdassassin', anim: 'anim_drdassassin', hp: 110, walk: 2.4, dmgMul: 0.7, cool: 0.9,
    attacks: [{ clip: 'g0a1', hit: 0.6, dmg: 8, speed: 1.1 }],
    ranged: { range: 15, shots: 1, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1.1 }, { clip: 'b0a2', hit: 0.5, speed: 1.1 }] } },
  sithAppren: { name: 'Sith Apprentice', body: 'n_sithappren', head: 'sith_app', anim: 'anim_male', weapon: 'w_vbrdblswd_001',
    hp: 150, walk: 2.4, armor: true, dmgMul: 0.8, cool: 0.7 },
  governor: { name: 'SITH GOVERNOR', body: 'n_sithcomm', head: 'n_sithoffmh', anim: 'anim_male', weapon: 'w_hvyblstr_001',
    hp: 480, walk: 2.0, boss: true, armor: true, dmgMul: 0.9, cool: 0.55,
    ranged: { range: 15, shots: 1, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.25 }, { clip: 'b5a2', hit: 0.45, speed: 1.25 }] } },
  // teammates (ally: fights enemies, follows the player). allyDmg: damage per hit to enemies
  trask: { name: 'Trask Ulgo', body: 'n_repsold', head: 'n_traskh', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    ally: true, walk: 2.4, allyDmg: 9, cool: 0.5,
    ranged: { range: 12, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.2 }, { clip: 'b5a2', hit: 0.45, speed: 1.2 }] } },
  bastila: { name: 'Bastila Shan', body: 'p_bastilabb', head: 'p_bastilah', anim: 'anim_female', weapon: 'w_dblsbr_001', saber: 'yellow',
    ally: true, walk: 2.4, allyDmg: 14, cool: 0.6 },
  carth: { name: 'Carth Onasi', body: 'p_carthbb', head: 'p_carthh', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    ally: true, walk: 2.5, allyDmg: 9, cool: 0.35,
    ranged: { range: 13, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.3 }, { clip: 'b5a2', hit: 0.45, speed: 1.3 }] } },
  canderous: { name: 'Canderous Ordo', body: 'p_candbb', head: 'p_candh', anim: 'anim_male', weapon: 'w_rptnblstr_001',
    ally: true, walk: 2.2, allyDmg: 12, cool: 0.5,
    ranged: { range: 15, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1 }] } },
  zaalbar: { name: 'Zaalbar', body: 'p_zaalbar', anim: 'anim_male', weapon: 'w_bowcstr_001',
    ally: true, walk: 2.3, allyDmg: 16, cool: 0.8,
    ranged: { range: 14, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 0.9 }] } },
  mission: { name: 'Mission Vao', body: 'p_missionbb', head: 'p_missionh', anim: 'anim_female', weapon: 'w_vbroshort_001',
    ally: true, walk: 2.6, allyDmg: 10, cool: 0.45 },
  jolee: { name: 'Jolee Bindo', body: 'p_joleebb', head: 'p_joleeh', anim: 'anim_male', weapon: 'w_lghtsbr_001', saber: 'green',
    ally: true, walk: 2.2, allyDmg: 14, cool: 0.6 },
  rakataAlly: { name: 'Rakatan', body: 'n_rakata', anim: 'anim_male', weapon: 'w_qtrstaff_001',
    ally: true, walk: 2.4, allyDmg: 8, cool: 0.7 },
  juhaniAlly: { name: 'Juhani', body: 'p_juhanibb', head: 'p_juhanih', anim: 'anim_female', weapon: 'w_lghtsbr_001', saber: 'blue',
    ally: true, walk: 2.4, allyDmg: 14, cool: 0.6 },
};

export class Fighter {
  constructor(game, K, x, y, z, yaw, cfg = FIGHTERS.malak) {
    this.game = game;
    this.cfg = cfg;
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    this.pos = this.group.position;
    this.fig = { group: this.group }; // same shape as Trooper (clip browser hides enemies via fig.group)
    this.home = this.pos.clone();
    this.yaw = this.homeYaw = yaw;
    // a teammate in a soldier chapter wears that chapter's armour (loadout.js teamArmor), if its body was built
    const dress = game.campaignId ? teamArmor(game.campaignId, cfg.body) : null, body = dress && K[dress.body] ? dress.body : cfg.body;
    this.model = new KModel(K[body], cfg.head ? K[cfg.head] : undefined);
    this.group.add(this.model.root);
    this.model.retexture(body !== cfg.body ? dress.tex : cfg.tex); // appearance.2da skin variant (chieftain, Sith officer armour...)
    if (cfg.scale) this.model.root.scale.setScalar(cfg.scale);
    this.anim = new KAnimator(this.model, K[cfg.anim]);
    // only the attacks / recoils this animation set has
    this.attacks = (cfg.attacks || ATTACKS).filter((a) => this.anim.has(a.clip));
    // the shots this body can play. A clip the animation set lacks never finishes: the fighter stood in his
    // attack for good (user: the Khoonda militia and the Mercenary Captain, whose rifle clips b7a1 / b7a2
    // only the troopers and HK-50 have). Then the pistol shots, which every human set has
    this.shots = [];
    if (cfg.ranged) {
      this.shots = cfg.ranged.attacks.filter((a) => this.anim.has(a.clip));
      if (!this.shots.length) this.shots = cfg.ranged.attacks.map((a, i) => ({ ...a, clip: ['b5a1', 'b5a2'][i % 2] })).filter((a) => this.anim.has(a.clip));
    }
    this.reach = cfg.reach || REACH;        // creatures (rancor) swing from further out
    this.light = LIGHT.filter((c) => this.anim.has(c));
    if (!this.light.length) this.light = ['g1y1'];
    this.heavyClip = [HEAVY, 'g1y1', 'c2d2'].find((c) => this.anim.has(c)) || HEAVY; // gun turrets only flinch
    // weapon in the right hand (KOTOR hook axes: cancel makeProp's conversion); lightsabers get a blade
    const W = cfg.weapon && K[cfg.weapon];
    if (W) {
      const prop = makeProp(W);
      prop.quaternion.copy(this.model.root.quaternion).invert();
      if (cfg.saber) addSaberBlade(prop, W, cfg.saber);
      else if (!cfg.ranged) addTrailAnchor(prop);   // vibroblades, staffs: pale white swing trail
      this.prop = prop;
      const hook = this.model.node('rhand');
      if (hook) hook.add(prop);
    }
    // DMC5's basic moves (cfg.dmc), when the player's DMC5 banks are loaded: otherwise his KOTOR swings
    const lib = game.lib;
    if (cfg.dmc && lib?.banks && cfg.dmc.every((m) => m.seq.every((c) => lib.get(c.bank, c.clip)))) this.puppet = new DmcPuppet(lib, this.model, this.group);
    this.mats = this.model.materials.filter((m) => m.emissive);
    // cfg.hull: [boneA, boneB, radiusA, radiusB] capsules along a big body (the krayt's spine, tail and legs), moving with
    // its bones: what blows and shots reach (near), instead of a circle round its root (user: cover the whole body)
    this.hull = cfg.hull ? cfg.hull.map(([a, b, ra, rb]) => [this.model.node(a), this.model.node(b), ra, rb]).filter((s) => s[0] && s[1]) : null;
    if (this.hull && !this.hull.length) this.hull = null;
    this.maxHp = cfg.ally ? cfg.hp : dmc5Hp(cfg.hp, cfg.boss) * (game.hpMul || 1); // DMC5's scale (moves.js), then the difficulty (main.js DIFFICULTIES): enemies only
    this.hp = this.maxHp;
    // KOTOR combat voice set (party barks, enemy shouts)
    this.voice = cfg.voice || voiceFor(cfg.body);
    if (this.voice) this.game.audio.preloadBarks?.([this.voice]);
    this.dead = false;
    this.deadT = 0;
    this.removed = false;
    this.air = false;            // launched (High Roller etc.) and juggled until he lands
    this.vel = new THREE.Vector3();
    this.state = 'idle';         // idle | light | heavy | kneel | dead | rise
    this.stateT = 0;
    this.idleClip = 'pause1';
    this.flash = 0;
    this.poise = 0;              // light hits build it; full = heavy stagger
    this.cool = 2;               // seconds until he may swing
    this.atk = null;             // current attack entry
    this.atkHit = false;
    this.anim.play('pause1', { blend: 0 });

    this.bar = cfg.boss ? document.getElementById('bossBar') : null;
    if (this.bar) { this.bar.style.display = 'block'; this.bar.querySelector('.name').textContent = cfg.name; }
    if (!cfg.boss && !cfg.ally) this._makeSpriteBar();
  }

  // grunts: small floating health bar like the troopers'
  _makeSpriteBar() {
    const mk = (c, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, opacity: o, transparent: true, depthTest: false })); s.center.set(0, 0.5); s.renderOrder = 10; s.visible = false; this.game.scene.add(s); return s; }; // hidden until the first update() sizes it
    this.sBg = mk(0x000000, 0.55); this.sFg = mk(0xe03030, 1);
  }

  // dormant (campaign.js): placed before its objective starts, idling at its spot (see enemy.js)
  get targetable() { return !this.dead && !this.removed && !this.dormant; }
  get hittable() { return !this.removed && !this.dormant && (!this.dead || this.air); }
  get stunned() { return this.state === 'light' || this.state === 'heavy'; }

  // the point of the body nearest `from` (feet level, like pos), for range checks: the root for most; for a hull, the
  // surface of the nearest capsule seen from 1 m up, given back 1 m lower so feet-to-feet height checks still hold
  near(from, out = new THREE.Vector3()) {
    if (!this.hull) return out.copy(this.pos);
    _hp.set(from.x, from.y + 1, from.z);
    let best = Infinity, br = 0;
    for (const [na, nb, ra, rb] of this.hull) {
      _ha.setFromMatrixPosition(na.matrixWorld); _hb.setFromMatrixPosition(nb.matrixWorld);
      _hd.subVectors(_hb, _ha);
      const L = _hd.lengthSq(), t = L > 1e-6 ? Math.min(1, Math.max(0, _hc.subVectors(_hp, _ha).dot(_hd) / L)) : 0;
      _hc.copy(_ha).addScaledVector(_hd, t);
      const r = ra + (rb - ra) * t, d = _hc.distanceTo(_hp) - r;
      if (d < best) { best = d; br = r; _hbest.copy(_hc); }
    }
    const c = _hbest.distanceTo(_hp);
    out.copy(c > br ? _hbest.lerp(_hp, br / c) : _hp);
    out.y -= 1;
    return out;
  }

  // a big body is solid along its hull (user: the krayt could be walked through to its middle): the player is pushed out
  // sideways from every capsule that reaches down to his height (1.8 m tall), by its width at that height. Under the
  // raised head, or jumping over the tail, is free
  _pushOutHull(p) {
    for (let pass = 0; pass < 2; pass++) for (const [na, nb, ra, rb] of this.hull) {
      _ha.setFromMatrixPosition(na.matrixWorld); _hb.setFromMatrixPosition(nb.matrixWorld);
      const ax = _hb.x - _ha.x, az = _hb.z - _ha.z, L = ax * ax + az * az;
      const t = L > 1e-6 ? Math.min(1, Math.max(0, ((p.x - _ha.x) * ax + (p.z - _ha.z) * az) / L)) : 0;
      const cx = _ha.x + ax * t, cz = _ha.z + az * t, cy = _ha.y + (_hb.y - _ha.y) * t, r = ra + (rb - ra) * t;
      const dy = cy < p.y ? p.y - cy : cy > p.y + 1.8 ? cy - (p.y + 1.8) : 0;
      if (dy >= r) continue;
      const rh = Math.sqrt(r * r - dy * dy);
      let dx = p.x - cx, dz = p.z - cz;
      const d = Math.hypot(dx, dz);
      if (d >= rh) continue;
      if (d < 1e-4) { const n = Math.hypot(ax, az) || 1; dx = -az / n; dz = ax / n; } else { dx /= d; dz /= d; } // dead on the axis: out to the side
      p.x = cx + dx * rh; p.z = cz + dz * rh;
    }
  }

  chestPos(out) {
    const low = this.state === 'air' ? 0.4 : this.state === 'heavy' && this.stateT < 1.1 ? 0.8 : this.state === 'kneel' || this.state === 'dead' ? 0.9 : 0;
    return out.set(this.pos.x, this.pos.y + (this.cfg.chest || 1.45) - low, this.pos.z);
  }

  takeHit(h) {
    if (!this.hittable) return;
    this.hp -= h.dmg;
    if (this.yieldHp && this.hp < this.yieldHp) this.hp = this.yieldHp; // a step's yieldAt (campaign.js): they get away, never die
    // training dummies (free play, DMC5 Void style): never die, health refills
    if (this.game.dummies && this.hp <= 0) this.hp = this.maxHp;
    if (this.hp > 0 && h.dmg > 0) this._say('hit', 0.2);
    this.flash = 1;
    this.poise += h.dmg;
    // gun turrets are bolted to the floor (user: they moved when hit): no turning, staggering or flying
    if (this.cfg.fixed && this.hp > 0) return;
    if (h.bounce) this.bounce = h.bounce; // bounces off the floor when he lands (update)
    if (h.gun && !h.heavy && !this.air && this.hp > 0 && !gunStagger(this, this.game.time)) return;
    if (h.dir && !this.cfg.fixed) this.yaw = Math.atan2(-h.dir.x, -h.dir.z); // turn into the blow
    // launchers (High Roller, Buster slam...) throw him up; air hits keep him juggled
    const launched = h.launch > 0 && !this.cfg.fixed; // `fixed`: bolted to the floor (gun turrets)
    if (launched || this.air) {
      if (launched) this.vel.y = h.launch;
      else this.vel.y = h.juggle !== undefined ? (h.juggle >= 0 ? Math.max(this.vel.y, h.juggle) : h.juggle) : Math.max(this.vel.y, 2.2);
      if (h.dir) { this.vel.x = h.dir.x * (h.push || 0) * 0.3; this.vel.z = h.dir.z * (h.push || 0) * 0.3; }
      if (!this.air) { this.air = true; this.poise = 0; }
      if (this.hp <= 0 && !this.dead) { this.hp = 0; this.dead = true; this._say('dead', 1); this.game.onKill(this); }
      // flailing in the air: replay the knocked-back clip on each hit
      this._set('air', 'g1y1', { loop: false, speed: 1.2, blend: 0.05, restart: true });
      return;
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      if (this.anim.has('kd')) this._set('kneel', 'kd', { loop: false, speed: 1.6, blend: 0.1 });
      else this._set('dead', 'die', { loop: false, speed: 1, blend: 0.15 });
      this._say('dead', 1); this.game.onKill(this);
      return;
    }
    const heavy = h.launch || h.dmg >= 30 || (h.stun ?? 0) >= 1.2 || this.poise >= 120;
    if (heavy) {
      this.poise = 0;
      this._set('heavy', this.heavyClip, { loop: false, speed: 1.15, blend: 0.06, restart: true });
    } else if (this.state === 'attack' && this.cfg.armor) {
      // super armour mid-swing: light hits only flash and build poise
    } else if (this.state !== 'heavy' || this.stateT > 1.0) {
      // light: replay a recoil from its start
      this._set('light', this.light[(Math.random() * this.light.length) | 0], { loop: false, speed: 1.7, blend: 0.05, restart: true });
    }
  }

  // Overture's current (player.js holdZapped): held reeling until game time `until`, recoil after recoil (update). One in
  // the air, down, or bolted to the floor is left as he is
  shock(until) {
    if (this.dead || this.cfg.fixed || this.cfg.ally) return;
    this.shockT = until;
    if (this.state === 'idle' || this.state === 'walk') this._recoil();
  }
  get shocked() { return !this.dead && (this.shockT || 0) > this.game.time; }
  _recoil() { this._set('light', this.light[(Math.random() * this.light.length) | 0], { loop: false, speed: 1.7, blend: 0.08, restart: true }); }

  _say(cat, chance) { this.game.audio.bark?.(this.voice, cat, chance, this, this.cfg.ally ? 0.75 : 0.85); }
  _set(state, clip, opts) {
    // out of a DMC move: the KOTOR clips take over, easing out of the pose it left (no clip = a fresh blend)
    if (this.puppet?.on && (state !== 'attack' || clip)) { this.puppet.stop(); this.anim.clip = null; }
    if (this.hasToken && state !== 'attack') { this.game.releaseToken(this); this.hasToken = false; }
    if (state === 'attack' && this.state !== 'attack') this._say('atk', this.cfg.ally ? 0.22 : this.cfg.boss ? 0.45 : 0.18);
    this.state = state; this.stateT = 0; this.anim.play(clip, opts);
    if (this.laser) this.laser.visible = false;
  }

  // Snatch: grunts are yanked to the player like troopers; bosses and big enemies (rancors) don't
  // budge: returns false, and the player is pulled to them instead (DMC: heavy enemies)
  // gun turrets never move to get a line of fire: they only shoot at what they can see
  _sees(player) {
    return this.game.world.clearLine(new THREE.Vector3(this.pos.x, this.pos.y + 1.35, this.pos.z), new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z));
  }
  pullTo(p) {
    if (this.dead) return true;
    if (this.cfg.boss || this.cfg.fixed || (this.cfg.radius || 0) > 1.2 || this.cfg.ally) { this.takeHit({ dmg: 0, stun: 0.3 }); return false; }
    this.air = false; this.vel.set(0, 0, 0); // mid-juggle: the pull takes over, he falls again after
    this.takeHit({ dmg: 0, stun: 0.5 });
    this.pull = { from: this.pos.clone(), to: p.clone(), t: 0, dur: 0.22 };
    return true;
  }
  // Buster: held in the player's hand until the slam, which does the damage (user: in the air they just fell).
  // The very big ones and the bolted-down ones are only stopped where they are
  grab(by) {
    this.grabbedBy = by;
    this.pull = null;
    this.vel.set(0, 0, 0);
    if (!this.cfg.fixed && !this.dead) this._set('air', 'g1y1', { loop: false, speed: 0.8, blend: 0.08, restart: true });
  }
  release() {
    this.grabbedBy = null;
    if (this.cfg.fixed) return;
    // held out over an edge or through a wall: down where the player stands
    const p = this.game.player, w = this.game.world;
    if (w.floorAt(this.pos.x, this.pos.z, this.pos.y) === null && w.floorAt(p.pos.x, p.pos.z, p.pos.y) !== null) { this.pos.x = p.pos.x; this.pos.z = p.pos.z; }
    this.air = true; this.vel.set(0, 0, 0); // drops from there, whatever the slam does
  }
  _held(dt) {
    const by = this.grabbedBy;
    if (!this.cfg.fixed && (this.cfg.radius || 0) <= 1.2) {
      const hand = by.fig.bonePos(NERO_BONES.rHand, _v);
      const gy = this.game.world.floorAt(hand.x, hand.z, this.pos.y);
      const y = hand.y - (this.cfg.chest || 1.45) * 0.76; // the hand at the chest, as for the troopers
      this.pos.set(hand.x, gy === null ? y : Math.max(gy, y), hand.z);
      this.yaw = by.yaw + Math.PI;
    }
    this.group.rotation.y = this.yaw;
    this._animUpdate(dt);
  }
  dropAim() {}

  // ---------- teammates (cfg.ally) ----------
  // Fight the nearest enemy near the player (melee swings, or pistol shots with cfg.ranged),
  // otherwise stay close to the player. Enemies don't target allies and allies can't be hurt.
  _allyAI(dt, player) {
    const g = this.game, rng = this.cfg.ranged;
    if (this.tgt && (!this.tgt.targetable || this.tgt.stale)) this.tgt = null; // stale: stunned by Niman, left for the cane (stalemate.js)
    if (!this.tgt || (this.retarget -= dt) <= 0) {
      this.retarget = 1;
      let best = 22;
      for (const e of g.enemies) {
        if (!e.targetable || e.stale || Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) > 25) continue;
        const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
        if (d < best) { best = d; this.tgt = e; }
      }
    }
    const t = this.tgt;
    // a battle cry now and then as a fight begins, after a quiet spell
    if (t && t.targetable) {
      if (g.campaign && g.time - (g._fightT ?? -99) > 20) this._say('bat', 0.3);
      g._fightT = g.time;
    }
    if (this.state === 'attack') {
      const a = this.atk;
      if (!this.atkHit && this.stateT * a.speed >= a.hit) {
        this.atkHit = true;
        if (t && t.hittable) {
          _v.subVectors(t.pos, this.pos); _v.y = 0;
          const d = _v.length();
          if (d < (rng ? rng.range : REACH + 0.8)) {
            const dir = d > 0.01 ? _v.divideScalar(d).clone() : new THREE.Vector3(0, 0, 1);
            if (rng) {
              const from = new THREE.Vector3(this.pos.x + dir.x * 0.5, this.pos.y + (this.cfg.muzzle || 1.35), this.pos.z + dir.z * 0.5);
              g.fx.tracer(from, t.chestPos(new THREE.Vector3()));
              g.audio.sfx('blast', 0.5);
            } else g.audio.sfx(this.cfg.saber ? 'sabHitHeavy' : 'hitBlastFlesh', 0.6);
            t.takeHit({ dmg: this.cfg.allyDmg, dir, push: rng ? 0.3 : 2, stun: 0.5, gun: !!rng, ally: true });
          }
        }
      }
      if (this.anim.finished) { this._idle(); this.cool = (this.cfg.cool ?? 0.8) + Math.random() * 0.8; }
      return;
    }
    this.cool -= dt;
    // goal: the target (melee reach / shooting distance), or the player when idle or strayed far
    const far = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) > 18;
    const goal = t && !far ? t.pos : player.pos;
    const stop = t && !far ? (rng ? rng.range * 0.6 : REACH * 0.8) : 2.5;
    // walls in the way: walk the walkmesh path (nav.js); no swings or shots until in the clear
    const wp = g.world.steer(this.pos, goal, this.navSt ||= {}, g.time);
    const detour = wp !== goal;
    _v.subVectors(detour ? wp : goal, this.pos); _v.y = 0;
    const dist = _v.length(); // to the waypoint when detouring
    const gdist = Math.hypot(goal.x - this.pos.x, goal.z - this.pos.z);
    if (dist > 0.3) {
      const want = Math.atan2(_v.x, _v.z);
      const turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += turn * Math.min(1, dt * 4);
      const reach = rng ? rng.range : REACH;
      if (!detour && t && !far && dist < reach && this.cool <= 0 && Math.abs(turn) < 0.5) {
        const set = rng ? this.shots : this.attacks;
        if (!set.length) return;
        this.atk = set[(Math.random() * set.length) | 0];
        this.atkHit = false;
        this._set('attack', this.atk.clip, { loop: false, speed: this.atk.speed, blend: 0.12, restart: true });
        return;
      }
    }
    if (detour || dist > stop) {
      const ws = this.cfg.walk, run = (gdist > 6 || ws > 1.9) && this.anim.has('run');
      const sp = gdist > 6 ? Math.max(ws, 4.5) : ws; // catch up with the player
      if (this.state !== 'walk' || this.running !== run) { this.running = run; this._set('walk', run ? 'run' : 'walk', { loop: true, blend: 0.25, speed: run ? sp / 4 : sp / 1.5 }); }
      const step = detour ? Math.min(dist, sp * dt) : Math.min(dist - stop * 0.9, sp * dt);
      this.prev = this.prev || new THREE.Vector3();
      this.prev.copy(this.pos);
      if (dist > 1e-4) {
        this.pos.x += (_v.x / dist) * step;
        this.pos.z += (_v.z / dist) * step;
      }
      this.game.world.constrain(this.pos, this.prev);
    } else if (this.state === 'walk') this._idle();
  }

  // out of the other teammates' and the player's space, a few metres a second, held to the walkmesh. Two on the very
  // same spot part sideways, each its own way (the order in game.allies)
  _spread(dt, player) {
    const g = this.game, me = g.allies.indexOf(this);
    let px = 0, pz = 0;
    const push = (o, r, side) => {
      const dx = this.pos.x - o.x, dz = this.pos.z - o.z, d = Math.hypot(dx, dz);
      if (d >= r || Math.abs(o.y - this.pos.y) > 1.8) return;
      if (d < 1e-3) { px += Math.cos(this.yaw) * side * r; pz -= Math.sin(this.yaw) * side * r; return; }
      px += (dx / d) * (r - d); pz += (dz / d) * (r - d);
    };
    g.allies.forEach((a, i) => { if (a !== this && !a.removed && !a.dead) push(a.pos, ALLY_GAP, i < me ? 1 : -1); });
    if (!player.dead) push(player.pos, ALLY_PLAYER_GAP, 1);
    const len = Math.hypot(px, pz);
    if (len < 0.02) return;
    const k = Math.min(len, ALLY_SPREAD_SPEED * dt) / len;
    this.prev = this.prev || new THREE.Vector3();
    this.prev.copy(this.pos);
    this.pos.x += px * k;
    this.pos.z += pz * k;
    g.world.constrain(this.pos, this.prev);
  }

  // the i-th teammate's place beside the player (ALLY_SLOTS, turned with him), held to the walkmesh
  placeBeside(player, i) {
    const [sx, sz] = ALLY_SLOTS[i % ALLY_SLOTS.length], c = Math.cos(player.yaw), s = Math.sin(player.yaw);
    this.prev = this.prev || new THREE.Vector3();
    this.pos.copy(player.pos);
    this.prev.copy(this.pos);
    this.pos.x += sx * c + sz * s;
    this.pos.z += -sx * s + sz * c;
    this.game.world.constrain(this.pos, this.prev);
    this.pos.y = this.game.world.floorAt(this.pos.x, this.pos.z, player.pos.y) ?? player.pos.y;
  }

  // dialogue: idle where he stands (no AI)
  idle(dt) {
    if (this.dead || this.removed) return;
    if (this.cfg.cloak) this._cloak(dt);
    if (this.state !== 'idle') this._idle();
    if (this.gesture) this.anim.play(this.gesture[0], { loop: this.gesture[1], blend: 0.25 }); // campaign.js _stage
    this.group.rotation.y = this.yaw;
    this._animUpdate(dt);
    this._trails(); // keeps fading a swing's trail (user: trails got left hanging in the air)
  }

  update(dt, player) {
    if (this.cfg.ally) {
      this.stateT += dt;
      const gy = this.game.world.floorAt(this.pos.x, this.pos.z, this.pos.y);
      if (gy !== null) this.pos.y = gy;
      // left behind (other floor, stuck): catch up next to the player. The height test only counts
      // with the player on the ground (user: a launcher or air combo 4 m up teleported the
      // teammates up into the air after him), and they land on the floor below that spot
      if (Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) > 30 || (player.onGround && Math.abs(player.groundY - this.pos.y) > 4)) {
        const x = player.pos.x - Math.sin(player.yaw) * 2, z = player.pos.z - Math.cos(player.yaw) * 2;
        this.pos.set(x, this.game.world.groundAt(x, z, player.groundY) ?? player.groundY, z);
        // each teammate a spot of its own (all behind him, two caught up into one body), on the floor below it
        if (player.onGround) this.placeBeside(player, Math.max(0, this.game.allies.indexOf(this)));
      }
      this._allyAI(dt, player);
      if (this.state !== 'attack') this._spread(dt, player); // a swing keeps its footing
      this.group.rotation.y = this.yaw;
      this._animUpdate(dt);
      this._trails();
      return;
    }
    if (this.cfg.cloak) this._cloak(dt);
    if (this.dormant) {
      const gy0 = this.game.world.floorAt(this.pos.x, this.pos.z, this.pos.y);
      if (gy0 !== null) this.pos.y = gy0;
      this.group.rotation.y = this.yaw;
      this._animUpdate(dt);
      if (this.sBg) this.sBg.visible = this.sFg.visible = false;
      return;
    }
    this.stateT += dt;
    if (!this._batDone && !this.dead && Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) < 14) { this._batDone = true; this._say('bat', this.cfg.boss ? 1 : 0.35); }
    this.flash = Math.max(0, this.flash - dt * 6);
    this.poise = Math.max(0, this.poise - dt * 25);
    let gy = this.game.world.floorAt(this.pos.x, this.pos.z, this.pos.y);
    if (gy !== null && this.pos.y < gy - 0.7) this.pos.y = gy; // slipped under the floor
    // lost (off the walkmesh for a while, fell below the floor, or far away): back near the player
    if (!this.dead && !this.cfg.fixed) {
      this.lostT = (gy === null && !this.air) || this.pos.y < player.pos.y - 8 ||
        Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) > 45 ? (this.lostT || 0) + dt : 0;
      if (this.lostT > 1.5) {
        const p = this.game.world.randomPoint(player.pos.x, player.pos.z, 6, 9, player.groundY ?? player.pos.y);
        this.pos.set(p.x, p.y, p.z);
        this.air = false; this.vel.set(0, 0, 0); this.lostT = 0;
        gy = this.game.world.groundAt(this.pos.x, this.pos.z, this.pos.y);
      }
    }
    if (this.grabbedBy && this.grabbedBy.grabbed !== this) this.release(); // the player was knocked out of it
    if (this.grabbedBy) { this._held(dt); this._bar(dt); return; }
    if (this.pull) {
      // being snatched: slide to the player (eased), then drop to the floor there
      const p = this.pull;
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      this.prev = this.prev || new THREE.Vector3();
      this.prev.copy(this.pos);
      this.pos.lerpVectors(p.from, p.to, 1 - (1 - k) * (1 - k));
      this.game.world.constrain(this.pos, this.prev);
      gy = this.game.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 1);
      if (k >= 1) {
        this.pull = null;
        if (gy !== null && this.pos.y > gy + 0.3) { this.air = true; this.vel.set(0, 1.5, 0); }
      }
    }
    if (this.air) {
      // airborne: gravity (a bit floaty, like the troopers) until he lands
      this.prev = this.prev || new THREE.Vector3();
      this.prev.copy(this.pos);
      this.vel.y -= TUNING.gravity * 0.8 * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.game.world.constrain(this.pos, this.prev);
      if (gy !== null) this._floorY = gy;
      const floor = gy ?? this._floorY ?? this.pos.y; // off the walkmesh: the last floor, not the spot in the air
      if (gy !== null) this.game.world.underCeiling(this.pos, this.vel, gy, this.prev.y, dt);
      if (this.pos.y <= floor && this.vel.y <= 0 && this.bounce && !this.dead) { // ground bounce (h.bounce: Djem So's slams, user)
        this.pos.y = floor;
        this.vel.set(0, this.bounce, 0);
        this.bounce = 0;
        this.game.fx.sparks?.(this.pos.clone().setY(this.pos.y + 0.2), 0x8a7a6a, 12, 4, 0.2, 0.5);
        this._set('air', 'g1y1', { loop: false, speed: 1.2, blend: 0.05, restart: true });
      } else if (this.pos.y <= floor && this.vel.y <= 0) {
        this.pos.y = floor;
        this.air = false;
        this.vel.set(0, 0, 0);
        this.game.shake(0.15);
        // lands flat: dies there, or gets up (second half of the knockdown clip)
        if (this.dead) this._set('dead', 'die', { loop: false, speed: 1.4, blend: 0.15, start: 0.4 });
        else this._set('heavy', HEAVY, { loop: false, speed: 1.0, blend: 0.15, start: 0.45 });
      }
    } else if (gy !== null && !this.pull) this.pos.y = gy;

    switch (this.state) {
      case 'air': break;
      case 'light': if (this.stateT > (this.shocked ? 0.4 : 0.55)) { if (this.shocked) this._recoil(); else this._idle(); } break;
      case 'heavy': if (this.anim.finished || (this.stateT > 0.8 && !this.anim.has(this.heavyClip))) { if (this.shocked) this._recoil(); else this._idle(); } break;
      case 'kneel': if (this.anim.finished) this._set('dead', 'die', { loop: false, speed: 1, blend: 0.2 }); break;
      case 'dead':
        if (!this.cfg.respawn) {
          // stage fighters stay down, then vanish
          if (this.stateT > 4 && !this.removed) this.remove();
        } else if (this.stateT > RESPAWN) {
          this.dead = false; this.hp = this.maxHp; this.poise = 0;
          this._set('rise', HEAVY, { loop: false, speed: 0.9, blend: 0.3, start: 0.5 }); // the get-up half
        }
        break;
      case 'rise': if (this.anim.finished) { this._idle(); this.cool = 1.5; } break;
      case 'attack': {
        if (this.atk.dmc) { this._dmcAttack(dt, player); break; }
        const a = this.atk, t = this.stateT * a.speed;
        // the aiming line while a shot winds up, like the troopers' (user: the droids fired without one)
        if (this.atkRanged && !this.atkHit && !player.dead && this.game.enemyFire) {
          const L = this.laser ||= makeLaser(this.game.scene), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
          setLaser(L, new THREE.Vector3(this.pos.x + fx * 0.5, this.pos.y + 1.35, this.pos.z + fz * 0.5), player.fig.bonePos(2, new THREE.Vector3()), this.game.world);
          L.visible = t < a.hit * 0.6 || Math.floor(t * 20) % 2 === 0; // blinks just before the shot
        } else if (this.laser) this.laser.visible = false;
        if (!this.atkHit && t >= a.hit && this.atkRanged) {
          // gunslinger (Calo Nord, Saul Karath): blaster bolts at the player
          this.atkHit = true;
          if (!player.dead && this.game.enemyFire) {
            const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
            const to = player.fig.bonePos(2, new THREE.Vector3());
            for (let i = 0; i < (this.cfg.ranged.shots || 1); i++) {
              const side = (i - ((this.cfg.ranged.shots || 1) - 1) / 2) * 0.35; // dual pistols
              const from = new THREE.Vector3(this.pos.x + fx * 0.5 + fz * side, this.pos.y + 1.35, this.pos.z + fz * 0.5 - fx * side);
              this.game.fireBolt(from, to);
            }
            this.game.audio.sfx('blast', 0.6);
          }
        }
        if (!this.atkHit && t >= a.hit) {
          this.atkHit = true;
          this._strike(player, a.dmg);
        }
        if (this.anim.finished) this._attackDone();
        break;
      }
      default: {
        // idle / walk: close in on the player slowly, swing when in reach
        this.cool -= dt;
        _v.subVectors(player.pos, this.pos); _v.y = 0;
        const dist = _v.length();
        // walls in the way: follow the walkmesh path (nav.js) instead of walking into them
        const fixed = this.cfg.fixed;
        const wp = fixed ? player.pos : this.game.world.steer(this.pos, player.pos, this.navSt ||= {}, this.game.time);
        const detour = wp !== player.pos;
        if (detour) { _v.set(wp.x - this.pos.x, 0, wp.z - this.pos.z); }
        const wdist = detour ? _v.length() : dist;
        const want = Math.atan2(_v.x, _v.z);
        const turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
        // training dummies (free play option): stand still, no attacks
        if (player.dead || this.game.dummies) {
          if (this.state !== 'idle') this._idle();
        } else {
          const press = !!this.cfg.boss && !fixed; // a boss comes for the player instead of waiting where he stands
          this.yaw += turn * Math.min(1, dt * (press ? 5 : 3));
          const rng = this.cfg.ranged;
          if (rng && this.shots.length && !detour && dist < rng.range && (!this.attacks.length || dist > this.reach) && this.cool <= 0 && Math.abs(turn) < 0.4 && this.game.enemyFire &&
              (!fixed || this._sees(player))) {
            this.atk = this.shots[(Math.random() * this.shots.length) | 0];
            this.atkHit = false;
            this.atkRanged = true;
            this._set('attack', this.atk.clip, { loop: false, speed: this.atk.speed, blend: 0.12, restart: true });
            break;
          }
          this.atkRanged = false;
          // grunts take turns (attack token, like the troopers' fire token); bosses always may
          if (!detour && dist < this.reach && this.cool <= 0 && Math.abs(turn) < 0.6 && this.attacks.length &&
              (this.cfg.boss || (this.hasToken = this.game.requestToken(this)))) {
            if (this.puppet) { this._dmcMove(this.cfg.dmc.filter((m) => !m.far)); break; }
            this.atk = this.attacks[(Math.random() * this.attacks.length) | 0];
            this.atkHit = false;
            this._set('attack', this.atk.clip, { loop: false, speed: this.atk.speed, blend: 0.12, restart: true });
            break;
          }
          // a DMC boss closes the distance with a Stinger now and then, from mid range with a clear line
          if (this.puppet && !detour && !fixed && this.cool <= 0 && dist > 4 && dist < 9 && Math.abs(turn) < 0.3 && Math.random() < dt * 1.2 && this._sees(player)) {
            const far = this.cfg.dmc.filter((m) => m.far);
            if (far.length) { this._dmcMove(far); break; }
          }
          // gunslingers hold shooting distance; melee fighters close in
          // a boss with a gun walks the player down between shots (and all the way in when enemy fire is off)
          const keep = rng ? (press ? (this.game.enemyFire ? Math.max(this.reach * 1.5, 4) : this.reach * 0.8) : rng.range * 0.6) : this.reach * 0.8;
          if (!fixed && (detour || dist > keep)) {
            // 'walk' (feet swing 0.8 m per 1.07 s cycle = ~1.5 m/s) slowed to match WALK_SPEED;
            // g2w1 looked like a walk by name but is a saber twirl (hand travels 1.4 m, feet stay)
            // faster fighters run ('run' clip: ~4 m/s stride), slow ones walk
            // a boss far from the player runs the gap shut
            const ws = this.cfg.walk * (press && dist > keep + 2.5 ? 1.6 : 1), run = ws > 1.9 && this.anim.has('run');
            if (this.state !== 'walk') this._set('walk', run ? 'run' : 'walk', { loop: true, blend: 0.3, speed: run ? ws / 4 : ws / 1.5 });
            const step = detour ? ws * dt : Math.min(dist - keep * 0.9, ws * dt);
            this.prev = this.prev || new THREE.Vector3();
            this.prev.copy(this.pos);
            if (wdist > 1e-4) {
              this.pos.x += (_v.x / wdist) * step;
              this.pos.z += (_v.z / wdist) * step;
            }
            this.game.world.constrain(this.pos, this.prev);
          } else if (this.state === 'walk') this._idle();
        }
        if (this.state === 'idle' && (this.anim.finished || (this.idleClip === 'pause1' && this.stateT > 12 && Math.random() < dt * 0.2))) this._idle(true);
      }
    }

    // solid: keep the player out of his body (except Rapid Slash, which dashes through)
    if (!this.dead && !(player.def && player.def.through) && this.hull) this._pushOutHull(player.pos);
    else if (!this.dead && !(player.def && player.def.through)) {
      _v.subVectors(player.pos, this.pos).setY(0);
      const d = _v.length();
      const rad = this.cfg.radius || 0.75;
      if (d < rad && d > 1e-4 && Math.abs(player.pos.y - this.pos.y) < 1.8) player.pos.addScaledVector(_v, (rad - d) / d);
    }

    this.group.rotation.y = this.yaw;
    this._animUpdate(dt);
    this._trails();
    // no red hit-flash overlay on the body (user: removed); the hit sparks / flinch show the hit
    this._bar(dt);
  }

  // a cut lands if the player is in reach and in front of him
  _strike(player, dmg) {
    _v.subVectors(player.pos, this.pos);
    const dy = Math.abs(_v.y); _v.y = 0;
    const d = _v.length();
    const front = d < 0.01 || (_v.x * Math.sin(this.yaw) + _v.z * Math.cos(this.yaw)) / d > 0.3;
    if (d < this.reach + 0.6 && dy < (this.cfg.chest ? 3 : 1.6) && front && player.iframes > 0) player.dodged?.(); // Vergil's Focus
    if (!player.dead && d < this.reach + 0.6 && dy < (this.cfg.chest ? 3 : 1.6) && front && player.iframes <= 0) {
      if (player.hurt(Math.round(dmg * (this.cfg.dmgMul ?? 1)), _v.normalize().clone())) {
        this.game.audio.sfx('sabHitHeavy', 0.9);
        this.game.shake(0.2);
      }
    } else this.game.audio.sfx('sabSwingBig', 0.7);
  }
  _attackDone() {
    this._idle();
    this.cool = (this.cfg.cool ?? 0.9) + Math.random() * 1.3;
    // bosses keep at it (user: they stood about between attacks, less of a threat than their own men):
    // a shorter rest, shorter still under half health, and often a second or third blow at once
    if (this.cfg.boss && !this.cfg.fixed && !this.cfg.joke) { // joke: a boss bar, not a boss (Deadeye Duncan)
      const hurt = this.hp < this.maxHp * 0.5;
      this.cool = ((this.cfg.cool ?? 0.9) * 0.7 + Math.random() * 0.6) * (hurt ? 0.7 : 1);
      if ((this.chain || 0) < 2 && Math.random() < (hurt ? 0.55 : 0.4)) { this.chain = (this.chain || 0) + 1; this.cool = 0.12; } else this.chain = 0;
    }
  }
  // the body: the DMC move while one plays, the KOTOR clips otherwise
  _animUpdate(dt) {
    if (this.puppet?.on && this.state === 'attack' && this.atk?.dmc) { this.puppet.update(dt); return; }
    if (this.puppet?.on) { this.puppet.stop(); this.anim.clip = null; this._idle(); }
    this.anim.update(dt);
  }

  // one of the boss's DMC5 moves (cfg.dmc). Combo A may stop after its first or second cut
  _dmcMove(list) {
    const m = list[(Math.random() * list.length) | 0];
    const n = m.seq.length < 3 ? m.seq.length : Math.random() < 0.5 ? 3 : Math.random() < 0.6 ? 2 : 1;
    this.atk = { dmc: m, seq: m.seq.slice(0, n), i: 0, hitI: 0 };
    this.atkHit = false; this.atkRanged = false;
    this._set('attack', null);
    this._dmcClip();
  }
  _dmcClip() {
    const a = this.atk, c = a.seq[a.i];
    a.hitI = 0;
    this.puppet.play(this.game.lib.get(c.bank, c.clip), { speed: c.speed || 1, prop: this.prop });
  }
  _dmcAttack(dt, player) {
    const a = this.atk, c = a.seq[a.i], A = this.puppet.anim, p = A.progress;
    _v.subVectors(player.pos, this.pos); _v.y = 0;
    const dist = _v.length();
    // he keeps turning to the player until the clip's cuts have landed
    if (a.hitI < c.hits.length || !c.hits.length) {
      const want = Math.atan2(_v.x, _v.z), turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += turn * Math.min(1, dt * 6);
    }
    // root motion (the Stinger's dash), as the player's (player.js applyRootMotion); never through a wall or off the floor
    if (c.root) {
      const [x, , z] = A.rootDelta, k = c.root * 0.01, co = Math.cos(this.yaw), sn = Math.sin(this.yaw);
      const dx = (x * co + z * sn) * k, dz = (-x * sn + z * co) * k;
      if (dist > (c.stopAt || 0) + Math.hypot(dx, dz)) {
        const w = this.game.world, nx = this.pos.x + dx, nz = this.pos.z + dz, gy = w.floorAt(nx, nz, this.pos.y);
        if (gy !== null && Math.abs(gy - this.pos.y) < 0.6 && w.clearLine(_dA.set(this.pos.x, this.pos.y + 1, this.pos.z), _dB.set(nx, gy + 1, nz))) this.pos.set(nx, gy, nz);
      }
    }
    while (a.hitI < c.hits.length && p >= c.hits[a.hitI]) { a.hitI++; this._strike(player, c.dmg); }
    if (p >= (c.end ?? 1) || A.finished) {
      if (++a.i < a.seq.length) this._dmcClip();
      else this._attackDone();
    }
  }

  _idle(swap = false) {
    if (swap) this.idleClip = this.idleClip === 'pause1' && this.anim.has('pause2') ? 'pause2' : 'pause1';
    else this.idleClip = 'pause1';
    this._set('idle', this.idleClip, { loop: this.idleClip === 'pause1', blend: 0.35, restart: true });
  }

  _bar(dt) {
    if (this.sFg) {
      const show = !this.dead && this.hp < this.maxHp;
      this.sBg.visible = this.sFg.visible = show;
      if (show) {
        const f = this.hp / this.maxHp, y = this.pos.y + 2.25;
        this.sBg.position.set(this.pos.x - 0.4, y, this.pos.z); this.sBg.scale.set(0.8, 0.07, 1);
        this.sFg.position.set(this.pos.x - 0.4, y, this.pos.z); this.sFg.scale.set(0.8 * f, 0.07, 1);
      }
    }
    if (!this.bar) return;
    this.bar.querySelector('i').style.width = (100 * this.hp / this.maxHp).toFixed(1) + '%';
    this.bar.classList.toggle('dead', this.dead);
    // gone a moment after he falls, though his body stays
    if (this.dead && (this.barT = (this.barT || 0) + dt) > 2.5) { this.bar.style.display = 'none'; this.bar = null; }
  }

  // cfg.cloak: the Sith assassins' stealth field (user): unseen while they wait, shimmering into view
  // when their objective starts
  _cloak(dt) {
    if (this.dormant) { this.group.visible = false; this.cloakT = 0; return; }
    if (this.cloakT === undefined) this.cloakT = 0;
    if (this.cloakT >= 1) return;
    if (!this.cloakT) { this.group.visible = true; this.game.audio.sfx('parryBlast', 0.3, 1.7); }
    this.cloakT = Math.min(1, this.cloakT + dt / 0.9);
    const k = this.cloakT, done = k >= 1;
    for (const m of [...this.model.materials, ...(this.prop?.userData.kmodel?.materials || [])]) {
      const u = m.userData.cloak ||= { transparent: m.transparent, opacity: m.opacity };
      m.transparent = done ? u.transparent : true;
      m.opacity = done ? u.opacity : u.opacity * k * (0.65 + 0.35 * Math.sin(k * 40));
      if (m.transparent !== u.was) { u.was = m.transparent; m.needsUpdate = true; }
    }
  }

  // saber / blade swing trails while attacking (allies and enemies)
  _trails() {
    if (!this.prop) return;
    this.group.updateMatrixWorld(true);
    stepPropTrails(this.prop, this.game.scene, this.state === 'attack' && !this.atkRanged && !this.dead);
  }

  remove() {
    this.removed = true;
    if (this.hasToken) { this.game.releaseToken(this); this.hasToken = false; }
    this.game.scene.remove(this.group);
    if (this.laser) this.game.scene.remove(this.laser);
    if (this.prop) removePropTrails(this.prop);
    if (this.sFg) { this.game.scene.remove(this.sBg, this.sFg); this.sFg.material.dispose(); }
    if (this.bar) this.bar.style.display = 'none';
  }
}

// free-play Star Forge boss (old name)
export class Malak extends Fighter {
  constructor(game, K, x, y, z, yaw) { super(game, K, x, y, z, yaw, FIGHTERS.malak); }
}
