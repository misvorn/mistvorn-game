// Lo que hacen solo por estar encendidos el peltre, el estaño, el bronce y el cobre (W20), como en Godot:
//   - Peltre (player.gd, pewter_aura.gd): 1,6 veces más rápido quemando y 2,2 avivando, rueda más lejos, FOV +5° y una
//     neblina rojiza que sale del cuerpo (con cobre no se ve). Si se acaba avivando, 15 s de resaca: lento y salta menos.
//   - Estaño (tin_senses.gd, tin_vision.gd): aparta la niebla y la bruma y aclara la imagen. Cerca (22 m, avivando 30),
//     la gente que ves de frente se ilumina y la que tapa una pared se ve como humo donde estaba hace 0,5 s.
//     Ver gente es la pasiva Oído agudo (`tin.ear()`); L34 suma la Marca del cazador (el marcado, a 80 m, humo denso con
//     0,2 s de retraso y un borde fuerte) y los Sentidos extremos (todos a 45 m, en tiempo real, más humo): tin_vision.gd.
//   - Bronce (bronze_sense.gd): pulsos del color del metal de cada alomántico que quema, a través de las paredes.
//   - Cobre (metals.gd): una nube de 12 m (avivando 24) donde el bronce no siente a nadie.
//   const senses = createSenses({ player, camera, allomancy, weather, scene, people });
//   cada cuadro, antes que el jugador: senses.update(dt, segundos reales)
//   people = [{ position, burning: [metales], man? }]
import * as THREE from 'three';
import { METALS, COPPER_RADIUS } from './metals.js';

const PEWTER_SPEED = 0.6, PEWTER_ROLL = 0.3, PEWTER_FOV = 5;
export const DRAG_TIME = 15;
const DRAG_SPEED = 0.6, DRAG_JUMP = 0.7;
const EAR_RANGE = 22, EAR_FLARE = 8, EAR_DELAY = 0.5, HISTORY = 1, LOS_EVERY = 0.12;
const BRONZE_RANGE = 60, PULSE_EVERY = 0.8, PULSE_LIFE = 0.7, WARN_TINT = [1, 0.95, 0.6];
const TIN_TINT = [0.82, 0.86, 0.72], HAZE_TINT = [0.6, 0.1, 0.05], MARK_TINT = [1, 0.92, 0.65];
const MARK_RANGE = 80, EXTREME_RANGE = 45;
/** LG6 (Gabi, 2026-12-11): con el estaño solo encendido (la pasiva) no se ve a nadie a través de las paredes; eso queda
 *  para las habilidades activas (Marca y Sentidos extremos). true vuelve a como era (Godot). Falta el acuerdo de Lucho. */
const EAR_THROUGH = false;
/** Por modo: retraso del humo (s), volutas por segundo, borde de frente y color. */
const MODES = { ear: [EAR_DELAY, 16, 0.35, TIN_TINT], extreme: [0, 25, 0.35, TIN_TINT], mark: [0.2, 44, 0.8, MARK_TINT] };

/** Alcances según la fuerza (1 quemando, 2 avivando; 0 apagado). */
export const earRange = (s) => (s > 0 ? EAR_RANGE + EAR_FLARE * (s - 1) : 0);
export const bronzeRange = (s) => (s > 0 ? BRONZE_RANGE * (1 + 0.5 * (s - 1)) : 0);
export const copperRadius = (s) => COPPER_RADIUS * s;

/** ¿Lo siente un Buscador? Quema algo que no sea cobre y no está dentro de ninguna nube [{ position, radius }]. */
export function emitsPulses(person, clouds) {
  return person.burning.some((m) => m !== 'copper') && !clouds.some((c) => c.position.distanceTo(person.position) <= c.radius);
}

