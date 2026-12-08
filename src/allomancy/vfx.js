// G4: los efectos del acero y el hierro, portados del prototipo (mistvorn-vfx-lab). Una tabla skill_id → efecto por
// evento (contrato 19: cast:start / cast:hit / cast:end / impact); si falta la entrada, un destello genérico.
// Criterio (vfx-ondas-y-bruma): nada de chispas ni sprites. La hebra de bruma se enciende y una onda de aire viaja por
// ella y revienta en la punta; el aire dobla la imagen (post.air) y la bruma se corre de lugar.
//   const vfx = createVfx({ scene, air: post.air, camera, player, allomancy, steel, coins });  cada cuadro: vfx.update(dt)
//   vfx.emit('steel_light_push', 'cast:hit', { target })   (lo llama solo al ver un agarre nuevo o una moneda tirada)
// No toca la lógica: mira los agarres de steel-iron.js y los eventos de coins.js.
import * as THREE from 'three';
import { createMistThread, MIST } from './mist.js';

const SPHERE = new THREE.SphereGeometry(1, 32, 16);
const ease = (t) => 1 - (1 - t) ** 3;
const bell = (t) => Math.sin(Math.PI * Math.min(Math.max(t, 0), 1));
/** El cuadro del latigazo de la moneda (gestures.js, F4): ahí sale de la mano (y pega, si llega al instante). */
const FLICK = 0.17;
const UP = new THREE.Vector3(0, 1, 0);

