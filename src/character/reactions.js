// F29: what a fighter's body does when something happens to it, each reaction its own hand-made full-body pose over
// time (not a reused clip): where the blow came from, how hard, a parried blow that leaves him dazed, a blow taken on
// the guard. The stickman builds the joints from these angles (`react` in stickman.js), so bones keep their lengths.
//
// A key is { t (s), pelvis: [forward, up, right] (fractions of the height), trunk: [pitch, roll, yaw],
// head: [pitch, roll, yaw] (on top of the trunk), armL / armR: [swing, out, bend], kneel: [0 to 1] }, angles in radians:
//   pitch > 0 leans forward, roll > 0 leans to his right, yaw > 0 turns the shoulders to his right;
//   swing 0 hangs, π/2 points ahead, π straight up, < 0 behind; out > 0 away from the body; bend > 0 the elbow forward.
// What a key leaves out keeps the key before. Side reactions are written for a blow shoving him to his right (it came
// from his left) and mirrored for the other side. `loop(time, t)` adds a looping part after the keys (dazed).
//   poseAt(REACTIONS.front, t, mirror, time) → the pose at that moment · weightAt(REACTIONS.front, t) → how much it shows

export const REST = { pelvis: [0, 0, 0], trunk: [0, 0, 0], head: [0, 0, 0], armL: [0.12, 0.14, 0.35], armR: [0.12, 0.14, 0.35], kneel: [0], spear: null };
// spear (F28): where both hands hold it, [fwd, up, right] of the middle of the grips from the chest (fractions of h, in his
// own frame, not the trunk's), [pitch (+ tip down), yaw (+ tip to his left)], and the gap between the hands (m); the arms
// reach for it (two-bone IK), the right hand behind. Without it the arms follow their angles.
const GUARD = { pelvis: [-0.01, -0.07, 0], trunk: [0.18, 0, 0.1], head: [0.15, 0, 0], armL: [1.35, -0.25, 1.25], armR: [1.05, -0.05, 1.45],
  spear: [0.17, -0.03, 0, 0.05, 1.45, 0.6] };

// F32: Vin's high guard (a boxer's): fists closed in front of the face at the cheekbones, about a fist apart, the lead
// (left) one a little ahead; elbows dropped over the ribs and apart; a little crouched with the weight back, the trunk
// bladed ~23 degrees (left forward) and rounded, the chin tucked, eyes still ahead. fists: [fwd, up, gap, lead] from the
// head (fractions of h) and how much each arm (L, R) goes to them (stickman react(), two-bone IK)
const FISTS = [0.13, -0.03, 0.085, 0.03];
const VIN_GUARD = { pelvis: [-0.025, -0.05, 0], trunk: [0.14, 0, 0.4], head: [0.26, 0, -0.4], armL: [0.5, 0.15, 2.3], armR: [0.45, 0.15, 2.4], fists: [...FISTS, 1, 1] };
const PARRY_FISTS = [...FISTS, 0, 1];   // (the lead arm parries; the rear fist stays up)

