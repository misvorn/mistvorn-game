// FG3 (Gabi, 2026-12-12): la bruma de noche: nubes sueltas, gris ceniza sobre la oscuridad, que nacen, cambian de forma y se
// cruzan por todos lados, cada una con su rumbo. Son planos que miran a la cámara con la nube dibujada en el sombreador
// (ruido que se retuerce con el tiempo): una sola llamada de dibujo. Nacen alrededor de la cámara y dan la vuelta al
// alejarse; pegadas a la cámara se abren, así no tapan a la que juega.
//   const mist = createNightMist(scene);  mist.level = 0..1 (0 no dibuja);  mist.update(time, cam, heightAt)
import * as THREE from 'three';

/** Cuántas hay como mucho; `mist.count` dice cuántas se dibujan (weather.js: 440 con poca niebla, 600 con mucha). */
const COUNT = 600, BOX = 104;
const rand = (a, b) => a + Math.random() * (b - a);

export function createNightMist(scene) {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.attributes.position = quad.attributes.position; geo.attributes.uv = quad.attributes.uv;
  const place = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const shape = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);   // ancho, alto, semilla, período
  const clouds = [];
  for (let i = 0; i < COUNT; i++) {
    // la mitad se arrastra por la calle; la otra mitad, altas, grandes y más densas, hace de techo: casi no se ve para arriba
    const high = i % 2 === 1, w = high ? rand(18, 38) : rand(6, 17), a = Math.random() * Math.PI * 2, v = rand(0.5, 1.9);
    clouds.push({ x: rand(0, BOX), z: rand(0, BOX), g: 0, y: high ? rand(6, 24) : rand(0.6, 3.4), vx: Math.cos(a) * v, vz: Math.sin(a) * v, turn: rand(0.03, 0.09), phase: rand(0, 6.28), rise: rand(0.3, 1.2) });
    shape.setXYZW(i, w, w * (high ? rand(0.4, 0.65) : rand(0.35, 0.6)), Math.random() * 100, rand(14, 32));
  }
  geo.setAttribute('aPlace', place); geo.setAttribute('aShape', shape);
  geo.instanceCount = COUNT;
  const uniforms = { uTime: { value: 0 }, uLevel: { value: 0 }, uLight: { value: new THREE.Color(0.105, 0.112, 0.13) }, uDark: { value: new THREE.Color(0.012, 0.013, 0.018) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aPlace; attribute vec4 aShape; uniform float uTime;
      varying vec2 vUv; varying vec3 vSeed; varying float vFade; varying float vOver;
      void main() {
        vUv = uv;
        float life = uTime / aShape.w + aShape.z;
        vSeed = vec3(aShape.z, floor(life), aShape.x / aShape.y);   // (cada vida, otra nube)
        vec4 mv = viewMatrix * vec4(aPlace.xyz, 1.0);
        float d = length(mv.xyz);
        mv.xy += position.xy * aShape.xy;
        vec2 o = position.xy * aShape.xy;
        vOver = aPlace.y + o.x * viewMatrix[1][0] + o.y * viewMatrix[1][1] - aPlace.w;   // (cuánto sobre el suelo)
        gl_Position = projectionMatrix * mv;
        // nace y se deshace despacio; ni pegada a la cámara ni apareciendo de golpe en el borde
        vFade = (aPlace.y - aPlace.w > 5.0 ? 1.3 : 1.0) * pow(sin(3.14159 * fract(life)), 0.7) * smoothstep(3.5, 10.0, d) * (1.0 - smoothstep(${(BOX * 0.36).toFixed(1)}, ${(BOX * 0.49).toFixed(1)}, d));
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uLevel; uniform vec3 uLight, uDark;
      varying vec2 vUv; varying vec3 vSeed; varying float vFade; varying float vOver;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { return n(p) * 0.5 + n(p * 2.1 + 7.3) * 0.27 + n(p * 4.3 + 3.1) * 0.15 + n(p * 8.7) * 0.08; }
      void main() {
        if (vFade < 0.01) discard;
        vec2 q = vUv - 0.5, p = vec2(q.x * vSeed.z, q.y) * 2.6 + vSeed.x * 3.7 + vSeed.y * 11.3;
        float t = uTime * 0.09;
        vec2 warp = vec2(fbm(p + vec2(t, -t * 0.7)), fbm(p + vec2(5.2 - t * 0.8, 1.3 + t)));   // (se retuerce: la forma cambia todo el tiempo)
        float f = fbm(p * 1.15 + (warp - 0.5) * 2.6 + vec2(-t * 0.6, t * 0.35));
        float body = 1.0 - smoothstep(0.12, 0.5, length(q * vec2(1.0, 1.05)) + (warp.x - 0.5) * 0.28);   // (borde roto, no un óvalo)
        float a = smoothstep(0.36, 0.68, f * 0.75 + body * 0.36) * body * smoothstep(0.05, 1.8, vOver + (f - 0.5) * 1.6);   // (se deshace contra el piso)
        if (a < 0.01) discard;
        // panza oscura y lomo claro, como una nube con la luna arriba
        float lit = clamp(0.35 + q.y * 1.1 + (f - 0.5) * 1.9, 0.0, 1.0);
        gl_FragColor = vec4(mix(uDark, uLight, lit), min(a * vFade * uLevel * 0.72, 0.95));   // (muchas y ralas: donde una toca una pared, el corte casi no se ve)
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.raycast = () => {}; mesh.visible = false; mesh.userData.nightMist = true;
  scene.add(mesh);
  const wrap = (v, c) => { const k = (v - c + BOX / 2) % BOX; return (k < 0 ? k + BOX : k) - BOX / 2 + c; };
  let last = 0, frame = 0;
  return {
    mesh, level: 0, count: COUNT,
    update(time, cam, heightAt = null) {
      frame++;
      const dt = Math.min(Math.max(time - last, 0), 0.1); last = time;
      mesh.visible = this.level > 0.01;
      if (!mesh.visible) return;
      geo.instanceCount = Math.min(this.count, COUNT);
      uniforms.uTime.value = time; uniforms.uLevel.value = this.level;
      clouds.forEach((c, i) => {
        // el rumbo serpentea, no van todas con el mismo viento
        const a = Math.sin(time * c.turn + c.phase) * 1.4, cos = Math.cos(a), sin = Math.sin(a);
        c.x = wrap(c.x + (c.vx * cos - c.vz * sin) * dt, cam.x); c.z = wrap(c.z + (c.vx * sin + c.vz * cos) * dt, cam.z);
        if ((i + frame) % 8 === 0) c.g = heightAt?.(c.x, c.z) ?? 0;   // (de a una parte por cuadro: se mueven lento)
        const g = c.g;
        place.setXYZW(i, c.x, g + c.y + Math.sin(time * 0.13 + c.phase * 3) * c.rise, c.z, g);
      });
      place.needsUpdate = true;
    },
  };
}
