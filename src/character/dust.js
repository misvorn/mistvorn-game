// Polvo de ceniza al aterrizar y al frenar (E3). Instanciado, sin texturas: discos suaves sobre el piso que se abren
// y se apagan (igual que la sombra de contacto, no dependen del mapa de sombras). El tono es ceniza (#4a453f), nunca azul.
//   const dust = createDust({ scene, man, ctl });  cada cuadro: dust.update(dt)
import * as THREE from 'three';

const ASH = new THREE.Color('#3f3b36');
const COUNT = 96;
const LIFE = 0.55;

export function createDust({ scene, man, ctl }) {
  const geometry = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const aAlpha = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
  geometry.setAttribute('aAlpha', aAlpha);
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uAsh: { value: ASH } }]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      attribute float aAlpha;
      varying float vA; varying vec2 vP;
      void main() {
        vA = aAlpha; vP = position.xz;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uAsh; varying float vA; varying vec2 vP;
      void main() {
        float soft = 1.0 - smoothstep(0.2, 1.0, length(vP));
        float a = vA * soft * soft;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uAsh, a);
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  const parts = Array.from({ length: COUNT }, () => ({
    p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: LIFE, size: 0.2, a: 0,
  }));
  let next = 0, wasOnFloor = true, lastVy = 0, prevFlat = 0, prevDir = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  const spawn = (x, y, z, n, spread, up, dir = null) => {   // con dir (ángulo): en abanico hacia ahí (FG10, Gabi)
    for (let i = 0; i < n; i++) {
      const p = parts[next];
      next = (next + 1) % COUNT;
      const ang = dir === null ? Math.random() * Math.PI * 2 : dir + (Math.random() - 0.5) * 1.4, r = (0.25 + Math.random()) * spread;
      const r0 = 0.18 + Math.random() * 0.28;
      p.p.set(x + Math.cos(ang) * r0, y + 0.025, z + Math.sin(ang) * r0);
      p.v.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      p.max = LIFE * (0.7 + Math.random() * 0.6);
      p.life = p.max;
      p.size = 0.22 + Math.random() * 0.28;
      p.a = 0.58 + Math.random() * 0.15;
    }
  };

  return {
    update(dt) {
      const { x, y, z } = ctl.position;
      const flat = Math.hypot(ctl.velocity.x, ctl.velocity.z);
      const g = ctl.groundAt(x, z);
      if (ctl.onFloor && !wasOnFloor && !ctl.swimming) {
        const impact = Math.min(Math.max(-lastVy, 0), 12);
        if (impact > 1.2) {
          const n = Math.round(16 + impact * 5);
          spawn(x, g, z, n, 0.7 + impact * 0.15, 0);
        }
      }
      if (ctl.onFloor && !ctl.swimming && !ctl.sliding && prevFlat > 2.5) {
        const decel = (prevFlat - flat) / Math.max(dt, 1e-4);
        if (decel > 18) {
          const f = man.joints;
          const n = Math.min(12, 5 + Math.round((decel - 18) / 10));
          spawn((f.ankleL.x + f.ankleR.x) * 0.5, g, (f.ankleL.z + f.ankleR.z) * 0.5, n, 0.65, 0, prevDir);   // (Gabi, 2026-12-18: sin el círculo entero)
        }
      }
      wasOnFloor = ctl.onFloor;
      lastVy = ctl.velocity.y;
      prevFlat = flat;
      if (flat > 0.5) prevDir = Math.atan2(ctl.velocity.z, ctl.velocity.x);

      for (let i = 0; i < COUNT; i++) {
        const p = parts[i];
        if (p.life <= 0) { aAlpha.setX(i, 0); m4.makeScale(0, 0, 0); mesh.setMatrixAt(i, m4); continue; }
        p.life -= dt;
        p.v.x *= Math.exp(-1.6 * dt);
        p.v.z *= Math.exp(-1.6 * dt);
        p.p.addScaledVector(p.v, dt);
        p.p.y = ctl.groundAt(p.p.x, p.p.z) + 0.025;
        const t = Math.max(p.life / p.max, 0);
        const size = p.size * (1.6 - 0.5 * t);
        m4.compose(p.p, q.identity(), s.setScalar(size));
        mesh.setMatrixAt(i, m4);
        aAlpha.setX(i, p.a * t);
      }
      mesh.instanceMatrix.needsUpdate = true;
      aAlpha.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); },
  };
}
