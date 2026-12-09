// Kredik Shaw por dentro (L64, de docs/mundo/interiores.md): lo que el libro cuenta, sobre la meseta y bajo ella.
//  - el Salón del Trono (kredik.js) con su **vitral enorme** en la pared este: se rompe de un golpe a velocidad (chocarlo
//    volando con acero o hierro), con una moneda fuerte (la Lanza) o con `vitral.break()`, y se puede entrar por ahí;
//  - el **estudio del Lord Legislador** al norte del salón, y en su pared este la **pared del Pozo**: una losa de varias toneladas
//    que solo se abre con un **tirón de hierro muy fuerte** (hierro avivado, un segundo y algo), como dice el libro;
//  - detrás, el **pasillo** que baja ocho metros por una rampa dentro de la roca hasta la **cámara del Pozo de la Ascensión**,
//    con su estanque chico de metal líquido que brilla blanco;
//  - las **celdas** al este del salón (una puerta en su pared): cuatro de cada lado de un pasillo, con rejas;
//  - la **sala de la cúpula** al oeste, con cuatro murales (la montaña, la caverna, el estanque de luz y lo muy oscuro) y la
//    **casita terrisana** de piedra en el centro, con su puerta de madera tallada;
//  - el **aura de aplacamiento**: cuanto más cerca de la colina, más gris y quieta se pone la pantalla (`aura`): el sonido es de Fabri.
// Coordenadas locales de la colina (x este, z sur); y relativa a la meseta (P). Los datos (ROOMS, VITRAL, PANEL...) son los que lee el chequeo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const STUDY = { x0: -12, x1: 12, z0: -36, z1: -23.5, h: 8, wall: 2 };
/** El vitral: en la pared este del salón del trono (la cara de afuera mira a la meseta). */
export const VITRAL = { x: 21.75, z0: -14, z1: -2, y0: 3.5, y1: 11.5, thick: 0.3, RAM_SPEED: 11, COIN_SPEED: 28 };
/** La pared del Pozo: en la pared este del estudio. Se abre con un tirón de hierro de fuerza OPEN_FORCE (hierro avivado) sostenido OPEN_TIME s. */
export const PANEL = { x0: 12, x1: 14, z0: -34, z1: -30, h: 5, OPEN_FORCE: 1.6, OPEN_TIME: 1.2, SLIDE: 4.2, SLIDE_TIME: 2.5 };
/** El pasillo del Pozo (rampa de P a P - DROP) y la cámara. */
export const WELL = { ramp: { x0: 14, x1: 32, z0: -34, z1: -30 }, room: { x0: 32, x1: 44, z0: -38, z1: -26 }, DROP: 8, roof: 3.6, pool: [38, -32, 1.2] };
export const DOME = { c: [-50, -2], R: 12, wall: 8 };
export const CELLS = { x0: 23, x1: 41.6, z0: 0.4, z1: 12.6, door: [4.5, 8.5], h: 4, cell: 4.5 };
export const AURA = { RADIUS: 120, FULL: 30, MAX: 0.5 };
/** Las salas, para el rótulo y para los chequeos: [nombre, x0, z0, x1, z1, y0, y1] (y relativa a la meseta). */
export const ROOMS = [
  ['Salón del Trono', -20.5, -21, 20.5, 9, -1, 13.5],
  ['Estudio del Lord Legislador', STUDY.x0, STUDY.z0, STUDY.x1, STUDY.z1, -1, 8],
  ['Pasillo del Pozo', WELL.ramp.x0, WELL.ramp.z0, WELL.ramp.x1, WELL.ramp.z1, -9, 4],
  ['Cámara del Pozo de la Ascensión', WELL.room.x0, WELL.room.z0, WELL.room.x1, WELL.room.z1, -9, 4],
  ['Celdas', CELLS.x0, CELLS.z0, CELLS.x1, CELLS.z1, -1, CELLS.h],
  ['Pasillo de la cúpula', DOME.c[0] + DOME.R, -4, -23, 0, -1, 5.5],
  ['Casita terrisana', DOME.c[0] - 2.5, DOME.c[1] - 2.5, DOME.c[0] + 2.5, DOME.c[1] + 2.5, -1, 3],
  ['Sala de la cúpula', DOME.c[0] - DOME.R, DOME.c[1] - DOME.R, DOME.c[0] + DOME.R, DOME.c[1] + DOME.R, -1, 20],
];
export function roomAt(x, y, z) {
  for (const [name, x0, z0, x1, z1, y0, y1] of ROOMS) if (x > x0 && x < x1 && z > z0 && z < z1 && y > y0 && y < y1) return name;
  return null;
}
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