export const REACTIONS = {
  // F32: held while her guard is up (player.js weighs it in and out)
  vinGuard: { dur: Infinity, fade: 0.1, keys: [{ t: 0 }, { t: 0.1, ...VIN_GUARD }] },
  // F32: a blow taken on her guard: the forearms driven back at her face as one (fists closed, elbows apart), the trunk
  // rocks back, a beat, back in guard
  vinGuardHit: { dur: 0.32, fade: 0.02, keys: [
    { t: 0, ...VIN_GUARD },
    { t: 0.05, ...VIN_GUARD, pelvis: [-0.07, -0.075, 0], trunk: [-0.3, 0, 0.5], head: [-0.05, 0, -0.5], fists: [0.075, 0.012, 0.08, 0.015, 1, 1] },
    { t: 0.17, ...VIN_GUARD, pelvis: [-0.035, -0.06, 0], trunk: [0.2, 0, 0.36], head: [0.3, 0, -0.36], fists: [0.125, -0.01, 0.085, 0.035, 1, 1] },
    { t: 0.32, ...VIN_GUARD },
  ] },
  // F32: a parry: the lead forearm cocks across the chest (wind), sweeps out hard to her left knocking the blow aside, the
  // trunk unwinding with it, holds the flourish (open, chin up) through the freeze, then comes back into guard
  vinParry: { dur: 0.42, fade: 0.02, keys: [
    { t: 0, ...VIN_GUARD },
    { t: 0.035, pelvis: [-0.02, -0.06, 0], trunk: [0.14, 0, 0.58], head: [0.2, 0, -0.5], armL: [0.95, -0.55, 2.2], armR: [0.72, -0.32, 2.1], fists: PARRY_FISTS },
    { t: 0.085, pelvis: [0.015, -0.065, 0], trunk: [0.06, 0, -0.32], head: [0.08, 0, 0.26], armL: [1.5, 1.05, 1.15], armR: [0.78, -0.3, 2.1], fists: PARRY_FISTS },
    { t: 0.13, pelvis: [0.02, -0.065, 0], trunk: [0.04, 0, -0.42], head: [0.02, 0, 0.32], armL: [1.42, 1.35, 1.0], armR: [0.8, -0.28, 2.05], fists: PARRY_FISTS },
    { t: 0.24, pelvis: [0.01, -0.06, 0], trunk: [0.05, 0, -0.38], head: [0.05, 0, 0.3], armL: [1.36, 1.3, 1.05], armR: [0.78, -0.3, 2.05], fists: PARRY_FISTS },
    { t: 0.42, ...VIN_GUARD },
  ] },
  // a jab to the face or chest: snaps back from the waist, chin up, hands thrown up, then hunches over it covering up
  front: { dur: 0.55, keys: [
    { t: 0 },
    { t: 0.06, pelvis: [-0.03, -0.015, 0], trunk: [-0.38, 0, 0], head: [-0.4, 0, 0], armL: [1.0, 0.35, 0.7], armR: [0.85, 0.45, 0.5] },
    { t: 0.2, pelvis: [-0.02, -0.03, 0], trunk: [0.22, 0, 0], head: [0.3, 0, 0], armL: [0.95, 0.05, 1.9], armR: [0.9, 0.1, 1.9] },
    { t: 0.55, ...REST },
  ] },
  // struck from behind: pitched forward, head snapped back, arms flung behind, then reaching ahead to catch himself
  back: { dur: 0.55, keys: [
    { t: 0 },
    { t: 0.06, pelvis: [0.04, -0.02, 0], trunk: [0.5, 0, 0], head: [-0.45, 0, 0], armL: [-0.9, 0.45, 0.15], armR: [-0.9, 0.45, 0.15] },
    { t: 0.22, pelvis: [0.03, -0.04, 0], trunk: [0.35, 0, 0], head: [-0.05, 0, 0], armL: [0.7, 0.55, 0.3], armR: [0.6, 0.6, 0.3] },
    { t: 0.55, ...REST },
  ] },
  // from his left: bends away to the right, shoulders wrenched round, the struck arm clutched in, the other out to balance
  side: { dur: 0.55, keys: [
    { t: 0 },
    { t: 0.06, pelvis: [0, -0.02, 0.035], trunk: [0.1, 0.42, -0.4], head: [0, 0.4, -0.2], armL: [0.5, -0.1, 1.9], armR: [0.3, 1.1, 0.25] },
    { t: 0.24, pelvis: [0, -0.03, 0.02], trunk: [0.15, 0.2, -0.15], head: [0.1, 0.1, 0], armL: [0.6, 0, 1.7], armR: [0.25, 0.7, 0.3] },
    { t: 0.55, ...REST },
  ] },
  // a finisher or a critical from the front: thrown back, arms windmilling wide, sinks, folds forward to recover
  heavyFront: { dur: 1.0, keys: [
    { t: 0 },
    { t: 0.07, pelvis: [-0.05, -0.02, 0], trunk: [-0.62, 0, 0], head: [-0.45, 0, 0], armL: [1.9, 0.7, 0.25], armR: [2.1, 0.6, 0.25] },
    { t: 0.3, pelvis: [-0.04, -0.04, 0], trunk: [-0.45, 0.12, 0.15], head: [-0.1, 0.1, 0], armL: [1.2, 1.25, 0.5], armR: [0.6, 1.3, 0.5] },
    { t: 0.55, pelvis: [0, -0.08, 0], trunk: [0.42, 0, 0], head: [0.35, 0, 0], armL: [0.55, 0.35, 0.9], armR: [0.45, 0.4, 0.9] },
    { t: 0.8, pelvis: [0, -0.05, 0], trunk: [0.25, 0, 0], head: [0.15, 0, 0], armL: [0.4, 0.25, 0.7], armR: [0.4, 0.25, 0.7] },
    { t: 1.0, ...REST },
  ] },
  // a critical from behind: thrown forward almost off his feet, arms back, then hands out ahead, bent double
  heavyBack: { dur: 1.0, keys: [
    { t: 0 },
    { t: 0.07, pelvis: [0.06, -0.03, 0], trunk: [0.78, 0, 0], head: [-0.55, 0, 0], armL: [-1.2, 0.6, 0.2], armR: [-1.1, 0.7, 0.2] },
    { t: 0.32, pelvis: [0.05, -0.07, 0], trunk: [0.7, 0, 0], head: [0.1, 0, 0], armL: [1.1, 0.45, 0.35], armR: [1.0, 0.5, 0.35] },
    { t: 0.6, pelvis: [0.02, -0.08, 0], trunk: [0.45, 0, 0], head: [0.25, 0, 0], armL: [0.6, 0.3, 0.6], armR: [0.6, 0.3, 0.6] },
    { t: 1.0, ...REST },
  ] },
  // a heavy blow from his left: spun half round to the right, staggering, both arms flung out
  heavySide: { dur: 1.0, keys: [
    { t: 0 },
    { t: 0.07, pelvis: [0, -0.03, 0.05], trunk: [0.15, 0.6, -0.75], head: [0.1, 0.55, -0.3], armL: [0.8, 0.9, 0.6], armR: [0.4, 1.5, 0.2] },
    { t: 0.35, pelvis: [0, -0.06, 0.04], trunk: [0.35, 0.35, -0.45], head: [0.2, 0.25, -0.1], armL: [0.5, 0.5, 1.2], armR: [0.5, 1.0, 0.4] },
    { t: 0.7, pelvis: [0, -0.05, 0.01], trunk: [0.3, 0.1, -0.1], head: [0.2, 0, 0], armL: [0.4, 0.3, 0.8], armR: [0.4, 0.4, 0.6] },
    { t: 1.0, ...REST },
  ] },
  // his blow parried: the weapon arm knocked up and back, reeling, then dazed until he comes to (dur: the stun)
  parried: { dur: 1.5, keys: [
    { t: 0 },
    { t: 0.08, pelvis: [-0.05, -0.02, -0.02], trunk: [-0.5, -0.18, 0.35], head: [-0.5, -0.1, 0.2], armL: [1.6, 1.05, 0.35], armR: [2.6, 0.45, 0.15] },
    { t: 0.35, pelvis: [-0.03, -0.05, 0], trunk: [-0.25, -0.1, 0.2], head: [-0.15, 0, 0.1], armL: [1.0, 1.1, 0.4], armR: [1.7, 0.85, 0.3] },
    { t: 0.65, pelvis: [0, -0.075, 0], trunk: [0.32, 0, 0], head: [0.55, 0, 0], armL: [0.18, 0.28, 0.12], armR: [0.2, 0.3, 0.12] },
  ],
  // dazed: knees gone, the trunk circling, head lolling, arms dangling loose
  loop: (time, t) => {
    const k = Math.min(Math.max((t - 0.55) / 0.3, 0), 1), a = time * 1.9;
    return { pelvis: [0.02 * Math.sin(a) * k, -0.02 * Math.abs(Math.sin(a * 0.5)) * k, 0.05 * Math.cos(a) * k],
      trunk: [0.14 * Math.sin(a) * k, 0.3 * Math.cos(a) * k, 0.14 * Math.sin(a * 0.7) * k],
      head: [0.2 * Math.sin(time * 1.5) * k, 0.55 * Math.sin(time * 1.2) * k, 0.2 * Math.cos(time * 1.1) * k],
      armL: [0.18 * Math.sin(a + 1) * k, 0.08 * Math.cos(a) * k, 0], armR: [0.18 * Math.sin(a + 2.5) * k, 0.08 * Math.sin(a) * k, 0] };
  } },
  // LF3: he gives the alarm: the free hand to his mouth, a breath back, and he throws the shout out of his chest
  shout: { dur: 1.0, fade: 0.1, keys: [
    { t: 0 },
    { t: 0.14, pelvis: [-0.02, 0, 0], trunk: [-0.2, 0, 0.1], head: [-0.28, 0, 0], armL: [1.5, 0.1, 2.2], armR: [0.35, 0.35, 0.6], fists: [0.085, 0.02, 0.03, 0, 1, 0] },
    { t: 0.3, pelvis: [0.03, -0.015, 0], trunk: [0.2, 0, -0.08], head: [-0.3, 0, 0], armL: [1.5, 0.1, 2.2], armR: [0.6, 0.55, 0.5], fists: [0.095, 0.02, 0.03, 0, 1, 0] },
    { t: 0.7, pelvis: [0.025, -0.015, 0], trunk: [0.16, 0, -0.06], head: [-0.26, 0, 0], armL: [1.5, 0.1, 2.2], armR: [0.55, 0.5, 0.5], fists: [0.095, 0.02, 0.03, 0, 1, 0] },
    { t: 1.0, ...REST, fists: [0.1, -0.1, 0.1, 0, 0, 0] },
  ] },
  // LF6: his guard broken (pewter's Contragolpe, on a block): both arms ripped wide open, chest bare, head thrown back;
  // he staggers open like that (the window to hit him), then sags over his knees and gathers himself (dur: the stun)
  guardBroken: { dur: 1.5, keys: [
    { t: 0 },
    { t: 0.07, pelvis: [-0.06, -0.03, 0], trunk: [-0.42, 0, 0], head: [-0.5, 0, 0], armL: [0.1, 1.95, 0.25], armR: [0.1, 2.15, 0.2] },
    { t: 0.35, pelvis: [-0.08, -0.06, 0.02], trunk: [-0.34, 0.12, 0.1], head: [-0.25, 0.15, 0], armL: [-0.1, 1.6, 0.4], armR: [-0.1, 1.8, 0.35] },
    { t: 0.7, pelvis: [-0.04, -0.09, 0], trunk: [0.12, -0.05, -0.1], head: [0.3, 0, 0], armL: [0.2, 0.9, 0.4], armR: [0.2, 1.0, 0.4] },
    { t: 1.05, pelvis: [0, -0.11, 0], trunk: [0.5, 0, 0], head: [0.4, 0, 0], armL: [0.5, 0.12, 0.35], armR: [0.5, 0.12, 0.35] },
    { t: 1.5, pelvis: [0, -0.1, 0], trunk: [0.46, 0, 0], head: [0.1, 0, 0], armL: [0.5, 0.12, 0.35], armR: [0.5, 0.12, 0.35] },
  ], loop: (time, t) => ({ trunk: [0, 0.05 * Math.sin(time * 5) * Math.min(t * 2, 1), 0] }) },
  // guard up while he blocks: crouched, spear held across with both hands at the chest
  guard: { dur: Infinity, keys: [{ t: 0 }, { t: 0.1, ...GUARD }] },
  // a blow taken on the guard: the guard holds, he is driven back, braced, and settles into it again
  blocked: { dur: 0.45, keys: [
    { t: 0, ...GUARD },
    { t: 0.06, pelvis: [-0.04, -0.09, 0], trunk: [-0.12, 0, 0.18], head: [-0.05, 0, 0], armL: [1.55, -0.2, 1.05], armR: [1.25, 0, 1.25] },
    { t: 0.25, ...GUARD, trunk: [0.22, 0, 0.1] },
    { t: 0.45, ...GUARD },
  ] },
};

