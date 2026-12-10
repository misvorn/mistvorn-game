// G4: los efectos del acero y el hierro, portados del prototipo (mistvorn-vfx-lab). Una tabla skill_id → efecto por
// evento (contrato 19: cast:start / cast:hit / cast:end / impact); si falta la entrada, un destello genérico.
// Criterio (vfx-ondas-y-bruma): nada de chispas ni sprites. La hebra de bruma se enciende y una onda de aire viaja por
// ella y revienta en la punta; el aire dobla la imagen (post.air) y la bruma se corre de lugar.
//   const vfx = createVfx({ scene, air: post.air, camera, player, allomancy, steel, coins });  cada cuadro: vfx.update(dt)
//   vfx.emit('steel_light_push', 'cast:hit', { target })   (lo llama solo al ver un agarre nuevo o una moneda tirada)
// No toca la lógica: mira los agarres de steel-iron.js y los eventos de coins.js.
import * as THREE from 'three';
import { createMistThread, MIST } from './mist.js';

const SPHERE = new THREE.SphereGeometry(1, 32, 16), SIGN = new THREE.PlaneGeometry(2, 2), AURA = new THREE.PlaneGeometry(3, 3.4).translate(0, 1.65, 0);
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

/** LF8: el aura de los Sentidos extremos: un plano de frente a la cámara, detrás de ella, donde
 *  la bruma nace pegada a su silueta y sube en lenguas. vP en metros, con el piso en y = 0. */
function auraMist(time, color) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uDensity: { value: 0 }, uReach: { value: 1 }, uColor: { value: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime, uDensity, uReach; uniform vec3 uColor; varying vec2 vP;
      void main() {
        vec2 p = vP;
        float h = clamp(p.y / 2.6, 0.0, 1.0);
        p.x += (vnoise(vec3(p.x * 1.3, p.y * 1.6 - uTime * 1.5, 7.0)) - 0.5) * 0.7 * h;   // las lenguas serpentean, más arriba
        float body = length(vec2(p.x, p.y - clamp(p.y, 0.35, 1.4))) - mix(0.1, 0.24, smoothstep(0.2, 1.2, p.y));   // m hasta su silueta (una cápsula)
        float n = vnoise(vec3(p.x * 3.2, p.y * 1.5 - uTime * 2.3, uTime * 0.25)) * 0.6 + vnoise(vec3(p.x * 7.5, p.y * 3.6 - uTime * 3.6, 3.0)) * 0.4;
        float reach = uReach * (0.16 + 1.9 * n * n * (0.45 + 1.5 * smoothstep(0.4, 1.9, p.y)));
        float flame = 1.0 - smoothstep(0.0, reach, body);
        float core = 1.0 - smoothstep(0.0, 0.05 * uReach, body);   // el filo claro, pegado a ella
        // casi todo es aire: un velo apenas, y hebras finas y brillantes que suben
        float s = vnoise(vec3(p.x * 5.5, p.y * 1.1 - uTime * 2.0, uTime * 0.35));
        float strand = pow(1.0 - abs(2.0 * s - 1.0), 14.0) * smoothstep(0.0, 0.35, flame);
        float a = max(max(flame * flame * 0.16 * n, strand * 0.72), core * 0.45 * n) * smoothstep(0.0, 0.7, p.y + 0.25 * n);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), max(strand, core)), min(a, 1.0) * uDensity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

/** LF8: la marca sobre la presa: un ojo de bruma con su iris, dentro de un anillo cortado que gira. Se ve a través de las paredes.
 *  LF3: con `alert`, el del vigía que te vio: el mismo ojo con un ! de pupila y ondas que se abren, como las del cuerno. */
