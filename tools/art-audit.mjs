// Mide cada modelo de assets/ de la rama godot: bytes en disco, triángulos, huesos, clips y texturas (resolución y bytes).
// Uso: node tools/art-audit.mjs ../mistborn-godot/assets > salida.json (ver docs/AUDITORIA_ARTE.md)
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const out = [];
const seen = new Set();   // texturas y .bin compartidos: se cuentan una vez

function imgSize(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  if (buf.toString('ascii', 0, 4) === 'RIFF') {   // webp
    const k = buf.toString('ascii', 12, 16);
    if (k === 'VP8X') return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
    if (k === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    if (k === 'VP8L') { const b = buf.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1]; }
  }
  return [0, 0];
}

function measure(file) {
  const dir = path.dirname(file);
  let json, bin = null;
  const raw = fs.readFileSync(file);
  if (file.endsWith('.glb')) {
    const jl = raw.readUInt32LE(12);
    json = JSON.parse(raw.toString('utf8', 20, 20 + jl));
    const bo = 20 + jl;
    if (bo < raw.length) bin = raw.subarray(bo + 8, bo + 8 + raw.readUInt32LE(bo));
  } else {
    json = JSON.parse(raw.toString('utf8'));
  }
  const buffers = (json.buffers ?? []).map((b) => (b.uri ? (b.uri.startsWith('data:') ? Buffer.from(b.uri.split(',')[1], 'base64') : fs.readFileSync(path.join(dir, decodeURIComponent(b.uri)))) : bin));
  let bytes = raw.length, shared = 0;
  for (const b of json.buffers ?? []) if (b.uri && !b.uri.startsWith('data:')) { const f = path.resolve(dir, decodeURIComponent(b.uri)); const n = fs.statSync(f).size; if (seen.has(f)) shared += n; else { seen.add(f); bytes += n; } }
  let tris = 0;
  for (const m of json.meshes ?? []) for (const p of m.primitives) {
    const n = p.indices != null ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION].count;
    if ((p.mode ?? 4) === 4) tris += n / 3;
  }
  const textures = [];
  let texBytes = 0;
  for (const im of json.images ?? []) {
    let b;
    if (im.bufferView != null) { const bv = json.bufferViews[im.bufferView]; b = buffers[bv.buffer].subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength); }
    else if (im.uri?.startsWith('data:')) b = Buffer.from(im.uri.split(',')[1], 'base64');
    else if (im.uri) { const f = path.join(dir, decodeURIComponent(im.uri)); if (!fs.existsSync(f)) continue; b = fs.readFileSync(f); const k = path.resolve(f); if (seen.has(k)) { shared += b.length; } else { seen.add(k); bytes += b.length; } }
    if (!b) continue;
    const [w, h] = imgSize(b);
    textures.push(`${w}x${h}`);
    texBytes += b.length;
  }
  const bones = (json.skins ?? []).reduce((s, k) => Math.max(s, k.joints.length), 0);
  return { shared, file: path.relative(root, file).replaceAll('\\', '/'), bytes, texBytes, tris: Math.round(tris), bones, clips: (json.animations ?? []).length, textures };
}

(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f);
    else if (/\.(glb|gltf)$/i.test(e.name)) { try { out.push(measure(f)); } catch (err) { out.push({ file: path.relative(root, f), error: err.message }); } }
  }
})(root);
console.log(JSON.stringify(out, null, 0));
