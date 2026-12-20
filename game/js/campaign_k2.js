// KOTOR 2 (The Sith Lords) campaigns: fighters, areas, speakers and chapters, from waking up on Peragus
// to leaving Telos. The format is campaign.js's (see its header). Everything comes from the KOTOR 2
// install under k2/... names (setup.ps1, kotor2 step). Fights stand where KOTOR 2 has them: creatures
// in the modules' .git, the spawn points of their encounters, or the waypoints their scripts use.
// Conversation nodes: { d: 'k2/<dlg>' } or, when two modules share a name, { d: 'k2/<module>.<dlg>' }.
// `who` names every line of the item; `own` only the lines of the conversation's owner (the .dlg
// leaves those blank), for conversations between several people.
import { FIGHTERS } from './boss.js';

export const PISTOL = [{ clip: 'b5a1', hit: 0.45, speed: 1.2 }, { clip: 'b5a2', hit: 0.45, speed: 1.2 }];
export const RIFLE = [{ clip: 'b7a1', hit: 0.45, speed: 1.1 }, { clip: 'b7a2', hit: 0.45, speed: 1.1 }];
export const CREATURE_GUN = [{ clip: 'b0a1', hit: 0.5, speed: 1 }, { clip: 'b0a2', hit: 0.5, speed: 1 }];
export const claws = (dmg) => [{ clip: 'g0a1', hit: 0.5, dmg, speed: 1 }, { clip: 'g0a2', hit: 0.5, dmg, speed: 1 }];

// ---------------------------------------------------------------- fighters
const F = {
  // Peragus (g_assassindrd00x, Droid_Mining_Mark_One: c_mk1_drd, own rig): the mining droids turned on the
  // station's crew, a cutter up close or a mining laser; the excavators are the Mark II (g_droid_mine_0x)
  miningDroid: { name: 'Mining Droid', body: 'k2/c_mk1_drd', anim: 'k2/anim_mk1_drd', hp: 110, walk: 2.1, armor: true,
    dmgMul: 0.65, cool: 0.9, reach: 2.0, chest: 0.9, radius: 0.7, attacks: claws(9) },
  excavator: { name: 'Excavator Droid', body: 'k2/c_mk2_drd', anim: 'k2/anim_mk2_drd', hp: 170, walk: 1.9, armor: true,
    dmgMul: 0.75, cool: 0.9, reach: 2.2, chest: 1.1, radius: 0.8, attacks: claws(11),
    ranged: { range: 13, shots: 1, attacks: CREATURE_GUN } },
  // the HK-50 assassin droids (p_hk48...: p_hk47 with the c_hk50 skin, own clips)
  hk50: { name: 'HK-50', body: 'k2/p_hk47', tex: 'k2/c_hk50', anim: 'k2/anim_hk50', weapon: 'w_blstrrfl_001', hp: 190, walk: 2.4, armor: true,
    dmgMul: 0.8, cool: 0.7, attacks: [{ clip: 'g8a1', hit: 0.5, dmg: 9, speed: 1 }], ranged: { range: 16, shots: 1, attacks: RIFLE } },
  // Sith assassins (n_sithsoldier001: n_darkjlowm on the Harbinger; quarterstaffs)
  sithAssassin: { name: 'Sith Assassin', body: 'k2/n_darkjlowm', head: 'k2/n_darkjh01', anim: 'anim_male', weapon: 'w_qtrstaff_001',
    cloak: true, hp: 115, walk: 2.6, dmgMul: 0.7, cool: 0.7 },
  // gun emplacements (c_turret01 / c_turret03). `fixed`: they never leave their spot
  turret: { name: 'Gun Turret', body: 'k2/c_turret03', anim: 'k2/anim_turret03', hp: 90, walk: 0, fixed: true, dmgMul: 0.6, cool: 1,
    chest: 1.0, radius: 0.7, attacks: [], ranged: { range: 22, shots: 1, attacks: [{ clip: 'b0a1', hit: 0.4, speed: 1 }] } },
  // Citadel Station: the killer in Batu Rem's uniform (n_202_rem)
  batuRem: { name: 'BATU REM', body: 'k2/n_repsold', head: 'k2/comm_w_m', tex: 'k2/n_tsfoff01', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    hp: 360, walk: 2.3, boss: true, armor: true, dmgMul: 0.65, cool: 0.8, ranged: { range: 12, shots: 1, attacks: PISTOL } },
  // the Exchange: Loppak Slusk (n_quarren), Luxa (n_203_luxa), her Gamorreans
  slusk: { name: 'LOPPAK SLUSK', body: 'k2/n_quarren', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    hp: 480, walk: 2.2, boss: true, armor: true, dmgMul: 0.85, cool: 0.55, ranged: { range: 14, shots: 2, attacks: PISTOL } },
  luxa: { name: 'LUXA', body: 'k2/n_twilekf', head: 'k2/n_lala_xuh', tex: 'k2/n_lala_xua01', anim: 'anim_female', weapon: 'w_blstrpstl_001',
    hp: 480, walk: 2.5, boss: true, armor: true, dmgMul: 0.85, cool: 0.5, ranged: { range: 14, shots: 1, attacks: PISTOL } },
  exchGamorrean: { name: 'Gamorrean Guard', body: 'k2/c_gammorean', anim: 'k2/anim_gammorean', hp: 140, walk: 2.2, armor: true, dmgMul: 0.75,
    cool: 0.9, reach: 2.2, chest: 1.4, radius: 0.8, attacks: claws(10) },
  // war droids (c_drdwar, skin 02): the Exchange's and the mercenaries' (c_drdbdygrd, 203_merc003, 233_warbot)
  warbot: { name: 'War Droid', body: 'k2/c_drdwar', tex: 'k2/c_drdwar02', anim: 'k2/anim_drdwar', hp: 170, walk: 2.0, armor: true, dmgMul: 0.75,
    cool: 1, chest: 1.2, radius: 0.8, attacks: [{ clip: 'g0a1', hit: 0.6, dmg: 9, speed: 1 }], ranged: { range: 14, shots: 1, attacks: CREATURE_GUN } },
  // the mercenaries hired against the Ithorians: melee ones, and their leaders (203_merc005, 233_mercc)
  mercBlade: { name: 'Mercenary', body: 'k2/pfbgm', head: 'k2/pfhc05', tex: 'k2/pfbg01', anim: 'anim_female', weapon: 'w_vbroswrd_001',
    hp: 120, walk: 2.4, armor: true, dmgMul: 0.7, cool: 0.8 },
  mercLeader: { name: 'MERCENARY LEADER', body: 'k2/pmbdm', head: 'k2/pmhc03', tex: 'k2/pmbd04', anim: 'anim_male', weapon: 'w_hvyblstr_001',
    hp: 520, walk: 2.4, boss: true, armor: true, dmgMul: 0.85, cool: 0.5, ranged: { range: 14, shots: 2, attacks: PISTOL } },
  mercCaptain: { name: 'MERCENARY CAPTAIN', body: 'k2/pmbgm', head: 'k2/pmhb09', tex: 'k2/pmbg06', anim: 'anim_male', weapon: 'w_blstrrfl_001',
    hp: 600, walk: 2.2, boss: true, armor: true, dmgMul: 0.9, cool: 0.5, ranged: { range: 16, shots: 2, attacks: RIFLE } },
  // the surface of Telos: cannoks, the mercenaries' sentry droids
  cannok: { name: 'Cannok', body: 'k2/c_cannok', anim: 'k2/anim_cannok', hp: 80, walk: 2.9, dmgMul: 0.6, cool: 0.8,
    reach: 1.9, chest: 0.8, radius: 0.7, attacks: claws(8) },
  sentryDroid: { name: 'Sentry Droid', body: 'k2/c_drdsentry', tex: 'k2/c_drdtelsentry', anim: 'k2/anim_drdsentry', hp: 190, walk: 2.0, armor: true,
    dmgMul: 0.75, cool: 0.8, chest: 1.2, attacks: [], ranged: { range: 16, shots: 2, attacks: CREATURE_GUN } },
  // the old military base: its droids (g_drdtelmil00x, c_drdmkone) and the tank droid guarding the shuttle
  milDroid: { name: 'Military Droid', body: 'k2/c_drdmkone', tex: 'k2/c_drdtelmil', anim: 'k2/anim_drdmkone', hp: 130, walk: 2.1, armor: true,
    dmgMul: 0.7, cool: 0.85, reach: 1.9, chest: 0.9, radius: 0.7, attacks: claws(9), ranged: { range: 14, shots: 1, attacks: CREATURE_GUN } },
  tankDroid: { name: 'TANK DROID', body: 'k2/c_tankdroid', anim: 'k2/anim_tankdroid', hp: 950, walk: 1.8, boss: true, armor: true,
    reach: 3.2, chest: 1.6, radius: 1.6, dmgMul: 0.95, cool: 0.7, attacks: claws(14), ranged: { range: 18, shots: 2, attacks: CREATURE_GUN } },
  // the polar academy: Atris's Echani handmaidens on the sparring mat (p_handmaiden009: bare hands; the
  // five together with quarterstaffs). They pull their blows
  echani: { name: 'Echani Handmaiden', body: 'k2/p_handmaidenbb', anim: 'anim_female', hp: 200, walk: 2.7, armor: true, dmgMul: 0.5, cool: 0.5 },

  // teammates
  // after the Harbinger she has one hand (Sion took the other, 153har): p_kreia1hbb, as KOTOR's own creatures (appearance 627)
  kreiaAlly: { name: 'Kreia', body: 'k2/p_kreia1hbb', anim: 'anim_female', weapon: 'w_shortswrd_001', ally: true, walk: 2.3, allyDmg: 11, cool: 0.6 },
  // party members who roll: his own rig and gun (no weapon in the hand)
  t3Ally: { name: 'T3-M4', body: 'k2/p_t3m4', anim: 'k2/anim_t3m4', ally: true, walk: 2.6, allyDmg: 8, cool: 0.6, muzzle: 0.75, chest: 0.6,
    ranged: { range: 12, attacks: [{ clip: 'b5a1', hit: 0.45, speed: 1.1 }, { clip: 'b5a2', hit: 0.45, speed: 1.1 }] } },
  attonAlly: { name: 'Atton Rand', body: 'k2/p_attonbb', head: 'k2/p_attonh', anim: 'anim_male', weapon: 'w_blstrpstl_001',
    ally: true, walk: 2.5, allyDmg: 9, cool: 0.4, ranged: { range: 13, attacks: PISTOL } },
  // unarmed (user): he fights with his fists, the powered arm among them
  baodurAlly: { name: 'Bao-Dur', body: 'k2/p_baodurbb', head: 'k2/p_baodurh', anim: 'anim_male',
    ally: true, walk: 2.4, allyDmg: 12, cool: 0.5 },
};
F.miningDroidL = { ...F.miningDroid, hp: 90, ranged: { range: 13, shots: 1, attacks: CREATURE_GUN } };
F.miningDroidB = { ...F.miningDroid, tex: 'k2/c_mk1_drd01' };
F.miningDroidC = { ...F.miningDroidL, tex: 'k2/c_mk1_drd02' };
F.excavatorB = { ...F.excavator, tex: 'k2/c_mk2_drd01' };
F.excavatorC = { ...F.excavator, tex: 'k2/c_mk2_drd02' };
F.hk50Boss = { ...F.hk50, hp: 560, boss: true, dmgMul: 0.9, cool: 0.5, ranged: { ...F.hk50.ranged, shots: 2 } };
F.turretB = { ...F.turret, body: 'k2/c_turret01', anim: 'k2/anim_turret01' };
F.echaniStaff = { ...F.echani, weapon: 'w_qtrstaff_001', hp: 150, cool: 0.9 };
// Citadel Station before the gear comes back (user): Atton and Kreia fight with their hands too
F.attonBare = { ...F.attonAlly, weapon: undefined, ranged: undefined, allyDmg: 7, cool: 0.6 };
F.kreiaBare = { ...F.kreiaAlly, weapon: undefined, allyDmg: 8 };
F.kreiaAlly2h = { ...F.kreiaAlly, body: 'k2/p_kreiabb' }; // both hands: Peragus and the Harbinger, until Sion's blow
// the toughs in front of the cantina (202tel's durothug, the Exchange's warning), fists only
F.durosThug = { name: 'Duros Thug', body: 'k2/n_duros', tex: 'k2/n_duros04', anim: 'anim_male', hp: 130, walk: 2.5, dmgMul: 0.55, cool: 0.8 };
F.brawler = { name: 'Thug', body: 'k2/n_commm', head: 'k2/comm_a_m', tex: 'k2/n_commm06', anim: 'anim_male', hp: 95, walk: 2.5, dmgMul: 0.5, cool: 0.85 };
Object.assign(FIGHTERS, F);

