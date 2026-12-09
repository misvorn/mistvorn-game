// Which of Vin's clips plays for what the controller is doing. Every action has several variants that take turns.
//   const director = createMoves();  director.pick(dt, state) -> null (follow the stickman) | { key, name, ... }
// `anchor` says how the clip is fitted to the world: 'floor' stands on the ground, 'pelvis' puts her hips on the
// stickman's (which already follows the real jump or vault path), 'hands' puts her hands on the real ledge.
import { SKILLS } from './gestures.js';

// Obstacles: only clips that stay open and upright (rolls, dives and hand flips curled into a ball or sank into them),
// every one also mirrored. Benches and other low things get strides and small hops, as a runner would clear them;
// only waist-high ones get a vault.
const mirrored = (list) => list.flatMap((v) => [v, [...v, true]]);
const HURDLES = [['Running', 0, 0.5], ['Standard_Forward_Charge', 0.05, 0.55], ['Regular_Jump', 0.38, 0.62], ['Unicycle_Jump_Dismount', 0.08, 0.52],
  ['Jumping_Down', 0.32, 0.6], ['Step_in_High_Kick', 0.03, 0.24], ['Parkour_Vault_2', 0.08, 0.3], ['Jump_with_Arms_Open', 0.48, 0.64]];
const VAULTS = [['Parkour_Vault_1', 0.18, 0.84], ['Parkour_Vault_2', 0.22, 0.82]];   // (Jump_Down_from_Wall left the hand 20 cm over the top)

