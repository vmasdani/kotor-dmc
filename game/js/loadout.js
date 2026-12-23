// Story loadout: which styles and which outfit each campaign chapter has, the D-pad view that shows
// them, and the tutorial screen for a newly unlocked style. The plan: docs/plan-story-loadout.md.
// KOTOR has no lightsaber forms in its first game, so when a style unlocks is this mod's choice;
// the outfits follow the story.

export const LOADOUT_KEY = 'kotordmc.loadout.v1';            // 'story' (default) | 'all'
export const TUTOR_ALWAYS_KEY = 'kotordmc.tutorAlways.v1';   // show a tutorial again even if it was seen; '0' = once only
export const isTutorAlways = () => localStorage.getItem(TUTOR_ALWAYS_KEY) !== '0'; // on by default (user)
const TUTOR_SEEN_KEY = 'kotordmc.tutorSeen.v1';
export const LOADOUT_OPTS = { story: 'Story: styles and outfits by chapter', all: 'Unlock all' };
export const isStoryLoadout = () => localStorage.getItem(LOADOUT_KEY) !== 'all';

// the eight styles: D-pad direction (tap / double tap), DMC moveset, lightsaber form (player.js FORMS)
export const STYLES = {
  soresu: { dir: 'left', name: 'Soresu', who: 'Nero', form: 'soresu', icon: 'ifrm_saber03', moveset: 'nero', color: '#5fa8ff' },
  djemso: { dir: 'left', dbl: true, name: 'Djem So', who: 'Nero · Tomboy', form: 'djemso', icon: 'ifrm_saber05' /* KOTOR 2's own Form V picture (user: back to it; tools/icon_djemso.py's redraw, ifrm_djemso, unused) */, moveset: 'nero', color: '#ff8a30' },
  ataru: { dir: 'right', name: 'Ataru', who: 'Dante', form: 'ataru', icon: 'ifrm_saber04', moveset: 'dante', color: '#ff5a4a' },
  shiicho: { dir: 'right', dbl: true, name: 'Shii-Cho', who: 'Dante · King Cerberus', form: 'shiicho', icon: 'ifrm_saber01', moveset: 'staff', color: '#ffd166' },
  makashi: { dir: 'up', name: 'Makashi', who: 'Vergil · Yamato', form: 'makashi', icon: 'ifrm_saber02', moveset: 'yamato', color: '#8fd0ff' },
  niman: { dir: 'up', dbl: true, name: 'Niman', who: 'V', form: 'niman', icon: 'ifrm_force04' /* KOTOR 2's purple Force form picture (user); still Niman by name */, moveset: 'niman', color: '#9a7cff' },
  juyo: { dir: 'down', name: 'Juyo', who: 'Vergil · Force Edge', form: 'juyo', icon: 'ifrm_saber07', moveset: 'forceedge', color: '#ff3a6a' },
  teraskasi: { dir: 'down', dbl: true, name: 'Echani', who: 'Dante · Balrog', form: 'tkPunch', icon: 'if_echstrike01', moveset: 'balrog', color: '#ff9a5a' },
};
// KOTOR 2's own pictures of the seven forms (Djem So: Form V's as it is; Niman: the purple Force form) and, for Echani,
// its Echani Strike fist. Without KOTOR 2 the files are missing and the picture takes itself out
export const styleIcon = (id) => `<img class="sic" alt="" src="assets/kotor/k2/ui/${STYLES[id].icon}.png" onerror="this.remove()">`;
export const styleOfForm = (f) => (f === 'tkKick' ? 'teraskasi' : Object.keys(STYLES).find((k) => STYLES[k].form === f));
export const styleAt = (dir, dbl) => Object.keys(STYLES).find((k) => STYLES[k].dir === dir && !!STYLES[k].dbl === dbl);

// Campaign order. `add`: styles new as the chapter starts (they stay for the later ones). `at`: styles
// that come in the middle of it, at the fight they suit: { id: [part, step, why] }, unlocked as that
// step of campaign.js begins, `why` shown on the tutorial screen. `limit`: steps fought with these
// styles only: { part, from, to, only, fists } (fists: no weapons either). `reset`: the
// list starts over (Dantooine: training begins again with a lightsaber). `parts`: a part that starts
// in something else; `bare` = unarmed until the step marked `gear: true` in campaign.js, which puts
// on the chapter's own outfit. `tex`: another skin of the same body.
// KOTOR 1's robes by planet (user): brown on Dantooine, Tatooine and the Leviathan, blue on Manaan, red on
// Kashyyyk and Lehon, the dark one on Korriban, the Star Forge robes at the end.
const ROBE = { outfit: 'pmbim' };
const DARK = { outfit: 'pmbim', tex: 'pmbi02' }, KNIGHT = { outfit: 'pmbim', tex: 'pmbi03' }, BLUE = { outfit: 'pmbim', tex: 'pmbi04' };
// KOTOR 1's soldier chapters go through the armours in turn, one each (user): light armour, combat suit, medium,
// heavy, battle and powered armour, then round again with other skins of the same suits
const ARMOR = [['pmbcm', 'pmbc01'], ['pmbdm', 'pmbd02'], ['pmbem', 'pmbe01'], ['pmbfm', 'pmbf03'], ['pmbgm', 'pmbg01'], ['pmbhm', 'pmbh01'],
  ['pmbcm', 'pmbc04'], ['pmbdm', 'pmbd01'], ['pmbem', 'pmbe05']].map(([outfit, tex]) => ({ outfit, tex }));
