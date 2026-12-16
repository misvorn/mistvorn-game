// Kit de edificio de referencia (G3): una casa del barrio hecha de piezas reales (sillares, vigas, tablas, paneles de
// revoque y tejas) soldadas y armadas por la carga (physics/structure), que se rompe de verdad. Planta baja de piedra,
// piso de entramado con revoque, techo a dos aguas. Mira al norte (la puerta da a la calle del barrio).
//
// Cómo se ve romperse (lo visual es de esta tarea; qué la rompe y qué cambia en la ruta es de L9):
//   - entera: piezas limpias, con el color y el dibujo de las otras casas del kit;
//   - dañada: cada soldadura que se rompe raja las dos piezas que unía (grietas oscuras que crecen) y larga una nube de
//     polvo del color del material en ese punto;
//   - derrumbada: lo que se cayó queda cubierto de polvo y la nube baja despacio.
//   const h = createBreakHouse({ world, scene, heightAt });  await h.settle();  cada cuadro: h.update(dt)
//   h.state ('entera' | 'dañada' | 'derrumbada'), h.solids (para el controlador), h.fire(desde, hacia) (bala de prueba)
import * as THREE from 'three';
import { Builder, frame } from '../physics/structure/builder.ts';
import { Structure } from '../physics/structure/structure.ts';
import { MATS } from '../physics/structure/materials.ts';
import { createPaint } from '../paint.js';
import { randomHouse } from './house.js';
import { createBodyDraw } from '../physics/draw.js';

/** Dónde está: en el barrio, al sur de la hilera de casas, mirando al norte (hacia ellas). */
export const BREAK_HOUSE = { at: [-40, 64] };

const W = 7, D = 6, T = 0.4, CH = 0.4, COURSES = 7, BLOCK = 0.8;
const H0 = COURSES * CH;            // alto de la planta baja (2,8 m)
const SILL = 0.2, FLOOR = H0 + SILL; // vigas de asiento y piso de arriba
const UP_H = 2.4, PLATE = 0.2;      // alto del entramado y de la solera de arriba
const TOP = FLOOR + UP_H + PLATE;   // donde apoya el techo (5,6 m)
const RIDGE = TOP + 2.2;            // cumbrera
const EAVE = D / 2 + 0.4;           // alero
const KIND = { stone: 0, timber: 1, board: 1, plaster: 2, tile: 3 };
const DISPLACED = 0.4;              // m que se tiene que mover una pieza para contar como caída