// enemy kinds (main.js ENEMY_KINDS): the fighters above, and the gunmen who move like the Sith troopers
export const gun = (body, head, tex, g, hp) => ({ ranged: { body: 'k2/' + body, head: head && 'k2/' + head, tex: tex && 'k2/' + tex, gun: g, hp } });
export const K2_KINDS = {
  ...Object.fromEntries(Object.entries(F).filter(([, f]) => !f.ally && !f.boss).map(([k]) => [k, { melee: k }])),
  sithTrooper2: gun('n_sithsoldier', null, null, 'w_blstrrfl_001', 100),
  sithBoarder: gun('n_sithsoldier', null, null, 'w_blstrrfl_001', 60), // aboard the Ebon Hawk (005ebo: weak, many)
  // dock thugs (g_201thug*), Exchange toughs (g_exthg, g_exlta)
  thugA: gun('n_commm', 'comm_a_m', 'n_commm06', 'w_blstrpstl_001', 75),
  thugW: gun('n_commm', 'comm_w_m', 'n_commm06', 'w_hvyblstr_001', 85),
  thugF: gun('n_commf', 'comm_a_f', 'n_commf09', 'w_hvyblstr_001', 75),
  thugRodian: gun('n_rodian', null, 'n_rodian04', 'w_blstrpstl_001', 85),
  // the two killers from the cells next to the Exile's (rod_killer, dev_killer), met again on the surface
  rodKiller: gun('n_rodian', null, 'n_rodian04', 'w_blstrpstl_001', 180),
  devKiller: gun('n_commm', 'n_devh', 'n_commm06', 'w_blstrpstl_001', 180),
  czerkaGuard: gun('n_czerkaoff', 'comm_w_m', null, 'w_blstrrfl_001', 95),
  // mercenaries (203_merc*, g_mandalor00x)
  merc: gun('pmbgm', 'comm_a_m', 'pmbg01', 'w_blstrrfl_001', 105),
  mercB: gun('pmbgm', 'comm_b_m', 'pmbg01', 'w_blstrrfl_001', 105),
  mercF: gun('pfbgm', 'comm_w_f', 'pfbg01', 'w_blstrrfl_001', 100),
  mercScout: gun('pmbfm', 'pmha05', 'pmbf08', 'w_blstrrfl_001', 110),
  mercHeavy: gun('pmbfm', 'pmha06', 'pmbf08', 'w_rptnblstr_001', 140),
};

// areas (main.js MAPS)
export const DARK = { bg: 0x07080b, fog: [35, 130] }, STATION = { bg: 0x0b0d12, fog: [45, 190] }, SURFACE = { bg: 0x8d9c96, fog: [70, 330] };
export const K2_MAPS = {
  'k2/101per': { name: 'KOTOR 2: Peragus Administration', ...DARK },
  'k2/102per': { name: 'KOTOR 2: Peragus Mining Tunnels', bg: 0x0c0907, fog: [30, 130] },
  'k2/103per': { name: 'KOTOR 2: Peragus Fuel Depot', ...DARK },
  'k2/104per': { name: 'KOTOR 2: Peragus Asteroid Exterior', bg: 0x020206, fog: [90, 420] },
  'k2/105per': { name: 'KOTOR 2: Peragus Dormitories', ...DARK },
  'k2/106per': { name: 'KOTOR 2: Peragus Hangar Bay', ...DARK },
  'k2/107per': { name: 'KOTOR 2: Peragus Hangar', ...DARK },
  'k2/151har': { name: 'KOTOR 2: Harbinger Command Deck', ...DARK },
  'k2/152har': { name: 'KOTOR 2: Harbinger Crew Quarters', ...DARK },
  'k2/153har': { name: 'KOTOR 2: Harbinger Engine Deck', ...DARK },
  'k2/201tel': { name: 'KOTOR 2: Citadel Station Docks', ...STATION },
  'k2/202tel': { name: 'KOTOR 2: Citadel Station Entertainment', ...STATION },
  'k2/203tel': { name: 'KOTOR 2: Citadel Station Residential East', ...STATION },
  'k2/204tel': { name: 'KOTOR 2: Citadel Station Residential West', ...STATION },
  'k2/208tel': { name: 'KOTOR 2: Bumani Exchange', ...STATION },
  'k2/209tel': { name: 'KOTOR 2: Czerka Offices', ...STATION },
  'k2/231tel': { name: 'KOTOR 2: Telos Restoration Zone', ...SURFACE },
  'k2/232tel': { name: 'KOTOR 2: Telos Military Base', ...DARK },
  'k2/233tel': { name: 'KOTOR 2: Telos Czerka Site', ...SURFACE },
  'k2/261tel': { name: 'KOTOR 2: Telos Polar Plateau', bg: 0xb9c6d2, fog: [70, 560] }, // far: the peaks 230 m out faded into pale slabs at 260 (user)
  'k2/262tel': { name: 'KOTOR 2: Secret Academy', bg: 0x10141a, fog: [45, 190] },
};

// KF: a voice in the Exile's head, nobody to point the camera at; ATC: over the station's comm
export const KF = 'Kreia (through the Force)', KR = 'Kreia', AT = 'Atton Rand', ATC = 'Atton Rand (comm)', HK = 'HK-50', BD = 'Bao-Dur';
const GR = 'Lieutenant Grenn', HB = 'Chodo Habat', EC = 'Echani Handmaiden';
export const K2_SPEAKERS = {
  atton: AT, kreia: KR, baodur: BD, t3m4: 'T3-M4', remote: 'Remote', darthsion: 'Darth Sion', hk501: HK, hk502: HK, hk503: HK, '232_hk501': HK, '232_hk502': HK, '232_hk503': HK,
  repcapt: 'Harbinger Captain', '201_gren': GR, '202_gren': GR, '203_gren': GR, grennph: GR, '202_rem': 'Batu Rem', '202_tsf1': 'TSF Officer',
  '202_tsf2': 'TSF Officer', '203_tsf2': 'TSF Officer', '203_moza': 'Moza', '204_habat': HB, '203_luxa': 'Luxa', exthugl1: 'Exchange Enforcer',
  computerpanel: 'Terminal', handmaiden: 'Handmaiden', atris: 'Atris',
};

// ---------------------------------------------------------------- people the modules' scripts spawn (part field `cast`)
// pos without a height: life.js puts them on the floor there
export const person = (tag, model, pos, face, more = {}) => ({ resref: tag, tag, fac: 2, model: 'k2/' + model, female: false, creature: false, mode: 'idle', pos, face, ...more }); // idle: they stay where the scene put them
export const KREIA = (pos, face) => person('kreia', 'p_kreia1hbb', pos, face, { female: true }); // one hand, after the Harbinger
const KREIA2 = (pos, face) => person('kreia', 'p_kreiabb', pos, face, { female: true });   // both hands: Peragus, the Harbinger
export const ATTON = (pos, face) => person('atton', 'p_attonbb', pos, face, { head: 'k2/p_attonh' });
export const BAODUR = (pos, face) => person('baodur', 'p_baodurbb', pos, face, { head: 'k2/p_baodurh' });
const T3 = (pos, face) => person('t3m4', 'p_t3m4', pos, face);
const HK50 = (tag, pos, face) => person(tag, 'p_hk47', pos, face, { tex: 'k2/c_hk50' });
const TSF = (tag, pos, face) => person(tag, 'n_repsold', pos, face, { head: 'k2/n_tsfoffh', tex: 'k2/n_tsfoff01' });
const SION = (pos, face) => person('darthsion', 'n_darthsion', pos, face);

export const K2 = { game: 'k2', hero: 'Meetra Surik', head: 'k2/pfhc07', sword: 'w_vbroshort_001', saber: false, force: true };
// the miner's uniform from the emergency supplies (mineruniform), the station clothes (g_a_clothes01), then
// a Jedi robe: no armor, it would get in the way of the Force (user). loadout.js: their skins, and the styles per chapter
export const MINER = 'k2/pfbcm', CLOTHES = 'k2/n_commf', ROBE = 'k2/pfbim';

