// G4: los efectos del acero y el hierro, portados del prototipo (mistvorn-vfx-lab). Una tabla skill_id → efecto por
// evento (contrato 19: cast:start / cast:hit / cast:end / impact); si falta la entrada, un destello genérico.
// Criterio (vfx-ondas-y-bruma): nada de chispas ni sprites. La hebra de bruma se enciende y una onda de aire viaja por
// ella y revienta en la punta; el aire dobla la imagen (post.air) y la bruma se corre de lugar.
//   const vfx = createVfx({ scene, air: post.air, camera, player, allomancy, steel, coins });  cada cuadro: vfx.update(dt)
//   vfx.emit('steel_light_push', 'cast:hit', { target })   (lo llama solo al ver un agarre nuevo o una moneda tirada)
// No toca la lógica: mira los agarres de steel-iron.js y los eventos de coins.js.
import * as THREE from 'three';
import { createMistThread, MIST } from './mist.js';
import { createAura } from './aura.js';
import { createCrash } from './crash.js';
import { METALS } from './metals.js';
/** LG5: los básicos (empujar, tirar, la moneda) salen muy seguido: sin chispazo. */
/** Los chispazos de las acciones sin metal: golpe, golpe frenado y golpe recibido. */
const HIT_GLINT = [1, 0.9, 0.75], BLOCK_GLINT = [0.7, 0.72, 0.76], HURT_GLINT = [0.9, 0.25, 0.2];
/** Los metales cuyo chispazo es una burbuja que se abre (percepción) en vez de rayos (golpe). */
const BUBBLE = new Set(['tin']);
const NO_GLINT = new Set(['steel_light_push', 'iron_pull', 'steel_combat_coin', 'iron_swing', 'iron_snatch', 'iron_well', 'steel_shotgun']);   // (LG4: el Ancla lo pone donde se clava)
/** Las que ponen su propio chispazo grande donde pegan (crash.glint en su efecto). */
const OWN_GLINT = new Set(['pewter_charge']);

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
  iron_pull: { 'cast:hit': pull },   // LG4: como la hebra de la Garra, sin gancho
  // la moneda básica sale sin ondas de aire (G12: Gabi no quería el chasquido ni la estela); donde pega, bruma
  steel_combat_coin: { 'cast:start': () => {}, impact: ping },
  // G12: las de acero de L31 (steel-skills.js); sus eventos (steelSkills.events) y sus monedas (coins.events launch/hitBody)
  steel_coin_burst: { 'cast:hit': burst, impact: coinHit },
  steel_shotgun: { 'cast:hit': shotgun, impact: () => {} },   // LG4 (el impacto lo pone shotgunHit, por moneda)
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
  // LG4: hierro
  iron_claw: { 'cast:hit': claw },
  iron_swing: { 'cast:hit': anchor, 'cast:end': swingOut },
  iron_well: { 'cast:hit': blackHole },
  iron_snatch: { 'cast:hit': snatch, impact: () => {} },   // (el impacto lo pone weaponHit, fuerte)
};
/** Qué efecto va con cada evento de pewterSkills.events. */
const PEWTER_EVENTS = {
  charge: ['pewter_charge', 'cast:start'], slam: ['pewter_slam', 'cast:hit'], fury: ['pewter_fury', 'cast:hit'],
  lastStand: ['pewter_last_stand', 'cast:hit'],
};
/** Qué efecto va con cada evento de steelSkills.events. */
const STEEL_EVENTS = {
  shotgun: ['steel_shotgun', 'cast:hit'], burst: ['steel_coin_burst', 'cast:hit'], shieldUp: ['steel_coin_shield', 'cast:hit'], shieldDown: ['steel_coin_shield', 'cast:end'],
  shieldOver: ['steel_coin_shield', 'cast:end'], field: ['steel_magnetic_field', 'cast:hit'], deflect: ['steel_magnetic_field', 'impact'],
  spear: ['steel_spear', 'cast:hit'], nova: ['steel_shield_nova', 'cast:hit'],
};