/** El color del mural `kind` en (u, v) de 0 a 1: la montaña, la caverna grande, el estanque de luz y algo muy oscuro. */
export function muralColor(kind, u, v, out = new THREE.Color()) {
  const ell = (cx, cy, rx, ry) => Math.hypot((u - cx) / rx, (v - cy) / ry);
  if (kind === 'montaña') {
    const ridge = 0.28 + 0.5 * (1 - Math.abs(u - 0.5) * 2) ** 1.3 + 0.05 * Math.sin(u * 40);
    return v < ridge ? out.set(v > ridge - 0.12 ? '#d8dbe4' : '#586070') : out.set('#2b3345');
  }
  if (kind === 'caverna') {
    const e = ell(0.5, 0.42, 0.32, 0.36);
    return e < 0.8 ? out.set('#0a0908') : e < 1 ? out.set('#8a6a3a') : out.set('#3a2f26');
  }
  if (kind === 'estanque') {
    const e = ell(0.5, 0.38, 0.3, 0.2);
    return e < 1 ? out.set('#d8f6ff').lerp(new THREE.Color('#5fb4e0'), e) : e < 1.5 ? out.set('#2f5a7a') : out.set('#161c2a');
  }
  const a = Math.atan2(v - 0.5, u - 0.5), r = Math.hypot(u - 0.5, (v - 0.5) * 0.8);   // lo muy oscuro: una espiral apenas visible
  return out.set(Math.sin(a * 3 + r * 24) > 0.6 && r < 0.45 ? '#25252f' : '#07070a');
}

