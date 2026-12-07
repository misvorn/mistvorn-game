// Which of Vin's clips plays for what the controller is doing. Every action has several variants that take turns.
//   const director = createMoves();  director.pick(dt, state) -> null (follow the stickman) | { key, name, ... }
// `anchor` says how the clip is fitted to the world: 'floor' stands on the ground, 'pelvis' puts her hips on the
// stickman's (which already follows the real jump or vault path), 'hands' puts her hands on the real ledge.

// Obstacles: only clips that stay open and upright (rolls, dives and hand flips curled into a ball or sank into them),
// every one also mirrored. Benches and other low things get strides and small hops, as a runner would clear them;
// only waist-high ones get a vault.
const mirrored = (list) => list.flatMap((v) => [v, [...v, true]]);
const HURDLES = [['Running', 0, 0.5], ['Standard_Forward_Charge', 0.05, 0.55], ['Regular_Jump', 0.38, 0.62], ['Unicycle_Jump_Dismount', 0.08, 0.52],
  ['Jumping_Down', 0.32, 0.6], ['Step_in_High_Kick', 0.03, 0.24], ['Parkour_Vault_2', 0.08, 0.3], ['Jump_with_Arms_Open', 0.48, 0.64]];
const VAULTS = [['Parkour_Vault_1', 0.18, 0.84], ['Parkour_Vault_2', 0.22, 0.82], ['Jump_Down_from_Wall', 0.42, 0.82]];

/** [clip, from, to, mirrored] with from and to as fractions of the clip. Loops have no range: they run on time. */
export const MOVES = {
  jump: { anchor: 'pelvis', list: mirrored([['Regular_Jump', 0.3, 0.68], ['Jump_with_Arms_Open', 0.4, 0.62], ['ual_NinjaJump_Start', 0.2, 1], ['ual_Jump_Start', 0.25, 1]]) },
  fall: { anchor: 'pelvis', loop: true, list: [['Fall2'], ['ual_Jump_Loop'], ['ual_NinjaJump_Idle_Loop']] },
  float: { anchor: 'pelvis', loop: true, list: [['ual_Jump_Loop'], ['Fall2']] },
  dive: { anchor: 'pelvis', loop: true, list: mirrored([['Fall1']]) },
  airRoll: { anchor: 'pelvis', list: mirrored([['Run_and_Jump', 0.32, 0.88]]) },   // only a forward somersault
  kick: { anchor: 'pelvis', list: mirrored([['Wall_Flip', 0.36, 0.84]]) },          // off a wall: a backflip and nothing else
  wallSlide: { anchor: 'pelvis', list: mirrored([['Jump_and_Grab_Wall', 0.74, 0.74]]) },
  hurdle: { anchor: 'path', list: mirrored(HURDLES) },
  vault: { anchor: 'path', list: mirrored(VAULTS) },
  wallUp: { anchor: 'hands', list: mirrored([['Jump_and_Grab_Wall', 0.42, 0.95], ['diagonal_wall_run', 0.05, 0.32]]) },
  mantle: { anchor: 'path', list: mirrored([['Parkour_Vault_2', 0.35, 0.92], ['ual_ClimbUp_1m_RM', 0.1, 0.9]]) },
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
  wait: { anchor: 'floor', whole: true, list: [['watch'], ['Catching_Breath'], ['Idle_02'], ['ual_Idle_FoldArms_Loop'], ['Idle_3'], ['watch'], ['Long_Breathe_and_Look_Around'], ['Idle_6'], ['Idle_8'], ['Idle_12']] },
};
export const WATCH_TIME = 5;
/** Every clip the table needs, for tools/pack-hero.mjs and the loader. */
export const MOVE_CLIPS = [...new Set(Object.values(MOVES).flatMap((m) => m.list.map((v) => v[0])))].filter((n) => n !== 'watch');

const WAIT = 5, JUMP_VY = 5.4, HURT_VY = 17;
const clamp = (v) => Math.min(Math.max(v, 0), 1);

export function createMoves() {
  const turns = {};
  let current = null, serial = 0, air = 0, fallVy = 0, landing = null, still = 0;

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
    if (s.busy) return null;   // powers, swinging, swimming, knocked down: the stickman knows those
    if (s.ledge) return act(s.shimmy ? (s.shimmy > 0 ? 'shimmyR' : 'shimmyL') : 'ledge');
    if (s.vault != null) return act(s.low ? 'hurdle' : 'vault', s.vault);
    if (s.mantle != null) return act('mantle', s.mantle);
    if (s.wallUp != null) return act('wallUp', s.wallUp);
    if (s.wallSlide) return act('wallSlide', 0);
    if (s.slip != null) return act('slip', s.slip);
    if (s.flip != null && !s.onFloor) return act('kick', s.flip);
    if (s.roll != null) return act(s.sliding ? 'slide' : s.onFloor ? 'roll' : 'airRoll', s.roll);
    if (!s.onFloor) {
      if (s.carried) return act('float');   // steel and iron flight: calm in the air, the arms do the rest
      if (air < 0.12 && s.vy <= 0) return { key: 'ground', kind: 'ground' };   // a step down is not a jump
      if (s.vy < -17) return act('dive');
      if (s.vy < -10) return act('fall');
      return act('jump', (JUMP_VY - s.vy) / (2 * JUMP_VY));
    }
    if (landing) {
      landing.t += dt;
      const length = MOVES[landing.kind].time;
      if (landing.t < length && (landing.kind === 'landRoll' || s.speed < 2.5)) return act(landing.kind, landing.t / length);
      landing = null;
    }
    if (s.skid != null) return act('stop', s.skid);
    if (still > WAIT && !s.crouch) return act('wait');
    return { key: 'ground', kind: 'ground' };
  }

  return {
    pick(dt, s) {
      if (!s.onFloor) { air += dt; fallVy = Math.min(fallVy, s.vy); } else {
        if (air > 0.25 && !s.busy && fallVy < -4.5 && fallVy > -HURT_VY) {
          if (s.speed > 3.5 && fallVy < -7.5) landing = { kind: 'landRoll', t: 0 };
          else if (s.speed < 2.5) landing = { kind: 'land', t: 0 };
        }
        air = 0; fallVy = 0;
      }
      still = s.onFloor && s.speed < 0.1 && !s.crouch && !s.busy && !landing ? still + dt : 0;
      const move = choose(dt, s);
      if (!move || move.kind === 'ground') current = null; else current.time += dt;
      return move;
    },
    /** A one-off waiting clip has run out: stand for a while before the next one. */
    rest() { still = 0; current = null; },
  };
}
