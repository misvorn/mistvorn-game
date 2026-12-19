// G4: los efectos del acero y el hierro, portados del prototipo (mistvorn-vfx-lab). Una tabla skill_id → efecto por
// evento (contrato 19: cast:start / cast:hit / cast:end / impact); si falta la entrada, un destello genérico.
// Criterio (vfx-ondas-y-bruma): nada de chispas ni sprites. La hebra de bruma se enciende y una onda de aire viaja por
// ella y revienta en la punta; el aire dobla la imagen (post.air) y la bruma se corre de lugar.
//   const vfx = createVfx({ scene, air: post.air, camera, player, allomancy, steel, coins });  cada cuadro: vfx.update(dt)
//   vfx.emit('steel_light_push', 'cast:hit', { target })   (lo llama solo al ver un agarre nuevo o una moneda tirada)
// No toca la lógica: mira los agarres de steel-iron.js y los eventos de coins.js.
import * as THREE from 'three';
import { threaten, paint } from '../paint.js';
import { createMistThread, MIST, FLOW } from './mist.js';
import { createSmoke } from './smoke.js';
import { createAura } from './aura.js';
import { createCrash } from './crash.js';
import { createGroundBreak } from './ground-break.js';
import { METALS } from './metals.js';
import { skillStat } from '../progression/skill-stats.js';
import { createEffectPopups } from '../ui/effect-popups.js';
import { NPC_EVENTS } from '../character/npc.js';
/** Los chispazos de las acciones sin metal: golpe, golpe frenado y golpe recibido. */
const HIT_GLINT = [1, 0.9, 0.75], BLOCK_GLINT = [0.7, 0.72, 0.76], HURT_GLINT = [0.9, 0.25, 0.2];
/** Los metales cuyo chispazo es una burbuja que se abre (percepción) en vez de rayos (golpe). */
const BUBBLE = new Set(['tin']);
/** Sin chispazo en el pecho: los básicos (empujar, tirar, la moneda) salen muy seguido (LG5); las de LG4 lo ponen ellas donde va. */
const NO_GLINT = new Set(['steel_light_push', 'iron_pull', 'steel_combat_coin', 'iron_swing', 'iron_snatch', 'iron_well', 'steel_shotgun', 'steel_coin_rain', 'iron_coin_magnet']);   // (LG4: el Ancla lo pone donde se clava)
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
  steel_light_push: { 'cast:hit': push },   // LG4: como el Tirón, en azul
  iron_pull: { 'cast:hit': pull },   // LG4: como la hebra de la Garra, sin gancho
  // la moneda básica sale sin ondas de aire (G12: Gabi no quería el chasquido ni la estela); donde pega, bruma
  steel_combat_coin: { 'cast:start': () => {}, 'cast:hit': combatThread, impact: ping },   // LG4 (ticket 8)
  // G12: las de acero de L31 (steel-skills.js); sus eventos (steelSkills.events) y sus monedas (coins.events launch/hitBody)
  steel_shotgun: { 'cast:hit': shotgun, impact: blasted },   // LG4 (el impacto de cada moneda lo pone shotgunHit; impact es el de a quemarropa, LF5)
  steel_coin_shield: { 'cast:hit': shieldUp, 'cast:end': shieldDown },
  steel_magnetic_field: { 'cast:hit': field, impact: deflect },
  steel_coin_rain: { 'cast:hit': rainFx, 'cast:end': () => {}, impact: rainHit },   // LG11
  iron_coin_magnet: { 'cast:hit': magnetFx, 'cast:end': () => {} },   // LG11
  steel_shield_nova: { 'cast:hit': nova },
  // G14/LG5: peltre (pewter-skills.js); el contorno de Frenesí, avivar y quemar lo pone aura.js
  pewter_charge: { 'cast:start': charge, impact: chargeHit },
  // G15: las de estaño (tin-skills.js) que siguen, como en Godot (player.gd start_mark, start_extreme)
  tin_mark: { 'cast:hit': mark },
  tin_extreme: { 'cast:hit': extreme },
  tin_trail: { 'cast:hit': trailFx, impact: () => {} },   // LG6 (el impacto: la burbuja de estaño en cada uno, glint)
  // LG4: hierro
  iron_claw: { 'cast:hit': claw },
  iron_swing: { 'cast:hit': anchor, 'cast:end': swingOut },
  iron_well: { 'cast:hit': blackHole },
  iron_snatch: { 'cast:hit': snatch, impact: () => {} },   // (el impacto lo pone weaponHit, fuerte)
  // F34 (provisional, FG3): the ones of L77-L82, with the names and the colours of Gabi's G16-G19
  tin_read: { 'cast:hit': read, impact: haste },
  pewter_dash: { 'cast:hit': dash },   // (LG5: el Frenesí lo dibuja frenzyMist, con el evento 'frenzy')
  pewter_postpone: { 'cast:hit': postpone },
  pewter_riposte: { impact: (fx, c) => { blow(fx, c.npc, 1.2, PEWTER_RED, 1.6); fx.smoke.streaks({ at: lift(c.npc.position, 1.2), dir: look(fx), color: PEWTER_RED, count: 18, speed: 13, spread: 0.8 }); } },
  zinc_provoke: { 'cast:hit': provoke }, zinc_rally: { 'cast:hit': rally }, zinc_burst: { 'cast:hit': zincBurst }, zinc_contagion: { 'cast:hit': contagion },
  zinc_discord: { 'cast:start': (fx, c) => channel(fx, c.npc, ZINC_RED, () => fx.zinc.cast), impact: puppet },
  brass_calm: { 'cast:start': (fx, c) => channel(fx, c.npc, BRASS_MIST, () => fx.brass.cast), impact: asleep },
  brass_field: { 'cast:hit': calmField }, brass_relief: { 'cast:hit': relief },
  brass_dishearten: { 'cast:hit': dishearten }, brass_yield: { 'cast:hit': yieldDown },
  copper_cloud: { 'cast:hit': copperCloud }, copper_vanish: { 'cast:hit': vanish }, copper_decoy: { 'cast:hit': decoy, impact: decoyBlast },
  copper_step: { 'cast:hit': smokeStep },
  copper_mirror: { 'cast:hit': (fx) => { waveIn(fx, fx.chestAt().clone(), 2, 0.04, 0.4); shell(fx, fx.player, METALS.copper.color, 0.85, () => fx.copper.mirror, { count: 4, density: 0.22 }); },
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
  magnet: ['iron_coin_magnet', 'cast:hit'], magnetEnd: null, trail: ['tin_trail', 'cast:hit'], trailEnd: null, claw: ['iron_claw', 'cast:hit'], snatch: ['iron_snatch', 'cast:hit'], well: ['iron_well', 'cast:hit'], probed: ['bronze_probe', 'cast:hit'], bronze_probe: null,
  decoyCount: ['copper_decoy', 'cast:hit'], copper_decoy: null, decoyBlast: ['copper_decoy', 'impact'], mirrored: ['copper_mirror', 'impact'] };
/** Los modificadores en pantalla (Gabi, provisional): por `skill|evento`, a quién le cae y qué dice ("Nombre · cambio").
 *  Los números salen de las constantes de cada metal. Lo dibuja ui/effect-popups.js con el ícono de la habilidad. */
const pct = (k) => `${Math.round(k * 100)} %`;
const MOODS = { rioted: 'Enardecido', soothed: 'Aplacado', disheartened: 'Desanimado', panicked: 'En pánico' };
const APPLIED = {
  'tin_mark|cast:hit': (fx) => fx.tin?.marked && [[fx.tin.marked, `Marcado · +${pct((fx.tin.TIN?.MARK_BONUS ?? 1.25) - 1)} daño tuyo`]],
  'tin_extreme|cast:hit': (fx) => [[fx.player, `Sentidos extremos · todos a 45 m`]],
  'tin_trail|cast:hit': (fx) => [[fx.player, 'Rastro · 10 pasos atrás y adelante']],
  'tin_read|impact': (fx) => [[fx.player, `Esquiva justa · +${pct(fx.tin?.TIN?.HASTE ?? 0.25)} velocidad`]],
  'pewter_dash|cast:hit': (fx) => [[fx.player, 'Embestida']],
  'pewter_frenzy|cast:hit': (fx) => [[fx.player, 'Frenesí · +12 % por golpe']],
  'pewter_postpone|cast:hit': (fx) => [[fx.player, 'Postergar · el daño espera']],
  'pewter_riposte|impact': (fx, c) => c.npc && [[c.npc, 'Contragolpe · crítico']],
  'zinc_provoke|cast:hit': (fx, c) => c.count > 0 && [[fx.player, `Provocados · ${c.count}`]],
  'zinc_discord|impact': (fx, c) => c.npc && [[c.npc, 'Discordia · pelea de tu lado']],
  'zinc_contagion|cast:hit': (fx, c) => (c.npcs ?? []).map((n) => [n, `${MOODS[c.mood] ?? 'Contagiado'} · contagio`]),
  'zinc_rally|cast:hit': (fx, c) => [fx.player, ...(c.allies ?? [])].map((n) => [n, `Arenga · +${pct((fx.zinc?.ZINC?.RALLY_DAMAGE ?? 1.25) - 1)} daño`]),
  'brass_calm|impact': (fx, c) => c.npc && [[c.npc, 'Dormido']],
  'brass_dishearten|cast:hit': (fx, c) => c.target && [[c.target, 'Desanimado · pega menos']],
  'brass_yield|cast:hit': (fx, c) => c.target && [[c.target, 'Se rinde · suelta el arma']],
  'brass_relief|cast:hit': (fx, c) => [fx.player, ...(c.allies ?? [])].map((n) => [n, 'Alivio · sin efectos']),
  'brass_field|cast:hit': (fx) => [[fx.player, `Zona de calma · −${pct(fx.brass?.BRASS?.FIELD_SLOW ?? 0.5)} velocidad`]],
  'copper_vanish|cast:hit': (fx) => [[fx.player, 'Invisible']],
  'copper_mirror|cast:hit': (fx) => [[fx.player, 'Espejo · devuelve el poder']],
  'copper_mirror|impact': (fx, c) => c.npc && [[c.npc, 'Reflejado']],
  'copper_step|cast:hit': (fx) => [[fx.player, 'Paso de humo · cura y recarga']],
  'copper_cloud|cast:hit': (fx) => [[fx.player, 'Nube de cobre · oculta']],
  'bronze_probe|cast:hit': (fx, c) => c.npc && [[c.npc, `Sondeado · −${pct(fx.bronze?.BRONZE?.PROBE_CUT ?? 0.3)} resistencia`]],
  'bronze_heartbeat|cast:hit': (fx) => [[fx.player, 'Latido compartido']],
  'iron_snatch|cast:hit': (fx, c) => c.npc && [[c.npc, 'Desarmado']],
};
/** Qué efecto va con cada evento de pewterSkills.events. */
const PEWTER_EVENTS = {
  charge: ['pewter_charge', 'cast:start'],
  dash: ['pewter_dash', 'cast:hit'], frenzy: ['pewter_frenzy', 'cast:hit'], postpone: ['pewter_postpone', 'cast:hit'], riposte: ['pewter_riposte', 'impact'],
};
/** Qué efecto va con cada evento de steelSkills.events. */
const STEEL_EVENTS = {
  shotgun: ['steel_shotgun', 'cast:hit'], shieldUp: ['steel_coin_shield', 'cast:hit'], shieldDown: ['steel_coin_shield', 'cast:end'],
  shieldOver: ['steel_coin_shield', 'cast:end'], field: ['steel_magnetic_field', 'cast:hit'], deflect: ['steel_magnetic_field', 'impact'],
  nova: ['steel_shield_nova', 'cast:hit'], rain: ['steel_coin_rain', 'cast:hit'], rainEnd: ['steel_coin_rain', 'cast:end'],
  shotgun: ['steel_shotgun', 'cast:hit'], blast: ['steel_shotgun', 'impact'],
};

export function createVfx({ scene, air = null, camera, player, allomancy, steel, coins }) {
  if (steel) steel.ownPull = steel.ownPush = steel.ownSwing = true;   // LG4: las hebras del tirón (también el balanceo en el aire) y del empuje agarrados las dibujan pull() y push() (la de mirar sigue en steel-iron.js)
  const live = [];
  const time = { value: 0 };
  const popups = createEffectPopups({ camera });
  const threads = [];
  // LG5: el contorno del peltre: quemando un 30 % y avivando un 50 %; desvanecida, nada
  // (el Frenesí no lo prende: lleva la bruma en las manos, frenzyMist)
  const aura = createAura(player, () => (fx.copper?.vanished ? 0 : allomancy?.isFlaring('pewter') ? 0.54 : allomancy?.isBurning('pewter') ? 0.36 : 0), scene), crash = createCrash({ scene });   // LG5
  const fx = { scene, steel, coins, time, spawn, thread, hold, run, player, camera, aura, crash, skills: null, pewter: null, tin: null, iron: null, melee: null, targets: () => [], dazed: new Set(), rioting: new Set(), holdMood: new Map() };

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
    th.busy = true; th.mist.held(flow, flow ? thick : 1);
    live.push({ t: -delay, life: travel + 0.35, tick: (k, _, t) => {
      const go = Math.min(t / travel, 1), fade = 1 - Math.max(t - travel, 0) / 0.35;
      th.mist.show(from(), to(), color, color, 0.35 * fade * s, time.value, camera, ease(go) * 1.1 - 0.05);
    }, done: () => { th.mist.hide(); th.mist.held(0, 1); th.busy = false; } });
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
    for (const [who, text] of APPLIED[`${skillId}|${event}`]?.(fx, full) ?? []) fx.popup(who, skillId, text);   // (los modificadores en pantalla)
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
      if (fx.frenzyOn && !e.guarded) return frenzyHit(fx, at);
      if (e.guarded) crash.glint(spawn, at, BLOCK_GLINT, 0.6, 3);
      else crash.glint(spawn, at, HIT_GLINT, e.crit ? 1.4 : e.finisher ? 1.1 : 0.75, e.crit ? 8 : e.finisher ? 6 : 4);
    } else if (e.type === 'parry' || e.type === 'blocked') guardClash(fx, e.type, e.attacker);   // (FG2)
    else if (e.type === 'hurt' && e.broke) guardClash(fx, 'broke', e.attacker);
    else if (e.type === 'deflected') crash.glint(spawn, front(), BLOCK_GLINT, 0.7, 4);
    else if (e.type === 'hurt' && !bodyBlow(fx, e)) crash.glint(spawn, fx.chestAt().clone(), HURT_GLINT, 0.7, 4);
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

  const seen = { push: null, pull: null, rope: null };
  /** La moneda que tiraste vos (clic derecho), también la que llegó al instante a algo fijo. */
  const yours = (t) => !!t.ref && (!!t.ref.shot || !!coins?.events.some((e) => e.type === 'throw' && e.coin === t.ref));
  const thrown = new WeakSet();
  const chest = () => fx.chest.copy(player.position).setY(player.position.y + (steel?.STEEL.CHEST ?? 1.2));
  fx.chest = new THREE.Vector3();

  /** LG4: una hebra sostenida: se enciende en `travel` s, sigue a from()/to() mientras alive() y se apaga en 0,2 s. */
  function hold(from, to, color, strength, alive, travel = 0.12, flow = 0, thick = FLOW.THICK) {   // (flow, LG1: ±1 agarrada, con pulsos)
    let th = threads.find((t) => !t.busy);
    if (!th) threads.push(th = { mist: createMistThread(scene), busy: false });
    th.busy = true;
    let off = -1;
    live.push({ t: 0, life: Infinity, tick: (k, _, t) => {
      if (off < 0 && !alive()) off = t;
      const fade = off < 0 ? 1 : 1 - (t - off) / 0.2;
      if (fade <= 0) return false;
      th.mist.show(from(), to(), color, color, strength * fade, time.value, camera, Math.min(t / travel, 1) * 1.1 - 0.05);
    }, done: () => { th.mist.hide(); th.busy = false; } });
  }
  fx.smoke = createSmoke(scene);

  function update(dt) {
    popups.update(dt);
    if (allomancy && !fx.copper?.vanished) pewterHug(fx, allomancy);   // LG7: el peltre te abraza
    time.value += dt;
    fx.smoke.update(dt);
    if (fx.skills?.rainZone) rainZone(fx);   // LG11: la marca de la Lluvia
    // un agarre nuevo es el golpe del poder (steel-iron.js grab)
    if (steel) for (const [name, skill] of [['push', 'steel_light_push'], ['pull', 'iron_pull']]) {
      const t = steel.grips[name].target;
      if (t && t !== seen[name]) {   // LG4 (ticket 8): tu moneda empujada es la Moneda de combate (su hebra, de la mano que la tiró)
        const coin = yours(t);
        emit(coin && name === 'push' ? 'steel_combat_coin' : skill, 'cast:hit', { target: t, coin });
      }
      seen[name] = t;
    }
    // LG4: el tirón apretado en el aire balancea: también sale de las dos manos (cada ancla nueva, otra vez)
    const rope = steel?.swingTo ?? null;
    if (rope && rope !== seen.rope) emit('iron_pull', 'cast:hit', { target: rope, rope: true });
    seen.rope = rope;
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
          else { thrown.add(e.coin); combatTail(fx, e.coin); }   // LG4 (ticket 8): la cola chica mientras vuela
        } else if (e.type === 'hitBody' && thrown.has(e.coin)) {   // LG4 (ticket 8): le pegó a alguien
          thrown.delete(e.coin);
          combatHit(fx, e.coin, e.body, e.speed);
        } else if ((e.type === 'wall' || e.type === 'land') && thrown.has(e.coin)) {
          thrown.delete(e.coin);
          emit('steel_combat_coin', 'impact', hit);
        } else if (e.type === 'catch' && fx.iron?.magnetOn) magnetCatch(fx);   // LG11: el Imán guardó una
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
        if (e.type === 'launch' && !e.coin.owner && e.coin.range > 0 && e.coin.knock > 0) shotgunCoin(fx, e.coin);   // LG4: Metralla
        else if (e.type === 'launch' && !e.coin.owner && trails++ < 12) coinTrail(fx, e.coin);   // (el reventón tira 40: solo algunas)
        else if (e.type === 'hitBody' && fx.shotgunCoins?.has(e.coin)) shotgunHit(fx, e.coin, e.body);
      }
    }
    // G14: el peltre (sus eventos y, por su ranura, a quién pega); los golpes de cuerpo a cuerpo, su chispazo (LG5)
    fresh(fx.pewter?.events, (e) => {
      if (e.type === 'frenzy') frenzyMist(fx);
      else if (e.type === 'frenzyEnd') fx.frenzyOn = false;
      const to = PEWTER_EVENTS[e.type]; if (to) emit(to[0], to[1], e);
    });
    for (const k of ['iron', 'tin', 'zinc', 'brass', 'copper', 'bronze']) fresh(fx[k]?.events, (e) => {
      if (k === 'iron') {   // LG4: los avisos del hierro que cierran un efecto (no tienen uno propio)
        if (e.type === 'arrived') fx.pulling?.delete(e.npc);
        else if (e.type === 'wellEnd') fx.wellOn = false;
        else if (e.type === 'weaponHit' || e.type === 'weaponWall') fx.weaponEnd = e;   // (el arma ya no está: lo pone snatch, que sabe dónde estaba)
        else if (e.type === 'swingEnd') { fx.anchor = null; emit('iron_swing', 'cast:end', e); }
      }
      const to = e.type in OTHER_EVENTS ? OTHER_EVENTS[e.type] : VFX[e.type]?.['cast:hit'] && [e.type, 'cast:hit'];
      if (to) emit(to[0], to[1], e);
      else if (e.type === 'charge') charged(fx, e);
      else if (e.type === 'resisted') shrug(fx, e.npc);
      else if (k === 'bronze' && e.type === 'warning') bronzeWarn(fx, e);   // G24
    });
    reserveVials(fx);   // G24: Leer reservas
    if (!fx.zonesOn) { fx.zonesOn = true; NPC_EVENTS.on('attack:start', (e) => { attackZone(fx, e); spearSwing(fx, e); bladeSwing(fx, e); slamWatch(fx, e); }); NPC_EVENTS.on('hit', (e) => { if (e.attacker === 'player' && fx.opened?.has(e.npc) && gaping(e.npc, true)) openHit(fx, e); if (e.killed && e.npc.kind === 'koloss') after(fx, THUD_AT, () => thud(fx, e.npc)); }); NPC_EVENTS.on('attack:cancel', ({ npc }) => { fx.zoneOf?.get(npc)?.cancel(); fx.slams?.get(npc)?.(); }); NPC_EVENTS.on('attack:dodge', (e) => dodged(fx, e)); watchRolls(fx);
      // FG3: si el que está por pegar tapa la cámara, su silueta se marca
      for (const [type, on] of [['attack:start', 1], ['attack:hit', 0], ['attack:cancel', 0], ['attack:end', 0]]) NPC_EVENTS.on(type, ({ npc }) => threaten(on, npc.man?.object, npc.spear?.group)); }   // FG2
    discordGhost(fx);   // G25: el fantasma de la Discordia mientras apuntás
    for (const npc of fx.targets()) if (npc.stunned && !npc.down && !fx.dazed.has(npc)) dazed(fx, npc);   // LG4: aturdido, de cualquiera
    for (const npc of fx.targets()) if (npc.rioted && !npc.down && !fx.rioting.has(npc) && !(fx.holdMood.get(npc) > time.value)) riotGlow(fx, npc);   // LG7: enardecido
    landing(fx);   // FG8: el aterrizaje fuerte
    wallSlide(fx, dt);   // FG10: resbalando por la pared
    for (const npc of fx.targets()) if (npc.kind === 'koloss') { frenzied(fx, npc); steps(fx, npc); }   // LG2: la furia del koloss llega al máximo
    for (const npc of fx.targets()) if (gaping(npc) && !(fx.opened ??= new Map()).has(npc)) opening(fx, npc);   // LG2: quedó abierto
    fresh(fx.melee?.events, (e) => {
      if (e.type === 'hurt' || e.type === 'blocked') metalBlow(fx, e);   // FG2
      if (e.type === 'hurt' && e.attacker?.position) hurtEdge(fx, e.attacker.position, e.damage);   // (Gabi: de qué lado te pegaron)
      if (e.type === 'hurt' && e.attacker?.man?.weapon) blood(fx, e);   // G26: el arma del koloss te corta
      if (fx.frenzyOn && e.type === 'hit') return action(e);   // (LG5: en Frenesí, la silueta de cada golpe)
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
  fx.popup = (who, skill, text) => popups.show({ who, skill, text, above: who === player ? 0.25 : 0.9 });   // (los tuyos, pegados a vos)
  return {
    smoke: fx.smoke,   // (para verla suelta en el laboratorio)
    /** LG2: ¿(x, z) es empedrado? (terrain.paved); y qué más se marca con el golpe al piso: (dónde, radio) => … (la casa rompible). */
    set paved(f) { fx.paved = f; },
    set onSlam(f) { fx.onSlam = f; },
    /** FG10: la calidad (en baja, sin el polvo de la pared). */
    set quality(q) { fx.quality = q; },
    emit, update, VFX, aura, crash, get live() { return live.length; },
    /** LG4: si a un arma arrebatada que se lanza en `left` s le toca vibrar (uno de los dos avisos). */
    snatchWarn: (left) => SNATCH_WARN.some((w) => left <= w && left > w - WARN_LEN),
    /** LF3: `npc` dio la alarma. */
    alert: (npc) => alertSign(fx, npc),
    /** G12: las habilidades de acero (se crean después que los efectos, en main.js). */
    set steelSkills(v) { fx.skills = v; if (v) v.ownRain = true; },   // (LG11: la marca de la Lluvia, acá)
    /** G14/G15: peltre, estaño y el cuerpo a cuerpo; de la ranura, solo a quién pega cada poder (impact). */
    /** G24: el pulso del bronce con la silueta de `person` (senses.onPulse). */
    sensePulse(person, tint) { if (Math.random() < 0.4) return; silhouettePulse(fx, person, tint, 0.45); },   // (Gabi: algunos menos)
    others({ iron = null, pewter = null, tin = null, zinc = null, brass = null, copper = null, bronze = null, melee = null, slots = null, targets = null }) {
      Object.assign(fx, { iron, pewter, tin, zinc, brass, copper, bronze, melee });
      if (tin) tin.ownTrail = true;   // (LG6: el Rastro, acá)
      if (bronze) { bronze.ownArrow = true; bronze.ownReserves = true; bronze.ownTags = true; }   // (G24: Sentir el golpe y Leer reservas, acá)
      if (targets) fx.targets = targets;   // (LG4: a quién mirar si queda aturdido)
      fx.hits = {};
      slots?.on('cast:hit', ({ skill_id }) => { fx.hits[skill_id] = fx.time.value; });
      slots?.on('cast:start', ({ skill_id }) => { if (skill_id !== 'steel_combat_coin') gather(fx, skill_id); });   // (the plain coin, thrown all the time, leaves clean)
      slots?.on('impact', ({ skill_id, target }) => { if (VFX[skill_id]?.impact && (/^(pewter|tin)_/.test(skill_id) || skill_id === 'steel_coin_rain') && skill_id !== 'pewter_riposte') emit(skill_id, 'impact', { target }); });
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

// --- G12: Metralla, Escudo, Campo magnético y el reventón del escudo -----------------------------------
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

/** LF5: a quemarropa: el aire revienta en el pecho del que sale volando. */
function blasted(fx, { target }) { blow(fx, target, 1.2, STEEL_GREY, 1.7); }
/** Cada moneda que sale disparada (Metralla, reventón): aire doblado detrás mientras vuela. */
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

/** Escudo: las monedas se levantan en un remolino de bruma, y mientras giran el aire se dobla apenas a su alrededor. */
function shieldUp(fx, { s, steel }) {
  const r = steel.SHIELD_RADIUS;
  fx.smoke.ring({ at: lift(fx.player.position, 0.1), radius: r * 1.6, color: MIST.steel, size: 0.4, density: 0.5, life: 0.7, count: 16 });
  let turn = 0;
  every(fx, 0.05, () => fx.skills.shield > 0, () => {   // (the mist the coins drag along)
    turn += 0.9;
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
    fx.smoke.puff({ at: fx.chestAt().clone().addScaledVector(out, r).add(new THREE.Vector3(0, within() * 0.4, 0)), color: MIST.steel, size: 0.14, density: 0.4, life: 0.5, drift: new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(2.5), spread: 0.05, count: 1 });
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
  mist(fx, feet, R * 2, 0.35 * s, 1.4, [0, 0.6, 0], 0.1, 0.18, MIST.steel);
  // mientras dura: el borde del campo dobla el aire y la bruma del piso gira despacio adentro (que se lea en combate)
  let fade = 0;
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.01)), true, steel.FIELD_DURATION + 0.6, (k, m, t) => {
    fade = fx.skills.fieldOn ? Math.min(fade + 0.04, 1) : Math.max(fade - 0.06, 0);
    m.position.copy(fx.chestAt());
    m.scale.setScalar(R * (1 + 0.02 * Math.sin(t * 2.4)));
    // (Gabi, G24: al moverte el aire de la esfera se dobla un poco más: se nota que la llevás encima)
    const speed = Math.min((fx.player.ctl?.velocity.length() ?? 0) / 8, 1);
    m.material.uniforms.uAmp.value = 0.01 * s * fade * (1 + 1.2 * speed);
  }, 0.3);
  // (Gabi, G24: y la esfera en sí, de bruma azul que no se ve nítida, solo en el borde)
  let mistFade = 0;
  fx.spawn(new THREE.Mesh(SPHERE, fieldMist()), false, steel.FIELD_DURATION + 0.6, (k, m, t) => {
    mistFade = fx.skills.fieldOn ? Math.min(mistFade + 0.03, 1) : Math.max(mistFade - 0.05, 0);
    m.position.copy(fx.chestAt());
    m.scale.setScalar(R * (1 + 0.015 * Math.sin(t * 1.7)));
    m.material.uniforms.uLevel.value = mistFade * Math.min(s, 1.3);
    m.material.uniforms.uTime.value = t;
  }, 0.3);
  edge(fx, fx.player, R, MIST.steel, () => fx.skills.fieldOn);
  // LG4 (ticket 10): al apagarse, el aire se suelta en un soplo chico (como el escudo al guardarse)
  after(fx, 0.5, () => fx.run(() => { if (fx.skills.fieldOn) return true; wave(fx, fx.chestAt().clone(), R * 0.8, 0.015 * s, 0.3); return false; }));
  after(fx, 0.4, () => every(fx, 0.06, () => fx.skills.fieldOn, () => {   // the mist turns along the edge: where it ends is where it protects
    const a = Math.random() * Math.PI * 2, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    fx.smoke.puff({ at: lift(fx.player.position, 0.35 + 1.5 * Math.random() ** 2).addScaledVector(out, R * 0.95), color: MIST.steel, size: 0.42, density: 0.45, life: 1.1, drift: new THREE.Vector3(-out.z, 0.1, out.x).multiplyScalar(2.6), spread: 0.1, count: 1 });
  }));
}
/** La esfera de bruma del Campo (Gabi, G24): solo el borde, con ruido que se mueve (no nítido), azul suave; el centro
 *  es transparente y se apaga cerca de la cámara, así no tapa la vista. `uLevel` 0-1. */
const fieldMist = () => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(...MIST.steel) }, uLevel: { value: 0 }, uTime: { value: 0 } },
  vertexShader: /* glsl */`
    varying vec3 vN, vV, vW;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0); vW = position;
      vec4 mv = viewMatrix * wp; vN = normalize(normalMatrix * normal); vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uLevel, uTime; varying vec3 vN, vV, vW;
    float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.0), f.x), f.y), f.z); }
    void main() {
      float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      vec3 q = vW * 2.2 + vec3(uTime * 0.25, uTime * 0.4, -uTime * 0.2);
      float mist = 0.55 * n3(q) + 0.3 * n3(q * 2.1 + 7.0) + 0.15 * n3(q * 4.3);
      float near = smoothstep(2.0, 5.0, length(vV));   // (cerca de la cámara no tapa)
      float a = uLevel * pow(edge, 2.2) * smoothstep(0.3, 0.85, mist) * near * 0.18;
      gl_FragColor = vec4(uColor, a);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});
/** El campo devuelve una moneda (LG4, ticket 10): el golpe de aire donde la da vuelta, un chispazo azul y una hebra corta
 *  del pecho a la moneda (el acero la empujó); de vuelta lleva la cola azul de la Moneda de combate. */
function deflect(fx, { s, coin }) {
  const at = coin.pos.clone(), until = fx.time.value + 0.15;
  wave(fx, at, 0.45, 0.025 * s, 0.25);
  fx.crash.glint(fx.spawn, at, STEEL_FLASH, 0.5, 3);
  fx.hold(() => fx.chestAt(), () => coin.pos, MIST.steel, 0.45, () => fx.time.value < until, 0.05);
  comet(fx, coin, { top: Math.max(coin.vel.length(), 1), flying: () => coin.state === 'flying', every: 0.03, size: [0.1, 0.08], density: 0.3, life: 0.25 });
}

/** Lluvia de monedas (LG11): al soltar, un cúmulo de bruma azul de las manos y una estela de cada mano que sube con las
 *  monedas; algunas llevan su cola al subir y otra vez al caer (las tira y las deja caer); arriba, mientras esperan, una
 *  nube que gira; y desde que empiezan a caer hasta que la zona deja de pegar, un granizo de moneditas como las del
 *  Escudo, con su brillo azul (Fabri: que no pare hasta que termina el daño). La marca del piso: rainZone. */
function rainFx(fx, { s }) {
  const r = fx.skills?.rain;
  if (!r) return;
  const R = fx.skills.STEEL.RAIN, apex = r.apex.clone(), up = apex.clone().sub(fx.chestAt());
  for (const left of [true, false]) {
    const hand = handAt(fx, left);
    puff(fx, hand, 0.4, MIST.steel, 0.4, 0.5, up.clone().setLength(4));
    fx.thread(() => hand, () => apex, MIST.steel, R.RISE, 1.3 * s);   // la estela que las tira: sube con ellas
  }
  r.coins.forEach((c, i) => {
    if (i % 4) return;
    comet(fx, c, { top: R.UP_SPEED, flying: () => fx.skills.rain === r && !c.pinned && !c.dropped && c.state === 'flying', every: 0.05, size: [0.12, 0.1], density: 0.3, life: 0.35 });
    fx.run(() => {   // y al caer, otra vez
      if (fx.skills.rain !== r) return false;
      if (!c.dropped) return true;
      comet(fx, c, { top: R.FALL_SPEED, flying: () => c.state === 'flying' && c.straight, every: 0.03, size: [0.1, 0.08], density: 0.3, life: 0.3 });
      return false;
    });
  });
  wave(fx, apex, 2.2, 0.02 * s, 0.3, R.RISE * 0.8);
  after(fx, R.RISE * 0.7, () => every(fx, 0.07, () => fx.skills.rain === r && r.coins.some((c) => c.pinned), () => {   // arriba, esperando
    const a = Math.random() * Math.PI * 2, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    puff(fx, apex.clone().addScaledVector(out, 0.6 + Math.random()).setY(apex.y + within() * 0.5), 0.6, MIST.steel, 0.28, 0.8, new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(2));
  }));
  hail(fx, r, R.RADIUS * skillStat('steel_coin_rain', 'power', r.lvl));
}
/** El granizo: moneditas como las del Escudo (metal con el borde azul y su estela de bruma azul) que caen por la zona,
 *  desde que caen las de verdad hasta que la zona deja de pegar, sobre lo que haya abajo (la marca); una de cada cuatro
 *  levanta la bruma de siempre al llegar (ping). Caen más despacio que las de verdad, para que se vean. Solo se ve: la
 *  lógica (STEEL.RAIN) no cambia. */
const HAIL = 160, HAIL_FALL = 22;
function makeHail(fx) {
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bec7, metalness: 0.9, roughness: 0.35, emissive: 0x3a3836, emissiveIntensity: 0.5 });
  metal.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.3, 0.55, 1.0) * 0.6 * pow(max(1.0 - abs(dot(normal, normalize(vViewPosition))), 0.0), 3.0);`);
  };
  const coin = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.011, 12), metal, HAIL);
  const tail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 10).scale(0.32, 3.4, 0.32).translate(0, 0.3, 0), new THREE.ShaderMaterial({
    vertexShader: /* glsl */`varying float vY; varying vec3 vN, vV;
      void main() {
        vY = position.y;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`varying float vY; varying vec3 vN, vV;
      void main() {
        float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        gl_FragColor = vec4(0.45, 0.66, 1.0, 0.5 * face * (1.0 - smoothstep(0.0, 0.64, vY)));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), HAIL);
  for (const m of [coin, tail]) { m.count = 0; m.frustumCulled = false; fx.scene.add(m); }
  return { coin, tail, drops: [], dummy: new THREE.Object3D() };
}
function hail(fx, r, radius) {
  const H = fx.hail ??= makeHail(fx), rate = Math.min(10.5 + r.coins.length * 0.15, 22.5);   // por segundo: unas 5 a 8 cayendo a la vez (Gabi: la mitad, después el 30 %)
  let due = 0, last = 0;
  H.owner = r;
  fx.run((k, _, t) => {
    const dt = t - last; last = t;
    if (H.owner !== r) return false;   // (otra Lluvia lo tomó)
    const on = fx.skills.rain === r && fx.time.value >= r.start - 0.5;
    if (on) for (due += dt * rate; due >= 1 && H.drops.length < HAIL; due--) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * radius, x = r.center.x + Math.cos(a) * d, z = r.center.z + Math.sin(a) * d;
      const floor = rainFloor(fx, x, z, r.center.y);
      H.drops.push({ p: new THREE.Vector3(x, floor + 5 + Math.random() * 4, z), floor, a: Math.random() * 6, b: Math.random() * 6, w: 8 + Math.random() * 10 });
    }
    for (let i = H.drops.length - 1; i >= 0; i--) {
      const d = H.drops[i];
      d.p.y -= HAIL_FALL * dt; d.a += d.w * dt; d.b += d.w * 0.7 * dt;
      if (d.p.y > d.floor + 0.03) continue;
      if (Math.random() < 0.25) ping(fx, { s: 1, at: new THREE.Vector3(d.p.x, d.floor, d.p.z), normal: UP });
      H.drops.splice(i, 1);
    }
    const m = H.dummy;
    H.drops.forEach((d, i) => {
      m.position.copy(d.p); m.rotation.set(d.a, d.b, 0); m.updateMatrix(); H.coin.setMatrixAt(i, m.matrix);
      m.rotation.set(0, 0, 0); m.updateMatrix(); H.tail.setMatrixAt(i, m.matrix);
    });
    for (const mesh of [H.coin, H.tail]) { mesh.count = H.drops.length; mesh.instanceMatrix.needsUpdate = true; }
    return on || fx.skills.rain === r || H.drops.length > 0;
  });
}
/** Cada golpe de la zona: el chispazo de siempre de un poder de acero en quien pega. */
function rainHit(fx, { target }) {
  if (target?.position) fx.crash.glint(fx.spawn, lift(target.position, 1.2), METALS.steel.color, 1.2);
}
/** La marca de la Lluvia (LG11, Gabi). Apuntando: el cono por donde van a caer (una superficie tenue con líneas finas por
 *  las que bajan pulsos y un aro arriba, donde se juntan) y el círculo pintado sobre todo lo que haya abajo (piso, cajas,
 *  techos: se sigue con rayos desde arriba, de a poco y guardados por celda); con anillos que se cierran hacia el centro.
 *  Lloviendo, el círculo queda (más tenue) mientras la zona pega. steel-skills.js dice dónde (rainZone). */
