// El suelo de Luthadel (±1536 m; L61: la ciudad calcada mide ~1,7 × 1,2 km): las alturas van en una textura (un texel cada 2 m, como el Terrain3D de Godot) y una
// sola malla de anillos alrededor de la cámara las lee en el vértice. Cada anillo tiene el doble de separación que el
// de adentro. La malla se corre de a SNAP metros, así cada vértice cae siempre sobre el mismo texel y nada "nada".
// Cavar (dig) es escribir en esa textura: la malla no cambia. El color es el pintado (paint.js): empedrado dentro de
// la muralla (en calles y plazas; entre ellas, tierra apisonada), tierra afuera y roca en lo empinado, con la luz calculada por píxel desde las alturas.
//   const terrain = createTerrain(scene);  terrain.follow(camera.position);  terrain.dig(x, z, 6, 3);
import * as THREE from 'three';
import { groundHeight, insideWall } from './ground.js';
import { pave } from './city-plan.js';
import { createPaint, MAT } from '../paint.js';

const HALF = 1536, SPACING = 2, N = (HALF * 2) / SPACING;
/** Medio lado del anillo de adentro (m) y cuántos anillos: el último llega a 64·2^6 = 4096 m (la niebla tapa a 600; L61:
 *  la foto del mapa grande, de 2,6 km, sale con suelo en todos lados esté donde esté el jugador, que es el centro). */
const INNER = 64, LEVELS = 7;
const SNAP = SPACING * 2 ** (LEVELS - 1);

