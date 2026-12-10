// El registro de metales (W17): todo lo que el acero y el hierro pueden empujar o tirar (W18): monedas en el aire,
// clavadas o en el piso, y anclas fijas del mundo (faroles, rejas; se suman con addFixed). Es una lista de objetos con
//   { id, kind: 'coin' | 'fixed' | 'body', metal, position (Vector3 vivo), anchored, mass (kg), label, ref }
// ('body', W19: una pieza despierta de la física, como una reja o un carro; ref = { body, mass (t), size };
//  'weapon', L77: el arma que Arrebatar le sacó a alguien, flotando; ref = { velocity, applyImpulse(dv) } (el acero la empuja)
//  'npc', L27: alguien con metal encima, como el soldado; ref = el npc, con velocity y applyImpulse(dv))
// `metal` es siempre uno de los 8 de metals.js (el atium está pausado: no existe, y agregar uno así falla).
//   const registry = createMetalRegistry();
//   const coin = registry.add({ kind: 'coin', position, anchored: false, mass: 0.01 });  registry.remove(coin);
//   registry.addFixed(new THREE.Vector3(x, y, z), 'farol');
//   registry.pick(origin, dir, { range: 60, cone: 0.35 })   el más alineado con la mira dentro del cono (rad) y el alcance
//                                                            (range puede ser una función del objeto: el alcance según su masa)
//   registry.near(point, radius)                             los que están a menos de `radius`
import * as THREE from 'three';
import { METALS } from './metals.js';

export const FIXED_MASS = 1e6;   // kg: lo fijo no se mueve (W18: te empuja a vos)

export function createMetalRegistry() {
  const items = new Set();
  let nextId = 1;
  const to = new THREE.Vector3();

  const registry = {
    add({ kind = 'coin', metal = 'steel', position, anchored = false, mass = 0.01, label = kind, ref = null }) {
      if (!(metal in METALS)) throw new Error(`metal desconocido (¿atium? está pausado): ${metal}`);
      if (kind !== 'coin' && kind !== 'fixed' && kind !== 'body' && kind !== 'npc' && kind !== 'weapon') throw new Error(`tipo desconocido: ${kind}`);
      const item = { id: nextId++, kind, metal, position, anchored, mass, label, ref };
      items.add(item);
      return item;
    },
    addFixed(position, label = 'ancla', metal = 'steel') {
      return registry.add({ kind: 'fixed', metal, position, anchored: true, mass: FIXED_MASS, label });
    },
    remove(item) { return items.delete(item); },
    /** L49: pone o saca uno ya creado (el NPC: es blanco solo con metal en la mano). */
    show(item, on) { if (on) items.add(item); else items.delete(item); },
    clear() { items.clear(); },
    get size() { return items.size; },
    list(kind) { return [...items].filter((i) => !kind || i.kind === kind); },
    /** Lo que está a menos de `radius` de `point`, del más cerca al más lejos. */
    near(point, radius) {
      return [...items].map((i) => [i, i.position.distanceTo(point)]).filter(([, d]) => d <= radius)
        .sort((a, b) => a[1] - b[1]).map(([i]) => i);
    },
    /** El objeto más alineado con la mira (ángulo menor, dentro de `cone` rad) y a menos de `range` m. Null si no hay. */
    pick(origin, dir, { range = 60, cone = 0.35, filter = null } = {}) {
      let best = null, bestAngle = cone;
      for (const i of items) {
        if (filter && !filter(i)) continue;
        to.copy(i.position).sub(origin);
        const d = to.length();
        if (d > (typeof range === 'function' ? range(i) : range) || d < 1e-6) continue;
        const a = Math.acos(THREE.MathUtils.clamp(to.dot(dir) / d, -1, 1));
        if (a < bestAngle) { bestAngle = a; best = i; }
      }
      return best;
    },
  };
  return registry;
}
