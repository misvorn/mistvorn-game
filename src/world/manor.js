// La mansión de la Casa Venture (W27b), de scripts/world/venture_manor.gd: bloque de piedra oscura de 68 × 80 m alrededor de un
// patio con fuente, sobre un zócalo de 2,4 m con rampa al sur, cuatro torres redondas con agujas, y el terreno de 112 × 128 m
// con muro, verja, jardín delantero con fuente y farolas. Planta baja a pie: se entra por la puerta principal (sur) o la de la
// cocina (norte), con un salón, galería y cuartos separados por tabiques con puertas, y el claustro del patio.
//   const { meshes } = createManor({ scene, heightAt });
// shortcut: solo la planta baja se recorre (arriba el bloque es macizo, con tejado plano de parapeto); sin sótano, pisos altos,
// escaleras de las torres, balcones, muebles ni guardias; las puertas laterales trabadas no están.
import { createLocal } from './local-kit.js';
import { KEEPS } from './places.js';

// (L63: en su lugar del plano, places.js; el terreno de 112 × 128 m queda 3 m al norte de la mansión)
export const POS = [KEEPS[0].x, KEEPS[0].z + 3], F = 2.4, HX = 34, ZN = -50, ZS = 30, COURT = { x0: -15, z0: -24, x1: 15, z1: 2 };
const TOWERS = [[-38, -54], [38, -54], [-38, 34], [38, 34]];