const CHAPTERS = [
  ['endar', { add: ['soresu'], at: { shiicho: [1, 2, 'Rifles all over the last hall. Let the guard droid stop the bolts, and sweep through them.'] }, ...ARMOR[0], parts: { 0: { outfit: 'pmbam', bare: true } } }],
  ['tarisUpper', { at: { ataru: [1, 1, 'One officer and his droids. Get in fast, before they spread out.'] }, ...ARMOR[1] }],
  ['tarisLower', { at: { teraskasi: [0, 1, 'A gang fight in the street. Settle it with your hands.'] }, ...ARMOR[2] }],
  ['tarisSewers', { at: { djemso: [0, 2, 'Gamorreans with axes. Meet strength with more of it.'] }, ...ARMOR[3] }],
  ['vulkarBase', { at: { niman: [1, 2, 'A barracks full of guns. Hit them from where you stand, and keep walking.'] }, ...ARMOR[4] }],
  ['swoop', { ...ARMOR[5] }],
  ['tarisSith', { at: { makashi: [1, 1, 'Your first Dark Jedi, alone. A duel wants precision.'] }, ...ARMOR[6] }],
  ['tarisDuel', { ...ARMOR[7] }],
  ['davik', { ...ARMOR[8] }],
  ['dantEnclave', { reset: true, add: ['shiicho', 'teraskasi'], ...ROBE, parts: { 0: { outfit: 'pmbbm', bare: true } },
    at: { soresu: [2, 1, 'Raiders with blasters. Hold lock-on and the saber sends their bolts back.'] },
    limit: [{ part: 0, from: 1, to: 1, only: ['shiicho', 'teraskasi'] }] }], // the sparring match: the first form, and Echani (user)
  ['dantooine', { at: { ataru: [1, 0, 'Sherruk and his whole band. Strike first and never stop.'] }, ...ROBE }],
  ['dantFeud', ROBE], ['dantCave', ROBE], ['dantRuins', ROBE], ['yavin', ROBE],
  ['manAhto', { at: { makashi: [1, 1, 'A Dark Jedi holds the hangar. Saber against saber.'] }, ...BLUE }],
  ['manaan', BLUE], ['hrakert', BLUE], ['manRift', BLUE],
  ['tatAnchorhead', ROBE],
  ['tatDunes', { at: { djemso: [0, 2, 'Gamorreans again, and this time you have a lightsaber.'] }, ...ROBE }], ['tatooine', ROBE],
  ['kasWalkway', KNIGHT],
  ['kashyyyk', { at: { niman: [0, 6, 'A camp full of rifles, with Jolee beside you. Let the Force do the cutting.'] }, ...KNIGHT }], ['kasChuundar', KNIGHT],
  ['korDreshdae', { at: { juyo: [0, 5, 'Sith students looking for blood. Show them what fury looks like.'] }, ...DARK }],
  ['korShyrack', DARK], ['korTombs', DARK], ['korriban', DARK],
  ['leviathan', { ...ROBE, parts: { 1: { outfit: 'pmbam', bare: true } } }],
  ['lehonBeaches', KNIGHT], ['lehonOne', KNIGHT], ['lehonTemple', KNIGHT],
  // (user) the Star Forge robes come from deck two's defence computer (part 1, its step 7: campaign.js gear):
  // Lehon's robe until then
  ['starforge', { outfit: 'pmbjm', tex: 'pmbj02', parts: { 0: { ...KNIGHT }, 1: { ...KNIGHT, until: 7 } } }],
];
// KOTOR 2: the Exile wakes up in underwear and finds the miner's uniform with the emergency supplies
// (`gear: true` in campaign_k2.js). Station clothes on Citadel Station, where the security force takes
// the weapons (`fists`: the cell is fought bare-handed, `only` with these styles); a Jedi robe
// from the surface on. No armor, and the Force from her talk with Kreia in the morgue on (user; campaign_k2.js `force`)
const MINER = { outfit: 'k2/pfbcm', tex: 'k2/pfbc09' }, CIVIL = { outfit: 'k2/n_commf' }, robe = (n) => ({ outfit: 'k2/pfbim', tex: 'k2/pfbi' + n }), knight = (n) => ({ outfit: 'k2/pfbnm', tex: 'k2/pfbn' + n });
// KOTOR 2's robes, another one per stage (user): skins by the TextureVar of its robe items
const PADAWAN = robe('01'), NORRIS = robe('09'), BARAN_DO = robe('07'), BARAN_DO_SAGE = robe('10'), OSSUS = robe('08'), DARK2 = robe('06'),
  MATUKAI = knight('13'), MATUKAI_ADEPT = knight('12'), GRAY = knight('05'), KNIGHT2 = knight('01'), ARCA = knight('15'), MASTER = knight('06');
