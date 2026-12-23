// KOTOR 2 campaigns after Telos, in the order this game tells them. Same rules and format as
// campaign_k2.js (see its header); fighters, enemy kinds, areas and speakers are added to its tables.
import { FIGHTERS } from './boss.js';
import { PISTOL, RIFLE, CREATURE_GUN, claws, gun, person, KREIA, ATTON, BAODUR, K2, ROBE, STATION, SURFACE, DARK, KF, KR, AT, BD } from './campaign_k2.js';

// ---------------------------------------------------------------- fighters
const F = {
  // Nar Shaddaa. The Exchange's Gamorreans and Weequay, the Serroco veterans (g_hidbekgang00x)
  weequay: { name: 'Weequay Enforcer', body: 'k2/n_weeq', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 130, walk: 2.4, armor: true, dmgMul: 0.75, cool: 0.8 },
  serrocoLeader: { name: 'SERROCO LEADER', body: 'k2/pmbfm', head: 'k2/pmha07', tex: 'k2/pmbf08', anim: 'anim_male', weapon: 'w_blstrrfl_001',
    hp: 560, walk: 2.4, boss: true, armor: true, dmgMul: 0.9, cool: 0.5, ranged: { range: 15, shots: 2, attacks: RIFLE } },
  saquesh: { name: 'OVERSEER SAQUESH', body: 'k2/n_quarren', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    hp: 620, walk: 2.3, boss: true, armor: true, dmgMul: 0.9, cool: 0.5, ranged: { range: 14, shots: 2, attacks: PISTOL } },
  // the Jekk'Jekk Tarr's red captain (g_thug009), the tunnels' Ubese (g_darkjedi002) and kath hounds
  weequayCaptain: { name: 'WEEQUAY CAPTAIN', body: 'k2/n_weeq', anim: 'anim_male', weapon: 'w_vbrdblswd_001', hp: 560, walk: 2.5, boss: true, armor: true,
    dmgMul: 0.9, cool: 0.5 },
  ubeseBlade: { name: 'Ubese', body: 'k2/n_sithassn', head: 'k2/n_sithassnh', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 130, walk: 2.6, armor: true,
    dmgMul: 0.75, cool: 0.7 },
  kathHound: { name: 'Kath Hound', body: 'k2/c_khounda', anim: 'k2/anim_khounda', hp: 110, walk: 3.0, dmgMul: 0.7, cool: 0.7,
    reach: 1.9, chest: 0.8, radius: 0.7, attacks: claws(9) },
  kathHoundB: { name: 'Horned Kath Hound', body: 'k2/c_khoundb', anim: 'k2/anim_khoundb', hp: 190, walk: 2.8, armor: true, dmgMul: 0.8, cool: 0.8,
    reach: 2.0, chest: 0.9, radius: 0.8, attacks: claws(11) },
  // Goto's yacht: battle droids (c_drdmkone002: c_condrdm) and the floating interrogators (g_drdtelmil00x: p_g0t0)
  gotoDroid: { name: 'Battle Droid', body: 'k2/c_condrdm', anim: 'k2/anim_condrdm', hp: 150, walk: 2.3, armor: true, dmgMul: 0.75, cool: 0.8,
    reach: 2.0, chest: 1.1, radius: 0.7, attacks: claws(10) },
  gotoSphere: { name: 'Guard Droid', body: 'k2/p_g0t0', anim: 'k2/anim_g0t0', hp: 130, walk: 2.4, armor: true, dmgMul: 0.75, cool: 0.8,
    chest: 1.2, radius: 0.6, attacks: [], ranged: { range: 15, shots: 1, attacks: [{ clip: 'b6a1', hit: 0.45, speed: 1.1 }, { clip: 'b6a2', hit: 0.45, speed: 1.1 }] } },
  // the Twin Suns (n_twiassasin with two heads)
  twinSun1: { name: 'TWIN SUN', body: 'k2/n_twiassasin', head: 'k2/n_twiassh01', anim: 'anim_female', weapon: 'w_vbrdblswd_001', hp: 520, walk: 2.8, boss: true,
    armor: true, dmgMul: 0.85, cool: 0.4 },
  twinSun2: { name: 'Twin Sun', body: 'k2/n_twiassasin', head: 'k2/n_twiassh02', anim: 'anim_female', weapon: 'w_vbrdblswd_001', hp: 380, walk: 2.8,
    armor: true, dmgMul: 0.75, cool: 0.6 },

  // Hanharr in the pit under the Jekk'Jekk Tarr (p_hanharr002: two ryyk blades)
  hanharr: { name: 'HANHARR', body: 'k2/p_hanharr', anim: 'anim_male', weapon: 'w_vbrdblswd_001', hp: 680, walk: 2.8, boss: true, armor: true, dmgMul: 0.95, cool: 0.45,
    reach: 2.4, chest: 1.5, radius: 0.8 },
  azanti: { name: 'AZANTI ZHUG', body: 'k2/n_duros', tex: 'k2/n_duros04', anim: 'anim_male', weapon: 'w_blstrrfl_001', hp: 420, walk: 2.4, boss: true, boltDmg: 9,
    ranged: { range: 16, shots: 1, attacks: [{ clip: 'b0a1', hit: 0.5, speed: 1.1 }, { clip: 'b0a2', hit: 0.5, speed: 1.1 }] }, // (was `ranged: true`: no shot list, he never spawned)
    dmgMul: 0.9, cool: 0.6 },
  // the Red Eclipse slavers who board the Ebon Hawk (004ebo)
  slaverCapt: { name: 'CAHHMAKT', body: 'k2/n_trandoshan', tex: 'k2/p_trndoshan02', anim: 'anim_male', weapon: 'w_vbrdblswd_001', hp: 480, walk: 2.5, boss: true, armor: true, dmgMul: 0.95, cool: 0.5 },
  mandoNar: { name: 'Mandalorian', body: 'k2/n_mandalorian', tex: 'k2/n_mandalorian01', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 150, walk: 2.4, armor: true, dmgMul: 0.8, cool: 0.7 },

  // Dxun: maalraas, bomas (c_boma1 uses the bigger boma's rig: its own has no clips) and the zakkeg
  maalraas: { name: 'Maalraas', body: 'k2/c_maalrass', tex: 'k2/c_maal01', anim: 'k2/anim_maalrass', hp: 120, walk: 3.1, dmgMul: 0.7, cool: 0.7,
    reach: 2.0, chest: 0.9, radius: 0.8, attacks: claws(10) },
  boma: { name: 'Young Boma', body: 'k2/c_bomabeast', tex: 'k2/c_boma_d', anim: 'k2/anim_bomabeast', scale: 0.7, hp: 190, walk: 2.7, armor: true, dmgMul: 0.8, cool: 0.8,
    reach: 2.3, chest: 1.0, radius: 0.9, attacks: claws(12) },
  zakkeg: { name: 'ZAKKEG', body: 'k2/c_zakkeg', anim: 'k2/anim_zakkeg', hp: 900, walk: 2.6, boss: true, armor: true, dmgMul: 0.95, cool: 0.6,
    reach: 3.2, chest: 1.5, radius: 1.5, attacks: claws(14) },
  // the Zhug brothers' assassin droids (tdroid) and Dezanti Zhug (n_duros001)
  zhugDroid: { name: 'Assassin Droid', body: 'k2/c_drdassassin', anim: 'k2/anim_drdassassin', hp: 170, walk: 2.2, armor: true, dmgMul: 0.75, cool: 0.8,
    chest: 1.2, radius: 0.8, attacks: claws(10), ranged: { range: 15, shots: 2, attacks: CREATURE_GUN } },
  dezanti: { name: 'DEZANTI ZHUG', body: 'k2/n_duros', tex: 'k2/n_duros05', anim: 'anim_male', weapon: 'w_blstrrfl_001', hp: 560, walk: 2.4, boss: true, armor: true,
    dmgMul: 0.9, cool: 0.5, ranged: { range: 15, shots: 2, attacks: RIFLE } },
  // the champion of the Mandalorians' battle circle (npc_bralor), and the assassins who come for the camp (sith_ass_403)
  bralor: { name: 'BRALOR', body: 'k2/n_mandalorian', tex: 'k2/n_mandalorian03', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 620, walk: 2.5, boss: true, armor: true,
    dmgMul: 0.75, cool: 0.45 },
  sithAssassinD: { name: 'Sith Assassin', body: 'k2/n_darkjlowm', head: 'k2/n_dkjh02', tex: 'k2/n_darkjlowm01', anim: 'anim_male', weapon: 'w_qtrstaff_001',
    cloak: true, hp: 130, walk: 2.6, dmgMul: 0.75, cool: 0.6 },
  // Iziz: General Vaklu's troops, the thugs after the bounty
  vakluBlade: { name: 'Onderon Soldier', body: 'k2/n_ondsoldm1', head: 'k2/n_ondsoldierh', anim: 'anim_male', weapon: 'w_vbroswrd_001', hp: 130, walk: 2.4, armor: true,
    dmgMul: 0.75, cool: 0.7 },
  izizBlade: { name: 'Thug', body: 'k2/pmbcm', head: 'k2/old_w_m', tex: 'k2/pmbc02', anim: 'anim_male', weapon: 'w_vbroshort_001', hp: 105, walk: 2.4, dmgMul: 0.7, cool: 0.8 },

  // teammates
  miraAlly: { name: 'Mira', body: 'k2/p_mirabb', head: 'k2/p_mirah', anim: 'anim_female', weapon: 'w_blstrpstl_001', ally: true, walk: 2.6, allyDmg: 10, cool: 0.4,
    ranged: { range: 14, attacks: PISTOL } },
  mandaloreAlly: { name: 'Mandalore', body: 'k2/p_mandalorebb', anim: 'anim_male', weapon: 'w_blstrrfl_001', ally: true, walk: 2.4, allyDmg: 13, cool: 0.5,
    ranged: { range: 15, attacks: RIFLE } },
};
Object.assign(FIGHTERS, F);

