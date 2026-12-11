// F35: the eight places of the levels, one per metal, built with stage.js. Each gives its `spots` (where each station is tried:
// `at`, the centre of its enemies; `from`, where she starts, looking at -z unless `yaw`), its golden rings (`goals`) and its weather.
// The way goes from north to south… on screen: forward, always towards -z.
import * as THREE from 'three';
import { MAT } from './stage.js';
import { createLocal } from '../world/local-kit.js';
import { furnishHall } from '../world/ballroom.js';

const spot = (x, z, back = 12, extra = {}) => ({ at: [x, z], from: [x, z + back], ...extra });
const seq = (n, f) => { for (let i = 0; i < n; i++) f(i); };

/** A street closed by houses on both sides and at both ends. */
function street(s, half, z0, z1, seed, over) {
  s.row(-half - 3.6, z0, z1, 1, seed, over);
  s.row(half + 3.6, z0, z1, -1, seed + 40, over);
  for (let x = -half + 2; x <= half; x += 8.2) { s.house(x, z0 + 5, Math.PI, seed + 80 + x, { width: 8, floors: 3 }); s.house(x, z1 - 5, 0, seed + 90 + x, { width: 8, floors: 3 }); }
}

/** Steel: the foundry quarter. Ingots to push against, a roof to reach, an alley, a yard and a firing line. */
function foundry(s) {
  const { kit } = s;
  s.pave(-16, 24, 16, -176, MAT.COBBLE, 0xd8cfc6);
  street(s, 16, 20, -172, 11, { style: 'piedra' });
  s.spires(40, -250, 1.1);
  // the foundry: a hall with its chimneys and the mouth of the furnace lit
  s.block(13, 8, 12, MAT.STONE, 8.5, -21, { color: 0xb5a49a });
  s.block(13.6, 0.4, 12.6, MAT.TILE, 8.5, -21, { y: 8, color: 0x8a8078 });
  for (const [x, z, h] of [[4.5, -25.5, 15], [12.5, -25.5, 17]]) { kit.cyl(1.1, 0.8, h, '#4b423d', x, z, 0, 12); kit.cyl(0.95, 0.95, 0.5, '#26211e', x, z, h, 12); }
  s.block(3.4, 3, 0.6, MAT.ROCK, 8.5, -14.8, { color: 0x6a5c55 });
  kit.box(2.2, 1.9, 0.3, '#ff7a24', 8.5, -14.45, 0, 0.3, 0, kit.glow);
  kit.box(0.5, 0.05, 9, '#ff8a34', 3.4, -9.5, 0, 0.02, 0, kit.glow);   // the channel of cast iron
  for (const x of [3, 3.8]) s.block(0.25, 0.16, 9.2, MAT.ROCK, x, -9.5, { color: 0x5a4f49 });
  for (const [x, z] of [[-1.5, -13], [-4, -18.5], [-9, -20], [-9, -8]]) s.ingot(x, z);
  s.crate(-5, -5, 0.5, 15); s.crate(-6.2, -5.6, 0.5, 15); s.crate(-7.5, -9, 0.8, 60); s.crate(-11, -12, 1.2, 200);
  for (const [x, z] of [[-12.5, -4], [-12.5, -17], [13, -4]]) stack(s, x, z);
  s.lamps([[-13, 2], [13, 4], [-13, -30], [13, -32]]);
  // the square of the coin: a fountain-less crossing with low walls
  s.block(5, 1.1, 0.6, MAT.STONE, -8, -47); s.block(5, 1.1, 0.6, MAT.STONE, 8, -51); s.block(2, 1.6, 2, MAT.WOOD, 9, -40, { color: 0xb59a78 });
  s.lamps([[-13, -44], [13, -56]]);
  // the alley
  for (const x of [-9.8, 9.8]) { s.block(12.4, 6.5, 15, MAT.STONE, x, -76, { color: x < 0 ? 0xc0aea0 : 0xa99f98 }); s.block(12.8, 0.35, 15.4, MAT.TILE, x, -76, { y: 6.5 }); }
  kit.box(0.5, 0.3, 7.4, '#4a3726', 0, -72, Math.PI / 2, 5); kit.box(0.5, 0.3, 7.4, '#4a3726', 0, -80, Math.PI / 2, 5.4);
  for (const x of [-3.2, 3.2]) s.plate(x, 3.4, -76, x < 0 ? Math.PI / 2 : -Math.PI / 2);
  // the yard of the shield
  for (const [x, z] of [[-12, -98], [12, -101], [-12.4, -112], [12.4, -114]]) stack(s, x, z);
  s.lamps([[-9, -95], [9, -95], [-9, -116], [9, -116]]);
  kit.brazier(-6, -119); kit.brazier(6, -119);
  // the firing line
  for (const [x, z, w] of [[-7, -131, 5], [7, -133, 5], [0, -150, 7], [-9, -147, 4], [10, -146, 4]]) s.block(w, 1.2, 0.7, MAT.STONE, x, z);
  kit.cart(-11, -139, 0.5); kit.cart(11.5, -154, 1.2);
  s.lamps([[-13, -128], [13, -140], [-13, -158]]); s.ingot(0, -137); s.ingot(-4, -158);
  return { weather: { day: true, weather: 'ceniza', fog: 'poca', mist: false }, spots: [spot(0, -8, 12), spot(0, -50, 14), spot(0, -76, 13), spot(0, -106, 13), spot(0, -144, 19), spot(0, -146, 22)],
    goals: { roof: s.goal(8.5, -18.5, 2, 8.4) } };
}
function stack(s, x, z) { seq(3, (i) => seq(3 - i, (k) => s.metal(new THREE.BoxGeometry(0.55, 0.28, 1.5), x + (k - (2 - i) / 2) * 0.62, 0.14 + i * 0.29, z, { solid: true }))); s.anchor(x, 0.9, z, 'lingotes'); }

