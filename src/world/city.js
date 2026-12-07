// La ciudad de Luthadel (W22): las casas de city-houses.js hechas mallas. Las casas se funden por pedazos de 96 m (cada
// pedazo, una sola llamada de dibujo), todas con el material de las casas (paint.js más las ventanas). Dos niveles:
//   - de lejos (hasta FAR), la casa "lite" (house.js: paredes, techo y chimenea, ~100–200 triángulos), armada al cargar;
//   - de cerca (menos de NEAR), la casa completa del kit (entramado, puertas, zócalo), armada al acercarse: una por cuadro,
//     y se suelta al alejarse. Solo esas tiran sombra.
// Más allá de FAR no se dibuja nada: la niebla ya tapa todo a los ~250 m.
//   const city = createCity({ scene, reserved });   cada cuadro: city.update(camera.position)
// shortcut: las casas de la ciudad no se chocan (el jugador las atraviesa); entran al BVH con la W23 (despertar y dormir).
// shortcut: la geometría "lite" gasta ~56 bytes por vértice sin comprimir (~50 MB para 1900 casas); pasarla a atributos
// de 8 y 16 bits si la memoria molesta.
import * as THREE from 'three';
import { createHouse, createHouseMaterial } from './house.js';
import { placeHouses } from './city-houses.js';
import { groundHeight } from './ground.js';
import { BOUNDS } from './city-plan.js';

export const CHUNK = 96, NEAR = 85, FAR = 320;
const ATTRS = [['position', 3], ['normal', 3], ['color', 3], ['aMat', 1], ['aWin', 4]];

/** Funde `items` ({ x, z, ang, y, v }) en una geometría; `parts[v]` es la casa de cada variante (atributos sin índices). */
/** Escribe la casa `it` (geometría `g`) en `out` desde el vértice `at`: posición y normal, giradas y llevadas a su lugar. */
function place(out, at, g, it) {
  const n = g.attributes.position.count, c = Math.cos(it.ang), s = Math.sin(it.ang);
  const P = g.attributes.position.array, N = g.attributes.normal.array, op = out.position, on = out.normal;
  for (let i = 0; i < n; i++) {
    const o = (at + i) * 3, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], nz = N[i * 3 + 2];
    op[o] = x * c + z * s + it.x; op[o + 1] = y + it.y; op[o + 2] = -x * s + z * c + it.z;
    on[o] = nx * c + nz * s; on[o + 1] = N[i * 3 + 1]; on[o + 2] = -nx * s + nz * c;
  }
}

function bake(items, parts) {
  let verts = 0;
  for (const it of items) verts += parts[it.v].attributes.position.count;
  const out = {};
  for (const [name, size] of ATTRS) out[name] = new Float32Array(verts * size);
  let at = 0;
  for (const it of items) {
    const g = parts[it.v], n = g.attributes.position.count;
    place(out, at, g, it);
    for (const [name, size] of ATTRS.slice(2)) out[name].set(g.attributes[name].array, at * size);
    at += n;
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of ATTRS) geometry.setAttribute(name, new THREE.BufferAttribute(out[name], size));
  geometry.computeBoundingSphere();
  return geometry;
}

export function createCity({ scene, reserved = [] }) {
  const { houses, variants } = placeHouses({ reserved });
  const material = createHouseMaterial();
  const lite = variants.map((v) => createHouse(v, { lite: true }));
  const full = new Array(variants.length).fill(null);   // (se arman la primera vez que alguna casa se acerca)

  // cada casa apoyada en el suelo: sobre el punto más bajo de su planta
  for (const h of houses) {
    const v = variants[h.v], c = Math.cos(h.ang), s = Math.sin(h.ang);
    let low = Infinity;
    for (const [lx, lz] of [[0, 0], [v.width / 2, v.depth / 2], [-v.width / 2, v.depth / 2], [v.width / 2, -v.depth / 2], [-v.width / 2, -v.depth / 2]]) {
      low = Math.min(low, groundHeight(h.x + lx * c + lz * s, h.z - lx * s + lz * c));
    }
    h.y = low - 0.08;
  }

  // los pedazos: una grilla de CHUNK m sobre la ciudad
  const chunks = new Map();
  for (const h of houses) {
    const cx = Math.floor((h.x - BOUNDS.x) / CHUNK), cz = Math.floor((h.z - BOUNDS.z) / CHUNK), k = cx + ',' + cz;
    if (!chunks.has(k)) chunks.set(k, { x0: BOUNDS.x + cx * CHUNK, z0: BOUNDS.z + cz * CHUNK, items: [], far: null, near: null, want: false });
    chunks.get(k).items.push(h);
  }
  let liteTris = 0;
  for (const c of chunks.values()) {
    c.far = new THREE.Mesh(bake(c.items, lite), material);
    c.far.matrixAutoUpdate = false;
    c.far.receiveShadow = true;
    c.far.visible = false;
    scene.add(c.far);
    liteTris += c.far.geometry.attributes.position.count / 3;
  }

  const buildNear = (c) => {
    for (const it of c.items) full[it.v] ??= createHouse(variants[it.v]);
    c.near = new THREE.Mesh(bake(c.items, full), material);
    c.near.matrixAutoUpdate = false;
    c.near.castShadow = c.near.receiveShadow = true;
    scene.add(c.near);
  };
  const dropNear = (c) => { scene.remove(c.near); c.near.geometry.dispose(); c.near = null; };

  return {
    houses, variants, chunks: [...chunks.values()],
    stats: { houses: houses.length, chunks: chunks.size, liteTris },
    /** Para la foto del mapa (L23): todas las casas de lejos a la vista; devuelve cómo dejarlas como estaban. */
    showAll() {
      const undo = [];
      for (const c of chunks.values()) {
        undo.push([c.far, c.far.visible]); c.far.visible = true;
        if (c.near) { undo.push([c.near, c.near.visible]); c.near.visible = false; }
      }
      return () => { for (const [m, v] of undo) m.visible = v; };
    },
    /** Cada cuadro, con la posición de la cámara: qué pedazos se ven, y de cuál nivel. Arma una casa completa por cuadro. */
    update(p) {
      let built = false;
      for (const c of chunks.values()) {
        const dx = Math.max(c.x0 - p.x, 0, p.x - (c.x0 + CHUNK)), dz = Math.max(c.z0 - p.z, 0, p.z - (c.z0 + CHUNK)), d = Math.hypot(dx, dz);
        if (d < NEAR) c.want = true; else if (d > NEAR + 15) c.want = false;   // (con un margen, para que no titile en el límite)
        if (c.want && !c.near && !built) { buildNear(c); built = true; }
        if (!c.want && c.near && d > NEAR * 2.5) dropNear(c);
        const nearReady = !!(c.want && c.near);
        if (c.near) c.near.visible = nearReady;
        c.far.visible = d < FAR && !nearReady;
      }
    },
  };
}
