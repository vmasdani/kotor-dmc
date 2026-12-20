// Bloody Palace (user): 100 floors and a last one, for each game. Ten blocks of ten floors, one planet each,
// a boss on every tenth floor, then a rest area: a quiet spot of the planet just cleared with its area theme,
// where the loadout can be changed. Everything is unlocked from floor 1 (outfits, both weapons, the Force
// on or off, every style), always alone (user), and death is not the end: the player gets up on the same
// floor and goes on (user: "don't make too strict"). Progress is saved at the start of every floor.
//
// URL: ?palace=k1|k2&floor=<n> (a floor) or &rest=1 (the rest area after floor n, n = 10, 20 ... 100).
// One page plays the floors that share an area; the next area is a reload.
//
// Areas (user): open ones only, or a closed one if it is roomy and round (the Coruscant council chamber).
// Nothing small: no Endar Spire, no Ebon Hawk. Each `at` is the most open spot of the area's walkmesh
// near where the campaign starts there (KOTOR x, y), measured from the walkmesh.
import { K2 } from './campaign_k2.js';
import * as THREE from 'three';
import { PALACE_OUTFITS, GUNS } from './loadout.js';

// areas no campaign plays: their look in the area list (main.js MAPS)
export const PALACE_MAPS = {
  'k2/950cor': { name: 'KOTOR 2: Jedi Council Chamber, Coruscant', bg: 0x0a0c12, fog: [40, 160] },
};