function markSign(time, color, alert = false) {
  return new THREE.ShaderMaterial({
    defines: alert ? { ALERT: 1 } : {},
    uniforms: { uTime: time, uShow: { value: 0 }, uColor: { value: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime, uShow; uniform vec3 uColor; varying vec2 vP;
      float line(float d, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(d)); }
      void main() {
        vec2 p = vP * 1.15;
        float r = length(p), a = atan(p.y, p.x) + uTime * 0.9;
        float ring = line(r - 0.86, 0.1) * smoothstep(0.12, 0.3, abs(sin(a * 1.5)));
        float lid = max(length(p - vec2(0.0, 0.42)), length(p + vec2(0.0, 0.42))) - 0.74;   // dos arcos: la almendra del ojo
        float eye = max(line(lid, 0.09), 1.0 - smoothstep(0.13, 0.19, r));
        #ifdef ALERT
          lid = max(length(p - vec2(0.0, 0.35)), length(p + vec2(0.0, 0.35))) - 0.93;
          float bar = max(abs(p.x) - 0.07 - 0.1 * smoothstep(-0.1, 0.4, p.y), abs(p.y - 0.17) - 0.25);   // el palo, más ancho arriba
          eye = max(line(lid, 0.13), max(1.0 - smoothstep(0.0, 0.04, bar), 1.0 - smoothstep(0.09, 0.13, length(p + vec2(0.0, 0.28)))));
          float w = fract(uTime * 0.9);
          ring = line(r - 0.8 - 0.3 * w, 0.06) * (1.0 - w) * smoothstep(0.1, 0.4, abs(p.y) - 0.35);
        #endif
        float n = vnoise(vec3(p * 5.0, uTime * 0.8));
        float a2 = max(ring, eye) * smoothstep(0.1, 0.45, n + 0.25);
        float haze = (1.0 - smoothstep(0.2, 1.1, r)) * 0.28 * vnoise(vec3(p * 2.5 - vec2(0.0, uTime * 0.6), 4.0));
        float shade = 0.5 * (1.0 - smoothstep(0.75, 1.1, r));   // un fondo oscuro: que se lea contra el cielo y contra una pared
        gl_FragColor = vec4(mix(uColor * 0.12, uColor * 1.3, clamp(a2 + haze, 0.0, 1.0)), max(a2, shade) * uShow);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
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
  steel_shotgun: { 'cast:hit': blast, impact: blasted },   // LF5: provisional (LG4)
  steel_coin_shield: { 'cast:hit': shieldUp, 'cast:end': shieldDown },
  steel_magnetic_field: { 'cast:hit': field, impact: deflect },
  steel_spear: { 'cast:hit': spear, impact: spearHit },
  steel_shield_nova: { 'cast:hit': nova },
  // G14: las de peltre de L33 (pewter-skills.js), como en Godot (player.gd start_charge, _slam_hit, start_fury, take_damage)
  pewter_charge: { 'cast:start': charge, impact: (fx, c) => blow(fx, c.target, 1.2, PEWTER_RED, 1.5) },
  pewter_strike: { impact: (fx, c) => blow(fx, c.target, 1.2, PEWTER_RED, c.size) },
  pewter_slam: { 'cast:hit': slam, impact: (fx, c) => blow(fx, c.target, 1, ASH, 1.1) },
  pewter_fury: { 'cast:hit': fury },
  pewter_last_stand: { 'cast:hit': lastStand },
  // G15: las de estaño de L34 (tin-skills.js), como en Godot (player.gd start_focus, start_mark, start_clear_mind, start_extreme)
  tin_focus: { 'cast:hit': focus },
  tin_mark: { 'cast:hit': mark },
  tin_clear_mind: { 'cast:hit': clearMind },
  tin_extreme: { 'cast:hit': extreme },
};
/** Qué efecto va con cada evento de pewterSkills.events. */
const PEWTER_EVENTS = {
  charge: ['pewter_charge', 'cast:start'], slam: ['pewter_slam', 'cast:hit'], fury: ['pewter_fury', 'cast:hit'],
  lastStand: ['pewter_last_stand', 'cast:hit'],
};
/** Qué efecto va con cada evento de steelSkills.events. */
const STEEL_EVENTS = {
  burst: ['steel_coin_burst', 'cast:hit'], shieldUp: ['steel_coin_shield', 'cast:hit'], shieldDown: ['steel_coin_shield', 'cast:end'],
  shieldOver: ['steel_coin_shield', 'cast:end'], field: ['steel_magnetic_field', 'cast:hit'], deflect: ['steel_magnetic_field', 'impact'],
  spear: ['steel_spear', 'cast:hit'], nova: ['steel_shield_nova', 'cast:hit'],
  shotgun: ['steel_shotgun', 'cast:hit'], blast: ['steel_shotgun', 'impact'],
};

export function createVfx({ scene, air = null, camera, player, allomancy, steel, coins }) {
  const live = [];
  const time = { value: 0 };
  const threads = [];
  const fx = { time, spawn, thread, run, player, camera, skills: null, pewter: null, tin: null, melee: null };

  /** Agrega una malla por `life` s (en el aire si `inAir`); tick(k 0→1, mesh) la anima. Se saca sola al terminar. */
  function spawn(mesh, inAir, life, tick, delay = 0) {
    if (inAir && !air) { mesh.material.dispose(); return; }   // sin la pasada de aire (?post=0): solo la bruma
    mesh.frustumCulled = false; mesh.visible = false;
    (inAir ? air.scene : scene).add(mesh);
    live.push({ mesh, t: -delay, life, tick, inAir });
  }
  /** Algo que no dibuja pero anima o suelta otros efectos: tick(k, null, t) hasta que devuelva false. */
  function run(tick, delay = 0) { live.push({ t: -delay, life: Infinity, tick }); }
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
    const metal = skillId.split('_')[0];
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
    // G14: el peltre (sus eventos, a quién pega por su ranura y el Golpe reforzado en los golpes de cuerpo a cuerpo)
    fresh(fx.pewter?.events, (e) => { const to = PEWTER_EVENTS[e.type]; if (to) emit(to[0], to[1], e); });
    fresh(fx.tin?.events, (e) => { if (VFX[e.type]) emit(e.type, 'cast:hit', e); });
    fresh(fx.melee?.events, (e) => {
      const p = e.type === 'hit' ? fx.melee.pewter?.() ?? 0 : 0;
      if (p > 0) emit('pewter_strike', 'impact', { target: e.npc, size: 1 + p * 0.5 + (e.finisher ? 0.5 : 0) });
    });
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
      if (e.tick(e.t / e.life, e.mesh, e.t) === false) e.t = e.life;   // se termina el cuadro que viene
      if (e.inAir) waves = true;
    }
    if (air) air.active = waves;
  }

  fx.chestAt = chest;
  return {
    emit, update, VFX, get live() { return live.length; },
    /** LF3: `npc` dio la alarma. */
    alert: (npc) => alertSign(fx, npc),
    /** G12: las habilidades de acero (se crean después que los efectos, en main.js). */
    set steelSkills(v) { fx.skills = v; },
    /** G14/G15: peltre, estaño y el cuerpo a cuerpo; de la ranura, solo a quién pega cada poder (impact). */
    others({ pewter = null, tin = null, melee = null, slots = null }) {
      Object.assign(fx, { pewter, tin, melee });
      slots?.on('impact', ({ skill_id, target }) => { if (VFX[skill_id]?.impact && /^(pewter|tin)_/.test(skill_id)) emit(skill_id, 'impact', { target }); });
    },
  };
}

/** Los eventos nuevos de una lista (cada uno una sola vez: lo marca con fxv). */
function fresh(list, f) {
  if (!list) return;
  let i = list.length;
  while (i > 0 && !list[i - 1].fxv) i--;
  for (; i < list.length; i++) { list[i].fxv = true; f(list[i]); }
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
function mist(fx, at, size, density, life, wind, delay = 0, flat = 1, color = STEEL_GREY) {
  fx.spawn(new THREE.Mesh(SPHERE, mistPuff(fx.time, color, wind)), false, life, (k, m) => {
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
/** LF5: Escopetazo: el fogonazo es bruma que sale de golpe en cono, un golpe de aire adelante y el polvo a sus pies. */
function blast(fx, { s }) {
  const dir = look(fx), at = fx.chestAt().clone().addScaledVector(dir, 0.6);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.07 * s)), true, 0.22, (k, m) => {
    m.position.copy(at).addScaledVector(dir, 2.4 * ease(k));
    m.quaternion.copy(q);
    m.scale.set(1, 1, 0.45).multiplyScalar(0.25 + 1.3 * ease(k));
    m.material.uniforms.uAmp.value = 0.07 * s * (1 - k);
  });
  for (let i = 0; i < 7; i++) {
    const out = dir.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).multiplyScalar(0.5)).normalize();
    puff(fx, at.clone().addScaledVector(out, 0.2 * i), 0.5 + 0.16 * i, STEEL_GREY, 0.7 * s, 0.6 + 0.08 * i, out.multiplyScalar(5 - 0.4 * i));
  }
  cloud(fx, lift(fx.player.position, 0.15), 0.9, STEEL_GREY, 0.35, 0.7, 3, 2);
}
/** LF5: a quemarropa: el aire revienta en el pecho del que sale volando. */
function blasted(fx, { target }) { blow(fx, target, 1.2, STEEL_GREY, 1.7); }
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

// --- G14/G15: peltre y estaño como los tenía Godot (air_fx.gd: wave, mist, cloud, ground, impact, shell, trail) ---------
// Los colores de Godot (AirFx.PEWTER, ASH, TIN); la densidad de cada jirón sale de su alfa allá (× 2,5 acá).
const PEWTER_RED = [0.85, 0.36, 0.2], ASH = [0.42, 0.38, 0.35], TIN_GOLD = [0.9, 0.84, 0.66];
const MARK_GOLD = [0.98, 0.78, 0.36], TIN_SILVER = [0.86, 0.91, 0.97];
const lift = (v, y) => v.clone().setY(v.y + y);

/** Una onda que se cierra sobre `at` en vez de abrirse (AirFx.wave inward). */
function waveIn(fx, at, radius, amp, life) {
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(amp)), true, life, (k, m) => {
    m.position.copy(at);
    m.scale.setScalar(0.1 + radius * (1 - k * k));
    m.material.uniforms.uAmp.value = amp * bell(k);
  });
}
/** Un jirón que crece, se corre `drift` m/s y se deshace (AirFx.mist). */
function puff(fx, at, size, color, density, life, drift = null, delay = 0) {
  const from = at.clone();
  fx.spawn(new THREE.Mesh(SPHERE, mistPuff(fx.time, color, drift ? drift.toArray() : [0, 0.4, 0])), false, life, (k, m, t) => {
    m.position.copy(from);
    if (drift) m.position.addScaledVector(drift, life * ease(k) * 0.7);
    m.scale.setScalar(size * (0.55 + 0.45 * ease(k)));
    m.material.uniforms.uDensity.value = density * THREE.MathUtils.smoothstep(k, 0, 0.12) * (1 - k) ** 1.5;
  }, delay);
}
/** Varios jirones que salen de un punto (AirFx.cloud). */
function cloud(fx, at, size, color, density, life, count, speed) {
  for (let i = 0; i < count; i++) {
    const out = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 0.9 - 0.3, Math.random() * 2 - 1).normalize();
    puff(fx, at.clone().addScaledVector(out, size * 0.2), size * (0.7 + 0.4 * Math.random()), color, density, life * (0.75 + 0.35 * Math.random()), out.multiplyScalar(speed));
  }
}
/** Onda por el piso: el aire se dobla chato y un anillo de bruma corre hasta `radius` (AirFx.ground). */
function ground(fx, feet, radius, color, density, life) {
  const at = lift(feet, 0.25);
  wave(fx, at, radius, 0.035, life, 0, 0.15);
  const n = THREE.MathUtils.clamp(Math.round(radius * 1.5), 4, 9);
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4, out = new THREE.Vector3(Math.cos(a), 0.05, Math.sin(a));
    puff(fx, at.clone().addScaledVector(out, radius * 0.15), Math.min(radius * 0.25 + 0.5, 1.8), color, density, life * 1.5, out.multiplyScalar(radius * 0.8));
  }
}
/** Un golpe: onda chica y un poco de bruma donde pegó (AirFx.impact), a `y` m de los pies de `target`. */
function blow(fx, target, y, color, size = 1) {
  if (!target?.position) return;
  const at = lift(target.position, y);
  wave(fx, at, 1.1 * size, 0.03, 0.3);
  cloud(fx, at, 0.8 * size, color, 0.45, 0.7, 2, 0.7);
}
/** Bruma que gira alrededor de alguien mientras alive() (AirFx.shell): el cuerpo se sigue viendo entre los jirones. */
function shell(fx, holder, color, radius, alive, { density = 0.5, count = 5, height = 1 } = {}) {
  let level = 0, ending = false, spin = Math.random() * 6, last = 0;
  const puffs = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(SPHERE, mistPuff(fx.time, color, [0, 0.5, 0]));
    m.userData.size = radius * (0.6 + 0.25 * Math.random());
    puffs.push(m);
    fx.spawn(m, false, Infinity, () => !(ending && level <= 0));
  }
  fx.run((k, _, t) => {
    const dt = t - last; last = t;
    ending ||= !alive() || !holder.position;
    level = ending ? Math.max(level - dt * 1.2, 0) : Math.min(level + dt * 2.5, 1);
    spin += dt * 0.7;
    puffs.forEach((m, i) => {
      const a = spin + (Math.PI * 2 * i) / count;
      m.position.set(Math.cos(a) * radius, Math.sin(spin * 1.3 + i * 2.1) * radius * 0.45 + height, Math.sin(a) * radius).add(holder.position);
      m.scale.setScalar(m.userData.size);
      m.material.uniforms.uDensity.value = density * level;
    });
    return !(ending && level <= 0);
  });
}
/** Estela de bruma detrás de alguien mientras alive() (AirFx.trail). */
function trail(fx, holder, color, size, density, alive, height = 1) {
  let wait = 0, last = 0;
  fx.run((k, _, t) => {
    if (!alive()) return false;
    wait -= t - last; last = t;
    if (wait <= 0) { wait = 0.07; puff(fx, lift(holder.position, height), size, color, density, 0.9); }
  });
}