const CELL = { bare: true, fists: true, only: ['teraskasi'] };
const CHAPTERS2 = [
  ['peragus', { add: ['soresu'], outfit: 'k2/pfbam' }],
  ['perTunnels', { at: { ataru: [0, 3, 'An open cave full of droids. Keep moving and keep hitting.'] }, ...MINER, parts: { 0: { outfit: 'k2/pfbam' } } }],
  ['perDorms', { at: { djemso: [1, 2, 'Excavation droids: thick plating, slow arms. Break them.'] }, ...MINER }],
  ['harbinger', { at: { makashi: [0, 1, 'Assassins with blades, out of nowhere. Answer with exact cuts.'] }, ...MINER }],
  ['perEscape', { at: { niman: [2, 0, 'Squad after squad of rifles at the ramp. Hold it from a distance.'] }, ...MINER }],
  ['citadel', { at: { teraskasi: [1, 0, 'No weapons in a cell. You still have your hands.'] }, ...CIVIL, parts: { 1: { ...CELL, fresh: ['teraskasi'] }, 2: CELL, 3: CELL /* to the TSF station for the gear (user) */ } }],
  ['citExchange', CIVIL], ['citCzerka', CIVIL],
  ['telosSurface', { at: { shiicho: [0, 7, 'A whole camp at once. Wide swings, and they lose their rifles.'] }, ...PADAWAN }],
  ['telosBase', { at: { juyo: [0, 6, 'A tank droid. Hold nothing back.'] }, ...NORRIS }],
  // the handmaidens' rule for the first two bouts (KOTOR 2's own): hands and feet only
  ['telosAcademy', { ...GRAY, limit: [{ part: 1, from: 2, to: 3, only: ['teraskasi'], fists: true }] }],
  ['narRefugees', BARAN_DO], ['narSide', BARAN_DO], ['narJekk', BARAN_DO], ['narYacht', MATUKAI],
  ['dxunJungle', MATUKAI_ADEPT], ['dxunCamp', MATUKAI_ADEPT], ['ondIziz', OSSUS],
  ['danKhoonda', KNIGHT2], ['danEnclave', KNIGHT2], ['danBattle', BARAN_DO_SAGE],
  ['korValley', DARK2], ['korTomb', DARK2], ['dxunTomb', ARCA], ['ondSiege', ARCA],
  ['danCouncil', GRAY], ['telSiege', PADAWAN], ['nihRavager', PADAWAN], ['malSurface', MASTER], ['malTrayus', MASTER],
];

// Blasters per stage (user: a plain one to start with, a heavy one on Citadel Station). KOTOR's own
// models: the pistol is Nero's and Dante's, the rifle Vergil's; `color`: the bolts. Same damage for
// all. A chapter not listed keeps the last one before it
export const GUNS = {
  blaster: { name: 'Blaster pistol', pistol: 'w_blstrpstl_001', rifle: 'w_blstrrfl_001', color: 0xff5030 },
  holdout: { name: 'Hold-out blaster', pistol: 'w_hldoblst_001', rifle: 'w_blstrcrbn_001', color: 0xff7a30 },
  heavy: { name: 'Heavy blaster', pistol: 'w_hvyblstr_001', rifle: 'w_rptnblstr_001', color: 0xffa030 },
  ion: { name: 'Ion blaster', pistol: 'w_ionblstr_001', rifle: 'w_ionrfl_001', color: 0x5ab4ff },
  sonic: { name: 'Sonic pistol', pistol: 'w_sonicpstl_001', rifle: 'w_sonicrfl_001', color: 0xc9a0ff },
  disruptor: { name: 'Disruptor pistol', pistol: 'w_dsrptpstl_001', rifle: 'w_dsrptrfl_001', color: 0x7dff6a },
  bowcaster: { name: 'Heavy blaster', pistol: 'w_hvyblstr_001', rifle: 'w_bowcstr_001', color: 0x6dff9a },
  assault: { name: 'Heavy blaster', pistol: 'w_hvyblstr_001', rifle: 'w_hvrptbltr_001', color: 0xff8030 },
};
const GUN_AT = {
  // Taris: street guns in the Lower City, ion against the Vulkars' and the Sith base's droids
  endar: 'blaster', tarisLower: 'holdout', vulkarBase: 'ion', swoop: 'holdout', tarisSith: 'ion', davik: 'heavy',
  dantEnclave: 'blaster', dantooine: 'heavy', dantCave: 'sonic', dantRuins: 'ion', manAhto: 'heavy', manaan: 'ion', tatAnchorhead: 'disruptor',
  kasWalkway: 'bowcaster', korDreshdae: 'sonic', korTombs: 'disruptor', leviathan: 'heavy', lehonBeaches: 'sonic', lehonTemple: 'ion', starforge: 'assault',
  peragus: 'blaster', perDorms: 'ion', harbinger: 'blaster', perEscape: 'ion', citadel: 'heavy', telosBase: 'ion', narRefugees: 'holdout', narJekk: 'disruptor',
  narYacht: 'ion', dxunJungle: 'sonic', dxunCamp: 'bowcaster', ondIziz: 'heavy', danKhoonda: 'sonic', danBattle: 'heavy', korValley: 'disruptor',
  dxunTomb: 'assault', danCouncil: 'disruptor', telSiege: 'assault', malSurface: 'disruptor',
};
export function gunOf(id) {
  const list = CHAPTERS2.some(([k]) => k === id) ? CHAPTERS2 : CHAPTERS;
  let gun = 'blaster';
  for (const [k] of list) { gun = GUN_AT[k] || gun; if (k === id) return GUNS[gun]; }
  return GUNS.blaster; // arena stages, free play
}

