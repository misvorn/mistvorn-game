// La Plaza de la Fuente (W23 de scripts/main.gd, _build_plaza y _build_plaza_details, rehecha con el libro en L62,
// docs/mundo/interiores.md): enorme, con un patio elevado 1,5 m al medio (rampas en los cuatro lados) y cuatro fuentes de
// tazón encima, las gradas de los nobles al norte, farolas, bancos, puestos de lona en corro, braseros, obeliscos, pozo,
// carretas, barriles, cajones y estandartes. Todo con formas simples y color por vértice (una malla sólida que el jugador no atraviesa, otra que brilla
// y el agua). Lo que cae en la explanada de pruebas (TEST_AREA) se saltea.
//   const meshes = createPlaza({ scene, heightAt });   (la primera es la sólida: va con las mallas del controlador)
// shortcut: formas simples en vez de los modelos de assets/luthadel; sin el cadalso, las monedas, los viales ni las cajas
// de metal, y sin el patio chico donde muere Kelsier (cerca de la plaza, sin lugar en el plano).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEST_AREA } from './city-plan.js';

/** El patio elevado: medio lado, alto (cinco pies) y largo de sus rampas. */
export const PATIO = { half: 12, high: 1.5, ramp: 6 };
/** Las gradas de los nobles: al norte, de x0 a x1, desde z0 hacia el norte en `rows` filas. */
const STANDS = { x0: -24, x1: 24, z0: -30, rows: 4, row: 1.6, rise: 0.55 };

