// El soldado de prueba (L27): el guardia de Godot tal como estaba (scripts/npc/guard.gd, rama `godot`), sin koloss a
// quienes pegarle. Lo emocional (L29): enardecido te ve a 24 m, corre un 30 % más y te pega aunque no lo provoques;
// aplacado deja de perseguirte y de pegarte (lo demás, en npc.js). Lleva armadura y lanza de metal (95 kg: el acero y el hierro lo mueven).
// Espera, recorre unos puntos cerca de su casa y, si te ve (a 14 m), se acerca en guardia y se queda a 2,8 m mirándote.
// Te pega con la lanza solo si lo provocaste (un golpe tuyo en los últimos PROVOKED_TIME s), o siempre si es `hostile`
// (para los encuentros, L52). Si te alejás a más de 24 m, se queda un rato y vuelve a su ronda.
// FL4: pelea de verdad.
//  - Cada ataque tiene tres fases (anticipación, activa y recuperación) y su contrato: `npc.attack = { kind, t, phase,
//    windup, active, recover, at }` mientras dura, con los eventos de NPC_EVENTS (npc.js): attack:start, attack:hit (pegó
//    o no), attack:end y attack:cancel (aturdido, noqueado, empujado).
//  - Tres ataques (ATTACKS): estocada de frente (`thrust`), barrido (`sweep`, contra el que lo rodea o se le pega) y
//    estocada larga con un paso (`lunge`, desde 3 a 4,5 m). Elige por distancia y ángulo; no repite tres veces el mismo.
//  - El daño sale durante la fase activa, en la forma del arma: una línea al frente (estocadas) o un arco (barrido). Si
//    no estás ahí, o estás invulnerable (la voltereta, FL5), falla: attack:hit con hit = false y sin daño.
//  - A veces para tu combo con la lanza (`block`: poco daño y lo empuja) y retrocede un paso (`backstep`) si te le quedás
//    encima después de su ataque.
//  - Te ve solo con línea de vista (`cast`); te oye pelear (otro NPC en combate a menos de HEAR m) aunque no te vea, y al
//    verte avisa a los que tiene cerca (`alert`: vienen a mirarte).
// FL3: pelea en grupo (crowd.js): de los que te pelean, solo pegan a la vez los que tienen turno (2 cuerpo a cuerpo); los
//    demás esperan en un anillo a 3,5-5 m (circulan, amagan, uno a tu espalda si son 3 o más), no se atraviesan, y entran
//    cuando se libera un turno. Si cae uno cerca, los otros dudan un instante.
//   const guard = createGuard({ scene, heightAt, cast, at: [x, z], registry, hostile,
//                               player: { position(), down(), hit(impulso, daño, atacante) → resultado, invulnerable?(), facing?() → yaw } })
import * as THREE from 'three';
import { nearFade } from '../paint.js';
import { createNpc, PLAYER_AURA, NPC_EVENTS, NPCS, EXPOSED, announceIncoming } from './npc.js';
import { crowdFor } from './crowd.js';