/** Embestida: el piso se levanta en ceniza, el aire se abre adelante y queda una estela mientras corre. */
function charge(fx, { s }) {
  const p = fx.player, dir = new THREE.Vector3(-Math.sin(p.look.y), 0, -Math.cos(p.look.y));
  ground(fx, p.position, 2.5, ASH, 0.5, 0.45);
  const at = fx.chestAt().clone().addScaledVector(dir, 0.8), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.04 * s)), true, 0.35, (k, m) => {
    m.position.copy(at).addScaledVector(dir, 0.6 * ease(k));
    m.quaternion.copy(q);
    m.scale.set(1, 1, 0.3).multiplyScalar(0.2 + 1.4 * ease(k));
    m.material.uniforms.uAmp.value = 0.04 * s * (1 - k);
  });
  trail(fx, p, ASH, 1.3, 0.3, () => p.ctl.charging, 0.7);
}
/** Martillazo: dos ondas por el piso, una de ceniza más ancha y una rojiza hasta donde pega. */
function slam(fx, { s }) {
  const R = fx.pewter?.PEWTER.SLAM_RADIUS ?? 6, feet = fx.player.position;
  ground(fx, feet, R * 1.3, ASH, 0.5, 0.8);
  ground(fx, feet, R, PEWTER_RED, 0.4 * Math.min(s, 1.5), 0.5);
}
/** Furia: una onda roja desde el pecho y la bruma rojiza girando alrededor mientras dura. */
function fury(fx, { s }) {
  wave(fx, fx.chestAt().clone(), 4.5, 0.05 * Math.min(s, 1.5), 0.6);
  shell(fx, fx.player, PEWTER_RED, 1.6, () => fx.pewter.furious, { count: 6, density: 0.32 });
}
/** Último aliento: lo mismo, más fuerte de entrada, mientras sos intocable. */
function lastStand(fx) {
  wave(fx, fx.chestAt().clone(), 5, 0.05, 0.7);
  shell(fx, fx.player, PEWTER_RED, 1.5, () => fx.pewter.lastStand, { count: 5, density: 0.32 });
}

