// Kit de casas (W21): una casa de Luthadel armada por código a partir de unos pocos números, toda en una geometría con
// el material pintado (paint.js). Pisos de piedra en hiladas o de entramado (revoque entre vigas, con el piso de arriba
// volado), techo a dos aguas o a un agua, chimenea, puerta y ventanas. Las ventanas no son geometría: se pintan en el
// shader (como en building.gdshader), con el atributo `aWin` = (a lo largo, alto, separación, cantidad + semilla).
//   const g = createHouse(randomHouse(7));   mesh = new THREE.Mesh(g, createHouseMaterial())
// La casa mira a +z, apoyada en y = 0 y centrada en x, z. Varias casas se juntan con mergeGeometries (una llamada).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createPaint, MAT } from '../paint.js';

const WALL = 0.35, POST = 0.22, SILL = 0.95, HEAD = 2.25, WIN_W = 0.85;
export const ROOFS = ['dos aguas', 'dos aguas de costado', 'un agua'];

/** Números de una casa, al azar pero siempre los mismos para la misma semilla. `over` pisa los que quieras. */
export function randomHouse(seed, over = {}) {
  let s = seed * 2654435761 >>> 0;
  const r = () => { s = s + 0x6d2b79f5 >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(r() * a.length)];
  const floors = over.floors ?? 1 + Math.floor(r() * 3);
  const style = over.style ?? pick(['piedra', 'entramado', 'mixta']);
  return {
    seed, floors, style,
    width: +(6 + r() * 4).toFixed(1), depth: +(6 + r() * 3).toFixed(1), floorH: +(2.9 + r() * 0.4).toFixed(2),
    roof: pick(ROOFS), pitch: +(0.55 + r() * 0.35).toFixed(2), overhang: +(0.3 + r() * 0.3).toFixed(2),
    jetty: style === 'piedra' ? 0 : +(0.25 + r() * 0.25).toFixed(2), spacing: +(1.9 + r() * 0.7).toFixed(2),
    chimney: r() < 0.7, door: r() * 2 - 1,
    stone: shade(r, [0.95, 0.9, 0.85], 0.15), plaster: pick([[1.9, 1.8, 1.6], [1.7, 1.65, 1.6], [1.85, 1.65, 1.35], [1.5, 1.5, 1.45]]),
    wood: shade(r, [0.75, 0.7, 0.68], 0.2), tile: pick([[1, 1, 1], [0.85, 0.75, 0.7], [0.55, 0.6, 0.7], [0.7, 0.7, 0.72]]),
    ...over,
  };
}
const STYLES = ['piedra', 'entramado', 'mixta'];

/** Los números de las 12 casas de la hoja (?demo=casas y tools/house-check.mjs): cada una con su semilla y
 * estilo, techo y pisos fijados para que estén todas las combinaciones. */
export function sheetHouses() {
  return Array.from({ length: 12 }, (_, i) => {
    const style = STYLES[i % 3];
    const floors = style === 'mixta' ? 2 + (i % 2) : 1 + ((i + Math.floor(i / 4)) % 3);
    return randomHouse(i + 1, { style, floors, roof: ROOFS[Math.floor(i / 3) % 3] });
  });
}

const shade = (r, c, v) => { const k = 1 - v / 2 + r() * v; return c.map((x) => +(x * k).toFixed(3)); };

/** (`lite`: la de lejos, W22: sin vigas del entramado, puerta, zócalo ni remates; paredes, techo y chimenea con las
 *  ventanas pintadas igual, unos 100–200 triángulos en vez de hasta 2000.)
 *  La geometría de una casa: position, normal, color, aMat y aWin, sin índices (lista para mergeGeometries). */
