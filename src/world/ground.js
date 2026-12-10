// La altura del suelo de Luthadel, portada de scripts/world/city_plan.gd (ground + river_bed) y rehecha con el plano de los
// libros (L61, docs/mundo/luthadel.md; el río, la muralla y el canal, calcados del plano de Nazh): la ciudad sube despacio hacia el norte y al alejarse del agua, los terrenos de los
// edificios grandes, las plazas y la colina de Kredik Shaw quedan llanos, y el río Canal, el Canal del Lord y el lago
// Luthadel tienen su cauce. x, z; el norte es -z; el origen en la Plaza de la Fuente.
// tools/ground-check.mjs la compara con valores de referencia (tools/fixtures/ground.json), regenerados con el plano nuevo.
import { PLAZA, HILL, HILL_HALF, LOTS, MARKET, MARKET_RADIUS, SQUARES } from './places.js';
import TRACE from './luthadel-trace.json' with { type: 'json' };

/** El río Channerel: [x, z, ancho]. Las orillas se midieron cada ~25 px en el plano de Nazh (luthadel-trace.json dice la
 *  escala y el origen); fuera del plano sigue derecho al norte y al sur. */
export const RIVER = [
  [40, -1500, 78], [50, -800, 78],
  [58, -531, 78], [58, -488, 75], [60, -456, 84], [60, -425, 88], [56, -394, 71], [74, -363, 81], [95, -331, 88], [114, -300, 113],
  [141, -269, 131], [170, -238, 144], [201, -206, 144], [254, -175, 94], [270, -113, 75], [264, -81, 75], [211, -31, 69], [204, 13, 94],
  [179, 75, 94], [171, 106, 98], [169, 169, 104], [176, 219, 113], [208, 269, 125], [301, 325, 63], [395, 346, 63], [476, 394, 63],
  [524, 425, 56], [534, 450, 63], [545, 481, 63], [554, 544, 69], [551, 606, 75], [539, 669, 75], [511, 731, 81], [483, 794, 75],
  [470, 838, 75], [450, 1000, 75], [420, 1500, 75],
];
/** El ancho de referencia: distToRiver da la distancia al eje como si el río midiera esto en todos lados. */
export const RIVER_WIDTH = 30, RIVER_DEPTH = 3;
/** El Canal del Lord: sale del río hacia Kredik Shaw (angosto y menos hondo), medido en el plano. */
export const CANAL = [[239, 50], [314, 71], [355, 84]];
export const CANAL_WIDTH = 8, CANAL_DEPTH = 2.5;
/** El lago Luthadel, al noreste, fuera de la muralla: una elipse (radios rx, rz) de `depth` m en el centro. */
export const LAKE = { x: 1260, z: 160, rx: 230, rz: 330, depth: 5 };   // (atlas: al este de la Puerta del Cinc; Lucho, 2026-12-09)
/** El agua queda tanto por debajo del suelo de la orilla (CityPlan.WATER_LEVEL). */
export const WATER_LEVEL = -1;
/** La muralla: el borde de la ciudad calcado del plano (tools/luthadel-trace.mjs), en orden. */
export const WALL = TRACE.wall;
const NORTH_RISE = 14, BANK_RISE = 3;

const smoothstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/** La distancia de (x, z) a la línea y, si sus puntos traen ancho ([x, z, ancho]), el ancho en el punto más cercano. */
let nearW = 0;   // (F33: the width goes out here, without an array per call: the ground asks millions of times)
function nearLine(line, x, z, segs = null) {
  let best = Infinity, width = 0;
  for (let k = 0, n = segs ? segs.length : line.length - 1; k < n; k++) {
    const i = segs ? segs[k] : k, a = line[i], b = line[i + 1], ax = a[0], az = a[1], aw = a[2], abx = b[0] - ax, abz = b[1] - az;
    const t = Math.min(Math.max(((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz), 0), 1);
    const dx = x - ax - abx * t, dz = z - az - abz * t, d = dx * dx + dz * dz;
    if (d < best) { best = d; width = aw === undefined ? 0 : aw + (b[2] - aw) * t; }
  }
  nearW = width;
  return Math.sqrt(best);
}
const distToLine = nearLine;
// (F33: per 64 m cell, only the river stretches that can be the nearest: a stretch whose box is farther than the farthest
// corner of the cell from some other stretch never wins. Same order, same result, ~5 tramos en vez de 36)
const RIVER_CELL = 64, riverCells = new Map();
const segDist = (px, pz, a, b) => {
  const abx = b[0] - a[0], abz = b[1] - a[1], t = Math.min(Math.max(((px - a[0]) * abx + (pz - a[1]) * abz) / (abx * abx + abz * abz), 0), 1);
  return Math.hypot(px - a[0] - abx * t, pz - a[1] - abz * t);
};
function riverSegs(x, z) {
  const cx = Math.floor(x / RIVER_CELL), cz = Math.floor(z / RIVER_CELL), key = cx * 65536 + cz;
  let segs = riverCells.get(key);
  if (segs) return segs;
  const x0 = cx * RIVER_CELL, z0 = cz * RIVER_CELL, x1 = x0 + RIVER_CELL, z1 = z0 + RIVER_CELL, n = RIVER.length - 1;
  let far = Infinity;   // the least, over stretches, of the distance to the farthest corner (distance to a segment is convex)
  for (let i = 0; i < n; i++) {
    far = Math.min(far, Math.max(segDist(x0, z0, RIVER[i], RIVER[i + 1]), segDist(x1, z0, RIVER[i], RIVER[i + 1]),
      segDist(x0, z1, RIVER[i], RIVER[i + 1]), segDist(x1, z1, RIVER[i], RIVER[i + 1])));
  }
  segs = [];
  for (let i = 0; i < n; i++) {
    const a = RIVER[i], b = RIVER[i + 1];
    const gx = Math.max(Math.min(a[0], b[0]) - x1, x0 - Math.max(a[0], b[0]), 0), gz = Math.max(Math.min(a[1], b[1]) - z1, z0 - Math.max(a[1], b[1]), 0);
    if (Math.hypot(gx, gz) <= far + 1e-6) segs.push(i);   // (box to box: never more than the real distance)
  }
  riverCells.set(key, segs);
  return segs;
}
/** El ancho del río a la altura de (x, z). */
export const riverWidthAt = (x, z) => { nearLine(RIVER, x, z, riverSegs(x, z)); return nearW; };
/** La distancia al eje del río, corregida por su ancho ahí: dentro del agua si es menos de RIVER_WIDTH / 2. */
export const distToRiver = (x, z) => { const d = nearLine(RIVER, x, z, riverSegs(x, z)); return d - (nearW - RIVER_WIDTH) / 2; };
export const distToCanal = (x, z) => distToLine(CANAL, x, z);
/** Qué tan adentro del lago: 0 en el centro, 1 en la orilla. */
export const lakeQ = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
/** ¿Hay agua en (x, z)? (río, canal o lago, sin la orilla). Para no poner casas, calles ni lugares ahí. */
export const distToWater = (x, z) => Math.min(distToRiver(x, z) - RIVER_WIDTH / 2, distToCanal(x, z) - CANAL_WIDTH / 2,
  (lakeQ(x, z) - 1) * Math.min(LAKE.rx, LAKE.rz));

const rawGround = (z, river) => NORTH_RISE * (1 - smoothstep(-460, 420, z)) + BANK_RISE * smoothstep(20, 140, river);
/** El suelo seco alrededor del lago (su nivel): el de la orilla más baja, la del sur. */
const LAKE_LEVEL = rawGround(LAKE.z + LAKE.rz, 999) - 0.5;

// Los llanos: [x, z, medio ancho, medio fondo, ángulo, margen de transición, altura].
const FLATS = [
  [...HILL, HILL_HALF[0], HILL_HALF[1], 0, 40],   // la colina de Kredik Shaw
  [-920, 420, 145, 145, 0, 40],                    // el campamento del foso de ceniza (PIT)
  [-1300, 200, 95, 135, 0, 30], [700, -850, 60, 60, 0, 25], [-500, 760, 60, 60, 0, 25],   // L66: Fellise y dos plantaciones skaa
  [-985, -835, 45, 40, 0, 25],                     // L66: el campo de presos, a la entrada del desfiladero de Hathsin
  [PLAZA.x, PLAZA.z, PLAZA.hw + 6, PLAZA.hd + 6, 0, 20],   // la Plaza de la Fuente
  [...MARKET, MARKET_RADIUS + 6, MARKET_RADIUS + 6, 0, 20],   // el mercado skaa
  ...SQUARES.map((q) => [q.x, q.z, q.r + 4, q.r + 4, 0, 16]),
  ...LOTS.map((l) => [l.x, l.z, l.hw + 5, l.hd + 5, 0, 20]),   // torreones, cantones, la tienda de Clubs, la guarnición…
  // las piezas de metal y el pórtico de pruebas (test-zones.js, metal-pieces.js) al nivel de la plaza, como antes de L61:
  // cada uno tiene su piso físico a la altura del suelo en su punto, y el carro del pórtico se apoya en el de las piezas
  [22, 36, 10, 8, 0, 10, rawGround(PLAZA.z, distToRiver(PLAZA.x, PLAZA.z))],
  [32, 52, 5, 5, 0, 6, rawGround(PLAZA.z, distToRiver(PLAZA.x, PLAZA.z)) - 0.26],   // (el pórtico, 26 cm más abajo, como antes)
].map((f) => (f.length > 6 ? f : [...f, rawGround(f[1], distToRiver(f[0], f[1]))]));
// (F33: each flat with its reach and rotation, and bucketed in 64 m cells in their original order: a point checks the
// 0-2 near it instead of all ~35, with the same result)
const FLAT_CELL = 64, FLAT_CELLS = new Map(), flatKey = (cx, cz) => (cx + 512) * 1024 + cz + 512;
for (const f of FLATS) {
  const reach = Math.max(f[2], f[3]) * 1.42 + f[5];
  f.push(reach, Math.cos(-f[4]), Math.sin(-f[4]));
  for (let cx = Math.floor((f[0] - reach) / FLAT_CELL); cx <= Math.floor((f[0] + reach) / FLAT_CELL); cx++) {
    for (let cz = Math.floor((f[1] - reach) / FLAT_CELL); cz <= Math.floor((f[1] + reach) / FLAT_CELL); cz++) {
      const k = flatKey(cx, cz);
      if (!FLAT_CELLS.has(k)) FLAT_CELLS.set(k, []);
      FLAT_CELLS.get(k).push(f);
    }
  }
}
const NO_FLATS = [];

/** La altura del suelo en (x, z), con el cauce del río (sin él: `river` = false, CityPlan.ground). */
export function groundHeight(x, z, river = true, pit = true) {
  const d = distToRiver(x, z), half = RIVER_WIDTH / 2;
  let h = rawGround(z, d);
  const flats = FLAT_CELLS.get(flatKey(Math.floor(x / FLAT_CELL), Math.floor(z / FLAT_CELL))) ?? NO_FLATS;
  for (let i = 0; i < flats.length; i++) {
    const f = flats[i], reach = f[7], dx = x - f[0], dz = z - f[1];
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue; // lejos: no cambia nada
    const hw = f[2], hd = f[3], margin = f[5], c = f[8], s = f[9], lx = dx * c - dz * s, lz = dx * s + dz * c;
    const out = Math.hypot(Math.max(Math.abs(lx) - hw, 0), Math.max(Math.abs(lz) - hd, 0));
    if (out < margin) h += (f[6] - h) * (1 - smoothstep(0, margin, out));
  }
  const q = lakeQ(x, z);
  if (q < 1.4) h += (LAKE_LEVEL - h) * smoothstep(1.4, 1, q);   // (el agua del lago, pareja: su orilla seca es llana)
  if (!river) return h;
  if (d <= half) h -= RIVER_DEPTH;
  else if (d < half + 3) h -= RIVER_DEPTH * (1 - (d - half) / 3);
  const c = distToCanal(x, z), ch = CANAL_WIDTH / 2;
  if (c < ch + 2) h -= CANAL_DEPTH * (c <= ch ? 1 : 1 - (c - ch) / 2);
  if (q < 1) h -= (LAKE.depth + 1) * smoothstep(1, 0.75, q);
  return pit ? h - pitDepth(x, z) - hathsinDepth(x, z) : h;
}

// Los Pozos de Hathsin (L66, docs/mundo/region.md): un desfiladero angosto que baja desde el campo de presos hasta una cuenca
// redonda con las cuevas de los cristales. `path`: el eje del desfiladero; `floor`/`top`: ancho del piso y de la boca (medio);
// `enter`: lo que tarda en llegar a la hondura completa (se baja caminando por el fondo).
export const HATHSIN = { path: [[-1010, -860], [-1090, -905], [-1170, -935], [-1250, -985], [-1310, -1040]], basin: [-1335, -1065, 42], depth: 15, floor: 4.5, top: 14, enter: 90 };
let hathsinLen = null;
export function hathsinDepth(x, z) {
  if (x > -940 || z > -790 || x < -1420 || z < -1160) return 0;
  const P = HATHSIN.path;
  if (!hathsinLen) { hathsinLen = [0]; for (let i = 1; i < P.length; i++) hathsinLen.push(hathsinLen[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); }
  let best = Infinity, s = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], abx = bx - ax, abz = bz - az, len2 = abx * abx + abz * abz;
    const t = Math.min(Math.max(((x - ax) * abx + (z - az) * abz) / len2, 0), 1), dx = x - ax - abx * t, dz = z - az - abz * t, d = dx * dx + dz * dz;
    if (d < best) { best = d; s = hathsinLen[i] + t * Math.sqrt(len2); }
  }
  const d = Math.sqrt(best), { depth, floor, top, enter, basin } = HATHSIN;
  let out = depth * (1 - smoothstep(floor, top, d)) * smoothstep(0, enter, s);
  const q = Math.hypot(x - basin[0], z - basin[1]);
  out = Math.max(out, depth * (1 - smoothstep(basin[2] - 12, basin[2], q)));
  return out;
}

