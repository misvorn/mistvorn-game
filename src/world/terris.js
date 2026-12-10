// Terris, bloqueada (L68, docs/mundo/region.md): las montañas con nieve cierran el norte y el camino del norte termina en un
// puesto con barrera, guardias y portón cerrado. No se pasa ni caminando ni volando: detrás del puesto, a 60 m, la cordillera es
// una pared maciza de 700 m de alto que se extiende mucho más allá de los bordes del mundo. De fondo, desde lejos, se ve la
// cordillera con la nieve (siluetas que siguen a la cámara, como las ashmounts de life.js).
//   const terris = createTerris({ scene, heightAt, region });  → { meshes, wall, post, update(camera) }
// shortcut: Terris por dentro (Tathingdwen) no existe todavía; los guardias son figuras quietas; la pared no tiene paso ni
// cuevas (cuando la historia necesite entrar, se abre el portón y se suma la zona aparte).
import * as THREE from 'three';
import { createKit } from './prop-kit.js';

export const TERRIS = { wallZ: -1500, depth: 60, x0: -3200, x1: 3200, height: 700, gateX: -330, postZ: -1448 };
const ridge = (x) => {   // el perfil de la cordillera: picos de 500 a 800 m
  const t = x / 300;
  return TERRIS.height * (0.8 + 0.1 * Math.sin(t * 1.3 + 0.4) + 0.06 * Math.sin(t * 3.1 + 1.2) + 0.03 * Math.sin(t * 7.7));
};
const rockSnow = (y, c) => {
  if (y > 420) return c.set('#e9edf3').multiplyScalar(0.92 + 0.08 * Math.sin(y * 0.3));
  if (y > 300) return c.set('#c9ccd2');
  return y > 120 ? c.set('#6a6864') : c.set('#4a4642');
};

/** Una tira de montaña a lo largo de x: de x0 a x1, con el perfil `top(x)`, de profundidad z0 (frente) a z1 (fondo). */
function ridgeGeometry(x0, x1, step, z0, z1, top, base, frontTopZ) {
  const pos = [], col = [], idx = [], c = new THREE.Color();
  const push = (x, y, z) => { pos.push(x, y, z); rockSnow(y, c); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  let prev = null;
  for (let x = x0; x <= x1; x += step) {
    const h = top(x);
    const row = [push(x, base, z0), push(x, h * 0.55, z0 + (frontTopZ - z0) * 0.5), push(x, h, frontTopZ), push(x, h, z1), push(x, base, z1)];
    if (prev) for (let k = 0; k < 4; k++) idx.push(prev[k], row[k], prev[k + 1], prev[k + 1], row[k], row[k + 1]);
    prev = row;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function createTerris({ scene, heightAt, region = null }) {
  const T = TERRIS, kit = createKit(heightAt), meshes = [];
  // la pared: maciza (entra en el BVH del controlador), con el frente casi vertical
  const wallMesh = new THREE.Mesh(ridgeGeometry(T.x0, T.x1, 40, T.wallZ, T.wallZ - T.depth, ridge, -40, T.wallZ - 25), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  wallMesh.receiveShadow = true; scene.add(wallMesh); meshes.push(wallMesh);

  // el puesto: palizada a lo ancho del camino, dos torres con el portón cerrado en el medio, barrera y guardias
  const G = T.gateX, Z = T.postZ, wood = '#5a4129', dark = '#3a3028';
  for (const side of [-1, 1]) {
    kit.box(150, 8, 0.9, wood, G + side * (6 + 75), Z, 0, -0.5);   // la palizada (cada lado, 150 m)
    kit.box(5, 11, 5, '#4a4540', G + side * 7, Z, 0, -0.5); kit.box(7, 0.6, 7, dark, G + side * 7, Z, 0, 10.4);
  }
  kit.box(9, 7.5, 1.2, '#2e2b28', G, Z, 0, -0.3);                       // el portón cerrado
  for (let i = -3; i <= 3; i++) kit.box(0.25, 8.4, 0.25, '#1f1d1b', G + i * 1.2, Z + 0.7, 0, -0.3);   // (sus barrotes)
  kit.box(10, 0.3, 0.3, '#b03a2e', G, Z + 7, 0, 1.0); kit.box(10, 0.3, 0.3, '#e8e4da', G, Z + 7, 0, 1.4);   // la barrera, rayada
  for (const side of [-1, 1]) kit.box(0.5, 1.8, 0.5, wood, G + side * 5.5, Z + 7, 0, -0.3);
  // los guardias: seis figuras quietas con lanza
  const guard = (x, z, ry) => {
    kit.box(0.5, 0.85, 0.3, '#3a3a40', x, z, ry, 0.8); kit.box(0.2, 0.8, 0.2, '#2a2a30', x - 0.14, z, ry); kit.box(0.2, 0.8, 0.2, '#2a2a30', x + 0.14, z, ry);
    kit.put(kit.solid, new THREE.IcosahedronGeometry(0.17, 0), '#c9a98a', x, heightAt(x, z) + 1.9, z);
    kit.box(0.06, 2.5, 0.06, '#7a5a3a', x + 0.4, z, 0, 0); kit.put(kit.solid, new THREE.ConeGeometry(0.07, 0.3, 4), '#9a9a9a', x + 0.4, heightAt(x, z) + 2.65, z);
  };
  for (const x of [-6, -3, -1.5, 1.5, 3, 6]) guard(G + x, Z + 9, 0);
  kit.brazier(G - 9, Z + 6); kit.brazier(G + 9, Z + 6);
  // un cartel de madera
  kit.box(0.2, 2.4, 0.2, wood, G + 12, Z + 12, 0, 0); kit.box(2.6, 1.2, 0.15, '#8a7448', G + 12, Z + 12, 0, 1.6);
  meshes.push(...kit.build(scene));
  // el portón de la montaña: un arco de piedra con rejas, pegado a la pared
  const gk = createKit(heightAt);
  gk.box(4, 18, 4, '#4a4540', G - 9, T.wallZ + 2, 0, -0.5); gk.box(4, 18, 4, '#4a4540', G + 9, T.wallZ + 2, 0, -0.5); gk.box(22, 4, 4, '#4a4540', G, T.wallZ + 2, 0, 15);
  for (let i = -3; i <= 3; i++) gk.box(0.3, 15, 0.3, '#1f1d1b', G + i * 2.2, T.wallZ + 1, 0, 0);
  meshes.push(...gk.build(scene));

  // las siluetas de fondo (se ven desde lejos, a unos 1000 m al norte; se esconden cuando ya estás cerca de la pared real)
  const far = new THREE.Mesh(ridgeGeometry(-1400, 1400, 70, -1000, -1040, (x) => ridge(x * 0.7 + 400) * 0.42, -40, -1020), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  { const c = far.geometry.attributes.color; for (let i = 0; i < c.array.length; i++) c.array[i] = 0.5 + 0.5 * c.array[i]; }
  far.frustumCulled = false; scene.add(far);
  return {
    meshes, wall: wallMesh, far, post: { x: G, z: Z }, ridge,
    update(camera) {
      if (scene.fog) far.material.color.copy(scene.fog.color).multiplyScalar(1.5);   // (F34: through the haze, whatever the hour: they were the whitest thing on screen)
      far.position.set(camera.position.x, 0, camera.position.z); far.visible = camera.position.z > -560; },
  };
}
