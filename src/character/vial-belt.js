// G6: el cinturón de cuero con los frascos, como en Godot (vial_belt.gd). Sigue el contorno de la cintura de Vin
// (medido en la pose de reposo, solo con lo que pesa en la cadera y el vientre) y va atado al hueso Hips. Muestra
// cuántos frascos quedan llenos: el último que queda es el primero en salir, con los colores de la esquina (L21).
// vial.glb sale de la rama godot (assets/weapons/vial.glb, hecho con tools/blender/make_weapons.py: nuestro).
//   const belt = createVialBelt(model, byName);   belt.set(vials.kind, vials.charges)   · F9: belt.take() / belt.putBack()
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import vialUrl from './vial.glb?url';
import { VIAL_ITEMS } from './vials.js';
import { VIAL_COLORS } from '../ui/hud-corner.js';

const WAIST_UP = 0.07, STRAP_H = 0.045, SECTORS = 48, LARGE = 1.2;
const WAIST_BONES = new Set(['Hips', 'Spine', 'Spine1', 'LeftUpLeg', 'RightUpLeg']);
/** Lugar de cada frasco alrededor del cuerpo, en grados desde el frente. */
const SLOT_ANGLES = [-62, -36, 40, 66];
const UP = new THREE.Vector3(0, 1, 0);

let vialModel = null;
const vialReady = new GLTFLoader().loadAsync(vialUrl).then((g) => (vialModel = g.scene));

