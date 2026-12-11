// F13-F20, LF4-LF8: one hand-made choreography per active power of the v2 plan (docs/habilidades/PLAN_V2.md; none shared,
// none from a stock clip). perform.js plays them on cast:start (main.js).
// Passives have none: only the metal's own gesture when it is lit.
//
// Space: Vin's own, in metres: x to HER LEFT, y up from the floor, z forward. Standing: hips y 0.98, shoulders
// (±0.15, 1.40), eyes 1.55, a hanging hand (±0.25, 0.94). The arm reaches 0.5 m from the shoulder.
// A hand target may hang from a bone instead: ['head', x, y, z], ['chest', …], ['hips', …] (the belt).
//
//   dur: seconds · hit: the fraction at which the power leaves · lands: that moment in seconds, when the logic fixes it
//   charges: she keeps her whole body while the power moves her
//   keys: [{ at: 0..1, ...channels }] — a channel keeps moving towards its next key, and holds after its last
//   R L hands · Re Le elbows point towards · Rd Ld where the fingers point · Rp Lp where the palm faces
//   Rh Lh finger shape (hands.js HAND) · Rf Lf feet · hips [x, y offset, z] · lean (+ forward) · turn (+ to her left)
//   tilt (+ to her right) · head [yaw (+ left), pitch (+ down)] · spin (whole body, radians) · shake · run (0..1)

const OPEN = 'push', FIST = 'fist', CLAW = 'claw', TWO = 'pinch', ONE = 'point', CUP = 'cup', FLUNG = 'flung', REST = 'rest';

