// LG5: lo que salta en un golpe fuerte: el destello de luz donde pega y los cascotes que arranca de la pared o el piso.
// La onda, el polvo y el freno del golpe los pone vfx.js. Los cascotes son una sola malla instanciada que no se descarta.
//   const crash = createCrash({ scene });  crash.flash(spawn, at, size);  crash.debris(at, normal, floorY);  crash.update(dt)
//   crash.glint(spawn, at, tint, size): el chispazo blanco, teñido del metal, que dura un par de cuadros
import * as THREE from 'three';

const COUNT = 80;
const GRAVITY = 14;
const SPHERE = new THREE.SphereGeometry(1, 24, 12);

const glow = () => new THREE.ShaderMaterial({
  uniforms: { uPower: { value: 1 } },
  vertexShader: /* glsl */`
    varying vec3 vN, vV;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float uPower; varying vec3 vN, vV;
    void main() {
      float f = abs(dot(normalize(vN), normalize(vV)));   // 1 en el centro, 0 en el borde
      vec3 color = mix(vec3(1.0, 0.45, 0.18), vec3(1.0, 0.96, 0.86), pow(f, 6.0));
      gl_FragColor = vec4(color, pow(f, 5.0) * uPower);   // centro fuerte y borde que no se nota: un destello, no una burbuja
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});

/** Un rayo del chispazo: blanco en el medio, el color del metal hacia la punta. La caja va de z 0 a z 1. */
const RAY = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
const spark = (tint) => new THREE.ShaderMaterial({
  uniforms: { uTint: { value: tint }, uPower: { value: 1 } },
  vertexShader: /* glsl */`
    varying float vZ;
    void main() { vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform vec3 uTint; uniform float uPower; varying float vZ;
    void main() {
      vec3 color = mix(vec3(1.0), uTint, smoothstep(0.1, 0.8, vZ));
      gl_FragColor = vec4(color, (1.0 - vZ) * uPower);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
});

/** La burbuja: solo el borde se ve (blanco por dentro del borde, el metal por fuera), el centro queda limpio. */
const rim = (tint) => new THREE.ShaderMaterial({
  uniforms: { uTint: { value: tint }, uPower: { value: 1 } },
  vertexShader: /* glsl */`
    varying vec3 vN, vV;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uTint; uniform float uPower; varying vec3 vN, vV;
    void main() {
      float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));   // 0 en el centro, 1 en el borde
      float a = pow(edge, 2.0);   // borde ancho y difuso
      gl_FragColor = vec4(mix(uTint, vec3(1.0), smoothstep(0.75, 1.0, edge) * 0.3), a * uPower);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});

export function createCrash({ scene }) {
  const tone = new THREE.Color();
  const mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x6e6254, roughness: 0.95, flatShading: true }), COUNT);
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.visible = false;
  scene.add(mesh);
  const chunks = Array.from({ length: COUNT }, () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), spin: new THREE.Euler(), turn: 0, size: 0, floor: 0, t: 0, life: 0 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), dir = new THREE.Vector3();
  let next = 0;
  for (let i = 0; i < COUNT; i++) mesh.setMatrixAt(i, m.makeScale(0, 0, 0));

  return {
    /** El destello: un centro casi blanco que se abre y se apaga rápido. `spawn` es el de vfx.js. */
    flash(spawn, at, size = 1) {
      const from = at.clone();
      spawn(new THREE.Mesh(SPHERE, glow()), false, 0.22, (k, ball) => {
        ball.position.copy(from);
        ball.scale.setScalar(size * (0.3 + 0.7 * (1 - (1 - k) ** 3)));
        ball.material.uniforms.uPower.value = (1 - k) ** 1.5;
      });
    },
    /** LG5: el chispazo de un poder o de un golpe: un punto blanco y rayos finos teñidos del metal, ~0,12 s. */
    glint(spawn, at, tint, size = 1, rays = 5) {
      const from = at.clone(), color = new THREE.Color().setRGB(...tint, THREE.SRGBColorSpace);
      spawn(new THREE.Mesh(SPHERE, glow()), false, 0.12, (k, ball) => {
        ball.position.copy(from);
        ball.scale.setScalar(size * 0.35 * (1 + k));
        ball.material.uniforms.uPower.value = 1.4 * (1 - k);
      });
      const n = rays + Math.floor(Math.random() * 3), ahead = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.6 - 0.6, Math.random() * 2 - 1).normalize();
        const long = size * (0.5 + Math.random() * 0.7), life = 0.1 + Math.random() * 0.06;
        spawn(new THREE.Mesh(RAY, spark(color)), false, life, (k, ray) => {
          ray.position.copy(from).addScaledVector(dir, long * 0.3 * k);
          ray.lookAt(ahead.copy(ray.position).add(dir));
          ray.scale.set(0.025 * size, 0.025 * size, long * (0.6 + 0.4 * k));
          ray.material.uniforms.uPower.value = 1 - k * k;
        });
      }
    },
    /** LG5: la burbuja de los poderes de percepción (estaño): una onda que se abre desde `at` hasta `radius` m, ~0,3 s. */
    bubble(spawn, at, tint, radius = 1.5) {
      const from = at.clone(), color = new THREE.Color().setRGB(...tint, THREE.SRGBColorSpace);
      for (const [delay, r, power] of [[0, radius, 0.4], [0.07, radius * 0.6, 0.24]]) {   // (Gabi: un 70 % más sutil)
        spawn(new THREE.Mesh(SPHERE, rim(color)), false, 0.3, (k, ball) => {
          ball.position.copy(from);
          ball.scale.setScalar(0.2 + r * (1 - (1 - k) ** 3));
          ball.material.uniforms.uPower.value = power * (1 - k) ** 1.5;
        }, delay);
      }
    },
    /** LG5: una onda de choque: una sola cáscara que se abre de golpe hasta `radius` m en `life` s y se apaga (el
     *  Frenesí al máximo). Como bubble, pero más fuerte, más corta y de una sola capa. */
    shock(spawn, at, tint, radius = 2.6, life = 0.2, power = 1) {
      const from = at.clone(), color = new THREE.Color().setRGB(...tint, THREE.SRGBColorSpace);
      spawn(new THREE.Mesh(SPHERE, rim(color)), false, life, (k, ball) => {
        ball.position.copy(from);
        ball.scale.setScalar(0.3 + radius * (1 - (1 - k) ** 2));
        ball.material.uniforms.uPower.value = power * (1 - k);
      });
    },
    /** Cascotes que saltan de `at` hacia afuera de la superficie (`normal`), caen y rebotan en `floorY`. */
    debris(at, normal, floorY, count = 18, color = null) {   // (color: el del piso que se rompe, LG2)
      for (let i = 0; i < count; i++) {
        const c = chunks[next];
        mesh.setColorAt(next, color ? tone.setRGB(...color).multiplyScalar(1.6 + Math.random() * 1.2) : tone.setScalar(1)); mesh.instanceColor.needsUpdate = true;
        next = (next + 1) % COUNT;
        dir.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().add(normal).normalize();
        c.pos.copy(at).addScaledVector(dir, 0.2);
        c.vel.copy(dir).multiplyScalar(2.5 + Math.random() * 4.5);
        c.vel.y += 1.5 + Math.random() * 2.5;
        c.size = 0.05 + Math.random() ** 2 * 0.12;
        c.spin.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        c.turn = 6 + Math.random() * 10;
        c.floor = floorY; c.t = 0; c.life = 1.1 + Math.random() * 0.7;
      }
    },
    get chunks() { return chunks.filter((c) => c.t < c.life).length; },
    update(dt) {
      let alive = false;
      chunks.forEach((c, i) => {
        if (c.life === 0) return;
        c.t += dt;
        if (c.t >= c.life) { c.life = 0; mesh.setMatrixAt(i, m.makeScale(0, 0, 0)); alive = true; return; }
        c.vel.y -= GRAVITY * dt;
        c.pos.addScaledVector(c.vel, dt);
        if (c.pos.y < c.floor + c.size * 0.5) {   // rebota poco y se frena
          c.pos.y = c.floor + c.size * 0.5;
          c.vel.y *= -0.3; c.vel.x *= 0.6; c.vel.z *= 0.6; c.turn *= 0.5;
        }
        c.spin.x += c.turn * dt; c.spin.z += c.turn * 0.7 * dt;
        const fade = Math.min((c.life - c.t) / 0.3, 1);
        mesh.setMatrixAt(i, m.compose(c.pos, q.setFromEuler(c.spin), s.setScalar(c.size * fade)));
        alive = true;
      });
      if (alive) mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = alive;
    },
  };
}