export function createBreakHouse({ world, scene, heightAt }) {
  const [cx, cz] = BREAK_HOUSE.at, y0 = heightAt(cx, cz);
  const look = randomHouse(46, { style: 'mixta', floors: 2, roof: 'dos aguas' });   // los colores de una vecina
  const b = new Builder(46);
  // local (x al este, y arriba, z al sur, en m desde el centro de la planta) → constructor (z arriba)
  const B = (x, y, z) => [cx + x, -(cz + z), y0 + y];
  const span = (mat, [x0, y_0, z0], [x1, y1, z1], o = {}) => b.span(mat, B(x0, y_0, z0), B(x1, y1, z1), o);
  const member = (mat, a, c, w, h, n, o = {}) => b.member(mat, B(...a), B(...c), w, h, n, o);

  b.span('ground', B(-12, -1, -12), B(12, 0, 12), { fixed: true, role: 'ground' });

  // --- planta baja: hiladas de sillares, corridas media pieza, con puerta y ventanas y dinteles de madera ---
  // cada pared: a lo largo de 'x' o 'z', de s0 a s1, en `at` (la otra coordenada), con sus aberturas [a0, a1, c0, c1)
  const walls = [
    { along: 'x', s0: -W / 2, s1: W / 2, at: -D / 2 + T / 2, open: [[-0.6, 0.6, 0, 6], [-2.6, -1.8, 2, 5], [1.8, 2.6, 2, 5]] },
    { along: 'x', s0: -W / 2, s1: W / 2, at: D / 2 - T / 2, open: [[-2.2, -1.4, 2, 5], [1.4, 2.2, 2, 5]] },
    { along: 'z', s0: -D / 2 + T, s1: D / 2 - T, at: -W / 2 + T / 2, open: [[-0.4, 0.4, 2, 5]] },
    { along: 'z', s0: -D / 2 + T, s1: D / 2 - T, at: W / 2 - T / 2, open: [[-0.4, 0.4, 2, 5]] },
  ];
  const block = (wall, a0, a1, y_0, y1, mat, role) => (wall.along === 'x'
    ? span(mat, [a0, y_0, wall.at - T / 2], [a1, y1, wall.at + T / 2], { role })
    : span(mat, [wall.at - T / 2, y_0, a0], [wall.at + T / 2, y1, a1], { role }));
  for (const wall of walls) {
    for (let c = 0; c < COURSES; c++) {
      const y = c * CH, cut = [];
      for (const [a0, a1, c0, c1] of wall.open) {
        if (c >= c0 && c < c1) cut.push([a0, a1]);
        if (c === c1) { cut.push([a0 - 0.3, a1 + 0.3]); block(wall, a0 - 0.3, a1 + 0.3, y, y + CH, 'timber', 'lintel'); }
      }
      cut.sort((p, q) => p[0] - q[0]);
      // lo que queda de la hilada, en tramos sin aberturas; cada tramo partido en sillares
      let from = wall.s0;
      for (const [a0, a1] of [...cut, [wall.s1, wall.s1]]) {
        const marks = [from];
        for (let s = wall.s0 + (c % 2 ? BLOCK / 2 : BLOCK); s < a0; s += BLOCK) if (s > from + 0.25 && s < a0 - 0.25) marks.push(s);
        marks.push(a0);
        for (let k = 0; k + 1 < marks.length; k++) if (marks[k + 1] - marks[k] > 0.05) block(wall, marks[k], marks[k + 1], y, y + CH, 'stone', 'wall');
        from = Math.max(from, a1);
      }
    }
  }

  // --- piso de arriba: vigas de asiento sobre la piedra, viguetas, tablas ---
  const ring = (y, w, h, role) => {
    member('timber', [-W / 2, y, -D / 2 + w / 2], [W / 2, y, -D / 2 + w / 2], w, h, 3, { role });
    member('timber', [-W / 2, y, D / 2 - w / 2], [W / 2, y, D / 2 - w / 2], w, h, 3, { role });
    member('timber', [-W / 2 + w / 2, y, -D / 2 + w], [-W / 2 + w / 2, y, D / 2 - w], w, h, 2, { role });
    member('timber', [W / 2 - w / 2, y, -D / 2 + w], [W / 2 - w / 2, y, D / 2 - w], w, h, 2, { role });
  };
  ring(H0 + SILL / 2, T, SILL, 'sill');
  for (let x = -2.4; x <= 2.41; x += 1.2) member('timber', [x, H0 + SILL / 2, -D / 2 + T], [x, H0 + SILL / 2, D / 2 - T], 0.15, SILL, 2, { role: 'joist' });
  const strips = 5, inner = D - 2 * T;
  for (let k = 0; k < strips; k++) {
    const z0 = -D / 2 + T + (k * inner) / strips;
    span('board', [-W / 2 + T, FLOOR, z0], [W / 2 - T, FLOOR + 0.05, z0 + inner / strips], { role: 'floorboard' });
  }

  // --- entramado: postes sobre la viga de asiento, paneles de revoque entre ellos (con ventanas), solera arriba ---
  const P = 0.2, PANEL = 0.14;
  const frames = [
    { along: 'x', at: -D / 2 + T / 2, posts: [-W / 2 + P / 2, -2.0, -0.7, 0.7, 2.0, W / 2 - P / 2], windows: [1, 3] },
    { along: 'x', at: D / 2 - T / 2, posts: [-W / 2 + P / 2, -2.0, -0.7, 0.7, 2.0, W / 2 - P / 2], windows: [1, 3] },
    { along: 'z', at: -W / 2 + T / 2, posts: [-D / 2 + T + P / 2, -0.7, 0.7, D / 2 - T - P / 2], windows: [1] },
    { along: 'z', at: W / 2 - T / 2, posts: [-D / 2 + T + P / 2, -0.7, 0.7, D / 2 - T - P / 2], windows: [1] },
  ];
  const put = (f, a0, a1, y_0, y1, mat, role, thick) => (f.along === 'x'
    ? span(mat, [a0, y_0, f.at - thick / 2], [a1, y1, f.at + thick / 2], { role })
    : span(mat, [f.at - thick / 2, y_0, a0], [f.at + thick / 2, y1, a1], { role }));
  for (const f of frames) {
    f.posts.forEach((s) => put(f, s - P / 2, s + P / 2, FLOOR, FLOOR + UP_H, 'timber', 'post', P));
    for (let k = 0; k + 1 < f.posts.length; k++) {
      const a0 = f.posts[k] + P / 2, a1 = f.posts[k + 1] - P / 2;
      if (f.windows.includes(k)) {
        put(f, a0, a1, FLOOR, FLOOR + 0.9, 'plaster', 'panel', PANEL);
        put(f, a0, a1, FLOOR + 0.9, FLOOR + 1.0, 'timber', 'window sill', PANEL + 0.04);
        put(f, a0, a1, FLOOR + 1.9, FLOOR + 2.0, 'timber', 'window head', PANEL + 0.04);
        put(f, a0, a1, FLOOR + 2.0, FLOOR + UP_H, 'plaster', 'panel', PANEL);
      } else put(f, a0, a1, FLOOR, FLOOR + UP_H, 'plaster', 'panel', PANEL);
    }
  }
  ring(FLOOR + UP_H + PLATE / 2, 0.25, PLATE, 'plate');

  // --- techo: pendolones en los hastiales, cumbrera, cabios de a pares y tejas encima ---
  const GX = W / 2 - 0.125;   // línea de los hastiales (sobre la solera)
  for (const s of [-1, 1]) {
    span('timber', [s * GX - 0.1, TOP, -0.1], [s * GX + 0.1, RIDGE - 0.1, 0.1], { role: 'king post' });
    // hastial: hiladas de revoque que siguen la pendiente, partidas por el pendolón
    for (let y = TOP; y < RIDGE - 0.5; y += 0.4) {
      const half = ((RIDGE - (y + 0.4)) / (RIDGE - TOP)) * (D / 2 - 0.125);
      if (half < 0.3) break;
      for (const side of [-1, 1]) span('plaster', [s * GX - PANEL / 2, y, side * 0.1], [s * GX + PANEL / 2, y + 0.4, side * half], { role: 'gable' });
    }
  }
  member('timber', [-W / 2 - 0.3, RIDGE, 0], [W / 2 + 0.3, RIDGE, 0], 0.2, 0.2, 3, { role: 'ridge' });
  const slope = Math.atan2(RIDGE - 0.1 - (TOP + 0.075), D / 2 - 0.125);
  const rafterY = (z) => TOP + 0.075 + (D / 2 - 0.125 - Math.abs(z)) * Math.tan(slope);
  const rafters = { [-1]: [], [1]: [] };
  for (const x of [-W / 2 + 0.35, -2.0, -0.7, 0.7, 2.0, W / 2 - 0.35]) {
    for (const s of [-1, 1]) {
      const eave = [x, rafterY(EAVE), s * EAVE], top = [x, rafterY(0.11), s * 0.11];
      const ids = member('timber', eave, top, 0.12, 0.15, 2, { role: 'rafter', up: [0, -s * Math.sin(slope), Math.cos(slope)] });
      // apoya en la solera y en la cumbrera
      b.weldToAny(ids[0], B(x, TOP, s * (D / 2 - 0.125)), 0.12);
      b.weldToAny(ids[1], B(x, RIDGE - 0.1, 0), 0.12);
      rafters[s].push({ x, ids });
    }
  }
  const ROWS = 4, COLS = 6, X0 = -W / 2 - 0.2, X1 = W / 2 + 0.2, run = EAVE - 0.11;
  for (const s of [-1, 1]) {
    // la normal de este faldón, en el constructor (z arriba, y = -z local)
    const n = [0, -s * Math.sin(slope), Math.cos(slope)];
    for (let r = 0; r < ROWS; r++) {
      const zMid = s * (EAVE - ((r + 0.5) * run) / ROWS), along = run / ROWS / Math.cos(slope);
      for (let c = 0; c < COLS; c++) {
        const xa = X0 + (c * (X1 - X0)) / COLS, xb = X0 + ((c + 1) * (X1 - X0)) / COLS, xm = (xa + xb) / 2;
        const lift = 0.075 + 0.03;   // encima del cabio
        const center = B(xm, rafterY(zMid) + lift * Math.cos(slope), zMid + s * lift * Math.sin(slope));
        const id = b.box('tile', center, [xb - xa - 0.01, along - 0.01, 0.06], { rot: frame([1, 0, 0], n), role: 'tile' });
        for (const raf of rafters[s]) {
          if (raf.x < xa || raf.x > xb) continue;
          b.weld(id, raf.ids[r < ROWS / 2 ? 0 : 1], B(raf.x, rafterY(zMid) + 0.075 * Math.cos(slope), zMid));
        }
      }
    }
  }
  b.autoWeld();

  const structure = Structure.build(world, b, { strength: 1, density: 1, friction: 1 });

  // --- dibujo: una sola malla instanciada con el material pintado, en coordenadas de cada pieza ---
  const live = b.pieces.map((p, i) => i).filter((i) => !b.pieces[i].fixed);
  const n = live.length;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), createPieceMaterial(), n);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const aSize = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  const aPiece = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);   // material, semilla, grieta, polvo
  aPiece.setUsage(THREE.DynamicDrawUsage);
  mesh.geometry.setAttribute('aSize', aSize);
  mesh.geometry.setAttribute('aPiece', aPiece);
  const color = new THREE.Color(), rest = [];
  live.forEach((pi, k) => {
    const p = b.pieces[pi];
    // el tamaño va en ejes de la pieza: el constructor tiene z arriba y la escena y arriba (se ve girada en structure)
    aSize.setXYZ(k, p.size[0], p.size[1], p.size[2]);
    const base = { stone: look.stone, timber: look.wood, board: look.wood, plaster: look.plaster, tile: look.tile }[p.mat] ?? [1, 1, 1];
    color.setRGB(...base).multiplyScalar(0.9 + 0.2 * p.seed);
    mesh.setColorAt(k, color);
    aPiece.setXYZW(k, KIND[p.mat] ?? 0, p.seed, 0, 0);
    rest.push(null);
  });
  mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  const dust = createDustClouds(scene);
  const balls = createBodyDraw(scene, new THREE.SphereGeometry(1, 16, 12), 16, new THREE.MeshLambertMaterial({ color: 0x2b2826 }));

  const crack = new Float32Array(n), coat = new Float32Array(n), slot = new Map(live.map((pi, k) => [pi, k]));
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3();
  const tint = new THREE.Color();
  let state = 'entera', fallen = 0;

  world.onBreak((j) => {
    const w = structure.markBroken(j);
    if (w < 0) return;
    const { a, b: c } = structure.welds[w];
    for (const pi of [a, c]) { const k = slot.get(pi); if (k != null) crack[k] = Math.min(1, crack[k] + 0.45); }
    // la nube sale de entre las dos piezas, del color de la más blanda
    const A = structure.bodies[a], C = structure.bodies[c];
    const at = new THREE.Vector3();
    if (A?.alive && C?.alive) at.fromArray(A.position).add(pos.fromArray(C.position)).multiplyScalar(0.5);
    else if (A?.alive || C?.alive) at.fromArray((A?.alive ? A : C).position);
    else return;
    const soft = MATS[b.pieces[a].mat].hardness <= MATS[b.pieces[c].mat].hardness ? b.pieces[a].mat : b.pieces[c].mat;
    dust.puff(at, tint.set(MATS[soft].dust), b.pieces[a].mat === 'stone' || b.pieces[c].mat === 'stone' ? 1.2 : 0.8);
  });

  return {
    structure,
    mesh,
    get state() { return state; },
    /** Cuántas piezas se cayeron (de las que no son el piso). */
    get fallen() { return fallen; },
    get pieces() { return n; },
    solids: live.map((pi) => ({ body: structure.bodies[pi], size: b.pieces[pi].size })),
    center: new THREE.Vector3(cx, y0 + 2.5, cz),
    async settle() { while (!structure.settle(6)) await world.read(); live.forEach((pi, k) => { rest[k] = new THREE.Vector3().fromArray(structure.bodies[pi].position); }); },
    /** Una bala de cañón de prueba (la usan el chequeo y la tecla B con ?test): de `from` hacia `to`. */
    fire(from, to, speed = 35) {
      const v = new THREE.Vector3().subVectors(to, from).normalize().multiplyScalar(speed);
      const ball = world.addSphere({ radius: 0.45, density: 7.8, position: from.toArray(), velocity: v.toArray() });
      if (ball) balls.add(ball, [0.45, 0.45, 0.45], 0xffffff);
    },
    /** LG2: un golpe fuerte en `at`: raja las piezas a menos de `radius` m (más, cuanto más cerca) y les saca polvo. Solo se ve: no corta soldaduras. */
    crackAt(at, radius) {
      let puffs = 0;
      live.forEach((pi, k) => {
        const body = structure.bodies[pi];
        if (!body?.alive) return;
        const near = 1 - pos.fromArray(body.position).distanceTo(at) / (radius + 1);
        if (near <= 0) return;
        crack[k] = Math.min(1, crack[k] + 0.25 + 0.75 * near);
        if (puffs < 10 && Math.random() < 0.3) { puffs++; dust.puff(pos, tint.set(MATS[b.pieces[pi].mat].dust), 0.6 + 0.5 * near); }
      });
    },
    update(dt) {
      fallen = 0;
      live.forEach((pi, k) => {
        const body = structure.bodies[pi];
        if (!body?.alive) { mesh.setMatrixAt(k, m.makeScale(0, 0, 0)); fallen++; return; }
        pos.fromArray(body.position);
        mesh.setMatrixAt(k, m.compose(pos, q.fromArray(body.rotation), size.fromArray(b.pieces[pi].size)));
        const down = rest[k] && pos.distanceTo(rest[k]) > DISPLACED;
        if (down) fallen++;
        // lo caído se cubre de polvo en un segundo; las grietas no se cierran
        coat[k] += ((down ? 1 : 0) - coat[k]) * Math.min(1, dt * (down ? 1.2 : 0));
        aPiece.setZ(k, crack[k]);
        aPiece.setW(k, coat[k]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      aPiece.needsUpdate = true;
      state = structure.broken === 0 ? 'entera' : fallen < n * 0.25 ? 'dañada' : 'derrumbada';
      balls.draw();
      dust.update(dt);
    },
  };

}

/**
 * El material de las piezas: el pintado de las casas (luz, niebla y bruma iguales), pero el dibujo va en coordenadas de
 * la pieza, así se mueve con ella al caer. Sillares con el borde de la junta, madera con veta a lo largo, revoque liso,
 * tejas en hileras. `aPiece.z` raja la pieza (grietas oscuras que crecen); `aPiece.w` la cubre de polvo.
 */
function createPieceMaterial() {
  return createPaint({
    extra: (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aSize; attribute vec4 aPiece; varying vec3 vLoc; varying vec3 vLN; varying vec3 vHalf; varying vec4 vPiece;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLoc = position * aSize; vHalf = aSize * 0.5; vLN = normal; vPiece = aPiece;');
      shader.fragmentShader = shader.fragmentShader
        // (después de #include <common>, donde el pintado puso sus funciones)
        .replace('#include <dithering_pars_fragment>', `#include <dithering_pars_fragment>
          varying vec3 vLoc; varying vec3 vLN; varying vec3 vHalf; varying vec4 vPiece;
          vec3 pieceColor(vec3 base) {
            vec3 n = normalize(vLN), a = abs(n);
            // las dos coordenadas de la cara, y cuánto falta a cada borde
            vec2 q = a.x > 0.5 ? vLoc.yz : a.y > 0.5 ? vLoc.xz : vLoc.xy;
            vec2 h = a.x > 0.5 ? vHalf.yz : a.y > 0.5 ? vHalf.xz : vHalf.xy;
            vec2 e = h - abs(q);
            float edge = 1.0 - smoothstep(0.0, 0.035, min(e.x, e.y));
            float kind = vPiece.x, seed = vPiece.y;
            float grain = pNoise(q * 3.0 + seed * 17.0);
            vec3 c;
            if (kind < 0.5) {                                       // sillar: piedra con la junta en el borde
              c = vec3(0.42, 0.39, 0.36) * (0.8 + 0.25 * seed) * (0.88 + 0.24 * grain) * (1.0 - 0.55 * edge);
            } else if (kind < 1.5) {                                // madera: veta a lo largo de la pieza
              float L = max(vHalf.x, max(vHalf.y, vHalf.z));
              float u = vHalf.x == L ? vLoc.x : vHalf.y == L ? vLoc.y : vLoc.z;
              float across = vHalf.x == L ? (a.y > 0.5 ? vLoc.z : vLoc.y) : vHalf.y == L ? (a.x > 0.5 ? vLoc.z : vLoc.x) : (a.x > 0.5 ? vLoc.y : vLoc.x);
              float vein = pNoise(vec2(across * 40.0 + seed * 9.0, u * 1.2));
              c = vec3(0.4, 0.28, 0.18) * (0.75 + 0.3 * seed) * (0.75 + 0.35 * vein) * (1.0 - 0.45 * edge);
            } else if (kind < 2.5) {                                // revoque
              c = vec3(0.2, 0.19, 0.18) * (0.85 + 0.15 * pNoise(q * 1.5 + seed * 5.0)) * (0.92 + 0.12 * grain) * (1.0 - 0.3 * edge);
            } else {                                                // tejas: hileras de 0,25 × 0,3 en la cara de arriba
              vec2 k = a.z > 0.5 ? pCourses(vLoc.xy + vec2(seed * 3.0, 0.0), 0.25, 0.3, 0.02) : vec2(edge, seed);
              float lip = a.z > 0.5 ? smoothstep(0.65, 1.0, 1.0 - fract(vLoc.y / 0.3)) : 0.0;
              c = vec3(0.42, 0.2, 0.14) * (0.75 + 0.4 * k.y) * (1.0 - 0.55 * k.x) * (1.0 - 0.35 * lip);
            }
            c *= base;
            // grietas: líneas finas y quebradas que aparecen y se abren con el daño
            float d = vPiece.z;
            if (d > 0.01) {
              float l1 = abs(pNoise(q * 2.3 + seed * 31.0) - 0.5), l2 = abs(pNoise(q * 5.1 - seed * 13.0) - 0.5);
              float w = 0.012 + 0.045 * d;
              float cr = max(1.0 - smoothstep(0.0, w, l1), (1.0 - smoothstep(0.0, w * 0.7, l2)) * step(0.5, d));
              cr *= smoothstep(0.72 - 0.5 * d, 0.8 - 0.5 * d, pNoise(q * 0.8 + seed * 7.0));   // solo en parte de la pieza
              c *= (1.0 - 0.18 * d) * (1.0 - 0.88 * cr * smoothstep(0.0, 0.3, d));
            }
            // polvo encima de lo caído (más en lo que mira arriba)
            float dust = vPiece.w * (0.55 + 0.35 * smoothstep(-0.2, 0.8, normalize(vWNrm).y)) * (0.8 + 0.4 * grain);
            return mix(c, vec3(0.34, 0.32, 0.29) * (0.9 + 0.2 * grain), clamp(dust, 0.0, 0.85));
          }`)
        .replace('diffuseColor.rgb = paint(vMat, diffuseColor.rgb, vWPos, PAINT_NORMAL);', 'diffuseColor.rgb = pieceColor(diffuseColor.rgb);');
    },
  });
}

/**
 * Nubes de polvo: bultos blandos (esferas con el borde que se desvanece y ruido que se mueve adentro) que se abren,
 * suben un poco y se asientan. Sin texturas ni sprites. A lo sumo MAX a la vez; las que salen pegadas a una reciente se
 * suman a esa.
 */
function createDustClouds(scene) {
  const MAX = 48, LIFE = 3.2;
  const geometry = new THREE.IcosahedronGeometry(1, 3);
  const aCloud = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);   // vida (0-1), semilla, fuerza, -
  geometry.setAttribute('aCloud', aCloud);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      attribute vec4 aCloud; varying vec4 vCloud; varying vec3 vN; varying vec3 vView; varying vec3 vP; varying vec3 vColor;
      void main() {
        vCloud = aCloud; vColor = instanceColor; vP = position;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vView = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime; varying vec4 vCloud; varying vec3 vN; varying vec3 vView; varying vec3 vP; varying vec3 vColor;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), u.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), u.x), u.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), u.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), u.x), u.y), u.z); }
      void main() {
        float life = vCloud.x;
        float core = pow(max(dot(normalize(vN), vView), 0.0), 1.6);        // espeso en el medio, nada en el borde
        vec3 p = vP * 1.7 + vec3(vCloud.y * 20.0, -uTime * 0.35, 0.0);
        float wisp = smoothstep(0.25, 0.85, n3(p) * 0.65 + n3(p * 2.3) * 0.35);
        float a = core * wisp * vCloud.z * (1.0 - smoothstep(0.35, 1.0, life)) * smoothstep(0.0, 0.06, life) * 0.55;
        gl_FragColor = vec4(vColor * (0.85 + 0.3 * wisp), a);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  mesh.frustumCulled = false;
  mesh.count = MAX;
  scene.add(mesh);
  const clouds = Array.from({ length: MAX }, () => ({ t: LIFE, at: new THREE.Vector3(), size: 1, k: 0, seed: Math.random() }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let time = 0, next = 0;
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
  return {
    puff(at, color, size = 1) {
      // pegada a una que recién salió: la engorda en vez de sumar otra
      for (const c of clouds) if (c.t < 0.4 && c.at.distanceTo(at) < 0.9) { c.k = Math.min(1.6, c.k + 0.25); c.size = Math.min(2.4, c.size + 0.15); return; }
      const i = next++ % MAX, c = clouds[i];
      Object.assign(c, { t: 0, size, k: 1, seed: Math.random() });
      c.at.copy(at);
      mesh.setColorAt(i, color);
      mesh.instanceColor.needsUpdate = true;
    },
    update(dt) {
      time += dt;
      material.uniforms.uTime.value = time;
      clouds.forEach((c, i) => {
        c.t += dt;
        const life = Math.min(1, c.t / LIFE);
        if (life >= 1) { mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); aCloud.setXYZW(i, 1, c.seed, 0, 0); return; }
        // se abre rápido y sigue creciendo despacio; sube un poco y después se asienta
        const grow = c.size * (0.5 + 1.6 * (1 - Math.exp(-c.t * 2.2)) + 0.25 * c.t);
        p.copy(c.at).y += 0.5 * (1 - Math.exp(-c.t * 1.5)) - 0.12 * c.t;
        mesh.setMatrixAt(i, m.compose(p, q, s.set(grow, grow * 0.75, grow)));
        aCloud.setXYZW(i, life, c.seed, c.k, 0);
      });
      mesh.instanceMatrix.needsUpdate = true;
      aCloud.needsUpdate = true;
    },
  };
}
