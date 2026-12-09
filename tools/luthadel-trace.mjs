// El calco de Luthadel (L61-L63): lee el plano de Nazh (Isaac Stewart, 2014; el del atlas interactivo,
// https://ashy-bay-0be7f8a0f.2.azurestaticapps.net/maps/luthadel.jpg, 1482 × 1200) y escribe src/world/luthadel-trace.json
// con la muralla y las calles en metros del juego. La imagen no va al repo: se baja aparte y se pasa la ruta.
//   node tools/luthadel-trace.mjs <ruta a luthadel.jpg> [carpeta para la imagen de control]
// Escala 1,25 m por píxel (Lucho, 2026-12-09: a 0,75 las manzanas del plano no dejaban lugar a las casas), origen en el centro de la Plaza de la Fuente (609, 465 px); x este, z sur (el norte es -z).
// Cómo: las manzanas son oscuras y las calles claras. Lo claro y ancho (más de ~29 px) es el río, la campiña o el halo de
// un rótulo; la ciudad es lo oscuro grande que queda, con los huecos rellenos (cerrando el río donde cruza la muralla).
// Las calles son lo claro de adentro sin el río, sin los rótulos (letras rojas y azules con su halo) y sin los puntitos de
// las ventanas; se adelgazan a un píxel (Zhang-Suen), se siguen como líneas y se simplifican; el ancho sale de la distancia
// al borde. El río, el canal, los puentes y las puertas se midieron a mano sobre la imagen (en places.js y ground.js).
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

export const SCALE = 1.25, ORIGIN = [609, 465];
const [img, debugDir] = process.argv.slice(2);
if (!img) { console.log('uso: node tools/luthadel-trace.mjs <luthadel.jpg> [carpeta]'); process.exit(1); }
const { data, info } = await sharp(img).raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
if (W !== 1482 || H !== 1200) throw new Error(`se esperaba la imagen de 1482 × 1200, vino ${W} × ${H}`);
const L = new Float32Array(N);
for (let i = 0; i < N; i++) L[i] = (data[i * 3] + data[i * 3 + 1] + data[i * 3 + 2]) / 3;

/** Máximo o mínimo en un cuadrado de radio r (separable). */
const filt = (src, r, max) => {
  const tmp = new Uint8Array(N), out = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = max ? 0 : 1;
    for (let k = Math.max(0, x - r); k <= Math.min(W - 1, x + r); k++) { const s = src[y * W + k]; if (max ? s : !s) { v = max ? 1 : 0; break; } }
    tmp[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = max ? 0 : 1;
    for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r); k++) { const s = tmp[k * W + x]; if (max ? s : !s) { v = max ? 1 : 0; break; } }
    out[y * W + x] = v;
  }
  return out;
};
const dilate = (m, r) => filt(m, r, true), erode = (m, r) => filt(m, r, false);
/** Componentes conexos (4 vecinos): etiqueta por píxel y tamaño de cada uno. */
const comps = (m) => {
  const lab = new Int32Array(N).fill(-1), sizes = [], st = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    if (!m[i] || lab[i] >= 0) continue;
    const id = sizes.length; let n = 0, sp = 0; st[sp++] = i; lab[i] = id;
    while (sp) {
      const j = st[--sp], x = j % W, y = (j / W) | 0; n++;
      for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1]) if (k >= 0 && m[k] && lab[k] < 0) { lab[k] = id; st[sp++] = k; }
    }
    sizes.push(n);
  }
  return { lab, sizes };
};

// 1. claro y oscuro; fuera del marco negro cuenta como claro (campiña)
const FR = { x0: 72, x1: 1410, y0: 72, y1: 1128 };
const light = new Uint8Array(N), lightPad = new Uint8Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, out = x < FR.x0 || x >= FR.x1 || y < FR.y0 || y >= FR.y1;
  light[i] = L[i] > 165 ? 1 : 0; lightPad[i] = out ? 1 : light[i];
}
const wideLight = dilate(erode(erode(dilate(lightPad, 2), 2), 14), 14);

