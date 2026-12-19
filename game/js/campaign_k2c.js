// KOTOR 2 campaigns from Dantooine to Malachor V, in the order this game tells them. Same rules and
// format as campaign_k2.js (see its header); fighters, enemy kinds, areas and speakers are added to its tables.
import { FIGHTERS } from './boss.js';
import { PISTOL, RIFLE, claws, gun, person, KREIA, ATTON, BAODUR, STATION, DARK, KF, KR, AT } from './campaign_k2.js';
import { K2S, PLAY_MIRA, PLAY_ATTON } from './campaign_k2b.js';

// ---------------------------------------------------------------- fighters
const SABER = { weapon: 'w_lghtsbr_001', saber: 'red' }, DOUBLE = { weapon: 'w_dblsbr_001', saber: 'red' };
const F = {
  // aboard the Ebon Hawk: Visas Marr, sent by Darth Nihilus (p_visas001: red saber)
  visasFoe: { name: 'VISAS MARR', body: 'k2/p_visasbb', head: 'k2/p_visash', anim: 'anim_female', ...SABER, hp: 620, walk: 2.7, boss: true, armor: true, dmgMul: 0.85, cool: 0.45 },
  // Dantooine: kinrath (c_kinrath 02 / 04), the matriarch, the enclave's laigreks
  kinrathK: { name: 'Kinrath', body: 'k2/c_kinrath', tex: 'k2/c_kinrath02', anim: 'k2/anim_kinrath', hp: 95, walk: 3.1, dmgMul: 0.6, cool: 0.75,
    reach: 2.0, chest: 0.8, radius: 0.8, attacks: claws(9) },
  kinrathMat: { name: 'KINRATH MATRIARCH', body: 'k2/c_kinrath', tex: 'k2/c_kinrath02', anim: 'k2/anim_kinrath', scale: 1.6, hp: 680, walk: 2.8, boss: true, armor: true,
    dmgMul: 0.9, cool: 0.6, reach: 2.8, chest: 1.2, radius: 1.2, attacks: claws(13) },
  laigrek: { name: 'Laigrek', body: 'k2/c_laigrek', anim: 'k2/anim_laigrek', hp: 110, walk: 3.0, dmgMul: 0.65, cool: 0.7,
    reach: 2.0, chest: 0.8, radius: 0.8, attacks: claws(10) },
  caveMercCapt: { name: 'MERCENARY CAPTAIN', body: 'k2/pfbfm', head: 'k2/old_w_f', tex: 'k2/pfbf08', anim: 'anim_female', weapon: 'w_blstrrfl_001', hp: 560, walk: 2.4,
    boss: true, armor: true, dmgMul: 0.9, cool: 0.5, ranged: { range: 15, shots: 2, attacks: RIFLE } },
  taePalae: { name: 'TAE PALAE', body: 'k2/pfbem', head: 'k2/n_taeplaeh', tex: 'k2/pfbe03', anim: 'anim_female', weapon: 'w_blstrpstl_001', hp: 480, walk: 2.5,
    boss: true, armor: true, dmgMul: 0.85, cool: 0.5, ranged: { range: 14, shots: 2, attacks: PISTOL } },
  gerevick: { name: 'GEREVICK', body: 'k2/n_smuggler', head: 'k2/pmhb03', tex: 'k2/n_smuggler0401', anim: 'anim_male', weapon: 'w_hvyblstr_001', hp: 560, walk: 2.5,
    boss: true, armor: true, dmgMul: 0.9, cool: 0.5, ranged: { range: 14, shots: 2, attacks: PISTOL } },
  mandLead: { name: 'CLAN LEADER', body: 'k2/n_mandalorian', tex: 'k2/n_mandalorian02', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 620, walk: 2.5, boss: true,
    armor: true, dmgMul: 0.9, cool: 0.45 },
  mercBladeM: { name: 'Mercenary', body: 'k2/pmbgm', head: 'k2/comm_w_m', tex: 'k2/pmbg01', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 125, walk: 2.4, armor: true,
    dmgMul: 0.75, cool: 0.8 },
  azkul: { name: 'AZKUL', body: 'k2/pmbhm', head: 'k2/n_azkulh', tex: 'k2/pmbh02', anim: 'anim_male', weapon: 'w_vbrdblswd_001', hp: 820, walk: 2.5, boss: true,
    armor: true, dmgMul: 0.95, cool: 0.45 },
  // Korriban: tuk'ata, shyracks (c_verkaal 01 / 02), hssiss; Darth Sion; the visions in the tomb
  tukataK: { name: "Tuk'ata", body: 'k2/c_tukata', anim: 'k2/anim_tukata', hp: 120, walk: 3.2, dmgMul: 0.7, cool: 0.7, reach: 2.1, chest: 0.9, radius: 0.8, attacks: claws(10) },
  shyrackK: { name: 'Shyrack', body: 'k2/c_verkaal', tex: 'k2/c_shyrack01', anim: 'k2/anim_verkaal', hp: 80, walk: 3.0, dmgMul: 0.6, cool: 0.75,
    reach: 2.0, chest: 1.2, radius: 0.7, attacks: claws(9) },
  hssiss: { name: 'Hssiss', body: 'k2/c_hssiss', anim: 'k2/anim_hssiss', hp: 190, walk: 2.8, armor: true, dmgMul: 0.8, cool: 0.7, reach: 2.4, chest: 0.9, radius: 1.0, attacks: claws(12) },
  sionBoss: { name: 'DARTH SION', body: 'k2/n_darthsion', anim: 'anim_male', ...SABER, hp: 950, walk: 2.4, boss: true, armor: true, dmgMul: 1, cool: 0.45 },
  malakV: { name: 'MALAK', body: 'k2/n_jedimalek', anim: 'anim_male', ...SABER, hp: 620, walk: 2.5, boss: true, armor: true, dmgMul: 0.9, cool: 0.5 },
  jediV: { name: 'Jedi Knight', body: 'k2/n_jedicounm', head: 'k2/comm_w_m', anim: 'anim_male', weapon: 'w_lghtsbr_001', saber: 'blue', hp: 170, walk: 2.5, dmgMul: 0.7, cool: 0.8 },
  kreiaV: { name: 'KREIA', body: 'k2/p_kreiaevilbb', anim: 'anim_female', ...SABER, hp: 640, walk: 2.4, boss: true, armor: true, dmgMul: 0.9, cool: 0.5 },
  attonV: { name: 'Vision of Atton', body: 'k2/p_attonbb', head: 'k2/p_attonh', anim: 'anim_male', weapon: 'w_vbroshort_001', hp: 200, walk: 2.5, dmgMul: 0.65, cool: 0.8 },
  baodurV: { name: 'Vision of Bao-Dur', body: 'k2/p_baodurbb', head: 'k2/p_baodurh', anim: 'anim_male', hp: 200, walk: 2.4, dmgMul: 0.65, cool: 0.8 },
  revanV: { name: 'DARTH REVAN', body: 'k2/n_darthrevan', anim: 'anim_male', ...SABER, hp: 1000, walk: 2.6, boss: true, armor: true, dmgMul: 1, cool: 0.4 },
  // the Sith's Dark Jedi (g_darkjedi00x, g_dark_jed01*), their apprentices and the ritual in Freedon Nadd's tomb
  dkJedi: { name: 'Dark Jedi', body: 'k2/n_darkjmidm', head: 'k2/n_dkjh02', anim: 'anim_male', ...SABER, hp: 190, walk: 2.5, dmgMul: 0.75, cool: 0.7 },
  dkJediF: { name: 'Dark Jedi', body: 'k2/n_darkjmidf', head: 'k2/comm_w_f', anim: 'anim_female', ...SABER, hp: 180, walk: 2.6, dmgMul: 0.75, cool: 0.7 },
  dkJediDbl: { name: 'Dark Jedi Master', body: 'k2/n_darkjhim', head: 'k2/n_dkjh02', anim: 'anim_male', ...DOUBLE, hp: 260, walk: 2.5, armor: true, dmgMul: 0.85, cool: 0.7 },
  dkAppren: { name: 'Sith Apprentice', body: 'k2/n_darkjmidm', head: 'k2/sith_app', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 150, walk: 2.5, dmgMul: 0.75, cool: 0.7 },
  ritualLead: { name: 'RITUAL LEADER', body: 'k2/n_darkjhim', head: 'k2/n_dkjh02', anim: 'anim_male', ...DOUBLE, hp: 780, walk: 2.5, boss: true, armor: true, dmgMul: 0.95, cool: 0.45 },
  // the battle of Iziz: the drexl that breaches the throne room (c_drexl002), General Vaklu
  drexl: { name: 'DREXL', body: 'k2/c_drexl', anim: 'k2/anim_drexl', hp: 1150, walk: 2.5, boss: true, armor: true, dmgMul: 1, cool: 0.7, reach: 3.4, chest: 1.8, radius: 1.6, attacks: claws(15) },
  vakluBoss: { name: 'GENERAL VAKLU', body: 'k2/n_ondoffm1', head: 'k2/n_genvakluh', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 800, walk: 2.5, boss: true, armor: true,
    dmgMul: 0.9, cool: 0.45 },
  // Atris among the holocrons; the Ravager's dead crew (n_forcezombie) and its master
  atrisBoss: { name: 'ATRIS', body: 'k2/p_atrisbb', anim: 'anim_female', weapon: 'w_lghtsbr_001', saber: 'blue', hp: 900, walk: 2.6, boss: true, armor: true, dmgMul: 0.95, cool: 0.45 },
  zombie: { name: 'Drained Sith', body: 'k2/n_forcezombie', anim: 'anim_male', weapon: 'w_vbroshort_001', hp: 130, walk: 1.9, armor: true, dmgMul: 0.75, cool: 0.9 },
  nihilus: { name: 'DARTH NIHILUS', body: 'k2/n_darthnihilus', anim: 'anim_male', ...SABER, hp: 1300, walk: 2.5, boss: true, armor: true, dmgMul: 1.05, cool: 0.4 },
  // Malachor V: storm beasts (c_malbeast, the big one c_malbeastl), Hanharr again, Darth Traya
  stormBeast: { name: 'Storm Beast', body: 'k2/c_malbeast', anim: 'k2/anim_malbeast', hp: 210, walk: 2.8, armor: true, dmgMul: 0.8, cool: 0.75, reach: 2.6, chest: 1.1, radius: 1.0, attacks: claws(12) },
  stormBeastL: { name: 'GREATER STORM BEAST', body: 'k2/c_malbeastl', anim: 'k2/anim_malbeastl', hp: 1250, walk: 2.6, boss: true, armor: true, dmgMul: 1, cool: 0.65,
    reach: 3.8, chest: 1.9, radius: 1.8, attacks: claws(16) },
  traya: { name: 'DARTH TRAYA', body: 'k2/p_kreiaevilbb', anim: 'anim_female', ...SABER, hp: 1500, walk: 2.5, boss: true, armor: true, dmgMul: 1.05, cool: 0.38 },
  trayaLast: { name: 'DARTH TRAYA', body: 'k2/p_kreiaevilbb', anim: 'anim_female', weapon: 'w_dblsbr_001', saber: 'purple', hp: 900, walk: 2.7, boss: true, armor: true, dmgMul: 1.1, cool: 0.3 },

  // teammates
  visasAlly: { name: 'Visas Marr', body: 'k2/p_visasbb', head: 'k2/p_visash', anim: 'anim_female', ...SABER, ally: true, walk: 2.7, allyDmg: 14, cool: 0.45 },
  discipleAlly: { name: 'Disciple', body: 'k2/p_disciplebb', head: 'k2/p_discipleh', anim: 'anim_male', weapon: 'w_blstrpstl_001', ally: true, walk: 2.5, allyDmg: 10, cool: 0.45,
    ranged: { range: 14, attacks: PISTOL } },
  vrookAlly: { name: 'Master Vrook', body: 'k2/pmbnm', head: 'k2/n_vrookh', tex: 'k2/pfbn06', anim: 'anim_male', weapon: 'w_lghtsbr_001', saber: 'green', ally: true, walk: 2.5, allyDmg: 16, cool: 0.45 },
  militiaAlly: { name: 'Khoonda Militia', body: 'k2/pmbem', head: 'k2/comm_a_m', tex: 'k2/pmbe10', anim: 'anim_male', weapon: 'w_blstrrfl_001', ally: true, walk: 2.4, allyDmg: 7, cool: 0.7,
    ranged: { range: 15, attacks: RIFLE } },
  royalAlly: { name: 'Royal Soldier', body: 'k2/n_ondsoldm1', head: 'k2/pmha07', anim: 'anim_male', weapon: 'w_blstrrfl_001', ally: true, walk: 2.4, allyDmg: 7, cool: 0.7,
    ranged: { range: 15, attacks: RIFLE } },
  tsfAlly: { name: 'TSF Officer', body: 'k2/n_repsold', head: 'k2/n_tsfoffh', tex: 'k2/n_tsfoff01', anim: 'anim_male', weapon: 'w_blstrrfl_001', ally: true, walk: 2.4, allyDmg: 7, cool: 0.7,
    ranged: { range: 15, attacks: RIFLE } },
  repTroopAlly: { name: 'Republic Soldier', body: 'k2/n_repsold', head: 'k2/rep_soldier', tex: 'k2/n_repsold01', anim: 'anim_male', weapon: 'w_blstrrfl_001', ally: true, walk: 2.4, allyDmg: 7, cool: 0.7,
    ranged: { range: 15, attacks: RIFLE } },
};
F.kinrathG = { ...F.kinrathK, name: 'Venomous Kinrath', tex: 'k2/c_kinrath04', hp: 120, dmgMul: 0.7 };
F.laigrekD = { ...F.laigrek, name: 'Deadly Laigrek', tex: 'k2/c_laigrek_d', hp: 190, armor: true, dmgMul: 0.8 };
F.shyrackW = { ...F.shyrackK, name: 'Shyrack Wyrm', scale: 1.25, hp: 130, dmgMul: 0.7 };
F.sionTrayus = { ...F.sionBoss, hp: 900, cool: 0.4 };
F.sionAtton = { ...F.sionBoss, hp: 700, dmgMul: 0.8, cool: 0.55 };
F.hanharrMal = { ...FIGHTERS.hanharr, hp: 780, cool: 0.42 };
Object.assign(FIGHTERS, F);

