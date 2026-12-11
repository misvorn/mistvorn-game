// G4: los efectos del acero y el hierro, portados del prototipo (mistvorn-vfx-lab). Una tabla skill_id → efecto por
// evento (contrato 19: cast:start / cast:hit / cast:end / impact); si falta la entrada, un destello genérico.
// Criterio (vfx-ondas-y-bruma): nada de chispas ni sprites. La hebra de bruma se enciende y una onda de aire viaja por
// ella y revienta en la punta; el aire dobla la imagen (post.air) y la bruma se corre de lugar.
//   const vfx = createVfx({ scene, air: post.air, camera, player, allomancy, steel, coins });  cada cuadro: vfx.update(dt)
//   vfx.emit('steel_light_push', 'cast:hit', { target })   (lo llama solo al ver un agarre nuevo o una moneda tirada)
// No toca la lógica: mira los agarres de steel-iron.js y los eventos de coins.js.
import * as THREE from 'three';
import { createMistThread, MIST } from './mist.js';
import { createSmoke } from './smoke.js';
import { createAura } from './aura.js';
import { createCrash } from './crash.js';
import { METALS } from './metals.js';
/** Los chispazos de las acciones sin metal: golpe, golpe frenado y golpe recibido. */
const HIT_GLINT = [1, 0.9, 0.75], BLOCK_GLINT = [0.7, 0.72, 0.76], HURT_GLINT = [0.9, 0.25, 0.2];
/** Los metales cuyo chispazo es una burbuja que se abre (percepción) en vez de rayos (golpe). */
const BUBBLE = new Set(['tin']);
/** LG5: los básicos (empujar, tirar, la moneda) salen muy seguido: sin chispazo. */
const NO_GLINT = new Set(['steel_light_push', 'iron_pull', 'steel_combat_coin']);
/** Las que ponen su propio chispazo grande donde pegan (crash.glint en su efecto). */
const OWN_GLINT = new Set(['pewter_charge']);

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
        // F34: tongues stretched upwards; before, the outline of the noise was drawn and it read as handwriting
        float s = vnoise(vec3(p.x * 9.0, p.y * 0.55 - uTime * 1.9, uTime * 0.4)) * 0.65 + vnoise(vec3(p.x * 19.0, p.y * 0.9 - uTime * 2.8, 5.0)) * 0.35;
        float strand = smoothstep(0.5, 0.82, s) * smoothstep(0.0, 0.6, flame);
        float a = max(max(flame * flame * 0.3 * n, strand * 0.62), core * 0.45 * n) * smoothstep(0.0, 0.7, p.y + 0.25 * n);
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