/** Iron: the quarry of the lead masters. Gantries over a trench, cranes and terraces of rock. */
function quarry(s, banners) {
  const { kit } = s, W = 24;
  s.pave(-W, 92, W, -152, MAT.ROCK, 0xc9bcae);
  // stepped walls of cut stone on both sides and behind
  for (const side of [-1, 1]) {
    for (let z = 90, i = 0; z > -150; z -= 12, i++) {
      const h = 7 + (i * 5 % 4), in1 = W - 1 + (i * 3 % 3);
      s.block(7, h, 12.2, MAT.ROCK, side * (in1 + 3), z - 6, { color: i % 2 ? 0xb9aa9c : 0xa5988c });
      s.block(9, h + 7 + (i % 3) * 2, 12.2, MAT.ROCK, side * (in1 + 10), z - 6, { color: 0x94887e });
    }
  }
  for (const z of [95, -155]) { s.block(70, 13, 8, MAT.ROCK, 0, z, { color: 0xa5988c }); s.block(80, 22, 8, MAT.ROCK, 0, z + Math.sign(z) * 7, { color: 0x8c8178 }); }
  // the first crossing: three gantries over the trench, and the ledge
  s.gantry([[0, 64], [0, 49], [0, 34]]);
  s.block(18, 2.6, 8, MAT.WOOD, 0, 82, { color: 0xa98a66 });
  s.stairs(3, 2.6, 7.4, 86 + 0.0, [0, -1]);
  s.pave(-11, 77, 11, 22, MAT.DIRT, 0x6f5f55);
  s.block(20, 5, 12, MAT.ROCK, 0, 16, { color: 0xc3b3a3 });
  s.ring(-13, 5, 72); s.ring(13, 6, 60, -1);
  s.crate(-5, 79, 0.5, 15, 2.6); s.crate(-12, 66, 0.8, 60); s.crate(13, 70, 1.1, 200);
  // the second: tall cranes, one after another
  for (const [x, z, dir] of [[-5, -6, 1], [6, -26, -1]]) crane(s, x, z, dir);
  s.block(12, 4, 6, MAT.ROCK, 0, -44, { color: 0xc3b3a3 });
  // the pits where they fight: cut blocks as cover, carts of ore
  for (const [x, z, w, h] of [[-12, -60, 4, 2.2], [12, -64, 4, 1.4], [-13, -84, 3, 1.3], [13, -88, 4, 2.4], [-14, -112, 4, 2], [14, -116, 3, 1.3], [-9, -138, 5, 1.2], [10, -136, 4, 2.2]]) s.block(w, h, w * 0.8, MAT.ROCK, x, z, { ry: x * 0.07, color: 0xc9bbad });
  kit.cart(-16, -72, 0.4); kit.cart(15, -100, 2); kit.cart(-15, -128, 1);
  s.crate(5, -122, 0.5, 15); s.crate(-5, -124, 0.5, 15); s.crate(4, -112, 0.6, 25);
  s.lamps([[-9, 88], [9, 24], [-12, 2], [12, -46], [-10, -56], [10, -80], [-10, -104], [10, -130]]);
  if (banners) ['iron_pull', 'iron_swing', 'iron_claw', 'iron_snatch', 'iron_well'].forEach((id, i) => s.banner(...[[-5, 76], [-4, 1], [-3.4, -61], [-3.4, -85], [-3.4, -108]][i], id));
  return { weather: { day: true, weather: 'despejado', fog: 'ninguna', mist: false },
    spots: [{ at: [0, 60], from: [0, 84], y: 2.6 }, { at: [0, -14], from: [0, 8] }, spot(0, -66, 10), spot(0, -90, 10), spot(0, -118, 15), spot(0, -134, 16)],
    goals: { ledge: s.goal(0, 16, 4, 5), shelf: s.goal(0, -44, 2.4, 4) } };
}
function crane(s, x, z, dir) {
  const top = 15;
  for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) s.kit.box(0.35, top, 0.35, '#5a4430', x - dir * 7 + dx, z + dz);
  s.kit.box(13, 0.5, 0.5, '#5a4430', x - dir * 1.5, z, 0, top); s.kit.box(2.6, 0.3, 2.6, '#4a3726', x - dir * 7, z, 0, top - 0.3);
  s.metal(new THREE.CylinderGeometry(0.03, 0.03, 2, 5), x + dir * 3, top - 1, z);
  s.metal(new THREE.TorusGeometry(0.4, 0.09, 8, 18), x + dir * 3, top - 2.3, z);
  s.anchor(x + dir * 3, top - 2.3, z, 'gancho de grúa');
}