/** [clip, from, to, mirrored] with from and to as fractions of the clip. Loops have no range: they run on time. */
// The left-click combo (melee.COMBO): clip, where it starts, where the fist lands and where it ends, as fractions of it.
// Jab, cross, and a left hook and a right uppercut that no clip does well: those two hold the jab's guard and skin.js
// drives the arm and torso by hand.
const GUARD = ['ual_Punch_Jab', 0.05, 0.05, 0.05];
const PUNCHES = [['ual_Punch_Jab', 0.13, 0.28, 0.78], ['ual_Punch_Cross', 0.13, 0.3, 0.82], GUARD, GUARD];
/** Where in its clip a blow is, `p` of the way through the gesture: the contact falls where melee deals the damage. */
export function punchAt(n, p) {
  const [name, from, hit, to] = PUNCHES[n];
  return [name, p < 0.4 ? from + (hit - from) * (p / 0.4) : hit + (to - hit) * Math.min((p - 0.4) / 0.6, 1)];
}
/** A gesture that runs on its own clock (a blow or a power): which move it is, its clip and where in it she is. */
export function timed(g) {
  if (g?.kind === 'strike') return [`punch${g.n}`, ...punchAt(g.n, g.t / g.dur)];
  if (g?.kind !== 'skill' || !SKILLS[g.clip]) return null;
  return [g.clip, 'Idle_11', (g.t * 0.12) % 1];   // her own breathing underneath; perform.js does the power
}
export const MOVES = {
  ...Object.fromEntries(Object.keys(SKILLS).map((id) => [id, { anchor: 'floor', list: [['Idle_11']] }])),
  jump: { anchor: 'pelvis', list: mirrored([['Regular_Jump', 0.3, 0.68], ['Jump_with_Arms_Open', 0.4, 0.62], ['ual_NinjaJump_Start', 0.2, 1], ['ual_Jump_Start', 0.25, 1]]) },
  fall: { anchor: 'pelvis', loop: true, list: [['Fall2'], ['ual_Jump_Loop'], ['ual_NinjaJump_Idle_Loop']] },
  dive: { anchor: 'pelvis', loop: true, list: mirrored([['Fall1']]) },
  airRoll: { anchor: 'pelvis', list: mirrored([['Run_and_Jump', 0.32, 0.88]]) },   // only a forward somersault
  kick: { anchor: 'pelvis', list: mirrored([['Wall_Flip', 0.36, 0.84]]) },          // off a wall: a backflip and nothing else
  wallSlide: { anchor: 'pelvis', list: mirrored([['Jump_and_Grab_Wall', 0.74, 0.74]]) },
  hurdle: { anchor: 'path', list: mirrored(HURDLES) },
  vault: { anchor: 'path', list: mirrored(VAULTS) },
  wallUp: { anchor: 'hands', list: mirrored([['Jump_and_Grab_Wall', 0.42, 0.95], ['diagonal_wall_run', 0.05, 0.32]]) },
  // a wall too tall: a few steps up it before she slides off
  scramble: { anchor: 'pelvis', list: mirrored([['Running', 0, 1]]) },
  mantle: { anchor: 'path', list: mirrored([['ual_ClimbUp_1m_RM', 0.1, 0.9]]) },   // (a vault clip here hopped, an arm in the air)
  ledge: { anchor: 'hands', loop: true, list: [['Bar_Hang_Idle']] },
  shimmyL: { anchor: 'hands', loop: true, list: [['Hang_and_Climb_Left']] },
  shimmyR: { anchor: 'hands', loop: true, list: [['Hang_and_Climb_Rght']] },
  slip: { anchor: 'pelvis', list: mirrored([['Fall_from_Bar', 0.02, 0.55]]) },
  roll: { anchor: 'floor', list: mirrored([['Forward_Roll_and_Fire', 0.08, 0.52], ['Roll_Dodge', 0.24, 0.96], ['Run_and_Jump', 0.52, 0.94], ['ual_Roll', 0.05, 0.95]]) },
  slide: { anchor: 'floor', list: mirrored([['slide_light', 0.12, 0.8], ['slide_right', 0.14, 0.82], ['ual_Slide_Start', 0.2, 1]]) },
  stop: { anchor: 'floor', list: mirrored([['Sprint_and_Sudden_Stop', 0.16, 0.62], ['ual_Slide_Exit', 0, 0.9]]) },
  land: { anchor: 'floor', time: 0.42, list: mirrored([['Jumping_Down', 0.5, 0.82], ['Wall_Support_Jump_to_Ground', 0.55, 0.9], ['Fall_from_Bar', 0.52, 0.85], ['ual_NinjaJump_Land', 0, 0.9], ['ual_Jump_Land', 0, 0.9]]) },
  landRoll: { anchor: 'floor', time: 0.6, list: mirrored([['Forward_Roll_and_Fire', 0.1, 0.52], ['Roll_Dodge', 0.3, 0.96], ['ual_Roll', 0.05, 0.95]]) },
  // 'watch' is not a clip: skin.js raises her wrist over the idle one (no Meshy clip looks at a watch)
  wait: { anchor: 'floor', whole: true, list: [['watch'], ['Catching_Breath'], ['Idle_02'], ['ual_Idle_FoldArms_Loop'], ['Idle_3'], ['watch'], ['Long_Breathe_and_Look_Around'], ['Idle_6'], ['Alert'], ['Idle_8'], ['Idle_12']] },
  breathe: { anchor: 'floor', whole: true, list: [['Catching_Breath']] },   // after a long sprint
  alert: { anchor: 'floor', loop: true, list: [['Alert']] },   // just after a fight
  crouchWait: { anchor: 'floor', whole: true, list: [['CrouchLookAroundBow'], ['ual_Crouch_Idle_Loop'], ['CrouchLookAroundBow', 0, 1, true]] },
  letGo: { anchor: 'pelvis', list: [['Fall_from_Bar', 0.1, 0.48]] },   // let go of a ledge: hangs on to the shape and drops
  drop: { anchor: 'pelvis', list: mirrored([['Jump_Down_from_Wall', 0.45, 0.7]]) },   // walked off an edge: no take-off
  ledgeFeet: { anchor: 'hands', list: [['Hang_and_Push_with_Foot', 0.78, 0.78]] },   // hanging with a wall to brace on
  hardLand: { anchor: 'floor', list: mirrored([['Dive_Down_and_Land_2', 0.18, 0.92], ['Axe_Stance', 0.04, 0.9]]) },
  crash: { anchor: 'pelvis', list: mirrored([['Hit_Reaction_to_Waist', 0.05, 0.85], ['Hit_Reaction', 0.05, 0.85]]) },
  // F10: dying, getting up on coming back, and the clips of a flinch (skin.js plays those from the waist up)
  death: { anchor: 'floor', list: [['Fall_Dead_from_Abdominal_Injury', 0.08, 0.8], ['Dead', 0.45, 0.85]] },
  ...Object.fromEntries(PUNCHES.map(([name], i) => [`punch${i}`, { anchor: 'floor', list: [[name]] }])),
  // F11: shoved off a coin, stretched out from it
  launch: { anchor: 'pelvis', list: [['Vuelo_A', 0.12, 0.45]] },
  slam: { anchor: 'floor', list: [['Knock_Down_1', 0.56, 0.95]] },
  revive: { anchor: 'floor', list: [['Arise', 0.02, 0.98]] },
  flinch: { anchor: 'pelvis', list: [['Hit_Reaction', 0.05, 0.6], ['Hit_Reaction_to_Waist', 0.05, 0.6]] },
  upBack: { anchor: 'floor', list: [['Arise', 0.02, 0.98], ['Stand_Up1', 0.25, 0.85]] },   // getting up from her back
  upProne: { anchor: 'floor', list: [['push_up_to_idle', 0.05, 0.9], ['Stand_Up6', 0.1, 0.55]] },   // ... from her front
};
export const WATCH_TIME = 5;
/** Poses skin.js mixes by velocity instead of playing one: flight, water and the rope. */
const BLENDED = ['Vuelo_A', 'Vuelo_B', 'Vuelo_Moneda', 'Swim_Forward', 'Swim_Idle', 'Grab_Bar_and_Swing_Forward'];
/** Every clip the table needs, for tools/pack-hero.mjs and the loader. */
export const MOVE_CLIPS = [...new Set([...Object.values(MOVES).flatMap((m) => m.list.map((v) => v[0])), ...BLENDED])].filter((n) => n !== 'watch');
/** After this fraction of a 'hurt' blow the ragdoll has landed and she starts getting up (as the stickman does). */
export const GET_UP = 0.5;
/** Seconds the death takes, and getting back up (she can walk out of it early). */
const WADING = 0.8;
export const DYING = 1.8, REVIVING = 1.6;