export function createPlaza({ scene, heightAt }) {
  const solid = [], glow = [];
  const c = new THREE.Color();
  const skip = (x, z, r = 0) => (x > TEST_AREA.x0 - r && x < TEST_AREA.x1 + r && z > TEST_AREA.z0 - r && z < TEST_AREA.z1 + r)
    || (x > STANDS.x0 - 2 - r && x < STANDS.x1 + 2 + r && z < STANDS.z0 + 2 + r && z > STANDS.z0 - STANDS.rows * STANDS.row - 2 - r)   // las gradas
    || (Math.abs(x) < PATIO.half + PATIO.ramp + r && Math.abs(z) < PATIO.half + PATIO.ramp + r);   // el patio y sus rampas
  /** Una forma: geometría, color, posición (base sobre el piso), y giro. */
  const put = (list, g, color, x, y, z, ry = 0, rx = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).translate(x, y, z);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  };
  const box = (list, w, h, d, color, x, z, ry = 0, up = 0, rx = 0) => put(list, new THREE.BoxGeometry(w, h, d), color, x, heightAt(x, z) + up + h / 2, z, ry, rx);
  const cyl = (list, r0, r1, h, color, x, z, up = 0, seg = 16) => put(list, new THREE.CylinderGeometry(r1, r0, h, seg), color, x, heightAt(x, z) + up + h / 2, z);

  // el patio elevado (1,5 m) con una rampa en cada lado, y las cuatro fuentes de tazón encima
  const { half, high, ramp } = PATIO, y0 = heightAt(0, 0), top = y0 + high;
  put(solid, new THREE.BoxGeometry(half * 2, high + 1, half * 2), '#8f897c', 0, top - (high + 1) / 2, 0);
  for (let k = 0; k < 4; k++) {   // (la rampa, una losa inclinada que llega al piso a `ramp` m del borde)
    const a = Math.PI / 2 * k, s = Math.sin(a), co = Math.cos(a), len = Math.hypot(ramp, high);
    const g = new THREE.BoxGeometry(6, 0.4, len).translate(0, -0.2, 0).rotateX(Math.atan2(high, ramp));
    put(solid, g, '#958f82', s * (half + ramp / 2), y0 + high / 2, co * (half + ramp / 2), a);
  }
  for (const [x, z] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]]) {
    put(solid, new THREE.CylinderGeometry(0.5, 0.7, 0.9, 12), '#a29c8e', x, top + 0.45, z);   // el pie
    put(solid, new THREE.CylinderGeometry(2.3, 1.5, 0.7, 20), '#a8a294', x, top + 1.25, z);   // el tazón
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.04, 24),
      new THREE.MeshStandardMaterial({ color: 0x3f6b78, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.8 }));
    water.position.set(x, top + 1.5, z);
    scene.add(water);
  }
  // las gradas de los nobles: filas de piedra que suben hacia el norte, mirando al patio
  for (let i = 0; i < STANDS.rows; i++) {
    const z = STANDS.z0 - STANDS.row * (i + 0.5), h = STANDS.rise * (i + 1);
    put(solid, new THREE.BoxGeometry(STANDS.x1 - STANDS.x0, h + 1, STANDS.row), '#8a8478', (STANDS.x0 + STANDS.x1) / 2, y0 + h - (h + 1) / 2, z);
  }

  // 12 farolas en un círculo de 22 m (entre las rampas)
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * 2 * (i + 0.5) / 12, x = Math.cos(a) * 22, z = Math.sin(a) * 22;
    if (skip(x, z, 0.5)) continue;
    cyl(solid, 0.12, 0.09, 3.6, '#2a2724', x, z, 0, 8);
    box(solid, 0.5, 0.08, 0.5, '#2a2724', x, z, 0, 3.6);
    box(glow, 0.32, 0.4, 0.32, '#ffd9a0', x, z, 0, 3.7);
  }
  // 10 puestos de lona en corro a 27 m, mirando al centro
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * 2 * (i + 0.5) / 10, x = Math.cos(a) * 27, z = Math.sin(a) * 27, ry = Math.atan2(-Math.cos(a), -Math.sin(a));
    if (skip(x, z, 3)) continue;
    const tone = ['#8a3b2e', '#c9b27a', '#3e5a6b'][i % 3];
    for (const [dx, dz] of [[-1.3, -1], [1.3, -1], [-1.3, 1], [1.3, 1]]) {
      const s = Math.sin(ry), co = Math.cos(ry);
      cyl(solid, 0.05, 0.05, 2.4, '#5a4129', x + dx * co + dz * s, z - dx * s + dz * co, 0, 6);
    }
    box(solid, 3.1, 0.08, 2.6, tone, x, z, ry, 2.4, 0.18);
    box(solid, 2.4, 0.9, 0.8, '#6b4e30', x, z, ry, 0);   // el mostrador
  }
  // 8 bancos de piedra a 25 m del centro, mirando hacia el patio
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * 2 * (i + 0.5) / 8, x = Math.sin(a) * 25, z = Math.cos(a) * 25;
    if (skip(x, z, 1)) continue;
    box(solid, 1.9, 0.18, 0.55, '#9a9486', x, z, a, 0.4);
    box(solid, 0.2, 0.4, 0.5, '#8a8478', x, z, a, 0, 0);
  }
  // braseros en las cuatro esquinas (a 31 m), obeliscos a los lados de cada entrada, el pozo
  for (const [x, z] of [[31, 31], [-31, 31], [31, -31], [-31, -31]]) {
    if (skip(x, z, 1)) continue;
    cyl(solid, 0.6, 0.35, 0.9, '#2f2b28', x, z, 0, 10);
    cyl(glow, 0.45, 0.1, 0.3, '#ff8a30', x, z, 0.9, 8);
  }
  for (const [x, z] of [[-12, -30], [12, -30], [-12, 30], [12, 30], [30, -12], [30, 12], [-30, -12], [-30, 12]]) {
    if (skip(x, z, 1)) continue;
    cyl(solid, 0.6, 0.25, 4.2, '#8f8a7e', x, z, 0, 4);
    cyl(solid, 0.03, 0.03, 0.9, '#2a2724', x, z, 4.2, 6);
  }
  if (!skip(-24, 24, 3)) { cyl(solid, 1.1, 1.1, 0.9, '#8a8478', -24, 24, 0, 12); box(solid, 0.15, 1.8, 0.15, '#5a4129', -24.9, 24); box(solid, 0.15, 1.8, 0.15, '#5a4129', -23.1, 24); box(solid, 2, 0.12, 1.2, '#7a3b2c', -24, 24, 0, 2.5); }
  // carretas, barriles y cajones en los bordes
  for (const [x, z, ry] of [[20, -15, 0.9], [-19, 15, Math.PI + 0.5], [16, 21, -0.6]]) {
    if (skip(x, z, 2)) continue;
    box(solid, 2.4, 0.5, 1.3, '#6b4e30', x, z, ry, 0.7);
    const s = Math.sin(ry), co = Math.cos(ry);
    for (const side of [-0.75, 0.75]) put(solid, new THREE.CylinderGeometry(0.5, 0.5, 0.1, 12), '#4a3a28', x + side * co, heightAt(x, z) + 0.5, z - side * s, ry, Math.PI / 2);
  }
  for (const [x, z] of [[31.5, 6], [32.3, 6.7], [31.6, 7.5], [-31.5, -6], [-32.2, -6.8], [6, -31.5], [6.8, -32.2], [-20, 31.5]]) {
    if (!skip(x, z)) cyl(solid, 0.4, 0.4, 0.9, '#6b4e30', x, z, 0, 10);
  }
  for (const [x, z] of [[-32, 8], [-32, 9.4], [24, 32], [25.4, 32.2]]) {
    if (!skip(x, z)) box(solid, 0.8, 0.8, 0.8, '#8a6a3e', x, z, x * 0.3);
  }
  // estandartes de las casas nobles en las entradas
  const flags = ['#7a2d2d', '#2d4a7a', '#3d6b3a', '#7a6a2d', '#5a2d6b', '#2d6b6b'];
  [[-15, -33], [15, -33], [-15, 33], [15, 33], [33, -15], [33, 15], [-33, -15], [-33, 15]].forEach(([x, z], i) => {
    if (skip(x, z, 1)) return;
    cyl(solid, 0.06, 0.06, 4.5, '#5a4129', x, z, 0, 6);
    box(solid, Math.abs(x) > 30 ? 0.05 : 1.0, 1.8, Math.abs(x) > 30 ? 1.0 : 0.05, flags[i % flags.length], x + (Math.abs(x) > 30 ? 0 : 0.5), z + (Math.abs(x) > 30 ? 0.5 : 0), 0, 2.5);
  });

  const mk = (parts, mat, shadow) => {
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.castShadow = shadow; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const sol = mk(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true);
  mk(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  return [sol];
}
