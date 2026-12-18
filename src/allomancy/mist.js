// A thread of mist between two points: a soft ribbon facing the camera, with wisps that drift along it.
//   const thread = createMistThread(scene);  thread.show(from, to, colorA, colorB, strength, time, camera, pulse) / thread.hide()
//   held (LG1): thread.held(flow, thick): agarrado, más gruesa (thick) y con pulsos que corren hacia la punta (flow 1, empujar) o
//   hacia vos (flow -1, tirar); held(0, 1) la vuelve a la de mirar.
//   pulse (G4): de 0 a 1, dónde va la onda que corre por la hebra cuando se usa el poder (vfx.js); sin él, no hay
import * as THREE from 'three';

const N = 32, WIDTH = 0.3;
/** The colours as seen in the world: iron's own grey vanished into the grey sky, so it shows as bright silver. */
export const MIST = { steel: [0.35, 0.6, 1.0], iron: [0.9, 0.95, 1.0] };
/** LG1 (Gabi, 2026-12-18): la hebra agarrada: pulsos a SPEED m/s, uno cada 2π/FREQ m, finos con SHARP, cuánto suman (ALPHA, GLOW) y
 *  cuánto más gruesa (THICK). */
export const FLOW = { SPEED: '6.0', FREQ: '2.2', SHARP: '6.0', ALPHA: '0.55', GLOW: '1.2', THICK: 1.7 };

export function createMistThread(scene, N = 32, WIDTH = 0.3) {   // (N tramos y WIDTH m de ancho: la Lluvia usa otros)
  const position = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), index = [];
  for (let i = 0; i <= N; i++) uv.set([i / N, -1, i / N, 1], i * 4);
  for (let i = 0; i < N; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const uniforms = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uTime: { value: 0 }, uLength: { value: 1 }, uStrength: { value: 1 }, uPulse: { value: -9 }, uFlow: { value: 0 } };
  let thick = 1;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uA, uB; uniform float uTime, uLength, uStrength, uPulse, uFlow; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float along = vUv.x * uLength;
        float wisp = noise(vec2(along * 1.6 - uTime * 3.0, vUv.y * 2.5 + uTime * 0.7)) * 0.65 + noise(vec2(along * 4.5 - uTime * 5.0, vUv.y * 4.0)) * 0.35;
        float body = pow(max(1.0 - abs(vUv.y), 0.0), 1.8);
        float core = pow(max(1.0 - abs(vUv.y) * 4.0, 0.0), 2.0);   // a faint filament, so it still points somewhere
        float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float wave = exp(-pow((vUv.x - uPulse) * uLength / 0.7, 2.0)) * body * (0.6 + 0.4 * wisp);   // la onda: un tramo encendido
        // LG1: agarrada, pulsos que corren por la hebra (hacia la punta empujando, hacia vos tirando)
        float beat = abs(uFlow) * pow(0.5 + 0.5 * sin((along - uFlow * uTime * ${FLOW.SPEED}) * ${FLOW.FREQ}), ${FLOW.SHARP}) * (body * 0.7 + core);
        float alpha = (body * smoothstep(0.25, 0.85, wisp) + core * 0.8) * ends * uStrength + (wave + beat * ${FLOW.ALPHA}) * ends;
        gl_FragColor = vec4(mix(uA, uB, smoothstep(0.35, 0.65, noise(vec2(along * 0.9 - uTime * 1.5, 7.0)))) * (1.0 + wave * 1.5 + beat * ${FLOW.GLOW}) + core * (0.25 + abs(uFlow) * 0.35), alpha);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 11;
  scene.add(mesh);
  const dir = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3(), eye = new THREE.Vector3();

  return {
    mesh,
    show(from, to, colorA, colorB, strength, time, camera, pulse = -9) {
      const length = dir.subVectors(to, from).length();
      if (length < 0.05) { mesh.visible = false; return; }
      dir.divideScalar(length);
      for (let i = 0; i <= N; i++) {
        const u = i / N, loose = Math.sin(u * Math.PI);   // tied at both ends, drifting in between
        at.copy(from).addScaledVector(dir, u * length);
        side.crossVectors(dir, eye.subVectors(camera.position, at)).normalize();
        up.crossVectors(side, dir);
        at.addScaledVector(side, Math.sin(u * length * 2.1 - time * 4) * 0.05 * loose)
          .addScaledVector(up, Math.sin(u * length * 1.3 - time * 2.6) * 0.04 * loose);
        const half = WIDTH * thick / 2 * (0.35 + 0.65 * loose);
        position.set([at.x - side.x * half, at.y - side.y * half, at.z - side.z * half, at.x + side.x * half, at.y + side.y * half, at.z + side.z * half], i * 6);
      }
      geometry.attributes.position.needsUpdate = true;
      uniforms.uA.value.setRGB(...colorA, THREE.SRGBColorSpace);
      uniforms.uB.value.setRGB(...colorB, THREE.SRGBColorSpace);
      uniforms.uTime.value = time; uniforms.uLength.value = length; uniforms.uStrength.value = strength; uniforms.uPulse.value = pulse;
      mesh.visible = true;
    },
    /** La misma hebra siguiendo una poligonal de N + 1 puntos (la Lluvia: el trazo con forma). */
    path(points, colorA, colorB, strength, time, camera, pulse = -9) {
      let length = 0;
      for (let i = 1; i <= N; i++) length += points[i].distanceTo(points[i - 1]);
      if (length < 0.05) { mesh.visible = false; return; }
      let run = 0;
      for (let i = 0; i <= N; i++) {
        if (i) run += points[i].distanceTo(points[i - 1]);
        const u = run / length, loose = Math.sin(Math.min(Math.max(u, 0), 1) * Math.PI);
        at.copy(points[i]);
        dir.subVectors(points[Math.min(i + 1, N)], points[Math.max(i - 1, 0)]).normalize();
        side.crossVectors(dir, eye.subVectors(camera.position, at)).normalize();
        const half = WIDTH * thick / 2 * (0.5 + 0.5 * loose);
        position.set([at.x - side.x * half, at.y - side.y * half, at.z - side.z * half, at.x + side.x * half, at.y + side.y * half, at.z + side.z * half], i * 6);
        uv[i * 4] = uv[i * 4 + 2] = u;
      }
      geometry.attributes.position.needsUpdate = true; geometry.attributes.uv.needsUpdate = true;
      uniforms.uA.value.setRGB(...colorA, THREE.SRGBColorSpace);
      uniforms.uB.value.setRGB(...colorB, THREE.SRGBColorSpace);
      uniforms.uTime.value = time; uniforms.uLength.value = length; uniforms.uStrength.value = strength; uniforms.uPulse.value = pulse;
      mesh.visible = true;
    },
    /** LG1: agarrada (flow ±1, thick) o mirando (0, 1). */
    held(flow = 0, t = 1) { uniforms.uFlow.value = flow; thick = t; },
    hide() { mesh.visible = false; },
  };
}