// 2. la ciudad
const notWide = new Uint8Array(N);
for (let y = FR.y0; y < FR.y1; y++) for (let x = FR.x0; x < FR.x1; x++) notWide[y * W + x] = wideLight[y * W + x] ? 0 : 1;
const c1 = comps(notWide), blackCity = new Uint8Array(N);
for (let i = 0; i < N; i++) if (c1.lab[i] >= 0 && c1.sizes[c1.lab[i]] > 20000) blackCity[i] = 1;
const closed = erode(dilate(blackCity, 45), 45);
const line = (m, ax, ay, bx, by, r) => {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay));
  for (let t = 0; t <= n; t++) {
    const x = Math.round(ax + (bx - ax) * t / n), y = Math.round(ay + (by - ay) * t / n);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) m[(y + dy) * W + x + dx] = 1;
  }
};
// donde el río cruza la muralla, al norte y al sur (medido en la imagen)
for (const [ax, ay, bx, by] of [[612, 118, 684, 160], [975, 1000, 1130, 944]]) line(closed, ax, ay, bx, by, 3);
const outside = new Uint8Array(N), q = [];
for (let x = 0; x < W; x++) q.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) q.push(y * W, y * W + W - 1);
for (const i of q) outside[i] = 1;
while (q.length) {
  const j = q.pop(), x = j % W, y = (j / W) | 0;
  for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1]) if (k >= 0 && !outside[k] && !closed[k]) { outside[k] = 1; q.push(k); }
}
const city = new Uint8Array(N);
for (let i = 0; i < N; i++) city[i] = outside[i] ? 0 : 1;

// 3. adentro, lo claro y ancho (río, plazas grandes, halos) y los rótulos de color
const inWide = new Uint8Array(N);
for (let i = 0; i < N; i++) inWide[i] = city[i] && wideLight[i];
const ink = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
  ink[i] = (r - b > 45 && r - g > 30) || (b - r > 25 && L[i] < 150) ? 1 : 0;
}
const labels = erode(dilate(ink, 9), 3);

// 4. las calles
const st1 = new Uint8Array(N);
for (let i = 0; i < N; i++) st1[i] = light[i] && city[i] && !inWide[i] && !labels[i] ? 1 : 0;
const c3 = comps(st1), street = new Uint8Array(N);
for (let i = 0; i < N; i++) street[i] = st1[i] && c3.sizes[c3.lab[i]] >= 40 ? 1 : 0;

// la distancia al borde de la calle (chaflán 3-4, en píxeles)
const dt = new Float32Array(N);
for (let i = 0; i < N; i++) dt[i] = street[i] ? 1e9 : 0;
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x; if (!dt[i]) continue;
  dt[i] = Math.min(dt[i], dt[i - 1] + 1, dt[i - W] + 1, dt[i - W - 1] + 1.4, dt[i - W + 1] + 1.4);
}
for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) {
  const i = y * W + x; if (!dt[i]) continue;
  dt[i] = Math.min(dt[i], dt[i + 1] + 1, dt[i + W] + 1, dt[i + W + 1] + 1.4, dt[i + W - 1] + 1.4);
}

// adelgazar (Zhang-Suen)
const sk = street.slice();
for (let changed = true; changed;) {
  changed = false;
  for (const pass of [0, 1]) {
    const del = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (!sk[i]) continue;
      const p = [sk[i - W], sk[i - W + 1], sk[i + 1], sk[i + W + 1], sk[i + W], sk[i + W - 1], sk[i - 1], sk[i - W - 1]];
      const b = p.reduce((a, v) => a + v, 0); if (b < 2 || b > 6) continue;
      let a = 0; for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) a++;
      if (a !== 1) continue;
      if (pass === 0 ? (p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) : (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue;
      del.push(i);
    }
    for (const i of del) sk[i] = 0;
    if (del.length) changed = true;
  }
}

