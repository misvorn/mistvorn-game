// La base de la gente que pelea (L27), migrada de Godot tal como estaba (scripts/npc/npc.gd, rama `godot`), sin lo
// emocional (cinc, latón, cobre: L29) ni el botín de frascos y objetos (no hay en la web): vida, golpes (take_hit:
// empujón, daño y, sin vida, noqueado knockout_time s y se levanta con todo), aturdido, el empujón del acero y el
// hierro (masa alomántica; está en el registro de metales si lleva metal) y el movimiento: las decisiones se planean
// `decisionLead` s antes de ejecutarse (planVelocity), acelera hacia lo que quiere y, empujado, el piso lo va frenando.
// El cuerpo es un monigote; choca con las paredes y pisa el suelo con los rayos del jugador (ctl.cast).
// Al caer ante el jugador suelta monedas y le da experiencia (una sola vez).
//   const npc = createNpc({ scene, heightAt, cast, at: [x, z], think(npc, dt), registry, coins, onDefeat });
//   cada cuadro: npc.update(dt) · npc.takeHit(impulso, daño, atacante) · npc.applyImpulse(dv) · npc.stun(s, desde)
import * as THREE from 'three';
import { createStickman } from './stickman.js';
import { createStats, npcBase } from './stats.js';
import { gearOf } from './gear.js';
import { ATTACK_POSES, attackWeight } from './reactions.js';
import { HIT_PUNCH } from './hit-punch.js';

const GRAVITY = 9.8, RADIUS = 0.32, KNOCKBACK = 0.7;
/** Cuánto dura la barra de vida a la vista después del último golpe (Player.COMBAT_TIMEOUT). */
export const COMBAT_TIMEOUT = 6;
const RISE_TIME = 1.6;
/** F27: faster than this (m/s) he runs to close in, spear carried upright; slower, on guard facing his foe. */
const STRAFE_MAX = 2.8;
/** F29 (7): the states that show in his body (reactions.js MOODS), the first that holds wins. */
const MOOD_ORDER = ['asleep', 'controlled', 'surrendered', 'tamed', 'panicked', 'disarmed', 'lost', 'raging', 'rioted', 'greedy', 'lured', 'disheartened', 'soothed'];
/** F29: from this push (m/s) a blow is heavy: a finisher (4 × 1.1, about 2 m) or a blow with pewter, not a plain jab (1 to 1.8). */
const HEAVY_PUSH = 4;
const UP = new THREE.Vector3(0, 1, 0);
/** L29: lo emocional (npc.gd): a qué distancia pega el domado o enfurecido, cuánto, y cada cuánto. */
export const EMOTION = { REACH: 2.2, DAMAGE: 12, STRIKE_EVERY: 1.4, RIOTED_EVERY: 0.9, RIOTED_SPEED: 1.3, RIOTED_HURT: 1.25,
  DISHEARTEN_HIT: 0.6, DISHEARTEN_SPEED: 0.6, TOUCH: 2, TAME_FOLLOW: 3, TAME_FOE: 14, SURRENDER_HEALTH: 0.3, YIELD_HEALTH: 0.25, ATTACK_LEN: 0.6, IMPACT_AT: 0.4 };
/** L36: el Sosiego del jugador (latón, brass_powers.gd): cuánto se achica la distancia a la que te ven (concealment) y
 *  cuánto más tarda en pegarte quien está cerca (attack_delay_scale). Lo llena brass-skills.js. L37: el cobre suma el
 *  Fantasma (concealment 0) y lo que multiplica tu golpe (strike_bonus: a traición, desde las sombras). */
/** L87: si ves la sospecha de los guardias a través de las paredes (el estaño encendido, hasta SIGHT_VIEW.range m); lo pone main.js. */
export const SIGHT_VIEW = { through: () => false, range: 45, camera: null };
export const PLAYER_AURA = { concealment: () => 1, attackDelay: () => 1, strikeBonus: () => 1 };
/** Todos los NPC vivos (para que el domado encuentre a quién pegarle: _tame_foe). */
/** FL5: cuánto más dura la recuperación del que erró contra una esquiva perfecta (s). */
export const EXPOSED = 0.3;
export const NPCS = new Set();
/** FL2: la navmesh (world/navmesh.js) que usan todos para rodear paredes; null y van derecho. */
let navigator = null;
export const setNavigator = (nav) => { navigator = nav; };
export const NAV_STEER = { REPATH: 0.5, MOVED: 1.5, STUCK_TIME: 1, STUCK_DIST: 0.2, MIN_DIST: 2.5, AHEAD: 0.5 };
/** FL4: los eventos de los ataques de los NPC (como cast:start/hit/end de las habilidades), para el gesto (F28) y los
 *  efectos (FG2): NPC_EVENTS.on('attack:start', ({ npc, kind, windup, active, recover }) => …); también 'attack:hit'
 *  ({ hit, result, point }: pegó o no, y qué pasó: 'hurt', 'blocked', 'parry', 'deflected' o null si no te alcanzó),
 *  'attack:end' y 'attack:cancel' ({ reason }: 'stunned', 'down', 'knocked'). L51: también 'alarm' ({ npc, kind, radius }): el que
 *  da la voz de alarma al verte (el soldado, el Ojo de estaño, el Buscador): el sonido del grito es de Fabri (LF3).
 *  F32: 'hit' ({ npc, impulse, damage, attacker, kind, killed, point, guarded }) cada golpe que le entra (takeHit) y 'pop' ({ npc })
 *  cuando el que murió revienta y desaparece (hit-punch.js los hace sentir).
 *  L75: 'attack:incoming' ({ npc, dir, metal, dist, tipo }) cuando un ataque sale hacia el jugador desde más de WARN_DIST m: `dir` es la
 *  dirección (unitaria, en el mundo) desde el jugador hacia el atacante, `metal` el del ataque (un id de metals.js) o null si no usa
 *  metal (cuerpo a cuerpo), `tipo` 'cuerpo' | 'moneda' | 'emocion'. Lo consume Sentir el golpe (L82); las flechas las dibuja LG9. */
