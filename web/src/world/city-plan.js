// El plano de Luthadel (W22), portado de scripts/world/city_plan.gd: la muralla y sus 12 puertas, las avenidas y calles,
// los callejones, la meseta de Kredik Shaw, las plazas, las mansiones y los cuarteles, la dársena y los barrios. Mismas
// coordenadas que Godot (x, z; el norte es -z; el origen en la Plaza Central). La altura del suelo y el río están en
// ground.js; acá, lo que hace falta para poner calles y casas.
//   const segs = streetSegments();   freeForHouse(x, z, radio);   district(x, z);   pave(x, z) para pintar el suelo
// shortcut: los callejones usan otra semilla (mulberry32, no el PCG de Godot): la red sale con las mismas reglas y la
// misma densidad pero no en los mismos lugares; avenidas y calles son iguales. Portar el PCG cuando importe.
import { WALL, RIVER_WIDTH, distToRiver, insideWall } from './ground.js';

export { distToRiver, insideWall };
export const BOUNDS = { x: -370, z: -474, w: 724, h: 910 };

// Puertas: [nombre, tramo de WALL, dónde en el tramo]. Las tres primeras son las de la historia.
export const GATE_SPECS = [['Puerta Este', 4, 0.82], ['Puerta Sur', 11, 0.5], ['Puerta Oeste', 16, 0.5],
  ['Puerta del Estaño', 0, 0.5], ['Puerta del Peltre', 1, 0.35], ['Puerta del Cinc', 6, 0.3], ['Puerta del Latón', 6, 0.75],
  ['Puerta del Cobre', 10, 0.5], ['Puerta del Bronce', 12, 0.5], ['Puerta del Hierro', 17, 0.5],
  ['Puerta del Acero', 19, 0.5], ['Puerta del Oro', 21, 0.5]];
export const STORY_GATES = 3;

export const HILL = [-4, -328], HILL_HALF = [152, 104], HILL_SOUTH = 104, HILL_RING = 6;
export const PLAZA_HALF = 40;
export const MARKET = [70, -165], MARKET_RADIUS = 19;
export const ASSEMBLY = [-110, -85], ASSEMBLY_RADIUS = 18;
export const MINISTRY = [166, -208];
export const WORKSHOP = [-60, 189.5];   // el taller de Clubs (Workshop.POS): 14 × 18 m a cada lado
// Mansiones nobles, Venture y cuarteles: [centro, ancho, fondo, ángulo]
const ESTATES = [[[-150, -158], 46, 40, 0], [[-60, -175], 45, 35, 0.3], [[-222, -280], 112, 128, 0],
  [[-267, -150], 120, 90, 0], [[205, -295], 80, 80, 0.1], [[90, 335], 110, 85, 0]];
const PORT_A = [279, -56], PORT_B = [212, -6], PORT_DEPTH = 16;
/** Solo web: la explanada donde están las zonas de prueba (patio, reja, pórtico, casas de muestra, faroles): sin casas
 *  de la ciudad y con el suelo empedrado. */
export const TEST_AREA = { x0: -60, x1: 48, z0: 14, z1: 84 };

export const STREET_HALF = 4, ALLEY_HALF = 2.2, ALLEY_STEP = 34;
const AVENUES = [
  [[-369, -61], [150, -61], [336, -136]],
  [[0, -40], [-3, -228]],
  [[0, 40], [-21, 232], [-30, 428]],
];
const STREETS = [
  [[-195, -61], [-195, -203], [-110, -205], [-75, -258]],
  [[-195, -203], [-222, -203], [-222, -216]],
  [[150, -61], [195, -240]],
  [[-2, -120], [-200, -120]],
  [[40, -10], [200, -22]],
  [[-40, 10], [-180, 40], [-300, 90]],
  [[-180, 40], [-250, 180], [-280, 290]],
  [[-21, 172], [-150, 172], [-280, 150]],
  [[-26, 300], [-150, 330], [-220, 330]],
  [[40, 40], [130, 140], [170, 250], [160, 380]],
  [[170, 250], [330, 200]],
  [[-25, 300], [35, 335]],
];

