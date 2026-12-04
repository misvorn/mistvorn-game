// Formas simples con color por vértice para poner cosas en el mundo (mercado, foso de ceniza): cajas, cilindros, esferas,
// puestos, carretas, braseros. Dos listas: lo sólido (con colisión para el controlador) y lo que brilla (sin luz real).
//   const kit = createKit(heightAt);  kit.box(w, h, d, color, x, z, ry, up);  ...  const meshes = kit.build(scene);
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function createKit(heightAt) {
  const solid = [], glow = [], c = new THREE.Color();
  const put = (list, g, color, x, y, z, ry = 0, rx = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).translate(x, y, z);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  };
  const kit = {
    solid, glow, put,
    /** Caja de w×h×d apoyada a `up` m del piso en (x, z), girada ry (y) y rx (x). */
    box: (w, h, d, color, x, z, ry = 0, up = 0, rx = 0, list = solid) => put(list, new THREE.BoxGeometry(w, h, d), color, x, heightAt(x, z) + up + h / 2, z, ry, rx),
    cyl: (r0, r1, h, color, x, z, up = 0, seg = 14, list = solid) => put(list, new THREE.CylinderGeometry(r1, r0, h, seg), color, x, heightAt(x, z) + up + h / 2, z),
    cone: (r, h, color, x, z, up = 0, seg = 12) => put(solid, new THREE.ConeGeometry(r, h, seg), color, x, heightAt(x, z) + up + h / 2, z),
    /** Un puesto de lona con 4 postes, mostrador y techo inclinado, mirando a `ry`. */
    stall(x, z, ry, tone) {
      const s = Math.sin(ry), co = Math.cos(ry);
      for (const [dx, dz] of [[-1.3, -1], [1.3, -1], [-1.3, 1], [1.3, 1]]) kit.cyl(0.05, 0.05, 2.4, '#5a4129', x + dx * co + dz * s, z - dx * s + dz * co, 0, 6);
      kit.box(3.1, 0.08, 2.6, tone, x, z, ry, 2.4, 0.18);
      kit.box(2.4, 0.9, 0.8, '#6b4e30', x, z, ry);
    },
    cart(x, z, ry) {
      kit.box(2.4, 0.5, 1.3, '#6b4e30', x, z, ry, 0.7);
      const s = Math.sin(ry), co = Math.cos(ry);
      for (const side of [-0.75, 0.75]) put(solid, new THREE.CylinderGeometry(0.5, 0.5, 0.1, 12), '#4a3a28', x + side * co, heightAt(x, z) + 0.5, z - side * s, ry, Math.PI / 2);
    },
    /** Brasero de piedra con brasas que brillan. */
    brazier(x, z) {
      kit.cyl(0.6, 0.35, 0.9, '#2f2b28', x, z, 0, 10);
      kit.cyl(0.45, 0.1, 0.3, '#ff8a30', x, z, 0.9, 8, glow);
    },
    /** Junta lo cargado en mallas (la sólida con sombra) y las pone en la escena; devuelve [sólida]. */
    build(scene) {
      const mk = (parts, mat, shadow) => {
        if (!parts.length) return null;
        const m = new THREE.Mesh(mergeGeometries(parts), mat);
        m.castShadow = shadow; m.receiveShadow = true;
        scene.add(m);
        return m;
      };
      const s = mk(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), true);
      mk(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
      return s ? [s] : [];
    },
  };
  return kit;
}
