// La vida de las afueras (L67, de docs/mundo/ambiente.md): plantas marrones y amarillas (nada verde) por zona, animales
// (los de los libros: caballos, perros, cabras y ovejas, modelos CC0 de Quaternius que ya estaban en la rama `godot`),
// los espectros de la bruma de noche, las tres ashmounts de fondo con su humo y el sonido ambiente.
//   const life = createLife({ scene, heightAt, region, weather, player, kredik }); life.update(dt, time, camera)
//   ?silencio apaga el sonido.
// shortcut: los animales deambulan y huyen pero no tienen colisión ni pelean; los espectros son siluetas que solo acechan;
// el sonido es WebAudio procedural (viento, campana, zumbido de Kredik; la forja se sacó en F32: era un tic cada 1,5-3 s que molestaba), sin archivos; la ceniza leve va en weather.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { insideWall, distToWater, hathsinDepth, HATHSIN } from './ground.js';
import { HILL, HILL_HALF, LOTS } from './places.js';
import { rng } from './city-plan.js';
import { flags } from '../flags.js';
import horseUrl from './animals/AnimalHorse.glb?url';
import sheepUrl from './animals/AnimalSheep.glb?url';
import pugUrl from './animals/AnimalPug.glb?url';

export const MOUNTS = [
  { name: 'Tyrian', bearing: Math.PI, dist: 880, h: 150, r: 150 },       // al oeste (-x)
  { name: 'Kalling', bearing: -Math.PI / 2, dist: 900, h: 190, r: 170 },   // al norte (-z)
  { name: 'Faleast', bearing: Math.PI / 2, dist: 880, h: 130, r: 140 },    // al sur (+z)
];
const BROWNS = ['#6b5632', '#7a6a3a', '#5a4a2e', '#8a7438', '#9a8a3e', '#b8a24a'];