const DRAPE = 48, DOWN = new THREE.Vector3(0, -1, 0);
function makeRainMarks(fx) {
  const color = new THREE.Color().setRGB(...MIST.steel, THREE.SRGBColorSpace);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uTime: fx.time, uTop: { value: 1.2 }, uBottom: { value: 5 }, uHeight: { value: 10 } },
    vertexShader: /* glsl */`uniform float uTop, uBottom, uHeight; varying float vT, vA; varying vec3 vN, vV;
      void main() {
        vT = position.y + 0.5; vA = atan(position.z, position.x);
        float rad = mix(uBottom, uTop, vT);
        vec4 mv = modelViewMatrix * vec4(position.x * rad, position.y * uHeight, position.z * rad, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uTime; varying float vT, vA; varying vec3 vN, vV;
      void main() {
        float rim = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 2.0);   // los costados del cono, más que el frente
        float lines = pow(0.5 + 0.5 * cos(vA * 16.0), 40.0);   // 16 líneas finas de arriba abajo
        float fall = pow(0.5 + 0.5 * sin(vT * 16.0 + uTime * 7.0), 3.0);   // pulsos que bajan por ellas
        float top = smoothstep(0.92, 0.985, vT) * (1.0 - smoothstep(0.985, 1.0, vT));   // el aro de arriba
        float fade = smoothstep(0.0, 0.1, vT) * (1.0 - 0.55 * smoothstep(0.5, 0.95, vT));
        float a = (0.04 + 0.2 * rim + lines * (0.12 + 0.4 * fall)) * fade + top * 0.45;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), lines * fall * 0.4 + top * 0.3), a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const index = [];
  for (let j = 0; j < DRAPE - 1; j++) for (let i = 0; i < DRAPE - 1; i++) {
    const q = j * DRAPE + i;
    index.push(q, q + DRAPE, q + 1, q + 1, q + DRAPE, q + DRAPE + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DRAPE * DRAPE * 3), 3));
  geo.setIndex(index);
  const drape = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uTime: fx.time, uCenter: { value: new THREE.Vector3() }, uRadius: { value: 5 }, uFill: { value: 0.16 } },
    vertexShader: /* glsl */`varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`uniform vec3 uColor, uCenter; uniform float uTime, uRadius, uFill; varying vec3 vW;
      void main() {
        float r = length(vW.xz - uCenter.xz) / uRadius;
        if (r > 1.0) discard;
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        float steep = mix(0.45, 1.0, smoothstep(0.35, 0.8, abs(n.y)));   // en las paredes, más tenue
        float edge = smoothstep(0.9, 0.975, r) * (1.0 - smoothstep(0.985, 1.0, r));
        float rings = 0.5 + 0.5 * sin(r * 18.0 + uTime * 4.0);   // anillos que se cierran hacia el centro
        float a = (edge * 0.12 + uFill * (0.6 + 0.4 * rings) * smoothstep(0.0, 0.3, r + 0.15)) * steep;   // (Gabi: borde y área, la mitad)
        gl_FragColor = vec4(mix(uColor, vec3(1.0), edge * 0.35), a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  for (const m of [cone, drape]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 10; fx.scene.add(m); }
  return { cone, drape, cache: new Map(), h: 0, from: new THREE.Vector3() };
}
function rainZone(fx) {
  const z = fx.skills.rainZone(), Z = fx.rainMarks ??= makeRainMarks(fx);
  if (!z) { Z.cone.visible = Z.drape.visible = false; Z.cache.clear(); return; }
  const { center: c, radius: r, height: H } = z, h = Math.max(0.3, (2 * r + 0.6) / (DRAPE - 3));
  if (h !== Z.h) { Z.h = h; Z.cache.clear(); }
  if (Z.cache.size > 30000) Z.cache.clear();
  const ox = Math.floor((c.x - r) / h) - 1, oz = Math.floor((c.z - r) / h) - 1, pos = Z.drape.geometry.attributes.position.array, top = c.y + H - 0.5;
  let budget = 300;   // rayos por cuadro: lo que falta se completa en los siguientes
  for (let j = 0; j < DRAPE; j++) for (let i = 0; i < DRAPE; i++) {
    const ix = ox + i, iz = oz + j, x = ix * h, zz = iz * h, key = ix * 100000 + iz, k = (j * DRAPE + i) * 3;
    let y = Z.cache.get(key);
    if (y === undefined) {
      if ((x - c.x) ** 2 + (zz - c.z) ** 2 > (r + 2 * h) ** 2) y = c.y;   // (afuera del círculo: no se ve)
      else if (budget-- > 0) { const hit = fx.coins.castWorld(Z.from.set(x, top, zz), DOWN, H + 8); y = hit ? hit.point.y : c.y; Z.cache.set(key, y); }
      else y = c.y;
    }
    pos[k] = x; pos[k + 1] = y + 0.03; pos[k + 2] = zz;
  }
  Z.drape.geometry.attributes.position.needsUpdate = true;
  const u = Z.drape.material.uniforms;
  u.uCenter.value.copy(c); u.uRadius.value = r; u.uFill.value = z.aiming ? 0.024 : 0.0135;
  Z.drape.visible = true;
  Z.cone.visible = z.aiming;
  if (z.aiming) {
    Z.cone.position.set(c.x, c.y + H / 2, c.z);
    const cu = Z.cone.material.uniforms;
    cu.uBottom.value = r; cu.uHeight.value = H;
  }
}
/** Dónde cae una moneda del granizo: lo que marcó rainZone en esa celda (si no, el centro de la zona). */
function rainFloor(fx, x, z, fallback) {
  const Z = fx.rainMarks;
  if (!Z?.h) return fallback;
  return Z.cache.get(Math.round(x / Z.h) * 100000 + Math.round(z / Z.h)) ?? fallback;
}
const MAGNET_BLUE = MIST.iron;   // (Gabi, 2026-12-12: lo de tirar, hierro, plateado; lo de empujar, acero, azul)
/** Imán de monedas (LG11), como el Tirón pero de a muchas y en azul (Gabi): al apretar, el aire se cierra hacia vos y unos
 *  jirones azulados vienen del borde; mientras lo mantenés, una hebra azulada tenue de la mano más cerca a cada moneda que viene
 *  (las 8 más cercanas, para no llenar la pantalla); al guardarse una, un chispazo chiquito en la mano. */
function magnetFx(fx, { s }) {
  const iron = fx.iron, coins = fx.coins;
  if (!iron || !coins) return;
  const reach = Math.min(iron.IRON?.MAGNET?.RADIUS ?? 15, 8);
  waveIn(fx, fx.chestAt().clone(), reach, 0.025 * s, 0.45);
  for (let i = 0; i < 12; i++) {
    const a = (i + Math.random() * 0.4) / 12 * Math.PI * 2, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    puff(fx, lift(fx.player.position, 0.3 + Math.random() * 1.2).addScaledVector(out, reach), 0.45, MAGNET_BLUE, 0.3, 0.55, out.clone().multiplyScalar(-reach / 0.55));
  }
  const tied = new Set(), me = fx.player.position;
  fx.run(() => {
    if (!iron.magnetOn) return false;
    if (tied.size >= 8) return true;
    const near = coins.coins.filter((c) => c.magnet && !tied.has(c)).sort((a, b) => a.pos.distanceToSquared(me) - b.pos.distanceToSquared(me));
    for (const c of near.slice(0, 8 - tied.size)) {
      tied.add(c);
      const left = handAt(fx, true).distanceTo(c.pos) < handAt(fx).distanceTo(c.pos), alive = () => iron.magnetOn && c.magnet && coins.coins.includes(c);
      fx.hold(() => handAt(fx, left), () => c.pos, MAGNET_BLUE, 0.3, alive, 0.1);
      fx.run(() => { if (alive()) return true; tied.delete(c); return false; });
    }
    return true;
  });
}
function magnetCatch(fx) {
  if (fx.time.value - (fx.magnetCaught ?? -1) < 0.08) return;
  fx.magnetCaught = fx.time.value;
  fx.crash.glint(fx.spawn, handAt(fx), MAGNET_BLUE, 0.3, 2);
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
const PEWTER_RED = [0.95, 0.55, 0.25], ASH = [0.42, 0.38, 0.35], TIN_GOLD = [0.9, 0.84, 0.66];   // (Gabi, 2026-12-12: las brumas del peltre, del naranja de su contorno; antes 0.6, 0.17, 0.08)
const MARK_GOLD = [0.98, 0.78, 0.36], TIN_SILVER = [0.86, 0.91, 0.97];
const lift = (v, y) => v.clone().setY(v.y + y);
/** Dónde está la mano (la derecha si no se dice): la de Vin o la del monigote; si no, el pecho. */
function handAt(fx, left = false) {
  const p = fx.player;
  if (p.skin?.on && p.skin.ready) { const b = p.skin.bone(left ? 'LeftHand' : 'RightHand'); if (b) return b.clone(); }
  if (p.man?.joints) return (left ? p.man.joints.handL : p.man.joints.handR).clone();
  return fx.chestAt();
}

// --- LG4: hierro ---
const IRON_GLINT = METALS.iron.color;
/** LG4: el gancho, abstracto (Gabi): jirones de bruma que apenas dibujan un arco con su caña, distinto cada vez
 *  (radio, abertura, cuántos, tamaños y temblor al azar). En el plano XY, la punta hacia -Y. */
function hookShape() {
  const r = 0.12 + Math.random() * 0.1, span = Math.PI * (0.9 + Math.random() * 0.7), from = Math.PI * (0.8 + Math.random() * 0.4);
  const n = 6 + Math.floor(Math.random() * 5), pts = [];
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), ang = from + span * k;
    pts.push({ at: new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, 0), size: 0.07 + Math.random() * 0.09 });
  }
  const shaft = 2 + Math.floor(Math.random() * 3), top = pts[0].at;
  for (let i = 1; i <= shaft; i++) pts.push({ at: top.clone().add(new THREE.Vector3(0, i * (0.08 + Math.random() * 0.05), 0)), size: 0.06 + Math.random() * 0.07 });
  for (const p of pts) { p.at.x += (Math.random() - 0.5) * 0.05; p.at.y += (Math.random() - 0.5) * 0.05; p.at.z += (Math.random() - 0.5) * 0.06;
    p.phase = Math.random() * 6.3; p.speed = 3 + Math.random() * 5; }
  return pts;
}
/** La hebra con su gancho de bruma: sale de la mano, viaja `travel` s hasta to() y queda clavada mientras alive(). */
function hookLine(fx, to, alive, travel, color = MIST.iron, strength = 1) {
  fx.hold(() => handAt(fx), to, color, 0.55 * strength, alive, travel);
  const pts = hookShape(), mat = mistPuff(fx.time, color, [Math.random() - 0.5, 0.6, Math.random() - 0.5]);
  const hook = new THREE.Group();
  hook.material = mat;   // (spawn la desecha al final)
  for (const p of pts) { const m = new THREE.Mesh(SPHERE, mat); m.scale.setScalar(p.size); hook.add(m); }
  const back = new THREE.Vector3(), tilt = (Math.random() - 0.5) * 0.8;
  let off = -1;
  fx.spawn(hook, false, Infinity, (k, m, t) => {
    if (off < 0 && !alive()) off = t;
    const out = off < 0 ? 0 : (t - off) / 0.2;
    if (out >= 1) return false;
    const reach = Math.min(t / travel, 1);   // viaja con la hebra y se clava
    const from = handAt(fx), end = to();
    m.position.lerpVectors(from, end, ease(reach));
    m.lookAt(back.copy(from).setY(m.position.y));
    m.rotateY(Math.PI / 2);
    m.rotateZ(tilt);
    m.scale.setScalar(2 * (reach < 1 ? 0.7 + 0.3 * reach : 1));
    m.children.forEach((c, i) => {   // cada jirón tiembla y respira a su ritmo
      const p = pts[i], w = Math.sin(t * p.speed + p.phase);
      c.position.copy(p.at).addScaledVector(UP, w * 0.02);
      c.position.x += Math.cos(t * p.speed * 0.7 + p.phase) * 0.02;
      c.scale.setScalar(p.size * (1 + 0.25 * w));
    });
    mat.uniforms.uDensity.value = 0.55 * strength * reach * (1 - out);
  });
}
/** Ancla de vuelo: la hebra con gancho de la Garra, más rápida (0,06 s), y al clavarse en el ancla un golpe blanco
 *  azulado y gris, los colores del acero. Se suelta con swingEnd. */
const STEEL_GLINT = METALS.steel.color, STEEL_FLASH = [0.82, 0.88, 1];
function anchor(fx, { item }) {
  if (!item?.position) return;
  const key = {};
  fx.anchor = key;
  const born = fx.time.value, at = () => item.position, alive = () => fx.anchor === key && fx.time.value - born < 9;
  hookLine(fx, at, alive, 0.06);
  fx.run((k, _, t) => {
    if (t < 0.06) return true;
    const p = at().clone();
    fx.crash.flash(fx.spawn, p, 1.2);
    fx.crash.glint(fx.spawn, p, STEEL_GLINT, 1.8, 7);
    fx.crash.glint(fx.spawn, p, STEEL_FLASH, 1, 4);
    puff(fx, p, 0.8, STEEL_GREY, 0.4, 0.4);
    return false;
  });
}
/** La salida del Ancla: si salís volando, una estela de bruma que aletea detrás tuyo mientras vas rápido (hasta 1,2 s). */
function swingOut(fx) {
  const p = fx.player, ctl = p.ctl;
  if (!ctl || ctl.onFloor || ctl.velocity.length() < 6) return;
  const side = new THREE.Vector3();
  let wait = 0, last = 0, n = 0;
  wave(fx, lift(p.position, 1), 1.2, 0.025, 0.3);
  fx.run((k, _, t) => {
    const v = ctl.velocity, speed = v.length();
    if (t > 1.2 || ctl.onFloor || speed < 5) return false;
    wait -= t - last; last = t;
    if (wait > 0) return;
    wait = 0.035;
    side.set(-v.z, 0, v.x).normalize().multiplyScalar(Math.sin(n++ * 1.9) * 0.35);   // (aletea: de un lado al otro)
    const fade = 1 - t / 1.2, drift = v.clone().multiplyScalar(-0.12).add(side);
    puff(fx, lift(p.position, 1).add(side), 0.55 + 0.25 * fade, STEEL_GREY, 0.32 * fade, 0.5, drift);
  });
}
/** Arrebatar: el gancho rápido le arranca el arma con un golpe fuerte; el arma queda colgada del lazo de acero (la
 *  hebra hasta tu mano y bruma alrededor, como movida con la mente); vibra dos veces antes de lanzarse sola (los avisos,
 *  también en la mira); al volver pega fuerte (weaponHit) o, si choca una pared, revienta ahí. */
const SNATCH_WARN = [0.7, 0.3], WARN_LEN = 0.16;
function snatch(fx, { npc }) {
  const iron = fx.iron;
  if (!iron || !npc?.position) return;
  const w = iron.held.find((h) => h.owner === npc && !h.flying);
  if (!w) return;
  const pos = w.pos, mesh = w.mesh, held = () => iron.held.some((h) => h.pos === pos && !h.flying);
  hookLine(fx, () => pos, held, 0.06, MIST.iron, 0.6);   // (Gabi: un 40 % más tenue que el de la Garra)
  // el arranque: golpe fuerte en su mano
  const at = pos.clone();
  fx.run((k, _, t) => {
    if (t < 0.06) return true;
    fx.crash.flash(fx.spawn, at, 1.3);
    fx.crash.glint(fx.spawn, at, IRON_GLINT, 2, 9);
    fx.crash.glint(fx.spawn, at, STEEL_FLASH, 1.1, 4);
    wave(fx, at, 1.5, 0.04, 0.3);
    npc.hitstop?.(0.1);
    return false;
  });
  // sostenida: bruma alrededor, vibra en los avisos; al soltarse, se sigue para ver dónde pega
  let wait = 0, last = 0;
  const warned = new Set();
  fx.run((k, _, t) => {
    const now = iron.held.find((h) => h.pos === pos);
    if (!now) {   // ya no está: pegó, chocó una pared o se le acabó el tiempo
      const end = fx.weaponEnd;
      fx.weaponEnd = null;
      if (end?.type === 'weaponHit') weaponHit(fx, end.npc, pos.clone());
      else if (end?.type === 'weaponWall') wallHit(fx, pos.clone(), lastVel);
      return false;
    }
    lastVel.copy(now.velocity);
    if (now.flying) return;
    wait -= t - last; last = t;
    if (wait <= 0) { wait = 0.12; puff(fx, pos.clone(), 0.75, MIST.iron, 0.09, 0.8, new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4)); }
    const warn = SNATCH_WARN.findIndex((s) => now.left <= s && now.left > s - WARN_LEN);
    if (warn >= 0 && mesh) {   // vibra (después de que la lógica la ubicó en este cuadro)
      mesh.position.x += (Math.random() - 0.5) * 0.09; mesh.position.y += (Math.random() - 0.5) * 0.09; mesh.position.z += (Math.random() - 0.5) * 0.09;
      if (!warned.has(warn)) { warned.add(warn); fx.crash.glint(fx.spawn, pos.clone(), STEEL_FLASH, 0.6, 3); }
    }
  });
  const lastVel = new THREE.Vector3();
}
/** El arma arrebatada le pega a alguien: fuerte (destello, chispazo grande, onda, freno). */
function weaponHit(fx, npc, at) {
  if (!npc?.position) return;
  fx.crash.flash(fx.spawn, at, 1.4);
  fx.crash.glint(fx.spawn, at, IRON_GLINT, 2.2, 11);
  fx.crash.glint(fx.spawn, at, STEEL_FLASH, 1.2, 5);
  blow(fx, npc, 1.2, STEEL_GREY, 1.4);
  npc.hitstop?.(CRASH.STOP);
  jolt(fx);
}
/** El arma arrebatada choca una pared: revienta ahí (destello, chispazo, esquirlas y polvo). */
function wallHit(fx, at, vel) {
  const normal = vel.lengthSq() > 0.01 ? vel.clone().normalize().negate() : UP.clone();
  fx.crash.flash(fx.spawn, at, 1.2);
  fx.crash.glint(fx.spawn, at, IRON_GLINT, 1.8, 9);
  fx.crash.debris(at, normal, fx.player.position.y, 10);
  wave(fx, at, 1.4, 0.04, 0.3);
  cloud(fx, at.clone().addScaledVector(normal, 0.2), 0.8, ASH, 0.5, 1, 4, 1);
}
/** Pozo gravitatorio: un agujero de bruma. Tentáculos de bruma llegan de lejos y con fuerza, se enroscan y lo arman (de 0,5 a 1,5 s); el núcleo es
 *  bruma comprimida en capas que giran, y la bruma sigue cayendo en espiral. Lo que llega al
 *  centro revienta en chispas de metal. Al apagarse la bruma sale despedida. El aire solo late al instante (al formarse,
 *  en cada choque y al cerrarse), chico y dentro de la bruma. Definitivo, sin tapar. */
const SPARK = [1, 0.72, 0.38], SPARK_HOT = [1, 0.93, 0.8];
/** Un tentáculo de bruma: una cinta que viaja por una espiral desde `far` m hasta `at` (arranca lento, se acelera), se
 *  afina en las puntas y se enrosca al llegar. Cara a la cámara, con la bruma corriendo a lo largo. */
const TENDRIL_N = 28;
const tendrilMat = (time, color) => new THREE.ShaderMaterial({
  uniforms: { uTime: time, uDensity: { value: 0 }, uColor: { value: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) }, uSeed: { value: Math.random() * 50 } },
  vertexShader: /* glsl */`
    varying vec2 vUv; varying vec3 vWorld;
    void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: NOISE + /* glsl */`
    uniform float uTime, uDensity, uSeed; uniform vec3 uColor; varying vec2 vUv; varying vec3 vWorld;
    void main() {
      float across = max(1.0 - abs(vUv.y), 0.0);   // (LG15: apenas negativo, el pow daba NaN: con la placa real, el jirón negro)
      float n = vnoise(vec3(vUv.x * 7.0 - uTime * 2.5, vUv.y * 2.0, uSeed)) * 0.6 + vnoise(vWorld * 2.2 + uTime * 0.6) * 0.4;
      float ends = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
      gl_FragColor = vec4(uColor, uDensity * pow(across, 1.6) * ends * smoothstep(0.25, 0.75, n));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
function tendril(fx, at, { delay = 0, far = 7, life = 1.2, width = 0.55, density = 0.5, color = STEEL_GREY, twist = 1 } = {}) {
  const pos = new Float32Array(TENDRIL_N * 2 * 3), uv = new Float32Array(TENDRIL_N * 2 * 2), index = [];
  for (let i = 0; i < TENDRIL_N; i++) { const x = i / (TENDRIL_N - 1); uv.set([x, -1, x, 1], i * 4); }
  for (let i = 0; i < TENDRIL_N - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mat = tendrilMat(fx.time, color);
  const dispose = mat.dispose.bind(mat);
  mat.dispose = () => { dispose(); geo.dispose(); };
  const a0 = Math.random() * Math.PI * 2, y0 = (Math.random() * 1.6 - 0.5) * far * 0.5, turns = twist * (0.6 + Math.random() * 0.7) * (Math.random() < 0.5 ? -1 : 1);
  const point = (u, t, out) => {   // u: 0 afuera, 1 en el centro
    const r = far * (1 - u) ** 1.25, ang = a0 + turns * Math.PI * 2 * u + t * 0.8 * Math.sign(turns);
    return out.set(at.x + Math.cos(ang) * r, at.y + y0 * (1 - u) ** 1.5, at.z + Math.sin(ang) * r);
  };
  const p = new THREE.Vector3(), q = new THREE.Vector3(), tan = new THREE.Vector3(), view = new THREE.Vector3(), side = new THREE.Vector3();
  const mesh = new THREE.Mesh(geo, mat);
  fx.spawn(mesh, false, life, (k, m, t) => {
    const head = Math.min(1, 1.15 * k ** 1.7), tail = Math.max(0, head - 0.6);   // se acelera hacia el centro
    for (let i = 0; i < TENDRIL_N; i++) {
      const x = i / (TENDRIL_N - 1), u = tail + (head - tail) * x;
      // (LG15: en la punta, u = 1, p y q eran el mismo punto: la dirección salía NaN y con la placa de video real el jirón se veía
      //  negro y manchaba la imagen con el brillo; ahora mira para atrás)
      if (u < 0.99) { point(u, t, p); point(u + 0.01, t, q); tan.subVectors(q, p); } else { point(u - 0.01, t, q); point(u, t, p); tan.subVectors(p, q); }
      if (tan.lengthSq() < 1e-12) tan.set(1, 0, 0); else tan.normalize();
      view.subVectors(fx.camera.position, p).normalize();
      side.crossVectors(tan, view);
      if (side.lengthSq() < 1e-12) side.set(0, 1, 0); else side.normalize();
      side.multiplyScalar(width * (1 - 0.7 * u) * 0.5);
      pos.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], i * 6);
    }
    geo.attributes.position.needsUpdate = true;
    mat.uniforms.uDensity.value = density * THREE.MathUtils.smoothstep(k, 0, 0.15) * (1 - THREE.MathUtils.smoothstep(k, 0.85, 1));
  }, delay);
}
function blackHole(fx, { point }) {
  if (!point) return;
  fx.wellOn = true;
  const at = point.clone(), RADIUS = 0.85, hit = new Set(), coinsIn = new WeakSet();
  const FORM = [0.5, 1.5], CLOSE = 1;   // se empieza a formar a los 0,5 s, completo al 1,5 s; se deshace despacio en el último segundo
  let closeAt = -1, last = 0, wait = 0, coinWait = 0;
  const closing = () => !fx.wellOn || (fx.iron?.wellOn && fx.iron.wellLeft <= CLOSE);
  // se arma: tentáculos de bruma que llegan de lejos (6-10 m) y de todas direcciones, cada vez más rápido, y se enroscan
  // en el centro
  for (let i = 0; i < 18; i++) tendril(fx, at, { delay: Math.random() * 1.1, far: 6 + Math.random() * 4, life: 1 + Math.random() * 0.5 });
  // el núcleo: bruma comprimida (capas que giran a distinto ritmo)
  const core = new THREE.Group(), layers = [];
  for (const [r, d, spin] of [[1, 0.55, 0.5], [0.8, 0.8, -0.8], [0.58, 1.1, 1.2], [0.38, 1.4, -1.6]]) {
    const mat = mistPuff(fx.time, [0.78, 0.82, 0.9], [Math.random() - 0.5, 0.3, Math.random() - 0.5]);
    const m = new THREE.Mesh(SPHERE, mat);
    core.add(m);
    layers.push({ m, mat, r, d, spin, tilt: Math.random() * 6 });
  }
  core.material = { dispose: () => layers.forEach((l) => l.mat.dispose()) };   // (spawn lo desecha al final)
  fx.spawn(core, false, Infinity, (k, m, t) => {
    if (closeAt < 0 && closing()) closeAt = t;
    const grow = THREE.MathUtils.smoothstep(t, ...FORM), close = closeAt < 0 ? 0 : (t - closeAt) / CLOSE;
    if (close >= 1) return false;
    m.position.copy(at);
    m.scale.setScalar(RADIUS * grow * (1 + 0.05 * Math.sin(t * 3.5)) * (1 - THREE.MathUtils.smoothstep(close, 0, 1)));
    for (const l of layers) {
      l.m.scale.setScalar(l.r);
      l.m.rotation.set(l.tilt, t * l.spin, t * l.spin * 0.4);
      l.mat.uniforms.uDensity.value = l.d * grow * (1 - close);
    }
  });
  // el aire solo late al instante, chico y dentro de la bruma (Gabi): cuando el núcleo termina de comprimirse
  fx.run((k, _, t) => { if (t < FORM[1]) return true; if (closeAt < 0) wave(fx, at, RADIUS * 1.8, 0.018, 0.18); return false; });
  // mientras dura: tentáculos que caen en espiral y los choques
  fx.run((k, _, t) => {
    const dt = t - last; last = t;
    if (closeAt >= 0) {   // se deshace: la bruma comprimida sale despedida, un chispazo y el aire apenas
      wave(fx, at, 2.2, 0.015, 0.2);
      fx.crash.glint(fx.spawn, at, STEEL_FLASH, 1.2, 6);
      cloud(fx, at, 1.3, STEEL_GREY, 0.4, 2.6, 12, 1.6);   // (lenta y larga)
      return false;
    }
    if (t < FORM[1]) return;
    wait -= dt;
    if (wait <= 0) {   // siguen cayendo tentáculos más cortos, enroscándose
      wait = 0.17;
      tendril(fx, at, { far: 3 + Math.random() * 2.5, life: 1.2 + Math.random() * 0.4, width: 0.35, density: 0.3 });
    }
    for (const npc of fx.targets()) {   // un enemigo que llega al centro revienta en chispas de metal
      if (!npc?.position || npc.down || hit.has(npc)) continue;
      if (Math.hypot(npc.position.x - at.x, npc.position.z - at.z) > 1.7 || Math.abs(npc.position.y + 1 - at.y) > 3) continue;
      hit.add(npc);
      wellImpact(fx, lift(npc.position, 1.1).lerp(at, 0.35), npc);
    }
    coinWait -= dt;
    for (const c of fx.coins?.coins ?? []) {   // las monedas que llegan: chispitas (de a una cada tanto)
      if (coinsIn.has(c) || c.pos.distanceTo(at) > 0.4) continue;
      coinsIn.add(c);
      if (coinWait <= 0) { coinWait = 0.06; fx.crash.glint(fx.spawn, c.pos.clone(), SPARK, 0.6, 5); }
    }
  });
}
/** El choque en el Pozo: destello, dos tandas de chispas de metal (la segunda un instante después), esquirlas, polvo,
 *  un pulso de aire, el freno en él y un sacudón leve de cámara. */
function wellImpact(fx, p, npc) {
  fx.crash.flash(fx.spawn, p, 1.6);
  fx.crash.glint(fx.spawn, p, SPARK, 2.4, 13);
  fx.crash.glint(fx.spawn, p, SPARK_HOT, 1.3, 7);
  fx.crash.debris(p, UP, npc.position.y, 16);
  cloud(fx, p, 0.9, ASH, 0.45, 0.9, 4, 1.4);
  wave(fx, p, 1.4, 0.02, 0.15);
  npc.hitstop?.(0.14);
  fx.player.kick?.(0.05, 0.18);
  fx.run((k, _, t) => { if (t < 0.07) return true; fx.crash.glint(fx.spawn, p, SPARK, 1.6, 9); return false; });
}
/** Empuje básico (LG4, Gabi: "como el Tirón, azul"): la hebra de bruma azul sale de los puños mientras lo agarrás y, al
 *  agarrarlo, una onda en el metal. */
function push(fx, { target }) {
  const grip = fx.steel?.grips.push;
  if (!target?.position || !grip) return;
  fx.hold(() => fistsAt(fx, target.position), () => target.position, MIST.steel, 0.55, () => grip.target === target, 0.08, 1);   // (LG1: pulsos hacia el metal)
  fx.run((k, _, t) => { if (t < 0.08) return true; if (grip.target === target) wave(fx, target.position.clone(), 0.7, 0.02, 0.2); return false; });
}
/** De dónde sale lo que dan las dos manos: de entre los puños si los dos apuntan, de la mano que apunta si el metal está
 *  de costado (la más cerca), y en el medio una mezcla, para que no salte. */
function fistsAt(fx, to) {
  const l = handAt(fx, true), r = handAt(fx), dl = l.distanceTo(to), dr = r.distanceTo(to);
  const near = dl < dr ? l : r, mid = l.clone().add(r).multiplyScalar(0.5);
  return mid.lerp(near, THREE.MathUtils.smoothstep(Math.abs(dl - dr), 0.1, 0.4));
}
/** Tirón básico (LG4, también LG1): se tira con las dos manos: mientras lo agarrás, una hebra de bruma plateada de cada
 *  una (Gabi: 40 % menos intensas que la de una sola), y al agarrarlo un pulso chico en el metal. Mirando, la hebra tenue
 *  de siempre, del pecho: así se distinguen. */
function pull(fx, { target, rope = false, coin = false }) {
  const steel = fx.steel;
  if (!target?.position || !steel) return;
  const alive = rope ? () => steel.swingTo === target : () => steel.grips.pull.target === target;   // (rope: el balanceo en el aire)
  // (tu moneda se trae con una mano, la más cerca, con la hebra entera: ticket 8)
  const hands = coin ? [handAt(fx, true).distanceTo(target.position) < handAt(fx).distanceTo(target.position)] : [true, false];
  for (const left of hands) fx.hold(() => handAt(fx, left), () => target.position, MIST.iron, coin ? 0.55 : 0.33, alive, 0.08, -1);   // (LG1: pulsos hacia vos)
  fx.run((k, _, t) => { if (t < 0.08) return true; if (alive()) wave(fx, target.position.clone(), 0.7, 0.02, 0.2); return false; });
}
/** Metralla (LG4): poco en el disparo, un cúmulo breve de bruma azul delante que se dispersa con las monedas; cada moneda
 *  se lleva un poco y la arrastra como la cola de una estrella, que se apaga cuando pierde fuerza y cae; el impacto, obvio. */
function shotgun(fx) {
  const dir = look(fx), at = fx.chestAt().clone().addScaledVector(dir, 0.7);
  puff(fx, at, 0.6, MIST.steel, 0.38, 0.35, dir.clone().multiplyScalar(2.5));
  cloud(fx, at, 0.45, MIST.steel, 0.25, 0.4, 3, 1.2);
}
function shotgunCoin(fx, coin) {
  (fx.shotgunCoins ??= new WeakSet()).add(coin);
  // (Gabi, 2026-12-18: que se vean las líneas azules del empuje: una hebra de los puños a cada moneda mientras va empujada, con pulsos hacia ella)
  fx.hold(() => fistsAt(fx, coin.pos), () => coin.pos, MIST.steel, 0.4, () => coin.state === 'flying' && coin.straight, 0.06, 1, 1.1);
  comet(fx, coin, { top: Math.max(coin.vel.length(), 1), flying: () => coin.state === 'flying' && coin.straight, every: 0.02, size: [0.18, 0.14], density: 0.42, life: 0.32 });
}
/** La cola de bruma azul de una moneda, como la de una estrella: más fuerte cuanto más rápido va (`top`: la velocidad
 *  de la cola entera) y se apaga cuando pierde fuerza (deja de volar). `size`: [base, lo que suma a toda fuerza]. */
function comet(fx, coin, { top, flying, every, size, density, life }) {
  let wait = 0, last = 0, force = 1;
  fx.run((k, _, t) => {
    const dt = t - last; last = t;
    force = flying() ? Math.min(coin.vel.length() / top, 1) : force - dt * 4;   // sin fuerza: la cola se apaga
    if (force <= 0 || t > 3) return false;
    wait -= dt;
    if (wait > 0) return;
    wait = every;
    const back = coin.vel.lengthSq() > 0.01 ? coin.vel.clone().normalize().multiplyScalar(-1.2) : null;
    puff(fx, coin.pos.clone(), size[0] + size[1] * force, MIST.steel, density * force, life, back);
  });
}
/** Moneda de combate (LG4, ticket 8): una cola chica, que crece mientras el acero la acelera (de 13 a 60 m/s). */
function combatTail(fx, coin) {
  comet(fx, coin, { top: 60, flying: () => coin.state === 'flying', every: 0.03, size: [0.1, 0.08], density: 0.25, life: 0.25 });
}
/** Moneda de combate: la hebra azul sale de la mano que la tiró (la más cerca de la moneda) mientras la empujás, como
 *  el Empuje pero de una mano. */
function combatThread(fx, { target }) {
  const grip = fx.steel?.grips.push;
  if (!target?.position || !grip) return;
  const left = handAt(fx, true).distanceTo(target.position) < handAt(fx).distanceTo(target.position);
  fx.hold(() => handAt(fx, left), () => target.position, MIST.steel, 0.55, () => grip.target === target, 0.08);
}
/** Moneda de combate: al pegarle a alguien, el impacto de la Metralla más chico (más fuerte cuanto más rápido iba). */
function combatHit(fx, coin, body, speed = 60) {
  const at = coin.pos.clone(), k = THREE.MathUtils.clamp(speed / 60, 0.4, 1);
  fx.crash.flash(fx.spawn, at, 0.5 * k);
  fx.crash.glint(fx.spawn, at, METALS.steel.color, 1 * k, 5);
  fx.crash.glint(fx.spawn, at, STEEL_FLASH, 0.5 * k, 2);
  wave(fx, at, 0.7, 0.02 * k, 0.18);
  puff(fx, at, 0.45, MIST.steel, 0.3 * k, 0.45, coin.vel.clone().normalize().multiplyScalar(-1));
  body?.hitstop?.(0.04);
}
function shotgunHit(fx, coin, body) {
  const at = coin.pos.clone();
  fx.crash.flash(fx.spawn, at, 0.7);
  fx.crash.glint(fx.spawn, at, METALS.steel.color, 1.3, 7);
  fx.crash.glint(fx.spawn, at, STEEL_FLASH, 0.7, 3);
  wave(fx, at, 0.9, 0.025, 0.2);
  puff(fx, at, 0.6, MIST.steel, 0.4, 0.5, coin.vel.clone().normalize().multiplyScalar(-1));
  body?.hitstop?.(0.05);
}
function claw(fx, { npc }) {
  if (!npc?.position) return;
  fx.pulling ??= new Set();
  fx.pulling.add(npc);
  const born = fx.time.value, alive = () => fx.pulling.has(npc) && !npc.down && fx.time.value - born < 2.2;
  const chestOf = () => lift(npc.position, (npc.height ?? 1.8) * 0.62);
  hookLine(fx, chestOf, alive, 0.12);
  // se despega del lugar: anillo de aire chico, polvo a los pies y el chispazo de hierro
  const feet = npc.position.clone();
  fx.run((k, _, t) => {
    if (t < 0.12) return true;
    wave(fx, lift(feet, 1), 1.3, 0.028, 0.3);
    ground(fx, feet, 1.1, ASH, 0.3, 0.45);
    fx.crash.glint(fx.spawn, chestOf(), IRON_GLINT, 0.8, 4);
    return false;
  });
}
/** LG4: aturdido (de cualquier poder o golpe): un anillo blanco fino que gira sobre la cabeza, con tres motas, mientras dura. */
const DAZE_RING = new THREE.TorusGeometry(0.27, 0.02, 6, 48), DAZE_EDGE = new THREE.TorusGeometry(0.27, 0.034, 6, 48), DAZE_MOTE = new THREE.SphereGeometry(0.05, 10, 8);
function dazed(fx, npc) {
  fx.dazed.add(npc);
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(DAZE_RING, mat);
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false });   // (un borde oscuro: se lee contra la bruma clara)
  const edge = new THREE.Mesh(DAZE_EDGE, dark);
  ring.rotation.x = edge.rotation.x = Math.PI / 2;
  ring.renderOrder = 6; edge.renderOrder = 5;
  g.add(edge, ring);
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(DAZE_MOTE, mat); const a = (i / 3) * Math.PI * 2; m.position.set(Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27); m.renderOrder = 6; g.add(m); }
  g.material = mat;   // (spawn la desecha al final)
  let off = -1;
  fx.spawn(g, false, Infinity, (k, m, t) => {
    if (off < 0 && (!npc.stunned || npc.down)) off = t;
    const out = off < 0 ? 0 : (t - off) / 0.15;
    if (out >= 1) { fx.dazed.delete(npc); dark.dispose(); return false; }
    m.position.copy(npc.position).setY(npc.position.y + (npc.height ?? 1.8) + 0.28 + 0.03 * Math.sin(t * 5));
    m.rotation.y = t * 4;
    m.rotation.z = 0.15 * Math.sin(t * 3);
    mat.opacity = 0.95 * Math.min(t / 0.1, 1) * (1 - out);
    dark.opacity = 0.3 * mat.opacity;
  });
}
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
/** Un copo de bruma de shader (una malla que se puede mover a mano: la bruma de las manos, el gancho, el Pozo); la de
 *  partículas (fx.smoke) es para lo que sale y se va. */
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
/** LG5: Paso de peltre: la silueta naranja queda donde arrancó, 0,2 s, y un poco de ceniza a los pies. */
function dash(fx) {
  fx.aura.ghost({ life: 0.2, opacity: 0.75 });
  puff(fx, lift(fx.player.position, 0.2), 1.1, ASH, 0.35, 0.6);
}
/** LG5: Frenesí: la bruma del peltre forma un puño alrededor de cada mano, pegado a ella, del 10 % al 70 % de nitidez en
 *  6 golpes seguidos (suelto y más grande al principio, apretado al final); a los 6, la onda de choque (frenzyPeak).
 *  (En la web todavía no hay armas: cuando las haya, la bruma toma la forma de la hoja en lugar del puño.) */
// cada copo del puño: [adelante, al costado del pulgar, arriba, radio] en m desde la muñeca: cuatro nudillos, la palma y el pulgar
const FIST = [[0.11, -0.045, 0, 0.05], [0.115, -0.015, 0.006, 0.052], [0.115, 0.015, 0.006, 0.052], [0.11, 0.045, 0, 0.05],
  [0.06, 0, -0.01, 0.075], [0.07, 0.06, -0.03, 0.045]];
const FRENZY_RED = [0.95, 0.16, 0.06];
function frenzyMist(fx) {
  fx.frenzyOn = true;
  const p = fx.player, MAX = fx.pewter?.PEWTER?.FRENZY_MAX ?? 6;
  const arm = [0, 1].map(() => ({ wrist: new THREE.Vector3(), elbow: new THREE.Vector3() }));
  const d = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), puffs = [];
  for (let i = 0; i < FIST.length * 2; i++) {
    const m = new THREE.Mesh(SPHERE, mistPuff(fx.time, PEWTER_GLINT, [0, 1.2, 0]));
    puffs.push(m);
    fx.spawn(m, false, Infinity, () => fx.frenzyOn || level > 0);
  }
  let level = 0, last = 0, before = 0;
  fx.run((k, _, t) => {
    const dt = t - last; last = t;
    const n = fx.pewter?.frenzyStacks ?? 0;
    if (fx.frenzyOn && n >= MAX && before < MAX) frenzyPeak(fx);
    before = fx.frenzyOn ? n : 0;
    const goal = fx.frenzyOn ? Math.min(0.1 + 0.1 * n, 0.7) : 0;
    level = goal > level ? Math.min(level + dt * 3, goal) : Math.max(level - dt * 1.5, goal);
    if (p.skin?.on && p.skin.ready) {
      for (const [i, s] of [[0, 'Left'], [1, 'Right']]) { arm[i].wrist.copy(p.skin.bone(`${s}Hand`) ?? p.position); arm[i].elbow.copy(p.skin.bone(`${s}ForeArm`) ?? arm[i].wrist); }
    } else if (p.man?.joints) {
      const J = p.man.joints;
      arm[0].wrist.copy(J.handL); arm[0].elbow.copy(J.elbowL); arm[1].wrist.copy(J.handR); arm[1].elbow.copy(J.elbowR);
    }
    const sharp = (level - 0.1) / 0.6, loose = 1 - Math.max(sharp, 0);   // 0 brumoso y suelto, 1 apretado contra la mano
    arm.forEach(({ wrist, elbow }, h) => {
      d.subVectors(wrist, elbow); if (d.lengthSq() < 1e-6) d.set(0, -1, 0); d.normalize();
      side.crossVectors(d, UP); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
      up.crossVectors(side, d).normalize();
      const thumb = h === 0 ? 1 : -1;   // (el pulgar, del lado de adentro)
      FIST.forEach(([f, s, u, r], i) => {
        const m = puffs[h * FIST.length + i], wob = Math.sin(t * 7 + i * 2.3 + h) * (0.004 + 0.018 * loose), grow = 1 + 0.35 * loose;
        m.position.copy(wrist).addScaledVector(d, f * grow + wob).addScaledVector(side, s * thumb * grow).addScaledVector(up, u * grow + wob);
        m.scale.setScalar(r * (1 + 0.5 * loose));
        m.material.uniforms.uDensity.value = level * 1.5;
      });
    });
    return fx.frenzyOn || level > 0;
  });
}
/** LG5: el Frenesí al máximo (6 golpes seguidos): una onda de choque roja que se abre de golpe desde el pecho y el aire
 *  que empuja, las dos en 0,2 s. */
function frenzyPeak(fx) {
  const at = fx.chestAt().clone();
  fx.crash.shock(fx.spawn, at, FRENZY_RED, 2.6, 0.2, 1.1);
  wave(fx, at, 3.2, 0.05, 0.2);
}
/** LG5: cada golpe del Frenesí: la silueta naranja, más grande y más fuerte con cada golpe seguido, y su chispazo. */
function frenzyHit(fx, at) {
  const n = fx.pewter?.frenzyStacks ?? 1;
  fx.aura.ghost({ life: 0.2, opacity: 0.45 + 0.08 * n, scale: 1 + 0.035 * n });
  fx.crash.glint(fx.spawn, at, PEWTER_GLINT, 0.9 + 0.18 * n, 4 + n);
}
/** El freno del golpe de F30 (hit-feel.js): la animación se congela un instante, el tiempo no; y la cámara acusa. */
function jolt(fx, along = null) {
  fx.player.hitstop?.(CRASH.STOP);
  fx.player.kick?.(...CRASH.KICK, along);
  fx.player.punch?.(...CRASH.PUNCH);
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
/** (LG6, Gabi: "hacelo y lo vemos"): además del ojo, el cuerno se ve: tres toques, cada uno un aro de bruma roja que se
 *  abre a la altura de la cabeza y un latido del aire, para que se lea de lejos quién llamó y hasta dónde llega. */
function alertSign(fx, npc) {
  sign(fx, npc, markSign(fx.time, ALERT_RED, true), (t) => t < ALERT_TIME && !npc.down, 0, 1.5);
  for (let blow = 0; blow < 3; blow++) after(fx, blow * 0.6, () => {
    if (npc.down) return;
    const at = lift(npc.position, (npc.height ?? 1.8) + 0.1);
    wave(fx, at, 5, 0.03, 0.6, 0, 0.25);
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14, out = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      puff(fx, at.clone().addScaledVector(out, 0.4), 0.35, ALERT_RED, 0.32 - blow * 0.06, 0.9, out.multiplyScalar(5).setY(0.3));
    }
  });
}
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
/** Sentidos extremos (LG6, Gabi): como el Pozo, sin lo brusco: brumas de estaño, doradas y difusas, se arremolinan en
 *  ella en 0,7 s, muchas ráfagas sutiles que giran rápido; al juntarse se sueltan apenas y recién ahí se ve a la gente (tin.sightDelay: el humo detrás de las
 *  paredes y el reborde de los que se ven, senses.js). */
const SIGHT = 0.7, EXTREME_GOLD = [0.93, 0.82, 0.55];
function extreme(fx) {
  const p = fx.player, at = fx.chestAt().clone();
  if (fx.tin) fx.tin.sightDelay = SIGHT;
  fx.run((k, _, t) => { at.copy(fx.chestAt()); return t < SIGHT + 0.5; });   // (el centro la sigue si se mueve)
  for (let i = 0; i < 22; i++) tendril(fx, at, { delay: Math.random() * 0.3, far: 1.8 + Math.random() * 1.4, life: 0.45 + Math.random() * 0.25, width: 0.6, density: 0.15, color: EXTREME_GOLD, twist: 1.7 });
  // bruma suelta que da vueltas alrededor de ella y se va cerrando
  let wait = 0, then = 0;
  fx.run((k, _, t) => {
    if (t >= SIGHT) return false;
    wait -= t - then; then = t;
    if (wait > 0) return true;
    wait = 0.03;
    const ang = Math.random() * Math.PI * 2, out = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), r = 1.1 - 0.6 * t / SIGHT;
    const swirl = new THREE.Vector3(-out.z, 0.2, out.x).multiplyScalar(2.8).addScaledVector(out, -0.9);
    puff(fx, lift(p.position, 0.3 + Math.random() * 1.3).addScaledVector(out, r), 0.26, EXTREME_GOLD, 0.11, 0.5, swirl);
    return true;
  });
  // juntas: se sueltan apenas, sin golpe
  after(fx, SIGHT, () => {
    wave(fx, fx.chestAt().clone(), 2.6, 0.01, 0.7);
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10, out = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      puff(fx, lift(p.position, 0.6 + 0.6 * Math.random()).addScaledVector(out, 0.35), 0.38, EXTREME_GOLD, 0.1, 1.2, out.multiplyScalar(1.1).setY(0.2));
    }
  });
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

const WELL_DARK = [0.26, 0.28, 0.34];
const COPPER_MIST = [0.52, 0.36, 0.28], COPPER_SAND = [0.95, 0.62, 0.38];   // (a bank of METALS.copper looked like fire)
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
      fx.smoke.puff({ at: at.clone().addScaledVector(out, r).setY(at.y - 1.1 + up), color, size: 1.6, density: 0.17, life, drift: new THREE.Vector3(-out.z, 0.05, out.x).multiplyScalar(0.7), spread: 0.2, count: 2 });
    }
  };
  some(32, 3);
  every(fx, 0.09, on, () => some(1, 3.4));
  // (LG8: para quien la lanza, como arena de cobre en el aire: motas finas que flotan y brillan, y se ve a través)
  every(fx, 0.04, on, () => {
    const a = Math.random() * Math.PI * 2, r = R * Math.sqrt(Math.random()) * 0.95;
    fx.smoke.puff({ at: at.clone().add(new THREE.Vector3(Math.cos(a) * r, -1 + Math.random() * 2.6, Math.sin(a) * r)), color: COPPER_SAND, size: 0.05, density: 0.9, life: 2.2, drift: new THREE.Vector3(within() * 0.15, -0.05, within() * 0.15), spread: 0.05, count: 1 });
  });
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
  // (LG8: como Rikimaru: lo que queda de ella es el aire que tiembla)
  fx.spawn(new THREE.Mesh(SPHERE, shellAir(0.006)), true, Infinity, (k, m) => {
    m.position.copy(p.position); m.position.y += 1;
    m.scale.set(0.55, 1.1, 0.55);
    m.material.uniforms.uAmp.value = 0.007 * gone;
    return fx.copper.vanished || gone > 0;
  });
  every(fx, 0.14, () => fx.copper.vanished, () => fx.smoke.puff({ at: lift(p.position, 0.2 + 1.4 * Math.random()), color, size: 0.22, density: 0.18, life: 0.9, drift: new THREE.Vector3(0, 0.5, 0), count: 1 }));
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
      skin.opacity = 0.5 * Math.min(t * 3, 1);   // (LG8: más bruma que cuerpo)
      skin.emissiveIntensity = 0.35 + 0.65 * Math.max(Math.cos(t * Math.PI * 2), 0) ** 6;   // (the pulse, one beat per second)
    });
  }
  every(fx, 0.07, on, () => fx.smoke.puff({ at: lift(at, 1.7 * Math.random()).add(new THREE.Vector3(within() * 0.28, 0, within() * 0.28)), color, size: 0.3, density: 0.3, life: 1, drift: new THREE.Vector3(0, 0.45, 0), count: 1 }));
  every(fx, 1, on, () => { wave(fx, lift(at, 1.2), 1.8, 0.012, 0.6); fx.smoke.ring({ at: lift(at, 0.1), radius: 2.4, color, size: 0.35, density: 0.2, life: 0.9, count: 14 }); });
}
/** The decoy bursts: copper mist thrown all around and along the floor, as far as it stuns. */
function decoyBlast(fx, { at }) {
  const color = METALS.copper.color, R = fx.copper.COPPER.DECOY_BLAST;
  wave(fx, lift(at, 1), R, 0.035, 0.5);
  cloud(fx, lift(at, 1), 1.5, COPPER_MIST, 0.45, 1.2, 16, 4.5);   // (LG8: sin rayitas: la bruma sale despedida)
  ground(fx, at, R, color, 0.35, 0.7);
}
/** Smoke step: she shoots off in copper smoke, and what is behind her stays on the ground as long as it helps. */
function smokeStep(fx) {
  const color = COPPER_MIST, p = fx.player;
  cloud(fx, fx.chestAt().clone(), 0.9, color, 0.4, 0.9, 5, 1);
  let n = 0;
  every(fx, 0.03, () => n++ < 10, () => fx.smoke.puff({ at: lift(p.position, 0.3 + Math.random()), color, size: 0.45, density: 0.35, life: 1, count: 2, speed: 0.4 }));
  every(fx, 0.06, () => fx.copper.trail, () => {
    const { a, b } = fx.copper.trail, at = a.clone().lerp(b, Math.random());
    fx.smoke.puff({ at: at.add(new THREE.Vector3(within() * 1.3, 0.2 + 0.5 * Math.random(), within() * 1.3)), color, size: 0.6, density: 0.22, life: 1.6, drift: new THREE.Vector3(0, 0.25, 0), count: 1 });
  });
  // (LG8: que se vea que cura y recarga: motas de cobre que suben de la estela)
  every(fx, 0.07, () => fx.copper.trail, () => {
    const { a, b } = fx.copper.trail, at = a.clone().lerp(b, Math.random());
    fx.smoke.puff({ at: at.add(new THREE.Vector3(within() * 1.1, 0.1, within() * 1.1)), color: COPPER_SAND, size: 0.06, density: 0.9, life: 1.3, drift: new THREE.Vector3(0, 0.9, 0), spread: 0.05, count: 1 });
  });
}
/** Pulse: three rings one after the other along the floor, like a stone in water, as far as it reads. */
function pulse(fx, { s }) {
  wave(fx, fx.chestAt().clone(), 8, 0.025 * Math.min(s, 1.5), 0.9);
  for (const [delay, k] of [[0, 1], [0.16, 0.6], [0.32, 0.35]]) after(fx, delay, () => sweep(fx, fx.player.position.clone(), 9, BRONZE_MIST, 0.55 * k, 1.1, 0.8 * k));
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

// --- LG7 (Gabi, 2026-12-12): capas sobre el cuerpo del monigote: el aura de los enardecidos y el clon de sombra ---------
/** Las mallas del cuerpo de un NPC: la piel, si la lleva (`man.body`, LG2), o los palos y las bolas. */
const bodyMeshes = (npc) => (npc.man?.body ? [npc.man.body] : (npc.man?.object.children ?? []).filter((b) => b.isInstancedMesh && !b.userData.aura));
/** Una copia de `body` con otro material, que sigue cada pose. */
function bodyCopy(body, material) {
  if (!body.isSkinnedMesh) { const m = new THREE.InstancedMesh(body.geometry, material, body.count); m.instanceMatrix = body.instanceMatrix; return m; }
  const m = new THREE.SkinnedMesh(body.geometry, material);
  m.bindMode = body.bindMode; m.bind(body.skeleton, body.bindMatrix);
  return m;
}
/** Para esos materiales: el vértice y la normal ya con los huesos (`bp`, `bn`). */
const SKIN_PARS = '#include <skinning_pars_vertex>';
const SKIN_BODY = `vec3 bp = position, bn = normal;
      #ifdef USE_SKINNING
        #include <skinbase_vertex>
        mat4 bones = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix;
        bp = (bones * vec4(position, 1.0)).xyz; bn = mat3(bones) * normal;
      #endif`;
