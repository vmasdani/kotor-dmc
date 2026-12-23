// Which clip each game action plays, plus combat tuning.
// The game runs on DMC5 clips only: DEFAULT_BINDINGS below is the old DMC4 table, kept as the
// list of action names; DMC5_BINDINGS overrides every entry (main.js always merges it).
// Clip names are not stored in the game files: these bindings are educated guesses from
// clip length and root motion. Fix them in the in-game clip browser (Tab / Back button);
// your changes are saved in the browser and can be exported as JSON to paste here.
//
// Banks: pl000_01 = locomotion/common, pl000_04 = Red Queen (sword) moveset,
//        pl000_06 = Blue Rose (gun), pl000_02 / pl000_03_* = partial/overlay clips.

// the last cut of an air combo (user, first for Ataru, then for Nero's, Vergil's and Echani's too): it drives the enemy down
// to the floor, knocks it back ~2 m and keeps air moves off it while it is down (player.js slamOff)
const AIR_SLAM = { juggle: -22, slam: { push: 8, down: 1.2 } };
export const DEFAULT_BINDINGS = {
  idle:       { bank: 'pl000_01', clip: 0, loop: true },
  battleIdle: { bank: 'pl000_04', clip: 0, loop: true },
  walk:       { bank: 'pl000_01', clip: 1, loop: true },
  run:        { bank: 'pl000_01', clip: 3, loop: true },
  strafeF:    { bank: 'pl000_04', clip: 67, loop: true },
  strafeB:    { bank: 'pl000_04', clip: 70, loop: true },
  strafeL:    { bank: 'pl000_04', clip: 73, loop: true },
  strafeR:    { bank: 'pl000_04', clip: 76, loop: true },
  jump:       { bank: 'pl000_01', clip: 4 },
  jumpFwd:    { bank: 'pl000_01', clip: 5 },
  rollL:      { bank: 'pl000_01', clip: 7 },
  rollR:      { bank: 'pl000_01', clip: 8 },
  backHop:    { bank: 'pl000_01', clip: 9 },
  // confirmed by playtest: #1 = blade deflected, #3/#4 = Combo A hits 1/2, #43 = EX Streak,
  // #44 = EX High Roller-type exceed move. #5/#6/#10/#38 inferred from sword-tip motion.
  combo1:     { bank: 'pl000_04', clip: 3 },
  combo2:     { bank: 'pl000_04', clip: 4 },
  combo3:     { bank: 'pl000_04', clip: 5 },
  combo4:     { bank: 'pl000_04', clip: 6 },
  streak:     { bank: 'pl000_04', clip: 23 },  // #10 is the dropkick taunt (playtest)
  streakStart: { bank: 'pl000_04', clip: 21 },
  highRollerUp: { bank: 'pl000_04', clip: 47 },
  taunt:      { bank: 'pl000_04', clip: 10 },
  exStreak:   { bank: 'pl000_04', clip: 43 },
  // playtest: #38 (+#47 jump) is the EX High Roller, #44 is EX Split ("helm breaker")
  highRoller: { bank: 'pl000_04', clip: 26 },
  exHighRoller: { bank: 'pl000_04', clip: 38 },
  exSplit:    { bank: 'pl000_04', clip: 44 },
  deflected:  { bank: 'pl000_04', clip: 1 },
  air1:       { bank: 'pl000_04', clip: 15 },
  air2:       { bank: 'pl000_04', clip: 16 },
  air3:       { bank: 'pl000_04', clip: 17 },
  // playtest: #18 is the Split dive (was bound to Buster), #86 a jump
  split:      { bank: 'pl000_04', clip: 18 },
  // Blue Rose bank: #0-5 grounded (hips ~110-116 cm), #6-39 aerial (122 cm). #3 = grounded
  // shot straight ahead, #37 = aerial shot (tools/arm_profile.ps1)
  shoot:      { bank: 'pl000_06', clip: 3 },
  shootAir:   { bank: 'pl000_06', clip: 37 },
  chargeShot: { bank: 'pl000_06', clip: 2 },
  snatch:     { bank: 'pl000_04', clip: 64 },
  // Nero's real Buster motions live in the enemy archives (em000 = Scarecrow: grab and slam)
  buster:     { bank: 'pl000_em000_00', clip: 0 },
  hurt:       { bank: 'pl000_01', clip: 15 },
  knockdown:  { bank: 'pl000_01', clip: 104 },
};

// DMC5 Nero (tools/dmc5_pak.py + dmc5_mot.py + dmc5_retarget.py -> assets/nero_dmc5.json).
// Clips carry their real names; indices listed by name below. Used when that file is present.
export const DMC5_BINDINGS = {
  idle:       { bank: 'dmc5_basic', clip: 0, loop: true },      // Idle_Normal
  battleIdle: { bank: 'dmc5_rq', clip: 0, loop: true },         // Idle_Battle
  walk:       { bank: 'dmc5_move', clip: 0, loop: true },       // Walk_loop
  run:        { bank: 'dmc5_move', clip: 10, loop: true },      // Run_loop
  // in combat (player.inCombat): Red Queen drawn
  walkBattle: { bank: 'dmc5_rq', clip: 22, loop: true },        // RQ_from-ComboA-1_Walk_loop
  runBattle:  { bank: 'dmc5_rq', clip: 24, loop: true },        // RQ_from-ComboA-1_Run_loop
  strafeF:    { bank: 'dmc5_move', clip: 35, loop: true },      // strafe_0_F_loop
  strafeB:    { bank: 'dmc5_move', clip: 39, loop: true },      // strafe_180_B_loop
  strafeL:    { bank: 'dmc5_move', clip: 60, loop: true },      // strafe_90_F_loop (+X = left)
  strafeR:    { bank: 'dmc5_move', clip: 41, loop: true },      // strafe_270_F_loop
  jump:       { bank: 'dmc5_basic', clip: 14 },                 // Jump_Vertical (Jump_Front lifts the hips 3 m)
  jumpFwd:    { bank: 'dmc5_basic', clip: 14 },
  jumpBack:   { bank: 'dmc5_basic', clip: 25 },                 // Jump_Back (lock-on + back + jump)
  jump2:      { bank: 'dmc5_basic', clip: 19 },                 // Jump_Vertical_2ndjump: the double jump (player.js airJump)
  rollL:      { bank: 'dmc5_basic', clip: 42 },                 // Evade_Left
  rollR:      { bank: 'dmc5_basic', clip: 43 },                 // Evade_Right
  combo1:     { bank: 'dmc5_rq', clip: 1 },                     // RQ_ComboA_1..4
  combo2:     { bank: 'dmc5_rq', clip: 2 },
  combo3:     { bank: 'dmc5_rq', clip: 3 },
  combo4:     { bank: 'dmc5_rq', clip: 4 },
  // pause combos: Y (pause) Y Y Y Y Y = Combo C, Y Y (pause) Y Y Y Y = Combo D,
  // Y Y Y (pause) Y = Combo B's heavy chop
  comboD1:    { bank: 'dmc5_rq', clip: 13 },                    // RQ_ComboD_1..4
  comboD2:    { bank: 'dmc5_rq', clip: 14 },
  comboD3:    { bank: 'dmc5_rq', clip: 15 },
  comboD4:    { bank: 'dmc5_rq', clip: 16 },
  comboC1:    { bank: 'dmc5_rq', clip: 8 },                     // RQ_ComboC_1
  comboC2:    { bank: 'dmc5_rq', clip: 9 },                     // RQ_ComboC_2
  comboC3:    { bank: 'dmc5_rq', clip: 12 },                    // RQ_ComboC_3 (3 slashes)
  comboCRL:   { bank: 'dmc5_rq', clip: 6 },                     // RQ_ComboC_R-to-L
  comboCFinish: { bank: 'dmc5_rq', clip: 10 },                  // RQ_ComboC_4_Finish
  comboB:     { bank: 'dmc5_rq', clip: 5 },                     // RQ_ComboB
  overture:   { bank: 'dmc5_gt_4', clip: 0 },                   // GT_Shoot (Overture punch, frame 12-14)
  overtureAir: { bank: 'dmc5_gt_4', clip: 2 },                  // GT_4_Shoot_Air
  claw:       { bank: 'dmc5_gt_4', clip: 12 },                  // GT_Iron_Claw (Overture's Break Age: lunge, hand out at frame 14-22)
  clawKick:   { bank: 'dmc5_gt_4', clip: 13 },                  // GT_Iron_Claw_Kick (foot at 36 of 135)
  clawKickOff: { bank: 'dmc5_gt_4', clip: 14 },                 // GT_Iron_Claw_Kick_Boss (kicks himself off, foot at 28 of 74)
  clawAir:    { bank: 'dmc5_gt_4', clip: 15 },                  // GT_4_Air-Iron_Claw_Fly
  clawKickAir: { bank: 'dmc5_gt_4', clip: 16 },                 // GT_4_Air-Iron_Claw_Kick_Fly (foot at 28 of 75)
  // Nero's other gadgets (DMC5's Devil Breakers, user): Punch Line (pl0000_gt_rocket_p) and Gerbera (pl0000_gt_shockw)
  // (user: Punch Line's own uppercut, the arm thrown up overhead; the legs planted, player.js plantLegs)
  punchLine:  { bank: 'dmc5_gt_rocket_p', clip: 2 },            // GT_Rocket_P_Fire (the arm flies at frame 14 of 130)
  punchLineAir: { bank: 'dmc5_gt_rocket_p', clip: 26 },         // GT_Rocket_P_Air-Fire_Fly (frame 14 of 70)
  punchMax:   { bank: 'dmc5_gt_rocket_p', clip: 27 },           // GT_Rocket_P_MaxP_Start (Break Age)
  punchMaxAir: { bank: 'dmc5_gt_rocket_p', clip: 29 },          // GT_Rocket_P_Air-MaxP_Start
  gerbera:    { bank: 'dmc5_gt_shockw', clip: 13 },             // GT_ShockW_Shoot_Spot (shot at frame 4 of 130)
  gerberaAir: { bank: 'dmc5_gt_shockw', clip: 14 },             // GT_ShockW_Air-Shoot_Spot
  // the dodges: each clip is named for where the shot goes, Nero flies the other way
  gerberaF:   { bank: 'dmc5_gt_shockw', clip: 3 },              // GT_ShockW_Shoot_Back: forward
  gerberaB:   { bank: 'dmc5_gt_shockw', clip: 0 },              // GT_ShockW_Shoot_Front_jump: back
  gerberaL:   { bank: 'dmc5_gt_shockw', clip: 7 },              // GT_ShockW_Shoot_Right: left (+X = left)
  gerberaR:   { bank: 'dmc5_gt_shockw', clip: 5 },              // GT_ShockW_Shoot_Left: right
  gerberaBeam: { bank: 'dmc5_gt_shockw', clip: 15 },            // GT_ShockW_LaserBeam (Break Age, 225 frames)
  gerberaBeamAir: { bank: 'dmc5_gt_shockw', clip: 16 },         // GT_ShockW_Air-LaserBeam
  gerberaPetalDown: { bank: 'dmc5_gt_shockw', clip: 17 },       // GT_ShockW_Air-LaserBeam_Down (the target below him)
  streakStart: { bank: 'dmc5_rq_skill', clip: 16 },             // RQ_Skill_Stleak_Start
  streak:     { bank: 'dmc5_rq_skill', clip: 18 },              // RQ_Skill_Stleak_Finish
  exStreak:   { bank: 'dmc5_rq_skill', clip: 24 },              // Streak-EX_Roll_Finish
  exStreakRush: { bank: 'dmc5_rq_skill', clip: 21 },            // Streak-EX_Rush
  exStreakRoll: { bank: 'dmc5_rq_skill', clip: 23, loop: true }, // Streak-EX_Roll_loop
  highRoller: { bank: 'dmc5_rq_skill', clip: 6 },               // RQ_Skill_HR
  highRollerUp: { bank: 'dmc5_rq_skill', clip: 7 },             // RQ_Skill_HR_Jump
  exHighRoller: { bank: 'dmc5_rq_skill', clip: 9 },             // RQ_Skill_HR-EX
  exHRStart:  { bank: 'dmc5_rq_skill', clip: 8 },               // HR-EX_Start (the first strike)
  exHRSpin:   { bank: 'dmc5_rq_skill', clip: 13 },              // HR-EX_Air_Roll_Start
  exHRSpinFin: { bank: 'dmc5_rq_skill', clip: 15 },             // HR-EX_Air_Finish_Fly
  split:      { bank: 'dmc5_rq_skill', clip: 0 },               // RQ_Skill_Split_Air_Fly
  splitLand:  { bank: 'dmc5_rq_skill', clip: 2 },               // RQ_Skill_Split_Landing
  exSplit:    { bank: 'dmc5_rq_skill', clip: 3 },               // Split-EX_L1_Air_Fly
  exSplitLand: { bank: 'dmc5_rq_skill', clip: 5 },              // Split-EX_L1_Landing
  shuffle:    { bank: 'dmc5_rq_skill', clip: 34 },              // RQ_Skill_Shuffle (lock, back-forward Y)
  exShuffle1: { bank: 'dmc5_rq_skill', clip: 35 },              // Shuffle-EX_L1 .. L3 (per Exceed level)
  exShuffle2: { bank: 'dmc5_rq_skill', clip: 36 },
  exShuffle3: { bank: 'dmc5_rq_skill', clip: 37 },
  calStart:   { bank: 'dmc5_rq_skill', clip: 26 },              // RQ_Skill_Caliber_Start_Move_Fly_loop (air, lock, back-forward Y)
  calCut:     { bank: 'dmc5_rq_skill', clip: 27 },              // RQ_Skill_Caliber_Cut_Fly
  calStart1:  { bank: 'dmc5_rq_skill', clip: 28 },              // Caliber_L1 .. L3 (EX Calibur per Exceed level)
  calCut1:    { bank: 'dmc5_rq_skill', clip: 29 },
  calStart2:  { bank: 'dmc5_rq_skill', clip: 30 },
  calCut2:    { bank: 'dmc5_rq_skill', clip: 31 },
  calStart3:  { bank: 'dmc5_rq_skill', clip: 32 },
  calCut3:    { bank: 'dmc5_rq_skill', clip: 33 },
  deflected:  { bank: 'dmc5_rq', clip: 38 },                    // RQ_Repelled
  air1:       { bank: 'dmc5_rq', clip: 17 },                    // RQ_AT-Jump_1..3_Fly
  air2:       { bank: 'dmc5_rq', clip: 18 },
  air3:       { bank: 'dmc5_rq', clip: 19 },
  roulette:   { bank: 'dmc5_rq', clip: 20 },                    // RQ_Air-ComboB_2_Fly (Roulette Spin)
  shoot:      { bank: 'dmc5_br', clip: 13 },                    // BR_LockOn_F_Front_loop
  lockAim:    { bank: 'dmc5_br', clip: 13 },                    // arm pose held while locked on
  shootAir:   { bank: 'dmc5_br', clip: 27 },                    // BR_Air_Shoot_Front_Fly
  // two-hand charge shot (hands 20-28 cm apart until the kick at frame 16); #23 BR_C-shot is a
  // static one-hand pose
  chargeShot: { bank: 'dmc5_br', clip: 20 },                    // BR_C-shot_Front
  chargeShotAir: { bank: 'dmc5_br', clip: 27 },                 // BR_Air_Shoot_Front_Fly, as the plain air shot (user: #28 BR_Air-C-shot's legs hung oddly)
  payline:    { bank: 'dmc5_rq_skill', clip: 42 },              // RQ_Skill_Air-Dive_Slash_Start (Payline)
  paylineLand: { bank: 'dmc5_rq_skill', clip: 44 },             // RQ_Skill_Air-Dive_Slash_Finish
  buster:     { bank: 'dmc5_buster', clip: 4 },                 // Buster_Strike_Common
  busterAir:  { bank: 'dmc5_buster', clip: 5 },                 // Buster_Strike_Common_Air_Fly
  busterMiss: { bank: 'dmc5_buster', clip: 0 },                 // Buster_Catch: nobody in reach
  busterAirMiss: { bank: 'dmc5_buster', clip: 2 },              // Buster_Air_Catch
  hurt:       { bank: 'dmc5_damage', clip: 0 },                 // Damage_Common
  knockdown:  { bank: 'dmc5_damage', clip: 14 },                // Damage_Away_Fly
  backHop:    { bank: 'dmc5_basic', clip: 47 },                 // Evade_Just_Back
  taunt:      { bank: 'dmc5_special', clip: 4 },                // Provoke_1
  snatch:     { bank: 'dmc5_devilarms', clip: 0 },              // Snatch_L-Body (whole body; reach at frame 12)
  // Tomboy (pl0000_gt_reinf, the limiter-release Devil Breaker): Nero's Djem So form moveset
  tbStart:    { bank: 'dmc5_gt_reinf', clip: 32 },              // GT_Reinf_Start (activation)
  tbStartAir: { bank: 'dmc5_gt_reinf', clip: 33 },              // GT_Reinf_Air-Start (activation mid-air)
  tbCombo1:   { bank: 'dmc5_gt_reinf', clip: 0 },               // GT_Reinf_Combo_R
  tbCombo2:   { bank: 'dmc5_gt_reinf', clip: 2 },               // GT_Reinf_Combo_L
  tbCombo3:   { bank: 'dmc5_gt_reinf', clip: 4 },               // GT_Reinf_Combo_3
  tbCombo4:   { bank: 'dmc5_gt_reinf', clip: 5 },               // GT_Reinf_Combo_Finish
  tbAir:      { bank: 'dmc5_gt_reinf', clip: 6 },               // GT_Reinf_Combo_Fly
  tbStreakStart: { bank: 'dmc5_gt_reinf', clip: 13 },           // GT_Reinf_Streak_Start
  tbStreakLoop: { bank: 'dmc5_gt_reinf', clip: 14 },           // GT_Reinf_Streak_Loop (6 f)
  tbStreak:   { bank: 'dmc5_gt_reinf', clip: 15 },              // GT_Reinf_Streak_Finish
  tbStreak2Start: { bank: 'dmc5_gt_reinf', clip: 16 },          // GT_Reinf_Streak2_Start (the chain's other side)
  tbStreak2:  { bank: 'dmc5_gt_reinf', clip: 18 },              // GT_Reinf_Streak2_Finish
  tbWazaStart: { bank: 'dmc5_gt_reinf', clip: 12 },             // GT_Reinf_Waza_Start (30 f)
  tbWazaLoop: { bank: 'dmc5_gt_reinf', clip: 10 },              // GT_Reinf_Waza_loop (36 f, the spin: ~3 turns a loop)
  tbSplit:    { bank: 'dmc5_gt_reinf', clip: 7 },               // GT_Reinf_Split_Start_Fly
  tbSplitLand: { bank: 'dmc5_gt_reinf', clip: 9 },              // GT_Reinf_Split_Landing
};

