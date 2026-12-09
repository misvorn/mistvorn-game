// Kredik Shaw (W25a por fuera, W25b por dentro), de scripts/world/kredik_citadel.gd y docs/kredik_shaw.md: el palacio del
// Lord Legislador sobre su colina de roca, en el centro-este de Luthadel junto al río (L62, docs/mundo/interiores.md).
// Coordenadas locales (x este, z sur; la Gran Entrada mira al sur) con el origen en la colina; el suelo de la meseta (P)
// queda 8 m sobre la ciudad.
//   Por fuera: la meseta, un cordón de picos de roca alrededor (de 12 a 50 m, sin paso salvo el desfiladero de la rampa de la
//   Gran Entrada; se aparta del agua), sin murallas (como en el libro): las dos torres redondas de la Gran Entrada y las cuatro
//   de 8 m de radio y 60 de alto quedan sueltas; el torreón con dos agujas en la fachada, la gran aguja del Lord Legislador y
//   el bosque de agujas ("la Colina de las Mil Agujas"): torres de piedra de grosores distintos y varas finas de hierro, que
//   son anclas para el acero y el hierro.
//   Por dentro (se recorre): el Salón del Trono de dos alturas (13 m) con pilares, la tarima del trono al norte, y una escalera
//   a la galería del primer piso sobre la pared oeste.
//   const k = createKredik({ scene, heightAt, registry });   k.meshes: las mallas para el controlador · k.spires, k.rods
// shortcut: una sola sala y una galería (el resto por dentro es L64), no los 9 niveles del plano (kredik_plan.gd:
// subniveles, ministerio, cuarteles, celdas, pozo); sin ventanas ni arbotantes ni almacenes del patio, sin el tajo del
// oeste ni los túneles, y el cordón de picos usa un ruido propio (no el de Godot). Portar los niveles de a uno cuando se
// juegue ahí adentro.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HILL, rng } from './city-plan.js';
import { distToWater } from './ground.js';
import { createKredikInterior, WELL, DOME, CELLS, STUDY } from './kredik-interior.js';

