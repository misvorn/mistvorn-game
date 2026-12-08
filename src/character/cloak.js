// Las tiras de la capa de bruma de Vin (G5): la parte de abajo de la capa. Tres capas de tiras de lana (largas abajo,
// medianas y cortas encima) que nacen bajo el cuello y caen por los hombros y la espalda. Cada tira es una cadena de
// partículas (Verlet) con gravedad, un poco de aire y choques contra el cuerpo (cápsulas en los huesos): flotan, se abren
// con el movimiento y los brazos y las piernas no las atraviesan. La parte de arriba, fija, va en mistcloak.glb.
//   const cloak = createCloak(byName);  scene.add(cloak.mesh);  cada cuadro, con los huesos ya puestos: cloak.update(dt)
// Se arma con Vin en su pose de reposo (pose T) y ya escalada: los anclajes quedan en el espacio de Spine2.
import * as THREE from 'three';

/**
 * Las capas, de adentro hacia afuera. `ring`: dónde nacen (pose de reposo, m; `dy` respecto del hueso Neck), por
 * dentro del cuello de tela (mistcloak.glb), así salen por debajo de su borde y no asoman encima; `open`: rad a cada lado del frente sin
 * tiras (van solo en la espalda: a los costados caían sobre los brazos y los atravesaban); `length`: largo (m; sin `length`, hasta `hem` del piso); `skin`: cuánto se despegan del
 * cuerpo (las de afuera más, así quedan encima de las otras).
 */
const LAYERS = [
  { strips: 17, seg: 12, ring: { dy: 0.018, rx: 0.12, rz: 0.1 }, open: 1.85, hem: 0.3, width: [0.12, 0.09], skin: 0.012, shade: 0.8 },
  { strips: 14, seg: 10, ring: { dy: 0.021, rx: 0.125, rz: 0.105 }, open: 1.9, length: [0.72, 0.9], width: [0.13, 0.1], skin: 0.026, shade: 0.92 },
  { strips: 12, seg: 8, ring: { dy: 0.024, rx: 0.13, rz: 0.11 }, open: 1.95, length: [0.45, 0.62], width: [0.14, 0.11], skin: 0.04, shade: 1 },
];
const TIED = 3;                      // cuántas partículas de arriba van atadas a las tiras vecinas de su capa
/** Lo que las tiras no atraviesan: [hueso, hueso, radio]. */
const CAPSULES = [
  ['Hips', 'Spine2', 0.13], ['Spine2', 'Neck', 0.11], ['LeftUpLeg', 'RightUpLeg', 0.1],
  ['LeftUpLeg', 'LeftLeg', 0.085], ['RightUpLeg', 'RightLeg', 0.085], ['LeftLeg', 'LeftFoot', 0.06], ['RightLeg', 'RightFoot', 0.06],
  ['LeftShoulder', 'LeftArm', 0.075], ['RightShoulder', 'RightArm', 0.075],   // por encima de los hombros caen las tiras
  ['LeftArm', 'LeftForeArm', 0.065], ['RightArm', 'RightForeArm', 0.065], ['LeftForeArm', 'LeftHand', 0.05], ['RightForeArm', 'RightHand', 0.05],
];
const GRAVITY = new THREE.Vector3(0, -9.8, 0);
// Cuánto del movimiento del cuerpo sienten las tiras como inercia (1: todo, quedan atrás en el mundo; 0: pegadas al
// cuerpo, rígidas). El resto se lo lleva el cuerpo. Es el "inertia scale" de la tela de Unreal y Unity.
const INERTIA = 0.385;
const MAX_SPEED = 3.85;              // m/s: una tira no se mueve más rápido que esto respecto del cuerpo (no sale volando)
// En el aire (G21): con el tope del piso volando aleteaba solo ~13° de punta a punta y se veía tiesa. Con más margen la
// tela se mueve, y el viento del vuelo (m/s² por m/s, hasta GUST) la lleva hacia atrás en vez de dejarla colgando.
const MAX_SPEED_AIR = 6.5;
const STREAM = 3;
const MAX_LAG = [4.5, 3];            // m/s: lo más que se queda atrás, en horizontal y en vertical (cayendo o subiendo
                                     // rápido se estiraban como varas; el esprint queda como estaba)