// a block: planet, battle music, `segs` = [area, at, floors, enemy kinds] (floors add up to 9; a kind with
// '!' comes at most once a floor), `boss` = [fighter, area, at, bossAt?, extra fighter settings?, boss music?],
// and the rest area's music (the planet's own theme). A boss whose area is the last seg's is fought on the same page
const B = (planet, music, segs, boss, rest) => ({ planet, music, segs, boss, rest });
const BLOCKS = {
  k1: [
    B('Taris', 'mus_bat_tarisup.mp3', [
      ['m02ac', [75, 99.5], 3, ['trooper', 'sithBlade', 'sithPatrolOfc', 'trooperLead']],
      ['m04aa', [294.8, 146.4], 3, ['rakghoul', 'rakghoulA', 'vulkar', 'vulkarGun', 'gamorrean', 'gamorreanB'], 'mus_bat_gang.mp3'],
      ['m08aa', [50.6, 62.3], 3, ['duros', 'trandoGun', 'bountyHunter', 'twilekGuard', 'gamorreanC'], 'mus_bat_gang.mp3'],
    ], ['bendak', 'm02ae', [209.6, 100], { pos: [190.5, 99.9, 0], dir: [1, 0] }], 'mus_area_tarisup.mp3'),
    B('Dantooine', 'mus_bat_enclave.mp3', [
      ['m14ab', [127.3, 139.9], 3, ['mando', 'mandoBlade', 'probeDroid']],
      ['m14ad', [474.7, 113.2], 3, ['mando', 'mandoBlade', '!warDroid']],
      ['m14aa', [222.3, 135.1], 3, ['darkJedi', 'darkJediF', 'spyderDroid', 'sithAppren'], 'mus_bat_acad.mp3'],
    ], ['juhani', 'm14ac', [431, 380], { pos: [441.386, 380.159, 62.531], dir: [-1, 0] }], 'mus_area_enclave.mp3'),
    B('Tatooine', 'mus_bat_desert.mp3', [
      ['m17aa', [151, 70], 3, ['darkJedi', 'darkJediDbl', 'czerka', 'rodian'], 'mus_bat_townint.mp3'],
      ['m18aa', [76, 321], 3, ['tusken', 'tuskenG', 'tuskenH']],
      ['m18ab', [135, 228.3], 3, ['tusken', 'tuskenH', 'walrus', 'rodian', 'gamorreanD']],
    ], ['calo', 'm18ac', [300, 280], { pos: [320, 285, 81.8], dir: [-0.97, -0.24] }], 'mus_area_townint.mp3'),
    B('Kashyyyk', 'mus_bat_shadow.mp3', [
      ['m25aa', [129, 92.9], 3, ['kataarn', 'kinrath', '!mkFour']],
      ['m24aa', [82.1, 140.7], 3, ['kinrath', 'kataarn', 'trandoBlade', 'trandoGun']],
      ['m22ab', [179, 332.5], 3, ['czerka', 'czerkaA', 'czerkaCapt', 'wookie'], 'mus_bat_kash.mp3'],
    ], ['chuundar', 'm22ab', [179, 332.5]], 'mus_area_kash.mp3'),
    B('Manaan', 'mus_bat_hrakert.mp3', [
      ['m26ad', [349.4, 155.2], 3, ['sithAgent', 'sithPatrolOfc', 'trooper', '!darkJedi'], 'mus_bat_ahto.mp3'],
      // inside the station's main hall: the open floor at [156, 163.9] was the sea bed outside its windows (user)
      ['m28aa', [148.5, 126.5], 3, ['selkathCrazed', 'mkFour', 'selkath', 'selkathH']],
      ['m28ab', [195.9, 36], 3, ['firaxa', 'selkathCrazed']],
    ], ['firaxaBull', 'm28ad', [98.5, 150.4], null, { hp: 700, boss: true }], 'mus_area_ahto.mp3'),
    B('Korriban', 'mus_bat_valsith.mp3', [
      ['m35aa', [121.2, 71.8], 3, ['sithStudent', 'sithStudentB', 'sithStudentF', 'sithStudentT']],
      ['m36aa', [82.2, 145.1], 3, ['tukata', 'tukataDire', '!terentatekS']],
      ['m39aa', [50.3, 44.9], 3, ['sithAppren', 'darkJedi', 'darkJediF', 'warDroid']],
    ], ['uthar', 'm39aa', [50.3, 44.9]], 'mus_area_valsith.mp3'),
    B('Leviathan', 'mus_bat_sithbs.mp3', [
      ['m40ac', [106.8, 95.5], 5, ['trooper', 'sithBlade', 'sithPatrolOfc', 'darkJedi', 'warDroid']],
      ['m40ad', [262, 55], 4, ['trooper', 'darkJediF', 'assassinDroid', 'trooperLead']],
    ], ['saul', 'm40ad', [262, 55], { pos: [276.36, 54.81, 9.0], dir: [-1, 0] }], 'mus_theme_sith.mp3'),
    B('Lehon', 'mus_bat_ruins.mp3', [
      ['m41aa', [46, 125.4], 3, ['rakata', 'rakataBlack']],
      ['m43aa', [33.2, 136], 3, ['rakataBlack', 'rakata', 'mkTwo']],
      ['m41ad', [176, 128], 3, ['rancorS', 'rakata']],
    ], ['rancor', 'm41ad', [176, 128], { pos: [220.11, 157.39, 36.94], dir: [-0.71, -0.71] }], 'mus_area_ruins.mp3'),
    B('Star Forge', 'mus_bat_slehey.mp3', [
      ['m45ac', [39.6, -43.9], 9, ['darkJedi', 'darkJediF', 'darkJediDbl', 'trooper', 'sithBlade', 'warDroid', 'assassinDroid']],
    ], ['bandon', 'm45ac', [39.6, -43.9]], 'mus_area_sforge.mp3'),
    B('Star Forge', 'mus_bat_slehey.mp3', [
      ['m45ad', null, 9, ['darkJedi', 'darkJediF', 'darkJediDbl', 'sithAppren', 'warDroid5']],
    ], ['bastilaFallen', 'm44ac', [56, 63.7]], 'mus_theme_bast.mp3'),
  ],
  k2: [
    B('Peragus', 'k2/mus_bat_100.mp3', [
      ['k2/101per', [84.4, -11.3], 3, ['miningDroid', 'excavator']],
      ['k2/106per', [16.8, 14.3], 3, ['miningDroid', 'sithAssassin', '!hk50']],
      ['k2/107per', [19.1, 7.1], 3, ['sithAssassin', 'hk50', 'sithTrooper2']],
    ], ['hk50', 'k2/107per', [19.1, 7.1], null, { hp: 500, boss: true }], 'k2/mus_a_100.mp3'),
    B('Telos', 'k2/mus_bat_200.mp3', [
      ['k2/201tel', [42.1, 16.3], 3, ['thugA', 'thugW', 'thugF', 'thugRodian']],
      ['k2/231tel', [252.4, 266.9], 3, ['merc', 'mercB', 'mercF', 'mercScout', 'mercBlade', 'cannok'], 'k2/mus_bat_230.mp3'],
      ['k2/232tel', [68.3, 90.4], 3, ['czerkaGuard', 'sentryDroid', 'milDroid', 'mercHeavy'], 'k2/mus_bat_230.mp3'],
    ], ['tankDroid', 'k2/232tel', [68.3, 90.4], { pos: [68.5, 80, 6.8], dir: [0, 1] }], 'k2/mus_a_262.mp3'),
    B('Nar Shaddaa', 'k2/mus_bat_300.mp3', [
      ['k2/302nar', [52.6, 88.4], 3, ['serroco', 'serrocoVet', 'weequay', 'aqualish']],
      ['k2/305nar', [-41.4, -3.9], 3, ['gand', 'ubese', 'ubeseBlade', 'trandoshan', 'trandoshanB'], 'k2/mus_bat_303.mp3'],
      ['k2/351nar', [-0.1, -65.3], 3, ['gotoDroid', 'gotoSphere', 'twinSun2', 'redEclipse'], 'k2/mus_bat_351.mp3'],
    ], ['hanharr', 'k2/351nar', [-0.1, -65.3]], 'k2/mus_a_300.mp3'),
    B('Dxun', 'k2/mus_bat_400.mp3', [
      ['k2/401dxn', [-109.5, -144.6], 3, ['maalraas', 'boma', '!kathHoundB']],
      ['k2/402dxn', [15.9, 16.4], 3, ['maalraas', 'zhug', 'zhugDroid', 'sithAssassinD']],
      ['k2/403dxn', [-11.7, 138.3], 3, ['mandoNar', 'mandoNarGun']],
    ], ['bralor', 'k2/403dxn', [-11.7, 138.3]], 'k2/mus_a_400.mp3'),
    B('Onderon', 'k2/mus_bat_500.mp3', [
      ['k2/501ond', [-10.4, 91.9], 3, ['izizThug', 'izizHunter', 'izizHunterF', 'izizRodian', 'izizAqualish', 'izizBlade']],
      ['k2/511ond', [45, -29.1], 3, ['vakluTroop', 'vakluBlade', 'sithCommando']],
      ['k2/506ond', [-10.4, 146.5], 3, ['vakluTroop', 'vakluBlade', 'sithAssassinD', 'sithElite']],
    ], ['vakluBoss', 'k2/506ond', [-10.4, 146.5]], 'k2/mus_a_500.mp3'),
    B('Dantooine', 'k2/mus_bat_600.mp3', [
      ['k2/601dan', [494.3, 85.1], 3, ['kinrathK', 'laigrek', 'salvager', 'salvagerOld', 'swoopGoon']],
      ['k2/605dan', [210.3, 134.1], 3, ['caveMerc', 'caveAqualish', 'mercBladeM', 'merc']],
      ['k2/610dan', [0.3, -170.2], 3, ['mercBladeM', 'mercHeavy', 'caveMerc', '!laigrek']],
    ], ['azkul', 'k2/610dan', [0.3, -170.2]], 'k2/mus_a_650.mp3'),
    B('Korriban', 'k2/mus_bat_700.mp3', [
      ['k2/701kor', [82.2, 145.1], 3, ['hssiss', 'shyrackK', 'tukataK']],
      ['k2/702kor', [121.2, 70.5], 6, ['dkAppren', 'dkJedi', 'dkJediF', 'sithAssassin']],
    ], ['revanV', 'k2/702kor', [121.2, 70.5]], 'k2/mus_a_701.mp3'),
    B('The Ravager', 'k2/mus_bat_800.mp3', [
      ['k2/851nih', [137.2, -3.3], 5, ['sithCommando', 'sithCommandoM', 'sithElite', 'sithGren', 'sithOfficer', 'zombie']],
      ['k2/852nih', [-45.1, 67.8], 4, ['sithAssassin', 'sithElite', 'dkAppren', 'zombie']],
    ], ['nihilus', 'k2/852nih', [-45.1, 67.8]], 'k2/mus_a_200.mp3'),
    B('Malachor V', 'k2/mus_bat_900.mp3', [
      ['k2/902mal', [-1.1, -70.5], 5, ['stormBeast', 'zombie', 'sithAssassin']],
      ['k2/903mal', [27.9, 76.8], 4, ['dkAppren', 'dkJedi', 'dkJediF', 'sithAssassin']],
    ], ['stormBeastL', 'k2/902mal', [-1.1, -70.5]], 'k2/mus_a_900.mp3'),
    // an area the story never plays (user: "like coruscant jedi council in kotor 2"): round and roomy
    B('Coruscant', 'k2/mus_bat_final.mp3', [
      ['k2/950cor', [0, -0.6], 9, ['dkJedi', 'dkJediF', 'dkJediDbl', 'dkAppren', 'sithAssassin']],
    ], ['sionBoss', 'k2/950cor', [0, -0.6], null, null, 'k2/mus_sion.mp3'], 'k2/mus_jedi.mp3'),
  ],
};
// the rest area (user): aboard the Ebon Hawk, where a portal opens; walking into it goes on to the next floor.
// `at`: where the player stands, `portal`: 4.5 m ahead on clear floor (KOTOR x, y; measured on the walkmesh)
const HAWK = {
  k1: { map: 'm12aa', at: [50.6, 49.5], portal: [55.1, 49.5] },
  k2: { map: 'k2/003ebo', at: [52.6, 73.5], portal: [52.6, 78] },
};
// floor 101: the game's last fight
const LAST = {
  k1: { planet: 'Star Forge', boss: ['malak', 'm45ad', null, { pos: [202.176, 247.608, 0.157], dir: [0, -1] }], music: 'mus_bat_malak.mp3' },
  k2: { planet: 'Trayus Core', boss: ['trayaLast', 'k2/904mal', [-11, 10.6]], music: 'k2/mus_traya.mp3' },
};
export const LAST_FLOOR = 101;
// the stage select (start menu, user: to check the maps): each ten floors with its areas floor by floor and its boss
// on the tenth, then the last floor
export function palaceStages(g) {
  const out = BLOCKS[g].map((b, i) => {
    let f = i * 10 + 1;
    const areas = b.segs.map(([map, , n]) => { const a = { map, from: f, to: f + n - 1 }; f += n; return a; });
    return { from: i * 10 + 1, to: i * 10 + 10, planet: b.planet, areas, boss: b.boss[0], bossMap: b.boss[1] };
  });
  out.push({ from: LAST_FLOOR, to: LAST_FLOOR, planet: LAST[g].planet, areas: [], boss: LAST[g].boss[0], bossMap: LAST[g].boss[1] });
  return out;
}