// Bloody Palace (palace.js): every outfit the story hands out, to pick freely from floor 1 (user: all
// unlocked from the beginning). [name, { outfit, tex }]
const ARMOR_NAMES = ['Light armour', 'Combat suit', 'Medium armour', 'Heavy armour', 'Battle armour', 'Powered armour',
  'Light armour, other skin', 'Combat suit, other skin', 'Medium armour, other skin'];
export const PALACE_OUTFITS = {
  k1: [['Jedi robe', ROBE], ['Jedi Knight robe', KNIGHT], ['Blue robe', BLUE], ['Dark Jedi robe', DARK], ['Star Forge robe', { outfit: 'pmbjm', tex: 'pmbj02' }],
    ['Masked Sith Lord', { outfit: 'n_darthrevanm' }] /* (user) the name is a spoiler */, ['Clothes (Endar Spire)', { outfit: 'pmbbm' }], ...ARMOR.map((a, i) => [ARMOR_NAMES[i], a])],
  k2: [['Padawan robe', PADAWAN], ['Jedi robe', NORRIS], ['Baran Do robe', BARAN_DO], ['Baran Do Sage robe', BARAN_DO_SAGE], ['Ossus robe', OSSUS],
    ['Dark robe', DARK2], ['Matukai robe', MATUKAI], ['Matukai Adept robe', MATUKAI_ADEPT], ['Gray robe', GRAY], ['Jedi Knight robe', KNIGHT2],
    ['Arca\'s robe', ARCA], ['Jedi Master robe', MASTER], ['Miner\'s uniform', MINER], ['Station clothes', CIVIL]],
};

// { styles: Set | null (null = all), fresh: [ids new as it starts], outfit, tex, bare, fists, gear,
//   moments: { step: [ids unlocked as it begins] }, why: { id: text }, limits: [the part's `limit`s] }
// step: where a resumed part goes on (the moments before it have been)
// teammates in armour too (user: "cycle armors between teammates too"): in a soldier chapter each one wears the armour
// a step further round the cycle than the player's (Carth one on, Canderous two, Mission three, Bastila four), cut for
// their own body (appearance.2da Party_NPC_* rows: Carth M, Canderous L, Mission S, Bastila female M), their own head on
// it. The men share the suits' skins; the women wear skin 01 of theirs. null: their own clothes
const TEAM_ARMOR = { p_carthbb: ['pmb', 'm', 1], p_candbb: ['pmb', 'l', 2], p_missionbb: ['pfb', 's', 3], p_bastilabb: ['pfb', 'm', 4] };
export function teamArmor(chapter, body) {
  const t = TEAM_ARMOR[body], i = CHAPTERS.findIndex(([k]) => k === chapter);
  if (!t || i < 0 || i >= ARMOR.length) return null; // CHAPTERS[i] wears ARMOR[i] for the soldier chapters
  const a = ARMOR[(i + t[2]) % ARMOR.length], cls = a.outfit[3];
  return { body: t[0] + cls + t[1], tex: t[0] === 'pmb' ? a.tex : `pfb${cls}01` };
}

export function storyLoadout(id, part, step = 0) {
  let have = [];
  for (const [cid, c] of CHAPTERS2.some(([k]) => k === id) ? CHAPTERS2 : CHAPTERS) {
    if (c.reset) have = [];
    const late = Object.entries(c.at || {});
    const been = late.filter(([, [p, s]]) => cid !== id || p < part || (p === part && s < step));
    have = [...new Set([...have, ...(c.add || []), ...been.map(([k]) => k)])];
    if (cid !== id) continue;
    const moments = {}, why = {};
    for (const [k, [p, s, text]] of late) { why[k] = text; if (p === part && s >= step) (moments[s] ||= []).push(k); }
    // p.until: the part's own outfit lasts until that step (its `gear` step hands over the chapter's); resumed past it, the chapter's
    const own = { outfit: c.outfit, tex: c.tex || null }, p0 = c.parts?.[part], p = p0?.until != null && step > p0.until ? null : p0;
    return { styles: new Set(p?.only || have), fresh: p?.fresh || c.add || [], freshNow: part === 0 || !!p?.fresh, ...own, ...(p?.outfit ? { outfit: p.outfit, tex: p.tex || null } : {}),
      bare: !!p?.bare, fists: !!p?.fists, gear: p?.outfit ? own : null,
      moments, why, limits: (c.limit || []).filter((l) => l.part === part) };
  }
  return null;
}