export const NPC_EVENTS = (() => {
  const listeners = { 'attack:start': [], 'attack:hit': [], 'attack:end': [], 'attack:cancel': [], 'attack:dodge': [], 'attack:incoming': [], alarm: [], hit: [], pop: [] };
  return { on(type, f) { listeners[type].push(f); }, emit(type, data) { for (const f of listeners[type]) f({ type, ...data }); } };
})();
/** L75: de más lejos que esto (m) un ataque avisa con 'attack:incoming'; más cerca lo ves venir. */
export const WARN_DIST = 20;
const WARN_EVERY = 1.5;   // s entre avisos del mismo atacante y tipo (las emociones se aplican cada cuadro)
/** L75: avisa que `npc` lanza un ataque hacia `target` (un punto): solo si está a más de WARN_DIST. */
export function announceIncoming(npc, target, { metal = null, tipo = 'cuerpo' } = {}) {
  const dx = npc.position.x - target.x, dy = npc.position.y - target.y, dz = npc.position.z - target.z, dist = Math.hypot(dx, dy, dz);
  if (dist <= WARN_DIST) return false;
  const sent = (npc.warnedAt ??= {});
  if (npc.time - (sent[tipo] ?? -Infinity) < WARN_EVERY) return false;
  sent[tipo] = npc.time;
  NPC_EVENTS.emit('attack:incoming', { npc, dir: { x: dx / dist, y: dy / dist, z: dz / dist }, metal, dist, tipo });
  return true;
}
/** L51: qué tan bueno es un enemigo jugando (el panel º). `health`, `power` (daño que hace), `tempo` (qué tan seguido ataca),
 *  `windup` (cuánto avisa antes de pegar: más corto, más difícil de leer), `speed` y `sight` (cuánto lejos te nota). */
export const DIFFICULTY = {
  facil: { name: 'Fácil', health: 0.6, power: 0.6, tempo: 0.7, windup: 1.3, speed: 0.85, sight: 0.8 },
  medio: { name: 'Medio', health: 1, power: 1, tempo: 1, windup: 1, speed: 1, sight: 1 },
  dificil: { name: 'Difícil', health: 1.8, power: 1.4, tempo: 1.5, windup: 0.85, speed: 1.12, sight: 1.3 },
};
/** Le pone esa dificultad al NPC (una vez, al crearlo). Cada tipo lee `npc.power`, `npc.tempo`, `npc.windupScale` y `npc.sight`. */
export function setDifficulty(npc, level = 'medio') {
  const D = DIFFICULTY[level] ?? DIFFICULTY.medio;
  npc.level = DIFFICULTY[level] ? level : 'medio';
  npc.maxHealth = Math.round(npc.maxHealth * D.health / (npc.healthScale ?? 1)); npc.healthScale = D.health; npc.health = npc.maxHealth;
  npc.power = D.power; npc.tempo = D.tempo; npc.windupScale = D.windup; npc.sight = D.sight;
  npc.runSpeed *= D.speed / (npc.speedScale ?? 1); npc.walkSpeed *= D.speed / (npc.speedScale ?? 1); npc.speedScale = D.speed;
  if (npc.item) npc.item.label = `${npc.item.label.split(' · ')[0]} · ${D.name.toLowerCase()}`;
  return npc;
}
/** El cartel provisional de cada estado (hasta los efectos de Gabi), del más al menos importante. */
export const STATE_LABELS = [['asleep', 'Dormido', '#8fb4e0'], ['surrendered', 'Rendido', '#e8e8e8'], ['tamed', 'Domado', '#7fd17f'], ['panicked', 'Huyendo', '#f0c040'],
  ['lost', 'Te perdió', '#9aa8c0'], ['rioted', 'Enardecido', '#e85a3a'], ['soothed', 'Aplacado', '#5aa0e8'],
  ['disheartened', 'Desalentado', '#8a7ac8'], ['greedy', 'Avaricia', '#e0c050'], ['lured', 'Distraído', '#d98a4a'], ['controlled', 'Controlado', '#c04aa8'], ['raging', 'Furia', '#e85a3a'], ['disarmed', 'Desarmado', '#b0b0b0']];

