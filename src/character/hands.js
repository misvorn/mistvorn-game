// Vin's fingers (15 bones a hand). The clips leave them flat and stiff, so they are posed here every frame: each finger
// bends towards the palm at its three joints, and fans out at the knuckle.
import * as THREE from 'three';

const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const BEND = { Thumb: [0.5, 0.7, 0.8], default: [1.25, 1.6, 1.1] };   // radians at each joint when fully curled
const FAN = { Thumb: 0, Index: 1, Middle: 0.2, Ring: -0.5, Pinky: -1.2 };

// how curled each finger is (thumb, index, middle, ring, pinky; 0 straight, 1 closed) and how far they fan out
export const HAND = {
  rest: [0.22, 0.2, 0.28, 0.36, 0.45, 0.06],
  run: [0.4, 0.55, 0.62, 0.68, 0.72, 0],
  grip: [0.6, 0.78, 0.82, 0.84, 0.86, 0],
  push: [0, 0.03, 0, 0.05, 0.1, 0.3],          // open palm, fingers fanned
  reach: [0.1, 0.15, 0.2, 0.28, 0.35, 0.25],   // about to take hold
  claw: [0.45, 0.5, 0.58, 0.66, 0.72, 0.15],   // drawing it in
  pinch: [0.6, 0, 0.02, 0.9, 1, -0.08],        // the card grip: two fingers straight, the other two folded
  flung: [0, 0, 0.02, 0.22, 0.3, 0.28],        // let go
  fist: [0.75, 1, 1, 1, 1, -0.05],
  point: [0.7, 0, 1, 1, 1, 0],                  // one finger
  cup: [0.3, 0.3, 0.32, 0.36, 0.4, -0.05],      // holding something small, or round an ear
};

/** `model`: the loaded mesh, still in its bind pose (arms out, palms down). */
export function createHands(model) {
  const down = new THREE.Vector3(0, -1, 0), at = (o) => o.getWorldPosition(new THREE.Vector3()), turn = new THREE.Quaternion(), spread = new THREE.Quaternion();
  const hands = ['Left', 'Right'].map((side) => {
    const bone = (f, n) => model.getObjectByName(`${side}Hand${f}${n}`);
    if (!FINGERS.every((f) => bone(f, 4))) return null;   // a mesh without fingers keeps them as they are
    const across = at(bone('Pinky', 1)).sub(at(bone('Thumb', 1))).normalize();
    const joints = FINGERS.flatMap((f, i) => [1, 2, 3].map((n) => {
      const b = bone(f, n), along = at(bone(f, n + 1)).sub(at(b)).normalize(), toLocal = b.getWorldQuaternion(new THREE.Quaternion()).invert();
      const into = f === 'Thumb' ? down.clone().multiplyScalar(0.6).add(across).normalize() : down;
      const fan = new THREE.Vector3().copy(across).negate();
      return {
        b, i, max: (BEND[f] ?? BEND.default)[n - 1], rest: b.quaternion.clone(),
        curl: along.clone().cross(into).normalize().applyQuaternion(toLocal),
        fan: n === 1 && FAN[f] ? along.clone().cross(fan).normalize().applyQuaternion(toLocal) : null, by: FAN[f],
      };
    }));
    return { joints, now: HAND.rest.slice() };
  });

  return {
    /** Eases each hand towards its pose (`left`, `right`: entries of HAND) at `rate` and applies it. */
    update(dt, left, right, rate = 14) {
      const k = 1 - Math.exp(-rate * dt);
      [left, right].forEach((goal, side) => {
        const hand = hands[side];
        if (!hand) return;
        hand.now.forEach((v, i) => { hand.now[i] = v + (goal[i] - v) * k; });
        for (const j of hand.joints) {
          j.b.quaternion.copy(j.rest);
          if (j.fan) j.b.quaternion.multiply(spread.setFromAxisAngle(j.fan, j.by * hand.now[5]));
          j.b.quaternion.multiply(turn.setFromAxisAngle(j.curl, j.max * hand.now[j.i]));
        }
        hand.joints[0].b.parent.updateMatrixWorld(true);
      });
    },
  };
}