// ---------------------------------------------------------------- saved state
const RUN_KEY = (g) => `kotordmc.palace.${g}.v1`;      // { floor, rest, time, deaths }: where the run goes on
const BEST_KEY = (g) => `kotordmc.palace.${g}.best.v1`; // { floor, time }: deepest floor; time of a full clear
const LO_KEY = (g) => `kotordmc.palace.${g}.loadout.v1`;
export const loadRun = (g) => JSON.parse(localStorage.getItem(RUN_KEY(g)) || 'null');
export const saveRun = (g, r) => localStorage.setItem(RUN_KEY(g), JSON.stringify(r));
export const clearRun = (g) => localStorage.removeItem(RUN_KEY(g));
export const loadBest = (g) => JSON.parse(localStorage.getItem(BEST_KEY(g)) || 'null');
export const palaceUrl = (g, floor, rest = false) => `?palace=${g}&floor=${floor}${rest ? '&rest=1' : ''}`;

// the loadout, picked at the start of a run and in every rest area
const GUN_IDS = ['blaster', 'holdout', 'heavy', 'ion', 'sonic', 'disruptor'];
export function palaceLoadout(g) {
  const lo = { outfit: 0, weapon: 'saber', force: true, gun: 'blaster', ...JSON.parse(localStorage.getItem(LO_KEY(g)) || '{}') };
  if (!PALACE_OUTFITS[g][lo.outfit]) lo.outfit = 0;
  if (!GUN_IDS.includes(lo.gun)) lo.gun = 'blaster';
  return lo;
}
// the choices, each cycled with ◀ ▶: [key, label, [[value, name], ...]]
export const loadoutChoices = (g) => [
  ['outfit', 'Outfit', PALACE_OUTFITS[g].map(([n], i) => [i, n])],
  ['weapon', 'Weapon', [['saber', 'Lightsaber'], ['vibro', g === 'k2' ? 'Vibroblade' : 'Vibrosword']]],
  ['force', 'Force powers', [[true, 'On'], [false, 'Off']]],
  ['gun', 'Blaster', GUN_IDS.map((k) => [k, GUNS[k].name])],
];
export function cycleLoadout(g, key, d) {
  const lo = palaceLoadout(g), opts = loadoutChoices(g).find((c) => c[0] === key)[2];
  const i = opts.findIndex(([v]) => v === lo[key]);
  lo[key] = opts[(i + d + opts.length) % opts.length][0];
  localStorage.setItem(LO_KEY(g), JSON.stringify(lo));
  return lo;
}
export const loadoutValue = (g, key) => { const lo = palaceLoadout(g); return loadoutChoices(g).find((c) => c[0] === key)[2].find(([v]) => v === lo[key])?.[1] || '-'; };