export function createVfx({ scene, air = null, camera, player, allomancy, steel, coins }) {
  if (steel) steel.ownPull = true;   // LG4: la hebra del tirón agarrado la dibuja pull() (la de mirar sigue en steel-iron.js)
  const live = [];
  const time = { value: 0 };
  const threads = [];
  // LG5: el contorno del peltre: quemando un 30 %, avivando un 50 % y con la Furia entero
  const aura = createAura(player, () => (fx.pewter?.furious ? 1 : allomancy?.isFlaring('pewter') ? 0.5 : allomancy?.isBurning('pewter') ? 0.3 : 0)), crash = createCrash({ scene });   // LG5
  const fx = { steel, coins, time, spawn, thread, hold, run, player, camera, aura, crash, skills: null, pewter: null, tin: null, iron: null, melee: null, targets: () => [], dazed: new Set() };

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

  /** LG4: una hebra sostenida: se enciende en `travel` s, sigue a from()/to() mientras alive() y se apaga en 0,2 s. */
  function hold(from, to, color, strength, alive, travel = 0.12) {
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
        else if (e.type === 'launch' && !e.coin.owner && e.coin.range > 0 && e.coin.knock > 0) shotgunCoin(fx, e.coin);   // LG4: Metralla
        else if (e.type === 'launch' && !e.coin.owner && trails++ < 12) coinTrail(fx, e.coin);   // (el reventón tira 40: solo algunas)
        else if (e.type === 'hitBody' && e.coin.power > 1) emit('steel_spear', 'impact', { coin: e.coin, target: e.body });
        else if (e.type === 'hitBody' && fx.shotgunCoins?.has(e.coin)) shotgunHit(fx, e.coin, e.body);
        else if (e.type === 'hitBody' && e.coin.onHit) emit('steel_coin_burst', 'impact', { coin: e.coin, target: e.body });
      }
    }
    // G14: el peltre (sus eventos, a quién pega por su ranura y el Golpe reforzado en los golpes de cuerpo a cuerpo)
    fresh(fx.pewter?.events, (e) => { const to = PEWTER_EVENTS[e.type]; if (to) emit(to[0], to[1], e); });
    fresh(fx.tin?.events, (e) => { if (VFX[e.type]) emit(e.type, 'cast:hit', e); });
    fresh(fx.iron?.events, (e) => {
      if (e.type === 'claw') emit('iron_claw', 'cast:hit', e);
      else if (e.type === 'arrived') fx.pulling?.delete(e.npc);
      else if (e.type === 'swing') emit('iron_swing', 'cast:hit', e);
      else if (e.type === 'snatch') emit('iron_snatch', 'cast:hit', e);
      else if (e.type === 'well') emit('iron_well', 'cast:hit', e);
      else if (e.type === 'wellEnd') fx.wellOn = false;
      else if (e.type === 'weaponHit' || e.type === 'weaponWall') fx.weaponEnd = e;   // (el arma ya no está: lo pone snatch, que sabe dónde estaba)
      else if (e.type === 'swingEnd') { fx.anchor = null; emit('iron_swing', 'cast:end', e); }
    });
    for (const npc of fx.targets()) if (npc.stunned && !npc.down && !fx.dazed.has(npc)) dazed(fx, npc);   // LG4: aturdido, de cualquiera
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
    /** LG4: si a un arma arrebatada que se lanza en `left` s le toca vibrar (uno de los dos avisos). */
    snatchWarn: (left) => SNATCH_WARN.some((w) => left <= w && left > w - WARN_LEN),
    /** G12: las habilidades de acero (se crean después que los efectos, en main.js). */
    set steelSkills(v) { fx.skills = v; },
    /** G14/G15: peltre, estaño y el cuerpo a cuerpo; de la ranura, solo a quién pega cada poder (impact). */
    others({ pewter = null, tin = null, iron = null, melee = null, slots = null, targets = null }) {
      Object.assign(fx, { pewter, tin, iron, melee });
      if (targets) fx.targets = targets;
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
  hookLine(fx, () => pos, held, 0.06, MIST.steel, 0.6);   // (Gabi: un 40 % más tenue que el de la Garra)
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
    if (wait <= 0) { wait = 0.12; puff(fx, pos.clone(), 0.75, MIST.steel, 0.09, 0.8, new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4)); }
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
      float across = 1.0 - abs(vUv.y);
      float n = vnoise(vec3(vUv.x * 7.0 - uTime * 2.5, vUv.y * 2.0, uSeed)) * 0.6 + vnoise(vWorld * 2.2 + uTime * 0.6) * 0.4;
      float ends = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
      gl_FragColor = vec4(uColor, uDensity * pow(across, 1.6) * ends * smoothstep(0.25, 0.75, n));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