const NOISE = /* glsl */`
  float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;
const VERT = /* glsl */`
  varying vec3 vN, vV, vWorld; varying float vK;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0), mv = viewMatrix * w;
    vWorld = w.xyz; vN = normalize(normalMatrix * normal); vV = -mv.xyz;
    float r = max(length(modelMatrix[0].xyz), max(length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)));
    vK = clamp(4.0 * r * projectionMatrix[1][1] / max(-mv.z, 0.1), 0.0, 1.0);   // lejos y chica, dobla menos (entera desde 1/4 de pantalla)
    gl_Position = projectionMatrix * mv;
  }`;

/** Onda de presión (capa de aire): una cáscara que corre la imagen en su contorno. uAmp en fracción de pantalla. */
function shellAir(amp) {
  return new THREE.ShaderMaterial({
    uniforms: { uAmp: { value: amp } },
    vertexShader: VERT,
    fragmentShader: /* glsl */`
      uniform float uAmp; varying vec3 vN, vV, vWorld; varying float vK;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        vec2 off = normalize(vN).xy * f * f * (1.0 - f) * 6.75 * uAmp * vK * 0.5;   // 0,5: se ven las dos caras
        gl_FragColor = vec4(off, 0.0, 0.0);
      }`,
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
  });
}

/** Un copo de bruma: ruido 3D que se mueve con `wind`, denso de frente y nada en el borde (no es una bola ni un sprite). */
function mistPuff(time, color, wind) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uDensity: { value: 0 }, uColor: { value: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) },
      uWind: { value: new THREE.Vector3(...wind) } },
    vertexShader: VERT,
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime, uDensity; uniform vec3 uColor, uWind; varying vec3 vN, vV, vWorld;
      void main() {
        vec3 p = vWorld * 2.6 - uWind * uTime;
        float n = vnoise(p) * 0.6 + vnoise(p * 2.3 + 5.1) * 0.4;
        float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        gl_FragColor = vec4(uColor, smoothstep(0.35, 0.8, n) * face * uDensity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
}

/** Lo que hace cada habilidad en cada evento. ctx = { s (1 o avivando), target, from, to, ... } */
export const VFX = {
  steel_light_push: { 'cast:hit': (fx, c) => shove(fx, c, +1) },
  iron_pull: { 'cast:hit': (fx, c) => shove(fx, c, -1) },
  // la moneda básica sale sin ondas de aire (G12: Gabi no quería el chasquido ni la estela); donde pega, bruma
  steel_combat_coin: { 'cast:start': () => {}, impact: ping },
  // G12: las de acero de L31 (steel-skills.js); sus eventos (steelSkills.events) y sus monedas (coins.events launch/hitBody)
  steel_coin_burst: { 'cast:hit': burst, impact: coinHit },
  steel_coin_shield: { 'cast:hit': shieldUp, 'cast:end': shieldDown },
  steel_magnetic_field: { 'cast:hit': field, impact: deflect },
  steel_spear: { 'cast:hit': spear, impact: spearHit },
  steel_shield_nova: { 'cast:hit': nova },
};
/** Qué efecto va con cada evento de steelSkills.events. */
const STEEL_EVENTS = {
  burst: ['steel_coin_burst', 'cast:hit'], shieldUp: ['steel_coin_shield', 'cast:hit'], shieldDown: ['steel_coin_shield', 'cast:end'],
  shieldOver: ['steel_coin_shield', 'cast:end'], field: ['steel_magnetic_field', 'cast:hit'], deflect: ['steel_magnetic_field', 'impact'],
  spear: ['steel_spear', 'cast:hit'], nova: ['steel_shield_nova', 'cast:hit'],
};

export function createVfx({ scene, air = null, camera, player, allomancy, steel, coins }) {
  const live = [];
  const time = { value: 0 };
  const threads = [];
  const fx = { time, spawn, thread, player, camera, skills: null };

  /** Agrega una malla por `life` s (en el aire si `inAir`); tick(k 0→1, mesh) la anima. Se saca sola al terminar. */
  function spawn(mesh, inAir, life, tick, delay = 0) {
    if (inAir && !air) { mesh.material.dispose(); return; }   // sin la pasada de aire (?post=0): solo la bruma
    mesh.frustumCulled = false; mesh.visible = false;
    (inAir ? air.scene : scene).add(mesh);
    live.push({ mesh, t: -delay, life, tick, inAir });
  }
  /** La hebra que se enciende: una onda que va de 0 a 1 (from → to) en `travel` s. */
  function thread(from, to, color, travel, s, delay = 0) {
    let th = threads.find((t) => !t.busy);
    if (!th) threads.push(th = { mist: createMistThread(scene), busy: false });
    th.busy = true;
    live.push({ t: -delay, life: travel + 0.35, tick: (k, _, t) => {
      const go = Math.min(t / travel, 1), fade = 1 - Math.max(t - travel, 0) / 0.35;
      th.mist.show(from(), to(), color, color, 0.35 * fade * s, time.value, camera, ease(go) * 1.1 - 0.05);
    }, done: () => { th.mist.hide(); th.busy = false; } });
  }

  function emit(skillId, event, ctx = {}) {
    const metal = skillId.startsWith('iron') ? 'iron' : 'steel';
    const full = { s: Math.max(allomancy?.strength(metal) ?? 1, 1), metal, ...ctx };
    const f = VFX[skillId]?.[event];
    if (f) f(fx, full);
    else if (event !== 'cast:end') flash(fx, full);
  }

  const seen = { push: null, pull: null };
  const thrown = new WeakSet();
  const chest = () => fx.chest.copy(player.position).setY(player.position.y + (steel?.STEEL.CHEST ?? 1.2));
  fx.chest = new THREE.Vector3();

  function update(dt) {
    time.value += dt;
    // un agarre nuevo es el golpe del poder (steel-iron.js grab)
    if (steel) for (const [name, skill] of [['push', 'steel_light_push'], ['pull', 'iron_pull']]) {
      const t = steel.grips[name].target;
      if (t && t !== seen[name]) emit(skill, 'cast:hit', { target: t });
      seen[name] = t;
    }
    // las monedas: tirada (desde la mano, en el cuadro del latigazo) y dónde pega una tirada
    if (coins) {
      let i = coins.events.length;
      while (i > 0 && !coins.events[i - 1].fx) i--;
      for (; i < coins.events.length; i++) {
        const e = coins.events[i];
        e.fx = true;
        const hit = { at: e.coin.pos.clone(), normal: (e.coin.wall?.normal ?? e.coin.normal ?? UP).clone() };
        if (e.type === 'throw') {
          emit('steel_combat_coin', 'cast:start', { coin: e.coin, instant: e.instant });
          if (e.instant) emit('steel_combat_coin', 'impact', { ...hit, delay: FLICK });   // ya pegó (coins.throw)
          else thrown.add(e.coin);
        } else if ((e.type === 'wall' || e.type === 'land') && thrown.has(e.coin)) {
          thrown.delete(e.coin);
          emit('steel_combat_coin', 'impact', hit);
        }
      }
    }
    // G12: los poderes de acero (lo que pasa, de steelSkills; las monedas que dispara, de coins)
    const sk = fx.skills;
    if (sk) {
      let i = sk.events.length;
      while (i > 0 && !sk.events[i - 1].fx) i--;
      for (; i < sk.events.length; i++) {
        const e = sk.events[i], to = STEEL_EVENTS[e.type];
        e.fx = true;
        if (to) emit(to[0], to[1], { ...e, steel: sk.STEEL });
      }
    }
    if (coins) {
      let trails = 0;
      for (const e of coins.events) {
        if (e.fx2) continue;
        e.fx2 = true;
        if (e.type === 'launch' && e.coin.power > 1) spearTrail(fx, e.coin, Math.max(allomancy?.strength('steel') ?? 1, 1));
        else if (e.type === 'launch' && !e.coin.owner && trails++ < 12) coinTrail(fx, e.coin);   // (el reventón tira 40: solo algunas)
        else if (e.type === 'hitBody' && e.coin.power > 1) emit('steel_spear', 'impact', { coin: e.coin, target: e.body });
        else if (e.type === 'hitBody' && e.coin.onHit) emit('steel_coin_burst', 'impact', { coin: e.coin, target: e.body });
      }
    }
    let waves = false;
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i];
      e.t += dt;
      if (e.t < 0) continue;
      if (e.t >= e.life) {
        if (e.mesh) { e.mesh.removeFromParent(); e.mesh.material.dispose(); }
        e.done?.();
        live.splice(i, 1);
        continue;
      }
      if (e.mesh) e.mesh.visible = true;
      e.tick(e.t / e.life, e.mesh, e.t);
      if (e.inAir) waves = true;
    }
    if (air) air.active = waves;
  }

  fx.chestAt = chest;
  return {
    emit, update, VFX, get live() { return live.length; },
    /** G12: las habilidades de acero (se crean después que los efectos, en main.js). */
    set steelSkills(v) { fx.skills = v; },
  };
}

/** Empujar (+1) o tirar (−1): la hebra se enciende, una onda viaja por ella y revienta en la punta que recibe. */
function shove(fx, { s, target }, sign) {
  // el tirón (hierro) más suave que el empuje: 30% menos intenso y más difuminado (ondas y bruma más grandes, que
  // reparten la deformación en más pantalla). Gabi, probándolo.
  const soft = sign > 0 ? 1 : 1.4;
  s *= sign > 0 ? 1 : 0.7;
  const from = fx.chestAt().clone(), to = target.position.clone();
  const dir = to.clone().sub(from), dist = dir.length();
  if (dist < 0.1) return;
  dir.divideScalar(dist);
  const travel = Math.max(dist / 45, 0.12);
  const color = MIST[sign > 0 ? 'steel' : 'iron'];
  const start = () => fx.chestAt();
  if (sign > 0) fx.thread(start, () => target.position, color, travel, s);
  else fx.thread(() => target.position, start, color, travel, s);
  // la onda por la hebra
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.025 * s)), true, travel, (k, m) => {
    m.position.lerpVectors(from, to, sign > 0 ? ease(k) : 1 - ease(k));
    m.quaternion.copy(q);
    m.scale.set(0.35, 0.35, 0.55).multiplyScalar((0.8 + 0.6 * bell(k)) * soft);
    m.material.uniforms.uAmp.value = 0.025 * s * bell(k * 0.8 + 0.2);
  });
  // la punta que recibe: en el metal al empujar, en el pecho al tirar
  const end = sign > 0 ? to : from;
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.06 * s)), true, 0.4, (k, m) => {
    m.position.copy(end);
    m.scale.setScalar((0.1 + (sign > 0 ? 1.3 : 0.8) * ease(k) * s) * soft);
    m.material.uniforms.uAmp.value = 0.06 * s * (1 - k);
  }, travel * 0.85);
  // el retroceso en quien empuja (fuerzas iguales y opuestas)
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.015 * s)), true, 0.3, (k, m) => {
    m.position.copy(from).addScaledVector(dir, -0.35 * sign);
    m.scale.setScalar((0.2 + 0.6 * ease(k)) * soft);
    m.material.uniforms.uAmp.value = 0.015 * s * (1 - k);
  });
  // la bruma que la onda corre de lugar en la punta
  const wind = dir.clone().multiplyScalar(3 * sign).toArray();
  fx.spawn(new THREE.Mesh(SPHERE, mistPuff(fx.time, [0.62, 0.66, 0.74], wind)), false, 0.9, (k, m) => {
    m.position.copy(to).addScaledVector(dir, sign * 0.6 * ease(k));
    m.scale.setScalar((0.3 + 0.9 * ease(k)) * soft);
    m.material.uniforms.uDensity.value = 0.55 * s * THREE.MathUtils.smoothstep(k, 0, 0.1) * (1 - k) ** 2;
  }, sign > 0 ? travel * 0.85 : 0);
}

/** Donde pega una moneda tirada: la bruma que se levanta del lugar (G20: sin la onda expansiva, molestaba). */
function ping(fx, { s, at, normal, delay = 0 }) {
  fx.spawn(new THREE.Mesh(SPHERE, mistPuff(fx.time, [0.78, 0.8, 0.86], normal.clone().multiplyScalar(1.5).toArray())), false, 0.8, (k, m) => {
    m.position.copy(at).addScaledVector(normal, 0.1 + 0.25 * ease(k));
    m.scale.setScalar(0.12 + 0.4 * ease(k));
    m.material.uniforms.uDensity.value = 0.7 * s * THREE.MathUtils.smoothstep(k, 0, 0.12) * (1 - k) ** 2;
  }, delay);
}

/** Lo genérico para un poder sin entrada: un pulso de aire en el pecho. */
function flash(fx, { s }) {
  const at = fx.chestAt().clone();
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.02 * s)), true, 0.35, (k, m) => {
    m.position.copy(at);
    m.scale.setScalar(0.2 + 0.8 * ease(k));
    m.material.uniforms.uAmp.value = 0.02 * s * (1 - k);
  });
}

// --- G12: Ráfaga, Escudo, Campo magnético, Lanza de acero y el reventón del escudo -----------------------------------
const STEEL_GREY = [0.66, 0.7, 0.78];
const look = (fx) => fx.camera.getWorldDirection(new THREE.Vector3());

/** Una cáscara de aire que se abre desde `at` hasta `radius` en `life` s y se apaga (la onda de un poder). */
function wave(fx, at, radius, amp, life, delay = 0, squash = 1) {
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(amp)), true, life, (k, m) => {
    m.position.copy(at);
    m.scale.set(1, squash, 1).multiplyScalar(0.15 + radius * ease(k));
    m.material.uniforms.uAmp.value = amp * (1 - k) ** 1.5;
  }, delay);
}
/** Bruma corrida por el poder: un copo que crece y se va con `wind`. */
function mist(fx, at, size, density, life, wind, delay = 0, flat = 1) {
  fx.spawn(new THREE.Mesh(SPHERE, mistPuff(fx.time, STEEL_GREY, wind)), false, life, (k, m) => {
    m.position.copy(at);
    m.scale.set(1, flat, 1).multiplyScalar(size * (0.35 + 0.65 * ease(k)));
    m.material.uniforms.uDensity.value = density * THREE.MathUtils.smoothstep(k, 0, 0.12) * (1 - k) ** 2;
  }, delay);
}

/** Ráfaga: el abanico sale del pecho como una onda ancha y chata hacia la mira, y empuja la bruma de adelante. */
function burst(fx, { s, count = 1 }) {
  const dir = look(fx), at = fx.chestAt().clone().addScaledVector(dir, 0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  const wide = Math.min(0.5 + 0.12 * count, 2.4);   // más monedas, más abierto el abanico
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.035 * s)), true, 0.35, (k, m) => {
    m.position.copy(at).addScaledVector(dir, 1.6 * ease(k));
    m.quaternion.copy(q);
    m.scale.set(wide, 0.35, 0.5).multiplyScalar(0.3 + 0.9 * ease(k));
    m.material.uniforms.uAmp.value = 0.035 * s * (1 - k);
  });
  mist(fx, at.clone().addScaledVector(dir, 0.8), 0.9 + 0.3 * wide, 0.4 * s, 0.9, dir.clone().multiplyScalar(4).toArray());
}
/** Cada moneda que sale disparada (Ráfaga, reventón): aire doblado detrás mientras vuela. */
function coinTrail(fx, coin) {
  const dir = coin.vel.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  let fade = 1;
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.01)), true, 0.5, (k, m) => {
    if (coin.state !== 'flying') fade = Math.max(0, fade - 0.25);
    m.position.copy(coin.pos).addScaledVector(dir, -0.45);
    m.quaternion.copy(q);
    m.scale.set(0.06, 0.06, 0.5);
    m.material.uniforms.uAmp.value = 0.01 * fade * (1 - k);
  });
}
/** Una moneda de la Ráfaga (o del reventón) le pega a alguien: la bruma se levanta de donde pegó. */
function coinHit(fx, { s, coin }) {
  const back = coin.vel.clone().normalize().negate();
  mist(fx, coin.pos.clone(), 0.45, 0.55 * s, 0.7, back.multiplyScalar(1.5).toArray());
}

/** Escudo: las monedas se levantan en un remolino de bruma, y mientras giran el aire se dobla apenas a su alrededor. */
function shieldUp(fx, { s, steel }) {
  const r = steel.SHIELD_RADIUS;
  mist(fx, fx.chestAt().clone(), r * 2.2, 0.3 * s, 1.1, [0, 1.5, 0], 0, 0.6);
  wave(fx, fx.chestAt().clone(), r * 1.2, 0.02 * s, 0.35);
  let fade = 0;
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.006)), true, steel.SHIELD_DURATION + 0.5, (k, m, t) => {
    fade = fx.skills.shield > 0 ? Math.min(fade + 0.05, 1) : Math.max(fade - 0.08, 0);
    m.position.copy(fx.chestAt());
    m.scale.setScalar(r * (1.08 + 0.04 * Math.sin(t * 5)));
    m.material.uniforms.uAmp.value = 0.006 * s * fade;
  });
}
/** Se guarda o se acaba: las monedas vuelven y el aire se suelta en un soplo chico. */
function shieldDown(fx, { s, steel }) {
  wave(fx, fx.chestAt().clone(), steel.SHIELD_RADIUS * 1.4, 0.012 * s, 0.3);
}

/** Campo magnético: una onda se abre hasta el borde del campo, que queda como una burbuja de aire que respira. */
function field(fx, { s, steel }) {
  const R = steel.FIELD_RADIUS, at = fx.chestAt().clone();
  wave(fx, at, R, 0.04 * s, 0.45);
  const feet = fx.player.position.clone().setY(fx.player.position.y + 0.15);
  mist(fx, feet, R * 2, 0.35 * s, 1.4, [0, 0.6, 0], 0.1, 0.18);
  // mientras dura: el borde del campo dobla el aire y la bruma del piso gira despacio adentro (que se lea en combate)
  let fade = 0, low = 0;
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.01)), true, steel.FIELD_DURATION + 0.6, (k, m, t) => {
    fade = fx.skills.fieldOn ? Math.min(fade + 0.04, 1) : Math.max(fade - 0.06, 0);
    m.position.copy(fx.chestAt());
    m.scale.setScalar(R * (1 + 0.02 * Math.sin(t * 2.4)));
    m.material.uniforms.uAmp.value = 0.01 * s * fade;
  }, 0.3);
  fx.spawn(new THREE.Mesh(SPHERE, mistPuff(fx.time, STEEL_GREY, [0.4, 0.3, -0.4])), false, steel.FIELD_DURATION + 0.6, (k, m) => {
    low = fx.skills.fieldOn ? Math.min(low + 0.03, 1) : Math.max(low - 0.05, 0);
    m.position.copy(fx.player.position).setY(fx.player.position.y + 0.25);
    m.scale.set(R, 0.3, R);
    m.material.uniforms.uDensity.value = 0.22 * s * low;
  }, 0.4);
}
/** El campo devuelve una moneda: un golpe de aire donde la da vuelta. */
function deflect(fx, { s, coin }) {
  wave(fx, coin.pos.clone(), 0.45, 0.025 * s, 0.25);
}

/** Lanza: un anillo de aire en la boca del tiro y un retroceso en el pecho; la estela la pone spearTrail. */
function spear(fx, { s }) {
  const dir = look(fx), at = fx.chestAt().clone().addScaledVector(dir, 0.7);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.045 * s)), true, 0.3, (k, m) => {
    m.position.copy(at).addScaledVector(dir, 0.5 * ease(k));
    m.quaternion.copy(q);
    m.scale.set(1, 1, 0.25).multiplyScalar(0.15 + 0.7 * ease(k));
    m.material.uniforms.uAmp.value = 0.045 * s * (1 - k);
  });
  wave(fx, fx.chestAt().clone().addScaledVector(dir, -0.3), 0.6, 0.015 * s, 0.3);
  mist(fx, at, 0.8, 0.35 * s, 0.8, dir.clone().multiplyScalar(5).toArray());
}
/** La moneda de la lanza en vuelo: la hebra de acero la sigue y el aire se abre detrás, largo y fuerte. */
function spearTrail(fx, coin, s) {
  const from = coin.pos.clone(), dir = coin.vel.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  fx.thread(() => from, () => coin.pos, MIST.steel, 0.3, s);
  let fade = 1;
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.03 * s)), true, 1.2, (k, m) => {
    if (coin.state !== 'flying') fade = Math.max(0, fade - 0.2);
    m.position.copy(coin.pos).addScaledVector(dir, -1);
    m.quaternion.copy(q);
    m.scale.set(0.14, 0.14, 1.3);
    m.material.uniforms.uAmp.value = 0.03 * s * fade;
  });
}
/** La lanza atraviesa a alguien: onda fuerte y la bruma sale para adelante. */
function spearHit(fx, { s, coin }) {
  const dir = coin.vel.clone().normalize();
  wave(fx, coin.pos.clone(), 0.9, 0.05 * s, 0.35);
  mist(fx, coin.pos.clone().addScaledVector(dir, 0.3), 0.8, 0.6 * s, 0.9, dir.multiplyScalar(4).toArray());
}

/** Reventón del escudo: una onda grande hasta donde llega el golpe (8 m) y un anillo de bruma barrido del piso. */
function nova(fx, { s, steel }) {
  const R = steel.NOVA_RADIUS, at = fx.chestAt().clone();
  wave(fx, at, R, 0.06 * s, 0.55);
  wave(fx, at, R * 0.6, 0.03 * s, 0.45, 0.08);
  const feet = fx.player.position.clone().setY(fx.player.position.y + 0.2);
  mist(fx, feet, R * 1.6, 0.45 * s, 1.6, [0, 0.8, 0], 0.05, 0.12);
  mist(fx, at, 2.2, 0.4 * s, 0.9, [0, 1, 0]);
}