// ---------------------------------------------------------------- D-pad view (top left)
// two pads per direction: the inner one = tap, the outer one = double tap. The style in use is lit in
// its colour with its name below; the others are plain, locked ones faint
export class DpadView {
  constructor(el, has) {
    this.has = has;
    this.cells = {};
    el.innerHTML = '<div>' + Object.entries(STYLES).map(([id, S]) => `<i class="${S.dir}${S.dbl ? ' dbl' : ''}" data-s="${id}" style="--c:${S.color}">${styleIcon(id)}</i>`).join('') + '</div><b></b>';
    for (const s of el.querySelectorAll('[data-s]')) this.cells[s.dataset.s] = s;
    this.name = el.querySelector('b');
    el.querySelector('.sic').onload = () => el.classList.add('pics'); // bigger squares
  }
  update(form) {
    const cur = styleOfForm(form);
    for (const [id, c] of Object.entries(this.cells)) { c.classList.toggle('locked', !this.has(id)); c.classList.toggle('on', id === cur); }
    this.name.textContent = STYLES[cur]?.name || '';
    this.name.style.color = STYLES[cur]?.color || '';
  }
  // a locked direction was pressed
  deny(id) {
    const c = this.cells[id];
    c.classList.remove('deny');
    void c.offsetWidth; // restart the animation
    c.classList.add('deny');
  }
}