const WISP = `float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const VUV = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const CURTAIN = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0), DISC = new THREE.PlaneGeometry(2, 2);
/** F34: a wall of mist standing on a circle, dense on the floor and frayed above: the edge of an area, or a wave that runs (sweep). */
function curtainMist(time, color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VUV,
    uniforms: { uTime: time, uDensity: { value: 0 }, uColor: { value: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) }, uRound: { value: 12 } },
    fragmentShader: `uniform float uTime, uDensity, uRound; uniform vec3 uColor; varying vec2 vUv; ${WISP}
      float mist(float u) { return noise(vec2(u + uTime * 0.8, vUv.y * 2.0 - uTime * 0.9)) * 0.6 + noise(vec2(u * 2.7 + uTime * 1.3, vUv.y * 4.0 - uTime * 1.6)) * 0.4; }
      void main() {
        float u = vUv.x * uRound, n = mix(mist(u), mist(u - uRound), smoothstep(0.8, 1.0, vUv.x));   // (the end of the circle turns into its start: no cut)
        float top = 0.4 + 0.6 * n, body = smoothstep(top, top * 0.15, vUv.y);
        float a = (body * smoothstep(0.3, 0.75, n) * smoothstep(0.0, 0.5, vUv.y) * 0.95) * uDensity;
        gl_FragColor = vec4(uColor * (0.75 + 0.6 * n), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
/** F34: a whirl that swallows: dark arms that turn inwards, seen from the front. */
function whirlMist(time) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VUV, uniforms: { uTime: time, uDensity: { value: 0 } },
    fragmentShader: `uniform float uTime, uDensity; varying vec2 vUv; ${WISP}
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p), turn = uTime * 2.2 + 2.6 * log(max(r, 0.05));
        vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p / max(r, 0.05);   // (a point of the circle: no seam)
        float n = noise(q * 2.2 + 7.0) * 0.6 + noise(q * 5.0 + vec2(0.0, r * 6.0 + uTime * 3.0)) * 0.4;
        float arms = smoothstep(0.4, 0.75, n) * smoothstep(1.0, 0.35, r), core = smoothstep(0.24, 0.05, r);
        float ring = smoothstep(0.1, 0.0, abs(r - 0.25)) * 0.7;
        gl_FragColor = vec4(mix(vec3(0.035, 0.04, 0.055), vec3(0.6, 0.66, 0.78), ring * (0.4 + 0.6 * n)), max(max(arms * 0.8, core * 0.95), ring) * uDensity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

/** F34: a gauge of mist over someone: an arc that fills (uFill, 0 to 1; below 0, none) and up to three embers inside (uPips). */
function gaugeSign(time, color) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uShow: { value: 0 }, uFill: { value: -1 }, uPips: { value: 0 }, uColor: { value: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime, uShow, uFill, uPips; uniform vec3 uColor; varying vec2 vP;
      void main() {
        float r = length(vP), a = atan(vP.x, vP.y) / 6.28318; a = a < 0.0 ? a + 1.0 : a;   // from the top, clockwise
        float n = vnoise(vec3(vP * 5.0, uTime * 1.4)), lit = 0.0, dark = 0.0;
        if (uFill >= 0.0) {
          float band = smoothstep(0.13, 0.05, abs(r - 0.74 + 0.04 * (n - 0.5))), on = smoothstep(uFill + 0.01, uFill - 0.01, a);
          float tip = exp(-pow(abs(a - uFill) * 26.0, 2.0)) * band;
          lit = band * on * (0.65 + 0.5 * n) + tip; dark = smoothstep(0.2, 0.1, abs(r - 0.74));
        }
        for (int i = 0; i < 3; i++) {
          float t = float(i) * 2.0944 + uTime * (uPips > 2.5 ? 2.6 : 0.7);
          float d = length(vP - 0.36 * vec2(sin(t), cos(t))), full = step(float(i) + 0.5, uPips);
          lit = max(lit, full * (smoothstep(0.2, 0.07, d) + 0.35 * smoothstep(0.42, 0.0, d) * n));
          dark = max(dark, step(0.5, uPips) * smoothstep(0.27, 0.16, d));
        }
        lit = min(lit, 1.0);
        gl_FragColor = vec4(mix(uColor * 0.1, mix(uColor * 1.15, vec3(1.0), lit * lit * 0.12), lit), max(lit, dark * 0.5) * uShow);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false,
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
  pewter_charge: { 'cast:start': charge, impact: chargeHit },
  pewter_strike: { impact: (fx, c) => blow(fx, c.target, 1.2, PEWTER_RED, c.size) },
  pewter_slam: { 'cast:hit': slam, impact: (fx, c) => { blow(fx, c.target, 1, ASH, 1.1); c.target?.hitstop?.(CRASH.STOP); } },
  pewter_fury: { 'cast:hit': fury },
  pewter_last_stand: { 'cast:hit': lastStand },
  // G15: las de estaño de L34 (tin-skills.js), como en Godot (player.gd start_focus, start_mark, start_clear_mind, start_extreme)
  tin_focus: { 'cast:hit': focus },
  tin_mark: { 'cast:hit': mark },
  tin_clear_mind: { 'cast:hit': clearMind },
  tin_extreme: { 'cast:hit': extreme },
  // F34 (provisional, FG3): the ones of L77-L82, with the names and the colours of Gabi's G16-G19
  iron_swing: { 'cast:hit': swingRope },
  tin_read: { 'cast:hit': read, impact: haste },
  iron_claw: { 'cast:hit': yank }, iron_snatch: { 'cast:hit': yank }, iron_well: { 'cast:hit': well },
  pewter_dash: { 'cast:hit': dash }, pewter_frenzy: { 'cast:hit': frenzy },
  pewter_postpone: { 'cast:hit': postpone },
  pewter_riposte: { impact: (fx, c) => { blow(fx, c.npc, 1.2, PEWTER_RED, 1.6); fx.smoke.streaks({ at: lift(c.npc.position, 1.2), dir: look(fx), color: PEWTER_RED, count: 18, speed: 13, spread: 0.8 }); } },
  zinc_provoke: { 'cast:hit': provoke }, zinc_rally: { 'cast:hit': rally }, zinc_burst: { 'cast:hit': zincBurst }, zinc_contagion: { 'cast:hit': contagion },
  zinc_discord: { 'cast:start': (fx, c) => channel(fx, c.npc, ZINC_RED, () => fx.zinc.cast), impact: puppet },
  brass_calm: { 'cast:start': (fx, c) => channel(fx, c.npc, BRASS_MIST, () => fx.brass.cast), impact: asleep },
  brass_field: { 'cast:hit': calmField }, brass_relief: { 'cast:hit': relief },
  brass_dishearten: { 'cast:hit': dishearten }, brass_yield: { 'cast:hit': yieldDown },
  copper_cloud: { 'cast:hit': copperCloud }, copper_vanish: { 'cast:hit': vanish }, copper_decoy: { 'cast:hit': decoy, impact: decoyBlast },
  copper_step: { 'cast:hit': smokeStep },
  copper_mirror: { 'cast:hit': (fx) => { waveIn(fx, fx.chestAt().clone(), 2, 0.04, 0.4); shell(fx, fx.player, METALS.copper.color, 0.85, () => fx.copper.mirror, { count: 4, density: 0.35 }); },
    impact: (fx, c) => aimed(fx, c.npc, METALS.copper.color) },
  bronze_pulse: { 'cast:hit': pulse },
  bronze_probe: { 'cast:hit': probe },
  bronze_heartbeat: { 'cast:hit': heartbeat },
};
/** The events of iron, brass, copper and bronze that are not `{ type: skill_id }`. */
const OTHER_EVENTS = {
  swing: ['iron_swing', 'cast:hit'], read: ['tin_read', 'cast:hit'], haste: ['tin_read', 'impact'],
  // zinc and brass: the event that carries who and where; the one of the same name as the skill says nothing more
  provoked: ['zinc_provoke', 'cast:hit'], zinc_provoke: null, rally: ['zinc_rally', 'cast:hit'], zinc_rally: null, burst: ['zinc_burst', 'cast:hit'], zinc_burst: null,
  contagion: ['zinc_contagion', 'cast:hit'], zinc_contagion: null, zinc_discord: null, discordStart: ['zinc_discord', 'cast:start'], controlled: ['zinc_discord', 'impact'],
  brass_calm: null, calmStart: ['brass_calm', 'cast:start'], calmed: ['brass_calm', 'impact'], relief: ['brass_relief', 'cast:hit'], brass_relief: null,
  claw: ['iron_claw', 'cast:hit'], snatch: ['iron_snatch', 'cast:hit'], well: ['iron_well', 'cast:hit'], probed: ['bronze_probe', 'cast:hit'], bronze_probe: null,
  decoyCount: ['copper_decoy', 'cast:hit'], copper_decoy: null, decoyBlast: ['copper_decoy', 'impact'], mirrored: ['copper_mirror', 'impact'] };
/** Qué efecto va con cada evento de pewterSkills.events. */
const PEWTER_EVENTS = {
  charge: ['pewter_charge', 'cast:start'], slam: ['pewter_slam', 'cast:hit'], fury: ['pewter_fury', 'cast:hit'],
  lastStand: ['pewter_last_stand', 'cast:hit'],
  dash: ['pewter_dash', 'cast:hit'], frenzy: ['pewter_frenzy', 'cast:hit'], postpone: ['pewter_postpone', 'cast:hit'], riposte: ['pewter_riposte', 'impact'],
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
  // LG5: el contorno del peltre: quemando un 30 %, avivando un 50 % y con el Frenesí entero; desvanecida, nada
  const aura = createAura(player, () => (fx.copper?.vanished ? 0 : fx.pewter?.frenzyOn ? 1 : allomancy?.isFlaring('pewter') ? 0.5 : allomancy?.isBurning('pewter') ? 0.3 : 0)), crash = createCrash({ scene });   // LG5
  const fx = { scene, time, spawn, thread, run, player, camera, aura, crash, skills: null, pewter: null, tin: null, melee: null };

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

  /** F34: a thread that stays tied between two points while alive(). */
  function hold(from, to, color, strength, alive) {
    let th = threads.find((t) => !t.busy);
    if (!th) threads.push(th = { mist: createMistThread(scene), busy: false });
    th.busy = true;
    run((k, _, t) => {
      if (!alive()) { th.mist.hide(); th.busy = false; return false; }
      th.mist.show(from(), to(), color, color, strength * Math.min(t * 5, 1), time.value, camera);
    });
  }
  fx.hold = hold;

  function emit(skillId, event, ctx = {}) {
    const metal = skillId.split('_')[0];
    const full = { s: Math.max(allomancy?.strength(metal) ?? 1, 1), metal, ...ctx };
    const f = VFX[skillId]?.[event];
    if (f) f(fx, full);
    else if (event !== 'cast:end') flash(fx, full);
    glint(skillId, event, full);
  }
  /** LG5: el mismo chispazo en las acciones sin metal (cuerpo a cuerpo): blanco cálido donde pega, gris si lo frenan. */
  function action(e) {
    const front = () => fx.chestAt().clone().add(new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y)).multiplyScalar(0.6));
    if (e.type === 'hit' && e.npc?.position) {
      const at = lift(e.npc.position, 1.2);
      if (e.guarded) crash.glint(spawn, at, BLOCK_GLINT, 0.6, 3);
      else crash.glint(spawn, at, HIT_GLINT, e.crit ? 1.4 : e.finisher ? 1.1 : 0.75, e.crit ? 8 : e.finisher ? 6 : 4);
    } else if (e.type === 'parry') crash.glint(spawn, front(), [1, 1, 1], 1.5, 9);
    else if (e.type === 'blocked' || e.type === 'deflected') crash.glint(spawn, front(), BLOCK_GLINT, 0.7, 4);
    else if (e.type === 'hurt') crash.glint(spawn, fx.chestAt().clone(), HURT_GLINT, 0.7, 4);
  }
  /** LG5: al usar un poder (en el pecho) y donde pega (en el blanco), un chispazo blanco con el color de su metal. */
  const glinted = new Map();
  function glint(skillId, event, { metal, target }) {
    if (NO_GLINT.has(skillId) || !METALS[metal]) return;
    const pop = (at, size) => {
      if (!BUBBLE.has(metal)) return crash.glint(spawn, at, METALS[metal].color, size);
      crash.bubble(spawn, at, METALS[metal].color, 1.4 * size);
      puff(fx, at, 1.6 * size, METALS[metal].color, 0.22, 0.6);   // (y bruma: que se lea como onda, no como golpe)
    };
    if (event === 'impact' && target?.position && !OWN_GLINT.has(skillId)) return pop(lift(target.position, 1.2), 1.2);
    if (event !== 'cast:start' && event !== 'cast:hit') return;
    if (time.value - (glinted.get(skillId) ?? -1) < 0.25) return;   // (cast:start y cast:hit juntos: uno solo)
    glinted.set(skillId, time.value);
    pop(fx.chestAt().clone(), 1);
  }

  const seen = { push: null, pull: null };
  const thrown = new WeakSet();
  const chest = () => fx.chest.copy(player.position).setY(player.position.y + (steel?.STEEL.CHEST ?? 1.2));
  fx.chest = new THREE.Vector3();

  fx.smoke = createSmoke(scene);

  function update(dt) {
    time.value += dt;
    fx.smoke.update(dt);
    // un agarre nuevo es el golpe del poder (steel-iron.js grab)
    if (steel) for (const [name, skill] of [['push', 'steel_light_push'], ['pull', 'iron_pull']]) {
      const t = steel.grips[name].target;
      if (t && t !== seen[name] && !t.ref?.shot) emit(skill, 'cast:hit', { target: t });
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
    for (const k of ['iron', 'tin', 'zinc', 'brass', 'copper', 'bronze']) fresh(fx[k]?.events, (e) => {
      const to = e.type in OTHER_EVENTS ? OTHER_EVENTS[e.type] : VFX[e.type]?.['cast:hit'] && [e.type, 'cast:hit'];
      if (to) emit(to[0], to[1], e);
      else if (e.type === 'charge') charged(fx, e);
      else if (e.type === 'resisted') shrug(fx, e.npc);
    });
    fresh(fx.melee?.events, (e) => {
      const p = e.type === 'hit' ? fx.melee.pewter?.() ?? 0 : 0;
      if (p > 0) emit('pewter_strike', 'impact', { target: e.npc, size: 1 + p * 0.5 + (e.finisher ? 0.5 : 0) });   // (con su chispazo de peltre)
      else action(e);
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
    aura.update(dt);
    crash.update(dt);
  }

  fx.chestAt = chest;
  return {
    emit, update, VFX, aura, crash, get live() { return live.length; },
    /** LF3: `npc` dio la alarma. */
    alert: (npc) => alertSign(fx, npc),
    /** G12: las habilidades de acero (se crean después que los efectos, en main.js). */
    set steelSkills(v) { fx.skills = v; },
    /** G14/G15: peltre, estaño y el cuerpo a cuerpo; de la ranura, solo a quién pega cada poder (impact). */
    others({ iron = null, pewter = null, tin = null, zinc = null, brass = null, copper = null, bronze = null, melee = null, slots = null }) {
      Object.assign(fx, { iron, pewter, tin, zinc, brass, copper, bronze, melee });
      fx.hits = {};
      slots?.on('cast:hit', ({ skill_id }) => { fx.hits[skill_id] = fx.time.value; });
      slots?.on('cast:start', ({ skill_id }) => { if (skill_id !== 'steel_combat_coin') gather(fx, skill_id); });   // (the plain coin, thrown all the time, leaves clean)
      slots?.on('impact', ({ skill_id, target }) => { if (VFX[skill_id]?.impact && /^(pewter|tin)_/.test(skill_id) && skill_id !== 'pewter_riposte') emit(skill_id, 'impact', { target }); });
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
  after(fx, sign > 0 ? travel * 0.85 : 0, () => {
    fx.smoke.puff({ at: to, color: [0.62, 0.66, 0.74], size: 0.4 * soft, density: 0.5 * s, life: 0.9, drift: dir.clone().multiplyScalar(3 * sign), count: 4 });
    fx.smoke.streaks({ at: to, dir: dir.clone().multiplyScalar(sign), color, count: 6, speed: 7 * s, spread: 0.7 });
  });
}

/** Donde pega una moneda tirada: la bruma que se levanta del lugar (G20: sin la onda expansiva, molestaba). */
function ping(fx, { s, at, normal, delay = 0 }) {
  after(fx, delay, () => fx.smoke.puff({ at: at.clone().addScaledVector(normal, 0.08), color: [0.78, 0.8, 0.86], size: 0.2, density: 0.55 * s, life: 0.8, drift: normal.clone().multiplyScalar(1.4), count: 3 }));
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
  if (flat < 0.5) { after(fx, delay, () => fx.smoke.ring({ at, radius: size * 0.6, color, size: Math.min(0.35 + size * 0.12, 1.3), density, life, count: Math.min(10 + Math.round(size * 2), 34) })); return; }
  after(fx, delay, () => fx.smoke.puff({ at, color, size: size * 0.6, density, life, drift: new THREE.Vector3(...wind), count: 4 }));
}
/** Now, or `delay` s later. */
function after(fx, delay, f) { if (delay > 0) fx.run(() => { f(); return false; }, delay); else f(); }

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
function blast(fx, { s, dir = look(fx) }) {
  const at = fx.chestAt().clone().addScaledVector(dir, 0.6);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.07 * s)), true, 0.22, (k, m) => {
    m.position.copy(at).addScaledVector(dir, 2.4 * ease(k));
    m.quaternion.copy(q);
    m.scale.set(1, 1, 0.45).multiplyScalar(0.25 + 1.3 * ease(k));
    m.material.uniforms.uAmp.value = 0.07 * s * (1 - k);
  });
  fx.smoke.streaks({ at, dir, color: MIST.steel, count: 46, speed: 34, spread: 0.36, life: 0.3, length: 2, width: 0.05 });
  fx.smoke.puff({ at, color: STEEL_GREY, size: 0.42, density: 0.8 * s, life: 0.6, drift: dir.clone().multiplyScalar(13), spread: 0.34, count: 26 });   // the jet
  fx.smoke.puff({ at, color: STEEL_GREY, size: 0.7, density: 0.4 * s, life: 1.5, drift: dir.clone().multiplyScalar(5), spread: 0.5, count: 14 });   // what hangs in the air
  fx.smoke.ring({ at: lift(fx.player.position, 0.12), radius: 2.2, color: ASH, size: 0.45, density: 0.6, life: 0.9, count: 26 });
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
  fx.smoke.ring({ at: lift(fx.player.position, 0.1), radius: r * 1.6, color: STEEL_GREY, size: 0.4, density: 0.5, life: 0.7, count: 16 });
  let turn = 0;
  every(fx, 0.05, () => fx.skills.shield > 0, () => {   // (the mist the coins drag along)
    turn += 0.9;
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
    fx.smoke.puff({ at: fx.chestAt().clone().addScaledVector(out, r).add(new THREE.Vector3(0, within() * 0.4, 0)), color: STEEL_GREY, size: 0.14, density: 0.4, life: 0.5, drift: new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(2.5), spread: 0.05, count: 1 });
  });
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
  let fade = 0;
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.01)), true, steel.FIELD_DURATION + 0.6, (k, m, t) => {
    fade = fx.skills.fieldOn ? Math.min(fade + 0.04, 1) : Math.max(fade - 0.06, 0);
    m.position.copy(fx.chestAt());
    m.scale.setScalar(R * (1 + 0.02 * Math.sin(t * 2.4)));
    m.material.uniforms.uAmp.value = 0.01 * s * fade;
  }, 0.3);
  edge(fx, fx.player, R, STEEL_GREY, () => fx.skills.fieldOn);
  after(fx, 0.4, () => every(fx, 0.06, () => fx.skills.fieldOn, () => {   // the mist turns along the edge: where it ends is where it protects
    const a = Math.random() * Math.PI * 2, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    fx.smoke.puff({ at: lift(fx.player.position, 0.35 + 1.5 * Math.random() ** 2).addScaledVector(out, R * 0.95), color: STEEL_GREY, size: 0.42, density: 0.45, life: 1.1, drift: new THREE.Vector3(-out.z, 0.1, out.x).multiplyScalar(2.6), spread: 0.1, count: 1 });
  }));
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
const PEWTER_RED = [0.6, 0.17, 0.08], ASH = [0.42, 0.38, 0.35], TIN_GOLD = [0.9, 0.84, 0.66];
const MARK_GOLD = [0.98, 0.78, 0.36], TIN_SILVER = [0.86, 0.91, 0.97];
const lift = (v, y) => v.clone().setY(v.y + y);
/** LG5, a ajustar jugando: freno del golpe (s, lo que dura el chispazo grande), temblor [m, s], tirón de cámara [grados, s] y alcance del choque (m). */
const PEWTER_GLINT = [0.95, 0.55, 0.25];   // (el peltre de metals.js)
const CRASH = { STOP: 0.18, KICK: [0.11, 0.28], PUNCH: [-5, 0.26], REACH: 1.3 };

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
  const from = at.clone(), go = drift?.clone() ?? null;
  after(fx, delay, () => fx.smoke.puff({ at: from, color, size: size * 0.7, density, life, drift: go, count: 2 }));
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
  sweep(fx, feet, radius, color, Math.min(density * 1.6, 1), life);
  fx.smoke.ring({ at, radius, color, size: Math.min(radius * 0.1 + 0.4, 1.1), density, life: life * 1.5, count: THREE.MathUtils.clamp(Math.round(radius * 5), 12, 34) });
}
/** F34: the front of a wave that runs along the floor until `radius`. */
function sweep(fx, feet, radius, color, density, life, height = 0.7) {
  fx.spawn(new THREE.Mesh(CURTAIN, curtainMist(fx.time, color)), false, life, (k, m) => {
    const r = 0.3 + (radius - 0.3) * ease(k);
    m.position.copy(feet); m.position.y += 0.04;
    m.scale.set(r, height * (0.5 + 0.5 * k), r);
    m.material.uniforms.uRound.value = 10 + radius * 1.5;
    m.material.uniforms.uDensity.value = density * (1 - k) ** 1.2;
  });
}
/** F34: the edge of an area around someone while alive(). */
function edge(fx, holder, radius, color, alive, height = 1.5, density = 0.75) {
  let level = 0, last = 0;
  fx.spawn(new THREE.Mesh(CURTAIN, curtainMist(fx.time, color)), false, Infinity, (k, m, t) => {
    const on = alive(), dt = t - last; last = t;
    level = THREE.MathUtils.clamp(level + dt * (on ? 2.5 : -2), 0, 1);
    m.position.copy(holder.position); m.position.y += 0.03;
    m.scale.set(radius, height, radius);
    m.rotation.y = t * 0.25;
    m.material.uniforms.uRound.value = 10 + radius * 2;
    m.material.uniforms.uDensity.value = density * level;
    return on || level > 0;
  });
}
/** F34: what takes a moment to come out is seen coming: the metal's mist gathers in her until it is released. */
function gather(fx, id) {
  const color = id.startsWith('steel') ? STEEL_GREY : METALS[id.split('_')[0]]?.color, from = fx.hits[id];
  let n = 0;
  if (color && !(fx.time.value - from < 0.08)) after(fx, 0.08, () => every(fx, 0.03, () => n++ < 22 && fx.hits[id] === from, () => {
    const a = Math.random() * Math.PI * 2, out = new THREE.Vector3(Math.cos(a), within() * 0.6, Math.sin(a)), r = 1.1 + 0.5 * Math.random();
    fx.smoke.puff({ at: fx.chestAt().clone().addScaledVector(out, r), color, size: 0.17, density: 0.6, life: 0.4, drift: out.multiplyScalar(-r * 3.6), spread: 0.05, count: 1 });
  }));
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
  let wait = 0;
  fx.run((k, _, t) => {
    const dt = t - last; last = t;
    ending ||= !alive() || !holder.position;
    level = ending ? Math.max(level - dt * 1.2, 0) : Math.min(level + dt * 2.5, 1);
    spin += dt * 0.7;
    if (!ending && (wait -= dt) <= 0) {
      wait = 0.5 / count;
      const a = spin * 3 + Math.random() * 2.5, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      fx.smoke.puff({ at: holder.position.clone().addScaledVector(out, radius * 0.45).setY(holder.position.y + height * (0.2 + 1.1 * Math.random())), color, size: radius * 0.3, density: density * 0.8,
        life: 0.8, drift: new THREE.Vector3(-out.z * 0.7, 0.8, out.x * 0.7), count: 1 });
    }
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
  // LG5: la pared (o lo que sea sólido) que se lleva puesta: se mira adelante mientras dura la carrera, una sola vez
  const from = new THREE.Vector3();
  fx.run(() => {
    if (!p.ctl.charging) return false;
    const hit = p.ctl.cast?.(from.copy(p.position).setY(p.position.y + 0.9), dir, CRASH.REACH);
    if (!hit || Math.abs(hit.normal?.y ?? 0) > 0.6) return true;   // (una rampa no es un choque)
    const normal = hit.normal?.clone() ?? dir.clone().negate();
    slamInto(fx, from.clone().addScaledVector(dir, hit.distance).addScaledVector(normal, 0.15), normal, 1.2, dir);
    return false;
  });
}
/** LG5: la Embestida alcanza a alguien: destello, polvo y los dos cuerpos se frenan un instante. */
function chargeHit(fx, { target }) {
  if (!target?.position) return;
  blow(fx, target, 1.2, PEWTER_RED, 1.5);
  fx.crash.flash(fx.spawn, lift(target.position, 1.2), 1.3);
  fx.crash.glint(fx.spawn, lift(target.position, 1.2), PEWTER_GLINT, 2.2, 11);
  target.hitstop?.(CRASH.STOP);
  jolt(fx);
}
/** LG5: un golpe contra la pared o el piso: destello, onda, polvo, cascotes y el freno del golpe. */
function slamInto(fx, at, normal, size, along = null) {
  fx.crash.flash(fx.spawn, at, 1.3 * size);
  fx.crash.glint(fx.spawn, at, PEWTER_GLINT, 1.8 * size, 12);
  fx.crash.debris(at, normal, fx.player.position.y, Math.round(18 * size));
  wave(fx, at, 1.8 * size, 0.045, 0.35);
  cloud(fx, at.clone().addScaledVector(normal, 0.3), 1.1 * size, ASH, 0.6, 1.3, 5, 1.2);
  jolt(fx, along);
}
/** El freno del golpe de F30 (hit-feel.js): la animación se congela un instante, el tiempo no; y la cámara acusa. */
function jolt(fx, along = null) {
  fx.player.hitstop?.(CRASH.STOP);
  fx.player.kick?.(...CRASH.KICK, along);
  fx.player.punch?.(...CRASH.PUNCH);
}
/** Martillazo: dos ondas por el piso, una de ceniza más ancha y una rojiza hasta donde pega. */
function slam(fx, { s }) {
  const R = fx.pewter?.PEWTER.SLAM_RADIUS ?? 6, feet = fx.player.position;
  ground(fx, feet, R * 1.3, ASH, 0.5, 0.8);
  ground(fx, feet, R, PEWTER_RED, 0.4 * Math.min(s, 1.5), 0.5);
  const front = new THREE.Vector3(-Math.sin(fx.player.look.y), 0, -Math.cos(fx.player.look.y));
  slamInto(fx, lift(feet, 0.2).addScaledVector(front, 0.9), UP, 1.5);
}
/** Furia: una onda roja desde el pecho y el contorno rojizo alrededor del cuerpo mientras dura (LG5). */
function fury(fx, { s }) {
  wave(fx, fx.chestAt().clone(), 4.5, 0.05 * Math.min(s, 1.5), 0.6);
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
function sign(fx, npc, material, on, delay = 0, size = 1, above = 0) {
  const tall = npc.height ?? 1.8;
  let show = 0, ending = false, last = 0;
  fx.spawn(new THREE.Mesh(SIGN, material), false, Infinity, (k, m, t) => {
    const dt = t - last; last = t;
    ending ||= !on(t);
    show = ending ? Math.max(show - dt * 2.5, 0) : Math.min(show + dt * 4, 1);
    const far = fx.camera.position.distanceTo(npc.position), land = ease(Math.min(t / 0.3, 1));
    m.position.copy(npc.position);
    m.position.y += tall + 0.6 + above + (size - 1) * 1.4 + 0.05 * Math.sin(t * 2.6) + 0.9 * (1 - land) + far * 0.03;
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
  fx.crash.bubble(fx.spawn, lift(npc.position, 1.2), TIN_GOLD, 1.6);   // LG5: la burbuja sobre el marcado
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

// --- F34: iron, pewter, brass, copper and bronze of L77-L82 (provisional, FG3) -----------------------------------------
/** To the one aimed at (Gabi's G16): the air closes on him and the metal's mist stays over him. */
function aimed(fx, target, color) {
  if (!target?.position) return;
  const at = lift(target.position, 1.2);
  fx.thread(() => fx.chestAt(), () => at, color, 0.2, 1.2);
  waveIn(fx, at, 2, 0.03, 0.5);
  cloud(fx, at, 1.3, color, 0.75, 1.5, 7, 0.6);
}
/** Every `wait` s while alive(): step(). */
function every(fx, wait, alive, step) {
  let next = 0;
  fx.run((k, _, t) => { if (!alive()) return false; if (t >= next) { next = t + wait; step(); } });
}
const within = () => Math.random() * 2 - 1;

/** Claw and Snatch: the thread lights up towards you and what it grabs leaves its mist behind on the way. */
function yank(fx, { s, npc }) {
  if (!npc?.position) return;
  shove(fx, { s: 1.6 * s, target: { position: lift(npc.position, 1.2) } }, -1);
  const back = fx.chestAt().clone().sub(npc.position).normalize();
  fx.smoke.streaks({ at: lift(npc.position, 1.2), dir: back, color: MIST.iron, count: 16, speed: 18, spread: 0.25, life: 0.35, length: 1.4 });
  const w = fx.iron.weaponList.find((x) => x.owner === npc), held = () => (w ? fx.iron.weaponList.includes(w) && !w.flying : fx.iron.drags(npc));
  const it = () => (w ? w.pos : lift(npc.position, 1.2));
  let n = 0;
  // the line that pulls, for as long as it pulls (the weapon's goes out when it reaches her)
  every(fx, 0.16, () => held() && n++ < (w ? 4 : 12), () => fx.thread(it, () => fx.chestAt(), MIST.iron, 0.14, 2 * s));
  if (w) every(fx, 0.025, () => held() && n < 5, () => fx.smoke.puff({ at: w.pos.clone(), color: WELL_DARK, size: 0.2, density: 0.8, life: 0.6, count: 1 }));
  else every(fx, 0.05, held, () => fx.smoke.puff({ at: lift(npc.position, 0.9), color: STEEL_GREY, size: 0.35, density: 0.4, life: 0.8, drift: back.clone().multiplyScalar(-1), count: 1 }));
}
const WELL_DARK = [0.26, 0.28, 0.34];
/** Gravity well: the mist around falls in, turning, and the air bends in the middle like through a lens. */
function well(fx, { s }) {
  const on = () => fx.iron.well, at = fx.iron.well.point.clone();
  waveIn(fx, at, 5, 0.03 * s, 0.6);
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.04)), true, Infinity, (k, m, t) => {
    m.position.copy(at);
    m.scale.setScalar((1.5 + 0.12 * Math.sin(t * 6)) * Math.min(t * 4, 1));
    return !!on();
  });
  let level = 0, last = 0;
  fx.spawn(new THREE.Mesh(DISC, whirlMist(fx.time)), false, Infinity, (k, m, t) => {
    const dt = t - last; last = t;
    level = THREE.MathUtils.clamp(level + dt * (on() ? 3 : -3), 0, 1);
    m.position.copy(at); m.position.y += 0.9;
    m.quaternion.copy(fx.camera.quaternion);
    m.scale.setScalar(2.6 * (0.4 + 0.6 * ease(level)));
    m.material.uniforms.uDensity.value = level;
    return !!on() || level > 0;
  });
  every(fx, 0.03, on, () => {
    const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4, out = new THREE.Vector3(Math.cos(a), 0.15 + within() * 0.3, Math.sin(a));
    const side = new THREE.Vector3(-out.z, 0, out.x);
    fx.smoke.puff({ at: at.clone().addScaledVector(out, r), color: WELL_DARK, size: 1.1, density: 0.9, life: 1, drift: out.clone().multiplyScalar(-r * 2).addScaledVector(side, r), spread: 0.05, count: 2 });
    fx.smoke.streaks({ at: at.clone().addScaledVector(out, r * 0.9), dir: out.negate().addScaledVector(side, 0.35), color: MIST.iron, count: 1, speed: r * 4, spread: 0.02, life: 0.4, length: 2.4, width: 0.09 });
  });
}
/** Dash: the floor kicks up where she stood and she leaves a tail of ash. */
function dash(fx) {
  const p = fx.player, from = p.position.clone();
  fx.smoke.ring({ at: lift(from, 0.12), radius: 1.6, color: ASH, size: 0.4, density: 0.55, life: 0.7, count: 14 });
  let n = 0;
  every(fx, 0.03, () => n++ < 9, () => {
    fx.smoke.puff({ at: lift(p.position, 0.25), color: ASH, size: 0.4, density: 0.5, life: 0.8, count: 1 });
    fx.smoke.puff({ at: lift(p.position, 1), color: PEWTER_RED, size: 0.28, density: 0.35, life: 0.5, count: 1 });
  });
}
/** Frenzy: a red breath at the start and, with every link of the chain, more and faster mist around her. */
function frenzy(fx) {
  const p = fx.player;
  wave(fx, fx.chestAt().clone(), 3, 0.045, 0.45);
  cloud(fx, fx.chestAt().clone(), 0.9, PEWTER_RED, 0.45, 0.7, 5, 1.6);
  let then = 0;
  fx.run((k, _, t) => {
    if (t > 0.3 && !fx.pewter.frenzyOn) return false;
    const n = fx.pewter.frenzyStacks;
    if (t < then) return;
    then = t + 0.2 / (1 + n);
    fx.smoke.puff({ at: lift(p.position, 0.3 + Math.random()).add(new THREE.Vector3(within(), 0, within()).normalize().multiplyScalar(0.5)), color: PEWTER_RED, size: 0.2 + 0.04 * n, density: 0.4, life: 0.6, drift: new THREE.Vector3(0, 1 + 0.4 * n, 0), count: 1 });
  });
}
const COPPER_MIST = [0.52, 0.36, 0.28];   // (a bank of METALS.copper looked like fire)
/** Coppercloud: a bank of copper mist that fills what it covers and turns slowly; you can see where it ends. */
function copperCloud(fx) {
  const c = fx.copper.cloudList.at(-1), R = fx.copper.COPPER.CLOUD_RADIUS;
  if (!c) return;
  const at = c.pos.clone(), color = COPPER_MIST, on = () => fx.copper.cloudList.includes(c);
  wave(fx, at, R, 0.04, 0.6);
  const some = (n, life) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = R * Math.sqrt(0.15 + 0.8 * Math.random()), out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const up = Math.random() ** 3 * Math.sqrt(Math.max(R * R - r * r, 0.5)) * 0.8;   // (more of it near the floor)
      fx.smoke.puff({ at: at.clone().addScaledVector(out, r).setY(at.y - 1.1 + up), color, size: 1.7, density: 0.5, life, drift: new THREE.Vector3(-out.z, 0.05, out.x).multiplyScalar(0.7), spread: 0.2, count: 2 });
    }
  };
  some(46, 3);
  every(fx, 0.07, on, () => some(1, 3.4));
}
/** Vanish: she comes apart in copper mist and what is left of her barely shows until it breaks. */
function vanish(fx) {
  const p = fx.player, color = COPPER_MIST;
  let gone = 0, last = 0;
  cloud(fx, fx.chestAt().clone(), 1, color, 0.6, 1.3, 7, 0.8);
  waveIn(fx, fx.chestAt().clone(), 2.2, 0.04, 0.4);
  fx.run((k, _, t) => {
    const on = fx.copper.vanished, dt = t - last; last = t;
    gone = THREE.MathUtils.clamp(gone + dt * (on ? 2.5 : -5), 0, 1);
    p.veil?.(0.78 * gone);
    if (!on && gone <= 0) return false;
  });
  every(fx, 0.14, () => fx.copper.vanished, () => fx.smoke.puff({ at: lift(p.position, 0.2 + 1.4 * Math.random()), color, size: 0.22, density: 0.3, life: 0.9, drift: new THREE.Vector3(0, 0.5, 0), count: 1 }));
}
/** Decoy: a person made of copper mist that beats like a pulse (head, chest and legs, always in the same place). */
function decoy(fx, { at }) {
  const color = METALS.copper.color, on = () => fx.copper.decoy?.distanceTo(at) < 0.1;
  cloud(fx, lift(at, 1), 1, color, 0.5, 0.9, 5, 0.8);
  const skin = new THREE.MeshLambertMaterial({ color: 0x7a4426, emissive: 0x9a4a1c, transparent: true, opacity: 0 }), copy = fx.player.double?.(skin);
  if (copy) {
    copy.position.add(at).sub(fx.player.position);
    fx.scene.add(copy);
    fx.run((k, _, t) => {
      if (!on()) { copy.removeFromParent(); skin.dispose(); return false; }
      skin.opacity = 0.82 * Math.min(t * 3, 1);
      skin.emissiveIntensity = 0.35 + 0.65 * Math.max(Math.cos(t * Math.PI * 2), 0) ** 6;   // (the pulse, one beat per second)
    });
  }
  every(fx, 0.07, on, () => fx.smoke.puff({ at: lift(at, 1.7 * Math.random()).add(new THREE.Vector3(within() * 0.28, 0, within() * 0.28)), color, size: 0.3, density: 0.5, life: 1, drift: new THREE.Vector3(0, 0.45, 0), count: 1 }));
  every(fx, 1, on, () => { wave(fx, lift(at, 1.2), 1.8, 0.02, 0.6); fx.smoke.ring({ at: lift(at, 0.1), radius: 2.4, color, size: 0.35, density: 0.35, life: 0.9, count: 14 }); });
}
/** The decoy bursts: copper mist thrown all around and along the floor, as far as it stuns. */
function decoyBlast(fx, { at }) {
  const color = METALS.copper.color, R = fx.copper.COPPER.DECOY_BLAST;
  wave(fx, lift(at, 1), R, 0.06, 0.5);
  cloud(fx, lift(at, 1), 1.6, color, 0.65, 1.2, 9, 3.5);
  ground(fx, at, R, color, 0.5, 0.7);
  fx.smoke.streaks({ at: lift(at, 1), dir: UP, color, count: 30, speed: 14, spread: 1.4, life: 0.35 });
}
/** Smoke step: she shoots off in copper smoke, and what is behind her stays on the ground as long as it helps. */
function smokeStep(fx) {
  const color = COPPER_MIST, p = fx.player;
  cloud(fx, fx.chestAt().clone(), 0.9, color, 0.6, 0.9, 5, 1);
  let n = 0;
  every(fx, 0.03, () => n++ < 10, () => fx.smoke.puff({ at: lift(p.position, 0.3 + Math.random()), color, size: 0.45, density: 0.6, life: 1, count: 2, speed: 0.4 }));
  every(fx, 0.06, () => fx.copper.trail, () => {
    const { a, b } = fx.copper.trail, at = a.clone().lerp(b, Math.random());
    fx.smoke.puff({ at: at.add(new THREE.Vector3(within() * 1.3, 0.2 + 0.5 * Math.random(), within() * 1.3)), color, size: 0.6, density: 0.32, life: 1.6, drift: new THREE.Vector3(0, 0.25, 0), count: 1 });
  });
}
/** Pulse: three rings one after the other along the floor, like a stone in water, as far as it reads. */
function pulse(fx, { s }) {
  wave(fx, fx.chestAt().clone(), 8, 0.04 * Math.min(s, 1.5), 0.9);
  for (const [delay, k] of [[0, 1], [0.16, 0.6], [0.32, 0.35]]) after(fx, delay, () => sweep(fx, fx.player.position.clone(), 9, BRONZE_MIST, k, 1.1, 0.8 * k));
}
const BRONZE_MIST = [0.8, 0.6, 0.32];
/** Probe: it goes to one, a ring runs up his body reading him, and it comes back. */
function probe(fx, { s, npc }) {
  if (!npc?.position) return;
  const at = () => lift(npc.position, 1.2), tall = npc.height ?? 1.8;
  fx.thread(() => fx.chestAt(), at, BRONZE_MIST, 0.22, 1.6 * s);
  for (const delay of [0.2, 0.5]) fx.spawn(new THREE.Mesh(CURTAIN, curtainMist(fx.time, BRONZE_MIST)), false, 0.55, (k, m) => {
    m.position.copy(npc.position); m.position.y += tall * k;
    m.scale.set(0.8, 0.5, 0.8); m.rotation.y = k * 3;
    m.material.uniforms.uDensity.value = 1.8 * bell(k);
  }, delay);
  fx.thread(at, () => fx.chestAt(), BRONZE_MIST, 0.3, 1.6 * s, 1);
}
/** Shared heartbeat: two beats from the chest, at the height of the heart, that reach your people along a thread. */
function heartbeat(fx) {
  const others = fx.bronze?.companions?.() ?? [];
  for (const [delay, k] of [[0, 0.6], [0.28, 1]]) after(fx, delay, () => {
    const heart = fx.chestAt().clone();
    wave(fx, heart, 4 * k, 0.06 * k, 0.5);
    sweep(fx, heart.setY(heart.y - 0.2), 4.5 * k, HEART, k, 0.6, 0.4);
    fx.smoke.puff({ at: fx.chestAt().clone(), color: HEART, size: 0.4 * k, density: 0.6, life: 0.6, count: 4, speed: 1.4 });
    for (const n of others) fx.thread(() => fx.chestAt(), () => lift(n.position, 1.2), HEART, 0.25, 1.6 * k);
  });
}
const HEART = [0.9, 0.5, 0.3];

// --- F34: zinc and brass of L83 and L84, the fly anchor and the passives (provisional, FG3) ------------------------------
const ZINC_RED = [0.9, 0.36, 0.26], BRASS_MIST = [0.58, 0.76, 0.64], GLOOM = [0.3, 0.33, 0.36], WEIGHT = [0.1, 0.13, 0.15];
const OVER_LABEL = 0.22;   // (npc.js writes his state right over the head)
const around = (r) => { const a = Math.random() * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); };
/** An emotion catches in him: it flares up from the chest over the head. */
function flareUp(fx, npc, color, size = 1) {
  if (!npc?.position) return;
  const at = lift(npc.position, (npc.height ?? 1.8) * 0.75);
  const far = THREE.MathUtils.clamp(fx.camera.position.distanceTo(at) / 7, 1, 2.2) * size;   // (it has to be read on the last one it caught)
  fx.smoke.streaks({ at, dir: UP, color, count: Math.round(16 * size), speed: 7, spread: 0.6, life: 0.45, length: 1.1 * far, width: 0.045 * far });
  for (let i = 0; i < 7; i++) fx.smoke.puff({ at: lift(npc.position, 0.3 + 0.24 * i).add(around(0.3)), color, size: 0.42 * far, density: 0.8, life: 0.9 + 0.06 * i, drift: new THREE.Vector3(0, 1.7, 0), count: 1 });
}
/** His resistance shakes it off: the mist slides off him and falls. */
function shrug(fx, npc) {
  if (!npc?.position) return;
  wave(fx, lift(npc.position, 1.2), 1.1, 0.04, 0.3);
  for (let i = 0; i < 6; i++) { const out = around(0.5); fx.smoke.puff({ at: lift(npc.position, 1.5).add(out), color: GLOOM, size: 0.25, density: 0.6, life: 0.7, drift: out.multiplyScalar(2).setY(-2.2), count: 1 }); }
}
/** The charges of zinc he carries: embers that turn over his head; with three, fast: ready to burst. */
function charged(fx, { npc }) {
  flareUp(fx, npc, ZINC_RED);
  const marked = (fx.marked ??= new Set());
  if (marked.has(npc)) return;
  marked.add(npc);
  const mat = gaugeSign(fx.time, ZINC_RED), on = () => fx.zinc.charges(npc) > 0;
  sign(fx, npc, mat, () => { if (on()) { mat.uniforms.uPips.value = fx.zinc.charges(npc); return true; } marked.delete(npc); return false; }, 0, 1, OVER_LABEL);
}
/** Provoke: her shout runs along the floor as far as it reaches, and whoever it catches lights up (charged). */
function provoke(fx) {
  const R = fx.zinc.ZINC.PROVOKE_RADIUS, mouth = lift(fx.player.position, 1.55);
  wave(fx, mouth, 7, 0.045, 0.6); wave(fx, mouth, 4, 0.035, 0.45, 0.1);
  sweep(fx, fx.player.position.clone(), R, ZINC_RED, 1, 0.9, 1.1);
  after(fx, 0.13, () => sweep(fx, fx.player.position.clone(), R * 0.7, ZINC_RED, 0.6, 0.9, 0.7));
}
/** A power that has to be held on him: a thread from her hand, the mist closes round his head and the arc fills. */
function channel(fx, npc, color, cast) {
  if (!npc?.position) return;
  const on = () => cast()?.npc === npc, head = () => lift(npc.position, (npc.height ?? 1.8) * 0.9), mat = gaugeSign(fx.time, color);
  fx.hold(() => fx.chestAt(), head, color, 0.75, on);
  sign(fx, npc, mat, () => { const c = cast(); if (c?.npc !== npc) return false; mat.uniforms.uFill.value = Math.min(c.t / c.dur, 1); return true; }, 0, 1, OVER_LABEL);
  every(fx, 0.06, on, () => {
    const left = 1 - Math.min(cast().t / cast().dur, 1), out = around(0.45 + 0.9 * left);
    fx.smoke.puff({ at: head().add(out), color, size: 0.2, density: 0.65, life: 0.6, drift: new THREE.Vector3(-out.z, 0.1, out.x).multiplyScalar(2.2).addScaledVector(out, -1), count: 1 });
  });
}
/** Discord took him: he hangs from threads of zinc, like a puppet (LF7's pose). */
function puppet(fx, { npc }) {
  if (!npc?.position) return;
  flareUp(fx, npc, ZINC_RED);
  const on = () => npc.controlled, tall = npc.height ?? 1.8, side = new THREE.Vector3();
  for (const k of [-1, 0, 1]) {
    const tied = () => { side.set(npc.heading?.z ?? 1, 0, -(npc.heading?.x ?? 0)).multiplyScalar(0.42 * k); return lift(npc.position, tall * (k ? 0.72 : 1)).add(side); };
    fx.hold(() => tied().add(new THREE.Vector3(side.x * 0.6, 2.4 - (k ? 0 : 0.4), side.z * 0.6)), tied, ZINC_RED, 0.8, on);
  }
  every(fx, 0.12, on, () => fx.smoke.puff({ at: lift(npc.position, tall + 2 + 0.3 * Math.random()).add(around(0.5)), color: ZINC_RED, size: 0.35, density: 0.5, life: 0.9, count: 1 }));
}
const MOOD_MIST = { rioted: ZINC_RED, soothed: BRASS_MIST, disheartened: GLOOM, panicked: [0.85, 0.7, 0.3] };
/** Contagion: what he feels jumps from him to each of the ones around, in the colour of that emotion. */
function contagion(fx, { from, npcs = [], mood }) {
  if (!from?.position) return;
  const color = MOOD_MIST[mood] ?? ZINC_RED, at = () => lift(from.position, 1.4);
  flareUp(fx, from, color, 1.2);
  sweep(fx, from.position.clone(), fx.zinc.ZINC.CONTAGION_RADIUS, color, 0.8, 0.8, 0.8);
  npcs.forEach((n, i) => {
    const wait = 0.06 * i, time = 0.12 + from.position.distanceTo(n.position) / 40;
    fx.thread(at, () => lift(n.position, 1.4), color, time, 2.2, wait);
    after(fx, wait + time, () => flareUp(fx, n, color, 0.9));
  });
}
/** Rally: the zinc goes up like a banner from her and from each of yours, and embers rise while it lasts. */
function rally(fx, { allies = [] }) {
  const p = fx.player, on = () => fx.zinc.rallied;
  wave(fx, fx.chestAt().clone(), 5, 0.06, 0.6);
  sweep(fx, p.position.clone(), fx.zinc.ZINC.RALLY_RADIUS, ZINC_RED, 0.7, 0.9, 0.8);
  for (const who of [p, ...allies]) {
    flareUp(fx, who, ZINC_RED, who === p ? 1.6 : 1);
    every(fx, 0.13, () => on() && !who.down, () => {
      const out = around(0.5);
      fx.smoke.streaks({ at: lift(who.position, 0.1 + 0.8 * Math.random()).add(out), dir: UP, color: ZINC_RED, count: 2, speed: 3, spread: 0.15, life: 0.6, length: 0.7, width: 0.045 });
      fx.smoke.puff({ at: lift(who.position, 0.15).add(out.multiplyScalar(1.2)), color: ZINC_RED, size: 0.3, density: 0.75, life: 0.9, drift: new THREE.Vector3(0, 1.1, 0), count: 1 });
    });
  }
}
/** Burst: everything he held falls into him and then goes off. */
function zincBurst(fx, { at }) {
  const R = fx.zinc.ZINC.BURST_RADIUS, heart = lift(at, 1.1);
  waveIn(fx, heart, 2.4, 0.018, 0.14);   // (soft: the air passes over her too, and it cut her in two)
  after(fx, 0.1, () => {
    wave(fx, heart, R * 0.7, 0.02, 0.45);
    fx.smoke.streaks({ at: heart, dir: UP, color: ZINC_RED, count: 46, speed: 17, spread: 1.6, life: 0.35, length: 1.6, width: 0.05 });
    cloud(fx, heart, 1.6, ZINC_RED, 0.9, 1, 12, 5);
    cloud(fx, heart, 2, ASH, 0.5, 1.6, 6, 2);
    ground(fx, at, R, ZINC_RED, 0.8, 0.6);
  });
}
/** Asleep: what was turning round his head settles on him and slow breaths leave him while he sleeps. */
function asleep(fx, { npc }) {
  if (!npc?.position) return;
  const on = () => npc.asleep;
  fx.smoke.ring({ at: lift(npc.position, 0.15), radius: 1.8, color: BRASS_MIST, size: 0.5, density: 0.6, life: 1.4, count: 18 });
  for (let i = 0; i < 8; i++) fx.smoke.puff({ at: lift(npc.position, 1.6).add(around(0.6)), color: BRASS_MIST, size: 0.35, density: 0.6, life: 1.2, drift: new THREE.Vector3(0, -1, 0), count: 1 });
  every(fx, 1.5, on, () => { for (const d of [0, 0.16, 0.32]) after(fx, d, () => fx.smoke.puff({ at: lift(npc.position, 1), color: BRASS_MIST, size: 0.16 + d * 0.5, density: 0.7, life: 1.5, drift: new THREE.Vector3(0.25, 0.75, 0), count: 1 })); });
  every(fx, 0.2, on, () => fx.smoke.puff({ at: lift(npc.position, 0.15).add(around(0.7)), color: BRASS_MIST, size: 0.4, density: 0.35, life: 1.4, drift: new THREE.Vector3(0, 0.06, 0), count: 1 }));
}
/** Calm zone: a pool of still mist, with its edge, that drags whoever walks in it. */
function calmField(fx) {
  const z = fx.brass.zoneList.at(-1), R = fx.brass.BRASS.FIELD_RADIUS;
  if (!z) return;
  const on = () => fx.brass.zoneList.includes(z), at = z.at.clone();
  ground(fx, at, R, BRASS_MIST, 0.6, 0.8);
  edge(fx, { position: at }, R, BRASS_MIST, on, 0.9, 0.7);
  const some = (n) => { for (let i = 0; i < n; i++) { const out = around(R * Math.sqrt(Math.random()) * 0.92); fx.smoke.puff({ at: lift(at, 0.25 + 0.35 * Math.random()).add(out), color: BRASS_MIST, size: 1.7, density: 0.95, life: 3, drift: new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(0.05), spread: 0.1, count: 1 }); } };
  some(44);
  every(fx, 0.06, on, () => some(1));
}
/** Relief: what they put in you leaves as dirty mist, upwards, and behind it passes a clean wave. */
function relief(fx, { allies = [] }) {
  const R = fx.brass.BRASS.RELIEF_RADIUS;
  for (const who of [fx.player, ...allies]) for (let i = 0; i < 9; i++) {
    const out = around(0.35);
    fx.smoke.puff({ at: lift(who.position, 0.4 + 1.2 * Math.random()).add(out), color: GLOOM, size: 0.3, density: 0.75, life: 0.9, drift: out.multiplyScalar(2).setY(2.6), count: 1 });
  }
  after(fx, 0.12, () => {
    wave(fx, fx.chestAt().clone(), 6, 0.05, 0.8);
    sweep(fx, fx.player.position.clone(), R, BRASS_MIST, 0.8, 1.1, 0.9);
    for (const who of [fx.player, ...allies]) fx.smoke.streaks({ at: lift(who.position, 0.3), dir: UP, color: BRASS_MIST, count: 14, speed: 4, spread: 0.35, life: 0.6, length: 0.8 });
  });
}
/** Dishearten: a dark weight comes down on his shoulders, spreads at his feet, and keeps dripping off him while it lasts. */
function dishearten(fx, { target: npc }) {
  if (!npc?.position) return;
  const tall = npc.height ?? 1.8, top = () => lift(npc.position, tall + 0.5), on = () => npc.disheartened && !npc.down;
  const far = THREE.MathUtils.clamp(fx.camera.position.distanceTo(npc.position) / 7, 1, 2.2);
  fx.thread(() => fx.chestAt(), top, BRASS_MIST, 0.2, 1.8);
  for (let i = 0; i < 14; i++) after(fx, 0.1 + 0.025 * i, () => fx.smoke.puff({ at: top().setY(top().y + 0.9).add(around(0.35)), color: i % 3 ? WEIGHT : BRASS_MIST, size: 0.42 * far, density: 1, life: 0.8, drift: new THREE.Vector3(0, -6, 0), count: 1 }));
  after(fx, 0.4, () => { sweep(fx, npc.position.clone(), 2.8, WEIGHT, 1, 0.9, 0.8); wave(fx, lift(npc.position, 0.4), 1.8, 0.02, 0.4); });
  every(fx, 0.14, on, () => fx.smoke.puff({ at: lift(npc.position, tall * 0.85).add(around(0.42)), color: WEIGHT, size: 0.3 * far, density: 0.9, life: 1.1, drift: new THREE.Vector3(0, -2.2, 0), count: 1 }));
}
/** Yield: it loosens him: the calm opens at his feet and goes down with his weapon. */
function yieldDown(fx, { target: npc }) {
  if (!npc?.position) return;
  aimed(fx, npc, BRASS_MIST);
  sweep(fx, npc.position.clone(), 3, BRASS_MIST, 0.9, 1, 0.6);
  for (let i = 0; i < 10; i++) fx.smoke.puff({ at: lift(npc.position, 1.5).add(around(0.4)), color: BRASS_MIST, size: 0.3, density: 0.7, life: 1.3, drift: around(0.8).setY(-1.3), count: 1 });
}
/** Fly anchor: the rope of mist from her hands to the anchor, tight while she hangs, and the pull at both ends. */
function swingRope(fx, { item, s }) {
  if (!item) return;
  const on = () => fx.iron.swingItem === item, J = () => fx.player.man?.joints, hands = () => (J() ? new THREE.Vector3().copy(J().handL).add(J().handR).multiplyScalar(0.5) : fx.chestAt());
  shove(fx, { s: 1.2 * s, target: item }, -1);
  fx.hold(hands, () => item.position, MIST.iron, 1, on);
  let n = 0;
  every(fx, 0.04, () => on() || n++ < 5, () => { if (!on()) fx.smoke.streaks({ at: fx.chestAt().clone(), dir: (fx.player.ctl?.velocity ?? UP).clone().normalize().negate(), color: MIST.iron, count: 4, speed: 5, spread: 0.4, life: 0.3 }); });
}
/** Combat reading: an arc over the one who attacks that closes just when the blow lands. */
function read(fx, { npc }) {
  const w = fx.tin.warnList.find((x) => x.npc === npc);
  if (!w) return;
  const mat = gaugeSign(fx.time, [1, 0.66, 0.28]), from = fx.time.value, dur = Math.max(w.hitsAt - w.born, 0.05);
  sign(fx, npc, mat, () => { mat.uniforms.uFill.value = Math.min((fx.time.value - from) / dur, 1); return fx.tin.warnList.includes(w); }, 0, 1, OVER_LABEL);
}
/** The perfect dodge read in time: the world falls behind her while it lasts. */
function haste(fx) {
  const p = fx.player;
  wave(fx, fx.chestAt().clone(), 3, 0.05, 0.4);
  fx.smoke.streaks({ at: fx.chestAt().clone(), dir: UP, color: TIN_SILVER, count: 20, speed: 8, spread: 1.4, life: 0.3 });
  every(fx, 0.05, () => fx.tin.hasteOn, () => {
    const v = p.ctl?.velocity; if (!v || v.length() < 2) return;
    fx.smoke.streaks({ at: lift(p.position, 0.3 + 1.2 * Math.random()).add(around(0.25)), dir: v.clone().normalize().negate(), color: TIN_SILVER, count: 1, speed: 2, spread: 0.1, life: 0.35, length: 1.1, width: 0.03 });
  });
}
/** Postpone: the blows she has not felt yet turn round her, more and darker the more she owes; then they are paid, one by one. */
function postpone(fx) {
  const p = fx.player;
  waveIn(fx, fx.chestAt().clone(), 2.2, 0.04, 0.5);
  let paid = fx.pewter.owed;
  every(fx, 0.07, () => fx.pewter.postponing || fx.pewter.owed > 0, () => {
    const owed = fx.pewter.owed, k = Math.min(owed / 100, 1), out = around(0.95);
    if (!fx.pewter.postponing && owed < paid - 0.5) { paid = owed; flareUp(fx, p, PEWTER_RED, 0.5); }
    fx.smoke.puff({ at: lift(p.position, 0.3 + 1.3 * Math.random()).add(out), color: k > 0.02 ? PEWTER_RED : ASH, size: 0.15 + 0.1 * k, density: 0.4 + 0.35 * k, life: 0.6, drift: new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(2.4), count: 1 + Math.round(2 * k) });
  });
}