// F29 (7): how he carries himself in each state of L29 (the label over his head says which; these show it). Held for
// as long as the state lasts, faded in slower (`fade`), mostly loops: what he does, not a pose struck once.
const sway = (time, f, a) => a * Math.sin(time * f);
export const MOODS = {
  // calmed (brass): weapon arm lowered, shoulders dropped, a slow deep breath
  soothed: { dur: Infinity, fade: 0.5, keys: [{ t: 0, pelvis: [0, -0.01, 0], trunk: [0.04, 0, 0], head: [0.12, 0.08, 0], armL: [0.05, 0.08, 0.15], armR: [0.03, 0.06, 0.1] }],
    loop: (time) => ({ trunk: [sway(time, 1.2, 0.03), 0, 0], head: [sway(time, 1.2, 0.04), 0, 0] }) },
  // inflamed (zinc): bent forward, chin up at you, fists up and shaking
  rioted: { dur: Infinity, fade: 0.3, keys: [{ t: 0, pelvis: [0.02, -0.04, 0], trunk: [0.32, 0, 0], head: [-0.3, 0, 0], armL: [0.75, 0.3, 1.6], armR: [0.6, 0.35, 1.7] }],
    loop: (time) => ({ trunk: [sway(time, 9, 0.025), sway(time, 7, 0.02), 0], armL: [sway(time, 13, 0.06), 0, 0], armR: [sway(time, 11, 0.06), 0, 0] }) },
  // the Storm (zinc): the same rage, bigger: arms wide, swaying side to side
  raging: { dur: Infinity, fade: 0.3, keys: [{ t: 0, pelvis: [0.02, -0.05, 0], trunk: [0.4, 0, 0], head: [-0.35, 0, 0], armL: [0.9, 0.85, 1.2], armR: [0.85, 0.9, 1.2] }],
    loop: (time) => ({ trunk: [0, sway(time, 3, 0.15), sway(time, 3, 0.12)], head: [0, sway(time, 3, -0.1), 0] }) },
  // disheartened (brass): hunched, head hanging, arms dead at his sides
  disheartened: { dur: Infinity, fade: 0.6, keys: [{ t: 0, pelvis: [-0.01, -0.025, 0], trunk: [0.38, 0, 0], head: [0.62, 0, 0], armL: [0.02, -0.02, 0.08], armR: [0.02, -0.02, 0.08] }],
    loop: (time) => ({ head: [sway(time, 0.8, 0.05), sway(time, 0.5, 0.06), 0] }) },
  // panicked (zinc): running hunched, arms over his head, looking back over each shoulder in turn
  panicked: { dur: Infinity, fade: 0.25, keys: [{ t: 0, trunk: [0.28, 0, 0], head: [0, 0, 0], armL: [1.9, 0.6, 1.8], armR: [1.8, 0.6, 1.9] }],
    loop: (time) => ({ trunk: [0, 0, sway(time, 2.4, 0.3)], head: [-0.15, 0, 1.25 * Math.sign(Math.sin(time * 2.4)) * Math.min(Math.abs(Math.sin(time * 2.4)) * 3, 1)] }) },
  // lost you (copper): looking about him, slowly, one way then the other, weapon half raised
  lost: { dur: Infinity, fade: 0.5, keys: [{ t: 0, pelvis: [0, -0.02, 0], trunk: [0.1, 0, 0], head: [-0.05, 0, 0], armL: [0.4, 0.25, 0.9], armR: [0.55, 0.2, 1.0] }],
    loop: (time) => ({ trunk: [0, 0, sway(time, 1.6, 0.35)], head: [sway(time, 2.2, 0.12), 0, sway(time, 1.6, 0.8)] }) },
  // tamed (zinc and brass): following you at ease, bowed head, hands loose together in front
  tamed: { dur: Infinity, fade: 0.5, keys: [{ t: 0, trunk: [0.08, 0, 0], head: [0.3, 0.1, 0], armL: [0.35, -0.25, 1.1], armR: [0.35, -0.25, 1.1] }] },
  // LF7: controlled (zinc's Discordia): a puppet: hung stiff from the shoulders, elbows lifted as if by strings, head
  // fallen to one side, and now and then a tug runs through him
  controlled: { dur: Infinity, fade: 0.35, keys: [{ t: 0, pelvis: [0.01, 0, 0], trunk: [-0.06, 0.05, 0], head: [0.22, 0.42, 0.1], armL: [0.25, 0.62, 0.75], armR: [0.2, 0.55, 0.95] }],
    loop: (time) => {
      const u = time % 1.7, tug = u < 0.35 ? Math.sin(u / 0.35 * Math.PI) : 0, side = Math.floor(time / 1.7) % 2 ? 1 : -1;
      return { pelvis: [0, 0.008 * tug, 0], trunk: [-0.1 * tug, 0.08 * tug * side, sway(time, 1.1, 0.05)], head: [-0.2 * tug, -0.3 * tug, 0.35 * tug * side],
        armL: [0.35 * tug * (side > 0), 0.2 * tug, 0], armR: [0.35 * tug * (side < 0), 0.2 * tug, 0] };
    } },
  // LF7: asleep (brass's Calma, its bar full): down on his knees and sunk back on his heels, folded over, head on his
  // chest, arms dead in his lap; he breathes slow and deep
  asleep: { dur: Infinity, fade: 0.7, keys: [{ t: 0 }, { t: 0.5, trunk: [0.2, 0.06, 0], head: [0.5, 0.1, 0], pelvis: [0, -0.06, 0] },
    { t: 1.2, pelvis: [-0.07, -0.25, 0], trunk: [0.48, 0.12, 0], head: [0.75, 0.28, 0], armL: [0.3, 0.06, 0.25], armR: [0.22, 0.1, 0.2], kneel: [1] }],
    loop: (time) => ({ pelvis: [0, sway(time, 1.1, 0.004), 0], trunk: [sway(time, 1.1, 0.045), sway(time, 0.55, 0.03), 0], head: [sway(time, 1.1, 0.05), 0, 0] }) },
  // greedy (zinc): leaning after the coin, both hands reaching for it
  greedy: { dur: Infinity, fade: 0.3, keys: [{ t: 0, pelvis: [0.03, -0.03, 0], trunk: [0.35, 0, 0], head: [-0.2, 0, 0], armL: [1.25, 0.2, 0.25], armR: [1.3, 0.15, 0.25] }],
    loop: (time) => ({ armL: [sway(time, 6, 0.1), 0, sway(time, 6, 0.2)], armR: [sway(time, 6, -0.1), 0, sway(time, 6, -0.2)] }) },
  // surrendered (brass): on his knees, hands up, head bowed
  surrendered: { dur: Infinity, fade: 0.5, keys: [{ t: 0 }, { t: 0.6, pelvis: [-0.02, -0.22, 0], trunk: [0.05, 0, 0], head: [0.35, 0, 0], armL: [2.75, 0.4, 0.5], armR: [2.75, 0.4, 0.5], kneel: [1] }],
    loop: (time) => ({ armL: [sway(time, 5, 0.03), 0, 0], armR: [sway(time, 5.5, 0.03), 0, 0] }) },
  // disarmed (iron): spear gone, empty hands open and out in front, backing off
  disarmed: { dur: Infinity, fade: 0.3, keys: [{ t: 0, pelvis: [-0.02, -0.02, 0], trunk: [-0.08, 0, 0], head: [-0.05, 0, 0], armL: [0.85, 0.45, 0.6], armR: [0.85, 0.45, 0.6] }] },
};

