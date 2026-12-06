// Which of Vin's clips plays for what the controller is doing. Every action has several variants that take turns.
//   const director = createMoves();  director.pick(dt, state) -> null (follow the stickman) | { key, name, ... }
// `anchor` says how the clip is fitted to the world: 'floor' stands on the ground, 'pelvis' puts her hips on the
// stickman's (which already follows the real jump or vault path), 'hands' puts her hands on the real ledge.

// vaults: only clips that stay open and upright over an obstacle (rolls, dives and hand flips curled into a ball or sank
// into it), every one also mirrored. Low fences get leaps; waist-high ones get hand-on-top vaults.
const mirrored = (list) => list.flatMap((v) => [v, [...v, true]]);
const HURDLES = [['Regular_Jump', 0.32, 0.68], ['Jump_Down_from_Wall', 0.42, 0.82], ['Jump_with_Arms_Open', 0.36, 0.66], ['Rising_Flying_Kick', 0.1, 0.56]];
const VAULTS = [['Parkour_Vault_1', 0.18, 0.84], ['Parkour_Vault_2', 0.22, 0.82], ['Jump_Down_from_Wall', 0.42, 0.82], ['Rising_Flying_Kick', 0.1, 0.56]];

/** [clip, from, to, mirrored] with from and to as fractions of the clip. Loops have no range: they run on time. */
export const MOVES = {
  jump: { anchor: 'pelvis', list: [['Regular_Jump', 0.3, 0.68], ['Jump_with_Arms_Open', 0.4, 0.62]] },
  fall: { anchor: 'pelvis', loop: true, list: [['Fall2']] },
  dive: { anchor: 'pelvis', loop: true, list: [['Fall1']] },
  airRoll: { anchor: 'pelvis', list: [['Run_and_Jump', 0.32, 0.88]] },   // only a forward somersault
  kick: { anchor: 'pelvis', list: [['Wall_Flip', 0.36, 0.84]] },          // off a wall: a backflip and nothing else
  wallSlide: { anchor: 'pelvis', list: [['Jump_and_Grab_Wall', 0.74, 0.74]] },
  hurdle: { anchor: 'path', list: mirrored(HURDLES) },
  vault: { anchor: 'path', list: mirrored(VAULTS) },
  wallUp: { anchor: 'hands', list: [['Jump_and_Grab_Wall', 0.42, 0.95], ['diagonal_wall_run', 0.05, 0.32]] },
  mantle: { anchor: 'path', list: mirrored([['Parkour_Vault_2', 0.35, 0.92]]) },
  ledge: { anchor: 'hands', loop: true, list: [['Bar_Hang_Idle']] },
  shimmyL: { anchor: 'hands', loop: true, list: [['Hang_and_Climb_Left']] },
  shimmyR: { anchor: 'hands', loop: true, list: [['Hang_and_Climb_Rght']] },
  slip: { anchor: 'pelvis', list: [['Fall_from_Bar', 0.02, 0.55]] },
  roll: { anchor: 'floor', list: [['Forward_Roll_and_Fire', 0.08, 0.52], ['Roll_Dodge', 0.24, 0.96], ['Run_and_Jump', 0.52, 0.94]] },
  slide: { anchor: 'floor', list: [['slide_light', 0.12, 0.8], ['slide_right', 0.14, 0.82]] },
  stop: { anchor: 'floor', list: [['Sprint_and_Sudden_Stop', 0.16, 0.62]] },
  land: { anchor: 'floor', time: 0.42, list: [['Jumping_Down', 0.5, 0.82], ['Wall_Support_Jump_to_Ground', 0.55, 0.9], ['Fall_from_Bar', 0.52, 0.85]] },
  landRoll: { anchor: 'floor', time: 0.6, list: [['Forward_Roll_and_Fire', 0.1, 0.52], ['Roll_Dodge', 0.3, 0.96]] },
  // 'watch' is not a clip: skin.js raises her wrist over the idle one (no Meshy clip looks at a watch)
  wait: { anchor: 'floor', whole: true, list: [['watch'], ['Catching_Breath'], ['watch'], ['Long_Breathe_and_Look_Around']] },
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