/** Pewter: the yard of the garrison, behind its palisade: posts, a lane, tents and the pit of the koloss. */
function barracks(s) {
  const { kit } = s;
  s.pave(-36, 22, 36, -112, MAT.DIRT, 0xd9c8b4);
  s.palisade(72, 0, 22); s.palisade(72, 0, -112); s.palisade(134, -36, -45, true); s.palisade(134, 36, -45, true);
  for (const [x, z] of [[-34, 20], [34, 20], [-34, -110], [34, -110]]) tower(s, x, z);
  s.pave(-5, 20, 5, -108, MAT.COBBLE, 0xcfc3b8);
  // the barracks and the tents
  s.house(-25, 10, Math.PI / 2, 301, { width: 12, floors: 2, style: 'entramado' }); s.house(26, 10, -Math.PI / 2, 302, { width: 12, floors: 2, style: 'entramado' });
  s.house(-24, -101, 0, 303, { width: 14, floors: 2, style: 'piedra' });
  for (const [x, z, ry] of [[-28, -14, 0.2], [-29, -24, -0.1], [-28, -34, 0.15], [29, -14, 0], [28, -24, 0.2]]) tent(s, x, z, ry);
  // the practice posts, the lane of the charge between two fences and the weapon racks
  for (const x of [-9, 9]) { kit.cyl(0.16, 0.14, 2, '#5a4430', x, -6, 0, 8); kit.box(1.4, 0.16, 0.16, '#5a4430', x, -6, 0, 1.45); kit.cyl(0.24, 0.24, 0.35, '#8a7458', x, -6, 1.9, 8); }
  for (const x of [-4.6, 4.6]) for (let z = -26; z > -52; z -= 3.2) { kit.box(0.2, 1.2, 0.2, '#5a4430', x, z); kit.box(0.12, 0.14, 3.2, '#6b5238', x, z - 1.6, 0, 0.9); kit.box(0.12, 0.14, 3.2, '#6b5238', x, z - 1.6, 0, 0.45); }
  for (const [x, z] of [[-12, 2], [12, 2], [14, -60], [-14, -62]]) rack(s, x, z);
  // the pit of the koloss: a ring of stakes open to the south
  const C = [20, -82];
  seq(22, (i) => { const a = Math.PI * (0.62 + i / 21 * 1.76) - Math.PI / 2 - 0.0; const x = C[0] + Math.cos(a + Math.PI) * 13, z = C[1] - Math.sin(a + Math.PI) * 13; if (z < C[1] + 8) { kit.cyl(0.35, 0.12, 3.6, '#4b3826', x, z, 0, 7); s.block(0.6, 1, 0.6, MAT.ROCK, x, z); } });
  s.pave(C[0] - 11, C[1] + 11, C[0] + 11, C[1] - 11, MAT.DIRT, 0x9b7f6c);
  for (const [x, z] of [[-6, -58], [6, -58], [10, -72], [-18, -74], [-4, -92], [30, -70]]) kit.brazier(x, z);
  s.block(3, 1.3, 1, MAT.WOOD, -20, -86, { color: 0xb59a78 }); s.block(1.4, 1.4, 1.4, MAT.WOOD, -10, -78, { ry: 0.4, color: 0xa98a66 }); kit.cart(-26, -78, 0.6);
  s.lamps([[-7, 8], [7, 8], [-7, -22], [7, -56], [-12, -96]]);
  return { weather: { day: true, weather: 'despejado', fog: 'ninguna', mist: false },
    spots: [spot(0, -8, 11), spot(0, -40, 15), spot(-18, -54, 10), spot(20, -80, 13), spot(0, -80, 11), spot(-14, -84, 14)], goals: {} };
}
function tower(s, x, z) {
  for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) s.kit.box(0.3, 7, 0.3, '#4b3826', x + a, z + b);
  s.kit.box(4, 0.25, 4, '#5a4430', x, z, 0, 5); s.kit.box(4, 0.9, 0.15, '#5a4430', x, z - 1.95, 0, 5.2); s.kit.box(4, 0.9, 0.15, '#5a4430', x, z + 1.95, 0, 5.2);
  s.kit.cone(3.4, 2, '#3a2c20', x, z, 7, 4);
}
function tent(s, x, z, ry) {
  const g = new THREE.CylinderGeometry(2.3, 2.3, 5, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI);
  s.kit.put(s.kit.solid, g, '#8d7c64', x, 1.15, z, ry);
}
function rack(s, x, z) {
  s.kit.box(2.4, 0.12, 0.12, '#5a4430', x, z, 0, 1.2); for (const d of [-1.1, 1.1]) s.kit.box(0.12, 1.3, 0.4, '#5a4430', x + d, z);
  seq(5, (i) => { const gx = x - 0.8 + i * 0.4; s.metal(new THREE.CylinderGeometry(0.022, 0.022, 2, 5), gx, 1, z + 0.12, { rx: -0.15 }); s.metal(new THREE.ConeGeometry(0.05, 0.24, 5), gx, 2.08, z - 0.04, { rx: -0.15 }); });
}