export function createHouse(h, { lite = false } = {}) {
  const parts = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  // Una pieza: geometría, dónde va (centro y giro), material y color; `win`: la grilla de ventanas de esa pared.
  const add = (geometry, mat, color, [x, y, z], rot = [0, 0, 0], win = null, extra = null) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(...rot)), one);
    if (extra) m4.premultiply(extra);
    g.applyMatrix4(m4);
    const n = g.attributes.position.count, pos = g.attributes.position, nrm = g.attributes.normal;
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array(n).fill(mat), 1));
    const col = new Float32Array(n * 3), w = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      col.set(color, i * 3);
      // ventanas solo en las dos caras grandes de la pared (las que miran a lo largo de win.face)
      if (win && Math.abs(win.face === 'z' ? nrm.getZ(i) : nrm.getX(i)) > 0.5) {
        w.set([(win.face === 'z' ? pos.getX(i) : pos.getZ(i)) - win.start, pos.getY(i) - win.y0, win.spacing,
          win.count + win.seed * 0.9], i * 4);
      }
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aWin', new THREE.Float32BufferAttribute(w, 4));
    parts.push(g);
  };
  const box = (sx, sy, sz) => new THREE.BoxGeometry(sx, sy, sz);
  // Grilla de ventanas centrada en una pared de largo `len`: cuántas entran y dónde empieza la primera.
  const grid = (face, len, center, y0, seed) => {
    const count = Math.max(1, Math.floor((len - 1.0) / h.spacing));
    return { face, start: center - count * h.spacing / 2, spacing: h.spacing, count, y0, seed };
  };
  const seed = (k) => (h.seed * 0.618 + k * 0.137) % 1;

  // Los pisos: cada uno con su planta (los de entramado vuelan `jetty` adelante y atrás sobre el de abajo)
  let D = h.depth, y0 = 0;
  const W = h.width;
  for (let f = 0; f < h.floors; f++) {
    const timber = h.style === 'entramado' || (h.style === 'mixta' && f > 0);
    if (f > 0 && timber) {
      D += 2 * h.jetty;
      if (!lite) for (const sz of [1, -1]) for (let x = -W / 2 + 0.3; x < W / 2 - 0.1; x += 0.6) {   // cabezas de las vigas del volado
        add(box(0.16, 0.18, h.jetty + 0.2), MAT.WOOD, h.wood, [x, y0 - 0.09, sz * (D / 2 - h.jetty / 2 - 0.1)]);
      }
    }
    const H = h.floorH, mid = y0 + H / 2, kind = timber ? MAT.ROCK : MAT.STONE, color = timber ? h.plaster : h.stone;
    const front = grid('z', W, 0, y0, seed(f)), side = grid('x', D, 0, y0, seed(f + 5));
    add(box(W, H, WALL), kind, color, [0, mid, D / 2 - WALL / 2], [0, 0, 0], front);
    add(box(W, H, WALL), kind, color, [0, mid, -D / 2 + WALL / 2], [0, 0, 0], { ...front, seed: seed(f + 2) });
    add(box(WALL, H, D - 2 * WALL), kind, color, [W / 2 - WALL / 2, mid, 0], [0, 0, 0], side);
    add(box(WALL, H, D - 2 * WALL), kind, color, [-W / 2 + WALL / 2, mid, 0], [0, 0, 0], { ...side, seed: seed(f + 7) });
    if (f === 0 && !lite) {
      // la puerta tapa una de las ventanas de la planta baja (está en el centro de una celda de la grilla)
      const doorAt = front.start + h.spacing * (Math.min(front.count - 1, Math.floor((h.door * 0.5 + 0.5) * front.count)) + 0.5);
      add(box(1.1, 2.35, 0.12), MAT.WOOD, h.wood, [doorAt, 1.175, D / 2 + 0.04]);
      if (!timber) add(box(1.5, 0.3, WALL + 0.1), MAT.STONE, h.stone.map((c) => c * 1.15), [doorAt, 2.5, D / 2 - WALL / 2]);
      if (timber) {   // zócalo de piedra bajo el entramado
        add(box(W + 0.08, 0.5, D + 0.08), MAT.STONE, h.stone, [0, 0.25, 0]);
      }
    }
    if (timber && !lite) {   // el entramado: postes en las esquinas y entre ventanas, soleras arriba y abajo y un riel bajo las ventanas
      const out = 0.05;
      for (const [len, along, at] of [[W, 'x', D / 2], [W, 'x', -D / 2], [D, 'z', W / 2], [D, 'z', -W / 2]]) {
        const g = along === 'x' ? front : side, sgn = Math.sign(at), place = (a, y, sa, sy) => along === 'x'
          ? add(box(sa, sy, POST), MAT.WOOD, h.wood, [a, y, at - sgn * (POST / 2 - out)])
          : add(box(POST, sy, sa), MAT.WOOD, h.wood, [at - sgn * (POST / 2 - out), y, a]);
        for (let k = 0; k <= g.count; k++) place(g.start + k * g.spacing, mid, POST, H);
        place(-len / 2 + POST / 2, mid, POST, H);
        place(len / 2 - POST / 2, mid, POST, H);
        place(0, y0 + 0.11, len, 0.22);
        place(0, y0 + H - 0.11, len, 0.22);
        place(0, y0 + SILL - 0.1, len, 0.14);
      }
    }
    y0 += H;
  }

  // El techo, armado con la cumbrera a lo largo de x; "de costado" lo arma girado (cumbrera a lo largo de z)
  const turned = h.roof === 'dos aguas de costado', shed = h.roof === 'un agua';
  const L = turned ? D : W, S = turned ? W : D;   // largo de la cumbrera y ancho que cubre
  const turn = turned ? new THREE.Matrix4().makeRotationY(Math.PI / 2) : null;
  const tan = Math.tan(h.pitch), ov = h.overhang, T = 0.16;
  const topKind = h.style === 'piedra' ? MAT.STONE : MAT.ROCK, topColor = h.style === 'piedra' ? h.stone : h.plaster;
  const slab = (z0, z1) => {   // un faldón de teja que baja de z0 (alto) a z1, con el alero
    const run = Math.abs(z1 - z0) + ov, dir = Math.sign(z1 - z0), len = run / Math.cos(h.pitch);
    const ridgeY = y0 + Math.abs(z1 - z0) * tan;
    const cz = z0 + dir * run / 2, cy = ridgeY - run / 2 * tan + T / 2 / Math.cos(h.pitch);
    add(box(L + 2 * ov, T, len), MAT.TILE, h.tile, [0, cy, cz], [dir * h.pitch, 0, 0], null, turn);
  };
  let rise;
  if (shed) {
    rise = S * tan;
    slab(-S / 2, S / 2);
    add(box(L, rise, WALL), topKind, topColor, [0, y0 + rise / 2, -S / 2 + WALL / 2], [0, 0, 0], null, turn);   // the wall under the high side
  } else {
    rise = S / 2 * tan;
    slab(0, S / 2);
    slab(0, -S / 2);
    add(box(L + 2 * ov, 0.2, 0.2), MAT.WOOD, h.wood, [0, y0 + rise + 0.12, 0], [0, 0, 0], null, turn);   // cumbrera
  }
  // los hastiales: el triángulo de pared bajo el techo en cada punta
  const tri = new THREE.Shape(shed ? [new THREE.Vector2(-S / 2, 0), new THREE.Vector2(S / 2, 0), new THREE.Vector2(S / 2, rise)]   // (girado, la x del dibujo queda en -z: el alto va atrás)
    : [new THREE.Vector2(-S / 2, 0), new THREE.Vector2(S / 2, 0), new THREE.Vector2(0, rise)]);
  for (const sx of [1, -1]) {
    const g = new THREE.ExtrudeGeometry(tri, { depth: WALL, bevelEnabled: false });
    add(g, topKind, topColor, [sx * L / 2 - (sx > 0 ? WALL : 0), y0, 0], [0, Math.PI / 2, 0], null, turn);
  }
  if (h.chimney) {
    const cx = W / 2 - 1.2, cz = -D / 4, top = y0 + rise + 1.0;
    add(box(0.8, top, 0.8), MAT.STONE, h.stone.map((c) => c * 0.8), [cx, top / 2, cz]);
    if (!lite) add(box(1.0, 0.2, 1.0), MAT.STONE, h.stone, [cx, top + 0.1, cz]);
  }
  return mergeGeometries(parts);
}

