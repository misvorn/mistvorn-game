// F30: the weight of a blow. A hitstop (the two bodies in the exchange freeze their animation for an instant; physics
// and logic go on, so nothing else changes), a camera kick that dies out, and a short FOV punch on a finisher.
// The kick can be lowered or turned off (Escape → Opciones → Temblor de cámara).
import * as THREE from 'three';

/** Hitstop (s) per kind of blow (hypotheses to tune by playing) and camera kick [metres, seconds]. */
export const HIT_FEEL = {
  STOP: { light: 0.04, finisher: 0.07, crit: 0.09, guarded: 0.03, parry: 0.09 },
  KICK: { dealt: [0.035, 0.14], finisher: [0.06, 0.18], crit: [0.07, 0.2], guarded: [0.025, 0.12], hurt: [0.12, 0.25] },
  /** The finisher's FOV punch (degrees, seconds). */
  PUNCH: [-4, 0.22],
  /** A blow turns toward a target within this angle (radians) of where you aim, so it does not land in the air. */
  SNAP: Math.PI / 4,
};

const KEY = 'temblor';
/** How much the camera shakes: 1 normal, 0.5 low, 0 off. */
export const feelSettings = {
  get shake() { const v = Number(localStorage.getItem(KEY) ?? 1); return Number.isFinite(v) ? v : 1; },
  set shake(v) { localStorage.setItem(KEY, String(v)); },
};

/** A damped shake: kick(amount, dur, dir?) starts one (along `dir` first if given); offset(dt) is where the camera goes. */
export function createKick() {
  const kicks = [], out = new THREE.Vector3(), dir = new THREE.Vector3();
  return {
    kick(amount, dur, along = null) {
      const scale = feelSettings.shake;
      if (scale <= 0) return;
      kicks.push({ amount: amount * scale, dur, t: 0, dir: along ? along.clone().setY(0).normalize() : null, seed: Math.random() * 10 });
    },
    offset(dt) {
      out.set(0, 0, 0);
      for (let i = kicks.length - 1; i >= 0; i--) {
        const k = kicks[i];
        k.t += dt;
        if (k.t >= k.dur) { kicks.splice(i, 1); continue; }
        const a = k.amount * (1 - k.t / k.dur) ** 2;
        if (k.dir) out.addScaledVector(k.dir, a * Math.cos(k.t * 45));   // goes with the blow, then swings back
        out.add(dir.set(Math.sin(k.t * 71 + k.seed), Math.sin(k.t * 63 + k.seed * 2), Math.sin(k.t * 57 + k.seed * 3))
          .multiplyScalar(a * (k.dir ? 0.4 : 1)));
      }
      return out;
    },
  };
}
