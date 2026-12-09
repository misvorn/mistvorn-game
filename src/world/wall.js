// La muralla, las 8 puertas y los puentes de Luthadel (W24, con el plano de los libros en L61), de scripts/main.gd (_build_wall, _water_gate y
// _build_port_and_bridges). Tramos de 12 m de distinta altura (con almenas, alguno roto), torres en cada vértice y cada
// ~55 m, portones con dos torres y un dintel, y los pasos del río con arco, torres y rejas de hierro. Los puentes van donde
// una avenida, calle o camino de puerta cruza el río. Todo con cajas y color por vértice, en una malla que el jugador no
// atraviesa (las puertas y el cauce quedan abiertos: se pasa por las puertas y se nada o cruza por los puentes).
//   wallPlan()   las piezas como números, sin THREE (se mide en node)      createWall({ scene, heightAt })
// shortcut: cajas y cilindros en vez de los modelos de assets/luthadel/muralla; sin portones con hojas, sin el muelle de
// la dársena ni las barcas (la dársena es del barrio, no de la muralla).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gates, mainStreets } from './city-plan.js';
import { CANAL, CANAL_WIDTH, RIVER, WALL, riverWidthAt } from './ground.js';
import { rng } from './city-plan.js';

export const PIECE = 12, GATE_HALF = 14, THICK = 3;
const HEIGHTS = [14, 10, 16, 13, 15, 9];

const hit = (a, b, c, d) => {   // cruce de los segmentos ab y cd, o null
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
};