const WAIT = 5, JUMP_VY = 5.4, HURT_VY = 17, WINDED = 5, TIRING = 7.5;   // seconds of sprint, and what counts as one (m/s)
const clamp = (v) => Math.min(Math.max(v, 0), 1);

export function createMoves() {
  const turns = {};
  let crouched = false, dropped = false, flying = false, fell = false, pace = 0, blow = null, planted = false;
  let wet = 0;   // seconds left of having just been in the water
  let wary = 0;   // seconds left of having just fought
  let hung = false;   // in the air off a ledge she was holding
  let current = null, serial = 0, air = 0, fallVy = 0, landing = null, still = 0, tired = 0;

  /** The action `kind`: a new variant each time it starts, the same one while it lasts. */
  function act(kind, u = null) {
    const def = MOVES[kind];
    if (current?.kind !== kind) {
      turns[kind] = ((turns[kind] ?? -1) + 1) % def.list.length;
      current = { kind, n: turns[kind], time: 0, serial: ++serial };
    }
    const [name, from = 0, to = 1, mirror = false] = def.list[current.n];
    return { key: `${kind}#${current.serial}`, kind, name, mirror, anchor: def.anchor, loop: !!def.loop, whole: !!def.whole,
      u: u == null ? null : from + (to - from) * clamp(u), p: u == null ? null : clamp(u), time: current.time };
  }

  function choose(dt, s) {
    if (s.dead != null) {   // killed by a fall: a clip of hitting the ground (copying the ragdoll bent her out of shape)
      fell ||= !!s.impact;
      return fell ? act('slam', s.dead / 0.9) : act('death', s.dead / DYING);
    }
    fell = false;
    if (s.risen != null && s.risen < REVIVING && s.speed < 0.5) return act('revive', s.risen / REVIVING);
    if (s.impact) {
      const { kind, t } = s.impact;
      // down on her own clip, not the stickman's ragdoll (copying it bent her out of shape), then back up
      // (L55: si otro la lanza al aire estando caída, no se levanta flotando: sigue en el golpe)
      if (kind === 'hurt') return t < GET_UP || !s.onFloor ? act(s.onFloor ? 'slam' : 'crash', Math.min(t / (GET_UP * 0.6), 1)) : act(s.faceDown ? 'upProne' : 'upBack', (t - GET_UP) / (1 - GET_UP));
      return act(kind === 'epic' && s.onFloor ? 'hardLand' : 'crash', t);
    }
    if (s.busy) return null;   // knocked down or braced against a wall by a metal: the stickman knows those
    if (s.swim) return { key: 'swim', kind: 'swim' };
    const g = s.gesture;   // a blow thrown standing (or the finisher's step) takes the whole body; running or crouched, only the top
    const own = timed(g);
    if (own) {   // decided as it starts, by how she was going before the finisher's own step
      if (blow !== g) { blow = g; planted = pace < 1.5; }
      // a charge is the whole body at full speed
      if (SKILLS[own[0]]?.charges || (planted && s.onFloor && !s.crouch && s.roll == null && !s.ledge && s.speed < 5)) return act(own[0], own[2]);
    }
    if (s.swing) return { key: 'swing', kind: 'swing' };
    if (s.ledge) return act(s.shimmy ? (s.shimmy > 0 ? 'shimmyL' : 'shimmyR') : s.footWall ? 'ledgeFeet' : 'ledge', s.footWall && !s.shimmy ? 0 : null);
    if (s.vault != null) return act(s.low ? 'hurdle' : 'vault', s.vault);
    if (s.mantle != null) return act('mantle', s.mantle);
    if (s.wallUp != null) return act('wallUp', s.wallUp);
    if (s.scramble != null) return act('scramble', s.scramble);
    if (s.wallSlide) return act('wallSlide', 0);
    if (s.slip != null) return act('slip', s.slip);
    if (s.flip != null && !s.onFloor) return act('kick', s.flip);
    if (s.roll != null) return act(s.sliding ? 'slide' : s.onFloor ? 'roll' : 'airRoll', s.roll);
    if (!s.onFloor) {
      if (s.launch) return act('launch', air / 0.35);
      if (flying && s.vy > -17) return { key: 'fly', kind: 'fly' };   // steel and iron flight, and the arc it leaves her on
      if (wet && s.vy < 3) return { key: 'ground', kind: 'ground' };   // wading out onto the bank: just walking
      if (hung && s.vy <= 0.5) return act('letGo', air / 0.6);
      if (air < 0.12 && s.vy <= 0) return { key: 'ground', kind: 'ground' };   // a step down is not a jump
      if (s.vy < -17) return act('dive');
      // about to touch down standing: already take the landing's first frame (it carries on from there)
      if (s.vy < -4.5 && s.speed < 2.5 && s.below < -s.vy * 0.14) return act('land', 0);
      if (s.vy < -10) return act('fall');
      if (dropped) return act('drop', air / 0.6);
      return act('jump', (JUMP_VY - s.vy) / (2 * JUMP_VY));
    }
    if (landing) {
      landing.t += dt;
      const length = MOVES[landing.kind].time;
      if (landing.t < length && (landing.kind === 'landRoll' || s.speed < 2.5)) return act(landing.kind, landing.t / length);
      landing = null;
    }
    // coming to a halt it ends sooner: past that the arm flings back and pops (turning round, the legs need it all)
    if (s.skid != null) return act('stop', s.skid * (s.turning ? 1 : 0.85));
    if (wary && still > 0.8 && !s.crouch) return act('alert');
    if (tired > WINDED && still > 0.35 && !s.crouch) return act('breathe');
    if (still > WAIT) return act(s.crouch ? 'crouchWait' : 'wait');
    return { key: 'ground', kind: 'ground' };
  }

  return {
    pick(dt, s) {
      wet = s.swim ? WADING : s.vy >= 3 ? 0 : Math.max(wet - dt, 0);   // (jumping out is a jump, all of it)
      // floating is not falling: it used to count as air, and wading out played the hop down off a wall
      if (s.ledge) hung = true; else if (s.onFloor || s.swim) hung = false;
      if (!s.onFloor && !s.swim && !s.ledge) { if (!air) dropped = s.vy <= 0.5; air += dt; fallVy = Math.min(fallVy, s.vy); } else {
        if (air > 0.25 && !s.busy && !s.impact && !s.swim && fallVy < -4.5 && fallVy > -HURT_VY) {
          if (s.speed > 3.5 && fallVy < -7.5) landing = { kind: 'landRoll', t: 0 };
          else if (s.speed < 2.5) landing = { kind: 'land', t: 0 };
        }
        air = 0; fallVy = 0;
      }
      if (s.impact) landing = null;
      wary = s.hit || s.gesture?.kind === 'strike' ? 6 : Math.max(wary - dt, 0);
      still = s.onFloor && s.speed < 0.1 && !s.busy && !s.impact && !s.swim && !landing && s.crouch === crouched ? still + dt : 0;
      crouched = s.crouch;
      if (s.speed > TIRING) tired = Math.min(tired + dt, WINDED * 2); else if (s.speed > 0.1) tired = Math.max(tired - dt, 0);
      flying = !s.onFloor && !s.ledge && !s.swim && !s.swing && !s.impact && (flying || !!s.carried);
      const move = choose(dt, s);
      pace = s.speed;
      if (!move || !MOVES[move.kind]) current = null; else current.time += dt;   // (the blended ones keep no clock)
      return move;
    },
    /** A one-off waiting clip has run out: stand for a while before the next one. */
    rest() { still = 0; current = null; tired = 0; },
  };
}