// ---------------------------------------------------------------- floors
export const blockOf = (g, floor) => (floor > 100 ? LAST[g] : BLOCKS[g][Math.ceil(floor / 10) - 1]);
export const firstArea = (g) => BLOCKS[g][0].segs[0][0];
export const planetOf = (g, floor) => blockOf(g, floor)?.planet || '';

// the same floor always gets the same enemies (a small seeded random)
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// one floor's enemies: more of them deeper in a block and deeper in the palace (2 to 8)
function floorWave(g, floor, kinds) {
  const k = (floor - 1) % 10, b = Math.floor((floor - 1) / 10);
  const n = Math.min(8, 2 + Math.floor(k / 3) + Math.floor(b / 2));
  const r = rng(floor * 7919 + (g === 'k2' ? 1 : 0));
  const once = new Set(), out = new Map();
  for (let i = 0, tries = 0; i < n && tries < 40; tries++) {
    let kind = kinds[Math.floor(r() * kinds.length)];
    if (kind.startsWith('!')) { kind = kind.slice(1); if (once.has(kind)) continue; once.add(kind); }
    out.set(kind, (out.get(kind) || 0) + 1);
    i++;
  }
  return [...out];
}

// the stage main.js plays for one page: a floor and the ones after it in the same area, or a rest area.
// Shaped like main.js STAGES (map, at, waves, boss, bossAt, music, loadout), plus `palace`
export function palaceStage(g, floor, rest) {
  if (!BLOCKS[g]) return null;
  floor = Math.max(1, Math.min(LAST_FLOOR, Math.round(floor) || 1));
  const lo = palaceLoadout(g), [, wear] = PALACE_OUTFITS[g][lo.outfit];
  const who = g === 'k2' ? { game: 'k2', head: K2.head, hero: K2.hero, sword: K2.sword } : { game: null, head: null, hero: 'Avner', sword: null } /* (user) not Revan: the name is the story's secret (campaign.js k1Hero) */;
  const base = { ...who, outfit: wear.outfit, tex: wear.tex || null, saber: lo.weapon === 'saber', force: !!lo.force, gun: GUNS[lo.gun], allies: [], fighters: [] };
  if (rest) {
    const cleared = Math.max(10, Math.min(100, Math.round(floor / 10) * 10)), bl = blockOf(g, cleared), H = HAWK[g];
    return { ...base, name: `${bl.planet}: Rest area`, map: H.map, at: H.at, music: bl.rest, waves: [],
      palace: { game: g, rest: true, cleared, planet: bl.planet, portal: H.portal } };
  }
  const bl = blockOf(g, floor);
  if (floor === LAST_FLOOR) {
    const [boss, map, at, bossAt] = bl.boss;
    return { ...base, name: `${bl.planet}: Floor ${floor}`, map, at, music: bl.music, waves: [], boss, bossAt, palace: { game: g, floors: [], bossFloor: floor, planet: bl.planet } };
  }
  const blockStart = Math.floor((floor - 1) / 10) * 10 + 1, bossFloor = blockStart + 9;
  const [boss, bMap, bAt, bossAt, bossCfg, bossMusic] = bl.boss;
  if (floor === bossFloor) {
    return { ...base, name: `${bl.planet}: Floor ${floor}`, map: bMap, at: bAt, music: bossMusic || bl.music, waves: [], boss, bossAt, bossCfg,
      palace: { game: g, floors: [], bossFloor, planet: bl.planet } };
  }
  // the seg this floor is in, and the floors left in it
  let f = blockStart;
  for (const [map, at, count, kinds, music] of bl.segs) {
    if (floor < f + count) {
      const floors = [];
      for (let i = floor; i < f + count; i++) floors.push(i);
      const withBoss = bMap === map && f + count === bossFloor; // the boss in the same area: no reload before it
      return { ...base, name: `${bl.planet}: Floor ${floor}`, map, at, music: music || bl.music, waves: floors.map((n) => floorWave(g, n, kinds)),
        boss: withBoss ? boss : null, bossAt: withBoss ? bossAt : null, bossCfg: withBoss ? bossCfg : null, bossMusic: withBoss ? bossMusic : null,
        palace: { game: g, floors, bossFloor: withBoss ? bossFloor : null, planet: bl.planet } };
    }
    f += count;
  }
  return null;
}

