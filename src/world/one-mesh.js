// F42: mallas que no se mueven entre sí dibujadas de una vez: cada material pide una llamada (y otra para la sombra) en lugar de una por
// malla. Las originales salen de `parent` pero siguen sirviendo para chocar: conservan su lugar (matrixWorld).
//   oneMesh(scene, meshes);   oneMesh(group);   (sin lista: todas las hijas del grupo)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function oneMesh(parent, meshes = [...parent.children]) {
  const sets = new Map();
  for (const m of meshes) {
    const key = `${m.material.uuid} ${m.castShadow} ${m.receiveShadow}`;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(m);
  }
  for (const set of sets.values()) {
    if (set.length < 2) continue;
    const merged = new THREE.Mesh(mergeGeometries(set.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); })), set[0].material);
    merged.castShadow = set[0].castShadow; merged.receiveShadow = set[0].receiveShadow;
    for (const m of set) { m.removeFromParent(); m.updateMatrixWorld(true); }
    parent.add(merged);
  }
}