export const K2B_KINDS = {
  ...Object.fromEntries(Object.entries(F).filter(([, f]) => !f.ally && !f.boss).map(([k]) => [k, { melee: k }])),
  trandoshan: gun('n_trandoshan', null, null, 'w_blstrrfl_001', 100),
  trandoshanB: gun('n_trandoshan', null, 'p_trndoshan02', 'w_hvyblstr_001', 100),
  serroco: gun('n_commm', 'pmha01', 'n_commm07', 'w_blstrpstl_001', 85),
  serrocoVet: gun('pmbfm', 'pmha06', 'pmbf08', 'w_blstrrfl_001', 110),
  aqualish: gun('pmbgm', 'twilek_m', 'pmbg05', 'w_blstrpstl_001', 95),
  gand: gun('n_gand', null, null, 'w_blstrrfl_001', 95),
  ubese: gun('n_sithassn', 'n_sithassnh', null, 'w_blstrrfl_001', 100),
  // the docks: the Red Eclipse's crew, the Mandalorians looking for work
  slaverGun: gun('n_trandoshan', null, 'p_trndoshan', 'w_blstrrfl_001', 90),
  redEclipse: gun('n_swoopgang', null, 'n_swoopgang02', 'w_blstrrfl_001', 110),
  mandoNarGun: gun('n_mandalorian', null, 'n_mandalorian03', 'w_blstrrfl_001', 130),
  // Dxun and Iziz
  zhug: gun('n_duros', null, 'n_duros04', 'w_blstrrfl_001', 105),
  vakluTroop: gun('n_ondsoldm1', 'n_ondsoldierh', null, 'w_blstrrfl_001', 105),
  izizThug: gun('pmbfm', 'comm_w_m', 'pmbf08', 'w_blstrrfl_001', 95),
  izizHunter: gun('pmbem', 'twilek_m', 'pmbe04', 'w_hvyblstr_001', 130),
  izizHunterF: gun('pfbcm', 'comm_w_f', 'pfbc01', 'w_blstrpstl_001', 110),
  izizRodian: gun('n_rodian', null, 'n_rodian03', 'w_blstrpstl_001', 100),
  izizAqualish: gun('n_walrusman', null, 'n_walrusman04', 'w_blstrrfl_001', 110),
};

// ---------------------------------------------------------------- areas
const SMUGGLER = { bg: 0x0d0f16, fog: [40, 190] }, JUNGLE = { bg: 0x35443c, fog: [35, 190] }, IZIZ = { bg: 0x8f969a, fog: [70, 330] };
export const K2B_MAPS = {
  'k2/301nar': { name: 'KOTOR 2: Nar Shaddaa Refugee Landing Pad', ...SMUGGLER },
  'k2/302nar': { name: 'KOTOR 2: Nar Shaddaa Refugee Quad', ...SMUGGLER },
  'k2/303nar': { name: 'KOTOR 2: Nar Shaddaa Docks', ...SMUGGLER },
  'k2/304nar': { name: 'KOTOR 2: Jekk’Jekk Tarr', bg: 0x0a0d0a, fog: [30, 120] },
  'k2/305nar': { name: 'KOTOR 2: Jekk’Jekk Tarr Tunnels', ...DARK },
  'k2/306nar': { name: 'KOTOR 2: Nar Shaddaa Cantina', ...DARK },
  'k2/351nar': { name: 'KOTOR 2: Goto’s Yacht', ...STATION },
  'k2/003ebo': { name: 'KOTOR 2: Ebon Hawk', ...DARK },
  'k2/401dxn': { name: 'KOTOR 2: Dxun Jungle Landing', ...JUNGLE },
  'k2/402dxn': { name: 'KOTOR 2: Dxun Jungle', ...JUNGLE },
  'k2/403dxn': { name: 'KOTOR 2: Dxun Mandalorian Camp', ...JUNGLE },
  'k2/501ond': { name: 'KOTOR 2: Iziz Spaceport', ...IZIZ },
  'k2/502ond': { name: 'KOTOR 2: Iziz Merchant Quarter', ...IZIZ },
  'k2/512ond': { name: 'KOTOR 2: Iziz Western Square', ...IZIZ },
  'k2/503ond': { name: 'KOTOR 2: Iziz Cantina', ...DARK },
};

const MD = 'Mandalore', TB = 'Colonel Tobin', KV = 'Master Kavar', KX = 'Battle Circle Sergeant', DZ = 'Dezanti Zhug', MS = 'Mandalorian Sentry', DG = 'Dhagon Ghent';
const MI = 'Mira', VI = 'Visquis', GO = 'Goto', ZK = 'Zez-Kai Ell';
export const K2B_SPEAKERS = {
  mira: MI, recapt: 'Cahhmakt', rethug4: 'Red Eclipse Slaver', squik: 'Squik', thugboss: 'Gang Boss', granthug: 'Gran Thug', nadaa: 'Nadaa', redeclipsecrew1: 'Red Eclipse Crewman', redeclipsecrew2: 'Red Eclipse Crewman', redeclipsecrew3: 'Red Eclipse Crewman', hk50: 'HK-50', visquis: VI, hanharr: 'Hanharr', gotovoic: GO, exchangethug3: 'Exchange Thug', exchangethug4: 'Exchange Thug', twinsun1: 'Twin Sun', twinsun2: 'Twin Sun',
  mand: MD, g_mandalore: MD, mandalorian_sentry: MS, mandalorian_sen: MS, mandalorian_se: MS, zuka: 'Zuka', kumus: 'Kumus', npc_davrel: 'Davrel', npc_kelborn: 'Kelborn', npc_bralor: 'Bralor',
  tobin: TB, col_tobin: TB, vaklu: 'General Vaklu', kavar: KV, talia: 'Queen Talia', dhagon: DG,
};

const MIRA = (pos, face) => person('mira', 'p_mirabb', pos, face, { head: 'k2/p_mirah', female: true });
// n_smuggler001: appearance 173, head 53, in g_a_clothes06 (body variation 2 = the row's N_CommM, texture 06). pmbam is the
// same row's bare body: he stood in his underwear (user: "no clothes")
const RATRIN = (pos, face) => person('ratrin', 'n_commm', pos, face, { tex: 'k2/n_commm06', head: 'k2/pmhc03' });
const TWIN = (n, pos, face) => person('twinsun' + n, 'n_twiassasin', pos, face, { head: 'k2/n_twiassh0' + n, female: true });
const K2J = { ...K2, outfit: ROBE };
// from here on she has the lightsaber Bao-Dur helped her build (user: after the first look at Nar Shaddaa)
export const K2S = { ...K2J, saber: true };
// parts played as a teammate (user), with a few styles that fit them and no Force
export const PLAY_MIRA = { hero: MI, tag: 'mira', outfit: 'k2/p_mirabb', head: 'k2/p_mirah', saber: false, force: false, styles: ['soresu', 'ataru'] };
export const PLAY_ATTON = { hero: AT, tag: 'atton', outfit: 'k2/p_attonbb', head: 'k2/p_attonh', saber: false, force: false, styles: ['ataru', 'teraskasi'] };

