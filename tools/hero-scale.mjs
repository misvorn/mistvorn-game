// Deja un héroe a su alto del contrato (docs/CONTRATO_DIMENSIONAL.md: 1,70 m de la coronilla a la punta del pie, en
// metros), escalando el nodo raíz. No toca la malla, los huesos ni los clips: todo cuelga de la raíz.
// Uso: node tools/hero-scale.mjs [src/character/vin.glb] [1.7]     (pack-hero.mjs ya lo aplica al armar vin.glb)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

/** Alto en reposo (como lo mide skin.js: coronilla a la punta del pie más baja), en las unidades del archivo. */
export function restHeight(json) {
  const parent = [];
  json.nodes.forEach((n, i) => n.children?.forEach((c) => (parent[c] = i)));
  const local = (n) => (n.matrix ? new THREE.Matrix4().fromArray(n.matrix) : new THREE.Matrix4().compose(
    new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1]))));
  const y = (name) => {
    let i = json.nodes.findIndex((n) => n.name === name);
    if (i < 0) throw new Error(`falta el hueso ${name}`);
    const m = local(json.nodes[i]);
    while ((i = parent[i]) != null) m.premultiply(local(json.nodes[i]));
    return new THREE.Vector3().setFromMatrixPosition(m).y;
  };
  return y('HeadTop_End') - Math.min(y('LeftToeBase'), y('RightToeBase'));
}

/** Escala las raíces de la escena para que el héroe mida `height` metros. Devuelve el factor aplicado. */
export function fitHeight(json, height = 1.7) {
  const k = height / restHeight(json);
  for (const i of json.scenes[json.scene ?? 0].nodes) {
    const n = json.nodes[i];
    if (n.matrix) throw new Error('raíz con matrix: escalar a mano');
    n.scale = (n.scale ?? [1, 1, 1]).map((v) => v * k);
    if (n.translation) n.translation = n.translation.map((v) => v * k);
  }
  return k;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ?? 'src/character/vin.glb', height = Number(process.argv[3] ?? 1.7);
  const raw = readFileSync(file), jl = raw.readUInt32LE(12), json = JSON.parse(raw.toString('utf8', 20, 20 + jl));
  const k = fitHeight(json, height);
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const rest = raw.subarray(20 + jl), head = Buffer.alloc(20);
  [0x46546c67, 2, 20 + text.length + rest.length, text.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  writeFileSync(file, Buffer.concat([head, text, rest]));
  console.log(`${file}: ×${k.toFixed(4)}, ahora mide ${(restHeight(json)).toFixed(3)} m`);
}