// Djem So form (Nero, double-tap D-pad left) = the Tomboy moveset: these override the Nero
// action defs while that form is on (player.js startAction). Hit windows from blade-tip speed
// peaks of the retargeted clips (frames of the clip length at 60 fps).
// TB: every connecting Tomboy hit gets the exaggerated treatment (main.js onHit tomboyFx: orange
// flare burst, longer hit pause, bigger shake, heavy hit sound)
const TB = { tomboyFx: true, heavyFx: true };
// damage (user: too strong once the combo had twelve swings and the Streak chained): about half of
// what it was per move; the form's x2.4 still applies on top
// (user: DMC5's table, above ACTIONS) the twelve-swing combo = Red Queen Combo EX (1020), the air spin = Red Queen
// Air EX (185); after the form's x2.4 and the Tomboy x1.2 (player.js startAction)
// Djem So takes nothing from Soresu (user): the player.js melee input sends it only to these moves,
// and pauseNext is cleared so no pause combo (Combo B / C / D) branches off the Tomboy combo.
// Tomboy combo (user: 10-12 swings, slow first, then fast; the current clips): Y Y Y ... the R
// and L swings alternate for ten, each quicker than the last (TB_SPEED: playback rate per swing),
// then the third strike and the two-hit finisher. stopAt: the clips' step forward (3.7-5 m each)
// stops short of the target instead of walking through it over twelve swings
const TB_SPEED = [0.8, 0.88, 0.97, 1.07, 1.17, 1.28, 1.4, 1.52, 1.65, 1.8, 1.6, 1.25];
const TB_R = { anim: 'tbCombo1', hits: [[0.09, 0.16]], cancel: 0.26, end: 0.5 };  // 150 f, peak 18
const TB_L = { anim: 'tbCombo2', hits: [[0.13, 0.21]], cancel: 0.3, end: 0.55 };  // 120 f, peak 21
// stagger (user: the ground combo stopped enemies far less than the air spin, "high risk"): every swing is a heavy
// hit, so armoured enemies are cut out of their attacks and troopers stay stunned until the next swing
const TB_SWING = { ...TB, kind: 'melee', name: 'Tomboy', dmg: 7.6, range: 2.9, arc: 0.2, push: 1.2, magnet: 4, stopAt: 1.5, pauseNext: null, stagger: true };
const TB_SWINGS = {};
for (let i = 1; i <= 10; i++) {
  TB_SWINGS[i === 1 ? 'combo1' : 'tbSwing' + i] = { ...TB_SWING, ...(i % 2 ? TB_R : TB_L), speed: TB_SPEED[i - 1], next: i < 10 ? 'tbSwing' + (i + 1) : 'combo3' };
}
// Tomboy Streak (lock-on button + Y on the ground; user: like DMC5's). One enemy only: Nero dashes
// through it (def.tbDash, player.js: to 1.6 m past it) and the cut (tbSingle: that enemy alone)
// launches it straight up, Nero rising with it (syncLaunch; selfLaunchAt: he goes up even with nothing
// hit). Lock-on button + Y again (user: only on a press) zigzags back through the same enemy in the air
// (tbZig / tbZig2 and their cuts, each pass angled the other way, at its height), each pass keeping
// it up (juggle), at most TB_ZIG_MAX passes in all; Y alone breaks off into the air spin at once
// (player.js _tbQ). No press: the cut ends at 0.4 and Nero is free in the air.
// (user) the enemy goes straight up and stays where it stood, only Nero moves: push 0, and
// passThrough turns off keepInFront, which had been carrying the target ahead of him all along the dash
export const TB_ZIG_MAX = 6;
// (user: no pause before the lift, the slash kept; the chain not spammed straight after a cut) selfLaunchAt as the cut
// starts; the next press acts at cancel 0.34, not just after the hit
const TB_CUT = { ...TB, kind: 'melee', name: 'Tomboy Streak', dmg: 7, range: 3.5, arc: -1, tbSingle: true, passThrough: true, push: 0, launch: 10, syncLaunch: true, selfLaunchAt: 0.02, tbBreakable: true,
  tbCutPhase: true, juggle: undefined, rootScale: 0, hits: [[0.02, 0.2]], cancel: 0.34, end: 0.45, next: null, noExceed: true }; // 82 f
const TB_DASH = { ...TB, kind: 'melee', name: 'Tomboy Streak', hits: [], tbDash: true, passThrough: true, tbBreakable: true, speed: 0.6, rootScale: 0, magnet: 0, stopAt: null,
  trail: false, ex: null, launchSelf: 0, launchFwd: 0, landEnds: false, noExceed: true, cancel: 1, end: 1 }; // 12 f
const TB_ZIG = { ...TB_DASH, air: true, hover: 0, speed: 1 };
const TB_ZIG_CUT = { ...TB_CUT, air: true, hover: 1.5, dmg: 5, launch: 0, syncLaunch: false, selfLaunchAt: null, juggle: 6.5, vReach: 2.6 }; // juggle: each pass lifts it a little
export const TOMBOY_ACTIONS = {
  tomboyStart: { anim: 'tbStart', kind: 'melee', name: 'Tomboy', hits: [], noExceed: true, cancel: 0.5, end: 0.6 }, // 134 f
  tomboyStartAir: { anim: 'tbStartAir', kind: 'melee', air: true, hover: 3, name: 'Tomboy', hits: [], noExceed: true, cancel: 0.45, end: 0.6 }, // 100 f (player.js tomboySwitch)
  ...TB_SWINGS,
  combo3: { ...TB_SWING, anim: 'tbCombo3', dmg: 11.4, push: 3, hits: [[0.17, 0.25]], speed: TB_SPEED[10], cancel: 0.33, end: 0.55, next: 'combo4' }, // 150 f, peak 31
  combo4: { ...TB_SWING, anim: 'tbCombo4', name: 'Tomboy Finisher', dmg: 17.1, push: 9, hits: [[0.1, 0.15], [0.27, 0.32]], speed: TB_SPEED[11], cancel: 0.45, end: 0.55, next: null }, // 190 f, 23 / 57
  // air: Y = the spin (GT_Reinf_Combo_Fly turns ~1.5 times), Y again = Tomboy Split (user)
  air1: { ...TB, anim: 'tbAir', name: 'Tomboy Spin', dmg: 12.2, hits: [[0.12, 0.2]], cancel: 0.35, end: 0.6, next: 'split' },   // 86 f, peak 14
  // (user: "launch up directly ... using the later half of the anim") the dash clip from its middle at full speed, so
  // there is no wait between the dash and the cut. then: Soresu's Streak lies under it (player.js startAction)
  streak: { ...TB_DASH, anim: 'tbStreakStart', from: 0.5, speed: 1, then: 'tbCut' },
  tbCut: { ...TB_CUT, anim: 'tbStreak', tbAlt: 'tbZig2' },
  tbZig: { ...TB_ZIG, anim: 'tbStreakStart', then: 'tbZigCut' },
  tbZig2: { ...TB_ZIG, anim: 'tbStreak2Start', then: 'tbZigCut2' },
  tbZigCut: { ...TB_ZIG_CUT, anim: 'tbStreak', tbAlt: 'tbZig2' },
  tbZigCut2: { ...TB_ZIG_CUT, anim: 'tbStreak2', tbAlt: 'tbZig' },
  split: { ...TB, anim: 'tbSplit', name: 'Tomboy Split', dmg: 12, speed: 1.3, dropAt: 0.83 },                 // 35 f, blade down from 29
  splitLand: { anim: 'tbSplitLand', name: 'Tomboy Split', end: 0.4 },                                      // 144 f
  // spinning split (air, lock-on + Y, user): the Waza spin opens (it cuts as it turns), then a dive
  // spinning on the Waza loop down to Tomboy Split's landing and its shockwave (player.js land).
  // (user) straight down, no drift forward; then: the spin fast (speed), the descent slow (fallSpeed: a
  // steady 4 m/s sink, player.js physics)
  // (user: six turns showed, three hits landed) every turn hits: the loop turns three times, one hit
  // window per turn (dmg each, push 1 so the turns don't knock it out of reach), the landing hits for landDmg
  // (user: the spin did too much, the strike on the ground is the main deal) the turns 4 / 3 -> 0.7 / 0.5, landDmg kept. A
  // whole one from a jump comes to about DMC5's Bloody Queen Air (170 x 48/140 = 58), four fifths of it the landing
  tbWaza: { ...TB, anim: 'tbWazaStart', kind: 'melee', air: true, name: 'Tomboy Spinning Split', dmg: 0.7, speed: 1.2, hits: [[0.25, 1]], range: 3, arc: -1,
    push: 1, juggle: 3, hover: 2.5, magnet: 0, cancel: 1, end: 1, then: 'tbWazaSpin', noExceed: true }, // 30 f
  tbWazaSpin: { ...TB, anim: 'tbWazaLoop', loopClip: true, kind: 'melee', air: true, name: 'Tomboy Spinning Split', dmg: 0.5, landDmg: 11, speed: 1.5, hits: [[0, 0.28], [0.33, 0.61], [0.66, 0.94]], range: 4,
    arc: -1, landVReach: 8, push: 1, launch: 6, dive: true, homing: false, diveVel: [0, -4], fallSpeed: 4, tbBounce: true, land: 'splitLand', cancel: 1, end: 1, next: null, noExceed: true, magnet: 0 },
};

// Action timing for the DMC5 clips (slash frames measured from L_WeaponHand speed peaks),
// merged over ACTIONS when DMC5 bindings are in use.
// Force Charge (DMC5 Exceed) on the skill moves (user): DMC5's own damage per level, scaled as the rest
// (x 48/140, bkbrent.com: EX Streak 72/180/216, EX Shuffle 72/108/150, EX High Roller 54/82/113, Double Down
// 78/117/162, EX Payline 65/127/180). exDmg is the charged move's damage per hit at that level, given on the
// level's piece (exByLv) or as [Lv1, Lv2, Lv3] on the move; player.js uses it in place of the stock multiplier
// (TUNING.exceedDmgMul, left for a charged combo slash: DMC5 publishes no number for those). A move made of
// pieces adds up to DMC5's total: EX Streak's rush (no hits) + its finisher, EX High Roller's start + its strike
// (the held follow-up, exHRSpinFin, is extra, as the plain High Roller's jump is)
const CAL_CUT = { anim: 'calCut', kind: 'melee', air: true, name: 'Calibur', dmg: 20.5, hits: [[0.03, 0.18]], range: 3.4, arc: 0.1, push: 9, juggle: 2,
  hover: 2, cancel: 0.4, end: 0.55, next: null, noExceed: true, magnet: 5 };
