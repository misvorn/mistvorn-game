// FG8 (Gabi, 2026-12-17): que la velocidad se vea. Volando rápido (más de FROM m/s, en el aire), hilachas de bruma muy
// difuminadas aparecen adelante, a los costados del camino, y pasan de largo a tu lado: quietas en el mundo, estiradas en el
// sentido en que vas, así a más velocidad pasan más rápido y más largas. Nunca en el centro de la pantalla (no tapan hacia
// dónde vas) y en calidad baja no hay. Una sola llamada de dibujo.
//   const lines = createSpeedMist({ scene, camera, ctl, quality });  cada cuadro: lines.update(dt)   (?velocidad=0 las apaga)
import * as THREE from 'three';
import { flags } from '../flags.js';

export const SPEED_MIST = {
  FROM: 13, FULL: 26,   // (m/s: empiezan, y a pleno)
  COUNT: 40, RATE: 30,   // (cuántas puede haber y cuántas nacen por segundo a pleno)
  AHEAD: [10, 28], AROUND: [2.8, 8], LIFE: 1.6,   // (m adelante, m del costado del camino, s)
  WIDTH: [0.9, 2.2], STRETCH: 0.28, ALPHA: 0.09, COLOR: [0.8, 0.82, 0.86],   // (largo = velocidad × STRETCH)
};
const rand = (a, b) => a + Math.random() * (b - a);

export function createSpeedMist({ scene, camera, ctl, quality }) {
  const off = flags.get('velocidad') === '0';
  const N = SPEED_MIST.COUNT;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.attributes.position = quad.attributes.position; geo.attributes.uv = quad.attributes.uv;
  const place = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);   // x, y, z, ancho
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPlace', place); geo.setAttribute('aFade', fade);
  geo.instanceCount = N;
  const uniforms = { uDir: { value: new THREE.Vector3(0, 0, 1) }, uLength: { value: 4 },
    uColor: { value: new THREE.Color(...SPEED_MIST.COLOR) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false,
    vertexShader: /* glsl */`
      attribute vec4 aPlace; attribute float aFade; uniform vec3 uDir; uniform float uLength;
      varying vec2 vUv; varying float vA;
      void main() {
        vUv = uv;
        vec3 c = aPlace.xyz, side = normalize(cross(uDir, normalize(cameraPosition - c)));
        vec3 p = c + uDir * position.y * uLength + side * position.x * aPlace.w;
        float d = length(cameraPosition - p);
        vA = aFade * smoothstep(1.5, 4.0, d);   // (pegada a la cámara se deshace)
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; varying vec2 vUv; varying float vA;
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float a = exp(-q.x * q.x * 3.5) * exp(-q.y * q.y * 2.2);   // (muy difuminada: sin bordes)
        gl_FragColor = vec4(uColor, a * vA * ${SPEED_MIST.ALPHA.toFixed(3)});
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.raycast = () => {}; mesh.visible = false;
  if (!off) scene.add(mesh);

  const wisps = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), w: 1, life: 0, max: 1 }));
  const dir = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let owed = 0, next = 0, k = 0;

  return {
    mesh,
    update(dt) {
      if (off) return;
      const v = ctl.velocity, speed = v.length();
      const want = !ctl.onFloor && !ctl.swimming && !quality.set.name.startsWith('low')
        ? THREE.MathUtils.smoothstep(speed, SPEED_MIST.FROM, SPEED_MIST.FULL) : 0;
      k += (want - k) * (1 - Math.exp(-6 * dt));
      if (speed > 0.1) dir.copy(v).divideScalar(speed);
      uniforms.uDir.value.copy(dir);
      uniforms.uLength.value = Math.max(speed * SPEED_MIST.STRETCH, 1.5);
      owed += SPEED_MIST.RATE * want * dt;
      a.set(dir.y, -dir.x, 0); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); b.crossVectors(dir, a);   // (dos lados del camino)
      for (; owed >= 1; owed--) {
        const s = wisps[next]; next = (next + 1) % N;
        const ang = Math.random() * Math.PI * 2, r = rand(...SPEED_MIST.AROUND);
        s.p.copy(camera.position).addScaledVector(dir, rand(...SPEED_MIST.AHEAD)).addScaledVector(a, Math.cos(ang) * r).addScaledVector(b, Math.sin(ang) * r);
        s.w = rand(...SPEED_MIST.WIDTH); s.max = s.life = SPEED_MIST.LIFE * rand(0.7, 1.2);
      }
      let any = false;
      for (let i = 0; i < N; i++) {
        const s = wisps[i];
        if (s.life > 0) s.life -= dt;
        const t = s.life > 0 ? s.life / s.max : 0, f = Math.sin(Math.PI * t) * k;   // (nace y se deshace despacio)
        place.setXYZW(i, s.p.x, s.p.y, s.p.z, s.w);
        fade.setX(i, f); any ||= f > 0.002;
      }
      place.needsUpdate = fade.needsUpdate = true;
      mesh.visible = any;
    },
  };
}
