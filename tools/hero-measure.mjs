// Mide la malla de un héroe contra el contrato dimensional (docs/CONTRATO_DIMENSIONAL.md): alto, radio del torso,
// proporciones del esqueleto en pose de reposo, huesos de los sockets y peso por partes del .glb.
// Uso: node tools/hero-measure.mjs [src/character/vin.glb]
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

const file = process.argv[2] ?? 'src/character/vin.glb';
const raw = readFileSync(file), jl = raw.readUInt32LE(12);
const json = JSON.parse(raw.toString('utf8', 20, 20 + jl)), bin = raw.subarray(28 + jl);

const C = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function read(i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = C[a.componentType], n = N[a.type];
  const stride = v.byteStride ? v.byteStride / T.BYTES_PER_ELEMENT : n, base = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const all = new T(bin.buffer, base, (a.count - 1) * stride + n), out = new Float32Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = all[k * stride + c];
  if (a.normalized) { const max = { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType]; for (let k = 0; k < out.length; k++) out[k] /= max; }
  return { data: out, n, count: a.count };
}

// mundo de cada nodo en reposo
const world = [], parent = [];
json.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => (parent[c] = i)));
function W(i) {
  if (world[i]) return world[i];
  const n = json.nodes[i], m = new THREE.Matrix4();
  if (n.matrix) m.fromArray(n.matrix);
  else m.compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
  return (world[i] = parent[i] == null ? m : W(parent[i]).clone().multiply(m));
}
const byName = Object.fromEntries(json.nodes.map((n, i) => [n.name, i]));
const P = (name) => new THREE.Vector3().setFromMatrixPosition(W(byName[name]));

// vértices en pose de reposo (skinning con las matrices de reposo)
const meshNode = json.nodes.findIndex((n) => n.mesh != null), skin = json.skins[json.nodes[meshNode].skin];
const ibm = read(skin.inverseBindMatrices).data;
const jointM = skin.joints.map((j, k) => W(j).clone().multiply(new THREE.Matrix4().fromArray(ibm, k * 16)));
const TORSO = new Set(['Hips', 'Spine', 'Spine1', 'Spine2'].map((b) => skin.joints.indexOf(byName[b])));
const box = new THREE.Box3(), v = new THREE.Vector3(), s = new THREE.Vector3(), torso = [];
let tris = 0;
for (const p of json.meshes[json.nodes[meshNode].mesh].primitives) {
  const pos = read(p.attributes.POSITION), J = read(p.attributes.JOINTS_0), Wt = read(p.attributes.WEIGHTS_0);
  tris += (p.indices != null ? json.accessors[p.indices].count : pos.count) / 3;
  for (let k = 0; k < pos.count; k++) {
    s.set(0, 0, 0);
    let best = 0, top = -1;
    for (let c = 0; c < 4; c++) {
      const w = Wt.data[k * 4 + c];
      if (!w) continue;
      s.addScaledVector(v.fromArray(pos.data, k * 3).applyMatrix4(jointM[J.data[k * 4 + c]]), w);
      if (w > best) { best = w; top = J.data[k * 4 + c]; }
    }
    box.expandByPoint(s);
    if (TORSO.has(top)) torso.push(s.clone());
  }
}

const floor = box.min.y, crown = P('HeadTop_End').y, height = crown - Math.min(P('LeftToeBase').y, P('RightToeBase').y);
const k = 1.7 / height;   // la web la escala a 1,70 m (skin.js): las medidas de abajo ya van a esa escala
const hips = P('Hips');
const radius = Math.max(...torso.map((p) => Math.hypot(p.x - hips.x, p.z - hips.z))) * k;
const d = (a, b) => P(a).distanceTo(P(b)) * k;
const rows = [
  ['Muslo', 0.42, d('LeftUpLeg', 'LeftLeg')], ['Pantorrilla', 0.42, d('LeftLeg', 'LeftFoot')],
  ['Tobillo al piso', 0.08, (P('LeftFoot').y - floor) * k], ['Pie', 0.2, Math.hypot(P('LeftFoot').x - P('LeftToe_End').x, P('LeftFoot').z - P('LeftToe_End').z) * k],
  ['Columna (pelvis a pecho)', 0.46, d('Hips', 'Neck')], ['Cuello', 0.09, d('Neck', 'Head')], ['Cabeza', 0.11, d('Head', 'HeadTop_End')],
  ['Brazo', 0.29, d('LeftArm', 'LeftForeArm')], ['Antebrazo', 0.27, d('LeftForeArm', 'LeftHand')],
  ['Media cadera', 0.09, Math.abs(P('LeftUpLeg').x - hips.x) * k], ['Medio hombro', 0.19, Math.abs(P('LeftArm').x - hips.x) * k],
];
const parts = { malla: 0, clips: 0, textura: 0 }, tag = new Map();
for (const m of json.meshes) for (const p of m.primitives) { for (const a of Object.values(p.attributes)) tag.set(json.accessors[a].bufferView, 'malla'); if (p.indices != null) tag.set(json.accessors[p.indices].bufferView, 'malla'); }
for (const a of json.animations ?? []) for (const sm of a.samplers) { tag.set(json.accessors[sm.input].bufferView, 'clips'); tag.set(json.accessors[sm.output].bufferView, 'clips'); }
for (const im of json.images ?? []) if (im.bufferView != null) tag.set(im.bufferView, 'textura');
json.bufferViews.forEach((bv, i) => { if (tag.has(i)) parts[tag.get(i)] += bv.byteLength; });

const mb = (b) => (b / 1e6).toFixed(2) + ' MB', cm = (m) => (m * 100).toFixed(0) + ' cm';
console.log(`${file}: ${mb(raw.length)} (json ${mb(jl)}, malla ${mb(parts.malla)}, clips ${mb(parts.clips)} en ${json.animations?.length ?? 0}, textura ${mb(parts.textura)})`);
console.log(`triángulos ${Math.round(tris)}, huesos ${skin.joints.length}`);
console.log(`alto en el archivo ${height.toFixed(3)} m (escala a 1,70: ×${k.toFixed(3)}); suelo de la malla ${(floor * k * 100).toFixed(1)} cm; ojos ~${((P('Head').y - floor) * k + 0.05).toFixed(2)} m`);
console.log(`ancho ${cm(box.getSize(v).x * k)}, fondo ${cm(v.z * k)}; frente hacia ${P('LeftToe_End').z > P('LeftFoot').z ? '+z' : '-z'}`);
console.log(`radio del torso ${cm(radius)} (contrato: 30 cm como mucho) ${radius <= 0.3 ? 'OK' : 'NO'}`);
for (const [name, want, got] of rows) console.log(`${name.padEnd(26)} contrato ${cm(want).padStart(6)}  malla ${cm(got).padStart(6)}  ${Math.abs(got - want) <= 0.05 ? 'OK' : `difiere ${cm(got - want)}`}`);
const sockets = { 'mano derecha': 'RightHand', 'mano izquierda': 'LeftHand', 'pecho (fuerzas de acero y hierro)': 'Spine1', 'espalda (capa)': 'Spine2', cintura: 'Hips' };
for (const [what, bone] of Object.entries(sockets)) console.log(`socket ${what.padEnd(34)} ${bone.padEnd(10)} a ${((P(bone).y - floor) * k).toFixed(2)} m`);