// Las ventanas pintadas: marco oscuro, vidrio negro o con luz cálida (un cuarto de ellas) y postigos en algunas. Van
// sobre lo que pintó paint.js; la luz de las encendidas suma brillo propio (se ve de noche).
const WINDOWS_GLSL = /* glsl */ `
  if (vWin.z > 0.0 && abs(normalize(vWNrm).y) < 0.5) {
    float count = floor(vWin.w), wseed = fract(vWin.w) / 0.9;
    float k = floor(vWin.x / vWin.z), fx = (fract(vWin.x / vWin.z) - 0.5) * vWin.z, hy = vWin.y;
    if (k >= 0.0 && k < count && hy > ${SILL - 0.2} && hy < ${HEAD + 0.2}) {
      float aa = max(fwidth(fx), 0.002), hw = ${WIN_W / 2};
      float inX = 1.0 - smoothstep(hw - aa, hw + aa, abs(fx)), inY = smoothstep(${SILL} - aa, ${SILL} + aa, hy) * (1.0 - smoothstep(${HEAD} - aa, ${HEAD} + aa, hy));
      float frX = 1.0 - smoothstep(hw + 0.08 - aa, hw + 0.08 + aa, abs(fx)), frY = smoothstep(${SILL - 0.1} - aa, ${SILL - 0.1} + aa, hy) * (1.0 - smoothstep(${HEAD + 0.08} - aa, ${HEAD + 0.08} + aa, hy));
      float glass = inX * inY, frame = frX * frY - glass;
      float h1 = pHash(vec2(k * 3.7 + wseed * 91.0, floor(hy / 3.0) + wseed * 17.0));
      float lit = step(0.75, h1), shut = step(0.6, fract(h1 * 7.3)) * (1.0 - lit);
      // la cruz del bastidor
      float bar = (1.0 - smoothstep(0.02, 0.02 + aa, abs(fx))) + (1.0 - smoothstep(0.02, 0.02 + aa, abs(hy - ${(SILL + HEAD) / 2})));
      vec3 pane = mix(vec3(0.03, 0.035, 0.04), vec3(1.0, 0.62, 0.28) * 0.5, lit);
      pane = mix(pane, vec3(0.12, 0.08, 0.05), min(bar, 1.0));
      // postigos: tablas a cada lado
      float sideP = (1.0 - smoothstep(hw * 2.0 + 0.08 - aa, hw * 2.0 + 0.08 + aa, abs(fx))) * step(hw + 0.08, abs(fx)) * frY * shut;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.11, 0.07), clamp(frame, 0.0, 1.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, pane, glass);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.15, 0.1) * (0.8 + 0.4 * pSeam(fx / 0.2, 0.1)), sideP);
      totalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * 1.6 * lit * glass * (1.0 - min(bar, 1.0)) * (0.9 + 0.1 * sin(uTime * 2.0 + h1 * 40.0));
    }
  }`;

/** El material de las casas: el pintado de siempre más las ventanas. Uno solo para todas las casas. */
export function createHouseMaterial() {
  return createPaint({
    vertexColors: true,
    extra: (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aWin; varying vec4 vWin;')
        .replace('vMat = aMat;', 'vMat = aMat; vWin = aWin;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vWin;')
        .replace('diffuseColor.rgb = paint(vMat, diffuseColor.rgb, vWPos, PAINT_NORMAL);',
          `diffuseColor.rgb = paint(vMat, diffuseColor.rgb, vWPos, PAINT_NORMAL);\n${WINDOWS_GLSL}`);
    },
  });
}