export function createVialBelt(model, byName) {
  model.updateMatrixWorld(true);
  const at = (n) => byName[n].getWorldPosition(new THREE.Vector3());
  const center = at('Hips').addScaledVector(UP, WAIST_UP);
  const front = at('LeftToeBase').add(at('RightToeBase')).multiplyScalar(0.5).sub(center).setY(0).normalize();
  const side = new THREE.Vector3().crossVectors(UP, front);
  const radii = measure();
  const onWaist = (deg, out) => {
    const a = THREE.MathUtils.degToRad(deg), f = (((a / (2 * Math.PI)) % 1) + 1) % 1 * SECTORS, k = Math.floor(f);
    const r = THREE.MathUtils.lerp(radii[k % SECTORS], radii[(k + 1) % SECTORS], f - k) + out;
    return center.clone().addScaledVector(side, Math.sin(a) * r).addScaledVector(front, Math.cos(a) * r);
  };

  // el grupo queda atado a Hips con su transformación de reposo: adentro todo va en coordenadas del mundo en reposo
  const group = new THREE.Group();
  byName.Hips.attach(group);
  group.add(strap());
  part([0.05, 0.05, 0.008], 0, 0.004, brass());   // hebilla
  part([0.034, 0.03, 0.01], 0, 0.006, leather());

  let kind = '', count = 0, held = -1, slots = [];
  function build() {
    for (const o of slots) group.remove(o);
    slots = [];
    const cap = Math.min(VIAL_ITEMS[kind]?.charges ?? 0, SLOT_ANGLES.length);
    for (let i = 0; i < cap; i++) {
      const a = SLOT_ANGLES[i];
      slots.push(part([0.042, 0.03, 0.012], a, 0.01, leather()));   // la presilla
      const v = vial(i);
      v.position.copy(onWaist(a, 0.026).addScaledVector(UP, -0.05));
      group.add(v);
      slots.push(v);
    }
    refresh();
  }
  function refresh() { slots.filter((o) => o.userData.vial).forEach((o, i) => { o.visible = i < count && i !== held; }); }
  function vial(i) {
    const v = vialModel.clone();
    v.userData.vial = true;
    v.scale.setScalar(kind === 'large_vials' ? LARGE : 1);
    const color = new THREE.Color(...VIAL_COLORS[i % VIAL_COLORS.length]);
    v.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      if (o.name === 'vial_liquid') o.material = Object.assign(o.material.clone(), { color, emissive: color, emissiveIntensity: 0.15, transparent: true, opacity: 0.92 });
      else if (o.name === 'vial_glass' && kind === 'wooden_vials') o.material = new THREE.MeshStandardMaterial({ color: 0x4d3019, roughness: 0.8 });
    });
    return v;
  }

  /** Una pieza chica en la cintura (hebilla, presillas), mirando hacia afuera. */
  function part([w, h, d], deg, out, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.copy(onWaist(deg, out));
    const dir = onWaist(deg, 1).sub(center);
    m.rotation.y = Math.atan2(dir.x, dir.z);
    group.add(m);
    return m;
  }

  /** La tira: una banda cerrada alrededor de la cintura. */
  function strap() {
    const pos = [], uv = [], idx = [];
    let len = 0, last = null;
    for (let k = 0; k <= SECTORS; k++) {
      const p = onWaist((k / SECTORS) * 360, 0.008);
      if (last) len += p.distanceTo(last);
      last = p;
      for (const row of [-0.5, 0.5]) { pos.push(p.x, p.y + row * STRAP_H, p.z); uv.push(len / 0.36, row + 0.5); }
      if (k < SECTORS) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, leather());
    m.castShadow = true;
    return m;
  }

  /** Radio del cuerpo por sectores (0 = frente), con los vértices de la cintura que pesan en cadera y vientre. */
  function measure() {
    const r = new Float32Array(SECTORS), v = new THREE.Vector3();
    model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const ok = o.skeleton.bones.map((b) => WAIST_BONES.has(b.name));
      const { position, skinIndex, skinWeight } = o.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        let best = 0;
        for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, best)) best = j;
        if (!ok[skinIndex.getComponent(i, best)]) continue;
        o.getVertexPosition(i, v);
        o.localToWorld(v).sub(center);
        if (Math.abs(v.y) > STRAP_H) continue;
        const x = v.dot(side), z = v.dot(front);
        const k = ((Math.round((Math.atan2(x, z) / (2 * Math.PI)) * SECTORS) % SECTORS) + SECTORS) % SECTORS;
        r[k] = Math.max(r[k], Math.hypot(x, z));
      }
    });
    // rellena los sectores sin vértices y saca los picos de un pliegue suelto
    const known = [...r].filter((x) => x > 0).sort((a, b) => a - b);
    const fallback = known[known.length >> 1] ?? 0.15;
    for (let k = 0; k < SECTORS; k++) if (r[k] <= 0) r[k] = r[(k + SECTORS - 1) % SECTORS] || fallback;
    let out = r;
    for (let n = 0; n < 3; n++) out = out.map((x, k) => (out[(k + SECTORS - 1) % SECTORS] + x * 2 + out[(k + 1) % SECTORS]) / 4);
    return out;
  }

  return {
    group,
    /** Qué frascos lleva y cuántos quedan llenos (barato si no cambió). */
    set(k, n) {
      if (k !== kind) { kind = k; vialReady.then(build); }
      if (n !== count) { count = n; refresh(); }
    },
    /** F9: saca del cinturón el último frasco; devuelve cuál era (-1 si no queda). */
    take() { held = Math.min(count, SLOT_ANGLES.length) - 1; refresh(); return held; },
    putBack() { held = -1; refresh(); },
    /** F9: un frasco suelto igual al del lugar `i`, para la mano. */
    make(i) { return vial(i); },
  };
}

let leatherMat = null, brassMat = null;
const brass = () => (brassMat ??= new THREE.MeshStandardMaterial({ color: 0xb88c47, metalness: 0.9, roughness: 0.35 }));
/** Cuero marrón gastado con costuras en los dos bordes (dibujado una vez en un canvas). */
function leather() {
  if (leatherMat) return leatherMat;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const ctx = c.getContext('2d'), img = ctx.createImageData(512, 64);
  for (let y = 0; y < 64; y++) {
    const wear = Math.min(Math.max(Math.min(y, 63 - y) / 8, 0.55), 1);
    for (let x = 0; x < 512; x++) {
      const g = (Math.sin(x * 0.37 + Math.sin(y * 0.9) * 3) * 0.5 + 0.5) * 0.4 + Math.random() * 0.6;
      const stitch = [6, 7, 56, 57].includes(y) && x % 14 < 9;
      const rgb = stitch ? [0.62, 0.5, 0.33] : [0.27 + 0.13 * g, 0.16 + 0.1 * g, 0.09 + 0.06 * g].map((v) => v * wear);
      img.data.set([...rgb.map((v) => v * 255), 255], (y * 512 + x) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  return (leatherMat = new THREE.MeshStandardMaterial({ map, roughness: 0.7, side: THREE.DoubleSide }));
}
