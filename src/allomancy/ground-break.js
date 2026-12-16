// LG2 (Gabi): el piso que se rompe cuando el koloss lo golpea. No hay dibujo pegado encima: una lámina que se dobla con lo que haya debajo
// MULTIPLICA el color de lo que ya está pintado (oscurece la grieta, aclara el canto roto), así copia solo los colores, la luz y la ceniza del
// piso, de día y de noche. Y cada material se rompe a su manera, sobre sus propias piezas (las mismas cuentas de paint.js):
//   empedrado y piedra: adoquines hundidos y torcidos, juntas abiertas, grietas que se ramifican;   tierra: un pozo blando, con terrones;
//   madera: las tablas se parten a lo ancho, con astillas;   tejas: faltan unas, otras quedan corridas.
// Encima saltan pedazos de verdad (malla con la pintura del piso), clavados alrededor. No rompe nada en la lógica; a los segundos se cierra.
//   const broken = createGroundBreak({ scene, cast, paved });   broken.slam(at, radius);   cada cuadro: broken.update(t)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPaint, paint, PAINT_GLSL, MAT } from '../paint.js';

const PRINTS = 24, PRINT_LIFE = 9;   // (huellas: cuántas a la vez y cuánto duran)
const LIFE = 10, FADE = 2.5, OPEN = 0.16, CELL = 0.25, UP = 2.6;
const DOWN = new THREE.Vector3(0, -1, 0);
/** Qué piso es (para cómo se rompe): 0 piedra, 1 tierra, 2 madera, 3 tejas. */
const KIND = { [MAT.DIRT]: 1, [MAT.COBBLE]: 0, [MAT.STONE]: 0, [MAT.WOOD]: 2, [MAT.TILE]: 3, [MAT.ROCK]: 0 };
/** Color del polvo y los cascotes de cada uno. */
export const DUST_OF = [[0.46, 0.43, 0.4], [0.4, 0.33, 0.25], [0.46, 0.34, 0.22], [0.5, 0.3, 0.23]];