// every enemy kind and fighter a game's palace uses (setup: the KOTOR 2 files they need come from the quoted names)
export function palaceKinds(g) {
  const kinds = new Set(), bosses = new Set();
  for (const bl of [...BLOCKS[g], LAST[g]]) {
    for (const s of bl.segs || []) for (const k of s[3]) kinds.add(k.replace('!', ''));
    bosses.add(bl.boss[0]);
  }
  return { kinds: [...kinds], bosses: [...bosses] };
}

// ---------------------------------------------------------------- the rest area's portal
// A ring of red light that opens in front of the player, a swirl inside it. Walked into: the next floor
let _swirl = null;
function swirlTexture() {
  if (_swirl) return _swirl;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const x = cv.getContext('2d'), c = 128;
  const bg = x.createRadialGradient(c, c, 0, c, c, c);
  bg.addColorStop(0, 'rgba(255,240,220,0.95)'); bg.addColorStop(0.25, 'rgba(255,110,60,0.7)'); bg.addColorStop(0.75, 'rgba(160,20,30,0.45)'); bg.addColorStop(1, 'rgba(60,0,10,0)');
  x.fillStyle = bg; x.fillRect(0, 0, 256, 256);
  // spiral arms
  x.lineWidth = 6; x.lineCap = 'round';
  for (let arm = 0; arm < 5; arm++) {
    x.beginPath();
    for (let i = 0; i <= 60; i++) {
      const r = (i / 60) * c, a = arm * (Math.PI * 2 / 5) + i * 0.09;
      const px = c + Math.cos(a) * r, py = c + Math.sin(a) * r;
      if (i) x.lineTo(px, py); else x.moveTo(px, py);
    }
    x.strokeStyle = 'rgba(255,200,150,0.35)';
    x.stroke();
  }
  _swirl = new THREE.CanvasTexture(cv);
  return _swirl;
}
class Portal {
  constructor(g, at) {
    const w = g.world, p = w.toGame ? w.toGame(at[0], at[1], 0) : new THREE.Vector3(0, 0, 4);
    p.y = w.groundAt(p.x, p.z) ?? g.player.pos.y;
    this.pos = p;
    this.t = 0;
    this.open = 0;
    const grp = this.group = new THREE.Group();
    grp.position.set(p.x, p.y + 1.2, p.z);
    const add = (o) => { o.renderOrder = 5; grp.add(o); return o; };
    const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    add(new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.05, 10, 72), glow(0xffd0a0, 1)));
    add(new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.16, 10, 72), glow(0xff3a20, 0.35)));
    const mat = () => new THREE.MeshBasicMaterial({ map: swirlTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.d1 = add(new THREE.Mesh(new THREE.CircleGeometry(1.02, 48), mat()));
    this.d2 = add(new THREE.Mesh(new THREE.CircleGeometry(1.02, 48), mat()));
    this.d2.scale.set(-1, 1, 1);
    this.light = new THREE.PointLight(0xff5030, 0, 7);
    grp.add(this.light);
    grp.scale.setScalar(0.001);
    // facing the player, who turns to face it
    const pp = g.player.pos, yaw = Math.atan2(pp.x - p.x, pp.z - p.z);
    grp.rotation.y = yaw;
    g.player.yaw = yaw + Math.PI;
    g.camYaw = yaw;
    g.scene.add(grp);
    this.g = g;
  }
  // true when walked into
  update(dt, pp) {
    this.t += dt;
    if (this.t > 1.2 && this.open === 0) this.g.audio.sfx('blastPower', 0.7, 0.6, 0); // it opens
    if (this.t > 1.2) this.open = Math.min(1, this.open + dt / 1.3);
    const o = this.open, ease = o <= 0 ? 0.001 : 1 + 2.2 * Math.pow(o - 1, 3) + 1.2 * Math.pow(o - 1, 2); // out with a small overshoot
    this.group.scale.setScalar(Math.max(0.001, ease));
    this.d1.rotation.z -= dt * 1.6;
    this.d2.rotation.z += dt * 0.9;
    this.light.intensity = o * (2.2 + 0.4 * Math.sin(this.t * 5));
    return o >= 1 && Math.hypot(pp.x - this.pos.x, pp.z - this.pos.z) < 1.0 && Math.abs(pp.y - this.pos.y) < 2;
  }
}