export const GUARD = {
  STRIKE_REST: 0.6, PROVOKED_TIME: 12, NOTICE: 14, LOSE: 24, HEAR: 12, ALARM: 24,
  // L87: la sospecha. SUS_RATE: lo que sube por s (0-1) viéndote (×0,5 a ×2 según la cercanía); SUS_DECAY: lo que baja por s; SUS_LOOK: desde ahí se queda mirando;
  // CROUCH_NOTICE: parte del alcance de vista que te ve agachado (9 de 14 m); HEARD/LOUD: lo que sube oyendo una pelea o corriendo a menos de LOUD_RANGE m (a más de LOUD_SPEED m/s);
  // SEARCH_TIME: s que revisa donde te vio; ALERT_TIME: s que queda alerta (sube al doble) después de perderte
  // FE1: FOV: medio ángulo (rad) que ve con todo el alcance; SIDE: medio ángulo de la vista de costado, que alcanza SIDE_REACH; por la espalda no ve (salvo a menos de FEEL m)
  FOV: 0.96, SIDE: 1.66, SIDE_REACH: 0.4, FEEL: 1.5,
  SUS_RATE: 0.8, SUS_DECAY: 0.25, SUS_LOOK: 0.3, CROUCH_NOTICE: 0.5, SUS_HEARD: 0.5, SUS_LOUD: 0.45, LOUD_RANGE: 9, LOUD_SPEED: 6.5, SEARCH_TIME: 6, ALERT_TIME: 20, ALARM_SIGN: 1.5,
  ROAM: 12, MASS: 95, XP: 180, LOOT: [4, 8],
  // FL4 (hipótesis para el encuentro y el balance de L54): tiempos en s, alcance en m, ancho de la estocada, arco del barrido
  BLOCK_CHANCE: 0.35, BLOCK_TIME: 0.6, BLOCK_DAMAGE: 0.2, BLOCK_PUSH: 0.5, BACKSTEP_NEAR: 1.3, BACKSTEP_SPEED: 4, BACKSTEP_TIME: 0.35,
};
/** FL4: el repertorio del soldado. `from`-`to`: la distancia (m) desde la que lo elige; `step`: el paso del `lunge` (m/s). */
/** F28: the spear (m): shaft, head, how much of it is behind the back hand when wielded and when carried. */
const SPEAR = { LENGTH: 2.0, HEAD: 0.22, BEHIND: 0.85, CARRY: 0.7 };
const UP_Y = new THREE.Vector3(0, 1, 0);
/** FE1: si se dibuja en el piso hacia dónde ve cada guardia (lo pone main.js: en las salas y con el estaño encendido). */
export const VISION_VIEW = { show: () => true };
/** FE1 (provisional, hasta LG13 de Gabi): su vista en el piso. Un abanico de frente con todo el alcance y los costados cortos, que se
 *  difumina (LG15). Hacia +z local; el grupo gira con él y escala con su alcance. */
