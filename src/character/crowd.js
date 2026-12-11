// FL3: un grupo de enemigos pelea como grupo y no como una fila que te persigue en línea recta. Un coordinador por blanco
// (el jugador), que comparten los soldados (guard.js) y los alománticos (allomancer.js):
//  - turnos de ataque (tokens): como máximo MELEE_TOKENS pegando a la vez cuerpo a cuerpo y RANGED_TOKENS a distancia
//    (hipótesis, ajustables). Sin token un NPC no empieza un ataque. Se devuelve al terminar el ataque (o al caer, o si lo
//    aplacan). Entra primero el que lleva más tiempo esperando; el que está a tu espalda cuenta la mitad (no se lo castiga
//    por algo que no ves). Un enemigo grande pide más de uno (`npc.tokenCost`: el koloss, 2). El enardecido (cinc) las ignora.
//  - anillo de espera: el que no tiene token se queda a 3,5-5 m, repartido en ángulo por tu frente y tus costados, y
//    circula un poco mirándote; cada tanto amaga (un paso adelante y atrás) sin atacar;
//  - flanqueo: con 3 o más, uno espera en tu espalda (sin atacar por ahí sin token);
//  - separación: no se atraviesan entre sí ni te atraviesan (empuje suave por radio, como `separationWeight` de
//    DetourCrowd); el que sale despedido (acero) no se empuja: puede chocar y voltear a otro;
//  - reacción: si cae uno cerca, los otros dudan 0,3-0,5 s (o retroceden un paso).
// Solo lo usan los soldados de la ciudad (guard.js): los koloss van derecho a pegarte y los alománticos pelean cada uno a lo suyo.
//   const crowd = crowdFor(player.position());   (la clave es el Vector3 del blanco: todos los que lo miran lo comparten)
//   cada cuadro, cada uno: crowd.join(npc, { ranged, cost }); crowd.tick(npc, dt, yaw);
//   atacar: if (crowd.request(npc)) …;  al terminar el ataque: crowd.release(npc);  esperando: npc.planVelocity(crowd.ringVelocity(npc, v))
import * as THREE from 'three';
import { NPCS } from './npc.js';

export const CROWD = {
  MELEE_TOKENS: 2, RANGED_TOKENS: 1,
  RING: [3.5, 5], ARC: Math.PI * 5 / 6, FLANK_MIN: 3, BEHIND_WAIT: 0.5, BEHIND: 1.75,   // (m; rad: el frente que usan; cuántos para flanquear; peso de esperar a tu espalda; desde cuántos rad es "espalda")
  ENGAGE: 24,   // (m) los que están más lejos que esto vienen sin turno: todavía no hacen cola
  ARC_STEP: 0.5,   // (rad) cuánto se corre por tramo hacia su lugar
  SEPARATION: 1.0, PLAYER_RADIUS: 0.9,
  HESITATE: [0.3, 0.5], HESITATE_NEAR: 8, HESITATE_RETREAT: 0.5,
  DRIFT: 0.35, DRIFT_PERIOD: 7, FEINT_EVERY: [4, 8], FEINT_TIME: 1.2, FEINT_DEPTH: 1,
};
const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CROWDS = new WeakMap();

/** El coordinador de ese blanco (`key`: su Vector3 de posición, el mismo siempre). */
export function crowdFor(key) {
  let c = CROWDS.get(key);
  if (!c) CROWDS.set(key, c = createCrowd(key));
  return c;
}

