// See animation clips on a character before picking them: six frames of each, start to end, side view, two clips a row.
//   node tools/clip-sheet.mjs <file.glb> [regex] [out-name]     ->  out/clips/<out-name>-N.png  (24 clips per sheet)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { outDir } from './lab.mjs';

const [file, pattern = '.', name = 'clips'] = process.argv.slice(2);
if (!file || !existsSync(file)) { console.log('uso: node tools/clip-sheet.mjs <archivo.glb> [regex] [nombre]'); process.exit(1); }
const FRAMES = 6, ROWS = 12, COLS = 2, PER = ROWS * COLS, W = 130, H = 150;
const page_ = `<!doctype html><body style="margin:0;background:#9aa"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(${W}, ${H});
const sheet = document.createElement('canvas'); sheet.width = ${W * FRAMES * COLS}; sheet.height = ${H * ROWS}; document.body.appendChild(sheet);
const ctx = sheet.getContext('2d');
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb0b8);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3), new THREE.GridHelper(20, 40, 0x556066, 0x70808a));
const camera = new THREE.OrthographicCamera(-1.25, 1.25, 2.35, -0.4, 0.1, 50); camera.position.set(8, 0, 0); camera.lookAt(0, 0, 0);
const gltf = await new GLTFLoader().loadAsync('/model.glb');
const model = gltf.scene; scene.add(model);
model.traverse((o) => { o.frustumCulled = false; });
model.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(model, true);
model.scale.multiplyScalar(1.7 / (box.max.y - box.min.y));
const hips = model.getObjectByName('Hips') ?? model.getObjectByName('mixamorigHips') ?? model.getObjectByName('pelvis');
const mixer = new THREE.AnimationMixer(model), at = new THREE.Vector3();
window.names = gltf.animations.map((a) => a.name);
window.draw = (list) => {
  ctx.fillStyle = '#222'; ctx.fillRect(0, 0, sheet.width, sheet.height);
  list.forEach((n, k) => {
    const row = Math.floor(k / ${COLS}), x0 = (k % ${COLS}) * ${W * FRAMES};
    const clip = gltf.animations.find((a) => a.name === n);
    mixer.stopAllAction(); mixer.clipAction(clip).play();
    for (let i = 0; i < ${FRAMES}; i++) {
      mixer.setTime(clip.duration * i / ${FRAMES - 1} * 0.999);
      model.updateMatrixWorld(true);
      if (hips) { hips.getWorldPosition(at); camera.position.set(8, 0, at.z); camera.lookAt(0, 0, at.z); }
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, x0 + i * ${W}, row * ${H});
      ctx.fillStyle = '#000'; ctx.font = '11px sans-serif'; ctx.fillText(Math.round(100 * i / ${FRAMES - 1}) + '%', x0 + i * ${W} + 4, row * ${H} + ${H} - 4);
    }
    ctx.fillStyle = '#000'; ctx.font = 'bold 14px sans-serif'; ctx.fillText(n + '  (' + clip.duration.toFixed(1) + ' s)', x0 + 4, row * ${H} + 13);
    ctx.fillRect(x0, row * ${H}, 2, ${H});
  });
};
window.ready = true;
</script>`;

const root = resolve(fileURLToPath(new URL('..', import.meta.url))), model = resolve(file);
const server = createServer(async (req, res) => {
  const path = req.url === '/model.glb' ? model : resolve(root, `.${req.url}`);
  if (req.url === '/') { res.setHeader('content-type', 'text/html'); res.end(page_); return; }
  if (path !== model && !path.startsWith(resolve(root, 'node_modules'))) { res.statusCode = 404; res.end(); return; }
  res.setHeader('content-type', extname(path) === '.js' ? 'text/javascript' : 'application/octet-stream');
  res.end(await readFile(path).catch(() => ''));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const executablePath = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
const browser = await chromium.launch({ executablePath, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: W * FRAMES * COLS, height: H * ROWS } });
  page.on('pageerror', (e) => console.log('error', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  const names = (await page.evaluate(() => window.names)).filter((n) => new RegExp(pattern, 'i').test(n)).sort();
  for (let i = 0; i < names.length; i += PER) {
    await page.evaluate((list) => window.draw(list), names.slice(i, i + PER));
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${i / PER}.png`, outDir('clips'))) });
  }
  console.log(`${names.length} clips: ${names.join(', ')}`);
} finally { await browser.close(); server.close(); }