/** Los barrios: el de cada punto es el del centro más cercano. `kind` elige cómo son sus casas (city-houses.js). */
export const DISTRICTS = [
  { name: 'Distrito Noble', centers: [[-200, -300], [-110, -240]], density: 'sparse', kind: 'noble', tint: [0.82, 0.78, 0.74] },
  { name: 'Laderas de Kredik Shaw', centers: [[-80, -420], [110, -360]], density: 'medium', kind: 'merchant', tint: [0.62, 0.6, 0.58] },
  { name: 'Distrito Mercantil', centers: [[70, -165], [170, -140], [250, -200]], density: 'medium', kind: 'merchant', tint: [0.64, 0.6, 0.56] },
  { name: 'Viviendas de mercaderes', centers: [[-150, -40], [-60, -170], [110, -30]], density: 'medium', kind: 'merchant', tint: [0.7, 0.66, 0.62] },
  { name: 'Plaza Central', centers: [[0, 0]], density: 'medium', kind: 'noble', tint: [0.62, 0.6, 0.58] },
  { name: 'Distrito de Forja', centers: [[-270, 40], [-200, 90]], density: 'dense', kind: 'worker', tint: [0.5, 0.47, 0.45] },
  { name: 'Corrales de carbón', centers: [[-280, 250]], density: 'medium', kind: 'worker', tint: [0.42, 0.4, 0.39] },
  { name: 'Distrito Skaa', centers: [[-100, 190], [-150, 330], [30, 230], [-90, 80], [-40, 380]], density: 'dense', kind: 'skaa', tint: [0.56, 0.53, 0.5] },
  { name: 'Talleres y almacenes', centers: [[190, 200], [220, 330], [90, 120]], density: 'dense', kind: 'worker', tint: [0.6, 0.56, 0.52] },
  { name: 'Dársena', centers: [[270, -90], [310, 100], [300, 220]], density: 'medium', kind: 'worker', tint: [0.6, 0.57, 0.54] },
];

/** Una semilla pequeña y repetible (mulberry32). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = s + 0x6d2b79f5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const distSeg = (px, pz, ax, az, bx, bz) => {
  const abx = bx - ax, abz = bz - az, t = Math.min(Math.max(((px - ax) * abx + (pz - az) * abz) / Math.max(abx * abx + abz * abz, 1e-6), 0), 1);
  return Math.hypot(px - ax - abx * t, pz - az - abz * t);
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

/** La calle que rodea la meseta de Kredik Shaw (esquinas redondeadas), como polilínea cerrada. */
export function hillRing() {
  const a = HILL_HALF[0] + HILL_RING, b = HILL_HALF[1] + HILL_RING, out = [];
  for (let i = 0; i <= 40; i++) {
    const t = Math.PI * 2 * i / 40, c = Math.cos(t), s = Math.sin(t);
    out.push([HILL[0] + a * Math.sign(c) * Math.abs(c) ** 0.4, HILL[1] + b * Math.sign(s) * Math.abs(s) ** 0.4]);
  }
  return out;
}

/** ¿Cae (x, z) sobre la meseta de Kredik Shaw (o a menos de `margin` de ella)? */
export function nearHill(x, z, margin = 0) {
  const lx = x - HILL[0], lz = z - HILL[1];
  if (Math.abs(lx) < 14 + margin && lz > 0 && lz < HILL_SOUTH + margin) return true;   // la rampa
  return Math.abs(lx) < HILL_HALF[0] + margin && Math.abs(lz) < HILL_HALF[1] + margin;
}