export function createLife({ scene, heightAt, region, weather, player, kredik = null }) {
  const r = rng(7070), stats = { shrubs: 0, trees: 0, animals: 0, wraiths: 0 };

  // --- plantas: arbustos secos, matas de pasto amarillo y árboles retorcidos de hojas ocres, en celdas fuera de la ciudad ---
  const roadCells = new Set();
  for (const pts of Object.values(region.roads)) for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8);
    for (let k = 0; k <= n; k++) { const cx = Math.floor((ax + (bx - ax) * k / n) / 10), cz = Math.floor((az + (bz - az) * k / n) / 10); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) roadCells.add((cx + a) * 4096 + cz + b); }
  }
  const taken = (x, z) => {
    if (insideWall(x, z) || distToWater(x, z) < 14 || hathsinDepth(x, z) > 0.1 || roadCells.has(Math.floor(x / 10) * 4096 + Math.floor(z / 10))) return true;
    if (Math.abs(x - HILL[0]) < HILL_HALF[0] + 20 && Math.abs(z - HILL[1]) < HILL_HALF[1] + 20) return true;
    if (LOTS.some((l) => Math.abs(x - l.x) < l.hw + 8 && Math.abs(z - l.z) < l.hd + 8)) return true;
    if (Math.abs(x - region.fellise.x) < 110 && Math.abs(z - region.fellise.z) < 150) return true;
    if (region.plantations.some((p) => Math.hypot(x - p.x, z - p.z) < 100)) return true;
    return Math.hypot(x - HATHSIN.basin[0], z - HATHSIN.basin[1]) < 60 || Math.hypot(x + 985, z + 835) < 60;
  };
  const shrubG = new THREE.IcosahedronGeometry(0.9, 0).scale(1, 0.7, 1).translate(0, 0.5, 0);
  const tuftG = new THREE.ConeGeometry(0.45, 1.1, 4).translate(0, 0.55, 0);
  const treeG = (() => {
    const trunk = new THREE.CylinderGeometry(0.16, 0.26, 3.2, 5).translate(0, 1.6, 0).rotateZ(0.12);
    const c1 = new THREE.IcosahedronGeometry(1.7, 0).scale(1, 0.7, 1).translate(0.5, 3.4, 0), c2 = new THREE.IcosahedronGeometry(1.2, 0).translate(-0.9, 2.6, 0.4);
    const parts = [trunk, c1, c2].map((g) => g.toNonIndexed()), cols = ['#4a3a28', '#a8862e', '#b8962a'], out = [];
    parts.forEach((g, i) => { const col = new THREE.Color(cols[i]), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) a.set([col.r, col.g, col.b], k * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); out.push(g); });
    return mergeSimple(out);
  })();
  function mergeSimple(list) {
    const n = list.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0; for (const g of list) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  const spots = { shrub: [], tuft: [], tree: [] };
  for (let gx = -1500; gx < 1500; gx += 26) for (let gz = -1500; gz < 1500; gz += 26) {
    const x = gx + r() * 26, z = gz + r() * 26, p = r();
    if (p > 0.55 || taken(x, z)) continue;
    // más árboles hacia el oeste y el norte (las lomas), más pasto al sur y al este (los llanos de cultivo)
    const wooded = x < -300 || z < -500;
    (p < (wooded ? 0.1 : 0.04) ? spots.tree : p < 0.3 ? spots.shrub : spots.tuft).push([x, z]);
  }
  const inst = (geo, list, mat, scale0, scale1, tint) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    list.forEach(([x, z], i) => {
      const s = scale0 + r() * (scale1 - scale0);
      M.compose(new THREE.Vector3(x, heightAt(x, z) - 0.05, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(s, s * (0.8 + r() * 0.5), s));
      m.setMatrixAt(i, M);
      if (tint) m.setColorAt(i, c.set(BROWNS[Math.floor(r() * BROWNS.length)]));
    });
    m.instanceMatrix.needsUpdate = true; m.castShadow = false; m.receiveShadow = true; scene.add(m);
    return m;
  };
  const flat = new THREE.MeshStandardMaterial({ roughness: 1 }), vcol = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const plantMeshes = [inst(shrubG, spots.shrub, flat, 0.7, 1.5, true), inst(tuftG, spots.tuft, flat, 0.8, 1.6, true), inst(treeG, spots.tree, vcol, 0.9, 1.6, false)];
  stats.shrubs = spots.shrub.length + spots.tuft.length; stats.trees = spots.tree.length;

  // huertas de nobles: manzanos (copa ocre y manzanas rojas) junto a la casa del señor de cada plantación y en Fellise
  const orchard = [];
  const apple = (x, z) => { orchard.push([x, z]); };
  for (const P of region.plantations.filter((p) => !p.south)) for (let i = 0; i < 8; i++) apple(P.x - 20 + (i % 4) * 6, P.z - 24 + Math.floor(i / 4) * 6);
  for (let i = 0; i < 8; i++) apple(region.mansion.x - 18 + i * 5, region.mansion.z - 16);
  // (F33: the same trees as instances: trunks, crowns and apples are 3 draw calls instead of one per piece, up to 192)
  {
    const apples = Array.from({ length: 6 }, (_, k) => [Math.cos(k * 1.1) * 1.3, 2.4 + (k % 3) * 0.3, Math.sin(k * 1.1) * 1.3]);
    const part = (g, c, offsets) => {
      const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), orchard.length * offsets.length), M = new THREE.Matrix4();
      orchard.forEach(([x, z], i) => offsets.forEach(([ox, oy, oz], k) => m.setMatrixAt(i * offsets.length + k, M.makeTranslation(x + ox, heightAt(x, z) + oy, z + oz))));
      scene.add(m);
    };
    part(new THREE.CylinderGeometry(0.15, 0.22, 2, 5), '#4a3a28', [[0, 1, 0]]);
    part(new THREE.IcosahedronGeometry(1.5, 0), '#a8862e', [[0, 2.7, 0]]);
    part(new THREE.IcosahedronGeometry(0.16, 0), '#9a2a22', apples);
  }

  // --- ashmounts: conos oscuros a lo lejos con un penacho de humo, que siguen a la cámara (como el cielo) ---
  const mountGroup = new THREE.Group(), puffs = [], cones = [];
  for (const m of MOUNTS) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(m.r, m.h, 14, 6, true), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    // F34: the foot of the mountain sinks into the haze (white: the colour of the haze, put below), the top stays dark
    cone.geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: cone.geometry.attributes.position.count }, (_, i) => { const up = cone.geometry.attributes.position.getY(i) / m.h + 0.5; return Array(3).fill(THREE.MathUtils.lerp(1, 0.3, THREE.MathUtils.smoothstep(up, 0.12, 0.8))); }).flat(), 3));
    cones.push(cone);
    cone.position.set(Math.cos(m.bearing) * m.dist, m.h / 2 - 12, Math.sin(m.bearing) * m.dist);
    mountGroup.add(cone);
    for (let k = 0; k < 7; k++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#3a3636', transparent: true, opacity: 0.4, fog: false, depthWrite: false }));
      puffs.push({ mesh: p, base: new THREE.Vector3(cone.position.x, m.h - 20, cone.position.z), seed: k / 7, h: m.h });
      mountGroup.add(p);
    }
  }
  scene.add(mountGroup);

  // --- animales: modelos CC0 clonados; deambulan cerca de su sitio y huyen si te acercás ---
  const animals = [], loader = new GLTFLoader();
  const ready = Promise.all([horseUrl, sheepUrl, pugUrl].map((u) => loader.loadAsync(u))).then(([horse, sheep, pug]) => {
    const put = (src, x, z, scale, tint, kind) => {
      const g = cloneSkinned(src.scene), mixer = new THREE.AnimationMixer(g), clips = Object.fromEntries(src.animations.map((c) => [c.name, c]));
      g.scale.setScalar(scale); g.position.set(x, heightAt(x, z), z);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); if (tint) o.material.color.multiply(new THREE.Color(tint)); } });
      const act = Object.fromEntries(['Idle', 'Walk', 'Run'].map((n) => [n, mixer.clipAction(clips[n])]));
      act.Idle.play(); scene.add(g);
      animals.push({ kind, g, mixer, act, cur: 'Idle', home: new THREE.Vector3(x, 0, z), target: new THREE.Vector3(x, 0, z), wait: r() * 4, scale });
    };
    for (const P of region.plantations) {
      for (let i = 0; i < 6; i++) put(sheep, P.x + 30 + (r() - 0.5) * 24, P.z - 30 + (r() - 0.5) * 24, 1.2, '#b8aa90', 'oveja');
      for (let i = 0; i < 4; i++) put(sheep, P.x - 36 + (r() - 0.5) * 18, P.z + 30 + (r() - 0.5) * 18, 0.95, '#8a6a4a', 'cabra');
      put(pug, P.x + 10, P.z + 12, 1.6, '#7a6a52', 'perro');
    }
    const M = region.mansion, V = { x: 524, z: -103 + 3 + 72 };
    for (const [x, z] of [[V.x + 10, V.z], [V.x - 10, V.z + 2], [-700, 128], [-760, 140], [M.x + 22, M.z + 30], [region.fellise.x + 12, region.fellise.z + 4]]) put(horse, x, z, 1.0, '#7a5a3a', 'caballo');
    put(pug, M.x - 6, M.z + 18, 1.6, '#6a5a44', 'perro');
    stats.animals = animals.length;
  }).catch((e) => console.warn('animales:', e));
  const tmp = new THREE.Vector3();
  function updateAnimals(dt, ppos) {
    for (const a of animals) {
      const d = a.g.position.distanceTo(ppos);
      a.g.visible = d < 260;
      if (d > 140) continue;   // lejos: quietos y sin animar
      a.mixer.update(dt);
      let want = 'Idle', speed = 0;
      if (d < 11 && a.kind !== 'perro') { tmp.copy(a.g.position).sub(ppos).setY(0).normalize(); a.target.copy(a.g.position).addScaledVector(tmp, 12); want = 'Run'; speed = 5.5; }
      else {
        a.wait -= dt;
        if (a.wait <= 0 && a.g.position.distanceTo(a.target) < 1) { a.target.set(a.home.x + (r() - 0.5) * 18, 0, a.home.z + (r() - 0.5) * 18); a.wait = 3 + r() * 6; }
        if (a.g.position.distanceTo(a.target) > 1) { want = 'Walk'; speed = a.kind === 'caballo' ? 1.4 : 0.9; }
      }
      if (speed) {
        tmp.copy(a.target).sub(a.g.position).setY(0);
        if (tmp.lengthSq() > 0.01) { tmp.normalize(); a.g.rotation.y = Math.atan2(tmp.x, tmp.z); a.g.position.addScaledVector(tmp, speed * dt); a.g.position.y = heightAt(a.g.position.x, a.g.position.z); }
      }
      if (want !== a.cur) { a.act[want].reset().fadeIn(0.25).play(); a.act[a.cur].fadeOut(0.25); a.cur = want; }
    }
  }

  // --- espectros de la bruma: de noche, siluetas de huesos entre la bruma, que rondan y se apartan si te acercás ---
  const wraiths = [];
  const bone = new THREE.MeshStandardMaterial({ color: '#8a8780', roughness: 1 }), muscle = new THREE.MeshStandardMaterial({ color: '#2a2628', roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.BoxGeometry(0.5, 0.45, 1.5), muscle, 0, 0.9, 0);
    add(new THREE.BoxGeometry(0.28, 0.26, 0.4), bone, 0, 1.0, 0.95);
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.62, 0.05, 0.05), bone, 0, 1.12, -0.5 + k * 0.4);
    for (const [x, z] of [[-0.25, 0.55], [0.25, 0.55], [-0.25, -0.55], [0.25, -0.55]]) add(new THREE.BoxGeometry(0.07, 0.9, 0.07), bone, x, 0.45, z);
    g.visible = false; scene.add(g);
    wraiths.push({ g, home: new THREE.Vector3(), dir: r() * 6.28 });
  }
  function updateWraiths(dt, ppos) {
    const night = !weather.state.day;
    for (const w of wraiths) {
      if (!night) { w.g.visible = false; continue; }
      if (!w.g.visible || w.g.position.distanceTo(ppos) > 130) {   // (aparece afuera, entre 40 y 90 m, donde no hay muralla)
        const a = r() * 6.28, dd = 40 + r() * 50, x = ppos.x + Math.cos(a) * dd, z = ppos.z + Math.sin(a) * dd;
        if (insideWall(x, z) || hathsinDepth(x, z) > 0.1) continue;
        w.g.position.set(x, heightAt(x, z), z); w.g.visible = true;
      }
      const d = w.g.position.distanceTo(ppos);
      tmp.copy(w.g.position).sub(ppos).setY(0).normalize();
      w.dir += (Math.random() - 0.5) * dt * 2;
      const away = d < 18 ? 3.5 : 0, speed = 0.8;
      w.g.position.x += (Math.cos(w.dir) * speed + tmp.x * away) * dt; w.g.position.z += (Math.sin(w.dir) * speed + tmp.z * away) * dt;
      w.g.position.y = heightAt(w.g.position.x, w.g.position.z);
      w.g.rotation.y = Math.atan2(Math.cos(w.dir), Math.sin(w.dir));
    }
    stats.wraiths = wraiths.filter((w) => w.g.visible).length;
  }

  // --- sonido ambiente: WebAudio procedural, arranca con la primera tecla o clic ---
  const audio = { on: false, ctx: null, wind: null, hum: null, last: { bell: 0 } };
  function startAudio() {
    if (audio.ctx || flags.has('silencio') || typeof AudioContext === 'undefined') return;
    const ctx = audio.ctx = new AudioContext(), master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < d.length; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = b * 3.5; }   // ruido marrón
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const wg = ctx.createGain(); wg.gain.value = 0.2; src.connect(lp).connect(wg).connect(master); src.start();
    const hum = ctx.createOscillator(), hum2 = ctx.createOscillator(), hg = ctx.createGain(); hum.frequency.value = 55; hum2.frequency.value = 57.5; hg.gain.value = 0;
    hum.connect(hg); hum2.connect(hg); hg.connect(master); hum.start(); hum2.start();
    Object.assign(audio, { on: true, master, wind: wg, windLp: lp, hum: hg });
  }
  const ping = (freqs, gain, dur) => {
    const ctx = audio.ctx, now = ctx.currentTime, g = ctx.createGain(); g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur); g.connect(audio.master);
    for (const f of freqs) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(now); o.stop(now + dur); }
  };
  function updateAudio(time, ppos) {
    if (!audio.on) return;
    const day = weather.state.day, city = insideWall(ppos.x, ppos.z), t = audio.ctx.currentTime;
    audio.wind.gain.setTargetAtTime((day ? 0.18 : 0.3) * (0.8 + 0.2 * Math.sin(time * 0.35)), t, 0.8);
    audio.windLp.frequency.setTargetAtTime(day ? 420 : 260, t, 1);
    audio.hum.gain.setTargetAtTime(0.1 * (kredik?.inside?.aura?.level ?? 0), t, 0.5);
    if (city && t - audio.last.bell > 45) { audio.last.bell = t; ping([196, 294, 392], 0.07, 5); }
  }
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, startAudio, { once: true });

  return {
    stats, audio, ready, animals, wraiths, plantMeshes, orchard, mounts: MOUNTS,
    update(dt, time, camera) {
      const c = camera.position, pp = player?.ctl?.position ?? c;
      mountGroup.position.set(c.x, 0, c.z);
      if (scene.fog) { for (const m of cones) m.material.color.copy(scene.fog.color); for (const p of puffs) p.mesh.material.color.copy(scene.fog.color).multiplyScalar(0.55); }
      puffs.forEach((p) => { const k = (time * 0.02 + p.seed) % 1; p.mesh.position.set(p.base.x + k * 40, p.base.y + k * p.h * 0.9, p.base.z + k * 25); p.mesh.scale.setScalar(14 + k * 36); p.mesh.material.opacity = 0.42 * (1 - k); });
      updateAnimals(dt, pp); updateWraiths(dt, pp); updateAudio(time, pp);
    },
  };
}