function createCrowd(P) {
  const C = CROWD;
  const members = new Map();   // npc → { since, seed, feintAt, hesitateUntil, away, wasDown, ranged, cost, rel, side }
  const holders = new Map();   // npc → cuánto pesa su token
  const advance = new Set();   // los que pueden entrar ahora (hay lugar para ellos)
  let time = 0, serial = 0, flanker = null, fwd = 0;
  const angleOf = (n) => Math.atan2(n.position.x - P.x, n.position.z - P.z);
  const relOf = (n) => wrap(angleOf(n) - fwd);
  const near = (n) => Math.hypot(n.position.x - P.x, n.position.z - P.z) < C.ENGAGE;
  const alive = (n) => !n.down && near(n);

  function separate(dt, live) {
    const k = Math.min(1, dt * 60);
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j];
        if (a.knockedBack || b.knockedBack) continue;   // (despedido por el acero: choca como siempre)
        let dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, d = Math.hypot(dx, dz);
        if (d >= C.SEPARATION) continue;
        if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
        const push = (C.SEPARATION - d) / 2 * k / d;
        a.position.x -= dx * push; a.position.z -= dz * push;
        b.position.x += dx * push; b.position.z += dz * push;
      }
      if (a.knockedBack) continue;
      const dx = a.position.x - P.x, dz = a.position.z - P.z, d = Math.hypot(dx, dz);
      if (d < C.PLAYER_RADIUS && d > 1e-3) { const push = (C.PLAYER_RADIUS - d) * k / d; a.position.x += dx * push; a.position.z += dz * push; }
    }
  }

  const api = {
    get time() { return time; },
    /** Se suma al grupo (o sigue en él): pelea contra el blanco. `ranged`: usa los turnos de distancia; `cost`: cuánto pesa. */
    join(npc, { ranged = false, cost = npc.tokenCost ?? 1 } = {}) {
      let m = members.get(npc);
      if (!m) {
        const seed = (serial++ * 0.618034) % 1;
        members.set(npc, m = { since: time, seed, feintAt: time + C.FEINT_EVERY[0] + seed * (C.FEINT_EVERY[1] - C.FEINT_EVERY[0]),
          hesitateUntil: -1, away: null, wasDown: false, ranged, cost, rel: null, side: 0 });
        advance.add(npc);   // (el que llega no espera al próximo reparto: si no hay lugar, request lo rechaza)
      }
      m.ranged = ranged; m.cost = cost;
    },
    /** Deja de pelear (no te ve, lo aplacaron): suelta su turno y su lugar. */
    leave(npc) {
      holders.delete(npc); advance.delete(npc); members.delete(npc);
      if (flanker === npc) flanker = null;
    },
    /** Una vez por cuadro: la corre el primero del grupo que puede (así no hace falta un bucle aparte). */
    tick(npc, dt, yaw = null) {
      let head = null;
      for (const n of members.keys()) if (!n.down && !n.stunned && NPCS.has(n)) { head = n; break; }   // (F35: not one taken out of the world: it never ticks, and the rest would wait for a turn forever)
      if (npc !== head) return;
      time += dt;
      for (const n of [...members.keys()]) if (!NPCS.has(n)) { members.delete(n); holders.delete(n); if (flanker === n) flanker = null; }
      for (const n of [...holders.keys()]) if (n.down || n.soothed) holders.delete(n);   // (cae o lo aplacan: devuelve el turno)
      // si cae uno cerca, los otros dudan un instante o dan un paso atrás
      for (const [n, m] of members) {
        if (n.down && !m.wasDown) {
          m.wasDown = true;
          for (const [o, om] of members) {
            if (o === n || o.down || o.position.distanceTo(n.position) > C.HESITATE_NEAR) continue;
            om.hesitateUntil = time + C.HESITATE[0] + Math.random() * (C.HESITATE[1] - C.HESITATE[0]);
            om.away = Math.random() < C.HESITATE_RETREAT ? new THREE.Vector3(o.position.x - n.position.x, 0, o.position.z - n.position.z).normalize() : null;
          }
        } else if (!n.down) m.wasDown = false;
      }
      const live = [...members.keys()].filter(alive);
      // hacia dónde mirás (si no se sabe, hacia donde está el grupo)
      if (yaw != null) fwd = yaw + Math.PI;
      else if (live.length) { let sx = 0, sz = 0; for (const n of live) { sx += Math.sin(angleOf(n)); sz += Math.cos(angleOf(n)); } fwd = Math.atan2(sx, sz); }
      // los turnos: de cada grupo (cuerpo a cuerpo, distancia) entran, por orden de espera, los que caben
      const used = { melee: 0, ranged: 0 }, cap = { melee: C.MELEE_TOKENS, ranged: C.RANGED_TOKENS };
      for (const [n, cost] of holders) used[members.get(n)?.ranged ? 'ranged' : 'melee'] += cost;
      advance.clear();
      for (const pool of ['melee', 'ranged']) {
        const queue = live.filter((n) => { const m = members.get(n); return (m.ranged ? 'ranged' : 'melee') === pool && !holders.has(n) && !n.soothed && !n.rioted; })
          .map((n) => [n, (time - members.get(n).since) * (Math.abs(relOf(n)) > C.BEHIND ? C.BEHIND_WAIT : 1)])
          .sort((a, b) => b[1] - a[1]);
        let free = cap[pool] - used[pool];
        for (const [n] of queue) { const cost = members.get(n).cost; if (cost > free) break; free -= cost; advance.add(n); }   // (el que no cabe frena la fila: el koloss no se queda sin turno)
      }
      // el anillo: los que esperan, repartidos por tu frente y costados; con 3 o más, uno a tu espalda
      const waiting = live.filter((n) => !holders.has(n) && !advance.has(n) && !n.rioted);
      if (live.length >= C.FLANK_MIN && waiting.length) {
        if (!flanker || !waiting.includes(flanker)) {
          flanker = waiting.reduce((a, b) => (Math.abs(relOf(b)) > Math.abs(relOf(a)) ? b : a));
          members.get(flanker).side = relOf(flanker) >= 0 ? 1 : -1;
        }
      } else flanker = null;
      const spread = waiting.filter((n) => n !== flanker).sort((a, b) => relOf(a) - relOf(b));
      spread.forEach((n, k) => { members.get(n).rel = spread.length === 1 ? (relOf(n) >= 0 ? 1 : -1) : -C.ARC + 2 * C.ARC * (k + 0.5) / spread.length; });
      if (flanker) members.get(flanker).rel = members.get(flanker).side * Math.PI * 0.95;
      separate(dt, live);
    },
    /** ¿Puede entrar a pelear ahora (le toca turno)? El enardecido siempre. */
    advancing: (npc) => npc.rioted || holders.has(npc) || advance.has(npc) || !near(npc),
    holds: (npc) => holders.has(npc),
    /** Pide su turno para atacar: true si lo tiene (y lo toma). */
    request(npc) {
      const m = members.get(npc);
      if (!m || npc.rioted || holders.has(npc)) return true;   // (el que no está en el grupo, como un Ojo que pega de cerca, no espera turno)
      if (!advance.has(npc)) return false;
      let used = 0;
      for (const [n, cost] of holders) if (members.get(n)?.ranged === m.ranged) used += cost;
      if (used + m.cost > (m.ranged ? C.RANGED_TOKENS : C.MELEE_TOKENS)) return false;
      advance.delete(npc);
      holders.set(npc, m.cost);
      return true;
    },
    /** Termina su ataque (o lo cortan): devuelve el turno y vuelve al fondo de la fila. */
    release(npc) {
      if (holders.delete(npc)) { const m = members.get(npc); if (m) m.since = time; }
    },
    /** ¿Duda un instante porque cayó uno cerca? */
    hesitating: (npc) => (members.get(npc)?.hesitateUntil ?? -1) > time,
    /** Si en vez de dudar retrocede: hacia dónde (unitario), o null. */
    retreatDir: (npc) => (api.hesitating(npc) ? members.get(npc).away : null),
    /** La velocidad que lleva a `npc` a su lugar del anillo y lo hace circular y amagar (se escribe en `out`). */
    ringVelocity(npc, out) {
      const m = members.get(npc);
      if (!m || m.rel == null) return out.set(0, 0, 0);
      const drift = C.DRIFT * Math.sin(time * TAU / C.DRIFT_PERIOD + m.seed * TAU);
      let r = C.RING[0] + (C.RING[1] - C.RING[0]) * m.seed;
      if (time >= m.feintAt) {   // amaga: un paso adelante y atrás
        const u = (time - m.feintAt) / C.FEINT_TIME;
        if (u < 1) r -= C.FEINT_DEPTH * Math.sin(Math.PI * u);
        else m.feintAt = time + C.FEINT_EVERY[0] + ((m.seed * 7) % 1) * (C.FEINT_EVERY[1] - C.FEINT_EVERY[0]);
      }
      // va hacia su lugar por el costado, sin cortar camino a través tuyo: apunta a un punto del anillo apenas corrido de
      // donde está (como mucho C.ARC_STEP rad) y primero se acomoda al radio; así rodea en arco y no pasa a tu lado
      const goal = fwd + m.rel + drift, here = angleOf(npc), dist = Math.hypot(npc.position.x - P.x, npc.position.z - P.z);
      const a = here + Math.max(-C.ARC_STEP, Math.min(C.ARC_STEP, wrap(goal - here)));
      const rr = dist < r - 1 ? Math.max(dist, 1.5) + 1 : r;   // (muy encima: primero se abre)
      out.set(P.x + Math.sin(a) * rr - npc.position.x, 0, P.z + Math.cos(a) * rr - npc.position.z);
      const d = out.length();
      if (d < 0.25) return out.set(0, 0, 0);
      return out.multiplyScalar((dist > r + 4 ? npc.runSpeed : Math.min(npc.walkSpeed * 1.4, d / 0.8)) / d);
    },
    /** Para los chequeos: quiénes están, quiénes llevan turno y quién flanquea. */
    stats: () => ({ members: members.size, tokens: [...holders.keys()], waiting: [...members.keys()].filter((n) => !n.down && !holders.has(n) && !advance.has(n)), flanker }),
    /** Dónde está (ángulo respecto de hacia donde mirás) cada uno: para los chequeos. */
    relAngle: (npc) => relOf(npc),
  };
  return api;
}