/** Tin: skaa alleys in the mists, at night: walls to see through, rounds to learn, rooms with people inside. */
function alleys(s) {
  const { kit } = s;
  s.pave(-15, 22, 15, -176, MAT.COBBLE, 0xb9b4b8);
  street(s, 15, 18, -172, 501, { floors: 2 });
  s.spires(-60, -240, 1);
  const wall = (w, d, x, z, h = 3.4) => { s.block(w, h, d, MAT.STONE, x, z, { color: 0xb5aba2 }); s.block(w + 0.2, 0.2, d + 0.2, MAT.TILE, x, z, { y: h }); };
  wall(17, 0.6, 0, -12); s.block(2, 1.2, 1, MAT.WOOD, 9.6, -8, { color: 0xa98a66 }); kit.cart(-11, -5, 0.3);   // the wall with someone behind
  // the open yard of the dodge
  for (const [x, z] of [[-9, -36], [9, -36], [-9, -50], [9, -50]]) s.block(0.9, 3.6, 0.9, MAT.STONE, x, z);
  // the alley of the mark: from the dark towards a lit corner
  wall(0.6, 14, -7, -70); wall(0.6, 14, 7, -70); wall(5, 0.6, 9.6, -77);
  // the courtyard of the rounds, with its cover, and the ring at the far side
  wall(8, 0.6, -10.4, -90); wall(8, 0.6, 10.4, -90);
  for (const [x, z, w, d] of [[-5, -97, 2.4, 1.2], [5, -100, 1.4, 2.6], [-8, -105, 1.4, 2.4], [1, -107, 3, 1.1], [8, -111, 2.6, 1.2], [-3, -115, 1.2, 2.4]]) s.block(w, 1.5, d, MAT.WOOD, x, z, { color: 0xa98a66, ry: x * 0.03 });
  wall(9, 0.6, -10, -122); wall(9, 0.6, 10, -122);
  // the warren: rooms with their doors to the middle
  for (const x of [-9, 9]) { for (const z of [-133, -141, -149, -157]) wall(10.5, 0.5, x, z, 3); for (const z of [-137, -145, -153]) { wall(0.5, 2.4, x < 0 ? -3.8 : 3.8, z - 2.6, 3); wall(0.5, 2.4, x < 0 ? -3.8 : 3.8, z + 2.6, 3); } }
  s.lamps([[-6, 6], [10, -27], [-10, -58], [5.6, -82], [-12, -118], [12, -126], [0, -164]]);
  kit.brazier(11, -62); kit.brazier(-12, -110);
  return { weather: { day: false, weather: 'despejado', fog: 'poca', mist: true },
    spots: [spot(0, -16, 18), spot(0, -43, 10), spot(0, -74, 14), { at: [0, -105], from: [-9.5, -84.5], yaw: -1.05, banner: [-4.5, -88] }, { at: [0, -145], from: [0, -127.5] }, { at: [0, -108], from: [-9.5, -84.5], yaw: -1.05 }],
    goals: { far: s.goal(0, -119.5, 1.8) } };
}

