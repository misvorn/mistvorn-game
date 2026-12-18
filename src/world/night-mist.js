// FG3 (Gabi, 2026-12-12): la bruma de noche: nubes sueltas, gris ceniza sobre la oscuridad, que nacen, cambian de forma y se
// cruzan por todos lados, cada una con su rumbo. Son planos que miran a la cámara con la nube dibujada en el sombreador
// (ruido que se retuerce con el tiempo): una sola llamada de dibujo. Nacen alrededor de la cámara y dan la vuelta al
// alejarse; pegadas a la cámara se abren, así no tapan a la que juega.
//   const mist = createNightMist(scene);  mist.level = 0..1 (0 no dibuja);  mist.update(time, cam, heightAt)
import * as THREE from 'three';

/** Los cinco niveles (Gabi): el 1 es el más leve y cada uno tiene un 50 % más de nubes que el anterior. 0: casi nada. */
export const MIST_LEVELS = [110, 440, 660, 990, 1485, 2228];
const COUNT = MIST_LEVELS[5], BOX = 104;
/** El ruido de las nubes, hecho una vez en una textura que se repite: calcularlo en cada píxel pesaba demasiado. */
function cloudNoise(size = 256, period = 8) {
  const grid = new Map(), at = (x, y, n, k) => { const id = k * 1e6 + ((y % n + n) % n) * 1000 + ((x % n + n) % n); if (!grid.has(id)) grid.set(id, Math.random()); return grid.get(id); };
  const ease = (f) => f * f * (3 - 2 * f), data = new Uint16Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let v = 0;
    [[1, 0.5], [2, 0.27], [4, 0.15], [8, 0.08]].forEach(([m, w], k) => {
      const n = period * m, x = i / size * n, y = j / size * n, xi = Math.floor(x), yi = Math.floor(y), u = ease(x - xi), t = ease(y - yi);
      v += w * ((at(xi, yi, n, k) * (1 - u) + at(xi + 1, yi, n, k) * u) * (1 - t) + (at(xi, yi + 1, n, k) * (1 - u) + at(xi + 1, yi + 1, n, k) * u) * t);
    });
    data[j * size + i] = THREE.DataUtils.toHalfFloat(v);
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.HalfFloatType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}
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
    const high = i % 2 === 1, w = high ? rand(24, 46) : rand(6, 17), a = Math.random() * Math.PI * 2, v = rand(0.5, 1.9);
    clouds.push({ x: rand(0, BOX), z: rand(0, BOX), g: 0, y: high ? rand(5, 34) : rand(0.6, 3.4), high, vx: Math.cos(a) * v, vz: Math.sin(a) * v, turn: rand(0.03, 0.09), phase: rand(0, 6.28), rise: rand(0.3, 1.2) });
    shape.setXYZW(i, w, w * (high ? rand(0.4, 0.65) : rand(0.35, 0.6)), Math.random() * 100, rand(14, 32));
  }
  geo.setAttribute('aPlace', place); geo.setAttribute('aShape', shape);
  geo.instanceCount = COUNT;
  const uniforms = { uNoise: { value: cloudNoise() }, uCount: { value: 0 }, uThick: { value: 0 }, uTime: { value: 0 }, uLevel: { value: 0 }, uLight: { value: new THREE.Color(0.0525, 0.056, 0.065) }, uDark: { value: new THREE.Color(0.006, 0.0065, 0.009) },
    uPlayer: { value: new THREE.Vector3(0, -1e4, 0) } };   // FG7: la bruma se abre alrededor de Vin
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aPlace; attribute vec4 aShape; uniform float uTime, uCount, uThick;
      varying vec2 vUv; varying vec3 vSeed; varying float vFade; varying float vOver; varying vec3 vWorld;
      void main() {
        vUv = uv;
        float life = uTime / aShape.w + aShape.z;
        vSeed = vec3(aShape.z, floor(life), aShape.x / aShape.y);   // (cada vida, otra nube)
        vec4 mv = viewMatrix * vec4(aPlace.xyz, 1.0);
        float d = length(mv.xyz);
        mv.xy += position.xy * aShape.xy;
        vec2 o = position.xy * aShape.xy;
        vWorld = aPlace.xyz + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * o.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * o.y;
        vOver = aPlace.y + o.x * viewMatrix[1][0] + o.y * viewMatrix[1][1] - aPlace.w;   // (cuánto sobre el suelo)
        gl_Position = projectionMatrix * mv;
        // nace y se deshace despacio; ni pegada a la cámara ni apareciendo de golpe en el borde
        // (las que entran o salen al cambiar de nivel, de a poco)
        // (FG4, Gabi: las altas nunca se deshacen del todo, así la bruma no deja claros; las bajas, las de la calle, se
        // borran al volar alto: desde arriba eran nubecitas sueltas)
        bool high = aPlace.y - aPlace.w > 5.0;
        vFade = clamp((uCount - float(gl_InstanceID)) / 60.0, 0.0, 1.0) * (high ? 1.3 : 1.0) * (high ? mix(0.5, 1.0, pow(sin(3.14159 * fract(life)), 0.7)) : pow(sin(3.14159 * fract(life)), 0.7)) * (high ? 1.0 : 1.0 - smoothstep(8.0, 20.0, cameraPosition.y - aPlace.y)) * smoothstep(mix(3.5, 2.5, uThick), mix(10.0, 6.0, uThick), d) * (1.0 - smoothstep(${(BOX * 0.36).toFixed(1)}, ${(BOX * 0.49).toFixed(1)}, d));
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uLevel, uThick; uniform vec3 uLight, uDark, uPlayer; uniform sampler2D uNoise;
      varying vec2 vUv; varying vec3 vSeed; varying float vFade; varying float vOver; varying vec3 vWorld;
      float fbm(vec2 p) { return texture2D(uNoise, p / 8.0).r; }
      void main() {
        if (vFade < 0.01) discard;
        vec2 q = vUv - 0.5, p = vec2(q.x * vSeed.z, q.y) * 2.6 + vSeed.x * 3.7 + vSeed.y * 11.3;
        float t = uTime * 0.09;
        vec2 warp = vec2(fbm(p + vec2(t, -t * 0.7)), fbm(p + vec2(5.2 - t * 0.8, 1.3 + t)));   // (se retuerce: la forma cambia todo el tiempo)
        float f = fbm(p * 1.15 + (warp - 0.5) * 2.6 + vec2(-t * 0.6, t * 0.35));
        float body = 1.0 - smoothstep(0.12, 0.5, length(q * vec2(1.0, 1.05)) + (warp.x - 0.5) * 0.28);   // (borde roto, no un óvalo)
        float a = smoothstep(0.36 - 0.12 * uThick, 0.68 - 0.14 * uThick, f * 0.75 + body * 0.36) * body * smoothstep(0.05, 1.8, vOver + (f - 0.5) * 1.6);   // (se deshace contra el piso)
        if (a < 0.01) discard;
        // panza oscura y lomo claro, como una nube con la luna arriba
        float lit = clamp(0.35 + q.y * 1.1 + (f - 0.5) * 1.9, 0.0, 1.0);
        // FG7 (Gabi): alrededor de Vin la bruma se abre siempre, con el borde roto por el mismo ruido
        float open = smoothstep(1.6, 4.5, length((vWorld - uPlayer) * vec3(1.0, 0.7, 1.0)) + (f - 0.5) * 1.5);
        gl_FragColor = vec4(mix(uDark, uLight, lit), min(a * open * vFade * uLevel * mix(0.72, 1.15, uThick) * 1.3, 0.97));   // (FG4, Gabi: 30 % más densas) (muchas y ralas: donde una toca una pared, el corte casi no se ve)
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -0.5;   /* (detrás de los efectos de los poderes, la ceniza y la lluvia: los tapaba) */ mesh.raycast = () => {}; mesh.visible = false; mesh.userData.nightMist = true;
  scene.add(mesh);
  const wrap = (v, c) => { const k = (v - c + BOX / 2) % BOX; return (k < 0 ? k + BOX : k) - BOX / 2 + c; };
  let last = 0, frame = 0, shown = -1;
  return {
    /** `count`: cuántas tiene que haber; llega de a poco (el clima cambia, no salta). */
    mesh, level: 0, count: MIST_LEVELS[1],
    update(time, cam, heightAt = null, player = null) {
      if (player) uniforms.uPlayer.value.copy(player);
      frame++;
      const dt = Math.min(Math.max(time - last, 0), 0.1); last = time;
      mesh.visible = this.level > 0.01;
      if (!mesh.visible) return;
      if (shown < 0) shown = this.count;
      shown += (this.count - shown) * Math.min(dt * 0.5, 1);
      uniforms.uCount.value = shown + 30;
      // (cada nivel, además, más espesas y más cerca tuyo: 0 en el 1, 1 en el 5)
      uniforms.uThick.value = THREE.MathUtils.clamp(Math.log(Math.max(shown, 1) / MIST_LEVELS[1]) / Math.log(MIST_LEVELS[5] / MIST_LEVELS[1]), 0, 1);
      const drawn = geo.instanceCount = Math.min(Math.ceil(uniforms.uCount.value), COUNT);
      uniforms.uTime.value = time; uniforms.uLevel.value = this.level;
      for (let i = 0; i < drawn; i++) {
        const c = clouds[i];
        // el rumbo serpentea, no van todas con el mismo viento
        const a = Math.sin(time * c.turn + c.phase) * 1.4, cos = Math.cos(a), sin = Math.sin(a);
        c.x = wrap(c.x + (c.vx * cos - c.vz * sin) * dt, cam.x); c.z = wrap(c.z + (c.vx * sin + c.vz * cos) * dt, cam.z);
        if ((i + frame) % 8 === 0) c.g = heightAt?.(c.x, c.z) ?? 0;   // (de a una parte por cuadro: se mueven lento)
        // (FG4, Gabi: las altas suben con vos al volar y llegan más arriba: mirando para arriba o en las alturas no se abría)
        const g = c.g, base = c.high ? Math.max(g, cam.y - 16) : g;
        place.setXYZW(i, c.x, base + c.y + Math.sin(time * 0.13 + c.phase * 3) * c.rise, c.z, g);
      }
      place.needsUpdate = true;
    },
  };
}