// El foso de ceniza (AshPit.depth, W26): un pozo de trabajo forzado al oeste de la muralla, de cuatro paredes de 10 m con
// terrazas y una rampa por pared que baja en espiral, espolones que cortan algunas terrazas, picos de roca del fondo y
// lomas afuera. Es el último parámetro de groundHeight (`pit`): las fixtures de Godot son sin foso.
// shortcut: el ruido es un ruido de valor propio, no el FastNoiseLite de Godot: la forma sale igual, no punto por punto.
export const PIT = { x: -920, z: 420, rim: 100, drop: 10, wall: 8, bench: 9, walls: 4, rampLen: 52, rampGap: 0.35, wobble: 6, camp: 165 };
const PIT_SPURS = [[0, 2.6, 7.0], [0, 4.7, 6.0], [1, 0.4, 7.0], [1, 5.6, 6.0], [2, 5.2, 8.0]];
const PIT_PEAKS = [[-12, 10, 13, 52], [15, -12, 9, 30], [-38, -45, 8, 24]];
const PIT_HILLS = [[1.4, 215, 45, 16], [2.1, 235, 55, 22], [2.9, 210, 40, 12], [3.6, 240, 60, 26], [4.3, 220, 42, 14], [5.0, 230, 50, 18]];
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7 + 4242) * 43758.5453; return s - Math.floor(s); };
/** Ruido de valor suave en [-1, 1]. */
const vnoise = (x, z) => {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smoothstep(0, 1, x - ix), fz = smoothstep(0, 1, z - iz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * 2 - 1;
};
const pitNoise = (x, z) => vnoise(x * 0.035, z * 0.035);
export const pitRim = (a) => PIT.rim * (1 + 0.07 * Math.sin(2 * a + 1) + 0.05 * Math.sin(3 * a + 2.3) + 0.03 * Math.sin(5 * a + 0.7));
const TAU = Math.PI * 2, fpos = (a, b) => ((a % b) + b) % b;
let pitRamps = null;
/** Dónde está la rampa de esa pared en ese ángulo: 0 arriba, 1 abajo, -1 si no cae en ella. */
function rampT(wall, angle) {
  if (!pitRamps) {
    pitRamps = [];
    let a = 0.6;
    for (let k = 0; k < PIT.walls; k++) {
      const width = PIT.rampLen / (PIT.rim - k * (PIT.wall + PIT.bench) - PIT.wall / 2);
      pitRamps.push([a, width]);
      a += width + PIT.rampGap;
    }
  }
  const t = fpos(angle - pitRamps[wall][0], TAU) / pitRamps[wall][1];
  return t <= 1 ? t : -1;
}
/** Cuánto baja el suelo en (x, z) por el foso (0 lejos; negativo en las lomas de afuera, que suben). */
export function pitDepth(x, z) {
  const lx = x - PIT.x, lz = z - PIT.z, r = Math.hypot(lx, lz);
  if (r > 320) return 0;
  const a = Math.atan2(lz, lx), band = pitRim(a) - r + pitNoise(x, z) * PIT.wobble;
  if (band <= 0) {
    let h = 0;
    for (const [ang, dist, rad, hh] of PIT_HILLS) {
      const q = Math.hypot(x - PIT.x - Math.cos(ang) * dist, z - PIT.z - Math.sin(ang) * dist) / (rad * (1 + 0.2 * vnoise(x * 0.5, z * 0.5)));
      if (q < 1) h = Math.max(h, hh * smoothstep(1, 0, q));
    }
    return -h;
  }
  const { drop, wall, bench, walls } = PIT, k = Math.floor(band / (wall + bench));
  let d;
  if (k >= walls) d = drop * walls;
  else {
    const s = band - k * (wall + bench);
    if (s >= wall) {
      d = drop * (k + 1);
      for (const [wk, ang, w] of PIT_SPURS) {
        const diff = Math.atan2(Math.sin(a - ang), Math.cos(a - ang));
        if (wk === k && Math.abs(diff) * r < w * 0.5 * (1 + 0.4 * vnoise(x * 0.105, z * 0.105))) d = drop * k;
      }
    } else {
      const t = rampT(k, a);
      d = t >= 0 ? drop * (k + t) : drop * k + drop * smoothstep(0, wall, s);
    }
  }
  for (const [px, pz, rad, top] of PIT_PEAKS) {
    const q = Math.hypot(x - PIT.x - px, z - PIT.z - pz) / rad;
    if (q < 1) d = Math.min(d, drop * walls - top * (1 - q) ** 1.4 * (0.85 + 0.15 * vnoise(x * 0.14, z * 0.14)));
  }
  return d;
}

/** Si (x, z) queda dentro de la muralla (CityPlan.inside sin margen). */
// Los lados de la muralla por franja de 8 m en z: así cada consulta mira 2-4 lados y no los ~225 del calco (el suelo la
// pide millones de veces al cargar).
const BAND = 8, WZ0 = Math.min(...WALL.map((p) => p[1])), BANDS = [];
for (let i = 0, j = WALL.length - 1; i < WALL.length; j = i++) {
  const lo = Math.floor((Math.min(WALL[i][1], WALL[j][1]) - WZ0) / BAND), hi = Math.floor((Math.max(WALL[i][1], WALL[j][1]) - WZ0) / BAND);
  for (let b = lo; b <= hi; b++) (BANDS[b] ??= []).push([WALL[i], WALL[j]]);
}
export function insideWall(x, z) {
  let inside = false;
  const sides = BANDS[Math.floor((z - WZ0) / BAND)];
  if (sides) for (let k = 0; k < sides.length; k++) {   // (F33: sin desarmar arrays: se pide una vez por texel)
    const xi = sides[k][0][0], zi = sides[k][0][1], xj = sides[k][1][0], zj = sides[k][1][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
