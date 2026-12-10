// El plano de Luthadel (W22, rehecho con el de los libros en L61-L62, docs/mundo/luthadel.md): la muralla y sus 8
// puertas, las calles y los barrios con sus nombres. x, z; el norte es -z; el origen en la Plaza de la Fuente. La altura
// del suelo, el río y el lago están en ground.js; dónde va cada lugar, en places.js; acá, lo que hace falta para poner
// calles y casas. Las calles son las del plano de Nazh, calcadas una por una (tools/luthadel-trace.mjs → luthadel-trace.json),
// menos las que caen en la colina, la plaza, el agua, los terrenos de places.js o la explanada de pruebas.
//   const segs = streetSegments();   freeForHouse(x, z, radio);   district(x, z);   pave(x, z) para pintar el suelo
import { CANAL, CANAL_WIDTH, RIVER_WIDTH, WALL, distToRiver, distToWater, insideWall } from './ground.js';
const RIVER_HALF = RIVER_WIDTH / 2;
import TRACE from './luthadel-trace.json' with { type: 'json' };
import { PLAZA, HILL, HILL_HALF, TEST_AREA, LOTS, CANTONS, DOCKS, GARRISON, MARKET, MARKET_RADIUS, SQUARES, WORKSHOP } from './places.js';

export { distToRiver, insideWall, HILL, TEST_AREA, MARKET, MARKET_RADIUS, WORKSHOP };
const xs = WALL.map((p) => p[0]), zs = WALL.map((p) => p[1]);
export const BOUNDS = { x: Math.floor(Math.min(...xs)) - 4, z: Math.floor(Math.min(...zs)) - 4, w: Math.ceil(Math.max(...xs) - Math.min(...xs)) + 8, h: Math.ceil(Math.max(...zs) - Math.min(...zs)) + 8 };

// Las 8 puertas, con nombre de metal: [nombre, x, z] (donde el camino cruza la muralla en el plano de Nazh). Las tres
// primeras son las de la historia (Este, Sur y Oeste).
export const GATE_SPECS = [['Puerta del Cinc', 920, 185], ['Puerta del Cobre', 354, 713], ['Puerta del Hierro', -635, 106],
  ['Puerta del Acero', -326, -271], ['Puerta del Estaño', 459, -244], ['Puerta del Peltre', 929, -169],
  ['Puerta del Latón', 774, 650], ['Puerta del Bronce', -201, 681]];
export const STORY_GATES = 3;
/** Qué puerta de la historia es cada una de las tres primeras. */
export const STORY_NAMES = ['Puerta Este', 'Puerta Sur', 'Puerta Oeste'];

export const PLAZA_HALF = PLAZA.hw, HILL_RING = 6;

export const STREET_HALF = 4;
/** Los puentes sobre el río (medidos en el plano): en el calco el agua los tapa, así que van aparte. Del punto medio
 *  medido se estiran por la línea hasta 3 m de cada orilla del río. */
const BRIDGE_SPECS = [
  [[195, -146], [314, -150]],   // el Puente de la Muralla Vieja
  [[151, 16], [258, 50]],       // la avenida de la Plaza de la Fuente a Kredik Shaw
  [[101, 238], [251, 244]],     // la avenida de Kredik Shaw a la Puerta Vieja
  [[476, 425], [576, 413]],     // Southbridge
];
export const BRIDGES = BRIDGE_SPECS.map(([[ax, az], [bx, bz]]) => {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
  const reach = (s) => { let t = 0; while (t < 200 && distToRiver(mx + ux * s * t, mz + uz * s * t) < RIVER_HALF + 3) t += 1; return [mx + ux * s * t, mz + uz * s * t]; };
  return [reach(-1), reach(1)];
});
/** Un puente sobre el Canal del Lord, a mitad de camino (en el plano lo cruzan varias calles; el calco los corta). */
export const CANAL_BRIDGE = (() => {
  const [[ax, az], , [bx, bz]] = CANAL, mx = (ax + bx) / 2, mz = (az + bz) / 2, l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
  return [[mx - nx * (CANAL_WIDTH / 2 + 4), mz - nz * (CANAL_WIDTH / 2 + 4)], [mx + nx * (CANAL_WIDTH / 2 + 4), mz + nz * (CANAL_WIDTH / 2 + 4)]];
})();
/** Las calles calcadas: { half (medio ancho, m), pts: [[x, z], ...] }. Las de más de 3 m de medio ancho son avenidas. */
export const TRACED = TRACE.streets.map(([half, ...flat]) => ({ half: Math.min(Math.max(half, 1.1), 6), pts: flat.flatMap((v, i) => (i % 2 ? [] : [[v, flat[i + 1]]])) }));
export const AVENUE_HALF = 3;

