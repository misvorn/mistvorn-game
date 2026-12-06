// El foso de ceniza (W26, parte 2), de scripts/world/ash_pit.gd: el pozo mismo está en el suelo (ground.js: pitDepth); acá va lo de
// arriba: la empalizada que lo rodea (con la entrada al este, hacia la ciudad), cuatro torres de guardia, barracas, fogatas,
// montañas de ceniza, carretas y cajones en el campamento.
//   const meshes = createPit({ scene, heightAt });
// shortcut: todo con cajas y conos (en Godot, piezas de Quaternius); sin la gente (cuadrillas skaa y soldados de guardia).
import * as THREE from 'three';
import { PIT, pitRim } from './ground.js';
import { rng } from './city-plan.js';
import { createKit } from './prop-kit.js';

const FENCE_OUT = 14, GATE_HALF = 0.1;

export function createPit({ scene, heightAt }) {
  const kit = createKit(heightAt), fence = createKit(heightAt), r = rng(2727), at = (a, d) => [PIT.x + Math.cos(a) * d, PIT.z + Math.sin(a) * d];
  // la empalizada: tablones de 4 m a FENCE_OUT m del borde, con el hueco de la entrada al este
  const n = 150;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 2 * (i + 0.5) / n;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < GATE_HALF) continue;
    const [x, z] = at(a, pitRim(a) + FENCE_OUT);
    fence.box(4.2, 3.6, 0.4, '#4a3a28', x, z, -a + Math.PI / 2);   // (el largo, tangente al borde)
  }
  // 4 torres de guardia sobre la empalizada: patas, plataforma y techo
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 2 * i + 0.4, [x, z] = at(a, pitRim(a) + FENCE_OUT + 1.5);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.box(0.35, 6, 0.35, '#4a3a28', x + dx, z + dz, 0);
    kit.box(3, 0.3, 3, '#5a4129', x, z, 0, 6);
    kit.box(3.4, 0.2, 3.4, '#3a2e22', x, z, 0, 8.6, 0.0);
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) kit.box(0.15, 2.4, 0.15, '#4a3a28', x + dx, z + dz, 0, 6.3);
  }
  // 6 barracas (cuerpo y techo a dos aguas), 8 fogatas, 7 montañas de ceniza, carretas y cajones por el campamento
  const camp = () => { const a = r() * Math.PI * 2, d = pitRim(a) + FENCE_OUT + 8 + r() * 40; return [a, ...at(a, d)]; };
  for (let i = 0; i < 6; i++) {
    const [a, x, z] = camp(), ry = a;
    kit.box(10, 3.2, 5.5, '#6b5a44', x, z, ry);
    kit.put(kit.solid, new THREE.CylinderGeometry(3.6, 3.6, 10.6, 3), '#3a3128', x, heightAt(x, z) + 3.2 + 1.2, z, ry, 0);
  }
  for (let i = 0; i < 8; i++) {
    const [, x, z] = camp();
    kit.cyl(0.9, 0.9, 0.25, '#2a2724', x, z, 0, 8);
    kit.cyl(0.6, 0.1, 0.9, '#ff8a30', x, z, 0.2, 8, kit.glow);
  }
  for (let i = 0; i < 7; i++) {
    const [, x, z] = camp(), rad = 4 + r() * 5;
    kit.cone(rad, rad * 0.8, '#524f4b', x, z, -0.2, 10);
  }
  for (let i = 0; i < 5; i++) { const [a, x, z] = camp(); kit.cart(x, z, a + r()); }
  for (let i = 0; i < 12; i++) { const [, x, z] = camp(); kit.box(0.8, 0.8, 0.8, '#8a6a3e', x, z, r() * 6.28); }
  fence.build(scene);   // shortcut: la empalizada se ve pero no tiene colisión (con ella en el BVH la escalera de Kredik se traba: el controlador depende del orden de los triángulos)
  return kit.build(scene);
}