/** Una cáscara del cuerpo: los mismos palos y bolas del monigote (comparte sus matrices, así sigue cada pose), inflada
 *  `push` m hacia afuera; relleno parejo `fill` más un borde `rim` que se enciende de costado. */
const shellBody = (color, push, fill, rim, additive) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(...color) }, uPush: { value: push }, uFill: { value: fill }, uRim: { value: rim }, uLevel: { value: 0 } },
  vertexShader: /* glsl */`
    uniform float uPush; varying vec3 vN, vV;
    ${SKIN_PARS}
    void main() {
      ${SKIN_BODY}
      #ifdef USE_INSTANCING
        mat4 m = modelMatrix * instanceMatrix;
      #else
        mat4 m = modelMatrix;
      #endif
      vec4 wp = m * vec4(bp, 1.0);
      vec3 n = normalize(mat3(m) * bn);
      wp.xyz += n * uPush;
      vec4 mv = viewMatrix * wp;
      vN = normalize(mat3(viewMatrix) * n); vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uFill, uRim, uLevel; varying vec3 vN, vV;
    void main() {
      float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      gl_FragColor = vec4(uColor, uLevel * (uFill + uRim * pow(edge, 2.0)));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
});
/** Pone la cáscara sobre `who` mientras on(); `level(t)` la hace latir. Solo monigotes (los NPC y los aliados). */
function bodyShell(fx, who, { color, push = 0.03, fill = 0.1, rim = 0.6, additive = true, on, level = () => 1 }) {
  const parts = [];
  for (const body of bodyMeshes(who)) {
    const m = bodyCopy(body, shellBody(color, push, fill, rim, additive));   // (sigue al cuerpo cuadro a cuadro)
    m.frustumCulled = false; m.renderOrder = 3; m.userData.aura = true; m.matrixAutoUpdate = false;
    fx.scene.add(m); parts.push([m, body]);   // (en la escena, no en el monigote: senses.js recorre sus hijos)
  }
  if (!parts.length) return;
  let lv = 0, then = 0;
  fx.run((k, _, t) => {
    const dt = t - then, want = on() ? 1 : 0;
    then = t;
    lv += (want - lv) * Math.min(dt * 5, 1);
    for (const [m, body] of parts) { m.matrix.copy(body.matrixWorld); m.matrixWorldNeedsUpdate = true; m.visible = body.parent?.parent != null; m.material.uniforms.uLevel.value = lv * level(t); }
    if (want || lv > 0.02) return true;
    for (const [m] of parts) { m.removeFromParent(); m.material.dispose(); }
    return false;
  });
}
/** Un latido doble cada 1,1 s (de 0 a 1). */
const riotBeat = (t) => { const p = t % 1.1; return Math.max(Math.exp(-(((p - 0.1) / 0.07) ** 2)), 0.7 * Math.exp(-(((p - 0.32) / 0.07) ** 2))); };
const RIOT_RED = [0.85, 0.12, 0.08];
/** Enardecido (Provocar, o contagiado): un aura roja muy suave alrededor del cuerpo que late como un corazón y, cada
 *  tanto, un hilo de bruma roja que se le escapa de los hombros. Se distingue del peltre (contorno naranja fijo, aura.js)
 *  por el rojo más hondo, el latido y que se separa del cuerpo; si quema peltre, el naranja queda adentro y esto afuera. */
function riotGlow(fx, npc) {
  fx.rioting.add(npc);
  const on = () => npc.rioted && !npc.down, tall = npc.height ?? 1.8;
  bodyShell(fx, npc, { color: RIOT_RED, push: 0.05, fill: 0.02, rim: 0.32, on, level: (t) => 0.45 + 0.55 * riotBeat(t) });
  every(fx, 0.4, () => on() || (fx.rioting.delete(npc), false), () => {
    const out = around(0.18);
    fx.smoke.puff({ at: lift(npc.position, tall * 0.8).add(out), color: RIOT_RED, size: 0.22, density: 0.16, life: 1, drift: out.multiplyScalar(1.5).setY(0.7), count: 1 });
  });
}
/** Discordia lograda: un clon de sombra roja encima de él (relleno oscuro y un borde que late) mientras lo controlás. */
function shadowClone(fx, npc) {
  const on = () => npc.controlled && !npc.down;
  // (Gabi, G25: 30 % menos denso)
  bodyShell(fx, npc, { color: [0.42, 0.03, 0.02], push: 0.015, fill: 0.385, rim: 0.245, additive: false, on });
  bodyShell(fx, npc, { color: [1, 0.18, 0.1], push: 0.06, fill: 0, rim: 0.6, on, level: (t) => 0.6 + 0.4 * Math.sin(t * 5) });
}
/** G25 (Gabi, 2026-12-12): manteniendo la Discordia, sobre el que apuntás (25 m) su fantasma: la silueta brumosa en rojo
 *  cinc, tenue y latiendo, y una hebra de bruma de tu mano a él, como la marca de la Lluvia. Cambia si cambiás de blanco;
 *  si no hay nadie a tiro, nada (al soltar no saldría). */
function discordGhost(fx) {
  const z = fx.zinc, g = (fx.ghost ??= { npc: null, parts: [] });
  const n = z?.discordAiming ? z.discordTarget?.() ?? null : null;
  if (n !== g.npc) {
    for (const [m] of g.parts) { m.removeFromParent(); m.material.dispose(); }
    g.parts = []; g.npc = n;
    if (n?.man) {
      for (const body of bodyMeshes(n)) {
        const m = bodyCopy(body, mistySilhouette(ZINC_RED));
        m.frustumCulled = false; m.renderOrder = 4; m.userData.aura = true; m.matrixAutoUpdate = false;
        fx.scene.add(m); g.parts.push([m, body]);
      }
      fx.hold(() => fx.chestAt(), () => lift(n.position, (n.height ?? 1.8) * 0.65), ZINC_RED, 0.35, () => fx.ghost.npc === n, 0);
    }
  }
  const t = fx.time.value;
  for (const [m, body] of g.parts) {
    m.matrix.copy(body.matrixWorld); m.matrixWorldNeedsUpdate = true;
    m.material.uniforms.uPush.value = 0.05;
    m.material.uniforms.uLevel.value = 0.55 + 0.2 * Math.sin(t * 4);
    m.material.uniforms.uTime.value = t;
  }
}
// --- FG2 (Gabi, 2026-12-12): la zona de los golpes fuertes ----------------------------------------------------------
/** En el piso, delante del que ataca, la forma de lo que va a pegar (rectángulo la estocada y la carga, semicírculo el
 *  barrido, círculo el golpe al piso), roja y tenue, que se va llenando desde él durante la carga: cuando se llena, pega.
 *  Dura lo que dura su carga (más corta en los difíciles). Formas simples para leer el alcance. */
const ZONE_RED = new THREE.Color(1, 0.08, 0.05);   // (LG15, Gabi 2026-12-18: más intenso, se perdía; era 1, 0.22, 0.14)
/** Qué tan fuerte se ve (Gabi): leve en los guardias, 0,21 de lo original; más en el koloss, que su cuerpo la tapa (LG2). */
const ZONE_POWER = { guard: 0.34, koloss: 0.8, smash: 1.2 };   // (LG15: más fuerte; era 0.21, 0.6, 1)   // (smash: el aplastón, que es angosto)
const KOLOSS_RED = new THREE.Color(1, 0.05, 0.03);   // (más puro: de día el otro se perdía en el piso)
const ZONE_EDGE = {
  rect: 'float along = vUv.y, edge = min(min(vUv.x, 1.0 - vUv.x) * 4.0, min(vUv.y, 1.0 - vUv.y) * 9.0);',
  oval: 'float along = vUv.y; vec2 q = (vUv - 0.5) * 2.0; float edge = (1.0 - length(q)) * 6.0;',   // (LG15: las lanzas, redondeadas)
  round: 'float along = length(vP), ang = abs(atan(vP.x, vP.y)); float edge = min((1.0 - along) * 9.0, uArc < 6.2 ? (uArc * 0.5 - ang) * along * 9.0 : 9.0);',
};
const zoneMat = (kind) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: ZONE_RED }, uProg: { value: 0 }, uFade: { value: 0 }, uArc: { value: Math.PI * 2 }, uPower: { value: ZONE_POWER.guard } },
  vertexShader: 'varying vec2 vP; varying vec2 vUv; void main() { vP = position.xy; vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; vec4 near = projectionMatrix * vec4(v.xyz * (1.0 - min(0.15 / length(v.xyz), 0.5)), 1.0); gl_Position.z = near.z / near.w * gl_Position.w; }',   // (la profundidad, 15 cm más cerca: no la comen los cantos del piso)
  fragmentShader: `
    uniform vec3 uColor; uniform float uProg, uFade, uArc, uPower; varying vec2 vP; varying vec2 vUv;
    void main() {
      ${ZONE_EDGE[kind]}
      if (edge < 0.0) discard;   // (la malla es una grilla: la forma la recorta esto)
      // (LG15, Gabi 2026-12-18: como la vista de los guardias: sin bordes ni líneas, se difumina hacia afuera; lo que ya se llenó, más fuerte)
      float soft = smoothstep(0.0, 1.6, edge);
      float fill = mix(0.06, 0.22, smoothstep(uProg + 0.05, uProg - 0.05, along));
      float d = (along - uProg) / 0.06, front = exp(-d * d) * 0.16 * step(uProg, 0.999);   // (lo que avanza: un brillo suave)
      gl_FragColor = vec4(uColor, uPower * uFade * soft * (fill + front));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});