/** Los barrios del plano: el de cada punto es el del centro más cercano. `kind` elige cómo son sus casas (city-houses.js). */
export const DISTRICTS = [
  { name: 'Ashwarrens', centers: [[-575, -197]], density: 'dense', kind: 'skaa', tint: [0.5, 0.48, 0.46] },
  { name: 'Aspen Row', centers: [[-532, -165], [-500, -283]], density: 'medium', kind: 'worker', tint: [0.6, 0.57, 0.54] },
  { name: 'The Twists', centers: [[-357, -93], [-200, -250]], density: 'dense', kind: 'skaa', tint: [0.55, 0.52, 0.49] },
  { name: 'Distrito de los Hoteles', centers: [[-418, 63], [-550, 133]], density: 'medium', kind: 'merchant', tint: [0.68, 0.64, 0.6] },
  { name: 'Puerta Vieja', centers: [[-187, 263], [-333, 383], [-250, 500]], density: 'dense', kind: 'worker', tint: [0.58, 0.55, 0.52] },
  { name: 'Distrito Comercial', centers: [[-57, 488], [-100, 650], [167, 617]], density: 'medium', kind: 'merchant', tint: [0.66, 0.62, 0.58] },
  { name: 'The Cracks', centers: [[332, 543], [383, 467]], density: 'dense', kind: 'skaa', tint: [0.5, 0.47, 0.45] },
  { name: 'Sootwarrens', centers: [[618, -218], [333, -300]], density: 'dense', kind: 'skaa', tint: [0.48, 0.46, 0.44] },
  { name: 'Blockstreet', centers: [[875, 43], [900, -67]], density: 'medium', kind: 'merchant', tint: [0.64, 0.6, 0.56] },
  { name: 'Distrito Industrial', centers: [[750, 288], [867, 233]], density: 'dense', kind: 'worker', tint: [0.46, 0.44, 0.42] },
  { name: 'Southbridge', centers: [[632, 457], [667, 550]], density: 'medium', kind: 'worker', tint: [0.6, 0.56, 0.52] },
  { name: 'Brassgate', centers: [[793, 598], [883, 500]], density: 'medium', kind: 'merchant', tint: [0.64, 0.6, 0.56] },
  { name: 'Centro', centers: [[0, 0], [100, -67], [-133, 67], [250, 150], [167, 267], [33, 200], [300, -100], [100, -267]], density: 'medium', kind: 'noble', tint: [0.7, 0.67, 0.63] },
];

/** Una semilla pequeña y repetible (mulberry32). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = s + 0x6d2b79f5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const distSeg = (px, pz, ax, az, bx, bz) => {
  const abx = bx - ax, abz = bz - az, t = Math.min(Math.max(((px - ax) * abx + (pz - az) * abz) / Math.max(abx * abx + abz * abz, 1e-6), 0), 1);
  const dx = px - ax - abx * t, dz = pz - az - abz * t;
  return Math.sqrt(dx * dx + dz * dz);   // (F33: sqrt, not hypot: much faster in V8; same houses and ground, bit for bit)
};

export function distToWall(x, z) {
  let best = Infinity;
  for (let i = 0; i < WALL.length; i++) {
    const [ax, az] = WALL[i], [bx, bz] = WALL[(i + 1) % WALL.length];
    best = Math.min(best, distSeg(x, z, ax, az, bx, bz));
  }
  return best;
}
/** CityPlan.inside: dentro de la muralla y a `margin` m o más de ella. */
export const inside = (x, z, margin = 0) => insideWall(x, z) && (margin <= 0 || distToWall(x, z) >= margin);

/** El índice del barrio de (x, z): el del centro más cercano. */
export function districtIndex(x, z) {
  let best = Infinity, out = 0;
  DISTRICTS.forEach((d, i) => { for (const [cx, cz] of d.centers) { const k = (x - cx) ** 2 + (z - cz) ** 2; if (k < best) { best = k; out = i; } } });
  return out;
}
export const district = (x, z) => DISTRICTS[districtIndex(x, z)];

/** La calle que rodea la colina de Kredik Shaw (esquinas redondeadas), como polilínea cerrada. */
export function hillRing() {
  const a = HILL_HALF[0] + HILL_RING, b = HILL_HALF[1] + HILL_RING, out = [];
  for (let i = 0; i <= 40; i++) {
    const t = Math.PI * 2 * i / 40, c = Math.cos(t), s = Math.sin(t);
    out.push([HILL[0] + a * Math.sign(c) * Math.abs(c) ** 0.4, HILL[1] + b * Math.sign(s) * Math.abs(s) ** 0.4]);
  }
  return out;
}