export const DMC5_ACTIONS = {
  combo1: { hits: [[0.12, 0.2]], cancel: 0.28, pauseAt: 0.36, end: 0.62 },  // slash frames 14-18 of 100
  // pauseAt: a melee press from here on (after a pause) branches to pauseNext; end is late
  // enough to leave room for the pause
  combo2: { hits: [[0.08, 0.14]], cancel: 0.22, pauseAt: 0.34, end: 0.62 },  // 10-14 of 111
  combo3: { hits: [[0.1, 0.17]], cancel: 0.25, pauseAt: 0.38, end: 0.66 },   // 12-16 of 101
  combo4: { hits: [[0.14, 0.19]], cancel: 0.35, end: 0.5 },    // 20-22 of 131
  streakSlash: { hits: [[0.04, 0.1]], cancel: 1, end: 0.4 },   // 6-10 of 120; uncancellable
  // Force Charge (user): every level is the same DMC5 EX Streak, the rush and the one finishing slash (no
  // spinning clip in between). The rush clip is 5 frames long, so
  // it is slowed down. A higher level goes further (11, 15, 22 m), and that one slash strikes 4 (Lv 2) or 6 times
  // (Lv 3), holding the enemy in it until the last hit throws them
  streak: { ex: { hits: [[0.02, 0.08]], cancel: 0.3, end: 0.45 },
    exByLv: {
      1: { anim: 'exStreakRush', name: 'EX Streak', hits: [], speed: 0.4, rootScale: 11.3, stopAt: 1.6, cancel: 1, end: 1, then: 'exStreakFin' },
      2: { anim: 'exStreakRush', name: 'EX Streak', hits: [], speed: 0.33, rootScale: 15.3, stopAt: 1.6, cancel: 1, end: 1, then: 'exStreakFin2' },
      3: { anim: 'exStreakRush', name: 'EX Streak', hits: [], speed: 0.25, rootScale: 23.2, stopAt: 1.6, cancel: 1, end: 1, then: 'exStreakFin3' },
    } },
  exStreakFin: { anim: 'exStreak', kind: 'melee', name: 'EX Streak', dmg: 24.7, push: 10, hits: [[0.02, 0.08]], range: 3.4, arc: 0,
    rootScale: 0.3, stopAt: 1.6, cancel: 0.3, end: 0.45, noExceed: true, heavyFx: true },
  exStreakFin2: { anim: 'exStreak', kind: 'melee', name: 'EX Streak', dmg: 12.3, push: 0.3, hits: [[0.02, 0.05], [0.06, 0.09], [0.1, 0.13], [0.14, 0.18]], range: 3.4, arc: 0,
    lastMul: 2, lastPush: 10, lastHeavy: true, rootScale: 0.3, stopAt: 1.6, cancel: 0.3, end: 0.45, noExceed: true },
  exStreakFin3: { anim: 'exStreak', kind: 'melee', name: 'EX Streak', dmg: 9.9, push: 0.3, hits: [[0.02, 0.05], [0.06, 0.09], [0.1, 0.13], [0.14, 0.17], [0.18, 0.21], [0.22, 0.26]], range: 3.4, arc: 0,
    lastMul: 2.5, lastPush: 10, lastHeavy: true, rootScale: 0.3, stopAt: 1.6, cancel: 0.3, end: 0.45, noExceed: true },
  // Calibur (user: Shuffle's input in the air; DMC5's "aerial Streak", bkbrent.com 60, EX 72 / 108 / 150): lock-on,
  // back then forward + Y in the air. The flight (no hits), then one cut that knocks the enemy away (hand speed
  // peaks at frames 3-11 of 66). Air clips take no root motion, so the flight is a lunge (player.js updateLunge):
  // level, ending 2.2 m short of the target, or after ~9 m with nobody there. Charged: the EX clips of that level
  calibur: { anim: 'calStart', kind: 'melee', air: true, skill: true, name: 'Calibur', hits: [], lunge: 16, lungeStop: 2.2, lungeEnd: true,
    fallSpeed: 0.5, speed: 0.7, cancel: 1, end: 1, then: 'caliburCut', next: null, magnet: 14,
    exByLv: {
      1: { anim: 'calStart1', name: 'EX Calibur', then: 'caliburEx1' },
      2: { anim: 'calStart2', name: 'EX Calibur', then: 'caliburEx2' },
      3: { anim: 'calStart3', name: 'EX Calibur', then: 'caliburEx3' },
    } },
  caliburCut: CAL_CUT,
  caliburEx1: { ...CAL_CUT, anim: 'calCut1', name: 'EX Calibur', dmg: 24.7, heavyFx: true },
  caliburEx2: { ...CAL_CUT, anim: 'calCut2', name: 'EX Calibur', dmg: 37, push: 11, heavyFx: true },
  caliburEx3: { ...CAL_CUT, anim: 'calCut3', name: 'EX Calibur', dmg: 51.4, push: 13, heavyFx: true },
  highRoller: { hits: [[0.09, 0.14]], followAt: 0.15, cancel: 0.25, end: 0.45,  // 18-20 of 166
    ex: { hits: [[0.06, 0.12]], followAt: 0.2, cancel: 0.4, end: 0.6 },        // 10-12 of 120
    // Force Charge (user): DMC5's ground EX High Roller, two strikes, Nero stays on the ground:
    // HR-EX_Start (strike 1, a small pop) then HR-EX (strike 2, the launch). Melee held through
    // strike 2: Lv 1 = the plain jump after the enemy, Lv 2-3 = the EX rise
    exByLv: {
      1: { anim: 'exHRStart', name: 'EX High Roller', dmg: 10, exDmg: 7.5, launch: 4, hits: [[0.15, 0.8]], follow: null, cancel: 1, end: 1, then: 'exHRStrike' },
      2: { anim: 'exHRStart', name: 'EX High Roller', dmg: 10, exDmg: 14.1, launch: 4, hits: [[0.15, 0.8]], follow: null, cancel: 1, end: 1, then: 'exHRStrike2' },
      3: { anim: 'exHRStart', name: 'EX High Roller', dmg: 10, exDmg: 24.7, launch: 4, hits: [[0.15, 0.8]], follow: null, cancel: 1, end: 1, then: 'exHRStrike2' },
    } },
  exHRStrike: { anim: 'exHighRoller', kind: 'melee', name: 'EX High Roller', dmg: 11, hits: [[0.02, 0.17]], range: 3, arc: 0.2, push: 0.5, launch: 10.5,
    follow: 'highRollerUp', followAt: 0.2, cancel: 0.4, end: 0.6, noExceed: true, magnet: 4, heavyFx: true },
  exHRStrike2: { anim: 'exHighRoller', kind: 'melee', name: 'EX High Roller', dmg: 14, hits: [[0.02, 0.17]], range: 3, arc: 0.2, push: 0.5, launch: 10.5,
    follow: 'exHRSpin', followAt: 0.2, cancel: 0.4, end: 0.6, noExceed: true, magnet: 4, heavyFx: true },
  // EX High Roller Lv 2-3, melee held: Nero rises after the enemy in DMC5's own EX rise, the air roll into
  // its finishing cut. One hit, one more than the plain High Roller's jump (user: three spins and a cut
  // were too much)
  exHRSpin: { anim: 'exHRSpin', kind: 'melee', air: true, name: 'EX High Roller', dmg: 0, launchSelf: 8.5,
    hits: [], cancel: 1, end: 1, then: 'exHRSpinFin', noExceed: true },
  exHRSpinFin: { anim: 'exHRSpinFin', kind: 'melee', air: true, name: 'EX High Roller', dmg: 16, push: 0.5, juggle: 8, hover: 2,
    hits: [[0.08, 0.25]], range: 3.2, arc: -1, vReach: 3, cancel: 0.45, end: 0.7, noExceed: true, heavyFx: true },
  // juggle 5.5 (base 3.5): Aerial Rave 1-2 pop the enemy higher, so it is still up at Nero's height
  // after the pause before Roulette Spin (user: the spin missed falling enemies)
  air1: { hits: [[0.2, 0.32]], cancel: 0.38, end: 0.6, juggle: 5.5 },       // 14-18 of 60
  // Roulette Spin (DMC5: in the air Y, Y, pause, Y): the air combo's delayed branch, a rising
  // spin (3 cuts) that lifts Nero and the enemy together (syncLaunch) so the juggle goes on
  // pauseAt 0.34: a press from there on (or after the clip, pauseAfter, for 1.2 s) = the spin (user:
  // the window was too short, the press fell back to Aerial Rave 1)
  air2: { hits: [[0.12, 0.22]], cancel: 0.3, pauseAt: 0.34, pauseNext: 'roulette', pauseAfter: true, pauseWin: 1.2, end: 0.62, juggle: 5.5 }, // 8-12 of 59
  roulette: { anim: 'roulette', kind: 'melee', air: true, name: 'Roulette Spin', dmg: 22.5, hits: [[0.1, 0.22], [0.26, 0.38], [0.42, 0.55]], lastMul: 1.4,
    range: 3.2, arc: -1, push: 0.3, launch: 6, syncLaunch: true, vReach: 3.5, hover: 2.5, cancel: 0.58, end: 0.75, next: 'air1', magnet: 5 }, // vReach: reaches a little further down than other air cuts
  // AIR_SLAM (user: every air combo's last cut drops the enemy, as Ataru's Aerial Rave does)
  air3: { hits: [[0.15, 0.25]], cancel: 0.35, end: 0.6, ...AIR_SLAM },      // 12-16 of 70
  // EX Split dives too (its DMC4 version was a hovering slash): clear the DMC4 hit window
  split: { land: 'splitLand', exDmg: [26.7, 40.1, 55.5], ex: { dive: true, hits: undefined, land: 'exSplitLand', cancel: 1, end: 1 } }, // Double Down
  chargeShot: { shots: [0.19], cancel: 0.4, end: 0.55 },      // recoil kick at frame 16 of 83
  chargeShotAir: { shots: [0.05], cancel: 0.6, end: 0.8 },   // the air shot's clip and timing
  buster: { grabAt: 0.05, slamAt: 0.36, cancel: 0.75, end: 0.92 }, // slam at 40-44 of 119
};
// ---------- Dante (DMC5 pl0100, prototype) ----------
// assets/dante_dmc5.json, built with --mirror so Rebellion (his right weapon hand) lands on the
// same mount as Red Queen. Because of that reflection, his left/right strafes and evades are
// swapped here. Same buttons as Nero: Y Rebellion, X Ebony & Ivory, B = Trickster (dash in the
// stick direction; locked on a far target = Air Trick teleport above it).
export const DANTE_BINDINGS = {
  idle:       { bank: 'dante_basic', clip: 0 },                 // Idle_Normal
  battleIdle: { bank: 'dante_rebellion', clip: 0 },             // Rebe_Idle_Battle
  walk:       { bank: 'dante_move', clip: 0 },                  // Walk_loop
  run:        { bank: 'dante_move', clip: 10 },                 // Run_loop
  walkBattle: { bank: 'dante_rebellion', clip: 11 },            // Rebe_from-Battou-R_Walk_loop (in combat)
  runBattle:  { bank: 'dante_rebellion', clip: 14 },            // Rebe_from-Battou-R_Run_loop
  strafeF:    { bank: 'dante_move', clip: 48 },                 // E-strafe_0_F_loop (guns drawn)
  strafeB:    { bank: 'dante_move', clip: 54 },                 // E-strafe_180_B_loop
  strafeL:    { bank: 'dante_move', clip: 50 },                 // E-strafe_270_F (mirrored)
  strafeR:    { bank: 'dante_move', clip: 49 },                 // E-strafe_90_F (mirrored)
  jump:       { bank: 'dante_basic', clip: 8 },                 // Jump_Vertical
  jumpFwd:    { bank: 'dante_basic', clip: 8 },
  jumpBack:   { bank: 'dante_basic', clip: 18 },                // Jump_Back
  jump2:      { bank: 'dante_basic', clip: 12 },                // Jump_Vertical_2ndjump (Air Hike)
  rollL:      { bank: 'dante_basic', clip: 35 },                // Evade_Right (mirrored)
  rollR:      { bank: 'dante_basic', clip: 34 },                // Evade_Left (mirrored)
  combo1:     { bank: 'dante_rebellion', clip: 2 },             // Rebe_ComboA_1..3
  combo2:     { bank: 'dante_rebellion', clip: 3 },
  combo3:     { bank: 'dante_rebellion', clip: 4 },
  dComboB1:   { bank: 'dante_rebellion', clip: 5 },             // Rebe_ComboB_1
  dComboB2:   { bank: 'dante_rebellion', clip: 6 },             // Rebe_ComboB_2
  dComboBLoop: { bank: 'dante_rebellion', clip: 7 },            // Rebe_ComboB_2_Loop (mash)
  dComboBFinish: { bank: 'dante_rebellion', clip: 8 },          // Rebe_ComboB_2_Finish
  streakStart: { bank: 'dante_rebellion_skill', clip: 5 },      // Stinger_Start
  streak:     { bank: 'dante_rebellion_skill', clip: 7 },       // Stinger_Finish
  highRoller: { bank: 'dante_rebellion_skill', clip: 3 },       // High Time
  highRollerUp: { bank: 'dante_rebellion_skill', clip: 4 },     // High Time jump
  air1:       { bank: 'dante_rebellion_skill', clip: 16 },      // Aerial Rave 1..3
  air2:       { bank: 'dante_rebellion_skill', clip: 17 },
  air3:       { bank: 'dante_rebellion_skill', clip: 18 },
  split:      { bank: 'dante_rebellion_skill', clip: 0 },       // Helm Breaker (dive)
  splitLand:  { bank: 'dante_rebellion_skill', clip: 2 },       // Helm Breaker landing
  payline:    { bank: 'dante_rebellion_skill', clip: 0 },       // (Dante: Helm Breaker both ways)
  paylineLand: { bank: 'dante_rebellion_skill', clip: 2 },
  // NormalShot / Ebony_shot / Ivory_shot (15-19) are additive arm layers (hips at 0, delta
  // rotations): played alone they T-pose. Shots use the full-body aim poses instead.
  shoot:      { bank: 'dante_ebo_ivo', clip: 12 },              // LockOn_F_Front_loop (aim pose)
  shootAir:   { bank: 'dante_ebo_ivo', clip: 27 },              // Air_Shoot_Front_Fly_loop
  lockAim:    { bank: 'dante_ebo_ivo', clip: 12 },              // LockOn_F_Front_loop
  chargeShot: { bank: 'dante_ebo_ivo', clip: 47 },              // H-Fire_Shoot_Front (Honeycomb Fire)
  chargeShotAir: { bank: 'dante_ebo_ivo', clip: 47 },
  trickF:     { bank: 'dante_trickster', clip: 0 },             // Trickstar_Dash_Front_1
  trickB:     { bank: 'dante_trickster', clip: 1 },
  trickL:     { bank: 'dante_trickster', clip: 3 },             // Dash_Right (mirrored)
  trickR:     { bank: 'dante_trickster', clip: 2 },             // Dash_Left (mirrored)
  airTrick:   { bank: 'dante_trickster', clip: 7 },             // AirTrick_Air_Fly
  groundTrick: { bank: 'dante_trickster', clip: 9 },            // TrickStar_GroundTrick_End (lock + B)
  skyStar:    { bank: 'dante_trickster', clip: 5 },             // Trickstar_Skystar_Fly (air B)
  // lock, back-forward Y: Drive (wind-up, hold Y = readied charge, cut), then Y = Over Drive.
  // Rebellion's set has only Drive_Finish; the rest is in Devil Sword Dante's (maken_skill)
  driveStart: { bank: 'dante_maken_skill', clip: 17 },          // Maken_Skill_Drive_Start
  driveCharge: { bank: 'dante_maken_skill', clip: 18 },         // Maken_Skill_Drive_Charge_loop (1-frame pose)
  drive:      { bank: 'dante_rebellion_skill', clip: 20 },      // Rebe_Skill_Drive_Finish
  overdrive:  { bank: 'dante_maken_skill', clip: 21 },          // Maken_Skill_Over_Drive (two cuts)
  // lock + forward + B: Dance Macabre (Swordmaster)
  danceM1:    { bank: 'dante_rebellion_skill', clip: 21 },      // Dance-M_Start
  danceM2:    { bank: 'dante_rebellion_skill', clip: 22 },      // Dance-M_8
  danceM3:    { bank: 'dante_rebellion_skill', clip: 23 },      // Dance-M_Finish
  // Shii-Cho form (double-tap right): Round Trip as a saber throw, Prop and Shredder spins
  scThrow:    { bank: 'dante_rebellion_skill', clip: 9 },       // Rebe_Skill_RT (wind-up to ~0.2, the throw at ~0.5-0.6)
  scProp:     { bank: 'dante_rebellion_skill', clip: 12 },      // Rebe_Skill_Prop
  scShredStart: { bank: 'dante_rebellion_skill', clip: 13 },    // Rebe_Skill_Shredder_Start
  scShredLoop: { bank: 'dante_rebellion_skill', clip: 14 },     // Rebe_Skill_Shredder_loop
  scShredEnd: { bank: 'dante_rebellion_skill', clip: 15 },      // Rebe_Skill_Shredder_End
  hurt:       { bank: 'dante_damage', clip: 0 },                // Damage_Common
  knockdown:  { bank: 'dante_damage', clip: 14 },               // Damage_Away_Fly
};
// timing overrides (slash frames from the blade-tip speed peaks of each clip) + Dante-only moves
// shared fields of every Dance Macabre piece (DANTE_ACTIONS below)
// speed: clip playback rate (user: Dance Macabre should be fast); hit windows are clip progress,
// so they stay on the swings
const DANCE = { kind: 'melee', name: 'Dance Macabre', noExceed: true, range: 3.1, arc: 0.1, push: 1, cancel: 1, magnet: 6, blend: 0.07, speed: 2.1 };
export const DANTE_ACTIONS = {
  // Y (pause) Y Y Y and Y Y (pause) Y Y Y both go into Combo B (Dante has one pause combo here)
  // ComboA_1: one slash (blade-tip peak 0.15; the 0.40 peak is the follow-through, not a hit)
  // pause branch only after a clear pause (~1 s into the swing): earlier, normal tapping
  // rhythm kept landing in it and Combo A never continued
  combo1: { dmg: 8, name: 'Rebellion', hits: [[0.11, 0.22]], cancel: 0.2, pauseAt: 0.32, end: 0.45, next: 'combo2', pauseNext: 'dComboB1' },
  combo2: { dmg: 9, name: 'Rebellion', hits: [[0.08, 0.17]], cancel: 0.18, pauseAt: 0.3, end: 0.42, next: 'combo3', pauseNext: 'dComboB1' },
  // helper: Devil Sword Dante's helper swords (user: Ataru = DSD; DMC5 bkbrent Four Handed 25, Stingers 35, High Times 25,
  // x 48/140, the form's dealt taken off), player.js helperStrike. kind 'follow' (user): a red spectral saber follows the swing a
  // beat behind and cuts the one the slash hit; 'pyramid' (user): Stinger's spinning pyramid of three sabers drills it (n ticks).
  // The soldier (no Force): n drone shots
  combo3: { name: 'Rebellion Finisher', dmg: 16, push: 9, hits: [[0.11, 0.2]], cancel: 0.3, end: 0.45, next: null, pauseNext: undefined, helper: { dmg: 6.86, kind: 'follow', n: 2 } },
  // helperDrill: the spinning pyramid of spectral sabers leads the charge (player.js startDrill)
  streak: { name: 'Stinger', rootScale: 6, helperDrill: true },                                     // ~7 m with the slash (clips: 0.98 + 0.47 m)
  streakSlash: { dmg: 18, name: 'Stinger', hits: [[0.0, 0.12]], cancel: 1, end: 0.45, rootScale: 3, helper: { dmg: 9.6, kind: 'pyramid', n: 3 } },
  highRoller: { dmg: 13.5, name: 'High Time', hits: [[0.22, 0.33]], followAt: 0.33, cancel: 0.45, end: 0.6, helper: { dmg: 6.86, kind: 'follow', n: 2 } },
  highRollerUp: { name: 'High Time' },
  air1: { dmg: 5.4, hits: [[0.2, 0.34]], cancel: 0.45, end: 0.75 },
  air2: { dmg: 5.4, pauseNext: undefined, hits: [[0.15, 0.3]], cancel: 0.45, end: 0.75 },
  // four swings (Rebe_Skill_AR_1-4), the fourth (smAir4 below) is the finisher
  air3: { dmg: 6.1, push: 1, juggle: 3.5, hover: 3.2, slam: undefined, hits: [[0.2, 0.34]], cancel: 0.45, end: 0.75, next: 'smAir4' },
  split: { dmg: 16.5, name: 'Helm Breaker', speed: 0.85, dropAt: 0.85 }, // 18 f, blade down from 14; slowed against Ataru's x1.3
  splitLand: { name: 'Helm Breaker' },
  payline: { dmg: 16.5, name: 'Helm Breaker', land: 'splitLand' },
  // the aim-pose clip (57 frames): Ebony then Ivory
  // (user) rapid fire, as fast as the button is pressed: each press fires one shot at once
  // (player.rapidShot); the clip is only the pose, it fires nothing itself
  shoot: { name: 'Ebony & Ivory', shots: [], dmg: 2.5, cancel: 0.3, end: 0.45, rapid: true },
  shootAir: { name: 'Ebony & Ivory', shots: [], dmg: 2.5, rapid: true },
  // hold X (user): a volley from both blasters in turn, 2 / 4 / 8 bolts by charge level (player.js 'charge')
  chargeShot: { name: 'Charged Volley', shots: [0.1], volley: [2, 4, 8], volleyDmg: [10, 8, 6], push: 1.2, juggle: 2.4, cancel: 0.85, end: 0.95 },
  chargeShotAir: { name: 'Charged Volley', shots: [0.1], volley: [2, 4, 8], volleyDmg: [10, 8, 6], push: 1.2, juggle: 2.4, cancel: 0.85, end: 0.95, air: true, hover: 1 },
  // Combo B: Y Y (pause) Y, then mash Y to keep stabbing; stop and the finisher plays
  dComboB1: { anim: 'dComboB1', kind: 'melee', name: 'Combo B', dmg: 4.6, hits: [[0.07, 0.12], [0.14, 0.19], [0.26, 0.32]], range: 2.9, arc: 0.1, push: 1.5, cancel: 0.36, end: 0.5, next: 'dComboB2', magnet: 4 },
  dComboB2: { anim: 'dComboB2', kind: 'melee', name: 'Combo B', dmg: 3.9, hits: [[0.1, 0.25], [0.5, 0.66]], range: 2.9, arc: 0.1, push: 1, cancel: 0.7, end: 1, next: 'dComboBLoop', then: 'dComboBFinish', magnet: 4 },
  dComboBLoop: { anim: 'dComboBLoop', kind: 'melee', name: 'Million Stab', dmg: 2.9, hits: [[0.3, 0.42], [0.62, 0.72], [0.8, 0.9]], range: 2.9, arc: 0.2, push: 0.5, cancel: 0.85, end: 1, next: 'dComboBLoop', then: 'dComboBFinish', maxLoops: 3, magnet: 4 },
  dComboBFinish: { anim: 'dComboBFinish', kind: 'melee', name: 'Combo B Finisher', dmg: 10.5, hits: [[0.1, 0.2], [0.48, 0.56]], range: 3.2, arc: 0.0, push: 9, cancel: 0.6, end: 0.7, next: null, magnet: 4 },
  // Trickster: quick dash with i-frames (root motion from the clip)
  trickF: { anim: 'trickF', kind: 'evade', name: 'Trickster Dash', iframes: 0.3, cancel: 0.45, end: 0.6 },
  trickB: { anim: 'trickB', kind: 'evade', name: 'Trickster Dash', iframes: 0.3, cancel: 0.45, end: 0.6 },
  trickL: { anim: 'trickL', kind: 'evade', name: 'Trickster Dash', iframes: 0.3, cancel: 0.45, end: 0.6 },
  trickR: { anim: 'trickR', kind: 'evade', name: 'Trickster Dash', iframes: 0.3, cancel: 0.45, end: 0.6 },
  // Air Trick: teleport above the locked target (handled in player.js), then fall
  airTrick: { anim: 'airTrick', kind: 'evade', name: 'Air Trick', air: true, teleport: true, iframes: 0.3, cancel: 0.5, end: 1 },
  // lock + B on the ground: Ground Trick, appear right in front of the target (player.js teleport)
  groundTrick: { anim: 'groundTrick', kind: 'evade', name: 'Ground Trick', teleport: true, ground: true, iframes: 0.35, cancel: 0.3, end: 0.55 },
  // air B (Trickster): Sky Star, DMC5's air dash along the stick (player.js startAction: skyStar), once per jump
  skyStar: { anim: 'skyStar', kind: 'evade', name: 'Sky Star', air: true, skyStar: true, iframes: 0.3, cancel: 0.35, end: 0.42 },
  // Drive (lock, back-forward Y), DMC5 style: wind-up (Drive_Start; its 0.56 peak is the sword
  // going back), then the cut. Keep Y held through the wind-up = the readied pose (driveCharge):
  // the blade charges up to 2 more levels (0.5 s each, bigger waves) until Y is let go.
  // The cut sends a wave along the ground (waves: [progress, size]); Y during it = Over Drive, two
  // more cuts / waves (peaks 0.15 / 0.27 of 166 f). nextAnyCmd: the stick can stay held forward.
  // noClose (user): no stepping in at the enemy during any of it (player.js keepInFront), the waves reach
  backFwd: { anim: 'driveStart', kind: 'melee', name: 'Drive', skill: undefined, exByLv: undefined, hits: [], range: 3, push: 0,
    cancel: 1, end: 0.72, then: 'drive', thenHeld: 'driveCharge', driveStart: true, magnet: 6, noClose: true },
  driveCharge: { anim: 'driveCharge', kind: 'melee', name: 'Drive', hits: [], range: 3, cancel: 1, end: 1, chargeHold: true, then: 'drive', magnet: 6, noClose: true },
  drive: { anim: 'drive', kind: 'melee', name: 'Drive', noExceed: true, noClose: true, dmg: 11.4, hits: [[0.1, 0.18]], range: 3, arc: 0.1, push: 4,
    // waveDmgByLv: DMC5's Drive per charge level (DSD, user: Ataru = DSD: 100 / 175 / 350 -> x 48/140, the cut's own
    // hit taken off); it had only grown with the wave's size, a full charge 46 where DMC5 has 120 (user: like a regular move)
    waves: [[0.12, 1]], waveDmg: 16, waveDmgByLv: [16, 36.6, 84.6], cancel: 0.28, end: 0.5, next: 'overdrive', nextAnyCmd: true, magnet: 6 },
  overdrive: { anim: 'overdrive', kind: 'melee', name: 'Over Drive', noExceed: true, noClose: true, dmg: 4.6, hits: [[0.13, 0.19], [0.25, 0.31]], range: 3.2, arc: 0.1, push: 6,
    // (DMC5 Over Drive 100 / 150 / 200 by the Drive's charge: per unit of wave size, the two cuts taken off)
    waves: [[0.15, 1.25], [0.27, 1.6]], waveDmg: 6.5, waveDmgByLv: [6.4, 11.2, 16], cancel: 0.5, end: 0.55, next: null, magnet: 6 },
  // Dance Macabre (lock + forward + B): plays on by itself through `then`. DMC5 has only three
  // Dance-M clips (Start, _8, Finish); Million Stab comes from Combo B's loop clip.
  //   Trickster dash in -> Combo A1 -> A2 -> A3 (the Y Y Y slashes) -> Combo B1 (the pause-combo
  //   spin, 3 cuts) -> Combo B2 (the stab lunge) -> a short Million Stab (one B2 loop) -> Combo B
  //   finisher (two swings) -> Combo A3 (one slash) -> Dance-M_Finish (one big baseball swing)
  // DANCE: every piece plays on by itself (then), can't be cancelled, homes on the target;
  // blend: longer cross-fades, the pieces' poses don't meet exactly
  // (user, final spec) Y Y Y slashes -> the Combo B spin -> short Million Stab -> heavy swings.
  // Dance-M_Start (a 4.6 m dash) and Dance-M_8 looked wrong and are no longer used.
  // opens with a Trickster dash at the target (faces it, the clip's root motion moves him). Melee
  // kind with no hits so the body stops in front of the target instead of dashing past; iframes
  // kept from the dash
  danceM1: { anim: 'trickF', ...DANCE, hits: [], iframes: 0.3, end: 0.5, magnet: 8, speed: 1.4, blend: 0.06, then: 'danceA1' },
  danceA1: { anim: 'combo1', ...DANCE, dmg: 7, hits: [[0.11, 0.22]], end: 0.4, then: 'danceA2' },
  danceA2: { anim: 'combo2', ...DANCE, dmg: 7, hits: [[0.08, 0.17]], end: 0.38, then: 'danceA3' },
  danceA3: { anim: 'combo3', ...DANCE, dmg: 9, hits: [[0.11, 0.2]], end: 0.4, then: 'danceB1' },
  danceB1: { anim: 'dComboB1', ...DANCE, dmg: 5, hits: [[0.07, 0.12], [0.14, 0.19], [0.26, 0.32]], end: 0.45, then: 'danceB2' },
  danceB2: { anim: 'dComboB2', ...DANCE, dmg: 4, hits: [[0.1, 0.25], [0.5, 0.66]], end: 1, then: 'danceS1', blend: 0.06 },
  danceS1: { anim: 'dComboBLoop', ...DANCE, dmg: 4, hits: [[0.3, 0.42], [0.62, 0.72], [0.8, 0.9]], push: 0.3, arc: 0.2, end: 1, then: 'danceBF', blend: 0.05 },
  // (user) after the stab: hit, hit, hit, final baseball swing = Combo B finisher's two swings,
  // one Combo A3 slash, then Finish's big swing
  // (user) the three hits after the stab: quicker than the slow final swing, slower than the string
  // fx 'danceSwing' (specials.js danceSwingFx): a red ring + cut + heavy whoosh on the swing
  danceBF: { anim: 'dComboBFinish', ...DANCE, speed: 1.6, blend: 0.1, dmg: 13, hits: [[0.1, 0.2], [0.48, 0.56]], range: 3.2, arc: 0, push: 1.5, end: 0.6, then: 'danceA5', heavyFx: true, fx: 'danceSwing', fxAt: 0.12 },
  // (user: one slash short before the finale) Combo A2's backhand between the B finisher and A3,
  // so the swings alternate sides into the baseball swing
  danceA5: { anim: 'combo2', ...DANCE, speed: 1.6, dmg: 13, hits: [[0.08, 0.17]], push: 1.5, end: 0.36, then: 'danceA4', heavyFx: true, fx: 'danceSwing', fxAt: 0.1 },
  danceA4: { anim: 'combo3', ...DANCE, speed: 1.6, dmg: 13, hits: [[0.11, 0.2]], push: 1.5, end: 0.38, then: 'danceM3', heavyFx: true, fx: 'danceSwing', fxAt: 0.13 },
  // Finish: its one big swing (arm-speed peak 0.21); the rest of the clip is the slow recovery
  // (user: the baseball swing should be slow) normal speed, a weighty finish after the fast string
  // the finale: fx 'danceFinale' on the swing's peak (grand burst, boom, long hit pause), heavy damage
  danceM3: { anim: 'danceM3', ...DANCE, speed: 1, blend: 0.1, dmg: 36, hits: [[0.14, 0.27]], range: 3.6, arc: -0.1, push: 12, cancel: 0.45, end: 0.5, next: null, heavyFx: true,
    fx: 'danceFinale', fxAt: 0.2 },
};