export const K2_CAMPAIGNS = {
  // Peragus, administration level (101per) up to the hatch into the mining tunnels. Fights are the
  // module's own mining droids at their .git spots; Kreia (spawned by script in KOTOR) is `cast`
  peragus: {
    game: 'k2', hero: 'Meetra Surik', head: 'k2/pfhc07', sword: 'w_vbroshort_001',
    name: 'Peragus: Administration Level', blurb: 'Wake up alone on a silent mining station, find who is left and a way out',
    outfit: MINER, saber: false, force: true, music: 'k2/mus_bat_100.mp3', par: 480,
    parts: [
      {
        map: 'k2/101per', title: 'Peragus: Administration Level', at: [-1.29, 19.93], face: [-0.5, -0.87], allies: [], // wp_wakeup_donnie: clear of the kolto tanks
        people: ['atton'],
        cast: [{ resref: 'p_kreia001', tag: 'kreia', fac: 2, model: 'k2/p_kreiabb', female: true, creature: false,
          pos: [-24.426, 11.629, 9.05], face: [0.8, -0.6] }],
        // the body on the slab is Kreia's (she gets up); the blocker props are KOTOR's script helpers
        hideProps: ['kreia_corpse', 'doorinvblk', 'attoncageblocker'],
        doors: { morgue: [-16.816, 4.242, 0], medbay: [-22.314, -9.078, 0], closet: [-3.414, -3.395, 0], prison: [73.617, -12.357, 0],
          hatch102: [32.79, -42.418, 0], hatch103: [115.998, -37.543, 0], hatch105: [-30.102, -9.209, 0] },
        locked: ['morgue', 'medbay', 'closet', 'prison', 'hatch102', 'hatch103', 'hatch105'],
        steps: [
          { type: 'interact', obj: 'Find a way out of the medical bay', at: [-8.6, -1.9], r: 2, label: 'MEDICAL CONSOLE',
            say: [{ d: 'k2/101awake', who: KF, e: [6] }], opens: ['morgue'] },
          // `force`: she has no Force powers until she has talked to Kreia (user), just before the first droids
          { type: 'scene', obj: 'Search the morgue', trigger: [-20.5, 8.6, 3.5], force: true,
            actions: [['spawn', 'kreia'], ['face', 'kreia', 'player'], ['wait', 0.6],
              ['say', [{ d: 'k2/101kreia', who: KR, e: [7, 9, 13, 15, 17] }]]],
            opens: ['medbay'] },
          { type: 'clear', obj: 'Leave the medical bay', trigger: [-20.5, -17, 5],
            spawn: [['miningDroid', -14.54, -29.05], ['miningDroidL', -6.84, -28.04]] },
          { type: 'clear', obj: 'Cross the central hall', trigger: [-1, -34.5, 4],
            spawn: [['miningDroid', 6.08, -34.61], ['miningDroidL', 4.63, -40.82]] },
          { type: 'interact', obj: 'Release the holding cells from the security room', at: [45.9, -53.2], r: 2, label: 'SECURITY CONSOLE',
            opens: ['prison'] },
          { type: 'clear', obj: 'Clear the guard room', trigger: [49.3, -42, 3.5],
            say: [{ d: 'k2/grdrmdr', who: KF, e: [0] }],
            spawn: [['miningDroid', 53.43, -35.37], ['miningDroidL', 51.75, -31.79], ['miningDroid', 49.25, -33.88]] },
          { type: 'clear', obj: 'Reach the holding cells', trigger: [66.5, -36.2, 4],
            spawn: [['miningDroid', 70.94, -45.2], ['miningDroidL', 76.35, -24.91]],
            then: [{ d: 'k2/prsndoor', who: KF, e: [1, 3] }] },
          { type: 'scene', obj: 'Find the survivor in the holding cells', trigger: [70, -13, 3],
            actions: [['face', 'atton', 'player'], ['say', [{ d: 'k2/101atton', who: AT, e: [57, 59, 60, 61, 62] }]],
              ['say', [{ d: 'k2/101atton', who: AT, e: [95, 96] }]],
              ['hideProp', 'attoncage'], ['walk', 'atton', 71.25, -12.49, 1.5], ['face', 'atton', 'player'],
              ['say', [{ d: 'k2/101atton', who: AT, e: [100] }]],
              ['walk', 'atton', 89.98, -70.05, 3.6, false]] },
          { type: 'clear', obj: 'Get to the command console', trigger: [80, -46, 5],
            spawn: [['miningDroid', 83.61, -58.65], ['miningDroidL', 104.01, -37.85], ['miningDroidL', 96.59, -75.88]] },
          { type: 'scene', obj: 'Meet Atton at the command console', trigger: [87.2, -67.6, 3.5],
            actions: [['walk', 'atton', 89.98, -70.05, 3.6], ['face', 'atton', 'player'],
              ['say', [{ d: 'k2/101atton', who: AT, e: [102, 106, 108, 110] }]],
              ['say', [{ d: 'k2/101atton', who: AT, e: [44, 45, 50, 52] }]]],
            opens: ['hatch102'] },
          { type: 'exit', obj: 'Take the emergency hatch to the mining tunnels', at: [32.2, -44.6], r: 2.2 },
        ],
      },
    ],
  },

  // the tunnels under the station (102per), then the fuel depot (103per) as far as the airlock
  perTunnels: {
    ...K2, name: 'Peragus: Mining Tunnels', blurb: 'Through the burning tunnels and the fuel depot, with every droid on the station against you',
    outfit: MINER, music: 'k2/mus_bat_100.mp3', par: 660,
    parts: [
      {
        map: 'k2/102per', title: 'Peragus: Mining Tunnels', at: [34.4, -70.4], face: [-0.62, 0.79], allies: [],
        steps: [
          { type: 'interact', obj: 'Find the emergency supplies', at: [23.4, -55.2], r: 2.2, label: 'SUPPLY CRATE', gear: true,
            say: [{ d: 'k2/102atton', who: ATC, e: [37, 39, 40, 41] }], then: [{ d: 'k2/102atton', who: ATC, e: [19, 20, 23] }] },
          { type: 'clear', obj: 'Go down into the mining tunnels', trigger: [-9.4, -65, 7],
            spawn: [['miningDroid', -12.5, -67.1], ['miningDroidL', -16.7, -63.9], ['miningDroidB', -17.6, -70]] },
          { type: 'clear', obj: 'Follow the tunnel west', trigger: [-38, -76, 6],
            spawn: [['miningDroidB', -44.4, -80.6], ['miningDroidL', -58.9, -70.5], ['miningDroidL', -66.7, -72.7]] },
          { type: 'clear', obj: 'Clear the excavation', trigger: [-70, -71, 5],
            spawn: [['miningDroid', -74, -68.1], ['miningDroidB', -81.6, -78.6], ['miningDroidC', -68, -85.9]] },
          { type: 'clear', obj: 'Reach the ventilation shaft', trigger: [-57, -6, 7],
            say: [{ d: 'k2/102atton', who: ATC, e: [4, 5, 6] }],
            spawn: [['miningDroidC', -56.8, -1], ['miningDroid', -55.9, 4.9], ['miningDroidL', -55.2, 1.8]] },
          { type: 'clear', obj: 'Fight through to central control', trigger: [-45.8, 15.4, 5],
            spawn: [['miningDroidB', -43.1, 23.6], ['miningDroidL', -40.8, 34.8], ['miningDroidC', -28.9, 42.3]] },
          { type: 'interact', obj: 'Shut the droid controller down', at: [-14.2, 26.6], r: 2.2, label: 'CENTRAL CONTROL', drops: ['ffdoor1', 'ffdoor2', 'ffdoor3', 'ffdoor4'],
            then: [{ d: 'k2/102atton', who: ATC, e: [47, 48, 49, 50, 51] }] },
          { type: 'clear', obj: 'Get out before the tunnels burn', trigger: [11.4, 33, 6],
            spawn: [['miningDroid', 15.7, 39.9], ['miningDroidB', 18.7, 28.5]] },
          { type: 'clear', obj: 'Keep moving', trigger: [7.8, 61.4, 6],
            spawn: [['miningDroidL', 3.6, 63.4], ['miningDroidB', 12.3, 74.1], ['miningDroidC', 13.8, 67.3], ['miningDroid', 17.7, 78.7]] },
          { type: 'clear', obj: 'Clear the way to the fuel depot', trigger: [22, 88, 6],
            spawn: [['miningDroidC', 36, 93.4], ['miningDroidB', 27.1, 92.6], ['miningDroidL', 26, 101.4]] },
          { type: 'exit', obj: 'Take the emergency exit to the fuel depot', at: [37.2, 103.4], r: 2.4 },
        ],
      },
      {
        map: 'k2/103per', title: 'Peragus: Fuel Depot', at: [-93, -13], face: [0.93, 0.37], allies: [], people: ['hk50'],
        doors: { airsec: [-39, -48.8, 0], airin: [-33.1, -58.1, 0] }, locked: ['airsec', 'airin'],
        steps: [
          { type: 'scene', obj: 'Speak to the droid', trigger: [-88, -11, 4],
            actions: [['face', 'hk50', 'player'], ['say', [{ d: 'k2/103per.hk50', who: HK, e: [7, 8, 9] }]],
              ['say', [{ d: 'k2/103per.hk50', who: HK, e: [17, 20, 21, 22, 23, 24] }]]] },
          // the fuel lines lie behind force fields that only drop from their far side (fuelcon, emerstat):
          // KOTOR comes there on the way back, with Atton (perEscape)
          { type: 'clear', obj: 'Follow the maintenance corridor', trigger: [-74, 1, 4],
            spawn: [['miningDroidC', -72, 9], ['miningDroidB', -78, 20], ['miningDroidL', -65, -3]] },
          { type: 'clear', obj: 'Cross the maintenance section', trigger: [-61, -20, 4],
            spawn: [['excavator', -60.8, -29.1], ['excavatorC', -66.4, -39.7]] },
          { type: 'interact', obj: 'Play the voiceprint at the droid maintenance console', at: [-58.1, -52], r: 2.2, label: 'DROID CONTROL',
            then: [{ d: 'k2/voice', who: 'Recording', e: [1] }], opens: ['airsec', 'airin'] },
          { type: 'clear', obj: 'Get to the airlock', trigger: [-41, -43, 6],
            spawn: [['excavatorB', -49.7, -28.4], ['excavator', -47, -29.7]] },
          { type: 'interact', obj: 'Put on a space suit', at: [-27, -62.8], r: 2.2, label: 'SPACE SUIT' },
          { type: 'exit', obj: 'Go out through the airlock', at: [-28.2, -65], r: 2 },
        ],
      },
    ],
  },

  // across the asteroid (104per), the dormitories (105per), back to the administration level (101per):
  // the HK-50 steps into the open, and the Harbinger has docked
  perDorms: {
    ...K2, name: 'Peragus: Dormitories', blurb: 'Walk the asteroid outside, find the missing miners, and meet the droid behind it all',
    outfit: MINER, music: 'k2/mus_bat_100.mp3', par: 660,
    parts: [
      {
        map: 'k2/104per', title: 'Peragus: Asteroid Exterior', at: [73.5, -119.8], face: [0, -1], allies: [], outfit: 'k2/spacesuit01',
        steps: [
          { type: 'reach', obj: 'Walk across the asteroid', at: [0, -163], r: 8, say: [{ d: 'k2/104atton', who: ATC, e: [0, 1, 2, 3, 4, 6] }] },
          { type: 'reach', obj: 'Get past the fuel vents', at: [-40, -155], r: 6, say: [{ d: 'k2/104atton', who: ATC, e: [8, 10, 11] }] },
          { type: 'exit', obj: 'Reach the dormitory airlock', at: [-50.3, -141], r: 3, then: [{ d: 'k2/104kreia', who: KF, e: [1] }] },
        ],
      },
      {
        map: 'k2/105per', title: 'Peragus: Dormitories', at: [-62.3, 17.6], face: [1, 0], allies: [],
        steps: [
          { type: 'clear', obj: 'Enter the dormitories', trigger: [-54, 17.6, 3.5],
            spawn: [['miningDroid', -48.2, 19.8], ['miningDroidC', -40.9, 16.3]] },
          { type: 'clear', obj: 'Cross the gallery', trigger: [-34, 30.7, 5],
            spawn: [['excavatorB', -24, 30.6], ['turret', -15, 36.6], ['turret', -14.2, 24.8]] },
          { type: 'clear', obj: 'Reach shift control', trigger: [2, 31, 5],
            spawn: [['excavator', 14.2, 32.1], ['miningDroidL', 9, 26.4], ['miningDroidB', 17.6, 10.2]] },
          { type: 'interact', obj: 'Override the lockdown', at: [11.2, 11.4], r: 2.2, label: 'SHIFT CONTROL' },
          { type: 'clear', obj: 'Cross to the miners’ quarters', trigger: [11, -4, 6],
            spawn: [['excavatorC', 5.8, -15.9], ['miningDroidC', 8.1, -9.8], ['turret', -14.6, -5.5], ['turret', -14.6, -16.8]] },
          { type: 'clear', obj: 'Search the quarters', trigger: [-24, -11, 6],
            spawn: [['miningDroid', -35.9, -14.2], ['miningDroidL', -36.9, -6.3]] },
          { type: 'clear', obj: 'Get to the turbolift', trigger: [-30, -30, 8],
            spawn: [['miningDroidB', -32.4, -37.9], ['miningDroidC', -17.5, -37.9], ['miningDroidL', -40, -40]] },
          { type: 'interact', obj: 'Unlock the turbolift', at: [-53.4, -41.4], r: 2.2, label: 'TURBOLIFT' },
          { type: 'exit', obj: 'Take the turbolift up to the administration level', at: [-50.4, -43.6], r: 2.4 },
        ],
      },
      {
        map: 'k2/101per', title: 'Peragus: The Harbinger Docks', at: [-33.5, -7.3], face: [0.8, -0.6], allies: [],
        cast: [ATTON([76, -44], [0.8, -0.6]), KREIA2([90.5, -54.2], [-0.3, 0.9]), HK50('hk50', [97.5, -46], [-0.8, -0.5])],
        hideProps: ['kreia_corpse', 'doorinvblk', 'attoncageblocker'], open: ['attoncage'], // Atton is out of it
        doors: { harbinger: [42.4, -76.5, 0] },
        steps: [
          // (user) no Sith here: they come aboard only after the Harbinger (Fuel Line on). The station's droids still
          // roam the halls
          { type: 'clear', obj: 'Get past the station’s droids', trigger: [-20, -21, 4],
            spawn: [['miningDroid', -13.5, -28.7], ['miningDroidC', -12.7, -27.3]] },
          { type: 'clear', obj: 'Get back to the command console', trigger: [2, -35, 5],
            spawn: [['miningDroidB', 10, -37], ['miningDroidL', 6, -41]] },
          { type: 'scene', obj: 'Meet Atton at the command console', trigger: [85.6, -52, 5],
            actions: [['spawn', 'kreia'], ['spawn', 'atton'], ['walk', 'atton', 88.4, -55, 3.6], ['face', 'atton', 'player'], ['face', 'kreia', 'player'],
              ['say', [{ d: 'k2/101per.hk50', e: [13, 14, 15, 16, 17] }]], ['spawn', 'hk50'], ['face', 'hk50', 'player'],
              ['say', [{ d: 'k2/101per.hk50', own: HK, e: [19, 21, 23, 24, 26, 27, 28, 29, 30, 33] }]],
              ['remove', 'kreia'], ['remove', 'atton']] },
          { type: 'boss', obj: 'Destroy the HK-50', boss: 'hk50Boss', fromNpc: 'hk50', at: [97.5, -46], trigger: [85.6, -52, 60],
            join: [['kreiaAlly2h', 90.5, -54.2], ['attonAlly', 88.4, -55]],
            // (user: the station's droids fight beside it, as in KOTOR 2) four, round the room
            spawn: [['miningDroidL', 96, -48.5], ['miningDroidB', 94.3, -44.6], ['miningDroid', 92.5, -51.5], ['miningDroidC', 99, -42.5]] },
          { type: 'exit', obj: 'Board the Harbinger', at: [43.6, -76.6], r: 2.6 },
        ],
      },
    ],
  },

  // the Republic warship that found the Ebon Hawk: command deck (151), crew quarters (152), engines (153)
  harbinger: {
    ...K2, name: 'Harbinger', blurb: 'A Republic warship with nobody left alive on it, and someone waiting in the dark',
    outfit: MINER, music: 'k2/mus_bat_100.mp3', par: 720,
    parts: [
      {
        map: 'k2/151har', title: 'Harbinger: Command Deck', at: [50.4, 120.9], face: [-1, 0], allies: ['kreiaAlly2h', 'attonAlly'],
        // the captain's log as KOTOR shows it (a_createrepcapt, WP_REPCAPT / WP_HK50): the captain, Admiral Onasi on the comm,
        // and HK-50 serving aboard, so the people who speak are seen
        cast: [person('repcapt', 'n_repoff', [26.2, 97.9], [-0.56, 0.83], { head: 'k2/rep_off', tex: 'k2/n_repoff01' }),
          person('carth', 'pmbdm', [24.6, 100.4], [0.56, -0.83], { head: 'k2/p_carthh', tex: 'k2/pmbd02' }), HK50('hk50', [21.3, 94.4], [0.68, 0.73])],
        steps: [
          { type: 'interact', obj: 'Get the asteroid charts from the bridge', at: [34.4, 160.6], r: 2.6, label: 'NAVIGATION COMPUTER',
            say: [{ d: 'k2/151kreia', own: KR, e: [0, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13] }] },
          { type: 'clear', obj: 'Look for a way down', trigger: [23.4, 113.2, 5],
            spawn: [['sithAssassin', 27.1, 116.8], ['sithAssassin', 25.7, 118.7], ['sithAssassin', 27.2, 106.4], ['sithAssassin', 25, 105.4]] },
          { type: 'interact', obj: 'Play the captain’s log', at: [26, 97], r: 2.2, label: 'CAPTAIN’S LOG' },
          { type: 'scene', obj: 'Watch the captain’s log',
            actions: [['place', 'player', 25.6, 95, 0.1, 1], ['spawn', 'repcapt'], ['spawn', 'carth'], ['face', 'repcapt', 'carth'],
              ['say', [{ d: 'k2/repcapt', own: 'Harbinger Captain', e: [4, 5, 10, 11, 13, 15, 17, 18] }]], ['remove', 'carth'],
              ['spawn', 'hk50'], ['walk', 'hk50', 24.6, 96.2, 1.3, true, 'slow'], ['face', 'repcapt', 'hk50'], ['face', 'hk50', 'repcapt'],
              ['say', [{ d: 'k2/repcapt', own: 'Harbinger Captain', e: [19, 21, 22, 23] }]], ['remove', 'hk50'], ['remove', 'repcapt']] },
          { type: 'clear', obj: 'Search the port side', trigger: [5.8, 66, 5],
            spawn: [['sithAssassin', 6.8, 70.4], ['sithAssassin', 1.6, 70.2], ['sithAssassin', 4.8, 58.9], ['sithAssassin', 2.6, 57.7]] },
          { type: 'clear', obj: 'Search the starboard side', trigger: [41, 88, 6],
            spawn: [['sithAssassin', 40, 73.9], ['sithAssassin', 38.5, 72.6], ['sithAssassin', 47.5, 82.2], ['sithAssassin', 32.2, 81.7]] },
          { type: 'clear', obj: 'Reach the turbolift', trigger: [25, 62.2, 4.5],
            spawn: [['sithAssassin', 23.8, 72.8], ['sithAssassin', 20.9, 53.8], ['sithAssassin', 26.4, 50.2], ['sithAssassin', 25.9, 68.8]] },
          { type: 'exit', obj: 'Go down to the crew quarters', at: [22.2, 47.8], r: 2.4 },
        ],
      },
      {
        map: 'k2/152har', tank: 'darthsion', title: 'Harbinger: Crew Quarters', at: [22.1, 38.5], face: [0, -1], allies: ['kreiaAlly2h', 'attonAlly'],
        cast: [SION([24.2, -27.2], [1, 0])],
        steps: [
          { type: 'interact', obj: 'Find your old quarters', at: [7.6, 12.2], r: 2.4, label: 'YOUR FOOTLOCKER',
            then: [{ d: 'k2/152kreia', own: KR, e: [2, 5, 3] }] },
          { type: 'clear', obj: 'Go on to the medical bay', trigger: [21, -1, 5],
            spawn: [['sithAssassin', 24, 4.5], ['sithAssassin', 20.2, 2.9], ['sithAssassin', 25.9, -13.7], ['sithAssassin', 14, -8.4]] },
          { type: 'clear', obj: 'Go round through the laboratory', trigger: [-5.8, -19.4, 5],
            spawn: [['sithAssassin', 2.2, -10.1], ['sithAssassin', 3, -26], ['sithAssassin', -1.5, -28.5]] },
          { type: 'interact', obj: 'Check the computer in the medical bay', at: [36.8, -27.2], r: 2.2, label: 'SECURITY RECORDINGS' },
          // KOTOR's cutscene (sion_cut) with its own cameras: the tank drains, bursts, and he walks out. It
          // happened before anyone came aboard, so it plays as a recording; the bay itself has the broken tank
          { type: 'scene', obj: 'Watch the recording',
            actions: [['cut', [
              { t: 2.2, cam: 9, do: [['tank', 'reset'], ['inTank', 'darthsion'], ['tank', 'start']] },
              { t: 2, cam: 5 },
              { t: 1.6, do: [['walk', 'darthsion', 36.7, -24.7, 1.2, true, 'slow']] },
              { t: 5, cam: 10 },
              { t: 0.1, do: [['tank', 'break'], ['remove', 'darthsion']] }], { hide: true, footage: 'MEDICAL BAY', bright: true }]] },
          { type: 'clear', obj: 'Find the way to the engines', trigger: [52, -44, 6],
            spawn: [['sithAssassin', 39.1, -43.6], ['sithAssassin', 41.8, -41.1], ['sithAssassin', 60.1, -43.3], ['sithAssassin', 61.2, -41.3]] },
          { type: 'clear', obj: 'Break through to the turbolift', trigger: [17, -44, 7],
            spawn: [['sithAssassin', 2.5, -49.9], ['sithAssassin', 0.7, -48.5], ['sithAssassin', 10, -38.7], ['sithAssassin', 14.3, -41.7]] },
          { type: 'exit', obj: 'Go down to the engine deck', at: [22, -45.8], r: 2.4 },
        ],
      },
      {
        // no fight down here in KOTOR 2 either: Sion catches up, Kreia stays behind to face him
        map: 'k2/153har', clips: ['k2/anim_sion'], models: ['k2/p_kreia1hbb'], title: 'Harbinger: Engine Deck', at: [-18.7, -2], face: [1, 0], allies: ['kreiaAlly2h', 'attonAlly'],
        cast: [SION([-20, -1.9], [1, 0]), KREIA2([-1.2, -0.1], [0.56, -0.83])],
        doors: { sion: [12.6, -1.9, 0] },
        steps: [
          // KOTOR's cutscene (153sion): he comes out of the corridor, Kreia goes back and shuts the door behind her
          { type: 'scene', obj: 'Run for the engine room', trigger: [33.5, -1.8, 4],
            actions: [['door', 'sion', 'open'], ['place', 'darthsion', -4, -1.9, 1, 0], ['arm', 'darthsion', 'w_lghtsbr_001', 'red'], ['place', 'player', 37.2, -1.8, -1, 0], ['swap', 'kreiaAlly2h', 'kreia'],
              ['place', 'kreia', 35.6, -0.4, -1, 0],
              ['cut', [{ t: 2.6, cam: 5 }, { t: 4.5, cam: 7, do: [['walk', 'darthsion', 8, -1.9, 2, true, 'slow']] }]],
              ['say', [{ d: 'k2/153sion', own: 'Darth Sion', tag: 'darthsion', shots: true, e: [2] }]], ['face', 'kreia', 'player'], ['say', [{ d: 'k2/153sion', e: [11] }]],
              ['cut', [{ t: 2.6, cam: 4, do: [['walk', 'kreia', 23, -1.8, 2.2]] }]],
              ['face', 'kreia', 'player'], ['say', [{ d: 'k2/153sion', e: [13] }]],
              ['cut', [{ t: 3.4, cam: 7, do: [['place', 'kreia', 18.4, -1.9, -1, 0], ['walk', 'kreia', 9, -1.9, 2.6]] }, { t: 1.6, do: [['seal', 'sion']] }]],
              ['remove', 'darthsion'], ['remove', 'kreia']] },
          { type: 'interact', obj: 'Find the way into the fuel lines', at: [88.3, 22.2], r: 2.6, label: 'ENGINE CONTROL' },
          // KOTOR's cutscene (153atton): what happens behind the door, and what the Exile feels of it
          { type: 'scene', obj: 'Get to the fuel line', trigger: [101.6, 36.4, 3.5],
            actions: [['say', [{ d: 'k2/153atton', e: [0, 2] }]],
              ['place', 'kreia', -1.2, -0.08, 0.56, -0.83], ['arm', 'kreia', 'w_shortswrd_001'], ['place', 'darthsion', 0.16, -1.76, -0.56, 0.83], ['arm', 'darthsion', 'w_lghtsbr_001', 'red'],
              ['say', [{ d: 'k2/153atton', shots: true, e: [3, 4, 5, 6, 7, 8, 9, 10, 11] }]],
              ['cut', [{ t: 1.3, cam: 10, do: [['play', 'darthsion', 'cuthand']] },
                { t: 1, do: [['body', 'kreia', 'k2/p_kreia1hbb'], ['chop', 'kreia'], ['play', 'kreia', 'spasm']] },
                { t: 3.4, cam: 17, do: [['play', 'kreia', 'listeninj', true]] }], { bright: true }],
              ['remove', 'darthsion'], ['remove', 'kreia'], ['place', 'player', 101.6, 36.4, -1, 0],
              ['say', [{ d: 'k2/153atton', e: [15, 17, 18, 20, 21, 22] }]]] },
          { type: 'exit', obj: 'Cross back into Peragus', at: [110.5, 37.4], r: 2.6 },
        ],
      },
    ],
  },

  // back on Peragus: fuel depot and hangar bay (106per), droids only; Sith troopers round the Ebon Hawk
  // (107per) and aboard it (KOTOR's 005ebo: the same ship, another module), then the way out
  perEscape: {
    ...K2, name: 'Peragus: Escape', blurb: 'The Ebon Hawk is in the hangar. So are the droids, and the Sith are right behind',
    outfit: MINER, music: 'k2/mus_bat_100.mp3', par: 600,
    parts: [
      {
        // KOTOR's way through: the utility droid left in the fuel line, the pumping station, and the emergency
        // station there (emerstat), which takes down the field between it and the hangar's tunnel
        map: 'k2/103per', title: 'Peragus: Fuel Line', at: [-36.8, -18.2], face: [-0.5, 0.87], allies: ['attonAlly'],
        cast: [T3([-45.4, -5.9], [0.7, -0.7])],
        steps: [
          { type: 'scene', obj: 'Look around the fuel line', trigger: [-42.6, -7.6, 4],
            actions: [['spawn', 't3m4'], ['face', 't3m4', 'player'], ['say', [{ d: 'k2/103atton', own: AT, e: [0, 1, 3] }]], ['enlist', 't3m4', 't3Ally']] },
          { type: 'clear', obj: 'Get to the pumping station', trigger: [-17, 5, 5],
            spawn: [['excavatorB', -10, 22], ['miningDroidC', -12, 18], ['miningDroidB', -2, 13]] },
          { type: 'clear', obj: 'Clear the pumping station', trigger: [6.4, 36, 5],
            spawn: [['excavator', 16.5, 41.9], ['excavatorC', 5.9, 48.4], ['excavatorB', -2, 50]] },
          { type: 'interact', obj: 'Power up the emergency station', at: [-1.2, 43.4], r: 2.4, label: 'EMERGENCY STATION', drops: ['fieldfuel'] },
          { type: 'clear', obj: 'Get out past the force field', trigger: [-24, 20, 5],
            spawn: [['miningDroidC', -33, 18], ['miningDroidB', -42.3, 15.2], ['excavatorB', -39.7, 12.2]] },
          { type: 'exit', obj: 'Reach the hangar bay', at: [-5.7, 59.6], r: 3 },
        ],
      },
      {
        map: 'k2/106per', title: 'Peragus: Hangar Bay', at: [-29.5, 73.8], face: [1, 0], allies: ['attonAlly', 't3Ally'],
        doors: { traffic: [9.5, 49.8, 0] }, locked: ['traffic'],
        steps: [
          // where KOTOR has them: the landing of the ramp, then the deck 8 m above the entrance
          { type: 'clear', obj: 'Go up the ramp', trigger: [-28, 102, 5],
            spawn: [['miningDroidB', -14.1, 111], ['miningDroidC', -29.9, 113]] },
          { type: 'clear', obj: 'Cross the storage bay', trigger: [-17, 86, 5],
            spawn: [['miningDroidB', -18.2, 78.9], ['miningDroidC', -11.9, 72.6], ['miningDroidL', -18.2, 74.5]] },
          // T3-M4 slices the door open from the terminal (106atton e5; hangterm.dlg "Blast door opened"): not the player's job
          { type: 'scene', obj: 'Let T3-M4 slice the sealed door', trigger: [4, 55, 4.5],
            actions: [['say', [{ d: 'k2/106atton', e: [1, 2, 3, 4, 5] }]], ['wait', 1.6]], opens: ['traffic'] },
          { type: 'clear', obj: 'Go round to the hangar', trigger: [17, 47, 6],
            spawn: [['excavator', 21.2, 42.3], ['excavatorB', 32.9, 38.2]] },
          { type: 'clear', obj: 'Cross the gallery', trigger: [36, 50, 6],
            spawn: [['excavator', 42.5, 62.2], ['excavatorC', 40.6, 55.5]] },
          { type: 'clear', obj: 'Go down the ramp', trigger: [66, 57, 6],
            spawn: [['excavator', 82, 59.2], ['excavatorB', 80.5, 47.5]] },
          { type: 'clear', obj: 'Clear the decontamination section', trigger: [57, 46, 6],
            spawn: [['excavatorC', 45.9, 43.3], ['excavatorB', 49.4, 33.7]] },
          { type: 'exit', obj: 'Reach the Ebon Hawk', at: [9.4, 9], r: 3.5 },
        ],
      },
      {
        map: 'k2/107per', title: 'Peragus: The Ebon Hawk', at: [3, 15.5], face: [0.56, 0.83], allies: ['attonAlly', 't3Ally'],
        cast: [KREIA([4.9, 9.6], [0, 1])],
        steps: [
          { type: 'clear', obj: 'Hold the ramp while the engines warm up',
            spawn: [['sithTrooper2', -13.5, 28.4], ['sithTrooper2', -1.7, 31], ['sithTrooper2', 9.7, 31.9], ['sithTrooper2', 18.2, 27.2]] },
          { type: 'clear', obj: 'Stop the next squad',
            spawn: [['sithTrooper2', -22.5, 21], ['sithTrooper2', -13.4, 28.3], ['sithTrooper2', -7.4, 30.9], ['sithTrooper2', -4, 31.2]] },
          { type: 'clear', obj: 'Beat the last wave',
            spawn: [['sithTrooper2', -22.2, 20.9], ['sithTrooper2', -12.8, 29.4], ['sithTrooper2', 4.7, 31.6], ['sithTrooper2', 13, 32.9], ['sithTrooper2', 17.2, 29.6]] },
          { type: 'scene', obj: 'Get on board', trigger: [4.9, 10, 4], exit: true,
            actions: [['spawn', 'kreia'], ['face', 'kreia', 'player'], ['say', [{ d: 'k2/turend', e: [0, 2] }]]] },
        ],
      },
      {
        map: 'k2/003ebo', title: 'Ebon Hawk: Boarders', at: [52.6, 73.5], face: [0, -1], allies: [],
        space: true, hideRooms: ['k2/003eboq'], // the hangar outside the windows: the ship is under way
        cast: [ATTON([51.9, 77.1], [0, -1]), T3([53, 76.1], [0, -1]), KREIA([53.8, 75], [-0.9, -0.4])],
        steps: [
          // turend e4: the Sith boarded as the ship lifted off ("[The Sith have boarded the ship. Prepare to repel the boarders.]")
          { type: 'clear', obj: 'Sith got aboard: clear the main hold', trigger: [51, 59.5, 3.5], say: [{ d: 'k2/turend', e: [4] }],
            spawn: [['sithBoarder', 44.5, 44], ['sithBoarder', 46.1, 42.6], ['sithBoarder', 42.9, 42.6], ['sithBoarder', 53.1, 48.2], ['sithBoarder', 55.5, 47.9]] },
          { type: 'clear', obj: 'Clear the ramp and the starboard dormitory', trigger: [66.7, 44.8, 4],
            spawn: [['sithBoarder', 66.8, 42.9], ['sithBoarder', 67.7, 40.8], ['sithBoarder', 77.9, 48.3], ['sithBoarder', 80.2, 50.9], ['sithBoarder', 78.1, 52.3]] },
          { type: 'clear', obj: 'Clear the garage', trigger: [64, 37, 4],
            spawn: [['sithBoarder', 59.2, 34.8], ['sithBoarder', 62.2, 34.8], ['sithBoarder', 59.3, 32.5], ['sithBoarder', 62.1, 32.4]] },
          { type: 'clear', obj: 'Clear the engine room', trigger: [49.6, 27, 4],
            spawn: [['sithBoarder', 48.5, 20.9], ['sithBoarder', 50.7, 20.9], ['sithBoarder', 48.3, 19.2], ['sithBoarder', 50.9, 19.2]] },
          { type: 'clear', obj: 'Clear the cargo hold', trigger: [36, 33, 5],
            spawn: [['sithBoarder', 28.4, 37.1], ['sithBoarder', 31.7, 37.1], ['sithBoarder', 30, 34.2], ['sithBoarder', 33.1, 34.3]] },
          { type: 'clear', obj: 'Clear the port dormitory', trigger: [22.9, 47.5, 8],
            spawn: [['sithBoarder', 21.7, 49.2], ['sithBoarder', 23.9, 49.2], ['sithBoarder', 22.9, 47.5]] },
          { type: 'scene', obj: 'Get to the cockpit', trigger: [52.6, 73.5, 2], exit: true,
            actions: [['spawn', 'atton'], ['spawn', 'kreia'], ['spawn', 't3m4'], ['face', 'kreia', 'player'], ['face', 't3m4', 'player'], ['face', 'atton', 'player'], ['say', [{ d: 'k2/003atton', own: AT, e: [4, 5, 6, 19, 20, 22, 7, 8, 9, 10, 12] }]],
              // KOTOR plays it here: out through the asteroids, and Peragus goes up behind the ship
              ['movie', 'k2/permov06'],
              ['say', [{ d: 'k2/003atton', own: AT, e: [23, 24, 25, 53, 54, 55, 26, 38, 39] }]]] },
        ],
      },
    ],
  },

  // Citadel Station over Telos: arrested at the dock (201), the cell (202), house arrest (203), the
  // Ithorians (204). The security force takes the weapons: in the cell you have your hands (loadout.js)
  citadel: {
    ...K2, name: 'Citadel Station: House Arrest', blurb: 'Under arrest over Telos, unarmed, with a price on your head',
    outfit: CLOTHES, music: 'k2/mus_bat_200.mp3', par: 420,
    parts: [
      {
        map: 'k2/201tel', title: 'Citadel Station: Dock Module', at: [-13.6, 11.5], face: [0.56, -0.83], allies: [], people: ['201_gren'],
        cast: [ATTON([-12.8, 13.8], [0.5, -0.8]), KREIA([-16.1, 12], [0.5, -0.8]), T3([-16.2, 14], [0.5, -0.8]),
          person('201_gren', 'n_repoff', [-7.4, -1], [-0.5, 0.8], { head: 'k2/n_dolgrenh', tex: 'k2/n_tsfcmdr01' }),
          TSF('201_tsfa', [-8.3, -3.5], [-0.5, 0.8]), TSF('201_tsfb', [-5, -1.1], [-0.5, 0.8])],
        steps: [
          { type: 'scene', obj: 'Wait for the station’s welcome', exit: true,
            actions: [['spawn', 'atton'], ['spawn', 'kreia'], ['spawn', 't3m4'], ['spawn', '201_tsfa'], ['spawn', '201_tsfb'],
              ['say', [{ d: 'k2/201bay', own: 'Bay Control (comm)', e: [0, 1, 2, 3, 4] }]],
              ['walk', '201_tsfa', -13.3, 7.3, 2, false], ['walk', '201_tsfb', -10.6, 9.4, 2, false], ['walk', '201_gren', -11.8, 8.4, 2], ['face', '201_gren', 'player'],
              ['say', [{ d: 'k2/201bay', e: [6, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 24, 25, 26, 27] }]]] },
        ],
      },
      {
        map: 'k2/202tel', title: 'Citadel Station: Security Cells', at: [-27.5, -2], face: [0.38, -0.92], allies: [], people: ['202_gren'],
        cast: [ATTON([-24.7, -1.6], [0, -1]), KREIA([-27.5, -8], [0.6, 0.6]),
          person('202_rem', 'n_repsold', [-22.4, -12.6], [0, 1], { head: 'k2/comm_w_m', tex: 'k2/n_tsfoff01' })],
        cages: ['cage_player', 'cage_party'],
        steps: [
          { type: 'scene', obj: 'Wait in the holding cells',
            actions: [['spawn', 'atton'], ['spawn', 'kreia'], ['face', '202_gren', 'player'],
              ['say', [{ d: 'k2/202grenn', own: GR, e: [119, 120, 121, 123, 125] }]], ['remove', '202_gren'], ['wait', 1.5],
              ['say', [{ d: 'k2/202grenn', e: [127] }]], ['spawn', '202_rem'], ['walk', '202_rem', -25.5, -4.8, 1.6, true, 'slow'], ['face', '202_rem', 'player'],
              ['say', [{ d: 'k2/202grenn', e: [129, 131, 132, 133, 134, 135, 136, 137, 139, 140, 142, 144, 145] }]],
              // he switches the three fields off at the panel and all of them fight him
              ['walk', '202_rem', -22.5, -4.7, 2, true, 'slow'], ['hideProp', 'cage_player'], ['hideProp', 'cage_party'], ['hideProp', 'forcecage_player'], ['hideProp', 'forcecage_kreia'], ['hideProp', 'forcecage_atton'],
              ['wait', 0.6], ['remove', 'atton'], ['remove', 'kreia']] },
          { type: 'boss', obj: 'Survive the assassin', boss: 'batuRem', fromNpc: '202_rem', at: [-22.5, -4.7], trigger: [-25.5, -4.8, 60],
            join: [['attonBare', -24.7, -1.8], ['kreiaBare', -27.5, -7.7]] }, // no weapons in the cells (user)
          { type: 'scene', obj: 'Answer to the security force', exit: true,
            actions: [['wait', 1.5], ['spawn', '202_gren'], ['spawn', '202_tsf1'], ['spawn', '202_tsf2'], ['walk', '202_gren', -25.2, -5.6, 2.4], ['face', '202_gren', 'player'],
              ['say', [{ d: 'k2/202grenn', own: GR, e: [103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 116, 117] }]]] },
        ],
      },
      {
        map: 'k2/203tel', title: 'Citadel Station: House Arrest', at: [44.3, -38.7], face: [0.83, 0.56], allies: [], people: true, skip: ['203_gren', '203_tsf1', '203_tsf2'],
        cast: [ATTON([43.3, -41.5], [0.8, 0.5]), KREIA([41.8, -39], [0.8, 0.3])],
        doors: { flat: [49.6, -35.6, -1.05] }, locked: ['flat'],
        steps: [
          { type: 'scene', obj: 'Settle into the apartment',
            actions: [['spawn', '203_gren'], ['face', '203_gren', 'player'], ['say', [{ d: 'k2/203grenn', own: GR, e: [0, 1, 2, 4, 5, 6] }]],
              ['remove', '203_gren'], ['say', [{ d: 'k2/203grenn', e: [8, 9, 10, 11, 12, 13] }]]] },
          { type: 'interact', obj: 'Get some rest', at: [43, -36], r: 2, label: 'BED' },
          { type: 'scene', obj: 'See who is at the door', opens: ['flat'],
            actions: [['wait', 1], ['spawn', '203_gren'], ['spawn', '203_tsf2'], ['face', '203_gren', 'player'],
              ['say', [{ d: 'k2/203tel.203atton', e: [20, 21, 22, 23, 24, 25, 29, 30, 31, 32, 33, 34] }]], ['remove', '203_gren'], ['remove', '203_tsf2']] },
          { type: 'scene', obj: 'Speak to the Ithorian outside', trigger: [55.8, -18.6, 3], exit: true,
            actions: [['face', '203_moza', 'player'], ['say', [{ d: 'k2/203moza', own: 'Moza', e: [0, 1, 3, 5, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 22, 23, 25] }]]] },
        ],
      },
      // released (user): to the TSF station in Entertainment Module 081 for the gear, still bare-handed. The
      // Exchange's toughs wait just inside the module (durothug; user: the fight at the module's start, it was by
      // the cantina); the TSF droid tells them the Ebon Hawk is gone (202drdt, user); the gear back, the chapter is over
      {
        map: 'k2/202tel', title: 'Citadel Station: Entertainment Module', at: [60, 6.5], face: [-1, 0], allies: ['kreiaBare', 'attonBare'], people: true,
        skip: ['202_gren', '202_tsf1', '202_tsf2', 'merc01'],
        cast: [person('durothug', 'n_duros', [52.5, 8], [1, 0], { tex: 'k2/n_duros04' }), person('bully1', 'n_commm', [53.5, 6], [1, 0], { head: 'k2/comm_a_m', tex: 'k2/n_commm06' }),
          person('bully2', 'n_commm', [53, 10], [1, 0], { head: 'k2/comm_w_m', tex: 'k2/n_commm06' })],
        steps: [
          // a few steps in from Residential 082 (from_203tel)
          { type: 'scene', obj: 'Go to the TSF station', trigger: [53, 8, 9],
            actions: [['face', 'durothug', 'player'], ['face', 'bully1', 'player'], ['face', 'bully2', 'player'],
              ['say', [{ d: 'k2/durothug', own: 'Duros Thug', tag: 'durothug', e: [0, 1, 2, 3] }]]] },
          { type: 'clear', obj: 'Beat them with your bare hands', from: [['durosThug', 'durothug'], ['brawler', 'bully1'], ['brawler', 'bully2']] },
          // the front desk droid: the Ebon Hawk is gone, maybe on Telos' surface; Atton blames T3; the Exchange may know
          { type: 'scene', obj: 'Ask the TSF droid about the Ebon Hawk', trigger: [-31.5, -30, 3.5],
            actions: [['face', '202_tsfdroid', 'player'],
              ['say', [{ d: 'k2/202drdt', own: 'TSF Droid', tag: '202_tsfdroid', e: [0, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 21, 25, 26] }]]] },
          { type: 'interact', obj: 'Get your gear back at the TSF station', at: [-21.2, -33.5], r: 2.4, label: 'EQUIPMENT', exit: true },
        ],
      },
    ],
  },

  // the Ithorians' droid, waylaid at the docks (201), and the Exchange (208)
  citExchange: {
    ...K2, name: 'Citadel Station: The Exchange', blurb: 'Bring in a droid everybody wants, then pay the local crime boss a visit',
    outfit: CLOTHES, music: 'k2/mus_bat_200.mp3', par: 480,
    parts: [
      {
        map: 'k2/204tel', title: 'Citadel Station: Ithorian Compound', at: [-37.1, -15.8], face: [-0.9, -0.3], allies: ['kreiaAlly', 'attonAlly'], people: true,
        steps: [
          { type: 'scene', obj: 'Meet Chodo Habat', trigger: [-57.6, -25.4, 3.5], exit: true,
            actions: [['face', '204_habat', 'player'], ['face', '203_moza', 'player'], ['face', '204_habat', 'player'],
              ['say', [{ d: 'k2/204habat', own: HB, e: [141, 142, 145, 146, 147, 149, 150, 153, 155, 156, 158, 159, 161, 162, 163, 165] }]]] },
        ],
      },
      {
        map: 'k2/201tel', title: 'Citadel Station: Dock Ambush', at: [66.5, -37.5], face: [0, 1], allies: ['kreiaAlly', 'attonAlly'], people: true, skip: ['201_tsf_ith'],
        steps: [
          { type: 'scene', obj: 'Collect the Ithorians’ droid from its bay', trigger: [36.6, 27.6, 3.5],
            actions: [['face', 'drdith', 'player'], ['say', [{ d: 'k2/201drdi', who: 'Ithorian Droid', e: [2, 3] }]]] },
          { type: 'clear', obj: 'Protect the droid',
            spawn: [['thugA', 36.1, 17.3], ['thugW', 40.2, 17], ['thugF', 35.8, 14], ['thugW', 40.1, 21], ['thugA', 44.3, 19.9]] },
          { type: 'clear', obj: 'Clear the way out', trigger: [42, 13, 5],
            spawn: [['thugW', 46.2, 11.9], ['thugRodian', 42.1, 8.7], ['thugF', 44.3, 10.1]] },
          { type: 'exit', obj: 'Take the droid to the residential module', at: [66.4, -42], r: 3 },
        ],
      },
      {
        map: 'k2/208tel', title: 'Citadel Station: Bumani Exchange', at: [-11, 6], face: [0, 1], allies: ['kreiaAlly', 'attonAlly'],
        people: ['vula', '203_slusk', 'ithorian_prisoner', 'exthug1', 'exthug2', 'exthug3', 'exthugl1', 'exthugl2'],
        cast: [person('203_luxa', 'n_twilekf', [22.1, 21.3], [0, 1], { head: 'k2/n_lala_xuh', tex: 'k2/n_lala_xua01', female: true })],
        doors: { front: [-11, 16.7, 0], office: [22.4, 16.7, 0] }, locked: ['front', 'office'],
        steps: [
          { type: 'scene', obj: 'Ask for Loppak Slusk', trigger: [-12.4, 11.6, 3], opens: ['front'],
            actions: [['face', 'vula', 'player'], ['say', [{ d: 'k2/208tel.203vula', who: 'Vula', e: [14, 15] }]]] },
          { type: 'clear', obj: 'Get past the guards', trigger: [-11, 17.4, 3],
            spawn: [['thugW', -9.5, 23.8], ['thugRodian', -13, 23.8], ['exchGamorrean', -11.3, 25.1]] },
          { type: 'scene', obj: 'Find Loppak Slusk', trigger: [8.4, 12, 4],
            actions: [['walk', 'exthugl1', 14.2, 3.4, 2.5], ['face', 'exthugl1', 'player'], ['face', '203_slusk', 'player'],
              ['say', [{ d: 'k2/203slusk', own: 'Loppak Slusk', e: [2, 7, 4, 13] }]]] },
          { type: 'boss', obj: 'Beat Loppak Slusk', boss: 'slusk', fromNpc: '203_slusk', at: [11.7, 3.7], trigger: [8.4, 12, 60], opens: ['office'],
            from: [['thugW', 'exthug1'], ['thugRodian', 'exthug2'], ['thugRodian', 'exthug3'], ['thugA', 'exthugl1'], ['thugRodian', 'exthugl2']] },
          { type: 'clear', obj: 'Search his office', trigger: [22.3, 14.4, 3],
            spawn: [['warbot', 21.3, 18.2], ['warbot', 23.4, 20], ['turret', 22.2, 27.8], ['turret', 18.1, 27.7]] },
          { type: 'scene', obj: 'Look through his terminal', trigger: [23.5, 25.5, 4],
            actions: [['spawn', '203_luxa'], ['face', '203_luxa', 'player'], ['say', [{ d: 'k2/203luxa', who: 'Luxa', e: [0, 1, 5, 6] }]]] },
          { type: 'boss', obj: 'Beat Luxa', boss: 'luxa', fromNpc: '203_luxa', at: [22.1, 21.3], trigger: [21.5, 25.5, 60],
            spawn: [['exchGamorrean', 20.5, 18.6], ['exchGamorrean', 24.5, 18.5]] },
          { type: 'scene', obj: 'Free the Ithorian prisoner', trigger: [-32.6, 28, 3],
            actions: [['hideProp', 'ith_cage'], ['hideProp', 'forcecage'], ['face', 'ithorian_prisoner', 'player'], ['say', [{ d: 'k2/208tel.ith_pris', who: 'Ithorian Prisoner', e: [0, 2, 3] }]]] },
          { type: 'exit', obj: 'Leave the Exchange', at: [-11, 1.4], r: 2.6 },
        ],
      },
    ],
  },

  // the mercenaries sent to the compound (204), and a shuttle to the surface (201). (Czerka's files: KOTOR has a droid
  // copy them, so the Exile's own break-in at the mainframe (209) is gone, user)
  citCzerka: {
    ...K2, name: 'Citadel Station: Czerka', blurb: 'Czerka sends mercenaries to finish the Ithorians: get back to the compound first',
    outfit: CLOTHES, music: 'k2/mus_bat_200.mp3', par: 540,
    parts: [
      {
        map: 'k2/204tel', title: 'Citadel Station: Attack on the Compound', at: [-37.1, -15.8], face: [-0.9, -0.3], allies: ['kreiaAlly', 'attonAlly'], people: ['204_habat'],
        cast: [person('merc_leader', 'pmbdm', [-61.1, -25.3], [0.3, 0.9], { head: 'k2/pmhc03', tex: 'k2/pmbd04' })],
        steps: [
          { type: 'clear', obj: 'Save the Ithorians', trigger: [-43.6, -21.6, 3], say: [{ d: 'k2/204moza', who: 'Moza (comm)', e: [26, 27, 28, 29] }],
            spawn: [['merc', -48.9, -29.8], ['mercF', -46.7, -27.9], ['mercBlade', -39.2, -30.2], ['mercB', -39.2, -28]] },
          { type: 'clear', obj: 'Clear the gardens', trigger: [-43.6, -41, 5],
            spawn: [['warbot', -48.9, -43.3], ['merc', -50.7, -52.1], ['mercB', -44.8, -54.8], ['mercF', -36.8, -52.2], ['mercBlade', -38.5, -44.2]] },
          { type: 'clear', obj: 'Reach the greenhouse', trigger: [-22.2, -39.4, 3.5],
            spawn: [['mercBlade', -20.2, -30], ['merc', -22, -32.4], ['warbot', -28.4, -33.1]] },
          { type: 'scene', obj: 'Get to Chodo Habat', trigger: [-57, -28, 4],
            actions: [['spawn', 'merc_leader'], ['face', 'merc_leader', '204_habat'],
              ['say', [{ d: 'k2/204tel.merclead', own: 'Mercenary Leader', e: [0, 1, 2, 3, 4, 5] }]]] },
          { type: 'boss', obj: 'Stop the mercenary leader', boss: 'mercLeader', fromNpc: 'merc_leader', at: [-61.1, -25.3], trigger: [-57, -28, 60],
            spawn: [['mercBlade', -58.8, -24.6], ['mercBlade', -57.3, -30]] },
          // Moza is safe, the shuttle is promised, and Chodo Habat heals what he can of the Exile
          { type: 'scene', obj: 'See to Chodo Habat', exit: true,
            actions: [['wait', 1.5], ['clearDead'], ['face', '204_habat', 'player'], ['say', [{ d: 'k2/204habat', own: HB, e: [223, 224, 225] }]],
              ['say', [{ d: 'k2/204habat', own: HB, e: [25, 26, 27, 28, 29, 30, 31, 32, 33, 36, 37, 38, 39, 41, 42, 43, 44, 45, 46, 50, 52, 53] }]],
              ['wait', 1.5]] },
        ],
      },
      {
        map: 'k2/201tel', title: 'Citadel Station: The Shuttle', at: [66.5, -37.5], face: [0, 1], allies: ['kreiaAlly', 'attonAlly'], people: true,
        skip: ['201_ith_drd', '201_tsf_ith', 'drdith'],
        // Carth calls the station from the Sojourn as the shuttle leaves (user: no Carth in sight). 201tel has no set
        // for his bridge, so it is a cutaway: Grenn at the TSF post (wp_201_gren), Carth at the far bay (mn_bay_iii)
        cast: [person('201_gren', 'n_repoff', [-13, 10], [0.6, -0.8], { head: 'k2/n_dolgrenh', tex: 'k2/n_tsfcmdr01' }),
          person('carth', 'pmbdm', [117.5, -3], [-1, 0], { head: 'k2/p_carthh', tex: 'k2/pmbd02' }),
          person('rep_aide', 'n_repsold', [115.6, -4.2], [0.8, 0.6])], // shots: the camera frames Carth past his aide
        steps: [
          { type: 'interact', obj: 'Board the Ithorians’ shuttle', at: [29.1, 49], r: 3, label: 'ORBITAL SHUTTLE' },
          { type: 'scene', obj: 'Board the Ithorians’ shuttle', exit: true,
            actions: [['spawn', '201_gren'], ['spawn', 'carth'], ['spawn', 'rep_aide'], ['say', [{ d: 'k2/201shu', own: 'Admiral Onasi', shots: true, e: [16, 17, 18, 19, 20, 21, 24, 25, 26, 27] }]]] },
        ],
      },
    ],
  },

  // shot down over the restoration zone (231); Bao-Dur; the Czerka site and its mercenaries (233).
  // (Meetra has her Force powers from Peragus on, once she has met Kreia: user)
  telosSurface: {
    ...K2, name: 'Telos: Restoration Zone', blurb: 'Shot down over a planet coming back to life, with an old soldier at your side',
    outfit: ROBE, music: 'k2/mus_bat_230.mp3', par: 720,
    parts: [
      {
        map: 'k2/231tel', title: 'Telos: Restoration Zone', at: [231.1, 275], face: [0.83, 0.56], allies: [], people: ['baodur', 'remote'],
        cast: [ATTON([229.3, 275.7], [0.8, 0.2]), KREIA([231, 273.2], [0.4, 0.8]),
          person('rod_killer', 'n_rodian', [295.3, 249.8], [-0.5, -0.8], { tex: 'k2/n_rodian04' }),
          person('dev_killer', 'n_commm', [296.7, 246.7], [-0.6, -0.7], { head: 'k2/n_devh', tex: 'k2/n_commm06' })],
        steps: [
          { type: 'scene', obj: 'Get back on your feet',
            actions: [['spawn', 'atton'], ['spawn', 'kreia'], ['face', 'baodur', 'player'],
              ['say', [{ d: 'k2/231sntry', e: [2, 3, 4, 5, 7, 8, 9] }]], ['say', [{ d: 'k2/231sntry', e: [14, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28] }]],
              ['remove', 'atton'], ['remove', 'kreia'], ['remove', 'baodur']] },
          { type: 'clear', obj: 'Deal with the droid that spotted you', trigger: [247, 256, 12], join: [['baodurAlly', 233.4, 272.6], ['attonAlly', 230, 272.6]], spawn: [['sentryDroid', 259.6, 242.9]] },
          { type: 'clear', obj: 'Break the mercenaries’ first post', trigger: [249, 214, 10], say: [{ d: 'k2/231bdur', e: [10, 11, 12, 13, 14] }],
            spawn: [['merc', 248.9, 199.1], ['mercB', 250.8, 198.4], ['mercBlade', 252.6, 199.4]] },
          { type: 'clear', obj: 'Follow the valley', trigger: [278, 228, 8], say: [{ d: 'k2/231bdur', e: [3, 4] }], spawn: [['sentryDroid', 282.8, 225.4]] },
          // a side story in place of the Czerka break-in (user): the two killers from the cells beside the Exile's,
          // sent down to work, see the price Goto has put on her head (rodkill)
          { type: 'scene', obj: 'Face the killers from the cells', trigger: [290, 243, 7],
            actions: [['spawn', 'rod_killer'], ['spawn', 'dev_killer'], ['face', 'rod_killer', 'player'], ['face', 'dev_killer', 'player'],
              ['say', [{ d: 'k2/231tel.rodkill', own: 'Rodian Killer', tag: 'rod_killer', e: [0, 2, 3, 4, 7, 8, 10, 11] }]]] },
          { type: 'clear', obj: 'Stop the killers', from: [['rodKiller', 'rod_killer'], ['devKiller', 'dev_killer']],
            spawn: [['merc', 299, 252], ['mercF', 300, 244.5]] },
          { type: 'clear', obj: 'Cross the meadow', trigger: [316.5, 284, 9],
            spawn: [['cannok', 314.1, 295.1], ['cannok', 319.1, 293.2], ['cannok', 322, 299]] },
          { type: 'clear', obj: 'Take the mercenary camp', trigger: [362, 259, 11], say: [{ d: 'k2/231bdur', e: [20, 21, 22, 23] }],
            spawn: [['merc', 378.6, 255.4], ['mercB', 378.5, 243.6], ['mercHeavy', 371.8, 250.7], ['mercBlade', 377.5, 249.7], ['mercHeavy', 384.6, 247.1]] },
          { type: 'clear', obj: 'Go on along the shore', trigger: [374, 205, 10],
            spawn: [['cannok', 390.6, 194.3], ['cannok', 380.2, 194], ['cannok', 368.8, 218.2]] },
          { type: 'clear', obj: 'Silence the gun turrets', trigger: [442, 209, 8],
            spawn: [['turretB', 457.6, 198], ['turretB', 452.1, 194.6], ['mercHeavy', 450, 206]] },
          { type: 'exit', obj: 'Reach the Czerka site', at: [457.4, 191], r: 4 },
        ],
      },
      {
        map: 'k2/233tel', title: 'Telos: Czerka Site', at: [477.9, 186.4], face: [0.71, 0.71], allies: ['baodurAlly', 'attonAlly'], people: ['233_mercdm', '233_mercc'],
        steps: [
          { type: 'clear', obj: 'Enter the Czerka site', trigger: [477.5, 203, 7], say: [{ d: 'k2/233bdur', e: [6, 7] }], spawn: [['sentryDroid', 477, 218.4]] },
          { type: 'scene', obj: 'Cross the excavation', trigger: [470, 236, 6],
            actions: [['face', '233_mercdm', 'player'], ['say', [{ d: 'k2/233mrcd', who: 'Mercenary', e: [0, 1, 3] }]]] },
          { type: 'clear', obj: 'Destroy the warbots', trigger: [470, 236, 60], from: [['mercBlade', '233_mercdm']],
            spawn: [['warbot', 472.7, 249.8], ['warbot', 465.8, 249.3]] },
          { type: 'scene', obj: 'Find the landing pad', trigger: [494, 261, 6],
            actions: [['face', '233_mercc', 'player'], ['say', [{ d: 'k2/233mrcc', own: 'Mercenary Captain', e: [0, 1, 2, 4, 5, 7, 8] }]]] },
          { type: 'boss', obj: 'Beat the mercenary captain', boss: 'mercCaptain', fromNpc: '233_mercc', at: [501.3, 254.3], trigger: [494, 261, 60],
            spawn: [['mercScout', 496.2, 251.7], ['mercHeavy', 503.6, 250.4], ['merc', 499.1, 249.9]] },
          { type: 'clear', obj: 'Clear the camp', trigger: [534, 254, 8],
            spawn: [['mercScout', 549, 256.5], ['mercHeavy', 551.4, 254.2], ['mercScout', 541.2, 246]] },
          { type: 'clear', obj: 'Take the landing pad', trigger: [547, 242, 6],
            spawn: [['mercHeavy', 549.4, 233.2], ['mercScout', 541.2, 223.4], ['turretB', 537.1, 232.7], ['turretB', 540.6, 236]] },
          { type: 'interact', obj: 'Get into the shield network', at: [559.2, 224.5], r: 2.6, label: 'LANDING PAD',
            then: [{ d: 'k2/233bdur', e: [10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 22, 23, 24] }] },
          { type: 'clear', obj: 'Fight through to the old base', trigger: [526, 225, 5],
            spawn: [['mercScout', 517, 229.4], ['merc', 519.2, 226.1], ['mercB', 517.2, 221.1], ['mercScout', 519.9, 219.6]] },
          { type: 'exit', obj: 'Enter the underground base', at: [521.7, 206.2], r: 3 },
        ],
      },
    ],
  },

  // the sealed military base under the zone (232): its droids still guard an orbital shuttle
  telosBase: {
    ...K2, name: 'Telos: Underground Base', blurb: 'An abandoned military base, its droids still on watch, and one old shuttle',
    outfit: ROBE, music: 'k2/mus_bat_230.mp3', par: 780,
    parts: [
      {
        map: 'k2/232tel', title: 'Telos: Underground Base', at: [-5, -5.7], face: [0, 1], allies: ['baodurAlly', 'attonAlly'],
        doors: { first: [-4.9, 9.5, 0] }, locked: ['first'], fieldsBy: 'Bao-Dur', // his arm gets through them
        cast: [HK50('232_hk501', [66, 100.5], [0.6, -0.8]), HK50('232_hk502', [68.6, 103], [0, -1]), HK50('232_hk503', [70.8, 100], [-0.7, -0.7])],
        steps: [
          { type: 'scene', obj: 'Get through the shielded door', trigger: [-5, 4.6, 3.5], opens: ['first'],
            actions: [['say', [{ d: 'k2/232bdur', who: BD, e: [0, 1, 3, 4] }]]] },
          { type: 'clear', obj: 'Destroy the gun turrets', trigger: [-4.9, 13.5, 3.5],
            spawn: [['turretB', -11.9, 29.6], ['turretB', -8.5, 29.6], ['turretB', -1.1, 29.6], ['turretB', 2.1, 29.6]] },
          { type: 'clear', obj: 'Go deeper into the base', trigger: [-4.9, 47.6, 3.5],
            spawn: [['milDroid', -12.9, 63.9], ['milDroid', -5.5, 56], ['milDroid', 2.8, 63.7]] },
          { type: 'clear', obj: 'Clear the crossing', trigger: [-4.9, 90, 4],
            spawn: [['milDroid', -11.8, 97.4], ['milDroid', 2.7, 99], ['milDroid', 5.1, 95]] },
          { type: 'clear', obj: 'Clear the workshop', trigger: [15.4, 97.2, 4],
            spawn: [['milDroid', 36.6, 104], ['milDroid', 36.7, 90.4], ['turretB', 31.8, 104.6], ['turretB', 41.4, 89.6], ['turretB', 41.4, 104.7], ['turretB', 31.8, 89.6]] },
          { type: 'scene', obj: 'Look for the shuttle', trigger: [53, 97.2, 4],
            actions: [['say', [{ d: 'k2/232bdur', who: BD, e: [8, 9, 10, 11, 12] }]]] },
          { type: 'boss', obj: 'Beat the tank droid', boss: 'tankDroid', at: [68.5, 80], trigger: [57, 92, 7], spawn: [['milDroid', 80, 84], ['milDroid', 81, 108]] },
          { type: 'clear', obj: 'Find the bay controls', trigger: [68.5, 163, 4.5],
            spawn: [['milDroid', 61, 171.3], ['milDroid', 80.9, 163.9], ['milDroid', 68.5, 178]] },
          { type: 'clear', obj: 'Go round to the command post', trigger: [34, 196.8, 4.5],
            spawn: [['milDroid', 23.8, 194.7], ['milDroid', 23.9, 198.1], ['milDroid', 6, 196.9], ['milDroid', 3.6, 199.4], ['milDroid', 3.1, 193.1]] },
          { type: 'interact', obj: 'Open the hangar doors', at: [9, 192.2], r: 2.6, label: 'BAY CONTROL' },
          { type: 'clear', obj: 'Reach the reactor', trigger: [-72.6, 151, 5],
            spawn: [['turretB', -65.3, 140.9], ['turretB', -65.2, 132.2], ['turretB', -80.2, 132.3], ['turretB', -80.2, 141], ['milDroid', -72.6, 130]] },
          { type: 'interact', obj: 'Bring the reactor up', at: [-69.4, 114.9], r: 2.6, label: 'REACTOR' },
          // the power wakes the droids standing in the maintenance chamber (g_drd_inact)
          { type: 'clear', obj: 'Fight back to the shuttle', trigger: [-6, 197, 6],
            spawn: [['milDroid', -3.7, 207.5], ['milDroid', 2.9, 201.3], ['milDroid', 9.6, 207.5]] },
          { type: 'interact', obj: 'Board the shuttle', at: [64, 97.6], r: 4, label: 'ORBITAL SHUTTLE' },
          // the HK-50s reach the empty pad after the shuttle has gone (user: they talked unseen). The Exile is moved
          // off the pad, out of the shot
          { type: 'scene', obj: 'Board the shuttle', exit: true,
            actions: [['hideProp', 'telosshuttle'], ['place', 'player', -69.4, 118, 0, 1],
              ['spawn', '232_hk501'], ['spawn', '232_hk502'], ['spawn', '232_hk503'],
              ['say', [{ d: 'k2/hk50_cut', own: HK, tag: '232_hk501', shots: true, e: [0, 1, 2, 3, 4] }]]] },
        ],
      },
    ],
  },

  // the polar crash site (261), the academy Atris has hidden there (262), and the Ebon Hawk
  telosAcademy: {
    ...K2, name: 'Telos: Secret Academy', blurb: 'Something is hidden under the ice at the pole: your ship, and the one who judged you',
    outfit: ROBE, music: 'k2/mus_bat_260.mp3', par: 540,
    parts: [
      {
        map: 'k2/261tel', title: 'Telos: Polar Plateau', at: [-59.6, 43.3], face: [0, 1], allies: [], people: ['hk501', 'hk502', 'hk503'],
        // Atris's handmaidens, who stop the party once the droids are down
        cast: [person('sis_a', 'p_handmaidenbb', [-59.6, 59.5], [0, -1], { female: true }), person('sis_b', 'p_handmaidenbb', [-57.3, 58.6], [-0.4, -0.9], { female: true }),
          person('sis_c', 'p_handmaidenbb', [-61.9, 58.6], [0.4, -0.9], { female: true })],
        steps: [
          { type: 'scene', obj: 'Climb out of the wreck', trigger: [-59.6, 53, 4.5],
            actions: [['face', 'hk502', 'player'], ['face', 'hk503', 'player'], ['face', 'hk501', 'player'],
              ['say', [{ d: 'k2/hk501', e: [7, 8, 9, 10, 11, 12, 15, 16, 17] }]]] },
          { type: 'clear', obj: 'Destroy the assassin droids', trigger: [-59.6, 53, 60], join: [['attonAlly', -57.7, 41], ['kreiaAlly', -62, 41]],
            from: [['hk50', 'hk501'], ['hk50', 'hk502'], ['hk50', 'hk503']] },
          // (user) "Lay down your weapons and you shall not be hurt": KOTOR 2 has it in the handmaiden's global dialogue
          // (gbl handmaiden.dlg 310-313: her sisters' warning, Kreia's "Do as they say"); the Exile then wakes in the academy
          { type: 'scene', obj: 'Meet the academy’s guards', exit: true,
            actions: [['wait', 1], ['spawn', 'sis_a'], ['spawn', 'sis_b'], ['spawn', 'sis_c'], ['face', 'sis_a', 'player'], ['face', 'sis_b', 'player'], ['face', 'sis_c', 'player'],
              ['say', [{ d: 'k2/handmaiden', own: 'Handmaiden', tag: 'sis_a', e: [310, 311, 312, 313] }]]] },
        ],
      },
      {
        map: 'k2/262tel', title: 'Telos: Secret Academy', at: [2.6, 41.5], face: [0, -1], allies: [], people: ['sister1', 'sister2', 'sister3', 'sister4', 'sister5'],
        cast: [person('atris_c', 'p_atrisbb', [2.7, -44.1], [0, 1], { female: true }), person('handmaiden', 'p_handmaidenbb', [5, -42], [0, 1], { female: true }),
          person('echani_c', 'p_handmaidenbb', [-45.2, 70.4], [0.8, -0.6], { female: true }),
          KREIA([0.9, 76.8], [0, -1]), ATTON([5.4, 75.1], [-0.5, -0.8]), BAODUR([-3.7, 74.9], [0.5, -0.8])],
        steps: [
          { type: 'scene', obj: 'Answer the summons to the council chamber', trigger: [2.7, -37.5, 4],
            actions: [['spawn', 'handmaiden'], ['spawn', 'atris_c'], ['face', 'atris_c', 'player'],
              ['say', [{ d: 'k2/atris', own: 'Atris', e: [6, 7, 17, 18, 20, 37, 42, 43, 45, 46, 48, 49, 50, 51, 52, 56, 60, 61, 62, 63, 65] }]]] },
          { type: 'scene', obj: 'Accept the handmaidens’ challenge', trigger: [-41, 66.4, 4],
            actions: [['remove', 'atris_c'], ['remove', 'handmaiden'], ['remove', 'sister3'], ['remove', 'sister4'],
              ['spawn', 'echani_c'], ['face', 'echani_c', 'player'],
              ['say', [{ d: 'k2/fight', who: EC, e: [33, 34, 35, 36, 37, 38, 39, 40] }]]] },
          { type: 'clear', obj: 'Win the first bout', from: [['echani', 'echani_c']], then: [{ d: 'k2/fight', who: EC, e: [13, 14] }] },
          { type: 'clear', obj: 'Win against two of them', spawn: [['echani', -48, 70.5], ['echani', -45.5, 72.3]], then: [{ d: 'k2/fight', who: EC, e: [15, 16, 17, 18] }] },
          { type: 'clear', obj: 'Win against all five', then: [{ d: 'k2/fight', who: EC, e: [28, 29] }],
            spawn: [['echaniStaff', -48, 70.5], ['echaniStaff', -45.5, 72.3], ['echaniStaff', -40, 63.5], ['echaniStaff', -38.4, 65], ['echaniStaff', -42.9, 63.7]] },
          { type: 'scene', obj: 'Free your companions', trigger: [1.2, 69.8, 4],
            actions: [['spawn', 'atton'], ['spawn', 'kreia'], ['spawn', 'baodur'], ['hideProp', 'atton_cage_block'], ['hideProp', 'kreia_cage_block'], ['hideProp', 'baodur_cage_block'],
              ['hideProp', 'attoncell'], ['hideProp', 'kreiacell'], ['hideProp', 'forcecage2bd'],
              ['face', 'kreia', 'player'], ['face', 'atton', 'player'], ['say', [{ d: 'k2/262atton', who: AT, e: [48, 60, 62, 63, 64, 67, 68] }]],
              ['face', 'kreia', 'player'], ['say', [{ d: 'k2/262kreia', own: KR, e: [1, 2, 7, 8, 14, 12, 26] }]],
              ['remove', 'atton'], ['remove', 'kreia'], ['remove', 'baodur']] },
          { type: 'exit', obj: 'Take the Ebon Hawk', at: [59.6, 96.4], r: 4, join: [['attonAlly', 4, 72], ['kreiaAlly', 1, 73]] },
        ],
      },
      {
        // meanwhile, Atris at her window as the Ebon Hawk leaves (atris.dlg 70-85, wp_atriswind_2): she and her handmaiden
        // talk alone, so the Exile and her party are not there
        map: 'k2/262tel', title: 'Meanwhile, at the academy', at: [2.7, -52], face: [0, -1], allies: [], meanwhile: true,
        cast: [person('atris_c', 'p_atrisbb', [2.7, -62.4], [0, -1], { female: true }), person('handmaiden', 'p_handmaidenbb', [2.9, -58.6], [0, -1], { female: true })],
        steps: [
          { type: 'scene', obj: 'Meanwhile, at the academy', exit: true,
            actions: [['spawn', 'atris_c'], ['spawn', 'handmaiden'], ['wait', 0.3],
              ['say', [{ d: 'k2/atris', own: 'Atris', tag: 'atris_c', shots: true, e: [70, 72, 73, 79, 80, 81, 82, 83, 84, 85] }]]] },
        ],
      },
    ],
  },
};