const material = (glow = false, print = false) => new THREE.ShaderMaterial({
  defines: glow ? { GLOW: 1 } : print ? { PRINT: 1 } : {},   // (PRINT: una huella, ticket 4)   // (el resplandor de la furia: la misma lámina, sumando rojo adentro de las grietas)
  uniforms: { uAt: { value: new THREE.Vector3() }, uR: { value: 4 }, uOpen: { value: 0 }, uKeep: { value: 1 }, uGlow: { value: 0 }, uSeed: { value: Math.random() * 50 },
    uDir: { value: new THREE.Vector2(1, 0) }, uL: { value: 0.4 }, uSide: { value: 1 }, uBig: { value: 0 }, uDeep: { value: 1 },
    uAsh: paint.ash, uMist: paint.mist, uTime: paint.time, uMistColor: paint.mistColor, uFogColor: paint.fogColor },
  vertexShader: /* glsl */ `
    attribute vec4 aKind; varying vec4 vKind; varying vec3 vWPos; varying vec3 vWNrm; varying float vMat;
    void main() {
      vKind = aKind; vWPos = position; vWNrm = vec3(0.0, 1.0, 0.0); vMat = 0.0;
      vec4 v = viewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * v;
      vec4 near = projectionMatrix * vec4(v.xyz * (1.0 - min(0.1 / length(v.xyz), 0.5)), 1.0);   // (la profundidad, 10 cm más cerca)
      gl_Position.z = near.z / near.w * gl_Position.w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uAt; uniform float uR, uOpen, uKeep, uSeed, uGlow; varying vec4 vKind; uniform vec2 uDir; uniform float uL, uSide, uBig, uDeep;
    ${PAINT_GLSL}
    const vec2 SUN = vec2(0.8, 0.6);   // de dónde viene la luz que marca los cantos
    // celdas de Voronoi: (cuánto falta al borde, azar, azar)
    vec3 cells(vec2 s) {
      vec2 i = floor(s), f = fract(s), id = i; float d1 = 8.0, d2 = 8.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(x, y); float d = length(g + pHash2(i + g) * 0.8 + 0.1 - f);
        if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d;
      }
      return vec3(d2 - d1, pHash(id + 3.7), pHash(id + 11.3));
    }
    // grietas que salen del centro, una por sector: quebradas, se afinan y terminan a distinta distancia
    float arms(vec2 c, float n, float from, float width, float bend) {
      float r = length(c), a = atan(c.y, c.x) / 6.2832 + 0.5;
      vec2 u = c / max(r, 0.001);
      a += (pNoise(u * 1.6 + r * 0.9 + uSeed + n) - 0.5) * bend + (pNoise(c * 4.0 + uSeed) - 0.5) * 0.035 / (0.5 + r) + (pNoise(c * 13.0) - 0.5) * 0.012 / (0.4 + r);
      float k = fract(a) * n, id = floor(k), h = pHash(vec2(id, n + uSeed)), end = uR * uOpen * (0.5 + 0.5 * pHash(vec2(id + 9.0, n + uSeed)));
      float d = abs(fract(k) - 0.3 - 0.4 * h) / n * 6.2832 * r;
      float w = width * (1.0 - smoothstep(0.3, 1.0, r / end)) * (0.65 + 0.7 * pNoise(c * 3.0 + uSeed));
      return r < end && r > from * uR ? smoothstep(0.0, 0.02, w) * (1.0 - smoothstep(w * 0.55, w + 0.006, d)) : 0.0;
    }
    // cuánto está roto acá (1 en el centro, 0 en el borde), con el contorno irregular
    float hurt(vec2 c, float reach) { return uOpen * clamp(1.15 - length(c) / (uR * reach) - (pNoise(c * 1.5 + uSeed) - 0.5) * 0.7, 0.0, 1.0); }

    float stoneDepth(vec2 p, vec2 c, float D) {
      vec3 cob = cells(p * 2.2);
      float broken = step(0.35, D + (cob.y - 0.5) * 0.5) * smoothstep(0.1, 0.4, D);
      float jag = (pNoise(p * 16.0) - 0.5) * 0.12;
      float d = broken * (1.0 - smoothstep(0.05, 0.1 + 0.16 * D, cob.x + jag));
      d = max(d, arms(c, 9.0, 0.0, 0.085, 0.16));
      d = max(d, 0.8 * arms(c, 19.0, 0.2, 0.04, 0.2));
      vec3 bit = cells(p * 6.0 + (vec2(pNoise(p * 9.0), pNoise(p * 9.0 + 5.0)) - 0.5) * 0.35);   // los adoquines, partidos
      d = max(d, 0.75 * step(0.5, cob.z * 0.6 + D * 0.65) * smoothstep(0.3, 0.6, D) * (1.0 - smoothstep(0.015, 0.07, bit.x + jag * 0.4)));
      return d;
    }
    float stone(vec2 p, vec2 c) {
      float D = hurt(c, 0.6), d = stoneDepth(p, c, D), lit = stoneDepth(p - SUN * 0.022, c - SUN * 0.022, D);
      vec3 cob = cells(p * 2.2), bit = cells(p * 6.0 + (vec2(pNoise(p * 9.0), pNoise(p * 9.0 + 5.0)) - 0.5) * 0.35);
      float broken = step(0.35, D + (cob.y - 0.5) * 0.5) * smoothstep(0.1, 0.4, D);
      float f = 1.0 + broken * ((cob.z - 0.62) * 0.75);                       // unos hundidos, otros levantados
      f *= 1.0 + smoothstep(0.45, 0.8, D) * (bit.y - 0.5) * 0.5;              // los pedacitos del centro
      f *= mix(1.0, 1.22, smoothstep(0.35, 0.8, pNoise(p * 2.6 + uSeed)) * smoothstep(0.1, 0.5, D));   // polvo de piedra, más claro
      f *= 1.0 + 0.5 * clamp(lit - d, 0.0, 1.0);                              // el canto que mira a la luz
      return f * (1.0 - 0.9 * d);
    }
    float dirtDepth(vec2 p, vec2 c, float D) {
      vec2 q = p + (vec2(pNoise(p * 3.0), pNoise(p * 3.0 + 7.0)) - 0.5) * 0.5;
      vec3 clod = cells(q * 1.9);
      float gap = smoothstep(0.12, 0.45, D + (clod.y - 0.5) * 0.3) * (1.0 - smoothstep(0.0, 0.07 + 0.2 * D, clod.x + (pNoise(p * 12.0) - 0.5) * 0.16));
      return max(gap * 0.85, 0.8 * arms(c, 8.0, 0.1, 0.11, 0.16));
    }
    float dirt(vec2 p, vec2 c) {
      float D = hurt(c, 0.65), d = dirtDepth(p, c, D), lit = dirtDepth(p - SUN * 0.04, c - SUN * 0.04, D), r = length(c) / uR;
      float bowl = (1.0 - smoothstep(0.1, 0.42, r + (pNoise(p * 2.0) - 0.5) * 0.15)) * uOpen;   // el pozo: en sombra de un lado, claro del otro
      float f = 1.0 - 0.3 * bowl - 0.35 * bowl * dot(normalize(c + 0.001), SUN) * smoothstep(0.1, 0.3, r) * -1.0;
      float lump = pNoise(p * 7.0 + uSeed) * 0.6 + pNoise(p * 17.0) * 0.4, lump2 = pNoise((p - SUN * 0.05) * 7.0 + uSeed) * 0.6 + pNoise((p - SUN * 0.05) * 17.0) * 0.4;
      f *= 1.0 + 0.7 * (lump - lump2) * smoothstep(0.05, 0.6, D);               // la tierra revuelta
      f *= 1.0 + 0.3 * clamp(lit - d, 0.0, 1.0);
      return f * (1.0 - 0.75 * d);
    }
    float wood(vec2 p, vec2 c) {
      float u = p.x / 0.22, id = floor(u), D = hurt(c, 0.85), h = pHash(vec2(id, uSeed)), f = 1.0, d = 0.0;
      float near = 1.0 - smoothstep(0.25, 0.85, abs((id + 0.5) * 0.22 - uAt.x) / uR);
      for (int k = 0; k < 2; k++) {                                              // dónde se partió esta tabla, en dientes
        float h2 = pHash(vec2(id + float(k) * 31.0, uSeed + 4.0)), at = uAt.z + (h2 - 0.5) * uR * (0.7 + float(k) * 0.7);
        float teeth = (pNoise(vec2(p.x * 42.0, id + float(k))) - 0.5) * 0.45 + (pNoise(vec2(p.x * 110.0, id)) - 0.5) * 0.16;
        float off = p.y - at - teeth, hole = (0.03 + 0.12 * near) * step(0.25 + 0.3 * float(k), near) * uOpen;
        d = max(d, step(0.001, hole) * (1.0 - smoothstep(hole * 0.7, hole, abs(off))));
        f *= 1.0 + step(0.001, hole) * 0.8 * (1.0 - smoothstep(hole, hole + 0.3 * near, abs(off))) * smoothstep(0.35, 0.7, pNoise(vec2(p.x * 75.0, p.y * 2.0)));   // la madera fresca
      }
      float split = abs(fract(u) - 0.5 - (pNoise(vec2(p.y * 1.3, id + uSeed)) - 0.5) * 0.75) * 0.22;
      d = max(d, smoothstep(0.15, 0.5, D + (h - 0.5) * 0.4) * (1.0 - smoothstep(0.004, 0.005 + 0.014 * D, split)));   // rajada a lo largo
      d = max(d, smoothstep(0.1, 0.5, D) * pSeam(u, 0.05 + 0.12 * D));
      f *= 1.0 + smoothstep(0.1, 0.5, D) * ((h - 0.6) * 0.6 + (fract(u) - 0.5) * (pHash(vec2(id, 5.0)) - 0.5) * 1.2);   // torcidas
      return f * (1.0 - 0.9 * d);
    }
    float tile(vec3 p, vec3 n, vec2 c) {
      vec2 side = length(n.xz) > 0.01 ? normalize(n.xz) : vec2(1.0, 0.0), r = vec2(dot(p.xz, vec2(-side.y, side.x)), p.y / max(length(n.xz), 0.2));
      float row = floor(r.y / 0.3), x = r.x / 0.25 + 0.5 * mod(row, 2.0); vec2 id = vec2(floor(x), row), in_ = vec2(fract(x), fract(r.y / 0.3));
      float D = hurt(c, 0.85), h = pHash(id + uSeed), h2 = pHash(id + uSeed + 5.0);
      float gone = step(h, D * 0.75) * step(0.12, D), moved = step(h2, D * 1.3);
      float f = 1.0 + (1.0 - gone) * moved * ((h2 - 0.4) * 0.7 + (in_.x - 0.5) * (h - 0.5) * 1.2);
      float jag = (pNoise(p.xz * 22.0) - 0.5) * 0.16, crack = abs(in_.x - 0.25 - 0.5 * h2 + (in_.y - 0.5) * (h - 0.5) + jag);
      float d = max(gone * (0.78 + 0.2 * smoothstep(0.55, 0.95, in_.y)), (1.0 - gone) * moved * step(0.5, h2) * (1.0 - smoothstep(0.02, 0.05, crack)));
      f *= 1.0 + 0.35 * (1.0 - gone) * moved * smoothstep(0.85, 0.95, max(in_.x, 1.0 - in_.y));   // el canto fresco
      return f * (1.0 - 0.9 * d);
    }
    // la planta de un pie descalzo, en largos de pie (x hacia los dedos, y hacia afuera): menos de 0 es adentro
    float sole(vec2 q) {
      vec2 a = vec2(-0.34, 0.0), b = vec2(0.2, 0.035), ab = b - a;
      float t = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0), r = mix(0.12, 0.18, smoothstep(0.0, 1.0, t));
      float d = length(q - a - ab * t) - r;
      d += 0.04 * smoothstep(0.02, -0.12, q.y) * smoothstep(0.35, 0.0, abs(q.x + 0.06));   // (el arco, del lado de adentro)
      for (int i = 0; i < 5; i++) { float k = float(i); d = min(d, length(q - vec2(0.43 - 0.025 * k - 0.012 * k * k * 0.5, 0.15 - 0.075 * k)) - (0.058 - 0.006 * k)); }
      return d;
    }
    #ifdef PRINT
    // la huella: en tierra se hunde (sombra de un lado, la tierra empujada al borde); en piedra, tejas o madera apenas raspa el polvo,
    // y el de más de 2 m la raja un poco
    float print_(vec2 q, vec2 c, vec4 k) {
      float d = sole(q), in_ = 1.0 - smoothstep(-0.015, 0.01, d), band = in_ * smoothstep(-0.08, -0.005, d), rim = smoothstep(0.0, 0.025, d) * (1.0 - smoothstep(0.03, 0.11, d));
      vec2 e = vec2(0.01, 0.0), g = vec2(sole(q + e) - sole(q - e), sole(q + e.yx) - sole(q - e.yx));
      vec2 gw = uDir * g.x + vec2(-uDir.y, uDir.x) * uSide * g.y;
      float lit = dot(normalize(gw + 1e-6), SUN), n = pNoise(c * 30.0 + uSeed), n2 = pNoise(c * 70.0 + uSeed);
      float dirt = 1.0 - (0.22 + 0.12 * n) * in_ * uDeep;                                        // hundida, la tierra apretada más oscura
      dirt *= 1.0 - 0.45 * band * max(lit, 0.0) * uDeep + 0.25 * band * max(-lit, 0.0) * uDeep;   // la pared a la sombra y la del sol
      dirt *= 1.0 + 0.22 * rim * smoothstep(0.35, 0.7, n2) * uDeep - 0.1 * rim * max(lit, 0.0) * uDeep;   // terrones al borde
      vec2 w = c + (vec2(pNoise(c * 9.0 + uSeed), pNoise(c * 9.0 + uSeed + 7.0)) - 0.5) * 0.12;
      float split = (1.0 - smoothstep(0.0, 0.01 + 0.008 * uBig, min(abs(pNoise(w * 6.0 + uSeed * 3.0) - 0.5), abs(pNoise(w * 9.0 + uSeed * 5.0) - 0.5) + 0.004) + (pNoise(c * 45.0) - 0.5) * 0.04)) * (1.0 - smoothstep(0.35, 0.95, length(q) + (pNoise(c * 5.0 + uSeed) - 0.5) * 0.4));
      float hard = 1.0 - (0.16 + 0.12 * n) * in_ + 0.14 * rim * smoothstep(0.4, 0.75, n2);           // la ceniza apretada abajo, corrida al borde
      hard *= 1.0 - 0.85 * split * uBig;
      float wood = (1.0 - 0.12 * in_ * (0.6 + 0.4 * n)) * (1.0 - 0.6 * split * uBig * step(0.5, pNoise(vec2(c.x * 3.0, c.y * 30.0) + uSeed)));
      return (k.x * hard + k.y * dirt + k.z * wood + k.w * hard) / max(dot(k, vec4(1.0)), 0.001);
    }
    #endif
    void main() {
      vec2 c = vWPos.xz - uAt.xz;
      if (length(c) > uR * 1.05) discard;
      #ifdef PRINT
      {
        vec2 q = vec2(dot(c, uDir), dot(c, vec2(-uDir.y, uDir.x)) * uSide) / uL;
        vec4 k = vKind / max(dot(vKind, vec4(1.0)), 0.001); k *= step(0.02, k);
        vec3 n = normalize(cross(dFdx(vWPos), dFdy(vWPos))); n *= sign(n.y + 1e-5);
        float keep = uKeep * smoothstep(0.25, 0.6, n.y) * (1.0 - smoothstep(0.05, 0.25, length(fwidth(vWPos)))) * exp(-length(vWPos - cameraPosition) * 0.02);
        gl_FragColor = vec4(vec3(0.5 * mix(1.0, clamp(print_(q, c, k), 0.03, 2.0), keep)), 1.0);
        return;
      }
      #endif
      vec3 n = normalize(cross(dFdx(vWPos), dFdy(vWPos))); n *= sign(n.y + 1e-5);
      float px = length(fwidth(vWPos));
      float f = 0.0, sum = 0.0;
      vec4 k = vKind / max(dot(vKind, vec4(1.0)), 0.001); k *= step(0.02, k);
      if (k.x > 0.0) { f += k.x * stone(vWPos.xz, c); sum += k.x; }
      if (k.y > 0.0) { f += k.y * dirt(vWPos.xz, c); sum += k.y; }
      if (k.z > 0.0) { f += k.z * wood(vWPos.xz, c); sum += k.z; }
      if (k.w > 0.0) { f += k.w * tile(vWPos, n, c); sum += k.w; }
      f /= max(sum, 0.001);
      float keep = uKeep * smoothstep(0.25, 0.6, n.y) * (1.0 - smoothstep(0.05, 0.25, px)) * exp(-length(vWPos - cameraPosition) * 0.02);
      #ifdef GLOW
        float hot = (1.0 - smoothstep(0.08, 0.3, f)) * (1.0 - smoothstep(0.0, 0.1 + 0.8 * min(uGlow, 1.0), length(c) / uR));   // (al enfriarse se achica hacia el centro)
        gl_FragColor = vec4(vec3(1.0, 0.16, 0.02) * hot * keep * uGlow, 1.0);
        return;
      #endif
      gl_FragColor = vec4(vec3(0.5 * mix(1.0, clamp(f, 0.03, 2.0), keep)), 1.0);   // (0,5: no cambia nada)
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: glow ? THREE.OneFactor : THREE.DstColorFactor, blendDst: glow ? THREE.OneFactor : THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});

// --- los pedazos ---
const rnd = (a, b) => a + Math.random() * (b - a);
/** Un pedazo: un polígono irregular con espesor. `top` y `side`: el material de cada cara. */
function slab(points, thick, top, side) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -thick / 2, 0);
  const out = new THREE.BufferGeometry().setAttribute('position', g.attributes.position).setAttribute('normal', g.attributes.normal), N = g.attributes.normal;
  const mat = new Float32Array(N.count);
  for (let i = 0; i < N.count; i++) mat[i] = N.getY(i) > 0.9 ? top : side;
  return out.setAttribute('aMat', new THREE.BufferAttribute(mat, 1));
}
const blob = (r, n) => Array.from({ length: n }, (_, i) => { const a = (i + rnd(-0.3, 0.3)) / n * Math.PI * 2, l = r * rnd(0.7, 1.15); return [Math.cos(a) * l, Math.sin(a) * l]; });
function chunk(kind, mat, size) {
  if (kind === 1) return slab(blob(rnd(0.07, 0.2) * size, 6), rnd(0.08, 0.18) * size, MAT.DIRT, MAT.DIRT);
  if (kind === 3) return slab([[-0.12, -0.15], [0.12, -0.15], [0.12, rnd(0.02, 0.15)], [rnd(-0.06, 0.06), rnd(0.05, 0.18)], [-0.12, rnd(0.02, 0.15)]], 0.03, MAT.TILE, MAT.TILE);
  if (kind === 2) {   // una astilla: larga, con la punta en dientes, a lo largo de la tabla
    const w = rnd(0.04, 0.1), l = rnd(0.3, 0.65) * size;
    return slab([[-w, -l], [w, -l], [w, l * rnd(0.5, 0.9)], [w * 0.4, l * rnd(0.6, 1)], [0, l * 0.65], [-w * 0.5, l * rnd(0.9, 1.2)], [-w, l * rnd(0.4, 0.8)]], 0.04, MAT.WOOD, MAT.WOOD);
  }
  return slab(blob(rnd(0.16, 0.36) * size, 5 + Math.floor(Math.random() * 3)), rnd(0.1, 0.18) * size, mat, MAT.ROCK);
}

export function createGroundBreak({ scene, cast, paved = null }) {
  const live = [], prints = [], from = new THREE.Vector3(), chunks = createPaint();
  /** Qué hay bajo (x, z): { y, mat }. */
  const under = (x, y, z) => {
    const hit = cast(from.set(x, y + UP, z), DOWN, UP + 4);
    if (!hit) return { y, mat: -1 };
    return { y: hit.point.y, mat: hit.mat ?? (hit.face ? MAT.STONE : !paved || paved(x, z) ? MAT.COBBLE : MAT.DIRT) };
  };
  function drape(at, R, few = 8) {
    const n = THREE.MathUtils.clamp(Math.ceil((2 * R) / CELL), few, 44), geo = new THREE.PlaneGeometry(2 * R, 2 * R, n, n).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, kind = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      if (Math.hypot(x, z) > R + CELL * 2) { pos.setXYZ(i, at.x + x, at.y, at.z + z); kind[i * 4] = 1; continue; }
      const f = under(at.x + x, at.y, at.z + z);
      pos.setXYZ(i, at.x + x, f.y + 0.02, at.z + z);
      kind[i * 4 + (KIND[f.mat] ?? 0)] = 1;
    }
    return geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 4));
  }
  function pieces(at, R, few = 1) {
    const parts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Vector3(), size = THREE.MathUtils.clamp(R / 4, 0.7, 1.2) * few;
    for (let i = 0; i < Math.round(26 * few); i++) {
      const a = (i + rnd(-0.4, 0.4)) / 26 * Math.PI * 2 * 2, r = R * (i < 13 ? rnd(0.2, 0.36) : rnd(0.36, 0.66)), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      const f = under(x, at.y, z);
      if (f.mat < 0 || Math.abs(f.y - at.y) > 2) continue;
      const kind = KIND[f.mat] ?? 0, g = chunk(kind, f.mat, size * (i < 13 ? 1 : 0.6));
      tilt.set(-Math.sin(a), 0, Math.cos(a));   // se levanta del lado del golpe
      q.setFromAxisAngle(tilt, kind === 1 ? rnd(-0.5, 0.5) : rnd(0.2, 0.75));
      if (kind === 2) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), rnd(-0.5, 0.5))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(-0.25, 0.25)));
      parts.push(g.applyMatrix4(m.compose(new THREE.Vector3(x, f.y + (kind === 0 ? 0.04 : 0.03), z), q, new THREE.Vector3(1, 1, 1))));
    }
    return parts.length ? mergeGeometries(parts) : null;
  }
  function drop(b) {
    for (const m of [b.skin, b.bits]) if (m) { m.removeFromParent(); m.geometry.dispose(); }
    b.skin.material.dispose(); b.hot?.material.dispose(); b.hot?.removeFromParent();
  }
  return {
    /** Se rompe el piso en `at`, hasta `radius` m. Devuelve el color del polvo de ese piso. */
    slam(at, radius, now, rage = false, few = 1) {   // (few: menos pedazos y más chicos, ticket 5: el cuerpo que cae)
        // (rage: enfurecido, las grietas quedan al rojo un momento)
      while (live.length >= 4) drop(live.shift());
      const skin = new THREE.Mesh(drape(at, radius), material()), g = pieces(at, radius, few), bits = g && new THREE.Mesh(g, chunks);
      skin.material.uniforms.uAt.value.copy(at); skin.material.uniforms.uR.value = radius;
      skin.renderOrder = 1; skin.frustumCulled = false;
      scene.add(skin);
      if (bits) { bits.castShadow = bits.receiveShadow = true; scene.add(bits); }
      let hot = null;
      if (rage) {
        hot = new THREE.Mesh(skin.geometry, material(true)); hot.renderOrder = 2; hot.frustumCulled = false;
        for (const k of ['uAt', 'uR', 'uSeed', 'uOpen', 'uKeep']) hot.material.uniforms[k] = skin.material.uniforms[k];
        scene.add(hot);
      }
      live.push({ skin, bits, hot, born: now });
      return DUST_OF[KIND[under(at.x, at.y, at.z).mat] ?? 0];
    },
    /** Una huella de `tall` m de koloss en `at`, con los dedos hacia `dir` (xz); `side` 1 el pie izquierdo, -1 el derecho. Devuelve el color del polvo. */
    print(at, dir, tall, side, now) {
      while (prints.length >= PRINTS) { const p = prints.shift(); p.removeFromParent(); p.geometry.dispose(); p.material.dispose(); }
      const L = 0.15 * tall, m = new THREE.Mesh(drape(at, L * 0.8, 6), material(false, true)), u = m.material.uniforms;
      u.uAt.value.copy(at); u.uR.value = L * 0.8; u.uL.value = L; u.uSide.value = side; u.uDir.value.set(dir.x, dir.z).normalize();
      u.uBig.value = THREE.MathUtils.clamp((tall - 2) / 1, 0, 1); u.uDeep.value = THREE.MathUtils.clamp(tall / 3, 0.4, 1);
      m.renderOrder = 1; m.frustumCulled = false; m.userData.born = now;
      scene.add(m); prints.push(m);
      return DUST_OF[KIND[under(at.x, at.y, at.z).mat] ?? 0];
    },
    update(now) {
      for (let i = prints.length - 1; i >= 0; i--) {
        const p = prints[i], out = THREE.MathUtils.clamp((PRINT_LIFE - (now - p.userData.born)) / FADE, 0, 1);
        if (out <= 0) { p.removeFromParent(); p.geometry.dispose(); p.material.dispose(); prints.splice(i, 1); continue; }
        p.material.uniforms.uKeep.value = out;
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i], t = now - b.born, out = THREE.MathUtils.clamp((LIFE - t) / FADE, 0, 1), u = b.skin.material.uniforms;
        if (out <= 0) { drop(b); live.splice(i, 1); continue; }
        u.uOpen.value = 1 - (1 - Math.min(t / OPEN, 1)) ** 3; u.uKeep.value = out;
        if (b.hot) { b.hot.material.uniforms.uGlow.value = 1.2 * Math.max(1 - t / 1.3, 0); b.hot.visible = t < 1.3; }
        if (b.bits) b.bits.position.y = -0.4 * (1 - Math.min(t / 0.1, 1)) - 0.4 * (1 - out);   // (saltan de abajo; al final se hunden)
      }
    },
    get count() { return live.length + prints.length; },
  };
}