// Ataru's gun (user): Kalina Ann instead of Ebony & Ivory (Shii-Cho and Echani keep those). DMC5's rocket launcher, with
// Nero's Blue Rose clips (user: as Nero's, one hand; a two-hand hold was tried). He stops to fire (user: no walking shots).
// A rocket per press that blows up where it hits, knocking back; hold X for the charge, three levels as Blue Rose's (user)
// = High Explosive. Damage (bkbrent.com/dmc5/dante x 48/140): Howitzer Shot 75 -> 25.7, High Explosive 175 -> 60 at level 3.
// rocket: main.js Rocket
// (user: aiming was still two-handed like Ebony & Ivory) Nero's lock-on strafes too: Dante's are the guns-drawn ones, both arms out
export const KALINA_BINDINGS = Object.fromEntries(['shoot', 'lockAim', 'shootAir', 'chargeShot', 'chargeShotAir', 'strafeF', 'strafeB', 'strafeL', 'strafeR'].map((k) => [k, DMC5_BINDINGS[k]]));
const KA = { kind: 'gun', rocket: true, rapid: false, volley: undefined, volleyDmg: undefined, dmgByLv: undefined, plantByLv: undefined };
export const KALINA_ACTIONS = {
  shoot: { ...KA, anim: 'shoot', name: 'Kalina Ann', shots: [0.05], dmg: 25.7, blastR: 2.4, push: 7, juggle: 3, cancel: 0.6, end: 0.7 },
  shootAir: { ...KA, anim: 'shootAir', name: 'Kalina Ann', shots: [0.05], dmg: 25.7, blastR: 2.4, cooldown: 0.9, push: 7, juggle: 3, cancel: 0.6, end: 0.8 },
  // rocket: damage and blast radius by charge level (player.js 'charge')
  chargeShot: { ...KA, anim: 'chargeShot', name: 'High Explosive', rocket: { dmg: [32, 45, 60], blast: [2.8, 3.4, 4] }, shots: [0.19], dmg: 60, blastR: 4, push: 11, juggle: 6, cancel: 0.4, end: 0.55 },
  chargeShotAir: { ...KA, anim: 'chargeShotAir', name: 'High Explosive', rocket: { dmg: [32, 45, 60], blast: [2.8, 3.4, 4] }, shots: [0.05], dmg: 60, blastR: 4, push: 11, juggle: 6, cancel: 0.6, end: 0.8, air: true, hover: 1 },
};

// Shii-Cho form (Dante, double-tap D-pad right; user): Form I, the wide crowd-fighting form.
// These override Dante's defs while it is on (player.js startAction). Every melee swing reaches
// further and wider (formDef.wide, player.js hit check) and disarms troopers it cuts (3 s no fire).
//   Y Y Y Y    = Sparda, Sparda, Prop (the spinning sword: 5 cuts all around), Shredder (the second spin,
//                Swordmaster style: mash Y to keep it going, then the finisher)
//   pause      = Shredder (spin start, then mash Y to keep spinning, finisher)
//   lock + forward + Y = Saber Throw: Round Trip's throw; the blade flies at the target spinning,
//                grinds there, comes back (specials.js ThrownSaber). Melee while it is out calls it back
// Hit windows from the blade-tip speed peaks (Prop 0.19 / 0.26 / 0.32 / 0.42 / 0.49; Shredder loop
// 0.06 / 0.44; Round Trip wind-up 0.07-0.14, release ~0.18)
const SC = { kind: 'melee', arc: -1, magnet: 4, noExceed: false };
export const SHIICHO_ACTIONS = {
  combo1: { pauseNext: 'scShredder' },
  combo2: { pauseNext: 'scShredder' },
  combo3: { ...SC, anim: 'scProp', name: 'Prop', dmg: 3.3, hits: [[0.16, 0.22], [0.23, 0.29], [0.3, 0.35], [0.39, 0.45], [0.47, 0.53]],
    range: 3.4, push: 2.5, cancel: 0.55, end: 0.62, next: 'scShredder', pauseNext: undefined }, // Y again = the second spin (Swordmaster: Prop -> Shredder)
  scShredder: { ...SC, anim: 'scShredStart', name: 'Shredder', dmg: 1.9, hits: [[0.02, 0.3]], range: 3.2, push: 0.5, cancel: 1, end: 1, then: 'scShredLoop' },
  scShredLoop: { ...SC, anim: 'scShredLoop', name: 'Shredder', dmg: 1.9, hits: [[0, 0.16], [0.38, 0.54]], range: 3.2, push: 0.4, cancel: 0.85, end: 1,
    next: 'scShredLoop', then: 'scShredEnd', maxLoops: 3 },
  scShredEnd: { ...SC, anim: 'scShredEnd', name: 'Shredder Finisher', dmg: 7, hits: [[0.03, 0.12]], range: 3.5, push: 9, cancel: 0.35, end: 0.45, next: null },
  // Ataru = Devil Sword Dante, Shii-Cho = Sparda (user): DMC5's three swords share the same combo
  // animations; what differs is the skill list. DSD's readied Drive / Over Drive and Spiral Swords stay
  // Ataru's; Sparda's Drive is the single plain cut (Drive_Finish), no charge, no Over Drive
  backFwd: { anim: 'drive', kind: 'melee', name: 'Drive', skill: undefined, exByLv: undefined, driveStart: undefined, thenHeld: undefined, then: null,
    noExceed: true, dmg: 10, hits: [[0.1, 0.18]], range: 3, arc: 0.1, push: 4, waves: [[0.12, 1.2]], waveDmg: 16, cancel: 0.3, end: 0.5, next: null, magnet: 6 },
  // (user) the clip's first half is only the wind-up (and the move used to end there): it starts
  // at the second half now, the throw itself comes at ~0.52
  streak: { anim: 'scThrow', kind: 'melee', name: 'Saber Throw', hits: [], dmg: 0, from: 0.44, throwAt: 0.52, speed: 1.3, rootScale: 0, magnet: 0,
    trail: false, then: null, ex: undefined, noExceed: true, cancel: 0.62, end: 0.72 },
};

// Shii-Cho's own weapon (user: two Dante styles with the same sword felt redundant): the pole moves of
// DMC5's King Cerberus with a double-bladed lightsaber, or a quarterstaff before Dantooine. Moveset
// 'staff', built over Dante's table; bank dante_staff = tools/dmc5_staff_filter.py (clip numbers = its
// order). Without that file (assets built earlier) the form keeps SHIICHO_ACTIONS and the sword.
//   Y Y Y = Combo A; Y, pause, Y = Pole Spin (mash to stay up); Y Y, pause, Y Y Y Y = Combo B
//   lock-on + forward + Y = Rush Vault; lock-on, back then forward + Y = Whirlwind (mash)
//   air Y Y = Swing, Revolver (it spins on down to the ground and slams it). B and the blasters are Dante's (Trickster, Ebony & Ivory)
// Hit windows: staff-tip speed peaks of each clip
const ST = (clip) => ({ bank: 'dante_staff', clip });
export const STAFF_BINDINGS = {
  battleIdle: ST(0), combo1: ST(1), combo2: ST(2), combo3: ST(3),
  stB1: ST(4), stB2: ST(5), stB3: ST(6), stB4: ST(7),
  stWhirl: ST(8), stWhirlLoop: ST(9), stWhirlEnd: ST(10), stRush: ST(11),
  stPole: ST(12), stPoleLoop: ST(13), stPoleEnd: ST(14),
  air1: ST(15), stRev: ST(16), stRevLoop: ST(17), stRevEnd: ST(18),
};
const SF = { kind: 'melee', arc: -1, range: 3.4, magnet: 4, noExceed: true };
export const STAFF_ACTIONS = {
  combo1: { ...SF, anim: 'combo1', name: 'Staff', dmg: 8.3, push: 1.5, hits: [[0.04, 0.08], [0.13, 0.2]], cancel: 0.23, pauseAt: 0.33, end: 0.55, next: 'combo2', pauseNext: 'stPole' },
  combo2: { ...SF, anim: 'combo2', name: 'Staff', dmg: 9.7, push: 1.5, hits: [[0, 0.03], [0.08, 0.14]], cancel: 0.17, pauseAt: 0.25, end: 0.5, next: 'combo3', pauseNext: 'stB1' },
  combo3: { ...SF, anim: 'combo3', name: 'Staff Finisher', dmg: 15.3, push: 9, hits: [[0, 0.07], [0.19, 0.23]], cancel: 0.28, end: 0.4, next: null, pauseNext: undefined },
  // Combo B: one hit window per thrust seen in the clip (user: ten thrusts, three hits). About the same damage in all
  stB1: { ...SF, anim: 'stB1', name: 'Combo B', dmg: 1.9, push: 0.5, hitPause: 0.03, hits: [[0, 0.04], [0.075, 0.12], [0.14, 0.175], [0.225, 0.252], [0.26, 0.285], [0.292, 0.32], [0.33, 0.36]], cancel: 0.37, end: 0.48, next: 'stB2' },
  stB2: { ...SF, anim: 'stB2', name: 'Combo B', dmg: 1.4, push: 0.5, hitPause: 0.03, hits: [[0, 0.025], [0.05, 0.09], [0.19, 0.225], [0.245, 0.28], [0.295, 0.33], [0.355, 0.39], [0.435, 0.47], [0.53, 0.555]], cancel: 0.56, end: 0.64, next: 'stB3' },
  stB3: { ...SF, anim: 'stB3', name: 'Combo B', dmg: 1.9, push: 0.5, hitPause: 0.03, hits: [[0.15, 0.175], [0.186, 0.21], [0.222, 0.245], [0.258, 0.285], [0.302, 0.325], [0.342, 0.362], [0.378, 0.397], [0.409, 0.435]], cancel: 0.53, end: 0.6, next: 'stB4' },
  stB4: { ...SF, anim: 'stB4', name: 'Combo B Finisher', dmg: 5.6, push: 0.5, lastPush: 10, hits: [[0, 0.03], [0.05, 0.1], [0.14, 0.18], [0.255, 0.3]], lastMul: 2, heavyFx: true, cancel: 0.38, end: 0.48, next: null },
  stPole: { ...SF, anim: 'stPole', name: 'Pole Spin', dmg: 3.5, push: 1, hits: [[0.2, 0.9]], cancel: 1, end: 1, then: 'stPoleLoop' },
  stPoleLoop: { ...SF, anim: 'stPoleLoop', name: 'Pole Spin', dmg: 3.5, push: 0.6, hits: [[0.05, 0.45], [0.55, 0.95]], cancel: 0.85, end: 1, next: 'stPoleLoop', then: 'stPoleEnd', maxLoops: 6 },
  stPoleEnd: { ...SF, anim: 'stPoleEnd', name: 'Pole Spin Finisher', dmg: 6.2, push: 9, hits: [[0.02, 0.1], [0.22, 0.36]], lastMul: 2, cancel: 0.4, end: 0.5, next: null },
  streak: { ...SF, anim: 'stRush', name: 'Rush Vault', dmg: 8, push: 3, hits: [[0.18, 0.24], [0.42, 0.49], [0.58, 0.66]], speed: 1.35, rootScale: 0.75, magnet: 0,
    then: null, ex: undefined, cancel: 0.67, end: 0.74, next: null },
  backFwd: { ...SF, anim: 'stWhirl', name: 'Whirlwind', skill: undefined, exByLv: undefined, ex: undefined, driveStart: undefined, thenHeld: undefined, dmg: 4, push: 0.6,
    hits: [[0.08, 0.2], [0.3, 0.4], [0.5, 0.62], [0.74, 0.95]], cancel: 1, end: 1, then: 'stWhirlLoop', next: undefined },
  stWhirlLoop: { ...SF, anim: 'stWhirlLoop', name: 'Whirlwind', dmg: 4, push: 0.5, hits: [[0.1, 0.45], [0.6, 0.95]], cancel: 0.85, end: 1, next: 'stWhirlLoop', nextAnyCmd: true, then: 'stWhirlEnd', maxLoops: 5 },
  stWhirlEnd: { ...SF, anim: 'stWhirlEnd', name: 'Whirlwind Finisher', dmg: 10, push: 11, hits: [[0.04, 0.12], [0.19, 0.24]], lastMul: 2, heavyFx: true, cancel: 0.32, end: 0.42, next: null },
  air1: { ...SF, anim: 'air1', air: true, name: 'Staff Swing', dmg: 8.7, push: 1, juggle: 3.5, hover: 3.2, hits: [[0.04, 0.1], [0.22, 0.36]], cancel: 0.4, end: 0.7, next: 'stRev', pauseNext: undefined },
  stRev: { ...SF, anim: 'stRev', air: true, name: 'Revolver', dmg: 4.6, push: 0.5, juggle: 3.5, hover: 3.2, hits: [[0.1, 0.4], [0.5, 0.9]], cancel: 1, end: 1, then: 'stRevDive', landTo: 'stRevEnd' },
  // the spin comes down and the staff slams the floor (user): the finish clip is a landing (DMC5 marks air clips _Fly)
  // (user: like Djem So's spinning split) no mashing to stay up: it spins on, sinking a steady 4 m/s straight down
  // (fallSpeed, player.js physics), hitting on every turn and keeping those it hits up with it, until it lands
  stRevDive: { ...SF, anim: 'stRevLoop', loopClip: true, air: true, dive: true, homing: false, diveVel: [0, -4], fallSpeed: 4, land: 'stRevEnd', name: 'Revolver', dmg: 3.7, push: 0.5,
    launch: 0, juggle: 3, hits: [[0.1, 0.9]], cancel: 1, end: 1, next: null },
  stRevEnd: { ...SF, anim: 'stRevEnd', name: 'Revolver Finisher', dmg: 12, push: 7, hits: [[0, 0.1]], heavyFx: true, cancel: 0.3, end: 0.5, next: null },
};

// Ataru (user): full Swordmaster on B. B = Prop, B again = Shredder; in the air B = Aerial Rave
// (B again for the next swing); lock-on back, forward + B = Dance Macabre; lock-on back + B =
// Round Trip (the saber throw); lock-on + B = Snatch. No Trickster here (Shii-Cho only).
// nextB: the follow-up a B press during the move's cancel window starts (player.js 'devil')
Object.assign(DANTE_ACTIONS, {
  smProp: { ...SHIICHO_ACTIONS.combo3, next: null, nextB: 'scShredder' },
  scShredder: SHIICHO_ACTIONS.scShredder,
  scShredLoop: { ...SHIICHO_ACTIONS.scShredLoop, next: null, nextB: 'scShredLoop' },
  scShredEnd: SHIICHO_ACTIONS.scShredEnd,
  smRoundTrip: { ...SHIICHO_ACTIONS.streak, name: 'Round Trip' },
  smAir1: { anim: 'air1', kind: 'melee', air: true, name: 'Aerial Rave', dmg: 5.4, hits: [[0.2, 0.34]], range: 2.8, arc: 0, push: 1, juggle: 3.5, hover: 3.2, cancel: 0.45, end: 0.75, magnet: 5, nextB: 'smAir2' },
  smAir2: { anim: 'air2', kind: 'melee', air: true, name: 'Aerial Rave', dmg: 5.4, hits: [[0.15, 0.3]], range: 2.8, arc: 0, push: 1, juggle: 3.5, hover: 3.2, cancel: 0.45, end: 0.75, magnet: 5, nextB: 'smAir3' },
  smAir3: { anim: 'air3', kind: 'melee', air: true, name: 'Aerial Rave', dmg: 6.1, hits: [[0.2, 0.34]], range: 2.8, arc: 0, push: 1, juggle: 3.5, hover: 3.2, cancel: 0.45, end: 0.75, magnet: 5, nextB: 'smAir4' },
  // (user: the enemy stayed up after it, exploitable) the last cut drives it down to the floor, as a dive's slam (juggle -22),
  // knocks it back ~2 m (user: not too far) and keeps air moves off it while it is down (slam, player.js slamOff)
  smAir4: { anim: 'smAir4', kind: 'melee', air: true, name: 'Aerial Rave Finisher', dmg: 9.4, hits: [[0.18, 0.36]], range: 3, arc: 0, push: 6, juggle: -22, hover: 2, cancel: 0.5, end: 0.8, magnet: 5,
    slam: AIR_SLAM.slam },
});
DANTE_BINDINGS.smAir4 = { bank: 'dante_rebellion_skill', clip: 19 }; // Rebe_Skill_AR_4_Fly