/** (LG15, Gabi 2026-12-18) El volumen del golpe, como el cono de la Lluvia pero en rojo y sin líneas: unas paredes por el
 *  contorno de la zona que suben hasta la altura que alcanza el golpe y se van borrando hacia arriba; más fuertes de costado
 *  (como el humo), así se lee el bulto. Comparte con el piso cuánto se llenó y el color. */
const zoneWallMat = (floor) => new THREE.ShaderMaterial({
  uniforms: { uColor: floor.uniforms.uColor, uProg: floor.uniforms.uProg, uFade: floor.uniforms.uFade, uPower: floor.uniforms.uPower },
  vertexShader: 'attribute vec2 aT; varying vec2 vT; varying vec3 vV; void main() { vT = aT; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = v.xyz; gl_Position = projectionMatrix * v; }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uProg, uFade, uPower; varying vec2 vT; varying vec3 vV;
    void main() {
      vec3 n = normalize(cross(dFdx(vV), dFdy(vV)));
      float f = abs(dot(n, normalize(-vV)));   // (LG15, Gabi: más difuminado: de costado se apaga, sin contorno marcado)
      float soft = (0.25 + 0.35 * (1.0 - f)) * smoothstep(0.0, 0.45, f);
      float h = clamp(vT.y, 0.0, 1.0), up = (1.0 - h) * sqrt(1.0 - h) * smoothstep(0.0, 0.15, h);   // (se borra hacia arriba, de a poco)
      float fill = mix(0.35, 1.0, smoothstep(uProg + 0.05, uProg - 0.05, vT.x));
      float d = (vT.x - uProg) / 0.06, front = exp(-d * d) * 0.6 * step(uProg, 0.999);
      gl_FragColor = vec4(uColor, uPower * uFade * up * soft * (fill + front));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
/** (LG15, Gabi 2026-12-18) Las lanzas no pegan en cajas: su volumen es un huevo alargado (o una porción, el barrido) que flota a
 *  la altura del golpe; si estás abajo o arriba, no te toca. Como las paredes: más fuerte de costado, sin bordes. */
const zoneBlobMat = (floor) => new THREE.ShaderMaterial({
  uniforms: { uColor: floor.uniforms.uColor, uProg: floor.uniforms.uProg, uFade: floor.uniforms.uFade, uPower: floor.uniforms.uPower },
  vertexShader: 'attribute float aAlong; varying float vA; varying vec3 vN, vV; void main() { vA = aAlong; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = v.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * v; }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uProg, uFade, uPower; varying float vA; varying vec3 vN, vV;
    void main() {
      float f = abs(dot(normalize(vN), normalize(-vV)));   // (LG15, Gabi: difuminado: más espeso en el medio, se pierde hacia el borde)
      float soft = 0.3 * smoothstep(0.0, 0.85, f);
      float fill = mix(0.35, 1.0, smoothstep(uProg + 0.05, uProg - 0.05, vA));
      float d = (vA - uProg) / 0.06, front = exp(-d * d) * 0.6 * step(uProg, 0.999);
      gl_FragColor = vec4(uColor, uPower * uFade * soft * (fill + front));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
/** El huevo de la lanza: `w` de ancho, `len` de largo desde el que ataca, `tall` de alto, centrado a `mid` del piso (su -Z es arriba).
 *  Con `arc`, la porción de un disco abombado de radio 1 (se agranda con la malla). */
function zoneBlob({ w, len, tall, mid, arc }) {
  let geo;
  if (arc) {
    geo = new THREE.SphereGeometry(1, 48, 16, Math.PI * 1.5 - arc / 2, arc).rotateX(Math.PI / 2).scale(1, 1, tall / 2);
  } else geo = new THREE.SphereGeometry(1, 32, 16).rotateX(Math.PI / 2).scale(w / 2, len / 2, tall / 2).translate(0, len / 2, 0);
  geo.translate(0, 0, -mid);
  geo.computeVertexNormals();
  const p = geo.attributes.position, along = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) along[i] = arc ? Math.hypot(p.getX(i), p.getY(i)) : THREE.MathUtils.clamp(p.getY(i) / len, 0, 1);
  geo.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
  return geo;
}
/** Las paredes por un contorno (puntos del plano de la zona y cuánto se llenó en cada uno), de alto `H` (su -Z local es arriba). */
function zoneWalls(outline, H) {
  const pos = [], t = [], index = [];
  outline.forEach(([x, y, along], i) => {
    pos.push(x, y, 0, x, y, -H); t.push(along, 0, along, 1);
    if (i) { const q = (i - 1) * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aT', new THREE.Float32BufferAttribute(t, 2));
  geo.setIndex(index);
  return geo;
}
/** El contorno de cada forma: el rectángulo, o el círculo / la porción (radio 1, se agranda con la malla). */
function zoneOutline(kind, w, len, arc) {
  const pts = [], line = (a, b, n) => { for (let i = 0; i <= n; i++) pts.push(a.map((v, k) => v + (b[k] - v) * i / n)); };
  if (kind === 'rect') {
    const L = [-w / 2, 0, 0], R = [w / 2, 0, 0], RT = [w / 2, len, 1], LT = [-w / 2, len, 1], n = Math.max(2, Math.ceil(len / 0.5));
    line(L, LT, n); line(LT, RT, 2); line(RT, R, n); line(R, L, 2);
    return pts;
  }
  const full = arc >= 6.2, a0 = full ? 0 : -arc / 2, a1 = full ? Math.PI * 2 : arc / 2, n = 48;
  if (!full) line([0, 0, 0], [Math.sin(a0), Math.cos(a0), 1], 6);
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([Math.sin(a), Math.cos(a), 1]); }
  if (!full) line([Math.sin(a1), Math.cos(a1), 1], [0, 0, 0], 6);
  return pts;
}
/** Una lámina de cuadraditos de unos 25 cm (`scale`: cuánto se agranda después), para que se doble con el piso. */
const zoneGrid = (w, h, scale) => new THREE.PlaneGeometry(w, h, ...[w, h].map((l) => THREE.MathUtils.clamp(Math.ceil(l * scale / 0.25), 2, 40)));
const zoneAt = new THREE.Vector3(), zoneFrom = new THREE.Vector3();
/** La altura de lo que haya debajo de `p`, mirando desde `up` m más arriba (si no hay nada, la suya). */
const floorUnder = (fx, p, up) => fx.coins.castWorld(zoneFrom.copy(p).setY(p.y + up), DOWN, up + 4)?.point.y ?? p.y;
/** Apoya `mesh` en lo que haya debajo (rampas, escalones, el terreno), hasta donde llega a subir quien ataca. */
function drapeZone(fx, mesh, npc) {
  const pos = mesh.geometry.attributes.position, up = Math.max(npc.height ?? 0, 2.6), y = mesh.position.y;
  mesh.updateMatrixWorld(true);
  for (let i = 0; i < pos.count; i++) {
    zoneAt.set(pos.getX(i), pos.getY(i), 0);
    if (mesh.scale.x !== 1 && zoneAt.length() > 1.2) continue;   // (las esquinas de un círculo no se ven)
    zoneAt.applyMatrix4(mesh.matrixWorld);
    pos.setZ(i, y - 0.04 - floorUnder(fx, zoneAt.setY(y - 0.04), up));   // (su +Z mira para abajo)
  }
  pos.needsUpdate = true;
}
function attackZone(fx, e) {
  const A = e.shape, npc = e.npc;
  if (!A || !npc?.position || !e.dir) return;
  let geo, kind, R = 1, len = 0;
  const spear = npc.kind !== 'koloss', w = (A.width ?? 0.8) + (spear ? 0.5 : 0);   // (LG15: las lanzas, redondeadas y un poco más anchas, como pegan)
  if (A.reach && A.arc) { kind = 'round'; R = A.reach; geo = zoneGrid(2, 2, R); }
  else if (A.reach) {
    len = A.reach + (A.step ? A.step * (A.active ?? 0.15) : 0);
    geo = zoneGrid(w, len, 1).translate(0, len / 2, 0); kind = spear ? 'oval' : 'rect';
  } else if (A.radius) { kind = 'round'; R = A.radius; geo = zoneGrid(2, 2, R); }
  else return;
  const mat = zoneMat(kind);
  if (A.arc) mat.uniforms.uArc.value = A.arc;
  if (npc.kind === 'koloss') { mat.uniforms.uPower.value = kind === 'rect' ? ZONE_POWER.smash : ZONE_POWER.koloss; mat.uniforms.uColor.value = KOLOSS_RED; }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3; mesh.scale.set(R, R, 1); mesh.frustumCulled = false;
  // (el plano en el piso, con su +Y local apuntando hacia donde va el golpe)
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(e.dir.z, 0, -e.dir.x), new THREE.Vector3(e.dir.x, 0, e.dir.z).normalize(), new THREE.Vector3(0, -1, 0)));
  // (LG15: el volumen; alto: hasta donde llega el arma, o bajo si es la onda del golpe al piso)
  const H = A.radius ? 1.1 : (npc.height ?? 1.85) * 1.15, tall = npc.height ?? 1.85;
  // (las lanzas: un huevo que flota a la altura del golpe; el koloss: las paredes desde el piso)
  const wallGeo = spear ? zoneBlob({ w, len, tall: tall * 0.7, mid: tall * 0.6, arc: kind === 'round' ? A.arc ?? Math.PI * 2 : 0 })
    : zoneWalls(zoneOutline(kind, A.width ?? 0.8, len, A.arc ?? Math.PI * 2), H);
  const wallMat = spear ? zoneBlobMat(mat) : zoneWallMat(mat);
  const walls = new THREE.Mesh(wallGeo, wallMat);
  walls.renderOrder = 3; walls.frustumCulled = false;
  mesh.add(walls);
  // (LG15, Gabi 2026-12-18: el golpe al piso del koloss son dos: la explosión alrededor y, adelante y cerca, donde bajan los puños,
  //  más alto y más fuerte, que pega el doble. La lógica del doble es de Lucho: GL16)
  let fists = null;
  if (A.radius && !spear) {
    const F = { AHEAD: 0.28, SIZE: 0.3 };
    const ring = zoneOutline('round', 0, 0, Math.PI * 2).map(([x, y]) => [x * F.SIZE, F.AHEAD + y * F.SIZE, Math.hypot(x * F.SIZE, F.AHEAD + y * F.SIZE)]);
    const fm = zoneWallMat(mat);
    fm.uniforms.uPower = { value: mat.uniforms.uPower.value * 1.7 };
    fists = new THREE.Mesh(zoneWalls(ring, tall * 0.95), fm);
    fists.renderOrder = 3; fists.frustumCulled = false;
    mesh.add(fists);
  }
  fx.scene.add(mesh);
  const windup = Math.max(e.windup ?? 0.5, 0.05), active = e.active ?? 0.15, born = fx.time.value;
  const draped = new THREE.Vector3(Infinity, 0, 0);   // (dónde estaba al apoyarla: si se corre, de nuevo)
  let gone = false;
  const zones = (fx.zoneOf ??= new Map());
  zones.get(npc)?.cancel();
  const z = { cancel: () => { gone = true; } };
  zones.set(npc, z);
  fx.run(() => {
    const t = fx.time.value - born;
    mesh.position.copy(npc.position).setY(npc.position.y + 0.04);   // (sale de él: lo sigue)
    if (draped.distanceToSquared(mesh.position) > 0.04) { draped.copy(mesh.position); drapeZone(fx, mesh, npc); }
    const prog = Math.min(t / windup, 1);
    mat.uniforms.uProg.value = prog;
    const out = t < windup + active ? Math.min(t / 0.12, 1) : Math.max(1 - (t - windup - active) / 0.2, 0);
    mat.uniforms.uFade.value = A.radius ? Math.min(t / 0.12, 1) * Math.max(1 - Math.max(t - windup, 0) / 0.08, 0) : out * (prog >= 1 && t < windup + 0.1 ? 1.6 : 1);   // (la del piso se apaga al estallar, que no lo tape)
    if (gone || t > windup + active + 0.2 || npc.down) { mesh.removeFromParent(); geo.dispose(); mat.dispose(); wallGeo.dispose(); wallMat.dispose(); fists?.geometry.dispose(); fists?.material.dispose(); if (zones.get(npc) === z) zones.delete(npc); return false; }
    return true;
  });
}
// --- FG2, ticket 2 (Gabi, 2026-12-12): la lanza avisa y deja estela ---------------------------------------------------
const AIR = [0.8, 0.82, 0.85], TRAIL = { LIFE: 0.35, MAX: 48, WIDTH: 0.16, BLADE: 0.75 };
/** Bruma sin color; si el que pega está quemando un metal, con un poco del suyo (el cobre no: esconde). */
function swingTint(npc) {
  const m = (npc?.burning ?? []).find((x) => METALS[x] && x !== 'copper');
  return m ? AIR.map((v, i) => v * 0.5 + METALS[m].color[i] * 0.5) : AIR;
}
const ribbonMat = (tint) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(...tint) }, uTime: { value: 0 } },
  vertexShader: 'attribute vec2 aTrail; varying vec2 vT; varying vec3 vP; void main() { vT = aTrail; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uTime; varying vec2 vT; varying vec3 vP;
    float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.0), f.x), f.y), f.z); }
    void main() {
      float mist = 0.6 * n3(vP * 5.0 + vec3(0.0, -uTime * 1.5, 0.0)) + 0.4 * n3(vP * 12.0);
      float side = smoothstep(0.0, 0.35, vT.y) * smoothstep(1.0, 0.8, vT.y);   // (los dos bordes, deshechos)
      gl_FragColor = vec4(uColor, 0.5 * vT.x * vT.x * side * smoothstep(0.15, 0.7, mist));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
/** Un golpe de lanza: en la carga la punta brilla cada vez más (con un chispazo justo antes: cubrite o esquivá) y al pegar
 *  deja una estela de bruma de 0,35 s: en el barrido, la media luna que corta la hoja; en la estocada y la embestida, una
 *  línea por donde pinchó. Con unas hebras de viento. Desarmado pega con los puños: nada. */
function spearSwing(fx, e) {
  const npc = e.npc, sp = npc?.spear;
  if (!sp?.group.visible || !e.shape) return;
  const sweep = !!e.shape.arc, tint = swingTint(npc), born = fx.time.value, windup = Math.max(e.windup, 0.05), active = e.active ?? 0.15;
  const from = windup * (sweep ? 0.82 : 0.9), to = windup + active + 0.12;
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(TRAIL.MAX * 6), uv = new Float32Array(TRAIL.MAX * 4), idx = [];
  for (let i = 0; i < TRAIL.MAX - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aTrail', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, ribbonMat(tint)); mesh.frustumCulled = false; mesh.renderOrder = 5; fx.scene.add(mesh);
  const samples = [], axis = new THREE.Vector3(), side = new THREE.Vector3(), eye = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let warned = false, winds = 0, landed = false, cut = false;
  const z = {}; (fx.swings ??= new Map()).set(npc, z);
  const glow = (k) => { if (fx.swings.get(npc) === z) sp.head.material.emissive.setRGB(0.95 * k, 0.97 * k, 1 * k); };
  fx.run(() => {
    const now = fx.time.value, t = now - born;
    cut ||= npc.down || !sp.group.visible || npc.attack?.kind !== e.kind || fx.swings.get(npc) !== z;
    axis.set(0, 1, 0).applyQuaternion(sp.group.quaternion);
    const tip = sp.group.position.clone().addScaledVector(axis, sp.length);
    glow(cut ? 0 : t < windup ? 0.12 + 0.75 * (t / windup) ** 3 : Math.max(1 - (t - windup) / (active + 0.15), 0));
    if (!cut && !warned && t >= windup - 0.2) { warned = true; fx.crash.glint(fx.spawn, tip.clone(), [1, 1, 1], 0.45, 3); }
    if (!cut && t >= from && t <= to) {
      const last = samples[samples.length - 1];
      if (!last || last.tip.distanceTo(tip) > 0.03) samples.push({ tip, in: tip.clone().addScaledVector(axis, -TRAIL.BLADE), t: now });
      if (samples.length > TRAIL.MAX) samples.shift();
      if (last && t >= windup && winds < 3 && t >= windup + winds * active / 3) {   // (el viento, hacia donde va la punta)
        winds++;
        const way = tip.clone().sub(last.tip); if (way.lengthSq() < 1e-5) way.copy(e.dir);
        fx.smoke.streaks({ at: tip.clone(), dir: way.normalize(), color: tint.map((v) => v * 0.35), count: 4, speed: 5, spread: 0.35, life: 0.3, length: 0.8, width: 0.01 });
      }
    }
    if (!cut && !landed && e.shape.step && t >= windup + active) {   // (la embestida: el polvo donde apoya)
      landed = true;
      fx.smoke.puff({ at: lift(npc.position, 0.1), color: [0.42, 0.38, 0.34], size: 0.4, density: 0.3, life: 0.7, spread: 0.5, count: 4 });
    }
    while (samples.length && now - samples[0].t > TRAIL.LIFE) samples.shift();
    const n = samples.length;
    for (let i = 0; i < n; i++) {
      const s = samples[i], fade = 1 - (now - s.t) / TRAIL.LIFE;
      if (sweep) { a.copy(s.in); b.copy(s.tip); } else {   // (la punta va derecho: una cinta que mira a la cámara)
        side.copy(samples[Math.min(i + 1, n - 1)].tip).sub(samples[Math.max(i - 1, 0)].tip);
        if (side.lengthSq() < 1e-6) side.copy(e.dir);
        side.cross(eye.copy(fx.camera.position).sub(s.tip)).normalize().multiplyScalar(TRAIL.WIDTH * (1.4 - 0.6 * fade));
        a.copy(s.tip).sub(side); b.copy(s.tip).add(side);
      }
      a.toArray(pos, i * 6); b.toArray(pos, i * 6 + 3);
      uv[i * 4] = uv[i * 4 + 2] = fade; uv[i * 4 + 1] = 0; uv[i * 4 + 3] = 1;
    }
    geo.attributes.position.needsUpdate = geo.attributes.aTrail.needsUpdate = true;
    geo.setDrawRange(0, Math.max(n - 1, 0) * 6);
    mesh.material.uniforms.uTime.value = now;
    if ((cut || t > to) && !n) {
      glow(0); mesh.removeFromParent(); geo.dispose(); mesh.material.dispose();
      if (fx.swings.get(npc) === z) fx.swings.delete(npc);
      return false;
    }
    return true;
  });
}
// --- G26 (Gabi, 2026-12-18): el arma del koloss -------------------------------------------------------------------------
// Al tirar el golpe, una cinta de polvo entre la guarda y la punta que se deshace en ceniza, con un filo rojizo en el borde de afuera
// (la punta) y en lo más nuevo; el polvo se suelta de la punta mientras corta. Si te pega, sangre: un soplo rojo oscuro, gotas que
// salen para donde iba el golpe y caen, y unas salpicaduras finas.
const BLADE = { LIFE: 0.45, MAX: 56, DUST: [0.5, 0.45, 0.39], EDGE: [0.62, 0.1, 0.06], RED: 0.8 };
const BLOOD = { MIST: [0.3, 0.02, 0.02], DROP: [0.34, 0.015, 0.012], DROPS: 10, STREAKS: 7 };
const bladeMat = () => new THREE.ShaderMaterial({
  uniforms: { uDust: { value: new THREE.Color(...BLADE.DUST) }, uEdge: { value: new THREE.Color(...BLADE.EDGE) }, uTime: { value: 0 }, uRed: { value: BLADE.RED } },
  vertexShader: 'attribute vec2 aTrail; varying vec2 vT; varying vec3 vP; void main() { vT = aTrail; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uDust, uEdge; uniform float uTime, uRed; varying vec2 vT; varying vec3 vP;
    float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.0), f.x), f.y), f.z); }
    void main() {
      float dust = 0.55 * n3(vP * 4.0 + vec3(0.0, -uTime * 1.2, 0.0)) + 0.45 * n3(vP * 11.0 + uTime * 0.6);
      float side = smoothstep(0.0, 0.3, vT.y) * smoothstep(1.0, 0.88, vT.y);              // (cerca de la mano casi nada; la punta, deshecha)
      float edge = smoothstep(0.62, 0.9, vT.y) * smoothstep(1.0, 0.9, vT.y) * vT.x;       // el filo: el borde de afuera, en lo más nuevo
      float a = vT.x * vT.x * side * smoothstep(0.2, 0.75, dust);
      vec3 col = mix(uDust * (0.75 + 0.5 * dust), uEdge, clamp(edge * uRed * 1.6, 0.0, 1.0));
      gl_FragColor = vec4(col, 0.55 * a + 0.25 * edge * uRed * smoothstep(0.3, 0.7, dust));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
function bladeSwing(fx, e) {
  const npc = e.npc, w = npc?.man?.weapon;
  if (!w || !e.shape) return;
  const born = fx.time.value, windup = Math.max(e.windup, 0.05), active = e.active ?? 0.15;
  const from = windup * 0.7, to = windup + active + 0.15;
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(BLADE.MAX * 6), uv = new Float32Array(BLADE.MAX * 4), idx = [];
  for (let i = 0; i < BLADE.MAX - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aTrail', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geo, bladeMat()); mesh.frustumCulled = false; mesh.renderOrder = 5; fx.scene.add(mesh);
  const samples = [];
  let cut = false, puffs = 0;
  fx.run(() => {
    const now = fx.time.value, t = now - born;
    cut ||= npc.down || npc.attack?.kind !== e.kind || npc.man?.weapon !== w;
    if (!cut && t >= from && t <= to) {
      const last = samples[samples.length - 1];
      if (!last || last.tip.distanceTo(w.tip) > 0.04) samples.push({ tip: w.tip.clone(), in: w.hilt.clone(), t: now });
      if (samples.length > BLADE.MAX) samples.shift();
      if (last && t >= windup - 0.05 && puffs < 4 && t >= windup - 0.05 + puffs * (active + 0.1) / 4) {   // (el polvo que se suelta de la punta)
        puffs++;
        fx.smoke.puff({ at: w.tip.clone(), color: BLADE.DUST, size: 0.35, density: 0.22, life: 0.8, spread: 0.3, count: 2, drift: w.tip.clone().sub(last.tip).multiplyScalar(4) });
      }
    }
    while (samples.length && now - samples[0].t > BLADE.LIFE) samples.shift();
    const n = samples.length;
    for (let i = 0; i < n; i++) {
      const sm = samples[i], fade = 1 - (now - sm.t) / BLADE.LIFE;
      sm.in.toArray(pos, i * 6); sm.tip.toArray(pos, i * 6 + 3);
      uv[i * 4] = uv[i * 4 + 2] = fade; uv[i * 4 + 1] = 0; uv[i * 4 + 3] = 1;
    }
    geo.attributes.position.needsUpdate = geo.attributes.aTrail.needsUpdate = true;
    geo.setDrawRange(0, Math.max(n - 1, 0) * 6);
    mesh.material.uniforms.uTime.value = now;
    if ((cut || t > to) && !n) { mesh.removeFromParent(); geo.dispose(); mesh.material.dispose(); return false; }
    return true;
  });
}
/** La sangre de un tajo del koloss, donde te pega, saliendo para donde iba el golpe. */
function blood(fx, e) {
  const at = fx.chestAt().clone(), way = at.clone().sub(e.attacker.position).setY(0).normalize();
  const big = THREE.MathUtils.clamp((e.damage ?? 20) / 25, 0.6, 1.4);
  fx.smoke.puff({ at: at.clone().addScaledVector(way, 0.2), color: BLOOD.MIST, size: 0.35 * big, density: 0.45, life: 0.6, spread: 0.25, count: 3, drift: way.clone().multiplyScalar(1.2) });
  fx.smoke.streaks({ at, dir: way.clone().setY(0.25).normalize(), color: BLOOD.DROP, count: BLOOD.STREAKS, speed: 6, spread: 0.5, life: 0.22, length: 0.35, width: 0.012 });
  fx.crash.debris(at, way.clone().setY(0.4).normalize(), fx.player.position.y, Math.round(BLOOD.DROPS * big), BLOOD.DROP);
}
/** Un golpe de cerca de alguien que quema un metal (los alománticos pegan sin carga): un soplo de bruma de ese color. */
function metalBlow(fx, e) {
  const who = e.attacker, m = (who?.burning ?? []).find((x) => METALS[x] && x !== 'copper');
  if (!m || !who.position || who.position.distanceTo(fx.player.position) > 3.5) return;
  const at = fx.chestAt().clone(), way = at.clone().sub(who.position).setY(0).normalize();
  fx.smoke.puff({ at: at.addScaledVector(way, -0.45), color: METALS[m].color, size: 0.55, density: 0.6, life: 0.8, spread: 0.6, drift: way.multiplyScalar(0.8).setY(0.3), count: 7 });
}
// --- FG2, ticket 4 (Gabi, 2026-12-12): el golpe al piso del koloss ------------------------------------------------------
const DUST = [0.46, 0.4, 0.34], DUST_DARK = [0.2, 0.17, 0.15];
/** Los puños contra el piso: estalla el polvo, saltan cascotes, la bruma sale corrida hasta el borde de la zona, se abren
 *  grietas y tiembla la cámara (más cuanto más cerca). */
function slamBlast(fx, npc, e) {
  const feet = npc.position.clone(), R = e.shape.radius;
  const at = feet.clone().addScaledVector(e.dir, R * 0.22), low = lift(at, 0.2);
  // (el piso roto, ground-break.js: según de qué sea; el polvo y los cascotes, de su color)
  const DUST = broken(fx).slam(at, R * 0.95, fx.time.value, npc.fury >= 1);
  fx.onSlam?.(at, R);
  fx.crash.flash(fx.spawn, low, 1.9);
  for (let i = 0; i < 3; i++) fx.crash.debris(low, UP, feet.y, 24, DUST);
  wave(fx, low, R * 1.15, 0.07, 0.45, 0, 0.5);
  ground(fx, feet, R * 1.1, DUST, 0.75, 0.6);
  after(fx, 0.09, () => ground(fx, feet, R * 1.5, [0.7, 0.72, 0.75], 0.4, 0.9));   // (y la bruma del lugar, empujada)
  cloud(fx, lift(at, 0.6), 2.4, DUST, 0.9, 2.6, 12, 2.8);
  cloud(fx, lift(at, 0.4), 1.8, DUST_DARK, 0.9, 1.9, 7, 1.8);
  for (let i = 0; i < 5; i++) puff(fx, lift(at, 0.5 + 0.5 * i), 2.1, DUST, 0.85, 2, new THREE.Vector3((Math.random() - 0.5) * 1.6, 4.6 - 0.6 * i, (Math.random() - 0.5) * 1.2), 0.03 * i);
  for (let i = 0; i < 12; i++) {   // (la tierra que salta en corona)
    const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
    fx.smoke.streaks({ at: low.clone(), dir: new THREE.Vector3(Math.cos(a), 0.7 + Math.random() * 0.7, Math.sin(a)).normalize(), color: DUST, count: 5, speed: 13, spread: 0.2, life: 0.5, length: 0.8, width: 0.025 });
  }
  const near = THREE.MathUtils.clamp(1 - (feet.distanceTo(fx.player.position) - R) / 14, 0, 1);
  if (near > 0) fx.player.kick?.(0.45 * near, 0.75);
}
/** El piso que se rompe (ground-break.js), uno solo, y que se actualice mientras haya algo. */
function broken(fx) {
  fx.broken ??= createGroundBreak({ scene: fx.scene, cast: fx.coins.castWorld, paved: fx.paved });
  if (!fx.breaking) { fx.breaking = true; fx.run(() => { fx.broken.update(fx.time.value); return (fx.breaking = fx.broken.count > 0); }); }
  return fx.broken;
}
// --- LG2, ticket 4 (Gabi, 2026-12-15): las pisadas del koloss ---------------------------------------------------------------
/** Cada vez que apoya un pie: un poco de polvo del color del piso, la huella (ground-break.js, según el piso y su tamaño), piedritas si es
 *  grande y corre, y desde los 2 m un temblor que crece hasta su máximo a los 3 m. Corriendo, todo más fuerte. */
function steps(fx, npc) {
  const s = (npc.steps ??= { L: { armed: false, low: Infinity }, R: { armed: false, low: Infinity }, last: npc.position.clone(), speed: 0, t: fx.time.value });
  const now = fx.time.value, dt = Math.max(now - s.t, 1e-3); s.t = now;
  s.speed += (npc.position.distanceTo(s.last) / dt - s.speed) * Math.min(dt * 8, 1); s.last.copy(npc.position);
  if (npc.down || dt > 0.2) return;
  const tall = npc.height ?? 2.5, J = npc.man.joints;
  for (const side of ['L', 'R']) {
    const f = s[side], h = J['toe' + side].y - npc.position.y;
    f.low = Math.min(f.low + dt * 0.02, h);   // (lo más bajo que llega: el piso para ese pie)
    if (h > f.low + 0.035 * tall) f.armed = true;
    else if (f.armed && h < f.low + 0.012 * tall) { f.armed = false; if (s.speed > 0.3) stomp(fx, npc, side, tall); }
  }
}
function stomp(fx, npc, side, tall) {
  const J = npc.man.joints, toe = J['toe' + side], ankle = J['ankle' + side];
  const at = ankle.clone().lerp(toe, 0.45); at.y = floorUnder(fx, at, 0.6);
  const dir = toe.clone().sub(ankle).setY(0); if (dir.lengthSq() < 1e-6) dir.copy(npc.heading ?? new THREE.Vector3(0, 0, 1));
  const run = THREE.MathUtils.clamp((npc.steps.speed - 1) / 2, 0, 1), big = THREE.MathUtils.clamp((tall - 2) / 1, 0, 1);
  const DUST = broken(fx).print(at, dir, tall, side === 'L' ? 1 : -1, fx.time.value);
  // el polvo: poco, bajo, que se abre a los costados y se asienta
  const n = 2 + Math.round(run * 2);
  for (let i = 0; i < n; i++) fx.smoke.puff({ at: lift(at, 0.04).add(around(0.05 * tall)), color: DUST, size: (0.1 + 0.05 * run) * tall, density: 0.22 + 0.18 * run, life: 1 + 0.5 * Math.random(),
    drift: around(0.25 + 0.5 * run).setY(0.08 + 0.12 * run), count: 1 });
  if (tall > 2.2 && run > 0.3) fx.smoke.streaks({ at: lift(at, 0.03), dir: new THREE.Vector3(0, 1, 0), color: DUST, count: 2 + Math.round(4 * big * run), speed: 2 + 2 * run, spread: 0.9, life: 0.35, length: 0.08, width: 0.012 });
  if (big > 0) {   // el temblor: desde los 2 m, el máximo a los 3, más cerca más fuerte
    const near = THREE.MathUtils.clamp(1 - at.distanceTo(fx.player.position) / (6 + 6 * big), 0, 1);
    if (near > 0) fx.player.kick?.(big * (0.05 + 0.06 * run) * near, 0.22);
  }
}
// --- LG2, ticket 5 (Gabi, 2026-12-15): la caída al morir ---------------------------------------------------------------------
const THUD_AT = 0.58;   // (s desde que muere hasta que el cuerpo pega en el piso: la caída de stickman.js, DEAD)
/** Cuando el cuerpo pega en el piso: polvo a lo largo del cuerpo, el piso que se hunde o se raja debajo (ground-break.js, más chico que
 *  el golpe al suelo), piedritas y, desde los 2 m, un temblor que llega al máximo a los 3 m, más fuerte que una pisada. */
// --- FG10 (Gabi, 2026-12-17): resbalando por la pared -----------------------------------------------------------------------
/** Hasta que exista correr por la pared (FL13, Lucho; F45, Fabri), va sobre el resbalar pegada a una pared (controller: contact,
 *  wallSlide) y el salto hacia afuera (kickWall). Raspando: polvo y ceniza que saltan de la pared a la altura de pies y manos; detrás
 *  queda una estela corta de polvo y, de noche con bruma, de bruma que se arremolina. Al saltar: un golpe de polvo grande con
 *  piedritas. Que se lea de lejos y nunca tape la vista: todo sale hacia afuera de la pared y para abajo. En baja, nada. */
export const WALL_FX = { EVERY: 0.09, TRAIL_EVERY: 0.16, MIST: [0.3, 0.32, 0.36], BURST: 14 };
function wallSlide(fx, dt) {
  const ctl = fx.player?.ctl;
  if (!ctl || fx.quality?.set?.name?.startsWith('low')) return;
  const st = (fx.wall ??= { t: 0, trail: 0, kick: false });
  const c = ctl.wallSlide ? ctl.contact : null, kick = !!ctl.kickWall;
  if (c) {
    const n = c.normal, at = c.point.clone(), speed = Math.max(-ctl.velocity.y, 0), k = THREE.MathUtils.clamp(speed / 6, 0.3, 1);
    st.t -= dt; st.trail -= dt;
    if (st.t <= 0) {   // (raspa: a la altura de los pies y de las manos, sale de la pared y cae)
      st.t = WALL_FX.EVERY;
      for (const h of [0.1, 1.5]) {
        const p = at.clone().setY(ctl.position.y + h).addScaledVector(n, 0.08).add(around(0.15));
        fx.smoke.puff({ at: p, color: Math.random() < 0.5 ? DUST : DUST_DARK, size: 0.35 + 0.25 * k, density: 0.5 + 0.2 * k, life: 0.9 + 0.5 * Math.random(),   // (Gabi: que se lea de lejos)
          drift: n.clone().multiplyScalar(0.6 + 0.8 * Math.random()).setY(-0.4 - 0.4 * k), count: 1 });
      }
      if (Math.random() < 0.5) fx.smoke.streaks({ at: at.clone().setY(ctl.position.y + 0.1).addScaledVector(n, 0.05), dir: n.clone().setY(-0.6).normalize(), color: DUST_DARK,
        count: 2, speed: 1.5 + 1.5 * k, spread: 0.7, life: 0.3, length: 0.06, width: 0.01 });
    }
    if (st.trail <= 0) {   // (la estela: lo que queda arriba, donde ya pasaste)
      st.trail = WALL_FX.TRAIL_EVERY;
      const p = at.clone().setY(ctl.position.y + 1.2).addScaledVector(n, 0.2);
      fx.smoke.puff({ at: p, color: DUST_DARK, size: 0.8, density: 0.32, life: 1.8, drift: n.clone().multiplyScalar(0.25).setY(0.1), count: 1 });
      if (paint.mist.value > 0) {   // (de noche con bruma: se arremolina al pasar)
        const swirl = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)).multiplyScalar(Math.random() < 0.5 ? 1 : -1);
        fx.smoke.puff({ at: p.clone().addScaledVector(n, 0.3), color: WALL_FX.MIST, size: 0.9, density: 0.3, life: 2.2, drift: swirl.multiplyScalar(1.2).addScaledVector(n, 0.5).setY(0.3), count: 1 });
      }
    }
  }
  if (kick && !st.kick) {   // (salta hacia afuera: el golpe de polvo grande, con piedritas)
    const n = ctl.kickWall, at = ctl.position.clone().addScaledVector(n, -0.35); at.y += 0.4;
    // (Gabi, 2026-12-18: más realista: el polvo sale de la marca del pie en la pared, poco hacia afuera, y cae; nada en círculo)
    const side = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)), foot = at.clone().addScaledVector(n, -0.1);
    for (let i = 0; i < WALL_FX.BURST; i++) {
      const p = foot.clone().addScaledVector(side, (Math.random() - 0.5) * 0.5).setY(foot.y + (Math.random() - 0.5) * 0.4);
      fx.smoke.puff({ at: p, color: Math.random() < 0.6 ? DUST : DUST_DARK, size: 0.3 + 0.35 * Math.random(), density: 0.45 + 0.15 * Math.random(), life: 1 + 0.8 * Math.random(),
        drift: n.clone().multiplyScalar(0.3 + 0.9 * Math.random()).addScaledVector(side, (Math.random() - 0.5) * 0.8).setY(-0.5 - 0.7 * Math.random()), count: 1 });
    }
    fx.smoke.streaks({ at: foot, dir: n.clone().setY(-0.8).normalize(), color: DUST_DARK, count: 7, speed: 2.5, spread: 0.6, life: 0.5, length: 0.05, width: 0.012 });
    if (paint.mist.value > 0) fx.smoke.puff({ at: foot, color: WALL_FX.MIST, size: 1, density: 0.3, life: 2.2, drift: n.clone().multiplyScalar(0.5).setY(0.1), count: 1 });
  }
  st.kick = kick;
}
// --- FG8 (Gabi, 2026-12-17): el aterrizaje fuerte --------------------------------------------------------------------------
/** Cayendo a más de FROM m/s: un anillo de polvo y ceniza que corre por el piso, una nube baja y un temblor de cámara (además
 *  del golpe de cámara de feel-tuning, LAND). Todo crece con la velocidad, hasta TO. */