export function inEstate(x, z, margin = 0) {
  for (const [[cx, cz], w, d, a] of ESTATES) {
    const c = Math.cos(-a), s = Math.sin(-a), lx = (x - cx) * c - (z - cz) * s, lz = (x - cx) * s + (z - cz) * c;
    if (Math.abs(lx) < w / 2 + margin && Math.abs(lz) < d / 2 + margin) return true;
  }
  return false;
}
export const inPort = (x, z, margin = 0) => distSeg(x, z, ...PORT_A, ...PORT_B) < PORT_DEPTH + margin;

let gatesCache = null;
/** Las puertas: { name, x, z, nx, nz (hacia fuera), ax, az (a lo largo de la muralla) }. */
export function gates() {
  if (gatesCache) return gatesCache;
  return gatesCache = GATE_SPECS.map(([name, i, t]) => {
    const [ax, az] = WALL[i], [bx, bz] = WALL[(i + 1) % WALL.length], len = Math.hypot(bx - ax, bz - az);
    const alx = (bx - ax) / len, alz = (bz - az) / len, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    let nx = alz, nz = -alx;
    if (!inside(x - nx * 5, z - nz * 5)) { nx = -nx; nz = -nz; }   // que apunte hacia fuera
    return { name, x, z, nx, nz, ax: alx, az: alz };
  });
}

function alleyOk(x, z) {
  if (!inside(x, z, 10) || nearHill(x, z, 14)) return false;
  if (Math.abs(x) < PLAZA_HALF + 6 && Math.abs(z) < PLAZA_HALF + 6) return false;
  if (distToRiver(x, z) < RIVER_WIDTH / 2 + 5 || inEstate(x, z, 4) || inPort(x, z, 2)) return false;
  if (inside_(TEST_AREA, x, z, 8)) return false;
  return Math.hypot(x - MARKET[0], z - MARKET[1]) > 48 && Math.hypot(x - ASSEMBLY[0], z - ASSEMBLY[1]) > ASSEMBLY_RADIUS + 16;
}
const inside_ = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;

/** Callejones: red de nudos cada ALLEY_STEP m, movidos al azar, solo donde el barrio es denso (o mediano, 6 de cada 10). */
export function alleys() {
  const r = rng(2024), nx = Math.floor(BOUNDS.w / ALLEY_STEP) + 2, nz = Math.floor(BOUNDS.h / ALLEY_STEP) + 2, nodes = [];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    nodes.push([BOUNDS.x + ix * ALLEY_STEP + (r() * 16 - 8), BOUNDS.z + iz * ALLEY_STEP + (r() * 16 - 8)]);
  }
  const out = [];
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const a = nodes[iz * nx + ix];
    for (const [jx, jz] of [[ix + 1, iz], [ix, iz + 1]]) {
      if (jx >= nx || jz >= nz) continue;
      const b = nodes[jz * nx + jx], keep = r(), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (alleyOk(...a) && alleyOk(...b) && alleyOk(mx, mz)) {
        const density = district(mx, mz).density;
        if (density === 'dense' || (density === 'medium' && keep < 0.6)) out.push([a, b]);
      }
    }
  }
  return out;
}

/** Avenidas, calles, el anillo de la colina y, de cada puerta nueva, una calle hacia adentro. */
export function mainStreets() {
  const spurs = gates().slice(STORY_GATES).map((g) => [[g.x, g.z], [g.x - g.nx * 45, g.z - g.nz * 45]]);
  return [...AVENUES, ...STREETS, hillRing(), ...spurs];
}