/** Zinc: the square where the skaa rise: stalls, carts across the streets, braziers and the gallows. */
function square(s) {
  const { kit } = s;
  s.pave(-34, 24, 34, -122, MAT.COBBLE, 0xd8c8b8);
  street(s, 34, 22, -118, 701, { style: 'mixta' });
  s.spires(0, -230, 1.3);
  const tones = ['#8a3b2c', '#8a6d3b', '#5d6a55', '#7a4a3a'];
  [[-24, -2, 1.2], [-25, -12, 1.5], [24, -4, -1.3], [25, -16, -1.6], [-27, -44, 1.5], [27, -50, -1.5], [-26, -88, 1.4], [26, -84, -1.4], [-12, 10, 0.2], [13, 11, -0.2]].forEach(([x, z, ry], i) => kit.stall(x, z, ry, tones[i % 4]));
  // the gallows in the middle of the way, and the barricade
  s.block(9, 1.5, 5, MAT.WOOD, 20, -30, { color: 0xa98a66 }); s.stairs(2, 1.5, 20, -24.9, [0, -1], MAT.WOOD);
  for (const x of [17, 23]) kit.box(0.3, 5, 0.3, '#4b3826', x, -30.5, 0, 1.4); kit.box(6.4, 0.3, 0.3, '#4b3826', 20, -30.5, 0, 6.2);
  for (const [x, z, ry] of [[-17, -60, 0.3], [-12, -62, -0.2], [16, -66, 0.2], [21, -62, -0.3]]) { kit.cart(x, z, ry); s.block(2.2, 1, 0.6, MAT.WOOD, x + 1.6, z - 1.4, { ry: ry + 0.5, color: 0x9a7a58 }); }
  for (const [x, z] of [[-8, -1], [8, -1], [-10, -24], [10, -24], [-10, -52], [9, -54], [-8, -80], [9, -82], [-12, -104], [12, -104]]) kit.brazier(x, z);
  for (const [x, z] of [[-16, -36], [15, -46], [-18, -96], [17, -98]]) s.block(1.6, 1.3, 1.6, MAT.WOOD, x, z, { ry: x, color: 0xb59a78 });
  s.lamps([[-14, 4], [14, 4], [-16, -28], [12, -38], [-15, -72], [15, -76], [-16, -110], [16, -110]]);
  return { weather: { day: true, weather: 'ceniza', fog: 'ninguna', mist: false },
    spots: [spot(0, -6, 18), spot(0, -27, 11), spot(0, -48, 13), { at: [0, -80], from: [0, -57] }, spot(0, -101, 12), spot(0, -98, 18)], goals: {} };
}