// G21: en el piso la tela se queda atrás solo esta parte de lo que se quedaría en el aire: corriendo se estiraba casi
// como volando (33° de media corriendo, 57° esprintando, 79° volando)
const GROUND_LAG = 0.4;
const LENGTH = 1.1;                  // todas un 10% más largas que lo que dicen las capas
const WIDTH_SPREAD = 0.3;            // cada tira, entre un 30% más angosta y un 30% más ancha (más irregular)
const SUB = 4;                       // la malla dibuja 4 filas por cada partícula (curva suave entre ellas): 4 veces las caras
const DAMPING = 0.98;                // por subpaso: el aire frena la lana
// Aleteo: con el cuerpo en movimiento, cada tira flamea (afuera y adentro, y un poco de costado) con su propio ritmo,
// más fuerte hacia la punta y cuanto más rápido va (m/s² por cada m/s). Y se tuerce sobre su largo (rad por m/s).
const FLUTTER = 3.6;                 // en el aire (G21: era 2,2; Gabi quería que se notara más)
// en el piso aletea menos, y cada tira con su fuerza (entre 0,4 y 1,6 veces): si van todas iguales se mueven pegadas
const FLUTTER_GROUND = 2.2, FLUTTER_SPREAD = 0.6;
const GUST = 10;                     // m/s: de acá para arriba no aletea más fuerte
const TWIST = 0.08;

