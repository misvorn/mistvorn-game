// El koloss (L51): enemigo pesado. Lento, enorme, mucha vida y masa; pega fuerte y avisa antes (anticipación larga) y
// después queda abierto (recuperación larga: la ventana para contraatacar). Base: Npc (npc.js), igual que el soldado
// (guard.js), con el mismo contrato de ataque de FL4 (`npc.attack`, eventos `attack:start|hit|end|cancel`) para que Fabri
// (LF2) y Gabi (LG2) le pongan gesto y efectos; mientras, el monigote grande y la pose de un ataque parecido.
//  - Dos ataques (ATTACKS): `smash`, golpe fuerte de frente (una línea larga), y `slam`, golpe en área alrededor suyo
//    que te tira (lo usa si lo tenés encima o al azar).
//  - Tamaño (historia): de 1,5 m (jóvenes, chicos) a 3 m (viejos, grandes). `size` en metros, al azar si no se da (sesgado
//    a los medianos). Cuanto más alto, más viejo: más vida, masa, daño y alcance, ataques más lentos de anticipar y más
//    firme ante aturdimientos; el chico es más rápido, más liviano y pega menos.
//  - Pesado: el acero y el hierro (Q/E) lo toman y te mueven a vos (masa MASS, `npc.heavy`); el Arrastre y la Atracción
//    no lo mueven (su masa pasa el tope). Los golpes lo empujan poco, no le cortan el ataque y el aturdimiento corto casi
//    no le hace efecto (STUN_SCALE).
//  - Bajo RAGE_AT de vida entra en furia: más rápido, pega más fuerte y descansa menos.
//  - Es una bestia cegada por la ira: no rodea ni espera turno ni usa técnicas; va derecho a pegarte (el rodeo de FL3 es
//    de los soldados de la ciudad).
//  - No se levanta cuando lo noquean (queda tirado).
//   const k = createKoloss({ scene, heightAt, cast, at: [x, z], registry, player: { position(), down(), hit(impulso, daño, atacante),
//                            invulnerable?(), facing?() } , onDefeat })
import * as THREE from 'three';
import { createKolossSkin } from './koloss-skin.js';
import { createNpc, PLAYER_AURA, NPC_EVENTS, NPCS, EXPOSED, announceIncoming } from './npc.js';

export const KOLOSS = {
  MIN: 1.5, MAX: 3.0, BIG: 2.2, MASS: 700, HEALTH: 170, WALK: 1.4, RUN: 3.6,
  NOTICE: 24, LOSE: 45, HEAR: 14, XP: 220, LOOT: [3, 8],   // (MASS, HEALTH, RUN, XP: los de un koloss de 2,9 m)
  STRIKE_REST: 0.9, STAND_OFF: 2.8, STUN_SCALE: 0.25, STUN_MAX: 0.6, HIT_PUSH: 0.25,
  OPENING: 1.5, RAGE_AT: 0.4, RAGE_SPEED: 1.25, RAGE_DAMAGE: 1.35, RAGE_REST: 0.6,
  CORPSE: 180,   // (Gabi, LG2: s que queda tirado; se cubre de ceniza y al final se hunde)
  FURY_TIME: 20,   // (Gabi: s de combate para llegar al 100 %; por ahora solo se ve, LG2; que cambie cómo pelea es de GL11)
};
/** Anticipación, activa y recuperación en s; alcance y ancho en m; `pose`: la pose de ataque que lo representa por ahora. */
export const ATTACKS = {
  smash: { windup: 0.9, active: 0.2, recover: 1.3, reach: 3.6, width: 1.6, damage: 26, push: 9, from: 0, to: 3.6, pose: 'kolossSmash' },
  slam: { windup: 1.1, active: 0.2, recover: 1.5, radius: 4.0, damage: 16, push: 14, from: 0, to: 3.2, pose: 'kolossSlam', knockdown: true },
};

/** Un tamaño al azar entre MIN y MAX, más seguido los medianos (promedio de dos tiradas). */
export const randomSize = () => KOLOSS.MIN + (KOLOSS.MAX - KOLOSS.MIN) * (Math.random() + Math.random()) / 2;