/** Brass: the ballroom of House Venture: tiles of mist, pillars, stained glass; here nobody has to bleed. */
function ballroom(s) {
  const z0 = 22, z1 = -112, half = 15, top = 15, k = createLocal({ x: 0, z: 0, y0: 0 }), stone = '#6b655f';
  s.pave(-half, z0, half, z1, MAT.STONE, 0x7d7671);
  k.span(-half - 0.6, 0, z1, -half, top, z0, stone); k.span(half, 0, z1, half + 0.6, top, z0, stone);
  k.span(-half, 0, z0, half, top, z0 + 0.6, stone); k.span(-half, 0, z1 - 0.6, half, top, z1, stone);
  // (no ceiling: the sky of ash comes in between the beams, and the light of the stained glass reads)
  const info = furnishHall({ box: (x0, zz0, x1, zz1, y0, y1, col, glow) => k.span(Math.min(x0, x1), y0, Math.min(zz0, zz1), Math.max(x0, x1), y1, Math.max(zz0, zz1), col, glow ? 'glow' : 'solid'),
    ramp: (uBot, yBot, uTop, yTop, vA, vB, col) => k.ramp(Math.min(vA, vB), Math.max(vA, vB), uTop, yTop, uBot, yBot, col), u0: z1, u1: z0, v0: -half, v1: half, f: 0, h: top, color: '#7a2d2d', swap: true });
  // chandeliers down the middle and a carpet from dance to dance
  for (let z = 10; z > -100; z -= 16) { k.cyl(0, z, 1.5, 1.5, 8.4, 8.6, '#8a6f3e', 16); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.span(Math.cos(a) * 1.4 - 0.07, 8.6, z + Math.sin(a) * 1.4 - 0.07, Math.cos(a) * 1.4 + 0.07, 8.95, z + Math.sin(a) * 1.4 + 0.07, '#ffd88a', 'glow'); } k.span(-0.04, 8.6, z - 0.04, 0.04, top - 0.6, z + 0.04, '#3a3029'); }
  const solid = k.build(s.scene);
  return { extra: solid, info, weather: { day: true, weather: 'despejado', fog: 'ninguna', mist: false },
    spots: [spot(0, 0, 12), spot(0, -22, 11), spot(0, -44, 13), spot(0, -64, 11), spot(0, -88, 14), spot(0, -82, 18)], goals: {} };
}

/** Copper: the hideout: cellars and lofts of the skaa thieves, at night, with the search going on outside. */
function hideout(s) {
  const { kit } = s;
  s.pave(-17, 22, 17, -168, MAT.COBBLE, 0xb5a79b);
  street(s, 17, 18, -164, 901, { style: 'entramado' });
  const wall = (w, d, x, z, h = 3) => s.block(w, h, d, MAT.WOOD, x, z, { color: 0x9a7f62 });
  wall(8, 0.4, -12, -22); wall(8, 0.4, 12, -22); kit.cart(-12, -8, 0.5); s.block(2, 1.4, 2, MAT.WOOD, 11, -12, { color: 0xb59a78 });
  for (const [x, z] of [[-8, -38], [8, -42], [-11, -49]]) s.block(1.5, 1.5, 1.5, MAT.WOOD, x, z, { ry: x * 0.2, color: 0xa98a66 });
  wall(10, 0.4, -12, -58); wall(10, 0.4, 12, -58);
  // the street of the seekers: low cover only, long and open, and the door at the end
  for (const [x, z] of [[-9, -70], [9, -76], [-9, -84]]) s.block(2.4, 0.9, 1, MAT.STONE, x, z);
  for (const x of [-11.4, 11.4]) { s.block(11, 5, 0.6, MAT.STONE, x, -97, { color: 0xb5a79b }); }
  s.block(13, 0.6, 0.8, MAT.WOOD, 0, -97, { y: 4.4, color: 0x8a6f55 });
  // the back room and the last street
  kit.brazier(-7, -104); kit.brazier(7, -104);
  wall(11, 0.4, -12, -126); wall(11, 0.4, 12, -126);
  for (const [x, z] of [[-9, -138], [9, -140], [-4, -150], [6, -152]]) s.block(1.5, 1.4, 1.5, MAT.WOOD, x, z, { ry: x * 0.3, color: 0xa98a66 });
  s.lamps([[-13, 4], [13, -18], [-13, -34], [13, -54], [-14, -66], [14, -92], [-13, -118], [13, -144], [-13, -158]]);
  return { weather: { day: false, weather: 'despejado', fog: 'poca', mist: false },
    spots: [spot(0, -10, 14), spot(0, -44, 13), { at: [0, -80], from: [-10.5, -53], yaw: -0.95, banner: [-5.6, -57] }, spot(0, -114, 11), spot(0, -142, 12), spot(0, -144, 18)],
    goals: { door: s.goal(0, -95, 1.8) } };
}

