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

// F13-F20: the gesture of each active power, as Godot had it (hero_clips.gd SKILLS): clip, from, to and the blow, as
// fractions of the clip. `file`: the Godot model it comes from, when not Vin.glb. Passives have none: only the metal's
// own gesture when it is lit.
export const SKILLS = {
  steel_coin_burst: { clip: 'frisbee_throw_mx', file: 'HeroMixamoXBot', from: 0.27, to: 0.47, hit: 0.44 },
  steel_coin_shield: { clip: 'mage_soell_cast_6', from: 0.1, to: 0.7, hit: 0.4 },
  steel_magnetic_field: { clip: 'mage_soell_cast_1', from: 0.2, to: 0.65, hit: 0.5 },
  steel_spear: { clip: 'mage_soell_cast_3', from: 0.1, to: 0.6, hit: 0.27 },
  iron_coin_magnet: { clip: 'mage_soell_cast_7', from: 0.3, to: 0.9, hit: 0.55 },
  iron_drag: { clip: 'rope_pull_mx', file: 'HeroMixamoXBot', from: 0.15, to: 0.52, hit: 0.3 },
  iron_hook: { clip: 'mage_soell_cast_3', from: 0.1, to: 0.6, hit: 0.27 },
  iron_disarm: { clip: 'rope_pull_mx', file: 'HeroMixamoXBot', from: 0.17, to: 0.32, hit: 0.28 },
  iron_mass_yank: { clip: 'magic_pull_blast_mx', file: 'HeroMixamoXBot', from: 0.15, to: 0.52, hit: 0.48 },
  pewter_charge: { clip: 'pull_heavy_start_mx', file: 'HeroMixamoXBot', from: 0.45, to: 0.75, hit: 0.6 },
  pewter_slam: { clip: 'Charged_Ground_Slam', from: 0.1, to: 0.95, hit: 0.55 },
  pewter_fury: { clip: 'roar_mx', file: 'HeroMixamoXBot', from: 0.15, to: 0.85, hit: 0.35 },
  tin_focus: { clip: 'thinking_mx', file: 'HeroMixamoXBot', from: 0.1, to: 0.66, hit: 0.25 },
  tin_mark: { clip: 'pointing_forward_mx', file: 'HeroMixamoXBot', from: 0.25, to: 0.62, hit: 0.45 },
  tin_clear_mind: { clip: 'focus_mx', file: 'HeroMixamoXBot', from: 0.2, to: 0.8, hit: 0.55 },
  tin_extreme: { clip: 'looking_around_mx', file: 'HeroMixamoXBot', from: 0.05, to: 0.85, hit: 0.35 },
  zinc_fury: { clip: 'angry_point_mx', file: 'HeroMixamoXBot', from: 0.05, to: 0.45, hit: 0.2 },
  zinc_panic: { clip: 'magic_pull_clap_mx', file: 'HeroMixamoXBot', from: 0.4, to: 0.75, hit: 0.6 },
  zinc_greed: { clip: 'Over_Shoulder_Throw', from: 0.1, to: 0.35, hit: 0.2 },
  zinc_tame: { clip: 'reaching_out_mx', file: 'HeroMixamoXBot', from: 0.2, to: 0.9, hit: 0.7 },
  zinc_storm: { clip: 'burst_open_mx', file: 'HeroMixamo', from: 0.05, to: 0.65, hit: 0.5 },
  brass_calm: { clip: 'reaching_out_mx', file: 'HeroMixamoXBot', from: 0.2, to: 0.8, hit: 0.6 },
  brass_dishearten: { clip: 'Grip_and_Throw_Down', from: 0.45, to: 0.9, hit: 0.78 },
  brass_yield: { clip: 'spell_simple_enter', file: 'AFClips', from: 0, to: 1, hit: 0.8 },
  brass_crowd: { clip: 'mage_soell_cast_1', from: 0.2, to: 0.65, hit: 0.5 },   // Godot's Push_Forward_and_Stop leaps off the floor
  brass_peace: { clip: 'focus_mx', file: 'HeroMixamoXBot', from: 0.2, to: 0.8, hit: 0.55 },
  copper_vanish: { clip: 'mage_soell_cast_6', from: 0.1, to: 0.45, hit: 0.35 },
  copper_decoy: { clip: 'mage_soell_cast_6', from: 0.1, to: 0.45, hit: 0.35 },
  copper_shared: { clip: 'mage_soell_cast_1', from: 0.2, to: 0.65, hit: 0.5 },
  copper_ghost: { clip: 'mage_soell_cast_6', from: 0.1, to: 0.45, hit: 0.35 },
  bronze_pulse: { clip: 'mage_soell_cast_1', from: 0.2, to: 0.65, hit: 0.5 },
  bronze_hunt: { clip: 'looking_around_mx', file: 'HeroMixamoXBot', from: 0.05, to: 0.85, hit: 0.35 },
  bronze_counter: { clip: 'magic_pull_blast_mx', file: 'HeroMixamoXBot', from: 0.15, to: 0.52, hit: 0.48 },
};