/** ¿Cae (x, z) sobre la colina de Kredik Shaw (o a menos de `margin` de ella)? */
export function nearHill(x, z, margin = 0) {
  const lx = x - HILL[0], lz = z - HILL[1];
  if (Math.abs(lx) < 14 + margin && lz > 0 && lz < HILL_HALF[1] + 14 + margin) return true;   // la rampa
  return Math.abs(lx) < HILL_HALF[0] + margin && Math.abs(lz) < HILL_HALF[1] + margin;
}

/** ¿Cae en el terreno de un torreón, un cantón u otro lugar (places.js)? */
export const inLot = (x, z, margin = 0) => LOTS.some((l) => Math.abs(x - l.x) < l.hw + margin && Math.abs(z - l.z) < l.hd + margin);
const inPlaza = (x, z, margin = 0) => Math.abs(x - PLAZA.x) < PLAZA.hw + margin && Math.abs(z - PLAZA.z) < PLAZA.hd + margin;
const inSquare = (x, z, margin = 0) => Math.hypot(x - MARKET[0], z - MARKET[1]) < MARKET_RADIUS + margin
  || SQUARES.some((q) => Math.hypot(x - q.x, z - q.z) < q.r + margin);

let gatesCache = null;
/** Las puertas: { name, story, x, z, nx, nz (hacia fuera), ax, az (a lo largo de la muralla), seg } (`seg`: el tramo de
 *  WALL donde cae; la puerta va en el punto de la muralla más cercano al del plano). */
export function gates() {
  if (gatesCache) return gatesCache;
  return gatesCache = GATE_SPECS.map(([name, px, pz], gi) => {
    let best = null;
    for (let i = 0; i < WALL.length; i++) {
      const [ax, az] = WALL[i], [bx, bz] = WALL[(i + 1) % WALL.length], abx = bx - ax, abz = bz - az;
      const t = Math.min(Math.max(((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz), 0.15), 0.85);
      const x = ax + abx * t, z = az + abz * t, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { d, x, z, i, len: Math.hypot(abx, abz), abx, abz };
    }
    const alx = best.abx / best.len, alz = best.abz / best.len;
    let nx = alz, nz = -alx;
    if (!inside(best.x - nx * 5, best.z - nz * 5)) { nx = -nx; nz = -nz; }   // que apunte hacia fuera
    return { name, story: STORY_NAMES[gi] ?? null, x: best.x, z: best.z, nx, nz, ax: alx, az: alz, seg: best.i };
  });
}

const inside_ = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
/** ¿Va una calle calcada por (x, z)? No en la colina, la plaza, el agua, un terreno ni la explanada de pruebas. */
const streetOk = (x, z) => inside(x, z) && !nearHill(x, z, 2) && !inPlaza(x, z, 1) && distToWater(x, z) > 0.5
  && !inLot(x, z, 0) && !inside_(TEST_AREA, x, z, 3);

let linesCache = null;
/** Las calles calcadas que quedan, como líneas { half, pts }: cada tramo se mira cada 6 m y la línea se corta donde entra
 *  en un lugar prohibido (streetOk). */
export function tracedLines() {
  if (linesCache) return linesCache;
  linesCache = [];
  for (const { half, pts } of TRACED) {
    let cur = null;
    const close = () => { if (cur && cur.length > 1) linesCache.push({ half, pts: cur }); cur = null; };
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6));
      const at = (k) => [ax + (bx - ax) * k / n, az + (bz - az) * k / n];
      for (let k = 0; k < n; k++) {
        const ok = streetOk(...at(k)) && streetOk(...at(k + 0.5)) && streetOk(...at(k + 1));
        if (!ok) { close(); continue; }
        if (!cur) cur = [at(k)];
        cur.push(at(k + 1));
      }
    }
    close();
  }
  return linesCache;
}
const tracedSegments = () => tracedLines().flatMap(({ half, pts }) => pts.slice(1).map((p, i) => [...pts[i], ...p, half]));

/** Todas las calles como líneas { half, pts } (las calcadas, los puentes y el anillo de la colina): city-houses.js pone
 *  las casas a lo largo de cada una. */
export const streetLines = () => [...tracedLines(), ...[...BRIDGES, CANAL_BRIDGE, hillRing()].map((pts) => ({ half: STREET_HALF, pts }))];

/** Las calles grandes, como líneas: los puentes, las avenidas calcadas y el anillo de la colina (wall.js busca los
 *  cruces con el agua). */
export function mainStreets() {
  return [...BRIDGES, CANAL_BRIDGE, ...tracedSegments().filter((s) => s[4] >= AVENUE_HALF).map((s) => [[s[0], s[1]], [s[2], s[3]]]), hillRing()];
}

