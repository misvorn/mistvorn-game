// F13-F20: one hand-made choreography per active power (none shared, none from a stock clip). perform.js plays them.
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
  // Ráfaga: a fistful out of the pouch, wound across her body, then sown in one wide backhand arc.
  steel_coin_burst: { dur: 1.1, hit: 0.5, keys: [
    { at: 0.18, R: ['hips', -0.14, -0.02, 0.12], Rh: CUP, head: [-0.2, 0.35], lean: 0.12, hips: [0, -0.03, 0] },
    { at: 0.38, R: [0.3, 1.16, 0.2], Re: [-0.1, 0.9, 0.6], Rh: FIST, L: [0.34, 1.1, -0.15], Lh: CUP, turn: 0.75, lean: 0.18, head: [-0.5, 0.05],
      hips: [0.04, -0.12, -0.04], Rf: [-0.18, 0.12, -0.18], Lf: [0.14, 0.12, 0.22] },
    { at: 0.5, R: [-0.12, 1.3, 0.56], Re: [-0.6, 1.0, 0.2], Rd: [-0.2, 0, 1], Rp: [0, 0, 1], Rh: FLUNG, turn: -0.1, lean: 0.2, hips: [-0.02, -0.12, 0.08], L: [0.4, 1.0, -0.2] },
    { at: 0.66, R: [-0.62, 1.34, 0.02], Re: [-0.5, 0.9, -0.5], Rd: [-1, 0.1, -0.1], Rp: [0, -1, 0], turn: -0.75, lean: 0.08, head: [0.35, 0], hips: [-0.06, -0.08, 0.06] },
    { at: 0.85, R: [-0.5, 1.15, -0.2], turn: -0.55, hips: [-0.03, -0.04, 0.02] },
  ] },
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
  // Lanza: a javelin throw. Side on, spear arm far back at the ear, the other hand sighting the target; one long step,
  // hips first, the arm whips over the top and follows through across her body.
  steel_spear: { dur: 1.35, hit: 0.56, keys: [
    { at: 0.16, R: ['hips', -0.14, 0.05, 0.1], L: ['hips', -0.02, 0.05, 0.18], Rh: CUP, Lh: CUP, head: [0, 0.3], lean: 0.1 },
    { at: 0.38, R: [-0.34, 1.62, -0.38], Re: [-0.75, 1.35, -0.1], Rd: [0, 0.1, 1], Rp: [0.3, 1, 0], Rh: FIST,
      L: [0.14, 1.48, 0.55], Le: [0.5, 1.1, 0.2], Ld: [0, 0.1, 1], Lh: OPEN, turn: -0.95, lean: -0.22, tilt: 0.14, head: [0.8, -0.05],
      hips: [-0.03, -0.1, -0.18], Rf: [-0.2, 0.12, -0.38], Lf: [0.1, 0.2, 0.18] },
    { at: 0.48, R: [-0.36, 1.66, -0.3], hips: [0, -0.15, 0.04], Lf: [0.12, 0.12, 0.42], turn: -0.7, lean: -0.25 },
    { at: 0.56, R: [-0.14, 1.68, 0.5], Re: [-0.6, 1.6, 0.1], Rd: [0, -0.1, 1], Rp: [0, -1, 0.2], Rh: FLUNG, L: [0.4, 1.15, 0.05], Lh: FIST, turn: 0.15, lean: 0.25, head: [0, 0],
      hips: [0.02, -0.14, 0.22], tilt: -0.05 },
    { at: 0.7, R: [0.28, 0.82, 0.42], Re: [-0.3, 1.2, 0.4], Rd: [0.4, -0.8, 0.4], L: [0.38, 1.05, -0.3], turn: 0.75, lean: 0.55, head: [-0.5, -0.3],
      hips: [0.04, -0.16, 0.3], Rf: [-0.14, 0.34, -0.2] },
    { at: 0.86, R: [0.26, 0.86, 0.34], lean: 0.4, Rf: [-0.18, 0.14, 0.02], hips: [0.02, -0.1, 0.22] },
  ] },
  // --- iron -------------------------------------------------------------------------------------------------------
  // Imán: both arms spread to the coins on the floor, she rakes them in to her and drops them in the pouch.
  iron_coin_magnet: { dur: 1.6, hit: 0.3, lands: 0.22, keys: [
    { at: 0.22, R: [-0.5, 0.98, 0.36], L: [0.5, 0.98, 0.36], Rd: [-0.3, -0.4, 1], Ld: [0.3, -0.4, 1], Rp: [0, -1, 0.3], Lp: [0, -1, 0.3], Rh: OPEN, Lh: OPEN, lean: 0.3, head: [0, 0.2],
      hips: [0, -0.2, 0.05], Rf: [-0.22, 0.12, -0.14], Lf: [0.22, 0.12, 0.16] },
    { at: 0.5, R: [-0.34, 1.06, 0.38], L: [0.34, 1.06, 0.38], Rh: CLAW, Lh: CLAW, Rp: [0.4, 0.4, -0.6], Lp: [-0.4, 0.4, -0.6], lean: 0.1 },
    { at: 0.68, R: ['chest', -0.04, -0.06, 0.2], L: ['chest', 0.04, -0.06, 0.2], Rp: [1, 0.3, 0], Lp: [-1, 0.3, 0], Rh: CUP, Lh: CUP, lean: -0.12, head: [0, 0.35], hips: [0, -0.04, 0] },
    { at: 0.86, R: ['hips', -0.15, 0, 0.13], L: ['chest', 0.1, -0.12, 0.16], Rp: [1, 0, 0], head: [-0.25, 0.45], lean: 0.05 },
  ] },
  // Arrastre: she catches him with one hand and hauls him in like a rope, hand over hand, leaning back on her heel.
  iron_drag: { dur: 1.9, hit: 0.2, lands: 0.2, keys: [
    { at: 0.14, R: [-0.1, 1.34, 0.6], Rd: [0, 0, 1], Rp: [1, 0, 0], Rh: OPEN, L: [0.18, 1.12, 0.2], Lh: CLAW, turn: 0.3, lean: 0.2, head: [-0.2, 0], hips: [0, -0.1, 0.06],
      Rf: [-0.16, 0.12, -0.22], Lf: [0.14, 0.12, 0.26] },
    { at: 0.22, R: [-0.06, 1.3, 0.56], Rh: FIST },
    { at: 0.4, R: [-0.24, 1.04, 0.0], Re: [-0.5, 1.0, -0.5], L: [0.02, 1.3, 0.55], Lh: OPEN, turn: -0.4, lean: -0.25, hips: [-0.02, -0.18, -0.14], head: [0.25, 0] },
    { at: 0.46, Lh: FIST },
    { at: 0.62, L: [0.24, 1.0, 0.0], Le: [0.5, 1.0, -0.5], R: [-0.02, 1.3, 0.55], Rh: OPEN, turn: 0.45, lean: -0.3, hips: [0.02, -0.2, -0.18], head: [-0.25, 0] },
    { at: 0.68, Rh: FIST },
    { at: 0.84, R: [-0.22, 1.0, -0.02], L: [0.12, 1.08, 0.12], turn: -0.35, lean: -0.34, hips: [0, -0.22, -0.22] },
  ] },
  // Gancho: she flicks the coin up to where she wants to be, takes the line in both hands and yanks herself to it.
  iron_hook: { dur: 1.2, hit: 0.22, lands: 0.18, keys: [
    { at: 0.1, R: ['hips', -0.16, 0.02, 0.1], Rh: TWO, head: [0, -0.3], hips: [0, -0.12, 0] },
    { at: 0.22, R: [-0.14, 1.78, 0.42], Re: [-0.5, 1.2, 0.2], Rd: [0, 0.8, 0.7], Rh: FLUNG, head: [0, -0.55], lean: -0.1, L: [0.3, 1.0, -0.1] },
    { at: 0.38, R: [-0.08, 1.7, 0.4], L: [0.06, 1.55, 0.34], Rd: [0, 0.8, 0.7], Ld: [0, 0.8, 0.7], Rh: FIST, Lh: FIST, hips: [0, -0.28, -0.05], lean: 0.2 },
    { at: 0.55, R: [-0.2, 1.1, 0.06], L: [0.14, 1.04, 0.08], Re: [-0.45, 1.0, -0.5], Le: [0.45, 1.0, -0.5], lean: -0.1, head: [0, -0.4], hips: [0, 0.14, 0.06],
      Rf: [-0.12, 0.52, -0.26], Lf: [0.12, 0.36, -0.1] },
    { at: 0.68, hips: [0, 0.1, 0.04], Rf: [-0.12, 0.4, -0.22], Lf: [0.12, 0.26, -0.06] },
    { at: 0.82, hips: [0, -0.16, 0], lean: 0.2, Rf: [-0.14, 0.12, -0.06], Lf: [0.16, 0.12, 0.06] },
  ] },
  // Desarme: she catches his weapon with one hand, gets the other on it too, tugs, wrenches it round like a wheel and
  // hurls it away to her side; her eyes follow it to the floor.
  iron_disarm: { dur: 1.7, hit: 0.56, lands: 0.32, keys: [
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
  // Atracción masiva: she gathers the whole crowd in her open arms, hooks them all and tears them in to her.
  iron_mass_yank: { dur: 1.5, hit: 0.52, lands: 0.3, keys: [
    { at: 0.26, R: [-0.6, 1.42, 0.2], L: [0.6, 1.42, 0.2], Rd: [-0.5, 0, 1], Ld: [0.5, 0, 1], Rp: [0.7, 0, 0.7], Lp: [-0.7, 0, 0.7], Rh: OPEN, Lh: OPEN, lean: 0.22, head: [0, -0.1],
      hips: [0, -0.2, 0], Rf: [-0.3, 0.12, 0], Lf: [0.3, 0.12, 0] },
    { at: 0.46, R: [-0.5, 1.3, 0.34], L: [0.5, 1.3, 0.34], Rh: CLAW, Lh: CLAW, shake: 0.02, lean: 0.3 },
    { at: 0.56, R: ['chest', 0.1, -0.04, 0.14], L: ['chest', -0.1, -0.1, 0.16], Re: [-0.55, 1.0, -0.4], Le: [0.55, 1.0, -0.4], Rh: FIST, Lh: FIST, lean: -0.3,
      hips: [0, -0.36, -0.1], head: [0, 0.3], shake: 0 },
    { at: 0.84, lean: -0.18, hips: [0, -0.26, -0.06] },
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
  // Martillazo: a quick leap with both fists overhead and the right one comes down into the ground, on one knee. The
  // shock wave is the logic's, 0.3 s in.
  pewter_slam: { dur: 1.35, hit: 0.22, lands: 0.3, keys: [
    { at: 0.05, hips: [0, -0.22, -0.04], lean: 0.35, R: [-0.3, 0.85, -0.2], L: [0.3, 0.85, -0.2], Rh: FIST, Lh: FIST, Rf: [-0.18, 0.12, 0], Lf: [0.18, 0.12, 0] },
    { at: 0.14, hips: [0, 0.4, 0], lean: -0.3, R: [-0.08, 1.96, -0.1], L: [0.08, 1.96, -0.1], Re: [-0.6, 1.8, 0.1], Le: [0.6, 1.8, 0.1], head: [0, -0.25],
      Rf: [-0.14, 0.72, -0.22], Lf: [0.16, 0.6, 0.1] },
    { at: 0.22, hips: [0, -0.52, 0.04], lean: 0.95, turn: 0.2, R: [-0.1, 0.1, 0.42], Re: [-0.6, 0.7, 0.3], Rd: [0, -1, 0.1], L: [0.55, 0.95, -0.2], Le: [0.5, 1.1, -0.5],
      head: [0, -0.35], Rf: [-0.16, 0.16, -0.44], Lf: [0.2, 0.12, 0.28] },
    { at: 0.27, shake: 0.035 },
    { at: 0.55, shake: 0, hips: [0, -0.5, 0.04], lean: 0.85, head: [0, -0.55], R: [-0.1, 0.1, 0.42] },
    { at: 0.84, hips: [0, -0.1, 0], lean: 0.2, R: [-0.28, 0.9, 0.12], L: [0.3, 0.92, 0], turn: 0, Rf: [-0.14, 0.12, 0], Lf: [0.18, 0.12, 0.04] },
  ] },
  // Furia: fists clenched low, she hunches shaking, then roars it out with her chest to the sky.
  pewter_fury: { dur: 1.8, hit: 0.45, lands: 0.35, keys: [
    { at: 0.2, R: [-0.22, 0.98, 0.18], L: [0.22, 0.98, 0.18], Re: [-0.6, 1.1, -0.1], Le: [0.6, 1.1, -0.1], Rh: FIST, Lh: FIST, lean: 0.45, head: [0, 0.5], hips: [0, -0.2, 0],
      Rf: [-0.26, 0.12, -0.04], Lf: [0.26, 0.12, 0.08], shake: 0.012 },
    { at: 0.38, R: [-0.12, 1.16, 0.26], L: [0.12, 1.16, 0.26], lean: 0.55, hips: [0, -0.26, 0], shake: 0.03 },
    { at: 0.48, R: [-0.52, 0.92, -0.06], L: [0.52, 0.92, -0.06], Re: [-0.7, 1.35, -0.3], Le: [0.7, 1.35, -0.3], lean: -0.42, head: [0, -0.75], hips: [0, -0.14, 0.02], shake: 0.035 },
    { at: 0.78, lean: -0.36, head: [0, -0.65], shake: 0.03 },
    { at: 0.9, shake: 0, lean: 0.1, head: [0, 0.1], R: [-0.32, 0.94, 0.06], L: [0.32, 0.94, 0.06] },
  ] },
  // --- tin ----------------------------------------------------------------------------------------------------------
  // Foco: both hands to her temples, head bowed in thought, then she looks up through it, sharp.
  tin_focus: { dur: 1.8, hit: 0.24, lands: 0.25, keys: [
    { at: 0.24, R: ['head', -0.1, 0.08, 0.05], L: ['head', 0.1, 0.08, 0.05], Re: [-0.65, 1.3, 0.35], Le: [0.65, 1.3, 0.35], Rd: [0.35, 1, -0.2], Ld: [-0.35, 1, -0.2],
      Rp: [1, 0, 0], Lp: [-1, 0, 0], Rh: CUP, Lh: CUP, head: [0, 0.45], lean: 0.16, hips: [0, -0.04, 0] },
    { at: 0.38, head: [0.14, 0.5], tilt: 0.06 },
    { at: 0.5, head: [-0.14, 0.52], tilt: -0.06 },
    { at: 0.58, head: [0, -0.12], tilt: 0, lean: 0.06 },
    { at: 0.82, R: ['head', -0.1, 0.08, 0.05], L: ['head', 0.1, 0.08, 0.05], head: [0, -0.08] },
  ] },
  // Marca del cazador: side on like a stalker, two fingers from her own eyes to the prey, then drawn slowly across her
  // throat.
  tin_mark: { dur: 1.9, hit: 0.42, lands: 0.35, keys: [
    { at: 0.18, R: ['head', -0.05, 0.08, 0.14], Re: [-0.6, 1.1, 0.3], Rd: [0.3, 0.5, -0.4], Rh: TWO, L: [0.24, 0.95, 0.12], Lh: CLAW, hips: [0, -0.12, 0], lean: 0.24, turn: -0.45,
      head: [0.4, -0.15], Rf: [-0.18, 0.12, -0.26], Lf: [0.16, 0.12, 0.24] },
    { at: 0.28, R: ['head', -0.05, 0.08, 0.14] },
    { at: 0.42, R: [-0.08, 1.3, 0.62], Rd: [0, 0, 1], Rp: [0, -1, 0], Re: [-0.6, 1.1, 0.1], head: [0.1, 0], turn: -0.1 },
    { at: 0.55, R: [-0.08, 1.3, 0.62] },
    { at: 0.66, R: ['head', 0.14, -0.07, 0.12], Rd: [1, 0, 0.1], Rp: [0, -1, 0], Re: [-0.7, 1.4, 0.2], head: [0, 0.05], turn: 0 },
    { at: 0.8, R: ['head', -0.2, -0.08, 0.1], Rd: [0.4, -0.1, 0.6], head: [-0.12, 0.14], tilt: 0.1 },
    { at: 0.9, R: ['head', -0.24, -0.12, 0.1] },
  ] },
  // Mente despejada: both hands sweep from her brow back over her head, then press down as she breathes out.
  tin_clear_mind: { dur: 1.9, hit: 0.18, lands: 0.2, keys: [
    { at: 0.18, R: ['head', -0.05, 0.13, 0.13], L: ['head', 0.05, 0.13, 0.13], Re: [-0.6, 1.2, 0.5], Le: [0.6, 1.2, 0.5], Rd: [0.3, 1, -0.3], Ld: [-0.3, 1, -0.3],
      Rp: [0, -0.3, -1], Lp: [0, -0.3, -1], Rh: OPEN, Lh: OPEN, head: [0, 0.4], lean: 0.18 },
    { at: 0.36, R: ['head', -0.14, 0.14, -0.1], L: ['head', 0.14, 0.14, -0.1], Re: [-0.7, 1.7, 0.2], Le: [0.7, 1.7, 0.2], head: [0, -0.35], lean: -0.1 },
    { at: 0.52, R: [-0.1, 1.36, 0.3], L: [0.1, 1.36, 0.3], Re: [-0.6, 1.0, 0], Le: [0.6, 1.0, 0], Rd: [0.8, 0, 0.5], Ld: [-0.8, 0, 0.5], Rp: [0, -1, 0], Lp: [0, -1, 0], head: [0, 0], lean: 0 },
    { at: 0.76, R: [-0.12, 0.98, 0.26], L: [0.12, 0.98, 0.26], head: [0, 0.14], hips: [0, -0.07, 0], lean: 0.08 },
    { at: 0.9, R: [-0.2, 0.96, 0.18], L: [0.2, 0.96, 0.18] },
  ] },
  // Sentidos extremos: a hand cupped behind one ear, then behind the other, then a visor over her eyes to scan far off.
  tin_extreme: { dur: 2.1, hit: 0.14, lands: 0.18, keys: [
    { at: 0.14, L: ['head', 0.13, 0.05, 0], Le: [0.7, 1.2, 0.4], Ld: [0, 1, 0], Lp: [-0.2, 0, 1], Lh: CUP, head: [-0.55, 0.05], tilt: -0.1, hips: [0, -0.07, 0], R: [-0.3, 0.95, 0.1], Rh: REST },
    { at: 0.3, head: [-0.65, 0.1] },
    { at: 0.46, R: ['head', -0.13, 0.05, 0], Re: [-0.7, 1.2, 0.4], Rd: [0, 1, 0], Rp: [0.2, 0, 1], Rh: CUP, L: [0.3, 0.95, 0.1], Lh: REST, head: [0.6, 0.08], tilt: 0.1 },
    { at: 0.6, R: ['head', -0.13, 0.05, 0], head: [0.65, 0.1] },
    { at: 0.72, R: ['head', -0.04, 0.16, 0.13], Rd: [1, 0, 0.1], Rp: [0, -1, 0], Re: [-0.7, 1.5, 0.3], Rh: OPEN, head: [0.45, -0.05], turn: 0.4, tilt: 0, lean: 0.12 },
    { at: 0.9, head: [-0.45, -0.05], turn: -0.4 },
  ] },
  // --- zinc ---------------------------------------------------------------------------------------------------------
  // Ira: she provokes him: chin up, thumps her own chest twice and flings her arms wide — "come on, then".
  zinc_fury: { dur: 1.7, hit: 0.5, keys: [
    { at: 0.14, R: [-0.46, 1.2, 0.2], L: [0.28, 0.98, -0.05], Rh: FIST, Lh: FIST, lean: 0.14, head: [0, -0.2], hips: [0, -0.08, 0.04], Rf: [-0.22, 0.12, -0.12], Lf: [0.2, 0.12, 0.18] },
    { at: 0.23, R: ['chest', 0.02, 0.02, 0.1], Re: [-0.7, 1.1, 0.2], lean: -0.1 },
    { at: 0.31, R: [-0.34, 1.26, 0.34], lean: 0.12 },
    { at: 0.39, R: ['chest', 0.02, 0.02, 0.1], lean: -0.14 },
    { at: 0.54, R: [-0.42, 1.08, 0.3], L: [0.42, 1.08, 0.3], Re: [-0.4, 1.0, -0.3], Le: [0.4, 1.0, -0.3], Rd: [-0.7, 0, 0.7], Ld: [0.7, 0, 0.7], Rp: [0, 1, 0.3], Lp: [0, 1, 0.3],
      Rh: CLAW, Lh: CLAW, lean: 0.3, head: [0.1, -0.35], hips: [0, -0.14, 0.14] },
    { at: 0.7, head: [-0.12, -0.38], R: [-0.44, 1.22, 0.3], L: [0.44, 1.22, 0.3], lean: 0.42 },
    { at: 0.86, head: [0.05, -0.3] },
  ] },
  // Pánico: she rears up over him with claws high, then lunges at his face like a beast.
  zinc_panic: { dur: 1.4, hit: 0.55, keys: [
    { at: 0.3, R: [-0.4, 1.86, 0.1], L: [0.4, 1.86, 0.1], Re: [-0.7, 1.4, 0], Le: [0.7, 1.4, 0], Rd: [-0.2, 0.7, 0.7], Ld: [0.2, 0.7, 0.7], Rp: [0, -0.3, 1], Lp: [0, -0.3, 1],
      Rh: CLAW, Lh: CLAW, lean: -0.3, head: [0, -0.1], hips: [0, 0.07, -0.06], Rf: [-0.16, 0.17, -0.1], Lf: [0.16, 0.17, 0.02] },
    { at: 0.46, shake: 0.02, lean: -0.34 },
    { at: 0.57, R: [-0.24, 1.3, 0.62], L: [0.24, 1.3, 0.62], Rd: [0.1, -0.3, 1], Ld: [-0.1, -0.3, 1], Rp: [0, -1, 0.2], Lp: [0, -1, 0.2], lean: 0.62, head: [0, -0.55],
      hips: [0, -0.24, 0.26], Lf: [0.18, 0.12, 0.48], Rf: [-0.18, 0.12, -0.18], shake: 0.025 },
    { at: 0.8, shake: 0.03, lean: 0.55 },
    { at: 0.9, shake: 0 },
  ] },
  // Avaricia: she holds the coin up where they can all see it, turns it, kisses it goodbye and flips it away.
  zinc_greed: { dur: 1.6, hit: 0.64, keys: [
    { at: 0.16, R: ['hips', -0.14, 0.02, 0.12], Rh: CUP, head: [-0.1, 0.3] },
    { at: 0.3, R: [-0.2, 1.66, 0.3], Re: [-0.55, 1.1, 0.2], Rd: [0, 1, 0.2], Rp: [0.6, 0, 0.6], Rh: TWO, L: ['hips', 0.18, 0.02, 0.04], Le: [0.8, 1.1, -0.2], Lh: FIST,
      head: [-0.2, -0.28], hips: [0.07, -0.02, 0], tilt: 0.1 },
    { at: 0.4, R: [-0.3, 1.66, 0.28], Rp: [-0.6, 0, 0.6] },
    { at: 0.5, R: ['head', -0.03, -0.02, 0.15], Rp: [0, 0, -1], head: [0, 0.12], tilt: 0 },
    { at: 0.58, R: [-0.3, 1.02, 0.1], Rp: [0, 1, 0], Rd: [0, -0.3, 1], hips: [0, -0.08, -0.02] },
    { at: 0.66, R: [-0.22, 1.5, 0.56], Re: [-0.5, 1.0, 0.1], Rd: [0, 0.8, 0.8], Rh: FLUNG, head: [0, -0.35], hips: [0, 0, 0.08] },
    { at: 0.86, R: [-0.24, 1.42, 0.48], head: [0, 0.2], lean: 0.1 },
  ] },
  // Domar: down on one knee, an open hand held low as to a wary animal; she calls it in and lays the hand on her heart.
  zinc_tame: { dur: 2.2, hit: 0.7, keys: [
    { at: 0.22, hips: [0, -0.46, -0.02], lean: 0.24, Rf: [-0.18, 0.16, -0.4], Lf: [0.18, 0.12, 0.24], R: [-0.1, 0.78, 0.55], Re: [-0.5, 0.7, 0.1], Rd: [0, -0.1, 1], Rp: [0, 1, 0],
      Rh: CUP, L: [0.2, 0.62, 0.18], Lh: REST, head: [0, 0.1], tilt: 0.07 },
    { at: 0.38, R: [-0.08, 0.8, 0.58], Rh: OPEN, tilt: -0.07, head: [0.12, 0.06] },
    { at: 0.48, Rh: CLAW, R: [-0.08, 0.84, 0.5] },
    { at: 0.56, Rh: OPEN, R: [-0.08, 0.8, 0.56], head: [-0.1, 0.08] },
    { at: 0.64, Rh: CLAW, R: [-0.08, 0.88, 0.44] },
    { at: 0.76, R: ['chest', 0.05, 0.03, 0.12], Rd: [1, 0.4, 0], Rp: [0, 0, -1], Rh: REST, head: [0, 0.2], lean: 0.1, tilt: 0 },
    { at: 0.9, hips: [0, -0.42, -0.02] },
  ] },
  // Tormenta de emociones: she gathers it at her heart, spins it out over everyone and ends with both arms to the sky.
  zinc_storm: { dur: 2.1, hit: 0.55, keys: [
    { at: 0.18, R: ['chest', 0.1, 0, 0.13], L: ['chest', -0.1, -0.06, 0.15], Rh: CLAW, Lh: CLAW, lean: 0.35, head: [0, 0.45], hips: [0, -0.22, 0],
      Rf: [-0.18, 0.12, 0], Lf: [0.18, 0.12, 0], spin: 0 },
    { at: 0.3, shake: 0.025, spin: -0.5 },
    { at: 0.44, R: [-0.66, 1.2, 0.1], L: [0.66, 1.42, 0], Rh: OPEN, Lh: OPEN, lean: 0, head: [0, 0], hips: [0, -0.08, 0], spin: 2.6, shake: 0 },
    { at: 0.58, R: [-0.66, 1.46, 0], L: [0.66, 1.24, 0.1], spin: 6.2832, tilt: 0.1 },
    { at: 0.68, R: [-0.34, 1.95, 0.08], L: [0.34, 1.95, 0.08], Re: [-0.7, 1.5, 0], Le: [0.7, 1.5, 0], Rd: [-0.4, 1, 0.2], Ld: [0.4, 1, 0.2], Rp: [0, 0, 1], Lp: [0, 0, 1],
      lean: -0.3, head: [0, -0.5], tilt: 0, hips: [0, -0.02, 0] },
    { at: 0.88, R: [-0.38, 1.9, 0.08], L: [0.38, 1.9, 0.08] },
  ] },
  // --- brass --------------------------------------------------------------------------------------------------------
  // Calma: both palms to him at chest height, and she lets them sink slowly, breathing with him: "easy… easy".
  brass_calm: { dur: 2, hit: 0.5, keys: [
    { at: 0.22, R: [-0.18, 1.38, 0.46], L: [0.18, 1.38, 0.46], Re: [-0.45, 0.95, 0.1], Le: [0.45, 0.95, 0.1], Rd: [0, 1, 0.15], Ld: [0, 1, 0.15], Rp: [0, 0, 1], Lp: [0, 0, 1],
      Rh: REST, Lh: REST, head: [0.18, 0.06], tilt: -0.08, hips: [0, -0.04, 0] },
    { at: 0.5, R: [-0.2, 1.18, 0.46], L: [0.2, 1.18, 0.46], Rd: [0, 0.4, 1], Ld: [0, 0.4, 1], Rp: [0, -0.7, 0.6], Lp: [0, -0.7, 0.6], head: [-0.1, 0.12], tilt: 0.06, hips: [0, -0.09, 0] },
    { at: 0.8, R: [-0.24, 0.98, 0.38], L: [0.24, 0.98, 0.38], Rd: [0, 0, 1], Ld: [0, 0, 1], Rp: [0, -1, 0], Lp: [0, -1, 0], head: [0, 0.16], tilt: 0, hips: [0, -0.12, 0] },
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
  // Sosegar multitud: hushing a whole room: palms down, she sweeps from one end of the crowd to the other.
  brass_crowd: { dur: 2.1, hit: 0.4, keys: [
    { at: 0.18, R: [0.12, 1.3, 0.5], L: [0.4, 1.3, 0.36], Rd: [0.3, 0, 1], Ld: [0.6, 0, 1], Rp: [0, -1, 0], Lp: [0, -1, 0], Rh: OPEN, Lh: OPEN, turn: 0.6, head: [0.2, 0.05],
      hips: [0.03, -0.07, 0], Rf: [-0.22, 0.12, 0], Lf: [0.22, 0.12, 0] },
    { at: 0.42, R: [-0.22, 1.18, 0.54], L: [0.22, 1.18, 0.54], turn: 0, head: [0, 0.08], hips: [0, -0.13, 0] },
    { at: 0.66, R: [-0.42, 1.3, 0.34], L: [-0.1, 1.3, 0.5], Rd: [-0.6, 0, 1], Ld: [-0.3, 0, 1], turn: -0.6, head: [-0.2, 0.05], hips: [-0.03, -0.07, 0] },
    { at: 0.82, R: [-0.3, 1.04, 0.4], L: [0.2, 1.04, 0.42], turn: -0.15, head: [0, 0.14], hips: [0, -0.15, 0] },
  ] },
  // Paz absoluta: a slow rite: arms rise in a wide circle, palms meet above her head and come down to her chest; she bows.
  brass_peace: { dur: 2.4, hit: 0.65, keys: [
    { at: 0.18, R: [-0.62, 1.2, 0.05], L: [0.62, 1.2, 0.05], Rp: [0, 1, 0], Lp: [0, 1, 0], Rd: [-1, 0, 0], Ld: [1, 0, 0], Rh: OPEN, Lh: OPEN, head: [0, -0.1],
      Rf: [-0.09, 0.12, 0], Lf: [0.09, 0.12, 0] },
    { at: 0.38, R: [-0.04, 1.93, 0.05], L: [0.04, 1.93, 0.05], Re: [-0.8, 1.6, 0], Le: [0.8, 1.6, 0], Rd: [0, 1, 0], Ld: [0, 1, 0], Rp: [1, 0, 0], Lp: [-1, 0, 0], head: [0, -0.4], lean: -0.08 },
    { at: 0.62, R: ['chest', -0.025, 0.01, 0.2], L: ['chest', 0.025, 0.01, 0.2], Re: [-0.7, 1.15, 0.2], Le: [0.7, 1.15, 0.2], head: [0, 0.15], lean: 0 },
    { at: 0.76, head: [0, 0.55], lean: 0.32, hips: [0, -0.04, -0.06] },
    { at: 0.9, head: [0, 0.5], lean: 0.28 },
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
  // Nube compartida: she opens her cloak from behind and folds it forward over the ones with her, calling them under.
  copper_shared: { dur: 1.9, hit: 0.55, keys: [
    { at: 0.2, R: [-0.36, 0.95, -0.36], L: [0.36, 0.95, -0.36], Rh: FIST, Lh: FIST, lean: -0.15, head: [0, -0.1], Rf: [-0.22, 0.12, -0.06], Lf: [0.22, 0.12, 0.08] },
    { at: 0.42, R: [-0.68, 1.62, -0.04], L: [0.68, 1.62, -0.04], Re: [-0.5, 1.1, -0.3], Le: [0.5, 1.1, -0.3], lean: -0.2, head: [0, -0.2] },
    { at: 0.6, R: [-0.3, 1.34, 0.46], L: [0.3, 1.34, 0.46], Rd: [0.5, -0.1, 1], Ld: [-0.5, -0.1, 1], Rp: [0.6, -0.8, 0], Lp: [-0.6, -0.8, 0], Rh: CUP, Lh: CUP, lean: 0.3, head: [0, 0.1], hips: [0, -0.14, 0.05] },
    { at: 0.74, R: ['chest', -0.14, -0.02, 0.26], L: ['chest', 0.14, -0.02, 0.26], Rp: [0, 0, -1], Lp: [0, 0, -1], head: [0.25, 0.05] },
    { at: 0.88, head: [-0.25, 0.05] },
  ] },
  // Nube fantasma: a finger to her lips, then she draws a veil down over her face and sinks into it.
  copper_ghost: { dur: 2.1, hit: 0.62, keys: [
    { at: 0.18, R: ['head', -0.01, -0.01, 0.14], Re: [-0.45, 1.0, 0.35], Rd: [0.1, 1, 0], Rp: [1, 0, 0], Rh: ONE, head: [0.1, 0.1], lean: 0.08, L: [0.28, 1.0, 0.12], Lh: REST },
    { at: 0.32, head: [-0.35, 0.12] },
    { at: 0.44, R: ['head', 0.03, 0.2, 0.17], Re: [-0.7, 1.4, 0.4], Rd: [1, 0, 0], Rp: [0, 0, -1], Rh: OPEN, head: [0, 0] },
    { at: 0.66, R: ['head', 0.03, -0.16, 0.18], head: [0, 0.4], hips: [0, -0.34, 0], lean: 0.3, L: [0.34, 0.66, -0.06], Rf: [-0.14, 0.12, -0.2], Lf: [0.14, 0.12, 0.14] },
    { at: 0.86, R: ['chest', 0.1, -0.22, 0.2], hips: [0, -0.48, 0], lean: 0.45, head: [0, 0.55] },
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
  // Cazar: she wafts the air to her nose, to one side and to the other, catches the scent, and drops into the chase
  // pointing it out.
  bronze_hunt: { dur: 2.3, hit: 0.7, keys: [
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
  // Contrapulso: arms wide, then one great clap in front of her that puts their fires out, and she shoves the wave away.
  bronze_counter: { dur: 1.5, hit: 0.46, keys: [
    { at: 0.3, R: [-0.68, 1.42, -0.1], L: [0.68, 1.42, -0.1], Re: [-0.5, 1.0, -0.4], Le: [0.5, 1.0, -0.4], Rd: [-0.7, 0.2, 0.7], Ld: [0.7, 0.2, 0.7], Rp: [1, 0, 0.4], Lp: [-1, 0, 0.4],
      Rh: OPEN, Lh: OPEN, lean: -0.24, head: [0, -0.15], hips: [0, -0.1, -0.04], Rf: [-0.24, 0.12, -0.08], Lf: [0.24, 0.12, 0.12] },
    { at: 0.46, R: [-0.025, 1.32, 0.4], L: [0.025, 1.32, 0.4], Re: [-0.6, 1.1, 0.1], Le: [0.6, 1.1, 0.1], Rd: [0, 0.2, 1], Ld: [0, 0.2, 1], Rp: [1, 0, 0], Lp: [-1, 0, 0], lean: 0.3, head: [0, 0.2], hips: [0, -0.2, 0.06] },
    { at: 0.54, shake: 0.03 },
    { at: 0.68, R: [-0.4, 1.0, 0.44], L: [0.4, 1.0, 0.44], Rd: [-0.2, 1, 0.3], Ld: [0.2, 1, 0.3], Rp: [0, 0, 1], Lp: [0, 0, 1], shake: 0, lean: 0.12, head: [0, 0] },
    { at: 0.86, R: [-0.38, 0.96, 0.36], L: [0.38, 0.96, 0.36] },
  ] },
};