export const SKILL_POSES = {
  // --- steel ------------------------------------------------------------------------------------------------------
  // Escudo: she tosses the coins up from both hands and herds them into orbit, one arm circling high, one low.
  steel_coin_shield: { dur: 1.4, hit: 0.45, keys: [
    { at: 0.14, R: ['hips', -0.12, 0, 0.16], L: ['hips', 0.12, 0, 0.16], Rp: [0, 1, 0], Lp: [0, 1, 0], Rh: CUP, Lh: CUP, lean: 0.15, head: [0, 0.4], hips: [0, -0.1, 0] },
    { at: 0.3, R: [-0.14, 1.62, 0.3], L: [0.14, 1.62, 0.3], Rd: [0, 1, 0.3], Ld: [0, 1, 0.3], Rh: FLUNG, Lh: FLUNG, lean: -0.1, head: [0, -0.5], hips: [0, 0.03, 0] },
    { at: 0.46, R: [-0.55, 1.7, 0.1], L: [0.5, 1.0, 0.15], Rp: [1, 0, 0], Lp: [-1, 0, 0], Rh: OPEN, Lh: OPEN, turn: -0.45, head: [-0.3, -0.2], tilt: -0.12 },
    { at: 0.6, R: [0.1, 1.82, 0.12], L: [0.05, 0.95, 0.4], turn: 0.5, head: [0.3, 0], tilt: 0.14 },
    { at: 0.74, R: [0.2, 1.3, 0.3], L: [-0.3, 1.18, 0.28], turn: 0.15, tilt: 0 },
    { at: 0.88, R: [0.12, 1.24, 0.24], L: [-0.12, 1.14, 0.28], Rh: FIST, Lh: FIST, Re: [-0.5, 0.9, 0.2], Le: [0.5, 0.9, 0.2], turn: 0, lean: 0.1, hips: [0, -0.12, 0], head: [0, 0.1],
      Rf: [-0.2, 0.12, -0.1], Lf: [0.2, 0.12, 0.14] },
  ] },
  // Campo magnético: curled round her own centre, then she throws it open: arms wide, chest out, feet planted.
  steel_magnetic_field: { dur: 1.3, hit: 0.5, keys: [
    { at: 0.28, R: ['chest', 0.07, -0.02, 0.18], L: ['chest', -0.07, -0.08, 0.2], Re: [-0.4, 0.9, 0.3], Le: [0.4, 0.9, 0.3], Rh: FIST, Lh: FIST, lean: 0.5, head: [0, 0.45],
      hips: [0, -0.24, -0.06], Rf: [-0.24, 0.12, 0], Lf: [0.24, 0.12, 0] },
    { at: 0.42, R: ['chest', 0.05, 0, 0.14], L: ['chest', -0.05, -0.05, 0.16], shake: 0.025, lean: 0.55 },
    { at: 0.52, R: [-0.5, 1.34, 0.2], L: [0.5, 1.34, 0.2], Re: [-0.4, 0.9, 0], Le: [0.4, 0.9, 0], Rd: [0, 1, 0], Ld: [0, 1, 0], Rp: [-1, 0, 0.3], Lp: [1, 0, 0.3],
      Rh: OPEN, Lh: OPEN, lean: -0.24, head: [0, -0.25], hips: [0, -0.18, 0.03], shake: 0 },
    { at: 0.8, R: [-0.54, 1.38, 0.16], L: [0.54, 1.38, 0.16], lean: -0.18 },
  ] },
  // Escopetazo: both hands dip to the pouches, cross at her chest, loaded, and burst open together in a step: a fan of
  // coins from ten fingers. The shove comes back at her: arms and chest kicked up and back.
  steel_shotgun: { dur: 1, hit: 0.36, keys: [
    { at: 0.14, R: ['hips', -0.15, 0.02, 0.12], L: ['hips', 0.15, 0.02, 0.12], Rh: CUP, Lh: CUP, lean: 0.25, head: [0, 0.12], hips: [0, -0.14, -0.04] },
    { at: 0.27, R: [0.1, 1.2, 0.27], L: [-0.1, 1.3, 0.3], Re: [-0.5, 1.0, 0.25], Le: [0.5, 1.0, 0.25], Rd: [0.7, 0.4, 0.5], Ld: [-0.7, 0.4, 0.5], Rp: [0, -0.3, -1], Lp: [0, -0.3, -1],
      Rh: FIST, Lh: FIST, lean: 0.34, hips: [0, -0.2, -0.1], Rf: [-0.2, 0.12, -0.2], Lf: [0.16, 0.12, 0.16] },
    { at: 0.37, R: [-0.32, 1.28, 0.54], L: [0.32, 1.28, 0.54], Re: [-0.55, 1.0, 0.1], Le: [0.55, 1.0, 0.1], Rd: [-0.4, 0.05, 1], Ld: [0.4, 0.05, 1], Rp: [0, -1, 0.3], Lp: [0, -1, 0.3],
      Rh: FLUNG, Lh: FLUNG, lean: 0.14, head: [0, -0.05], hips: [0, -0.2, 0.14], Lf: [0.16, 0.12, 0.44] },
    { at: 0.48, R: [-0.5, 1.5, 0.26], L: [0.5, 1.5, 0.26], Rd: [-0.5, 0.6, 0.6], Ld: [0.5, 0.6, 0.6], lean: -0.36, head: [0, 0.18], hips: [0, -0.12, -0.14], shake: 0.03 },
    { at: 0.6, shake: 0 },
    { at: 0.8, R: [-0.36, 1.08, 0.2], L: [0.36, 1.08, 0.2], lean: 0.04, head: [0, 0], hips: [0, -0.08, 0.04] },
  ] },
  // Lluvia de monedas (LF10): both hands scoop the coins from the pouches, dip with the knees and fling them straight up;
  // then one finger shows her where they will fall. The coins leave at ~0.3 s (S.IMPACT.rain).
  steel_coin_rain: { dur: 1.2, hit: 0.26, keys: [
    { at: 0.1, R: ['hips', -0.14, 0, 0.14], L: ['hips', 0.14, 0, 0.14], Rp: [0, 1, 0], Lp: [0, 1, 0], Rh: CUP, Lh: CUP, lean: 0.2, head: [0, 0.3], hips: [0, -0.12, 0] },
    { at: 0.2, R: [-0.1, 1.05, 0.34], L: [0.1, 1.05, 0.34], Rp: [0, 1, 0.2], Lp: [0, 1, 0.2], lean: 0.25, hips: [0, -0.2, 0], head: [0, 0.1],
      Rf: [-0.2, 0.12, -0.06], Lf: [0.2, 0.12, 0.08] },
    { at: 0.28, R: [-0.12, 1.78, 0.26], L: [0.12, 1.78, 0.26], Re: [-0.45, 1.4, 0.1], Le: [0.45, 1.4, 0.1], Rd: [0, 1, 0.2], Ld: [0, 1, 0.2], Rp: [0, 0.3, 1], Lp: [0, 0.3, 1],
      Rh: FLUNG, Lh: FLUNG, lean: -0.15, head: [0, -0.6], hips: [0, 0.03, 0] },
    { at: 0.42, R: [-0.2, 1.74, 0.2], L: [0.2, 1.72, 0.2], head: [0, -0.5] },
    { at: 0.58, R: [-0.08, 1.38, 0.5], Re: [-0.4, 1.2, 0.2], Rd: [0, -0.2, 1], Rh: ONE, L: [0.3, 1.0, 0.08], Lh: REST, lean: 0.05, head: [0, 0.05], hips: [0, -0.06, 0] },
    { at: 0.86, R: [-0.24, 1.06, 0.14], Rh: REST, lean: 0.02, head: [0, 0], hips: [0, -0.04, 0] },
  ] },
  // --- iron -------------------------------------------------------------------------------------------------------
  // Imán de monedas (LF10): held as long as the key (up to 10 s, I.MAGNET.MAX_HOLD; main.js drops it on cast:end).
  // Down on her knees, the open palm low over the floor calling them in; the other hand braces the wrist, the arm hums.
  iron_coin_magnet: { dur: 10, hit: 0.03, keys: [
    { at: 0.015, R: [-0.2, 1.12, 0.3], Rp: [0, -1, 0.3], Rh: OPEN, lean: 0.12, head: [0, 0.3], hips: [0, -0.08, 0] },
    { at: 0.035, R: [-0.12, 0.84, 0.44], Re: [-0.55, 1.05, 0.2], Rd: [0, -0.35, 1], Rp: [0, -1, 0], L: [-0.04, 0.98, 0.3], Le: [0.45, 1.0, 0.2], Lh: CLAW,
      lean: 0.32, head: [0, 0.55], hips: [0, -0.2, 0], Rf: [-0.2, 0.12, -0.1], Lf: [0.2, 0.12, 0.14] },
    { at: 0.06, shake: 0.008 },
    { at: 0.5, R: [-0.12, 0.8, 0.46], hips: [0, -0.22, 0], lean: 0.34 },
    { at: 1, R: [-0.12, 0.84, 0.44], hips: [0, -0.2, 0], lean: 0.32 },
  ] },
  // Columpio: her hand goes up after the anchor, catches the line, the other joins it and she hangs her weight on it.
  // The swing itself is the body's own (ctl.swinging): this is only taking hold.
  iron_swing: { dur: 1, hit: 0.22, lands: 0.16, keys: [
    { at: 0.1, R: [-0.28, 1.2, 0.12], Rh: CLAW, head: [0, -0.35], hips: [0, -0.14, 0], lean: 0.1 },
    { at: 0.22, R: [-0.12, 1.84, 0.34], Re: [-0.5, 1.3, 0.2], Rd: [0, 1, 0.5], Rp: [0, 0, 1], Rh: OPEN, L: [0.28, 1.06, 0.06], head: [0, -0.55], lean: -0.1, hips: [0, 0.02, 0] },
    { at: 0.32, Rh: FIST, L: [0.06, 1.66, 0.34], Le: [0.5, 1.2, 0.2], Ld: [0, 1, 0.4], Lh: OPEN },
    { at: 0.42, Lh: FIST, R: [-0.06, 1.72, 0.32], L: [0.05, 1.52, 0.3], hips: [0, -0.2, -0.04], lean: -0.16 },
    { at: 0.82, R: [-0.06, 1.66, 0.3], L: [0.05, 1.46, 0.28], head: [0, -0.4], hips: [0, -0.14, 0] },
  ] },
  // Arrebatar (the old disarm): she catches his weapon with one hand, gets the other on it too, tugs, wrenches it round like a wheel and
  // hurls it away to her side; her eyes follow it to the floor.
  iron_snatch: { dur: 1.7, hit: 0.56, lands: 0.32, keys: [
    { at: 0.18, L: [0.06, 1.22, 0.6], Ld: [0, 0, 1], Lp: [-1, 0, 0], Lh: OPEN, R: [-0.24, 1.05, 0.05], Rh: OPEN, lean: 0.12, head: [0, 0.1],
      hips: [0, -0.1, 0.08], Rf: [-0.18, 0.12, -0.24], Lf: [0.14, 0.12, 0.28] },
    { at: 0.28, L: [0.05, 1.24, 0.56], Lh: FIST },
    { at: 0.38, R: [-0.04, 1.1, 0.52], Rd: [0, 0, 1], Rp: [1, 0, 0], Rh: FIST, L: [0.04, 1.24, 0.54], lean: 0.2, head: [0, 0.18] },
    { at: 0.46, lean: -0.1, hips: [0, -0.18, -0.08], shake: 0.016, R: [-0.04, 1.08, 0.4], L: [0.04, 1.22, 0.42] },
    { at: 0.57, R: [0.06, 1.44, 0.42], L: [0.14, 1.0, 0.42], Rp: [0, -1, 0], Lp: [0, 1, 0], turn: 0.25, tilt: -0.2, shake: 0 },
    { at: 0.68, R: [0.34, 1.16, 0.34], L: [0.66, 1.3, 0.16], Le: [0.5, 0.95, 0.2], Ld: [1, 0.2, 0], Lp: [0, -1, 0], Lh: FLUNG, Rh: FLUNG, turn: 0.55, tilt: -0.22,
      lean: 0.18, head: [0.6, 0], hips: [0.12, -0.12, 0] },
    { at: 0.86, L: [0.58, 0.92, 0.18], R: [-0.14, 0.98, 0.18], turn: 0.4, tilt: -0.08, head: [0.55, 0.55], lean: 0.22 },
  ] },
  // Garra: the open hand shoots out at him, closes on his metal and rips him in past her hip, the whole torso turning
  // behind it; the other fist is already there to meet him.
  iron_claw: { dur: 1.15, hit: 0.24, lands: 0.22, keys: [
    { at: 0.1, R: [-0.3, 1.12, -0.04], Rh: CLAW, turn: -0.3, L: [0.2, 1.2, 0.22], Lh: FIST, hips: [0, -0.1, -0.04] },
    { at: 0.22, R: [-0.06, 1.38, 0.64], Re: [-0.6, 1.1, 0.1], Rd: [0, 0.1, 1], Rp: [0, -1, 0.3], Rh: OPEN, L: [0.3, 1.08, -0.14], turn: 0.45, lean: 0.24, hips: [0, -0.14, 0.12],
      Rf: [-0.18, 0.12, -0.24], Lf: [0.14, 0.12, 0.28] },
    { at: 0.29, Rh: CLAW, R: [-0.06, 1.34, 0.58], shake: 0.018 },
    { at: 0.46, R: [-0.3, 1.0, -0.1], Re: [-0.5, 1.05, -0.6], Rd: [0.2, 0, 1], Rp: [1, 0, 0], Rh: FIST, turn: -0.5, lean: -0.16, hips: [0, -0.2, -0.16], shake: 0 },
    { at: 0.6, L: [0.02, 1.32, 0.6], Le: [0.6, 1.1, 0.1], Ld: [0, 0, 1], Lp: [0, -1, 0], Lh: FIST, turn: -0.75, lean: 0.24, head: [0.4, 0], hips: [0.02, -0.18, 0.14] },
    { at: 0.68, shake: 0.02 },
    { at: 0.84, L: [0.16, 1.16, 0.34], R: [-0.28, 1.04, 0.04], turn: -0.25, lean: 0.08, head: [0.1, 0], hips: [0, -0.1, 0.04], shake: 0 },
  ] },
  // Pozo gravitatorio: she marks the spot with a raised palm and drives it into the ground on one knee; the fingers hook
  // in and hold, shaking, while everything gathers there, and then the hand shuts on it.
  iron_well: { dur: 1.7, hit: 0.26, lands: 0.32, keys: [
    { at: 0.12, R: [-0.2, 1.8, 0.28], Re: [-0.65, 1.4, 0.05], Rd: [0, 1, 0.2], Rp: [0, 0, 1], Rh: OPEN, L: [0.3, 1.02, 0.1], Lh: CLAW, lean: -0.12, head: [0, -0.1] },
    { at: 0.26, R: [-0.1, 0.24, 0.58], Re: [-0.65, 0.8, 0.3], Rd: [0, 0, 1], Rp: [0, -1, 0], L: [0.44, 0.98, -0.16], Le: [0.6, 1.1, -0.5], lean: 0.75, head: [0, -0.35],
      hips: [0, -0.48, 0.04], Rf: [-0.18, 0.16, -0.42], Lf: [0.2, 0.12, 0.28] },
    { at: 0.34, Rh: CLAW, shake: 0.02 },
    { at: 0.62, R: [-0.08, 0.36, 0.54], L: [0.46, 1.16, -0.02], shake: 0.032 },
    { at: 0.72, R: [-0.08, 0.3, 0.5], Rh: FIST, shake: 0 },
    { at: 0.88, R: [-0.16, 0.72, 0.36], L: [0.3, 0.96, 0.06], Lh: REST, lean: 0.3, head: [0, -0.1], hips: [0, -0.24, 0.02] },
  ] },
  // --- pewter -----------------------------------------------------------------------------------------------------
  // Embestida: she drops her shoulder behind her forearm and runs them through, then bursts up with the shoulder and
  // digs her heels in. The 0.4 s lunge at 19 m/s is the logic's (pewter-skills.js).
  pewter_charge: { dur: 1.05, hit: 0.1, charges: true, keys: [
    { at: 0.1, run: 1, hips: [0, -0.24, 0.1], lean: 0.75, turn: -0.65, L: [-0.12, 1.04, 0.4], Le: [0.4, 0.95, 0.55], R: [-0.36, 0.9, -0.34], Lh: FIST, Rh: FIST, head: [0.55, -0.55], tilt: -0.1 },
    { at: 0.38, run: 1, hips: [0, -0.24, 0.1], lean: 0.75, turn: -0.65, L: [-0.12, 1.04, 0.4], R: [-0.36, 0.9, -0.34], head: [0.55, -0.55] },
    { at: 0.52, run: 0, hips: [0.02, -0.12, 0.18], lean: 0.2, turn: -0.35, tilt: -0.32, L: [0.18, 1.24, 0.42], Le: [0.55, 1.45, 0.4], R: [-0.42, 0.85, -0.3], head: [0.2, -0.2],
      Rf: [-0.18, 0.12, -0.28], Lf: [0.18, 0.12, 0.36] },
    { at: 0.7, hips: [0, -0.22, -0.08], lean: -0.15, tilt: -0.1, turn: -0.2, L: [0.3, 1.1, 0.3], R: [-0.4, 1.0, 0.05], head: [0.05, 0.05] },
    { at: 0.9, hips: [0, -0.08, 0], lean: 0.08, tilt: 0, turn: 0 },
  ] },
  // Frenesí (the old fury): fists clenched low, she hunches shaking, then roars it out with her chest to the sky.
  pewter_frenzy: { dur: 1.8, hit: 0.45, lands: 0.35, keys: [
    { at: 0.2, R: [-0.22, 0.98, 0.18], L: [0.22, 0.98, 0.18], Re: [-0.6, 1.1, -0.1], Le: [0.6, 1.1, -0.1], Rh: FIST, Lh: FIST, lean: 0.45, head: [0, 0.5], hips: [0, -0.2, 0],
      Rf: [-0.26, 0.12, -0.04], Lf: [0.26, 0.12, 0.08], shake: 0.012 },
    { at: 0.38, R: [-0.12, 1.16, 0.26], L: [0.12, 1.16, 0.26], lean: 0.55, hips: [0, -0.26, 0], shake: 0.03 },
    { at: 0.48, R: [-0.52, 0.92, -0.06], L: [0.52, 0.92, -0.06], Re: [-0.7, 1.35, -0.3], Le: [0.7, 1.35, -0.3], lean: -0.42, head: [0, -0.75], hips: [0, -0.14, 0.02], shake: 0.035 },
    { at: 0.78, lean: -0.36, head: [0, -0.65], shake: 0.03 },
    { at: 0.9, shake: 0, lean: 0.1, head: [0, 0.1], R: [-0.32, 0.94, 0.06], L: [0.32, 0.94, 0.06] },
  ] },
  // Paso: gone before the blow lands: she drops under it and shoots off low, arms left behind, then plants a heel, one
  // hand brushing the floor, and comes up facing him. The burst of speed is the logic's (ctl.charge).
  pewter_dash: { dur: 0.75, hit: 0.08, charges: true, keys: [
    { at: 0.1, run: 1, hips: [0, -0.3, 0.14], lean: 0.72, turn: 0.35, R: [-0.36, 0.82, -0.34], L: [0.32, 0.86, -0.36], Re: [-0.6, 1.1, -0.5], Le: [0.6, 1.1, -0.5], Rh: CLAW, Lh: CLAW, head: [-0.25, -0.6] },
    { at: 0.42, run: 1, hips: [0, -0.28, 0.12], lean: 0.68, head: [-0.25, -0.58] },
    { at: 0.58, run: 0, hips: [0, -0.4, -0.12], lean: 0.42, turn: -0.35, tilt: 0.14, R: [-0.34, 0.34, 0.22], Re: [-0.7, 0.8, 0.1], Rd: [-0.2, -0.6, 0.8], Rp: [0, -1, 0.2], Rh: OPEN, L: [0.5, 1.08, -0.2], Lh: CLAW,
      head: [0.25, -0.4], Rf: [-0.24, 0.14, -0.34], Lf: [0.2, 0.12, 0.34] },
    { at: 0.84, hips: [0, -0.16, 0], lean: 0.16, turn: -0.1, tilt: 0, R: [-0.28, 0.98, 0.14], L: [0.32, 1.02, 0.06], head: [0.05, -0.05] },
  ] },
  // Contragolpe: the crossed forearms catch it, she rips them apart and his guard with them, and the palm heel goes up
  // under his chin with the whole leg behind it.
  pewter_riposte: { dur: 1.15, hit: 0.4, lands: 0.36, keys: [
    { at: 0.1, R: [0.1, 1.46, 0.3], L: [-0.1, 1.46, 0.32], Re: [-0.4, 1.1, 0.3], Le: [0.4, 1.1, 0.3], Rd: [0.4, 1, 0], Ld: [-0.4, 1, 0], Rp: [0, 0, 1], Lp: [0, 0, 1], Rh: FIST, Lh: FIST,
      lean: -0.1, head: [0, 0.15], hips: [0, -0.18, -0.08], Rf: [-0.2, 0.12, -0.24], Lf: [0.16, 0.12, 0.2] },
    { at: 0.17, hips: [0, -0.22, -0.14], shake: 0.025 },
    { at: 0.27, R: [-0.5, 1.24, 0.16], L: [0.62, 1.34, 0.2], Re: [-0.6, 1.0, -0.2], Le: [0.6, 1.0, -0.1], lean: 0.1, turn: -0.4, head: [0.3, 0], hips: [0, -0.26, -0.02], shake: 0 },
    { at: 0.41, R: [-0.02, 1.62, 0.52], Re: [-0.3, 1.15, 0.35], Rd: [0, 1, 0.25], Rp: [0, 0.2, 1], Rh: OPEN, L: [0.3, 1.1, -0.08], Lh: FIST, lean: -0.06, turn: 0.55, head: [-0.4, -0.2],
      hips: [0, -0.04, 0.18], Rf: [-0.14, 0.18, -0.12], Lf: [0.16, 0.12, 0.4] },
    { at: 0.5, shake: 0.022 },
    { at: 0.62, R: [-0.02, 1.56, 0.5], shake: 0 },
    { at: 0.84, R: [-0.2, 1.12, 0.34], L: [0.22, 1.14, 0.22], turn: 0.1, lean: 0.06, head: [0, 0], hips: [0, -0.12, 0.08] },
  ] },
  // Postergar: she pounds a fist onto her heart and locks it all in: feet wide, jaw down, not one step back.
  pewter_postpone: { dur: 1.5, hit: 0.24, lands: 0.3, keys: [
    { at: 0.12, R: [-0.56, 1.36, 0.18], Re: [-0.7, 1.2, -0.1], Rh: FIST, L: [0.28, 0.9, 0.06], Lh: FIST, lean: -0.1, head: [0, -0.15], hips: [0, -0.04, 0], Rf: [-0.28, 0.12, -0.06], Lf: [0.28, 0.12, 0.1] },
    { at: 0.24, R: ['chest', 0.08, 0.02, 0.1], Re: [-0.65, 1.05, 0.2], L: [0.36, 0.8, 0.02], Le: [0.62, 1.1, -0.1], lean: 0.22, head: [0, 0.35], hips: [0, -0.24, 0] },
    { at: 0.32, shake: 0.028 },
    { at: 0.6, lean: 0.1, head: [0, 0.05], hips: [0, -0.2, 0], shake: 0.014 },
    { at: 0.78, lean: 0.02, head: [0, -0.12], hips: [0, -0.14, 0], shake: 0 },
  ] },
  // Postergar, when it is over: every blow she put off arrives at once: her knees go, an arm wraps her ribs, the other
  // catches the floor; she heaves one breath and gets up. (Not a cast: the logic plays it as the effect ends.)
  pewter_postpone_end: { dur: 1.9, hit: 0.12, lands: 0.15, keys: [
    { at: 0.1, lean: 0.5, head: [0, 0.6], hips: [0, -0.16, -0.06], L: ['chest', -0.06, -0.2, 0.12], Lh: CLAW, R: [-0.4, 1.1, 0.2], Rh: CLAW, shake: 0.02 },
    { at: 0.26, hips: [0, -0.52, -0.02], lean: 0.72, head: [0, 0.4], R: [-0.24, 0.2, 0.46], Re: [-0.55, 0.7, 0.1], Rd: [0, -0.2, 1], Rp: [0, -1, 0], Rh: OPEN, Rf: [-0.18, 0.18, -0.46], Lf: [0.2, 0.12, 0.2], shake: 0.026 },
    { at: 0.44, lean: 0.8, head: [0, 0.6], shake: 0.012 },
    { at: 0.6, lean: 0.62, head: [0, 0.1], hips: [0, -0.48, -0.02], shake: 0 },
    { at: 0.86, hips: [0, -0.14, 0], lean: 0.24, R: [-0.26, 0.86, 0.14], Rh: REST, L: ['chest', -0.04, -0.18, 0.12], head: [0, 0.1], Rf: [-0.16, 0.12, -0.14], Lf: [0.16, 0.12, 0.12] },
  ] },
  // --- tin ----------------------------------------------------------------------------------------------------------
  // Marca del cazador: she gathers the mist by her ear, coiled over the back foot, eyes already on the prey, and whips
  // it at him off two fingers with the whole body; the arm stays out, pointing, and the hand shuts on him: yours.
  tin_mark: { dur: 1.35, hit: 0.3, lands: 0.3, keys: [
    { at: 0.16, R: ['head', -0.22, 0.02, -0.04], Re: [-0.8, 1.3, -0.2], Rd: [0.2, 0.7, -0.6], Rh: TWO, L: [0.2, 1.22, 0.42], Ld: [0, 0.3, 1], Lh: OPEN, turn: -0.7, lean: -0.08,
      head: [0.6, 0.02], hips: [-0.04, -0.12, -0.08], Rf: [-0.18, 0.12, -0.28], Lf: [0.14, 0.12, 0.2] },
    { at: 0.3, R: [0.04, 1.4, 0.62], Re: [-0.6, 1.1, 0.2], Rd: [0.1, 0, 1], Rp: [0, -1, 0], Rh: TWO, L: [0.3, 1.0, -0.22], Lh: FIST, turn: 0.5, lean: 0.26, head: [-0.35, 0],
      hips: [0.03, -0.16, 0.12], Lf: [0.14, 0.12, 0.34] },
    { at: 0.52, R: [0.02, 1.42, 0.62], lean: 0.2 },
    { at: 0.66, R: [-0.02, 1.36, 0.54], Rp: [0, 1, 0], Rh: FIST, head: [-0.3, 0.1] },
    { at: 0.84, R: [-0.04, 1.3, 0.44], Rh: FIST, turn: 0.2, lean: 0.06, head: [-0.1, 0.12], L: [0.28, 0.98, 0] },
  ] },
  // Sentidos extremos: everything goes quiet first: arms hanging, head down, one breath. The mist bursts out of her and she
  // comes up with it, then settles side-on, loose, one open hand low in front: no guard, because she will not need one.
  tin_extreme: { dur: 2.3, hit: 0.12, lands: 0.18, keys: [
    { at: 0.1, R: [-0.23, 0.94, 0.04], L: [0.23, 0.94, 0.04], Rh: REST, Lh: REST, head: [0, 0.5], lean: 0.12, hips: [0, -0.06, 0] },
    { at: 0.27, R: [-0.22, 0.93, 0.05], L: [0.22, 0.93, 0.05], head: [0, 0.58], lean: 0.17, hips: [0, -0.09, 0], shake: 0.006 },
    { at: 0.35, R: [-0.46, 1.04, -0.1], L: [0.46, 1.04, -0.1], Rd: [-0.4, -0.8, 0], Ld: [0.4, -0.8, 0], Rh: OPEN, Lh: OPEN, head: [0, -0.3], lean: -0.14, hips: [0, 0.02, 0.02], shake: 0.016 },
    { at: 0.48, shake: 0 },
    { at: 0.66, R: [-0.24, 0.98, 0.12], Rd: [0, -0.9, 0.4], Rh: REST, L: [0.16, 1.12, 0.42], Le: [0.6, 1.0, 0.1], Ld: [-0.1, 0.1, 1], Lp: [0, -0.6, -0.6], Lh: REST, turn: -0.65, head: [0.6, 0.06],
      lean: 0.02, hips: [0, -0.08, 0], Rf: [-0.16, 0.12, -0.22], Lf: [0.12, 0.12, 0.2] },
    { at: 0.92, L: [0.17, 1.09, 0.41], head: [0.6, 0.02], hips: [0, -0.09, 0] },
  ] },
  // Rastro (bronze's old hunt): she wafts the air to her nose, to one side and to the other, catches the scent, and drops into the chase
  // pointing it out.
  tin_trail: { dur: 2.3, hit: 0.18, lands: 0.3, keys: [
    { at: 0.14, R: [-0.04, 1.36, 0.46], Rd: [0.2, 0.3, 1], Rp: [0, 0.4, -1], Rh: OPEN, L: [0.34, 0.96, -0.2], Lh: REST, turn: 0.5, head: [0.4, -0.4], lean: 0.16,
      hips: [0.03, -0.06, 0], Rf: [-0.2, 0.12, -0.14], Lf: [0.18, 0.12, 0.18] },
    { at: 0.24, R: ['head', -0.02, -0.07, 0.15], head: [0.4, -0.5], lean: 0.04 },
    { at: 0.36, R: [-0.34, 1.34, 0.44], turn: -0.5, head: [-0.4, -0.4], lean: 0.16, hips: [-0.03, -0.06, 0] },
    { at: 0.46, R: ['head', -0.02, -0.07, 0.15], head: [-0.4, -0.5], lean: 0.04 },
    { at: 0.56, turn: 0, head: [0, 0.2], hips: [0, -0.14, -0.04], R: ['chest', -0.06, 0, 0.2], Rh: FIST },
    { at: 0.7, R: [-0.08, 1.2, 0.66], Rd: [0, 0, 1], Rp: [0, -1, 0], Rh: ONE, L: [0.42, 0.96, -0.3], Lh: CLAW, lean: 0.45, head: [0, -0.4], hips: [0, -0.24, 0.18],
      Lf: [0.18, 0.12, 0.44], Rf: [-0.2, 0.16, -0.26] },
    { at: 0.88, R: [-0.08, 1.18, 0.66], lean: 0.48 },
  ] },
  // Leer: she has already seen it coming: a short sway out of the line, weight on the back foot, the near hand guiding the
  // blow past her and her eyes never off him.
  tin_read: { dur: 0.8, hit: 0.2, lands: 0.12, keys: [
    { at: 0.18, hips: [0.14, -0.14, -0.1], tilt: -0.34, lean: -0.22, turn: -0.5, R: [-0.06, 1.3, 0.42], Re: [-0.5, 1.0, 0.2], Rd: [0.3, 1, 0.2], Rp: [-1, 0, 0.2], Rh: OPEN, L: [0.46, 1.08, -0.1], Lh: CLAW,
      head: [0.5, 0.05], Rf: [-0.06, 0.16, 0.1], Lf: [0.3, 0.12, -0.2] },
    { at: 0.42, R: [-0.3, 1.22, 0.3], Rd: [-0.4, 0.8, 0.5], hips: [0.16, -0.18, -0.12], tilt: -0.28, head: [0.5, 0.08] },
    { at: 0.74, hips: [0.04, -0.12, 0], tilt: -0.04, lean: 0.12, turn: -0.2, R: [-0.22, 1.1, 0.3], L: [0.24, 1.06, 0.2], head: [0.2, 0], Rf: [-0.18, 0.12, 0.14], Lf: [0.22, 0.12, -0.16] },
  ] },
  // --- zinc ---------------------------------------------------------------------------------------------------------
  // Provocar (the old rage): she provokes them: chin up, thumps her own chest twice and flings her arms wide — "come on, then".
  zinc_provoke: { dur: 1.7, hit: 0.5, keys: [
    { at: 0.14, R: [-0.46, 1.2, 0.2], L: [0.28, 0.98, -0.05], Rh: FIST, Lh: FIST, lean: 0.14, head: [0, -0.2], hips: [0, -0.08, 0.04], Rf: [-0.22, 0.12, -0.12], Lf: [0.2, 0.12, 0.18] },
    { at: 0.23, R: ['chest', 0.02, 0.02, 0.1], Re: [-0.7, 1.1, 0.2], lean: -0.1 },
    { at: 0.31, R: [-0.34, 1.26, 0.34], lean: 0.12 },
    { at: 0.39, R: ['chest', 0.02, 0.02, 0.1], lean: -0.14 },
    { at: 0.54, R: [-0.42, 1.08, 0.3], L: [0.42, 1.08, 0.3], Re: [-0.4, 1.0, -0.3], Le: [0.4, 1.0, -0.3], Rd: [-0.7, 0, 0.7], Ld: [0.7, 0, 0.7], Rp: [0, 1, 0.3], Lp: [0, 1, 0.3],
      Rh: CLAW, Lh: CLAW, lean: 0.3, head: [0.1, -0.35], hips: [0, -0.14, 0.14] },
    { at: 0.7, head: [-0.12, -0.38], R: [-0.44, 1.22, 0.3], L: [0.44, 1.22, 0.3], lean: 0.42 },
    { at: 0.86, head: [0.05, -0.3] },
  ] },
  // Contagio (the old storm): she gathers it at her heart, spins it out over everyone and ends with both arms to the sky.
  zinc_contagion: { dur: 2.1, hit: 0.55, keys: [
    { at: 0.18, R: ['chest', 0.1, 0, 0.13], L: ['chest', -0.1, -0.06, 0.15], Rh: CLAW, Lh: CLAW, lean: 0.35, head: [0, 0.45], hips: [0, -0.22, 0],
      Rf: [-0.18, 0.12, 0], Lf: [0.18, 0.12, 0], spin: 0 },
    { at: 0.3, shake: 0.025, spin: -0.5 },
    { at: 0.44, R: [-0.66, 1.2, 0.1], L: [0.66, 1.42, 0], Rh: OPEN, Lh: OPEN, lean: 0, head: [0, 0], hips: [0, -0.08, 0], spin: 2.6, shake: 0 },
    { at: 0.58, R: [-0.66, 1.46, 0], L: [0.66, 1.24, 0.1], spin: 6.2832, tilt: 0.1 },
    { at: 0.68, R: [-0.34, 1.95, 0.08], L: [0.34, 1.95, 0.08], Re: [-0.7, 1.5, 0], Le: [0.7, 1.5, 0], Rd: [-0.4, 1, 0.2], Ld: [0.4, 1, 0.2], Rp: [0, 0, 1], Lp: [0, 0, 1],
      lean: -0.3, head: [0, -0.5], tilt: 0, hips: [0, -0.02, 0] },
    { at: 0.88, R: [-0.38, 1.9, 0.08], L: [0.38, 1.9, 0.08] },
  ] },
  // Estallido (bronze's old counterpulse): arms wide, then one great clap in front of her that puts their fires out, and she shoves the wave away.
  zinc_burst: { dur: 1.5, hit: 0.46, keys: [
    { at: 0.3, R: [-0.68, 1.42, -0.1], L: [0.68, 1.42, -0.1], Re: [-0.5, 1.0, -0.4], Le: [0.5, 1.0, -0.4], Rd: [-0.7, 0.2, 0.7], Ld: [0.7, 0.2, 0.7], Rp: [1, 0, 0.4], Lp: [-1, 0, 0.4],
      Rh: OPEN, Lh: OPEN, lean: -0.24, head: [0, -0.15], hips: [0, -0.1, -0.04], Rf: [-0.24, 0.12, -0.08], Lf: [0.24, 0.12, 0.12] },
    { at: 0.46, R: [-0.025, 1.32, 0.4], L: [0.025, 1.32, 0.4], Re: [-0.6, 1.1, 0.1], Le: [0.6, 1.1, 0.1], Rd: [0, 0.2, 1], Ld: [0, 0.2, 1], Rp: [1, 0, 0], Lp: [-1, 0, 0], lean: 0.3, head: [0, 0.2], hips: [0, -0.2, 0.06] },
    { at: 0.54, shake: 0.03 },
    { at: 0.68, R: [-0.4, 1.0, 0.44], L: [0.4, 1.0, 0.44], Rd: [-0.2, 1, 0.3], Ld: [0.2, 1, 0.3], Rp: [0, 0, 1], Lp: [0, 0, 1], shake: 0, lean: 0.12, head: [0, 0] },
    { at: 0.86, R: [-0.38, 0.96, 0.36], L: [0.38, 0.96, 0.36] },
  ] },
  // Discordia: three seconds holding him: the arm out with the fingers hooked into his will, the other hand at her temple;
  // the strain climbs, she winds him round a finger, and at the end wrenches the hand over: he is hers.
  zinc_discord: { dur: 3.5, hit: 0.86, keys: [
    { at: 0.07, R: [-0.1, 1.4, 0.6], Re: [-0.55, 1.1, 0.15], Rd: [0, 0.3, 1], Rp: [0, -1, 0.2], Rh: CLAW, L: ['head', 0.12, 0.05, 0.07], Le: [0.65, 1.2, 0.3], Ld: [-0.4, 1, 0], Lp: [-1, 0, 0], Lh: TWO, head: [0, 0.14], lean: 0.12, turn: 0.15,
      hips: [0, -0.1, 0.04], Rf: [-0.18, 0.12, -0.2], Lf: [0.16, 0.12, 0.22] },
    { at: 0.25, R: [-0.04, 1.44, 0.6], shake: 0.006 },
    { at: 0.42, R: [-0.14, 1.46, 0.59], head: [0.06, 0.18], hips: [0, -0.13, 0.04], shake: 0.011 },
    { at: 0.58, R: [-0.15, 1.36, 0.6], lean: 0.18, shake: 0.016 },
    { at: 0.74, R: [-0.04, 1.36, 0.6], head: [0, 0.24], lean: 0.24, hips: [0, -0.18, 0.06], shake: 0.024 },
    { at: 0.82, R: [-0.1, 1.46, 0.54], Rd: [0.1, 0.8, 0.8], shake: 0.03 },
    { at: 0.86, R: [-0.26, 1.16, 0.42], Rd: [-0.2, 0.2, 1], Rp: [0, 1, 0], Rh: FIST, L: [0.34, 1.06, 0.1], Lh: OPEN, lean: -0.1, turn: -0.3, head: [0.28, -0.12], hips: [0, -0.1, -0.06], shake: 0.012 },
    { at: 0.93, shake: 0, R: [-0.28, 1.1, 0.36] },
  ] },
  // Arenga: a fist to her chest for her own, then up to the sky with a step forward, and she looks round at them: "with me!"
  zinc_rally: { dur: 1.7, hit: 0.44, keys: [
    { at: 0.15, R: ['chest', 0.06, 0.02, 0.1], Re: [-0.6, 1.05, 0.2], Rh: FIST, L: [0.3, 0.94, 0.04], Lh: FIST, head: [0, 0.25], lean: 0.12, hips: [0, -0.12, -0.02] },
    { at: 0.3, R: [-0.3, 1.1, 0.02], lean: 0.2, hips: [0, -0.2, -0.04], turn: -0.25, head: [0.2, 0] },
    { at: 0.44, R: [-0.2, 1.94, 0.14], Re: [-0.45, 1.6, 0], Rd: [0, 1, 0.1], Rp: [0, 0, 1], L: [0.5, 1.12, 0.16], Le: [0.45, 0.95, -0.2], Ld: [0.7, 0.2, 0.6], Lp: [0, 1, 0.2], Lh: OPEN, turn: 0.1, lean: -0.16, head: [0, -0.35],
      hips: [0, 0.01, 0.12], Rf: [-0.16, 0.16, -0.14], Lf: [0.17, 0.12, 0.3] },
    { at: 0.52, shake: 0.014 },
    { at: 0.64, head: [0.7, -0.1], R: [-0.2, 1.86, 0.16], shake: 0 },
    { at: 0.74, R: [-0.2, 1.95, 0.14], head: [0.65, -0.1] },
    { at: 0.88, R: [-0.26, 1.3, 0.26], head: [0.15, 0], lean: 0 },
  ] },
  // --- brass --------------------------------------------------------------------------------------------------------
  // Calma: both palms to him at chest height, and she lets them sink slowly, twice, breathing with him: "easy… easy".
  brass_calm: { dur: 3.4, hit: 0.88, keys: [
    { at: 0.12, R: [-0.18, 1.38, 0.46], L: [0.18, 1.38, 0.46], Re: [-0.45, 0.95, 0.1], Le: [0.45, 0.95, 0.1], Rd: [0, 1, 0.15], Ld: [0, 1, 0.15], Rp: [0, 0, 1], Lp: [0, 0, 1],
      Rh: REST, Lh: REST, head: [0.18, 0.06], tilt: -0.08, hips: [0, -0.04, 0] },
    { at: 0.34, R: [-0.2, 1.18, 0.46], L: [0.2, 1.18, 0.46], Rd: [0, 0.4, 1], Ld: [0, 0.4, 1], Rp: [0, -0.7, 0.6], Lp: [0, -0.7, 0.6], head: [-0.1, 0.12], tilt: 0.06, hips: [0, -0.09, 0] },
    // (F34: the bar takes three seconds: a second breath, the hands up again with him)
    { at: 0.54, R: [-0.18, 1.34, 0.47], L: [0.18, 1.34, 0.47], Rd: [0, 0.9, 0.5], Ld: [0, 0.9, 0.5], Rp: [0, -0.1, 1], Lp: [0, -0.1, 1], head: [0.1, 0.04], tilt: -0.05, hips: [0, -0.05, 0] },
    { at: 0.88, R: [-0.24, 0.98, 0.38], L: [0.24, 0.98, 0.38], Rd: [0, 0, 1], Ld: [0, 0, 1], Rp: [0, -1, 0], Lp: [0, -1, 0], head: [0, 0.16], tilt: 0, hips: [0, -0.12, 0] },
  ] },
  // Desaliento: she lifts a hand over him and bears down, slowly, as if pressing him to the floor; she watches him sink.
  brass_dishearten: { dur: 1.9, hit: 0.65, keys: [
    { at: 0.22, R: [-0.14, 1.86, 0.4], Re: [-0.65, 1.5, 0.1], Rd: [0, 0.2, 1], Rp: [0, -1, 0], Rh: OPEN, L: [0.2, 0.9, -0.14], Lh: REST, head: [0, -0.15], lean: -0.1,
      hips: [0, 0.02, 0], Rf: [-0.18, 0.12, -0.1], Lf: [0.18, 0.12, 0.14] },
    { at: 0.4, R: [-0.12, 1.62, 0.5], Rh: CUP, shake: 0.012 },
    { at: 0.66, R: [-0.1, 0.9, 0.46], head: [0, 0.35], lean: 0.24, hips: [0, -0.18, 0.06], shake: 0.016 },
    { at: 0.82, R: [-0.1, 0.78, 0.44], head: [-0.2, 0.42], shake: 0 },
  ] },
  // Rendición: she points him out, raises the finger high and stabs it down at the floor, twice: "on your knees". Hand on
  // her hip, chin up, she waits.
  brass_yield: { dur: 2, hit: 0.46, keys: [
    { at: 0.14, R: [-0.12, 1.38, 0.6], Rd: [0, 0, 1], Rp: [1, 0, 0], Rh: ONE, L: ['hips', 0.18, 0.04, 0.02], Le: [0.85, 1.1, -0.2], Lh: FIST, head: [0, -0.1],
      hips: [0.05, 0, 0], Rf: [-0.14, 0.12, 0.14], Lf: [0.2, 0.12, -0.1] },
    { at: 0.32, R: [-0.36, 1.78, 0.12], Re: [-0.7, 1.35, 0], Rd: [0, 1, 0], head: [0, -0.28], lean: -0.16 },
    { at: 0.46, R: [-0.3, 0.84, 0.5], Re: [-0.65, 1.2, 0], Rd: [0, -1, 0.35], head: [0, 0.28], lean: 0.26, hips: [0.03, -0.08, 0.06] },
    { at: 0.56, R: [-0.3, 1.08, 0.48], lean: 0.14 },
    { at: 0.66, R: [-0.3, 0.8, 0.5], lean: 0.28 },
    { at: 0.86, R: [-0.3, 0.8, 0.5], lean: -0.06, head: [0.08, 0.05], hips: [0.06, 0, 0] },
  ] },
  // Zona de sosiego (the old crowd): hushing a whole room: palms down, she sweeps from one end of the crowd to the other.
  brass_field: { dur: 2.1, hit: 0.4, keys: [
    { at: 0.18, R: [0.12, 1.3, 0.5], L: [0.4, 1.3, 0.36], Rd: [0.3, 0, 1], Ld: [0.6, 0, 1], Rp: [0, -1, 0], Lp: [0, -1, 0], Rh: OPEN, Lh: OPEN, turn: 0.6, head: [0.2, 0.05],
      hips: [0.03, -0.07, 0], Rf: [-0.22, 0.12, 0], Lf: [0.22, 0.12, 0] },
    { at: 0.42, R: [-0.22, 1.18, 0.54], L: [0.22, 1.18, 0.54], turn: 0, head: [0, 0.08], hips: [0, -0.13, 0] },
    { at: 0.66, R: [-0.42, 1.3, 0.34], L: [-0.1, 1.3, 0.5], Rd: [-0.6, 0, 1], Ld: [-0.3, 0, 1], turn: -0.6, head: [-0.2, 0.05], hips: [-0.03, -0.07, 0] },
    { at: 0.82, R: [-0.3, 1.04, 0.4], L: [0.2, 1.04, 0.42], turn: -0.15, head: [0, 0.14], hips: [0, -0.15, 0] },
  ] },
  // Alivio (tin's old clear mind): both hands sweep from her brow back over her head, then press down as she breathes out.
  brass_relief: { dur: 1.9, hit: 0.18, lands: 0.2, keys: [
    { at: 0.18, R: ['head', -0.05, 0.13, 0.13], L: ['head', 0.05, 0.13, 0.13], Re: [-0.6, 1.2, 0.5], Le: [0.6, 1.2, 0.5], Rd: [0.3, 1, -0.3], Ld: [-0.3, 1, -0.3],
      Rp: [0, -0.3, -1], Lp: [0, -0.3, -1], Rh: OPEN, Lh: OPEN, head: [0, 0.4], lean: 0.18 },
    { at: 0.36, R: ['head', -0.14, 0.14, -0.1], L: ['head', 0.14, 0.14, -0.1], Re: [-0.7, 1.7, 0.2], Le: [0.7, 1.7, 0.2], head: [0, -0.35], lean: -0.1 },
    { at: 0.52, R: [-0.1, 1.36, 0.3], L: [0.1, 1.36, 0.3], Re: [-0.6, 1.0, 0], Le: [0.6, 1.0, 0], Rd: [0.8, 0, 0.5], Ld: [-0.8, 0, 0.5], Rp: [0, -1, 0], Lp: [0, -1, 0], head: [0, 0], lean: 0 },
    { at: 0.76, R: [-0.12, 0.98, 0.26], L: [0.12, 0.98, 0.26], head: [0, 0.14], hips: [0, -0.07, 0], lean: 0.08 },
    { at: 0.9, R: [-0.2, 0.96, 0.18], L: [0.2, 0.96, 0.18] },
  ] },
  // --- copper -------------------------------------------------------------------------------------------------------
  // Desvanecerse: she swings her cloak across her face and drops low, turned side on.
  copper_vanish: { dur: 1.4, hit: 0.45, keys: [
    { at: 0.2, R: [-0.55, 1.2, -0.25], Rh: FIST, turn: -0.4, L: [0.3, 1.0, 0.15], head: [0.2, 0] },
    { at: 0.46, R: ['head', 0.17, 0.02, 0.18], Re: [-0.2, 1.1, 0.8], Rd: [1, 0.2, -0.1], turn: 0.85, lean: 0.4, head: [-0.5, 0.2], hips: [0, -0.4, 0], L: [0.2, 0.55, -0.2], Lh: REST,
      Rf: [-0.14, 0.12, 0.18], Lf: [0.18, 0.12, -0.24] },
    { at: 0.8, hips: [0, -0.46, 0], lean: 0.46, turn: 0.95 },
  ] },
  // Señuelo: she moulds a shape of herself in both hands, sets it down where she stands and slips back out of it.
  copper_decoy: { dur: 1.7, hit: 0.6, keys: [
    { at: 0.18, R: [-0.07, 1.22, 0.36], L: [0.07, 1.34, 0.36], Rp: [0, 1, 0], Lp: [0, -1, 0], Rd: [0.6, 0, 1], Ld: [-0.6, 0, 1], Rh: CUP, Lh: CUP, head: [0, 0.4], hips: [0, -0.1, 0] },
    { at: 0.28, R: [0.08, 1.3, 0.36], L: [-0.08, 1.26, 0.36], Rp: [1, 0, 0], Lp: [-1, 0, 0] },
    { at: 0.38, R: [-0.08, 1.36, 0.36], L: [0.08, 1.18, 0.36], Rp: [0, -1, 0], Lp: [0, 1, 0] },
    { at: 0.56, R: [-0.14, 0.56, 0.42], L: [0.14, 0.56, 0.42], Rp: [0, -1, 0], Lp: [0, -1, 0], Rh: OPEN, Lh: OPEN, hips: [0, -0.42, 0], lean: 0.55, head: [0, 0.3],
      Rf: [-0.18, 0.12, -0.18], Lf: [0.18, 0.12, 0.16] },
    { at: 0.76, hips: [-0.12, -0.2, -0.24], lean: 0.2, R: [-0.34, 1.05, -0.08], L: ['head', 0.02, -0.05, 0.16], Ld: [-0.2, 1, 0], Lp: [-1, 0, 0], Lh: ONE, head: [0.3, 0],
      Rf: [-0.28, 0.12, -0.36], Lf: [0.02, 0.18, -0.08] },
    { at: 0.9, hips: [-0.13, -0.16, -0.26], Lf: [0, 0.12, -0.12] },
  ] },
  // Nube de cobre: she breaks it in her fist by her ear and bowls it underarm, low and long; then a palm spreads the
  // smoke where it fell.
  copper_cloud: { dur: 1.35, hit: 0.42, keys: [
    { at: 0.14, R: ['head', -0.16, 0, 0.08], Re: [-0.65, 1.25, 0.1], Rd: [0, 1, 0.2], Rh: FIST, L: [0.16, 1.2, 0.4], Lh: OPEN, Ld: [0, 0.6, 1], Lp: [0, -0.6, 1], head: [0.15, 0.1], hips: [0, -0.06, -0.02] },
    { at: 0.28, R: [-0.36, 0.86, -0.46], Re: [-0.5, 1.15, -0.45], Rd: [0, -0.4, -1], Rp: [0, -0.4, 1], L: [0.22, 1.3, 0.52], turn: -0.55, lean: 0.3, head: [0.45, -0.1], hips: [0, -0.22, -0.06],
      Rf: [-0.18, 0.14, -0.3], Lf: [0.16, 0.12, 0.3] },
    { at: 0.42, R: [-0.14, 0.92, 0.6], Re: [-0.45, 1.0, 0.1], Rd: [0, 0.3, 1], Rp: [0, 1, 0.2], Rh: FLUNG, L: [0.46, 1.02, -0.18], turn: 0.4, lean: 0.42, head: [-0.3, -0.2], hips: [0, -0.28, 0.16] },
    { at: 0.56, R: [-0.06, 1.36, 0.54], Rd: [0, 1, 0.5] },
    { at: 0.72, R: [-0.34, 1.16, 0.52], Rd: [-0.2, 0.9, 0.6], Rp: [0, 0, 1], Rh: OPEN, turn: 0, lean: 0.14, head: [0, 0], hips: [0, -0.14, 0.08] },
    { at: 0.88, R: [-0.44, 1.06, 0.4], L: [0.32, 0.98, 0.04] },
  ] },
  // Coming back from it: she opens the cloak with a flick of both arms and rises out of the crouch, there again. (Not a
  // cast: the logic plays it when the invisibility ends by itself; if an attack ends it, the attack is the exit.)
  copper_vanish_end: { dur: 0.9, hit: 0.35, keys: [
    { at: 0.1, hips: [0, -0.4, 0], lean: 0.4, turn: 0.7, R: ['head', 0.16, 0, 0.18], Re: [-0.2, 1.1, 0.8], Rd: [1, 0.2, -0.1], Rh: FIST, L: ['chest', -0.12, -0.04, 0.16], Lh: FIST, head: [-0.45, 0.2],
      Rf: [-0.14, 0.12, 0.18], Lf: [0.18, 0.12, -0.24] },
    { at: 0.36, hips: [0, -0.12, 0], lean: -0.08, turn: 0, R: [-0.62, 1.22, 0.02], L: [0.62, 1.1, -0.04], Re: [-0.5, 1.0, -0.3], Le: [0.5, 1.0, -0.3], Rh: OPEN, Lh: OPEN, Rd: [-1, 0.1, 0.1], Ld: [1, -0.1, 0.1], head: [0, -0.15] },
    { at: 0.72, R: [-0.4, 0.94, 0.02], L: [0.4, 0.92, 0], lean: 0.04, head: [0, 0], hips: [0, -0.04, 0], Rf: [-0.15, 0.12, 0.06], Lf: [0.15, 0.12, -0.04] },
  ] },
  // Espejo: she brings up a flat hand between her face and his, like a looking glass, turns it over, and he gets his own
  // feeling back off it.
  copper_mirror: { dur: 1.4, hit: 0.5, keys: [
    { at: 0.18, R: ['head', 0, 0, 0.2], Re: [-0.55, 1.1, 0.35], Rd: [0.2, 1, 0], Rp: [0, 0, -1], Rh: OPEN, L: ['chest', -0.1, -0.16, 0.15], Ld: [-1, 0, 0.2], Lp: [0, 1, 0], Lh: OPEN, head: [0.1, 0.12], tilt: 0.1, hips: [0, -0.08, -0.02] },
    { at: 0.34, head: [-0.1, 0.08] },
    { at: 0.5, R: [-0.04, 1.46, 0.54], Rd: [0, 1, 0.1], Rp: [0, 0, 1], L: [0.12, 1.18, 0.36], Lp: [0, 0.4, 1], Ld: [-0.8, 0.5, 0.2], lean: 0.14, tilt: -0.08, head: [0, -0.1], hips: [0, -0.12, 0.1],
      Lf: [0.15, 0.12, 0.22], Rf: [-0.16, 0.12, -0.12] },
    { at: 0.57, shake: 0.014 },
    { at: 0.74, R: [-0.06, 1.44, 0.52], shake: 0 },
    { at: 0.89, R: [-0.24, 1.08, 0.3], L: [0.24, 1.0, 0.2], tilt: 0, lean: 0.04 },
  ] },
  // Paso de humo: she folds into her cloak, forearm over her face, and spins through it, one hand trailing the smoke behind
  // her; she comes out of the turn low and side on. The dash is the logic's (ctl.charge), as pewter's.
  copper_step: { dur: 0.85, hit: 0.12, charges: true, keys: [
    { at: 0.12, run: 1, hips: [0, -0.26, 0.08], lean: 0.5, turn: 0.4, spin: 0, R: ['head', 0.15, -0.02, 0.18], Re: [-0.25, 1.05, 0.7], Rd: [1, 0.1, 0], Rh: FIST, L: [0.42, 0.92, -0.38], Ld: [0.3, -0.2, -1], Lh: OPEN, head: [-0.3, -0.1] },
    { at: 0.46, run: 1, spin: 6.2832, hips: [0, -0.28, 0.08], lean: 0.46 },
    { at: 0.6, run: 0, hips: [0, -0.36, -0.06], lean: 0.3, turn: 0.75, L: [0.56, 1.16, -0.24], Ld: [0.8, 0.3, -0.5], R: ['chest', 0.1, 0.04, 0.18], head: [-0.6, -0.1], Rf: [-0.12, 0.12, 0.3], Lf: [0.22, 0.14, -0.3] },
    { at: 0.85, hips: [0, -0.14, 0], lean: 0.12, turn: 0.2, L: [0.36, 0.98, -0.02], R: [-0.2, 1.06, 0.26], head: [-0.15, 0] },
  ] },
  // --- bronze -------------------------------------------------------------------------------------------------------
  // Pulso: down on one knee with her palm flat on the ground to feel for them; then her head snaps up.
  bronze_pulse: { dur: 1.8, hit: 0.5, keys: [
    { at: 0.3, hips: [0, -0.54, 0], lean: 0.75, Rf: [-0.16, 0.16, -0.42], Lf: [0.2, 0.12, 0.24], R: [-0.12, 0.08, 0.46], Re: [-0.65, 0.6, 0.2], Rd: [0, -0.15, 1], Rp: [0, -1, 0],
      Rh: OPEN, L: [0.22, 0.6, 0.22], Lh: REST, head: [0, 0.45] },
    { at: 0.44, head: [0.35, 0.4], tilt: 0.08 },
    { at: 0.52, head: [0, -0.7], tilt: 0, lean: 0.6, shake: 0.02 },
    { at: 0.62, shake: 0 },
    { at: 0.84, head: [-0.3, -0.5] },
    { at: 0.92, hips: [0, -0.4, 0] },
  ] },
  // Sondeo (tin's old focus): both hands to her temples, head bowed in thought, then she looks up through it, sharp.
  bronze_probe: { dur: 1.8, hit: 0.24, lands: 0.25, keys: [
    { at: 0.24, R: ['head', -0.1, 0.08, 0.05], L: ['head', 0.1, 0.08, 0.05], Re: [-0.65, 1.3, 0.35], Le: [0.65, 1.3, 0.35], Rd: [0.35, 1, -0.2], Ld: [-0.35, 1, -0.2],
      Rp: [1, 0, 0], Lp: [-1, 0, 0], Rh: CUP, Lh: CUP, head: [0, 0.45], lean: 0.16, hips: [0, -0.04, 0] },
    { at: 0.38, head: [0.14, 0.5], tilt: 0.06 },
    { at: 0.5, head: [-0.14, 0.52], tilt: -0.06 },
    { at: 0.58, head: [0, -0.12], tilt: 0, lean: 0.06 },
    { at: 0.82, R: ['head', -0.1, 0.08, 0.05], L: ['head', 0.1, 0.08, 0.05], head: [0, -0.08] },
  ] },
  // Latido: a palm on her heart, two beats through the whole of her, and the hand opens out to the ones beside her: "hear
  // it too".
  bronze_heartbeat: { dur: 1.9, hit: 0.55, keys: [
    { at: 0.14, R: ['chest', 0.06, 0.02, 0.09], Re: [-0.6, 1.0, 0.2], Rd: [1, 0.2, 0], Rp: [0, 0, -1], Rh: OPEN, L: [0.28, 0.94, 0.06], Lh: REST, head: [0, 0.42], hips: [0, -0.06, 0] },
    { at: 0.22, hips: [0, -0.12, 0], lean: 0.12 },
    { at: 0.28, hips: [0, -0.05, 0], lean: 0.02 },
    { at: 0.34, hips: [0, -0.12, 0], lean: 0.12 },
    { at: 0.4, hips: [0, -0.04, 0], lean: 0 },
    { at: 0.56, R: [-0.52, 1.2, 0.3], L: [0.52, 1.2, 0.3], Re: [-0.45, 0.95, -0.1], Le: [0.45, 0.95, -0.1], Rd: [-0.7, 0.2, 0.7], Ld: [0.7, 0.2, 0.7], Rp: [0, 1, 0.3], Lp: [0, 1, 0.3], Lh: OPEN, head: [0.25, -0.1], lean: -0.06 },
    { at: 0.74, head: [-0.3, -0.05], R: [-0.54, 1.14, 0.3], L: [0.54, 1.14, 0.3] },
    { at: 0.89, R: [-0.34, 0.96, 0.14], L: [0.34, 0.96, 0.14], head: [0, 0.05] },
  ] },
};