/** Foco: el aire se cierra sobre la cabeza y un poco de bruma dorada queda alrededor mientras dura. */
function focus(fx) {
  waveIn(fx, lift(fx.chestAt(), 0.4), 1.8, 0.03, 0.45);
  shell(fx, fx.player, TIN_GOLD, 0.8, () => fx.tin.focused, { count: 3, density: 0.3, height: 1.5 });
}
/** Una señal de bruma sobre la cabeza de alguien mientras on(): cae al aparecer y queda flotando, siempre de frente y legible de lejos. */
function sign(fx, npc, material, on, delay = 0, size = 1) {
  const tall = npc.height ?? 1.8;
  let show = 0, ending = false, last = 0;
  fx.spawn(new THREE.Mesh(SIGN, material), false, Infinity, (k, m, t) => {
    const dt = t - last; last = t;
    ending ||= !on(t);
    show = ending ? Math.max(show - dt * 2.5, 0) : Math.min(show + dt * 4, 1);
    const far = fx.camera.position.distanceTo(npc.position), land = ease(Math.min(t / 0.3, 1));
    m.position.copy(npc.position);
    m.position.y += tall + 0.6 + (size - 1) * 1.4 + 0.05 * Math.sin(t * 2.6) + 0.9 * (1 - land) + far * 0.03;
    m.quaternion.copy(fx.camera.quaternion);
    m.scale.setScalar(size * THREE.MathUtils.clamp(far * 0.045, 0.36, 3) * (1 + 1.2 * (1 - land) + 0.06 * Math.sin(t * 5)) * (ending ? 1 + (1 - show) : 1));
    m.material.uniforms.uShow.value = show;
    return !(ending && show <= 0);
  }, delay);
}
/** LF3 (provisional, LG6): el vigía que da la alarma: un ojo de alerta rojo encima un rato (o hasta que cae). */
const ALERT_RED = [0.95, 0.12, 0.05], ALERT_TIME = 3.5;
const alertSign = (fx, npc) => sign(fx, npc, markSign(fx.time, ALERT_RED, true), (t) => t < ALERT_TIME && !npc.down, 0, 1.5);
/** LF8 (pedido de Fabri, provisional hasta LG6): la Marca del cazador se lee como el Track de Bounty Hunter: un hilo de
 *  bruma va de tu mano a la presa, queda un ojo de bruma sobre su cabeza y, mientras dura, deja un rastro por donde pasa. */