// ---------------------------------------------------------------- a run in play
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export class Palace {
  constructor(game) {
    this.g = game;
    const st = game.stage;
    this.id = st.palace.game;
    this.rest = !!st.palace.rest;
    const run = loadRun(this.id);
    this.time = run?.time || 0;
    this.deaths = run?.deaths || 0;
    this.floor = this.rest ? st.palace.cleared : st.palace.floors[0] || st.palace.bossFloor;
    this.el = document.createElement('div');
    this.el.id = 'palaceBanner';
    document.body.appendChild(this.el);
    this._hudT = 0;
    this.save();
  }
  save(next = null) {
    // the floor being played (a reload or Continue starts it over); `next`: where the run goes after this page
    const at = next || (this.rest ? { floor: this.floor, rest: true } : { floor: this.floor, rest: false });
    saveRun(this.id, { ...at, time: Math.round(this.time), deaths: this.deaths });
    const best = loadBest(this.id) || { floor: 0 };
    const reached = this.rest ? this.floor : this.floor - 1;
    if (reached > best.floor) localStorage.setItem(BEST_KEY(this.id), JSON.stringify({ ...best, floor: reached }));
  }
  banner(big, small = '', secs = 2.6) {
    this.el.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`;
    this.el.classList.remove('on'); void this.el.offsetWidth; this.el.classList.add('on');
    clearTimeout(this._bt);
    this._bt = setTimeout(() => this.el.classList.remove('on'), secs * 1000);
  }
  // main.js nextStageStep: the next floor of this page, its boss, or off to the next page
  step() {
    const g = this.g, st = g.stage, P = st.palace;
    if (this.rest) {
      g.stageDone = true;
      if (!this._restShown) {
        this._restShown = true;
        this.banner('REST AREA', `${P.planet} cleared · the portal leads to floor ${P.cleared + 1} · the loadout is in the pause menu`, 5);
        this.portal = new Portal(g, P.portal);
      }
      this.hud();
      return;
    }
    if (g.waveIdx + 1 < st.waves.length) {
      g.waveIdx++;
      this.floor = P.floors[g.waveIdx];
      this.save();
      this.banner(`FLOOR ${this.floor}`, P.planet);
      // a moment for the banner; held as the game's wave timer, so the empty floor meanwhile does not count as cleared
      const w = st.waves[g.waveIdx];
      g.waveTimer = setTimeout(() => { g.waveTimer = null; for (const [kind, n] of w) for (let i = 0; i < n; i++) g.spawnKind(kind); }, 900);
    } else if (st.boss && !g.boss) {
      this.floor = P.bossFloor;
      this.save();
      this.banner(`FLOOR ${this.floor}`, P.planet);
      if (st.bossMusic) g.audio.setTrack(st.bossMusic, false);
      g.waveTimer = setTimeout(() => { g.waveTimer = null; g.spawnBoss(); }, 900);
    } else {
      g.stageDone = true;
      const f = this.floor;
      if (f >= LAST_FLOOR) return this.finish();
      const next = f % 10 === 0 ? { floor: f, rest: true } : { floor: f + 1, rest: false };
      this.save(next);
      this.banner(f % 10 === 0 ? `${P.planet.toUpperCase()} CLEARED` : 'FLOOR CLEAR', f % 10 === 0 ? 'on to the rest area' : `floor ${f + 1} next`, 3);
      setTimeout(() => { location.search = palaceUrl(this.id, next.floor, next.rest); }, 3200);
    }
    this.hud();
  }
  // floor 101 beaten: the time, the deaths, then the menu; the run starts over next time
  finish() {
    const best = loadBest(this.id) || {};
    const t = Math.round(this.time);
    localStorage.setItem(BEST_KEY(this.id), JSON.stringify({ ...best, floor: LAST_FLOOR, time: best.time ? Math.min(best.time, t) : t }));
    clearRun(this.id);
    this.banner('BLOODY PALACE CLEARED', `${fmt(t)} · ${this.deaths} ${this.deaths === 1 ? 'death' : 'deaths'}`, 9);
    setTimeout(() => { location.search = ''; }, 9500);
  }
  // the rest area's way on: the portal
  next() {
    if (this._going) return;
    this._going = true;
    this.g.audio.sfx('swingBig', 0.8, 0.7, 0);
    this.banner(`FLOOR ${this.floor + 1}`, planetOf(this.id, this.floor + 1), 3);
    setTimeout(() => { location.search = palaceUrl(this.id, this.floor + 1); }, 900);
  }
  // a death costs nothing but a moment (main.js gets the player up where the floor started)
  died() { this.deaths++; this.save(); }
  update(dt) {
    if (!this.rest && !this.g.stageDone) this.time += dt;
    if (this.portal && this.portal.update(dt, this.g.player.pos)) this.next();
    this._hudT -= dt;
    if (this._hudT <= 0) { this._hudT = 0.5; this.hud(); }
  }
  hud() {
    const el = document.getElementById('stageInfo');
    if (!el) return;
    const where = this.rest ? `rest area · floor ${this.floor} cleared` : `floor ${this.floor}`;
    el.textContent = `Bloody Palace · ${planetOf(this.id, this.floor)} · ${where} · ${fmt(this.time)}${this.deaths ? ` · deaths ${this.deaths}` : ''}`;
  }
}

// the start menu's line for a game: where a saved run is, the best so far
export function runInfo(g) {
  const r = loadRun(g), b = loadBest(g);
  return {
    run: r ? (r.rest ? `rest area after floor ${r.floor}` : `floor ${r.floor}`) + ` · ${planetOf(g, r.rest ? r.floor : r.floor)} · ${fmt(r.time || 0)}` : '',
    best: b ? (b.time ? `cleared in ${fmt(b.time)}` : `best: floor ${b.floor}`) : '',
  };
}