const HASH = 8, REACH = 16;   // celdas chicas: las calles calcadas son miles de tramos cortos (pave se pide por texel)
let segCache = null;
/** Todas las calles como segmentos [ax, az, bx, bz, medio ancho] (las calcadas, los puentes y el anillo de la colina), con
 *  una grilla de 8 m para buscar las cercanas. */
export function streetSegments() {
  if (segCache) return segCache.list;
  const list = streetLines().flatMap(({ half, pts }) => pts.slice(1).map((p, i) => [...pts[i], ...p, half])), cells = new Map();
  list.forEach((s, i) => {
    const x0 = Math.floor((Math.min(s[0], s[2]) - REACH) / HASH), x1 = Math.floor((Math.max(s[0], s[2]) + REACH) / HASH);
    const z0 = Math.floor((Math.min(s[1], s[3]) - REACH) / HASH), z1 = Math.floor((Math.max(s[1], s[3]) + REACH) / HASH);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const k = cx + ',' + cz;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(i);
    }
  });
  segCache = { list, cells };
  return list;
}

/** Las calles a menos de 16 m de (x, z) (y algunas más): [segmento, distancia al eje]. */
export function streetsNear(x, z) {
  const list = streetSegments(), ids = segCache.cells.get(Math.floor(x / HASH) + ',' + Math.floor(z / HASH)) ?? [];
  return ids.map((i) => [list[i], distSeg(x, z, list[i][0], list[i][1], list[i][2], list[i][3])]);
}

/** (F33) ¿Alguna calle cercana (las de streetsNear) cumple test(segmento, distancia al eje)? Sin armar la lista: corta
 *  en la primera (city-houses.js lo pide miles de veces al cargar). */
export function someStreetNear(x, z, test) {
  const list = streetSegments(), ids = segCache.cells.get(Math.floor(x / HASH) + ',' + Math.floor(z / HASH));
  if (ids) for (let i = 0; i < ids.length; i++) { const s = list[ids[i]]; if (test(s, distSeg(x, z, s[0], s[1], s[2], s[3]))) return true; }
  return false;
}

/** ¿Hay sitio para una casa de radio `radius` en (x, z)? (CityPlan.free_for_house, con los lugares de places.js.) */
export function freeForHouse(x, z, radius) {
  if (!inside(x, z, 8 + radius) || inPlaza(x, z, radius) || inSquare(x, z, radius) || nearHill(x, z, radius)) return false;
  if (distToWater(x, z) < 4 + radius || inLot(x, z, radius + 2) || inside_(TEST_AREA, x, z, radius)) return false;
  return gates().every((g) => Math.hypot(x - g.x, z - g.z) >= 18 + radius);
}

/** Qué tan empedrado está el suelo en (x, z) dentro de la muralla (0 tierra apisonada, 1 empedrado): calles, plazas, la
 *  colina de Kredik Shaw, los cantones, la guarnición, los muelles, las puertas y la explanada de pruebas. Borde suave de
 *  ~2 m (un texel del suelo). */
let paveLots = null;
export function pave(x, z) {
  const soft = (outside) => Math.min(Math.max(0.5 - outside / 2, 0), 1);
  const rect = (l, m = 0) => soft(Math.max(Math.abs(x - l.x) - l.hw - m, Math.abs(z - l.z) - l.hd - m));
  let v = 0;
  // (F33: streetsNear without its arrays: pave is asked once per ground texel, 2,4 millones al cargar)
  const list = streetSegments(), ids = segCache.cells.get(Math.floor(x / HASH) + ',' + Math.floor(z / HASH));
  if (ids) for (let i = 0; i < ids.length; i++) { const s = list[ids[i]]; v = Math.max(v, soft(distSeg(x, z, s[0], s[1], s[2], s[3]) - s[4])); }
  v = Math.max(v, rect(PLAZA, 2), soft(Math.hypot(x - MARKET[0], z - MARKET[1]) - MARKET_RADIUS - 2));
  for (const q of SQUARES) v = Math.max(v, soft(Math.hypot(x - q.x, z - q.z) - q.r - 2));
  for (const l of (paveLots ??= [...CANTONS, DOCKS, GARRISON])) v = Math.max(v, rect(l));
  if (nearHill(x, z, 12)) v = 1;
  for (const g of gates()) v = Math.max(v, soft(Math.hypot(x - g.x, z - g.z) - 12));
  if (inside_(TEST_AREA, x, z, 2)) v = Math.max(v, soft(Math.max(TEST_AREA.x0 - x, x - TEST_AREA.x1, TEST_AREA.z0 - z, z - TEST_AREA.z1)));
  return v;
}
