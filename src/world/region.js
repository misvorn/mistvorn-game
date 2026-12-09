// Las afueras de Luthadel (L66, de docs/mundo/region.md, comprimidas al ±1,5 km del mundo): la calzada imperial desde la
// Puerta del Hierro hasta Fellise con el camino alomántico al lado (barras de bronce en línea recta, anclas para el acero),
// Fellise (casas blancas, álamos y la Mansión Renoux), los Pozos de Hathsin (el campo de presos, el desfiladero que baja y la
// cuenca con las cuevas de cristales; el suelo lo cava ground.js), tres plantaciones skaa (la del sur es la aldea de
// village.js, con sus campos), el camino del norte desde la Puerta del Acero y el ramal a los Pozos.
//   const region = createRegion({ scene, heightAt, registry });  → { meshes, roads, rods, fellise, hathsin, plantations, stats }
// shortcut: las casas de Fellise son bloques macizos con techo (solo la Mansión Renoux y las casas de las plantaciones se
// entran, huecas); sin gente ni animales (L67); los caminos son cintas sobre el suelo, sin colisión.
import * as THREE from 'three';
import { createKit } from './prop-kit.js';
import { createLocal } from './local-kit.js';
import { gates, rng } from './city-plan.js';
import { HATHSIN, hathsinDepth } from './ground.js';
import { CENTER as SOUTH } from './village.js';

export const FELLISE = { x: -1300, z: 200 };
export const MANSION = { x: FELLISE.x + 25, z: FELLISE.z - 105, w: 30, d: 22 };
export const PLANTATIONS = [{ name: 'Plantación del Sur (la aldea)', x: SOUTH[0], z: SOUTH[1], south: true }, { name: 'Plantación de Lord Tresting', x: 700, z: -850 }, { name: 'Plantación del Oeste', x: -500, z: 760 }];
export const CAMP = { x: -985, z: -835 };
export const NORTH_END = [-330, -1430];
const BRONZE_STEP = 25;

/** Un camino: puntos [x, z] que siguen el terreno cada ~6 m (las curvas se suavizan). */
function sample(points, step = 6) {
  const out = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  out.push(points[points.length - 1]);
  return out;
}