export const K2C_KINDS = {
  ...Object.fromEntries(Object.entries(F).filter(([, f]) => !f.ally && !f.boss).map(([k]) => [k, { melee: k }])),
  salvager: gun('n_commm', 'comm_a_m', 'n_commm07', 'w_blstrpstl_001', 80),
  salvagerOld: gun('n_commm', 'old_a_m', 'n_commm07', 'w_blstrpstl_001', 90),
  swoopGoon: gun('n_swoopgang', null, 'n_swoopgang03', 'w_blstrrfl_001', 110),
  caveMerc: gun('pmbfm', 'comm_b_m', 'pmbf08', 'w_blstrrfl_001', 105),
  caveAqualish: gun('n_walrusman', null, 'n_walrusman02', 'w_blstrrfl_001', 105),
  // the Sith army: troopers in other colours, commandos, officers
  sithGren: gun('n_sithsoldier', null, 'n_sithsoldier02', 'w_blstrrfl_001', 115),
  sithElite: gun('n_sithsoldier', null, 'n_sithsoldier03', 'w_rptnblstr_001', 150),
  sithCommando: gun('n_sithcommando', null, 'n_sithcom03', 'w_blstrrfl_001', 140),
  sithCommandoM: gun('n_sithcommando', null, 'n_sithcom02', 'w_blstrrfl_001', 150),
  sithOfficer: gun('n_sithcomm', 'n_sithoffmh', null, 'w_hvyblstr_001', 150),
  sithOfficerF: gun('n_sithcomf', 'n_sithofffh', null, 'w_hvyblstr_001', 140),
};

// ---------------------------------------------------------------- areas
const PLAINS = { bg: 0xb08a6a, fog: [70, 340] }, DUST = { bg: 0x5a4636, fog: [45, 230] }, WARSKY = { bg: 0x57423a, fog: [60, 300] }, STORM = { bg: 0x1c2620, fog: [40, 230] };
export const K2C_MAPS = {
  'k2/601dan': { name: 'KOTOR 2: Khoonda Plains', ...PLAINS },
  'k2/602dan': { name: 'KOTOR 2: Khoonda', ...DARK },
  'k2/604dan': { name: 'KOTOR 2: Crystal Cave', ...DARK },
  'k2/605dan': { name: 'KOTOR 2: Dantooine Enclave Courtyard', ...PLAINS },
  'k2/610dan': { name: 'KOTOR 2: Enclave Sublevel', ...DARK },
  'k2/650dan': { name: 'KOTOR 2: Rebuilt Jedi Enclave', bg: 0x8a7a68, fog: [60, 260] },
  'k2/701kor': { name: 'KOTOR 2: Valley of the Dark Lords', ...DUST },
  'k2/702kor': { name: 'KOTOR 2: Korriban Sith Academy', ...DARK },
  'k2/710kor': { name: 'KOTOR 2: Shyrack Cave', ...DARK },
  'k2/711kor': { name: 'KOTOR 2: Secret Tomb', ...DARK },
  'k2/410dxn': { name: 'KOTOR 2: Dxun Tomb Exterior', bg: 0x35443c, fog: [35, 190] },
  'k2/411dxn': { name: 'KOTOR 2: Tomb of Freedon Nadd', ...DARK },
  'k2/511ond': { name: 'KOTOR 2: Iziz at War', ...WARSKY },
  'k2/504ond': { name: 'KOTOR 2: Iziz Sky Ramp', ...WARSKY },
  'k2/506ond': { name: 'KOTOR 2: Royal Palace', ...DARK },
  'k2/220tel': { name: 'KOTOR 2: Citadel Station at War, Docks', ...STATION },
  'k2/221tel': { name: 'KOTOR 2: Citadel Station at War, Residential', ...STATION },
  'k2/222tel': { name: 'KOTOR 2: Citadel Station at War, Entertainment', ...STATION },
  'k2/851nih': { name: 'KOTOR 2: Ravager', ...DARK },
  'k2/852nih': { name: 'KOTOR 2: Ravager Bridge', ...DARK },
  'k2/901mal': { name: 'KOTOR 2: Malachor V Surface', ...STORM },
  'k2/902mal': { name: 'KOTOR 2: Malachor V Depths', ...STORM },
  'k2/903mal': { name: 'KOTOR 2: Trayus Academy', ...DARK },
  'k2/904mal': { name: 'KOTOR 2: Trayus Core', ...DARK },
  'k2/906mal': { name: 'KOTOR 2: Trayus Proving Grounds', ...DARK },
};

const VM = 'Visas Marr', DI = 'Disciple', VR = 'Master Vrook', KV = 'Master Kavar', TA = 'Administrator Adare', ZH = 'Zherron', AZ = 'Azkul', MD = 'Mandalore', SI = 'Darth Sion',
  TR = 'Darth Traya', BO = 'Captain Bostuco', GN = 'Lieutenant Grenn', CO = 'Admiral Onasi', XA = 'Xarga', TB = 'Colonel Tobin', HH = 'Hanharr';
export const K2C_SPEAKERS = {
  visasmarr: VM, disciple: DI, vrook: VR, npc_vrook: VR, zezkaiell: 'Zez-Kai Ell', npc_terena: TA, npc_zherron: ZH, npc_azkul: AZ, g_merc_az: 'Mercenary', g_merc: 'Mercenary', npc_dopak: 'Dopak',
  g_salvager_tae: 'Salvager', darthsion: SI, darthtraya: TR, kreia_voice: KF, bostuco: BO, kadron: 'Captain Kadron', va_officer: 'Onderon Officer', sith_captain: 'Sith Captain',
  troop_beast_1: 'Sith Beastmaster', troop_beast_2: 'Sith Soldier', navigator: 'Navigator', weaponsofficer: 'Weapons Officer', carth: CO, '221_grenn': GN, dan_lead: ZH, hanharr2: HH,
};

const VISAS = (pos, face) => person('visasmarr', 'p_visasbb', pos, face, { head: 'k2/p_visash', female: true });
const VROOK = (tag, pos, face) => person(tag, 'pmbnm', pos, face, { head: 'k2/n_vrookh', tex: 'k2/pfbn06' });
const TRAYA = (tag, pos, face) => person(tag, 'p_kreiaevilbb', pos, face, { female: true }); // Traya's robes: the tomb's vision, Trayus
const KREIA1 = (tag, pos, face) => ({ ...KREIA(pos, face), resref: tag, tag }); // resref too: life.js finds a cast member by resref or tag, and 'kreia' found the first one // Kreia as she still looks at the Council and with Atris (one hand, her robe)
const SION = (pos, face) => person('darthsion', 'n_darthsion', pos, face);
const BOSTUCO = (pos, face) => person('bostuco', 'n_ondoffm1', pos, face, { head: 'k2/old_w_m' });
// parts played as a teammate (see campaign_k2b.js)
const PLAY_MAND = { hero: MD, tag: 'mand', outfit: 'k2/p_mandalorebb', head: null, saber: false, force: false, styles: ['djemso', 'ataru'] };
const PLAY_VISAS = { hero: VM, tag: 'visasmarr', outfit: 'k2/p_visasbb', head: 'k2/p_visash', saber: true, force: true, styles: ['makashi', 'niman'] };

