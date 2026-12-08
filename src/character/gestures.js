// Gesture table by skill_id (the contract of SISTEMA_DE_TRABAJO, decision 19): clip, from, to and the frame of the blow,
// as fractions of the clip; `once` is how long a one-shot lasts (the rest hold at `hit` while the power lasts). Played from the waist up, so the legs keep running or jumping. A power with no entry keeps
// the neutral pose.
// `hands`: how many cast when the metal is in front (to a side or behind, only the arm on that side). `aim`: whether
// the arms point at the metal.
export const GESTURES = {
  steel_light_push: { clip: 'Punch_Forward_with_Both_Fists', from: 0.36, to: 0.65, hit: 0.52, hands: 2, aim: true },
  iron_pull: { clip: 'mage_soell_cast_3', from: 0.1, to: 0.6, hit: 0.4, hands: 1, aim: true },
  // drinking a vial (F9): off the belt, to the mouth as the metal comes back (vials.DRINK_AT) and thrown away.
  // no clip: Godot's `Stand_and_Drink` left her arm pointing aside on this pose; skin.js guides the hand. `arm`: which one
  drink: { hands: 1, aim: false, arm: 'Left', vial: true },
  // lighting a metal: a short gathering of both arms, over whatever her legs are doing
  burn_focus: { clip: 'mage_soell_cast_6', from: 0.1, hit: 0.35, hands: 2, aim: false },
  // the coin is flicked like a card (Twisted Fate, Gambit): animated by hand, no clip
  steel_combat_coin: { once: 0.55, hands: 1, aim: true, flicks: [
    // across the chest and out, backhand
    { wind: [0.2, -0.5, 0.05, 0.3, 0.15, -0.4], snap: [0.9, 0.1, 0.05, 0.4, 0.3, -0.2], out: [0.5, 0.75, 0.1, 0.15, 0.45, -0.2], coil: [-0.45, 0.3] },
    // from beside the ear, snapping down
    { wind: [-0.05, 0.25, 0.5, -0.05, 0.55, 0.05], snap: [0.88, 0.05, 0.2, 0.4, 0.35, 0], out: [0.6, -0.15, -0.4, 0.3, 0.25, -0.4], coil: [0.4, -0.25] },
    // from the hip, flicking up
    { wind: [-0.15, 0.2, -0.65, -0.35, 0.35, -0.3], snap: [0.85, 0.1, -0.1, 0.35, 0.25, -0.45], out: [0.55, 0.35, 0.5, 0.3, 0.45, -0.05], coil: [0.35, -0.2] },
  ] },
};
// a flick key: where the hand is (forward, out to its side, up) and where the elbow points, from the shoulder, in arm
// lengths, forward being the way to the target. `coil`: how the torso winds up and lets go, in radians.

/** What player.gesture() calls each power. */
export const SKILL_OF = { push: 'steel_light_push', pull: 'iron_pull', throw: 'steel_combat_coin', burn: 'burn_focus', drink: 'drink' };   // 'strike' has its own clips (moves.js)

// F13-F20: each active power has its own choreography, made by hand for Vin.
export { SKILL_POSES as SKILLS } from './skill-poses.js';