// seguir el esqueleto: un nudo es un píxel con 1 o con 3 o más ramas (transiciones alrededor), y los caminos van entre nudos
const RING8 = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
const branches = (i) => { let a = 0; for (let k = 0; k < 8; k++) if (!sk[i + RING8[k]] && sk[i + RING8[(k + 1) % 8]]) a++; return a; };
const node = new Uint8Array(N);
for (let i = W + 1; i < N - W - 1; i++) if (sk[i] && branches(i) !== 2) node[i] = 1;
const NB = RING8;
const deg = (i) => NB.reduce((a, d) => a + sk[i + d], 0);
const seen = new Uint8Array(N), paths = [];
const walk = (start, first) => {
  const path = [start, first];
  let prev = start, cur = first;
  while (!node[cur]) {
    seen[cur] = 1;
    // el siguiente: un vecino del esqueleto que no sea de dónde vengo (primero los de lado, después las diagonales)
    const next = [1, 3, 5, 7, 0, 2, 4, 6].map((k) => cur + NB[k]).find((k) => sk[k] && k !== prev && !seen[k] && !path.includes(k));
    if (next === undefined) break;
    path.push(next); prev = cur; cur = next;
  }
  return path;
};
for (let i = W + 1; i < N - W - 1; i++) {
  if (!node[i]) continue;
  for (const d of NB) { const k = i + d; if (sk[k] && !seen[k] && !node[k]) { const p = walk(i, k); if (p.length > 1) paths.push(p); } }
}
for (let i = W + 1; i < N - W - 1; i++) {   // los anillos sin nudos (rotondas)
  if (!sk[i] || seen[i] || node[i]) continue;
  const k = NB.map((d) => i + d).find((j) => sk[j] && !seen[j]); if (k === undefined) continue;
  seen[i] = 1; paths.push(walk(i, k));
}
/** Douglas-Peucker sobre [x, y]. */
const rdp = (pts, eps) => {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts.at(-1), len = Math.hypot(bx - ax, by - ay) || 1e-6;
  let worst = 0, at = 0;
  for (let k = 1; k < pts.length - 1; k++) {
    const d = Math.abs((bx - ax) * (ay - pts[k][1]) - (ax - pts[k][0]) * (by - ay)) / len;
    if (d > worst) { worst = d; at = k; }
  }
  return worst > eps ? [...rdp(pts.slice(0, at + 1), eps).slice(0, -1), ...rdp(pts.slice(at), eps)] : [pts[0], pts.at(-1)];
};
const toWorld = ([x, y]) => [+((x - ORIGIN[0]) * SCALE).toFixed(1), +((y - ORIGIN[1]) * SCALE).toFixed(1)];
const streets = [];
for (const p of paths) {
  const isEnd = (i) => branches(i) <= 1;
  if (p.length < 6 && (isEnd(p[0]) || isEnd(p.at(-1)))) continue;   // ramitas sueltas
  const half = p.reduce((a, i) => a + dt[i], 0) / p.length;
  const pts = rdp(p.map((i) => [i % W, (i / W) | 0]), 1.2).map(toWorld);
  streets.push({ half: +Math.max(1, half * SCALE).toFixed(1), pts });
}

// 5. la muralla: el borde de la ciudad, seguido con el vecindario de Moore
let s0 = -1;
for (let i = 0; i < N && s0 < 0; i++) if (city[i]) s0 = i;
const M8 = [-1, -W - 1, -W, -W + 1, 1, W + 1, W, W - 1];   // en sentido horario, empezando por el oeste
const ring = [s0];
for (let cur = s0, back = 0, guard = 0; guard < 200000; guard++) {
  let k = 0, found = -1;
  for (; k < 8; k++) { const d = (back + 1 + k) % 8; if (city[cur + M8[d]]) { found = d; break; } }
  if (found < 0) break;
  cur += M8[found]; back = (found + 4) % 8;
  if (cur === s0) break;
  ring.push(cur);
}
const wall = rdp(ring.map((i) => [i % W, (i / W) | 0]), 2).map(toWorld);

const segs = streets.reduce((a, s) => a + s.pts.length - 1, 0);
writeFileSync(new URL('../src/world/luthadel-trace.json', import.meta.url), JSON.stringify({
  source: 'Luthadel, Isaac Stewart 2014 (plano de Nazh); calcado con tools/luthadel-trace.mjs', scale: SCALE, origin: ORIGIN,
  wall, streets: streets.map((s) => [s.half, ...s.pts.flat()]),
}));
console.log(`muralla: ${wall.length} vértices (de ${ring.length} píxeles de borde) · calles: ${streets.length} líneas, ${segs} tramos`);

if (debugDir) {   // el calco sobre la imagen, para mirarlo
  const o = Buffer.from(data);
  for (let i = 0; i < N; i++) if (!city[i]) o.set([o[i * 3] * 0.5, o[i * 3 + 1] * 0.5, o[i * 3 + 2] * 0.5], i * 3);
  const px = ([x, z]) => [Math.round(x / SCALE + ORIGIN[0]), Math.round(z / SCALE + ORIGIN[1])];
  const draw = (pts, col) => { for (let k = 0; k + 1 < pts.length; k++) { const [ax, ay] = px(pts[k]), [bx, by] = px(pts[k + 1]), n = Math.ceil(Math.hypot(bx - ax, by - ay)) || 1; for (let t = 0; t <= n; t++) o.set(col, (Math.round(ay + (by - ay) * t / n) * W + Math.round(ax + (bx - ax) * t / n)) * 3); } };
  for (const s of streets) draw(s.pts, s.half > 3 ? [255, 40, 40] : [40, 200, 255]);
  draw([...wall, wall[0]], [0, 255, 0]);
  await sharp(o, { raw: { width: W, height: H, channels: 3 } }).png().toFile(`${debugDir}/calco.png`);
}