export function createKredikInterior({ scene, add, span, tone, P, ox, oz, y0, registry = null, K }) {
  const dynamics = [], shells = [], broke = { vitral: false }, shards = [];
  const mat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, ...o });
  const paint = (g, color) => {
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color(color);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const world = (g) => { g.translate(ox, 0, oz); return g; };
  const shell = (g, m = mat()) => { const me = new THREE.Mesh(world(g), m); me.castShadow = me.receiveShadow = true; scene.add(me); shells.push(me); return me; };
  const rooms = ROOMS;

  // --- el estudio del Lord Legislador ---
  const S = STUDY, w = S.wall, dark = tone(0.2);
  span(S.x0 - w, -1, S.z0 - w, S.x0, S.h + 0.6, S.z1);                       // pared oeste
  span(S.x0, -1, S.z0 - w, S.x1 + w, S.h + 0.6, S.z0);                       // pared norte
  span(S.x1, -1, S.z0 - w, S.x1 + w, S.h + 0.6, PANEL.z0);                   // pared este, hasta la pared del Pozo
  span(S.x1, -1, PANEL.z1, S.x1 + w, S.h + 0.6, S.z1);                       // y después de ella
  span(S.x1, PANEL.h, PANEL.z0, S.x1 + w, S.h + 0.6, PANEL.z1, tone(0.3));   // el dintel
  span(S.x0, S.h, S.z0, S.x1, S.h + 0.6, S.z1, dark);                        // el techo
  // muebles: el escritorio, estantes de libros contra la pared norte y dos lámparas de hierro (anclas)
  span(-3, 0, -32, 3, 0.9, -30.4, '#4a3524'); span(-1, 0, -34.2, 1, 0.5, -33, '#3a2a1c');
  for (const [a, b] of [[-11.5, -4], [4, 11.5]]) {
    span(a, 0, S.z0, b, 4.2, S.z0 + 0.8, '#3a2c20');
    for (let k = 0; k < 5; k++) span(a + 0.2, 0.3 + k * 0.8, S.z0 + 0.8, b - 0.2, 0.9 + k * 0.8, S.z0 + 1.1, ['#7a2a2a', '#2a4a6a', '#6a5a2a', '#3a5a3a', '#5a3a6a'][k]);
  }
  span(-6, 0, -28, 6, 0.04, -26, '#5a1f1f');   // la alfombra
  for (const x of [-8, 8]) { span(x - 0.1, 0, -30.1, x + 0.1, 3.2, -29.9, '#2e2b28'); registry?.addFixed(new THREE.Vector3(ox + x, P + 3, oz - 30), 'lámpara de hierro', 'iron'); }

  // --- la pared del Pozo: una losa que se abre con un tirón de hierro ---
  const slabG = paint(new THREE.BoxGeometry(PANEL.x1 - PANEL.x0, PANEL.h, PANEL.z1 - PANEL.z0), '#4d4a46');
  const slab = new THREE.Mesh(world(slabG.translate((PANEL.x0 + PANEL.x1) / 2, P + PANEL.h / 2, (PANEL.z0 + PANEL.z1) / 2)), mat());
  slab.castShadow = slab.receiveShadow = true; scene.add(slab);
  const panel = { open: false, pulled: 0, t: 0, slab, handle: null, item: null };
  panel.item = registry?.addFixed(new THREE.Vector3(ox + (PANEL.x0 + PANEL.x1) / 2, P + 2.5, oz + (PANEL.z0 + PANEL.z1) / 2), 'pared del Pozo', 'iron') ?? null;
  const onPull = (force, dt) => {
    if (panel.open) return;
    panel.pulled = force >= PANEL.OPEN_FORCE ? panel.pulled + dt : Math.max(panel.pulled - dt * 2, 0);
    if (panel.pulled >= PANEL.OPEN_TIME) { panel.open = true; panel.t = 0; }
  };
  if (panel.item) panel.item.onPull = onPull;
  const pullPanel = onPull;

  // --- el pasillo y la cámara del Pozo, dentro de la roca ---
  const R1 = WELL.ramp, R2 = WELL.room, T = 0.4, roof = WELL.roof, d = WELL.DROP;
  for (const z of [R1.z0 - T, R1.z1]) span(R1.x0 - 2, 0, z, R2.x0, roof, z + T, tone(0.24));          // las paredes sobre la meseta
  span(R2.x0, 0, R2.z0 - T, R2.x1 + T, roof, R2.z0, tone(0.24)); span(R2.x0, 0, R2.z1, R2.x1 + T, roof, R2.z1 + T, tone(0.24));
  span(R2.x1, 0, R2.z0, R2.x1 + T, roof, R2.z1, tone(0.24));
  span(R1.x0 - 2, roof, R1.z0 - T, R2.x0, roof + T, R1.z1 + T, dark);                                 // el techo del pasillo
  span(R2.x0, roof, R2.z0 - T, R2.x1 + T, roof + T, R2.z1 + T, dark);                                 // y de la cámara
  span(R1.x0 - 2, 0, R1.z0 - T, R1.x0 - 2 + T, roof, R1.z0, tone(0.24));                              // (cierra el pasillo hacia el estudio, sobre el dintel)
  {   // la rampa: de la meseta (y = 0) a la cámara (y = -DROP)
    const run = R1.x1 - R1.x0 + 0.8, ang = Math.atan2(d, R1.x1 - R1.x0), len = Math.hypot(run, d * run / (R1.x1 - R1.x0));
    const g = new THREE.BoxGeometry(len, 0.4, R1.z1 - R1.z0).rotateZ(-ang);
    add(g, tone(0.3), (R1.x0 + R1.x1) / 2 + 0.0, P - d / 2 - 0.2 / Math.cos(ang), (R1.z0 + R1.z1) / 2);
  }
  // el piso de la cámara es el de la losa de la roca (y = P - DROP); el estanque de metal líquido, de un par de metros
  const [px, pz, pr] = WELL.pool;
  add(new THREE.CylinderGeometry(pr + 0.5, pr + 0.7, 0.35, 20), '#3c3a38', px, P - d + 0.17, pz);
  const pool = new THREE.Mesh(world(new THREE.CylinderGeometry(pr, pr, 0.06, 24).translate(px, P - d + 0.38, pz)), new THREE.MeshBasicMaterial({ color: 0xeaf6ff }));
  scene.add(pool);
  for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) add(new THREE.CylinderGeometry(0.5, 0.6, roof + d - 0.2, 8), tone(0.3), px + dx, P - d + (roof + d) / 2, pz + dz);

  // --- las celdas ---
  const C = CELLS, cw = 0.6;
  span(C.x0, -1, C.z0 - 0.0, C.x1 + cw, C.h, C.z0 + cw, tone(0.26));                  // pared norte
  span(C.x0, -1, C.z1 - cw, C.x1 + cw, C.h, C.z1, tone(0.26));                        // pared sur
  span(C.x1, -1, C.z0, C.x1 + cw, C.h, C.z1, tone(0.26));                             // pared este
  span(C.x0, C.h, C.z0, C.x1 + cw, C.h + 0.4, C.z1, dark);                            // el techo
  const cells = [];
  for (let k = 0; k < 4; k++) {
    const xa = C.x0 + k * C.cell, xb = xa + C.cell;
    if (k) { span(xa - 0.15, -1, C.z0 + cw, xa + 0.15, C.h, C.door[0], tone(0.28)); span(xa - 0.15, -1, C.door[1], xa + 0.15, C.h, C.z1 - cw, tone(0.28)); }
    for (const [zf, zb] of [[C.door[0], C.z0 + cw], [C.door[1], C.z1 - cw]]) {
      const mid = (xa + xb) / 2, lo = zf > zb ? zb + 0.2 : zb - 0.9;
      span(xa + 0.4, 0, lo, xa + 2.2, 0.5, lo + 0.7, '#4a3a2a');   // el catre
      cells.push({ x: mid, z: (zf + zb) / 2 });
      // las rejas del frente: barrotes cada 0,3 m salvo la puerta de 1,4 m en el medio
      for (let x = xa + 0.2; x < xb - 0.1; x += 0.3) if (Math.abs(x - mid) > 0.7) span(x - 0.04, 0, zf - 0.04, x + 0.04, C.h, zf + 0.04, '#2e2b28');
      span(xa, C.h - 0.2, zf - 0.06, xb, C.h, zf + 0.06, '#2e2b28'); span(xa, 0, zf - 0.06, xb, 0.12, zf + 0.06, '#2e2b28');
    }
  }

  // --- la sala de la cúpula: pared redonda con la puerta al este, la cúpula, los cuatro murales y la casita terrisana ---
  const [dcx, dcz] = DOME.c, R = DOME.R, hall = DOME.wall, gap = 2.2 / R;   // el vano de 4,4 m
  shell(paint(new THREE.CylinderGeometry(R, R, hall, 48, 1, true, Math.PI / 2 + gap, Math.PI * 2 - 2 * gap).translate(dcx, P + hall / 2, dcz), '#4a4540'));
  shell(paint(new THREE.SphereGeometry(R + 0.2, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).translate(dcx, P + hall, dcz), '#3a3a42'));
  span(dcx + R - 0.6, hall - 2.5, dcz - 2.2, dcx + R + 0.6, hall, dcz + 2.2, tone(0.3));   // el dintel de la puerta
  const murals = ['montaña', 'caverna', 'estanque', 'oscuro'];
  murals.forEach((kind, i) => {
    const t0 = Math.PI / 2 + 0.85 + i * 1.3, len = 1.1, seg = 36, rows = 18, g = new THREE.CylinderGeometry(R - 0.06, R - 0.06, 5.5, seg, rows, true, t0, len);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const u = (k % (seg + 1)) / seg, v = 1 - Math.floor(k / (seg + 1)) / rows;
      muralColor(kind, 1 - u, v, c); col.set([c.r, c.g, c.b], k * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    shell(g.translate(dcx, P + 1.2 + 2.75, dcz), mat({ roughness: 0.8 }));
  });
  // la casita de piedra de un piso, con su puerta de madera tallada hacia la puerta de la sala
  const hx = dcx - 2.5, hz = dcz - 2.5, hs = 5, hw = 0.5, hh = 3;
  span(hx, -1, hz, hx + hs, hh, hz + hw, '#6b655c'); span(hx, -1, hz + hs - hw, hx + hs, hh, hz + hs, '#6b655c');
  span(hx, -1, hz, hx + hw, hh, hz + hs, '#6b655c');
  span(hx + hs - hw, -1, hz, hx + hs, hh, dcz - 0.6, '#6b655c'); span(hx + hs - hw, -1, dcz + 0.6, hx + hs, hh, hz + hs, '#6b655c');
  span(hx + hs - hw, 2.2, dcz - 0.6, hx + hs, hh, dcz + 0.6, '#6b655c');
  span(hx, hh, hz, hx + hs, hh + 0.4, hz + hs, '#5c564e');
  span(hx + hs - 0.05, 0, dcz + 0.6, hx + hs + 0.1, 2.2, dcz + 1.5, '#5a3c22');   // la puerta de madera, abierta de costado
  for (let k = 0; k < 6; k++) span(hx + hs + 0.1, 0.3 + k * 0.33, dcz + 0.65, hx + hs + 0.12, 0.4 + k * 0.33, dcz + 1.45, '#2a1c10');   // las tallas
  for (let k = 0; k < 8; k++) span(hx + hs, 0.2 + (k % 4) * 0.7, hz + 0.5 + k * 0.5, hx + hs + 0.04, 0.35 + (k % 4) * 0.7, hz + 0.9 + k * 0.5, '#4a443c');   // los dibujos curvos de la piedra
  span(dcx - 0.5, 0, dcz - 0.5, dcx + 0.5, 0.9, dcz + 0.5, '#8a8478');   // adentro, un pedestal

  // --- el vitral enorme del salón del trono ---
  const V = VITRAL, tiles = [], palette = ['#8a1c1c', '#1c3a8a', '#c8962a', '#2a6a3a', '#6a2a7a', '#b05a1a'];
  const tile = new THREE.Color();
  for (let j = 0; j < V.z1 - V.z0; j++) for (let i = 0; i < V.y1 - V.y0; i++) {
    const cj = j - (V.z1 - V.z0 - 1) / 2, ci = i - (V.y1 - V.y0 - 1) / 2, ring = Math.hypot(cj / 6, ci / 4);
    const pick = ring < 0.25 ? 2 : (Math.abs(cj) + i * 2 + (ring < 0.6 ? 1 : 0)) % palette.length;
    tile.set(palette[Math.floor(pick)]).multiplyScalar(0.8 + 0.2 * Math.sin(j * 2.1 + i * 3.3));
    const g = new THREE.BoxGeometry(V.thick, 0.94, 0.94).translate(V.x, P + V.y0 + i + 0.5, V.z0 + j + 0.5);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) col.set([tile.r, tile.g, tile.b], k * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tiles.push(g);
  }
  const lead = paint(new THREE.BoxGeometry(V.thick * 0.8, V.y1 - V.y0, V.z1 - V.z0).translate(V.x, P + (V.y0 + V.y1) / 2, (V.z0 + V.z1) / 2), '#1a1816');
  const glass = new THREE.Mesh(world(mergeGeometries([lead.toNonIndexed(), ...tiles.map((g) => g.toNonIndexed())])), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: 0x332211, emissiveIntensity: 0.6 }));
  scene.add(glass);
  const vitral = { broken: false, mesh: glass, handle: null };
  function breakVitral(by = 'manual') {
    if (vitral.broken) return false;
    vitral.broken = true; vitral.by = by;
    scene.remove(glass); vitral.api?.removeDynamic(vitral.handle);
    const c = new THREE.Color();
    for (let k = 0; k < 70; k++) {   // los vidrios, que caen hacia adentro
      c.set(palette[k % palette.length]);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: c.clone(), emissive: c.clone(), emissiveIntensity: 0.3 }));
      m.position.set(ox + V.x, P + V.y0 + Math.random() * (V.y1 - V.y0), oz + V.z0 + Math.random() * (V.z1 - V.z0));
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      scene.add(m); shards.push({ m, v: new THREE.Vector3(-2 - Math.random() * 3, Math.random() * 2, (Math.random() - 0.5) * 2), life: 4 + Math.random() * 2 });
    }
    return true;
  }
  const onVitral = ({ kind, speed, strong }) => {
    if ((kind === 'ram' && speed >= V.RAM_SPEED) || (kind === 'coin' && (strong || speed >= V.COIN_SPEED)) || kind === 'blast') breakVitral(kind);
  };

  // --- el aura de aplacamiento: la pantalla se pone gris y quieta cerca de la colina ---
  let overlay = null, label = null, lastRoom = null;
  if (typeof document !== 'undefined') {
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;background:#7d8696;mix-blend-mode:saturation;opacity:0';
    document.body.appendChild(overlay);
    label = document.createElement('div');
    label.style.cssText = 'position:fixed;top:64px;left:14px;z-index:6;pointer-events:none;color:#e8dcc8;font:600 14px system-ui,sans-serif;text-shadow:0 1px 3px #000;opacity:0;transition:opacity .4s';
    document.body.appendChild(label);
  }
  const aura = { level: 0, dist: Infinity };

  const api = {
    meshes: shells, dynamics, rooms, vitral, panel, aura, pullPanel, breakVitral, shards, slab, cells,
    /** Registra lo que se puede sacar (el vitral y la pared del Pozo) en el controlador. */
    attach(ctl) {
      vitral.api = ctl;
      vitral.handle = ctl.addDynamic(glass, onVitral);
      panel.api = ctl;
      panel.handle = ctl.addDynamic(slab, null);
    },
    roomAt: (x, y, z) => roomAt(x - ox, y - P, z - oz),
    update(dt, pos) {
      // la pared del Pozo corre hacia el norte, dentro del muro
      if (panel.open && panel.t < PANEL.SLIDE_TIME) {
        panel.t = Math.min(panel.t + dt, PANEL.SLIDE_TIME);
        const k = smooth(0, 1, panel.t / PANEL.SLIDE_TIME);
        slab.position.z = -PANEL.SLIDE * k;
        if (panel.t >= PANEL.SLIDE_TIME && panel.handle) { panel.api?.removeDynamic(panel.handle); panel.handle = null; if (panel.item) registry?.remove(panel.item); }
      }
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i]; s.life -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 3;
        if (s.m.position.y < P + 0.05) { s.m.position.y = P + 0.05; s.v.set(0, 0, 0); }
        if (s.life <= 0) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); shards.splice(i, 1); }
      }
      if (pos) {
        aura.dist = Math.hypot(pos.x - ox, pos.z - oz);
        aura.level = 1 - smooth(AURA.FULL, AURA.RADIUS, aura.dist);
        if (overlay) overlay.style.opacity = String(aura.level * AURA.MAX * (0.9 + 0.1 * Math.sin(performance.now() / 1800)));
        const room = api.roomAt(pos.x, pos.y, pos.z);
        if (label && room !== lastRoom) { lastRoom = room; label.textContent = room ?? ''; label.style.opacity = room ? '1' : '0'; }
      }
    },
  };
  return api;
}