// F28: the soldier's attacks with the spear, timed by phase (t: 0 to 1 the wind-up, 1 to 2 the active, 2 to 3 the
// recovery: they follow FL4's timings whatever they are tuned to); the hit lands at t = 1 (C4)
const STANCE = { pelvis: [0, -0.02, 0], trunk: [0.06, 0, 0.12], head: [0, 0, -0.12], armL: [0.9, 0.1, 0.9], armR: [0.4, 0.2, 1.2],
  spear: [0.12, -0.14, -0.01, -0.12, 0, 0.55] };
export const ATTACK_POSES = {
  // F27: on guard while he moves fighting: knees bent, spear held out pointing at you
  stance: { keys: [{ t: 0, ...STANCE }, { t: 3, ...STANCE }] },
  // thrust: weight onto the back foot, hips and shoulders turned back, spear drawn to the hip pointing at you, a small
  // sink; then hips first, arms after, spear straight out at chest height; then left exposed, spear low, weight back in two
  thrust: { keys: [
    { t: 0, ...STANCE },
    { t: 0.75, pelvis: [-0.035, -0.045, 0.01], trunk: [0.02, 0, -0.55], head: [0, 0, 0.5], spear: [-0.02, -0.2, 0.07, -0.06, 0.05, 0.5] },
    { t: 1, pelvis: [0.05, -0.03, 0], trunk: [0.18, 0, 0.05], head: [-0.15, 0, -0.05], spear: [0.25, -0.08, 0.02, -0.02, 0, 0.3] },
    { t: 1.6, pelvis: [0.08, -0.04, 0], trunk: [0.3, 0, 0.2], head: [-0.25, 0, -0.2], spear: [0.36, -0.04, 0, 0, 0, 0.14] },
    { t: 2.3, pelvis: [0.07, -0.06, 0], trunk: [0.34, 0, 0.18], head: [-0.15, 0, -0.1], spear: [0.28, -0.22, 0, 0.4, 0, 0.18] },
    { t: 2.65, pelvis: [0.03, -0.04, 0], trunk: [0.18, 0, 0.12], head: [-0.05, 0, -0.1], spear: [0.18, -0.19, 0, 0.2, 0, 0.4] },
    { t: 3, ...STANCE } ] },
  // sweep: spear taken to the back side, the torso wound hard; a flat arc at the waist pivoting on the front foot; then
  // carried past, half turned away
  sweep: { keys: [
    { t: 0, ...STANCE },
    { t: 0.8, pelvis: [-0.02, -0.05, 0.02], trunk: [0.1, -0.05, -0.85], head: [0, 0, 0.75], spear: [0.0, -0.12, 0.16, 0.1, -1.45, 0.55] },
    { t: 1, pelvis: [0.02, -0.05, 0], trunk: [0.15, 0, -0.2], head: [0, 0, 0.2], spear: [0.22, -0.12, 0.08, 0.05, -0.4, 0.5] },
    { t: 1.7, pelvis: [0.03, -0.05, -0.02], trunk: [0.2, 0.05, 0.8], head: [0, 0, -0.45], spear: [0.12, -0.12, -0.16, 0.08, 1.4, 0.5] },
    { t: 2.3, pelvis: [0.02, -0.04, -0.03], trunk: [0.22, 0.05, 1.05], head: [0.05, 0, -0.55], spear: [0.02, -0.16, -0.18, 0.3, 1.85, 0.5] },
    { t: 3, ...STANCE } ] },
  // lunge: a longer, lower wind-up (crouched, spear back), a leap forward, landing on a bent knee, a long recovery
  lunge: { keys: [
    { t: 0, ...STANCE },
    { t: 0.85, pelvis: [-0.05, -0.08, 0.01], trunk: [0.32, 0, -0.45], head: [-0.3, 0, 0.4], spear: [-0.04, -0.22, 0.08, -0.1, 0.05, 0.5] },
    { t: 1, pelvis: [0.06, 0.02, 0], trunk: [0.3, 0, 0], head: [-0.3, 0, 0], spear: [0.3, -0.08, 0.02, -0.02, 0, 0.25] },
    { t: 1.8, pelvis: [0.08, 0.01, 0], trunk: [0.35, 0, 0.15], head: [-0.3, 0, -0.15], spear: [0.36, -0.06, 0, 0, 0, 0.14] },
    { t: 2.15, pelvis: [0.06, -0.09, 0], trunk: [0.42, 0, 0.15], head: [-0.25, 0, -0.1], spear: [0.3, -0.25, 0, 0.45, 0, 0.2] },
    { t: 2.7, pelvis: [0.03, -0.06, 0], trunk: [0.28, 0, 0.12], head: [-0.1, 0, -0.1], spear: [0.2, -0.2, 0, 0.25, 0, 0.4] },
    { t: 3, ...STANCE } ] },
  // backstep: a step back, leaning away, spear held out at you
  backstep: { keys: [
    { t: 0, ...STANCE },
    { t: 1, pelvis: [-0.05, -0.04, 0], trunk: [-0.08, 0, 0.1], head: [0.05, 0, -0.1], spear: [0.22, -0.08, 0, -0.08, 0, 0.5] },
    { t: 2, ...STANCE },
    { t: 3, ...STANCE } ] },
  // disarmed (L32): the same timing with the fists: the right drawn back, then thrown straight
  punch: { keys: [
    { t: 0, trunk: [0.1, 0, 0], armL: [1.2, 0.1, 1.9], armR: [0.9, 0.2, 2.0] },
    { t: 0.8, pelvis: [-0.02, -0.03, 0], trunk: [0.05, 0, -0.5], head: [0, 0, 0.45], armL: [1.3, 0.05, 1.9], armR: [0.4, 0.3, 2.3] },
    { t: 1, pelvis: [0.04, -0.03, 0], trunk: [0.22, 0, 0.3], head: [-0.1, 0, -0.3], armL: [0.9, 0.1, 1.9], armR: [1.55, 0, 0.1] },
    { t: 2.2, pelvis: [0.03, -0.03, 0], trunk: [0.2, 0, 0.25], head: [-0.05, 0, -0.25], armL: [0.9, 0.1, 1.9], armR: [1.35, 0.05, 0.4] },
    { t: 3, trunk: [0.1, 0, 0], armL: [1.2, 0.1, 1.9], armR: [0.9, 0.2, 2.0] } ] },
  // LF2 (koloss, no spear: both fists). smash: weight onto the back foot, torso arched back, both arms raised high behind
  // the head (held a beat so it reads), then the whole body thrown forward and down, fists into the ground ahead at t = 1;
  // then left bent over, arms low, exposed, slowly straightening (the counterattack window)
  kolossSmash: { keys: [
    { t: 0, pelvis: [0, -0.03, 0], trunk: [0.12, 0, 0], head: [0, 0, 0], armL: [0.45, 0.3, 0.5], armR: [0.45, 0.3, 0.5] },
    { t: 0.3, pelvis: [-0.04, -0.04, 0], trunk: [-0.12, 0, 0], head: [-0.2, 0, 0], armL: [1.9, 0.2, 0.3], armR: [1.9, 0.2, 0.3] },
    { t: 0.68, pelvis: [-0.07, -0.03, 0], trunk: [-0.42, 0, 0], head: [-0.35, 0, 0], armL: [2.8, 0.12, 0.2], armR: [2.8, 0.12, 0.2] },
    { t: 0.84, pelvis: [-0.08, -0.05, 0], trunk: [-0.5, 0, 0], head: [-0.4, 0, 0], armL: [2.95, 0.12, 0.2], armR: [2.95, 0.12, 0.2] },
    { t: 1, pelvis: [0.12, -0.15, 0], trunk: [1.1, 0, 0], head: [0.15, 0, 0], armL: [1.85, 0.1, 0.2], armR: [1.85, 0.1, 0.2] },
    { t: 1.5, pelvis: [0.12, -0.14, 0], trunk: [1.05, 0, 0], head: [0.2, 0, 0], armL: [1.7, 0.12, 0.2], armR: [1.7, 0.12, 0.2] },
    { t: 2.1, pelvis: [0.1, -0.13, 0], trunk: [1.0, 0, 0], head: [0.25, 0, 0], armL: [1.5, 0.2, 0.2], armR: [1.5, 0.2, 0.2] },
    { t: 2.6, pelvis: [0.06, -0.08, 0], trunk: [0.62, 0, 0], head: [0.15, 0, 0], armL: [0.95, 0.28, 0.3], armR: [0.95, 0.28, 0.3] },
    { t: 3, pelvis: [0, -0.03, 0], trunk: [0.12, 0, 0], head: [0, 0, 0], armL: [0.45, 0.3, 0.5], armR: [0.45, 0.3, 0.5] } ] },
  // slam: a deep crouch, then up on his toes with both arms flung wide and high (a V, around him), then the whole body
  // dropped onto the ground with the fists out at his sides at t = 1; then crouched with the hands flat, pushing back up
  kolossSlam: { keys: [
    { t: 0, pelvis: [0, -0.03, 0], trunk: [0.12, 0, 0], head: [0, 0, 0], armL: [0.45, 0.3, 0.5], armR: [0.45, 0.3, 0.5] },
    { t: 0.4, pelvis: [-0.02, -0.15, 0], trunk: [0.4, 0, 0], head: [-0.35, 0, 0], armL: [0.7, 1.0, 0.3], armR: [0.7, 1.0, 0.3] },
    { t: 0.8, pelvis: [-0.02, 0.0, 0], trunk: [-0.18, 0, 0], head: [-0.4, 0, 0], armL: [0.1, 2.6, 0.1], armR: [0.1, 2.6, 0.1] },
    { t: 0.88, pelvis: [-0.02, 0.01, 0], trunk: [-0.22, 0, 0], head: [-0.45, 0, 0], armL: [0.1, 2.75, 0.1], armR: [0.1, 2.75, 0.1] },
    { t: 1, pelvis: [0.05, -0.25, 0], trunk: [1.0, 0, 0], head: [0.1, 0, 0], armL: [1.05, 0.9, 0.1], armR: [1.05, 0.9, 0.1] },
    { t: 1.6, pelvis: [0.05, -0.26, 0], trunk: [1.0, 0, 0], head: [0.15, 0, 0], armL: [1.0, 0.95, 0.1], armR: [1.0, 0.95, 0.1] },
    { t: 2.2, pelvis: [0.05, -0.25, 0], trunk: [0.95, 0, 0], head: [0.1, 0, 0], armL: [0.95, 0.95, 0.1], armR: [0.95, 0.95, 0.1] },
    { t: 2.7, pelvis: [0.03, -0.13, 0], trunk: [0.5, 0, 0], head: [0, 0, 0], armL: [0.7, 0.8, 0.2], armR: [0.7, 0.8, 0.2] },
    { t: 3, pelvis: [0, -0.03, 0], trunk: [0.12, 0, 0], head: [0, 0, 0], armL: [0.45, 0.3, 0.5], armR: [0.45, 0.3, 0.5] } ] },
};
/** F28: how much an attack covers what he was doing (eased in over the first fifth of the wind-up, out over the last). */
export const attackWeight = (t) => ease(Math.min(t / 0.2, 1)) * (1 - ease(Math.min(Math.max((t - 2.8) / 0.2, 0), 1)));