function createVisionCone(scene) {
  // LG15 (Gabi, 2026-12-18): sin bordes ni líneas: el abanico se difumina hasta desaparecer, hacia el alcance y hacia los costados; donde
  // te ve agachada, apenas un poco más claro. Un solo disco con su shader (afuera del abanico, nada).
  const G = GUARD, group = new THREE.Group(), color = new THREE.Color(0xe8dcc0);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; varying vec2 vP;
      void main() {
        float r = length(vP), a = abs(atan(vP.x, vP.y));
        float side = smoothstep(${G.FOV.toFixed(3)} - 0.12, ${G.FOV.toFixed(3)} + 0.12, a);   // 0 de frente, 1 de costado
        float reach = mix(1.0, ${G.SIDE_REACH.toFixed(3)}, side);
        float fade = 1.0 - smoothstep(reach * 0.35, reach, r);   // se apaga hacia donde llega
        fade *= 1.0 - smoothstep(${G.SIDE.toFixed(3)} - 0.35, ${G.SIDE.toFixed(3)}, a);   // y hacia la espalda
        float d = (r - ${G.CROUCH_NOTICE.toFixed(3)}) / 0.05, crouch = exp(-d * d) * (1.0 - side) * 0.5;   // agachada: apenas
        float alpha = (0.108 * fade + 0.036 * crouch) * smoothstep(0.0, 0.08, r);
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
        #include <colorspace_fragment>
      }`,
  });
  material.color = color;   // (tint() cambia este color)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), material);
  group.add(disc);
  group.traverse((o) => { o.renderOrder = 2; });
  group.userData.noMap = true;   // (LG15: no sale en la foto del minimapa)
  scene?.add(group);
  return { group, tint(c) { group.traverse((o) => o.material?.color.setHex(c)); } };
}

export const ATTACKS = {
  thrust: { windup: 0.55, active: 0.12, recover: 0.6, reach: 2.4, width: 0.7, damage: 10, from: 0, to: 2.6 },
  sweep: { windup: 0.6, active: 0.15, recover: 0.75, reach: 2.3, arc: Math.PI * 2 / 3, damage: 8, from: 0, to: 2.4 },
  lunge: { windup: 0.5, active: 0.15, recover: 0.9, reach: 2.6, width: 0.7, damage: 12, from: 3, to: 4.5, step: 9 },
};

export function createGuard({ scene, heightAt, cast, at, registry, player, onDefeat = null, hostile = false, route = null }) {
  const G = GUARD;
  let mode = 'wait', wp = 0, until = 0.5 + Math.random() * 1.5, replanAt = 0, provokedUntil = -1, nextStrike = 0;
  let attack = null, blockUntil = -1, last = [], alertUntil = -1;
  let sus = 0, searchUntil = -1, alertedUntil = -1, alarmAt = -Infinity, struck = false;   // L87 (FE1: struck, le pegaste: se da vuelta aunque no te viera)
  const lastSeen = new THREE.Vector3();
  const crowd = crowdFor(player.position());
  const home = new THREE.Vector3(at[0], 0, at[1]);
  // (F35: `route`, his rounds as [x, z] points; one point is a post he does not leave)
  const waypoints = route?.map(([x, z]) => new THREE.Vector3(x, 0, z)) ?? Array.from({ length: 3 }, () => home.clone().add(new THREE.Vector3((Math.random() * 2 - 1) * G.ROAM, 0, (Math.random() * 2 - 1) * G.ROAM)));
  const to = new THREE.Vector3(), v = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3();

  /** Te ve: cerca y sin nada en el medio (de sus ojos a tu pecho). */
  function sees(npc, target, d) {
    if (!cast || d < 1) return true;
    eye.copy(npc.position).setY(npc.position.y + 1.6);
    look.copy(target).setY(target.y + 1.2).sub(eye);
    const far = look.length(), hit = cast(eye, look.normalize(), far, false);
    return !hit || hit.distance >= far - 0.3;
  }
  /** FE1: qué parte de su alcance llega hasta vos según hacia dónde mira: de frente todo, de costado SIDE_REACH, por la espalda nada. */
  function inView(npc, d) {
    if (d < G.FEEL) return 1;
    const c = (npc.heading.x * to.x + npc.heading.z * to.z) / d;
    return c >= Math.cos(G.FOV) ? 1 : c >= Math.cos(G.SIDE) ? G.SIDE_REACH : 0;
  }
  /** FE1: el punto de su ronda más cercano, para volver a ella desde donde quedó (wait suma uno al salir). */
  const rejoin = (npc) => {
    let best = 0;
    waypoints.forEach((w, i) => { if (w.distanceToSquared(npc.position) < waypoints[best].distanceToSquared(npc.position)) best = i; });
    wp = (best + waypoints.length - 1) % waypoints.length;
  };
  /** Oye una pelea: otro NPC en combate a menos de HEAR m. */
  const hears = (npc) => [...NPCS].some((o) => o !== npc && !o.down && o.inCombat && o.position.distanceTo(npc.position) < G.HEAR);

  /** Elige el ataque por distancia y ángulo (el barrido si lo rodeás o te le pegás); null si ninguno sirve desde ahí. */
  function choose(npc, d, side) {
    if (npc.onlyAttack && ATTACKS[npc.onlyAttack]) { const A = ATTACKS[npc.onlyAttack]; return d >= A.from && d <= A.to ? npc.onlyAttack : null; }   // (FG2: sala de prueba)
    const ok = Object.keys(ATTACKS).filter((k) => d >= ATTACKS[k].from && d <= ATTACKS[k].to && !(last.length === 2 && last[0] === k && last[1] === k));
    if (!ok.length) return null;
    if (ok.includes('lunge')) return 'lunge';
    if (ok.includes('sweep') && (side > 0.6 || d < 1.4)) return 'sweep';
    return ok.includes('thrust') && Math.random() < 0.75 ? 'thrust' : ok[Math.floor(Math.random() * ok.length)];
  }

  function start(npc, kind, extra = {}) {
    const A = ATTACKS[kind] ?? { windup: 0, active: extra.active ?? 0, recover: 0 };
    attack = { kind, t: 0, phase: 'windup', windup: A.windup * (ATTACKS[kind] ? npc.windupScale : 1), active: A.active, recover: A.recover,
      at: player.position().clone(), hit: false, dir: to.clone().setY(0).normalize(), ...extra };
    if (A.windup === 0) attack.phase = 'active';
    NPC_EVENTS.emit('attack:start', { npc, kind, windup: attack.windup, active: attack.active, recover: attack.recover, shape: ATTACKS[kind] ? A : null, dir: attack.dir });   // (FG2: la forma, para la zona)
    announceIncoming(npc, player.position(), { tipo: 'cuerpo' });   // L75
  }
  function strike(npc, kind) {
    last = [kind, ...last].slice(0, 2);
    npc.markCombat();
    start(npc, kind);
  }
  const end = (npc, cancel = null) => {
    // la pausa hasta el próximo ataque cuenta desde que termina este (L36: el Sosiego la alarga)
    if (ATTACKS[attack.kind]) nextStrike = npc.time + G.STRIKE_REST / npc.tempo * PLAYER_AURA.attackDelay(npc.position);
    if (cancel) NPC_EVENTS.emit('attack:cancel', { npc, kind: attack.kind, reason: cancel });
    else NPC_EVENTS.emit('attack:end', { npc, kind: attack.kind });
    attack = null;
    crowd.release(npc);   // (FL3: devuelve su turno de ataque)
  };

  /** El golpe durante la fase activa, en la forma del arma: ¿estás dentro? */
  function inShape(npc, A) {
    to.subVectors(player.position(), npc.position).setY(0);
    const d = to.length();
    if (d > A.reach + 0.4) return false;   // (0,4: tu radio)
    if (A.arc) return d < 0.3 || attack.dir.angleTo(to) <= A.arc / 2;
    const along = to.dot(attack.dir), across = Math.sqrt(Math.max(d * d - along * along, 0));
    return along > -0.3 && across <= A.width / 2 + 0.35;
  }

  function think(npc, dt) {
    const target = player.position();
    to.subVectors(target, npc.position).setY(0);
    const d = to.length();
    // F27 (test mode, for the body's pose sheets; the real circling is FL3's ring, crowd.js): `npc.circleTest = speed` walks round you at 2,5 m facing you
    if (npc.circleTest) {
      npc.markCombat(); npc.facePoint = target;
      const r = to.clone().normalize();
      npc.planVelocity(v.set(-r.z, 0, r.x).multiplyScalar(npc.circleTest).addScaledVector(r, (d - 2.5) * 1.5));
      return;
    }
    if (npc.training) { mode = 'wait'; npc.pursue = null; crowd.leave(npc); npc.planVelocity(v.set(0, 0, 0)); return; }   // el monigote de entrenamiento (panel º): quieto, no pelea
    const foe = !player.down() && !npc.soothed && (hostile || npc.time < provokedUntil || npc.rioted);
    // L87: no pasa de "no te ve" a "te persigue": la sospecha sube mientras te ve (más rápido cuanto más cerca, quieto o con el estaño de él) y baja sola
    const crouch = !!player.crouched?.(), hidden = PLAYER_AURA.concealment() <= 0, speed = player.speed?.() ?? 0;
    const notice = npc.rioted ? G.LOSE : G.NOTICE * npc.sight * PLAYER_AURA.concealment() * (crouch ? G.CROUCH_NOTICE : 1) * (mode === 'chase' ? 1 : inView(npc, d));
    const canSee = !npc.knockedBack && !npc.soothed && d < notice && sees(npc, target, d);
    let rate = 0;
    if (canSee) rate = G.SUS_RATE * (0.5 + 1.5 * (1 - d / notice)) * (crouch ? 0.5 : 1) * (npc.time < alertedUntil ? 2 : 1) * (speed < 0.5 ? 0.7 : 1);
    const heard = !npc.soothed && d < G.LOSE && hears(npc);   // una pelea cerca: viene a mirar de una (como antes de L87)
    if (heard) rate = Math.max(rate, G.SUS_HEARD);
    if (!npc.soothed && !hidden && d < G.LOUD_RANGE && speed > G.LOUD_SPEED) rate = Math.max(rate, G.SUS_LOUD);   // correr hace ruido
    if (rate > 0) lastSeen.copy(target);
    if (mode !== 'chase') sus = heard || struck || ((foe || npc.rioted) && canSee) ? 1 : Math.min(Math.max(sus + (rate > 0 ? rate : -G.SUS_DECAY) * dt, 0), 1);
    if (mode !== 'chase' && !npc.knockedBack && !npc.soothed && sus >= 1) {
      mode = 'chase'; struck = false; replanAt = 0; alarmAt = npc.time;
      // da la voz de alarma: avisa a los soldados de alrededor (los vecinos y, más lejos, los que oyen el grito)
      NPC_EVENTS.emit('alarm', { npc, kind: 'soldado', radius: G.ALARM });
      for (const o of NPCS) if (o !== npc && !o.down && o.position.distanceTo(npc.position) < G.ALARM && o.kind !== 'koloss') o.alert?.();
    } else if (mode === 'chase' && ((d > G.LOSE && npc.time > alertUntil) || npc.soothed)) { mode = 'wait'; until = npc.time + 2; sus = 0; alertedUntil = npc.time + G.ALERT_TIME; npc.pursue = null; npc.planVelocity(v.set(0, 0, 0)); crowd.leave(npc); rejoin(npc); }
    else if (mode !== 'chase' && rate > 0 && sus > G.SUS_LOOK) mode = 'suspect';
    else if (mode === 'suspect' && rate <= 0) { mode = 'search'; searchUntil = npc.time + G.SEARCH_TIME; }
    npc.susp = mode === 'chase' ? (npc.time - alarmAt < G.ALARM_SIGN ? { level: 1, stage: 'alarm' } : null) : mode === 'suspect' ? { level: sus, stage: 'suspect' } : mode === 'search' ? { level: sus, stage: 'search' } : sus > 0.05 ? { level: sus, stage: 'suspect' } : null;

    npc.pursue = mode === 'chase' ? target : null;   // FL2: rodea las paredes por la navmesh
    if (mode === 'chase') {
      // FL3: si te pelea, está en el grupo (turnos, anillo, separación); si no, no
      if (foe) { crowd.join(npc); crowd.tick(npc, dt, player.facing?.()); } else crowd.leave(npc);
      const hesitating = foe && crowd.hesitating(npc);
      // (F28: attacking he faces the way the blow goes, FL4's `dir` from its start, so the pose and the hit agree)
      npc.facePoint = attack && attack.kind !== 'block' ? facing.copy(npc.position).addScaledVector(attack.dir, 3) : target;
      if (foe && !attack && !hesitating && npc.time >= nextStrike && npc.time >= blockUntil) {
        const side = 1 - Math.abs(npc.heading.dot(to.clone().normalize()));   // 0 de frente, 1 de costado
        const kind = choose(npc, d, side);
        if (kind && crowd.request(npc)) strike(npc, kind);   // (FL3: sin turno no ataca)
      }
      if (attack) return;   // atacando no se replanea (el paso del lunge y el retroceso los pone el ataque)
      if (hesitating) {   // FL3: cayó uno cerca: duda un instante o da un paso atrás
        const back = crowd.retreatDir(npc);
        npc.planVelocity(back ? v.copy(back).multiplyScalar(npc.walkSpeed) : v.set(0, 0, 0));
        replanAt = npc.time + 0.2;
        return;
      }
      if (foe && d < G.BACKSTEP_NEAR && npc.time < nextStrike) {   // te le quedaste encima: un paso atrás
        start(npc, 'backstep', { active: G.BACKSTEP_TIME });
        return;
      }
      if (foe && !crowd.advancing(npc) && !npc.walledOff(target)) {   // (FL2: con una pared en el medio todavía no llegó al anillo: va por la navmesh)   // FL3: sin turno espera en el anillo (circula, amaga, uno a tu espalda)
        if (npc.time >= replanAt) { replanAt = npc.time + 0.25; npc.planVelocity(crowd.ringVelocity(npc, v)); }
        return;
      }
      if (npc.time >= replanAt) {
        replanAt = npc.time + 0.5;
        // corre y, cerca, afloja según lo que le falta: la orden llega hasta ~1,1 s tarde (replaneo + decisionLead) y a
        // toda carrera se pasaría de largo y te quedaría encima
        const gap = d - (foe ? 2 : 2.8);
        npc.planVelocity(gap > 0.1 ? v.copy(to).normalize().multiplyScalar(Math.min(npc.runSpeed * (npc.rioted ? 1.3 : 1), gap / 1.2)) : v.set(0, 0, 0));
      }
    } else if (mode === 'suspect') {   // L87: se queda mirando hacia vos
      npc.facePoint = target; npc.planVelocity(v.set(0, 0, 0));
    } else if (mode === 'search') {   // L87: va a donde te vio, mira alrededor y vuelve a su ronda
      const way = new THREE.Vector3().subVectors(lastSeen, npc.position).setY(0);
      if (way.length() > 1.5) { npc.facePoint = null; npc.pursue = lastSeen; if (npc.time >= replanAt) { replanAt = npc.time + 0.5; npc.planVelocity(way.normalize().multiplyScalar(npc.walkSpeed * 1.5)); } }
      else { npc.pursue = null; npc.planVelocity(v.set(0, 0, 0)); npc.facePoint = facing.copy(npc.position).add(new THREE.Vector3(Math.cos(npc.time * 0.9) * 3, 0, Math.sin(npc.time * 0.9) * 3)); }
      if (npc.time >= searchUntil) { mode = 'wait'; until = npc.time + 1; npc.facePoint = null; npc.pursue = null; sus = 0; alertedUntil = npc.time + G.ALERT_TIME; rejoin(npc); }
    } else if (mode === 'wait') {
      npc.facePoint = null; npc.pursue = null;
      if (npc.time >= until) { mode = 'patrol'; wp = (wp + 1) % waypoints.length; replanAt = 0; }
    } else {
      const goal = waypoints[wp], way = v.subVectors(goal, npc.position).setY(0);
      npc.pursue = goal;   // FE1: vuelve a su ronda rodeando las paredes (navmesh), no derecho contra el muro
      if (way.length() < 1) { mode = 'wait'; until = npc.time + 1.5 + Math.random() * 2; npc.pursue = null; npc.planVelocity(v.set(0, 0, 0)); }
      else if (npc.time >= replanAt) { replanAt = npc.time + (npc.walledOff(goal) ? 0.4 : 2); npc.planVelocity(way.normalize().multiplyScalar(npc.walkSpeed)); }
    }
  }

  const npc = createNpc({ scene, heightAt, cast, at, height: 1.85, color: 0x7a3a2c, registry, metal: 'iron', mass: G.MASS, kind: 'soldado',
    walkSpeed: 1.7, runSpeed: 4.2, decisionLead: 0.6, xpReward: G.XP, lootCoins: G.LOOT, onDefeat,
    think: (n, dt) => think(n, dt) });

  /** Avanza el ataque en curso: fases, el golpe en la activa, el paso del lunge y el retroceso. */
  function advance(dt) {
    if (npc.down || npc.stunned || npc.knockedBack) return end(npc, npc.down ? 'down' : npc.stunned ? 'stunned' : 'knocked');
    attack.t += dt;
    const a = attack, A = ATTACKS[a.kind];
    a.phase = a.t < a.windup ? 'windup' : a.t < a.windup + a.active ? 'active' : 'recover';
    if (a.kind === 'backstep') {
      if (a.phase === 'active') npc.velocity.copy(a.dir).multiplyScalar(-G.BACKSTEP_SPEED);
    } else if (A && a.phase === 'active') {
      if (A.step) npc.velocity.copy(a.dir).multiplyScalar(A.step);   // el lunge: el paso largo mientras pincha
      if (!a.hit && !a.dodged && !player.down() && inShape(npc, A) && player.invulnerable?.()) {   // FL5: rodó a tiempo: el golpe falla
        a.dodged = true;
        const perfect = !!player.dodge?.()?.perfect;
        if (perfect) a.recover += EXPOSED;
        NPC_EVENTS.emit('attack:dodge', { npc, kind: a.kind, perfect });
      } else if (!a.hit && !a.dodged && !player.down() && inShape(npc, A)) {
        a.hit = true;
        const point = player.position().clone().setY(player.position().y + 1.1);
        const result = player.hit(to.clone().normalize().multiplyScalar(5), A.damage * npc.power, npc) ?? null;
        NPC_EVENTS.emit('attack:hit', { npc, kind: a.kind, hit: true, result, target: 'player', point });
      }
    }
    if (A && !a.missReported && !a.hit && a.t >= a.windup + a.active) {   // la activa terminó sin alcanzarte: falló
      a.missReported = true;
      NPC_EVENTS.emit('attack:hit', { npc, kind: a.kind, hit: false, result: null, target: null, point: null });
    }
    if (a.t >= a.windup + a.active + a.recover) end(npc);
  }

  // (no se cuelga de update: el ataque avanza aunque esté pensando otra cosa, y se corta si lo aturden o lo noquean)
  const baseUpdate = npc.update;
  npc.update = (dt) => {
    if (attack) advance(dt);
    // (F28: the attack's body is its choreography, reactions.js ATTACK_POSES, picked in npc.js)
    baseUpdate(dt);
    holdSpear();
    showCone();
  };
  // F28: the spear in his hands: in both while a pose holds it (man.grip), else carried in the right hand, upright
  const spear = new THREE.Group(), spearDir = new THREE.Vector3(), facing = new THREE.Vector3();
  {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, SPEAR.LENGTH, 6), nearFade(new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 })));
    shaft.position.y = SPEAR.LENGTH / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.035, SPEAR.HEAD, 6), nearFade(new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.8, roughness: 0.35 })));
    head.position.y = SPEAR.LENGTH + SPEAR.HEAD / 2;
    spear.add(shaft, head);
    npc.spear = { group: spear, head, length: SPEAR.LENGTH + SPEAR.HEAD };   // (FG2: para el brillo y la estela, vfx.js)
    spear.traverse((o) => { o.castShadow = true; });
    scene?.add(spear);
  }
  function holdSpear() {
    spear.visible = npc.isArmed() && !npc.down;
    if (!spear.visible) return;
    const j = npc.man.joints, grip = npc.man.grip;
    if (grip) spearDir.copy(grip);
    else spearDir.set(0, 1, 0).addScaledVector(npc.man.forward, 0.3).normalize();
    // the butt this far behind the back (right) hand
    spear.position.copy(j.handR).addScaledVector(spearDir, -(grip ? SPEAR.BEHIND : SPEAR.CARRY));
    spear.quaternion.setFromUnitVectors(UP_Y, spearDir);
    if (npc.item) npc.item.position.copy(spear.position).addScaledVector(spearDir, SPEAR.LENGTH / 2);
  }
  // FE1: su vista en el piso, del color de lo que sospecha (calmo, sospecha, revisando); no se dibuja persiguiéndote
  const cone = createVisionCone(scene), CONE_TINT = { calm: 0xd9c9a0, suspect: 0xffa526, search: 0xff6a1f };
  let coneTint = 'calm';
  function showCone() {
    cone.group.visible = VISION_VIEW.show() && !npc.down && !npc.training && !npc.soothed && mode !== 'chase';
    if (!cone.group.visible) return;
    const t = mode === 'search' ? 'search' : mode === 'suspect' || sus > 0.05 ? 'suspect' : 'calm';
    if (t !== coneTint) cone.tint(CONE_TINT[coneTint = t]);
    cone.group.position.set(npc.position.x, npc.position.y + 0.04, npc.position.z);
    cone.group.rotation.y = Math.atan2(npc.heading.x, npc.heading.z);
    cone.group.scale.setScalar(GUARD.NOTICE * npc.sight);
  }
  const baseDispose = npc.dispose;
  npc.dispose = () => { scene?.remove(spear); scene?.remove(cone.group); baseDispose(); };
  // (L36: con el Sosiego cerca, se olvida en la mitad del tiempo)
  /** L80: los próximos n puntos de su patrulla, uno por segundo de caminata (vacío si ya te vio y no patrulla). */
  npc.futureRoute = (n) => {
    if (mode !== 'patrol' && mode !== 'wait') return [];
    const out = [], p = npc.position.clone();
    let w = mode === 'wait' ? (wp + 1) % waypoints.length : wp;
    for (let i = 0; i < n; i++) {
      let move = npc.walkSpeed;
      for (let k = 0; k < 4 && move > 0; k++) {
        const to = waypoints[w].clone().sub(p).setY(0), d = to.length();
        if (d <= move) { p.x = waypoints[w].x; p.z = waypoints[w].z; move -= d; w = (w + 1) % waypoints.length; }
        else { p.addScaledVector(to, move / d); move = 0; }
      }
      out.push(new THREE.Vector3(p.x, heightAt(p.x, p.z), p.z));
    }
    return out;
  };
  npc.onHit = (attacker) => { if (attacker === 'player') { provokedUntil = npc.time + G.PROVOKED_TIME * (PLAYER_AURA.attackDelay(npc.position) > 1 ? 0.5 : 1); struck = true; lastSeen.copy(player.position()); } };
  // FL4: a veces para tu combo con la lanza (de frente, armado, sin estar atacando): poco daño y lo empuja
  const baseTakeHit = npc.takeHit;
  npc.takeHit = (impulse, damage, attacker = null, kind = null, point = null) => {
    to.subVectors(player.position(), npc.position).setY(0);
    const facing = to.lengthSq() > 0.01 && npc.heading.dot(to.normalize()) > 0.5;
    const guarding = npc.time < blockUntil
      || (mode === 'chase' && !attack && !npc.down && !npc.stunned && npc.isArmed() && facing && Math.random() < G.BLOCK_CHANCE);
    if (attacker === 'player' && kind === 'melee' && facing && guarding) {
      if (npc.time >= blockUntil) {
        blockUntil = npc.time + G.BLOCK_TIME;
        start(npc, 'block', { active: G.BLOCK_TIME });
      }
      return baseTakeHit(impulse.clone().multiplyScalar(G.BLOCK_PUSH), damage * G.BLOCK_DAMAGE, attacker, kind);
    }
    return baseTakeHit(impulse, damage, attacker, kind, point);
  };
  /** FL4: el ataque en curso (el contrato para el gesto y los efectos), o null. */
  Object.defineProperty(npc, 'attack', { get: () => attack && { kind: attack.kind, t: attack.t, phase: attack.phase,
    windup: attack.windup, active: attack.active, recover: attack.recover, at: attack.at } });
  npc.kind = 'soldado';
  npc.isArmed = () => !npc.disarmed;   // la lanza (sin ella pega igual: así estaba en Godot)
  /** Lo avisa otro que te vio: viene a mirarte (no lo pone en combate). */
  npc.alert = () => { if (!npc.soothed && !npc.down) { alertUntil = npc.time + 8; if (mode !== 'chase') { mode = 'chase'; replanAt = 0; } } };   // (un aviso lo trae aunque esté a más de LOSE, 8 s)
  /** F28: start an attack now at the player (for the pose sheets and checks). */
  npc.strike = (kind) => { to.subVectors(player.position(), npc.position).setY(0); mode = 'chase'; strike(npc, kind); };
  npc.mode = () => mode;
  /** FE1 (for the checks): stands still at his post looking at `point`, for `secs` s. */
  npc.standFacing = (point, secs = 30) => { mode = 'wait'; until = npc.time + secs; sus = 0; npc.facePoint = npc.pursue = null; npc.halt(); npc.heading.copy(point).sub(npc.position).setY(0).normalize(); };
  npc.provoked = () => npc.time < provokedUntil;
  return npc;
}
