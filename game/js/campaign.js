// Campaign stages (?campaign=<id>[&part=<n>]): play a stretch of a KOTOR module from its start to
// its end point, objective by objective, instead of wave survival.
//
// A campaign has parts (one KOTOR module each; the next part loads with a page reload, run stats
// carry over in sessionStorage). A part has:
//   doors:  { key: [kotorX, kotorY, bearing] } from the module's .git Door List
//   locked: door keys shut for good (red force field): side rooms and dead ends, so the way on is obvious
//   steps:  run in order. Every door named in a step's `opens` is shut until that step is done.
// Step fields (KOTOR coordinates):
//   type  'interact' (stand in the yellow ring), 'reach', 'clear' (kill what it spawns),
//         'boss' (one Fighter), 'exit' (reach, then the next part or the results)
//   obj   objective text          at / r   goal spot + radius (interact / reach / exit / boss spawn)
//   trigger [x, y, r]            clear: spawn when the player walks in (default: at once)
//   spawn [[kind, x, y], ...]     clear: ENEMY_KINDS ids at KOTOR spots (the module's own spawns)
//   say / then                    dialogue lines [speaker, text] before the step starts / after it ends
//   opens [door keys]             gates opened when it is done
//   join [[fighterId, x, y]]      teammates who join when the step starts; leave: [fighterId] after it
// Death: back to the last checkpoint (the start of the current step), its enemies reset.
import * as THREE from 'three';
import { Fighter, FIGHTERS } from './boss.js';
import { Minimap } from './minimap.js';

const FORCE_FIELDS = false; // red force fields on locked doors / gates (doors + opens data kept)

// campaign-only fighters
FIGHTERS.darkJediBoss = { ...FIGHTERS.darkJedi, name: 'DARK JEDI', hp: 420, boss: true, dmgMul: 0.85, cool: 0.6 };
FIGHTERS.bastilaBoss = { ...FIGHTERS.bastila, ally: false, allyDmg: undefined, name: 'BASTILA SHAN', hp: 650, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.5, walk: 2.4 };