const PARTS = ['pelvis', 'trunk', 'head', 'armL', 'armR', 'kneel', 'spear', 'fists'];
// (every key filled in from the one before, once)
for (const r of [...Object.values(REACTIONS), ...Object.values(MOODS), ...Object.values(ATTACK_POSES)]) {
  let prev = REST;
  r.keys = r.keys.map((k) => (prev = Object.fromEntries([['t', k.t], ...PARTS.map((p) => [p, k[p] ?? prev[p]])])));
}

const ease = (x) => x * x * (3 - 2 * x);

/** The pose of reaction `r` at `t` s (eased between keys, plus its loop), mirrored for a blow from the other side. */
export function poseAt(r, t, mirror = false, time = 0) {
  const keys = r.keys;
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1] ?? a, u = b.t > a.t ? ease(Math.min(Math.max((t - a.t) / (b.t - a.t), 0), 1)) : 1;
  const out = {};
  for (const p of PARTS) out[p] = a[p] && b[p] ? a[p].map((v, j) => v + (b[p][j] - v) * u) : (a[p] ?? b[p]);
  if (r.loop) { const l = r.loop(time, t); for (const p of PARTS) if (l[p] && out[p]) out[p] = out[p].map((v, j) => v + l[p][j]); }
  if (!mirror) return out;
  // the other side: right becomes left (sideways shift, roll and yaw change sign) and the arms swap
  return { pelvis: [out.pelvis[0], out.pelvis[1], -out.pelvis[2]], trunk: [out.trunk[0], -out.trunk[1], -out.trunk[2]],
    head: [out.head[0], -out.head[1], -out.head[2]], armL: out.armR, armR: out.armL, kneel: out.kneel, fists: out.fists && [...out.fists.slice(0, 4), out.fists[5], out.fists[4]], spear: out.spear && [out.spear[0], out.spear[1], -out.spear[2], out.spear[3], -out.spear[4], out.spear[5]] };
}

/** How much the reaction covers whatever else he is doing: in fast, out over its last 0,2 s (never out if endless). */
export function weightAt(t, dur, fade = 0.05) {
  const inW = ease(Math.min(t / fade, 1));
  return dur === Infinity ? inW : inW * (1 - ease(Math.min(Math.max((t - (dur - 0.2)) / 0.2, 0), 1)));
}
