// Packs the hero for the web: Vin's mesh plus only the clips the game plays natively (src/character/skin.js).
// Usage: node tools/pack-hero.mjs <develop worktree>/assets/meshy/Vin.glb [clip...]
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { MOVE_CLIPS } from '../src/character/moves.js';

// 'Clip' comes from Vin.glb; 'File:Clip' from a sibling hero with the same skeleton.
const CLIPS = ['Idle_11', 'Walking', 'Running', 'Lean_Forward_Sprint', 'Sneaky_Walk', ...MOVE_CLIPS];
const [source, ...extra] = process.argv.slice(2);
if (!source) throw new Error('usage: node tools/pack-hero.mjs <Vin.glb> [clip...]');
const wanted = extra.length ? extra : CLIPS;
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
const animations = wanted.map((spec) => {
  const [name, file] = spec.split(':').reverse();
  const src = file ? (others[file] ??= load(join(dirname(source), `${file}.glb`))) : base;
  const found = src.json.animations.find((a) => a.name === name);
  if (!found) throw new Error(`no clip ${spec}`);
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

let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
const head = Buffer.alloc(20), tail = Buffer.alloc(8), total = 28 + text.length + size;
[0x46546c67, 2, total, text.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
tail.writeUInt32LE(size, 0); tail.writeUInt32LE(0x004e4942, 4);
writeFileSync(new URL('../src/character/vin.glb', import.meta.url), Buffer.concat([head, text, tail, ...chunks]));
console.log(`vin.glb: ${wanted.length} clips, ${(total / 1e6).toFixed(1)} MB`);