export const HARD_LANDING = { FROM: 10, TO: 22, RING: [2.2, 6], SHAKE: [0.1, 0.32] };
function landing(fx) {
  const ctl = fx.player?.ctl;
  if (!ctl) return;
  const st = (fx.landed ??= { floor: true, vy: 0 });
  if (ctl.onFloor && !st.floor && !ctl.swimming && -st.vy > HARD_LANDING.FROM) {
    const k = THREE.MathUtils.clamp((-st.vy - HARD_LANDING.FROM) / (HARD_LANDING.TO - HARD_LANDING.FROM), 0, 1), L = THREE.MathUtils.lerp;
    const feet = ctl.position.clone(); feet.y = ctl.groundAt(feet.x, feet.z);
    const R = L(...HARD_LANDING.RING, k);
    ground(fx, feet, R, DUST, 0.45 + 0.25 * k, 0.5 + 0.2 * k);
    for (let i = 0; i < 8; i++) {   // (la ceniza que se levanta alrededor)
      const a = i / 8 * Math.PI * 2 + Math.random() * 0.5, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      fx.smoke.puff({ at: feet.clone().addScaledVector(out, 0.4).setY(feet.y + 0.15), color: i % 2 ? DUST : DUST_DARK, size: 0.5 + 0.5 * k, density: 0.45,
        life: 1.2 + 0.6 * Math.random(), drift: out.multiplyScalar(1.5 + 2.5 * k).setY(0.4), count: 1 });
    }
    fx.player.kick?.(L(...HARD_LANDING.SHAKE, k), 0.4);
  }
  st.floor = ctl.onFloor; st.vy = ctl.velocity.y;
}
function thud(fx, npc) {
  const now = fx.time.value;
  const J = npc.man.joints, tall = npc.height ?? 2.5, big = THREE.MathUtils.clamp((tall - 2) / 1, 0, 1);
  const hips = J.pelvis.clone(), head = J.head.clone(), mid = hips.clone().lerp(head, 0.4);
  mid.y = floorUnder(fx, mid, 1);
  const DUST = broken(fx).slam(mid, 0.55 * tall, now, false, 0.35 + 0.25 * big);
  const side = new THREE.Vector3().subVectors(head, hips).setY(0).normalize(); side.set(-side.z, 0, side.x);
  for (let i = 0; i <= 6; i++) {   // (a lo largo del cuerpo, de los pies a la cabeza, y sale para los dos costados)
    const p = hips.clone().lerp(head, i / 6 * 1.4 - 0.4); p.y = floorUnder(fx, p, 1) + 0.1;
    for (const s of [1, -1]) fx.smoke.puff({ at: p.clone().addScaledVector(side, s * 0.2 * tall), color: DUST, size: 0.3 * tall, density: 0.55, life: 1.8 + 0.7 * Math.random(),
      drift: side.clone().multiplyScalar(s * (0.9 + 0.8 * big) * (0.7 + 0.6 * Math.random())).setY(0.3), count: 1 });
  }
  ground(fx, mid, 0.9 * tall, DUST, 0.5, 0.6);
  cloud(fx, lift(mid, 0.2), 0.45 * tall, DUST, 0.55, 1.8, 5, 1.2);
  if (tall > 1.8) fx.smoke.streaks({ at: lift(mid, 0.05), dir: new THREE.Vector3(0, 1, 0), color: DUST, count: 4 + Math.round(8 * big), speed: 3 + 2 * big, spread: 1, life: 0.45, length: 0.1, width: 0.015 });
  if (big > 0) {
    const near = THREE.MathUtils.clamp(1 - mid.distanceTo(fx.player.position) / (8 + 6 * big), 0, 1);
    if (near > 0) fx.player.kick?.(big * 0.2 * near, 0.4);
  }
}
// --- LG2, ticket 2 (Gabi, 2026-12-14): la furia del koloss -----------------------------------------------------------------
/** La furia se ve en la piel, que se desgarra de a poco con los segundos de pelea (koloss-skin.js). Acá, solo el momento en que llega al
 *  máximo: una onda de polvo desde los pies y un temblor corto. */
