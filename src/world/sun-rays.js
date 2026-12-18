// FG7 (Gabi, 2026-12-17): rayos de sol entre la ceniza, de día. No están siempre: de vez en cuando (Gabi: 3 a 5 veces cada
// 5 minutos) el sol abre un hueco y bajan unos haces de luz cálida alrededor tuyo, que se encienden despacio, duran un rato y
// se apagan. Cada haz es un plano que gira sobre su eje (la dirección del sol) para mirar siempre a la cámara, con los bordes
// suaves y vetas que se mueven: una sola llamada de dibujo, aditivo, sin escribir profundidad.
//   const rays = createSunRays(scene);  rays.update(time, cam, sunDir, on)   (on: de día y sin lluvia)   ?rayos=1 los deja prendidos
import * as THREE from 'three';
import { flags } from '../flags.js';

// (Gabi: de 9 haces a 3 y 30 % menos intensos; después, la mitad)
export const SUN_RAYS = {
  COUNT: 3, GAP: [55, 95], LAST: [14, 22], FADE: 4,   // (s: entre uno y otro, cuánto dura, cuánto tarda en prenderse)
  WIDTH: [3, 9], LENGTH: 420, AROUND: [10, 45], STRENGTH: 0.14, STEEP: 0.3, TAIL: 170,   // (apuntan al sol de verdad; STEEP: lo más acostados que
  // pueden bajar. LENGTH: llegan casi hasta el cielo y se van desvaneciendo hacia el sol de a poco, TAIL m: Gabi, se cortaban de golpe)
  COLOR: [1, 0.62, 0.32],
};
const rand = (a, b) => a + Math.random() * (b - a);

export function createSunRays(scene) {
  const forced = flags.get('rayos') === '1';
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);   // (y: 0 en el piso, 1 arriba, hacia el sol)
  geo.index = quad.index; geo.attributes.position = quad.attributes.position; geo.attributes.uv = quad.attributes.uv;
  const place = new THREE.InstancedBufferAttribute(new Float32Array(SUN_RAYS.COUNT * 4), 4);   // x, y, z del pie, ancho
  const seed = new THREE.InstancedBufferAttribute(new Float32Array(SUN_RAYS.COUNT), 1);
  for (let i = 0; i < SUN_RAYS.COUNT; i++) seed.setX(i, Math.random() * 100);
  geo.setAttribute('aPlace', place); geo.setAttribute('aSeed', seed);
  geo.instanceCount = SUN_RAYS.COUNT;
  const uniforms = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uLength: { value: SUN_RAYS.LENGTH }, uTime: { value: 0 }, uOn: { value: 0 },
    uColor: { value: new THREE.Color(...SUN_RAYS.COLOR).multiplyScalar(SUN_RAYS.STRENGTH) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */`
      attribute vec4 aPlace; attribute float aSeed; uniform vec3 uSun; uniform float uLength;
      varying vec2 vUv; varying float vSeed; varying float vNear; varying float vAlong;
      void main() {
        vUv = uv; vSeed = aSeed; vAlong = position.y * uLength;
        vec3 foot = aPlace.xyz, toCam = normalize(cameraPosition - foot);
        vec3 side = normalize(cross(uSun, toCam));   // (gira sobre el eje para mirarte)
        vec3 p = foot + uSun * position.y * uLength + side * position.x * aPlace.w * (1.0 - position.y * 0.6);   // (más finos hacia el sol)
        vNear = smoothstep(4.0, 12.0, length(cameraPosition - p));   // (pegado a la cámara se apaga)
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uTime, uOn; varying vec2 vUv; varying float vSeed; varying float vNear; varying float vAlong;
      void main() {
        float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float streak = 0.6 + 0.4 * sin(vUv.x * 23.0 + vSeed * 7.0 + uTime * 0.25) * sin(vUv.x * 9.0 - vSeed + uTime * 0.13);
        float a = across * across * streak * smoothstep(0.0, 10.0, vAlong) * exp(-vAlong / ${SUN_RAYS.TAIL.toFixed(1)}) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
        float breathe = 0.75 + 0.25 * sin(uTime * 0.4 + vSeed * 3.0);
        gl_FragColor = vec4(uColor * a * breathe * uOn * vNear, 1.0);
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.raycast = () => {}; mesh.visible = false;
  scene.add(mesh);

  let next = rand(20, 45), until = -1, start = 0, placed = false;
  const spread = (cam) => {
    for (let i = 0; i < SUN_RAYS.COUNT; i++) {
      const a = Math.random() * Math.PI * 2, d = rand(...SUN_RAYS.AROUND);
      place.setXYZW(i, cam.x + Math.cos(a) * d, 0, cam.z + Math.sin(a) * d, rand(...SUN_RAYS.WIDTH));
    }
    place.needsUpdate = true; placed = true;
  };

  return {
    mesh,
    /** `sun`: hacia dónde está el sol (unitario); `on`: si puede haber (de día, sin lluvia). `heightAt` apoya el pie de cada haz. */
    update(time, cam, sun, on, heightAt = null) {
      uniforms.uTime.value = time;
      uniforms.uSun.value.set(sun.x, Math.max(sun.y, SUN_RAYS.STEEP), sun.z).normalize();
      if (!on) { mesh.visible = false; uniforms.uOn.value = 0; until = -1; return; }
      if (forced && until < time) { start = time - SUN_RAYS.FADE; until = time + 1e6; spread(cam); }
      if (until < 0 && time >= next) { start = time; until = time + rand(...SUN_RAYS.LAST); spread(cam); }
      if (until >= 0) {
        const f = Math.min((time - start) / SUN_RAYS.FADE, (until - time) / SUN_RAYS.FADE, 1);
        uniforms.uOn.value = Math.max(f, 0);
        if (time >= until) { until = -1; next = time + rand(...SUN_RAYS.GAP); }
      } else uniforms.uOn.value = 0;
      mesh.visible = uniforms.uOn.value > 0.001;
      if (mesh.visible && placed && heightAt) {
        for (let i = 0; i < SUN_RAYS.COUNT; i++) place.setY(i, heightAt(place.getX(i), place.getZ(i)) - 2);
        place.needsUpdate = true; placed = false;
      }
    },
  };
}