export function createNpc({ scene, heightAt, cast = null, at = [0, 0], height = 1.8, color = 0x9a8f80, think = null,
  registry = null, metal = null, mass = 75, maxHealth = 60, knockoutTime = 8, walkSpeed = 1.5, runSpeed = 5,
  decisionLead = 0.5, accel = 10, xpReward = 60, lootCoins = [1, 3], onDefeat = null, heavy = 0, kind = 'npc', rank = 1 }) {   // (L69: `kind` y `rank` dan sus stats)   // (LF2: `heavy`, el paso pesado del monigote)
  const man = createStickman({ height, color, groundAt: heightAt, cast, heavy });
  scene.add(man.object);
  const position = new THREE.Vector3(at[0], heightAt(at[0], at[1]), at[1]), velocity = new THREE.Vector3();
  const desired = new THREE.Vector3(), pending = new THREE.Vector3(), face = new THREE.Vector3(0, 0, -1), local = { fwd: 0, side: 0 };
  const flat = new THREE.Vector3(), o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), still = new THREE.Vector3();
  let corpseT = 0, switchAt = Infinity, knockback = 0, stunUntil = -1, downUntil = -1, riseT = Infinity, combatAt = -Infinity;
  let trailAt = -1;   // L80: cuándo guardó su último paso (Rastro)
  let looted = false, gesture = null, onFloor = true, disarmedUntil = -1, gone = false;   // (F32: gone, popped and removed)
  // FL2: el camino a `pursue` (el punto al que va, que pone quien lo piensa) por la navmesh, y la detección de trabado
  let stuckTotal = 0, walledAt = -Infinity, walled = false;
  let route = null, routeAt = -Infinity, routeFor = null, routeI = 1, stuckAt = 0, stuckFrom = null, stuckN = 0;
  const waypoint = new THREE.Vector3(), routeGoal = new THREE.Vector3(), aimed = new THREE.Vector3();
  /** El punto al que apuntar para llegar a `goal`: él mismo si el camino está libre, o la próxima esquina de la navmesh. */
  function steerPoint(goal) {
    const S = NAV_STEER, dx = goal.x - position.x, dz = goal.z - position.z, dist = Math.hypot(dx, dz);
    if (dist < S.MIN_DIST || !navigator?.ready) return null;
    flat.set(dx / dist, 0, dz / dist);
    if (cast && !stuckN && ![0.5, 1.3].some((h) => cast(o.set(position.x, position.y + h, position.z), flat, Math.min(dist, 12)))) { route = null; return null; }   // despejado: derecho
    if (npc.time >= routeAt || !routeFor || routeFor.distanceTo(goal) > S.MOVED) {
      routeAt = npc.time + S.REPATH; routeFor = (routeFor ?? routeGoal).copy(goal); routeI = 1;
      route = navigator.path(position, goal);
      if (stuckN) stuckN = 0;
    }
    if (!route) return null;
    while (routeI < route.length - 1 && Math.hypot(route[routeI].x - position.x, route[routeI].z - position.z) < navigator.corner) routeI++;
    return waypoint.copy(route[Math.min(routeI, route.length - 1)]);
  }
  // F29: what his body is reacting to (reactions.js): { name, t, dur, mirror }
  let reaction = null, mood = null, stopT = 0, guardW = 0;   // (F27: guardW, how much he is on guard)   // (F30: stopT, his hitstop)
  // L29: hasta cuándo dura cada estado (s de su tiempo); el domado sigue a `tamedBy` ({ position }) y pelea por él
  let riotedUntil = -1, soothedUntil = -1, disheartenUntil = -1, panicUntil = -1, tameUntil = -1, lostUntil = -1, cloudUntil = -1;
  let recognizedUntil = -1, recognizedBy = null, resistCutUntil = -1, resistCut = 0;   // (L70: reconocido y Sondeo)
  let tamedBy = null, nextEmotionStrike = 0, emotionAttack = null, emotionReplan = 0;
  const panicFrom = new THREE.Vector3();
  // L35: Avaricia (va a la moneda), la Tormenta (pelea contra `rageFoe`) y a quién le da experiencia lo que mate
  let greedUntil = -1, rageUntil = -1, rageFoe = null, xpTo = null, xpShare = 0, xpUntil = -1;
  const greedPoint = new THREE.Vector3();
  let luredUntil = -1, controlUntil = -1, slowUntil = -1, slowK = 1, sleepUntil = -1;   // (L84: la Zona de sosiego lo hace lento)   // (L83: Discordia, el cinc que lo controla)
    // L81: el Señuelo de cobre lo manda hacia `luredPoint` (no es avaricia)
  const luredPoint = new THREE.Vector3();

  /** El piso bajo (x, z) cerca de `y`: el terreno o lo que haya encima (techos, escalones). */
  function floorAt(x, z, y) {
    const g = heightAt(x, z);
    if (!cast) return g;
    const hit = cast(o.set(x, y + 0.6, z), down, y + 0.6 - g);
    return hit ? Math.max(g, hit.point.y) : g;
  }
  /** Avanza lo horizontal de este cuadro sin atravesar paredes: a la altura de las rodillas y del pecho. */
  function slide(dt) {
    flat.set(velocity.x, 0, velocity.z);
    let len = flat.length() * dt;
    if (len < 1e-5) return;
    flat.normalize();
    for (const h of [0.5, 1.3]) {
      const hit = cast?.(o.set(position.x, position.y + h, position.z), flat, len + RADIUS);
      if (!hit) continue;
      len = Math.max(hit.distance - RADIUS, 0);
      const n = hit.normal, into = velocity.x * n.x + velocity.z * n.z;
      if (into < 0) { velocity.x -= n.x * into; velocity.z -= n.z * into; }   // se desliza a lo largo de la pared
    }
    position.addScaledVector(flat, len);
  }

  /** F28: the body of an attack (FL4's npc.attack) as a choreography in phase time (0-1 wind-up, 1-2 active, 2-3
   *  recovery), with the fists when he has lost his spear; null for none. */
  function attackPose(a) {
    if (!a) return null;
    const name = npc.isArmed?.() === false && a.kind !== 'backstep' && !a.pose ? 'punch' : (ATTACK_POSES[a.kind] ? a.kind : a.pose);   // (L51: `pose`, la de un ataque parecido mientras el koloss no tiene la suya)
    if (!ATTACK_POSES[name]) return null;
    const span = (t, d) => (d > 0 ? Math.min(t / d, 1) : 1);
    const t = span(a.t, a.windup) + span(a.t - a.windup, a.active) * (a.t >= a.windup) + span(a.t - a.windup - a.active, a.recover) * (a.t >= a.windup + a.active);
    return { name, t, w: attackWeight(t), phased: true, mirror: false };
  }

  /** F29: which reaction a blow calls for: on the guard while blocking, else by where it shoves him and how hard. */
  function reactTo(impulse) {
    if (npc.attack?.kind === 'block') return { name: 'blocked', t: 0, dur: 0.45, mirror: false };
    const hx = man.forward.x, hz = man.forward.z;
    const f = impulse.x * hx + impulse.z * hz, r = impulse.x * -hz + impulse.z * hx;   // along him and to his right
    const heavy = impulse.length() >= HEAVY_PUSH, side = Math.abs(r) > Math.abs(f);
    const name = side ? 'side' : f < 0 ? 'front' : 'back';
    return { name: heavy ? `heavy${name[0].toUpperCase()}${name.slice(1)}` : name, t: 0, dur: heavy ? 1 : 0.55, mirror: side && r < 0, amp: npc.flinch };
  }

  const npc = {
    /** L69: rango y stats (resistencias, sigilo, detección) según el `kind` con que se creó. */
    rank, stats: createStats({ base: npcBase(kind, rank) }),
    /** L70: lo que lleva (`metal: true` = se puede agarrar con hierro; ver gear.js). */
    gear: gearOf(kind),
    /** L80 (Rastro): dónde estuvo (un punto por segundo, los últimos 10) y, si patrulla, dónde va a estar (`futureRoute(n)`: n puntos, uno por segundo). */
    trail: [], futureRoute: null,
    position, velocity, man, height, radius: RADIUS, maxHealth, health: maxHealth, mass, walkSpeed, runSpeed, xpReward,
    /** Noqueado: tumbado hasta que se levanta. */
    down: false,
    /** Hacia dónde mira cuando está quieto (un punto), o null. */
    facePoint: null,
    /** Tiempo propio (s de mundo). */
    time: 0,
    /** Lo de alomancia de los sentidos (senses.js): qué quema. */
    burning: [],
    /** Hacia dónde mira, en el plano (para los golpes por la espalda, L28). */
    heading: new THREE.Vector3(0, 0, -1),
    /** FL3: la velocidad que quiere llevar, respecto de hacia dónde mira (m/s): fwd > 0 avanza, < 0 retrocede; side > 0 a su
     *  derecha, < 0 a su izquierda. Para que el gesto (F27) sepa si avanza, retrocede o camina de lado. */
    get desiredLocal() {
      const h = npc.heading;
      local.fwd = desired.x * h.x + desired.z * h.z; local.side = -desired.x * h.z + desired.z * h.x;
      return local;
    },
    /** Su lugar en el registro de metales, solo con metal en la mano (isArmed, L49): lo usan las habilidades de hierro (Arrastre, Tirón masivo); el empuje y el tirón de Q y E no lo agarran. */
    item: null,
    /** Mientras golpea: { u (0 a 1), at (Vector3) } para el gesto del cuerpo. */
    set gesture(g) { gesture = g; },
    get stunned() { return npc.time < stunUntil; },
    get knockedBack() { return knockback > 0; },
    get inCombat() { return npc.time - combatAt < COMBAT_TIMEOUT; },
    markCombat() { combatAt = npc.time; },
    /** Programa una velocidad que se aplica dentro de decisionLead s (plan_velocity); si ya había una en camino, la
     *  reemplaza sin correr la espera (si no, replanear más seguido que decisionLead no lo dejaría moverse nunca). */
    planVelocity(v) {
      pending.copy(v);
      const S = NAV_STEER, speed = v.length();
      if (npc.pursue && speed > 0.1 && navigator) {   // FL2: yendo hacia `pursue` con una pared en el medio, va por la navmesh
        const gx = npc.pursue.x - position.x, gz = npc.pursue.z - position.z, gl = Math.hypot(gx, gz) || 1;
        if ((v.x * gx + v.z * gz) / (speed * gl) > S.AHEAD) {
          const w = steerPoint(npc.pursue);
          if (w) { aimed.set(w.x - position.x, 0, w.z - position.z).normalize().multiplyScalar(speed); pending.copy(aimed); }
        }
      }
      if (switchAt === Infinity) switchAt = npc.time + decisionLead;
    },
    /** FE1 (for the checks): stops dead, with nothing planned. */
    halt() { desired.set(0, 0, 0); pending.set(0, 0, 0); switchAt = Infinity; velocity.set(0, 0, 0); },
    /** FL2: ¿hay una pared entre él y `goal` (con camino por la navmesh)? Se mira cada 0,3 s. Así los que esperan en el anillo de FL3 saben que no llegaron. */
    walledOff(goal) {
      if (npc.time >= walledAt) { walledAt = npc.time + 0.3; walled = !!steerPoint(goal); }
      return walled;
    },
    /** FL2: el punto al que persigue (lo pone quien lo piensa cada vez que va a por alguien, o null). */
    pursue: null,
    /** FL2: cuántas veces se trabó (quiso moverse y casi no avanzó en un segundo), para los chequeos. */
    get stuckCount() { return stuckTotal; },
    /** Empujón alomántico o de un golpe (apply_allomantic_impulse). */
    applyImpulse(dv) { velocity.add(dv); knockback = KNOCKBACK; if (dv.y > 0.5) onFloor = false; },
    /** LF3: un gesto del cuerpo entero sin golpe (reactions.js: 'shout'), si no está en otra cosa. */
    react(name, dur) { if (!npc.down && !reaction && !npc.attack) reaction = { name, t: 0, dur, mirror: false }; },
    /** Aturdido `time` s por un golpe que vino de `from` (0: solo el tambaleo). LF6, LF7: `pose`, cómo se lo ve
     *  mientras (reactions.js: 'parried', 'guardBroken', 'asleep', 'controlled'). */
    stun(time, from, pose = 'parried') {
      stunUntil = time > 0 ? npc.time + time : -1;
      npc.planVelocity(o.set(0, 0, 0)); desired.set(0, 0, 0);
      // (a parry: reeling, then dazed for as long as it lasts; a critical's stun(0) keeps the blow it came with)
      if (!npc.down && time > 0) reaction = { name: pose, t: 0, dur: time, mirror: false, amp: npc.flinch };
    },
    /** Golpe cuerpo a cuerpo o de moneda: empujón, daño y, sin vida, noqueado (take_hit). attacker: 'player', otro npc o null. */
    takeHit(impulse, damage, attacker = null, kind = null, point = null) {   // (FL4: kind 'melee' para los puños, que el soldado puede bloquear; F32: point, dónde entró una moneda)
      // L51: una moneda suelta no lo noquea ni lo frena (solo un empujoncito, sin tambaleo); los golpes y la Lanza de acero, sí
      if (kind === 'coin') velocity.addScaledVector(impulse, 0.3);
      else npc.applyImpulse(o.copy(impulse).addScaledVector(UP, impulse.length() * 0.25));
      if (npc.down) return;
      if (attacker === 'player') damage *= PLAYER_AURA.strikeBonus(npc);   // (L37: antes de marcar el combate)
      if (attacker) { npc.markCombat(); soothedUntil = -1; }   // un golpe rompe la calma
      if (npc.rioted) damage *= EMOTION.RIOTED_HURT;
      if (attacker?.disheartened) damage *= EMOTION.DISHEARTEN_HIT;
      npc.onHit?.(attacker);
      if (damage > 0 && attacker && kind !== 'coin') reaction = reactTo(impulse);
      if (attacker === 'player') damage *= npc.playerHurt;   // (L34: la Marca del cazador, ×1,25)
      npc.health -= damage;
      const killed = npc.health <= 0;
      if (killed) {
        npc.health = 0; npc.down = true; corpseT = 0; riseT = Infinity;
        npc.planVelocity(o.set(0, 0, 0)); desired.set(0, 0, 0);
        if (attacker === 'player' && !looted) { looted = true; onDefeat?.(npc, lootCoins); }
        else if (attacker?.xpReceiver?.() && !looted) { looted = true; onDefeat?.(npc, [0, 0], attacker.xpShare); }   // L35: sin botín
      }
      // F32: the punch of it (on the spear, guard.js: a block)
      NPC_EVENTS.emit('hit', { npc, impulse, damage, attacker, kind, killed, point, guarded: kind === 'melee' && npc.attack?.kind === 'block' });
    },
    /** Lo pone de pie con toda la vida (para probar). */
    revive() {
      man.object.scale.setScalar(1); man.object.position.set(0, 0, 0); man.material.emissive.setScalar(0);
      npc.down = false; corpseT = 0; npc.health = npc.maxHealth; riseT = Infinity; downUntil = -1; stunUntil = -1; looted = false; disarmedUntil = -1;
      reaction = null;
      riotedUntil = soothedUntil = disheartenUntil = panicUntil = tameUntil = lostUntil = cloudUntil = -1; tamedBy = null;
      greedUntil = rageUntil = xpUntil = luredUntil = controlUntil = slowUntil = -1; rageFoe = xpTo = null;
      npc.surrendered = false; emotionAttack = null;
    },

    // --- L29: estados (npc.gd, emotions.gd) ---
    /** Rendido (latón avivado con poca vida): quieto, sin pelear, para siempre. */
    surrendered: false,
    /** Si le hacen efecto las emociones: en pie, sin rendirse y fuera de una nube de cobre. */
    get feelsEmotions() { return !npc.down && !npc.surrendered && npc.time >= cloudUntil; },
    /** Cinc: imprudente, te ve de más lejos, corre y pega más rápido y recibe +25 %. */
    get rioted() { return npc.time < riotedUntil; },
    /** Latón: deja de atacarte hasta que se le pase o le peguen. */
    get soothed() { return npc.time < soothedUntil; },
    /** Latón: pega un 40 % menos y es más lento. */
    get disheartened() { return npc.time < disheartenUntil; },
    /** Huye (Pánico). */
    get panicked() { return npc.time < panicUntil; },
    /** Domado: te sigue y pelea por vos. */
    get tamed() { return npc.time < tameUntil && !!tamedBy; },
    /** Te perdió de vista (cobre): se queda buscando. */
    get lost() { return npc.time < lostUntil; },
    /** Cinc o latón de alguien (strength 2 = avivado), 2 s que se renuevan mientras lo quemen (apply_emotion). */
    applyEmotion(metal, strength) {
      if (!npc.feelsEmotions) return false;
      if (metal === 'zinc') { riotedUntil = Math.max(riotedUntil, npc.time + 2); soothedUntil = -1; }
      else {
        soothedUntil = npc.time + 2; riotedUntil = -1;
        if (strength > 1 && npc.health < npc.maxHealth * EMOTION.SURRENDER_HEALTH) npc.surrender();
      }
      return true;
    },
    riot(time) { if (!npc.feelsEmotions) return false; riotedUntil = Math.max(riotedUntil, npc.time + time); soothedUntil = -1; return true; },
    /** F34: `sleep` (Aplacar, L84): además se duerme; lo despierta un golpe o lo que le saque la calma. */
    get asleep() { return npc.time < sleepUntil && npc.soothed; },
    soothe(time, sleep = false) { if (!npc.feelsEmotions) return false; if (sleep) sleepUntil = npc.time + time; soothedUntil = Math.max(soothedUntil, npc.time + time); riotedUntil = rageUntil = -1; return true; },
    /** L70: reconocido (Pulso, Sondeo): se sabe qué es (tipo, metales, nivel) `time` s. `by` = quién lo reconoció. */
    recognize(time = 30, by = null) { recognizedUntil = npc.time + time; recognizedBy = by; return true; },
    get recognized() { return npc.time < recognizedUntil; },
    get recognizedBy() { return npc.recognized ? recognizedBy : null; },
    /** Segundos que le quedan de reconocido y de resistencia recortada (0 = ninguno). */
    get recognizedLeft() { return Math.max(recognizedUntil - npc.time, 0); },
    get resistCutLeft() { return Math.max(resistCutUntil - npc.time, 0); },
    /** L70 (Sondeo): baja su resistencia alomántica `fraction` (0,3 = 30 %) `time` s. */
    cutResistance(fraction, time) { resistCut = Math.min(Math.max(fraction, 0), 1); resistCutUntil = npc.time + time; return true; },
    /** Su resistencia alomántica ahora, con el Sondeo aplicado. */
    allomanticResist() { return npc.stats.stat('resist_allomantic') * (npc.time < resistCutUntil ? 1 - resistCut : 1); },
    dishearten(time) { if (!npc.feelsEmotions) return false; disheartenUntil = Math.max(disheartenUntil, npc.time + time); return true; },
    /** Huye de `from` `time` s (y deja de estar domado). */
    panic(time, from) {
      if (!npc.feelsEmotions) return false;
      panicUntil = Math.max(panicUntil, npc.time + time); panicFrom.copy(from); tameUntil = -1; emotionReplan = 0;
      return true;
    },
    /** Te sigue a `who` ({ position }) y pelea por él `time` s (los fuertes, menos: el que lo llama lo decide). */
    tame(time, who) {
      if (!npc.feelsEmotions) return false;
      tameUntil = npc.time + time; tamedBy = who; panicUntil = greedUntil = luredUntil = -1; emotionReplan = 0;
      npc.shareXp(who, 1, time);
      return true;
    },
    untame() { tameUntil = -1; tamedBy = null; xpUntil = -1; },
    /** L35 (greed_for): va a buscar la moneda de `point` `time` s, sin hacerte caso. */
    greed(time, point) {
      if (!npc.feelsEmotions) return false;
      greedUntil = npc.time + time; greedPoint.copy(point); emotionReplan = 0;
      return true;
    },
    get greedy() { return npc.time < greedUntil; },
    get lured() { return npc.time < luredUntil; },
    get controlled() { return npc.time < controlUntil && !npc.down; },
    /** L83 (Discordia): `time` s peleando contra el enemigo que tenga más cerca; si no hay otro, se queda quieto. */
    control(time) {
      if (npc.down || npc.surrendered || npc.tamed || !npc.feelsEmotions) return false;
      controlUntil = npc.time + time; panicUntil = greedUntil = luredUntil = rageUntil = -1; emotionReplan = 0;
      return true;
    },
    /** L37 (lure_to, el Señuelo de cobre; L81: estado propio, "Distraído"): va hacia `point` `time` s, aunque queme cobre; con time 0 lo suelta. */
    lure(point, time) {
      if (npc.down || npc.surrendered || npc.tamed) return false;
      luredUntil = npc.time + time; luredPoint.copy(point); emotionReplan = 0;
      return true;
    },
    /** L81 (Paso de humo): limpia lo que le hicieron las emociones y el cobre (enardecido, aplacado, desalentado, huyendo, distraído). */
    clearMoods() { riotedUntil = soothedUntil = disheartenUntil = panicUntil = luredUntil = slowUntil = -1; },
    /** L84 (Zona de sosiego): se mueve a `factor` de su velocidad `time` s. */
    slow(factor, time) { slowK = factor; slowUntil = npc.time + time; },
    get slowed() { return npc.time < slowUntil; },
    /** L35 (rage_at): pelea contra `foe` `time` s (la Tormenta). */
    rage(foe, time) { rageFoe = foe; rageUntil = npc.time + time; emotionReplan = 0; },
    get raging() { return npc.time < rageUntil && !!rageFoe && !rageFoe.down; },
    /** L35 (_share_xp): si mata a alguien en `time` s, `share` de su experiencia es de `who`. */
    shareXp(who, share, time) {
      if (!who) return;
      xpShare = Math.max(share, npc.xpReceiver() ? xpShare : 0); xpTo = who; xpUntil = Math.max(xpUntil, npc.time + time);
    },
    xpReceiver: () => (npc.time < xpUntil ? xpTo : null),
    get xpShare() { return xpShare; },
    /** Deja de seguirte `time` s y se queda buscando (cobre). */
    loseTrack(time) { if (!npc.down && !npc.tamed) lostUntil = Math.max(lostUntil, npc.time + time); },
    /** `time` s bajo una nube de cobre: inmune a las emociones. */
    cloud(time) { cloudUntil = Math.max(cloudUntil, npc.time + time); },
    surrender() { npc.surrendered = true; npc.untame(); npc.markCombat(); },
    /** L36 (yield_to): con poca vida se rinde, suelta el arma y su botín y te da `share` de su experiencia sin caer. */
    yieldTo(share) {
      if (!npc.feelsEmotions || npc.health > npc.maxHealth * EMOTION.YIELD_HEALTH) return false;
      npc.surrender(); npc.disarm(1e6);
      if (!looted) { looted = true; onDefeat?.(npc, lootCoins, share); }
      return true;
    },
    /** El estado que se le ve (el más importante), o null. */
    get state() { return STATE_LABELS.find(([k]) => npc[k])?.[0] ?? null; },
    /** L32: el hierro lo arrastra hacia `dir` a `speed` m/s (pull_toward). */
    pullToward(dir, speed, dt) {
      const h = Math.hypot(dir.x, dir.z);
      if (h < 0.01) return;
      const step = 90 * dt;
      velocity.x += THREE.MathUtils.clamp(dir.x / h * speed - velocity.x, -step, step);
      velocity.z += THREE.MathUtils.clamp(dir.z / h * speed - velocity.z, -step, step);
      knockback = 0.3;
    },
    /** L32: sin su arma de metal `time` s (el Desarme). */
    disarm(time) { disarmedUntil = npc.time + time; },
    get disarmed() { return npc.time < disarmedUntil; },
    /** Si lleva un arma de metal que se le puede quitar (lo dice cada tipo: guard.js). */
    isArmed: () => false,
    /** Lo que mueve su cabeza: lo decide cada tipo (guard.js). */
    onHit: null,
    /** L34: lo que multiplica el daño que le hace el jugador (marcado, 1,25). */
    playerHurt: 1,
    /** L51: lo llama al desaparecer el cuerpo (main.js lo saca de las listas). */
    onRemove: null,
    /** L51: dificultad (setDifficulty): daño, ritmo de ataque, aviso antes de pegar y alcance de la vista, todos ×1 por defecto. */
    power: 1, tempo: 1, windupScale: 1, sight: 1, level: 'medio',
    /** LF2: cuánto se le nota un golpe en el cuerpo, de 0 a 1 (el koloss, pesado, apenas se mueve). */
    flinch: 1,
    /** F30: freeze his animation `s` seconds (a blow's hitstop); he keeps moving and thinking. */
    hitstop(s) { stopT = Math.max(stopT, s); },
    update(dt) {
      if (dt <= 0 || gone) return;
      npc.time += dt;
      if (npc.time - trailAt >= 1 && !npc.down) { trailAt = npc.time; npc.trail.push(position.clone()); if (npc.trail.length > 10) npc.trail.shift(); }
      if (npc.down) {   // L51: muerto no se levanta. F32: cae, queda tirado POP.LIE s, se infla (POP.INFLATE s) y revienta: desaparece
        corpseT += dt;
        const P = HIT_PUNCH.POP, swell = (corpseT - P.LIE) / P.INFLATE;
        // LG2 (Gabi): el que tiene `corpseLie` (el koloss) no revienta: queda tirado esos segundos y se va sin el estallido
        if (npc.corpseLie && corpseT >= npc.corpseLie) { gone = true; npc.dispose(); npc.onRemove?.(npc); return; }
        if (!npc.corpseLie && swell >= 1) { NPC_EVENTS.emit('pop', { npc, point: man.joints.pelvis.clone() }); gone = true; npc.dispose(); npc.onRemove?.(npc); return; }
        if (!npc.corpseLie && swell > 0) {   // (swelling about his middle: the body's joints are in world space, so the group scales around that point)
          const k = 1 + P.SWELL * Math.sin(0.5 * Math.PI * swell);
          man.object.scale.setScalar(k); man.object.position.copy(man.joints.pelvis).multiplyScalar(1 - k);
          man.material.emissive.setScalar(HIT_PUNCH.FLASH_WHITE * swell);
        }
      }
      if (npc.down || npc.stunned) { desired.set(0, 0, 0); switchAt = Infinity; emotionAttack = null; }
      else if (!emotionThink()) think?.(npc, dt);
      updateEmotionAttack(dt);
      if (npc.time >= switchAt) { desired.copy(pending); switchAt = Infinity; }
      if (knockback > 0) {
        knockback -= dt;
        if (onFloor) {   // empujado: el piso lo va frenando
          const h = Math.hypot(velocity.x, velocity.z), slow = Math.max(h - 9 * dt, 0) / (h || 1);
          velocity.x *= slow; velocity.z *= slow;
        }
      } else {
        const step = accel * dt;
        const k = (npc.disheartened ? EMOTION.DISHEARTEN_SPEED : 1) * (npc.time < slowUntil ? slowK : 1);   // (_speed_scale)
        velocity.x += THREE.MathUtils.clamp(desired.x * k - velocity.x, -step, step);
        velocity.z += THREE.MathUtils.clamp(desired.z * k - velocity.z, -step, step);
      }
      velocity.y -= GRAVITY * dt;
      slide(dt);
      // FL2: trabado = quiso moverse y en un segundo casi no avanzó; rehace el camino
      if (npc.time >= stuckAt) {
        if (stuckFrom && desired.lengthSq() > 1 && !npc.down && !npc.stunned && !(knockback > 0) && Math.hypot(position.x - stuckFrom.x, position.z - stuckFrom.z) < NAV_STEER.STUCK_DIST) { stuckN++; stuckTotal++; routeAt = 0; }
        stuckFrom = (stuckFrom ?? new THREE.Vector3()).copy(position); stuckAt = npc.time + NAV_STEER.STUCK_TIME;
      }
      const floor = floorAt(position.x, position.z, position.y);
      if (position.y + velocity.y * dt <= floor) { position.y = floor; velocity.y = 0; onFloor = true; }
      else { position.y += velocity.y * dt; onFloor = false; }
      if (npc.item) {
        npc.item.position.set(position.x, position.y + height * 0.667, position.z);
        registry?.show(npc.item, npc.isArmed());   // (L49: sin metal en la mano no lo alcanzan las habilidades de hierro)
      }
      // hacia dónde mira: hacia donde anda o, quieto, al punto que le interesa
      const sp = Math.hypot(velocity.x, velocity.z);
      if (npc.facePoint && sp < 0.4) face.set(npc.facePoint.x - position.x, 0, npc.facePoint.z - position.z);
      // (F27: fighting, armed, not running, he keeps facing his foe and steps sideways or back)
      const squared = npc.inCombat && npc.isArmed?.() && !npc.heavy && !!npc.facePoint && sp < STRAFE_MAX && !npc.knockedBack;
      if (squared && face.set(npc.facePoint.x - position.x, 0, npc.facePoint.z - position.z).lengthSq() > 1e-4) npc.heading.copy(face).normalize();
      else if (sp >= 0.4 && !npc.knockedBack) npc.heading.set(velocity.x / sp, 0, velocity.z / sp);
      else if (npc.facePoint && face.lengthSq() > 1e-4) npc.heading.copy(face).normalize();
      // el cuerpo: tumbado (un golpe "hurt" que no se levanta hasta que se recupera), el tambaleo de un golpe, o el gesto
      riseT += dt;
      let impact = null;
      if (npc.down) impact = { kind: 'dead', t: corpseT };   // (F32: a clean collapse, then still)
      else if (riseT < RISE_TIME) impact = { kind: 'hurt', t: 0.47 + 0.53 * riseT / RISE_TIME };
      // F29: the reaction he is in (or his guard up while he blocks: FL4's `block`), unless down or getting up
      const adt = stopT > 0 || corpseT > HIT_PUNCH.POP.LIE ? 0 : dt;   // (F30: through a hitstop his body holds its pose; F32: and while he swells)
      stopT -= dt;
      if (reaction) { reaction.t += adt; if (reaction.t >= reaction.dur || impact) reaction = null; }
      guardW += ((squared && !npc.down ? 1 : 0) - guardW) * (1 - Math.exp(-6 * dt));
      // (7) else how his emotional state (L29) shows in how he carries himself, eased in from when it began
      const m = MOOD_ORDER.find((k) => npc[k]) ?? null;
      if (m !== mood?.name) mood = m ? { name: m, t: 0, dur: Infinity, mirror: false } : null;
      else if (mood) mood.t += adt;
      const a = npc.attack, body = impact ? null : reaction
        ?? (a?.kind === 'block' ? { name: 'guard', t: a.t, dur: a.windup + a.active + a.recover } : attackPose(a) ?? mood
          ?? (guardW > 0.01 ? { name: 'stance', t: 0, w: guardW, phased: true } : null));
      // shoved along the floor (a blow lifts him a little) his legs don't run with it, nor does he turn to where it
      // shoves him: still feet left behind take stumbling steps after him. Thrown high (steel), the body flies as before
      const legs = npc.knockedBack && !npc.down && position.y - floor < 0.6 ? still : velocity;
      man.update(adt, { aim: squared && sp >= 0.4 ? npc.heading : null, position, velocity: legs, onFloor, face: npc.facePoint ? face : null, impact, reaction: body,
        gesture: (gesture ?? emotionGesture()) && !impact && !reaction && !body?.phased ? { kind: 'push', clip: 'push2', ...(gesture ?? emotionGesture()) } : null });
      bar.update();
      label.update();
      sus.update();
    },
    dispose() { scene.remove(man.object); bar.dispose(); label.dispose(); sus.dispose(); NPCS.delete(npc); if (npc.item) registry?.remove(npc.item); },
  };
  NPCS.add(npc);

  /** _emotion_move: la orden llega con la demora de siempre, replaneando de a poco. */
  function emotionMove(v) {
    if (npc.time < emotionReplan) return;
    emotionReplan = npc.time + decisionLead + 0.2;
    npc.planVelocity(v);
  }
  /** Lo que manda lo emocional en vez de pensar (_emotion_think). False si no hay nada en marcha. */
  function emotionThink() {
    if (npc.asleep) { emotionMove(o.set(0, 0, 0)); npc.facePoint = null; return true; }
    if (npc.surrendered || (npc.lost && !npc.tamed)) { emotionMove(o.set(0, 0, 0)); npc.facePoint = null; return true; }
    if (npc.panicked) {
      const away = o.subVectors(position, panicFrom).setY(0);
      emotionMove(away.lengthSq() > 0.01 ? away.normalize().multiplyScalar(npc.runSpeed) : o.copy(npc.heading).multiplyScalar(npc.runSpeed));
      npc.facePoint = null;
      return true;
    }
    if (npc.controlled) {
      let foe = null, best = EMOTION.TAME_FOE;
      for (const other of NPCS) {
        if (other === npc || other.down || other.surrendered || other.tamed) continue;
        const d = other.position.distanceTo(position);
        if (d < best) { foe = other; best = d; }
      }
      if (foe) emotionFight(foe); else { emotionMove(o.set(0, 0, 0)); npc.facePoint = null; }
      return true;
    }
    if (npc.tamed) {
      const foe = tameFoe();
      if (foe) emotionFight(foe);
      else {
        const to = o.subVectors(tamedBy.position, position).setY(0);
        npc.facePoint = tamedBy.position;
        // (afloja al acercarse, como el guardia: la orden llega tarde y a toda carrera se te pegaría encima)
        const gap = to.length() - EMOTION.TAME_FOLLOW;
        emotionMove(gap > 0 ? to.normalize().multiplyScalar(Math.min(npc.runSpeed, gap / 1.2)) : to.set(0, 0, 0));
      }
      return true;
    }
    if (npc.lured) {
      const to = o.subVectors(luredPoint, position).setY(0);
      npc.facePoint = luredPoint;
      emotionMove(to.length() > 1 ? to.normalize().multiplyScalar(npc.runSpeed) : to.set(0, 0, 0));
      return true;
    }
    if (npc.greedy) {
      const to = o.subVectors(greedPoint, position).setY(0);
      npc.facePoint = greedPoint;
      emotionMove(to.length() > 1 ? to.normalize().multiplyScalar(npc.runSpeed) : to.set(0, 0, 0));
      return true;
    }
    if (npc.raging) { emotionFight(rageFoe); return true; }
    return false;
  }
  /** El domado le pega al que esté peleando más cerca de su dueño (_tame_foe). */
  function tameFoe() {
    let best = null, bestD = EMOTION.TAME_FOE;
    for (const other of NPCS) {
      if (other === npc || other.down || other.tamed || other.surrendered || !other.inCombat) continue;
      const d = other.position.distanceTo(tamedBy.position);
      if (d < bestD) { best = other; bestD = d; }
    }
    return best;
  }
  /** Va hacia `foe` y le pega cuando lo tiene a tiro (_emotion_fight). */
  function emotionFight(foe) {
    npc.facePoint = foe.position;
    const to = o.subVectors(foe.position, position).setY(0), d = to.length();
    // (afloja al acercarse: la orden llega tarde y a toda carrera lo rodearía sin alcanzarlo)
    const gap = d - EMOTION.REACH * 0.8;
    emotionMove(gap > 0 ? to.normalize().multiplyScalar(Math.min(npc.runSpeed * (npc.rioted ? EMOTION.RIOTED_SPEED : 1), gap / 1.2 + 0.5)) : to.set(0, 0, 0));
    if (d > EMOTION.REACH || npc.time < nextEmotionStrike) return;
    nextEmotionStrike = npc.time + (npc.rioted ? EMOTION.RIOTED_EVERY : EMOTION.STRIKE_EVERY);
    emotionAttack = { t: 0, foe, hit: false };
  }
  function updateEmotionAttack(dt) {
    const a = emotionAttack;
    if (!a) return;
    a.t += dt;
    if (!a.hit && a.t >= EMOTION.ATTACK_LEN * EMOTION.IMPACT_AT) {
      a.hit = true;
      const to = o.subVectors(a.foe.position, position).setY(0);
      if (!a.foe.down && to.length() <= EMOTION.REACH + 0.5) a.foe.takeHit(to.normalize().multiplyScalar(5), EMOTION.DAMAGE, npc);
    }
    if (a.t >= EMOTION.ATTACK_LEN) emotionAttack = null;
  }
  const emotionGesture = () => (emotionAttack ? { u: Math.min(emotionAttack.t / EMOTION.ATTACK_LEN, 1), at: emotionAttack.foe.position.clone().setY(emotionAttack.foe.position.y + 1.2) } : null);

  // el cartel del estado sobre la cabeza (provisional, hasta los efectos de G)
  const label = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 48;
    const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.scale.set(1.9, 0.36, 1); s.renderOrder = 12; s.visible = false; scene.add(s);
    let shown = null;
    return {
      update() {
        const st = npc.down ? null : npc.state;
        s.visible = !!st;
        if (!st) { shown = null; return; }
        s.position.set(position.x, position.y + height + 0.6, position.z);
        if (st === shown) return;
        shown = st;
        const [, text, color] = STATE_LABELS.find(([k]) => k === st);
        g.clearRect(0, 0, 256, 48);
        g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(text, 128, 24);
        g.fillStyle = color; g.fillText(text, 128, 24);
        tex.needsUpdate = true;
      },
      dispose() { scene.remove(s); s.material.map.dispose(); s.material.dispose(); },
    };
  })();

  // L87: la sospecha sobre la cabeza (de los guardias: `npc.susp = { level 0-1, stage 'suspect' | 'search' | 'alarm' }`): un signo y una barra fina
  const sus = (() => {
    const SIGNS = { suspect: ['?', '#d6dae0'], search: ['…', '#e0c860'], alarm: ['!', '#d9473a'] };
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
    sign.scale.set(0.34, 0.34, 1); sign.renderOrder = 13; sign.visible = false; scene.add(sign);
    const mk = (color, order) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, depthTest: true })); m.renderOrder = order; m.visible = false; scene.add(m); return m; };
    const W = 0.5, back = mk(0x0d0c10, 13), fill = mk(0xd6dae0, 14);
    back.scale.set(W, 0.045, 1);
    let shown = null;
    return {
      update() {
        const st = npc.down || !npc.susp ? null : npc.susp.stage;
        const lvl = npc.susp?.level ?? 0;
        const on = !!st && (st !== 'suspect' || lvl > 0.05);
        sign.visible = back.visible = fill.visible = on;
        if (!on) return;
        const far = SIGHT_VIEW.camera && position.distanceTo(SIGHT_VIEW.camera.position) > SIGHT_VIEW.range;
        const through = SIGHT_VIEW.through();
        if (far && through) { sign.visible = back.visible = fill.visible = false; return; }
        sign.material.depthTest = back.material.depthTest = fill.material.depthTest = !through;
        sign.position.set(position.x, position.y + height + 0.92, position.z);
        back.position.set(position.x, position.y + height + 0.74, position.z);
        fill.position.copy(back.position);
        const k = Math.max(st === 'alarm' ? 1 : lvl, 1e-3);
        fill.scale.set(W * k, 0.045, 1); fill.center.set(0.5 / k, 0.5);
        fill.material.color.set(st === 'alarm' ? 0xd9473a : st === 'search' ? 0xe0c860 : 0xd6dae0);
        if (st !== shown) {
          shown = st;
          const [text, color] = SIGNS[st];
          g.clearRect(0, 0, 64, 64);
          g.font = 'bold 50px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText(text, 32, 34);
          g.fillStyle = color; g.fillText(text, 32, 34);
          tex.needsUpdate = true;
        }
      },
      dispose() { for (const o of [sign, back, fill]) { scene.remove(o); o.material.dispose(); } tex.dispose(); },
    };
  })();

  if (registry && metal) npc.item = registry.add({ kind: 'npc', metal, position: new THREE.Vector3(), mass, label: 'soldado', ref: npc });

  // la barra de vida sobre la cabeza, mientras pelea (la de Godot: roja sobre un fondo oscuro, con la vida que se va)
  const bar = (() => {
    const W = 0.7, H = 0.07;
    const make = (color, order) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, transparent: true }));
      s.scale.set(W, H, 1); s.renderOrder = order; scene.add(s);
      return s;
    };
    const back = make(0x111014, 10), fill = make(0xc0392b, 11);
    return {
      update() {
        const show = npc.inCombat && !npc.down;
        back.visible = fill.visible = show;
        if (!show) return;
        back.position.set(position.x, position.y + height + 0.35, position.z);
        fill.position.copy(back.position);
        // las dos en el mismo punto: la de la vida, anclada de modo que su borde izquierdo quede en el del fondo
        const k = Math.max(npc.health / npc.maxHealth, 1e-3);
        fill.scale.x = W * k;
        fill.center.set(0.5 / k, 0.5);
      },
      dispose() { scene.remove(back); scene.remove(fill); },
    };
  })();

  man.update(1 / 60, { position, velocity, onFloor: true });
  return npc;
}
