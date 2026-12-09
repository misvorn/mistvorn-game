// Dónde van las casas de Luthadel (W22): en hilera a los dos lados de cada calle (L61: las calcadas del plano, que son
// curvas: se camina cada una a lo largo), mirando a la calle, con el largo y el aspecto del barrio. Sin THREE (se mide en node): solo números. city.js las convierte en mallas.
//   const { houses, variants } = placeHouses({ seed: 7 })   houses: [{ x, z, ang, v }]   variants[v]: parámetros de createHouse
// shortcut: solo en hilera sobre las calles (Godot además rellena el fondo de las manzanas en los barrios densos).
import { randomHouse } from './house.js';
import { DISTRICTS, districtIndex, freeForHouse, rng, streetLines, streetsNear } from './city-plan.js';

const SETBACK = 0.4;      // m entre la calle y la fachada
const GAP = [0.8, 2.2];   // m entre casas vecinas
const VARIANTS_PER_DISTRICT = 5;
const SKIP = { dense: 0.05, medium: 0.25, sparse: 0.55 };   // chance de dejar un hueco

// Cómo son las casas de cada tipo de barrio: estilos, pisos y el rango de ancho y fondo (m).
const KINDS = {
  noble: { styles: ['piedra', 'mixta', 'piedra'], floors: [2, 3], width: [9, 12], depth: [8, 10] },
  merchant: { styles: ['mixta', 'entramado', 'mixta', 'piedra'], floors: [2, 3], width: [7, 10], depth: [7, 9] },
  worker: { styles: ['piedra', 'entramado', 'piedra'], floors: [1, 2], width: [6, 9], depth: [6, 8] },
  skaa: { styles: ['entramado', 'piedra', 'entramado'], floors: [1, 2], width: [5, 7.5], depth: [5, 7] },
};

/** Las variantes de cada barrio: parámetros de randomHouse con los colores del barrio. Siempre las mismas. */
export function makeVariants() {
  const out = [];
  DISTRICTS.forEach((d, di) => {
    const kind = KINDS[d.kind], r = rng(900 + di);
    for (let k = 0; k < VARIANTS_PER_DISTRICT; k++) {
      const pick = (a) => a[Math.floor(r() * a.length)], span = ([a, b]) => +(a + r() * (b - a)).toFixed(1);
      const h = randomHouse(di * 100 + k + 1, {
        style: pick(kind.styles), floors: kind.floors[0] + Math.floor(r() * (kind.floors[1] - kind.floors[0] + 1)),
        width: span(kind.width), depth: span(kind.depth),
      });
      // el color del barrio (en Godot, un tinte sobre el modelo; acá, sobre la piedra y el revoque; 0,68 es el tinte medio)
      h.stone = h.stone.map((c, i) => +(c * d.tint[i] / 0.68).toFixed(3));
      h.plaster = h.plaster.map((c, i) => +(c * d.tint[i] / 0.68).toFixed(3));
      out.push({ ...h, district: di });
    }
  });
  return out;
}

/** Todas las casas de la ciudad. `reserved`: rectángulos { x0, x1, z0, z1 } sin casas. */
export function placeHouses({ seed = 7, reserved = [] } = {}) {
  const variants = makeVariants(), r = rng(seed), houses = [], grid = new Map();
  const cell = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12);
  const crowded = (x, z, rad) => {
    for (let cz = -1; cz <= 1; cz++) for (let cx = -1; cx <= 1; cx++) {
      for (const [hx, hz, hr] of grid.get(Math.floor(x / 12) + cx + ',' + (Math.floor(z / 12) + cz)) ?? []) {
        if (Math.hypot(x - hx, z - hz) < rad + hr - 0.3) return true;
      }
    }
    return false;
  };
  for (const { half, pts } of streetLines()) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum.at(-1);
    if (len < 6) continue;
    /** El punto a `t` m del principio y la dirección de la calle ahí. */
    const at = (t) => {
      let i = 1; while (i < pts.length - 1 && cum[i] < t) i++;
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = cum[i] - cum[i - 1] || 1e-6, u = Math.min(Math.max((t - cum[i - 1]) / l, 0), 1);
      return [ax + (bx - ax) * u, az + (bz - az) * u, (bx - ax) / l, (bz - az) / l];
    };
    for (const side of [1, -1]) {
      let t = 2;
      while (t < len - 4) {
        const [mx, mz, ddx, ddz] = at(t + 4), di = districtIndex(mx, mz), dist = DISTRICTS[di];
        // el fondo libre: desde el borde de la calle hasta la próxima calle (las manzanas del plano son chicas), y una
        // variante del barrio que entre (si no entra ninguna, se sigue)
        const fx = -ddz * side, fz = ddx * side;
        let free = 0;
        const behind = ([q, d]) => {   // una calle de atrás (no las que cruzan, que van a lo largo del fondo)
          const ql = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1;
          return d < q[4] + 0.2 && Math.abs(((q[2] - q[0]) * fx + (q[3] - q[1]) * fz) / ql) < 0.7;
        };
        while (free < 14 && !streetsNear(mx + fx * (half + free + 0.5), mz + fz * (half + free + 0.5)).some(behind)) free += 0.5;
        const fits = [];
        for (let k = 0; k < VARIANTS_PER_DISTRICT; k++) if (variants[di * VARIANTS_PER_DISTRICT + k].depth <= free - SETBACK - 0.3) fits.push(di * VARIANTS_PER_DISTRICT + k);
        if (!fits.length) { t += 3; continue; }
        const vi = fits[Math.floor(r() * fits.length)], v = variants[vi];
        const w = v.width, depth = v.depth;
        if (t + w > len - 1) break;
        if (r() < SKIP[dist.density]) { t += w + GAP[1]; continue; }
        const [px, pz, dx, dz] = at(t + w / 2), nx = -dz * side, nz = dx * side;   // hacia ese lado de la calle
        const off = half + SETBACK + depth / 2, cx = px + nx * off, cz = pz + nz * off;
        const rad = Math.max(w, depth) / 2 * 0.85, core = Math.min(w, depth) / 2 * 0.9;
        let ok = freeForHouse(cx, cz, rad) && !crowded(cx, cz, rad);
        if (ok) for (const [s, d] of streetsNear(cx, cz)) if (d < s[4] + core) { ok = false; break; }   // ninguna otra calle por debajo
        if (ok) for (const q of reserved) if (cx > q.x0 - rad && cx < q.x1 + rad && cz > q.z0 - rad && cz < q.z1 + rad) { ok = false; break; }
        if (!ok) { t += 3; continue; }   // no cabe acá: probar 3 m más allá
        // la fachada (+z de la casa) mira a la calle: -n
        houses.push({ x: cx, z: cz, ang: Math.atan2(-nx, -nz), v: vi, rad, core });
        const k = cell(cx, cz);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push([cx, cz, rad]);
        t += w + GAP[0] + r() * (GAP[1] - GAP[0]);
      }
    }
  }
  return { houses, variants };
}
