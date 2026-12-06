// Estelas de movimiento (E3): cintas en manos y pies, más una imagen residual del cuerpo, cuando corre (más de
// 5 m/s), salta o hace dash. Instanciado, sin texturas. El color es tinta/hueso; el azul (#5999FF) queda reservado
// para el empuje de acero (W18). Hoy no hay empuje: las estelas no salen azules solas. El gancho es `setSteelPush`.
//   const trails = createTrails({ scene, camera, man, ctl });  cada cuadro: trails.update(dt)
//   trails.setSteelPush(1)   pinta de acero (lo va a llamar el empuje, no el quemar)
import * as THREE from 'three';

const MOTION = new THREE.Color('#4a453f');
const STEEL = new THREE.Color('#5999FF');
const NAMES = ['handL', 'handR', 'ankleL', 'ankleR'];
const TAIL = 20;
const SEGMENTS = NAMES.length * (TAIL - 1);
const MIN_SPEED = 5;
const WIDTH = 0.07;
const GHOSTS = 4;
const GHOST_GAP = 0.055;

export function createTrails({ scene, camera, man, ctl }) {
  const ribbonGeo = new THREE.PlaneGeometry(1, 1);
  const aAlpha = new THREE.InstancedBufferAttribute(new Float32Array(SEGMENTS), 1);
  const aTint = new THREE.InstancedBufferAttribute(new Float32Array(SEGMENTS * 3), 3);
  ribbonGeo.setAttribute('aAlpha', aAlpha);
  ribbonGeo.setAttribute('aTint', aTint);
  const ribbonMat = makeFadeMaterial();
  const ribbons = new THREE.InstancedMesh(ribbonGeo, ribbonMat, SEGMENTS);
  ribbons.frustumCulled = false;
  ribbons.castShadow = ribbons.receiveShadow = false;
  ribbons.renderOrder = 2;
  scene.add(ribbons);

  const sources = () => man.object.children.filter((c) => c.isInstancedMesh && c.castShadow);
  const ghosts = sources().map((src) => {
    const geo = src.geometry.clone();
    const n = src.count * GHOSTS;
    const alpha = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    geo.setAttribute('aAlpha', alpha);
    geo.setAttribute('aTint', tint);
    const mesh = new THREE.InstancedMesh(geo, makeFadeMaterial(), n);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, z);
    mesh.instanceMatrix.needsUpdate = true;
    return { src, count: src.count, alpha, tint, mesh };
  });

  const hist = NAMES.map(() => Array.from({ length: TAIL }, () => ({ p: new THREE.Vector3(), a: 0 })));
  const ghostSlots = Array.from({ length: GHOSTS }, () => ({ age: 1, life: 0.16 }));
  let steel = 0, ghostT = 0, ghostI = 0;
  const color = new THREE.Color();
  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
  const mid = new THREE.Vector3(), dir = new THREE.Vector3();
  const side = new THREE.Vector3(), look = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  const hideRibbon = (k) => {
    m4.makeScale(0, 0, 0);
    ribbons.setMatrixAt(k, m4);
    aAlpha.setX(k, 0);
  };

  function makeFadeMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
      vertexShader: /* glsl */ `
        #include <common>
        #include <fog_pars_vertex>
        attribute float aAlpha; attribute vec3 aTint;
        varying float vA; varying vec3 vTint;
        void main() {
          vA = aAlpha; vTint = aTint;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <fog_pars_fragment>
        varying float vA; varying vec3 vTint;
        void main() {
          if (vA < 0.01) discard;
          gl_FragColor = vec4(vTint, vA);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    });
  }

  return {
    /** 0 apagado; >0 pinta las estelas de acero. Lo llama el empuje (W18), no el quemar el metal. */
    setSteelPush(strength = 0) { steel = Math.max(0, strength); },
    update(dt) {
      const flat = Math.hypot(ctl.velocity.x, ctl.velocity.z);
      const air = !ctl.onFloor && !ctl.swimming && !ctl.hanging && ctl.climb == null;
      // (the motion trails follow the stickman's joints: with Vin's mesh on, only the steel ones show)
      const emit = (man.object.visible || steel > 0) && !ctl.swimming && !ctl.hanging && (air || flat >= MIN_SPEED);
      const fade = Math.exp(-4.5 * dt);
      const gain = air ? 0.85 : Math.min(1, (flat - MIN_SPEED + 0.6) / 1.4);
      color.copy(MOTION).lerp(STEEL, THREE.MathUtils.clamp(steel, 0, 1));

      for (let e = 0; e < NAMES.length; e++) {
        const h = hist[e];
        for (let i = TAIL - 1; i > 0; i--) { h[i].p.copy(h[i - 1].p); h[i].a = h[i - 1].a * fade; }
        h[0].p.copy(man.joints[NAMES[e]]);
        h[0].a = emit ? gain : 0;
        for (let i = 0; i < TAIL - 1; i++) {
          const k = e * (TAIL - 1) + i;
          const a = (h[i].a + h[i + 1].a) * 0.5 * (1 - i / (TAIL - 1));
          dir.subVectors(h[i].p, h[i + 1].p);
          const len = dir.length();
          if (a < 0.02 || len < 0.004) { hideRibbon(k); continue; }
          mid.addVectors(h[i].p, h[i + 1].p).multiplyScalar(0.5);
          dir.divideScalar(len);
          side.copy(mid).sub(camera.position).cross(dir);
          if (side.lengthSq() < 1e-8) side.copy(UP).cross(dir);
          side.normalize();
          look.crossVectors(dir, side);
          m4.makeBasis(side, dir, look).setPosition(mid);
          const w = WIDTH * (1 - 0.35 * i / (TAIL - 1));
          m4.scale(sc.set(w, len, 1));
          ribbons.setMatrixAt(k, m4);
          aAlpha.setX(k, a * 0.8);
          aTint.setXYZ(k, color.r, color.g, color.b);
        }
      }
      ribbons.instanceMatrix.needsUpdate = true;
      aAlpha.needsUpdate = true;
      aTint.needsUpdate = true;

      // imagen residual: una foto de palos y bolitas cada GHOST_GAP s, que se queda y se desvanece
      if (emit && man.object.visible) {   // (the after-images are copies of the stickman)
        ghostT += dt;
        if (ghostT >= GHOST_GAP) {
          ghostT = 0;
          const slot = ghostI % GHOSTS;
          ghostI++;
          ghostSlots[slot].age = 0;
          for (const g of ghosts) {
            for (let i = 0; i < g.count; i++) {
              g.src.getMatrixAt(i, m4);
              g.mesh.setMatrixAt(slot * g.count + i, m4);
            }
            g.mesh.instanceMatrix.needsUpdate = true;
          }
        }
      }
      for (let s = 0; s < GHOSTS; s++) {
        ghostSlots[s].age += dt;
        const a = emit || ghostSlots[s].age < ghostSlots[s].life
          ? (1 - Math.min(ghostSlots[s].age / ghostSlots[s].life, 1)) * 0.45 * (0.7 + 0.3 * gain)
          : 0;
        for (const g of ghosts) {
          for (let i = 0; i < g.count; i++) {
            const k = s * g.count + i;
            g.alpha.setX(k, a);
            g.tint.setXYZ(k, color.r, color.g, color.b);
          }
          g.alpha.needsUpdate = true;
          g.tint.needsUpdate = true;
        }
      }
    },
    dispose() {
      scene.remove(ribbons);
      ribbonGeo.dispose();
      ribbonMat.dispose();
      for (const g of ghosts) { scene.remove(g.mesh); g.mesh.geometry.dispose(); g.mesh.material.dispose(); }
    },
  };
}