export function createKoloss({ scene, heightAt, cast, at, registry, player, onDefeat = null, size = randomSize() }) {
  const K = KOLOSS;
  const H = Math.min(Math.max(size, K.MIN), K.MAX), age = (H - K.MIN) / (K.MAX - K.MIN);   // age: 0 el más chico y joven, 1 el más grande y viejo
  const grow = H / 2.9;
  // los ataques de este koloss: los grandes avisan más tarde, pegan más fuerte y alcanzan más lejos
  const ATK = Object.fromEntries(Object.entries(ATTACKS).map(([name, A]) => [name, { ...A,
    windup: A.windup * (0.75 + 0.3 * age), recover: A.recover * (0.8 + 0.2 * age), damage: A.damage * (0.55 + 0.6 * age), push: A.push * (0.6 + 0.5 * age),
    ...(A.reach ? { reach: A.reach * grow, to: A.to * grow, width: A.width * (0.6 + 0.4 * grow) } : { radius: A.radius * grow, to: A.to * grow }) }]));
  let mode = 'wait', replanAt = 0, nextStrike = 0, attack = null, provokedUntil = -1, wp = 0, until = 1 + Math.random() * 2, last = null;
  const home = new THREE.Vector3(at[0], 0, at[1]);
  const waypoints = Array.from({ length: 3 }, () => home.clone().add(new THREE.Vector3((Math.random() * 2 - 1) * 8, 0, (Math.random() * 2 - 1) * 8)));
  const to = new THREE.Vector3(), v = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), facing = new THREE.Vector3();
  let npc = null;

  const enraged = () => npc.health < npc.maxHealth * K.RAGE_AT && !npc.down;
  const sees = (d) => {
    if (!cast || d < 1) return true;
    const target = player.position();
    eye.copy(npc.position).setY(npc.position.y + H * 0.85);
    look.copy(target).setY(target.y + 1.2).sub(eye);
    const far = look.length(), hit = cast(eye, look.normalize(), far, false);
    return !hit || hit.distance >= far - 0.3;
  };
  const hears = () => [...NPCS].some((o) => o !== npc && !o.down && o.inCombat && o.position.distanceTo(npc.position) < K.HEAR);

  function choose(d) {
    if (npc.onlyAttack && ATK[npc.onlyAttack]) { const A = ATK[npc.onlyAttack]; return d >= A.from && d <= A.to ? npc.onlyAttack : null; }   // (FG2: sala de prueba)
    const ok = Object.keys(ATK).filter((k) => d >= ATK[k].from && d <= ATK[k].to);
    if (!ok.length) return null;
    if (ok.includes('slam') && (d < 2.2 || (last === 'smash' && Math.random() < 0.5))) return 'slam';
    return ok.includes('smash') ? 'smash' : ok[0];
  }
  function start(kind) {
    const A = ATK[kind], f = (enraged() ? 0.85 : 1) * npc.windupScale;
    to.subVectors(player.position(), npc.position).setY(0);
    attack = { kind, t: 0, phase: 'windup', windup: A.windup * f, active: A.active, recover: A.recover * (enraged() ? K.RAGE_REST : 1),
      at: player.position().clone(), hit: false, dir: to.clone().normalize(), pose: A.pose };
    last = kind;
    npc.markCombat();
    NPC_EVENTS.emit('attack:start', { npc, kind, windup: attack.windup, active: attack.active, recover: attack.recover, shape: A, dir: attack.dir });   // (FG2: la forma, para la zona)
    announceIncoming(npc, player.position(), { tipo: 'cuerpo' });   // L75
  }
  function end(cancel = null) {
    nextStrike = npc.time + K.STRIKE_REST / npc.tempo * PLAYER_AURA.attackDelay(npc.position) * (enraged() ? K.RAGE_REST : 1);
    if (cancel) NPC_EVENTS.emit('attack:cancel', { npc, kind: attack.kind, reason: cancel });
    else NPC_EVENTS.emit('attack:end', { npc, kind: attack.kind });
    attack = null;
  }
  /** ¿Estás dentro de lo que alcanza el golpe? */
  function inShape(A) {
    to.subVectors(player.position(), npc.position).setY(0);
    const d = to.length();
    if (A.radius) return d <= A.radius + 0.4;
    if (d > A.reach + 0.4) return false;
    const along = to.dot(attack.dir), across = Math.sqrt(Math.max(d * d - along * along, 0));
    return along > -0.3 && across <= A.width / 2 + 0.35;
  }
  function advance(dt) {
    if (npc.down || npc.stunned) return end(npc.down ? 'down' : 'stunned');
    attack.t += dt;
    const a = attack, A = ATK[a.kind];
    a.phase = a.t < a.windup ? 'windup' : a.t < a.windup + a.active ? 'active' : 'recover';
    if (a.phase === 'active' && !a.hit && !a.dodged && !player.down() && inShape(A) && player.invulnerable?.()) {   // FL5: rodó a tiempo
      a.dodged = true;
      const perfect = !!player.dodge?.()?.perfect;
      if (perfect) a.recover += EXPOSED;
      NPC_EVENTS.emit('attack:dodge', { npc, kind: a.kind, perfect });
    } else if (a.phase === 'active' && !a.hit && !a.dodged && !player.down() && inShape(A)) {
      a.hit = true;
      const dmg = A.damage * npc.power * (enraged() ? K.RAGE_DAMAGE : 1), dir = to.clone().normalize();
      const impulse = dir.multiplyScalar(A.push).setY(A.knockdown ? 4 : 1.5);
      const point = player.position().clone().setY(player.position().y + 1.1);
      const result = player.hit(impulse, dmg, npc) ?? null;
      NPC_EVENTS.emit('attack:hit', { npc, kind: a.kind, hit: true, result, target: 'player', point });
    }
    if (!a.missReported && !a.hit && a.t >= a.windup + a.active) {
      a.missReported = true;
      NPC_EVENTS.emit('attack:hit', { npc, kind: a.kind, hit: false, result: null, target: null, point: null });
    }
    if (a.t >= a.windup + a.active + a.recover) end();
  }

  function think(n, dt) {
    const target = player.position();
    to.subVectors(target, npc.position).setY(0);
    const d = to.length();
    const foe = !player.down() && !npc.soothed;
    const notice = (npc.rioted ? K.LOSE : K.NOTICE * npc.sight) * PLAYER_AURA.concealment();
    if (mode !== 'chase' && !npc.knockedBack && !npc.soothed && ((d < notice && sees(d)) || (d < K.LOSE && (hears() || npc.time < provokedUntil)))) { mode = 'chase'; replanAt = 0; }
    else if (mode === 'chase' && (d > K.LOSE || npc.soothed)) { mode = 'wait'; until = npc.time + 2; npc.planVelocity(v.set(0, 0, 0)) }

    npc.pursue = mode === 'chase' ? target : null;   // FL2: rodea las paredes por la navmesh
    if (mode === 'chase') {
      npc.facePoint = attack ? facing.copy(npc.position).addScaledVector(attack.dir, 3) : target;
      if (foe && !attack && npc.time >= nextStrike) {
        const kind = choose(d);
        if (kind) start(kind);
      }
      if (attack) return;   // atacando no se replanea
      if (npc.time >= replanAt) {
        replanAt = npc.time + 0.4;
        const gap = d - K.STAND_OFF * grow, speed = npc.runSpeed * (enraged() ? K.RAGE_SPEED : 1) * (npc.rioted ? 1.3 : 1);
        npc.planVelocity(gap > 0.1 ? v.copy(to).normalize().multiplyScalar(Math.min(speed, gap / 1.2 + 0.4)) : v.set(0, 0, 0));
      }
    } else if (mode === 'wait') {
      npc.facePoint = null;
      if (npc.time >= until) { mode = 'patrol'; wp = (wp + 1) % waypoints.length; replanAt = 0; }
    } else {
      const way = v.subVectors(waypoints[wp], npc.position).setY(0);
      if (way.length() < 1) { mode = 'wait'; until = npc.time + 2 + Math.random() * 3; npc.planVelocity(v.set(0, 0, 0)); }
      else if (npc.time >= replanAt) { replanAt = npc.time + 2; npc.planVelocity(way.normalize().multiplyScalar(npc.walkSpeed)); }
    }
  }

  npc = createNpc({ scene, heightAt, cast, at, height: H, color: 0x6a5a52, registry, metal: 'iron', mass: Math.round(K.MASS * grow ** 3), kind: 'koloss', rank: Math.max(1, Math.round(2 * grow)), maxHealth: Math.round(K.HEALTH * (0.3 + 0.7 * grow)),
    walkSpeed: K.WALK, runSpeed: K.RUN * (1.25 - 0.4 * age), accel: 14, decisionLead: 0.3, knockoutTime: 1e6, xpReward: Math.round(K.XP * (0.4 + 0.6 * grow)),
    lootCoins: age > 0.6 ? [K.LOOT[0] + 1, K.LOOT[1] + 2] : K.LOOT, onDefeat, heavy: 0.6 + 0.4 * age,
    think: (n, dt) => think(n, dt) });
  npc.kind = 'koloss'; npc.heavy = true; npc.age = age; npc.flinch = 0.45;   // (LF2: pesado, los golpes apenas le mueven el cuerpo)
  if (npc.item) npc.item.label = `koloss ${H.toFixed(1)} m`;
  npc.isArmed = () => !npc.disarmed;

  const baseUpdate = npc.update;
  const skin = createKolossSkin({ man: npc.man, height: H, age });   // (LG2: el modelo, encima del monigote)
  /** La furia, de 0 a 1: sube 5 % por segundo mientras pelea y baja igual si te pierde. */
  npc.fury = 0;
  npc.update = (dt) => { if (!npc.down) npc.fury = THREE.MathUtils.clamp(npc.fury + (mode === 'chase' ? dt : -dt) / K.FURY_TIME, 0, 1); if (attack) advance(dt); baseUpdate(dt); skin.update(dt, { fists: !!attack, dead: npc.down, fury: npc.fury, lie: K.CORPSE }); corpseWatch(dt); };
  npc.corpseLie = K.CORPSE;
  // Gabi (LG2): tirado es un obstáculo de verdad: dos cajas (torso y piernas) a lo largo del cuerpo, como las del controlador
  // (controller.js, solids). onCorpse(lista) las entrega una vez que terminó de caer; dejan de chocar cuando empieza a hundirse.
  let deadT = 0, corpse = null;
  const box = (a, b, wide, thick, floor) => {
    const d = new THREE.Vector3().subVectors(b, a).setY(0), len = d.length() + thick, mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(d.x, d.z));
    return { body: { alive: true, position: [mid.x, floor + thick / 2, mid.z], rotation: q.toArray() }, size: [wide, thick, len] };
  };
  const corpseWatch = (dt) => {
    if (!npc.down) { deadT = 0; return; }
    deadT += dt;
    if (!corpse && deadT > 0.9) {
      const J = npc.man.joints, h = npc.height, floor = Math.min(J.pelvis.y, J.ankleL.y, J.ankleR.y) - 0.05 * h, feet = J.ankleL.clone().lerp(J.ankleR, 0.5);
      corpse = [box(J.pelvis, J.head, 0.3 * h, 0.17 * h, floor), box(J.pelvis, feet, 0.24 * h, 0.12 * h, floor)];
      npc.onCorpse?.(corpse);
    }
    if (corpse && deadT > K.CORPSE - 6) for (const c of corpse) c.body.alive = false;
  };
  const baseDispose = npc.dispose;
  npc.dispose = () => { baseDispose(); skin.dispose(); };
  // pesado: los golpes lo empujan poco y el aturdimiento corto casi no le hace efecto
  const baseStun = npc.stun;
  npc.stun = (time, from) => baseStun(time > 0 ? Math.min(time * K.STUN_SCALE * (1.4 - 0.8 * age), K.STUN_MAX) : time, from);
  const baseTakeHit = npc.takeHit;
  npc.takeHit = (impulse, damage, attacker = null, kind = null, point = null) => baseTakeHit(impulse.clone().multiplyScalar(K.HIT_PUSH * (1.6 - 0.9 * age)),
    damage * (attack?.phase === 'recover' ? K.OPENING : 1), attacker, kind, point);   // (L54: la recuperación es la ventana: ahí recibe ×1,5)
  npc.onHit = (attacker) => { if (attacker === 'player') provokedUntil = npc.time + 10; };
  // el golpe no lo corta el tambaleo (solo caer o el aturdimiento largo): se sobrescribe lo que corta advance()
  Object.defineProperty(npc, 'attack', { get: () => attack && { kind: attack.kind, t: attack.t, phase: attack.phase, pose: attack.pose,
    windup: attack.windup, active: attack.active, recover: attack.recover, at: attack.at } });
  npc.alert = () => { if (mode !== 'chase' && !npc.soothed && !npc.down) { mode = 'chase'; replanAt = 0; } };
  npc.mode = () => mode;
  npc.provoked = () => npc.time < provokedUntil;
  /** Para los chequeos: empieza un ataque ya contra el jugador. */
  npc.strike = (kind) => { mode = 'chase'; start(kind); };
  return npc;
}
