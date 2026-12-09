// (L66: es la Plantación skaa del Sur: region.js le pone los campos alrededor y el camino.)
// La aldea del Camino Sur (W27b), de scripts/world/south_village.gd: un pueblo amurallado a ~300 m de la Puerta Sur, con calles en
// cuadrícula, casas a los dos lados, una plaza de mercado con fuente, puestos y campanario, y la mansión de un noble. Se
// entra por las puertas del norte, el sur y el oeste, donde pasan los caminos.
//   const { meshes } = createVillage({ scene, heightAt });   (la muralla, el campanario, la plaza y la mansión tienen colisión)
// shortcut: 90 casas "lite" sin colisión (en Godot son 300) sin arrabales, granjas, molinos, corrales ni gente; la mansión es
// un edificio hueco de una planta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createKit } from './prop-kit.js';
import { createLocal } from './local-kit.js';
import { createHouse, createHouseMaterial, randomHouse } from './house.js';

export const CENTER = [-20, 900], WALL_R = 120, PLAZA = [-40, 900], PLAZA_R = 20, MANOR = [52, 853], MANOR_SIZE = [54, 46];   // (L61: 185 m más al sur, fuera de la muralla nueva)
const STREETS_X = [-88, -62, 38, 82], STREETS_Z = [-80, -40, 0, 42, 84];
const GATES = [-Math.PI / 2, Math.PI / 2, Math.PI];   // norte, sur y oeste (z crece hacia el sur)
export const wallR = (a) => WALL_R * (1 + 0.06 * Math.sin(2 * a + 0.5) + 0.04 * Math.sin(3 * a + 1.7));
const insideWall = (x, z, m = 0) => { const dx = x - CENTER[0], dz = z - CENTER[1]; return Math.hypot(dx, dz) < wallR(Math.atan2(dz, dx)) - m; };

/** Dónde van las casas: [x, z, giro] a los dos lados de las calles, sin tapar cruces, la plaza ni la mansión. */
export function housePlan() {
  const out = [], free = (x, z) => insideWall(x, z, 14) && Math.hypot(x - PLAZA[0], z - PLAZA[1]) > PLAZA_R + 12
    && !(Math.abs(x - MANOR[0]) < MANOR_SIZE[0] / 2 + 10 && Math.abs(z - MANOR[1]) < MANOR_SIZE[1] / 2 + 10)
    && STREETS_X.every((s) => Math.abs(x - CENTER[0] - s) > 7) && STREETS_Z.every((s) => Math.abs(z - CENTER[1] - s) > 7);
  for (const sx of STREETS_X) for (let dz = -110; dz <= 110; dz += 9) for (const side of [-1, 1]) {
    const x = CENTER[0] + sx + side * 12, z = CENTER[1] + dz;
    if (free(x, z)) out.push([x, z, side < 0 ? Math.PI / 2 : -Math.PI / 2]);
  }
  for (const sz of STREETS_Z) for (let dx = -110; dx <= 110; dx += 9) for (const side of [-1, 1]) {
    const x = CENTER[0] + dx, z = CENTER[1] + sz + side * 12;
    if (free(x, z)) out.push([x, z, side < 0 ? 0 : Math.PI]);
  }
  return out.filter((_, i) => i % 2 === 0).slice(0, 90);   // (una de cada dos: calles con aire)
}

export function createVillage({ scene, heightAt }) {
  const kit = createKit(heightAt);
  // la muralla: tramos de 12 m con torres cada siete, sin los tramos de las tres puertas
  const n = 64, ring = [];
  for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n - Math.PI; ring.push([a, CENTER[0] + Math.cos(a) * wallR(a), CENTER[1] + Math.sin(a) * wallR(a)]); }
  ring.forEach(([a, x, z], i) => {
    const [, x2, z2] = ring[(i + 1) % n], mx = (x + x2) / 2, mz = (z + z2) / 2, len = Math.hypot(x2 - x, z2 - z);
    const ma = Math.atan2(mz - CENTER[1], mx - CENTER[0]);
    if (GATES.some((g) => Math.abs(Math.atan2(Math.sin(ma - g), Math.cos(ma - g))) < 0.07)) return;
    kit.box(len + 0.3, 6.5, 2.4, '#7a756c', mx, mz, Math.atan2(-(z2 - z), x2 - x), -0.5);
    if (i % 7 === 0) { kit.cyl(3.6, 3.2, 10, '#6a655e', x, z, -0.5, 12); kit.cone(4.2, 4, '#3a3a40', x, z, 9.5, 12); }
  });
  // la plaza: fuente, campanario y seis puestos
  const [px, pz] = PLAZA;
  kit.cyl(3.4, 3.4, 0.8, '#8a8478', px, pz, 0, 20); kit.cyl(0.5, 0.4, 2.6, '#8a8478', px, pz, 0, 10);
  kit.box(5, 18, 5, '#7a756c', px + 12, pz - 6, 0, -0.5); kit.cone(4.2, 7, '#3a3a40', px + 12, pz - 6, 17.5, 4);
  for (let i = 0; i < 6; i++) { const a = Math.PI * 2 * i / 6 + 0.3; kit.stall(px + Math.cos(a) * 14, pz + Math.sin(a) * 14, Math.atan2(-Math.cos(a), -Math.sin(a)), ['#8a3b2e', '#c9b27a', '#3e5a6b'][i % 3]); }
  const meshes = kit.build(scene);

  // la mansión del noble: cuatro muros con la puerta al norte (hacia la plaza), tejado plano y almenas bajas
  const m = createLocal({ x: MANOR[0], z: MANOR[1], yaw: 0, y0: heightAt(...MANOR) }), [mw, md] = MANOR_SIZE, hw = mw / 2, hd = md / 2;
  m.wall(-hw, -hd, hw, -hd, -0.6, 7.5, 0.9, '#d8cfc4', [[hw - 1.5, hw + 1.5, 4.2]]);
  m.wall(-hw, hd, hw, hd, -0.6, 7.5, 0.9, '#d8cfc4');
  m.wall(-hw, -hd, -hw, hd, -0.6, 7.5, 0.9, '#d8cfc4'); m.wall(hw, -hd, hw, hd, -0.6, 7.5, 0.9, '#d8cfc4');
  m.wall(-hw, 0, -6, 0, 0, 3.4, 0.5, '#c9bfb2', [[4, 6.5, 2.6]]); m.wall(6, 0, hw, 0, 0, 3.4, 0.5, '#c9bfb2');   // (un tabique con puerta)
  m.span(-hw, 3.5, -hd, hw, 3.9, hd, '#8a7a5a');   // el cielo raso
  m.gable(-hw - 1, -hd - 1, hw + 1, hd + 1, 7.5, 5, '#6a3a30', true);
  meshes.push(...m.build(scene));

  // las casas: una malla (una llamada) sin colisión
  const parts = housePlan().map(([x, z, ry], i) => createHouse(randomHouse(500 + i, { width: 7, depth: 7 }), { lite: true }).rotateY(ry).translate(x, heightAt(x, z) - 0.05, z));
  const houses = new THREE.Mesh(mergeGeometries(parts), createHouseMaterial());
  houses.castShadow = houses.receiveShadow = true;
  scene.add(houses);
  return { meshes, houses };
}
