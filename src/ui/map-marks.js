// LG15 (Gabi, 2026-12-18): lo que el minimapa marca de la gente, sutil (mucha información molesta). Solo lee:
//   - los que ves (delante, sin pared en medio, dentro del minimapa): un punto blanco; el koloss, más grande. Si descubriste que es
//     alomántico (lo sentiste con bronce o lo viste quemar), el borde del color de su metal; un nacido de la bruma (o más de un metal), prismático;
//   - estaño: los que oís o percibís sin verlos (senses.seen), un punto brumoso; las huellas del Rastro (tinSkills.trailPaths);
//     el de la Marca del cazador, con una mira;
//   - bronce: los alománticos que sentís quemar (senses.felt), un punto del color del bronce;
//   - el que seleccionaste con la ruedita (lockOn.target): un punto rojo en el medio;
//   - cobre: tu nube, si la estás quemando, y las nubes de humo (copperSkills.cloudList), un círculo tenue.
//   const marks = createMapMarks({ player, camera, foes, senses, tinSkills, copperSkills, metals });  marks() → [{ kind, x, z, … }]
import * as THREE from 'three';
import { copperRadius } from '../allomancy/senses.js';

export const MAP_MARKS = { SIGHT: 90, CONE: 1.15, LOS_EVERY: 0.25, STEPS: 6 };   // m que se ven, medio ángulo de la vista (rad), cada cuánto mira si hay pared

export function createMapMarks({ player, camera, foes, senses, tinSkills, copperSkills, metals, lockOn = null, cloudRadius = 5 }) {
  const known = new WeakMap();   // los alománticos descubiertos: Set de los metales que les viste
  const discover = (n) => { if (!n.burning?.length) return; const m = known.get(n) ?? new Set(); for (const x of n.burning) m.add(x); known.set(n, m); };
  const tagged = (n) => { const m = known.get(n); return m ? { metals: [...m], prism: n.kind === 'nacido' || m.size > 1 } : {}; };
  const los = new WeakMap(), look = new THREE.Vector3(), to = new THREE.Vector3(), eye = new THREE.Vector3();
  const now = () => performance.now() / 1000;
  function inSight(n) {
    to.set(n.position.x, n.position.y + 1, n.position.z).sub(camera.position);
    const far = to.length();
    if (far > MAP_MARKS.SIGHT) return false;
    camera.getWorldDirection(look); look.y = 0; eye.copy(to).setY(0);
    if (look.lengthSq() > 1e-6 && eye.lengthSq() > 1e-6 && look.angleTo(eye) > MAP_MARKS.CONE) return false;
    let k = los.get(n);
    if (!k || now() >= k.next) {
      los.set(n, k = { next: now() + MAP_MARKS.LOS_EVERY * (0.7 + 0.6 * Math.random()), clear: !player.ctl.cast(camera.position, to.clone().normalize(), far - 0.4) });
    }
    return k.clear;
  }
  return function marks() {
    const out = [];
    if (metals?.isBurning('copper')) { const p = player.ctl.position; out.push({ kind: 'cloud', x: p.x, z: p.z, r: copperRadius(metals.strength('copper')) }); }
    for (const c of copperSkills?.cloudList ?? []) out.push({ kind: 'cloud', x: c.pos.x, z: c.pos.z, r: cloudRadius });
    for (const t of tinSkills?.trailPaths ?? []) {
      const past = t.past.slice(-MAP_MARKS.STEPS);
      past.forEach((p, i) => out.push({ kind: 'step', x: p.x, z: p.z, age: 1 - (i + 1) / past.length }));
    }
    for (const n of senses?.felt ?? []) discover(n);
    const shown = new Set();
    for (const n of foes()) {
      if (n.down || !n.position) continue;
      if (inSight(n)) { discover(n); out.push({ kind: 'seen', x: n.position.x, z: n.position.z, big: (n.height ?? 2) > 2.4, ...tagged(n) }); shown.add(n); }
    }
    for (const s of senses?.seen ?? []) {
      const n = s.person;
      if (!n?.position || n.down) continue;
      if (s.mode === 'mark') out.push({ kind: 'mark', x: n.position.x, z: n.position.z });
      if (!shown.has(n)) { out.push({ kind: 'heard', x: n.position.x, z: n.position.z }); shown.add(n); }
    }
    const lock = lockOn?.target;
    if (lock?.position && !lock.down) out.push({ kind: 'locked', x: lock.position.x, z: lock.position.z });
    const marked = tinSkills?.marked;
    if (marked?.position && !(senses?.seen ?? []).some((s) => s.mode === 'mark')) out.push({ kind: 'mark', x: marked.position.x, z: marked.position.z });
    for (const n of senses?.felt ?? []) if (n?.position && !n.down) out.push({ kind: 'bronze', x: n.position.x, z: n.position.z });
    return out;
  };
}
