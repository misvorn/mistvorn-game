// Packs the hero for the web: Vin's mesh plus only the clips the game plays natively (src/character/skin.js).
// Usage: node tools/pack-hero.mjs <godot worktree>/assets/meshy/Vin.glb [<UAL1.glb> <UAL2.glb>]
// UAL = Quaternius' Universal Animation Library 1 and 2 (CC0, free "Standard" zips on opengameart.org). Their clips are
// named ual_<name> here and are retargeted to Vin's skeleton while packing.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as THREE from 'three';
import { MOVE_CLIPS } from '../src/character/moves.js';
import { GESTURES, SKILLS } from '../src/character/gestures.js';
import { fitHeight } from './hero-scale.mjs';

// 'Clip' comes from Vin.glb; 'File:Clip' from a sibling hero with the same skeleton.
const CLIPS = [...new Set(['Idle_11', 'Walking', 'Running', 'Lean_Forward_Sprint', 'Sneaky_Walk', ...MOVE_CLIPS, ...Object.values(GESTURES).flatMap((g) => g.clip ?? [])])];
const [source, ...libraries] = process.argv.slice(2);
if (!source) throw new Error('usage: node tools/pack-hero.mjs <Vin.glb> [<UAL1.glb> <UAL2.glb>]');
// the flight poses were made on the corrected model, next to Vin.glb
const files = Object.fromEntries(Object.values(SKILLS).filter((s) => s.file).map((s) => [s.clip, s.file]));
const wanted = CLIPS.map((n) => (n.startsWith('Vuelo_') ? `VinCorregida:${n}` : files[n] ? `${files[n]}:${n}` : n));
function load(path) {
  const file = readFileSync(path), length = file.readUInt32LE(12);
  return { json: JSON.parse(file.subarray(20, 20 + length)), bin: file.subarray(28 + length), seen: new Map(), seenView: new Map() };
}
const base = load(source), { json } = base, others = {};
const accessors = [], views = [], chunks = [];
let size = 0;
function view(src, i) {
  if (!src.seenView.has(i)) {
    const v = src.json.bufferViews[i], data = src.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), pad = (4 - (data.length % 4)) % 4;
    src.seenView.set(i, views.push({ ...v, byteOffset: size }) - 1);
    chunks.push(data, Buffer.alloc(pad));
    size += data.length + pad;
  }
  return src.seenView.get(i);
}
function accessor(i, src = base) {
  if (!src.seen.has(i)) {
    const a = src.json.accessors[i];
    if (a.sparse) throw new Error('sparse accessor');
    src.seen.set(i, accessors.push({ ...a, bufferView: view(src, a.bufferView) }) - 1);
  }
  return src.seen.get(i);
}
// ---- clips from another skeleton --------------------------------------------------------------------------------
// Vin's bone -> the same bone in UAL2 (Unreal names) and in UAL1 (Rigify names), plus the bone it points to.
const BONES = [['Hips', 'pelvis', 'DEF-hips', 'Spine'], ['Spine', 'spine_01', 'DEF-spine.001', 'Spine1'], ['Spine1', 'spine_02', 'DEF-spine.002', 'Spine2'],
  ['Spine2', 'spine_03', 'DEF-spine.003', 'Neck'], ['Neck', 'neck_01', 'DEF-neck', 'Head'], ['Head', 'Head', 'DEF-head', null],
  ...[['Left', 'l', 'L'], ['Right', 'r', 'R']].flatMap(([side, u, r]) => [
    [`${side}Shoulder`, `clavicle_${u}`, `DEF-shoulder.${r}`, `${side}Arm`], [`${side}Arm`, `upperarm_${u}`, `DEF-upper_arm.${r}`, `${side}ForeArm`],
    [`${side}ForeArm`, `lowerarm_${u}`, `DEF-forearm.${r}`, `${side}Hand`], [`${side}Hand`, `hand_${u}`, `DEF-hand.${r}`, null],
    [`${side}UpLeg`, `thigh_${u}`, `DEF-thigh.${r}`, `${side}Leg`], [`${side}Leg`, `calf_${u}`, `DEF-shin.${r}`, `${side}Foot`],
    [`${side}Foot`, `foot_${u}`, `DEF-foot.${r}`, `${side}ToeBase`], [`${side}ToeBase`, `ball_${u}`, `DEF-toe.${r}`, null]])];