// ---------- Echani (Dante, double-tap down) = DMC5's Balrog ----------
// The unarmed art: bare hands, no blaster either (user). Two modes like Balrog's Blow / Kick,
// each its own moveset ('balrog' / 'balrogKick'). Inputs follow DMC5's Balrog command list (user:
// "browse dmc5 for balrog moves"; wiki.biligame.com/dmc5/Balrog):
//   both: lock-on + back + Y = switch mode (the Switch move of the mode switched into)
//   Punch: Y combo (Y Y, pause, Y = body blows); lock-on + forward + Y = hook, Y again = second
//     strike; air Y = punch combo. B = Middle Break (the weaving rush); air B = Cruiser Dive (the
//     Shocking slam); lock-on + forward + B = Minimum Dragon, B again = Rising Dragon, B again =
//     Divine Dragon; lock-on + back + B = Real Impact (a hit freezes, then the uppercut follow-up).
//   Kick: Y Y Y = Combo A; Y Y, pause, Y Y Y Y Y = Combo B (seven kicks); air Y = Friction (the
//     homing Full House dive); lock-on + forward + Y = Updraft (Somersault); hold Y = Heat Up
//     (Performance: flares when it finishes). B = Break Spiral (capoeira spin, B again = more
//     spins); air B = Firestorm; lock-on + back + B = Flint Wheel (backflip kick); lock-on +
//     forward + B = Pyromania (Kick 13).
// Flare-up (DMC5 Ignition): Punch every 10 hits, Kick by Heat Up (player.js tkFlare): the fists
// burn (soldier red, Jedi blue) and hit harder for a while.
// Hit windows: the motion-energy peaks of each clip (bank dante_balrog_punch / _kick / _common).
const BP = (clip) => ({ bank: 'dante_balrog_punch', clip }), BK = (clip) => ({ bank: 'dante_balrog_kick', clip }), BC = (clip) => ({ bank: 'dante_balrog_common', clip });
export const BALROG_BINDINGS = {
  battleIdle: BP(0), walkBattle: null, runBattle: null,           // Balrog_Idle_loop (plain walk / run)
  combo1: BP(4), combo2: BP(5), combo3: BP(6), combo4: BP(7),       // ComboP_1..4
  tkBody1: BP(13), tkBody2: BP(14),                                 // Body blow L / R (pause combo)
  streakStart: BP(19), streak: BP(20),                              // Lothian hook start / hit
  highRoller: BP(27), highRollerUp: BP(30),                         // Beast Uppercut -> Rising Dragon
  tkCork: BP(21),                                                   // Corkscrew Blow
  air1: BP(15), air2: BP(16),                                       // Aer_Punch_Combo / Finish
  split: BP(22), splitLand: BP(24), payline: BP(22), paylineLand: BP(24), // Shocking dive / slam
  tkImpact: BP(25), tkImpactAir: BP(26),                            // Real Impact (Swordmaster)
  tkDuckL: BP(9), tkDuckR: BP(8),                                   // Ducking (mirrored sides)
  tkMinDragon: BP(27),                                              // Skill_BeastUp: Minimum Dragon
  tkDDragon: BP(32), tkDDragonEnd: BP(34),                          // D-Dragon start / finish: Divine Dragon
  tkImpactUp: BP(26),                                               // RealImpact_Fly: Real Impact's follow-up uppercut
  tkHook2: BP(14),                                                  // Body blow_R: the Lothian Hook's second strike
  tkWeave: BP(7),                                                   // ComboP_4: Middle Break's punch (the Weaving clips are guard / dodge moves)
  tkSwitch: BP(17),                                                 // Switch_Punch: played on arriving in Punch mode (tkSwitchMode switches first)
  tkSwitchAir: BP(18),                                              // Switch_Punch_Fly: the same, in the air
  tkFlare: BC(3),                                                   // Flush_Front
};
export const BALROG_KICK_BINDINGS = {
  battleIdle: BK(0), walkBattle: null, runBattle: null,           // Balrog_Idle_K_loop
  // ComboK_1..5 (Idle_Flamingo_loop is a stance, not a kick: one leg up, held)
  // (user) Y Y Y = the capoeira kicks; after the pause, the five ComboK kicks
  combo1: BK(3), combo2: BK(4), combo3: BK(5), combo4: null, combo5: null, combo6: null, // CapoeiraComboK_1..3
  tkK1: BK(18), tkK2: BK(19), tkK3: BK(20), tkK4: BK(21), tkK5: BK(22),                 // ComboK_1..5 (Combo B)
  tkBackflip: BK(26),                                               // Backflip
  tkWhirl: BK(12),                                                  // Whirlwind Kick
  highRoller: BK(15),                                               // Somersault (launcher)
  tkCapB: BK(6), tkCapBLoop: BK(7), tkCapBEnd: BK(8),               // Capoeira B (hold Y = more spins)
  air1: BK(14),                                                     // Switch_Kick_Fly
  split: BK(23), splitLand: BK(25), payline: BK(23), paylineLand: BK(25), // Full House
  tk13: BK(27),                                                     // Kick 13 (Swordmaster)
  tkPerf: BK(9), tkPerfEnd: BK(11),                                 // Performance (Swordmaster)
  tkSwitch: BK(13),                                                 // Switch_Kick: played on arriving in Kick mode
  tkSwitchAir: BK(14),                                              // Switch_Kick_Fly: the same, in the air
  tkFlare: BC(0),                                                   // Flush_Vertical
};
const TK = { kind: 'melee', range: 2.5, arc: 0.1, magnet: 4, tk: true };
const TK_SHARED = {
  tkDuckL: { anim: 'tkDuckL', kind: 'evade', name: 'Ducking', iframes: 0.35, cancel: 0.4, end: 0.55 },
  tkDuckR: { anim: 'tkDuckR', kind: 'evade', name: 'Ducking', iframes: 0.35, cancel: 0.4, end: 0.55 },
};
// (user: Punch hit too hard: 5 s of mashing Y did 286, second only to Makashi) every damage value x0.7
export const BALROG_ACTIONS = {
  ...TK_SHARED,
  combo1: { ...TK, anim: 'combo1', name: 'Echani', dmg: 4, push: 1, hits: [[0.04, 0.14]], cancel: 0.18, end: 0.42, next: 'combo2', pauseNext: undefined },
  combo2: { ...TK, anim: 'combo2', name: 'Echani', dmg: 4, push: 1, hits: [[0.04, 0.14]], cancel: 0.18, pauseAt: 0.3, end: 0.42, next: 'combo3', pauseNext: 'tkBody1' },
  combo3: { ...TK, anim: 'combo3', name: 'Echani', dmg: 5, push: 1.5, hits: [[0.04, 0.14]], cancel: 0.18, end: 0.42, next: 'combo4', pauseNext: undefined },
  combo4: { ...TK, anim: 'combo4', name: 'Echani Finisher', dmg: 8, push: 7, hits: [[0.02, 0.12]], cancel: 0.3, end: 0.5, next: null, pauseNext: undefined },
  tkBody1: { ...TK, anim: 'tkBody1', name: 'Body Blow', dmg: 6, push: 1, hits: [[0.01, 0.08], [0.28, 0.35]], cancel: 0.42, end: 0.52, next: 'tkBody2' },
  tkBody2: { ...TK, anim: 'tkBody2', name: 'Body Blow', dmg: 6, push: 6, hits: [[0.1, 0.24], [0.27, 0.34]], cancel: 0.42, end: 0.55, next: null, heavyFx: true },
  streak: { name: 'Lothian Hook', ex: undefined, rootScale: 0.6 },              // (user: too long) ~2.5 m with the hit (clips: 2.6 + 2.3 m)
  // (user) the Lothian Hook strikes twice, DMC5 style: Y during the hook = the second strike
  streakSlash: { name: 'Lothian Hook', dmg: 10, push: 4, hits: [[0.02, 0.16]], range: 3, cancel: 0.28, end: 0.42, next: 'tkHook2', nextAnyCmd: true, tk: true, rootScale: 0.5 },
  tkHook2: { ...TK, anim: 'tkHook2', name: 'Lothian Hook', dmg: 11, push: 10, hits: [[0.1, 0.24]], range: 3, cancel: 0.42, end: 0.52, next: null, heavyFx: true },
  // B: Middle Break (user: just one punch; the barrage persists while Dante keeps attacking; no
  // whirlwind, the effect like Niman's Y): one straight punch, then unseen blows keep landing on the
  // target (or the spot ahead) and whoever is next to it, each a flash of light like Niman's phantom
  // cuts (barrage: player.js updateBarrages). The punch recovers fast, so Y and the rest follow
  tkWeave: { ...TK, anim: 'tkWeave', name: 'Middle Break', dmg: 10, push: 2, hits: [[0.02, 0.12]], range: 3, noExceed: true, cancel: 0.2, end: 0.35, magnet: 5,
    barrage: { dur: 1.25, every: 0.15, dmg: 2, r: 1.8, ahead: 2.4 } }, // (user: half as long)
  highRoller: { name: 'Beast Uppercut', dmg: 8, hits: [[0.12, 0.26]], followAt: 0.26, cancel: 0.36, end: 0.5, ex: undefined },
  // lock-on + forward + B: Minimum Dragon; B again (lock-on still held is fine) = Rising Dragon,
  // up into the air with the enemy; B again = Divine Dragon (nextBAny: player.js cancel path)
  tkMinDragon: { ...TK, anim: 'tkMinDragon', name: 'Minimum Dragon', dmg: 15.6, push: 2, hits: [[0.12, 0.26]], cancel: 0.3, end: 0.5, magnet: 5,
    nextB: 'highRollerUp', nextBAny: true },
  highRollerUp: { ...TK, anim: 'highRollerUp', name: 'Rising Dragon', dmg: 31, push: 1, launch: 9.5, launchSelf: 10, hits: [[0.08, 0.45]], cancel: 0.45, end: 1,
    nextB: 'tkDDragon', nextBAny: true, heavyFx: true, whirl: true }, // whirl: the rising whirlwind (player.js startAction)
  tkDDragon: { ...TK, anim: 'tkDDragon', air: true, name: 'Divine Dragon', dmg: 12.1, push: 0.5, hover: 3, hits: [[0.1, 0.9]], speed: 0.5, cancel: 1, end: 1, then: 'tkDDragonEnd' },
  tkDDragonEnd: { ...TK, anim: 'tkDDragonEnd', air: true, name: 'Divine Dragon', dmg: 10.4, push: 1, hover: 2.5, juggle: -6, range: 3,
    hits: [[0.04, 0.12], [0.18, 0.26], [0.32, 0.4], [0.46, 0.54], [0.62, 0.75]], lastMul: 3, cancel: 0.85, end: 0.9, grand: { stop: 0.2, last: true, scale: 0.7 } },
  backFwd: { ...TK, anim: 'tkCork', name: 'Corkscrew Blow', skill: undefined, exByLv: undefined, ex: undefined, dmg: 18, push: 10,
    hits: [[0.08, 0.18], [0.55, 0.62]], range: 3, cancel: 0.66, end: 0.7, next: null, magnet: 6, heavyFx: true },
  air1: { name: 'Aerial Punch', dmg: 8.7, hits: [[0.15, 0.24], [0.27, 0.34]], range: 2.5, cancel: 0.42, end: 0.62, next: 'air2' },
  air2: { pauseNext: undefined, name: 'Aerial Punch Finisher', dmg: 13.9, hits: [[0.3, 0.4]], range: 2.6, push: 6, ...AIR_SLAM, hover: 2, cancel: 0.5, end: 0.7, next: null },
  split: { dmg: 20, name: 'Shocking', ex: undefined, speed: 1, dropAt: 0.85 }, splitLand: { name: 'Shocking' },
  // air B: Cruiser Dive (user: it never hit an enemy in the air): homes in on the target and hits on
  // the way down (Payline's homing and hit window), then the Shocking slam on landing
  payline: { name: 'Cruiser Dive', land: 'splitLand', dmg: 24, range: 2.8, dive: true, diveVel: [12, -14], dropAt: 0.7 }, // (dropAt: as split's)
  // lock-on + back + B: Real Impact (user: impact, pause freeze, impact, impact flying up). The
  // punch lands = the world freezes on the blow while Dante holds the pose; the clip's second
  // burst of motion = the second impact; then the flying uppercut (tkImpactUp): Dante rises with
  // the enemy and the last blow lands in the air. A miss just ends (DMC5: the follow-ups need the
  // first hit). endOnHit / thenOnHit: player.js update; grand.stop per hit window
  // (user: too slow; the first effect fired before the fist landed) the hit opens as the punch
  // reaches full extension (clip 0.465: its motion stops there), not while it is still travelling
  tkImpact: { ...TK, anim: 'tkImpact', name: 'Real Impact', dmg: 27, push: 0.2, hits: [[0.465, 0.52], [0.79, 0.86]], range: 2.8, arc: 0, cancel: 1, end: 0.6,
    endOnHit: 0.87, thenOnHit: 'tkImpactUp', speed: 1.9, magnet: 6, noExceed: true, grand: { stop: [0.4, 0.12], scale: [1, 0.8] } },
  tkImpactUp: { ...TK, anim: 'tkImpactUp', air: true, name: 'Real Impact', dmg: 163, push: 1, launch: 11, launchSelf: 10, hits: [[0.3, 0.6]], range: 3.4, arc: -0.3,
    speed: 0.9, cancel: 1, end: 1, magnet: 4, noExceed: true, grand: { stop: 0.25, scale: 1.6 }, whirl: true },
  tkImpactAir: { ...TK, anim: 'tkImpactAir', air: true, name: 'Real Impact', dmg: 81, push: 10, juggle: -8, hits: [[0.4, 0.62]], range: 3, arc: 0,
    cancel: 0.75, end: 0.9, magnet: 6, heavyFx: true, noExceed: true },
  tkSwitch: { ...TK, anim: 'tkSwitch', name: 'Switch Punch', dmg: 5, push: 3, hits: [[0.04, 0.1], [0.17, 0.22]], cancel: 0.35, end: 0.45 },
  tkSwitchAir: { ...TK, anim: 'tkSwitchAir', air: true, hover: 2, name: 'Switch Punch', dmg: 6, push: 3, hits: [[0.05, 0.13], [0.21, 0.29]], cancel: 0.4, end: 0.55 },
  tkFlare: { ...TK, anim: 'tkFlare', name: 'Flare-Up', dmg: 11, push: 9, hits: [[0.12, 0.24], [0.33, 0.42]], range: 3.6, arc: -1, cancel: 0.5, end: 0.62,
    noExceed: true, heavyFx: true },
};
export const BALROG_KICK_ACTIONS = {
  ...TK_SHARED,
  // (user) kicks hit harder than the punch jabs: slower, so each lands heavier
  // Combo A: Y Y Y = CapoeiraComboK_1-3 (the third the finisher). Combo B: Y Y, pause, Y Y Y Y Y =
  // the two capoeira kicks, then ComboK_1-5 (DMC5: the same first two hits, then five more).
  // One hit per kick (DMC5's counts; user: one sound per press), at each clip's strongest motion peak
  // pauseAfter: the pause may run past the clip's end (player.js)
  combo1: { ...TK, anim: 'combo1', name: 'Combo A', dmg: 16, push: 1, hits: [[0.22, 0.32]], arc: -0.5, cancel: 0.45, end: 0.55, next: 'combo2', pauseNext: undefined },
  // pause: Y pressed (not buffered) once the kick has recovered, from 0.48 of this long clip
  // (~0.15 s after the cancel point). Mashed / buffered presses carry on into Combo A
  combo2: { ...TK, anim: 'combo2', name: 'Combo A', dmg: 16, push: 1, hits: [[0.31, 0.4]], arc: -0.5, cancel: 0.42, pauseAt: 0.48, end: 0.7,
    next: 'combo3', pauseNext: 'tkK1', pauseAfter: true },
  combo3: { ...TK, anim: 'combo3', name: 'Combo A Finisher', dmg: 30, push: 8, hits: [[0.31, 0.4]], arc: -0.5, range: 2.8,
    cancel: 0.5, end: 0.6, next: null, pauseNext: undefined, heavyFx: true },
  tkK1: { ...TK, anim: 'tkK1', name: 'Combo B', dmg: 11.4, push: 1, hits: [[0.08, 0.17]], cancel: 0.52, end: 0.62, next: 'tkK2' },
  tkK2: { ...TK, anim: 'tkK2', name: 'Combo B', dmg: 8.5, push: 1, hits: [[0.32, 0.4]], cancel: 0.42, end: 0.6, next: 'tkK3' },
  tkK3: { ...TK, anim: 'tkK3', name: 'Combo B', dmg: 8.5, push: 1, hits: [[0.2, 0.28]], cancel: 0.55, end: 0.65, next: 'tkK4' },
  tkK4: { ...TK, anim: 'tkK4', name: 'Combo B', dmg: 8.5, push: 2, hits: [[0.26, 0.35]], cancel: 0.45, end: 0.6, next: 'tkK5' },
  tkK5: { ...TK, anim: 'tkK5', name: 'Combo B Finisher', dmg: 19.9, push: 9, hits: [[0.17, 0.27]], range: 2.8, cancel: 0.4, end: 0.55, next: null, heavyFx: true },
  // lock-on + back + B: Flint Wheel, the backflip kick
  tkBackflip: { ...TK, anim: 'tkBackflip', name: 'Flint Wheel', dmg: 17, push: 5, launch: 6, hits: [[0.12, 0.26]], range: 2.6, arc: -0.3, iframes: 0.3,
    cancel: 0.45, end: 0.55, heavyFx: true },
  // B: Break Spiral, the capoeira spin; B again = more spins, then the finishing kicks
  tkSpiral: { ...TK, anim: 'tkCapB', name: 'Break Spiral', dmg: 3.4, push: 1, arc: -1, range: 2.8, hits: [[0.03, 0.08], [0.18, 0.23], [0.36, 0.41], [0.51, 0.56]],
    cancel: 0.6, end: 0.9, nextB: 'tkSpiralLoop', magnet: 5 },
  tkSpiralLoop: { ...TK, anim: 'tkCapBLoop', name: 'Break Spiral', dmg: 3.4, push: 1, arc: -1, range: 2.8, hits: [[0.08, 0.13], [0.23, 0.28], [0.31, 0.36], [0.41, 0.46]],
    cancel: 0.5, end: 1, nextB: 'tkSpiralLoop', then: 'tkCapBEnd', maxLoops: 3 },
  streak: { ...TK, anim: 'tkWhirl', name: 'Whirlwind Kick', dmg: 12, push: 3, hits: [[0.14, 0.22], [0.29, 0.35], [0.4, 0.46]], range: 2.8, arc: -1,
    cancel: 0.5, end: 0.6, then: null, rootScale: undefined, trail: false, ex: undefined, magnet: 6 },
  highRoller: { name: 'Updraft', dmg: 23.5, launch: 8, hits: [[0.27, 0.4]], followAt: 0.4, cancel: 0.45, end: 0.6, ex: undefined },
  backFwd: { ...TK, anim: 'tkCapB', name: 'Capoeira Spin', skill: undefined, exByLv: undefined, ex: undefined, dmg: 3.4, push: 1, arc: -1, range: 2.8,
    hits: [[0.03, 0.08], [0.18, 0.23], [0.36, 0.41], [0.51, 0.56]], cancel: 1, end: 0.9, then: 'tkCapBLoop', next: null, magnet: 5 },
  tkCapBLoop: { ...TK, anim: 'tkCapBLoop', name: 'Capoeira Spin', dmg: 3.4, push: 1, arc: -1, range: 2.8, hits: [[0.08, 0.13], [0.23, 0.28], [0.31, 0.36], [0.41, 0.46]],
    cancel: 1, end: 1, thenHeld: 'tkCapBLoop', then: 'tkCapBEnd', maxLoops: 3 },
  tkCapBEnd: { ...TK, anim: 'tkCapBEnd', name: 'Capoeira Spin Finisher', dmg: 2.6, push: 2, arc: -1, range: 2.8,
    hits: [[0, 0.04], [0.06, 0.09], [0.1, 0.13], [0.15, 0.18], [0.22, 0.25], [0.28, 0.31], [0.36, 0.39], [0.44, 0.47], [0.52, 0.55], [0.57, 0.6]],
    cancel: 0.65, end: 0.7, next: null },
  air1: { name: 'Firestorm', dmg: 12.8, hits: [[0.14, 0.2], [0.26, 0.31]], range: 2.6, cancel: 0.4, end: 0.6, next: null },
  split: { dmg: 20, name: 'Full House', ex: undefined, speed: 1, dropAt: 0.8 }, splitLand: { name: 'Full House' },
  // air Y: Friction, the homing dive kick (Payline's homing onto the lock-on / the enemy ahead)
  payline: { dmg: 17, name: 'Friction', land: 'splitLand', dive: true, diveVel: [14, 3] }, // Payline's own arc: out at the target, not straight down (user)
  // Kick 13: thirteen kicks (the clip's 13 strongest motion peaks), the last one the finisher
  tk13: { ...TK, anim: 'tk13', name: 'Pyromania', dmg: 15.6, push: 0.6, arc: -0.3, range: 2.8, noExceed: true, cancel: 1, end: 0.7, magnet: 6, // native speed (user: 1.6x was too fast)
    hits: [[0.05, 0.07], [0.12, 0.14], [0.145, 0.16], [0.165, 0.18], [0.2, 0.22], [0.225, 0.24], [0.29, 0.31], [0.315, 0.33], [0.34, 0.36],
      [0.38, 0.4], [0.405, 0.42], [0.47, 0.49], [0.62, 0.66]] },
  // (user) flared by 80% of the dance and cancellable from there; left alone it plays on into the finish
  tkPerf: { ...TK, anim: 'tkPerf', name: 'Heat Up', dmg: 7, push: 0.8, arc: -1, range: 2.8, noExceed: true, cancel: 0.8, flareAt: 0.8, end: 1, then: 'tkPerfEnd', magnet: 6,
    hits: [[0.1, 0.14], [0.35, 0.39], [0.41, 0.45], [0.49, 0.53], [0.57, 0.61], [0.68, 0.72], [0.89, 0.93]] },
  tkPerfEnd: { ...TK, anim: 'tkPerfEnd', name: 'Heat Up', dmg: 13, push: 8, arc: -1, range: 3, noExceed: true, cancel: 0, end: 0.85,
    hits: [[0.09, 0.13], [0.18, 0.22], [0.43, 0.47], [0.56, 0.6]], heavyFx: true },
  tkSwitch: { ...TK, anim: 'tkSwitch', name: 'Switch Kick', dmg: 12, push: 4, hits: [[0.02, 0.1]], cancel: 0.4, end: 0.6 },
  tkSwitchAir: { ...TK, anim: 'tkSwitchAir', air: true, hover: 2, name: 'Switch Kick', dmg: 12, push: 4, hits: [[0.13, 0.22], [0.24, 0.32]], cancel: 0.4, end: 0.55 },
  tkFlare: { ...TK, anim: 'tkFlare', name: 'Flare-Up', dmg: 20, push: 9, hits: [[0.12, 0.2], [0.3, 0.36]], range: 3.6, arc: -1, cancel: 0.45, end: 0.6,
    noExceed: true, heavyFx: true },
};