export const PLINTH = 8, HALF = [75, 47.6], TOP_SOUTH = 58, RAMP_LEN = 34, RAMP_HALF = 8;
export const KEEP = { x: 23, z0: -23.5, z1: 11.5, wall: 2.5, ceiling: 13.5, height: 26, door: 4 };
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Ruido de valor suave, de 0 a 1. */
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(0, 1, x - ix), fz = smooth(0, 1, z - iz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/** Altura de la roca sobre la ciudad en (x, z) locales: la meseta llana, el cordón de picos y la rampa de la entrada. */
export function rockHeight(x, z) {
  const dx = Math.max(-HALF[0] - 7 - x, x - HALF[0] - 7, 0), dz = Math.max(-HALF[1] - 9 - z, z - TOP_SOUTH, 0);
  const out = Math.hypot(dx, dz);
  let h = PLINTH;
  if (out > 0) {
    const n = noise(x * 0.05, z * 0.05) - 0.5, d = Math.max(out + n * 6 * smooth(0, 6, out) - 7 * (noise(x * 0.04, z * 0.04) - 0.5), 0.01);
    const width = Math.min(Math.max(20 * (1 + 0.5 * (noise(x * 0.014, z * 0.014) - 0.5)) + 3 * n, 14), 24), t = Math.min(d / width, 1);
    const ridge = noise(x * 0.022 + 5, z * 0.022), peak = 12 + 38 * ridge ** 1.7, crest = 0.32 + 0.08 * n;
    const fall = Math.min(Math.max(1 - (t - crest) / (1 - crest), 0), 1), crag = noise(x * 0.16, z * 0.16) * 6;
    h = (PLINTH + (peak + crag) * smooth(0, crest, t)) * fall ** 1.5;
    h = PLINTH + (h - PLINTH) * smooth(0, 3, out);   // (sin salto contra la meseta)
  }
  if (Math.abs(x) < RAMP_HALF + 4 && z > 46) {   // el desfiladero: llano desde el portón y la rampa hasta la ciudad
    const ramp = PLINTH * Math.min(Math.max(1 - (z - TOP_SOUTH) / RAMP_LEN, 0), 1), edge = 1 - smooth(RAMP_HALF, RAMP_HALF + 4, Math.abs(x));
    h = h + (ramp - h) * edge;
  }
  return h;
}

/** Los escalones de la escalera de la galería: { x0, x1, z0, z1, top } (y sobre el piso del salón). */
export function stairSteps() {
  const out = [], rise = 7, step = 0.28, n = Math.round(rise / step), run = 0.5, zStart = KEEP.z1 - KEEP.wall;
  for (let i = 0; i < n; i++) out.push({ x0: -KEEP.x + KEEP.wall, x1: -KEEP.x + KEEP.wall + 3.5, z0: zStart - run * (i + 1), z1: zStart - run * i, top: step * (i + 1) });
  return out;
}
/** La galería del primer piso: sobre la pared oeste, a 7 m, desde donde termina la escalera hasta el fondo del salón. */
export function gallery() {
  const st = stairSteps(), last = st[st.length - 1];
  return { x0: -KEEP.x + KEEP.wall, x1: -KEEP.x + KEEP.wall + 3.5, z0: KEEP.z0 + KEEP.wall, z1: last.z0, y: 7 };
}

/** El bosque de agujas (L62): { x, z, r, h } locales, sobre la meseta y fuera del torreón, la rampa y las torres grandes.
 *  `rods`: las varas de hierro (finas y altas). */
export function spireForest() {
  const r = rng(4141), spires = [], rods = [];
  const free = (x, z, rad) => {
    if (Math.abs(x) > HALF[0] + 4 - rad || z < -HALF[1] - 7 + rad || z > TOP_SOUTH - 4 - rad) return false;   // sobre la meseta
    if (Math.abs(x) < KEEP.x + 6 + rad && z > -42 - rad && z < KEEP.z1 + 6 + rad) return false;   // el torreón y la gran aguja
    if (Math.abs(x) < RAMP_HALF + 6 + rad && z > 0) return false;   // el camino de la Gran Entrada
    // L64: lo de adentro: el estudio y la galería del Pozo, la sala de la cúpula con su pasillo, las celdas y la entrada por el vitral
    const inBox = (x0, z0, x1, z1) => x > x0 - rad - 1.5 && x < x1 + rad + 1.5 && z > z0 - rad - 1.5 && z < z1 + rad + 1.5;
    if (inBox(STUDY.x0 - 3, STUDY.z0 - 3, WELL.room.x1 + 1, STUDY.z1) || inBox(-40, -5, -22, 1) || Math.hypot(x - DOME.c[0], z - DOME.c[1]) < DOME.R + 3 + rad) return false;
    if (inBox(22, -1, CELLS.x1 + 2, CELLS.z1 + 1) || inBox(22, -17, 34, 0)) return false;
    if ([[-52, -36], [52, -36], [-52, 36], [52, 36], [-11, 47.6], [11, 47.6]].some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 11 + rad)) return false;
    return [...spires, ...rods].every((o) => Math.hypot(x - o.x, z - o.z) > o.r + rad + 2.5);
  };
  for (let tries = 0; spires.length < 38 && tries < 4000; tries++) {
    const rad = 1.2 + 4.3 * r() ** 2, x = (r() * 2 - 1) * HALF[0], z = -HALF[1] - 5 + r() * (TOP_SOUTH + HALF[1]);
    if (free(x, z, rad)) spires.push({ x, z, r: rad, h: 30 + 70 * r() + (rad < 2.5 ? 15 : 0) });
  }
  for (let tries = 0; rods.length < 22 && tries < 4000; tries++) {
    const x = (r() * 2 - 1) * HALF[0], z = -HALF[1] - 5 + r() * (TOP_SOUTH + HALF[1]);
    if (free(x, z, 0.4)) rods.push({ x, z, r: 0.3, h: 25 + 45 * r() });
  }
  return { spires, rods };
}