function frenzied(fx, npc) {
  const set = (fx.raging ??= new Set());
  if (npc.fury < 1 || npc.down) { if (npc.fury < 0.9 || npc.down) set.delete(npc); return; }
  if (set.has(npc)) return;
  set.add(npc);
  ground(fx, npc.position.clone(), (npc.height ?? 2.5) * 1.5, DUST, 0.6, 0.55);
  const near = THREE.MathUtils.clamp(1 - npc.position.distanceTo(fx.player.position) / 16, 0, 1);
  if (near > 0) fx.player.kick?.(0.22 * near, 0.5);
}
// --- LG2, ticket 3 (Gabi, 2026-12-14): queda abierto después de pegar (recibe ×1,5) ---------------------------------------
const BREATH = [0.86, 0.88, 0.92], SILVER = [0.85, 0.9, 1];
const gaping = (npc, dead = false) => npc.kind === 'koloss' && (dead || !npc.down) && npc.attack?.phase === 'recover';
/** Larga el aire por la boca, doblado: la señal de que te toca a vos. (Gabi: sin marcas blancas en la piel.) */
function opening(fx, npc) {
  const z = { wound: 0, at: new THREE.Vector3(), flash: 0 }, tall = npc.height ?? 2.5, J = npc.man.joints;
  fx.opened.set(npc, z);
  const way = npc.heading.clone().setY(0).normalize();
  for (let i = 0; i < 7; i++) after(fx, 0.05 + 0.045 * i, () => {   // (el bufido: un chorro de vapor, hacia adelante y abajo)
    if (npc.down) return;
    fx.smoke.puff({ at: J.head.clone().addScaledVector(way, 0.09 * tall), color: BREATH, size: 0.07 * tall + 0.02 * i, density: 0.5 - 0.04 * i, life: 0.8, drift: way.clone().multiplyScalar(2.6 - 0.2 * i).setY(-0.5).add(around(0.35)), count: 2 });
  });
  let last = fx.time.value;
  fx.run(() => {
    const now = fx.time.value, dt = now - last, u = npc.man.body?.material.userData;
    last = now;
    z.wound = Math.max(z.wound - dt / 0.9, 0);
    if (u) {
      const c = J.chest ?? J.neck;   // (sigue al pecho: al pegarle se endereza)
      u.wound.value.set(c.x + z.at.x, c.y + z.at.y, c.z + z.at.z, Math.min(z.wound * 1.6, 1));
    }
    if (!gaping(npc) && z.wound <= 0) { fx.opened.delete(npc); return false; }
    return true;
  });
}
/** Le pegaste en la ventana: chispazo más grande, la carne que se le abre ahí un momento y polvo oscuro que salta para atrás. */
function openHit(fx, { npc, impulse, kind, point }) {
  const z = fx.opened.get(npc), r = npc.radius ?? 0.4, tall = npc.height ?? 2.5, way = impulse.clone().setY(0);
  if (way.lengthSq() < 1e-4) way.subVectors(npc.position, fx.player.position).setY(0);
  way.normalize();
  const at = point?.clone() ?? npc.man.joints.chest?.clone() ?? lift(npc.position, tall * 0.5);
  if (!point) at.addScaledVector(way, -r * (tall / 1.8));
  z.at.copy(at).sub(npc.man.joints.chest ?? npc.man.joints.neck); z.wound = 1;
  const coin = kind === 'coin', s = coin ? 0.6 : 1;
  fx.crash.glint(fx.spawn, at, SILVER, 0.85 * s, coin ? 5 : 7);
  fx.smoke.streaks({ at: at.clone(), dir: way.clone().setY(0.35).normalize(), color: DUST_DARK, count: coin ? 6 : 14, speed: 7, spread: 0.7, life: 0.35, length: 0.5, width: 0.03 });
  if (!coin) for (let i = 0; i < 3; i++) puff(fx, at.clone().addScaledVector(way, 0.25 * i), 0.5 + 0.15 * i, DUST_DARK, 0.6, 0.7, way.clone().multiplyScalar(2.2).setY(0.5), 0.02 * i);
}
/** Espera a que se llene la zona: si el golpe no se cortó, estalla. */
function slamWatch(fx, e) {
  if (!e.shape?.radius) return;
  const born = fx.time.value;
  let off = false;
  (fx.slams ??= new Map()).set(e.npc, () => { off = true; });
  fx.run(() => {
    if (off || e.npc.down) return false;
    if (fx.time.value - born < e.windup) return true;
    slamBlast(fx, e.npc, e);
    return false;
  });
}
// --- FG2, ticket 3 (Gabi, 2026-12-12): el golpe contra tu guardia -----------------------------------------------------
const CLASH = [1, 0.55, 0.2], CLASH_WHITE = [1, 0.95, 0.82], CLASH_RED = [1, 0.26, 0.1], DARK_MIST = [0.16, 0.14, 0.14];
/** Dónde choca: la punta de su lanza si está cerca tuyo; si no, delante de tu pecho, de su lado. */
function clashPoint(fx, who, toward) {
  const chest = fx.chestAt().clone(), front = chest.clone().addScaledVector(toward, 0.5), sp = who?.spear;
  if (!sp?.group.visible) return front;
  const tip = new THREE.Vector3(0, sp.length, 0).applyQuaternion(sp.group.quaternion).add(sp.group.position);
  const off = tip.sub(chest);
  if (off.length() > 1.2) return front;
  const ahead = off.dot(toward);
  if (ahead < 0.35) off.addScaledVector(toward, 0.35 - ahead);   // (nunca adentro del cuerpo)
  return chest.add(off);
}
/** Cubrirse: chispas cortas y apagadas, aguantaste. Parry: destello, lluvia de chispas hacia él y una onda fina: el premio.
 *  Guardia rota: golpe seco, chispas rojizas hacia vos, bruma oscura y un temblor más. Sin arma de metal, polvo. */
