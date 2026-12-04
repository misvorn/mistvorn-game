// La altura del suelo de Luthadel, portada de scripts/world/city_plan.gd (ground + river_bed): la ciudad sube despacio
// hacia el norte y al alejarse del río, los terrenos de los edificios grandes, las plazas y la colina quedan llanos, y
// el río tiene su cauce. Mismas coordenadas que Godot (x, z; el norte es -z; el origen en la Plaza Central).
// tools/ground-check.mjs la compara con valores sacados de Godot (tools/fixtures/ground.json).

export const RIVER = [
  [178, -538], [225, -417], [292, -335], [339, -246], [364, -146], [353, -82], [292, -39], [225, 11], [182, 71],
  [171, 128], [203, 178], [260, 225], [314, 275], [371, 324], [428, 431], [485, 602],
];
export const RIVER_WIDTH = 30, RIVER_DEPTH = 3;
/** El agua queda tanto por debajo del suelo de la orilla (CityPlan.WATER_LEVEL). */
export const WATER_LEVEL = -1;
// La muralla (CityPlan.WALL), en orden.
export const WALL = [
  [-4, -473], [107, -454], [193, -406], [257, -335], [301, -250], [344, -111], [351, 32], [351, 160], [353, 267],
  [328, 346], [221, 397], [103, 435], [-164, 421], [-264, 349], [-329, 253], [-360, 146], [-369, 46], [-367, -168],
  [-337, -264], [-275, -357], [-185, -421], [-93, -460],
];
const NORTH_RISE = 14, BANK_RISE = 3;

const smoothstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function distToRiver(x, z) {
  let best = Infinity;
  for (let i = 0; i + 1 < RIVER.length; i++) {
    const [ax, az] = RIVER[i], abx = RIVER[i + 1][0] - ax, abz = RIVER[i + 1][1] - az;
    const t = Math.min(Math.max(((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz), 0), 1);
    const dx = x - ax - abx * t, dz = z - az - abz * t;
    best = Math.min(best, dx * dx + dz * dz);
  }
  return Math.sqrt(best);
}

const rawGround = (z, river) => NORTH_RISE * (1 - smoothstep(-460, 420, z)) + BANK_RISE * smoothstep(20, 140, river);

// Los llanos: [x, z, medio ancho, medio fondo, ángulo, margen de transición, altura] (CityPlan._make_flats).
const FLATS = [
  [-4, -328, 152 + 12, 104 + 12, 0, 40],      // la colina de Kredik Shaw
  [-580, 330, 145, 145, 0, 40],               // el campamento del foso de ceniza
  [0, 0, 46, 46, 0, 20],                      // la Plaza Central
  [70, -165, 25, 25, 0, 20],                  // el mercado
  [-110, -93, 30, 30, 0, 20],                 // la asamblea
  [166, -208, 14, 14, 0, 20],                 // el ministerio
  [-60, 189.5, 14, 18, 0, 20],                // el taller de Clubs
  ...[[-150, -158, 46, 40, 0], [-60, -175, 45, 35, 0.3],                                         // mansiones
    [-267, -150, 120, 90, 0], [205, -295, 80, 80, 0.1], [90, 335, 110, 85, 0],                   // cuarteles
    [-222, -280, 112, 128, 0]]                                                                   // Venture
    .map(([x, z, w, d, a]) => [x, z, w / 2 + 5, d / 2 + 5, a, 20]),
].map((f) => [...f, rawGround(f[1], distToRiver(f[0], f[1]))]);

/** La altura del suelo en (x, z), con el cauce del río (sin él: `river` = false, CityPlan.ground). */
export function groundHeight(x, z, river = true, pit = true) {
  const d = distToRiver(x, z), half = RIVER_WIDTH / 2;
  let h = rawGround(z, d);
  for (const [cx, cz, hw, hd, a, margin, height] of FLATS) {
    const reach = Math.max(hw, hd) * 1.42 + margin, dx = x - cx, dz = z - cz;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue; // lejos: no cambia nada
    const c = Math.cos(-a), s = Math.sin(-a), lx = dx * c - dz * s, lz = dx * s + dz * c;
    const out = Math.hypot(Math.max(Math.abs(lx) - hw, 0), Math.max(Math.abs(lz) - hd, 0));
    if (out < margin) h += (height - h) * (1 - smoothstep(0, margin, out));
  }
  if (!river) return h;
  if (d <= half) h -= RIVER_DEPTH;
  else if (d < half + 3) h -= RIVER_DEPTH * (1 - (d - half) / 3);
  return pit ? h - pitDepth(x, z) : h;
}

// El foso de ceniza (AshPit.depth, W26): un pozo de trabajo forzado al oeste de la muralla, de cuatro paredes de 10 m con
// terrazas y una rampa por pared que baja en espiral, espolones que cortan algunas terrazas, picos de roca del fondo y
// lomas afuera. Es el último parámetro de groundHeight (`pit`): las fixtures de Godot son sin foso.
// shortcut: el ruido es un ruido de valor propio, no el FastNoiseLite de Godot: la forma sale igual, no punto por punto.
export const PIT = { x: -580, z: 330, rim: 100, drop: 10, wall: 8, bench: 9, walls: 4, rampLen: 52, rampGap: 0.35, wobble: 6, camp: 165 };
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
export function insideWall(x, z) {
  let inside = false;
  for (let i = 0, j = WALL.length - 1; i < WALL.length; j = i++) {
    const [xi, zi] = WALL[i], [xj, zj] = WALL[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