export function createKredik({ scene, heightAt, registry = null }) {
  const [ox, oz] = HILL, y0 = heightAt(ox, oz), P = y0 + PLINTH, r = rng(2525), parts = [], c = new THREE.Color();
  const tone = (l = 0.3) => c.setHSL(0.08, 0.05, l + r() * 0.06).getStyle();
  const add = (g, color, x, y, z, ry = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.rotateY(ry).translate(ox + x, y, oz + z);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  };
  /** Caja entre esquinas (x0, y0, z0)–(x1, y1, z1): x, z locales, y sobre la meseta (P). */
  const span = (x0, y0, z0, x1, y1, z1, color = tone()) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), color, (x0 + x1) / 2, P + (y0 + y1) / 2, (z0 + z1) / 2);
  const tower = (x, z, rad, h, roof, color = tone(0.28)) => {
    add(new THREE.CylinderGeometry(rad, rad * 1.08, h + 2, 14), color, x, P + h / 2 - 1, z);
    add(new THREE.CylinderGeometry(rad * 1.2, rad * 1.2, 1.4, 14), color, x, P + h + 0.7, z);   // la corona de almenas
    for (let k = 0; k < 12; k++) {
      const a = Math.PI * 2 * k / 12;
      add(new THREE.BoxGeometry(1.1, 1.3, 1.1), color, x + Math.cos(a) * rad * 1.15, P + h + 2, z + Math.sin(a) * rad * 1.15);
    }
    if (roof) add(new THREE.ConeGeometry(rad * 1.25, roof, 14), '#2f3238', x, P + h + 1.4 + roof / 2, z);
  };

  // la meseta
  // (L64: con el pasillo del Pozo y su cámara tallados adentro: una losa de base y, arriba, la roca en cuatro tramos alrededor del hueco)
  {
    const W2 = HALF[0] + 7, zN = -HALF[1] - 9, zS = TOP_SOUTH, R1 = WELL.ramp, R2 = WELL.room, col = tone(0.22);
    const block = (xa, xb, za, zb) => add(new THREE.BoxGeometry(xb - xa, PLINTH, zb - za), col, (xa + xb) / 2, P - PLINTH / 2, (za + zb) / 2);
    add(new THREE.BoxGeometry(2 * W2, 2, zS - zN), col, 0, P - PLINTH - 1, (zN + zS) / 2);   // la losa de base (la cámara pisa su cara de arriba)
    block(-W2, R1.x0, zN, zS);
    block(R1.x0, R2.x0, zN, R1.z0); block(R1.x0, R2.x0, R1.z1, zS);
    block(R2.x0, R2.x1, zN, R2.z0); block(R2.x0, R2.x1, R2.z1, zS);
    block(R2.x1, W2, zN, zS);
  }
  // sin murallas (L62, como en el libro): las torres de la Gran Entrada y las cuatro grandes quedan sueltas
  for (const s of [-1, 1]) tower(s * 11, HALF[1], 6, 18, 12);   // la Gran Entrada, dos torres redondas con techo cónico
  for (const [x, z] of [[-52, -36], [52, -36], [-52, 36], [52, 36]]) tower(x, z, 8, 60, 16);
  // el bosque de agujas: torres de piedra con techo de pizarra en punta y varas de hierro, anclas para el acero y el hierro
  const forest = spireForest(), iron = '#2e2b28';
  for (const sp of forest.spires) {
    add(new THREE.CylinderGeometry(sp.r * 0.8, sp.r, sp.h, sp.r > 3 ? 12 : 8), tone(0.27), sp.x, P + sp.h / 2 - 1, sp.z);
    add(new THREE.ConeGeometry(sp.r * 0.95, sp.r * 7, sp.r > 3 ? 12 : 8), '#2f3238', sp.x, P + sp.h - 1 + sp.r * 3.5, sp.z);
  }
  for (const rd of forest.rods) {
    add(new THREE.CylinderGeometry(rd.r * 0.6, rd.r, rd.h, 6), iron, rd.x, P + rd.h / 2, rd.z);
    for (const f of [0.35, 0.7, 1]) registry?.addFixed(new THREE.Vector3(ox + rd.x, P + rd.h * f - 0.3, oz + rd.z), 'vara de hierro', 'iron');
  }

  // el torreón (por dentro, el Salón del Trono): paredes de 2,5 m, la puerta al sur, techo a 13,5 m y azotea con almenas
  const K = KEEP, w = K.wall;
  span(-K.x, -1, K.z0, -12, K.height, K.z0 + w); span(-9, -1, K.z0, K.x, K.height, K.z0 + w); span(-12, 5.5, K.z0, -9, K.height, K.z0 + w);   // pared norte, con la puerta al estudio
  span(-K.x, -1, K.z0, -K.x + w, K.height, -4); span(-K.x, -1, 0, -K.x + w, K.height, K.z1); span(-K.x, 5.5, -4, -K.x + w, K.height, 0);   // pared oeste, con la puerta a la sala de la cúpula
  // pared este: el vitral enorme (z -14 a -2, de 3,5 a 11,5 m) y la puerta a las celdas (z 4,5 a 8,5)
  span(K.x - w, -1, K.z0, K.x, K.height, -14); span(K.x - w, -1, -14, K.x, 3.5, -2); span(K.x - w, 11.5, -14, K.x, K.height, -2);
  span(K.x - w, -1, -2, K.x, K.height, 4.5); span(K.x - w, 5.5, 4.5, K.x, K.height, 8.5); span(K.x - w, -1, 8.5, K.x, K.height, K.z1);
  span(-K.x, -1, K.z1 - w, -K.door, K.height, K.z1);
  span(K.door, -1, K.z1 - w, K.x, K.height, K.z1);
  span(-K.door, 7, K.z1 - w, K.door, K.height, K.z1);   // el dintel de la puerta (se pasa por debajo: 7 m)
  span(-K.x + w, K.ceiling, K.z0 + w, K.x - w, K.ceiling + 0.5, K.z1 - w, tone(0.2));   // el techo del salón
  span(-K.x, K.height, K.z0, K.x, K.height + 0.5, K.z1);   // la azotea
  for (let m = -K.x + 1; m < K.x; m += 2.4) for (const z of [K.z0 + 0.5, K.z1 - 0.5]) span(m, K.height + 0.5, z - 0.5, m + 1.2, K.height + 2, z + 0.5, tone(0.34));
  span(-10, K.height, -22, 10, 44, 6, tone(0.26));   // la nave catedralicia
  add(new THREE.ConeGeometry(3.8, 62, 10), '#2f3238', -14, P + 40 + 31, K.z1 + 1);   // las dos agujas de la fachada
  add(new THREE.ConeGeometry(3.8, 62, 10), '#2f3238', 14, P + 40 + 31, K.z1 + 1);
  add(new THREE.CylinderGeometry(3.8, 4.4, 40, 10), tone(0.28), -14, P + 20, K.z1 + 1);
  add(new THREE.CylinderGeometry(3.8, 4.4, 40, 10), tone(0.28), 14, P + 20, K.z1 + 1);
  // la gran aguja del Lord Legislador, sobre el techo de su estudio (L64: antes estaba adentro del salón, tapando el trono)
  add(new THREE.CylinderGeometry(4.5, 5.5, 36, 10), tone(0.26), 0, P + STUDY.h + 0.6 + 18, -30);
  add(new THREE.ConeGeometry(4.6, 80, 10), '#2f3238', 0, P + 44.6 + 40, -30);

  // el interior: pilares, la tarima del trono, la escalera y la galería
  for (const x of [-10, 10]) for (const z of [6, -2, -10, -18]) {
    add(new THREE.CylinderGeometry(0.9, 1.0, K.ceiling, 10), tone(0.32), x, P + K.ceiling / 2, z);
  }
  span(-8, 0, -15.5, 8, 0.3, -14.5, tone(0.4));   // los dos escalones de la tarima
  span(-8, 0, -15.5, 8, 0.6, -15.0, tone(0.4));
  span(-8, 0, K.z0 + w, 8, 0.9, -15.5, tone(0.4));   // la tarima
  span(-1.2, 0.9, K.z0 + w, 1.2, 3.4, K.z0 + w + 1.4, '#5b4a2c');   // el trono
  // la escalera es una rampa por las puntas de los escalones (29°): con escalones de 0,28 m el controlador se trababa según el
  // orden de los triángulos del BVH (se agarraba o no del borde); stairSteps() sigue dando los números
  const st = stairSteps(), s0 = st[0], sN = st[st.length - 1], rz = s0.z1 - sN.z0, ry = sN.top, ra = -Math.atan(-ry / rz);
  add(new THREE.BoxGeometry(s0.x1 - s0.x0, 0.3, Math.hypot(rz, ry)).translate(0, -0.15, 0).rotateX(ra), tone(0.38), (s0.x0 + s0.x1) / 2, P + ry / 2, (s0.z1 + sN.z0) / 2);
  const g = gallery();
  span(g.x0, g.y - 0.4, g.z0, g.x1, g.y, g.z1, tone(0.36));

  // L64: el interior (estudio, pozo, celdas, cúpula, vitral): suma a `parts` y trae sus propias mallas
  const inside = createKredikInterior({ scene, add, span, tone, P, ox, oz, y0, registry, K });
  const solid = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  solid.receiveShadow = solid.castShadow = true;
  scene.add(solid);

  // el cordón de picos y la rampa: una grilla de 3 m (solo donde la roca sobresale de la ciudad)
  const X0 = -175, X1 = 175, Z0 = -125, Z1 = 135, S = 3, nx = Math.round((X1 - X0) / S) + 1, nz = Math.round((Z1 - Z0) / S) + 1;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), rel = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X0 + i * S, z = Z0 + j * S, t = heightAt(ox + x, oz + z), k = j * nx + i;
    // (L62: junto al río la roca baja a la orilla; la meseta y la rampa no cambian)
    const plateau = (Math.abs(x) < HALF[0] + 7 && z > -HALF[1] - 9 && z < TOP_SOUTH) || (Math.abs(x) < RAMP_HALF + 4 && z > 46);
    const raw = rockHeight(x, z), h = plateau ? raw : raw * smooth(6, 26, distToWater(ox + x, oz + z));
    rel[k] = h;
    pos.set([ox + x, h > 0.3 ? y0 + h : t - 0.3, oz + z], k * 3);
    c.setHSL(0.07, 0.05, 0.22 + 0.16 * smooth(0, 40, h) + 0.05 * hash(i, j));
    col.set([c.r, c.g, c.b], k * 3);
  }
  const index = [];
  for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) {
    const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1;
    const x = X0 + i * S + S / 2, z = Z0 + j * S + S / 2;
    if (x > -HALF[0] - 7 && x < HALF[0] + 7 && z > -HALF[1] - 9 && z < TOP_SOUTH) continue;   // (la meseta es la caja)
    if (Math.max(rel[a], rel[b], rel[d], rel[e]) < 0.4) continue;
    index.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false }));
  rock.receiveShadow = true;
  scene.add(rock);
  return { solid, rock, meshes: [solid, rock, ...inside.meshes], origin: [ox, oz], y0, P, spires: forest.spires, rods: forest.rods, inside, attach: (ctl) => inside.attach(ctl), update: (dt, pos) => inside.update(dt, pos) };
}