// ---------- Vergil (DMC5 pl0800): two styles, Yamato and Force Edge (no Beowulf) ----------
// assets/vergil_dmc5.json, built with --mirror like Dante (Yamato hand -> mount 55). Bank
// indices: scratchpad vergil_catalog.txt. Unlisted actions keep Nero's clips (strafes etc).
const VB = (bank, clip) => ({ bank: 'vergil_' + bank, clip });
export const VERGIL_BINDINGS = {
  idle: VB('basic', 0), walk: VB('move', 0), run: VB('move', 10),     // Idle_Normal / Walk / Run_Loop
  // lock-on walk: Vergil's own strafes (Strafe_0_FL / 180_BL / 270_FL / 90_FR), not Nero's drawn-gun ones (user)
  strafeF: VB('move', 35), strafeB: VB('move', 38), strafeL: VB('move', 39), strafeR: VB('move', 36),
  jump: VB('basic', 6), jumpFwd: VB('basic', 6), jumpBack: VB('basic', 15),
  jump2: VB('basic', 20),                                             // no 2nd jump clip of his own: Jump_Enemystep_Fly
  rollL: VB('basic', 31), rollR: VB('basic', 30),                      // Evade_Right / _Left (mirrored)
  // Trick: one forward dash clip (Trick_Start); actions turn its root motion (rootYaw)
  trickF: VB('basic', 46), trickB: VB('basic', 46), trickL: VB('basic', 46), trickR: VB('basic', 46),
  airTrick: VB('basic', 42),                                           // Trick_Up
  groundTrick: VB('basic', 45),                                        // Trick_Down_Landing: appears on the ground
  trickUp: VB('basic', 42), trickDown: VB('basic', 44), trickDownLand: VB('basic', 45), // Trick_Up / Trick_Down_Air / _Landing
  hurt: VB('damage', 0),                                               // Damage_Common
  knockdown: VB('damage', 14),                                         // Damage_Away_Fly
  air1: VB('yamato', 18), air2: VB('yamato', 19), air3: VB('yamato', 20), // YMT_Aerialrave_A_1..3
  vAirB1: VB('yamato', 21), vAirB2: VB('yamato', 22),                 // YMT_Aerialrave_B_1, _2 (the delayed branch)
};
export const YAMATO_BINDINGS = {
  battleIdle: VB('yamato', 0),                                         // YMT_Idle_Battle
  // YMT_Walk / Jog / Run / Dash_Loop (3-6) are upper-body layers (identity hips + legs): played
  // alone they T-pose. Plain walk / run instead, blade carried level (stick.js levelBlade)
  walkBattle: null, runBattle: null,
  // by request: Y Y = iaido hilt A1, A2, then Y Y = Combo B (default); Y Y (pause) Y = A3
  combo1: VB('yamato', 7), combo2: VB('yamato', 8),                   // YMT_ComboA_1, _2 (iaido hilt)
  vComboB1: VB('yamato', 10), vComboB2: VB('yamato', 11),             // YMT_ComboB_1, _2
  vComboA3: VB('yamato', 9),                                           // YMT_ComboA_3
  vComboC1: VB('yamato', 12), vComboCLoop: VB('yamato', 13), vComboCFin: VB('yamato', 14), // YMT_ComboC_Start / _Loop / _Finish
  voidSlash: VB('yamato', 42),                                         // YMT_Spaceslash (Void Slash)
  streakStart: VB('yamato', 38), streak: VB('yamato', 40),            // Rapidslash_Start / _Finish
  highRoller: VB('yamato', 36), highRollerUp: VB('yamato', 37),       // Upperslash / _Jump
  risingStar: VB('yamato', 41),                                        // YMT_Risingstar (held Rapid Slash that connects)
  split: VB('yamato', 23), splitLand: VB('yamato', 25),               // Divingslash_Start / _Finish
  payline: VB('yamato', 23), paylineLand: VB('yamato', 25),
};
export const FORCEEDGE_BINDINGS = {
  battleIdle: VB('forceedge', 0),                                      // FE_Idle_Battle
  walkBattle: null, runBattle: null,                                   // as before: plain walk / run
  combo1: VB('forceedge', 3), combo2: VB('forceedge', 4), combo3: VB('forceedge', 5), // FE_ComboA_1..3
  vComboB1: VB('forceedge', 6),                                        // FE_ComboB_1
  feDrive: VB('forceedge', 32),                                        // FE_Drive (lock, back-forward Y)
  feOD: VB('forceedge', 33), feODHold: { ...VB('forceedge', 34), loop: true }, feODFin: VB('forceedge', 35), // FE_OverDrive_Start / _Loop / _Finish
  feB2: VB('forceedge', 7), feB2Loop: VB('forceedge', 8),            // FE_ComboB_2_Start / _Loop (the thrusts)
  feB3: VB('forceedge', 10), feB3Loop: VB('forceedge', 11), feB3Fin: VB('forceedge', 12), // FE_ComboB_3_Start / _Loop / _Finish (the spin)
  streakStart: VB('forceedge', 23), streak: VB('forceedge', 25),      // FE_Stinger_Start / _Finish
  feMS: VB('forceedge', 26), feMSLoop: VB('forceedge', 27), feMSFin: VB('forceedge', 28), // FE_Millionstab_Start / _Loop / _Finish
  highRoller: VB('forceedge', 14), highRollerUp: VB('forceedge', 15), // FE_Hightime / _Jump
  split: VB('forceedge', 16), splitLand: VB('forceedge', 18),         // FE_Helmbreaker_Start / _Finish
  payline: VB('forceedge', 16), paylineLand: VB('forceedge', 18),
};
// shared Vergil moves (Trick dash, Air Trick, aerial rave); hit windows from blade-tip peaks
export const VERGIL_ACTIONS = {
  trickF: { anim: 'trickF', kind: 'evade', name: 'Trick', iframes: 0.4, cancel: 0.5, end: 0.8 },
  trickB: { anim: 'trickB', kind: 'evade', name: 'Trick', iframes: 0.4, cancel: 0.5, end: 0.8, rootYaw: Math.PI },
  trickL: { anim: 'trickL', kind: 'evade', name: 'Trick', iframes: 0.4, cancel: 0.5, end: 0.8, rootYaw: Math.PI / 2 },
  trickR: { anim: 'trickR', kind: 'evade', name: 'Trick', iframes: 0.4, cancel: 0.5, end: 0.8, rootYaw: -Math.PI / 2 },
  airTrick: { anim: 'airTrick', kind: 'evade', name: 'Air Trick', air: true, teleport: true, iframes: 0.3, cancel: 0.5, end: 1 },
  // lock-on + B (user: not on top of the enemy): the Trick to the ground in front of the target
  groundTrick: { anim: 'groundTrick', kind: 'evade', name: 'Trick', teleport: true, ground: true, iframes: 0.35, cancel: 0.3, end: 0.45 },
  // DMC5's tricks: B (no stick) = Trick Up, straight up (in the air, once per jump); lock-on back,
  // forward + B in the air = Trick Down, straight down to the floor (player.js startAction)
  trickUp: { anim: 'trickUp', kind: 'evade', name: 'Trick Up', trickUp: true, iframes: 0.3, cancel: 0.3, end: 0.5 },
  trickDown: { anim: 'trickDown', kind: 'evade', name: 'Trick Down', air: true, trickDown: true, iframes: 0.4, cancel: 1, end: 1, landTo: 'trickDownLand' },
  trickDownLand: { anim: 'trickDownLand', kind: 'evade', name: 'Trick Down', cancel: 0.3, end: 0.45 },
  // juggle 5.5 (base 3.5): the enemy stays up through the pause before Aerial Rave B (as Nero's)
  air1: { dmg: 8, name: 'Aerial Rave', hits: [[0.08, 0.2]], cancel: 0.35, end: 0.6, juggle: 5.5 },   // 64 f, slash 0.12
  // (user: Vergil gets Nero's Roulette Spin too) in the air Y, Y, pause, Y = DMC5's Aerial Rave B:
  // B_1 a spin of three cuts rising with the enemy (syncLaunch), Y again = B_2
  air2: { dmg: 8, name: 'Aerial Rave', hits: [[0.1, 0.2]], cancel: 0.35, end: 0.6, juggle: 5.5,
    pauseAt: 0.34, pauseNext: 'vAirB1', pauseAfter: true, pauseWin: 1.2 },    // 78 f, 0.13
  vAirB1: { anim: 'vAirB1', kind: 'melee', air: true, name: 'Aerial Rave B', dmg: 7, hits: [[0.13, 0.19], [0.22, 0.28], [0.3, 0.37]], lastMul: 1.4,
    range: 3.2, arc: -1, push: 0.3, launch: 6, syncLaunch: true, vReach: 3.5, hover: 2.5, cancel: 0.45, end: 0.65, next: 'vAirB2', magnet: 5 }, // 95 f, 0.16 / 0.25 / 0.33
  vAirB2: { anim: 'vAirB2', kind: 'melee', air: true, name: 'Aerial Rave B', dmg: 9, hits: [[0.09, 0.15], [0.24, 0.3]], lastMul: 1.5,
    range: 3, arc: 0, push: 4, juggle: 4, lastJuggle: AIR_SLAM.juggle, slam: AIR_SLAM.slam, hover: 2.5, cancel: 0.45, end: 0.6, next: null, magnet: 5 },                                         // 78 f, 0.12 / 0.27
  air3: { dmg: 12, name: 'Aerial Rave', hits: [[0.03, 0.24]], cancel: 0.45, end: 0.7, ...AIR_SLAM },  // 73 f, 0.05 / 0.19
};
// ---------- V (DMC5 pl0200): Vergil's Niman form, double-tap D-pad up ----------
// assets/v_dmc5.json (tools/dmc5_v_filter.py + dmc5_retarget.py --mirror: V's cane hand is his
// right, like Dante's sword hand). Indices = the FILTERED sets (scratchpad v_banks.txt).
// Y = spectral saber cuts at the target, X = Force lightning, hold X = Griffon Thunder (familiars.js;
// no familiars shown, user), cast on the move; Final Attack (def.execute) finishes stunned enemies.
// The cane is the Yamato hilt with the blade never lit (stick.js cane).
const VV = (bank, clip) => ({ bank: 'v_' + bank, clip });
export const V_BINDINGS = {
  idle: VV('basic', 0), battleIdle: VV('battle', 0), walk: VV('move', 0), run: VV('move', 10),
  walkBattle: null, runBattle: null,
  jump: VV('basic', 4), jumpFwd: VV('basic', 12), jumpBack: VV('basic', 14),
  jump2: VV('basic', 9),                                              // Jump_Vertical_2ndjump_Success
  rollL: VV('basic', 31), rollR: VV('basic', 30),                     // Evade_Right / _Left (mirrored)
  strafeF: VV('move', 52), strafeB: VV('move', 55), strafeL: VV('move', 56), strafeR: VV('move', 53),
  hurt: VV('damage', 0), knockdown: VV('damage', 14),                 // Damage_Common / Damage_Away_Fly
  // commands (gesture peaks: Order_F 0.14, Order_L / _R ~0.14, Summon_Shadow 0.06, Order_U 0.17)
  combo1: VV('battle', 41), combo2: VV('battle', 44), combo3: VV('battle', 7),
  vSpike: VV('battle', 17), vLaunch: VV('battle', 42), vAirCmd: VV('battle', 19),
  vGriffon: VV('battle', 9), vGriffonAir: VV('battle', 12),           // Summon_Gryphon (gesture 0.06)
  vFinal: VV('battle', 21), vFinalAir: VV('battle', 27),              // Final_Attack: cane stab at 0.09
  // Final_Attack_Hit (300 f): DMC5's kill once the stab connects: V flips up, drives the blade down (~0.19), lands,
  // twirls it and poses. Sped up: the whole clip is 5 s
  vFinalKill: { ...VV('battle', 22), speed: 1.3 },
  // Royal Fork: DMC5 has no clip of that name for V; Order_R-Hand_D, the cane pointed at the floor, slowed so the
  // point comes as the hanging sabers fall (familiars.js royalFork)
  vFork: { ...VV('battle', 43), speed: 0.9 },
  vNightmare: VV('special', 0),                                        // DT_Start (gesture 0.09)
  // V has no shooting poses: the gun button calls Griffon instead
  shoot: VV('battle', 9), shootAir: VV('battle', 12), lockAim: VV('battle', 0),
};
// Y / X never start actions in this style: player.js updateNimanInput casts them on release
// (familiars.js). The only full-body move is the cane finisher:
export const NIMAN_ACTIONS = {
  // Final Attack (B, player.js startFromInput): V appears in front of the target and thrusts. On an enemy his
  // attacks have stunned (stalemate.js) it is DMC5's kill instead (user: "the actual finisher"), vFinalKill
  backFwd: { anim: 'vFinal', kind: 'melee', name: 'Final Attack', skill: undefined, exByLv: undefined, ex: undefined, teleport: true, ground: true, trickDist: 2,
    dmg: 10, hits: [[0.06, 0.14]], range: 2.6, arc: 0, push: 6, heavyFx: true, cancel: 0.3, end: 0.45, next: null, magnet: 0, noExceed: true },
  // execute: the hit that ends a stunned enemy, as the blade comes down; untouchable while it plays
  // Royal Fork's gesture (the hits are familiars.js royalFork)
  vRoyalFork: { anim: 'vFork', kind: 'melee', name: 'Royal Fork', skill: undefined, exByLv: undefined, ex: undefined, dmg: 0, hits: [], range: 0, arc: 0, push: 0,
    iframes: 1.6, cancel: 0.45, end: 0.55, next: null, magnet: 0, noExceed: true },
  vFinalKill: { anim: 'vFinalKill', kind: 'melee', name: 'Final Attack', skill: undefined, exByLv: undefined, ex: undefined, teleport: true, ground: true, trickDist: 2, stopAt: 1.7, // the kill's lunge stops short of the body (user)
    dmg: 14, hits: [[0.05, 0.09], [0.17, 0.23]], range: 3, arc: -1, push: 0, lastPush: 2, execute: true, heavyFx: true, hitPause: 0.09, iframes: 2, cancel: 0.42, end: 0.5, next: null, magnet: 0, noExceed: true },
};
// finishers end right after their last hit; their sheathing tails (sheath: [from, at], clip
// progress) play on after `end`, cancellable by the stick or any press (player.js), and the blade
// retracts into the scabbard in step (stick.js), user: the retract IS Yamato's sheathing. `at` is
// where each clip's arms match YMT_Noutou_ArmOnly (vergil_yamato 45) at its click into the
// scabbard (its frame ~21), not its relaxed last frame (that was too late: blade still out with the
// hilt already at the hip)
// three-round blaster rifle burst: Force Edge's gun, and Yamato's when Force powers are off
const RIFLE = { shoot: { name: 'Blaster Rifle', shots: [0.05, 0.12, 0.19], dmg: 3.5, cooldown: 0.45, push: 0.4, juggle: 1.6, cancel: 0.4, end: 0.55 },
  shootAir: { name: 'Blaster Rifle', shots: [0.05, 0.12, 0.19], dmg: 3.5, cooldown: 0.45, push: 0.4, juggle: 1.6, cancel: 0.45, end: 0.7 } };
