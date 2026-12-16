// Deja livianos los koloss de la rama `godot` para la web (LG2): la malla, la textura y el esqueleto, sin las animaciones
// (los gestos los pone el monigote, src/character/koloss-skin.js). Origen: Meshy, plan pago, nuestros.
// Uso: node tools/pack-koloss.mjs <carpeta con KolossJoven.glb y KolossAdulto.glb>   (en godot: assets/meshy)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('uso: node tools/pack-koloss.mjs <carpeta assets/meshy>');
for (const [from, to] of [['KolossJoven.glb', 'koloss-joven.glb'], ['KolossAdulto.glb', 'koloss-adulto.glb']]) {
  const file = readFileSync(join(dir, from)), length = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + length)), bin = file.subarray(28 + length);
  delete json.animations;
  const views = [], chunks = [], seen = new Map(), used = new Map(), accessors = [];
  let size = 0;
  const view = (i) => {
    if (!seen.has(i)) {
      const v = json.bufferViews[i], data = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), pad = (4 - (data.length % 4)) % 4;
      seen.set(i, views.push({ ...v, byteOffset: size }) - 1);
      chunks.push(data, Buffer.alloc(pad)); size += data.length + pad;
    }
    return seen.get(i);
  };
  const accessor = (i) => { if (!used.has(i)) used.set(i, accessors.push({ ...json.accessors[i], bufferView: view(json.accessors[i].bufferView) }) - 1); return used.get(i); };
  for (const m of json.meshes) for (const p of m.primitives) { for (const k in p.attributes) p.attributes[k] = accessor(p.attributes[k]); p.indices = accessor(p.indices); }
  for (const s of json.skins) s.inverseBindMatrices = accessor(s.inverseBindMatrices);
  for (const i of json.images ?? []) i.bufferView = view(i.bufferView);
  Object.assign(json, { accessors, bufferViews: views, buffers: [{ byteLength: size }] });
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]), body = Buffer.concat(chunks);
  const u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; };
  const out = Buffer.concat([u32(0x46546c67, 2, 28 + head.length + body.length, head.length, 0x4e4f534a), head, u32(body.length, 0x004e4942), body]);
  writeFileSync(new URL(`../src/character/${to}`, import.meta.url), out);
  console.log(to, `${(out.length / 1e6).toFixed(2)} MB`);
}
