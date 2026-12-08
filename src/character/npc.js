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

const GRAVITY = 9.8, RADIUS = 0.32, KNOCKBACK = 0.7;
/** Cuánto dura la barra de vida a la vista después del último golpe (Player.COMBAT_TIMEOUT). */
export const COMBAT_TIMEOUT = 6;
const HIT_TIME = 0.45, RISE_TIME = 1.6;
const UP = new THREE.Vector3(0, 1, 0);

export function createNpc({ scene, heightAt, cast = null, at = [0, 0], height = 1.8, color = 0x9a8f80, think = null,
  registry = null, metal = null, mass = 75, maxHealth = 60, knockoutTime = 8, walkSpeed = 1.5, runSpeed = 5,
  decisionLead = 0.5, accel = 10, xpReward = 60, lootCoins = [1, 3], onDefeat = null }) {
  const man = createStickman({ height, color, groundAt: heightAt, cast });
  scene.add(man.object);
  const position = new THREE.Vector3(at[0], heightAt(at[0], at[1]), at[1]), velocity = new THREE.Vector3();
  const desired = new THREE.Vector3(), pending = new THREE.Vector3(), face = new THREE.Vector3(0, 0, -1);
  const flat = new THREE.Vector3(), o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  let switchAt = Infinity, knockback = 0, stunUntil = -1, downUntil = -1, hitT = Infinity, riseT = Infinity, combatAt = -Infinity;
  let looted = false, gesture = null, onFloor = true, disarmedUntil = -1;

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

  const npc = {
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
    /** Su lugar en el registro de metales (si lleva metal: el acero y el hierro lo mueven). */
    item: null,
    /** Mientras golpea: { u (0 a 1), at (Vector3) } para el gesto del cuerpo. */
    set gesture(g) { gesture = g; },
    get stunned() { return npc.time < stunUntil; },
    get knockedBack() { return knockback > 0; },
    get inCombat() { return npc.time - combatAt < COMBAT_TIMEOUT; },
    markCombat() { combatAt = npc.time; },
    /** Programa una velocidad que se aplica dentro de decisionLead s (plan_velocity); si ya había una en camino, la
     *  reemplaza sin correr la espera (si no, replanear más seguido que decisionLead no lo dejaría moverse nunca). */
    planVelocity(v) { pending.copy(v); if (switchAt === Infinity) switchAt = npc.time + decisionLead; },
    /** Empujón alomántico o de un golpe (apply_allomantic_impulse). */
    applyImpulse(dv) { velocity.add(dv); knockback = KNOCKBACK; if (dv.y > 0.5) onFloor = false; },
    /** Aturdido `time` s por un golpe que vino de `from` (0: solo el tambaleo). */
    stun(time, from) {
      stunUntil = time > 0 ? npc.time + time : -1;
      npc.planVelocity(o.set(0, 0, 0)); desired.set(0, 0, 0);
      if (!npc.down) hitT = 0;
    },
    /** Golpe cuerpo a cuerpo o de moneda: empujón, daño y, sin vida, noqueado (take_hit). attacker: 'player', otro npc o null. */
    takeHit(impulse, damage, attacker = null) {
      npc.applyImpulse(o.copy(impulse).addScaledVector(UP, impulse.length() * 0.25));
      if (npc.down) return;
      if (attacker) npc.markCombat();
      npc.onHit?.(attacker);
      if (damage > 0 && attacker) hitT = 0;
      if (attacker === 'player') damage *= npc.playerHurt;   // (L34: la Marca del cazador, ×1,25)
      npc.health -= damage;
      if (npc.health <= 0) {
        npc.health = 0; npc.down = true; downUntil = npc.time + knockoutTime; riseT = Infinity;
        npc.planVelocity(o.set(0, 0, 0)); desired.set(0, 0, 0);
        if (attacker === 'player' && !looted) { looted = true; onDefeat?.(npc, lootCoins); }
      }
    },
    /** Lo pone de pie con toda la vida (para probar). */
    revive() { npc.down = false; npc.health = maxHealth; riseT = Infinity; downUntil = -1; stunUntil = -1; looted = false; disarmedUntil = -1; },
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
    update(dt) {
      if (dt <= 0) return;
      npc.time += dt;
      if (npc.down && npc.time >= downUntil) { npc.down = false; npc.health = maxHealth; riseT = 0; }
      if (npc.down || npc.stunned) { desired.set(0, 0, 0); switchAt = Infinity; }
      else think?.(npc, dt);
      if (npc.time >= switchAt) { desired.copy(pending); switchAt = Infinity; }
      if (knockback > 0) {
        knockback -= dt;
        if (onFloor) {   // empujado: el piso lo va frenando
          const h = Math.hypot(velocity.x, velocity.z), slow = Math.max(h - 9 * dt, 0) / (h || 1);
          velocity.x *= slow; velocity.z *= slow;
        }
      } else {
        const step = accel * dt;
        velocity.x += THREE.MathUtils.clamp(desired.x - velocity.x, -step, step);
        velocity.z += THREE.MathUtils.clamp(desired.z - velocity.z, -step, step);
      }
      velocity.y -= GRAVITY * dt;
      slide(dt);
      const floor = floorAt(position.x, position.z, position.y);
      if (position.y + velocity.y * dt <= floor) { position.y = floor; velocity.y = 0; onFloor = true; }
      else { position.y += velocity.y * dt; onFloor = false; }
      if (npc.item) npc.item.position.set(position.x, position.y + height * 0.667, position.z);
      // hacia dónde mira: hacia donde anda o, quieto, al punto que le interesa
      const sp = Math.hypot(velocity.x, velocity.z);
      if (npc.facePoint && sp < 0.4) face.set(npc.facePoint.x - position.x, 0, npc.facePoint.z - position.z);
      if (sp >= 0.4 && !npc.knockedBack) npc.heading.set(velocity.x / sp, 0, velocity.z / sp);
      else if (npc.facePoint && face.lengthSq() > 1e-4) npc.heading.copy(face).normalize();
      // el cuerpo: tumbado (un golpe "hurt" que no se levanta hasta que se recupera), el tambaleo de un golpe, o el gesto
      hitT += dt; riseT += dt;
      let impact = null;
      if (npc.down) impact = { kind: 'hurt', t: 0.4 };
      else if (riseT < RISE_TIME) impact = { kind: 'hurt', t: 0.47 + 0.53 * riseT / RISE_TIME };
      else if (hitT < HIT_TIME) impact = { kind: 'hit', t: hitT / HIT_TIME };
      man.update(dt, { position, velocity, onFloor, face: npc.facePoint ? face : null, impact,
        gesture: gesture && !impact ? { kind: 'push', clip: 'push2', u: gesture.u, at: gesture.at } : null });
      bar.update();
    },
    dispose() { scene.remove(man.object); bar.dispose(); if (npc.item) registry?.remove(npc.item); },
  };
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
        const k = Math.max(npc.health / maxHealth, 1e-3);
        fill.scale.x = W * k;
        fill.center.set(0.5 / k, 0.5);
      },
      dispose() { scene.remove(back); scene.remove(fill); },
    };
  })();

  man.update(1 / 60, { position, velocity, onFloor: true });
  return npc;
}