function tendril(fx, at, { delay = 0, far = 7, life = 1.2, width = 0.55, density = 0.5 } = {}) {
  const pos = new Float32Array(TENDRIL_N * 2 * 3), uv = new Float32Array(TENDRIL_N * 2 * 2), index = [];
  for (let i = 0; i < TENDRIL_N; i++) { const x = i / (TENDRIL_N - 1); uv.set([x, -1, x, 1], i * 4); }
  for (let i = 0; i < TENDRIL_N - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mat = tendrilMat(fx.time, STEEL_GREY);
  const dispose = mat.dispose.bind(mat);
  mat.dispose = () => { dispose(); geo.dispose(); };
  const a0 = Math.random() * Math.PI * 2, y0 = (Math.random() * 1.6 - 0.5) * far * 0.5, turns = (0.6 + Math.random() * 0.7) * (Math.random() < 0.5 ? -1 : 1);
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
      point(u, t, p); point(Math.min(u + 0.01, 1), t, q);
      tan.subVectors(q, p).normalize();
      view.subVectors(fx.camera.position, p).normalize();
      side.crossVectors(tan, view).normalize().multiplyScalar(width * (1 - 0.7 * u) * 0.5);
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
/** Tirón básico (LG4, también LG1): mientras lo agarrás, la hebra de la Garra (sale de la mano, llega rápido y queda
 *  tendida), sin gancho; al llegar, un pulso chico en el metal. Mirando, la hebra tenue de siempre: así se distinguen. */
function pull(fx, { target }) {
  const grip = fx.steel?.grips.pull;
  if (!target?.position || !grip) return;
  fx.hold(() => handAt(fx), () => target.position, MIST.iron, 0.55, () => grip.target === target, 0.08);
  fx.run((k, _, t) => { if (t < 0.08) return true; if (grip.target === target) wave(fx, target.position.clone(), 0.7, 0.02, 0.2); return false; });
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
  const top = Math.max(coin.vel.length(), 1);
  let wait = 0, last = 0, force = 1;
  fx.run((k, _, t) => {
    const dt = t - last; last = t;
    const flying = coin.state === 'flying' && coin.straight;
    force = flying ? Math.min(coin.vel.length() / top, 1) : force - dt * 4;   // sin fuerza: la cola se apaga
    if (force <= 0 || t > 3) return false;
    wait -= dt;
    if (wait > 0) return;
    wait = 0.02;
    const back = coin.vel.lengthSq() > 0.01 ? coin.vel.clone().normalize().multiplyScalar(-1.2) : null;
    puff(fx, coin.pos.clone(), 0.18 + 0.14 * force, MIST.steel, 0.42 * force, 0.32, back);
  });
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
/** Marca del cazador: el aire se cierra sobre el marcado y la bruma dorada lo envuelve mientras dure la marca. */
function mark(fx) {
  const npc = fx.tin.marked;
  if (!npc) return;
  waveIn(fx, lift(npc.position, 1.2), 2, 0.03, 0.5);
  fx.crash.bubble(fx.spawn, lift(npc.position, 1.2), TIN_GOLD, 1.6);   // LG5: la burbuja sobre el marcado
  shell(fx, npc, TIN_GOLD, 1.1, () => fx.tin.marked === npc, { count: 4, density: 0.35, height: 1.1 });
}
/** Mente despejada: una onda que se abre desde la cabeza y la bruma que se va para afuera, como sacudiéndose algo. */
function clearMind(fx) {
  wave(fx, lift(fx.chestAt(), 0.4), 3.5, 0.04, 0.6);
  cloud(fx, fx.chestAt().clone(), 1.2, TIN_GOLD, 0.4, 1, 4, 2.5);
}
/** Sentidos extremos: el aire se cierra sobre vos desde lejos y la bruma dorada queda girando mientras dura. */
function extreme(fx) {
  waveIn(fx, lift(fx.chestAt(), 0.4), 6, 0.045, 0.8);
  shell(fx, fx.player, TIN_GOLD, 1.3, () => fx.tin.extreme, { count: 5, density: 0.25, height: 1.2 });
}