export function createManor({ scene, heightAt }) {
  const k = createLocal({ x: POS[0], z: POS[1], yaw: 0, y0: heightAt(POS[0], POS[1]) });
  const dark = '#4a4743', mid = '#5d5954', light = '#8a8478', roof = '#2f3a44', WT = 1.2, IW = 0.6, ceil = F + 8, top = F + 19;
  const wall = (ax, az, bx, bz, t, ya, yb, color, doors = []) => k.wall(ax, az, bx, bz, ya, yb, t, color, doors);

  // zócalo, con la rampa de entrada al sur
  k.span(-HX - 2, -4, ZN - 2, HX + 2, F, ZS + 2, '#6a655e');
  k.ramp(-8, 8, ZS + 2, F, ZS + 12, 0, '#7a756c', 0.4);
  k.span(-8.4, -0.4, ZS + 2, -8, F - 0.6, ZS + 12, '#6a655e'); k.span(8, -0.4, ZS + 2, 8.4, F - 0.6, ZS + 12, '#6a655e');
  // muros exteriores (la puerta principal al sur, la de la cocina al norte)
  wall(-HX, ZS, HX, ZS, WT, F, top, dark, [[HX - 2.5, HX + 2.5, F + 5]]);
  wall(-HX, ZN, HX, ZN, WT, F, top, dark, [[-25 + HX - 1.1, -25 + HX + 1.1, F + 3.6]]);
  wall(-HX, ZN, -HX, ZS, WT, F, top, dark);
  wall(HX, ZN, HX, ZS, WT, F, top, dark);
  // el cielo raso sobre los cuartos (el patio queda abierto) y el techo plano con parapeto
  const C = COURT;
  k.span(-HX, ceil, ZN, HX, top, C.z0, dark); k.span(-HX, ceil, C.z1, HX, top, ZS, dark);
  k.span(-HX, ceil, C.z0, C.x0, top, C.z1, dark); k.span(C.x1, ceil, C.z0, HX, top, C.z1, dark);
  // el claustro: muros del patio con tres arcos por lado
  const arches = (len, w = 3.2) => [[len * 0.2 - w / 2, len * 0.2 + w / 2, F + 4], [len * 0.5 - w / 2, len * 0.5 + w / 2, F + 4], [len * 0.8 - w / 2, len * 0.8 + w / 2, F + 4]];
  wall(C.x0, C.z0, C.x1, C.z0, IW, F, ceil, mid, arches(30)); wall(C.x0, C.z1, C.x1, C.z1, IW, F, ceil, mid, arches(30));
  wall(C.x0, C.z0, C.x0, C.z1, IW, F, ceil, mid, arches(26)); wall(C.x1, C.z0, C.x1, C.z1, IW, F, ceil, mid, arches(26));
  // tabiques: salón, galería, cuarto de guardia, comedor, biblioteca y cocina
  wall(-HX, 10, -15, 10, IW, F, ceil, mid, [[10, 12.4, F + 3.4]]);   // (cuarto de guardia al oeste del salón)
  wall(15, 10, HX, 10, IW, F, ceil, mid, [[8, 10.4, F + 3.4]]);
  wall(-HX, -10, -15, -10, IW, F, ceil, mid, [[8, 10.4, F + 3.4]]);
  wall(15, -10, HX, -10, IW, F, ceil, mid, [[10, 12.4, F + 3.4]]);
  wall(-15, C.z1, -15, ZS, IW, F, ceil, mid, [[10, 13, F + 3.4]]); wall(15, C.z1, 15, ZS, IW, F, ceil, mid, [[10, 13, F + 3.4]]);   // (el gran salón, al sur del patio)
  wall(-15, ZN, -15, C.z0, IW, F, ceil, mid, [[10, 13, F + 3.4]]); wall(15, ZN, 15, C.z0, IW, F, ceil, mid, [[10, 13, F + 3.4]]);
  // parapeto de la terraza
  wall(-HX, ZN, HX, ZN, 0.5, top, top + 1.1, light); wall(-HX, ZS, HX, ZS, 0.5, top, top + 1.1, light);
  wall(-HX, ZN, -HX, ZS, 0.5, top, top + 1.1, light); wall(HX, ZN, HX, ZS, 0.5, top, top + 1.1, light);
  // fuente del patio
  k.cyl(0, -11, 3.2, 3.2, F, F + 0.7, light, 20); k.cyl(0, -11, 0.5, 0.35, F, F + 2.6, light, 10); k.cyl(0, -11, 2.2, 2.2, F + 0.6, F + 0.7, '#3f6b78', 20);
  // torres: cilindros de 9 m de radio con aguja de pizarra
  for (const [x, z] of TOWERS) { k.cyl(x, z, 9, 8.4, -4, 34, dark, 20); k.cone(x, z, 10, 34, 18, roof, 20); }
  // el terreno: muro de 112 × 128 con la verja al sur, jardín delantero con fuente y paseo de farolas
  const LX = 56, LZ0 = -67, LZ1 = 61;
  wall(-LX, LZ0, LX, LZ0, 0.8, -1, 3.2, '#6a655e'); wall(-LX, LZ0, -LX, LZ1, 0.8, -1, 3.2, '#6a655e'); wall(LX, LZ0, LX, LZ1, 0.8, -1, 3.2, '#6a655e');
  wall(-LX, LZ1, LX, LZ1, 0.8, -1, 3.2, '#6a655e', [[LX - 3.5, LX + 3.5, 3.2]]);
  for (const x of [-3.7, 3.7]) k.span(x - 0.6, -1, LZ1 - 0.9, x + 0.6, 4.5, LZ1 + 0.9, light);   // (los pilares de la verja)
  k.cyl(0, 48, 4, 4, -0.5, 0.3, light, 20); k.span(-0.25, 0.3, 47.75, 0.25, 3, 48.25, '#9fd0e0', 'glow');   // (el chorro, sin colisión)
  for (let z = ZS + 14; z < LZ1 - 4; z += 8) for (const x of [-6, 6]) { k.span(x - 0.08, -0.5, z - 0.08, x + 0.08, 3.4, z + 0.08, '#2a2724'); k.span(x - 0.2, 3.4, z - 0.2, x + 0.2, 3.9, z + 0.2, '#ffd9a0', 'glow'); }
  return { meshes: k.build(scene) };
}