function mark(fx) {
  const npc = fx.tin.marked;
  if (!npc) return;
  const tall = npc.height ?? 1.8, on = () => fx.tin.marked === npc, chest = new THREE.Vector3();
  fx.thread(() => fx.chestAt(), () => chest.copy(npc.position).setY(npc.position.y + tall * 0.65), MARK_GOLD, 0.22, 2);
  wave(fx, lift(npc.position, tall * 0.65), 1.4, 0.035, 0.35, 0.2);
  sign(fx, npc, markSign(fx.time, MARK_GOLD), on, 0.12);
  // el rastro: una voluta cada tanto camino; quieto, apenas un hilo que sube
  const at = npc.position.clone(), step = new THREE.Vector3();
  let wait = 0, then = 0;
  fx.run((k, _, t) => {
    if (!on()) return false;
    wait -= t - then; then = t;
    const gone = step.subVectors(npc.position, at).length();
    if (gone > 0.45) {
      puff(fx, lift(at, tall * 0.4), 0.62, MARK_GOLD, 0.8, 4, new THREE.Vector3(0, 0.12, 0));
      puff(fx, lift(at, 0.12), 0.5, MARK_GOLD, 0.7, 4.6, step.multiplyScalar(0.15));
      at.copy(npc.position); wait = 0.5;
    } else if (wait <= 0) { wait = 0.5; puff(fx, lift(npc.position, 0.3), 0.45, MARK_GOLD, 0.4, 1.6, new THREE.Vector3(0, 0.5, 0)); }
  }, 0.25);
}
/** Mente despejada: una onda que se abre desde la cabeza y la bruma que se va para afuera, como sacudiéndose algo. */
function clearMind(fx) {
  wave(fx, lift(fx.chestAt(), 0.4), 3.5, 0.04, 0.6);
  cloud(fx, fx.chestAt().clone(), 1.2, TIN_GOLD, 0.4, 1, 4, 2.5);
}
/** LF8 (pedido de Fabri, provisional hasta LG6): los Sentidos extremos como el Ultra Instinto: primero todo se calla y el
 *  aire se junta en ella; después revienta en bruma de plata y queda un aura que sube pegada al cuerpo, con volutas que
 *  se escapan. Todo fino y transparente: la cámara va detrás de ella y tiene que verse para dónde va. */