// Dantooine: Sherruk, the Mandalorian raiders' leader (dan14_sherruk: two vibroswords, 156 hp in KOTOR)
FIGHTERS.sherruk = { ...FIGHTERS.mandoBlade, name: 'SHERRUK', weapon: 'w_vbroswrd_001', hp: 500, boss: true, armor: true,
  dmgMul: 0.95, cool: 0.55, walk: 2.4 };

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
FIGHTERS.tuskenChief = { ...FIGHTERS.tusken, name: 'SAND PEOPLE CHIEFTAIN', scale: 1.08, hp: 600, boss: true, armor: true,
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

export const CAMPAIGNS = {
  endar: {
    name: 'Endar Spire Escape', blurb: 'Wake up, gear up and fight off the ship before it breaks apart',
    outfit: 'pmbbm', weapon: 'vibro', powers: false, music: 'mus_bat_sithbs.mp3', par: 540,
    parts: [
      {
        map: 'm01aa', title: 'Endar Spire: Command Module', at: [17, 20.5], face: [1, 0], allies: ['trask'],
        doors: {
          d0: [46.57, 50.81, 0], d1: [29.18, 67.02, -3.14], d2: [14.51, 101.27, 0], d3: [18.6, 115.24, -3.14],
          d4: [40.8, 20.71, 1.57], d5: [21.12, 20.71, 1.57], d6: [42.28, 109.23, 0], d7: [29.18, 135.62, 0],
          d8: [47.42, 120.13, -1.57], d9: [42.28, 99.06, -3.14], d10: [49.43, 120.13, -1.57], d11: [39.56, 135.62, -3.14],
          d12: [29.18, 106.03, 0], d13: [43.86, 66.96, 0], d14: [39.56, 125.38, -3.14],
        },
        locked: ['d1', 'd2', 'd3', 'd9'],
        steps: [
          { type: 'interact', obj: 'Grab your gear from the footlocker', at: [10.8, 21.87], r: 2.2, label: 'FOOTLOCKER',
            say: [[T, "You're awake. Good. The Sith are boarding the Endar Spire."],
              [T, "Get your gear from the footlocker. Bastila is on the bridge, and we have to reach her."]],
            opens: ['d5'] },
          { type: 'clear', obj: 'Fight past the boarding party', trigger: [29, 21, 4.5],
            say: [[T, 'Sith troopers! Take them down!']],
            spawn: [['trooper', 37.1, 21.3], ['sithBlade', 39.0, 19.8]], opens: ['d4'] },
          { type: 'clear', obj: 'Clear the starboard hall', trigger: [46, 23, 5],
            spawn: [['trooper', 46.78, 33.27], ['trooper', 45.2, 40], ['sithBlade', 53.7, 38.0]], opens: ['d0'] },
          { type: 'clear', obj: 'Clear the storage bay', trigger: [46, 54, 4],
            spawn: [['sithBlade', 43.96, 62.92], ['sithBlade', 47.56, 60.54], ['trooper', 48.4, 63.5]], opens: ['d13'] },
          { type: 'clear', obj: 'Fight through the crew deck', trigger: [38, 83, 4.5],
            say: [[T, "They've got the crew deck pinned down. Push through!"]],
            spawn: [['trooper', 27.4, 73.6], ['sithBlade', 29.3, 92], ['trooper', 16.6, 84.5], ['sithBlade', 15.4, 94], ['trooper', 30, 96]],
            opens: ['d12'] },
          { type: 'clear', obj: 'Break through to the bridge corridor', trigger: [29, 110, 3.5],
            spawn: [['sithBlade', 29, 121.5], ['sithBlade', 30.55, 119.76], ['trooper', 18.33, 121.69], ['trooper', 17.52, 119.33]],
            opens: ['d7'] },
          { type: 'clear', obj: 'Retake the bridge', trigger: [29, 139, 3],
            spawn: [['trooper', 29.74, 145.5], ['trooper', 31.86, 143], ['sithBlade', 32.4, 156.54], ['trooper', 35.41, 160.49], ['sithBlade', 41.37, 144]],
            then: [[T, "Bastila got off the bridge. The escape pods are past the starboard airlock. This way!"]],
            opens: ['d11', 'd14'] },
          { type: 'reach', obj: 'Get to the starboard airlock', at: [43.3, 118.3], r: 3 },
          { type: 'boss', obj: 'Defeat the Dark Jedi', boss: 'darkJediBoss', at: [42.22, 104.5], face: [0, 1],
            say: [[T, 'A Dark Jedi! Stay together and we can take him.']],
            then: [[T, "The blast doors are sealing! Go. I'll hold the corridor behind you."], [T, 'Find Carth Onasi. Good luck.']],
            leave: ['trask'], opens: ['d8', 'd10'] }, // d6 stays open: he walks in through it
          { type: 'exit', obj: 'Through the airlock', at: [48.6, 120.13], r: 1.6 },
        ],
      },
      {
        map: 'm01ab', title: 'Endar Spire: Starboard Section', at: [50.6, 120.26], face: [1, 0], allies: [],
        doors: { e0: [82.32, 48.96, 0], e1: [79.6, 65.11, 0], e2: [47.57, 120.13, 1.57], e3: [62.21, 81.35, -3.14], e4: [76.89, 81.26, -3.14] },
        locked: ['e2', 'e3'],
        steps: [
          { type: 'clear', obj: 'Find the escape pods', trigger: [60, 110, 5],
            say: [[CC, "This is Carth Onasi. I'm the last officer on board. Bastila's pod is already away."],
              [CC, "I'm at the escape pods, starboard side. Hurry, this ship won't hold together much longer."]],
            spawn: [['trooper', 65.34, 92.95], ['sithBlade', 60.3, 99.3], ['trooper', 72, 93]], opens: ['e4'] },
          { type: 'clear', obj: 'Clear the maintenance bay', trigger: [77.5, 78.5, 3.5],
            spawn: [['trooper', 75.95, 74.15], ['trooper', 80.32, 73.01], ['sithBlade', 78, 69.5]], opens: ['e1'] },
          { type: 'clear', obj: 'Break the Sith squad', trigger: [80, 62.5, 3],
            say: [[CC, 'Sith squad between you and me. Watch yourself.']],
            spawn: [['trooper', 83.06, 50.66], ['trooper', 77.86, 51.47], ['sithBlade', 83.49, 55.52], ['sithBlade', 78.47, 55.64], ['trooper', 80.63, 52.12]],
            opens: ['e0'] },
          { type: 'exit', obj: 'Reach the escape pod', at: [84.4, 42.8], r: 2, join: [['carth', 80.33, 44.73]],
            then: [[C, 'There you are! Get in. Taris is the only world in range.'], [C, 'Hang on. This is going to be a rough landing.']] },
        ],
      },
    ],
  },
  tarisSith: {
    name: 'Taris: Sith Base', blurb: 'Droid halls, the security control room, the Sith Governor',
    outfit: 'pmbbm', weapon: 'vibro', powers: false, music: 'mus_bat_sithbs.mp3', par: 600,
    parts: [
      {
        map: 'm09aa', title: 'Taris: Sith Base', at: [0.65, -19.5], face: [0, 1], allies: ['carth', 'mission'],
        doors: {
          b0: [0.67, -22.27, 0], b1: [-8.67, -9.97, 1.57], b2: [0.67, -3.61, -3.14], b3: [4.97, 15.87, -1.57], b4: [-3.62, 4.63, 1.57],
          b5: [0.67, 28.63, 0], b6: [-10.72, 39.66, -2.71], b7: [-18.57, 32.01, 1.57], b8: [-42.33, 33.28, 2.46], b9: [-39.62, 18.03, 1.57],
          b10: [-31.01, 11.28, -1.57], b11: [32.36, 11.28, 1.57], b12: [36.65, -13.88, 0], b13: [10.01, -9.97, 1.57], b14: [19.91, 32.0, 1.57],
          b15: [36.66, -1.46, -3.14], b16: [-35.32, -1.46, -3.14], b17: [0.67, 42.78, -3.14],
        },
        locked: ['b0', 'b1', 'b3', 'b4', 'b6', 'b8', 'b10', 'b11', 'b13', 'b16', 'b17'],
        steps: [
          { type: 'clear', obj: 'Secure the reception',
            say: [[C, "We're in. The governor's quarters are up the elevator, but the whole base is locked down."],
              [M, "Security control can lift the lockdown. It's on the west side, past the droid halls."]],
            spawn: [['sithOfficer', 0.6, -6.5], ['trooper', -4.5, -10], ['trooper', 5.5, -10]], opens: ['b2'] },
          { type: 'clear', obj: 'Fight through the droid corridor', trigger: [0.67, 0, 3],
            say: [[M, 'War droids! Aim for the joints!']],
            spawn: [['warDroid', 0.6, 20], ['trooper', 0.6, 25.5], ['sithBlade', 0.6, 13]], opens: ['b5'] },
          { type: 'clear', obj: 'Clear the north hall', trigger: [0.67, 31.5, 3],
            spawn: [['warDroid', -1.6, 35.44], ['warDroid', 3.66, 35.79], ['trooper', 12.55, 36.8], ['sithBlade', -10, 36]], opens: ['b7'] },
          { type: 'clear', obj: 'Find the security control room', trigger: [-24, 30, 4],
            spawn: [['warDroid', -33.92, 24.46], ['trooper', -31, 16], ['sithBlade', -31, 6]], opens: ['b9'] },
          { type: 'clear', obj: 'Take the security control room', trigger: [-43, 18, 3.5],
            spawn: [['sithOfficerF', -49.94, 20.15], ['sithOfficerF', -49.78, 15.99], ['sithOfficer', -55, 17.5], ['trooper', -57, 6],
              ['trooper', -56.97, 30.38], ['warDroid', -45.76, 29.37]] },
          { type: 'interact', obj: 'Lift the lockdown at the security console', at: [-50.25, 17.61], r: 2, label: 'SECURITY CONSOLE',
            then: [[M, "Got it! Lockdown's off. The east trapdoor is open, and the elevator is past it."], [C, "That'll have tripped every alarm in the base. Move."]],
            opens: ['b14'] },
          { type: 'clear', obj: 'Break the alarm response', trigger: [0.67, 33, 6],
            spawn: [['warDroid', 8, 38], ['trooper', -5, 38.5], ['sithBlade', 3, 40], ['sithOfficer', 12, 34]] },
          { type: 'clear', obj: 'Push down the east wing', trigger: [28, 30, 4],
            spawn: [['warDroid', 34, 27.51], ['trooper', 36, 18], ['sithBlade', 36, 8]], opens: ['b15'] },
          { type: 'clear', obj: 'Take the elevator lobby', trigger: [36.66, -3.5, 2.5],
            spawn: [['sithOfficer', 36.54, -8], ['trooper', 31.97, -10.2], ['trooper', 41.33, -10.2], ['sithBlade', 34, -6]], opens: ['b12'] },
          { type: 'exit', obj: 'Take the elevator up', at: [36.6, -16.6], r: 1.5 },
        ],
      },
      {
        map: 'm09ab', title: "Taris: Governor's Quarters", at: [66.6, -9.5], face: [0, 1], allies: ['carth', 'mission'],
        doors: { g0: [66.57, -1.9, 0], g1: [66.57, -11.68, 0] },
        locked: ['g1'],
        steps: [
          { type: 'reach', obj: 'Confront the governor', at: [66.6, -4], r: 2, opens: ['g0'] },
          { type: 'boss', obj: 'Defeat the Sith Governor', boss: 'governor', at: [66.59, 6.5], face: [0, -1],
            spawn: [['sithAppren', 63, 4], ['sithAppren', 70, 4]],
            say: [['Sith Governor', 'Republic strays, in my own quarters. Apprentices, cut them down.']],
            then: [[C, "That's the governor finished. His datapad should have the launch codes."]] },
          { type: 'interact', obj: 'Take the launch codes', at: [66.59, 8], r: 2, label: 'DATAPAD', exit: true,
            then: [[C, 'Launch codes. With these, we get through the blockade.'], [M, "Let's get out of here before the whole city comes looking for us."]] },
        ],
      },
    ],
  },
  vulkarBase: {
    name: 'Taris: Black Vulkar Base', blurb: 'Lift code, garage passcard, Kandon Ark, the prototype accelerator',
    outfit: 'pmbbm', weapon: 'vibro', powers: false, music: 'mus_bat_gang.mp3', par: 780,
    parts: [
      {
        map: 'm10aa', title: 'Black Vulkar Base: Main Level', at: [153.2, 64], face: [0, 1], allies: ['carth', 'mission'],
        doors: VK_MAIN,
        locked: ['v0', 'v23', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11', 'v12', 'v13', 'v14', 'v15', 'v16', 'v17', 'v18', 'v20', 'v21', 'v22'],
        steps: [
          { type: 'clear', obj: 'Fight into the main hall', trigger: [153.2, 74, 3],
            say: [[C, "The Black Vulkar base. Kandon Ark keeps the prototype swoop accelerator in his garage."],
              [M, "The garage lift is sealed tight. We need a passcard, and they keep those on the lower level."]],
            spawn: [['vulkarGun', 154, 82], ['vulkar', 146, 86], ['vulkar', 161, 86], ['vulkarGun', 140.5, 97.7]] },
          { type: 'clear', obj: 'Raid the pool hall for the lift code', trigger: [124, 98, 4],
            say: [[M, "The lieutenants in the pool hall carry the code for the central lift."]],
            spawn: [['twilekGunner', 101.56, 103.13], ['twilekGunner', 111.36, 90.51], ['vulkar', 106.6, 105.2], ['vulkar', 109.2, 88.3], ['vulkarGun', 103.7, 101.4]],
            then: [[M, "Got the lift code! The central lift goes down to the lower level."]] },
          { type: 'clear', obj: 'Take the central lift', trigger: [153, 100, 5],
            spawn: [['assassinDroid', 151.1, 96], ['assassinDroid', 155.87, 96], ['vulkarGun', 165, 105]], opens: ['v19'] },
          { type: 'exit', obj: 'Ride down to the lower level', at: [153.2, 89.5], r: 1.5 },
        ],
      },
      {
        map: 'm10ab', title: 'Black Vulkar Base: Lower Level', at: [91.8, 102.5], face: [0, 1], allies: ['carth', 'mission'],
        doors: {
          w0: [46.47, 77.89, 1.57], w1: [67.22, 80.88, 0], w2: [78.47, 80.88, 0], w3: [89.72, 80.88, 0], w4: [100.97, 80.88, 0], w5: [112.22, 80.88, 0],
          w6: [125.35, 94.01, -1.57], w7: [125.55, 115.01, 0], w8: [114.3, 115.01, 0], w9: [103.05, 115.01, 0], w10: [91.79, 115.01, 0],
          w11: [64.39, 121.01, 0], w13: [56.16, 126.06, 1.57], w14: [114.29, 104.89, 0],
        },
        locked: ['w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w7', 'w8', 'w9', 'w10', 'w11', 'w13'],
        steps: [
          { type: 'clear', obj: 'Fight through the lower corridor', trigger: [100, 111, 4],
            say: [[M, "Lower level. The guard barracks at the east end should have a garage passcard."]],
            spawn: [['vulkar', 110, 112], ['vulkar', 118, 111], ['vulkarGun', 80, 111]], opens: ['w14'] },
          { type: 'clear', obj: 'Clear the guard post', trigger: [116, 99, 4],
            spawn: [['vulkarGun', 120, 95], ['vulkar', 112, 92], ['assassinDroid', 118.8, 100.41]], opens: ['w6'] },
          { type: 'clear', obj: 'Storm the barracks', trigger: [129, 94, 3],
            spawn: [['vulkarGun', 132.45, 97.39], ['vulkarGun', 143.31, 97.39], ['vulkarGun', 138.29, 90.29],
              ['vulkar', 137.94, 97.41], ['vulkar', 132.61, 90.49], ['vulkar', 143.35, 90.41]] },
          { type: 'interact', obj: 'Search the guard lockers for a passcard', at: [141, 94], r: 2, label: 'GUARD LOCKER',
            then: [[M, "Garage passcard! Now back up the lift."], [C, "Quickly. Somebody will have heard that."]] },
          { type: 'clear', obj: 'Beat the reinforcements back to the lift', trigger: [104, 111, 5],
            spawn: [['vulkar', 80, 111], ['vulkarGun', 85, 112], ['vulkar', 76, 110], ['twilekGunner', 118, 111]] },
          { type: 'exit', obj: 'Ride the lift back up', at: [91.8, 102.5], r: 1.5 },
        ],
      },
      {
        map: 'm10aa', title: 'Black Vulkar Base: The Garage Lift', at: [153.2, 89.5], face: [0, 1], allies: ['carth', 'mission'],
        doors: VK_MAIN,
        locked: ['v0', 'v23', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v11', 'v13', 'v14', 'v16', 'v17', 'v18', 'v20', 'v21', 'v22'],
        steps: [
          { type: 'clear', obj: 'Break the ambush in the main hall', trigger: [153, 97, 4],
            say: [[C, "Turrets and guards on the garage lift. We go around through the north wing."]],
            spawn: [['vulkar', 145, 100], ['vulkarGun', 160, 104], ['vulkarGun', 170, 84], ['vulkar', 185, 84]], opens: ['v10'] },
          { type: 'clear', obj: 'Push through the north wing', trigger: [197, 117, 3],
            spawn: [['assassinDroid', 196.58, 120.5], ['vulkarGun', 180, 119], ['vulkar', 170, 118], ['vulkar', 160, 120]], opens: ['v12'] },
          { type: 'clear', obj: 'Take out the garage lift guard', trigger: [151, 135, 3],
            spawn: [['twilekGunner', 135, 131.6], ['twilekGunner', 135, 137.55], ['assassinDroid', 135, 134.6]], opens: ['v15'] },
          { type: 'exit', obj: 'Take the garage lift', at: [137.83, 142], r: 1.3 },
        ],
      },
      {
        map: 'm10ac', title: "Black Vulkar Base: Kandon's Garage", at: [65.4, 99.5], face: [0, -1], allies: ['carth', 'mission'],
        doors: {
          x0: [58.45, 46.15, 0], x1: [69.7, 46.15, 0], x2: [92.57, 46.15, 0], x3: [99.16, 96.4, 0], x4: [41.39, 94.6, -1.57], x5: [50.31, 99.54, 0],
          x6: [41.39, 105.85, -1.57], x7: [105.14, 81.4, -1.57], x8: [117.89, 81.4, -1.57], x9: [106.07, 46.15, 0], x11: [101.5, 50.16, -1.57],
        },
        locked: ['x0', 'x1', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'],
        steps: [
          { type: 'clear', obj: 'Clear the garage floor',
            say: [[C, "Kandon's garage. The accelerator will be wherever he is."]],
            spawn: [['warDroid', 72, 90], ['vulkar', 80, 85], ['vulkarGun', 90, 88], ['vulkar', 75, 78]] },
          { type: 'clear', obj: 'Fight down to the lower garage', trigger: [78, 60, 4],
            spawn: [['vulkarGun', 60, 43], ['vulkar', 70, 43], ['vulkar', 90, 43], ['vulkarGun', 100, 43]], opens: ['x2'] },
          { type: 'clear', obj: "Break Kandon's guard", trigger: [96, 48, 3],
            spawn: [['vulkarGun', 98.71, 51], ['vulkarGun', 94.2, 51.5], ['vulkar', 98.52, 48.25], ['vulkar', 93.57, 48.38]], opens: ['x11'] },
          { type: 'boss', obj: 'Defeat Kandon Ark', boss: 'kandon', at: [107.66, 54.52], face: [-1, 0],
            spawn: [['twilekGuard', 105.86, 58], ['vulkarGun', 108.09, 61.67], ['vulkarGun', 103.31, 61.76]],
            say: [['Kandon Ark', "Brejik's errand boys? Doesn't matter. Nobody walks out of my garage."]] },
          { type: 'interact', obj: 'Take the prototype accelerator', at: [107.66, 56], r: 2, label: 'ACCELERATOR', exit: true,
            then: [[M, "The prototype accelerator! With this, the Hidden Beks can win the swoop race."], [C, "And winning the race is how we get Bastila back. Let's go."]] },
        ],
      },
    ],
  },
  // planned (shown in the menu, not playable yet)
  swoop: {
    name: 'Taris: Swoop Platform', blurb: 'Bring the accelerator to the Beks, win Bastila, then Brejik',
    outfit: 'pmbbm', weapon: 'vibro', powers: false, music: 'mus_bat_gang.mp3', par: 480,
    parts: [
      {
        // tar_m03aa: out of the Black Vulkar base door, the crossroads, the Hidden Bek base on the
        // curve, then west along the top street to the swoop platform door
        map: 'm03aa', title: 'Taris Lower City', at: [452, 150], face: [-1, 0], allies: ['carth', 'mission'],
        doors: {
          L0: [189.25, 221.2, 1.57], L1: [402.58, 134.82, -3.14], L2: [464.05, 150.07, -1.57], L3: [199.7, 221.2, 1.57],
          L4: [359.02, 197.55, -1.48], L5: [402.58, 164.97, 0], L6: [307.12, 208.67, -3.14], L7: [350.68, 173.57, 1.66],
          L8: [346.7, 173.19, 1.66], L9: [307.12, 203.74, 0], L10: [402.58, 172.45, 0], L11: [471.46, 150.07, -1.57], L12: [364.32, 198.0, -1.48],
        },
        locked: ['L0', 'L1', 'L2', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10', 'L11', 'L12'],
        steps: [
          { type: 'clear', obj: 'Break the Vulkar ambush',
            say: [[M, "We've got the accelerator! Now we just have to get it to Gadon in one piece."],
              [C, "The Vulkars know exactly what we took. Here they come."]],
            spawn: [['vulkarGun', 440, 153], ['vulkar', 436, 147], ['vulkar', 444, 146], ['twilekGunner', 430, 151]] },
          { type: 'clear', obj: 'Clear the crossroads', trigger: [405, 150, 5],
            say: [[M, "The Vulkars are hitting the Beks at the crossroads!"]],
            spawn: [['vulkar', 390.69, 150], ['vulkarGun', 390.36, 152.29], ['vulkar', 388, 148], ['vulkarGun', 395, 155]] },
          { type: 'clear', obj: 'Fight up the street to the Hidden Bek base', trigger: [360, 160, 5],
            spawn: [['vulkar', 355, 165], ['vulkarGun', 348, 180], ['vulkar', 352, 188]] },
          { type: 'interact', obj: "Hand the accelerator to Gadon's mechanics", at: [353.5, 197.6], r: 2, label: 'HIDDEN BEK BASE',
            then: [[M, "Done! Gadon says the bike's ready. The race is at the swoop platform, west end of the Lower City."],
              [C, "And Brejik's offering Bastila as the prize. Let's not keep him waiting."]] },
          { type: 'clear', obj: 'Push through the upper street', trigger: [330, 218, 5],
            spawn: [['vulkar', 308.3, 218.71], ['vulkar', 305.38, 218.82], ['vulkarGun', 312, 222], ['vulkarGun', 300, 216]] },
          { type: 'clear', obj: 'Get past the Sith patrol', trigger: [235, 220, 6],
            say: [[C, "Sith patrol by the platform. They don't need a reason."]],
            spawn: [['trooper', 220, 222], ['trooper', 215, 218], ['sithOfficer', 210, 221]], opens: ['L3'] },
          { type: 'exit', obj: 'Enter the swoop platform', at: [203, 221], r: 1.5 },
        ],
      },
      {
        // tar_m03af: the race is won; Brejik won't hand over the prize, Bastila breaks out of the cage
        map: 'm03af', title: 'Taris Swoop Platform', at: [203, 221.2], face: [1, 0], allies: ['carth', 'mission'],
        doors: { S0: [254.05, 221.2, 1.57], S1: [199.7, 221.2, 1.57] },
        locked: ['S0', 'S1'],
        steps: [
          { type: 'reach', obj: 'Claim the prize at the swoop desk', at: [216, 220], r: 3,
            say: [[M, "A new track record! Nobody's going to forget that race."], [C, "Good. The prize is Bastila. Let's go collect."]] },
          { type: 'clear', obj: 'Fight off the Black Vulkars',
            say: [['Brejik', "A military prototype on a gang bike? You cheated. Nobody cheats Brejik. The Jedi stays with the Black Vulkars!"],
              [B, "I'm afraid I have no intention of staying, Brejik!"],
              [C, "She broke out of the cage! Get her a weapon, she's with us!"]],
            join: [['bastila', 219.75, 215.42]],
            spawn: [['vulkar', 221.65, 216.11], ['vulkar', 225.16, 216.14], ['vulkarGun', 226.71, 214.9],
              ['vulkarGun', 241.29, 221.68], ['vulkar', 243.52, 221.47], ['twilekGunner', 237.29, 223.52]] },
          { type: 'boss', obj: 'Defeat Brejik', boss: 'brejik', at: [226.05, 222.77], face: [-1, 0],
            spawn: [['vulkar', 232.73, 214.78], ['vulkarGun', 242.71, 219.22]],
            say: [['Brejik', "Then I'll take her back myself!"]],
            then: [[B, "So you're my rescuers. I'd have managed on my own, but... thank you."],
              [C, "You're welcome. Now let's find a way off this planet before the Sith find us."]] },
          { type: 'exit', obj: 'Leave the platform with Bastila', at: [242.71, 219.22], r: 1.5 },
        ],
      },
    ],
  },
  davik: {
    name: "Taris: Davik's Estate", blurb: 'Break out of the guest wing, steal the Ebon Hawk, get past Calo Nord',
    outfit: 'pmbbm', weapon: 'vibro', powers: false, music: 'mus_bat_tarisup.mp3', par: 540,
    parts: [
      {
        // tar_m08aa: guest rooms (east), throne room (centre), west hall + torture room (north),
        // south barracks with the security console, junction, hangar (south). Doors = .git Door List order
        map: 'm08aa', title: "Davik's Estate", at: [81.4, 111], face: [0, -1], allies: ['carth', 'canderous'],
        doors: {
          D0: [81.36, 105.09, 0], D1: [105.13, 120.84, 0], D2: [69.35, 96.25, 0], D3: [45.74, 119.87, 1.57], D4: [69.35, 123.25, 0],
          D5: [74.61, 135.35, 1.57], D6: [91.11, 135.35, 1.57], D7: [33.74, 90.81, 1.57], D8: [28.48, 78.71, 0], D9: [13.66, 102.62, 0],
          D10: [34.86, 108.62, 1.57], D11: [48.36, 137.77, 0], D12: [37.11, 69.53, 1.57], D13: [28.48, 64.08, 0], D14: [92.61, 94.21, 0],
          D15: [81.36, 94.21, 0], D16: [92.59, 105.09, 0], D17: [34.86, 132.23, 1.57], D18: [34.86, 119.89, 1.57], D19: [72.74, 99.64, 1.57],
        },
        locked: ['D1', 'D4', 'D5', 'D6', 'D9', 'D10', 'D13', 'D14', 'D15', 'D16', 'D17', 'D18'],
        steps: [
          { type: 'clear', obj: 'Fight out of the guest wing',
            say: [[K, "Davik's tour is over. The Ebon Hawk is in his hangar, south end of the estate. We take it tonight."],
              [C, "And his guards are already coming down the hall. So much for sneaking."]],
            spawn: [['rodian', 86, 100], ['duros', 95, 99], ['walrus', 100, 101]], opens: ['D19'] },
          { type: 'clear', obj: "Storm Davik's throne room", trigger: [66, 100, 5],
            say: [[C, "The throne room. Davik's not on his chair... but his people are."]],
            spawn: [['rodian', 55, 104], ['duros', 50, 110], ['assassinDroid', 60, 112], ['rodian', 48, 101], ['walrus', 52, 98]], opens: ['D3'] },
          { type: 'clear', obj: 'Fight through the west hall', trigger: [44, 120, 4],
            say: [[K, "A Trandoshan. One of Davik's hunters. Don't let him get a clear shot."]],
            spawn: [['trandoshan', 53.94, 132.86], ['rodian', 40, 128], ['duros', 40, 110], ['assassinDroid', 44, 135]], opens: ['D11'] },
          { type: 'interact', obj: 'Free the prisoner in the torture room', at: [48.4, 147], r: 2, label: 'TORTURE CAGE',
            then: [['Hudrow', "You... you're not Davik's. Thank you. Listen: the hangar door is sealed. The codes are on the security console in the south barracks."],
              [K, "Then that's where we go. Through the throne room, south door."]],
            opens: ['D2', 'D7'] },
          { type: 'clear', obj: 'Break into the south barracks', trigger: [33, 92, 4],
            spawn: [['rodian', 24.93, 92.72], ['duros', 26, 88], ['walrus', 23, 84], ['assassinDroid', 25.09, 82]] },
          { type: 'interact', obj: 'Slice the hangar security console', at: [28.63, 94.15], r: 1.6, label: 'SECURITY CONSOLE',
            then: [[C, "Got it. The hangar's open."], [K, "Then Davik knows too. Expect him there, and Calo Nord with him."]],
            opens: ['D8', 'D12'] },
          { type: 'clear', obj: 'Push through to the hangar', trigger: [30, 72, 4],
            spawn: [['duros', 31.99, 76], ['rodian', 22, 72], ['walrus', 28, 68]] },
          { type: 'boss', obj: 'Defeat Calo Nord', boss: 'calo', at: [73.18, 60.72], face: [-1, 0],
            spawn: [['davik', 71.19, 58.24], ['rodian', 66, 62], ['duros', 60, 70]],
            say: [[DK, "Going somewhere? Nobody steals from Davik Kang! Calo, kill them."], [CN, "With pleasure."]],
            then: [[C, "The ground's shaking... the Sith fleet! They're bombarding the whole planet!"],
              [K, "Then the Ebon Hawk is the only way off Taris. Move!"]] },
          { type: 'exit', obj: 'Board the Ebon Hawk', at: [62, 52], r: 2 },
        ],
      },
    ],
  },
  dantooine: {
    name: 'Dantooine: Mandalorian Raiders', blurb: 'Break the raider camp on the plains, then Sherruk and the darkness in the Grove',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_enclave.mp3', par: 600,
    parts: [
      {
        // dan_m14ad, Sandral Grounds: the estate (west), the plains, the Mandalorian / Duros raider
        // camp (.git POST_dan14ad_mand / duros), kath hound packs, the trail to the Grove (east)
        map: 'm14ad', title: 'Dantooine: Sandral Grounds', at: [336.5, 150], face: [1, 0], allies: ['carth', 'bastila'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Drive off the kath hounds on the plains', trigger: [418, 120, 8],
            say: [['Rahasia', "Jedi! Mandalorian raiders have made camp on the plains east of the estate. Our herders can't go near them."],
              [B, "The Council asked us to see to it. Stay close, both of you."]],
            spawn: [['kathHound', 425.78, 117.84], ['kathHound', 430.02, 113.19], ['kathHound', 437.25, 113.07], ['kathHoundB', 437.56, 106.02]] },
          { type: 'clear', obj: 'Attack the raider camp', trigger: [466, 117, 7],
            say: [[C, "Mandalorians... and Duros mercenaries riding with them. They've seen us."]],
            spawn: [['mando', 474.7, 117.19], ['mandoBlade', 469.88, 118.87], ['duros', 480.54, 119.52], ['duros', 480.77, 117.15],
              ['duros', 478.36, 111.72], ['mando', 470.88, 113.14]] },
          { type: 'interact', obj: 'Burn the raider supplies', at: [476, 115], r: 2, label: 'RAIDER SUPPLIES',
            then: [[B, "That's their food and fuel gone. They won't raid anyone from here again."],
              [C, "The rest went north-east, to the old grove. Their leader with them, I'd bet."]] },
          { type: 'clear', obj: 'Fight through the hounds on the east trail', trigger: [505, 110, 7],
            spawn: [['kathHoundB', 505.84, 111.77], ['kathHoundB', 508.71, 111.39], ['kathHound', 505.2, 106.76]] },
          { type: 'exit', obj: 'Follow the raiders to the Grove', at: [530, 152], r: 2 },
        ],
      },
      {
        // dan_m14ac, the Grove: Sherruk's camp right at the east entrance (.git POST_dan14_sherruk),
        // hounds in the middle, Juhani by the old tree (dan14_juhani)
        map: 'm14ac', title: 'Dantooine: The Grove', at: [371.28, 350.55], face: [-1, 0], allies: ['carth', 'bastila'],
        doors: {}, locked: [],
        steps: [
          { type: 'boss', obj: 'Defeat Sherruk', boss: 'sherruk', at: [359.55, 353.89], face: [1, 0],
            say: [['Sherruk', "Jedi! At last, a fight worth having. The Mandalorians have waited years for this."],
              [B, "The war is over, Sherruk. Leave these people alone."], ['Sherruk', "Not while I can still hold a blade!"]],
            spawn: [['mandoBlade', 362.33, 360.16], ['mando', 360.15, 350.8], ['duros', 357.07, 356.18], ['duros', 358.05, 351.52]],
            then: [['Sherruk', "A good death... at last..."], [C, "That's the end of the raids. But something's wrong in this grove. Even the hounds have gone mad."]] },
          { type: 'clear', obj: 'Clear the maddened hounds', trigger: [372, 400, 8],
            spawn: [['kathHound', 373.05, 406.14], ['kathHound', 373.69, 408.75], ['kathHound', 376.51, 405.09],
              ['kathHoundB', 370.87, 398.47], ['kathHoundB', 385.16, 397.13]] },
          { type: 'boss', obj: 'Face the darkness in the Grove', boss: 'juhani', at: [441.39, 380.16], face: [-1, 0],
            say: [[B, "There, by the old tree. A Cathar, wrapped in the dark side. That's what's been poisoning this place."],
              ['Juhani', "You're Jedi. The Council sent you to finish me. I won't make it easy!"]],
            then: [[B, "Juhani, stop. The Council hasn't abandoned you. You can still come back from this."],
              ['Juhani', "You... would forgive me? After everything? Then I will return to the Enclave with you."]] },
          { type: 'exit', obj: 'Return to the Enclave', at: [379.9, 384.26], r: 2 },
        ],
      },
    ],
  },
  manaan: {
    name: 'Manaan: Sith Base', blurb: 'Infiltrate the Sith embassy base, end the Selkath training, take their data',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_sithbs.mp3', par: 540,
    parts: [
      {
        // man_m27aa, the Sith embassy base under Ahto City: entry hall (lieutenant), the Dark Jedi
        // room, the Mark IV droid room, the long east corridor, the Selkath training wing (Shasa and
        // the trainees), the Sith master's hall and the data room behind it (.git creature spots)
        map: 'm27aa', title: 'Manaan: Sith Base', at: [110, 35.5], face: [1, 0], allies: ['bastila', 'juhaniAlly'],
        doors: {
          d40: [101.5, 35.57, 1.57], d18: [113.8, 26.23, 0], d19: [120.15, 35.56, 1.57], d5: [135.16, 39.87, 0],
          d3: [149.14, 18.81, 0], d35: [149.14, 3.88, 0], d4: [152.39, 11.34, 1.57], d10: [164.4, 11.34, 1.57],
          d29: [177.2, 11.32, 1.57], d11: [189.99, 11.34, 1.57], d36: [189.99, -11.16, 1.57], d32: [177.3, -50.17, 1.57],
          d16: [211.04, 32.06, 1.57], d15: [231.88, 32.06, 1.57], d13: [214.86, 23.81, 0], d37: [223.11, 6.79, 1.57],
          d28: [240.13, 15.05, 0], d12: [240.13, 2.95, 0], d17: [240.14, -6.83, 0], d14: [240.14, -28, 0],
        },
        locked: ['d40', 'd18', 'd5', 'd35', 'd36', 'd32', 'd37'],
        steps: [
          { type: 'clear', obj: 'Take the entry hall', trigger: [114, 35.5, 5],
            say: [['Sith Lieutenant', "Republic spies in the embassy? You've made a fatal mistake."],
              [B, "The Sith have been breaking the Selkath's neutrality from down here. Let's find out how."]],
            spawn: [['sithOfficerF', 118, 36], ['trooper', 117, 31], ['trooper', 118, 40]], opens: ['d19', 'd3'] },
          { type: 'clear', obj: 'Face the Dark Jedi', trigger: [145, 14, 6],
            say: [['Juhani', "Dark Jedi. I feel their anger from here... it is like looking at what I almost became."]],
            spawn: [['darkJedi', 144.74, 11.57], ['darkJedi', 143.99, 8.79], ['darkJediF', 143.55, 13.93]],
            opens: ['d4', 'd10', 'd29'] },
          { type: 'clear', obj: 'Destroy the Mark IV assault droids', trigger: [183, 11, 6],
            spawn: [['mkFour', 185.68, 7.49], ['mkFour', 184.78, 15.2]], opens: ['d11'] },
          { type: 'clear', obj: 'Break out of the east corridor', trigger: [196, 11, 5],
            say: [[B, "They're coming from both ends!"]],
            spawn: [['trooper', 196, 24], ['sithOfficer', 196, 28], ['trooper', 196, -4], ['trooper', 196, -8]], opens: ['d16', 'd15'] },
          { type: 'clear', obj: 'Stop the Selkath trainees', trigger: [220, 30, 6],
            say: [['Shasa', "Off-worlders. The Sith told us the Republic would come to stop us. We are not afraid of you!"],
              [B, "They're Selkath... young ones. The Sith are training them to fight."]],
            spawn: [['selkath', 235.76, 28.53], ['selkathH', 238.2, 30.13], ['selkath', 238.28, 32.69], ['selkathH', 203.68, 33.05]],
            then: [['Shasa', "Enough... enough. The Sith master promised to make us strong enough to throw both the Republic and the Sith off Manaan."],
              ['Shasa', "He is in the training hall to the south. I see now what he really wanted from us."]],
            opens: ['d13', 'd28'] },
          { type: 'clear', obj: 'Clear the east wing', trigger: [236, 11, 5],
            spawn: [['selkathH', 234.19, 8.5], ['warDroid', 239.65, 8.25], ['warDroid', 238, 11]], opens: ['d12', 'd17'] },
          { type: 'boss', obj: 'Defeat the Sith master', boss: 'sithMaster', at: [240.55, -22.3], face: [0, 1],
            say: [['Sith Master', "So the Jedi have finally come for my students. You are too late; they have already tasted power."],
              ['Juhani', "I have tasted it too. It is a lie, and so are you."]],
            spawn: [['selkath', 237.02, -22.09], ['selkathH', 243.25, -22.2]],
            then: [[B, "It's over. The Selkath will hear what was done to their children here."]], opens: ['d14'] },
          { type: 'interact', obj: 'Copy the base records', at: [240, -32], r: 2, label: 'SITH DATA TERMINAL',
            then: [[B, "Everything: the training program, the embassy's orders... and a Star Map reference. The Republic will want this."],
              ['Juhani', "Alarms. More of them are coming."]] },
          { type: 'clear', obj: 'Fight off the reinforcements',
            spawn: [['trooper', 237, -15], ['trooper', 243, -15], ['sithOfficer', 240, -11]] },
          { type: 'exit', obj: 'Get out of the base', at: [240, -2], r: 2 },
        ],
      },
    ],
  },
  hrakert: {
    name: 'Manaan: Hrakert Station', blurb: 'The silent rift station, its crazed crew, and Malak\'s apprentice waiting on the way out',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_hrakert.mp3', par: 600,
    parts: [
      {
        // man_m28aa, Hrakert Station under the sea: sub dock (north), the east corridor droids, the
        // research wing (a dead Jedi), the labs, the shield droid's west lab, the crazed Selkath crew,
        // the south corridor and the airlocks with the dive suits; Darth Bandon's ambush at the dock
        // corridor on the way back (.git wp_man28_bandon / enemy01-02)
        map: 'm28aa', title: 'Manaan: Hrakert Station', at: [131.87, 196.83], face: [0, -1], allies: ['bastila', 'juhaniAlly'],
        doors: {
          d17: [188.72, 168.93, -3.14], d0: [183.85, 130.78, 1.57], d1: [155.11, 125.9, -1.57], d2: [138.37, 125.9, -1.57],
          d18: [129.97, 117.53, -3.14], d3: [121.63, 125.9, -1.57], d4: [110.38, 125.9, -1.57], d5: [102.01, 117.53, 0],
          d9: [94.11, 109.64, 1.57], d10: [84.36, 99.8, 0], d22: [65.38, 115.14, 1.57], d6: [84.36, 82.11, -3.14],
          d14: [84.36, 67, -3.14], d19: [107.9, 82.96, -3.14], d7: [135.65, 82.96, 0], d15: [135.65, 67.84, -3.14],
          d8: [163.4, 82.96, 0], d20: [183.01, 87.83, 1.57], d16: [212.35, 78.11, -3.14], d21: [164.86, 116.15, -3.14],
          d23: [207.47, 168.93, -3.14], d24: [207.47, 106.31, -3.14],
        },
        locked: ['d22', 'd6', 'd14', 'd19', 'd8', 'd16', 'd21', 'd23', 'd24'],
        steps: [
          { type: 'clear', obj: 'Find out why the station went silent', trigger: [133, 174, 4],
            say: [[B, "No lights, no answer on the comm... and that sound. Something is very wrong down here."],
              ['Juhani', "They are coming. Selkath, but... their minds are gone."]],
            spawn: [['selkathCrazed', 150, 173], ['selkathCrazed', 158, 173], ['selkathCrazed', 165.1, 174.12], ['selkathCrazed', 165.22, 171.77]],
            opens: ['d17'] },
          { type: 'clear', obj: 'Take down the station droids', trigger: [188, 160, 5],
            say: [[B, "The security droids have turned on everything that moves."]],
            spawn: [['warDroid', 188, 140], ['warDroid', 187.42, 134.94], ['warDroid', 189, 125]], opens: ['d0'] },
          { type: 'clear', obj: 'Clear the research wing', trigger: [172, 128, 5],
            spawn: [['selkathCrazed', 164.34, 129.4], ['selkathCrazed', 166.44, 128.92], ['selkathCrazed', 160.85, 128.52], ['selkathCrazed', 164.99, 124.31]] },
          { type: 'interact', obj: 'Search the fallen Jedi', at: [165.55, 121.62], r: 2, label: 'FALLEN JEDI',
            then: [[B, "A Jedi. The Council sent him to look for the Star Map in the trench below the station."],
              [B, "His notes: the crew went mad after they started digging there. Whatever is down in that trench is doing this."],
              ['Juhani', "Then we need the dive suits. His notes say they're in the south airlocks."]],
            opens: ['d1'] },
          { type: 'clear', obj: 'Fight through the labs', trigger: [148, 126, 5],
            spawn: [['warDroid', 145.96, 121.27], ['warDroid', 145.8, 131.28], ['selkathCrazed', 140, 126]], opens: ['d2', 'd18'] },
          { type: 'clear', obj: 'Clear the south lab', trigger: [130, 112, 5],
            spawn: [['selkathCrazed', 126.4, 104.38], ['selkathCrazed', 128.33, 107.31], ['selkathCrazed', 129.84, 104.18], ['selkathCrazed', 131.16, 104.68]],
            opens: ['d3', 'd4'] },
          { type: 'boss', obj: 'Destroy the shield droid', boss: 'shieldDroid', at: [99.95, 127.41], face: [1, 0],
            say: [[B, "A Mark IV with a heavy shield generator, still guarding the lab. It has to go."]], opens: ['d5', 'd9'] },
          { type: 'clear', obj: 'Break through the west wing', trigger: [86, 110, 5],
            spawn: [['selkathCrazed', 87.16, 112.91], ['selkathCrazed', 86.3, 104.26], ['selkathCrazed', 70.05, 113.2], ['selkathCrazed', 72.71, 115.88],
              ['selkathCrazed', 85.7, 103.49]], opens: ['d10'] },
          { type: 'clear', obj: 'Push down the south corridor', trigger: [86, 92, 4],
            spawn: [['warDroid', 100, 87], ['warDroid', 115.91, 87.44], ['selkathCrazed', 125, 87], ['selkathCrazed', 128, 88]], opens: ['d7', 'd15'] },
          { type: 'clear', obj: 'Reach the airlock', trigger: [135, 78, 4],
            spawn: [['selkathCrazed', 133.16, 73.08], ['selkathCrazed', 134.76, 77.16]] },
          { type: 'interact', obj: 'Take the dive suits', at: [135.6, 71.1], r: 2, label: 'DIVE SUITS',
            then: [[B, "Pressure suits for the trench. We'll take them back to the sub and plan the dive from there."],
              ['Juhani', "Wait... I feel something else. Not madness. Hate. And it is waiting for us."]],
            opens: ['d20'] },
          { type: 'clear', obj: 'Head back to the sub', trigger: [182, 87, 4],
            spawn: [['warDroid', 186.72, 97.58], ['warDroid', 188, 105], ['selkathCrazed', 188, 112]] },
          { type: 'boss', obj: 'Defeat Darth Bandon', boss: 'bandon', at: [180.66, 173.29], face: [0, -1],
            say: [['Darth Bandon', "So this is the Jedi who has given Lord Malak so much trouble. Unimpressive."],
              ['Darth Bandon', "Bastila comes with me. The rest of you die here."], [B, "You'll have to go through all of us."]],
            spawn: [['darkJedi', 165.1, 174.12], ['darkJedi', 165.22, 171.77]],
            then: [['Darth Bandon', "Malak... will... not be... stopped..."], [B, "Malak's own apprentice. He knows we're getting close to the Star Maps."]] },
          { type: 'exit', obj: 'Return to the sub', at: [133, 185], r: 2 },
        ],
      },
    ],
  },
  tatooine: {
    name: 'Tatooine: Sand People Enclave', blurb: 'Dune Sea ambushes, Calo Nord\'s trap, the enclave, the chieftain',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_desert.mp3', par: 660,
    parts: [
      {
        // tat_m18ac, the Dune Sea: in from the Eastern Dune Sea (west edge), Sand People ambushes on
        // the bantha trail (.git WP_tat18_bantha*_03 / _04), Calo Nord's ambush by the canyon mouth
        // (bp_calo_ambush + walrusman / rodian hunters), on toward the Sand People's lands
        map: 'm18ac', title: 'Tatooine: The Dune Sea', at: [97.14, 231.06], face: [1, 0], allies: ['mission', 'canderous'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Survive the Sand People ambush', trigger: [150, 200, 10],
            say: [[M, "Czerka's permit says we can hunt Sand People out here. I don't like it... but they don't seem to need a reason either."],
              [K, "Movement on the ridge. Here they come."]],
            spawn: [['tusken', 162.49, 201.41], ['tusken', 167.71, 198.1], ['tusken', 162.65, 195.71], ['tuskenG', 170, 205], ['tuskenG', 158, 206]] },
          { type: 'clear', obj: 'Break the second war party', trigger: [205, 205, 10],
            spawn: [['tuskenH', 217.3, 199.57], ['tusken', 211.83, 195.11], ['tusken', 210.42, 201.86], ['tuskenH', 222, 205]] },
          { type: 'boss', obj: 'Defeat Calo Nord', boss: 'calo', at: [279.68, 258.41], face: [-1, -1],
            say: [[CN, "Didn't expect to see me again, did you? Davik's estate was nothing. I've been waiting for you."],
              [CN, "The Exchange pays well for Jedi. Even better for the ones who embarrass me."],
              [K, "Calo Nord. I've wanted to settle this for a long time."]],
            spawn: [['walrus', 276.76, 256.42], ['rodian', 279.03, 255.27], ['walrus', 275.32, 275.7], ['rodian', 280.02, 266.13]],
            then: [[CN, "This... isn't over..."], [M, "He's gone into the dunes. Leave him. The Sand People's enclave is past the canyon."]] },
          { type: 'exit', obj: 'Head for the Sand People enclave', at: [288.8, 247.58], r: 2.5 },
        ],
      },
      {
        // tat_m20aa, the Sand People enclave: a ring corridor round the chieftain's hall. Entry hall
        // (west), the north and south rings (tat20_09warr), the chieftain's hall (tat20_09chief +
        // repeating blasters warr_07), the prisoner room east (Griff, tat20_wp_griff)
        map: 'm20aa', title: 'Tatooine: Sand People Enclave', at: [-27.33, 66.73], face: [1, 0], allies: ['mission', 'canderous'],
        doors: {
          d0: [11.86, 84.88, -3.14], d1: [30.01, 66.7, 1.57], d2: [38.72, 66.58, -1.57], d3: [4.29, 48.42, 0],
          d4: [8.04, 58.79, -1.57], d5: [-30.03, 66.64, 1.57], d6: [4.22, 84.88, -3.14], d7: [-37.53, 66.64, 1.57],
        },
        locked: ['d0', 'd6', 'd5', 'd7'],
        steps: [
          { type: 'clear', obj: 'Fight into the enclave', trigger: [-20, 67, 5],
            say: [[M, "Griff's in here somewhere. The Sand People took him off a Czerka work crew... he's my brother, he's an idiot, and I'm getting him out."]],
            spawn: [['tuskenG', -18.02, 66.89], ['tusken', -13.42, 68.25], ['tusken', -10, 62]] },
          { type: 'clear', obj: 'Clear the north ring', trigger: [-8, 82, 6],
            spawn: [['tusken', -4.14, 88.53], ['tusken', -6.74, 84.59], ['tuskenG', -5.51, 85.24], ['tusken', 14.1, 89.42],
              ['tusken', 20.89, 89.92], ['tuskenG', 22.12, 90.07]] },
          { type: 'clear', obj: 'Clear the south ring', trigger: [-4, 47, 6],
            spawn: [['tusken', -6.91, 45.26], ['tusken', -8.5, 49.76], ['tuskenG', 7.02, 46.98], ['tusken', 14.17, 44.38]], opens: ['d3', 'd4'] },
          { type: 'boss', obj: 'Defeat the chieftain', boss: 'tuskenChief', at: [15.77, 63.74], face: [-1, 0],
            say: [[K, "The chieftain's hall. His best warriors with him."], [M, "No talking our way out of this one, huh?"]],
            spawn: [['tuskenH', 18.69, 64.36], ['tuskenH', 13.5, 65.51], ['tuskenH', 8.97, 61.07]],
            then: [[K, "The chieftain's down. Without him the rest of the tribe won't hold."]], opens: ['d1', 'd2'] },
          { type: 'interact', obj: 'Free Griff', at: [41, 66.6], r: 2, label: 'PRISONER',
            then: [['Griff', "Mission?! Ha, I knew someone would come! I had everything under control, really, I was just about to..."],
              [M, "Save it, Griff. You can thank the Jedi on the way out."]] },
          { type: 'exit', obj: 'Leave the enclave', at: [44, 66], r: 2 },
        ],
      },
    ],
  },
  kashyyyk: {
    name: 'Kashyyyk: Shadowlands', blurb: 'Down to the Star Map, past Czerka slavers, Mandalorians and the terentatek',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_kash.mp3', par: 720,
    parts: [
      {
        // kas_m24aa, Upper Shadowlands: down from the walkway (west), the kataarn round Jolee's
        // clearing (kas24_katarn, p_jolee001), kinrath trails (WP_kas24_kinrath_07 / _08), the
        // Czerka poachers' post (kas24_poffice / pgener), the way down to the lower Shadowlands
        map: 'm24aa', title: 'Kashyyyk: Upper Shadowlands', at: [69.38, 148.72], face: [0, 1], allies: ['zaalbar', 'canderous'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Help the old man against the kataarn', trigger: [62, 222, 8],
            say: [['Zaalbar', "[The Shadowlands. My people do not come down here. Something is fighting up ahead.]"]],
            spawn: [['kataarn', 70.58, 230.31], ['kataarn', 75.77, 234.74], ['kataarn', 84.05, 233.64], ['kataarn', 77.55, 226.72]],
            then: [['Jolee Bindo', "Well, now! Not many come down here and live to be rude about it. Jolee Bindo. And you're looking for the Star Map, I'd wager."],
              ['Jolee Bindo', "It's at the bottom of the Shadowlands. I'll come along. Somebody has to keep you youngsters alive."]] },
          { type: 'clear', obj: 'Clear the kinrath trail', trigger: [140, 205, 8], join: [['jolee', 77, 231.56]],
            spawn: [['kinrath', 161.98, 212.93], ['kinrath', 158.23, 198], ['kinrath', 148.61, 188.41], ['kinrath', 148.02, 208.56]] },
          { type: 'clear', obj: 'Break the Czerka poachers\' post', trigger: [225, 236, 8],
            say: [['Czerka Officer', "This is Czerka territory! Hunting permits only... and Wookiees go in the cages."],
              ['Zaalbar', "[Slavers. Here, on my own world.]"]],
            spawn: [['czerkaA', 233.09, 234.93], ['czerka', 237.19, 218.19], ['czerka', 239.18, 231.33], ['czerkaA', 246.5, 222.25],
              ['czerka', 233.44, 224.05], ['czerka', 245.21, 227.52]] },
          { type: 'clear', obj: 'Push through the eastern trail', trigger: [270, 190, 8],
            spawn: [['kinrath', 275.23, 194.76], ['kinrath', 285.74, 202.65], ['kinrath', 294.67, 198.23], ['kataarn', 281.77, 188.07]] },
          { type: 'exit', obj: 'Descend to the lower Shadowlands', at: [336, 172], r: 2.5 },
        ],
      },
      {
        // kas_m25aa, Lower Shadowlands: Mandalorian raiders with a wounded Wookiee (kas25_mandalor
        // 05-07, kas25_hurt), the kinrath grove (vkinrath01), the Mandalorian commander's camp
        // (BP_COMMAND_WP), the Mark IV droids guarding the Star Map (kas25_defense, kas25_wp_compu)
        map: 'm25aa', title: 'Kashyyyk: Lower Shadowlands', at: [184.83, 241.5], face: [-1, -1], allies: ['zaalbar', 'jolee'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Save the wounded Wookiee', trigger: [140, 210, 8],
            say: [['Jolee Bindo', "Mandalorians, this deep? They're after the Star Map too, or something like it."]],
            spawn: [['mandoBlade', 131.45, 194.31], ['mandoBlade', 137.92, 197.02], ['mando', 138.09, 195.47], ['mando', 134, 200]],
            then: [['Zaalbar', "[He will live. He says the Mandalorians have a camp to the west, and the old machine to the south is guarded.]"]] },
          { type: 'clear', obj: 'Get through the kinrath grove', trigger: [106, 140, 7],
            spawn: [['kinrath', 112, 125], ['kinrath', 115, 135], ['kinrath', 118, 128], ['kinrath', 115.42, 113.46], ['kataarn', 120.1, 118.45]] },
          { type: 'boss', obj: 'Defeat the Mandalorian commander', boss: 'mandoCommander', at: [23.38, 117.97], face: [1, 0],
            say: [['Mandalorian Commander', "Jedi. Our scouts said you'd come down here. The ancient machine belongs to whoever is strong enough to take it."],
              ['Jolee Bindo', "Funny, that's what everyone says right before they lose."]],
            spawn: [['mando', 24.38, 119.15], ['mando', 24.64, 117.06], ['mandoBlade', 27, 114]] },
          { type: 'clear', obj: 'Destroy the Star Map\'s guardians', trigger: [70, 45, 8],
            spawn: [['mkFour', 65.66, 38.18], ['mkFour', 75.8, 30.1], ['mkFour', 67.39, 40.65]] },
          { type: 'interact', obj: 'Access the Star Map', at: [78.32, 20.66], r: 2, label: 'STAR MAP',
            then: [['Jolee Bindo', "There it is. Old as the trees and twice as stubborn. Get what you need from it... quickly."],
              ['Zaalbar', "[Something big is coming through the trees!]"]] },
          { type: 'boss', obj: 'Slay the terentatek', boss: 'terentatek', at: [47.12, 48.79], face: [1, 0],
            say: [['Jolee Bindo', "A terentatek! The old Jedi hunted those things for a reason. Don't let it close!"]],
            then: [['Jolee Bindo', "Ha! Haven't seen one of those go down in forty years. The Star Map's ours. Let's get back up the tree."]] },
          { type: 'exit', obj: 'Return to the surface', at: [70, 40], r: 2.5 },
        ],
      },
    ],
  },
  korriban: {
    name: 'Korriban: Sith Academy', blurb: 'Break out of the Sith Academy, cross the Valley of the Dark Lords, face Uthar in Naga Sadow\'s tomb',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_acad.mp3', par: 780,
    parts: [
      {
        // korr_m35aa, the Sith Academy: in from the entrance (kor35_kor33b, south), the main hall where
        // Uthar and Yuthura stand (kor35_utharwynn / kor35_yuthura), the east corridor to the duelling
        // ring (kor35_door2, kor35_sithduel) and the torture room (kor35_door003, kor35_torturer /
        // kor35_victim), the north training hall (kor35_sithteach2/3, kor35_studfight*), out to the
        // Valley (kor35_kor36)
        map: 'm35aa', title: 'Korriban: Sith Academy', at: [121.3, 57.5], face: [0, 1], allies: ['carth', 'juhaniAlly'],
        doors: {
          d0: [121.5, 170.25, -3.14], d1: [32.25, 63, 0], d2: [188.25, 82.5, -3.14], d3: [188.25, 63, 0], d4: [121.5, 159.75, -3.14],
          d5: [121.5, 51.75, 0], d6: [136.35, 87.61, 2.36], d7: [106.64, 87.6, -2.36], d8: [121.5, 33.75, 0],
        },
        locked: ['d0', 'd1', 'd5', 'd6', 'd7', 'd8'],
        steps: [
          { type: 'clear', obj: 'Fight your way across the main hall', trigger: [121, 66, 5],
            say: [['Uthar Wynn', "A Jedi, walking into my academy as if invited. Bold. Foolish, but bold."],
              ['Uthar Wynn', "Students! Whoever brings me this Jedi's lightsaber earns their place among the Sith."],
              ['Juhani', "So much for the quiet approach."]],
            spawn: [['sithStudent', 116.46, 76.89], ['sithStudentF', 126.2, 80], ['sithStudentB', 128.51, 75.26], ['trooper', 138.65, 73.74],
              ['trooper', 104.12, 72.5], ['sithStudentF', 119.79, 72.91]],
            then: [[C, "Uthar and Yuthura slipped out while we were busy. Where did they go?"],
              ['Juhani', "Prisoners are kept in the east wing. Someone there will know."]] },
          { type: 'clear', obj: 'Clear the east corridor', trigger: [165, 72, 5],
            spawn: [['trooper', 175, 72.6], ['trooper', 180, 71], ['sithStudent', 185.06, 72.6], ['sithStudentF', 186.52, 73.1]], opens: ['d3'] },
          { type: 'boss', obj: 'Defeat the academy champion in the duelling ring', boss: 'sithDuelist', at: [194.04, 49.05], face: [-1, 0],
            say: [['Academy Champion', "The ring is mine, Jedi. Nobody leaves it standing but me."]],
            spawn: [['sithStudentF', 182.23, 48.71], ['sithStudentB', 186.3, 51.03]], opens: ['d2'] },
          { type: 'clear', obj: 'Stop the torturer', trigger: [188, 86, 4],
            spawn: [['sithStudent', 185.07, 94.08], ['sithStudentF', 184, 90], ['trooper', 190.09, 84.16]] },
          { type: 'interact', obj: 'Free the prisoner', at: [180.69, 92.07], r: 2, label: 'PRISONER',
            then: [['Prisoner', "Thank you... thank you. Uthar took his favourite down to the Valley. The Tomb of Naga Sadow."],
              ['Prisoner', "He tests his best students there. Most of them don't come back."]] },
          { type: 'clear', obj: 'Break through the training hall', trigger: [121, 135, 6],
            say: [['Sith Master', "The academy is locked down. You won't reach the Valley."]],
            spawn: [['darkJediF', 116.33, 143.45], ['sithStudentF', 127.8, 149.02], ['sithStudent', 113.36, 148.65], ['sithStudentB', 126.2, 149.77],
              ['sithStudent', 114.17, 144.63], ['trooper', 123.67, 155]],
            opens: ['d4'] },
          { type: 'exit', obj: 'Head out to the Valley of the Dark Lords', at: [121.62, 157.72], r: 2.5 },
        ],
      },
      {
        // korr_m36aa, the Valley of the Dark Lords: down the canyon from the academy (K36_WAY_K35),
        // Calo Nord's last ambush (POST_CaloNord, kor_calo_thug*), the Sith guards at the valley mouth
        // (kor36_sithguard1), the archaeology digs (kor36_sitharche*, kor36_dakvesser), the assassin
        // by Ajunta Pall's tomb (kor36_sithassass), the tuk'ata nest at Tulak Hord's (kor36_tukata*),
        // to the Tomb of Naga Sadow (kor36_kor39, north-west)
        map: 'm36aa', title: 'Korriban: Valley of the Dark Lords', at: [38.3, 3.5], face: [0, 1], allies: ['carth', 'juhaniAlly'],
        music: 'mus_bat_valsith.mp3',
        doors: {
          d0: [24.23, 181.47, 1.3], d1: [120.32, 248.38, -1.58], d3: [13.78, 184.35, 1.3], d4: [17.62, 251.1, 1.71],
          d5: [131.13, 248.3, -1.58], d6: [145.18, 182.85, -1.17], d7: [37.28, -1.54, 2.82], d8: [33.79, -11.99, 2.82], d9: [135.21, 178.61, -1.17],
        },
        locked: ['d0', 'd1', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9'],
        steps: [
          { type: 'boss', obj: 'Survive Calo Nord\'s ambush', boss: 'calo', at: [47.5, 25.08], face: [-1, -1],
            say: [['Calo Nord', "Did you think I'd stay buried on Tatooine? Davik's money is gone, but Malak pays better."],
              [C, "This guy doesn't know when to quit."]],
            spawn: [['rodian', 48, 19.16], ['walrus', 44.99, 20.4], ['rodian', 47.97, 28.3]],
            then: [['Calo Nord', "Not... again..."], ['Juhani', "The valley is just ahead. Stay close."]] },
          { type: 'clear', obj: 'Break the Sith guard at the valley mouth', trigger: [75, 115, 8],
            spawn: [['trooper', 80.51, 121.53], ['trooper', 69.38, 123.56], ['sithStudentB', 67.7, 140.71], ['sithStudent', 76.62, 128]] },
          { type: 'clear', obj: 'Scatter the Sith at the dig sites', trigger: [90, 150, 8],
            spawn: [['sithStudentF', 88.43, 143.22], ['sithStudent', 92.43, 144.67], ['trooper', 73.69, 157.49], ['trooper', 88.97, 163.56],
              ['sithStudentF', 83.94, 146.87]] },
          { type: 'clear', obj: 'Deal with the assassins by the western tombs', trigger: [58, 185, 8],
            say: [['Juhani', "Someone's waiting by Ajunta Pall's tomb. I can feel the hate from here."]],
            spawn: [['darkJediF', 41.43, 181.96], ['sithStudentF', 52.91, 189.19], ['trooper', 61.38, 203.71], ['sithStudentB', 55.02, 161.27]] },
          { type: 'clear', obj: 'Clear the upper valley', trigger: [80, 215, 8],
            spawn: [['sithStudent', 96.11, 215.61], ['sithStudentF', 99.43, 211], ['trooper', 72.41, 223.08], ['trooper', 88.08, 217.47],
              ['sithStudentB', 65.53, 228.8]] },
          { type: 'clear', obj: 'Drive off the tuk\'ata pack', trigger: [98, 246, 8],
            say: [[C, "Tuk'ata. The old Sith bred them to guard the tombs. Looks like they still do."]],
            spawn: [['tukataQueen', 108.21, 247.94], ['tukata', 112.66, 250.13], ['tukata', 113.17, 246.03], ['tukata', 101.27, 247.65],
              ['tukata', 94.02, 249.64]],
            then: [['Juhani', "Naga Sadow's tomb is the one at the far end, west. Uthar went in alone."]] },
          { type: 'exit', obj: 'Enter the Tomb of Naga Sadow', at: [36.47, 253.92], r: 2.5 },
        ],
      },
      {
        // korr_m39aa, the Tomb of Naga Sadow: in from the Valley (west), the south burial chamber with
        // its two terentateks (kor39_rancor, kor39_cut_teren), the acid door (kor39_dooracid), the Star
        // Map chamber (k39_door_starmap, k39_map_starmap), where Uthar and Yuthura catch up
        // (kor39_utharwynn / kor39_yuthura)
        map: 'm39aa', title: 'Korriban: Tomb of Naga Sadow', at: [15.27, 107.23], face: [1, 0], allies: ['carth', 'juhaniAlly'],
        music: 'mus_bat_valsith.mp3',
        doors: {
          d0: [-3.8, 108, -1.57], d2: [52.5, 155.25, 0], d3: [52.5, 173.25, 0], d4: [116.95, 108, 1.57], d5: [6.75, 108, -1.57],
          d7: [70.5, 27.75, -3.14], d8: [80.25, 108, -1.57],
        },
        locked: ['d0', 'd2', 'd3', 'd5', 'd7'],
        steps: [
          { type: 'reach', obj: 'Search the burial chamber to the south', at: [52.5, 58], r: 4,
            say: [['Juhani', "The air here is thick with old blood. Naga Sadow's guardians may not all be dead."]] },
          { type: 'boss', obj: 'Slay the terentateks', boss: 'terentatek', at: [78.06, 48.72], face: [-1, 0],
            say: [[C, "Two of them?! Who keeps pets in a tomb?"]],
            spawn: [['terentatekS', 78.37, 37.28]],
            then: [['Juhani', "Their hides are scarred with acid. The sealed door in the main hall must lead deeper in."]],
            opens: ['d8', 'd4'] },
          { type: 'interact', obj: 'Access the Star Map', at: [129.76, 107.42], r: 2.5, label: 'STAR MAP',
            then: [[C, "That's the last piece of the puzzle. Now we know where the Star Forge is."],
              ['Uthar Wynn', "And now so do I. Thank you, Jedi. You've saved me a great deal of digging."]] },
          { type: 'boss', obj: 'Defeat Uthar Wynn', boss: 'uthar', at: [100, 108], face: [1, 0],
            say: [['Uthar Wynn', "Yuthura thought I'd fall to you. She was wrong about that, as she was about so much."],
              ['Yuthura Ban', "Kill the Jedi, Master. Then we'll see which of us is wrong."]],
            spawn: [['yuthura', 98, 105.5]],
            then: [['Uthar Wynn', "The academy... will choose another... the Sith endure..."],
              ['Juhani', "Korriban's Star Map is ours. Back to the Ebon Hawk."]] },
          { type: 'exit', obj: 'Return to the Ebon Hawk', at: [92, 108], r: 2.5 },
        ],
      },
    ],
  },
  leviathan: {
    name: 'Leviathan: Prison Break', blurb: 'Out of the cells, across the command deck, Saul Karath',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_sithbs.mp3', par: 720,
    parts: [
      {
        // lev_m40aa, the detention block: the party cell (lev40_sp*cell), the interrogation room
        // where Carth and Bastila are held (lev40_torturer, p_carth002 / p_bastilla001), the
        // equipment room, the techs' corridor, the central hub, the guard barracks
        // (lev40_guard1), the lift to the command deck (east, plev_wpnpcext)
        map: 'm40aa', title: 'Leviathan: Detention Block', at: [12, 58], face: [1, 0], allies: [],
        doors: {
          d8: [17.95, 58, 1.57], d2: [24, 51.15, -3.14], d3: [31.75, 65.55, -3.14], d7: [17.95, 73.2, 1.57],
          d10: [37.8, 58, 1.57], d0: [64, 72.85, -3.14], d11: [64, 85.15, 0], d1: [108.85, 65, 1.57],
          d12: [104, 38.35, -3.14], d4: [126, 50.65, 0], d6: [137, 50.65, 0], d9: [137, 38.35, -3.14],
          d13: [126, 38.35, -3.14], d5: [180.2, 79, -1.57],
        },
        locked: ['d0', 'd11', 'd4', 'd6', 'd9', 'd13', 'd5'],
        steps: [
          { type: 'clear', obj: 'Break out of the cell', trigger: [22, 58, 4],
            say: [['Sith Officer', "The prisoner's loose! Get back in that cell! Admiral Karath isn't finished with your friends yet."]],
            spawn: [['sithOfficer', 32.31, 72.06], ['trooper', 30.53, 72.7], ['trooper', 30.49, 70.65], ['trooper', 28, 60]], opens: ['d2'] },
          { type: 'clear', obj: 'Storm the interrogation room', trigger: [24, 48, 4],
            spawn: [['trooper', 21.38, 47.52], ['trooper', 26, 45]],
            then: [[C, "About time! Saul's been at us for hours... he kept asking Bastila about you."],
              [B, "Our gear is in the equipment room on this level. Then the command deck, and Saul."]] },
          { type: 'interact', obj: 'Recover your gear', at: [12.54, 73.1], r: 2, label: 'EQUIPMENT',
            join: [['carth', 23.36, 41.48], ['bastila', 26.43, 41.42]], opens: ['d10'] },
          { type: 'clear', obj: 'Fight through the techs\' corridor', trigger: [50, 72, 4],
            spawn: [['trooper', 49.22, 80.38], ['trooper', 50.12, 78.86], ['sithOfficerF', 51.15, 80.26], ['sithBlade', 55, 80]] },
          { type: 'clear', obj: 'Take the central hub', trigger: [100, 79, 6],
            say: [[C, "The alarm's up. Every trooper on the ship knows where we are."]],
            spawn: [['trooper', 114.82, 74.54], ['trooper', 110, 80], ['sithBlade', 120, 80], ['trooper', 104.12, 67.27]], opens: ['d1', 'd12'] },
          { type: 'clear', obj: 'Clear the guard barracks', trigger: [105, 46, 5],
            spawn: [['trooper', 102.12, 24.78], ['sithBlade', 106.62, 25.44], ['trooper', 107.38, 30.62], ['sithBlade', 101.81, 28.53],
              ['sithOfficer', 102.14, 33.01]] },
          { type: 'exit', obj: 'Take the lift to the command deck', at: [175, 79], r: 2.5 },
        ],
      },
      {
        // lev_m40ab, the command deck: the lift (west), the side corridor, the top corridor round to
        // the central spine, the Dark Jedi at the bridge offices (g_darkjedi004), the bridge door
        // guard (starguard004), on through the bridge door (lev40_bridgedoor) to m40ad
        map: 'm40ab', title: 'Leviathan: Command Deck', at: [9.94, 54.64], face: [1, 0], allies: ['carth', 'bastila'],
        doors: { d14: [123, 75.15, 0], d11: [122.5, 92.8, -3.14], d16: [151.65, 55, -1.57] },
        locked: ['d14', 'd11', 'd16'],
        steps: [
          { type: 'clear', obj: 'Break the lift ambush', trigger: [33, 55, 6],
            spawn: [['trooper', 35, 70], ['trooper', 35, 40], ['sithBlade', 34, 62], ['sithBlade', 34, 48]] },
          { type: 'clear', obj: 'Push along the top corridor', trigger: [55, 95, 6],
            spawn: [['trooper', 59.77, 94.56], ['trooper', 75.44, 95.05], ['sithBlade', 70, 95], ['warDroid', 66, 95]] },
          { type: 'clear', obj: 'Fight down the central spine', trigger: [75, 70, 5],
            spawn: [['trooper', 75, 55], ['darkJedi', 74.75, 42.12], ['trooper', 80, 55], ['sithOfficer', 75, 60]] },
          { type: 'clear', obj: 'Defeat the Dark Jedi at the bridge offices', trigger: [105, 57, 5],
            say: [[B, "Dark Jedi. Malak's own. Careful, they're stronger than the ones we've met."]],
            spawn: [['darkJedi', 116.96, 71.02], ['darkJedi', 105.68, 66.3], ['darkJediF', 122.09, 66.57]] },
          { type: 'clear', obj: 'Take the bridge door', trigger: [130, 55, 5],
            spawn: [['trooper', 134.73, 54.84], ['trooper', 132, 58], ['sithOfficer', 132, 51]] },
          { type: 'exit', obj: 'Storm the bridge', at: [136, 55], r: 2.5 },
        ],
      },
      {
        // lev_m40ad, the bridge: the security room (g_sithtroop003), the long gangway to the bridge
        // door (lev40_bdgdoor), Saul Karath with his guards and two Dark Jedi (lev40_saulbridge)
        map: 'm40ad', title: 'Leviathan: The Bridge', at: [154.99, 55.09], face: [1, 0], allies: ['carth', 'bastila'],
        doors: {
          d0: [115, 61.15, 0], d4: [123, 75.15, 0], d8: [100.2, 68, -1.57], d5: [141.15, 55, -1.57],
          d1: [184.5, 63.3, 0], d6: [184.5, 70.5, 0], d9: [184.5, 79.5, 0],
        },
        locked: ['d0', 'd4', 'd8', 'd5', 'd1', 'd6', 'd9'],
        steps: [
          { type: 'clear', obj: 'Clear the bridge security room', trigger: [170, 55, 4],
            spawn: [['trooper', 187.97, 58.94], ['trooper', 185.86, 51.13], ['sithBlade', 177.17, 51.28], ['trooper', 170.29, 59.37],
              ['sithBlade', 179.42, 59.56]] },
          { type: 'boss', obj: 'Defeat Admiral Saul Karath', boss: 'saul', at: [276.36, 54.81], face: [-1, 0],
            say: [['Saul Karath', "So, the prisoners come to me. Malak will be pleased: he wanted you brought to him, but he'll settle for your corpses."],
              [C, "Saul! You betrayed the Republic. You betrayed everyone who served under you. This ends now!"]],
            spawn: [['trooper', 273.7, 59.99], ['trooper', 273.6, 49.93], ['trooper', 250.69, 58.08], ['trooper', 250.8, 52.03],
              ['darkJedi', 278.17, 56.44], ['darkJedi', 277.77, 53.42]],
            then: [['Saul Karath', "You think you've won... ask Bastila... ask her who you really are..."],
              [C, "What was he talking about, Bastila?"], [B, "...Later. We have to reach the hangar and the Ebon Hawk before Malak arrives."]] },
          { type: 'exit', obj: 'Escape to the Ebon Hawk', at: [256.89, 54.94], r: 2.5 },
        ],
      },
    ],
  },
  lehonTemple: {
    name: 'Lehon: Temple of the Ancients', blurb: 'Climb the temple, face Bastila',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_ruins.mp3', par: 600,
    parts: [
      {
        // unk_m44aa, the Temple main floor: in from the beach (templeexit), the entry hall droids
        // (c_drdmktwo003), the west wing Dark Jedi (n_darkjedim001 / 002), the three elite Dark Jedi
        // (unk44_darkjed441-443), the east wing, the shield droids at the central hall
        // (unk44_shielddrd), up to the summit (unk44_sw44aa24 -> m44ac)
        map: 'm44aa', title: 'Lehon: Temple Main Floor', at: [95.31, 39.21], face: [0, 1], allies: ['carth', 'jolee'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Take the entry hall', trigger: [95, 48, 5],
            say: [[C, "Malak's people are all over this temple. Bastila's up there somewhere... I can feel it, even without the Force."],
              ['Jolee Bindo', "The dark side's thick as swamp water in here. Watch yourselves."]],
            spawn: [['warDroid', 100.14, 50.79], ['warDroid', 90.91, 51.69], ['darkJedi', 95, 54]] },
          { type: 'clear', obj: 'Clear the west wing', trigger: [55, 60, 6],
            spawn: [['darkJedi', 59.91, 62.9], ['darkJediF', 61.41, 73.8], ['warDroid', 62.81, 60.1], ['warDroid', 58.7, 74.54]] },
          { type: 'clear', obj: 'Defeat the elite Dark Jedi', trigger: [70, 68, 5],
            say: [['Dark Jedi', "Lady Bastila said you would come. She told us not to kill you... she didn't say we couldn't try."]],
            spawn: [['darkJediF', 75.06, 75.07], ['darkJedi', 75.06, 71.96], ['sithAppren', 74.49, 61.79]] },
          { type: 'clear', obj: 'Clear the east wing', trigger: [132, 65, 6],
            spawn: [['darkJediF', 130.47, 63.6], ['darkJediF', 128.41, 72.13], ['darkJedi', 132.12, 52.02], ['warDroid', 134.06, 60.35]] },
          { type: 'clear', obj: 'Break the shield droids at the summit stair', trigger: [100, 88, 5],
            spawn: [['mkFour', 101.55, 94.85], ['mkFour', 98.43, 90.03], ['darkJedi', 95, 92]] },
          { type: 'exit', obj: 'Climb to the temple summit', at: [101.26, 73.3], r: 2.5 },
        ],
      },
      {
        // unk_m44ac, the Temple summit: up the stair (unk44_sw44ac31), across the halls to Bastila at
        // the far chamber (unk44_evilbast)
        map: 'm44ac', title: 'Lehon: Temple Summit', at: [58.05, 58.51], face: [0, 1], allies: ['carth', 'jolee'],
        doors: { d0: [58.12, 52.5, 0], d1: [58.12, 45, 0] }, locked: ['d0', 'd1'],
        steps: [
          { type: 'boss', obj: 'Face Bastila', boss: 'bastilaBoss', at: [109.24, 71.26], face: [-1, 0],
            say: [['Bastila Shan', "So you've come at last. Malak showed me what you really are, Revan. What we both are."],
              ['Bastila Shan', "Join me. Together we could rule everything the Star Forge touches. Or fall here, by my hand."],
              [C, "Bastila, this isn't you! Fight it!"]],
            spawn: [['darkJedi', 117.39, 71.29], ['darkJediF', 120, 66]],
            then: [['Bastila Shan', "I... I can't... the darkness, it was so strong... Revan, forgive me."],
              ['Bastila Shan', "Malak is on the Star Forge. Go. Finish this. I'll... I'll help you, the only way I still can."]] },
          { type: 'exit', obj: 'Head for the Ebon Hawk', at: [97.45, 71.5], r: 2.5 },
        ],
      },
    ],
  },
  starforge: {
    name: 'Star Forge: Final Assault', blurb: 'Deck by deck to Darth Malak',
    outfit: 'pmbim', weapon: 'saber', powers: true, music: 'mus_bat_slehey.mp3', par: 780,
    parts: [
      {
        // sta_m45aa, deck one: the landing bay (sta_way_exit) and the Republic Jedi with you
        // (sta_jedi00x), the long spine south, the assault droids at the cross corridor
        // (sta45a_assaul00x), the west corridor, the Jedi / Dark Jedi battle at the south hall
        // (k_sta_lightjedi / darkjedi) where Malak watches (sta45a_malak), down to deck two (west)
        map: 'm45aa', title: 'Star Forge: Deck One', at: [68.49, 165], face: [0, -1], allies: ['juhaniAlly', 'jolee'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Secure the landing bay', trigger: [80, 160, 8],
            say: [['Jolee Bindo', "So this is the Star Forge. Feels like the whole station is breathing the dark side."],
              ['Juhani', "The Republic fleet is holding them outside. We must reach Malak before Bastila's battle meditation turns the tide."]],
            spawn: [['trooper', 100.69, 148], ['trooper', 102.34, 148.34], ['darkJediF', 104.78, 144.77], ['darkJediF', 102.73, 145.23]] },
          { type: 'clear', obj: 'Destroy the assault droids at the cross corridor', trigger: [68, 60, 5],
            spawn: [['warDroid', 37.23, 50.59], ['warDroid', 37.21, 52.45], ['warDroid', 100.03, 50.54], ['warDroid', 99.99, 52.33],
              ['warDroid', 10.25, 51.5]] },
          { type: 'clear', obj: 'Fight down the west corridor', trigger: [-15, 10, 5],
            spawn: [['darkJediF', -15.75, -15], ['darkJedi', -15.75, -20], ['sithBlade', -15.75, -5]] },
          { type: 'clear', obj: 'Win the battle in the south hall', trigger: [55, -55, 6],
            say: [['Juhani', "Jedi from the fleet, fighting Malak's Dark Jedi! Help them!"]],
            spawn: [['darkJediF', 65.17, -54.46], ['darkJediF', 68.19, -54.59], ['darkJedi', 71.43, -54.5], ['sithAppren', 103.47, -56.64],
              ['warDroid', 92.87, -43.56]],
            then: [['Jolee Bindo', "Malak was watching from up there. He's gone below. The lift is past the west door."]] },
          { type: 'exit', obj: 'Descend to deck two', at: [-15.97, -78], r: 2.5 },
        ],
      },
      {
        // sta_m45ab, deck two: in from deck one (west), along the cross corridor, down the centre to
        // the arena where Malak waited (sta45b_malak) with his apprentices, to the lift (k45b_map_elevato)
        map: 'm45ab', title: 'Star Forge: Deck Two', at: [-15.97, -112], face: [0, -1], allies: ['juhaniAlly', 'jolee'],
        doors: {}, locked: [],
        steps: [
          { type: 'clear', obj: 'Clear the cross corridor', trigger: [-16, -130, 5],
            spawn: [['trooper', 0, -137], ['trooper', 10, -137], ['darkJedi', -10, -137]] },
          { type: 'clear', obj: 'Push down the central shaft', trigger: [68, -150, 5],
            spawn: [['trooper', 68, -160], ['sithBlade', 68, -175]] },
          { type: 'clear', obj: 'Break Malak\'s apprentices in the arena', trigger: [68, -198, 6],
            say: [['Darth Malak', "Revan. You came back to the Star Forge... to the place you built. Fitting."],
              ['Darth Malak', "My apprentices will test you first. If you live, come to me."]],
            spawn: [['sithAppren', 80.02, -206.11], ['darkJedi', 74.88, -206.13], ['trooper', 43.5, -198.28], ['trooper', 26.87, -200.54],
              ['trooper', 10.58, -204.04], ['darkJediF', 28.67, -210.42]] },
          { type: 'exit', obj: 'Take the lift to Malak', at: [-1.5, -192.77], r: 2.5 },
        ],
      },
      {
        // sta_m45ad, the viewing platform: Malak alone (sta_45darthmalak), the final duel
        map: 'm45ad', title: 'Star Forge: Darth Malak', at: [202.16, 257], face: [0, -1], allies: [], music: 'mus_bat_malak.mp3',
        doors: {}, locked: [],
        steps: [
          { type: 'boss', obj: 'Defeat Darth Malak', boss: 'malak', at: [202.18, 247.61], face: [0, 1],
            say: [['Darth Malak', "At last. Master and apprentice, one final time. Only now, the apprentice is the master."],
              ['Darth Malak', "The Jedi took everything you were, Revan. I'll take what's left."]],
            then: [['Darth Malak', "Revan... you were always... the stronger one..."],
              ['Jolee Bindo (comm)', "The Star Forge is coming apart! Get back to the Ebon Hawk, now!"]] },
          { type: 'exit', obj: 'Escape the Star Forge', at: [202.16, 257], r: 2.5 },
        ],
      },
    ],
  },
};

