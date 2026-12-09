// La Plaza del Mercado (W26, parte 1), de scripts/main.gd (bloque "Plaza del Mercado"): una fuente de tres platos, 8 puestos de
// lona y de carpa en corro, 3 carretas, 6 casas con tienda mirando al mercado, un brasero, farolas cálidas y mercadería (barriles,
// cajones, fardos). Mismas medidas que Godot, con formas simples (prop-kit.js) y las casas del kit (house.js).
//   const meshes = createMarket({ scene, heightAt });   (van con las mallas del controlador)
// shortcut: formas simples en vez de los modelos de assets/luthadel; el brasero no tiene llamas ni luz que parpadea.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MARKET, MARKET_RADIUS, rng } from './city-plan.js';
import { createHouse, createHouseMaterial, randomHouse } from './house.js';
import { createKit } from './prop-kit.js';

export function createMarket({ scene, heightAt }) {
  const [mx, mz] = MARKET, kit = createKit(heightAt), r = rng(2626);
  // la fuente: dos gradas, el borde en ocho tramos, la columna y el agua
  kit.cyl(2.6, 2.6, 0.2, '#8a8478', mx, mz);
  kit.cyl(2.25, 2.25, 0.2, '#938d80', mx, mz, 0.2);
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 4 * k;
    kit.box(2.8, 0.95, 0.7, '#a29c8e', mx + Math.sin(a) * 3.15, mz + Math.cos(a) * 3.15, a, 0.4);
  }
  kit.cyl(0.8, 0.45, 4.6, '#a8a294', mx, mz, 0.4);
  kit.cyl(1.2, 1.2, 0.25, '#a8a294', mx, mz, 4.6);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.05, 28), new THREE.MeshStandardMaterial({ color: 0x3f6b78, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.8 }));
  water.position.set(mx, heightAt(mx, mz) + 0.8, mz);
  scene.add(water);
  // 8 puestos a 12,5 m (lona y carpa), 3 carretas a 7,5 m
  const tones = ['#8a3b2e', '#c9b27a', '#3e5a6b', '#a08a3a'];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * 2 * i / 8 + 0.2;
    kit.stall(mx + Math.cos(a) * 12.5, mz + Math.sin(a) * 12.5, Math.atan2(-Math.cos(a), -Math.sin(a)), tones[i % 4]);
  }
  for (let i = 0; i < 3; i++) {
    const a = Math.PI * 2 * i / 3 + 0.9;
    kit.cart(mx + Math.cos(a) * 7.5, mz + Math.sin(a) * 7.5, a);
  }
  kit.brazier(mx + 6.5, mz - 5);
  // farolas cálidas entre los puestos (4)
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 2 * i / 4 + 0.6, x = mx + Math.cos(a) * 10, z = mz + Math.sin(a) * 10;
    kit.cyl(0.1, 0.08, 3, '#2a2724', x, z, 0, 8);
    kit.box(0.34, 0.4, 0.34, '#ffd9a0', x, z, 0, 3, 0, kit.glow);
  }
  // mercadería: barriles, cajones y fardos entre 5 y 15 m
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, d = 5 + r() * 10, x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d, ry = r() * 6.28;
    if (i % 3 === 0) kit.cyl(0.4, 0.4, 0.9, '#6b4e30', x, z, 0, 10);
    else if (i % 3 === 1) kit.box(0.8, 0.8, 0.8, '#8a6a3e', x, z, ry);
    else kit.box(0.9, 0.5, 0.6, '#b59a5a', x, z, ry);
  }
  const meshes = kit.build(scene);
  // 6 casas con tienda y conventillo alrededor, con la fachada al mercado
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 2 * i / 6, d = MARKET_RADIUS + 9, x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d;
    const g = createHouse(randomHouse(260 + i, { style: i % 2 ? 'entramado' : 'mixta', floors: 2 + (i % 2), width: 8, depth: 7 }));
    parts.push(g.rotateY(Math.atan2(-Math.cos(a), -Math.sin(a))).translate(x, heightAt(x, z) - 0.05, z));
  }
  const houses = new THREE.Mesh(mergeGeometries(parts), createHouseMaterial());
  houses.castShadow = houses.receiveShadow = true;
  scene.add(houses);
  return [...meshes, houses];
}