export const K2B_CAMPAIGNS = {
  // Nar Shaddaa: the landing pad (301) and the Refugee Quad (302), squeezed between the Serroco and the Exchange
  narRefugees: {
    ...K2J, name: 'Nar Shaddaa: Refugee Sector', blurb: 'Search the smugglers’ moon for a Jedi, and make enough noise to be noticed',
    music: 'k2/mus_bat_300.mp3', par: 600,
    parts: [
      {
        map: 'k2/301nar', title: 'Nar Shaddaa: Landing Pad', at: [-108.8, 26.3], face: [1, 0], allies: ['kreiaAlly', 'attonAlly'], people: true,
        steps: [
          { type: 'scene', obj: 'Get your bearings', trigger: [-100, 26.4, 5],
            actions: [['say', [{ d: 'k2/301nar.arrival', own: AT, e: [0, 1, 3, 4, 5, 6, 7, 9, 10, 11] }]]] },
          { type: 'scene', obj: 'Walk into the Refugee Sector', trigger: [-60.5, 10, 4.5],
            actions: [['face', 'exchangethug3', 'player'], ['face', 'exchangethug4', 'player'],
              ['say', [{ d: 'k2/301nar.refenc', own: 'Refugee', e: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }]]] },
          { type: 'clear', obj: 'Deal with the Exchange’s thugs', trigger: [-60.5, 10, 60], from: [['trandoshan', 'exchangethug3'], ['weequay', 'exchangethug4']] },
          { type: 'scene', obj: 'See what the gang by the gate is up to', trigger: [34, -35, 5],
            actions: [['face', 'thugboss', 'squik'], ['say', [{ d: 'k2/thugboss', who: 'Squik', e: [0] }, { d: 'k2/thugboss', e: [1, 2, 3, 4] }]],
              ['die', 'squik'], ['wait', 0.8], ['face', 'thugboss', 'player'], ['say', [{ d: 'k2/thugboss', e: [7] }]]] },
          { type: 'clear', obj: 'Break up the gang', from: [['trandoshanB', 'tranthug'], ['trandoshan', 'tranthug'], ['weequay', 'thugboss'], ['thugW', 'granthug']] },
          { type: 'exit', obj: 'Go on to the Refugee Quad', at: [0.1, -55.4], r: 3 },
        ],
      },
      {
        map: 'k2/302nar', title: 'Nar Shaddaa: Refugee Quad', at: [-38.2, 177], face: [0, -1], allies: ['kreiaAlly', 'attonAlly'], people: true,
        skip: ['exchangethug302_1', 'exchangethug302_2', 'exchangethug302_3', 'serrocothugcommon', 'serrocothugveteran'],
        steps: [
          { type: 'clear', obj: 'Get into the quad', trigger: [-38, 166, 4.5],
            spawn: [['trandoshanB', -34.8, 163.4], ['exchGamorrean', -40.9, 162.9]] },
          { type: 'scene', obj: 'Find whoever speaks for the refugees', trigger: [-17, 112.6, 4],
            actions: [['face', 'hussef', 'player'], ['say', [{ d: 'k2/302nar.hussef', who: 'Hussef', e: [28, 29, 35, 37, 43, 44, 41] }]]] },
          { type: 'scene', obj: 'Ask a refugee why she is crying', trigger: [-33.4, 101.4, 3.5],
            actions: [['face', 'nadaa', 'player'], ['say', [{ d: 'k2/nadaa', who: 'Nadaa', e: [5, 6, 17, 20] }]]] },
          { type: 'scene', obj: 'Visit the Serroco gang', trigger: [13.4, 90.4, 3.5],
            actions: [['face', 'serrocothug1', 'player'], ['say', [{ d: 'k2/302nar.serthug', who: 'Serroco Thug', e: [0, 3] }]]] },
          { type: 'clear', obj: 'Fight your way into their territory', trigger: [13.4, 90.4, 60], from: [['serrocoVet', 'serrocothug1']],
            spawn: [['serroco', 25.1, 103.1], ['serroco', 28.8, 105.4], ['serroco', 31.4, 102.7]] },
          { type: 'clear', obj: 'Clear their yard', trigger: [33, 139, 6],
            spawn: [['serroco', 37, 143], ['serroco', 41, 134.1], ['serrocoVet', 45.1, 136.7], ['serroco', 49.3, 149.6]] },
          { type: 'scene', obj: 'Find the Serroco leader', trigger: [49, 109.8, 4],
            actions: [['face', 'serrocoleader', 'player'], ['say', [{ d: 'k2/302nar.serlead', who: 'Serroco Leader', e: [0, 4, 14, 15] }]]] },
          { type: 'boss', obj: 'Beat the Serroco leader', boss: 'serrocoLeader', fromNpc: 'serrocoleader', at: [53.3, 110], trigger: [49, 109.8, 60],
            spawn: [['serrocoVet', 50.2, 107.2], ['serrocoVet', 56, 111]] },
          { type: 'clear', obj: 'Cross into the Exchange’s side', trigger: [-58, 146, 6],
            spawn: [['exchGamorrean', -57.1, 156.6], ['exchGamorrean', -53.7, 153.9], ['exchGamorrean', -67.4, 139.8]] },
          { type: 'scene', obj: 'See the Exchange’s overseer', trigger: [-58, 111.8, 4],
            actions: [['face', 'overseer', 'player'], ['say', [{ d: 'k2/302nar.saquesh', who: 'Saquesh', e: [9, 10, 27, 60, 32] }]]] },
          { type: 'boss', obj: 'Beat Saquesh', boss: 'saquesh', fromNpc: 'overseer', at: [-53, 111.8], trigger: [-58, 111.8, 60],
            from: [['weequay', 'personal_guard1'], ['weequay', 'personal_guard2']] },
          { type: 'interact', obj: 'Find Nadaa’s daughter', at: [-66.6, 83.4], r: 3, label: 'EXCHANGE CELL' },
          { type: 'scene', obj: 'Let Adana out of her cell', actions: [['face', 'adana', 'player'], ['say', [{ d: 'k2/adana', who: 'Adana', e: [2, 6, 13, 15] }]], ['remove', 'adana']] },
          { type: 'scene', obj: 'Tell her mother', trigger: [-33.4, 101.4, 3.5], actions: [['face', 'nadaa', 'player'], ['say', [{ d: 'k2/nadaa', who: 'Nadaa', e: [29] }]]] },
          { type: 'exit', obj: 'Leave the quad', at: [-38.2, 177.4], r: 3 },
        ],
      },
    ],
  },

  // aboard the Ebon Hawk (003) Bao-Dur helps her build a new lightsaber; then the favors the refugees and
  // the docks have for a Jedi: side quests of 301, 303, 302 and the cantina (306)
  narSide: {
    ...K2S, name: 'Nar Shaddaa: Favors', blurb: 'A new lightsaber, and a moon full of people who need help, or a lesson',
    music: 'k2/mus_bat_303.mp3', par: 720,
    parts: [
      {
        map: 'k2/003ebo', title: 'Ebon Hawk: A New Lightsaber', at: [52.6, 73.5], face: [0, -1], allies: [], saber: false, music: 'k2/mus_a_003.mp3',
        cast: [BAODUR([62.4, 36.4], [0, 1]), ATTON([51.1, 80.4], [0, 1]), KREIA([23.2, 51.7], [0, -1])], people: true,
        steps: [
          { type: 'scene', obj: 'Find Bao-Dur in the garage', trigger: [61.6, 33.4, 2.6],
            actions: [['face', 'baodur', 'player'], ['say', [{ d: 'k2/baosaber', who: BD, e: [0, 1, 2, 4, 6, 7, 8, 9, 10, 11] }]]] },
          { type: 'interact', obj: 'Build the lightsaber at the workbench', at: [60.9, 35.2], r: 1.8, label: 'WORKBENCH' },
          { type: 'scene', obj: 'Take up the lightsaber again', exit: true, actions: [['wait', 2.4]] },
        ],
      },
      {
        map: 'k2/301nar', title: 'Nar Shaddaa: Landing Pad', at: [-118, 27.3], face: [1, 0], allies: ['attonAlly', 'baodurAlly'], people: true,
        skip: ['granthug', 'thugboss', 'tranthug', 'squik', 'exchangethug3', 'exchangethug4'],
        steps: [
          { type: 'scene', obj: 'Look in on the refugee you saved', trigger: [-55.6, 11, 3.5],
            actions: [['face', 'refugee2', 'player'], ['say', [{ d: 'k2/refugee2', who: 'Refugee', e: [0, 4, 5, 6] }]]] },
          { type: 'clear', obj: 'The Exchange heard her: deal with its collectors', spawn: [['trandoshan', -49, 4], ['weequay', -47.6, 8], ['exchGamorrean', -50, 18], ['thugA', -62, 4]] },
          { type: 'scene', obj: 'See the pilot asking about your ship', trigger: [0.4, -23, 4],
            actions: [['face', 'ratrin', 'player'], ['say', [{ d: 'k2/301nar.ratrin', who: 'Ratrin', e: [1] }, { d: 'k2/301nar.ratrin', who: AT, e: [2] }, { d: 'k2/301nar.ratrin', who: 'Ratrin', e: [3, 4, 5, 6] }]], ['remove', 'ratrin']] },
          { type: 'clear', obj: 'Stop the thugs on their way to the Ebon Hawk', trigger: [-92, 26.6, 7],
            spawn: [['thugRodian', -106, 22], ['thugW', -107, 30], ['thugF', -110, 26], ['weequay', -103, 28], ['trandoshanB', -112, 31]] },
          { type: 'exit', obj: 'Go to the docks', at: [0.1, 51], r: 3 },
        ],
      },
      {
        map: 'k2/303nar', title: 'Nar Shaddaa: The Docks', at: [-82.6, -18.6], face: [1, 0], allies: ['attonAlly', 'baodurAlly'], people: true,
        skip: ['killer_droid', 'droid_maint', 'c6e3'],
        steps: [
          { type: 'scene', obj: 'Find the refugee’s husband', trigger: [-64, 44.6, 3.5],
            actions: [['face', 'lootra', 'player'], ['say', [{ d: 'k2/303nar.lootra', who: 'Lootra', e: [13, 16, 17, 18, 32, 34] }]]] },
          // the clan's leader warns her off, then lets her be (303nar mandlead e7, e10): KOTOR has no fight here, Mandalore later takes
          // this clan back to Dxun
          { type: 'scene', obj: 'Look into the next rooms', trigger: [-30, 37, 4],
            actions: [['face', 'mand_lead', 'player'], ['say', [{ d: 'k2/303nar.mandlead', who: 'Mandalorian', e: [4, 5, 7, 10] }]]] },
          // a freighter crew waiting on their captain, bored and spoiling for a fight (redcrew1 e2)
          { type: 'scene', obj: 'Speak to the Red Eclipse crew', trigger: [-31.5, 48, 4],
            actions: [['face', 'redeclipsecrew1', 'player'], ['say', [{ d: 'k2/redcrew1', own: 'Red Eclipse Crewman', e: [1, 2] }]]] },
          { type: 'clear', obj: 'Give the crewmen the fight they want', from: [['redEclipse', 'redeclipsecrew1'], ['redEclipse', 'redeclipsecrew2'], ['redEclipse', 'redeclipsecrew3']] },
          // (the HK-50s after Vogga's launch codes in the warehouse are T3-M4's, user: not the Exile's fight)
          { type: 'exit', obj: 'Take the news back to the refugees', at: [-84, -18.6], r: 3 },
        ],
      },
      {
        map: 'k2/302nar', title: 'Nar Shaddaa: The Exchange’s Last Men', at: [-38.2, 177], face: [0, -1], allies: ['attonAlly', 'baodurAlly'], people: true,
        skip: ['exchangethug302_1', 'exchangethug302_2', 'exchangethug302_3', 'serrocothugcommon', 'serrocothugveteran', 'serrocothug1', 'serrocoleader', 'overseer', 'personal_guard1', 'personal_guard2', 'adana'],
        steps: [
          { type: 'scene', obj: 'Tell Aaida her husband is alive', trigger: [-12.6, 104.5, 3.5],
            actions: [['face', 'aaida', 'player'], ['say', [{ d: 'k2/302nar.aaida', who: 'Aaida', e: [4, 7, 8, 12] }]]] },
          { type: 'clear', obj: 'Clear the Exchange’s north rooms', trigger: [-64, 148, 7],
            spawn: [['exchGamorrean', -67, 153.5], ['trandoshan', -70.5, 156.2], ['exchGamorrean', -67.4, 139.8], ['trandoshanB', -70.9, 142.5]] },
          { type: 'clear', obj: 'Clear the overseer’s quarters', trigger: [-58, 111.8, 6],
            spawn: [['exchGamorrean', -67.4, 119.2], ['trandoshan', -67, 112], ['weequay', -52, 114], ['exchGamorrean', -67.7, 103.9]] },
          { type: 'clear', obj: 'Finish the Exchange in the south', trigger: [-58, 78, 6],
            spawn: [['exchGamorrean', -67.3, 67.2], ['trandoshan', -70.8, 70], ['exchGamorrean', -55, 66.7], ['trandoshanB', -58.5, 69.5]] },
          { type: 'clear', obj: 'Chase off the last of the Serroco', trigger: [40, 77, 6],
            spawn: [['serroco', 53.6, 71.7], ['serrocoVet', 50.9, 71.2], ['serroco', 38.7, 83.9], ['serrocoVet', 47, 68]] },
          { type: 'scene', obj: 'Tell Aaida the way is free', trigger: [-12.6, 104.5, 3.5], exit: true,
            actions: [['face', 'aaida', 'player'], ['say', [{ d: 'k2/302nar.aaida', who: 'Aaida', e: [9, 10] }]]] },
        ],
      },
      {
        map: 'k2/306nar', title: 'Nar Shaddaa: The Cantina', at: [28.4, -0.3], face: [1, 0], allies: ['attonAlly', 'baodurAlly'], people: true,
        steps: [
          { type: 'scene', obj: 'Hear what the Gran by the door wants', trigger: [36, 1.6, 3.5],
            actions: [['face', 'twik', 'player'], ['say', [{ d: 'k2/twik', who: 'Twik', e: [0, 1, 3, 4] }]]] },
          { type: 'scene', obj: 'Find Geredi in the pazaak den', trigger: [52, 37, 4],
            actions: [['face', 'geredi', 'player'], ['say', [{ d: 'k2/geredi', who: 'Geredi', e: [5, 6, 7, 8] }]]] },
          { type: 'scene', obj: 'Have a word with Twik', trigger: [36, 1.6, 3.5], actions: [['face', 'twik', 'player'], ['say', [{ d: 'k2/twik', who: 'Twik', e: [5, 7] }]]] },
          { type: 'clear', obj: 'Make Twik’s gang give up on Geredi', from: [['thugW', 'twik'], ['trandoshan', 'tt_1'], ['trandoshanB', 'tt_2']], spawn: [['weequay', 45, -4], ['weequay', 46, 3]] },
          { type: 'scene', obj: 'Go back to the ship', exit: true, actions: [['wait', 1]] },
        ],
      },
      {
        // meanwhile (004ebo ratrin.dlg E0-E9): Ratrin, the pilot who said the Hawk was his, walks aboard and runs into the
        // Red Eclipse's Nikto, who have gassed the ship (board.dlg) and wait for its owner. They knock him out
        map: 'k2/003ebo', title: 'Meanwhile, aboard the Ebon Hawk', at: [56.4, 52.6], face: [-0.4, 0.9], allies: [], meanwhile: true,
        cast: [RATRIN([57.6, 47], [-0.5, 0.87]), person('rethug4', 'n_weeq', [53.9, 63.6], [0.2, -1]), person('rethug5', 'n_trandoshan', [50.6, 58.4], [0.6, -0.8], { tex: 'k2/p_trndoshan' })],
        steps: [
          { type: 'scene', obj: 'Meanwhile, aboard the Ebon Hawk', exit: true,
            actions: [['wait', 0.3], ['walk', 'ratrin', 53.4, 57.6, 1.2], ['say', [{ d: 'k2/004ebo.ratrin', own: 'Ratrin', tag: 'ratrin', shots: true, e: [2, 3] }]],
              ['walk', 'rethug4', 53.6, 60.6, 1.6, false], ['walk', 'rethug5', 51.6, 57.1, 1.6], ['face', 'ratrin', 'rethug4'],
              ['say', [{ d: 'k2/004ebo.ratrin', own: 'Ratrin', tag: 'ratrin', shots: true, e: [4, 5, 6] }]], ['strike', 'rethug5', 'ratrin'], ['wait', 0.8],
              ['say', [{ d: 'k2/004ebo.ratrin', shots: true, e: [9] }]], ['wait', 0.6]] },
        ],
      },
      {
        // KOTOR's 004ebo (the same ship, another module): the Red Eclipse under Cahhmakt have taken the ship, with the pilot who
        // claimed it, and locked up the crew
        map: 'k2/003ebo', title: 'Nar Shaddaa: Slavers Aboard', at: [66.7, 44.4], face: [0, -1], allies: ['attonAlly', 'baodurAlly'],
        cast: [person('recapt', 'n_trandoshan', [55.2, 62.5], [-0.8, -0.6], { tex: 'k2/p_trndoshan02' }), RATRIN([52.6, 60.7], [0, -1])],
        steps: [
          { type: 'clear', obj: 'Clear the slavers out of the garage', trigger: [64, 37, 4],
            spawn: [['slaverGun', 63.8, 31], ['weequay', 58.9, 30.7], ['weequay', 67.3, 34.4], ['slaverGun', 66, 28]] },
          { type: 'clear', obj: 'Take back the main hold', trigger: [55, 43, 4],
            spawn: [['weequay', 48.7, 47], ['slaverGun', 44.7, 46], ['weequay', 46, 41.5], ['slaverGun', 50, 49]] },
          { type: 'clear', obj: 'Let the crew out of the cargo hold', trigger: [36, 33, 5],
            spawn: [['weequay', 31, 31], ['slaverGun', 29, 33], ['weequay', 33, 28]] },
          // Cahhmakt (cahhmakt.dlg E0, E1, E3): the thief they caught is Ratrin
          { type: 'scene', obj: 'Find their captain', trigger: [51, 59.5, 3.5],
            actions: [['spawn', 'recapt'], ['spawn', 'ratrin'], ['play', 'ratrin', 'kneel', true], ['face', 'recapt', 'player'],
              ['say', [{ d: 'k2/cahhmakt', own: 'Cahhmakt', e: [0, 1, 3] }]]] },
          { type: 'boss', obj: 'Beat Cahhmakt', boss: 'slaverCapt', fromNpc: 'recapt', at: [55.2, 62.5],
            spawn: [['slaverGun', 49, 64], ['weequay', 48.2, 62]] },
          // Ratrin, let go (ratrin.dlg E10-E13): the ship is hers, he is off
          { type: 'scene', obj: 'The ship is yours again', exit: true,
            actions: [['place', 'ratrin', 52.6, 60.7, 0, -1], ['face', 'ratrin', 'player'], ['say', [{ d: 'k2/004ebo.ratrin', own: 'Ratrin', e: [10, 11, 12] }]],
              ['walk', 'ratrin', 57.6, 47, 2.2], ['remove', 'ratrin']] },
        ],
      },
    ],
  },

  // the docks (303), the alien cantina Visquis has picked for the meeting (304), and the tunnels under it (305)
  // played in turns: Mira goes in first, wearing the suit, and is caught; the Exile follows her
  narJekk: {
    ...K2S, name: 'Nar Shaddaa: Jekk’Jekk Tarr', blurb: 'An invitation to a cantina where the air itself is poison. It is a trap; go anyway',
    music: 'k2/mus_bat_303.mp3', par: 660,
    parts: [
      {
        map: 'k2/303nar', title: 'Nar Shaddaa: Docks', at: [-82.6, -18.6], face: [1, 0], allies: [], people: true, skip: ['killer_droid'],
        cast: [MIRA([-57.6, -20.3], [-1, 0.1])],
        steps: [
          { type: 'scene', obj: 'Cross the docks', trigger: [-63, -19.5, 4],
            actions: [['spawn', 'mira'], ['face', 'mira', 'player'], ['say', [{ d: 'k2/303nar.miraboun', who: MI, e: [15, 16, 17, 19, 22, 23, 25, 26, 27, 28, 29] }]],
              ['remove', 'mira']], exit: true },
        ],
      },
      {
        // the bounty hunters cannot get at the Exile, so they go for the people who travel with them
        map: 'k2/301nar', title: 'Nar Shaddaa: Trouble at the Ship', at: [-105.3, 26.1], face: [1, 0], allies: ['baodurAlly'], play: PLAY_ATTON,
        cast: [person('azanti', 'n_duros', [-97.7, 26.5], [-1, 0], { tex: 'k2/n_duros04' }), person('zhug_c1', 'n_duros', [-96, 24.4], [-1, 0], { tex: 'k2/n_duros04' }),
          person('zhug_c2', 'n_duros', [-96, 28.6], [-1, 0], { tex: 'k2/n_duros04' })],
        steps: [
          { type: 'scene', obj: 'See who has come to the ship',
            actions: [['spawn', 'azanti'], ['spawn', 'zhug_c1'], ['spawn', 'zhug_c2'], ['face', 'azanti', 'player'],
              ['say', [{ d: 'k2/azanti', own: 'Azanti Zhug', e: [0, 1, 2, 3, 4, 5, 6, 7] }]]] },
          { type: 'boss', obj: 'Beat Azanti Zhug and his brothers', boss: 'azanti', fromNpc: 'azanti', at: [-97.7, 26.5], from: [['zhug', 'zhug_c1'], ['zhug', 'zhug_c2']] },
          { type: 'clear', obj: 'Hold the landing pad', spawn: [['zhug', -88, 24], ['zhug', -88, 29], ['thugRodian', -86, 26.5], ['gand', -84, 25]] },
          { type: 'clear', obj: 'Drive off the last of the hunters', trigger: [-80, 26.4, 7], spawn: [['trandoshanB', -70, 24], ['zhug', -68, 28], ['zhug', -66, 25], ['weequay', -72, 30]] },
          { type: 'scene', obj: 'The ship is safe', exit: true, actions: [['wait', 2]] },
        ],
      },
      {
        // meanwhile Atton waits in the cantina (306nar attwarn.dlg, "{fade in from 303}{atton walks in first door of cantina}"):
        // the Twin Suns sit down with him to keep him there as bait for the Exile; he draws on them and they get away
        // (they meet him again on Goto's yacht: "Next time, strike to kill, not to wound")
        // (user) Atton starts at the bar: from the first door the Twin Suns stood in his way there and he got stuck
        // on the walk. They are left out of the cantina until the scene, then come in from the room behind him
        map: 'k2/306nar', title: 'Nar Shaddaa: The Twin Suns', at: [57.5, -14], face: [0.3, 1], allies: [], play: PLAY_ATTON, people: true,
        skip: ['twinsun1', 'twinsun2'],
        cast: [TWIN(1, [55, -20], [0.6, 0.8]), TWIN(2, [53.5, -20.5], [0.6, 0.8])],
        steps: [
          { type: 'scene', obj: 'Wait at the bar', trigger: [57.5, -14, 3.5],
            actions: [['say', [{ d: 'k2/306nar.attwarn', e: [33, 34, 36] }]], ['spawn', 'twinsun1'], ['spawn', 'twinsun2'],
              ['walk', 'twinsun1', 60.9, -12.9, 1.4, false], ['walk', 'twinsun2', 59.2, -13.7, 1.4], ['face', 'twinsun1', 'player'], ['face', 'twinsun2', 'player'],
              ['say', [{ d: 'k2/306nar.attwarn', e: [38, 40, 42, 43, 44, 45, 46, 47, 48, 55, 56, 57, 58, 61, 62, 63, 64, 66, 67, 68, 69] }]]] },
          { type: 'boss', obj: 'Fight off the Twin Suns', boss: 'twinSun1', fromNpc: 'twinsun1', at: [60.9, -12.9], from: [['twinSun2', 'twinsun2']], yieldAt: 0.3 },
          { type: 'scene', obj: 'They got away', exit: true, actions: [['wait', 1.6]] },
        ],
      },
      {
        map: 'k2/304nar', title: 'Nar Shaddaa: Jekk’Jekk Tarr', at: [3.4, 55.1], face: [-0.71, -0.71], allies: [], play: PLAY_MIRA,
        steps: [
          { type: 'scene', obj: 'Take the Exile’s place', trigger: [0.8, 52.4, 3],
            actions: [['say', [{ d: 'k2/304nar.visenter', who: 'Visquis (comm)', e: [1, 2, 3] }]]] },
          { type: 'clear', obj: 'Get past the bounty hunters', trigger: [-9, 43, 5],
            spawn: [['aqualish', -12.1, 49.6], ['aqualish', -18.9, 41.7], ['trandoshan', -9.6, 32.9], ['trandoshan', -12.3, 32.9], ['thugW', -10.6, 42.4]] },
          { type: 'clear', obj: 'Clear the second bar', trigger: [12, 22, 6],
            spawn: [['trandoshan', 18.4, 3.6], ['weequay', 11, 0.8], ['weequay', 15.8, 16.4], ['thugRodian', 11.6, 22.6]] },
          // g_thug009: the Jekk'Jekk Tarr's drunk Weequay freighter captain (redcapt.dlg), not a hunters' leader
          { type: 'boss', obj: 'Get past the drunk Weequay captain', boss: 'weequayCaptain', at: [36, 10], trigger: [26, 11, 6],
            spawn: [['weequay', 36.1, 15.8]] },
          { type: 'scene', obj: 'Go to Visquis’s private rooms', trigger: [-60, 46, 5], exit: true, actions: [['wait', 2.4]] },
        ],
      },
      {
        map: 'k2/304nar', title: 'Nar Shaddaa: Into the Gas', at: [3.4, 55.1], face: [-0.71, -0.71], allies: [],
        steps: [
          { type: 'scene', obj: 'Go in after Mira', trigger: [0.8, 52.4, 3],
            actions: [['say', [{ d: 'k2/304nar.visenter', who: 'Visquis (comm)', e: [7, 8, 9] }]], ['wait', 0.8],
              ['say', [{ d: 'k2/304nar.visenter', who: KF, e: [12, 13, 15, 16] }]],
              ['say', [{ d: 'k2/304nar.visenter', own: 'Visquis (comm)', e: [17, 20, 21, 23, 25] }]]] },
          { type: 'clear', obj: 'Go through the gas', trigger: [-35, 62, 5],
            spawn: [['gand', -37.9, 60.5], ['gand', -40.3, 60], ['gand', -30.2, 67.7], ['gand', -39.3, 76.4]] },
          { type: 'clear', obj: 'Push through to the private rooms', trigger: [-60, 46, 6],
            spawn: [['gand', -64.4, 44.3], ['gand', -62.7, 39.1], ['gand', -68.7, 49.2], ['gand', -66.1, 32.6], ['gand', -76.3, 41.8]] },
          { type: 'scene', obj: 'Find Visquis’s private chamber', trigger: [-78, 30, 4],
            actions: [['say', [{ d: 'k2/304nar.visleave', own: 'Visquis (comm)', e: [0, 1, 2, 3, 4, 6, 7, 8, 9] }]]] },
          { type: 'exit', obj: 'Follow him down into the tunnels', at: [-97.6, -9.8], r: 3 },
        ],
      },
      {
        map: 'k2/305nar', title: 'Nar Shaddaa: The Tunnels', at: [-102.8, -15.4], face: [-0.71, -0.71], allies: [],
        steps: [
          { type: 'clear', obj: 'Find a way through the vents', trigger: [-61, -78.9, 3.5],
            spawn: [['ubeseBlade', -42.4, -80.3], ['ubese', -37.6, -77.3], ['ubese', -42.3, -64.7]] },
          { type: 'clear', obj: 'Fight through the hunters’ quarters', trigger: [-39.8, -59, 4],
            spawn: [['ubese', -43.6, -47.1], ['ubeseBlade', -35.7, -47], ['ubeseBlade', -39.7, -48.7]] },
          { type: 'clear', obj: 'Push on to the pit', trigger: [-39.8, -41, 4],
            spawn: [['ubeseBlade', -37.6, -31.8], ['ubese', -42.2, -32], ['ubese', -47.4, -19.3], ['ubeseBlade', -31.8, -19.7]] },
          { type: 'scene', obj: 'Reach the pit', trigger: [-39.8, -22, 3.5], exit: true, actions: [['wait', 0.6]] },
        ],
      },
      {
        // the pit: Visquis has Mira armed and shut in with Hanharr. (user) The Exile is about to come down into the pit
        // when it switches to her: she beats Hanharr, Visquis sets the kath hounds meant as Hanharr's pay on her
        // (305end.dlg, Mira's branch), and she breaks out through the Jekk'Jekk Tarr's tunnels herself
        map: 'k2/305nar', title: 'Nar Shaddaa: Mira and Hanharr', at: [-39.8, 2], face: [0, -1], allies: [], play: PLAY_MIRA, music: 'k2/mus_bat_300.mp3',
        doors: { ring: [-39.8, -18.9, 0], pit: [-39.8, 12.1, 0] }, locked: ['ring', 'pit'],
        cast: [person('hanharr', 'p_hanharr', [-39.8, -7.3], [0, 1]), person('visquis', 'n_quarren', [-42.6, -10.5], [0.3, 1])],
        steps: [
          { type: 'scene', obj: 'Face Hanharr',
            actions: [['spawn', 'hanharr'], ['spawn', 'visquis'], ['face', 'visquis', 'player'], ['face', 'hanharr', 'player'],
              ['say', [{ d: 'k2/305han2', e: [13, 14, 16, 17, 18, 20, 21, 22, 23, 24] }]], ['remove', 'visquis']] },
          { type: 'boss', obj: 'Beat Hanharr', boss: 'hanharr', fromNpc: 'hanharr', at: [-39.8, -7.3] },
          { type: 'scene', obj: 'Visquis has other entertainments',
            actions: [['spawn', 'visquis'], ['face', 'visquis', 'player'],
              ['say', [{ d: 'k2/305nar.305end', own: VI, e: [11, 12, 13, 15] }]], ['remove', 'visquis'], ['door', 'pit', 'open']] },
          { type: 'clear', obj: 'Survive the kath hounds', spawn: [['kathHound', -38.3, 8], ['kathHound', -41.1, 8], ['kathHoundB', -39.8, 10]] },
          { type: 'clear', obj: 'Finish the pack', spawn: [['kathHoundB', -41.3, 9], ['kathHoundB', -38.3, 9], ['kathHound', -39.9, 7]] },
          { type: 'scene', obj: 'Get out of the pit',
            actions: [['say', [{ d: 'k2/305nar.305mira', who: MI, tag: 'mira', e: [2] }]], ['door', 'ring', 'open']] },
          // out the way the Exile came in, against it: the arena gate, the hunters' quarters, the vents, the tunnel up
          { type: 'clear', obj: 'Break out of the arena', trigger: [-39.8, -24, 4],
            spawn: [['ubese', -37.6, -31.8], ['ubeseBlade', -42.2, -32], ['ubese', -47.4, -19.3], ['ubeseBlade', -31.8, -19.7]] },
          { type: 'clear', obj: 'Fight through the hunters’ quarters', trigger: [-39.8, -38, 4],
            spawn: [['ubeseBlade', -43.6, -47.1], ['ubese', -35.7, -47], ['trandoshan', -39.7, -48.7]] },
          { type: 'clear', obj: 'Make for the vents', trigger: [-39.8, -59, 4],
            spawn: [['ubese', -42.3, -64.7], ['ubeseBlade', -42.4, -80.3], ['ubese', -37.6, -77.3]] },
          { type: 'exit', obj: 'Out through the tunnel to the Jekk’Jekk Tarr', at: [-100.5, -13.1], r: 2.5 },
        ],
      },
      {
        // (user) straight from her way out to Atton at the Ebon Hawk: a scene, no fight
        map: 'k2/301nar', title: 'Nar Shaddaa: Back to the Ship', at: [-95, 26.4], face: [-1, 0], allies: [], play: PLAY_MIRA, people: true,
        skip: ['granthug', 'thugboss', 'tranthug', 'squik', 'exchangethug3', 'exchangethug4'],
        cast: [ATTON([-100, 26.4], [1, 0])],
        steps: [
          { type: 'scene', obj: 'Find Atton', exit: true,
            actions: [['face', 'atton', 'player'], ['say', [{ d: 'k2/305nar.305mira', who: MI, tag: 'mira', e: [7, 5] }]], ['wait', 1]] },
        ],
      },
      {
        // (user) the Exile in the pit: a scene, then Goto. Mira got out by herself and fought the hounds; Visquis's
        // guards turn out to be Sith, who cut him down for Goto, and the Exile is taken
        map: 'k2/305nar', title: 'Nar Shaddaa: The Pit', at: [-39.8, -3.5], face: [0, 1], allies: [],
        doors: { ring: [-39.8, -18.9, 0], pit: [-39.8, 12.1, 0] }, locked: ['ring', 'pit'],
        cast: [person('visquis_c', 'n_quarren', [-39.9, 5.8], [0, -1]),
          ...[[-42.8, 6], [-36.6, 6], [-42.8, -0.5], [-36.6, -0.5]].map((p, i) => person('vsith' + i, 'n_darkjlowm', p, [0, -1], { head: 'k2/n_darkjh01' }))],
        steps: [
          // Goto, who has been listening, takes the bounty himself: the Sith in Visquis's pay close round him and cut him
          // down, then turn to the Exile
          { type: 'scene', obj: 'Face Visquis', exit: true,
            actions: [['spawn', 'visquis_c'], ['walk', 'visquis_c', -39.8, 1.6, 1.8], ['face', 'visquis_c', 'player'],
              ['say', [{ d: 'k2/305nar.305vis', own: VI, e: [0, 1] }]],
              ['spawn', 'vsith0'], ['spawn', 'vsith1'], ['spawn', 'vsith2'], ['spawn', 'vsith3'],
              ...[0, 1, 2, 3].map((i) => ['arm', 'vsith' + i, 'w_qtrstaff_001']),
              ['walk', 'vsith0', -41.6, 3.2, 2.4, false], ['walk', 'vsith1', -38, 3.2, 2.4, false], ['walk', 'vsith2', -41.8, 0.2, 2.4, false], ['walk', 'vsith3', -37.8, 0.2, 2.4],
              ...[0, 1, 2, 3].map((i) => ['face', 'vsith' + i, 'visquis_c']),
              ['say', [{ d: 'k2/305nar.visquis', own: VI, e: [35, 36, 37, 39, 40, 41] }]],
              ['strike', 'vsith0', 'visquis_c'], ['wait', 1.2],
              ...[0, 1, 2, 3].map((i) => ['face', 'vsith' + i, 'player']),
              ['say', [{ d: 'k2/305nar.visquis', own: GO, e: [45] }]], ['wait', 0.8]] },
        ],
      },
    ],
  },

  // Goto's yacht (351), then the Jedi Master the search was for (303, the flophouse)
  narYacht: {
    ...K2S, name: 'Nar Shaddaa: Goto’s Yacht', blurb: 'A guest of the man who set the price on your head, on a ship nobody can see',
    music: 'k2/mus_bat_351.mp3', par: 660,
    parts: [
      {
        map: 'k2/351nar', title: 'Nar Shaddaa: Goto’s Yacht', at: [-0.1, -72], face: [0, 1], allies: [], people: ['gotoholo'],
        steps: [
          { type: 'scene', obj: 'Hear what Goto wants',
            actions: [['face', 'gotoholo', 'player'], ['say', [{ d: 'k2/351nar.gotocut1', who: GO, e: [11, 12, 14, 15, 16, 18, 24, 25, 26, 27, 28, 29, 32, 33, 36, 37, 38] }]],
              ['say', [{ d: 'k2/351nar.gotocut1', who: GO, e: [44, 45, 46, 61, 62, 51, 52, 53, 56, 60] }]], ['remove', 'gotoholo']] },
          { type: 'scene', obj: 'Wait for a chance', exit: true, actions: [['wait', 0.8]] },
        ],
      },
      {
        // the rescue: in from the Ebon Hawk's dock, through the deck to the audience chamber
        map: 'k2/351nar', title: 'Nar Shaddaa: The Rescue', at: [68.3, 11], face: [0, -1], allies: ['baodurAlly', 'miraAlly'], play: PLAY_ATTON,
        steps: [
          { type: 'clear', obj: 'Get off the docking arm', trigger: [66, -5, 5], spawn: [['gotoSphere', 58.8, -6], ['gotoDroid', 57.3, -8.4], ['gotoDroid', 52.7, -8.1]] },
          { type: 'clear', obj: 'Fight along the deck', trigger: [42, -7.4, 5], spawn: [['gotoDroid', 31, -8], ['gotoSphere', 33, -5], ['turretB', 24.5, -7.4]] },
          { type: 'scene', obj: 'Cross the main deck', trigger: [12, -1, 5], actions: [['say', [{ d: 'k2/351nar.twinsun1', who: AT, e: [2] }]]] },
          { type: 'boss', obj: 'Beat the Twin Suns', boss: 'twinSun1', at: [3.4, -1.1], trigger: [12, -1, 60], say: [{ d: 'k2/351nar.twinsun1', e: [3, 4, 5] }],
            spawn: [['twinSun2', -3.7, -2.5]] },
          { type: 'clear', obj: 'Fight through the inner deck', trigger: [0, -10, 4.5],
            spawn: [['gotoSphere', 2.7, -17.1], ['gotoSphere', -3.6, -16.9], ['gotoDroid', 16.3, -19.8], ['gotoDroid', -16.8, -18.2]] },
          { type: 'clear', obj: 'Break through to the audience chamber', trigger: [0, -25, 4],
            spawn: [['gotoDroid', 0.5, -34.2], ['gotoDroid', 0.2, -40.1], ['turretB', -1.7, -44], ['turretB', 1.7, -37.5]] },
          { type: 'exit', obj: 'Get the Exile out', at: [0, -51], r: 3 },
        ],
      },
      {
        map: 'k2/351nar', title: 'Nar Shaddaa: Off This Ship', at: [-0.1, -60], face: [0, 1], allies: ['attonAlly', 'miraAlly'],
        doors: { field: [0, 75.6, 0] }, locked: ['field'],
        steps: [
          { type: 'clear', obj: 'Stop the alarm', spawn: [['gotoSphere', 3.2, -52.8], ['gotoSphere', -3.5, -52.6], ['gotoDroid', 0, -46]] },
          { type: 'clear', obj: 'Silence the deck guns', trigger: [0, 4, 5],
            spawn: [['turretB', -8.7, 10.7], ['turretB', 8.8, 10.7], ['turretB', -2.4, 10.2], ['turretB', 2.7, 10.2]] },
          { type: 'clear', obj: 'Beat the bounty hunters to the command centre', trigger: [20.5, 24, 5],
            spawn: [['trandoshan', 16.3, 36.5], ['gand', 17.6, 35], ['gand', 13.7, 37.6], ['gotoDroid', 3.5, 43.3], ['gotoDroid', -3.8, 43.3]] },
          { type: 'interact', obj: 'Drop the force fields', at: [0, 69], r: 3, label: 'CENTRAL COMMAND' },
          { type: 'scene', obj: 'Wait for the field to drop', actions: [['door', 'field'], ['wait', 0.6]] },
          { type: 'clear', obj: 'Storm the bridge', trigger: [0, 80, 5], say: [{ d: 'k2/351nar.gotocut1', who: 'Goto (comm)', e: [4, 5, 8] }],
            spawn: [['gotoDroid', -1.7, 90.3], ['gotoDroid', 2, 92], ['gotoDroid', 0.2, 93.5], ['gotoSphere', -1.5, 95]] },
          { type: 'interact', obj: 'Shut down the cloak and the docking clamps', at: [0.2, 109], r: 3.5, label: 'BRIDGE' },
          { type: 'clear', obj: 'Fight back to the Ebon Hawk', trigger: [44, -7.4, 6],
            spawn: [['gand', 58.8, -6], ['trandoshan', 57.3, -8.4], ['gand', 52.7, -8.1], ['gotoSphere', 62, -3]] },
          { type: 'exit', obj: 'Get off this ship', at: [68.3, 15], r: 3 },
        ],
      },
      {
        map: 'k2/303nar', title: 'Nar Shaddaa: The Hidden Master', at: [-71, 36.5], face: [1, 0.2], allies: [],
        cast: [person('zezkai_c', 'n_commm', [-65.3, 37.8], [-1, 0], { head: 'k2/n_zezkaiellh', tex: 'k2/n_commm01' })],
        steps: [
          { type: 'scene', obj: 'Speak to Zez-Kai Ell', exit: true,
            actions: [['spawn', 'zezkai_c'], ['face', 'zezkai_c', 'player'],
              ['say', [{ d: 'k2/303nar.zezkaiel', who: ZK, e: [2, 3, 6, 45, 46, 47, 48, 50, 51, 52, 53, 55, 58, 59, 60, 65, 144, 145] }]]] },
        ],
      },
    ],
  },

  // Onderon's jungle moon (401, 402)
  dxunJungle: {
    ...K2S, name: 'Dxun: Jungle', blurb: 'A blockade over Onderon, and a forced landing on its jungle moon',
    music: 'k2/mus_bat_400.mp3', par: 720,
    parts: [
      {
        map: 'k2/401dxn', title: 'Dxun: Jungle Landing', at: [-117.2, -143.8], face: [0.83, 0.56], allies: ['kreiaAlly', 'miraAlly'], people: ['dezanti', 'duros_bh'],
        steps: [
          { type: 'clear', obj: 'Find a way through the jungle', trigger: [-55, -130, 7],
            spawn: [['cannok', -44.3, -124.7], ['cannok', -46.6, -125], ['cannok', -43.5, -121.5]] },
          { type: 'clear', obj: 'Drive off the maalraas', trigger: [10, -138, 8],
            spawn: [['maalraas', 18.1, -143.2], ['maalraas', 25.1, -138.2], ['maalraas', 32.7, -137.8]] },
          { type: 'clear', obj: 'Find out whose droids these are', trigger: [38, -98, 8],
            spawn: [['zhugDroid', 47.6, -94.8], ['cannok', 51.3, -92], ['cannok', 54.8, -91.9]] },
          { type: 'clear', obj: 'Break the droids’ patrol', trigger: [64, -42, 7],
            spawn: [['zhugDroid', 58.6, -16.6], ['cannok', 66.1, -9], ['cannok', 66, -12.9], ['cannok', 61, -14.1]] },
          { type: 'clear', obj: 'Push on to the north', trigger: [40, 23, 7],
            spawn: [['zhugDroid', 23, 38.6], ['cannok', 34, 33.9], ['cannok', 30.5, 36.7]] },
          { type: 'scene', obj: 'See who is waiting by the wreck', trigger: [-22, 32.5, 4.5],
            actions: [['face', 'dezanti', 'player'], ['say', [{ d: 'k2/dezanti', own: DZ, e: [0, 1, 5, 11, 12, 13, 9] }]]] },
          { type: 'boss', obj: 'Beat Dezanti Zhug and his brothers', boss: 'dezanti', fromNpc: 'dezanti', at: [-28.2, 39.4], trigger: [-22, 32.5, 60],
            spawn: [['zhug', -24.5, 43.5], ['zhug', -32.4, 35.5]] },
          { type: 'exit', obj: 'Go deeper into the jungle', at: [1.5, 92], r: 3 },
        ],
      },
      {
        map: 'k2/402dxn', title: 'Dxun: Deep Jungle', at: [14.3, -96], face: [0, 1], allies: ['kreiaAlly', 'miraAlly'],
        cast: [person('mandalorian_sentry', 'n_mandalorian', [19.2, 28], [0, -1], { tex: 'k2/n_mandalorian02' }),
          person('mand_fr1', 'n_mandalorian', [13.9, 27.6], [0.2, -1]), person('mand_fr2', 'n_mandalorian', [22.2, 26.6], [-0.4, -1])],
        steps: [
          { type: 'clear', obj: 'Follow the old trail', trigger: [12, -76, 6], spawn: [['cannok', 12, -62.1], ['cannok', 8.9, -66.5], ['cannok', 14.6, -65]] },
          { type: 'clear', obj: 'Get past the ruined cache', trigger: [32, -56, 8], spawn: [['maalraas', 37.1, -50.6], ['maalraas', 49.7, -52.7]] },
          { type: 'clear', obj: 'Clear the trail', trigger: [33, -30, 7], spawn: [['maalraas', 36.8, -17.5], ['maalraas', 35.3, -21.2], ['maalraas', 39.5, -19]] },
          { type: 'scene', obj: 'Go on to the clearing', trigger: [19, 20.5, 4.5], exit: true,
            actions: [['spawn', 'mandalorian_sentry'], ['spawn', 'mand_fr1'], ['spawn', 'mand_fr2'], ['face', 'mandalorian_sentry', 'player'],
              ['say', [{ d: 'k2/sentry', who: MS, e: [3] }, { d: 'k2/sentry', who: MI, e: [4] }, { d: 'k2/sentry', who: MS, e: [6, 13, 22] }, { d: 'k2/sentry', who: KR, e: [23] }]],
              ['say', [{ d: 'k2/sentry', who: MS, e: [16] }]]] },
        ],
      },
    ],
  },

  // the Mandalorian camp (403): Mandalore has a shuttle that can reach Onderon, for someone who has earned it
  dxunCamp: {
    ...K2S, name: 'Dxun: Mandalorian Camp', blurb: 'Mandalore has the only shuttle to Onderon. Earn a seat the Mandalorian way',
    music: 'k2/mus_bat_400.mp3', par: 720,
    parts: [
      {
        map: 'k2/403dxn', title: 'Dxun: Mandalorian Camp', at: [-33.9, 29.4], face: [0, 1], allies: ['kreiaAlly', 'miraAlly'], people: true,
        steps: [
          { type: 'scene', obj: 'Speak to the leader of the Mandalorians', trigger: [-57.8, 67.5, 4], exit: true,
            actions: [['face', 'g_mandalore', 'player'], ['say', [{ d: 'k2/mandalor', who: MD, e: [40, 41, 44, 45, 46] }]]] },
        ],
      },
      {
        map: 'k2/402dxn', title: 'Dxun: The Zakkeg', at: [8.9, 51], face: [0, -1], allies: ['kreiaAlly', 'miraAlly'], people: ['kumus'],
        steps: [
          { type: 'clear', obj: 'Find the missing Mandalorian', trigger: [40, 127, 7], spawn: [['boma', 28.1, 138.6], ['boma', 25.8, 141.9], ['boma', 31, 130]] },
          { type: 'scene', obj: 'Speak to Kumus', trigger: [36.5, 131, 4.5], actions: [['face', 'kumus', 'player'], ['say', [{ d: 'k2/402dxn.kumus', own: 'Kumus', e: [6, 7, 8] }]]] },
          { type: 'clear', obj: 'Follow the beasts’ trail', trigger: [76, 112, 8], spawn: [['maalraas', 86.7, 114.1], ['maalraas', 89.6, 106.5], ['maalraas', 84, 104]] },
          { type: 'clear', obj: 'Fight through the bomas’ ground', trigger: [86, 78, 7], spawn: [['boma', 86, 66], ['boma', 92, 60], ['cannok', 77.4, 66.8]] },
          { type: 'clear', obj: 'Close in on the zakkeg’s territory', trigger: [106, -30, 8], spawn: [['boma', 117.5, -44.5], ['boma', 115, -40.2]] },
          { type: 'boss', obj: 'Kill the zakkeg', boss: 'zakkeg', at: [105.6, -92], trigger: [92, -84, 7] },
          { type: 'scene', obj: 'Take the news back to the camp', exit: true, actions: [['wait', 2.4]] },
        ],
      },
      {
        map: 'k2/403dxn', title: 'Dxun: The Battle Circle', at: [-33.9, 29.4], face: [0, 1], allies: ['kreiaAlly'], people: true,
        steps: [
          { type: 'scene', obj: 'Come back to the camp', trigger: [-29.5, 35, 4.5],
            actions: [['face', 'g_gate_guard', 'player'], ['say', [{ d: 'k2/gategrd', who: 'Gate Guard', e: [0, 1] }]]] },
          { type: 'scene', obj: 'Go to the battle circle', trigger: [-20, 124.5, 4],
            actions: [['face', 'npc_mandy_sarge', 'player'], ['say', [{ d: 'k2/sarge', own: KX, e: [1, 13, 16, 15] }]]] },
          { type: 'boss', obj: 'Beat the champion', boss: 'bralor', fromNpc: 'npc_bralor', at: [-19.9, 133.9], trigger: [-20, 124.5, 60],
            then: [{ d: 'k2/sarge', who: KX, e: [64, 66, 67] }] },
          { type: 'scene', obj: 'Tell Mandalore', trigger: [-57.8, 67.5, 4],
            actions: [['face', 'g_mandalore', 'player'], ['say', [{ d: 'k2/mandalor', who: MD, e: [35, 34, 19, 20, 22] }]], ['wait', 0.6],
              ['say', [{ d: 'k2/sith_att', who: KR, e: [13, 14, 15, 16] }]]] },
          { type: 'clear', obj: 'The Sith have found the camp: hunt them down', join: [['mandaloreAlly', -61.3, 63.5]],
            spawn: [['sithAssassinD', -42, 78.9], ['sithAssassinD', -47.7, 66.8], ['sithAssassinD', -45.7, 54.8]] },
          { type: 'clear', obj: 'Clear the gate', trigger: [-38, 52, 7],
            spawn: [['sithAssassinD', -40.2, 40.7], ['sithAssassinD', -37.4, 39.7], ['sithAssassinD', -38.4, 43], ['sithAssassinD', -47.3, 36]] },
          { type: 'clear', obj: 'Save the Mandalorians by the battle circle', trigger: [-33, 106, 8],
            spawn: [['sithAssassinD', -32, 127.3], ['sithAssassinD', -35.1, 134.3], ['sithAssassinD', -11.8, 117.6], ['sithAssassinD', -7.9, 120.7], ['sithAssassinD', -10.9, 133.5]] },
          { type: 'scene', obj: 'Get to the shuttle', trigger: [13.5, 149, 5], exit: true,
            actions: [['say', [{ d: 'k2/sith_att', who: MD, e: [10, 11, 12] }]]] },
        ],
      },
    ],
  },

  // Iziz, the walled city: the spaceport (501), the merchant quarter (502), the western square (512) and
  // the cantina (503), where Master Kavar slips out of the palace to meet her
  ondIziz: {
    ...K2S, name: 'Onderon: Iziz', blurb: 'A city on the edge of civil war, and a Jedi Master hidden in its palace',
    music: 'k2/mus_bat_500.mp3', par: 780,
    parts: [
      {
        map: 'k2/501ond', title: 'Iziz: Spaceport', at: [-41.8, 118.9], face: [0.71, -0.71], allies: ['mandaloreAlly', 'kreiaAlly'], people: true, skip: ['boma_frenzy'],
        steps: [
          { type: 'scene', obj: 'Step out of the shuttle', trigger: [-36, 114.5, 4], actions: [['say', [{ d: 'k2/501_mand', who: MD, e: [1, 3, 5] }]]] },
          { type: 'scene', obj: 'Report to the port master', trigger: [-19.6, 105.5, 3.5],
            actions: [['face', 'port_master', 'player'], ['say', [{ d: 'k2/portmstr', who: 'Port Master', e: [1, 2, 3, 6, 7, 8, 11] }]]] },
          { type: 'clear', obj: 'See what is happening at the beast pens', trigger: [5.8, 76, 4.5], spawn: [['boma', 14.9, 68.4], ['boma', 9, 64]] },
          { type: 'scene', obj: 'Speak to the beast rider', trigger: [9.5, 70.5, 4],
            actions: [['face', 'beast_rider', 'player'], ['say', [{ d: 'k2/beastrdr', who: 'Beast Rider', e: [5, 6, 9, 10] }]]] },
          { type: 'scene', obj: 'Get past the checkpoint', trigger: [6.4, 93.6, 4],
            actions: [['face', 'cp_guard', 'player'], ['say', [{ d: 'k2/cp_guard', who: 'Checkpoint Guard', e: [3, 4, 6, 8, 12] }]]] },
          { type: 'exit', obj: 'Enter the merchant quarter', at: [17.4, 98.8], r: 3 },
        ],
      },
      {
        map: 'k2/502ond', title: 'Iziz: Merchant Quarter', at: [7.7, -45.9], face: [0, 1], allies: ['mandaloreAlly', 'kreiaAlly'], people: true,
        cast: [person('tobin', 'n_ondoffm1', [57.2, -45.3], [-0.3, -0.5], { head: 'k2/n_coltobinh' }), person('vaklu', 'n_ondoffm1', [55.9, -46.7], [0.5, 0.5], { head: 'k2/n_genvakluh' })],
        steps: [
          { type: 'scene', obj: 'Walk into the city', trigger: [8, -40, 4],
            actions: [['spawn', 'tobin'], ['spawn', 'vaklu'], ['say', [{ d: 'k2/cs_vak_1', shots: true, e: [0, 1, 2, 3, 4, 8, 6] }]], ['remove', 'tobin'], ['remove', 'vaklu']] },
          { type: 'exit', obj: 'Cross the quarter to the western square', at: [-1.9, 27], r: 3 },
        ],
      },
      {
        map: 'k2/512ond', title: 'Iziz: Western Square', at: [-4.4, 25.7], face: [-0.83, 0.56], allies: ['mandaloreAlly', 'kreiaAlly'], people: true,
        skip: ['thug_melee', 'thug_gun', 'thug_grenade'],
        cast: [person('dhagon', 'n_commm', [-87.1, 56], [0.2, 1], { head: 'k2/old_b_m' })],
        steps: [
          { type: 'scene', obj: 'Look for Mandalore’s friend', trigger: [-8.6, 28.4, 3], actions: [['face', 'th_lead', 'player'], ['say', [{ d: 'k2/th_lead', who: 'Thug Leader', e: [3, 4, 5, 6] }]]] },
          { type: 'clear', obj: 'Deal with the bounty hunters', trigger: [-8.6, 28.4, 60], from: [['izizThug', 'th_lead']],
            spawn: [['izizBlade', -15.4, 36.8], ['izizBlade', -14.1, 33.2], ['izizThug', -14.6, 27.9], ['izizThug', -16.9, 35.8], ['izizBlade', -11.1, 32.6]] },
          { type: 'clear', obj: 'Cross the square', trigger: [-29, 31, 5],
            spawn: [['izizHunter', -37.5, 28], ['izizHunterF', -35.7, 26.2], ['izizRodian', -39.1, 23.7], ['izizAqualish', -41.7, 26.5]] },
          { type: 'scene', obj: 'Find Dhagon Ghent’s office', trigger: [-87, 59.5, 3.5],
            actions: [['spawn', 'dhagon'], ['face', 'dhagon', 'player'], ['say', [{ d: 'k2/dhagon', who: DG, e: [30, 31, 0] }]], ['wait', 1.2], ['say', [{ d: 'k2/dhagon', who: DG, e: [11, 12] }]]] },
          { type: 'exit', obj: 'Meet him in the cantina', at: [-73.3, 4.6], r: 3 },
        ],
      },
      {
        map: 'k2/503ond', title: 'Iziz: The Cantina', at: [142.9, 110], face: [-1, 0], allies: ['mandaloreAlly', 'kreiaAlly'], people: true,
        cast: [person('kavar', 'pmbnm', [117.5, 107.4], [1, 0], { head: 'k2/n_mastkavarh', tex: 'k2/pfbn06' }),
          person('col_tobin', 'pmbfm', [125.1, 109.8], [-1, 0], { head: 'k2/n_coltobinh', tex: 'k2/pmbf02' })],
        steps: [
          { type: 'scene', obj: 'Find Master Kavar', trigger: [121, 108.6, 4],
            actions: [['spawn', 'kavar'], ['face', 'kavar', 'player'], ['say', [{ d: 'k2/503ond.kavar', own: KV, e: [20, 21, 22, 23, 24, 25, 26, 27] }]],
              ['spawn', 'col_tobin'], ['face', 'col_tobin', 'player'], ['say', [{ d: 'k2/503ond.kavar', own: KV, e: [0, 1, 2, 3, 4] }]], ['remove', 'kavar'],
              ['say', [{ d: 'k2/503ond.kavar', own: KV, e: [5, 7] }]], ['remove', 'col_tobin']] },
          { type: 'clear', obj: 'Fight off Tobin’s men',
            spawn: [['vakluBlade', 127, 111], ['vakluBlade', 127.2, 107.1], ['vakluTroop', 130.7, 113.6], ['vakluTroop', 131, 106.5], ['vakluTroop', 132.5, 112.5]] },
          { type: 'exit', obj: 'Get out of the cantina', at: [145.6, 109.7], r: 3 },
        ],
      },
      {
        map: 'k2/512ond', title: 'Iziz: The Way Out', at: [-73.3, 12.3], face: [0, 1], allies: ['mandaloreAlly', 'kreiaAlly'],
        steps: [
          { type: 'clear', obj: 'Get back across the square', trigger: [-58, 25, 6],
            spawn: [['izizRodian', -47.9, 19.8], ['izizThug', -48.3, 21.7], ['izizBlade', -48.4, 24], ['izizBlade', -52, 28]] },
          { type: 'clear', obj: 'Break through Vaklu’s troops', trigger: [-24, 33.5, 5],
            spawn: [['vakluTroop', -13.6, 27.5], ['vakluBlade', -12.2, 25.6], ['vakluTroop', -10.2, 27], ['vakluBlade', -15, 31]] },
          { type: 'exit', obj: 'Go back to the merchant quarter', at: [2.8, 22.2], r: 3 },
        ],
      },
      {
        map: 'k2/502ond', title: 'Iziz: Back to the Shuttle', at: [-0.9, 22], face: [1, 0], allies: ['mandaloreAlly', 'kreiaAlly'],
        steps: [
          { type: 'clear', obj: 'Fight through the riot guard', trigger: [8, 15, 6], say: [{ d: 'k2/end_mark', who: 'Vaklu Loyalist', e: [0] }],
            spawn: [['vakluBlade', 20, 14], ['vakluBlade', 22, 17], ['vakluTroop', 26, 16]] },
          { type: 'clear', obj: 'Break up the ambush in the market', trigger: [36, 12, 6],
            spawn: [['vakluTroop', 47.9, 16.7], ['vakluTroop', 50.8, 16.6], ['vakluBlade', 46.1, 21.9], ['vakluBlade', 49.4, 9]] },
          { type: 'clear', obj: 'Get to the turret tower', trigger: [49, -12, 6],
            spawn: [['vakluTroop', 38.3, -16.5], ['turretB', 42.7, -38], ['vakluBlade', 45, -22]] },
          { type: 'interact', obj: 'Shut down the city’s turrets', at: [37.6, -25.6], r: 2.8, label: 'TURRET TOWER' },
          { type: 'clear', obj: 'Clear the spaceport gate', trigger: [14, -38, 6],
            spawn: [['vakluTroop', 5.3, -44], ['vakluTroop', 8.2, -49], ['vakluBlade', 5.9, -40], ['vakluBlade', 10.4, -45]] },
          { type: 'scene', obj: 'Run for the shuttle', trigger: [6, -56, 4], exit: true, actions: [['say', [{ d: 'k2/end_mand', who: MD, e: [0, 1] }]]] },
        ],
      },
      {
        map: 'k2/403dxn', title: 'Dxun: A New Ally', at: [25.3, 153.6], face: [-1, 0], allies: ['kreiaAlly'],
        cast: [person('mand', 'p_mandalorebb', [19, 152.4], [1, 0.1])],
        steps: [
          { type: 'scene', obj: 'Speak to Mandalore', exit: true,
            actions: [['spawn', 'mand'], ['face', 'mand', 'player'], ['say', [{ d: 'k2/mand_cs2', who: MD, e: [0, 1, 2, 3, 5, 6, 7] }]]] },
        ],
      },
    ],
  },
};