// ---------------------------------------------------------------- tutorials
// [inputs, name, what it does]. Inputs: Y melee, X gun, B devil, L lock-on, T rev, plus words.
// `jedi` / `soldier` rows are added to the shared ones where the kit changes the move.
const TUTORIALS = {
  soresu: {
    trait: 'Balanced. You take 25% less damage, and holding lock-on stops blaster bolts from every side.',
    hint: ['CHARGE: three presses of T fill a bar, or one press just as a slash lands. Store up to three, then try every sword move. A normal slash spends one bar, Streak and High Roller spend them all, and change with two or more.',
      'Charge Shot: let X go at level 1, 2 and 3. From level 2 it leaves a bomb on the target.',
      'Charge Bomb: hold B, get close, let go. Each level is a bigger blast, so see who else you can catch in it.',
      'Energy shields (the light blue bar) wear down under B: a few taps, or plant a bomb. Djem So breaks them in two blows.',
      'Mix them: the two rings at the bottom left show both charges, and a second bomb on the same enemy makes the first one bigger.'],
    rows: [
      ['Y Y Y Y', 'Red Queen combos', 'Pause between presses for other combos'],
      ['L + forward + Y', 'Streak', 'Dash in with a cut'],
      ['L + back + Y', 'High Roller', 'Launch the enemy; hold the button to go up with it'],
      ['hold X, release', 'Charge Shot', 'A big bolt that bursts. Three charge levels; from the second a charge sticks to the target, blinks red, then blows up'],
      ['hold B, release', 'Overture: plant a charge', 'Let go close to an enemy: plants the same charge by hand and kicks off. Three charge levels. Then it recharges: 5, 7 or 30 seconds by level, each vambrace on its own'],
      // Nero's vambraces (user: DMC5's Devil Breakers, renamed); G = the vambrace button
      ['G', 'Change vambrace', 'Overture, Seeker Remote, Gerbera: B uses the one on the arm (its picture and name are on the B ring). Options > Player sets the first'],
      ['B (Seeker Remote)', 'Seeker Remote', 'A remote flies to the enemy, circles it and lunges into it for a few seconds. Hold B, release: it rams the enemy and blows up'],
      ['B (Gerbera)', 'Gerbera', 'A laser that bounces off walls. With the stick: a jump up and away. Hold B, release: a long beam on the enemy; in the air Petal Ray, a burst of lasers that ricochet off floor and walls'],
    ],
    soldier: [['T', 'Overcharge', 'Rev the blade: the next move hits harder'], ['B', 'Overture: shock drone', 'A drone throws an electric strike'],
      ['L + B', 'Snatch', 'A grappling hook pulls the enemy to you']],
    jedi: [['T', 'Force Charge', 'Rev the blade: the next move becomes a Force move'], ['B', 'Overture: Force Lightning', 'Arcs into up to 3 enemies'],
      ['L + B', 'Snatch', 'A Force pull brings the enemy to you']],
  },
  djemso: {
    trait: 'Brute strength. Damage x2.4, and it breaks energy shields (the light blue bar) with the blade alone. The guard covers the front only and the blade cannot be charged.',
    rows: [
      ['Y Y Y ...', 'Tomboy combo', 'Twelve swings, slow at first and faster each time, then a two-hit finisher'],
      ['L + Y', 'Tomboy Streak', 'Dashes through one enemy and launches it, rises with it and zigzags through it in the air; Y or L + Y breaks off (L never locks on)'],
      ['in the air: Y Y', 'Spin, Tomboy Split', 'A spinning cut, then a diving smash'],
      ['in the air: L + Y', 'Spinning Split', 'A slow spin straight down that lands with a shockwave'],
    ],
  },
  ataru: {
    trait: 'Aggressive. Damage +38% and speed +30%, but you take 15% more damage.',
    rows: [
      ['Y Y Y', 'Rebellion combos', 'Pause between presses for other combos'],
      ['X', 'Kalina Ann', 'A rocket that blows up where it hits'],
      ['hold X, release', 'High Explosive', 'One big charged rocket'],
      ['L + forward + Y', 'Stinger', 'A long thrust'],
      ['L + back + Y', 'High Time', 'Launch the enemy'],
      ['L, back then forward + Y', 'Drive', 'A cutting wave along the ground. Y again: two more'],
    ],
    soldier: [['B', 'Prop', 'A spinning sword attack. B again: Shredder. In the air: Aerial Rave'], ['hold B', 'Blade droids', 'Two droids with spinning blades latch onto enemies for 10 seconds']],
    jedi: [['B', 'Summoned swords', 'They strike from behind you, on the ground or in the air'], ['hold B', 'Spiral Swords', 'Force swords circle you for 10 seconds']],
  },
  shiicho: {
    trait: 'For crowds. A double blade that sweeps all around you and disarms troopers. Bolts are blocked without lock-on.',
    rows: [
      ['Y Y Y', 'Combo A', 'Both ends of the staff strike'],
      ['Y, pause, Y', 'Pole Spin', 'Swing round the planted staff; keep pressing to stay up'],
      ['Y Y, pause, Y Y Y Y', 'Combo B', 'Spinning cuts with a heavy finish'],
      ['L, back then forward + Y', 'Whirlwind', 'The staff spins around you; keep pressing'],
      ['L + forward + Y', 'Rush Vault', 'Charge in and vault through the enemy'],
      ['in the air: Y Y', 'Revolver', 'Spin with the staff all the way down, then slam the floor'],
      ['X, rapid', 'Ebony & Ivory', 'One shot for every press'],
      ['B', 'Trickster', 'Dash in the direction you push'],
    ],
    soldier: [['always', 'Guard droid', 'A small droid floats beside you and stops every blaster bolt, from any side'], ['hold B', 'Blade droids', 'Two droids with spinning blades latch onto enemies for 10 seconds']],
    jedi: [['always', 'Saber guard', 'The blade sends blaster bolts back, from any side'], ['hold B', 'Spiral Swords', 'Force swords circle you for 10 seconds']],
  },
  makashi: {
    trait: "The duellist's form. Damage +65% and speed +10%, with exact cuts.",
    rows: [
      ['Y Y Y, pause, Y', 'Combo C', 'Keep pressing for a flurry of cuts'],
      ['L + forward + Y', 'Rapid Slash', 'Dash straight through the enemy; hold the button for Rising Star'],
      ['L, back then forward + Y', 'Void Slash', 'One huge cut in front of you'],
      ['B + direction', 'Trick', 'A short teleport. In the air: straight down'],
      ['Focus gauge', 'Focus', 'Land hits, stand your ground or dodge through attacks to fill it. Half and full: more damage, and a spectral saber follows your cuts. Running and taking hits drain it'],
      ['L + B', 'Trick', 'Appear in front of the target'],
    ],
    soldier: [['X', 'Drone shots', 'Drones fire at the target'], ['hold X', 'Drone ring', 'Guards you for 5 seconds']],
    jedi: [['X', 'Summoned Swords', 'Three blades fly at the target'], ['hold X', 'Sword Shield', 'A ring of swords guards you for 5 seconds']],
  },
  niman: {
    trait: 'Fights from a distance: attacks land on the target while you keep walking. The guard covers every side.',
    rows: [],
    soldier: [['Y Y Y', 'Steel cuts', 'Unseen cuts land on the target'], ['hold Y, release', 'Blade storm', 'A storm of cuts around the target'],
      ['X', 'Droid fire', 'Shots at the target'], ['hold X, release', 'Charged Shot', 'A bolt that bursts. Three charge levels'],
      ['L + B', 'Final Attack', 'Point blank. Finishes an enemy at 35% health or less']],
    jedi: [['Y Y Y', 'Phantom Cuts', 'Spectral sabers cut the target'], ['hold Y, release', 'Phantom Blades', 'A storm of cuts around the target'],
      ['L + forward + Y', 'Piercer', 'A spear of Force through the target'], ['X', 'Force Lightning', 'Three bolts from the hand'],
      ['hold X, release', 'Griffon Thunder', 'Lightning strikes run along the ground to the target. Three charge levels'], ['L + B', 'Final Attack', 'Finishes an enemy at 35% health or less']],
  },
  juyo: {
    trait: 'Two blades and no mercy. Damage +131%, but you take 25% more damage.',
    rows: [
      ['Y Y, pause, Y', 'Combo B', 'Keep pressing for rapid thrusts and a rising spin'],
      ['L, back then forward + Y', 'Drive', 'Two waves. Keep the button held: one big wave'],
      ['in the air: L + back + Y', 'Helm Breaker', 'A falling cut'],
      ['B', 'Force Push', 'Blasts enemies off their feet'],
      ['Focus gauge', 'Focus', 'Land hits, stand your ground or dodge through attacks to fill it. Half and full: more damage, and a spectral saber follows your cuts. Running and taking hits drain it'],
      ['L + B', 'Trick', 'Appear in front of the target'],
      ['X', 'Summoned Swords', 'Hold the button: a ring of swords guards you'],
    ],
  },
  teraskasi: {
    trait: 'Bare hands, no weapons, with two modes: Punch and Kick. Flare up for double damage.',
    rows: [
      ['Y Y Y Y', 'Combo', 'Jabs in Punch mode; pause for other combos'],
      ['L + back + Y', 'Switch mode', 'Punch or Kick, on the ground or in the air'],
      ['L + forward + Y', 'Hook / Updraft', 'Punch / Kick'],
      ['B', 'Middle Break / Break Spiral', 'Punch / Kick'],
      ['10 hits, or hold Y in Kick mode', 'Flare-up', 'Double damage for 30 seconds. The ring at the bottom left fills up to it, then runs down'],
    ],
  },
};
const DIRS = { left: ['◀', '1'], right: ['▶', '2'], up: ['▲', '3'], down: ['▼', '4'] };
// styles with different moves with and without the Force: each kit has its own tutorial
const seenId = (id, jedi) => (jedi && TUTORIALS[id].jedi ? id + '.jedi' : id);
const loadSeen = () => { try { return JSON.parse(localStorage.getItem(TUTOR_SEEN_KEY) || '[]'); } catch { return []; } };