function guardClash(fx, kind, who) {
  const toward = who?.position ? who.position.clone().sub(fx.player.position).setY(0) : new THREE.Vector3(-Math.sin(fx.player.look.y), 0, -Math.cos(fx.player.look.y));
  if (toward.lengthSq() < 1e-4) toward.set(0, 0, 1);
  toward.normalize();
  const at = clashPoint(fx, who, toward), steel = who?.isArmed?.() === true && !who.heavy, back = toward.clone().negate();
  const sparks = (dir, color, count, speed, spread, life, width = 0.014) => fx.smoke.streaks({ at: at.clone(), dir: dir.clone().normalize(), color, count, speed, spread, life, length: 0.7, width });
  const high = (d, y) => d.clone().setY(y);
  if (kind === 'blocked') {
    if (steel) { fx.crash.glint(fx.spawn, at, CLASH, 0.75, 4); sparks(high(toward, 0.7), CLASH, 18, 8, 1.2, 0.35, 0.018); }
    else cloud(fx, at, 1.5, DUST, 0.8, 0.9, 7, 2.6);   // (a los costados, que el cuerpo no lo tape)
    puff(fx, at, steel ? 0.5 : 0.9, DUST, steel ? 0.3 : 0.55, 0.5, back.multiplyScalar(0.6));
  } else if (kind === 'parry') {
    fx.crash.glint(fx.spawn, at, [1, 1, 1], 1.9, 10);
    wave(fx, at, 1.5, 0.04, 0.28);
    if (steel) {
      sparks(high(toward, 0.35), CLASH_WHITE, 26, 13, 0.65, 0.42, 0.018);
      sparks(high(toward, 0.9), CLASH, 18, 8, 1.1, 0.5);
    } else cloud(fx, at, 1.6, DUST, 0.85, 1, 8, 3);
    puff(fx, at, 0.8, AIR, 0.3, 0.6, toward.clone().multiplyScalar(2));
  } else {
    fx.crash.glint(fx.spawn, at, CLASH_RED, 1.2, 6);
    if (steel) sparks(high(back, 0.3), CLASH_RED, 20, 9, 0.9, 0.35, 0.018);
    cloud(fx, at, 1.3, DARK_MIST, 0.9, 1.1, 7, 2);
    fx.player.kick?.(0.14, 0.3, back);
  }
}
// --- FG2, ticket 4 (Gabi, 2026-12-12): el golpe que te entra ------------------------------------------------------------
const BLOW_GLINT = [1, 0.72, 0.55];
const SLASH_GEO = new THREE.PlaneGeometry(1, 1);
const slashMat = () => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(...BLOW_GLINT) }, uT: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uT; varying vec2 vUv;
    void main() {
      float x = vUv.x, y = abs(vUv.y - 0.5 - 0.22 * (4.0 * x * (1.0 - x) - 0.5)) * 2.0;   // (apenas curvo)
      float thick = 0.34 * pow(4.0 * x * (1.0 - x), 0.8) * (1.0 - 0.6 * uT);
      float line = 1.0 - smoothstep(0.0, max(thick, 0.001), y);
      float run = smoothstep(uT * 3.2, uT * 3.2 - 0.25, x) * smoothstep(uT * 1.6 - 0.75, uT * 1.6 - 0.35, x);   // (corre para donde va la lanza)
      gl_FragColor = vec4(mix(uColor, vec3(1.0), line * 0.5), line * run * (1.0 - uT * uT));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
/** Por dónde entró y cómo: la estocada y la embestida sacan el polvo por la espalda; el barrido cruza un tajo a la cintura;
 *  el puño del koloss es una nube, una onda y un temblor más. Más grande cuanto más daño. El golpe al piso ya estalla solo.
 *  false: no es un golpe con forma (monedas, puños, alománticos): queda el chispazo de siempre. */
function bodyBlow(fx, e) {
  const who = e.attacker, kind = who?.attack?.kind;
  if (kind === 'slam') return true;
  if (!who?.position || !['thrust', 'lunge', 'sweep', 'smash'].includes(kind)) return false;
  const toward = who.position.clone().sub(fx.player.position).setY(0);
  if (toward.lengthSq() < 1e-4) toward.set(0, 0, 1);
  toward.normalize();
  const through = toward.clone().negate(), right = new THREE.Vector3().crossVectors(toward, UP);
  const s = THREE.MathUtils.clamp(0.7 + (e.damage ?? 10) / 28, 0.8, 1.7), chest = fx.chestAt().clone();
  const dust = (at, dir, count, speed, spread, life) => fx.smoke.streaks({ at: at.clone(), dir: dir.clone().normalize(), color: DUST, count, speed, spread, life, length: 0.7, width: 0.022 });
  if (kind === 'smash') {
    fx.crash.glint(fx.spawn, chest.clone().addScaledVector(toward, 0.35), BLOW_GLINT, 0.8 * s, 6);
    wave(fx, chest, 1.7 * s, 0.06, 0.35);
    cloud(fx, chest, 1.5 * s, DUST, 0.8, 1.2, 9, 2.8);
    ground(fx, fx.player.position.clone(), 2 * s, DUST, 0.5, 0.5);
    dust(chest, through.clone().setY(0.4), 20, 10, 0.9, 0.4);
    fx.player.kick?.(0.2 * s, 0.4, through);
  } else if (kind === 'sweep') {
    const at = lift(fx.player.position, 1.02).addScaledVector(toward, 0.3);
    fx.crash.glint(fx.spawn, at, BLOW_GLINT, 0.6 * s, 3);
    fx.spawn(new THREE.Mesh(SLASH_GEO, slashMat()), false, 0.26, (k, m) => {
      m.position.copy(at); m.quaternion.copy(fx.camera.quaternion);
      if (right.dot(new THREE.Vector3(1, 0, 0).applyQuaternion(m.quaternion)) < 0) m.rotateY(Math.PI);   // (siempre para el lado de la lanza)
      m.rotateZ(-0.16);
      m.scale.set(1.7 * s, 0.42 * s, 1); m.renderOrder = 8;
      m.material.uniforms.uT.value = k;
    });
    dust(at, right.clone().setY(0.25), 14, 7, 0.6, 0.35);
    cloud(fx, at.clone().addScaledVector(right, 0.35), 0.7 * s, DUST, 0.6, 0.8, 4, 1.4);
  } else {
    const big = s * (kind === 'lunge' ? 1.35 : 1), tip = clashPoint(fx, who, toward), out = chest.clone().addScaledVector(through, 0.5);
    fx.crash.glint(fx.spawn, tip, BLOW_GLINT, 0.95 * big, 5);
    dust(out, through.clone().setY(0.12), Math.round(14 * big), 9 * big, 0.28, 0.35);
    for (let i = 0; i < 3; i++) puff(fx, out.clone().addScaledVector(through, 0.25 * i), (0.9 + 0.25 * i) * big, DUST, 0.85, 1, through.clone().multiplyScalar(4.5 - 0.8 * i).setY(0.3), 0.02 * i);   // (más rápido que el empujón que te lleva)
  }
  return true;
}
// --- FG2, ticket 5 (Gabi, 2026-12-12): la esquiva ---------------------------------------------------------------------
const PALE = [0.86, 0.88, 0.92];
/** Su cuerpo en la pose de este cuadro, en bruma blanca y apagado (uLevel 0): partes quietas en el mundo. */
function bodyPrint(fx) {
  const p = fx.player, bodies = [], parts = [], v = new THREE.Vector3();
  p.skin?.root?.traverseVisible((o) => { if (o.isSkinnedMesh && !o.userData.aura) bodies.push(o); });
  if (!bodies.length) p.man?.object.traverseVisible((o) => { if (o.isInstancedMesh && !o.material.isShaderMaterial && !o.userData.aura) bodies.push(o); });
  for (const body of bodies) {
    body.updateMatrixWorld();
    let m, own = null;
    if (body.isSkinnedMesh) {
      const src = body.geometry, n = src.attributes.position.count, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { body.getVertexPosition(i, v); v.toArray(pos, i * 3); }
      own = new THREE.BufferGeometry();
      own.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (src.index) own.setIndex(src.index);
      own.computeVertexNormals();
      m = new THREE.Mesh(own, mistySilhouette(PALE));
    } else {
      m = new THREE.InstancedMesh(body.geometry, mistySilhouette(PALE), body.count);
      m.instanceMatrix = new THREE.InstancedBufferAttribute(body.instanceMatrix.array.slice(), 16);
    }
    m.matrixAutoUpdate = false; m.matrix.copy(body.matrixWorld); m.matrixWorldNeedsUpdate = true;
    m.frustumCulled = false; m.renderOrder = 4; m.userData.aura = true; m.visible = false;
    fx.scene.add(m); parts.push([m, own]);
  }
  return { parts, born: fx.time.value, at: p.position.clone(), used: false,
    free() { for (const [m, own] of parts) { m.removeFromParent(); m.material.dispose(); own?.dispose(); } } };
}
/** Cada voltereta con un golpe en camino guarda su figura donde arrancó; si no fue perfecta, se tira sin mostrarse. */
function watchRolls(fx) {
  let was = false;
  fx.run(() => {
    const roll = fx.player.ctl?.roll, rolling = roll != null && !fx.player.ctl.sliding;
    if (rolling && !was && fx.zoneOf?.size) { if (fx.print && !fx.print.used) fx.print.free(); fx.print = bodyPrint(fx); }
    was = rolling;
    if (fx.print && !fx.print.used && fx.time.value - fx.print.born > 0.5) { fx.print.free(); fx.print = null; }
    return true;
  });
}
/** Un brillo blanco breve en los bordes de la pantalla: te salió. */
function paleEdge(fx) {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('rd-css')) { const css = document.createElement('style'); css.id = 'rd-css'; css.textContent = READ_CSS; document.head.append(css); }
  const el = document.createElement('div');
  el.className = 'rd-edge'; el.style.transition = 'none';
  el.style.background = 'radial-gradient(ellipse 75% 75% at 50% 50%, rgba(225,232,245,0) 55%, rgba(225,232,245,.42) 100%)';
  document.body.append(el);
  fx.run((k, _, t) => { el.style.opacity = String(Math.max(1 - t / 0.4, 0) ** 1.5); if (t < 0.4) return true; el.remove(); return false; });
}
/** Perfecta: su figura de bruma blanca queda donde estaba y se deshace en 0,4 s, una ráfaga de aire para donde rueda, y el
 *  que falló brilla suave en blanco hasta que se recupera (tarda 0,3 s más): ahora le podés pegar. Común: polvo en el piso. */
function dodged(fx, e) {
  const p = fx.player, feet = p.position.clone(), v = p.ctl?.velocity, way = v ? v.clone().setY(0) : new THREE.Vector3();
  if (way.lengthSq() < 0.1) way.copy(feet).sub(e.npc.position).setY(0);
  way.normalize();
  if (!e.perfect) { for (let i = 0; i < 3; i++) puff(fx, lift(feet, 0.12).addScaledVector(way, -0.25 * i), 0.7, DUST, 0.5, 0.6, way.clone().multiplyScalar(-0.6).setY(0.2)); return; }
  const g = fx.print, from = lift(g?.at ?? feet, 1);
  if (g) {
    g.used = true; fx.print = null;
    const born = fx.time.value, LIFE = 0.4;
    fx.run(() => {
      const x = Math.min((fx.time.value - born) / LIFE, 1);
      for (const [m] of g.parts) {
        const u = m.material.uniforms;
        m.visible = true; u.uPush.value = 0.01 + 0.16 * x * x; u.uLevel.value = 1.5 * (1 - x) ** 1.3; u.uTime.value = fx.time.value;
      }
      if (x < 1) return true;
      g.free();
      return false;
    });
  }
  for (let i = 0; i < 4; i++) puff(fx, from.clone().add(around(0.25)).setY(from.y - 0.5 + 0.3 * i), 0.8, AIR, 0.4, 0.7, way.clone().multiplyScalar(3 + i * 0.5), 0.02 * i);
  fx.smoke.streaks({ at: from.clone(), dir: way.clone().setY(0.08).normalize(), color: AIR.map((c) => c * 0.5), count: 14, speed: 9, spread: 0.35, life: 0.35, length: 1.1, width: 0.012 });
  const npc = e.npc, kind = e.kind;
  // (Gabi: más premio) la lanza cruza la figura: destello ahí, la figura estalla en bruma, onda, freno corto y la cámara que acompaña
  const toward = npc.position.clone().sub(from).setY(0).normalize(), cut = from.clone().addScaledVector(toward, 0.2).setY(from.y + 0.15);
  fx.crash.glint(fx.spawn, cut, [0.95, 0.97, 1], 1.5, 8);
  wave(fx, cut, 2.6, 0.06, 0.4);
  ground(fx, from.clone().setY(feet.y), 2.4, AIR, 0.5, 0.45);
  after(fx, 0.05, () => {
    cloud(fx, from, 1.3, AIR, 0.6, 0.9, 8, 2.6);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; fx.smoke.streaks({ at: cut.clone(), dir: new THREE.Vector3(Math.cos(a), 0.35 + 0.5 * Math.random(), Math.sin(a)).normalize(), color: PALE, count: 2, speed: 9, spread: 0.2, life: 0.35, length: 0.9, width: 0.016 }); }
  });
  p.hitstop?.(0.07); npc.hitstop?.(0.12);
  p.kick?.(0.09, 0.25, way); p.punch?.(...CRASH.PUNCH);
  paleEdge(fx);
  bodyShell(fx, npc, { color: PALE, push: 0.03, fill: 0.04, rim: 0.55, on: () => !npc.down && npc.attack?.kind === kind && npc.attack.phase !== 'windup' });
}
/** La corona de la Arenga: un aro de bruma roja que gira suave sobre la cabeza, sin forma definida. */
function crown(fx, who, on, strong = false) {
  const tall = who.height ?? 1.7, n = strong ? 5 : 3, size = strong ? 0.24 : 0.15, density = strong ? 0.55 : 0.26;   // (Gabi: intensa en los aliados y en vos)
  let a = Math.random() * Math.PI * 2;
  every(fx, 0.05, () => on() && !who.down, () => {
    a += 0.55;
    for (let i = 0; i < n; i++) {
      const aa = a + (i / n) * Math.PI * 2, r = (strong ? 0.27 : 0.22) + 0.06 * Math.random();
      fx.smoke.puff({ at: lift(who.position, tall + 0.2 + 0.06 * Math.random()).add(new THREE.Vector3(Math.cos(aa) * r, 0, Math.sin(aa) * r)),
        color: strong ? [1, 0.3, 0.2] : ZINC_RED, size, density, life: 0.75, drift: new THREE.Vector3(-Math.sin(aa) * 0.35, 0.35, Math.cos(aa) * 0.35), count: 1 });
    }
  });
  if (strong) every(fx, 0.6, () => on() && !who.down, () => wave(fx, lift(who.position, tall + 0.25), 0.7, 0.01, 0.5));   // (un latido de aire en la corona)
}
/** Contagio: la bruma que le entra a uno de los de alrededor y se consume adentro de él. */
function absorbMist(fx, npc, color, life) {
  const heart = lift(npc.position, (npc.height ?? 1.8) * 0.6);
  waveIn(fx, heart, 1.3, 0.012, life);
  for (let i = 0; i < 10; i++) {
    const out = around(0.8).setY(Math.random() * 1.1 - 0.4);
    fx.smoke.puff({ at: heart.clone().add(out), color, size: 0.3, density: 0.38, life, drift: out.clone().multiplyScalar(-1 / life), count: 1 });
  }
}
/** An emotion catches in him: it flares up from the chest over the head. */
function flareUp(fx, npc, color, size = 1) {
  if (!npc?.position) return;
  const at = lift(npc.position, (npc.height ?? 1.8) * 0.75);
  const far = THREE.MathUtils.clamp(fx.camera.position.distanceTo(at) / 7, 1, 2.2) * size;   // (it has to be read on the last one it caught)
  // (LG7/Gabi: sutil y de bruma: lenguas que suben y se abren, sin rayitas)
  wave(fx, at, 1.2 * size, 0.012, 0.35);
  for (let i = 0; i < 9; i++) { const out = around(0.25); fx.smoke.puff({ at: lift(npc.position, 0.3 + 0.2 * i).add(out), color, size: 0.38 * far * size, density: 0.42, life: 1 + 0.06 * i, drift: out.multiplyScalar(1.2).setY(1.3), count: 1 }); }
}
/** His resistance shakes it off: the mist slides off him and falls. */
function shrug(fx, npc) {
  if (!npc?.position) return;
  wave(fx, lift(npc.position, 1.2), 1.1, 0.04, 0.3);
  for (let i = 0; i < 6; i++) { const out = around(0.5); fx.smoke.puff({ at: lift(npc.position, 1.5).add(out), color: GLOOM, size: 0.25, density: 0.6, life: 0.7, drift: out.multiplyScalar(2).setY(-2.2), count: 1 }); }
}
/** The charges of zinc he carries: embers that turn over his head; with three, fast: ready to burst. */
function charged(fx, { npc, count }) {
  flareUp(fx, npc, ZINC_RED);
  if (count) fx.popup(npc, 'zinc_burst', `Carga de cinc · ${count}/${fx.zinc.ZINC?.CHARGES_MAX ?? 3}`);
  const marked = (fx.marked ??= new Set());
  if (marked.has(npc)) return;
  marked.add(npc);
  const mat = gaugeSign(fx.time, ZINC_RED), on = () => fx.zinc.charges(npc) > 0;
  sign(fx, npc, mat, () => { if (on()) { mat.uniforms.uPips.value = fx.zinc.charges(npc); return true; } marked.delete(npc); return false; }, 0, 1, OVER_LABEL);
}
/** Provocar (Gabi, 2026-12-12: distinto de la Arenga, sin explosión desde el cuerpo): el grito es un golpe de aire chico
 *  en la boca y, de ella a cada uno que provocó, un hilo rojo que sale disparado y lo engancha; ahí se le prende el aura. */
function provoke(fx) {
  const p = fx.player, R = fx.zinc.ZINC.PROVOKE_RADIUS, mouth = () => lift(p.position, 1.55);
  wave(fx, mouth(), 1.6, 0.03, 0.25);
  const hooked = (fx.targets?.() ?? []).filter((n) => n.rioted && !n.down && n.position.distanceTo(p.position) <= R + 0.5);
  hooked.forEach((n, i) => {
    const travel = 0.12 + n.position.distanceTo(p.position) / 60, wait = 0.04 * i;
    fx.thread(mouth, () => lift(n.position, (n.height ?? 1.8) * 0.85), ZINC_RED, travel, 1.1, wait);
    after(fx, wait + travel, () => { wave(fx, lift(n.position, (n.height ?? 1.8) * 0.85), 0.8, 0.02, 0.3); fx.crash.glint(fx.spawn, lift(n.position, (n.height ?? 1.8) * 0.85), ZINC_RED, 0.6, 4); });
  });
}
/** A power that has to be held on him: a thread from her hand, the mist closes round his head and the arc fills. */
function channel(fx, npc, color, cast) {
  if (!npc?.position) return;
  const on = () => cast()?.npc === npc, head = () => lift(npc.position, (npc.height ?? 1.8) * 0.9), mat = gaugeSign(fx.time, color);
  fx.hold(() => fx.chestAt(), head, color, 0.45, on);
  sign(fx, npc, mat, () => { const c = cast(); if (c?.npc !== npc) return false; mat.uniforms.uFill.value = Math.min(c.t / c.dur, 1); return true; }, 0, 1, OVER_LABEL);
  every(fx, 0.06, on, () => {
    const left = 1 - Math.min(cast().t / cast().dur, 1), out = around(0.45 + 0.9 * left);
    fx.smoke.puff({ at: head().add(out), color, size: 0.22, density: 0.38, life: 0.6, drift: new THREE.Vector3(-out.z, 0.1, out.x).multiplyScalar(2.2).addScaledVector(out, -1), count: 1 });
  });
}
/** Discord took him: he hangs from threads of zinc, like a puppet (LF7's pose). */
function puppet(fx, { npc }) {
  if (!npc?.position) return;
  flareUp(fx, npc, ZINC_RED);
  shadowClone(fx, npc);   // (Gabi, 2026-12-12)
  const on = () => npc.controlled, tall = npc.height ?? 1.8, side = new THREE.Vector3();
  for (const k of [-1, 0, 1]) {
    const tied = () => { side.set(npc.heading?.z ?? 1, 0, -(npc.heading?.x ?? 0)).multiplyScalar(0.42 * k); return lift(npc.position, tall * (k ? 0.72 : 1)).add(side); };
    fx.hold(() => tied().add(new THREE.Vector3(side.x * 0.6, 2.4 - (k ? 0 : 0.4), side.z * 0.6)), tied, ZINC_RED, 0.45, on);
  }
  every(fx, 0.12, on, () => fx.smoke.puff({ at: lift(npc.position, tall + 2 + 0.3 * Math.random()).add(around(0.5)), color: ZINC_RED, size: 0.35, density: 0.28, life: 0.9, count: 1 }));
}
const MOOD_MIST = { rioted: ZINC_RED, soothed: BRASS_MIST, disheartened: GLOOM, panicked: [0.85, 0.7, 0.3] };
/** Contagio (Gabi, 2026-12-12): un lazo rojo de ella a él en 0,3 s; en él, una onda suave que se abre y bruma roja que sale
 *  despedida; a cada uno de los de alrededor le entra la bruma y se consume adentro, y recién ahí se enciende con lo que
 *  tenía el primero (enardecido: lo mismo que Provocar, el aura que late). */
const LASSO = 0.3, ABSORB = 0.45;
function contagion(fx, { from, npcs = [], mood }) {
  if (!from?.position) return;
  const color = MOOD_MIST[mood] ?? ZINC_RED, at = () => lift(from.position, 1.3), R = fx.zinc.ZINC.CONTAGION_RADIUS, SPREAD = 0.7;
  fx.thread(() => fx.chestAt(), at, color, LASSO, 1.3);
  after(fx, LASSO, () => {
    flareUp(fx, from, color, 0.9);
    wave(fx, at(), R, 0.014, SPREAD);
    sweep(fx, from.position.clone(), R, color, 0.3, SPREAD + 0.2, 0.8);
    cloud(fx, at(), 1.2, color, 0.38, 1.1, 12, 2.5);
  });
  for (const n of npcs) {
    const reach = LASSO + SPREAD * Math.min(from.position.distanceTo(n.position) / R, 1);
    fx.holdMood.set(n, fx.time.value + reach + ABSORB);   // (el aura espera a que se consuma la bruma)
    after(fx, reach, () => absorbMist(fx, n, color, ABSORB));
    after(fx, reach + ABSORB, () => flareUp(fx, n, color, 0.9));
  }
}
/** Arenga (Gabi, 2026-12-12: distinta de Provocar): nada sale para afuera; la bruma roja sube de ella como un estandarte
 *  (una columna que se eleva sobre su cabeza) y de ahí baja una corona a cada uno de los tuyos y a ella, mientras dura. */
function rally(fx, { allies = [] }) {
  const p = fx.player, on = () => fx.zinc.rallied, tall = p.height ?? 1.7;
  const until = fx.time.value + 0.55;
  every(fx, 0.03, () => fx.time.value < until, () => {
    const out = around(0.18);
    fx.smoke.puff({ at: lift(p.position, 0.6 + Math.random() * 0.8).add(out), color: ZINC_RED, size: 0.32, density: 0.45, life: 0.9, drift: out.multiplyScalar(0.6).setY(3.2), count: 1 });
  });
  for (const who of [p, ...allies]) {
    const wait = who === p ? 0.25 : 0.35 + 0.05 * allies.indexOf(who);
    if (who !== p) fx.thread(() => lift(p.position, tall + 0.9), () => lift(who.position, (who.height ?? 1.8) + 0.25), ZINC_RED, wait, 0.9, 0.2);
    after(fx, wait, () => { wave(fx, lift(who.position, (who.height ?? 1.8) + 0.25), 0.9, 0.015, 0.4); crown(fx, who, on, true); });
  }
}
/** Estallido (Gabi, 2026-12-12): brusco. Se chupa el aire un instante y revienta: destello, chispazo rojo, choque,
 *  esquirlas del piso y bruma roja despedida a lo bestia, con un anillo que corre por el piso hasta donde llega. */
function zincBurst(fx, { at }) {
  const R = fx.zinc.ZINC.BURST_RADIUS, heart = lift(at, 1.1);
  waveIn(fx, heart, 2.4, 0.022, 0.12);
  cloud(fx, heart, 0.8, ZINC_RED, 0.3, 0.12, 6, -6);
  after(fx, 0.12, () => {
    fx.crash.flash(fx.spawn, heart, 1.4);
    fx.crash.glint(fx.spawn, heart, ZINC_RED, 2.4, 10);
    fx.crash.shock(fx.spawn, heart, ZINC_RED, R, 0.25, 1.3);
    fx.crash.debris(at.clone(), UP, at.y, 22);
    wave(fx, heart, R, 0.06, 0.4); wave(fx, heart, R * 0.55, 0.035, 0.3, 0.05);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; fx.smoke.streaks({ at: heart, dir: new THREE.Vector3(Math.cos(a), 0.25 + 0.3 * Math.random(), Math.sin(a)).normalize(), color: [1, 0.45, 0.3], count: 2, speed: 11, spread: 0.2, life: 0.3, length: 0.9, width: 0.05 }); }
    cloud(fx, heart, 2.4, ZINC_RED, 0.7, 1.4, 28, 10);
    cloud(fx, heart, 1.6, [0.5, 0.08, 0.06], 0.6, 1.9, 12, 4.5);
    cloud(fx, heart, 2, ASH, 0.45, 1.6, 6, 2);
    ground(fx, at, R, ZINC_RED, 0.6, 0.6);
    fx.smoke.ring({ at: lift(at, 0.3), radius: R, color: ZINC_RED, size: 1.1, density: 0.5, life: 1.2, count: 30 });
  });
}
/** Asleep: what was turning round his head settles on him and slow breaths leave him while he sleeps. */
function asleep(fx, { npc }) {
  if (!npc?.position) return;
  const on = () => npc.asleep;
  fx.smoke.ring({ at: lift(npc.position, 0.15), radius: 1.8, color: BRASS_MIST, size: 0.5, density: 0.35, life: 1.4, count: 18 });
  for (let i = 0; i < 8; i++) fx.smoke.puff({ at: lift(npc.position, 1.6).add(around(0.6)), color: BRASS_MIST, size: 0.35, density: 0.38, life: 1.2, drift: new THREE.Vector3(0, -1, 0), count: 1 });
  every(fx, 1.5, on, () => { for (const d of [0, 0.16, 0.32]) after(fx, d, () => fx.smoke.puff({ at: lift(npc.position, 1), color: BRASS_MIST, size: 0.16 + d * 0.5, density: 0.42, life: 1.5, drift: new THREE.Vector3(0.25, 0.75, 0), count: 1 })); });
  every(fx, 0.2, on, () => fx.smoke.puff({ at: lift(npc.position, 0.15).add(around(0.7)), color: BRASS_MIST, size: 0.4, density: 0.22, life: 1.4, drift: new THREE.Vector3(0, 0.06, 0), count: 1 }));
}
/** Calm zone: a pool of still mist, with its edge, that drags whoever walks in it. */
function calmField(fx) {
  const z = fx.brass.zoneList.at(-1), R = fx.brass.BRASS.FIELD_RADIUS;
  if (!z) return;
  const on = () => fx.brass.zoneList.includes(z), at = z.at.clone();
  ground(fx, at, R, BRASS_MIST, 0.4, 0.8);
  edge(fx, { position: at }, R, BRASS_MIST, on, 0.9, 0.42);
  const some = (n) => { for (let i = 0; i < n; i++) { const out = around(R * Math.sqrt(Math.random()) * 0.92); fx.smoke.puff({ at: lift(at, 0.25 + 0.35 * Math.random()).add(out), color: BRASS_MIST, size: 1.7, density: 0.4, life: 3, drift: new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(0.05), spread: 0.1, count: 1 }); } };
  some(44);
  every(fx, 0.06, on, () => some(1));
}
/** Relief: what they put in you leaves as dirty mist, upwards, and behind it passes a clean wave. */
function relief(fx, { allies = [] }) {
  const R = fx.brass.BRASS.RELIEF_RADIUS;
  for (const who of [fx.player, ...allies]) for (let i = 0; i < 9; i++) {
    const out = around(0.35);
    fx.smoke.puff({ at: lift(who.position, 0.4 + 1.2 * Math.random()).add(out), color: GLOOM, size: 0.3, density: 0.45, life: 0.9, drift: out.multiplyScalar(2).setY(2.6), count: 1 });
  }
  after(fx, 0.12, () => {
    wave(fx, fx.chestAt().clone(), 6, 0.025, 0.8);
    sweep(fx, fx.player.position.clone(), R, BRASS_MIST, 0.45, 1.1, 0.9);
    for (const who of [fx.player, ...allies]) for (let i = 0; i < 6; i++) { const out = around(0.3); fx.smoke.puff({ at: lift(who.position, 0.2).add(out), color: BRASS_MIST, size: 0.3, density: 0.35, life: 0.9, drift: out.multiplyScalar(0.8).setY(2.2), count: 1 }); }   // (LG7: bruma limpia que sube, sin rayitas)
  });
}
/** Dishearten: a dark weight comes down on his shoulders, spreads at his feet, and keeps dripping off him while it lasts. */
function dishearten(fx, { target: npc }) {
  if (!npc?.position) return;
  const tall = npc.height ?? 1.8, top = () => lift(npc.position, tall + 0.5), on = () => npc.disheartened && !npc.down;
  const far = THREE.MathUtils.clamp(fx.camera.position.distanceTo(npc.position) / 7, 1, 2.2);
  fx.thread(() => fx.chestAt(), top, BRASS_MIST, 0.2, 1.2);
  for (let i = 0; i < 14; i++) after(fx, 0.1 + 0.025 * i, () => fx.smoke.puff({ at: top().setY(top().y + 0.9).add(around(0.35)), color: i % 3 ? WEIGHT : BRASS_MIST, size: 0.42 * far, density: 0.55, life: 0.9, drift: new THREE.Vector3(0, -4, 0), count: 1 }));
  after(fx, 0.4, () => { sweep(fx, npc.position.clone(), 2.8, WEIGHT, 0.55, 0.9, 0.8); wave(fx, lift(npc.position, 0.4), 1.8, 0.02, 0.4); });
  every(fx, 0.14, on, () => fx.smoke.puff({ at: lift(npc.position, tall * 0.85).add(around(0.42)), color: WEIGHT, size: 0.3 * far, density: 0.5, life: 1.1, drift: new THREE.Vector3(0, -2.2, 0), count: 1 }));
}
/** Yield: it loosens him: the calm opens at his feet and goes down with his weapon. */
function yieldDown(fx, { target: npc }) {
  if (!npc?.position) return;
  aimed(fx, npc, BRASS_MIST);
  sweep(fx, npc.position.clone(), 3, BRASS_MIST, 0.5, 1, 0.6);
  for (let i = 0; i < 10; i++) fx.smoke.puff({ at: lift(npc.position, 1.5).add(around(0.4)), color: BRASS_MIST, size: 0.3, density: 0.4, life: 1.3, drift: around(0.8).setY(-1.3), count: 1 });
}
/** Rastro (LG6, Gabi): de los 3 que no te vieron, huellas en el piso de los 10 pasos de donde estuvieron y los 10 de
 *  donde van a pasar: un par de pies por paso, con forma definida en un 70 % y el resto bruma que se deshace en el borde.
 *  La bruma va del 70 % en el paso pegado a él al 10 % en el más lejano (atrás y adelante). Reemplaza la cinta con
 *  flechas (F34, tin-skills.js) y los halos. */