export function createCloak(byName) {
  const spine = byName.Spine2;
  spine.updateWorldMatrix(true, false);
  const toLocal = spine.matrixWorld.clone().invert();
  const neck = byName.Neck.getWorldPosition(new THREE.Vector3());
  // el frente de Vin en reposo, perpendicular a la línea de los hombros (antes, hacia donde apunta el pie izquierdo:
  // abierto hacia afuera, giraba toda la capa y las tiras de la derecha caían sobre el brazo)
  const side = byName.LeftArm.getWorldPosition(new THREE.Vector3()).sub(byName.RightArm.getWorldPosition(new THREE.Vector3())).setY(0).normalize();   // hacia la izquierda de ella
  const front = new THREE.Vector3().crossVectors(side, new THREE.Vector3(0, 1, 0));
  const floor = Math.min(byName.LeftToeBase.getWorldPosition(new THREE.Vector3()).y, byName.RightToeBase.getWorldPosition(new THREE.Vector3()).y);
  const strips = [];
  let count = 0;
  for (const [l, L] of LAYERS.entries()) {
    const span = 2 * Math.PI - 2 * L.open;
    for (let i = 0; i < L.strips; i++) {
      const seed = Math.abs(Math.sin((l * 100 + i) * 12.9898) * 43758.5453 % 1);
      const seed2 = (seed * 9.73 + 0.31) % 1;   // otra suerte, para lo que no tiene que ir parejo con el lugar
      const a = L.open + ((i + 0.5 + 0.35 * (seed - 0.5)) / L.strips) * span;   // 0 adelante, π atrás
      const out = new THREE.Vector3().addScaledVector(front, Math.cos(a)).addScaledVector(side, Math.sin(a));
      const at = new THREE.Vector3(neck.x, neck.y + L.ring.dy - 0.02 * Math.cos(a), neck.z)
        .addScaledVector(front, Math.cos(a) * L.ring.rz - 0.01).addScaledVector(side, Math.sin(a) * L.ring.rx);
      const tangent = new THREE.Vector3().addScaledVector(front, -Math.sin(a)).addScaledVector(side, Math.cos(a));
      const length = LENGTH * (L.length ? THREE.MathUtils.lerp(L.length[0], L.length[1], seed) : (at.y - floor - L.hem) * (0.92 + 0.14 * seed));
      const seed3 = (seed * 5.37 + 0.71) % 1;
      strips.push({
        layer: L, row: i, base: count, seg: length / L.seg, seed,
        anchor: at.clone().applyMatrix4(toLocal), out: out.clone().transformDirection(toLocal), tangent: tangent.transformDirection(toLocal),
        p: [], q: [], last: new THREE.Vector3(Infinity, 0, 0), at: new THREE.Vector3(), dir: new THREE.Vector3(), breeze: 0,
        // cada tira pesa distinto y aletea a su ritmo: así no se mueven todas juntas como un bloque
        inertia: INERTIA * (0.7 + 0.6 * seed2), amp: 1 + FLUTTER_SPREAD * (2 * ((seed * 3.17 + 0.53) % 1) - 1), freq: 2 * Math.PI * (1.6 + 2 * seed2), flank: new THREE.Vector3(), w: [],
        thin: 1 + WIDTH_SPREAD * (2 * seed3 - 1),
      });
      count += (L.seg * SUB + 1) * 2;
    }
  }
  const frontL = front.clone().transformDirection(toLocal);
  const frontW = new THREE.Vector3(), axis = new THREE.Vector3();
  const capsules = CAPSULES.map(([a, b, r]) => ({
    a: byName[a], b: byName[b], r, pa: new THREE.Vector3(), pb: new THREE.Vector3(), d: new THREE.Vector3(), mid: new THREE.Vector3(), l2: 1, reach: 0,
  }));

  // la malla: dos vértices por partícula (los bordes de la tira)
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new Float32Array(count * 2), strip = new Float32Array(count * 3), index = [];
  for (const s of strips) {
    const rows = s.layer.seg * SUB, length = s.seg * s.layer.seg;
    for (let r = 0; r <= rows; r++) {
      const o = s.base + r * 2;
      uv.set([0, r / rows, 1, r / rows], o * 2);
      strip.set([s.seed, s.layer.shade, length, s.seed, s.layer.shade, length], o * 3);
      if (r < rows) index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
    for (let k = 0; k <= s.layer.seg; k++) s.w.push(new THREE.Vector3());
  }
  geometry.setAttribute('position', position);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('aStrip', new THREE.BufferAttribute(strip, 3));
  geometry.setIndex(index);
  const fabric = { value: null };
  const mesh = new THREE.Mesh(geometry, createClothMaterial(fabric));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const tangent = new THREE.Vector3(), v = new THREE.Vector3();
  const d = new THREE.Vector3(), w = new THREE.Vector3(), dir = new THREE.Vector3();
  let time = 0;
  const carry = new THREE.Matrix4(), lastSpine = new THREE.Matrix4(), moved = new THREE.Vector3(), turn = new THREE.Vector3();
  const delta = new THREE.Vector3(), extra = new THREE.Vector3(), wind = new THREE.Vector3();
  let started = false, gust = 0;

  /** Deja colgando quieta una tira (al empezar, o si Vin se teletransportó). */
  function hang(s) {
    for (let k = 0; k <= s.layer.seg; k++) {
      const p = (s.p[k] ??= new THREE.Vector3()).copy(s.at).addScaledVector(s.dir, Math.min(k * s.seg * 0.6, 0.12));
      p.y -= k * s.seg * 0.94;
      (s.q[k] ??= new THREE.Vector3()).copy(p);
    }
  }

  /** Empuja un punto afuera de todas las cápsulas (en números sueltos: es lo que más se repite en cada cuadro). */
  function collide(p, skin) {
    for (const cap of capsules) {
      const mx = p.x - cap.mid.x, my = p.y - cap.mid.y, mz = p.z - cap.mid.z, reach = cap.reach + skin;
      if (mx * mx + my * my + mz * mz > reach * reach) continue;   // lejos de esta cápsula
      const ax = p.x - cap.pa.x, ay = p.y - cap.pa.y, az = p.z - cap.pa.z, dd = cap.d;
      const t = Math.min(Math.max((ax * dd.x + ay * dd.y + az * dd.z) / cap.l2, 0), 1);
      const wx = ax - dd.x * t, wy = ay - dd.y * t, wz = az - dd.z * t, l2 = wx * wx + wy * wy + wz * wz, r = cap.r + skin;
      if (l2 < r * r && l2 > 1e-10) { const l = Math.sqrt(l2), k = (r - l) / l; p.x += wx * k; p.y += wy * k; p.z += wz * k; }
    }
  }

  return {
    mesh,
    /** La tela del cuello (su textura de color), para que las tiras sean de la misma lana. */
    useFabric(map) { fabric.value = map; mesh.material.needsUpdate = true; },
    /** Que el próximo cuadro la vuelva a colgar del cuello (al ponérsela de nuevo). */
    reset() { started = false; },
    /** Para los chequeos: las tiras (partículas `p`, anclaje `at`, capa) y las cápsulas del cuerpo. */
    debug: { strips, capsules },
    /** `floor`: alto del piso bajo ella (F5); en el aire, -Infinity. shortcut: piso plano a la altura de los pies, un
     * rayo por tira si en escaleras o aleros se nota. */
    update(dt, floor = -Infinity) {
      dt = Math.min(dt, 1 / 30);
      time += dt;
      for (const cap of capsules) {
        cap.a.getWorldPosition(cap.pa); cap.b.getWorldPosition(cap.pb);
        cap.d.subVectors(cap.pb, cap.pa); cap.l2 = cap.d.lengthSq() || 1e-9;
        cap.mid.addVectors(cap.pa, cap.pb).multiplyScalar(0.5); cap.reach = Math.sqrt(cap.l2) / 2 + cap.r;
      }
      frontW.copy(frontL).transformDirection(spine.matrixWorld).setY(0).normalize();   // en horizontal (agachada, el pecho mira al piso)
      byName.Hips.getWorldPosition(axis);
      // subpasos de ~1/120 s a cualquier cantidad de cuadros: así se ve igual a 30 que a 144
      const steps = Math.max(1, Math.round(dt * 120)), h = dt / steps, damping = DAMPING ** (h * 120);
      // el cuerpo se lleva las tiras (lo que no es inercia): partículas y su cuadro anterior, así no cambia la velocidad
      if (started) {
        // qué tan rápido va el cuerpo: aletea más cuanto más rápido (hasta GUST) y, por rápido que vaya, la tela no se
        // queda atrás más que MAX_LAG (cayendo a 20 m/s quedaba tirante como una vara y dejaba de aletear); lo que se
        // pasa del tope se lo lleva el cuerpo
        delta.setFromMatrixPosition(spine.matrixWorld).sub(moved.setFromMatrixPosition(lastSpine));
        gust = Math.min(delta.length() / Math.max(dt, 1e-4), GUST);
        wind.copy(delta).normalize().multiplyScalar(floor > -Infinity ? 0 : -STREAM * gust);
        carry.multiplyMatrices(spine.matrixWorld, lastSpine.invert());
        for (const s of strips) {
          const inertia = s.inertia * (floor > -Infinity ? GROUND_LAG : 1);
          extra.copy(delta).multiplyScalar(inertia);
          const flat = Math.hypot(extra.x, extra.z), maxFlat = MAX_LAG[0] * dt, maxUp = MAX_LAG[1] * dt;
          const over = flat > maxFlat ? (flat - maxFlat) / flat : 0;
          extra.set(extra.x * over, extra.y - THREE.MathUtils.clamp(extra.y, -maxUp, maxUp), extra.z * over);
          for (let k = 1; k <= s.layer.seg; k++) {
            s.p[k].lerp(moved.copy(s.p[k]).applyMatrix4(carry), 1 - inertia).add(extra);
            s.q[k].lerp(moved.copy(s.q[k]).applyMatrix4(carry), 1 - inertia).add(extra);
          }
        }
      }
      lastSpine.copy(spine.matrixWorld);
      for (const [i, s] of strips.entries()) {
        s.at.copy(s.anchor).applyMatrix4(spine.matrixWorld);
        s.dir.copy(s.out).transformDirection(spine.matrixWorld);
        s.flank.copy(s.tangent).transformDirection(spine.matrixWorld);
        if (!started || s.at.distanceTo(s.last) > 1) hang(s);
        s.last.copy(s.at);
        // un poco de aire: ondas lentas que no son iguales en dos tiras (poco: la lana pesa)
        s.breeze = 0.12 * Math.sin(time * 1.7 + i * 0.9) + 0.08 * Math.sin(time * 3.1 + s.seed * 7);
      }
      started = true;
      const top = floor > -Infinity ? MAX_SPEED : MAX_SPEED_AIR;
      for (let step = 0; step < steps; step++) {
        for (const s of strips) {
          const n = s.layer.seg;
          for (let k = 1; k <= n; k++) {
            const p = s.p[k], q = s.q[k];
            v.subVectors(p, q).multiplyScalar(damping);
            if (v.lengthSq() > (top * h) ** 2) v.setLength(top * h);
            q.copy(p);
            p.add(v).addScaledVector(GRAVITY, h * h).addScaledVector(wind, h * h).addScaledVector(s.dir, s.breeze * h * h * (k / n));
            const flap = (floor > -Infinity ? FLUTTER_GROUND * s.amp : FLUTTER) * gust * (k / n) * h * h, phase = time * s.freq - k * 0.9;   // una onda que baja por la tira
            // sobre todo de costado (G21): hacia afuera y adentro la estiraba, porque el cuerpo frena lo que va hacia adentro
            if (flap) p.addScaledVector(s.dir, 0.35 * flap * Math.sin(phase)).addScaledVector(s.flank, flap * Math.sin(phase * 0.73 + s.seed * 9));
          }
          s.p[0].copy(s.at);
        }
        for (let it = 0; it < 4; it++) {
          for (const s of strips) {
            // la segunda partícula baja por la pendiente del hombro (no sale derecha, que arma una percha)
            w.copy(s.at).addScaledVector(s.dir, s.seg * 0.5);
            w.y -= s.seg * 0.85;
            s.p[1].lerp(w, 0.5);
            for (let k = 0; k < s.layer.seg; k++) {
              const a = s.p[k], b = s.p[k + 1];
              d.subVectors(b, a);
              const l = d.length() || 1e-6, diff = (l - s.seg) / l;
              if (k === 0) b.addScaledVector(d, -diff);
              else { a.addScaledVector(d, diff * 0.5); b.addScaledVector(d, -diff * 0.5); }
            }
          }
          // arriba, las tiras vecinas no se separan más que un poco (es una tela cortada en tiras, no flecos sueltos)
          for (let i = 0; i + 1 < strips.length; i++) {
            const s = strips[i], t = strips[i + 1];
            if (s.layer !== t.layer) continue;
            const gap = s.anchor.distanceTo(t.anchor);
            for (let k = 1; k <= TIED; k++) {
              const a = s.p[k], b = t.p[k];
              d.subVectors(b, a);
              const l = d.length(), max = gap * (1 + Math.min(k * s.seg * 1.2, 0.4) / s.layer.ring.rx);   // se abren al bajar
              if (l > max) { d.multiplyScalar(((l - max) / l) * 0.35 * (1 - k / (TIED + 2))); a.add(d); b.sub(d); }
            }
          }
          for (const s of strips) for (let k = 1; k <= s.layer.seg; k++) {
            collide(s.p[k], s.layer.skin);
            if (s.p[k].y < floor + 0.015) s.p[k].y = floor + 0.015;
            // la capa va en la espalda: ninguna tira pasa delante del cuerpo (se cruzaban como un delantal al correr);
            // se la empuja de a poco, que si salta de golpe vuela
            const p = s.p[k], ahead = w.subVectors(p, axis).dot(frontW);
            if (ahead > 0 && k > 3) p.addScaledVector(frontW, -Math.min(ahead, 0.015));   // (no las que pasan por el hombro)
          }
        }
      }
      for (const s of strips) {
        // los bordes: de costado a la tira, a lo largo del anillo de los hombros
        const n = s.layer.seg, [w0, w1] = s.layer.width;
        tangent.copy(s.flank);
        const twist = TWIST * gust * Math.sin(time * s.freq * 0.4 + s.seed * 13);
        for (let k = 0; k <= n; k++) {
          dir.subVectors(s.p[Math.min(k + 1, n)], s.p[Math.max(k - 1, 0)]).normalize();
          const gather = 0.45 + 0.55 * Math.min(k / 3, 1);   // fruncidas en el cuello, se abren al bajar
          const half = s.w[k].copy(tangent).addScaledVector(dir, -tangent.dot(dir)).normalize();
          const a = twist * (k / n);   // se tuerce sobre su largo, más en la punta
          turn.crossVectors(dir, half);
          half.multiplyScalar(Math.cos(a)).addScaledVector(turn, Math.sin(a)).multiplyScalar(THREE.MathUtils.lerp(w0, w1, k / n) * s.thin * gather / 2);
        }
        // entre partícula y partícula, SUB filas sobre una curva (Catmull-Rom) que pasa por todas: dobla suave, sin codos
        const P = s.p;
        for (let k = 0; k <= n; k++) {
          const p0 = P[Math.max(k - 1, 0)], p1 = P[k], p2 = P[Math.min(k + 1, n)], p3 = P[Math.min(k + 2, n)];
          for (let j = 0; j < (k < n ? SUB : 1); j++) {
            const t = j / SUB, t2 = t * t, t3 = t2 * t;
            const b0 = -0.5 * t3 + t2 - 0.5 * t, b1 = 1.5 * t3 - 2.5 * t2 + 1, b2 = -1.5 * t3 + 2 * t2 + 0.5 * t, b3 = 0.5 * t3 - 0.5 * t2;
            v.set(p0.x * b0 + p1.x * b1 + p2.x * b2 + p3.x * b3, p0.y * b0 + p1.y * b1 + p2.y * b2 + p3.y * b3, p0.z * b0 + p1.z * b1 + p2.z * b2 + p3.z * b3);
            w.lerpVectors(s.w[k], s.w[Math.min(k + 1, n)], t);
            const o = s.base + (k * SUB + j) * 2;
            position.setXYZ(o, v.x - w.x, v.y - w.y, v.z - w.z);
            position.setXYZ(o + 1, v.x + w.x, v.y + w.y, v.z + w.z);
          }
        }
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
  };
}

/** Dónde está, en la textura del cuello, un parche de lana limpio (u, v, ancho, alto; sin bordes de isla). */
const PATCH = [0.045, 0.37, 0.073, 0.073];

/**
 * Lana gris carbón gastada: la tela del cuello (`fabric.value`, su textura; mientras carga, una trama hecha acá),
 * pliegues a lo largo, bordes más claros y comidos, la punta rasgada en pico (cada tira distinta) y más oscura arriba,
 * bajo el cuello.
 */
function createClothMaterial(fabric) {
  const material = new THREE.MeshStandardMaterial({ color: 0x4d4d4f, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  material.customProgramCacheKey = () => (fabric.value ? 'tela' : 'trama');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFabric = fabric;
    if (fabric.value) shader.defines = { ...shader.defines, FABRIC: '' };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aStrip; varying vec3 vStrip; varying vec2 vCloth;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvStrip = aStrip; vCloth = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vStrip; varying vec2 vCloth;
        uniform sampler2D uFabric;
        float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float cNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
          return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float seed = vStrip.x;
        // la forma: la punta se afina a un pico corrido de lado, con dientes; los bordes, comidos aquí y allá
        float t = clamp((1.0 - vCloth.y) / 0.3, 0.0, 1.0);
        float center = 0.5 + 0.32 * (seed - 0.5) * (1.0 - t);
        float jag = 0.22 * (cNoise(vec2(vCloth.y * 30.0, seed * 9.0)) - 0.5);
        float hw = 0.5 * clamp(pow(t, 0.75) + jag * (1.0 - 0.7 * t), 0.0, 1.0);
        float notch = 0.07 * smoothstep(0.6, 0.95, cNoise(vec2(vCloth.y * 40.0, seed * 31.0 + step(0.5, vCloth.x) * 7.0)));
        float e = hw - notch - abs(vCloth.x - center);
        if (e < 0.0) discard;
        // la lana: la del cuello (un parche repetido en espejo cada 14 cm, a lo ancho y a lo largo de la tira) o una
        // trama; pliegues a lo largo, manchas de desgaste, bordes más claros
        #ifdef FABRIC
          vec2 f = abs(mod(vec2(vCloth.x * 0.13 + seed * 0.37, vCloth.y * vStrip.z) / 0.14, 2.0) - 1.0);
          vec3 wool = texture2D(uFabric, vec2(${PATCH[0]}, ${PATCH[1]}) + f * vec2(${PATCH[2]}, ${PATCH[3]})).rgb * 1.15;
        #else
          vec3 wool = diffuseColor.rgb * (0.88 + 0.12 * cNoise(vec2(vCloth.x * 40.0, vCloth.y * 260.0)));
        #endif
        float fold = 0.82 + 0.18 * cNoise(vec2(vCloth.x * 5.0 + seed * 20.0, vCloth.y * 2.2));
        float wear = smoothstep(0.55, 0.85, cNoise(vec2(vCloth.x * 3.0 + seed * 11.0, vCloth.y * 7.0)));
        float rim = 1.0 - smoothstep(0.0, 0.07, e);
        vec3 c = wool * vStrip.y * (0.85 + 0.3 * seed) * fold;
        c = mix(c, c * 1.4 + 0.01, clamp(0.45 * rim + 0.3 * wear, 0.0, 1.0));
        diffuseColor.rgb = c * (0.55 + 0.45 * smoothstep(0.0, 0.22, vCloth.y));   // a la sombra del cuello`);
  };
  return material;
}