// (user: Yamato's gun button = Summoned Swords (tap) / sword shield (hold), player.js, with Force
// powers; without them (soldier, or the free play switch) it falls back to the rifle burst)
export const YAMATO_ACTIONS = {
  ...RIFLE,
  // A1 / A2 are swung by DMC5's scabbard hand: offhand = hilt held backhand in that hand, blade off,
  // so light damage; the lit-blade swings after them hit hard
  // By request: Y Y = iaido A1, A2 (hilt strikes), then Y Y = Combo B (the default; much heavier,
  // heavyFx = KOTOR flare cut burst on each hit, main.js onHit); Y Y (pause) Y = A3 finisher
  // (user) the pause combos pay for the wait: Y Y Y Y = the normal damage (128 in all), Y Y (pause) Y more, Y Y Y
  // (pause) Y Y Y... the most. The A3 cut was 40 (49 in all), the flurry 6 / 4 / 9 (164): waiting earned less than mashing.
  // (user: scale to DMC5, then every style on one scale) DMC5's own damage for each move x 48/140 / 1.15 (the scale above
  // ACTIONS; Makashi's x1.15 taken back out; bkbrent.com/dmc5/vergil, Concentration Lv2): Combo A 187 -> Y Y Y Y 56,
  // Combo B 292 -> Y Y (pause) Y 87, Combo C 356+ -> 108 with the whole flurry, Rapid Slash 142 -> 42, Void Slash 175 -> 52,
  // Upper Slash 56 -> 16.6, Rising Star 93 -> 28, Aerial Rave A 143 -> 43, Aerial Rave B 281 -> 84 (with the two cuts
  // before it), Aerial Cleave 206 -> 61
  // (user, later: too low next to Dante) the form's x1.15 is x1.5 now, so all of these land x1.3 of that; Helm Splitter's base
  // is cut to keep DMC5's own
  combo1: { name: 'Yamato (hilt)', offhand: true, dmg: 1.7, push: 1, hits: [[0.1, 0.24]], cancel: 0.22, end: 0.5, next: 'combo2', pauseNext: undefined }, // 83 f, 0.14
  combo2: { name: 'Yamato (hilt)', offhand: true, dmg: 2.2, push: 1.2, hits: [[0.06, 0.17]], cancel: 0.18, pauseAt: 0.3, end: 0.42, next: 'vComboB1', pauseNext: 'vComboA3' }, // 106 f, 0.09
  // (user) Y Y Y, pause, Y Y Y...: Combo C, the flurry (pauseAfter: the pause may run past the end)
  // (user: the pause before Combo C waited too long) cancel as the hit ends, pause from ~0.15 s later
  vComboB1: { anim: 'vComboB1', kind: 'melee', name: 'Combo B', dmg: 9.6, push: 2, hits: [[0.02, 0.07], [0.08, 0.14]], range: 3.0, arc: 0.1, cancel: 0.15, pauseAt: 0.19, end: 0.3,
    next: 'vComboB2', pauseNext: 'vComboC1', pauseAfter: true, magnet: 4, heavyFx: true },
  // Combo C: YMT_ComboC_Start, the Loop for as long as Y keeps coming (5 cuts a loop), the Finish
  vComboC1: { anim: 'vComboC1', kind: 'melee', name: 'Combo C', dmg: 5.2, push: 0.5, hits: [[0.3, 0.5]], range: 3.0, arc: -0.3, cancel: 1, end: 1, then: 'vComboCLoop', magnet: 4 },
  vComboCLoop: { anim: 'vComboCLoop', kind: 'melee', name: 'Combo C', dmg: 3, push: 0.3, range: 3.0, arc: -0.3, cancel: 0.8, end: 1, next: 'vComboCLoop', then: 'vComboCFin', maxLoops: 3, magnet: 4,
    hits: [[0.01, 0.09], [0.22, 0.3], [0.43, 0.51], [0.64, 0.72], [0.85, 0.93]] },
  vComboCFin: { anim: 'vComboCFin', kind: 'melee', name: 'Combo C Finisher', dmg: 7, push: 9, range: 3.2, arc: -0.3, hits: [[0.07, 0.13], [0.17, 0.23], [0.49, 0.56]], lastMul: 3,
    cancel: 0.62, end: 0.7, sheath: [0.6, 0.7], next: null, magnet: 4, heavyFx: true },
  // (user) no extra slash after the finisher: the clip's later swing (0.45) is cut, the move ends after the first two
  vComboB2: { anim: 'vComboB2', kind: 'melee', name: 'Combo B Finisher', dmg: 13.1, push: 8, hits: [[0, 0.06], [0.12, 0.18]], lastMul: 1.5, range: 3.3, arc: 0.1, cancel: 0.24, end: 0.28,
    sheathAt: 0.56, sheath: [0.62, 0.74], next: null, magnet: 4, heavyFx: true }, // after it, straight to the clip's own sheathing
  // Void Slash (lock, back-forward Y): one huge cut (blade-tip peak 0.21 of 210 f; after 0.5 he
  // only sheathes) that splits the space in front: wide reach, voidSlashFx at the cut
  backFwd: { anim: 'voidSlash', kind: 'melee', name: 'Void Slash', skill: undefined, exByLv: undefined, dmg: 52, hits: [[0.19, 0.27]], range: 5.5, arc: -0.2, push: 5,
    cancel: 0.5, end: 0.55, sheath: [0.42, 0.53], next: null, magnet: 6, heavyFx: true, fxAt: 0.2, fx: 'voidSlash' },
  // Y Y (pause) Y (user): the last Y is ONE big slash with the flare (yamatoFinishFx). Motion
  // profile of YMT_ComboA_3: the big swing peaks at 0.125-0.15, a second smaller one at 0.3-0.35;
  // the action ends before that second one, so only the big cut shows. That second one brings the
  // blade back to the scabbard, the hands meet there at 0.62: the blade slides in from 0.5 (user: at
  // 0.29 it was gone before the hand came back; as Upper Slash)
  vComboA3: { anim: 'vComboA3', kind: 'melee', name: 'Yamato Finisher', dmg: 83, push: 9, hits: [[0.11, 0.19]], range: 3.0, arc: 0.1, cancel: 0.24, end: 0.28, sheath: [0.5, 0.63], next: null, magnet: 4,
    fxAt: 0.13, fx: 'yamatoFinish' }, // 180 f
  // Rapid Slash dashes THROUGH the target (through: no body blocking, a fixed dash past it, hits
  // all around along the way) and leaves a spectral streak
  // (trail: false, dashTrail: false, no zigzag: no streak and no zig-zag cuts along the dash, user: remove Makashi's trail in
  // Rapid Slash; the blade's own swing trail stays, user)
  // heldLaunch (user, as in DMC5): Y still held on reaching the target = no pass-through, it becomes
  // Rising Star, DMC5's own follow-up (only when the dash connects): the enemy goes up and Vergil
  // with it (player.js updateDash)
  streak: { name: 'Rapid Slash', through: true, rootScale: 0, trail: false, dashTrail: false, dmg: 7.4, hits: [[0, 1]], range: 2.4, arc: -1, push: 0.3, heldLaunch: true },
  streakSlash: { name: 'Rapid Slash', through: true, rootScale: 0, dashTrail: false, dmg: 17.4, hits: [[0, 0.2], [0.48, 0.56]], range: 2.6, arc: -1, push: 0.5, cancel: 1, end: 0.57, sheath: [0.58, 0.68], heldLaunch: true }, // 143 f
  // Rising Star (YMT_Risingstar, 106 f: slash peaks 0.12, 0.25-0.34; its root rises ~1 m and ends in
  // the air): the rising cuts launch, launchSelf carries Vergil up after the enemy; the aerial rave
  // can follow from the cancel point
  // syncLaunch (user: Vergil ended below the enemy, no follow-up): he rises with each launching cut
  // to the same height as the enemy (player.js meleeHits), instead of jumping as the move starts
  risingStar: { anim: 'risingStar', kind: 'melee', name: 'Rising Star', dmg: 11.3, push: 0.5, launch: 10.5, lastLaunch: 11, syncLaunch: true, hits: [[0.08, 0.16], [0.22, 0.36]],
    lastMul: 1.5, range: 3, arc: 0, cancel: 0.42, end: 0.55, magnet: 4, heavyFx: true },
  highRoller: { name: 'Upper Slash', dmg: 16.6, hits: [[0.08, 0.16]], followAt: 0.2, cancel: 0.35, end: 0.5, sheath: [0.5, 0.62] }, // 179 f, 0.11
  highRollerUp: { name: 'Upper Slash' },
  split: { name: 'Helm Splitter', dmg: 46.8, speed: 1.3, dropAt: 0.75 }, splitLand: { name: 'Helm Splitter', sheath: [0.48, 0.6] }, // (user: its sheathing did not play) hands together at 0.6 of 143 f
  payline: { name: 'Helm Splitter', land: 'splitLand', dmg: 43 },
  // the aerial rave is Vergil's (VERGIL_ACTIONS, Force Edge's too): Yamato's own damage on top
  air1: { dmg: 12.2 }, air2: { dmg: 12.2 }, air3: { dmg: 18.3 }, vAirB1: { dmg: 8.7 }, vAirB2: { dmg: 11.8 },
};
export const FORCEEDGE_ACTIONS = {
  // blaster rifle: a three-round burst per press (replaces the repeating blaster)
  ...RIFLE,
  // (user: Juyo hit softer than the other styles) its swings are long, so it landed fewer hits: 5 s of mashing Y did
  // 208 against Makashi's 299. Base damage raised by about 80% (Combo A 6 -> 11 a cut, Combo B likewise)
  // (user, later: too low again once on DMC5's scale: 21 damage a second mashing Y, Ataru 56) the form's x1.4 -> x2.1, and Combo A
  // x1.4, Combo B x2 on top of it. Drive, Over Drive and Helm Breaker, strong already, keep what they did (their base cut)
  // two blades: A1 and A2 each land two hits (slash peaks 0.12 / 0.25 and 0.03 / 0.14)
  // noOffTrail (user): Combo A swings Force Edge alone, no trail off the Yamato hand
  combo1: { name: 'Force Edge', noOffTrail: true, dmg: 4.7, hits: [[0.08, 0.17], [0.21, 0.3]], cancel: 0.32, pauseAt: 0.42, end: 0.5, next: 'combo2', pauseNext: 'vComboB1' }, // 136 f
  combo2: { name: 'Force Edge', noOffTrail: true, dmg: 4.7, hits: [[0.01, 0.08], [0.11, 0.2]], cancel: 0.24, pauseAt: 0.36, end: 0.48, next: 'combo3', pauseNext: 'vComboB1' }, // 133 f
  // (user) the last cut of Combo A hits harder, with the heavy-hit flash (lastHeavy), and Vergil holds the pose
  // after it as in DMC5: no new attack until 0.55 (was 0.3)
  combo3: { name: 'Force Edge Finisher', noOffTrail: true, dmg: 11, push: 9, hits: [[0.01, 0.06], [0.2, 0.28]], lastMul: 1.8, lastHeavy: true, cancel: 0.55, end: 0.62, next: null, pauseNext: undefined }, // 108 f
  // Drive (lock, back-forward Y): FE_Drive's two quick swings (blade peaks 0.17 and 0.3), then (user: the last, slow
  // horizontal drive was missing) the Over Drive: its wind-up and FE_OverDrive_Finish, the slow horizontal cut (the
  // hand sweeps across at chest height, 0.13-0.2). Y held through the wind-up charges it first, as before. (The old
  // third wave at 0.69 of FE_Drive came in its recovery, with no swing: user, a stray drive)
  backFwd: { anim: 'feDrive', kind: 'melee', name: 'Drive', skill: undefined, exByLv: undefined, noClose: true, dmg: 6.27, hits: [[0.15, 0.2], [0.28, 0.33]], range: 2.8, arc: 0.1, push: 3,
    waves: [[0.17, 1], [0.3, 1.2]], waveDmg: 10.8, cancel: 0.36, end: 0.36, next: null, magnet: 6, then: 'feOD' },
  // the wind-up (played fast), the held pose charging up to 2 levels while Y stays held (chargeHold, as Dante's
  // readied Drive), then the horizontal cut: one wide flat wave that crawls forward (DriveWave flat), bigger per
  // charge level (chargeWave: player.js fireWave). (user: it is strong, so a long pause after it)
  feOD: { anim: 'feOD', kind: 'melee', name: 'Over Drive', hits: [], range: 3, speed: 1.6, cancel: 1, end: 1, then: 'feODHold', driveStart: true, noExceed: true, magnet: 6, noClose: true },
  feODHold: { anim: 'feODHold', kind: 'melee', name: 'Over Drive', hits: [], range: 3, cancel: 1, end: 1, chargeHold: true, then: 'feODFin', noExceed: true, magnet: 6, noClose: true },
  feODFin: { anim: 'feODFin', kind: 'melee', name: 'Over Drive', noClose: true, dmg: 5.53, hits: [[0.13, 0.21]], range: 3.4, arc: -0.3, push: 8, waves: [[0.16, 1.8, 'flat']], waveDmg: 5.53,
    chargeWave: true, cancel: 0.58, end: 0.62, next: null, noExceed: true, magnet: 6, heavyFx: true },
  // Y Y (pause) Y finisher (user: like Yamato's): ONE big slash with the flare. Motion profile of
  // FE_ComboB_1: the big swing peaks at 0.1-0.125, a second smaller one at 0.45-0.55; the action
  // ends before that second one
  vComboB1: { anim: 'vComboB1', kind: 'melee', name: 'Combo B', dmg: 12.6, hits: [[0.09, 0.16]], range: 3.0, arc: 0.1, push: 6, cancel: 0.17, end: 0.3, next: 'feB2', magnet: 4,
    fxAt: 0.11, fx: 'yamatoFinish' }, // 204 f
  // (user) then Y Y Y Y Y: FE_ComboB_2, the rapid forward thrusts (the Loop for as long as Y keeps
  // coming, at most maxLoops), then the spin (FE_ComboB_3: its root turns a full circle a loop) and
  // its finish. (user: the gap after the dual-blade slash was too long: the slash cancels as its
  // hit ends, the thrusts' wind-up plays fast)
  feB2: { anim: 'feB2', kind: 'melee', name: 'Combo B', dmg: 4, push: 0.5, hits: [[0.75, 0.9]], range: 3.0, arc: 0.1, speed: 1.8, cancel: 1, end: 1, then: 'feB2Loop', magnet: 5 },
  feB2Loop: { anim: 'feB2Loop', kind: 'melee', name: 'Combo B', dmg: 3.8, push: 0.4, hits: [[0.12, 0.22], [0.56, 0.66]], range: 3.0, arc: 0.1, cancel: 0.75, end: 1,
    next: 'feB2Loop', then: 'feB3', maxLoops: 3, loopEnd: 'feB3', magnet: 5 },
  // (user) the spin rises off the floor (launchSelf), and its cuts lift enemies with it. (user: higher, the blade
  // still went through the floor) 9 m/s up (was 6: 0.7 m, back down before the loops), each loop pushes up again
  // and the finish too, so it stays clear of the floor to the end
  feB3: { anim: 'feB3', kind: 'melee', name: 'Combo B Spin', dmg: 4, push: 1, launch: 3, launchSelf: 9, hits: [[0.1, 0.9]], range: 3.2, arc: -1, cancel: 1, end: 1, then: 'feB3Loop' },
  feB3Loop: { anim: 'feB3Loop', kind: 'melee', name: 'Combo B Spin', dmg: 4, push: 1, launch: 3, launchSelf: 3.5, hits: [[0.1, 0.9]], range: 3.2, arc: -1, cancel: 1, end: 1,
    then: 'feB3Loop', maxLoops: 2, loopEnd: 'feB3Fin' },
  feB3Fin: { anim: 'feB3Fin', kind: 'melee', name: 'Combo B Finisher', dmg: 12.6, launchSelf: 3, push: 10, launch: 6, hits: [[0.02, 0.12]], range: 3.4, arc: -1, cancel: 0.18, end: 0.25,
    next: null, heavyFx: true },
  // (user) Y still held as the Stinger arrives: Million Stab (DMC5) instead of the Stinger's lunge: the thrusts loop
  // while Y stays held (at most maxLoops), then the final stab
  streak: { name: 'Stinger', rootScale: 5, thenHeld: 'feMS' },                   // ~7 m with the slash (clips: 1.29 + 0.79 m)
  feMS: { anim: 'feMS', kind: 'melee', name: 'Million Stab', dmg: 1.2, push: 0.3, hits: [[0.4, 0.9]], range: 3.2, arc: 0.2, cancel: 1, end: 1, then: 'feMSLoop', noExceed: true, magnet: 6 },
  feMSLoop: { anim: 'feMSLoop', kind: 'melee', name: 'Million Stab', dmg: 1.2, push: 0.3, hits: [[0, 0.45], [0.5, 0.95]], range: 3.2, arc: 0.2, cancel: 1, end: 1,
    thenHeld: 'feMSLoop', then: 'feMSFin', maxLoops: 12, loopEnd: 'feMSFin', noExceed: true, magnet: 6 },
  feMSFin: { anim: 'feMSFin', kind: 'melee', name: 'Million Stab', dmg: 4, push: 10, hits: [[0.08, 0.2]], range: 3.4, arc: 0.1, cancel: 0.45, end: 0.55, next: null, noExceed: true, heavyFx: true, magnet: 4 },
  streakSlash: { dmg: 20, name: 'Stinger', hits: [[0.02, 0.12]], cancel: 1, end: 0.45, rootScale: 2.5 },                   // 79 f
  highRoller: { dmg: 19, name: 'High Time', hits: [[0.36, 0.48]], followAt: 0.48, cancel: 0.55, end: 0.7 }, // 64 f, 0.41
  highRollerUp: { name: 'High Time' },
  split: { dmg: 18, name: 'Helm Breaker' }, splitLand: { name: 'Helm Breaker' },
  payline: { dmg: 27, name: 'Helm Breaker', land: 'splitLand' },
};

// recovery after a Split lands (DMC5 has separate landing clips)
export const LANDINGS = {
  splitLand: { anim: 'splitLand', kind: 'melee', name: 'Split', hits: [], cancel: 0.3, end: 0.45, noExceed: true },
  exSplitLand: { anim: 'exSplitLand', kind: 'melee', name: 'EX Split', hits: [], cancel: 0.3, end: 0.45, noExceed: true },
  paylineLand: { anim: 'paylineLand', kind: 'melee', name: 'Payline', hits: [], cancel: 0.25, end: 0.4, noExceed: true },
};