// Pad buttons in a text as coloured circles, the pad's own colours (user): Y yellow, B red, X blue, A green.
// keys: what to show for a letter (keyboard, other layouts). 'Combo B' and the like are names, not buttons
export const btnTag = (n, show = n) => `<kbd class="pb pb${n}">${show}</kbd>`;
export const btnTags = (s, keys = {}) => s.replace(/(?<!Combos? )\b[YXB]\b(?!')/gi, (m) => (/[YXB]/.test(m) ? btnTag(m, keys[m]) : m));

export class StyleTutor {
  constructor(game) {
    this.g = game;
    this.open = false;
    this.el = document.createElement('div');
    this.el.id = 'tutor';
    this.el.className = 'hidden';
    this.el.onclick = () => this._close();
    document.body.appendChild(this.el);
  }
  // show the tutorials of these styles one after another (the seen ones are skipped unless the
  // "Always show tutorials" setting is on), then call done. again false: the same unlock as a moment
  // ago (a later part of the chapter, a restart from its checkpoint), so only what was never seen
  // force: the style in hand again, now with the Force
  run(ids, done = () => {}, again = true, force = false) {
    this.force = force;
    const always = again && isTutorAlways(), seen = loadSeen();
    this.queue = ids.filter((id) => this.g.hasStyle(id) && (always || !seen.includes(seenId(id, this.g.force))));
    this.done = done;
    this._next();
  }
  _next() {
    this.id = this.queue.shift();
    this.open = !!this.id;
    this.el.classList.toggle('hidden', !this.open);
    if (!this.open) { const d = this.done; this.done = null; d?.(); return; }
    this.t0 = performance.now();
    this._render();
    this.g.audio.sfx('sabClash', 0.4, 1.2, 0);
  }
  _close() {
    if (!this.open || performance.now() - this.t0 < 500) return; // a press left over from the fight must not skip it
    const key = seenId(this.id, this.g.force), seen = loadSeen();
    if (!seen.includes(key)) localStorage.setItem(TUTOR_SEEN_KEY, JSON.stringify([...seen, key]));
    this._next();
  }
  update(input) {
    if (input.uiPressed('jump') || input.uiPressed('melee')) this._close();
  }
  _render() {
    const g = this.g, pad = !!g.input.padName;
    this.el.style.setProperty('--c', STYLES[this.id].color);
    this.el.innerHTML = styleCardHTML(this.id, { pad, layout: g.input.layout, force: g.force, head: this.force ? 'THE FORCE RETURNS' : 'NEW STYLE',
      why: (!this.force && g.story?.why?.[this.id]) || '', foot: `${pad ? btnTag('A') : 'Space / click'}: continue` });
  }
}

// one style's card: the tutorial's, which the style book (the Styles page, Options > Styles) shows too (user)
// force: the Jedi's moves, else the soldier's. extra: more under the trait (the Styles page: its numbers)
export function styleCardHTML(id, { pad = false, layout = 'A', force = true, head = 'NEW STYLE', why = '', extra = '', foot = '' } = {}) {
  const S = STYLES[id], T = TUTORIALS[id];
  const keys = pad ? { Y: 'Y', X: layout === 'B' ? 'LB' : 'X', B: 'B', L: 'RB', T: 'LT', G: layout === 'B' ? 'X' : 'LB' } : { Y: 'J', X: 'K', B: 'L', L: 'Shift', T: 'E', G: 'R' };
  const inp = (s) => s.replace(/\b[YXBLTG]\b/g, (m) => ('LTG'.includes(m) ? `<kbd>${keys[m]}</kbd>` : btnTag(m, keys[m])));
  const key = DIRS[S.dir][pad ? 0 : 1];
  const rows = [...T.rows, ...((force ? T.jedi : T.soldier) || [])];
  return `<div class="box${T.hint ? ' wide' : ''}"><small>${head}</small><h2>${styleIcon(id)}${S.name}</h2><h3>${S.who}</h3>
      <p>${pad ? 'D-pad ' : ''}<kbd>${key}</kbd>${S.dbl ? ` <kbd>${key}</kbd> quickly` : ''} to switch to it</p>${why ? `<p><i>${why}</i></p>` : ''}<p>${T.trait}</p>${extra}
      <div class="cols"><table>${rows.map(([i, n, d]) => `<tr><td>${inp(i)}</td><td><b>${n}</b>${btnTags(d, keys)}</td></tr>`).join('')}</table>
      ${T.hint ? `<div class="try"><b>Experiment</b><ul>${T.hint.map((h) => `<li>${inp(h.replaceAll('CHARGE', force ? 'Force Charge' : 'Overcharge'))}</li>`).join('')}</ul></div>` : ''}</div>
      <small>${foot}</small></div>`;
}

// The style book (user: the styles as the tutorial shows them, page by page, by pad too): one card at a time over
// whatever is on screen. ◀ ▶ (D-pad, stick, LB / RB, arrow keys) turn the page, Y / T switches Jedi and soldier moves,
// the right stick / ▲ ▼ scroll, B / Esc closes. It reads the pad itself: the start menu has no game running
export class StyleBook {
  constructor() {
    this.open = false;
    this.el = document.createElement('div');
    this.el.id = 'styleBook';
    this.el.className = 'hidden';
    document.body.appendChild(this.el);
    addEventListener('keydown', (e) => {
      if (!this.open) return;
      const k = e.code, box = this.el.querySelector('.box');
      if (k === 'ArrowLeft') this.flip(-1);
      else if (k === 'ArrowRight') this.flip(1);
      else if (k === 'ArrowUp' || k === 'ArrowDown') { if (box) box.scrollTop += k === 'ArrowUp' ? -60 : 60; }
      else if (k === 'KeyT') this.toggleSide();
      else if (k === 'Escape' || k === 'Backspace' || k === 'Tab') this.close();
      else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
  }
  // ids: the styles to page through; at: the one to open on; onClose: back to where it was opened from
  show({ ids, at, pad = false, layout = 'A', force = true, extra = null, onClose = null }) {
    this.ids = ids.length ? ids : Object.keys(STYLES);
    this.i = Math.max(0, this.ids.indexOf(at));
    Object.assign(this, { pad, layout, force, extra, onClose, open: true });
    this.el.classList.remove('hidden');
    document.exitPointerLock?.();
    this.prev = null; // the press that opened it must not act here
    this._render();
    const poll = () => { if (!this.open) return; this._poll(); requestAnimationFrame(poll); };
    requestAnimationFrame(poll);
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.el.classList.add('hidden');
    const f = this.onClose; this.onClose = null; f?.();
  }
  flip(d) { this.i = (this.i + d + this.ids.length) % this.ids.length; this._render(); }
  toggleSide() { this.force = !this.force; this._render(true); }
  _render(keep = false) {
    const id = this.ids[this.i], n = this.ids.length, top = keep ? this.el.querySelector('.box')?.scrollTop || 0 : 0;
    const hint = this.pad
      ? `<kbd>◀</kbd> <kbd>▶</kbd> styles · ${btnTag('Y')} ${this.force ? 'soldier' : 'Jedi'} moves · ${btnTag('B')} back`
      : `← → styles · T: ${this.force ? 'soldier' : 'Jedi'} moves · Esc: back`;
    this.el.style.setProperty('--c', STYLES[id].color);
    this.el.innerHTML = `<button class="bkNav bkL" aria-label="previous style">‹</button>` +
      styleCardHTML(id, { pad: this.pad, layout: this.layout, force: this.force, head: `STYLES · ${this.i + 1} / ${n} · ${this.force ? 'JEDI' : 'SOLDIER'}`,
        extra: this.extra?.(id) || '', foot: hint }) + `<button class="bkNav bkR" aria-label="next style">›</button><button class="bkClose" aria-label="close">✕</button>`;
    this.el.querySelector('.bkL').onclick = () => this.flip(-1);
    this.el.querySelector('.bkR').onclick = () => this.flip(1);
    this.el.querySelector('.bkClose').onclick = () => this.close();
    const box = this.el.querySelector('.box');
    if (box) box.scrollTop = top;
  }
  _poll() {
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p);
    if (!pad) return;
    if (!this.pad) { this.pad = true; this._render(true); }
    const b = (i) => !!pad.buttons[i]?.pressed;
    const st = { l: b(14) || b(4) || pad.axes[0] < -0.6, r: b(15) || b(5) || pad.axes[0] > 0.6, back: b(1) || b(8), side: b(3) };
    const p = this.prev || st; // first frame: everything already held counts as held
    this.prev = st;
    if (st.l && !p.l) this.flip(-1);
    if (st.r && !p.r) this.flip(1);
    if (st.side && !p.side) this.toggleSide();
    if (st.back && !p.back) { this.close(); return; }
    const box = this.el.querySelector('.box'), v = (Math.abs(pad.axes[3] || 0) > 0.2 ? pad.axes[3] : 0) || (b(13) ? 0.7 : b(12) ? -0.7 : 0);
    if (box && v) box.scrollTop += v * 16;
  }
}