const TRAIL_TINT = [0.86, 0.9, 0.74];   // (el del humo del estaño, senses.js, un poco más claro)
const FOOT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const footMat = (time) => new THREE.ShaderMaterial({
  uniforms: { uTime: time, uDensity: { value: 0 }, uColor: { value: new THREE.Color().setRGB(...TRAIL_TINT, THREE.SRGBColorSpace) }, uSeed: { value: Math.random() * 50 } },
  vertexShader: /* glsl */`
    varying vec2 vUv; varying vec3 vWorld;
    void main() { vUv = uv - 0.5; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: NOISE + /* glsl */`
    uniform float uTime, uDensity, uSeed; uniform vec3 uColor; varying vec2 vUv; varying vec3 vWorld;
    float blob(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; return 1.0 - length(q); }
    void main() {
      vec2 p = vec2(vUv.x, -vUv.y);   // (y: hacia la punta del pie)
      float n = vnoise(vec3(vWorld.xz * 9.0, uTime * 0.4 + uSeed)) - 0.5;
      float shape = max(max(blob(p, vec2(0.0, -0.27), vec2(0.27, 0.19)), blob(p, vec2(0.02, 0.1), vec2(0.33, 0.27))),
        max(max(blob(p, vec2(-0.17, 0.38), vec2(0.08, 0.08)), blob(p, vec2(-0.05, 0.42), vec2(0.07, 0.07))),
            max(blob(p, vec2(0.06, 0.41), vec2(0.06, 0.06)), blob(p, vec2(0.16, 0.37), vec2(0.055, 0.055)))));
      float clear = smoothstep(0.0, 0.18, shape);                       // la forma del pie
      float mist = smoothstep(-0.35, 0.25, shape + n * 0.55);           // la bruma que se deshace en el borde
      float a = mix(mist, clear, 0.56) * (0.75 + 0.5 * n);   // (Gabi: un 20 % menos definidas que el 70 %)
      gl_FragColor = vec4(uColor, uDensity * clamp(a, 0.0, 1.0));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,   // (Gabi: los pasos se oyen: a través de las paredes)
});
/** (Gabi, 2026-12-12) Las huellas, de a una: al usarlo, una donde está cada uno; después, una por cada paso que da (pie
 *  izquierdo y derecho alternados), hasta 10: con la undécima se borra la primera. La más vieja tenue (10 %) y la última
 *  a 70 %. Solo donde pisó: no hay huellas adelante. Cada huella se inclina hacia tu cámara, para que se lea en
 *  perspectiva desde donde estás, también a través de las paredes. */
const STRIDE = 0.75, STEPS = 10, TILT = 0.6;   // m entre pasos; huellas que quedan; radianes que se inclina hacia la cámara
function trailFx(fx) {
  const tin = fx.tin;
  if (!tin || fx.trailOn) return;   // (un Rastro nuevo mientras dura: el mismo dibujo sigue)
  fx.trailOn = true;
  const feet = [], walked = new Map(), dir = new THREE.Vector3(), side = new THREE.Vector3(), toCam = new THREE.Vector3(), axis = new THREE.Vector3();
  const yawQ = new THREE.Quaternion(), tiltQ = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0);
  const foot = (i) => feet[i] ??= (() => {
    const m = new THREE.Mesh(FOOT, footMat(fx.time));
    m.renderOrder = 3; m.frustumCulled = false; fx.scene.add(m);
    return m;
  })();
  let n = 0;
  const place = (q, density) => {
    const m = foot(n++);
    m.visible = density > 0.005;
    m.position.set(q.at.x, q.at.y + 0.04, q.at.z);
    yawQ.setFromAxisAngle(UPV, q.yaw);
    toCam.subVectors(fx.camera.position, m.position).setY(0);
    if (toCam.lengthSq() > 1e-4) { axis.crossVectors(UPV, toCam.normalize()).normalize(); tiltQ.setFromAxisAngle(axis, TILT); } else tiltQ.identity();
    m.quaternion.multiplyQuaternions(tiltQ, yawQ);
    m.scale.set(0.17 * q.lr, 1, 0.3);   // (el izquierdo, espejado)
    m.material.uniforms.uDensity.value = density;
  };
  const print = (w, npc, yaw) => {
    side.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.11 * w.lr);   // (al costado de por donde va)
    w.prints.push({ at: npc.position.clone().add(side), yaw, lr: w.lr });
    if (w.prints.length > STEPS) w.prints.shift();
    w.last.copy(npc.position); w.lr = -w.lr;
  };
  let level = 0, then = 0, paths = [];
  fx.run((k, _, t) => {
    const dt = t - then; then = t;
    const on = tin.tracing;
    if (on) paths = tin.trailPaths;
    level = on ? Math.min(level + dt * 2.5, 1) : Math.max(level - dt * 3, 0);
    n = 0;
    for (const { npc } of paths) {
      let w = walked.get(npc);
      if (!w) {   // la primera: donde está ahora
        walked.set(npc, w = { last: npc.position.clone(), lr: 1, prints: [] });
        const face = npc.heading ?? npc.face;
        print(w, npc, face ? Math.atan2(face.x, face.z) : 0);
      }
      dir.subVectors(npc.position, w.last).setY(0);
      if (on && dir.length() >= STRIDE) print(w, npc, Math.atan2(dir.x, dir.z));
      w.prints.forEach((q, i) => place(q, level * (w.prints.length === 1 ? 0.7 : 0.1 + 0.6 * i / (w.prints.length - 1))));
    }
    for (let i = n; i < feet.length; i++) feet[i].visible = false;
    if (on || level > 0) return true;
    for (const m of feet) { fx.scene.remove(m); m.material.dispose(); }
    fx.trailOn = false;
    return false;
  });
}
/** Combat reading: an arc over the one who attacks that closes just when the blow lands. */
function read(fx, { npc }) {
  const w = fx.tin.warnList.find((x) => x.npc === npc);
  if (!w) return;
  const mat = gaugeSign(fx.time, [1, 0.66, 0.28]), from = fx.time.value, dur = Math.max(w.hitsAt - w.born, 0.05);
  sign(fx, npc, mat, () => { mat.uniforms.uFill.value = Math.min((fx.time.value - from) / dur, 1); return fx.tin.warnList.includes(w); }, 0, 1, OVER_LABEL);
  readArc(fx, w, from, dur);
}
/** La Lectura junto a la mira (LG6, Gabi): un medio círculo fino alrededor de la mira, como un tercer aro por fuera de
 *  la de siempre, del lado de donde viene el golpe; se cierra desde las puntas hacia el medio y pasa de ámbar a rojo
 *  justo cuando pega. Si el que ataca no está a la vista (de costado o de atrás), además se enciende el borde de la
 *  pantalla de ese lado, como cuando baja la vida. Todas las señales, cerca de la mira. HTML encima del lienzo. */
const READ_CSS = `.rd{position:fixed;left:50%;top:50%;width:76px;height:76px;margin:-38px;pointer-events:none;z-index:4;transition:opacity .15s;filter:drop-shadow(0 0 1px rgba(0,0,0,.8)) drop-shadow(0 0 3px rgba(255,140,50,.35))}
.rd-edge{position:fixed;inset:0;pointer-events:none;z-index:3;transition:opacity .2s}`;
/** (Gabi, 2026-12-12) Al recibir un golpe: un destello rojo en el borde de la pantalla del lado de donde vino (de
 *  frente, arriba; de atrás, abajo), más fuerte cuanto más pega, que se apaga en medio segundo. */
function hurtEdge(fx, from, damage = 10) {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('rd-css')) { const css = document.createElement('style'); css.id = 'rd-css'; css.textContent = READ_CSS; document.head.append(css); }
  const f = new THREE.Vector3(), d = new THREE.Vector3();
  fx.camera.getWorldDirection(f).setY(0).normalize();
  d.subVectors(from, fx.player.position).setY(0);
  const ang = Math.atan2(d.x * -f.z + d.z * f.x, d.dot(f)), x = 50 + 62 * Math.sin(ang), y = 50 - 62 * Math.cos(ang);
  const strong = THREE.MathUtils.clamp(0.35 + damage / 30, 0.45, 0.85), el = document.createElement('div');
  el.className = 'rd-edge';
  el.style.transition = 'none';
  el.style.background = `radial-gradient(ellipse 60% 75% at ${x}% ${y}%, rgba(230,50,25,${strong}), rgba(230,50,25,0) 68%)`;
  document.body.append(el);
  fx.run((k, _, t) => { el.style.opacity = String(Math.max(1 - t / 0.5, 0) ** 1.5); if (t < 0.5) return true; el.remove(); return false; });
}
// --- G24 (Gabi, 2026-12-12): las pasivas de bronce -----------------------------------------------------------------
const BRONZE_SOFT = [0.92, 0.76, 0.5];
const rgbOf = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`;
/** Sentir el golpe (Gabi, 2026-12-12): del que te ataca salen tres pulsos de bronce con la forma de su cuerpo (su silueta
 *  que se infla y se desvanece, uno cada 0,53 s), suaves, a través de las paredes, del bronce teñido con el metal del
 *  ataque. Si viene de un costado o de atrás, además brilla suave el borde de la pantalla de ese lado, en bronce. */
function bronzeWarn(fx, e) {
  const col = e.metal && METALS[e.metal] ? METALS[e.metal].color.map((v, i) => v * 0.4 + BRONZE_SOFT[i] * 0.6) : BRONZE_SOFT;
  if (e.npc?.man) for (let i = 0; i < 3; i++) after(fx, i * 0.53, () => silhouettePulse(fx, e.npc, col));
  if (typeof document === 'undefined') return;
  if (!document.getElementById('rd-css')) { const css = document.createElement('style'); css.id = 'rd-css'; css.textContent = READ_CSS; document.head.append(css); }
  const f = new THREE.Vector3(), rt = new THREE.Vector3(), d = new THREE.Vector3(), LIFE = 1.6;
  fx.camera.getWorldDirection(f).setY(0).normalize();
  rt.crossVectors(f, UP);
  d.copy(f).multiplyScalar(Math.cos(e.angle)).addScaledVector(rt, Math.sin(e.angle));   // (hacia el atacante, en el mundo)
  const glow = document.createElement('div');
  glow.className = 'rd-edge';
  document.body.append(glow);
  fx.run((k, _, t) => {
    if (t >= LIFE) { glow.remove(); return false; }
    if (e.npc?.position) d.subVectors(e.npc.position, fx.player.position).setY(0);   // (lo sigue si se mueve)
    fx.camera.getWorldDirection(f).setY(0).normalize();
    const ang = Math.atan2(d.x * -f.z + d.z * f.x, d.x * f.x + d.z * f.z), env = Math.min(t / 0.2, 1) * (t > LIFE - 0.45 ? (LIFE - t) / 0.45 : 1);
    const x = 50 + 62 * Math.sin(ang), y = 50 - 62 * Math.cos(ang);
    glow.style.background = `radial-gradient(ellipse 55% 70% at ${x}% ${y}%, ${rgbOf(BRONZE_SOFT, 0.3)}, ${rgbOf(BRONZE_SOFT, 0)} 70%)`;
    glow.style.opacity = Math.abs(ang) > 0.55 ? (env * (0.6 + 0.4 * Math.sin(t * 12))).toFixed(3) : '0';
    return true;
  });
}
/** La silueta brumosa (Gabi, 2026-12-12): la cáscara del cuerpo con ruido que se mueve: el borde se deshace en jirones
 *  y la superficie tiembla, en vez de una línea limpia. */
const mistySilhouette = (color) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(...color) }, uPush: { value: 0.02 }, uLevel: { value: 0 }, uTime: { value: 0 }, uSeed: { value: Math.random() * 50 } },
  vertexShader: /* glsl */`
    uniform float uPush, uTime, uSeed; varying vec3 vN, vV, vW;
    ${SKIN_PARS}
    float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.0), f.x), f.y), f.z); }
    void main() {
      ${SKIN_BODY}
      #ifdef USE_INSTANCING
        mat4 m = modelMatrix * instanceMatrix;
      #else
        mat4 m = modelMatrix;
      #endif
      vec4 wp = m * vec4(bp, 1.0);
      vec3 n = normalize(mat3(m) * bn);
      float wob = n3(wp.xyz * 4.0 + vec3(0.0, uTime * 1.5, uSeed));
      wp.xyz += n * uPush * (0.55 + 0.9 * wob);   // (irregular: unos lados se inflan más que otros)
      vW = wp.xyz;
      vec4 mv = viewMatrix * wp;
      vN = normalize(mat3(viewMatrix) * n); vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uLevel, uTime, uSeed; varying vec3 vN, vV, vW;
    float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.0), f.x), f.y), f.z); }
    void main() {
      float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      vec3 q = vW * 3.0 + vec3(0.0, -uTime * 1.2, uSeed);
      float mist = 0.6 * n3(q) + 0.4 * n3(q * 2.3);   // (jirones que suben)
      float a = uLevel * (0.12 + 0.75 * pow(edge, 1.6)) * smoothstep(0.25, 0.8, mist);
      gl_FragColor = vec4(uColor, a);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
});
/** Un pulso con la forma del cuerpo de `npc`: su silueta, que sale de él inflándose 20 cm en medio segundo y se apaga. */
function silhouettePulse(fx, npc, color, strength = 0.6) {
  const parts = [];
  for (const body of bodyMeshes(npc)) {
    const mat = mistySilhouette(color);   // (sin prueba de profundidad: el bronce lo siente a través de las paredes)
    const m = bodyCopy(body, mat);
    m.frustumCulled = false; m.renderOrder = 4; m.userData.aura = true; m.matrixAutoUpdate = false;
    fx.scene.add(m); parts.push([m, body]);
  }
  if (!parts.length) return;
  const LIFE = 0.55;
  fx.run((k, _, t) => {
    const x = Math.min(t / LIFE, 1);
    for (const [m, body] of parts) {
      m.matrix.copy(body.matrixWorld); m.matrixWorldNeedsUpdate = true;
      m.material.uniforms.uPush.value = 0.02 + 0.18 * (1 - (1 - x) ** 2);
      m.material.uniforms.uLevel.value = strength * (body.isSkinnedMesh ? 0.75 : 1.4) * Math.sin(Math.PI * x) ** 2;   // (×1,4: la bruma come parte del brillo)
      m.material.uniforms.uTime.value = fx.time.value;   // (sube suave y se apaga; 40 % menos)
    }
    if (x < 1) return true;
    for (const [m] of parts) { m.removeFromParent(); m.material.dispose(); }
    return false;
  });
}
/** El cartel de bronce sin texto (Gabi, 2026-12-12): sobre el cuerpo de cada uno que sentís, un rectangulito por metal que
 *  quema, de su color; con Leer reservas, lleno según lo que le queda (y si aviva, el metal se le escapa como bruma de la
 *  cabeza). Al costado, si lo reconociste (Pulso), estrellas de dificultad: 1 fácil, 2 medio, 3 difícil; doradas, rojas
 *  si es jefe. Se ve a través de las paredes. */
const STARS = { facil: 1, medio: 2, dificil: 3 }, STAR_GOLD = '#e8c870', STAR_BOSS = '#e0402c';
function star(g, cx, cy, R, fill) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? R * 0.45 : R, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  g.closePath(); g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; g.stroke(); g.fillStyle = fill; g.fill();
}
function reserveVials(fx) {
  const b = fx.bronze, vials = (fx.vials ??= new Map()), reads = !!b?.readsReserves;
  for (const [npc, v] of vials) if (!b?.labels.has(npc) || npc.down) { fx.scene.remove(v.sprite); v.sprite.material.map.dispose(); v.sprite.material.dispose(); vials.delete(npc); }
  if (!b?.info) return;
  for (const npc of b.labels.keys()) {
    const inf = b.info(npc), stars = inf.recognized ? STARS[inf.level] ?? 2 : 0;
    if (!inf.metals.length && !stars) continue;
    let v = vials.get(npc);
    if (!v) {
      const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 64;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false, transparent: true, sizeAttenuation: false }));
      sprite.scale.set(0.56, 0.14, 1); sprite.renderOrder = 12; fx.scene.add(sprite);   // (tamaño fijo en pantalla: de lejos no se achica)
      vials.set(npc, v = { canvas, sprite, key: '', mist: 0 });
    }
    v.sprite.position.copy(npc.position).setY(npc.position.y + (npc.height ?? 1.8) + 0.55);
    const read = inf.metals.map((m) => {
      const a = npc.allomancy, flare = a?.state?.[m] === 2;
      return { m, k: reads && a ? Math.max(Math.min(a.reserve[m] / a.maxReserve(m), 1), 0) : 1, flare };
    });
    const key = read.map((q) => `${q.m}${Math.round(q.k * 30)}${q.flare}`).join('|') + `/${stars}${inf.boss}`;
    if (key !== v.key) {
      v.key = key;
      const g = v.canvas.getContext('2d'), W = 16, H = 30, gap = 6, SW = 22;
      const wM = read.length ? read.length * W + (read.length - 1) * gap : 0, wS = stars ? stars * SW : 0, total = wM + (wM && wS ? 12 : 0) + wS;
      let x = 128 - total / 2;
      g.clearRect(0, 0, 256, 64);
      for (const q of read) {
        const c = METALS[q.m].color, y = 32 - H / 2;
        g.fillStyle = 'rgba(14,11,9,.7)'; g.beginPath(); g.roundRect(x, y, W, H, 4); g.fill();
        g.fillStyle = rgbOf(c, 0.9); g.beginPath(); g.roundRect(x + 3, y + 3 + (H - 6) * (1 - q.k), W - 6, (H - 6) * q.k, 2); g.fill();
        g.strokeStyle = rgbOf(c.map((u) => u * 0.6 + 0.4), q.flare ? 1 : 0.75); g.lineWidth = q.flare ? 3 : 2; g.beginPath(); g.roundRect(x, y, W, H, 4); g.stroke();
        x += W + gap;
      }
      if (wM && wS) x += 12 - gap;
      for (let i = 0; i < stars; i++) star(g, x + SW / 2 + i * SW, 32, 10, inf.boss ? STAR_BOSS : STAR_GOLD);
      v.sprite.material.map.needsUpdate = true;
    }
    const flaring = reads ? read.filter((q) => q.flare) : [];   // (Leer reservas: avivando, se le escapa el metal)
    if (flaring.length && fx.time.value > v.mist) {
      v.mist = fx.time.value + 0.25;
      const q = flaring[Math.floor(Math.random() * flaring.length)], out = around(0.2);
      fx.smoke.puff({ at: lift(npc.position, (npc.height ?? 1.8) + 0.1).add(out), color: METALS[q.m].color, size: 0.25, density: 0.3, life: 0.9, drift: out.multiplyScalar(0.8).setY(0.9), count: 1 });
    }
  }
}
const READ_ARC = ['M -37 0 A 37 37 0 0 1 0 -37', 'M 37 0 A 37 37 0 0 0 0 -37'];
const SEEN = new THREE.Vector3();
function readArc(fx, w, from, dur) {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('rd-css')) { const css = document.createElement('style'); css.id = 'rd-css'; css.textContent = READ_CSS; document.head.append(css); }
  const el = document.createElement('div'), glow = document.createElement('div');
  el.className = 'rd'; glow.className = 'rd-edge';
  el.innerHTML = '<svg viewBox="-50 -50 100 100">' + READ_ARC.map((d) => `<path d="${d}" fill="none" stroke="rgba(255,226,166,.14)" stroke-width="1.6" stroke-linecap="round"/>`).join('')
    + READ_ARC.map((d) => `<path class="rd-fill" d="${d}" fill="none" stroke-width="2.2" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('') + '</svg>';
  document.body.append(glow, el);
  const fills = el.querySelectorAll('.rd-fill'), f = new THREE.Vector3(), d = new THREE.Vector3(), warm = new THREE.Color(1, 0.72, 0.3), hot = new THREE.Color(1, 0.2, 0.08), c = new THREE.Color();
  let gone = -1;
  fx.run((k, _, t) => {
    if (gone < 0 && !fx.tin.warnList.includes(w)) gone = t;
    if (gone >= 0 && t - gone > 0.25) { el.remove(); glow.remove(); return false; }
    fx.camera.getWorldDirection(f).setY(0).normalize();
    d.subVectors(w.npc.position, fx.player.position).setY(0);
    const ang = Math.atan2(d.x * -f.z + d.z * f.x, d.dot(f)), fill = Math.min((fx.time.value - from) / dur, 1);
    el.style.transform = `rotate(${ang}rad)`;
    el.style.opacity = gone >= 0 ? '0' : '0.85';
    c.copy(warm).lerp(hot, fill * fill);
    for (const p of fills) { p.setAttribute('stroke-dashoffset', String(1 - fill)); p.setAttribute('stroke', `#${c.getHexString()}`); }
    // ¿lo ve de frente? (en pantalla, sin contar los bordes)
    SEEN.copy(w.npc.position).setY(w.npc.position.y + 1.1).project(fx.camera);
    const seen = SEEN.z < 1 && Math.abs(SEEN.x) < 0.8 && Math.abs(SEEN.y) < 0.9;
    const x = 50 + 62 * Math.sin(ang), y = 50 - 62 * Math.cos(ang);
    glow.style.background = `radial-gradient(ellipse 55% 70% at ${x}% ${y}%, rgba(200,40,20,${(0.18 + 0.42 * fill).toFixed(3)}), rgba(200,40,20,0) 70%)`;
    glow.style.opacity = gone >= 0 || seen ? '0' : '1';
    return true;
  });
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
/** (Gabi, 2026-12-12) Quemando peltre, la abraza una bruma naranja: jirones que nacen pegados a su cuerpo (torso, brazos,
 *  piernas) y se enroscan alrededor de ella subiendo despacio; avivando, más seguidos y más densos. El contorno de aura.js
 *  queda por debajo, suave. */
const HUG = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'];
function pewterHug(fx, allomancy) {
  const k = allomancy.isFlaring('pewter') ? 1 : allomancy.isBurning('pewter') ? 0.6 : 0, t = fx.time.value;
  if (!k || t < (fx.hugNext ?? 0)) return;
  fx.hugNext = t + 0.035 / k;
  const p = fx.player;
  for (let i = 0; i < 4; i++) {
    const bone = p.skin?.on && p.skin.ready ? p.skin.bone(HUG[Math.floor(Math.random() * HUG.length)]) : null;
    const at = bone ?? lift(p.position, 0.3 + Math.random() * 1.2), out = at.clone().sub(p.position).setY(0);
    if (out.lengthSq() < 1e-4) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    out.normalize();
    at.addScaledVector(out, 0.07 + 0.06 * Math.random());   // (Gabi: 40 % más pegada al cuerpo)
    const round = new THREE.Vector3(-out.z, 0, out.x).multiplyScalar(0.42 + 0.3 * Math.random());   // (se enrosca alrededor de ella)
    fx.smoke.puff({ at, color: PEWTER_RED, size: 0.34 + 0.16 * Math.random(), density: 0.19 + 0.18 * k,   // (Gabi: 40 % menos)
      life: 0.8 + 0.3 * Math.random(),
      drift: round.addScaledVector(out, 0.07).setY(0.15 + 0.15 * Math.random()), count: 1 });
  }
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