/** Las piezas: { pieces: [{ x, z, yaw, h, kind }], towers: [{ x, z, round, tall, broken }], gates: [{ x, z, yaw }], waterGates, bridges }. */
export function wallPlan() {
  const r = rng(1212), pieces = [], towers = [], gateList = [], waterGates = [];
  // (una puerta cerca de un vértice abre también el tramo de al lado: nada de muro ni torre en su hueco)
  const nearGate = (x, z, m) => gates().some((g) => Math.hypot(x - g.x, z - g.z) < GATE_HALF + m);
  const n = WALL.length;
  for (let i = 0; i < n; i++) {
    const a = WALL[i], b = WALL[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, yaw = Math.atan2(-dz, dx);
    const gaps = [];
    // (L61: la puerta va en el punto de la muralla más cercano al del plano, gates() de city-plan.js)
    gates().forEach((g, gi) => { if (g.seg === i) gaps.push([Math.hypot(g.x - a[0], g.z - a[1]), GATE_HALF, 'gate', gi]); });
    for (let k = 0; k + 1 < RIVER.length; k++) {
      const p = hit(a, b, RIVER[k], RIVER[k + 1]);
      if (p) gaps.push([Math.hypot(p[0] - a[0], p[1] - a[1]), riverWidthAt(...p) / 2 + 3, 'river', -1]);
    }
    const count = Math.ceil(len / PIECE);
    for (let k = 0; k < count; k++) {
      const x = (k + 0.5) * len / count;
      if (gaps.some((g) => Math.abs(x - g[0]) < g[1] + PIECE * 0.4) || nearGate(a[0] + dx * x, a[1] + dz * x, PIECE * 0.4)) continue;
      const h = HEIGHTS[Math.floor(r() * HEIGHTS.length)];
      pieces.push({ x: a[0] + dx * x, z: a[1] + dz * x, yaw, len: len / count + 0.1, h, broken: h === 9 });
    }
    if (!nearGate(a[0], a[1], 4)) towers.push({ x: a[0], z: a[1], round: i % 3 !== 1, tall: 20, broken: false });
    const nt = Math.floor(len / 55);
    for (let k = 1; k <= nt; k++) {
      const x = len * k / (nt + 1);
      if (gaps.some((g) => Math.abs(x - g[0]) < g[1] + 12) || nearGate(a[0] + dx * x, a[1] + dz * x, 12)) continue;
      towers.push({ x: a[0] + dx * x, z: a[1] + dz * x, round: r() < 0.5, tall: 19, broken: r() < 0.15 });
    }
    for (const g of gaps) {
      const c = [a[0] + dx * g[0], a[1] + dz * g[0]];
      if (g[2] === 'gate') {
        gateList.push({ x: c[0], z: c[1], yaw, dx, dz });
        for (const s of [-1, 1]) towers.push({ x: c[0] + dx * s * (GATE_HALF - 2), z: c[1] + dz * s * (GATE_HALF - 2), round: false, tall: 22, broken: false });
      } else {
        waterGates.push({ x: c[0], z: c[1], yaw, dx, dz, width: g[1] * 2 });
        for (const s of [-1, 1]) towers.push({ x: c[0] + dx * s * (g[1] + 5), z: c[1] + dz * s * (g[1] + 5), round: false, tall: 20, broken: false });
      }
    }
  }
  // puentes: donde una calle o el camino de una puerta (120 m hacia afuera) cruza el río
  const lines = [];
  for (const line of mainStreets()) for (let i = 0; i + 1 < line.length; i++) lines.push([line[i], line[i + 1]]);
  for (const g of gates()) lines.push([[g.x, g.z], [g.x + g.nx * 120, g.z + g.nz * 120]]);
  const bridges = [];
  for (const [a, b] of lines) {
    for (const [water, wide] of [[RIVER, riverWidthAt], [CANAL, () => CANAL_WIDTH]]) {   // (L61: también sobre el Canal del Lord)
      for (let k = 0; k + 1 < water.length; k++) {
        const p = hit(a, b, water[k], water[k + 1]);
        if (!p || bridges.some((q) => Math.hypot(q.x - p[0], q.z - p[1]) < 12)) continue;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        bridges.push({ x: p[0], z: p[1], dx: (b[0] - a[0]) / len, dz: (b[1] - a[1]) / len, width: wide(...p) });
      }
    }
  }
  return { pieces, towers, gates: gateList, waterGates, bridges };
}

export function createWall({ scene, heightAt }) {
  const plan = wallPlan(), parts = [], c = new THREE.Color(), r = rng(77);
  const add = (g, color, x, y, z, ry = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.rotateY(ry).translate(x, y, z);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  };
  /** Caja con el largo a lo largo de `yaw` (el giro de atan2(-dz, dx)), apoyada desde y0 hasta y1. */
  const box = (len, y0, y1, thick, color, x, z, yaw, off = 0) => {
    const s = Math.sin(yaw), co = Math.cos(yaw);   // (el lado "hacia afuera" es la perpendicular)
    add(new THREE.BoxGeometry(len, y1 - y0, thick), color, x + s * off, (y0 + y1) / 2, z + co * off, yaw);
  };
  const tone = () => c.setHSL(0.09, 0.08, 0.36 + r() * 0.1).getStyle();

  for (const p of plan.pieces) {
    const base = Math.min(heightAt(p.x, p.z), heightAt(p.x + Math.cos(p.yaw) * 6, p.z - Math.sin(p.yaw) * 6), heightAt(p.x - Math.cos(p.yaw) * 6, p.z + Math.sin(p.yaw) * 6)) - 2;
    box(p.len, base, base + 2 + p.h, THICK, tone(), p.x, p.z, p.yaw);
    for (let m = -p.len / 2 + 1.2; m < p.len / 2 - 0.6; m += 2.4) {   // almenas (al revés si se rompió)
      if (p.broken && m > -1 && m < 3) continue;
      const mx = p.x + Math.cos(p.yaw) * m, mz = p.z - Math.sin(p.yaw) * m;
      box(1.2, base + 2 + p.h, base + 3.6 + p.h, THICK, tone(), mx, mz, p.yaw);
    }
  }
  for (const t of plan.towers) {
    const base = heightAt(t.x, t.z) - 2, top = base + 2 + t.tall - (t.broken ? 4 : 0);
    if (t.round) {
      const g = new THREE.CylinderGeometry(4.5, 5, top - base, 12);
      add(g, tone(), t.x, (base + top) / 2, t.z);
      add(new THREE.CylinderGeometry(5.3, 5.3, 1.4, 12), tone(), t.x, top + 0.7, t.z);
    } else {
      add(new THREE.BoxGeometry(8, top - base, 8), tone(), t.x, (base + top) / 2, t.z);
      add(new THREE.BoxGeometry(8.8, 1.4, 8.8), tone(), t.x, top + 0.7, t.z);
    }
  }
  for (const g of plan.gates) {   // el portón: un dintel entre las dos torres, alto (se pasa por abajo)
    const base = heightAt(g.x, g.z);
    box(2 * (GATE_HALF - 2) - 8, base + 9, base + 13, THICK + 0.6, '#7a7366', g.x, g.z, g.yaw);
  }
  for (const w of plan.waterGates) {   // el paso del río: arco (dintel) y rejas de hierro, de las que se cuelga el acero
    const base = heightAt(w.x + w.dx * (w.width / 2 + 8), w.z + w.dz * (w.width / 2 + 8));
    box(w.width, base + 6, base + 14, 4, '#7a7366', w.x, w.z, w.yaw);
    const n = Math.round(w.width / 0.6);
    for (let k = 0; k <= n; k++) {
      const o = -w.width / 2 + w.width * k / n;
      add(new THREE.BoxGeometry(0.14, 9, 0.14), '#2a2724', w.x + w.dx * o, base + 1.5, w.z + w.dz * o);
    }
    for (const y of [-1, 2, 5]) box(w.width, base + y, base + y + 0.14, 0.16, '#2a2724', w.x, w.z, w.yaw);
  }
  // puentes: losa de piedra a la altura de las orillas, con barandas y pilares
  for (const b of plan.bridges) {
    const len = b.width + 12, yaw = Math.atan2(-b.dz, b.dx), e = len / 2 + 3;
    const top = (heightAt(b.x + b.dx * e, b.z + b.dz * e) + heightAt(b.x - b.dx * e, b.z - b.dz * e)) / 2;
    box(len, top - 1, top, 8, '#9a9486', b.x, b.z, yaw);
    for (const s of [-1, 1]) box(len, top, top + 1, 0.4, '#8a8478', b.x, b.z, yaw, s * 3.8);
    for (const o of b.width > 20 ? [-8, 0, 8] : [0]) add(new THREE.BoxGeometry(1.5, 8, 6), '#8a8478', b.x + b.dx * o, top - 5, b.z + b.dz * o, yaw);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, plan, meshes: [mesh] };
}