const HASH = 40;
let segCache = null;
/** Todas las calles como segmentos [ax, az, bx, bz, medio ancho], con una grilla de 40 m para buscar las cercanas. */
export function streetSegments() {
  if (segCache) return segCache.list;
  const list = [], cells = new Map();
  for (const line of mainStreets()) for (let i = 0; i + 1 < line.length; i++) list.push([...line[i], ...line[i + 1], STREET_HALF]);
  for (const [a, b] of alleys()) list.push([...a, ...b, ALLEY_HALF]);
  list.forEach((s, i) => {
    const x0 = Math.floor((Math.min(s[0], s[2]) - HASH) / HASH), x1 = Math.floor((Math.max(s[0], s[2]) + HASH) / HASH);
    const z0 = Math.floor((Math.min(s[1], s[3]) - HASH) / HASH), z1 = Math.floor((Math.max(s[1], s[3]) + HASH) / HASH);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const k = cx + ',' + cz;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(i);
    }
  });
  segCache = { list, cells };
  return list;
}

/** Las calles a menos de ~40 m de (x, z): [segmento, distancia al eje]. */
export function streetsNear(x, z) {
  const list = streetSegments(), ids = segCache.cells.get(Math.floor(x / HASH) + ',' + Math.floor(z / HASH)) ?? [];
  return ids.map((i) => [list[i], distSeg(x, z, list[i][0], list[i][1], list[i][2], list[i][3])]);
}

/** ¿Hay sitio para una casa de radio `radius` en (x, z)? (CityPlan.free_for_house, más el taller y la explanada de pruebas.) */
export function freeForHouse(x, z, radius) {
  if (!inside(x, z, 8 + radius)) return false;
  if (Math.abs(x) < PLAZA_HALF + radius && Math.abs(z) < PLAZA_HALF + radius) return false;
  if (Math.hypot(x - MARKET[0], z - MARKET[1]) < MARKET_RADIUS + radius || Math.hypot(x - ASSEMBLY[0], z - ASSEMBLY[1]) < ASSEMBLY_RADIUS + radius) return false;
  if (Math.hypot(x - MINISTRY[0], z - MINISTRY[1]) < 12 + radius || nearHill(x, z, radius)) return false;
  if (distToRiver(x, z) < RIVER_WIDTH / 2 + 4 + radius) return false;
  if (inEstate(x, z, radius + 2) || inPort(x, z, radius)) return false;
  if (Math.abs(x - WORKSHOP[0]) < 14 + radius && Math.abs(z - WORKSHOP[1]) < 18 + radius) return false;
  if (inside_(TEST_AREA, x, z, radius)) return false;
  return gates().every((g) => Math.hypot(x - g.x, z - g.z) >= 18 + radius);
}

/** Qué tan empedrado está el suelo en (x, z) dentro de la muralla (0 tierra apisonada, 1 empedrado): calles, plazas, la
 *  colina de Kredik Shaw, la dársena, las puertas y la explanada de pruebas. Borde suave de ~2 m (un texel del suelo). */
export function pave(x, z) {
  const soft = (outside) => Math.min(Math.max(0.5 - outside / 2, 0), 1);
  let v = 0;
  for (const [s, d] of streetsNear(x, z)) v = Math.max(v, soft(d - s[4]));
  v = Math.max(v, soft(Math.max(Math.abs(x), Math.abs(z)) - PLAZA_HALF - 2));
  v = Math.max(v, soft(Math.hypot(x - MARKET[0], z - MARKET[1]) - MARKET_RADIUS - 2), soft(Math.hypot(x - ASSEMBLY[0], z - ASSEMBLY[1]) - ASSEMBLY_RADIUS - 2));
  v = Math.max(v, soft(Math.hypot(x - MINISTRY[0], z - MINISTRY[1]) - 14));
  if (nearHill(x, z, 12)) v = 1;
  v = Math.max(v, soft(distSeg(x, z, ...PORT_A, ...PORT_B) - PORT_DEPTH));
  for (const g of gates()) v = Math.max(v, soft(Math.hypot(x - g.x, z - g.z) - 12));
  if (inside_(TEST_AREA, x, z, 2)) v = Math.max(v, soft(Math.max(TEST_AREA.x0 - x, x - TEST_AREA.x1, TEST_AREA.z0 - z, z - TEST_AREA.z1)));
  return v;
}
