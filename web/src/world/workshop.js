// El taller de carpintería de Clubs (W27a), de scripts/world/workshop.gd: casa skaa de 8 × 18 m en el Distrito Skaa, con la
// puerta a la calle (al norte), planta baja de piedra con bancos y mesa, piso alto de entramado y techo a dos aguas; en el fondo
// una escalera baja 2,75 m a un sótano de 8 × 9 m con mesa larga de caballetes y diez sillas, estufa y cajones.
//   const { meshes } = createWorkshop({ scene, terrain });   (abre un hueco en el terreno para el sótano)
// shortcut: sin la puerta de hojas, el armario que se empuja ni la trampilla que se abre con E (en la web no hay "usar"): el
// armario está corrido y la trampilla abierta; sin ventanas ni piso alto transitable; sin los packs de muebles de Godot.
import { createLocal } from './local-kit.js';
import { WORKSHOP } from './city-plan.js';

export const W = 8, L = 18, T = 0.35, H = 3.2, DEPTH = 2.75, BASEMENT_L = 9;
export const STAIR = { x0: 2.0, x1: 3.55, zTop: -1.5, zBot: -5.7, holeEnd: -8.1 };   // (el hueco sigue más allá de la rampa: si no, el jugador que baja se agarra del borde)

export function createWorkshop({ scene, terrain }) {
  const [px, pz] = WORKSHOP, y0 = terrain.heightAt(px, pz), k = createLocal({ x: px, z: pz, yaw: Math.PI, y0 });
  const hw = W / 2, hl = L / 2, stone = '#7d776b', dark = '#4a3a28', wood = '#6b4e30', timber = '#8a7a5a';
  const floor = DEPTH, S = STAIR;

  // muros de piedra de la planta baja (bajan hasta el sótano), con la puerta al frente (z = +9)
  const hi = -floor - 0.55;
  k.wall(-hw, -hl, hw, -hl, hi, H, T, stone);
  k.wall(-hw, hl, hw, hl, -0.3, H, T, stone, [[hw - 0.9, hw + 0.9, 2.5]]);
  k.wall(-hw, -hl, -hw, hl, hi, H, T, stone);
  k.wall(hw, -hl, hw, hl, hi, H, T, stone);
  k.wall(-hw, 0, hw, 0, hi, 0, T, stone);   // el sótano llega hasta z = 0
  // pisos: la planta baja con el hueco de la escalera, y el del sótano
  const s0 = 0.03, s1 = -0.25;
  k.span(-hw, s1, S.zTop, hw, s0, hl, '#5c5448');
  k.span(-hw, s1, -hl, S.x0 - 0.1, s0, S.zTop, '#5c5448');   // (B)
  k.span(S.x1 + 0.1, s1, -hl, hw, s0, S.zTop, '#5c5448');
  k.span(S.x0 - 0.1, s1, -hl, S.x1 + 0.1, s0, S.holeEnd, '#5c5448');
  k.span(-hw, -floor - 0.5, -hl, hw, -floor, 0, '#4f483e');
  // techo de la planta baja, piso alto de entramado y tejado a dos aguas
  k.span(-hw - 0.2, H, -hl - 0.2, hw + 0.2, H + 0.25, hl + 0.2, dark);
  k.span(-hw, H + 0.25, -hl, hw, H + 0.25 + 2.6, hl, timber);
  for (let z = -hl + 1.5; z < hl; z += 3) k.span(-hw - 0.05, H + 0.25, z - 0.1, hw + 0.05, H + 2.85, z + 0.1, dark);
  k.gable(-hw - 0.6, -hl - 0.6, hw + 0.6, hl + 0.6, H + 2.85, 2.4, '#3a3a40');

  // escalera al sótano: rampa de 33° (sin barandas: el controlador las toma por bordes para colgarse), (la trampilla no se dibuja)
  k.ramp(S.x0, S.x1, S.zTop, 0.03, S.zBot, -floor + 0.02, wood);

  // planta baja: banco en cada muro, mesa de montaje y hogar al centro, armario corrido al fondo
  for (const sx of [-1, 1]) k.span(sx * (hw - 0.45) - 0.4, 0.03, 2, sx * (hw - 0.45) + 0.4, 0.95, hl - 1.5, wood);
  k.span(-1.2, 0.03, 3.5, 1.2, 0.9, 5.5, wood);
  k.span(-0.7, 0.03, -0.9, 0.7, 0.7, 0.3, '#6a625a');
  k.span(-0.45, 0.7, -0.6, 0.45, 0.75, 0, '#ff8a30');
  k.span(-hw + T, 0.03, -hl + T, -hw + 1.5, 2.6, -hl + 1.2, dark);   // el armario, apartado en la esquina
  for (const [x, z] of [[-2.6, -2], [-2.2, -1.2], [-2.8, 6]]) k.span(x - 0.3, 0.03, z - 0.3, x + 0.3, 0.7, z + 0.3, '#8a6a3e');

  // sótano: mesa larga con diez sillas, estufa de hierro y cajones
  k.span(-1.1, -floor, -7.5, 1.1, -floor + 0.8, -2.5, wood);
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) k.span(sx * 1.55 - 0.25, -floor, -7.2 + i * 1 - 0.25, sx * 1.55 + 0.25, -floor + 0.5, -7.2 + i * 1 + 0.25, dark);
  k.cyl(-3, -8, 0.45, 0.4, -floor, -floor + 1.4, '#2a2724', 10);
  k.span(-3.1, -floor + 1.4, -8.1, -2.9, -floor + 1.5, -7.9, '#ff8a30');
  for (const [x, z] of [[-3.2, -3], [-3.2, -2.2], [3, -8.3]]) k.span(x - 0.35, -floor, z - 0.35, x + 0.35, -floor + 0.7, z + 0.35, '#8a6a3e');

  const meshes = k.build(scene);
  // el hueco del terreno: el interior del sótano (el piso queda 0,5 m debajo del suelo del sótano para que mande la loza)
  const [ax, az] = k.world(-hw + T, -hl + T), [bx, bz] = k.world(hw - T, -0.1);
  terrain.hole(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), y0 - floor - 0.5);
  return { meshes, y0 };
}