const RUN_KEY = 'kotordmc.campaignRun';
export const BEST_KEY = 'kotordmc.campaignBest.';
const GRADES = ['D', 'C', 'B', 'A', 'S'];

// stage-shaped description of one part (the loader reads models, map, loadout and music from it)
export function campaignStage(id, partIdx) {
  const c = CAMPAIGNS[id];
  if (!c || c.planned) return null;
  const p = c.parts[Math.min(partIdx, c.parts.length - 1)];
  const kinds = new Set(), fighters = new Set();
  for (const s of p.steps) {
    for (const [k] of s.spawn || []) kinds.add(k);
    if (s.boss) fighters.add(s.boss);
    for (const [f] of s.join || []) fighters.add(f);
  }
  return { name: c.name + ': ' + p.title.replace(/^.*?: /, ''), map: p.map, outfit: c.outfit, weapon: c.weapon, powers: c.powers,
    allies: p.allies || [], music: p.music || c.music, at: p.at, waves: [[...kinds].map((k) => [k, 1])], fighters: [...fighters] };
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

export class Campaign {
  constructor(game, id, partIdx) {
    this.game = game;
    this.id = id;
    this.def = CAMPAIGNS[id];
    this.partIdx = Math.min(partIdx, this.def.parts.length - 1);
    this.part = this.def.parts[this.partIdx];
    // run stats (carried across parts of one run)
    const saved = JSON.parse(sessionStorage.getItem(RUN_KEY) || 'null');
    this.run = saved && saved.id === id && saved.part === this.partIdx && this.partIdx > 0 ? saved
      : { id, part: this.partIdx, time: 0, deaths: 0, dmg: 0, styleSum: 0, combatT: 0, kills: 0, hp: null };
    sessionStorage.removeItem(RUN_KEY);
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
  spot(kx, ky) {
    const w = this.game.world, p = w.toGame(kx, ky, 0, new THREE.Vector3());
    let gy = w.groundAt(p.x, p.z);
    for (let r = 0.75; gy === null && r <= 4; r += 0.75) {
      for (let i = 0; i < 8 && gy === null; i++) {
        const a = i * Math.PI / 4;
        gy = w.groundAt(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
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
    this.checkpoint = g.player.pos.clone();
    this._beacon();
    if (g.world?.nav) this.minimap = new Minimap(g);
    $('stageInfo').textContent = `${this.def.name} · part ${this.partIdx + 1}/${this.def.parts.length}${this.def.powers ? '' : ' · no Force powers'}`;
    this.next();
  }

  _field([kx, ky, bearing]) {
    const g = this.game, w = g.world;
    const c = this.spot(kx, ky);
    const ax = -Math.cos(bearing), az = Math.sin(bearing); // door plane axis, KOTOR -> game (x flipped)
    const half = 1.9, h = 3.2;
    const mat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, map: fieldTexture(), transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, h), mat);
    mesh.position.set(c.x, c.y + h / 2, c.z);
    mesh.rotation.y = Math.atan2(-az, ax);
    g.scene.add(mesh);
    const blocker = w.addBlocker?.(c.x - ax * half, c.z - az * half, c.x + ax * half, c.z + az * half);
    return { mesh, blocker, fade: 0 };
  }

  open(key) {
    const f = this.fields[key];
    if (!f || f.opening) return;
    f.opening = true;
    this.game.world.removeBlocker?.(f.blocker);
    this.game.audio.sfx?.('parryBlast', 0.5, 0.6);
  }

  // yellow objective beacon: floor ring + light column (in the world) and a HUD diamond (on screen).
  // Small and faint (user: the old one was too flashy). The floor pieces sit 6 cm up with a polygon
  // offset: flush with the floor they z-fought and flickered
  _beacon() {
    const grp = new THREE.Group();
    const mk = (geo, op) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: op,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.ring = mk(new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2), 0.55);
    this.fill = mk(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), 0.1);
    this.ring.position.y = this.fill.position.y = 0.06;
    const beam = mk(new THREE.CylinderGeometry(0.05, 0.14, 3, 10, 1, true), 0.14);
    beam.position.y = 1.5;
    grp.add(this.ring, this.fill, beam);
    grp.visible = false;
    this.beacon = grp;
    this.game.scene.add(grp);
  }

  _ui() {
    const hud = $('hud');
    const add = (id, html = '', parent = hud) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; parent.appendChild(d); return d; };
    this.el = {
      obj: add('campObj', '<b></b><span></span>'),
      mark: add('campMark', '<i></i><span></span>'),
      use: add('campUse', '<span></span><div><i></i></div>'),
      dlg: add('campDlg', '<b></b><p></p><small>A / Space ▶</small>', document.body),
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
    this.checkpoint = this.game.player.pos.clone();
    if (!this.step) return;
    this.el.obj.querySelector('b').textContent = this.step.obj;
    if (!this.step.trigger) this._begin();
  }

  _begin() {
    const s = this.step, a = this.active, g = this.game;
    a.started = true;
    for (const [id, kx, ky] of s.join || []) this._join(id, kx, ky);
    const go = () => {
      // 'clear' spawns its list; a 'boss' step may bring adds in `spawn` too (all must fall)
      if (s.type === 'clear' || s.type === 'boss') {
        for (const [kind, kx, ky] of s.spawn || []) {
          const p = this.spot(kx, ky), pp = g.player.pos;
          a.enemies.push(g.spawnKindAt(kind, p.x, p.y, p.z, Math.atan2(pp.x - p.x, pp.z - p.z)));
        }
      }
      if (s.type === 'boss') {
        const p = this.spot(s.at[0], s.at[1]);
        const yaw = s.face ? Math.atan2(-s.face[0], s.face[1]) : 0;
        const b = new Fighter(g, g.kotor, p.x, p.y, p.z, yaw, { ...FIGHTERS[s.boss], respawn: false });
        g.enemies.push(b);
        g.scene.add(b.group);
        g.boss = b;
        a.enemies.push(b);
        g.popup(FIGHTERS[s.boss].name);
      }
    };
    if (s.say && !a.said) { a.said = true; this.talk(s.say, go); } else go();
  }

  _done() {
    const s = this.step;
    if (this.active.finished) return;
    this.active.finished = true;
    if (s.type === 'boss') this.game.boss = null;
    const after = () => {
      if (s.type === 'exit' || s.exit) { this._endPart(); return; }
      this.game.popup('OBJECTIVE COMPLETE');
      this.next();
    };
    if (s.then) this.talk(s.then, after); else after();
  }

  _join(id, kx, ky) {
    const g = this.game, cfg = FIGHTERS[id];
    if (!g.kotor?.[cfg.body]) return;
    const p = this.spot(kx, ky);
    const a = new Fighter(g, g.kotor, p.x, p.y, p.z, 0, cfg);
    g.allies.push(a);
    g.scene.add(a.group);
  }

  _leave(id) {
    const g = this.game;
    for (const a of g.allies) if (a.cfg === FIGHTERS[id] || a.cfg.name === FIGHTERS[id]?.name) a.remove();
    g.allies = g.allies.filter((a) => !a.removed);
  }

  // ---------------------------------------------------------------- per frame
  update(dt, input) {
    const g = this.game;
    if (this.modal === 'talk') { if (input.uiPressed('jump') || input.uiPressed('melee')) this._advance(); return; }
    if (this.modal === 'results') { this._resultsInput(input); return; }
    if (this.modal === 'fade') return;

    this.run.time += dt;
    const alive = g.enemies.filter((e) => !e.dead && !e.removed).length;
    if (alive) { this.run.combatT += dt; this.run.styleSum += g.style * dt; }
    for (const f of Object.values(this.fields)) {
      f.mesh.material.map.offset.y -= dt * 0.4;
      if (f.opening) { f.fade += dt * 2; f.mesh.material.opacity = 0.55 * Math.max(0, 1 - f.fade); f.mesh.scale.y = Math.max(0.01, 1 - f.fade); }
    }
    const s = this.step, a = this.active, pp = g.player.pos;
    let goal = null;
    if (s && !g.player.dead) {
      const near = (k, r) => { const p = this.spot(k[0], k[1]); return Math.hypot(p.x - pp.x, p.z - pp.z) < r; };
      if (s.type === 'clear' || s.type === 'boss') {
        if (!a.started) {
          const t = s.trigger || [s.at[0], s.at[1], 6];
          goal = this.spot(t[0], t[1]);
          if (near(t, t[2])) this._begin();
        } else if (a.enemies.length && a.enemies.every((e) => e.dead || e.removed)) this._done();
        const left = a.enemies.filter((e) => !e.dead && !e.removed).length;
        this.el.obj.querySelector('span').textContent = a.started && a.enemies.length ? `${left} left · ${fmtTime(this.run.time)}` : fmtTime(this.run.time);
      } else {
        goal = this.spot(s.at[0], s.at[1]);
        if (!a.started) this._begin();
        const inside = near(s.at, s.r || 2);
        if (s.type === 'interact') {
          a.hold = inside ? a.hold + dt : Math.max(0, a.hold - dt * 2);
          if (a.hold >= 1) this._done();
        } else if (inside) this._done();
        this.el.obj.querySelector('span').textContent = fmtTime(this.run.time);
      }
    }
    // interact prompt
    const showUse = s?.type === 'interact' && a.hold > 0 && !a.finished;
    this.el.use.style.display = showUse ? 'block' : 'none';
    if (showUse) { this.el.use.querySelector('span').textContent = 'SEARCHING ' + (s.label || ''); this.el.use.querySelector('i').style.width = Math.min(100, a.hold * 100) + '%'; }
    this.el.obj.style.display = s && !a.finished ? 'block' : 'none';
    this._marker(goal, dt);
    this.minimap?.update(dt, goal);
  }

  _marker(goal, dt) {
    const g = this.game, m = this.el.mark;
    this.beacon.visible = !!goal;
    if (!goal) { m.style.display = 'none'; return; }
    this.beacon.position.copy(goal);
    const r = (this.step?.r || (this.step?.trigger?.[2] ?? 1.5));
    const k = 1 + 0.08 * Math.sin(g.time * 4);
    const rs = Math.min(r, 1.2) * k;
    this.ring.scale.setScalar(rs); this.fill.scale.setScalar(rs);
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
    g.popup('YOU DIED');
    setTimeout(() => this._respawn(), 2500);
  }

  _respawn() {
    const g = this.game, a = this.active;
    // the current step starts over: its enemies go, bolts vanish
    for (const e of a.enemies) if (!e.removed) e.remove();
    g.enemies = g.enemies.filter((e) => !e.removed);
    if (this.step?.type === 'boss') g.boss = null;
    for (const b of g.bolts) b.kill();
    g.bolts = [];
    g.tokens.clear();
    g.gunTokens.clear();
    g.player.respawn();
    g.player.pos.copy(this.checkpoint);
    g.player.prev?.copy(this.checkpoint);
    g.camTarget.set(this.checkpoint.x, this.checkpoint.y + 1.3, this.checkpoint.z);
    for (const al of g.allies) al.pos.set(this.checkpoint.x + 1, this.checkpoint.y, this.checkpoint.z + 1);
    this.active = { started: false, enemies: [], hold: 0, said: true };
    if (this.step && !this.step.trigger && this.step.type !== 'reach' && this.step.type !== 'interact' && this.step.type !== 'exit') this._begin();
    g.popup('CHECKPOINT');
  }

  onHurt(dmg) { this.run.dmg += dmg; }

  // ---------------------------------------------------------------- dialogue
  talk(lines, then) {
    this.queue = lines.slice();
    this.afterTalk = then;
    this.modal = 'talk';
    this.el.dlg.style.display = 'block';
    this._advance(true);
  }

  _advance(first = false) {
    if (!first && this._typing) { this._typing = false; this.el.dlg.querySelector('p').textContent = this._line; return; }
    const ln = this.queue.shift();
    if (!ln) {
      this.modal = null;
      this.el.dlg.style.display = 'none';
      const f = this.afterTalk; this.afterTalk = null;
      f?.();
      return;
    }
    const [who, text] = ln;
    this.el.dlg.querySelector('b').textContent = who;
    const p = this.el.dlg.querySelector('p');
    this._line = text; this._typing = true;
    let i = 0;
    const tick = () => {
      if (!this._typing || this._line !== text) return;
      i += 2;
      p.textContent = text.slice(0, i);
      if (i < text.length) setTimeout(tick, 16); else this._typing = false;
    };
    tick();
  }

  // ---------------------------------------------------------------- end of a part / the run
  _endPart() {
    const g = this.game;
    this.run.kills += g.kills;
    const nextIdx = this.partIdx + 1;
    if (nextIdx < this.def.parts.length) {
      this.modal = 'fade';
      this.el.fade.textContent = this.def.parts[nextIdx].title;
      this.el.fade.classList.add('on');
      sessionStorage.setItem(RUN_KEY, JSON.stringify({ ...this.run, part: nextIdx, hp: Math.max(g.player.hp, 40) }));
      setTimeout(() => { location.search = `?campaign=${this.id}&part=${nextIdx}`; }, 1600);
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
    const ids = Object.keys(CAMPAIGNS), nid = ids[ids.indexOf(this.id) + 1];
    this.nextId = nid && !CAMPAIGNS[nid].planned ? nid : null;
    const g = this.grades(), r = this.run;
    const key = BEST_KEY + this.id;
    const best = JSON.parse(localStorage.getItem(key) || 'null');
    const better = !best || g.totalIdx > best.idx || (g.totalIdx === best.idx && r.time < best.time);
    if (better) localStorage.setItem(key, JSON.stringify({ rank: g.total, idx: g.totalIdx, time: r.time }));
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
    if (nb) nb.onclick = () => { location.search = '?campaign=' + this.nextId; };
    this.el.res.style.display = 'flex';
    this.el.obj.style.display = 'none';
    this.el.mark.style.display = 'none';
    this.beacon.visible = false;
    this.minimap?.hide();
    this.modal = 'results';
  }

  _resultsInput(input) {
    if (input.uiPressed('jump')) location.search = this.nextId ? '?campaign=' + this.nextId : '';
    else if (this.nextId && input.uiPressed('devil')) location.search = '';
    else if (input.uiPressed('gun')) location.search = '?campaign=' + this.id;
  }
}