/** Every node of a glb as three objects in their rest pose, by name. */
function skeleton(j) {
  const nodes = j.nodes.map((n) => {
    const o = new THREE.Object3D();
    o.name = n.name;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  j.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])));
  const root = new THREE.Group();
  for (const o of nodes) if (!o.parent) root.add(o);
  root.updateMatrixWorld(true);
  return { root, nodes, byName: Object.fromEntries(nodes.map((o) => [o.name, o])) };
}
const read = (lib, i) => {
  const a = lib.json.accessors[i], v = lib.json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
  if (a.componentType !== 5126) throw new Error('only float animation data');
  const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? n * 4;
  return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_, c) => lib.bin.readFloatLE(at + k * stride + c * 4)));
};
function push(values, type, minmax) {
  const data = Buffer.from(new Float32Array(values.flat()).buffer);
  views.push({ buffer: 0, byteOffset: size, byteLength: data.length });
  chunks.push(data); size += data.length;
  const a = { bufferView: views.length - 1, componentType: 5126, count: values.length, type };
  if (minmax) Object.assign(a, { min: [values[0][0]], max: [values.at(-1)[0]] });
  return accessors.push(a) - 1;
}
const stock = libraries.map(load);
const vin = skeleton(json);
const at = (o) => o.getWorldPosition(new THREE.Vector3());