export function createTerrain(scene) {
  // shortcut: 2,4 millones de alturas en el hilo principal (al cargar); pasarlo a un worker si la carga molesta.
  const heights = new Float32Array(N * N), city = new Uint8Array(N * N);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x = -HALF + ix * SPACING, z = -HALF + iz * SPACING;
      heights[iz * N + ix] = groundHeight(x, z);
      // tierra afuera de la muralla; adentro, tierra apisonada entre las calles (85) y empedrado en calles y plazas (255)
      city[iz * N + ix] = insideWall(x, z) ? Math.round(85 + 170 * pave(x, z)) : 0;
    }
  }
  const texture = new THREE.DataTexture(heights, N, N, THREE.RedFormat, THREE.FloatType);
  const cityTexture = new THREE.DataTexture(city, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  texture.needsUpdate = cityTexture.needsUpdate = true;

  const holes = [];   // huecos para sótanos: [x0, z0, x1, z1, y]; el suelo se ve a través y el jugador cae hasta y
  const uHoles = Array.from({ length: 4 }, () => new THREE.Vector4());
  const uniforms = { uHeight: { value: texture }, uCity: { value: cityTexture }, uOrigin: { value: new THREE.Vector2() }, uHoles: { value: uHoles } };
  const texel = /* glsl */ `
    uniform sampler2D uHeight; uniform sampler2D uCity;
    ivec2 tAt(vec2 w) { return clamp(ivec2(floor((w + ${HALF.toFixed(1)}) / ${SPACING.toFixed(1)} + 0.5)), ivec2(0), ivec2(${N - 1})); }
    float hAt(vec2 w) { return texelFetch(uHeight, tAt(w), 0).r; }`;
  const material = createPaint({ extra: (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
        ${texel}
        uniform vec2 uOrigin;
        attribute vec2 aEdge; attribute float aSpacing;`)
      .replace('vMat = aMat;', `vMat = texelFetch(uCity, tAt(w), 0).r * ${MAT.COBBLE.toFixed(1)}; // tierra afuera, empedrado adentro`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        vec2 w = position.xz + uOrigin;
        // en el borde con el anillo de afuera, los vértices que él no tiene van a mitad de camino entre sus vecinos:
        // así no quedan grietas entre anillos
        float h = aEdge == vec2(0.0) ? hAt(w) : 0.5 * (hAt(w + aEdge) + hAt(w - aEdge));
        float s = aSpacing;
        vec3 objectNormal = normalize(vec3(hAt(w - vec2(s, 0.0)) - hAt(w + vec2(s, 0.0)), 2.0 * s,
                                           hAt(w - vec2(0.0, s)) - hAt(w + vec2(0.0, s))));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, h, position.z);');
    // La normal por píxel: la de cada uno de los 4 texels de alrededor (diferencias centradas), mezcladas. Sin esto la
    // luz sale en triángulos de 2 m (y de 32 m en el anillo de afuera).
    shader.fragmentShader = '#define PAINT_NORMAL tN\n' + shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        ${texel}
        uniform vec4 uHoles[4];
        vec3 tNormalAt(ivec2 t) {
          ivec2 m = ivec2(${N - 1});
          float l = texelFetch(uHeight, clamp(t - ivec2(1, 0), ivec2(0), m), 0).r, r = texelFetch(uHeight, clamp(t + ivec2(1, 0), ivec2(0), m), 0).r;
          float d = texelFetch(uHeight, clamp(t - ivec2(0, 1), ivec2(0), m), 0).r, u = texelFetch(uHeight, clamp(t + ivec2(0, 1), ivec2(0), m), 0).r;
          return vec3(l - r, ${(2 * SPACING).toFixed(1)}, d - u);
        }
        vec3 terrainNormal(vec2 w) {
          vec2 f = (w + ${HALF.toFixed(1)}) / ${SPACING.toFixed(1)};
          ivec2 t = ivec2(floor(f)); f = fract(f);
          return normalize(mix(mix(tNormalAt(t), tNormalAt(t + ivec2(1, 0)), f.x),
                               mix(tNormalAt(t + ivec2(0, 1)), tNormalAt(t + ivec2(1, 1)), f.x), f.y));
        }`)
      .replace('#include <color_fragment>', 'for (int k = 0; k < 4; k++) if (vWPos.x > uHoles[k].x && vWPos.x < uHoles[k].z && vWPos.z > uHoles[k].y && vWPos.z < uHoles[k].w) discard;\nvec3 tN = terrainNormal(vWPos.xz);\n#include <color_fragment>')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize((viewMatrix * vec4(tN, 0.0)).xyz); vec3 nonPerturbedNormal = normal;');
  } });

  const mesh = new THREE.Mesh(rings(), material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // (la caja de la geometría es plana: las alturas salen de la textura)
  scene.add(mesh);

  return {
    mesh,
    /** Centra los anillos en `p` (cada cuadro, con la posición de la cámara). */
    follow(p) {
      const x = Math.round(p.x / SNAP) * SNAP, z = Math.round(p.z / SNAP) * SNAP;
      mesh.position.set(x, 0, z);
      uniforms.uOrigin.value.set(x, z);
    },
    /** La altura en (x, z), interpolada entre texels. */
    heightAt(x, z) {
      for (const h of holes) if (x > h[0] && x < h[2] && z > h[1] && z < h[3]) return h[4];
      const fx = Math.min(Math.max((x + HALF) / SPACING, 0), N - 1), fz = Math.min(Math.max((z + HALF) / SPACING, 0), N - 1);
      const ix = Math.min(Math.floor(fx), N - 2), iz = Math.min(Math.floor(fz), N - 2), tx = fx - ix, tz = fz - iz;
      const i = iz * N + ix;
      const a = heights[i] + (heights[i + 1] - heights[i]) * tx, b = heights[i + N] + (heights[i + N + 1] - heights[i + N]) * tx;
      return a + (b - a) * tz;
    },
    /** F34: si se pisa empedrado (una calle o una plaza) y no tierra. */
    paved(x, z) {
      const i = Math.round((x + HALF) / SPACING), k = Math.round((z + HALF) / SPACING);
      return i >= 0 && k >= 0 && i < N && k < N && city[k * N + i] > 170;
    },
    inHole: (x, z) => holes.some((h) => x > h[0] && x < h[2] && z > h[1] && z < h[3]),
    /** Un hueco rectangular en el suelo (sótano): no se dibuja y el piso queda a `y`. Hasta 4. */
    hole(x0, z0, x1, z1, y) {
      holes.push([x0, z0, x1, z1, y]);
      uHoles[holes.length - 1].set(x0, z0, x1, z1);
    },
    /** Un cráter en forma de cuenco: hasta `depth` m en el centro, nada a `radius` m. */
    dig(x, z, radius, depth) {
      const r = Math.ceil(radius / SPACING), cx = Math.round((x + HALF) / SPACING), cz = Math.round((z + HALF) / SPACING);
      for (let iz = Math.max(cz - r, 0); iz <= Math.min(cz + r, N - 1); iz++) {
        for (let ix = Math.max(cx - r, 0); ix <= Math.min(cx + r, N - 1); ix++) {
          const d = Math.hypot(-HALF + ix * SPACING - x, -HALF + iz * SPACING - z) / radius;
          if (d < 1) heights[iz * N + ix] -= depth * (1 - d * d) ** 2; // sin quiebre en el borde
        }
      }
      // shortcut: vuelve a subir la textura entera (4 MB); si se cava seguido, subir solo el pedazo tocado.
      texture.needsUpdate = true;
    },
  };
}

/** Los anillos, en metros alrededor de (0, 0): el de adentro es un cuadrado lleno; cada uno de afuera, un marco. */
function rings() {
  const pos = [], edge = [], spacing = [], index = [];
  for (let k = 0; k < LEVELS; k++) {
    const s = SPACING * 2 ** k, R = INNER * 2 ** k, n = (2 * R) / s, hole = n / 4;
    const first = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        pos.push(-R + i * s, 0, -R + j * s);
        spacing.push(s);
        // en el borde de afuera, los vértices impares (el anillo de afuera no los tiene)
        const outerX = (j === 0 || j === n) && i % 2, outerZ = (i === 0 || i === n) && j % 2;
        edge.push(outerX ? s : 0, outerZ ? s : 0);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        if (k && i >= hole && i < n - hole && j >= hole && j < n - hole) continue; // el hueco: ahí va el de adentro
        const a = first + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 2));
  g.setAttribute('aSpacing', new THREE.Float32BufferAttribute(spacing, 1));
  g.setIndex(index);
  return g;
}