export function createRegion({ scene, heightAt, registry = null }) {
  const t0 = performance.now(), kit = createKit(heightAt), r = rng(6666), stats = { houses: 0, trees: 0, huts: 0, tris: 0, ms: 0 };
  const G = gates(), hierro = G[2], acero = G[3];
  const out = (g, d) => [g.x + g.nx * d, g.z + g.nz * d];

  // --- caminos: cintas pegadas al suelo ---
  const roads = {
    calzada: [out(hierro, 24), [-760, 120], [-900, 118], [-1040, 150], [-1170, 185], [FELLISE.x + 100, FELLISE.z]],
    norte: [out(acero, 24), [-330, -420], [-335, -800], [-330, -1130], NORTH_END],
    pozos: [[-335, -790], [-560, -800], [-780, -815], [CAMP.x + 20, CAMP.z - 5]],
    sur: [[-20, 790], [-20, 740], [-30, 640]],
  };
  const ribbon = (pts, width, color, lift = 0.14) => {
    const s = sample(pts), pos = [], idx = [], col = [], c = new THREE.Color(color);
    s.forEach(([x, z], i) => {
      const [nx, nz] = s[Math.min(i + 1, s.length - 1)], [px, pz] = s[Math.max(i - 1, 0)];
      let dx = nx - px, dz = nz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      for (const side of [-1, 1]) { const wx = x - dz * side * width / 2, wz = z + dx * side * width / 2; pos.push(wx, heightAt(wx, wz) + lift, wz); col.push(c.r, c.g, c.b); }
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.receiveShadow = true; scene.add(m);
    return m;
  };
  const roadMeshes = [ribbon(roads.calzada, 9, '#6b6558'), ribbon(roads.norte, 6, '#5f5a4e'), ribbon(roads.pozos, 5, '#5a5448'), ribbon(roads.sur, 5, '#5a5448')];

  // el camino alomántico: una línea recta paralela a la calzada, con barras de bronce clavadas cada 25 m (anclas para el acero)
  const A = roads.calzada[0], B = roads.calzada[roads.calzada.length - 1], dirx = B[0] - A[0], dirz = B[1] - A[1], len = Math.hypot(dirx, dirz), ux = dirx / len, uz = dirz / len;
  const rods = [];
  for (let d = 40; d < len - 60; d += BRONZE_STEP) {
    const x = A[0] + ux * d - uz * 16, z = A[1] + uz * d + ux * 16;   // 16 m al sur de la línea recta
    kit.cyl(0.14, 0.14, 3.4, '#a0743a', x, z, -0.2, 6);
    rods.push(registry?.addFixed(new THREE.Vector3(x, heightAt(x, z) + 2.4, z), 'barra de bronce', 'steel') ?? [x, z]);
  }
  ribbon([[A[0] - uz * 16, A[1] + ux * 16], [B[0] - uz * 16, B[1] + ux * 16]], 1.6, '#4a4034', 0.12);

  // --- un techo a dos aguas sobre una caja, un álamo, una choza ---
  const prism = (w, l, y, color, x, z, ry) => { const rad = w / Math.sqrt(3); kit.put(kit.solid, new THREE.CylinderGeometry(rad, rad, l, 3).rotateX(-Math.PI / 2), color, x, y + rad / 2, z, ry); };
  const house = (x, z, w, d, h, ry, wall, roof) => {
    const y = heightAt(x, z);
    kit.box(w, h + 1, d, wall, x, z, ry, -1);
    kit.put(kit.solid, new THREE.CylinderGeometry(w * 0.62 / Math.sqrt(3) * 1.5, w * 0.62 / Math.sqrt(3) * 1.5, d + 1.2, 3).rotateX(-Math.PI / 2), roof, x, y + h + 0.5, z, ry);
    stats.houses++;
  };
  const aspen = (x, z) => {
    const h = 5 + r() * 3;
    kit.cyl(0.22, 0.18, h, '#d8d3c6', x, z, 0, 6);
    kit.put(kit.solid, new THREE.IcosahedronGeometry(2.2 + r(), 0), r() < 0.5 ? '#b8962a' : '#c9a63a', x, heightAt(x, z) + h + 0.8, z);
    stats.trees++;
  };

  // --- Fellise ---
  const F = FELLISE, white = ['#e8e4da', '#ddd8cb', '#f0ece2'], roofs = ['#6a3a30', '#4a4540', '#7a4a38'];
  for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 1; gz++) {
    if (gx === 0 && gz === 0) continue;   // la plaza
    for (const sx of [-1, 1]) {
      const x = F.x + gx * 30 + sx * 7.5 + (r() - 0.5) * 2, z = F.z + gz * 28 + (r() - 0.5) * 3;
      if (r() < 0.12) continue;
      house(x, z, 8 + r() * 3, 8 + r() * 3, 4.5 + r() * 2, 0, white[Math.floor(r() * 3)], roofs[Math.floor(r() * 3)]);
    }
  }
  for (let gx = -3; gx <= 3; gx++) for (let gz = -3; gz <= 2; gz++) if (r() < 0.55) aspen(F.x + gx * 30 - 15 + (r() - 0.5) * 4, F.z + gz * 28 - 14 + (r() - 0.5) * 4);
  kit.cyl(3, 3, 0.8, '#d8d3c6', F.x, F.z, 0, 20); kit.cyl(0.5, 0.4, 2.6, '#d8d3c6', F.x, F.z, 0, 10);   // la fuente de la plaza
  for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) aspen(F.x + dx, F.z + dz);

  // --- la Mansión Renoux: de granito blanco, con la puerta al sur y tres salas (hueca) ---
  const M = MANSION, mk = createLocal({ x: M.x, z: M.z, yaw: 0, y0: heightAt(M.x, M.z) }), hw = M.w / 2, hd = M.d / 2, wcol = '#ece8de';
  mk.wall(-hw, -hd, hw, -hd, -1, 8.5, 0.9, wcol); mk.wall(-hw, -hd, -hw, hd, -1, 8.5, 0.9, wcol); mk.wall(hw, -hd, hw, hd, -1, 8.5, 0.9, wcol);
  mk.wall(-hw, hd, hw, hd, -1, 8.5, 0.9, wcol, [[hw - 2, hw + 2, 4.2]]);
  mk.wall(-5, -hd, -5, hd, 0, 3.6, 0.5, '#d8d3c6', [[8, 11, 2.8]]); mk.wall(5, -hd, 5, hd, 0, 3.6, 0.5, '#d8d3c6', [[8, 11, 2.8]]);
  mk.span(-hw, 3.6, -hd, hw, 4.0, hd, '#8a7a5a');
  mk.gable(-hw - 1, -hd - 1, hw + 1, hd + 1, 8.5, 5, '#4a4540', true);
  for (const sx of [-1, 1]) mk.span(sx * (hw + 1) - 0.5, -1, hd + 0.5, sx * (hw + 1) + 0.5, 6, hd + 1.5, '#d8d3c6');   // (las columnas del frente)
  const meshes = [...kit.build(scene), ...mk.build(scene)];

  // --- plantaciones skaa: la casa del señor (hueca no: de una pieza), chozas, torre del capataz y los campos ---
  const fields = [];
  const field = (x, z, w, d, ry, color) => { kit.box(w, 0.1, d, color, x, z, ry, 0.02); };
  const plantation = (P) => {
    const k2 = createKit(heightAt);
    if (!P.south) {
      const lord = createLocal({ x: P.x, z: P.z, yaw: 0, y0: heightAt(P.x, P.z) });
      lord.wall(-8, -6, 8, -6, -1, 5, 0.6, '#d8cfc4', [[6.5, 9.5, 3.4]]); lord.wall(-8, 6, 8, 6, -1, 5, 0.6, '#d8cfc4');
      lord.wall(-8, -6, -8, 6, -1, 5, 0.6, '#d8cfc4'); lord.wall(8, -6, 8, 6, -1, 5, 0.6, '#d8cfc4');
      lord.span(-8, 3.4, -6, 8, 3.7, 6, '#8a7a5a'); lord.gable(-9, -7, 9, 7, 5, 3.4, '#5a3a30', true);
      meshes.push(...lord.build(scene));
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 2 * i / 9, x = P.x + Math.cos(a) * 26, z = P.z + Math.sin(a) * 26;
        k2.box(4.2, 2.4, 4.2, '#5a4a3a', x, z, a, -0.5); k2.put(k2.solid, new THREE.CylinderGeometry(2.6 / Math.sqrt(3) * 1.5, 2.6 / Math.sqrt(3) * 1.5, 5, 3).rotateX(-Math.PI / 2), '#4a3a2a', x, heightAt(x, z) + 2, z, a);
        stats.huts++;
      }
      k2.box(2.4, 9, 2.4, '#6a5a44', P.x + 14, P.z - 14, 0, -0.5); k2.box(4, 0.4, 4, '#4a3a2a', P.x + 14, P.z - 14, 0, 8.6);   // la torre del capataz
    }
    const R = P.south ? 150 : 52;
    for (let i = 0; i < (P.south ? 14 : 8); i++) {
      const a = Math.PI * 2 * i / (P.south ? 14 : 8) + 0.2, rr = R + (P.south ? 22 : 24);
      k2.box(34, 0.1, 22, ['#5a4630', '#6b5a2e', '#4e3f2c', '#74623a'][i % 4], P.x + Math.cos(a) * rr, P.z + Math.sin(a) * rr, a + Math.PI / 2, 0.02);
    }
    meshes.push(...k2.build(scene));
  };
  PLANTATIONS.forEach(plantation);

  // --- los Pozos de Hathsin: el campo de presos a la entrada, cristales en el desfiladero y la cuenca, la cueva al fondo ---
  const ck = createKit(heightAt), C = CAMP;
  for (let i = 0; i < 8; i++) {   // las chozas de los presos y los guardias
    const x = C.x + (i % 4 - 1.5) * 16, z = C.z + (i < 4 ? -14 : 14);
    ck.box(5, 2.6, 4, i < 4 ? '#4a3d30' : '#5a5046', x, z, 0, -0.5); ck.put(ck.solid, new THREE.CylinderGeometry(3.2 / Math.sqrt(3) * 1.5, 3.2 / Math.sqrt(3) * 1.5, 6, 3).rotateX(-Math.PI / 2), '#3a3028', x, heightAt(x, z) + 2.2, z, Math.PI / 2);
    stats.huts++;
  }
  for (let a = 0; a < Math.PI * 2; a += 0.28) { const x = C.x + Math.cos(a) * 38, z = C.z + Math.sin(a) * 34; if (Math.abs(a - 0) < 0.3 || Math.abs(a - 2 * Math.PI) < 0.3) continue; ck.box(0.5, 3.4, 0.5, '#5a4129', x, z, 0, -0.3); }
  for (const [dx, dz] of [[-34, -30], [34, -30], [-34, 30], [34, 30]]) { ck.box(2.2, 8, 2.2, '#5a4a38', C.x + dx, C.z + dz, 0, -0.5); ck.box(4, 0.4, 4, '#3a2c20', C.x + dx, C.z + dz, 0, 7.6); }
  ck.brazier(C.x, C.z);
  // cristales: racimos de conos que brillan en los bordes del piso del desfiladero y en la cuenca
  const crystals = [], P = HATHSIN.path;
  const crystal = (x, z, s) => { for (let k = 0; k < 3; k++) { const dx = (r() - 0.5) * 1.4, dz = (r() - 0.5) * 1.4; ck.put(ck.glow, new THREE.ConeGeometry(0.28 * s, 1.5 * s * (0.6 + r() * 0.7), 5), '#9fe8ff', x + dx, heightAt(x, z) + 0.7 * s, z + dz, 0, (r() - 0.5) * 0.5); } crystals.push([x, z]); };
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    for (let d = 15; d < l; d += 14) for (const side of [-1, 1]) { const off = HATHSIN.floor + 1.8; crystal(ax + (bx - ax) * d / l + nx * side * off, az + (bz - az) * d / l + nz * side * off, 0.8 + r() * 0.6); }
  }
  const [bx, bz, br] = HATHSIN.basin;
  for (let a = 0; a < Math.PI * 2; a += 0.5) crystal(bx + Math.cos(a) * (br - 14), bz + Math.sin(a) * (br - 14), 1.1 + r() * 0.8);
  // la cueva: un arco de roca al fondo de la cuenca, con una geoda de metal que brilla
  const cx = bx - 30, cz = bz - 24;
  ck.box(14, 9, 4, '#2e2b28', cx, cz - 4, -0.7, -0.5); ck.box(4, 8, 8, '#2e2b28', cx - 7.4, cz + 1, -0.7, -0.5); ck.box(4, 8, 8, '#2e2b28', cx + 6.8, cz - 5.5, -0.7, -0.5);
  ck.put(ck.glow, new THREE.IcosahedronGeometry(0.9, 0), '#dfe9ff', cx, heightAt(cx, cz) + 1.2, cz - 1.5);
  meshes.push(...ck.build(scene));

  for (const m of [...meshes, ...roadMeshes]) stats.tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  stats.ms = +(performance.now() - t0).toFixed(0);   // (H1: lo que cuesta crearlo y cuánto pesa)
  return { meshes, roads, roadMeshes, rods, fellise: F, mansion: M, hathsin: { ...HATHSIN, camp: CAMP, crystals, depthAt: hathsinDepth }, plantations: PLANTATIONS, stats, northEnd: NORTH_END };
}