export function createSenses({ player, camera, allomancy, weather, scene, people = [] }) {
  const haze = createPuffs(scene, { count: 160, color: HAZE_TINT, life: 1.6, size: 0.5, alpha: 0.12, rise: 0.5 });
  const smoke = createPuffs(scene, { count: 480, color: TIN_TINT, life: 1.7, size: 0.6, alpha: 0.2, rise: 0.22, through: true });
  const markSmoke = createPuffs(scene, { count: 120, color: MARK_TINT, life: 0.9, size: 0.5, alpha: 0.5, rise: 0.22, through: true });
  const tracks = people.map(() => ({ history: [], nextLos: 0, blocked: true, emit: 0 }));
  const pulses = [], sphere = new THREE.SphereGeometry(1, 24, 12);
  const cloud = rim(METALS.copper.color);
  cloud.visible = false;
  scene.add(cloud);

  let time = 0, drag = 0, flaring = false, hazeEmit = 0, pulseIn = 0, tin = 0;
  const chest = new THREE.Vector3(), dir = new THREE.Vector3(), at = new THREE.Vector3();

  /** Dónde estaba en el instante `t`. */
  function sample(history, t, fallback) {
    for (let i = history.length - 1; i >= 0; i--) if (history[i].t <= t) return history[i].p;
    return history[0]?.p ?? fallback;
  }

  let pulseHook = null;   // (G24: vfx.js dibuja el pulso con la silueta del que quema)
  function pulse(position, metal, tint = METALS[metal].color, person = null) {
    if (person?.man && pulseHook) { pulseHook(person, metal, tint); return; }
    let m = pulses.find((x) => x.age >= PULSE_LIFE);
    if (!m) { m = { mesh: shell(sphere), age: 0 }; pulses.push(m); scene.add(m.mesh); }
    m.age = 0;
    m.mesh.position.copy(position).y += 1.1;
    m.mesh.material.uniforms.uTint.value.setRGB(...tint);
    m.mesh.visible = true;
  }

  return {
    pulses: 0,       // (cuántos largó el bronce, para el chequeo)
    felt: [],        // la gente que el bronce siente ahora
    clouds: [],      // las nubes de cobre: { position, radius } (L38: el Pulso no ve a los de adentro)
    /** L38, Anticipar: un pulso fuerte, amarillo, sobre `position` (bronze_powers.gd _warn). */
    warn(position) { pulse(position, null, WARN_TINT); },
    /** G24: (person, metal, tint) => … dibuja el pulso del bronce de cada uno (la silueta); sin esto, la esfera. */
    set onPulse(f) { pulseHook = f; },
    seen: [],        // la gente que el estaño percibe ahora: { person, through, mode }
    /** L34: Oído agudo aprendido, Sentidos extremos puestos y el marcado (los fija tin-skills.js). */
    tin: { ear: () => true, extreme: () => false, marked: () => null },
    /** L80: multiplica la velocidad de movimiento (el haste de Lectura de combate al esquivar justo). */
    haste: 1,
    get drag() { return drag; },
    update(dt, real) {
      time += real;
      const s = (m) => allomancy.strength(m);
      const body = player.ctl.position;

      // peltre
      const pewter = s('pewter'), copper = s('copper');
      if (flaring && allomancy.reserve.pewter <= 0) { drag = DRAG_TIME; allomancy.drain(['pewter'], DRAG_TIME); }
      flaring = allomancy.isFlaring('pewter');
      drag = Math.max(drag - real, 0);
      const boost = player.ctl.boost;
      boost.speed = (drag > 0 ? DRAG_SPEED : 1 + PEWTER_SPEED * pewter) * this.haste;
      boost.jump = drag > 0 ? DRAG_JUMP : 1;
      boost.roll = 1 + PEWTER_ROLL * pewter;
      player.senseFov += (PEWTER_FOV * pewter - player.senseFov) * Math.min(6 * real, 1);
      hazeEmit = pewter > 0 && copper <= 0 ? hazeEmit + dt * 25 * pewter : 0;
      for (; hazeEmit >= 1; hazeEmit--) haze.spawn(at.copy(body).setY(body.y + 0.9), 0.3, 0.75, time);

      // estaño: la niebla se corre y la imagen se aclara (a 2 por segundo, como _amount)
      const want = s('tin');
      tin += THREE.MathUtils.clamp(want - tin, -2 * real, 2 * real);
      weather.sense = tin;
      const reach = earRange(want), ear = want > 0 && this.tin.ear(), extreme = this.tin.extreme(), marked = this.tin.marked();
      this.seen.length = 0;
      people.forEach((person, i) => {
        const k = (tracks[i] ??= { history: [], nextLos: 0, blocked: true, emit: 0 });   // (la gente que llega después: los soldados)
        k.history.push({ t: time, p: person.position.clone() });
        while (k.history.length > 2 && k.history[0].t < time - HISTORY) k.history.shift();
        const d = person.position.distanceTo(body);
        const mode = person === marked && d <= MARK_RANGE ? 'mark' : extreme && d <= EXTREME_RANGE ? 'extreme' : ear && d <= reach ? 'ear' : null;
        const near = !!mode;
        if (near && time >= k.nextLos) {
          k.nextLos = time + LOS_EVERY;
          chest.copy(person.position).y += 1;
          dir.subVectors(chest, camera.position);
          const far = dir.length();
          k.blocked = !!player.ctl.cast(camera.position, dir.normalize(), far - 0.3);
        }
        const [delay, rate, rim, tint] = MODES[mode ?? 'ear'];
        // (LG2: un cuerpo con piel lo lleva en el contorno, `userData.sense`; los palitos, enteros)
        for (const mesh of person.man?.body ? [person.man.body] : person.man?.object.children ?? []) (mesh.material.userData.sense?.value ?? mesh.material.emissive).setRGB(...tint).multiplyScalar(near && !k.blocked ? rim : 0);
        if (!near) { k.emit = 0; k.nextLos = 0; return; }
        if (mode === 'ear' && k.blocked && !EAR_THROUGH) { k.emit = 0; return; }   // (LG6: la pasiva no atraviesa paredes)
        this.seen.push({ person, through: k.blocked, mode });
        if (!k.blocked) return;
        const old = delay > 0 ? sample(k.history, time - delay, person.position) : person.position;
        for (k.emit += dt * rate; k.emit >= 1; k.emit--) (mode === 'mark' ? markSmoke : smoke).spawn(at.copy(old).setY(old.y + 0.95), 0.2, 0.65, time);
      });

      // cobre: la nube del jugador y las de los demás
      cloud.visible = copper > 0;
      if (copper > 0) { cloud.position.copy(body); cloud.scale.set(copperRadius(copper), 1, copperRadius(copper)); }
      const clouds = people.filter((p) => p.burning.includes('copper')).map((p) => ({ position: p.position, radius: copperRadius(1) }));
      if (copper > 0) clouds.push({ position: body, radius: copperRadius(copper) });
      this.clouds = clouds;

      // bronce
      const bronze = s('bronze'), range = bronzeRange(bronze);
      this.felt = bronze > 0 ? people.filter((p) => p.position.distanceTo(body) <= range && emitsPulses(p, clouds)) : [];
      pulseIn = bronze > 0 ? pulseIn - real : 0;
      if (bronze > 0 && pulseIn <= 0) {
        pulseIn = PULSE_EVERY / bronze;
        for (const p of this.felt) {
          const metals = p.burning.filter((m) => m !== 'copper');
          pulse(p.position, metals[Math.floor(Math.random() * metals.length)], undefined, p);
          this.pulses++;
        }
      }
      for (const m of pulses) {
        if (!m.mesh.visible) continue;
        m.age += real;
        const u = Math.min(m.age / PULSE_LIFE, 1);
        m.mesh.scale.setScalar(0.3 + 1.9 * (1 - (1 - u) ** 3));
        m.mesh.material.uniforms.uStrength.value = 1.6 * (1 - u);
        m.mesh.visible = u < 1;
      }
      haze.update(time);
      smoke.update(time);
      markSmoke.update(time);
    },
  };
}

