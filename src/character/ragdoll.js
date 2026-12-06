// Ragdoll (como el de GASP, hecho a medida del monigote): cada articulación es una partícula de Verlet unida a las otras
// por distancias fijas. Arranca de la pose y la velocidad que traía el cuerpo, cae, rebota poco y roza contra el piso y las
// paredes; después stickman.js funde la pose final con el clip de levantarse (de boca o de espaldas, según cómo quedó).
//   const doll = createRagdoll({ names, groundAt, cast });  doll.start(joints, velocity, spin);  doll.step(dt, follow)
import * as THREE from 'three';

const GRAVITY = 14, DRAG = 0.995, FRICTION = 0.55, BOUNCE = 0.15, SUB = 1 / 120, ITERATIONS = 6;
const BONES = ['pelvis chest', 'chest neck', 'neck head', 'pelvis neck', 'chest head',
  'pelvis hipL', 'pelvis hipR', 'hipL hipR', 'chest hipL', 'chest hipR',
  'neck shoulderL', 'neck shoulderR', 'chest shoulderL', 'chest shoulderR', 'shoulderL shoulderR', 'pelvis shoulderL', 'pelvis shoulderR',
  'hipL kneeL', 'kneeL ankleL', 'ankleL toeL', 'hipR kneeR', 'kneeR ankleR', 'ankleR toeR',
  'shoulderL elbowL', 'elbowL handL', 'shoulderR elbowR', 'elbowR handR'];
// topes: ni las piernas ni los brazos se pliegan del todo, y las rodillas no se cruzan (fracción del largo estirado)
const LIMITS = [['hipL ankleL', 'hipL kneeL ankleL', 0.45], ['hipR ankleR', 'hipR kneeR ankleR', 0.45],
  ['shoulderL handL', 'shoulderL elbowL handL', 0.4], ['shoulderR handR', 'shoulderR elbowR handR', 0.4],
  ['chest kneeL', 'chest hipL kneeL', 0.5], ['chest kneeR', 'chest hipR kneeR', 0.5], ['kneeL kneeR', 'hipL kneeL', 0.45]];
const THICK = { head: 0.11, chest: 0.1, pelvis: 0.1, neck: 0.07 };

export function createRagdoll({ names, groundAt, cast = null }) {
  const at = Object.fromEntries(names.map((n) => [n, new THREE.Vector3()]));
  const before = Object.fromEntries(names.map((n) => [n, new THREE.Vector3()]));
  let links = [], mins = [];
  const d = new THREE.Vector3(), v = new THREE.Vector3(), from = new THREE.Vector3(), arm = new THREE.Vector3();

  function solve() {
    for (const [a, b, len] of links) {
      d.subVectors(at[b], at[a]);
      const l = d.length() || 1e-6, k = ((l - len) / l) * 0.5;
      at[a].addScaledVector(d, k); at[b].addScaledVector(d, -k);
    }
    for (const [a, b, len] of mins) {
      d.subVectors(at[b], at[a]);
      const l = d.length() || 1e-6;
      if (l >= len) continue;
      const k = ((l - len) / l) * 0.5;
      at[a].addScaledVector(d, k); at[b].addScaledVector(d, -k);
    }
  }
  function collide(name) {
    const p = at[name], q = before[name], r = THICK[name] ?? 0.045;
    if (cast) {   // paredes: el camino de este paso no las cruza
      d.subVectors(p, q);
      const l = d.length();
      if (l > 0.02) {
        const hit = cast(from.copy(q), d.divideScalar(l), l + r);
        if (hit?.normal && Math.abs(hit.normal.y) < 0.6) p.copy(hit.point).addScaledVector(hit.normal, r);
      }
    }
    const floor = groundAt(p.x, p.z) + r;
    if (p.y >= floor) return;
    const vy = p.y - q.y;
    p.y = floor;
    q.x += (p.x - q.x) * FRICTION; q.z += (p.z - q.z) * FRICTION;
    q.y = floor + vy * BOUNCE;
  }

  return {
    at,
    /** Desde la pose `joints`, con `velocity` y un giro `spin` (vector, rad/s) alrededor de la cadera. */
    start(joints, velocity, spin = null) {
      for (const n of names) {
        at[n].copy(joints[n]);
        v.copy(velocity);
        if (spin) v.add(arm.subVectors(joints[n], joints.pelvis).cross(spin).negate());
        before[n].copy(at[n]).addScaledVector(v, -SUB);
      }
      const dist = (a, b) => joints[a].distanceTo(joints[b]);
      links = BONES.map((s) => { const [a, b] = s.split(' '); return [a, b, dist(a, b)]; });
      mins = LIMITS.map(([pair, chain, share]) => {
        const [a, b] = pair.split(' '), c = chain.split(' ');
        return [a, b, share * c.slice(1).reduce((sum, n, i) => sum + dist(c[i], n), 0)];
      });
    },
    /** Avanza `dt`; `follow` (x, z) arrastra el cuerpo hacia la cápsula para no separarse de ella. */
    step(dt, follow = null) {
      const n1 = Math.max(1, Math.ceil(dt / SUB));
      for (let s = 0; s < n1; s++) {
        const h = dt / n1;
        for (const n of names) {
          const p = at[n];
          v.subVectors(p, before[n]).multiplyScalar(DRAG);
          before[n].copy(p);
          p.add(v);
          p.y -= GRAVITY * h * h;
        }
        for (let i = 0; i < ITERATIONS; i++) solve();
        for (const n of names) collide(n);
      }
      if (!follow) return;
      const x = (follow.x - at.pelvis.x) * Math.min(dt * 5, 1), z = (follow.z - at.pelvis.z) * Math.min(dt * 5, 1);
      for (const n of names) { at[n].x += x; at[n].z += z; before[n].x += x; before[n].z += z; }
    },
    /** ¿El pecho quedó mirando al piso? (el frente del torso sale de los hombros y la columna) */
    faceDown() {
      d.subVectors(at.shoulderR, at.shoulderL);
      v.subVectors(at.neck, at.pelvis);
      return arm.crossVectors(v, d).y < 0;
    },
  };
}
