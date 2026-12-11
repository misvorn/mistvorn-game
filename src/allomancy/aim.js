// F34: the one aim that coins, powers and the screen share, so what you see marked is what you hit.
// The target is the enemy you locked (lock-on.js) or, without a lock, the one nearest to the crosshair: the angle is measured
// to the edge of his body, not to a point in it, he has to be in sight, and the one you already had is kept through a tremor.
//   const aim = createAim({ camera, player, targets, locked, wall });   every frame: aim.update()
//   aim.target · aim.locked · aim.take(range, ok)   who a power goes to (null: nobody)
//   aim.shot(start)   the direction a coin leaves in to land on him, ahead of him if he moves (null: straight to the crosshair)
import * as THREE from 'three';

const deg = THREE.MathUtils.degToRad;
/** SOFT: how far from his edge he is still taken; KEEP: extra for the one you had; BEND, BEND_LOCKED: how much a coin corrects. */
export const AIM = { RANGE: 80, SOFT: deg(4), KEEP: deg(1), BEND: deg(1.5), BEND_LOCKED: deg(6), NEAR: 0.0012 };   // (L88: antes 7, 2, 2,5 y 16°: la asistencia era demasiado grande)

/** Seconds a hand-thrown coin takes to fly `d` m: it leaves at 13 m/s and steel takes it to 60 at 150 m/s² (coins.js, L43). */
export function coinTime(d, { HAND_SPEED: v, SHOT_ACCEL: a, SPEED: top } = { HAND_SPEED: 13, SHOT_ACCEL: 150, SPEED: 60 }) {
  const ramp = (top * top - v * v) / (2 * a);
  return d < ramp ? (Math.sqrt(v * v + 2 * a * d) - v) / a : (top - v) / a + (d - ramp) / top;
}

/** The point of his body nearest to the ray (`eye`, `dir` unit) and `off`, the angle from the ray to his edge there (0: on him). */
export function bodyUnder(eye, dir, npc, out = new THREE.Vector3()) {
  const h = npc.height ?? 1.8, r = npc.radius ?? 0.35, p = npc.position;
  let best = Infinity, at = 0;
  for (let i = 0; i <= 8; i++) {
    const y = h * (0.3 + 0.6 * i / 8);
    const a = dir.angleTo(out.set(p.x, p.y + y, p.z).sub(eye));
    if (a < best) { best = a; at = y; }
  }
  out.set(p.x, p.y + at, p.z);
  return { point: out, off: Math.max(best - Math.atan2(r, out.distanceTo(eye)), 0) };
}

export function createAim({ camera, player, targets, locked = () => null, wall = () => null }) {
  const eye = new THREE.Vector3(), dir = new THREE.Vector3(), chest = new THREE.Vector3(), to = new THREE.Vector3();
  let target = null, isLocked = false;

  function inSight(npc) {
    chest.copy(player.ctl.position); chest.y += 1.4;
    to.set(npc.position.x, npc.position.y + (npc.height ?? 1.8) * 0.7, npc.position.z).sub(chest);
    const d = to.length();
    return d < 0.5 || !wall(chest, to.divideScalar(d), d - 0.4);
  }
  function update() {
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir);
    const held = locked();
    isLocked = !!held && !held.down;
    if (isLocked) return (target = held);
    const near = [];
    for (const npc of targets()) {
      const d = npc.position.distanceTo(player.ctl.position);
      if (npc.down || d > AIM.RANGE) continue;
      const off = bodyUnder(eye, dir, npc, to).off - (npc === target ? AIM.KEEP : 0);
      if (off < AIM.SOFT) near.push([off + d * AIM.NEAR, npc]);
    }
    near.sort((a, b) => a[0] - b[0]);
    return (target = near.find(([, npc]) => inSight(npc))?.[1] ?? null);
  }

  return {
    AIM, update,
    get target() { return target; },
    get locked() { return isLocked; },
    /** Who a power goes to: the target, if he is within `range` m and `ok`. Looked up again: it may be asked between frames. */
    take(range = AIM.RANGE, ok = () => true) {
      const npc = update();
      return npc && npc.position.distanceTo(player.ctl.position) <= range && ok(npc) ? npc : null;
    },
    /** Only the one you locked, for what does not need a crosshair. */
    lockedWithin(range) { const npc = locked(); return npc && !npc.down && npc.position.distanceTo(player.ctl.position) <= range ? npc : null; },
    /** Where a coin thrown from `start` has to go to land on the target, at `point`; null if the crosshair is too far from him. */
    shot(start, speed = null) {
      const npc = update();
      if (!npc) return null;
      const { point, off } = bodyUnder(eye, dir, npc);
      if (off > (isLocked ? AIM.BEND_LOCKED : AIM.BEND)) return null;
      const d = point.distanceTo(start), v = npc.velocity;
      if (v) point.addScaledVector(to.set(v.x, 0, v.z), speed ? d / speed : coinTime(d));
      return { npc, point, locked: isLocked, dir: point.clone().sub(start).normalize() };
    },
  };
}