export const K2C_CAMPAIGNS = {
  // a Sith seer aboard the Ebon Hawk, then Dantooine: Khoonda (601, 602) and the crystal cave (604)
  danKhoonda: {
    ...K2S, name: 'Dantooine: Khoonda', blurb: 'A seer from the dark, a scarred world, and a Jedi Master who let himself be caught',
    music: 'k2/mus_bat_600.mp3', par: 720,
    parts: [
      {
        map: 'k2/003ebo', space: true, hideRooms: ['k2/003eboq'], title: 'Ebon Hawk: The Seer', at: [58, 43], face: [-1, 0], allies: [], music: 'k2/mus_bat_900.mp3',
        cast: [VISAS([46, 45], [1, 0]), ATTON([50, 41], [-0.6, 0.6])],
        steps: [
          { type: 'scene', obj: 'Someone is in the main hold', trigger: [54.5, 43.2, 3.5], actions: [['spawn', 'visasmarr'], ['face', 'visasmarr', 'player'], ['arm', 'visasmarr', 'w_lghtsbr_001', 'red'], ['wait', 1.2]] },
          { type: 'boss', obj: 'Beat the intruder', boss: 'visasFoe', fromNpc: 'visasmarr', at: [46, 45] },
          { type: 'scene', obj: 'Decide her fate', exit: true,
            actions: [['clearDead'], ['spawn', 'visasmarr'], ['face', 'visasmarr', 'player'], ['say', [{ d: 'k2/visasmarr', who: VM, e: [182, 185, 186, 214, 188] }]], ['wait', 0.5],
              ['spawn', 'atton'], ['face', 'atton', 'player'], ['say', [{ d: 'k2/visasmarr', who: AT, e: [191, 192, 211, 213] }]]] },
        ],
      },
      {
        map: 'k2/602dan', title: 'Dantooine: Khoonda', at: [-36.2, 4.4], face: [1, 0], allies: ['mandaloreAlly', 'visasAlly'], people: true,
        steps: [
          { type: 'scene', obj: 'Report to the administrator', trigger: [2.6, -3, 3.5],
            actions: [['face', 'npc_terena', 'player'], ['say', [{ d: 'k2/602dan.terena', who: TA, e: [52, 54, 55, 56, 57, 58, 59, 60] }]], ['say', [{ d: 'k2/602dan.terena', who: TA, e: [48, 49, 50] }]]] },
          { type: 'exit', obj: 'Look for her missing friend', at: [-35.5, 4.4], r: 3 },
        ],
      },
      {
        map: 'k2/601dan', title: 'Dantooine: Khoonda Plains', at: [439.8, 101], face: [1, 0], allies: ['mandaloreAlly', 'visasAlly'], people: ['npc_saedhe'],
        steps: [
          { type: 'clear', obj: 'Cross the plains to the east', trigger: [462, 100, 9], spawn: [['kinrathK', 482.4, 118.2], ['kinrathK', 472.5, 116.6], ['kinrathK', 471, 94]] },
          { type: 'clear', obj: 'Clear the kinrath off the trail', trigger: [506, 98, 10], spawn: [['kinrathG', 502.2, 87.9], ['kinrathK', 524, 106], ['kinrathK', 520, 101]] },
          { type: 'clear', obj: 'Clear the cave mouth', trigger: [538, 74, 9], spawn: [['kinrathK', 544, 58.4], ['kinrathK', 547.4, 63.8], ['kinrathG', 543, 64]] },
          { type: 'exit', obj: 'Enter the crystal cave', at: [561.5, 46.8], r: 3 },
        ],
      },
      {
        map: 'k2/604dan', title: 'Dantooine: Crystal Cave', at: [-74.8, 58.2], face: [1, -0.2], allies: ['mandaloreAlly', 'visasAlly'],
        cast: [person('merc_cpt', 'pfbfm', [-5.9, 49.7], [-1, 0], { head: 'k2/old_w_f', tex: 'k2/pfbf08', female: true }), VROOK('vrook', [5.2, 47.6], [-1, 0])],
        steps: [
          { type: 'clear', obj: 'Fight into the cave', trigger: [-47, 49.4, 7], spawn: [['kinrathG', -23.2, 44.8], ['kinrathG', -23.6, 49.6], ['kinrathG', -27.1, 50.2], ['kinrathG', -30, 53.9]] },
          { type: 'scene', obj: 'Find the mercenaries’ camp', trigger: [-12, 50, 4],
            actions: [['spawn', 'merc_cpt'], ['spawn', 'vrook'], ['face', 'merc_cpt', 'player'], ['say', [{ d: 'k2/merc_cpt', who: 'Mercenary Captain', e: [2, 3, 18, 19, 23] }]]] },
          { type: 'boss', obj: 'Beat the mercenaries holding him', boss: 'caveMercCapt', fromNpc: 'merc_cpt', at: [-5.9, 49.7],
            spawn: [['trandoshan', -3.3, 50.9], ['caveMerc', -3.8, 53.7], ['trandoshanB', -6.3, 55.5], ['caveAqualish', 1, 48.8]] },
          { type: 'scene', obj: 'Speak to Master Vrook', trigger: [1.5, 47.6, 3.5],
            actions: [['face', 'vrook', 'player'], ['say', [{ d: 'k2/604dan.vrook', own: VR, e: [0, 1, 24, 9, 10, 18, 14, 19, 20] }]], ['walk', 'vrook', -14, 50, 2.4, false]] },
          { type: 'clear', obj: 'Go deeper for a lightsaber crystal', trigger: [11, 22.2, 7], spawn: [['kinrathG', 5.7, 4.2], ['kinrathG', 16.2, 27.5], ['kinrathG', 11.8, 37.9]] },
          { type: 'clear', obj: 'Get past the red kinrath', trigger: [43, -20, 8], spawn: [['kinrathK', 44.8, -33.2], ['kinrathK', 47.9, -35.7], ['kinrathK', 41.3, 4]] },
          { type: 'boss', obj: 'Kill the kinrath matriarch', boss: 'kinrathMat', at: [82.1, -53.2], trigger: [70, -48, 7] },
          { type: 'interact', obj: 'Take a crystal from the cluster', at: [73, -51], r: 3, label: 'CRYSTAL CLUSTER' },
          { type: 'scene', obj: 'Leave the cave', exit: true, actions: [['wait', 0.6]] }, // straight out (user: no walk back)
        ],
      },
      // the mercenaries who wait outside the cave for whoever comes out (user). KOTOR 2 gives them no words
      {
        map: 'k2/601dan', title: 'Khoonda Plains: Ambush', at: [557.5, 49.5], face: [-0.8, 0.6], allies: ['mandaloreAlly', 'visasAlly'],
        steps: [
          { type: 'clear', obj: 'Mercenaries were waiting outside: fight them off',
            spawn: [['merc', 544, 58.4], ['mercB', 547.4, 63.8], ['mercBladeM', 543, 64], ['mercScout', 545.5, 61], ['mercBladeM', 540.5, 69]] },
          { type: 'clear', obj: 'More of them, from the trail', spawn: [['mercHeavy', 538, 74], ['mercF', 541, 71.5], ['trandoshan', 536.5, 70.5]] },
          { type: 'scene', obj: 'Head back to Khoonda', exit: true, actions: [['wait', 1.5]] },
        ],
      },
    ],
  },

  // the courtyard (605: Mandalore's old clan, Tae Palae's salvagers) and the enclave's sublevel (610)
  danEnclave: {
    ...K2S, name: 'Dantooine: Enclave Ruins', blurb: 'Salvagers pick over the Jedi Enclave. Something in its sublevel picks over the salvagers',
    music: 'k2/mus_bat_600.mp3', par: 780,
    parts: [
      {
        // Mandalore goes to the mercenaries' camp to call a clan back: this one is his own fight
        map: 'k2/605dan', title: 'Dantooine: The Lost Clan', at: [289, 66], face: [0.3, 1], allies: [], play: PLAY_MAND, people: ['mand_lead', 'mand_merc', 'mand_merc2', 'npc_dopak', 'npc_nallek', 'g_merc'],
        steps: [
          { type: 'clear', obj: 'Find the mercenaries’ camp', trigger: [297, 84, 6], spawn: [['kinrathG', 288, 97], ['kinrathK', 285, 101], ['kinrathG', 290, 102]] },
          { type: 'scene', obj: 'Speak to the Mandalorians', trigger: [308, 109, 4],
            actions: [['face', 'mand_lead', 'player'], ['say', [{ d: 'k2/605dan.mandlead', own: 'Clan Leader', e: [5, 6, 7, 8, 9, 10, 13] }]]] },
          { type: 'boss', obj: 'Show them who Mandalore is', boss: 'mandLead', fromNpc: 'mand_lead', at: [311.3, 110.7] },
          { type: 'scene', obj: 'The clan follows you again', exit: true, actions: [['wait', 2.4]] },
        ],
      },
      {
        map: 'k2/605dan', title: 'Dantooine: Enclave Courtyard', at: [172, 73.3], face: [0, 1], allies: ['mandaloreAlly', 'visasAlly'],
        people: ['npc_daraala', 'npc_ralon', 'npc_taepalae', 'g_salvager_tae'],
        cast: [person('tae_b', 'n_commm', [114, 182], [0.4, -1], { head: 'k2/comm_a_m', tex: 'k2/n_commm07' }), person('tae_c', 'n_commm', [115, 180], [0.4, -1], { head: 'k2/comm_a_m', tex: 'k2/n_commm07' })],
        steps: [
          { type: 'clear', obj: 'Drive the kath hounds out of the courtyard', trigger: [131, 108, 7],
            spawn: [['kathHound', 123.5, 91.6], ['kathHound', 121.4, 93.8], ['kathHound', 118.8, 95.4], ['kathHoundB', 116.4, 87.2], ['kathHoundB', 120.7, 85.3]] },
          { type: 'scene', obj: 'Speak to the salvagers by the sublevel', trigger: [120.2, 175, 5],
            actions: [['spawn', 'tae_b'], ['spawn', 'tae_c'], ['say', [{ d: 'k2/taepalae', own: 'Tae Palae', e: [5, 6] }]], ['face', 'npc_taepalae', 'player'], ['say', [{ d: 'k2/taepalae', own: 'Tae Palae', e: [9, 10, 12, 13] }]]] },
          { type: 'boss', obj: 'Beat Tae Palae’s gang', boss: 'taePalae', fromNpc: 'npc_taepalae', at: [119, 178],
            from: [['salvagerOld', 'g_salvager_tae'], ['salvager', 'tae_b'], ['salvager', 'tae_c']] },
          { type: 'exit', obj: 'Go down into the sublevel', at: [106.8, 181.2], r: 3 },
        ],
      },
      {
        map: 'k2/610dan', title: 'Enclave Sublevel', at: [-0.1, 25.7], face: [0, -1], allies: ['mandaloreAlly', 'visasAlly'], people: ['npc_jorran', 'disciple'], music: 'k2/mus_bat_800.mp3',
        steps: [
          { type: 'clear', obj: 'Search the sublevel', trigger: [6.6, -13.4, 7], spawn: [['laigrek', 26.7, -15.1], ['laigrek', 25, -12.5]] },
          { type: 'clear', obj: 'Follow the cries for help', trigger: [47, -14, 5], spawn: [['laigrek', 56.4, -12], ['laigrek', 60.3, -12.4]] },
          { type: 'scene', obj: 'Find the trapped salvager', trigger: [58.5, -11.5, 3.5], actions: [['face', 'npc_jorran', 'player'], ['say', [{ d: 'k2/610dan.jorran', who: 'Jorran', e: [1, 2] }]]] },
          { type: 'clear', obj: 'Fight through the east wing', trigger: [69.8, -27, 6], spawn: [['laigrek', 72.5, -34.5], ['laigrek', 75.8, -39.2], ['laigrekD', 70, -38]] },
          { type: 'clear', obj: 'Push on to the archives', trigger: [65.8, -84.6, 8], spawn: [['laigrek', 72, -98.9], ['laigrek', 61.6, -103], ['laigrekD', 66, -101]] },
          { type: 'clear', obj: 'Break through the nest', trigger: [60, -124, 7], spawn: [['laigrek', 57.9, -138.3], ['laigrek', 61.1, -134], ['laigrek', 52, -140], ['laigrekD', 59, -135]] },
          { type: 'clear', obj: 'Clear the laigreks off the sealed door', trigger: [11, -152, 7], spawn: [['laigrekD', -2, -153], ['laigrekD', 1, -151.5], ['laigrekD', -4, -151], ['laigrekD', 3, -153]] },
          { type: 'scene', obj: 'See who is behind the door', trigger: [0.2, -159, 3.5],
            actions: [['face', 'disciple', 'player'], ['say', [{ d: 'k2/610dan.disc_enc', who: DI, e: [4, 5, 6, 7, 8, 9, 26, 27] }]]] },
          { type: 'scene', obj: 'Leave together', exit: true, actions: [['wait', 2.4]] },
        ],
      },
      {
        map: 'k2/610dan', title: 'Enclave Sublevel: Ambush', at: [0.1, -4], face: [0, 1], allies: ['discipleAlly', 'visasAlly'], music: 'k2/mus_bat_800.mp3',
        cast: [person('gerevick_c', 'n_smuggler', [0.3, 14.4], [0, -1], { head: 'k2/pmhb03', tex: 'k2/n_smuggler0401' })],
        steps: [
          { type: 'scene', obj: 'Get back to the surface', trigger: [-8.2, 8.2, 4],
            actions: [['spawn', 'gerevick_c'], ['face', 'gerevick_c', 'player'], ['say', [{ d: 'k2/610dan.gerevick', who: 'Gerevick', e: [0, 1, 4, 3] }]]] },
          { type: 'boss', obj: 'Beat the bounty hunters', boss: 'gerevick', fromNpc: 'gerevick_c', at: [0.3, 14.4],
            spawn: [['swoopGoon', 1.4, 15.3], ['swoopGoon', -1.1, 17], ['swoopGoon', -1.1, 15], ['swoopGoon', 0.4, 16.7]] },
          { type: 'exit', obj: 'Climb out of the ruins', at: [0, 26], r: 3 },
        ],
      },
    ],
  },

  // the mercenaries attack Khoonda: the perimeter (601), then Azkul in the administrator's hall (602)
  danBattle: {
    ...K2S, name: 'Dantooine: Battle of Khoonda', blurb: 'Four mercenaries for every settler, and a former Sith trooper leading them',
    music: 'k2/mus_bat_600.mp3', par: 600,
    parts: [
      {
        map: 'k2/601dan', title: 'Khoonda: The Perimeter', at: [325, 103], face: [0, 1], allies: ['mandaloreAlly', 'discipleAlly'],
        cast: [person('npc_zherron', 'pmbem', [322.1, 105], [0.6, -0.4], { head: 'k2/n_zherronh', tex: 'k2/pmbe10' }),
          person('npc_azkul', 'pmbhm', [562.3, 56.8], [-1, 0.2], { head: 'k2/n_azkulh', tex: 'k2/pmbh02' }), person('g_merc_az', 'pmbgm', [559.5, 57.6], [1, 0], { head: 'k2/comm_a_m', tex: 'k2/pmbg01' })],
        steps: [
          { type: 'scene', obj: 'Speak to Zherron',
            actions: [['spawn', 'npc_zherron'], ['face', 'npc_zherron', 'player'], ['say', [{ d: 'k2/601dan.zherron', own: ZH, e: [48, 51, 52, 18, 19] }]],
              ['spawn', 'npc_azkul'], ['spawn', 'g_merc_az'], ['say', [{ d: 'k2/601dan.azkul', own: AZ, shots: true, e: [4, 5, 6, 7] }]], ['remove', 'npc_azkul'], ['remove', 'g_merc_az'], ['remove', 'npc_zherron']] },
          { type: 'clear', obj: 'Hold the perimeter', join: [['militiaAlly', 318.9, 101.3], ['militiaAlly', 317.4, 99.8], ['militiaAlly', 319, 97.2]],
            spawn: [['merc', 304, 110], ['mercB', 303, 106], ['mercF', 305, 102], ['mercBladeM', 307, 107]] },
          { type: 'clear', obj: 'Stop the flank attack', spawn: [['mercBladeM', 316, 124], ['mercBladeM', 320, 126], ['mercScout', 312, 127], ['trandoshan', 322, 129]] },
          { type: 'boss', obj: 'Break the last wave', boss: 'mercCaptain', at: [304, 116], spawn: [['warbot', 303, 112], ['warbot', 308, 119], ['mercHeavy', 301, 118]] },
          { type: 'scene', obj: 'The mercenaries are through: fall back inside', exit: true,
            actions: [['spawn', 'npc_zherron'], ['face', 'npc_zherron', 'player'], ['say', [{ d: 'k2/601dan.zherron', own: ZH, e: [57] }]]] },
        ],
      },
      {
        map: 'k2/602dan', title: 'Khoonda: The Last Line', at: [-10.4, -14], face: [0, 1], allies: ['mandaloreAlly', 'discipleAlly'], people: ['npc_terena', 'terena_guard'],
        cast: [person('npc_azkul', 'pmbhm', [-10.5, 5.8], [0, -1], { head: 'k2/n_azkulh', tex: 'k2/pmbh02' }), VROOK('npc_vrook', [-19, -3.3], [1, 0.2])],
        steps: [
          { type: 'clear', obj: 'Keep them away from the administrator', trigger: [-10.4, -8, 5], join: [['militiaAlly', -11.6, -15], ['militiaAlly', -8.6, -15]],
            spawn: [['merc', -12.5, 1.9], ['mercB', -9.3, 1.3], ['mercBladeM', -8.5, -1], ['mercBladeM', -12.1, -1]] },
          { type: 'scene', obj: 'Face their leader',
            actions: [['spawn', 'npc_azkul'], ['face', 'npc_azkul', 'player'], ['say', [{ d: 'k2/602dan.azkul', own: AZ, e: [14, 15, 28, 29, 30] }]],
              ['spawn', 'npc_vrook'], ['arm', 'npc_vrook', 'w_lghtsbr_001', 'green'], ['say', [{ d: 'k2/602dan.azkul', own: AZ, e: [31, 32] }]], ['remove', 'npc_vrook']] },
          { type: 'boss', obj: 'Beat Azkul', boss: 'azkul', fromNpc: 'npc_azkul', at: [-10.5, 5.8], join: [['vrookAlly', -19, -3.3]],
            spawn: [['mercF', -12.4, 7.2], ['mercB', -9, 7.8], ['merc', -10.8, 8.4]] },
          { type: 'scene', obj: 'Tell the administrator', trigger: [2.6, -3, 3.5],
            actions: [['face', 'npc_terena', 'player'], ['say', [{ d: 'k2/602dan.terena', who: TA, e: [99, 100, 104, 105] }]]] },
          { type: 'scene', obj: 'Speak to Master Vrook', exit: true,
            actions: [['leave', 'vrookAlly'], ['spawn', 'npc_vrook'], ['face', 'npc_vrook', 'player'], ['say', [{ d: 'k2/602dan.vrook', own: VR, e: [13, 14, 48, 49, 50, 51, 52, 53, 75, 76] }]]] },
        ],
      },
    ],
  },

  // Korriban: the valley (701) and the empty Sith academy (702), where Darth Sion is waiting
  korValley: {
    ...K2S, name: 'Korriban: Sith Academy', blurb: 'The graveyard of the Sith Lords, a Jedi Master’s trail, and a door left open on purpose',
    music: 'k2/mus_bat_700.mp3', par: 720,
    parts: [
      {
        // Kreia does not set foot on Korriban: her lines come through the Force (701kor's "Invisible Kreia", kreia_kr)
        map: 'k2/701kor', title: 'Korriban: Valley of the Dark Lords', at: [72.6, 226], face: [0, -1], allies: ['visasAlly', 'mandaloreAlly'],
        steps: [
          { type: 'scene', obj: 'Walk down into the valley', trigger: [73.8, 208, 5], actions: [['say', [{ d: 'k2/kreia_kr', who: KF, e: [6, 7] }]]] },
          { type: 'interact', obj: 'Search the dead anyway', at: [73.8, 176.4], r: 3, label: 'BODIES' },
          { type: 'clear', obj: 'Survive the tombs’ guardians', say: [{ d: 'k2/kreia_kr', who: KF, e: [0, 1] }],
            spawn: [['hssiss', 61.1, 179.3], ['hssiss', 70.9, 165.1], ['hssiss', 79.4, 168], ['hssiss', 88.1, 178]] },
          { type: 'scene', obj: 'Pass the old excavation', trigger: [84, 141, 7], actions: [['say', [{ d: 'k2/kreia_kr', who: KF, e: [8, 9, 10] }]]] },
          { type: 'clear', obj: 'Go on to the academy', trigger: [78, 100, 8], spawn: [['hssiss', 73.4, 116.7], ['hssiss', 80.5, 83]] },
          { type: 'clear', obj: 'Kill the beasts at the door', trigger: [46, 22, 7], spawn: [['tukataK', 36.4, 5.6], ['tukataK', 43, 6], ['tukataK', 38.2, 8], ['tukataK', 40.5, 5.3]] },
          { type: 'scene', obj: 'Look at the academy’s door', trigger: [38.7, 3.5, 4], exit: true, actions: [['say', [{ d: 'k2/kreia_ac', who: VM, e: [7] }, { d: 'k2/kreia_ac', who: KF, e: [0] }]]] },
        ],
      },
      {
        map: 'k2/702kor', title: 'Korriban: Sith Academy', at: [121.6, 156.3], face: [0, -1], allies: ['visasAlly', 'mandaloreAlly'], people: ['vash', 'caged_tukata'],
        cast: [SION([121.5, 73.3], [0, 1])],
        steps: [
          { type: 'clear', obj: 'Enter the academy', trigger: [121.5, 148.5, 5], spawn: [['tukataK', 128.7, 144.2], ['tukataK', 115.7, 144.1], ['tukataK', 121.4, 138.8]] },
          { type: 'clear', obj: 'Search the library', trigger: [99.2, 115.3, 5], spawn: [['sithAssassinD', 99.3, 127.2], ['sithAssassinD', 98.9, 106], ['sithAssassinD', 97.4, 129]] },
          { type: 'clear', obj: 'Search the students’ quarters', trigger: [149.3, 101, 5], spawn: [['sithAssassinD', 154.3, 108.7], ['sithAssassinD', 145.2, 96.4], ['sithAssassinD', 155.6, 104.5]] },
          { type: 'clear', obj: 'Find the cells', trigger: [183, 73, 5], spawn: [['sithAssassinD', 188, 64.6], ['sithAssassinD', 188.4, 79.5], ['sithAssassinD', 181.6, 72.9]] },
          { type: 'scene', obj: 'Find Master Vash', trigger: [185.5, 90, 3.5], actions: [['say', [{ d: 'k2/702kor.vash', who: VM, e: [4] }, { d: 'k2/702kor.vash', who: MD, e: [6] }]]] },
          { type: 'scene', obj: 'Get out of this place', trigger: [134, 73.3, 4], actions: [['spawn', 'darthsion'], ['face', 'darthsion', 'player'], ['arm', 'darthsion', 'w_lghtsbr_001', 'red'],
            ['say', [{ d: 'k2/702kor.sion', who: SI, e: [11, 12, 13, 14, 15, 16, 29, 30] }]]] },
          { type: 'boss', obj: 'Fight Darth Sion', boss: 'sionBoss', fromNpc: 'darthsion', at: [121.5, 73.3],
            spawn: [['sithAssassinD', 113.6, 75.5], ['sithAssassinD', 113.6, 70]], then: [{ d: 'k2/kreia_si', who: KF, e: [0, 1, 2] }] },
          // he rises and calls his assassins off (702kor sion e2-4: "Do not harm her. I command it."), here where he stands
          { type: 'scene', obj: 'He gets up again', actions: [['clearDead'], ['spawn', 'darthsion'], ['arm', 'darthsion', 'w_lghtsbr_001', 'red'], ['face', 'darthsion', 'player'], ['wait', 1.2],
            ['say', [{ d: 'k2/702kor.sion', who: SI, e: [2, 3, 4] }]]] },
          { type: 'exit', obj: 'Get to the exit', at: [121.5, 152], r: 4 },
        ],
      },
    ],
  },

  // the shyrack cave (710) and the tomb behind it (711): the Exile goes in alone, and meets her past
  korTomb: {
    ...K2S, name: 'Korriban: Secret Tomb', blurb: 'A tomb that shows you what you have done',
    music: 'k2/mus_bat_700.mp3', par: 720,
    parts: [
      {
        map: 'k2/710kor', title: 'Korriban: Shyrack Cave', at: [10.6, 150.8], face: [1, 0], allies: ['visasAlly', 'mandaloreAlly'],
        steps: [
          { type: 'clear', obj: 'Find a way through the cave', trigger: [41.8, 165.4, 7], spawn: [['shyrackK', 57, 164.3], ['shyrackK', 55.3, 167.6], ['tukataK', 59.5, 170.5], ['shyrackK', 64.1, 169.7]] },
          { type: 'clear', obj: 'Cross the first cavern', trigger: [60, 155, 6], spawn: [['shyrackK', 70.6, 147.1], ['shyrackK', 76, 143], ['shyrackK', 80, 146]] },
          { type: 'clear', obj: 'Cross the second cavern', trigger: [105, 136, 8], spawn: [['shyrackK', 113.5, 133.7], ['shyrackK', 123.7, 131.6], ['shyrackK', 116.7, 141.8], ['shyrackW', 119.1, 136.9]] },
          { type: 'clear', obj: 'Go deeper', trigger: [141.8, 133.8, 7], spawn: [['shyrackW', 149.9, 134.3], ['shyrackW', 160.2, 134], ['tukataK', 154, 138.9]] },
          { type: 'clear', obj: 'Fight on', trigger: [176, 138, 7], spawn: [['shyrackW', 183.4, 141.8], ['shyrackW', 190.5, 137.7], ['tukataK', 188.1, 143.2], ['tukataK', 190.8, 146]] },
          { type: 'clear', obj: 'You are being followed', trigger: [210, 136.3, 5], spawn: [['sithAssassinD', 202.1, 137.1], ['sithAssassinD', 203, 135.5], ['sithAssassinD', 222.6, 135.6], ['sithAssassinD', 225.7, 136]] },
          { type: 'clear', obj: 'Kill the guardians of the tomb', trigger: [230, 166, 7], spawn: [['hssiss', 232.9, 179.1], ['hssiss', 235.7, 177.2]] },
          // sec_tomb is the invisible Kreia's (kreia_invis.utp, "for telepathic conversation")
          { type: 'scene', obj: 'Listen to Kreia’s voice at the door', trigger: [234.5, 180, 4],
            actions: [['say', [{ d: 'k2/sec_tomb', who: KF, e: [7, 8] }]]] },
          { type: 'exit', obj: 'Enter the tomb, alone', at: [240.6, 186.6], r: 3 },
        ],
      },
      {
        map: 'k2/711kor', title: 'Korriban: Secret Tomb', at: [-137, -64.6], face: [1, 0], allies: [],
        people: ['npc_v_malak', 'g_jedi1', 'g_jedi2', 'g_jedi3', 'g_jedi4', 'g_jedi5'],
        cast: [TRAYA('kreiaevil', [112.5, 22.8], [0, -1]), ATTON([110.6, 19.6], [0.6, 1]), BAODUR([115.7, 21], [-1, 0.3]), person('t3m4', 'p_t3m4', [113.6, 18.4], [0, 1]),
          person('revan_fake', 'n_darthrevan', [176.4, 22.3], [-1, 0])],
        steps: [
          { type: 'scene', obj: 'Walk into the tomb', trigger: [-117.5, -64.6, 4],
            actions: [['face', 'npc_v_malak', 'player'], ['say', [{ d: 'k2/711kor.malak', who: 'Malak', e: [1, 2, 3, 7, 8, 10, 11, 22, 25, 26] }]]] },
          { type: 'boss', obj: 'Refuse him', boss: 'malakV', fromNpc: 'npc_v_malak', at: [-110.2, -63.8], from: [['jediV', 'g_jedi1'], ['jediV', 'g_jedi5']] },
          { type: 'clear', obj: 'Go on', trigger: [-66, -64.6, 6], spawn: [['shyrackW', -55, -64], ['shyrackK', -52, -61], ['shyrackK', -52, -67]] },
          { type: 'clear', obj: 'Fight through the nest', trigger: [-38, -62, 6], spawn: [['shyrackK', -30, -55], ['shyrackK', -33, -48], ['shyrackW', -36, -42], ['shyrackK', -30.5, -46]] },
          { type: 'clear', obj: 'Order the charge, again', trigger: [49.5, -36, 5], join: [['repTroopAlly', 49.3, -33], ['repTroopAlly', 48.2, -35.5], ['repTroopAlly', 50.6, -38]],
            spawn: [['mandoNar', 67.7, -33], ['mandoNarGun', 71.7, -32.8], ['mandoNar', 67.2, -29.7], ['mandoNarGun', 71.7, -29.6], ['mandoNar', 69.8, -31]] },
          { type: 'clear', obj: 'Leave the battlefield', leave: ['repTroopAlly'], trigger: [60, -14, 5], spawn: [['mandoNar', 60.5, -4], ['mandoNar', 62, 1], ['shyrackW', 60.2, 3.2]] },
          { type: 'clear', obj: 'Find what waits further in', trigger: [112.5, -42, 6], spawn: [['shyrackW', 113.5, -52.8], ['shyrackW', 118, -50], ['hssiss', 116, -24]] },
          { type: 'scene', obj: 'See who is arguing', trigger: [112.5, 11.5, 4],
            actions: [['spawn', 'kreiaevil'], ['spawn', 'atton'], ['spawn', 'baodur'], ['spawn', 't3m4'], ['face', 'kreiaevil', 'player'],
              ['say', [{ d: 'k2/kreia_vs', own: KR, e: [1, 2, 3, 5, 6, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20] }]], ['remove', 't3m4']] },
          { type: 'boss', obj: 'Take no side', boss: 'kreiaV', fromNpc: 'kreiaevil', at: [112.5, 22.8], from: [['attonV', 'atton'], ['baodurV', 'baodur']] },
          { type: 'scene', obj: 'Enter the burial chamber', trigger: [170.5, 22.2, 4], actions: [['spawn', 'revan_fake'], ['face', 'revan_fake', 'player'], ['arm', 'revan_fake', 'w_lghtsbr_001', 'red'], ['wait', 1.5]] },
          { type: 'boss', obj: 'Face the one you followed', boss: 'revanV', fromNpc: 'revan_fake', at: [176.4, 22.3] },
          { type: 'scene', obj: 'Leave the past here', exit: true, actions: [['wait', 1], ['say', [{ d: 'k2/kreia_tm', who: KF, e: [0, 2, 4, 5, 6] }]]] },
        ],
      },
    ],
  },

  // Dxun again (410, 411): the Sith wake something in Freedon Nadd's tomb while the Exile is in Iziz. Played by the
  // teammates (user: parts played as a teammate): Mandalore leads the attack outside, Visas goes in to the ritual. In
  // KOTOR the Exile enters the tomb herself, before the civil war; the crew's fight there is the Sith attack on the camp
  dxunTomb: {
    // alone: its own entry in the story menu, just before the Siege of the Palace, not inside Dxun (user)
    ...K2S, alone: true, name: 'Dxun: Tomb of Freedon Nadd', blurb: 'The Sith are waking an old tomb. The Exile is needed in Iziz: her crew goes instead',
    music: 'k2/mus_bat_400.mp3', par: 780,
    parts: [
      {
        map: 'k2/410dxn', title: 'Dxun: The Sith Camp', at: [85.9, -10.2], face: [0.3, -1], allies: ['miraAlly', 'visasAlly'], play: PLAY_MAND, people: ['xarga'],
        steps: [
          { type: 'scene', obj: 'Hear Xarga’s report', actions: [['face', 'xarga', 'player'], ['say', [{ d: 'k2/410dxn.xarga', who: XA, e: [0, 2] }]]] },
          { type: 'clear', obj: 'Fight through the jungle', trigger: [97, -33, 8], spawn: [['boma', 103.1, -52.6], ['boma', 99.7, -42.9], ['boma', 101.3, -47.6]] },
          { type: 'interact', obj: 'Wreck the Sith sensor', at: [68.1, -70.7], r: 3, label: 'SENSOR RELAY', say: [{ d: 'k2/410dxn.xarga', who: XA, e: [9, 11] }] },
          { type: 'clear', obj: 'Silence the guns on the trail', trigger: [17, -70.6, 6], spawn: [['turretB', 6.4, -52.1], ['turretB', -10.3, -48.4], ['sithTrooper2', 5, -57], ['sithTrooper2', 8, -60]] },
          { type: 'clear', obj: 'Take the Sith camp', trigger: [15.8, -38.6, 6],
            spawn: [['sithOfficer', 27.6, -26.8], ['sithGren', 25.2, -25.2], ['sithGren', 30.3, -26.8], ['sithElite', 26.3, -23.3], ['turretB', 26.9, -32.4]] },
          { type: 'clear', obj: 'Storm the ramp', trigger: [-9, -14, 7],
            spawn: [['sithTrooper2', -25.4, 4.8], ['sithTrooper2', -14.4, 4.7], ['turretB', -12.9, 4.8], ['turretB', -26.6, 4.7], ['warbot', -23.1, -0.4], ['warbot', -18.2, -0.5]] },
          { type: 'clear', obj: 'Break the counterattack', trigger: [-20.3, 30, 6],
            spawn: [['sithTrooper2', -21.2, 45.2], ['sithTrooper2', -32.8, 48.8], ['sithGren', -7.3, 46.9], ['sithTrooper2', -32.9, 44.5]] },
          { type: 'clear', obj: 'Smash the war droids', trigger: [-20.3, 52, 6], spawn: [['warbot', -15.2, 64.2], ['warbot', -26.8, 64.5], ['warbot', -24.1, 61.4], ['warbot', -18.7, 61.7]] },
          { type: 'clear', obj: 'Take the gate of the tomb', trigger: [-20.2, 76, 5], spawn: [['sithOfficerF', -19.4, 90.2], ['dkJedi', -19, 101.2], ['dkJediDbl', -21.5, 101.2], ['sithElite', -21, 88.8]] },
          { type: 'exit', obj: 'Enter the tomb', at: [-20.2, 126], r: 3 },
        ],
      },
      {
        map: 'k2/411dxn', title: 'Dxun: Tomb of Freedon Nadd', at: [-0.2, 27], face: [0, 1], allies: ['miraAlly', 'mandaloreAlly'], play: PLAY_VISAS,
        people: ['ritual_leader'], cast: [person('sith_captain', 'n_sithcomm', [0, 234.3], [0, -1], { head: 'k2/n_sithoffmh' })],
        steps: [
          { type: 'clear', obj: 'Go in quietly', trigger: [0, 62, 6], spawn: [['sithTrooper2', 4, 74], ['sithTrooper2', -4, 74.5]] },
          { type: 'clear', obj: 'Cut through the guards', trigger: [0, 80, 4.5], spawn: [['sithTrooper2', 1.7, 92.6], ['sithTrooper2', -1.4, 92.9], ['sithOfficer', 0.3, 94]] },
          { type: 'clear', obj: 'Beat the Dark Jedi at the crossing', trigger: [0, 160, 6], spawn: [['dkJedi', -5.6, 176.3], ['dkJedi', -2, 178.8], ['dkJediF', 1, 175.9]] },
          { type: 'clear', obj: 'Take the antechamber', trigger: [0, 196, 6], spawn: [['dkAppren', -0.9, 207.6], ['dkAppren', 1, 207.6], ['sithElite', -2.3, 212.8], ['sithElite', 2.8, 212.7]] },
          { type: 'scene', obj: 'Listen at the sealed door', trigger: [0, 218, 4],
            actions: [['spawn', 'sith_captain'], ['say', [{ d: 'k2/411dxn.sithcapt', e: [1, 2, 3] }]], ['remove', 'sith_captain']] },
          { type: 'clear', obj: 'Break through to the ritual', trigger: [0, 228, 5],
            spawn: [['sithOfficer', 0, 244], ['sithElite', -2, 248], ['sithElite', 1.7, 248.2], ['sithTrooper2', -0.2, 252]] },
          { type: 'clear', obj: 'Kill the last guards', trigger: [0, 264, 6], spawn: [['dkJediDbl', 0, 278], ['dkJedi', -2.5, 280], ['dkJediF', 2.5, 280]] },
          { type: 'scene', obj: 'Break the ritual', trigger: [0.4, 291, 4],
            actions: [['face', 'ritual_leader', 'player'], ['say', [{ d: 'k2/ritlead', who: 'Ritual Leader', e: [2, 6, 7, 8, 14, 15, 16, 19] }]]] },
          { type: 'boss', obj: 'Beat the ritual leader', boss: 'ritualLead', fromNpc: 'ritual_leader', at: [0.3, 298.5], spawn: [['dkJedi', -2.6, 302.3], ['dkJedi', 3.6, 302.1], ['dkJediF', 0.4, 303.7]] },
          { type: 'scene', obj: 'The tomb is silent', exit: true, actions: [['wait', 2.4]] },
        ],
      },
    ],
  },

  // the same hours in Iziz: the city (511), the Sky Ramp (504), the palace (506), the throne room
  ondSiege: {
    // alone: its own entry in the story menu, in story order before the Last Council, not inside Onderon (user)
    ...K2S, alone: true, name: 'Onderon: Siege of the Palace', blurb: 'Vaklu has brought the Sith and their beasts into Iziz. The Queen has a few hundred soldiers, and you',
    music: 'k2/mus_bat_500.mp3', par: 900,
    parts: [
      {
        map: 'k2/511ond', title: 'Iziz: Streets at War', at: [49.9, -11.5], face: [-0.2, 1], allies: ['kreiaAlly', 'discipleAlly'],
        cast: [BOSTUCO([11.4, 41.8], [0.2, -1])],
        steps: [
          { type: 'clear', obj: 'Cross the square', trigger: [46, 4, 6], join: [['royalAlly', 51.1, 8], ['royalAlly', 47, 3]],
            spawn: [['vakluTroop', 40.5, 23], ['vakluTroop', 42.1, 23.5], ['vakluBlade', 42.9, 21.6]] },
          { type: 'clear', obj: 'Break Vaklu’s line', trigger: [38, 25, 6], spawn: [['vakluTroop', 30, 27.8], ['vakluTroop', 28, 30], ['vakluBlade', 31.6, 26], ['sithTrooper2', 26, 28]] },
          { type: 'clear', obj: 'Get to the Sky Ramp', trigger: [18, 28, 5], spawn: [['vakluBlade', 12.9, 40], ['vakluBlade', 10, 38], ['vakluTroop', 13.2, 43.8]] },
          { type: 'scene', obj: 'Speak to the Queen’s captain', trigger: [12.5, 37, 4],
            actions: [['spawn', 'bostuco'], ['face', 'bostuco', 'player'], ['say', [{ d: 'k2/cs_tal_3', e: [15, 16] }]]] },
          { type: 'exit', obj: 'Go up the Sky Ramp', at: [9.7, 46], r: 3 },
        ],
      },
      {
        map: 'k2/504ond', title: 'Iziz: Sky Ramp', at: [79.2, 16.4], face: [-1, -0.1], allies: ['kreiaAlly', 'discipleAlly'],
        cast: [BOSTUCO([75.5, 15.4], [1, 0.1])],
        steps: [
          { type: 'scene', obj: 'Plan the way up', actions: [['spawn', 'bostuco'], ['face', 'bostuco', 'player'], ['say', [{ d: 'k2/504ond.bostuco', own: BO, e: [0, 1, 2, 10, 11, 12] }]], ['remove', 'bostuco']] },
          { type: 'clear', obj: 'Beat Vaklu’s rear guard', trigger: [60, 14.4, 6], join: [['royalAlly', 72, 14], ['royalAlly', 72, 18]],
            spawn: [['vakluTroop', 49.5, 11.7], ['vakluTroop', 49.2, 13.3], ['vakluBlade', 50.7, 15.2], ['vakluBlade', 45.1, 13.7]] },
          { type: 'clear', obj: 'Take the first checkpoint', trigger: [26, 14.5, 6], spawn: [['vakluTroop', 8.5, 6.6], ['vakluTroop', 6.6, 7.6], ['vakluBlade', 2.6, 23.9], ['vakluBlade', 0.2, 24.4]] },
          { type: 'interact', obj: 'Turn off the first shield', at: [6, 17.8], r: 3, label: 'TURRET TOWER', drops: ['ffield_lower'] },
          { type: 'clear', obj: 'Fight up the ramp', trigger: [-19, 24.5, 6], spawn: [['vakluTroop', -29.7, 37.5], ['vakluTroop', -33, 37.1], ['vakluBlade', -31.4, 40.4], ['vakluBlade', -35.3, 39.3]] },
          { type: 'clear', obj: 'Silence the guns', trigger: [-36, 42, 6], spawn: [['turretB', -41.9, 45], ['turretB', -37.7, 49], ['boma', -45, 52], ['boma', -48.5, 56]] },
          { type: 'clear', obj: 'Break the Sith at the second checkpoint', trigger: [-58, 68, 6], drops: ['ffield_upper'],
            spawn: [['sithTrooper2', -60.4, 84], ['sithTrooper2', -58.9, 79], ['sithGren', -62.2, 85], ['boma', -58.1, 78]] },
          { type: 'clear', obj: 'Storm the palace gate', trigger: [-60.2, 98, 6],
            spawn: [['sithTrooper2', -62.8, 108], ['sithTrooper2', -58.2, 108], ['dkJedi', -60, 121.5], ['dkAppren', -57.5, 119.6], ['dkAppren', -62.8, 119.4], ['turretB', -57.8, 123.6]] },
          { type: 'exit', obj: 'Enter the palace', at: [-60.3, 150], r: 3 },
        ],
      },
      {
        map: 'k2/506ond', title: 'Royal Palace: West Wing', at: [0.4, 21.8], face: [0, 1], allies: ['kreiaAlly', 'discipleAlly'],
        cast: [BOSTUCO([1.5, 27], [0, -1])],
        steps: [
          { type: 'scene', obj: 'Speak to Captain Bostuco', actions: [['spawn', 'bostuco'], ['face', 'bostuco', 'player'], ['say', [{ d: 'k2/506ond.bostuco', who: BO, e: [1, 2, 3] }]]] },
          { type: 'clear', obj: 'Find the western security terminal', trigger: [-28.5, 55, 4], spawn: [['vakluTroop', -31.9, 38.7], ['vakluBlade', -30.4, 40.7], ['vakluBlade', -31, 43.9], ['vakluTroop', -32, 42]] },
          { type: 'clear', obj: 'Fight along the gallery', trigger: [-60, 38, 6], spawn: [['vakluTroop', -76.5, 39.4], ['vakluTroop', -79.3, 37.6], ['vakluBlade', -73.5, 40.4], ['sithTrooper2', -74.5, 38.2]] },
          { type: 'clear', obj: 'Turn the corner', trigger: [-80.5, 52, 6], spawn: [['sithTrooper2', -80.6, 64.3], ['sithTrooper2', -82.7, 69.5], ['dkJedi', -78.4, 72.6], ['dkAppren', -81.1, 76]] },
          { type: 'clear', obj: 'Clear the security wing', trigger: [-81, 90, 6], spawn: [['vakluTroop', -81.6, 102], ['vakluTroop', -78.1, 102.7], ['vakluBlade', -83.9, 101.9], ['sithGren', -79.1, 108]] },
          { type: 'interact', obj: 'Shut the terminal down', at: [-79, 110.8], r: 3, label: 'SECURITY TERMINAL' },
          { type: 'scene', obj: 'One terminal left', exit: true, actions: [['say', [{ d: 'k2/506ond.mp_riike', who: 'Royal Corporal', e: [0, 1, 2] }]]] },
        ],
      },
      {
        // the other terminal: the crew splits up (a teammate's part; the fights are the palace's own)
        map: 'k2/506ond', title: 'Royal Palace: East Wing', at: [0.1, 56], face: [1, -0.4], allies: ['baodurAlly'], play: PLAY_ATTON,
        steps: [
          { type: 'clear', obj: 'Find the eastern security terminal', trigger: [40, 38, 6], join: [['royalAlly', 3, 54], ['royalAlly', -2, 54]],
            spawn: [['vakluTroop', 54, 36], ['vakluBlade', 52, 39], ['vakluBlade', 56, 39]] },
          { type: 'clear', obj: 'Fight up the east gallery', trigger: [80.5, 44, 6], spawn: [['vakluTroop', 78.5, 57.7], ['vakluTroop', 83.4, 57.3], ['vakluBlade', 81, 60], ['warbot', 81, 66]] },
          { type: 'clear', obj: 'Get past the droids', trigger: [81, 88, 6], spawn: [['warbot', 77.6, 100.3], ['warbot', 84, 100.8], ['vakluTroop', 82.1, 112]] },
          { type: 'clear', obj: 'Clear the guard room', trigger: [80.5, 121, 6], spawn: [['vakluTroop', 70.4, 138.9], ['vakluTroop', 70.8, 131], ['vakluBlade', 65.3, 136.4], ['vakluBlade', 64.1, 131]] },
          { type: 'clear', obj: 'Break the security droids', trigger: [57, 133.5, 4], spawn: [['warbot', 53.9, 128.9], ['warbot', 50, 137.9], ['warbot', 40, 137.8]] },
          { type: 'interact', obj: 'Shut the terminal down', at: [41, 133], r: 3, label: 'SECURITY TERMINAL' },
          { type: 'scene', obj: 'The way to the throne room is open', exit: true, actions: [['wait', 2]] },
        ],
      },
      {
        map: 'k2/506ond', dropped: ['ff_outer'], title: 'Royal Palace: Throne Room', at: [0, 72], face: [0, 1], allies: ['kreiaAlly', 'discipleAlly'], people: ['vaklu', 'talia', 'tobin'],
        cast: [person('kavar', 'pmbnm', [3.8, 180], [-0.8, -0.3], { head: 'k2/n_mastkavarh', tex: 'k2/pfbn06' }), person('kadron', 'n_ondoffm1', [3, 187], [-1, -0.3], { head: 'k2/pmhc03' }),
        ],
        steps: [
          { type: 'scene', obj: 'Catch up with Colonel Tobin', trigger: [0, 86, 4],
            actions: [['face', 'tobin', 'player'], ['say', [{ d: 'k2/506ond.tobin', who: TB, e: [21, 22] }]], ['die', 'tobin'], ['wait', 0.8]] },
          { type: 'boss', obj: 'Kill the drexl', drops: ['ff_inner'], boss: 'drexl', at: [0, 112] },
          { type: 'clear', obj: 'Break into the throne room', trigger: [0, 146, 5],
            spawn: [['vakluTroop', -5.4, 165.8], ['vakluTroop', 5.4, 165.4], ['vakluBlade', -2.5, 160], ['vakluBlade', 2.8, 160]] },
          { type: 'scene', obj: 'Stop Vaklu', trigger: [0, 176, 4.5], actions: [['say', [{ d: 'k2/506ond.vaklu', own: 'General Vaklu', e: [68, 69, 70, 71, 72, 73, 79, 80] }]]] },
          { type: 'boss', obj: 'Beat General Vaklu', boss: 'vakluBoss', fromNpc: 'vaklu', at: [-0.8, 185.4],
            spawn: [['vakluTroop', -6, 178], ['vakluTroop', 6, 178], ['vakluBlade', -5, 182], ['vakluBlade', 5, 182]] },
          { type: 'scene', obj: 'Let the Queen decide',
            actions: [['clearDead'], ['spawn', 'vaklu'], ['spawn', 'kadron'], ['say', [{ d: 'k2/506ond.vaklu', own: 'General Vaklu', e: [40, 41, 43, 44, 54, 55, 56, 58, 62, 49, 50] }]], ['remove', 'vaklu']] },
          { type: 'scene', obj: 'Speak to Master Kavar',
            actions: [['spawn', 'kavar'], ['face', 'kavar', 'player'], ['say', [{ d: 'k2/506ond.kavar', own: KV, e: [7, 8, 9, 10, 11, 12] }]], ['say', [{ d: 'k2/506ond.kavar', own: KV, e: [4, 5] }]]] },
          { type: 'scene', obj: 'Leave Iziz', exit: true, actions: [['wait', 1.2]] },
        ],
      },
      {
        // meanwhile (506kreia; 506ond's wp_tobin_dead / wp_kreia_t): Kreia finds Tobin alive where he fell, heals him and lies
        // to him, "I am with Vaklu", so he runs to the Sith. The Exile never sees it
        map: 'k2/506ond', dropped: ['ff_outer', 'ff_inner'], title: 'Meanwhile, in the palace', at: [0, 92], face: [0, 1], allies: [], meanwhile: true, people: ['tobin'],
        cast: [KREIA([-1.2, 101.4], [0.56, -0.83])],
        steps: [
          { type: 'scene', obj: 'Meanwhile, in the palace', exit: true,
            actions: [['place', 'tobin', -0.2, 99.7, 0.56, 0.83], ['die', 'tobin'], ['wait', 0.8], ['spawn', 'kreia'], ['face', 'kreia', 'tobin'],
              ['say', [{ d: 'k2/506kreia', own: KR, tag: 'kreia', shots: true, e: [1, 2] }]], ['place', 'tobin', -0.2, 99.7, -0.56, 0.83], ['face', 'tobin', 'kreia'],
              ['say', [{ d: 'k2/506kreia', own: KR, tag: 'kreia', shots: true, e: [3, 4, 5, 6, 7, 8] }]], ['walk', 'tobin', -0.4, 80, 2.4], ['remove', 'tobin']] },
        ],
      },
    ],
  },

  // the last Council in the rebuilt enclave (650), and Atris in the Telos academy (262)
  danCouncil: {
    ...K2S, name: 'The Last Council', blurb: 'The Masters have gathered, and they have an answer for you. So has Kreia',
    music: 'k2/mus_bat_260.mp3', par: 420,
    parts: [
      {
        map: 'k2/650dan', title: 'Dantooine: The Council', at: [82.1, 117.5], face: [0, -1], allies: [], people: ['vrook', 'zezkaiell', 'kavar'],
        cast: [KREIA1('kreia_a', [85.4, 99.5], [-0.4, 1]), KREIA1('kreia', [95.5, 43], [0.7, -0.7])], // 650dan's p_kreia00x: appearance 627, one hand
        steps: [
          { type: 'scene', obj: 'Walk to the Council chamber', trigger: [83.5, 102, 4],
            actions: [['spawn', 'kreia_a'], ['face', 'kreia_a', 'player'], ['say', [{ d: 'k2/650kreia', who: KR, e: [17, 19, 22, 23, 24, 27] }]]] },
          { type: 'scene', obj: 'Face the Masters', trigger: [99.2, 38.5, 4],
            actions: [['face', 'kavar', 'player'], ['face', 'zezkaiell', 'player'], ['face', 'vrook', 'player'], ['say', [{ d: 'k2/650jedi', e: [5, 6, 7, 17, 19, 20, 21, 22, 23, 24, 25, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36] }]],
              ['say', [{ d: 'k2/650jedi', e: [43, 44, 45, 46, 47, 48, 50, 58, 59, 60, 61, 62, 63, 64, 65, 80, 82, 83, 84, 85, 87, 143] }]],
              ['remove', 'kreia_a'], ['spawn', 'kreia'], ['face', 'kreia', 'vrook'], ['face', 'kavar', 'kreia'], ['face', 'zezkaiell', 'kreia'], ['face', 'vrook', 'kreia'],
              ['say', [{ d: 'k2/650jedi', e: [145, 148, 150, 151, 152, 153, 156, 157, 158, 160, 162, 164, 165, 166, 167, 168, 169] }]],
              ['die', 'vrook'], ['wait', 0.5], ['die', 'zezkaiell'], ['wait', 0.5], ['die', 'kavar'], ['wait', 1.4]] },
          { type: 'scene', obj: 'She leaves you with them', exit: true, actions: [['remove', 'kreia'], ['wait', 1.2]] },
        ],
      },
      {
        map: 'k2/003ebo', title: 'Ebon Hawk: She Is Gone', at: [54.5, 43.2], face: [-1, 0.2], allies: [], cast: [ATTON([50, 44.5], [1, -0.2])],
        steps: [
          { type: 'scene', obj: 'Ask Atton what happened', exit: true, actions: [['spawn', 'atton'], ['face', 'atton', 'player'], ['say', [{ d: 'k2/attonend', who: AT, e: [4, 5] }]]] },
        ],
      },
      {
        map: 'k2/262tel', title: 'Telos: Atris', at: [2.7, -12], face: [0, -1], allies: [],
        // Kreia: 262tel's p_kreia002 (KreiaEvil, kreatris), appearance 627
        cast: [person('atris', 'p_atrisbb', [2.6, -55], [0, 1], { female: true }), KREIA1('kreia_t', [4.6, -57], [-0.6, 0.8]),
          person('sister_r', 'p_handmaidenbb', [2.6, -23], [0, 1], { female: true })],
        steps: [
          // her handmaidens meet the Exile first and attack (262tel sister.dlg: "You have returned. Why?" ... "Sisters, attack!")
          { type: 'scene', obj: 'Return to the academy', trigger: [2.6, -17, 4],
            actions: [['spawn', 'sister_r'], ['face', 'sister_r', 'player'], ['say', [{ d: 'k2/262tel.sister', who: 'Handmaiden', e: [2, 1] }]]] },
          { type: 'clear', obj: 'Fight Atris’s handmaidens', from: [['echani', 'sister_r']], spawn: [['echani', 0.4, -27], ['echani', 4.8, -27], ['echaniStaff', 2.6, -31]] },
          { type: 'scene', obj: 'Find Atris among the holocrons', trigger: [2.6, -40, 5],
            actions: [['spawn', 'atris'], ['spawn', 'kreia_t'], ['face', 'kreia_t', 'atris'], ['say', [{ d: 'k2/kreatris', own: KR, tag: 'kreia_t', e: [23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33] }]], ['remove', 'kreia_t'],
              ['face', 'atris', 'player'], ['arm', 'atris', 'w_lghtsbr_001', 'blue'], ['say', [{ d: 'k2/262tel.atris', who: 'Atris', e: [26, 27, 28] }]]] },
          { type: 'boss', obj: 'Beat Atris', boss: 'atrisBoss', fromNpc: 'atris', at: [2.6, -55] },
          { type: 'scene', obj: 'Leave her with her holocrons', exit: true, actions: [['wait', 2.6]] },
        ],
      },
    ],
  },

  // Darth Nihilus has come to Telos: Citadel Station (221, 220, 222)
  telSiege: {
    // alone: its own entry among the last chapters, not part 4 of Telos (user)
    ...K2S, alone: true, name: 'Telos: Battle of Citadel Station', blurb: 'A dead fleet out of Malachor hangs over Telos, and its master is hungry',
    music: 'k2/mus_bat_800.mp3', par: 540,
    parts: [
      {
        map: 'k2/221tel', title: 'Citadel Station: Surrounded', at: [-57.4, -29], face: [0, 1], allies: ['attonAlly', 'visasAlly'], people: ['221_grenn', 'tsfoff', 'tsfoff1', 'tsfoff2'],
        cast: [person('dan_lead', 'pmbem', [-59, -26.5], [0.7, 0.7], { head: 'k2/n_zherronh', tex: 'k2/pmbe10' })],
        steps: [
          { type: 'scene', obj: 'Speak to Lieutenant Grenn',
            actions: [['face', '221_grenn', 'player'], ['say', [{ d: 'k2/221tel.grenn', own: GN, e: [1, 2, 3, 18, 19, 20] }]], ['spawn', 'dan_lead'], ['say', [{ d: 'k2/221tel.grenn', own: GN, e: [8, 9, 10, 11] }]], ['remove', 'dan_lead']] },
          { type: 'clear', obj: 'The Sith are already inside', trigger: [-61, -14, 5], join: [['militiaAlly', -59.5, -18], ['militiaAlly', -62.5, -18]],
            spawn: [['sithAssassinD', -71.9, -5.6], ['sithAssassinD', -70.6, -8], ['sithAssassinD', -68, -9], ['sithAssassinD', -72.6, -11]] },
          { type: 'exit', obj: 'Break out to the docks', at: [-35.5, -11.4], r: 3 },
        ],
      },
      {
        map: 'k2/220tel', title: 'Citadel Station: The Docks', at: [-24, -14], face: [1, 0.1], allies: ['attonAlly', 'visasAlly'], people: ['tsf_lead', 'tsf_sold'],
        steps: [
          { type: 'scene', obj: 'Help the security force', trigger: [-16, -11, 3.5], actions: [['face', 'tsf_lead', 'player'], ['say', [{ d: 'k2/tsflead', who: 'TSF Sergeant', e: [0, 1, 2, 3, 4] }]]] },
          { type: 'clear', obj: 'Throw the Sith off the docks', trigger: [0.2, -6.6, 6], join: [['tsfAlly', -11, -8], ['tsfAlly', -11, -13], ['tsfAlly', -13, -10]],
            spawn: [['sithCommando', 26.1, -13.8], ['sithCommando', 21.6, -7.5], ['sithCommando', 22.5, -15], ['sithCommando', 24.8, -5.3], ['turretB', 28.6, -14.6], ['turretB', 28.6, -6.4]] },
          { type: 'exit', obj: 'Push on to the entertainment module', at: [36.3, -3.5], r: 3 },
        ],
      },
      {
        map: 'k2/222tel', title: 'Citadel Station: The Shuttle', at: [61.8, 8], face: [-1, -0.1], allies: ['attonAlly', 'visasAlly'], people: ['navigator', 'weaponsofficer', 'officer'],
        cast: [person('mand', 'p_mandalorebb', [-13.4, -62.2], [0.7, 0.7]), person('carth', 'pmbdm', [-34.7, 1461.7], [0.2, -1], { head: 'k2/p_carthh', tex: 'k2/pmbd02' })],
        steps: [
          { type: 'clear', obj: 'Fight into the module', trigger: [47, 2.6, 5], spawn: [['sithCommando', 37.9, 3.8], ['sithCommando', 36, 0], ['sithCommando', 38.5, 1]] },
          { type: 'clear', obj: 'Clear the shopping level', trigger: [33, -2, 5], spawn: [['sithCommando', 30.9, -10.8], ['sithCommando', 29.1, -12], ['sithCommando', 32, -14]] },
          { type: 'clear', obj: 'Clear the cantina', trigger: [33, -21, 5], spawn: [['sithCommando', 38.5, -29.2], ['sithCommando', 34, -27.3], ['sithCommando', 35.9, -30]] },
          { type: 'clear', obj: 'Take the security station back', trigger: [-22, -38.3, 5],
            spawn: [['sithCommando', -32.6, -33], ['sithCommando', -27.9, -32], ['dkJedi', -30.4, -30], ['dkJediF', -29, -34]] },
          { type: 'scene', obj: 'See what the fleet is up against', trigger: [-10.9, -56, 5],
            actions: [['spawn', 'carth'], ['say', [{ d: 'k2/222tel.carth', e: [1, 3, 4, 6, 7, 11, 12] }]], ['remove', 'carth'],
              ['spawn', 'mand'], ['face', 'mand', 'player'], ['say', [{ d: 'k2/222mand', own: MD, e: [3, 4, 5, 6, 9] }]]] },
          { type: 'scene', obj: 'Board the shuttle', exit: true, actions: [['wait', 0.6]] },
        ],
      },
    ],
  },

  // the Ravager (851, 852): Mandalore's charges, Visas's old master
  nihRavager: {
    ...K2S, name: 'The Ravager', blurb: 'A ship from Malachor, held together by the hunger of one man',
    music: 'k2/mus_bat_800.mp3', par: 780,
    parts: [
      {
        map: 'k2/851nih', title: 'Ravager: Command Deck', at: [-3.5, 72], face: [0.2, -1], allies: ['mandaloreAlly', 'visasAlly'], people: ['tobin'],
        // Zuka, who leads the boarding (851mand; 851nih's sp_zuka / wp_zuka_move): he reports to Mandalore in person
        cast: [person('zuka', 'n_mandalorian', [-2.6, 67.6], [-0.2, 1], { tex: 'k2/n_mandalorian01' })],
        steps: [
          { type: 'scene', obj: 'Hear the plan', actions: [['spawn', 'zuka'], ['face', 'zuka', 'player'], ['say', [{ d: 'k2/851mand', own: 'Zuka', e: [5, 6, 7, 8, 13, 14] }]], ['remove', 'zuka']] },
          { type: 'clear', obj: 'Fight into the ship', trigger: [-2.6, 62, 5], spawn: [['sithCommando', 12.1, 62.3], ['sithCommando', 14.5, 57], ['sithCommando', -13, 57.8], ['sithTrooper2', 17, 60]] },
          { type: 'clear', obj: 'Take the east corridor', trigger: [17, 56, 5], spawn: [['sithCommando', 21, 44], ['sithCommando', 23, 45], ['sithTrooper2', 19, 43]] },
          { type: 'clear', obj: 'Clear the crew deck', trigger: [21.1, 36, 4.5], spawn: [['sithOfficer', 21.5, 17.7], ['sithTrooper2', 23.4, 21.3], ['sithTrooper2', 19.1, 21.3], ['sithCommando', 25.6, 23.6], ['sithCommando', 17, 23.9]] },
          { type: 'clear', obj: 'Cross the long hall', trigger: [52, 25, 7], spawn: [['sithElite', 70.8, 29.4], ['sithElite', 70.9, 21.1], ['sithOfficerF', 75.1, 25.6], ['sithGren', 77.4, 28.3]] },
          { type: 'clear', obj: 'Take the central command', trigger: [112, 25, 7], spawn: [['sithCommando', 126.8, 30.6], ['sithCommando', 126, 20.1], ['sithTrooper2', 132.2, 25.3], ['zombie', 130, 28], ['zombie', 130, 22]] },
          { type: 'clear', obj: 'Clear the way to the reactor', trigger: [136.6, 11, 4.5], spawn: [['sithCommando', 137.4, -4.3], ['sithCommando', 135, -0.5], ['sithOfficer', 141.7, -8], ['sithCommando', 145.7, -4.8], ['zombie', 139, -7]] },
          { type: 'interact', obj: 'Plant the last charge', at: [128.5, -18.7], r: 3.5, label: 'PROTON CORE' },
          { type: 'scene', obj: 'Look for the voice in the wreck', trigger: [148.8, 46.5, 4],
            actions: [['face', 'tobin', 'player'], ['say', [{ d: 'k2/851tobin', own: TB, e: [1, 2, 4, 5, 6, 7, 8, 9, 10] }]]] },
          { type: 'clear', obj: 'Break through to the bridge', trigger: [176, 25, 5], spawn: [['sithCommando', 187.4, 28.7], ['sithCommando', 192.3, 21.2], ['sithCommando', 187.2, 21.4], ['sithTrooper2', 194.7, 25.7], ['zombie', 190, 25]] },
          { type: 'exit', obj: 'Go up to the bridge', at: [196.5, 24.9], r: 3 },
        ],
      },
      {
        map: 'k2/852nih', title: 'Ravager: The Bridge', at: [12, 41.2], face: [-1, 0], allies: ['mandaloreAlly', 'visasAlly'], people: ['g_sithcomm01'],
        cast: [person('darthnihilus', 'n_darthnihilus', [-171, 40.6], [1, 0]), VISAS([-166, 42.7], [-1, 0])],
        steps: [
          { type: 'clear', obj: 'Fight through the fore deck', trigger: [-5, 41.1, 4.5], spawn: [['sithTrooper2', -14, 37.6], ['sithTrooper2', -14, 44.5], ['sithTrooper2', -17.7, 39], ['zombie', -18.2, 42.7]] },
          { type: 'clear', obj: 'Find a way around', trigger: [-15.4, 25, 4.5], spawn: [['sithTrooper2', -15.7, 13.7], ['sithElite', -12.5, 16.1], ['sithElite', -19.8, 17], ['zombie', -10.4, 11]] },
          { type: 'clear', obj: 'Cut down the Dark Jedi', trigger: [-34, 14.3, 4.5], spawn: [['dkJediF', -48.2, 11.2], ['dkJedi', -48.3, 16.5], ['sithElite', -47, 7.4], ['sithElite', -45.7, 19.7]] },
          { type: 'clear', obj: 'Take the bridge doors', trigger: [-45.1, 30, 4.5], spawn: [['sithElite', -52.4, 37.7], ['sithElite', -52.6, 43.7], ['dkJediF', -50.7, 42], ['dkJedi', -50.7, 39.4]] },
          { type: 'scene', obj: 'Go to the bridge', trigger: [-78, 41.1, 4], actions: [['say', [{ d: 'k2/852visas', who: VM, e: [0, 1, 3] }]]] },
          { type: 'scene', obj: 'Face the Lord of Hunger', trigger: [-156, 41, 5],
            actions: [['leave', 'visasAlly'], ['spawn', 'darthnihilus'], ['spawn', 'visasmarr'], ['face', 'darthnihilus', 'player'], ['arm', 'darthnihilus', 'w_lghtsbr_001', 'red'],
              ['say', [{ d: 'k2/852nih.852nih', who: VM, e: [49, 50] }]], ['remove', 'visasmarr']] },
          { type: 'boss', obj: 'Kill Darth Nihilus', boss: 'nihilus', fromNpc: 'darthnihilus', at: [-171, 40.6], join: [['visasAlly', -164, 43]] },
          { type: 'scene', obj: 'Let Visas look at his face', exit: true,
            actions: [['leave', 'visasAlly'], ['spawn', 'visasmarr'], ['say', [{ d: 'k2/852end', own: VM, e: [2, 3, 10, 11, 12, 13] }]]] },
        ],
      },
      {
        map: 'k2/221tel', title: 'Citadel Station: The Admiral', at: [-57.4, -29], face: [0, 1], allies: [], people: ['tsfoff', 'tsfoff1', 'tsfoff2'],
        cast: [person('carth', 'pmbdm', [-57.6, -25.4], [0, -1], { head: 'k2/p_carthh', tex: 'k2/pmbd02' })],
        steps: [
          { type: 'scene', obj: 'Speak to Admiral Onasi', exit: true,
            actions: [['spawn', 'carth'], ['face', 'carth', 'player'], ['say', [{ d: 'k2/221tel.carthend', who: CO, e: [7, 8, 10, 11, 48] }]], ['say', [{ d: 'k2/221tel.carthend', who: CO, e: [23, 24, 25, 27, 33, 35, 37] }]]] },
        ],
      },
    ],
  },

  // Malachor V: the surface (901), Mira's fight with Hanharr and the storm beast in the depths (902)
  malSurface: {
    ...K2S, name: 'Malachor V', blurb: 'The place where your war ended, and where your teacher is waiting',
    music: 'k2/mus_bat_900.mp3', par: 780,
    parts: [
      {
        map: 'k2/901mal', title: 'Malachor V: The Surface', at: [26.9, -12.2], face: [0.83, 0.56], allies: [],
        steps: [
          { type: 'clear', obj: 'Walk out onto the graveyard', trigger: [103, -6, 8], spawn: [['stormBeast', 121.1, -11.6], ['stormBeast', 126, -16]] },
          { type: 'clear', obj: 'Cross the shattered plain', trigger: [136, -36, 8], spawn: [['stormBeast', 143.4, -57.2], ['stormBeast', 146, -42], ['stormBeast', 148, -48]] },
          { type: 'clear', obj: 'Go down towards the bridge', trigger: [157, -81, 9], spawn: [['stormBeast', 140.5, -93.1], ['stormBeast', 158, -97], ['stormBeast', 169.2, -95]] },
          { type: 'clear', obj: 'Follow the ridge', trigger: [23, -189.8, 9], spawn: [['stormBeast', 14, -203], ['stormBeast', 5, -200]] },
          { type: 'clear', obj: 'Fight to the way down', trigger: [-8.2, -154.2, 9], spawn: [['stormBeast', -17.8, -137.7], ['stormBeast', -22, -141]] },
          { type: 'exit', obj: 'Go down into the depths', at: [-45.5, -137.8], r: 3 },
        ],
      },
      {
        // KOTOR lets Mira settle it with Hanharr while the Exile walks on
        map: 'k2/902mal', title: 'Malachor V: The Hunt Ends', at: [-84.5, -78.6], face: [-1, 0.2], allies: [], play: PLAY_MIRA,
        cast: [person('hanharr2', 'p_hanharr', [-93.5, -76.1], [1, 0])],
        steps: [
          { type: 'scene', obj: 'Find out who is following you',
            actions: [['spawn', 'hanharr2'], ['face', 'hanharr2', 'player'], ['say', [{ d: 'k2/902mira', e: [22, 23, 24, 27, 28, 29] }]]] },
          { type: 'boss', obj: 'Beat Hanharr for good', boss: 'hanharrMal', fromNpc: 'hanharr2', at: [-93.5, -76.1] },
          { type: 'scene', obj: 'End it', exit: true,
            actions: [['clearDead'], ['spawn', 'hanharr2'], ['face', 'hanharr2', 'player'], ['say', [{ d: 'k2/902mira', who: HH, e: [7, 10, 11, 13, 16, 17] }]], ['die', 'hanharr2'], ['wait', 1.8]] },
        ],
      },
      {
        map: 'k2/902mal', title: 'Malachor V: The Depths', at: [99.4, -143.8], face: [-0.71, 0.71], allies: [],
        steps: [
          { type: 'clear', obj: 'Follow the canyon', trigger: [87.8, -119, 8], spawn: [['stormBeast', 79.9, -110.8], ['stormBeast', 85.3, -110.7]] },
          { type: 'clear', obj: 'Fight down the canyon', trigger: [75, -139.8, 7], spawn: [['stormBeast', 64, -148.8], ['stormBeast', 58.5, -146], ['stormBeast', 60, -154.9]] },
          { type: 'clear', obj: 'Cross the dead ships', trigger: [4, -175, 9], spawn: [['stormBeast', -17.5, -166.3], ['stormBeast', -12, -172]] },
          { type: 'boss', obj: 'Kill the greater storm beast', boss: 'stormBeastL', at: [-103, -124.8], trigger: [-86, -138, 8] },
          { type: 'clear', obj: 'Cross the bridge to the academy', trigger: [-0.1, -16, 5],
            spawn: [['sithAssassinD', -9, -2], ['sithAssassinD', -6, 1.7], ['sithAssassinD', -3, 5.3], ['sithAssassinD', 3.1, 5.1], ['sithAssassinD', 6.3, 1.5], ['sithAssassinD', 9.5, -2]] },
          { type: 'exit', obj: 'Enter the Trayus Academy', at: [0.2, 31.5], r: 3 },
        ],
      },
    ],
  },

  // the Trayus Academy (903, its proving grounds 906) and its core (904)
  malTrayus: {
    ...K2S, name: 'Malachor V: Trayus Academy', blurb: 'Darth Sion guards the way to the core. Beyond him there is only Kreia',
    music: 'k2/mus_bat_900.mp3', par: 1020,
    parts: [
      {
        map: 'k2/903mal', title: 'Trayus Academy', at: [0, -2.5], face: [0, 1], allies: [],
        steps: [
          { type: 'scene', obj: 'Enter the academy', actions: [['say', [{ d: 'k2/903kreia', who: KF, e: [5, 9] }]]] },
          { type: 'clear', obj: 'Beat the welcome', trigger: [0, 1.5, 5], spawn: [['dkAppren', 0, 10], ['sithAssassinD', -3, 12], ['sithAssassinD', 3, 12]] },
          { type: 'clear', obj: 'Fight through the east halls', trigger: [40.6, 34.6, 5], spawn: [['sithAssassinD', 46.5, 19.3], ['sithAssassinD', 42.9, 18], ['dkJediF', 44.5, 16], ['sithAssassinD', 39.6, 8]] },
          { type: 'exit', obj: 'Enter the proving grounds', at: [57.5, 16], r: 3 },
        ],
      },
      {
        map: 'k2/906mal', title: 'Trayus Academy: Proving Grounds', at: [65.3, 15.9], face: [0.3, -1], allies: [],
        steps: [
          { type: 'clear', obj: 'Survive the proving grounds', trigger: [67.3, 8, 4], spawn: [['sithAssassinD', 64.7, -1.9], ['sithAssassinD', 66.4, -2.5], ['sithAssassinD', 70.2, -1.2], ['sithCommandoM', 68.3, -4]] },
          { type: 'clear', obj: 'Beat the master of the first hall', trigger: [67.3, -9, 4], spawn: [['dkJediDbl', 67.4, -19.4], ['sithCommandoM', 75.4, -11.1], ['sithCommandoM', 77.1, -11.2]] },
          { type: 'clear', obj: 'Beat the students', trigger: [74, -17, 4], spawn: [['dkAppren', 81.9, -17.5], ['dkAppren', 82.1, -19.5], ['sithCommandoM', 79, -14]] },
          { type: 'clear', obj: 'Cross the second hall', trigger: [91, -4, 4], spawn: [['dkJediDbl', 98.9, -0.4], ['dkJedi', 98.6, -2.7], ['sithAssassinD', 100, -5]] },
          { type: 'clear', obj: 'Beat the masters of the arena', trigger: [101, 20, 4.5], spawn: [['dkJediDbl', 100.8, 29.7], ['dkJediF', 99.6, 28.9], ['dkJedi', 102.4, 28.6], ['dkAppren', 98.1, 30.8]] },
          { type: 'clear', obj: 'Beat the last of them', trigger: [91, 29.5, 4.5], spawn: [['dkJediDbl', 84.4, 27.6], ['dkJediDbl', 84.4, 25.6], ['dkAppren', 84.8, 28.8], ['sithCommandoM', 70, 31]] },
          { type: 'clear', obj: 'Break through to the upper halls', trigger: [69, 38, 5], spawn: [['sithCommandoM', 67.2, 48.2], ['sithCommandoM', 70.1, 48.1], ['turretB', 74.3, 47.5], ['turretB', 63.5, 47.4]] },
          { type: 'exit', obj: 'Go back into the academy', at: [63.5, 64], r: 3 },
        ],
      },
      {
        // KOTOR 2 shipped with this fight's conversation but no way to see it: Atton finds Sion first
        map: 'k2/903mal', title: 'Trayus Academy: The Fool', at: [0, 60], face: [0, 1], allies: [], play: PLAY_ATTON, cast: [SION([0, 75], [0, -1])],
        steps: [
          { type: 'scene', obj: 'Find the Exile', trigger: [0, 66.5, 4.5],
            actions: [['spawn', 'darthsion'], ['face', 'darthsion', 'player'], ['arm', 'darthsion', 'w_lghtsbr_001', 'red'], ['say', [{ d: 'k2/attsion', who: SI, e: [8] }, { d: 'k2/attsion', who: AT, e: [9] }]]] },
          { type: 'boss', obj: 'Hold off Darth Sion', boss: 'sionAtton', fromNpc: 'darthsion', at: [0, 75] },
          { type: 'scene', obj: 'He gets up again', exit: true,
            actions: [['clearDead'], ['spawn', 'darthsion'], ['face', 'darthsion', 'player'], ['say', [{ d: 'k2/attsion', who: AT, e: [1] }, { d: 'k2/attsion', who: SI, e: [2, 3] }, { d: 'k2/attsion', who: AT, e: [4, 5] }]]] },
        ],
      },
      {
        map: 'k2/903mal', title: 'Trayus Academy: The Lord of Pain', at: [55.6, 63.8], face: [-1, 0.2], allies: [], cast: [SION([0, 76], [1, 0])], music: 'k2/mus_sion.mp3',
        steps: [
          { type: 'clear', obj: 'Fight to the sanctum', trigger: [50, 72, 6], spawn: [['sithAssassinD', 51.9, 84], ['sithAssassinD', 48.3, 82.6], ['dkJedi', 47.9, 88.1], ['sithAssassinD', 45, 85]] },
          { type: 'scene', obj: 'Face Darth Sion', trigger: [11.5, 75.1, 4],
            actions: [['spawn', 'darthsion'], ['face', 'darthsion', 'player'], ['arm', 'darthsion', 'w_lghtsbr_001', 'red'], ['say', [{ d: 'k2/903mal.903sion', who: SI, e: [0, 1, 2, 5, 6, 3, 4] }]]] },
          { type: 'boss', obj: 'Beat Darth Sion', boss: 'sionTrayus', fromNpc: 'darthsion', at: [0, 76] },
          { type: 'scene', obj: 'He will not stay down', actions: [['clearDead'], ['spawn', 'darthsion'], ['face', 'darthsion', 'player'], ['arm', 'darthsion', 'w_lghtsbr_001', 'red'], ['say', [{ d: 'k2/903mal.903sion', who: SI, e: [65, 66, 67, 68, 69] }]]] },
          { type: 'boss', obj: 'Beat him again', boss: 'sionTrayus', fromNpc: 'darthsion', at: [0, 76] },
          { type: 'scene', obj: 'Break his will',
            actions: [['clearDead'], ['spawn', 'darthsion'], ['face', 'darthsion', 'player'], ['say', [{ d: 'k2/903mal.903sion', who: SI, e: [98, 99, 100, 112, 113, 122, 115, 117, 118, 120] }]], ['die', 'darthsion'], ['wait', 2]] },
          { type: 'exit', obj: 'Walk to the core', at: [0, 84], r: 3 },
        ],
      },
      {
        map: 'k2/904mal', title: 'Trayus Core', at: [-0.1, -25.6], face: [0, 1], allies: [], music: 'k2/mus_bat_final.mp3',
        cast: [TRAYA('darthtraya', [0, 0.3], [0, -1]), ATTON([0.4, -22], [0, 1])],
        steps: [
          { type: 'scene', obj: 'Go to your teacher', trigger: [0, -7, 5],
            actions: [['spawn', 'darthtraya'], ['face', 'darthtraya', 'player'], ['say', [{ d: 'k2/904mal.904kreia', who: TR, e: [42, 43, 44, 45, 46] }]],
              ['say', [{ d: 'k2/904mal.904kreia', who: TR, e: [66, 73, 74, 75, 76, 77, 78, 56, 57] }]], ['arm', 'darthtraya', 'w_lghtsbr_001', 'red']] },
          { type: 'boss', obj: 'Beat Darth Traya', boss: 'traya', fromNpc: 'darthtraya', at: [0, 0.3] },
          { type: 'scene', obj: 'She is not finished', actions: [['clearDead'], ['spawn', 'darthtraya'], ['face', 'darthtraya', 'player'], ['arm', 'darthtraya', 'w_dblsbr_001', 'purple'], ['say', [{ d: 'k2/904mal.904kreia', who: TR, e: [98, 102] }]]] },
          { type: 'boss', obj: 'End it', boss: 'trayaLast', fromNpc: 'darthtraya', at: [0, 0.3] },
          { type: 'scene', obj: 'Hear her last lesson',
            actions: [['clearDead'], ['spawn', 'darthtraya'], ['face', 'darthtraya', 'player'],
              ['say', [{ d: 'k2/904mal.904kreia', who: KR, e: [106, 107, 111, 113, 114, 115, 120, 140, 141, 142, 125, 126, 127, 128, 132, 133, 137, 138, 139] }]],
              ['say', [{ d: 'k2/904mal.904kreia', who: KR, e: [145, 146, 147, 148, 149, 154, 155, 169, 182, 191, 192, 193, 197, 198] }]],
              ['say', [{ d: 'k2/904mal.904kreia', who: KR, e: [209, 210, 211, 212, 213] }]], ['die', 'darthtraya'], ['wait', 2.2]] },
          { type: 'scene', obj: 'Leave Malachor', trigger: [0, -19, 4], exit: true,
            actions: [['spawn', 'atton'], ['face', 'atton', 'player'], ['say', [{ d: 'k2/904mal.904atton', who: AT, e: [1, 3, 4, 5] }]]] },
        ],
      },
    ],
  },
};