// Fractions (0..1) refer to clip progress. hits: active windows, each hits an enemy once.
// Hit windows sit on Red Queen's measured tip-speed peak (tools/hand_profile.ps1):
// combo1..4 (clips 3,4,5,6) slash at frames 18, 14, 19, 23; Streak (10) at 11;
// High Roller (38) at 20 of 22; EX High Roller (44) at 21; EX Streak (43) at 13 and 99;
// air1..3 at frames 18, 15, 14.
// ex: EX-move overrides, unused since the Exceed system was removed (kept for reference).
// cancel: from here a buffered input can start the next move. end: return to free movement.
// Damage (user: every style balanced to DMC5's damage table): each move does DMC5's own damage for it (bkbrent.com/dmc5,
// per move, whole move) x 48/140, Soresu's Y Y Y Y (48 here) being Red Queen's Combo A (140), divided by the form's own
// x (player.js FORMS dealt, x air for an air move; Djem So's Tomboy x1.2 too) so what lands is that number. Pause combos
// go by their input, not their name: Y (pause) Y Y Y = DMC5's Combo B 322, Y Y (pause) Y Y Y Y = Combo C 210, Y Y Y
// (pause) Y = Combo D 225. Moves DMC5 has no number for keep theirs (Overture, Seeker Remote, Gerbera, Buster, EX
// High Roller, Force moves, Ebony & Ivory, Heat Up, Rush Vault, Whirlwind, Tomboy Split / Streak, Force Edge's air).
export const ACTIONS = {
  // pause combos (DMC5): Y (pause) Y Y Y Y Y = Combo C, Y Y (pause) Y Y Y Y = Combo D,
  // Y Y Y (pause) Y = Combo B
  combo1: { anim: 'combo1', kind: 'melee', name: 'Red Queen', dmg: 9, hits: [[0.11, 0.24]], range: 2.8, arc: 0.2, push: 2, cancel: 0.28, end: 0.55, next: 'combo2', pauseNext: 'comboC1', magnet: 4 },
  combo2: { anim: 'combo2', kind: 'melee', name: 'Red Queen', dmg: 10, hits: [[0.07, 0.19]], range: 2.8, arc: 0.2, push: 2.5, cancel: 0.24, end: 0.5, next: 'combo3', pauseNext: 'comboD1', magnet: 4 },
  comboD1: { anim: 'comboD1', kind: 'melee', name: 'Combo D', dmg: 6.5, hits: [[0.06, 0.11], [0.13, 0.18]], range: 2.9, arc: 0.1, push: 1.5, cancel: 0.24, end: 0.45, next: 'comboD2', magnet: 4 },
  comboD2: { anim: 'comboD2', kind: 'melee', name: 'Combo D', dmg: 8.5, hits: [[0.06, 0.13]], range: 2.9, arc: 0.1, push: 2, cancel: 0.2, end: 0.4, next: 'comboD3', magnet: 4 },
  comboD3: { anim: 'comboD3', kind: 'melee', name: 'Combo D', dmg: 6.5, hits: [[0.07, 0.13], [0.17, 0.23]], range: 2.9, arc: 0.1, push: 2, cancel: 0.28, end: 0.45, next: 'comboD4', magnet: 4 },
  comboD4: { anim: 'comboD4', kind: 'melee', name: 'Combo D Finisher', dmg: 18.5, hits: [[0.07, 0.14]], range: 3.2, arc: 0.0, push: 9, cancel: 0.4, end: 0.55, next: null, magnet: 4 },
  combo3: { anim: 'combo3', kind: 'melee', name: 'Red Queen', dmg: 11, hits: [[0.12, 0.26]], range: 3.0, arc: 0.1, push: 3, cancel: 0.3, end: 0.55, next: 'combo4', pauseNext: 'comboB', magnet: 4 },
  // DMC5 pause combos (slash frames from the blade-tip speed peaks; DMC5 clips only)
  comboC1: { anim: 'comboC1', kind: 'melee', name: 'Combo C', dmg: 13, hits: [[0.15, 0.24]], range: 3.0, arc: 0.1, push: 2, cancel: 0.28, end: 0.5, next: 'comboC2', magnet: 4 },
  comboC2: { anim: 'comboC2', kind: 'melee', name: 'Combo C', dmg: 10.5, hits: [[0.03, 0.12]], range: 2.8, arc: 0.1, push: 1.5, cancel: 0.16, end: 0.4, next: 'comboC3', magnet: 4 },
  comboC3: { anim: 'comboC3', kind: 'melee', name: 'Combo C', dmg: 9.2, hits: [[0.03, 0.11], [0.16, 0.23], [0.35, 0.43]], range: 2.8, arc: 0.1, push: 1.5, cancel: 0.45, end: 0.6, next: 'comboCRL', magnet: 4 },
  comboCRL: { anim: 'comboCRL', kind: 'melee', name: 'Combo C', dmg: 10.5, hits: [[0.02, 0.1], [0.16, 0.23]], range: 2.8, arc: 0.1, push: 1.5, cancel: 0.27, end: 0.45, next: 'comboCFinish', magnet: 4 },
  comboCFinish: { anim: 'comboCFinish', kind: 'melee', name: 'Combo C Finisher', dmg: 29, hits: [[0.28, 0.38]], range: 3.2, arc: 0.0, push: 9, cancel: 0.5, end: 0.6, next: null, magnet: 4 },
  comboB: { anim: 'comboB', kind: 'melee', name: 'Combo B', dmg: 47, hits: [[0.13, 0.22]], range: 3.2, arc: 0.0, push: 10, cancel: 0.4, end: 0.55, next: null, magnet: 4 },
  // Overture (Devil Breaker) as Force Lightning: punch, then lightning arcs to up to 3 enemies.
  // in front (first jolt + 2 crackles); replaces Buster. DMC5 clips only (DMC4 falls back to Buster)
  // (user) hits harder (dmg 20 -> 34, jolts 5 -> 9), but in turn a longer recovery (cancel / end), and
  // twice the lightning (player.js devilUpdate: bolts: 2)
  // dmg + 2 ticks = 48: DMC5 Overture Battery 140 x 48/140 (user: DMC5's numbers; was 24 + 12)
  overture: { anim: 'overture', kind: 'devil', name: 'Overture', fireAt: 0.08, dmg: 36, tick: 6, range: 10, push: 5, cancel: 0.55, end: 0.7, bolts: 2 },
  overtureAir: { anim: 'overtureAir', kind: 'devil', name: 'Overture', air: true, fireAt: 0.09, dmg: 36, tick: 6, range: 10, push: 5, cancel: 0.55, end: 0.75, bolts: 2 },
  // Damage (user): the charged one beats the tap by far, 90 / 125 / 170 on its target by charge level (10 + 20 + bomb)
  // against the tap's 36 on each of up to 3.
  // hold B (player.js clawUpdate): bomb = the blast's damage by level; from0 / to0 = when the hand is out, kickAt = the foot lands
  claw: { anim: 'claw', kind: 'devil', name: 'Overture: Break', claw: 'grab', dmg: 10, bomb: [60, 95, 140], from0: 0.07, to0: 0.125, cancel: 0.32, end: 0.45, stopAt: 0.9 },
  clawAir: { anim: 'clawAir', kind: 'devil', name: 'Overture: Break', claw: 'grab', air: true, hover: 2, dmg: 10, bomb: [60, 95, 140], from0: 0.15, to0: 0.26, cancel: 0.5, end: 0.75 },
  clawKick: { anim: 'clawKick', kind: 'devil', name: 'Overture: Break', claw: 'kick', kickAt: 0.26, dmg: 20, push: 16, launch: 4, cancel: 0.45, end: 0.65 },
  clawKickOff: { anim: 'clawKickOff', kind: 'devil', name: 'Overture: Break', claw: 'kick', kickAt: 0.36, dmg: 20, push: 4, launch: 0, cancel: 0.8, end: 1 },
  clawKickAir: { anim: 'clawKickAir', kind: 'devil', name: 'Overture: Break', claw: 'kick', air: true, hover: 2, kickAt: 0.36, dmg: 20, push: 14, launch: 3, cancel: 0.7, end: 1 },
  // Nero's vambraces (user: DMC5's Devil Breakers, switched with the gadget button, input.js). Punch Line, renamed the
  // Seeker Remote (user): a remote flies off to circle the target and lunge into it, like Dante's Spiral Swords but
  // shorter (specials.js SeekerRemote); the legs stay planted, as for the charge shot (player.js plantLegs); held, the
  // Break Age: the remote rams the target and blows up. Gerbera: a laser that bounces off walls; with the stick, a jump
  // up and away (player.js gerberaDodge); held, the Break Age: a long beam held on the target.
  // dmg arrays: by charge level (hold B, as for Overture's claw)
  punchLine: { anim: 'punchLine', kind: 'devil', name: 'Seeker Remote', gadget: 'remote', fireAt: 0.11, rootScale: 0, cancel: 0.3, end: 0.45 },
  punchLineAir: { anim: 'punchLineAir', kind: 'devil', name: 'Seeker Remote', gadget: 'remote', air: true, hover: 1, fireAt: 0.2, cancel: 0.45, end: 0.6 },
  punchMax: { anim: 'punchMax', kind: 'devil', name: 'Seeker Remote: Break', gadget: 'ram', fireAt: 0.06, dmg: [50, 80, 120], cancel: 0.5, end: 0.7 },
  punchMaxAir: { anim: 'punchMaxAir', kind: 'devil', name: 'Seeker Remote: Break', gadget: 'ram', air: true, hover: 2, fireAt: 0.06, dmg: [50, 80, 120], cancel: 0.5, end: 0.7 },
  // (user: more damage, and a stun: specials.js gerberaLaser)
  // dmg 12.9: DMC5 Gerbera 25-50 (bkbrent), the middle x 48/140 (user: DMC5's numbers; was 24). Each enemy once per shot
  gerbera: { anim: 'gerbera', kind: 'devil', name: 'Gerbera', gadget: 'laser', fireAt: 0.06, dmg: 12.9, bounces: 3, cancel: 0.3, end: 0.45 },
  gerberaAir: { anim: 'gerberaAir', kind: 'devil', name: 'Gerbera', gadget: 'laser', air: true, hover: 2, fireAt: 0.12, dmg: 12.9, bounces: 3, cancel: 0.4, end: 0.6 },
  gerberaF: { anim: 'gerberaF', kind: 'devil', name: 'Gerbera', gadget: 'dodge', rootScale: 0, iframes: 0.35, dmg: 6, cancel: 0.35, end: 0.5 },
  gerberaB: { anim: 'gerberaB', kind: 'devil', name: 'Gerbera', gadget: 'dodge', rootScale: 0, iframes: 0.35, dmg: 6, cancel: 0.4, end: 0.6 },
  gerberaL: { anim: 'gerberaL', kind: 'devil', name: 'Gerbera', gadget: 'dodge', rootScale: 0, iframes: 0.35, dmg: 6, cancel: 0.35, end: 0.5 },
  gerberaR: { anim: 'gerberaR', kind: 'devil', name: 'Gerbera', gadget: 'dodge', rootScale: 0, iframes: 0.35, dmg: 6, cancel: 0.35, end: 0.5 },
  // beam: the progress span it shines over; dmg: per 0.1 s tick, by charge level. (user: DMC5's damage) its Stamen Ray 775
  // x 48/140 = 266 for the whole beam at level 2, as Petal Ray's; it was 4 / 6 / 9
  gerberaBeam: { anim: 'gerberaBeam', kind: 'devil', name: 'Gerbera: Break', gadget: 'beam', beam: [0.09, 0.55], dmg: [9.9, 14.8, 22.2], cancel: 0.62, end: 0.72 },
  // in the air (user: Petal Ray, DMC5's air Break Age, "a lot of damage"): `rays` lasers let off one after another, half
  // at the enemies, half opening like petals, that ricochet off floor and walls (specials.js PetalRay) while he hangs
  // there (fallSpeed). dmg: per ray that hits, by charge level. DMC5's 460+ x 48/140 = 158 on one enemy at level 2
  gerberaBeamAir: { anim: 'gerberaBeamAir', kind: 'devil', name: 'Petal Ray', gadget: 'petal', air: true, hover: 0, fallSpeed: 0.3, beam: [0.1, 0.6], rays: 18, dmg: [8, 12, 17], cancel: 0.66, end: 0.78 },
  gerberaPetalDown: { anim: 'gerberaPetalDown', kind: 'devil', name: 'Petal Ray', gadget: 'petal', air: true, hover: 0, fallSpeed: 0.3, beam: [0.1, 0.6], rays: 18, dmg: [8, 12, 17], cancel: 0.66, end: 0.78 },
  // Force Push (B for every style but Nero): same thrust clip, a cone that blasts enemies away
  forcePush: { anim: 'overture', kind: 'devil', name: 'Force Push', fireAt: 0.08, dmg: 8, range: 8, push: 16, launch: 5, cancel: 0.3, end: 0.4 },
  forcePushAir: { anim: 'overtureAir', kind: 'devil', name: 'Force Push', air: true, fireAt: 0.09, dmg: 8, range: 8, push: 16, launch: 5, cancel: 0.3, end: 0.45 },
  combo4: { anim: 'combo4', kind: 'melee', name: 'Red Queen Finisher', dmg: 18, hits: [[0.12, 0.25]], range: 3.2, arc: 0.0, push: 9, cancel: 0.42, end: 0.6, next: null, magnet: 4 },
  // Streak = dash-start clip (#21) then the lunge slash (#23, slash at frame 9)
  // rootScale: the charge covers more ground (user: longer; then: the Lothian Hook's old ~8 m reach
  // for Streak and Stinger, the hook gets their old short one); trail: streak drawn along the dash.
  // stopAt: the root motion stops this far from the target instead of carrying past it (player.js)
  streak: { anim: 'streakStart', kind: 'melee', name: 'Streak', hits: [], range: 3.4, push: 10, cancel: 1, end: 1, then: 'streakSlash', magnet: 12,
    rootScale: 4, stopAt: 1.6, trail: true,
    ex: { anim: 'exStreak', name: 'EX Streak', dmg: 14, hits: [[0.08, 0.2], [0.86, 0.97]], cancel: 0.97, end: 1, then: null } },
  // lock-on, back then forward + Y (player.js 'backFwd'): Shuffle, a step back then a lunging slash
  // (slash peaks: frame 35 of 129). Charged: DMC5's EX Shuffle for that level (exByLv: L1 / L2 / L3
  // clips, one more cut per level)
  backFwd: { anim: 'shuffle', kind: 'melee', name: 'Shuffle', skill: true, dmg: 20.5, hits: [[0.19, 0.31]], range: 3.2, arc: 0.1, push: 8, cancel: 0.55, end: 0.6, next: null, magnet: 5,
    exByLv: {
      // the two hits on the clip's two swings (blade tip speed peaks: frame 25, then 49-58 of 146; L2 25 / 53-62 of 158,
      // L3 25 / 57-66 of 162). User: the hits came late, the second swing hit twice and the first not at all
      1: { anim: 'exShuffle1', name: 'EX Shuffle', exDmg: 12.35, hits: [[0.14, 0.21], [0.33, 0.41]], cancel: 0.62, end: 0.66 },
      2: { anim: 'exShuffle2', name: 'EX Shuffle', exDmg: 18.5, hits: [[0.13, 0.2], [0.33, 0.4]], cancel: 0.58, end: 0.62 },
      // Lv 3: two cuts like the other levels (user: it had three), DMC5's total kept (150 x 48/140)
      3: { anim: 'exShuffle3', name: 'EX Shuffle', exDmg: 25.7, hits: [[0.13, 0.2], [0.34, 0.42]], cancel: 0.6, end: 0.64 },
    } },
  // Streak can't be cancelled (cancel 1 = never): it runs to its recovery point (end)
  streakSlash: { anim: 'streak', kind: 'melee', name: 'Streak', dmg: 20.5, hits: [[0.02, 0.2]], range: 3.4, arc: 0.0, push: 10, cancel: 1, end: 0.5, next: null, noExceed: true, rootScale: 3, stopAt: 1.6 },
  // High Roller: hold melee through the swing to jump after the launched enemy (#47)
  // plain (#26): upswing at frames 17-23 of 87; hold melee to jump after the enemy
  highRoller: { anim: 'highRoller', kind: 'melee', name: 'High Roller', dmg: 15.5, hits: [[0.15, 0.3]], range: 3.0, arc: 0.2, push: 0.5, launch: 10.5, follow: 'highRollerUp', followAt: 0.3, cancel: 0.4, end: 0.7, next: null, magnet: 4,
    ex: { anim: 'exHighRoller', name: 'EX High Roller', dmg: 14, hits: [[0.6, 1.0]], followAt: 0.85, cancel: 0.95, end: 1 } },
  highRollerUp: { anim: 'highRollerUp', kind: 'jump', name: 'High Roller', launchSelf: 10.5, cancel: 0.5, end: 1 },
  air1: { anim: 'air1', kind: 'melee', air: true, name: 'Aerial Rave', dmg: 14.5, hits: [[0.3, 0.52]], range: 2.8, arc: 0.0, push: 1, juggle: 3.5, hover: 3.2, cancel: 0.55, end: 0.8, next: 'air2', magnet: 5 },
  air2: { anim: 'air2', kind: 'melee', air: true, name: 'Aerial Rave', dmg: 14.5, hits: [[0.26, 0.48]], range: 2.8, arc: 0.0, push: 1, juggle: 3.5, hover: 3.2, cancel: 0.5, end: 0.8, next: 'air3', magnet: 5 },
  air3: { anim: 'air3', kind: 'melee', air: true, name: 'Aerial Rave', dmg: 22.5, hits: [[0.2, 0.4]], range: 3.0, arc: 0.0, push: 6, juggle: -6, hover: 2, cancel: 0.5, end: 0.8, next: null, magnet: 5 },
  // landVReach (user: after a juggle, e.g. Roulette Spin, the enemy was still high up and the landing
  // missed it): the blast reaches 8 m up and slams anyone still airborne down to the floor
  // dropAt (user: the diving cuts fell at once, their swing was never seen): he hangs in the air through the raise of the
  // blade and drops as it comes down, that far into the clip (player.js startDive). About 0.2-0.35 s with the fall on
  // top, so lock-on + back + Y is still quicker down than lock-on + forward + Y's long arc (user)
  split: { anim: 'split', kind: 'melee', air: true, name: 'Split', dmg: 12.5, dive: true, dropAt: 0.8, range: 7, landVReach: 8, push: 4, launch: 6, cancel: 1, end: 1, next: null,
    ex: { anim: 'exSplit', name: 'EX Split', dmg: 30, dive: false, hits: [[0.25, 0.45]], cancel: 0.8, end: 1 } },
  // Payline (air, lock-on + forward + melee): a long diagonal dive that slashes through enemies on
  // the way down (no landing shockwave); DMC5 clips only
  payline: { anim: 'payline', kind: 'melee', air: true, skill: true, name: 'Payline', dmg: 17, exDmg: [22.3, 43.5, 61.7], dive: true, homing: true, diveVel: [14, 3], hits: [[0, 1]], range: 3.6, arc: 0.0,
    // charged (user): spends every bar like the other skill moves (skill: true) and hits as Force Payline;
    // DMC5 has no EX Payline clip (rq_skill has only Dive_Slash / Air-Dive_Slash), so it keeps this one
    push: 5, juggle: 3, landHit: false, land: 'paylineLand', cancel: 1, end: 1, next: null, magnet: 12 },
  // Blue Rose: one heavy shot per press (no rapid double tap), slower to repeat
  shoot: { anim: 'shoot', kind: 'gun', name: 'Blue Rose', shots: [0.05], dmg: 6, cooldown: 0.5, push: 2.5, juggle: 2.2, cancel: 0.55, end: 0.65 },
  shootAir: { anim: 'shootAir', kind: 'gun', name: 'Blue Rose', shots: [0.05], dmg: 6, cooldown: 0.5, push: 2, juggle: 2.2, cancel: 0.6, end: 0.8 },
  // dmgByLv + plantByLv (the charge it sticks on from level 2, main.js PlantedCharge) = DMC5 Charge Shot 125 / 175 / 325
  // x 48/140 (user: DMC5's numbers). Was 47 x 1 / 1.6 / 2.4, and the planted charge multiplied that again: 47 / 195 / 384
  chargeShot: { anim: 'chargeShot', kind: 'gun', name: 'Charge Shot', shots: [0.1], dmg: 42.9, dmgByLv: [42.9, 42.9, 60], plantByLv: [0, 17.1, 51.4], push: 6, juggle: 4, cancel: 0.3, end: 0.45 },
  chargeShotAir: { anim: 'chargeShotAir', kind: 'gun', name: 'Charge Shot', shots: [0.1], dmg: 42.9, dmgByLv: [42.9, 42.9, 60], plantByLv: [0, 17.1, 51.4], push: 6, juggle: 4, cancel: 0.3, end: 0.45 },
  snatch: { anim: 'snatch', kind: 'devil', name: 'Snatch', fireAt: 0.15, cancel: 0.4, end: 0.75 },
  // Buster (RT, Nero): one slam on the ground, one in the air (user), any enemy
  // ground: slammed straight down, not thrown (user)
  // (user: "too low compared to other actions") 38 was one sword hit's worth for a move of almost 2 s: now it hits like
  // DMC5's Buster, about half a trooper's health
  buster: { anim: 'buster', kind: 'devil', name: 'Buster', grabAt: 0.05, slamAt: 0.5, dmg: 90, push: 0, slamDown: true, cancel: 0.75, end: 0.92 },
  busterAir: { anim: 'busterAir', kind: 'devil', name: 'Air Buster', air: true, hover: 2, grabAt: 0.05, slamAt: 0.45, hangTo: 0.75, dmg: 80, push: 0, slamDown: true, cancel: 0.75, end: 0.92 },
  busterMiss: { anim: 'busterMiss', kind: 'devil', name: 'Buster', cancel: 0.6, end: 0.85 },
  busterAirMiss: { anim: 'busterAirMiss', kind: 'devil', name: 'Air Buster', air: true, hover: 2, cancel: 0.6, end: 0.85 },
  rollL: { anim: 'rollL', kind: 'evade', name: 'Side Roll', iframes: 0.35, cancel: 0.55, end: 0.7 },
  rollR: { anim: 'rollR', kind: 'evade', name: 'Side Roll', iframes: 0.35, cancel: 0.55, end: 0.7 },
  backHop: { anim: 'backHop', kind: 'evade', name: 'Back Hop', iframes: 0.3, cancel: 0.6, end: 0.7 },
  hurt: { anim: 'hurt', kind: 'hurt', cancel: 1, end: 0.6 },
  knockdown: { anim: 'knockdown', kind: 'hurt', cancel: 1, end: 0.55, iframesAll: true },
};

// Blaster hits stagger only as a burst (user), enemies and the player alike: the second within 2.5 s. The one
// before it only hurts. A charged shot (`heavy`) always staggers, and hits in the air juggle as ever
export function gunStagger(o, now) {
  o._gunN = now - (o._gunT ?? -9) > TUNING.gunWindow ? 1 : (o._gunN || 0) + 1;
  o._gunT = now;
  if (o._gunN < TUNING.gunHits) return false;
  o._gunN = 0;
  return true;
}

// Enemy health on DMC5's scale (user), as the damage is (x 48/140 of DMC5's numbers, bkbrent.com Max HP):
// light = Empusa 350 -> 120, regular = Hell Caina 1000 -> 343, heavy = Riot 1200 / Red Empusa 1300 -> 430,
// big = Death Scissors 2000 / Hell Judecca 1980 -> 680. The configs keep their old numbers, whose order says
// how tough each one is: a light one had 70, a regular 100, a heavy 150, a big 260, and those in between
// land in between. DMC5 publishes no boss health: bosses rise by x3, the middle of what the others rose
// (user: by the same proportion). Under 50 is a prop or a dummy, left alone
const HP_TIERS = [[70, 120], [100, 343], [150, 430], [260, 680]], BOSS_HP = 3;
export function dmc5Hp(hp, boss) {
  if (boss) return hp * BOSS_HP;
  if (hp < 50) return hp;
  const T = HP_TIERS;
  if (hp <= T[0][0]) return hp * T[0][1] / T[0][0];
  for (let i = 1; i < T.length; i++) if (hp <= T[i][0]) { const [a, A] = T[i - 1], [b, B] = T[i]; return A + (B - A) * (hp - a) / (b - a); }
  const [z, Z] = T[T.length - 1];
  return hp * Z / z;
}

export const TUNING = {
  gunHits: 2, gunWindow: 2.5,
  walkSpeed: 2.6,       // m/s
  runSpeed: 7.0,
  strafeSpeed: 3.2,
  jumpVel: 9.5,
  gravity: 26,
  turnRate: 14,         // rad/s facing turn speed
  lockRange: 25,
  snatchRange: 16,
  // air ceiling (user: launchers stacked up too high): no one rises past this many metres above the floor
  airCap: 7, // highest anyone's feet go over the floor; lower under a ceiling (world.js airCap)
  clawReach: 1.9,       // Nero's held B: arm's reach at the end of the lunge
  busterRange: 2.6,
  bufferTime: 0.5,      // input buffer window (s); DMC5 clips are long, 0.35 dropped early presses
  exceedMaxWindow: 0.12,// rev within this time after a hit = MAX-Act (full gauge)
  revReady: 0.28,       // a rev spins up for this long; the next press counts from then on (DMC rhythm)
  revsPerBar: 3,        // revs to fill one Force Charge / Overcharge bar (DMC: 3 revs = 1 level)
  exActWindow: 0.5,     // EX-Act (user: easier, generous window): rev within this long after a slash starts / hits = a whole bar at once
  // a charged ordinary combo slash (user: x1.8 made Nero far stronger than Dante; DMC5 publishes no number): the EX
  // skill moves have DMC5's own (exDmg)
  exceedDmgMul: 1.3,
  maxHp: 100,
};

export const STYLE_RANKS = [
  { name: 'D', min: 0, title: 'Dope' },
  { name: 'C', min: 120, title: 'Crazy' },
  { name: 'B', min: 260, title: 'Blast' },
  { name: 'A', min: 420, title: 'Alright' },
  { name: 'S', min: 600, title: 'Sweet' },
  { name: 'SS', min: 800, title: 'SShowtime' },
  { name: 'SSS', min: 1000, title: 'SSStylish' },
];