const SURGE = 0.7;
function extreme(fx) {
  const p = fx.player, on = () => fx.tin.extreme;
  waveIn(fx, fx.chestAt().clone(), 5, 0.04, SURGE);
  // el estallido
  fx.run(() => {
    const at = fx.chestAt().clone();
    wave(fx, at, 6, 0.07, 0.6);
    wave(fx, lift(p.position, 0.15), 4.5, 0.045, 0.7, 0.08, 0.12);
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * 2 * i) / 9, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      puff(fx, lift(p.position, 0.1).addScaledVector(out, 0.4), 0.45, TIN_SILVER, 0.22, 0.7, out.clone().multiplyScalar(2.6).setY(0.2));
      if (i % 2) puff(fx, lift(p.position, 0.5).addScaledVector(out, 0.35), 0.3, TIN_SILVER, 0.35, 0.8, out.multiplyScalar(0.4).setY(5));
    }
    return false;
  }, SURGE);
  // el aura: la llama de bruma, y el aire que tiembla alrededor
  let level = 0, ending = false, last = 0, flare = 1;
  fx.spawn(new THREE.Mesh(AURA, auraMist(fx.time, TIN_SILVER)), false, Infinity, (k, m, t) => {
    const dt = t - last; last = t;
    ending ||= !on();
    level = ending ? Math.max(level - dt * 1.2, 0) : Math.min(level + dt * 6, 1);
    flare = 1 + 0.9 * Math.exp(-t * 2.6);
    m.rotation.y = Math.atan2(fx.camera.position.x - p.position.x, fx.camera.position.z - p.position.z);
    m.position.set(p.position.x - 0.35 * Math.sin(m.rotation.y), p.position.y, p.position.z - 0.35 * Math.cos(m.rotation.y));   // (detrás de ella, aunque corra inclinada)
    m.material.uniforms.uDensity.value = 0.92 * level;
    m.material.uniforms.uReach.value = flare * (1 + 0.1 * Math.sin(t * 3)) * (0.4 + 0.6 * level);
    return !(ending && level <= 0);
  }, SURGE);
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.01)), true, Infinity, (k, m, t) => {
    m.position.copy(p.position); m.position.y += 1.05;
    m.scale.set(0.8, 1.35, 0.8).multiplyScalar(1 + 0.04 * Math.sin(t * 9));
    m.material.uniforms.uAmp.value = 0.01 * level * flare;
    return !(ending && level <= 0);
  }, SURGE);
  // las volutas que suben
  let wait = 0, then = 0;
  fx.run((k, _, t) => {
    if (!on()) return false;
    wait -= t - then; then = t;
    if (wait > 0) return;
    wait = 0.16;
    const a = Math.random() * Math.PI * 2;
    puff(fx, new THREE.Vector3(Math.cos(a) * 0.4, 0.2 + Math.random() * 0.9, Math.sin(a) * 0.4).add(p.position), 0.12, TIN_SILVER, 0.5, 0.8, new THREE.Vector3(0, 2.2, 0));
  }, SURGE);
}