/** El borde de la nube de cobre: una cinta en el piso, a la distancia justa, que se desvanece hacia arriba. */
function rim(color) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.6, 96, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color().setRGB(...color) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying float vUp; void main() { vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uTint; varying float vUp;
      void main() {
        gl_FragColor = vec4(uTint * 0.35 * pow(1.0 - vUp, 2.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Un pulso de bronce: una cáscara que brilla en los bordes y se ve a través de las paredes (pulse.gdshader). */
function shell(geometry) {
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color() }, uStrength: { value: 1 } },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `varying vec3 vN, vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uTint; uniform float uStrength; varying vec3 vN, vV;
      void main() {
        float rim = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 2.5);
        gl_FragColor = vec4(uTint * rim * uStrength, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Volutas de humo blandas que suben, crecen y se desvanecen: una sola llamada de dibujo, en anillo de `count`. */
function createPuffs(scene, { count, color, life, size, alpha, rise, through = false }) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const born = new THREE.BufferAttribute(new Float32Array(count).fill(-100), 1);
  geometry.setAttribute('position', position).setAttribute('aBorn', born);
  const uniforms = { uTime: { value: 0 }, uScreen: { value: innerHeight }, uColor: { value: new THREE.Color().setRGB(...color) } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: !through,
    vertexShader: /* glsl */ `attribute float aBorn; uniform float uTime, uScreen; varying float vA;
      void main() {
        float u = (uTime - aBorn) / ${life.toFixed(2)};
        vec4 mv = viewMatrix * vec4(position + vec3(0.0, u * ${(rise * life).toFixed(3)}, 0.0), 1.0);
        gl_Position = u < 1.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = min(${size.toFixed(2)} * (0.6 + 1.1 * u) * projectionMatrix[1][1] * 0.5 * uScreen / max(-mv.z, 0.1), 160.0);
        vA = smoothstep(0.0, 0.3, u) * (1.0 - smoothstep(0.3, 1.0, u));
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; varying float vA;
      void main() {
        float a = (1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5))) * vA * ${alpha.toFixed(2)};
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  scene.add(points);
  let next = 0, dirty = false;
  return {
    /** Una voluta en una caja de ±wide × ±tall alrededor de `at`. */
    spawn(at, wide, tall, time) {
      const r = () => Math.random() * 2 - 1;
      position.setXYZ(next, at.x + r() * wide, at.y + r() * tall, at.z + r() * wide);
      born.setX(next, time);
      next = (next + 1) % count;
      dirty = true;
    },
    update(time) {
      uniforms.uTime.value = time;
      uniforms.uScreen.value = innerHeight * devicePixelRatio;
      if (dirty) position.needsUpdate = born.needsUpdate = true;
      dirty = false;
    },
  };
}