/** Plays `name` on the skeleton of its file (a UAL library, or `from`) and writes the same poses on Vin's, at 30 fps. */
function retarget(name, from = null, as = `ual_${name}`) {
  const lib = from ?? stock.find((l) => l.json.animations.some((a) => a.name === name));
  if (!lib) throw new Error(`no library clip ${name}: pass both UAL glb files`);
  const src = skeleton(lib.json), anim = lib.json.animations.find((a) => a.name === name);
  const column = src.byName.pelvis ? 1 : src.byName.Hips ? 0 : 2;
  const map = BONES.map((row) => ({ out: vin.byName[row[0]], in: src.byName[row[column]], toward: row[3] })).filter((m) => m.out && m.in);
  for (const m of map) {
    m.inRest = m.in.getWorldQuaternion(new THREE.Quaternion());
    m.outRest = m.out.getWorldQuaternion(new THREE.Quaternion());
    // the two rest poses differ (arms, feet): first turn Vin's bone to point the way the library's does
    m.fix = new THREE.Quaternion();
    const next = m.toward && map.find((x) => x.out.name === m.toward);
    if (next) m.fix.setFromUnitVectors(at(next.out).sub(at(m.out)).normalize(), at(next.in).sub(at(m.in)).normalize());
    m.keys = [];
  }
  const tracks = anim.channels.map((c) => {
    const s = anim.samplers[c.sampler];
    return { node: src.nodes[c.target.node], path: c.target.path, times: read(lib, s.input).map((x) => x[0]), values: read(lib, s.output) };
  });
  const duration = Math.max(...tracks.map((t) => t.times.at(-1))), frames = Math.max(Math.round(duration * 30) + 1, 2);
  const hips = map[0], inHip = at(hips.in), outHip = at(hips.out), scale = outHip.y / inHip.y;
  const rest = map.map((m) => m.out.quaternion.clone()), restPos = hips.out.position.clone();
  const times = [], moves = [];
  for (let f = 0; f < frames; f++) {
    const t = Math.min(f / 30, duration);
    times.push([t]);
    for (const track of tracks) {
      let k = 0;
      while (k < track.times.length - 2 && track.times[k + 1] < t) k++;
      const u = THREE.MathUtils.clamp((t - track.times[k]) / (track.times[k + 1] - track.times[k] || 1), 0, 1);
      const a = track.values[k], b = track.values[Math.min(k + 1, track.values.length - 1)];
      if (track.path === 'rotation') track.node.quaternion.fromArray(a).slerp(new THREE.Quaternion().fromArray(b), u);
      else if (track.path === 'translation') track.node.position.fromArray(a).lerp(new THREE.Vector3().fromArray(b), u);
    }
    src.root.updateMatrixWorld(true);
    for (const m of map) {   // parents first: the table goes from the hips outwards
      const world = m.in.getWorldQuaternion(new THREE.Quaternion()).multiply(m.inRest.clone().invert()).multiply(m.fix).multiply(m.outRest);
      m.out.parent.updateWorldMatrix(true, false);
      m.out.quaternion.copy(m.out.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
      m.keys.push(m.out.quaternion.toArray());
    }
    const moved = at(hips.in).sub(inHip).multiplyScalar(scale).add(outHip);
    moves.push(hips.out.parent.worldToLocal(moved).toArray());
  }
  map.forEach((m, i) => m.out.quaternion.copy(rest[i]));
  hips.out.position.copy(restPos);
  vin.root.updateMatrixWorld(true);
  const input = push(times, 'SCALAR', true), channels = [], samplers = [];
  const add = (node, path, values, type) => channels.push({ sampler: samplers.push({ input, output: push(values, type), interpolation: 'LINEAR' }) - 1, target: { node: json.nodes.findIndex((n) => n.name === node), path } });
  for (const m of map) add(m.out.name, 'rotation', m.keys, 'VEC4');
  add('Hips', 'translation', moves, 'VEC3');
  return { name: as, channels, samplers };
}

const animations = wanted.map((spec) => {
  if (spec.startsWith('ual_')) return retarget(spec.slice(4));
  const [name, file] = spec.split(':').reverse();
  // (next to Vin.glb, or in the Godot worktree's other asset folders)
  const where = file && [`${file}.glb`, `../mixamo/${file}.glb`, `../actionforge/${file}.glb`].map((p) => join(dirname(source), p)).find(existsSync);
  const src = file ? (others[file] ??= load(where)) : base;
  const found = src.json.animations.find((a) => a.name === name);
  if (!found) throw new Error(`no clip ${spec}`);
  // Mixamo's and ActionForge's armatures are in centimetres and lying down: copying their tracks threw her into the sky
  if (file && src.json.nodes.some((n) => n.name === 'Armature' && n.scale)) return retarget(name, src, name);
  const channels = [], samplers = [];
  for (const c of found.channels) {
    const bone = src.json.nodes[c.target.node].name, node = json.nodes.findIndex((n) => n.name === bone);
    // (a borrowed clip must not impose the donor's bone lengths on Vin: only rotations, and where the hips go)
    if (node < 0 || (file && c.target.path !== 'rotation' && !(bone === 'Hips' && c.target.path === 'translation'))) continue;
    const s = found.samplers[c.sampler];
    channels.push({ sampler: samplers.push({ ...s, input: accessor(s.input, src), output: accessor(s.output, src) }) - 1, target: { node, path: c.target.path } });
  }
  return { name, channels, samplers };
});
for (const mesh of json.meshes) {
  for (const p of mesh.primitives) {
    for (const k in p.attributes) p.attributes[k] = accessor(p.attributes[k]);
    if (p.indices != null) p.indices = accessor(p.indices);
    if (p.targets) throw new Error('morph targets');
  }
}
for (const skin of json.skins) skin.inverseBindMatrices = accessor(skin.inverseBindMatrices);
for (const image of json.images ?? []) image.bufferView = view(base, image.bufferView);
Object.assign(json, { animations, accessors, bufferViews: views, buffers: [{ byteLength: size }] });
fitHeight(json);   // 1,70 m en el archivo, como pide el contrato dimensional (G2)

let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
const head = Buffer.alloc(20), tail = Buffer.alloc(8), total = 28 + text.length + size;
[0x46546c67, 2, total, text.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
tail.writeUInt32LE(size, 0); tail.writeUInt32LE(0x004e4942, 4);
writeFileSync(new URL('../src/character/vin.glb', import.meta.url), Buffer.concat([head, text, tail, ...chunks]));
console.log(`vin.glb: ${wanted.length} clips, ${(total / 1e6).toFixed(1)} MB`);
