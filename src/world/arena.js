// La arena del encuentro de referencia (L52, `?encuentro`): un claro al este de la plaza, armado a mano, con
//  - altura: una plataforma de piedra de 2,2 m con una escalera de cinco escalones (desde arriba se tira y se ve todo);
//  - cobertura: muros bajos (1,4 m) en anillo y cajas sueltas, para esconderse de las monedas y las lanzas;
//  - anclas de hierro: cuatro faroles en las esquinas y un pórtico alto (9 m) al norte, para empujar, tirar y volar.
// La cobertura es sólida pero no se rompe todavía: la destrucción táctica es de la épica de entorno reactivo (H1).
// Devuelve las mallas, para que el jugador y los NPC no las atraviesen.
import { createBoxer } from './yard.js';
import { createMetalProps, createSwingCourse } from './metal-props.js';
import { MAT } from '../paint.js';

/** Centro de la arena (x, z) y dónde empieza el jugador (afuera del anillo que dispara el encuentro). */
export const ARENA = { at: [56, 84], radius: 20, start: [34, 90] };

export function createArena({ scene, heightAt, registry }) {
  const [cx, cz] = ARENA.at, meshes = [];
  const box = createBoxer(scene, heightAt, [cx, cz], meshes);
  box(7, 2.2, 7, MAT.STONE, 0, 0, { color: 0xd8d0c4 });   // la plataforma
  for (let k = 0; k < 5; k++) box(3.2, 2.2 - 0.44 * (k + 1), 0.7, MAT.COBBLE, 0, 4.2 + k * 0.7);   // la escalera, al sur
  // muros bajos en anillo (cada uno de costado al centro) y cajas sueltas
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.5, r = 10;
    box(3.6, 1.4, 0.6, MAT.STONE, Math.sin(a) * r, Math.cos(a) * r, { ry: a });
  }
  for (const [x, z] of [[-5, -6], [6, -5], [-6, 6], [14, 3], [-14, -2], [3, 13]]) box(1.1, 1.1, 1.1, MAT.WOOD, x, z, { color: 0xc8b49a });
  meshes.push(...createMetalProps(scene, heightAt, registry, [[cx - 13, cz - 13], [cx + 13, cz - 13], [cx - 13, cz + 13], [cx + 13, cz + 13]]));
  meshes.push(...createSwingCourse(scene, heightAt, registry, [[cx, cz - 17]], 9));
  return meshes;
}
