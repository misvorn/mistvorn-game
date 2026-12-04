// La Plaza Central (W23), de scripts/main.gd (_build_plaza y _build_plaza_details): la fuente de tres platos con la estatua de
// bronce al medio, farolas, bancos, puestos de lona en corro, braseros, obeliscos, pozo, carretas, barriles, cajones y
// estandartes. Todo con formas simples y color por vértice (una malla sólida que el jugador no atraviesa, otra que brilla
// y el agua). Lo que cae en la explanada de pruebas (TEST_AREA) se saltea.
//   const meshes = createPlaza({ scene, heightAt });   (la primera es la sólida: va con las mallas del controlador)
// shortcut: formas simples en vez de los modelos de assets/luthadel; sin el cadalso, las monedas, los viales ni las cajas de metal.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEST_AREA } from './city-plan.js';

const FOUNTAIN = [0, -2];

export function createPlaza({ scene, heightAt }) {
  const solid = [], glow = [];
  const c = new THREE.Color();
  const skip = (x, z, r = 0) => x > TEST_AREA.x0 - r && x < TEST_AREA.x1 + r && z > TEST_AREA.z0 - r && z < TEST_AREA.z1 + r;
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
  const ball = (list, r, color, x, z, up) => put(list, new THREE.SphereGeometry(r, 12, 8), color, x, heightAt(x, z) + up, z);

  // La fuente: tres grada (9, 8,2 y 7,4 m de diámetro), el borde en ocho tramos, el pedestal y la estatua de bronce
  const [fx, fz] = FOUNTAIN;
  cyl(solid, 4.5, 4.5, 0.2, '#8a8478', fx, fz, 0);
  cyl(solid, 4.1, 4.1, 0.2, '#938d80', fx, fz, 0.2);
  cyl(solid, 3.7, 3.7, 0.2, '#9c9689', fx, fz, 0.4);
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 4 * k;
    box(solid, 4.6, 1.1, 0.8, '#a29c8e', fx + Math.sin(a) * 5.17, fz + Math.cos(a) * 5.17, a, 0.6);
  }
  cyl(solid, 1.1, 0.7, 3.2, '#a8a294', fx, fz, 0.6);
  cyl(solid, 1.3, 1.3, 0.3, '#a8a294', fx, fz, 3.8);
  cyl(solid, 0.45, 0.35, 1.1, '#6e5a2c', fx, fz, 4.1);   // la estatua del Lord Legislador: cuerpo, capa, cabeza
  cyl(solid, 0.6, 0.45, 0.9, '#5d4b25', fx, fz, 4.1);
  ball(solid, 0.22, '#7a6330', fx, fz, 5.4);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0x3f6b78, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.8 }));
  water.position.set(fx, heightAt(fx, fz) + 0.95, fz);
  scene.add(water);

  // 12 farolas en un círculo de 17 m, mirando al centro
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * 2 * i / 12, x = Math.cos(a) * 17, z = Math.sin(a) * 17;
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
  // 8 bancos de piedra a 11,5 m de la fuente, mirando hacia ella
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * 2 * (i + 0.5) / 8, x = fx + Math.sin(a) * 11.5, z = fz + Math.cos(a) * 11.5;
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