/** Bronze: the court of the Canton of Inquisition: closed cells to read from outside and the far tower that shoots. */
function canton(s) {
  const { kit } = s;
  s.pave(-26, 24, 26, -166, MAT.STONE, 0xa8a4a2);
  for (const x of [-27, 27]) s.rampart(190, 8, x, -71, true);
  s.rampart(54, 8, 0, 24); s.rampart(54, 8, 0, -166);
  for (const [x, z] of [[-27, 24], [27, 24], [-27, -166], [27, -166]]) { s.block(6, 13, 6, MAT.STONE, x, z, { color: 0x9a928c }); s.block(6.6, 0.6, 6.6, MAT.TILE, x, z, { y: 13 }); }
  s.spires(30, -240, 1.2);
  // the cells: six rooms with the door looking away from her
  for (const [x, z] of [[-12, -10], [0, -12], [12, -10], [-13, -21], [0, -24], [13, -21]]) {
    s.block(7, 3.4, 0.4, MAT.STONE, x, z + 3.2, { color: 0xbcb2ab }); s.block(0.4, 3.4, 6.4, MAT.STONE, x - 3.3, z, { color: 0xbcb2ab }); s.block(0.4, 3.4, 6.4, MAT.STONE, x + 3.3, z, { color: 0xbcb2ab });
  }
  // the cloister of the probe
  for (const x of [-14, -8, 8, 14]) for (const z of [-42, -56]) { kit.cyl(0.6, 0.5, 5, '#6b655f', x, z, 0, 10); s.block(1.6, 0.5, 1.6, MAT.STONE, x, z, { y: 5 }); }
  for (const z of [-42, -56]) { s.block(8, 0.6, 1, MAT.STONE, -11, z, { y: 5.5 }); s.block(8, 0.6, 1, MAT.STONE, 11, z, { y: 5.5 }); }
  // the long field of fire
  for (const [x, z, w] of [[-5, -72, 3.4], [5, -80, 3.4], [-6, -89, 3.4], [4, -97, 3]]) s.block(w, 1.9, 0.8, MAT.STONE, x, z);
  // the statue of the Lord Ruler and the last yard
  s.block(4, 2, 4, MAT.STONE, 14, -128, { color: 0x8c8580 }); s.block(1.5, 5, 1.2, MAT.ROCK, 14, -128, { y: 2, color: 0x6a625e }); kit.cone(0.9, 1.6, '#3a3532', 14, -128, 7, 8);
  for (const [x, z] of [[-8, -122], [9, -120], [-10, -146], [10, -148]]) kit.brazier(x, z);
  s.lamps([[-18, 8], [18, 8], [-20, -34], [20, -34], [-18, -64], [18, -64], [-18, -112], [18, -114], [-18, -150], [18, -152]]);
  return { weather: { day: false, weather: 'ceniza', fog: 'ninguna', mist: false },
    spots: [spot(0, -16, 25), spot(0, -50, 13), { at: [0, -104], from: [0, -66] }, spot(0, -126, 10), spot(0, -148, 11), spot(0, -142, 22)], goals: {} };
}

/** The cloth of each power, ahead and to the left of where its station starts (the quarry hangs its own). */
const SKILLS = {
  steel: ['steel_light_push', 'steel_combat_coin', 'steel_shotgun', 'steel_coin_shield', 'steel_magnetic_field'], pewter: ['pewter_dash', 'pewter_charge', 'pewter_riposte', 'pewter_postpone', 'pewter_frenzy'],
  tin: ['tin_senses', 'tin_read', 'tin_mark', 'tin_trail', 'tin_extreme'], zinc: ['zinc_provoke', 'zinc_rally', 'zinc_discord', 'zinc_contagion', 'zinc_burst'],
  brass: ['brass_calm', 'brass_dishearten', 'brass_field', 'brass_yield', 'brass_relief'], copper: ['copper_vanish', 'copper_decoy', 'copper_cloud', 'copper_mirror', 'copper_step'],
  bronze: ['bronze_pulse', 'bronze_probe', 'bronze_warning', 'bronze_reserves', 'bronze_heartbeat'] };
const PLACES = { steel: foundry, iron: quarry, pewter: barracks, tin: alleys, zinc: square, brass: ballroom, copper: hideout, bronze: canton };
export const SCENES = Object.fromEntries(Object.entries(PLACES).map(([metal, f]) => [metal, (s, banners = true) => {   // (a build is a mission: its place has no signs of the metal)
  const place = f(s, banners);
  if (banners) SKILLS[metal]?.forEach((id, i) => { const { from: [x, z], banner: [bx, bz] = [x - 3.4, z - 5.5] } = place.spots[i]; s.banner(bx, bz, id); });
  return place;
}]));
