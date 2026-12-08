// El soldado de prueba (L27): el guardia de Godot tal como estaba (scripts/npc/guard.gd, rama `godot`), sin koloss a
// quienes pegarle. Lo emocional (L29): enardecido te ve a 24 m, corre un 30 % más y te pega aunque no lo provoques;
// aplacado deja de perseguirte y de pegarte (lo demás, en npc.js). Lleva armadura y lanza de metal (95 kg: el acero y el hierro lo mueven).
// Espera, recorre unos puntos cerca de su casa y, si te ve (a 14 m), se acerca en guardia y se queda a 2,8 m mirándote.
// Te pega con la lanza solo si lo provocaste (un golpe tuyo en los últimos PROVOKED_TIME s): el golpe llega al 40 % del
// ataque si sigue a tiro. Si te alejás a más de 24 m, se queda un rato y vuelve a su ronda.
//   const guard = createGuard({ scene, heightAt, cast, at: [x, z], registry, player: { position(), down(), hit(impulso, daño, atacante) } })
import * as THREE from 'three';
import { createNpc, PLAYER_AURA } from './npc.js';

export const GUARD = {
  STRIKE_REACH: 2.4, STRIKE_DAMAGE: 12, STRIKE_EVERY: 1.4, PROVOKED_TIME: 12, NOTICE: 14, LOSE: 24,
  ATTACK_LEN: 0.6, IMPACT_AT: 0.4, ROAM: 12, MASS: 95, XP: 180, LOOT: [4, 8],
};

export function createGuard({ scene, heightAt, cast, at, registry, player, onDefeat = null }) {
  const G = GUARD;
  let mode = 'wait', wp = 0, until = 0.5 + Math.random() * 1.5, replanAt = 0, provokedUntil = -1, nextStrike = 0, attack = null;
  const home = new THREE.Vector3(at[0], 0, at[1]);
  const waypoints = Array.from({ length: 3 }, () => home.clone().add(new THREE.Vector3((Math.random() * 2 - 1) * G.ROAM, 0, (Math.random() * 2 - 1) * G.ROAM)));
  const to = new THREE.Vector3(), v = new THREE.Vector3();

  function strike(npc) {
    nextStrike = npc.time + G.STRIKE_EVERY * PLAYER_AURA.attackDelay(npc.position);   // (L36: el Sosiego)
    attack = { t: 0, hit: false };
  }

  function think(npc, dt) {
    const target = player.position();
    to.subVectors(target, npc.position).setY(0);
    const d = to.length();
    const foe = !player.down() && !npc.soothed && (npc.time < provokedUntil || npc.rioted);
    const notice = npc.rioted ? G.LOSE : G.NOTICE * PLAYER_AURA.concealment();
    if (mode !== 'chase' && d < notice && !npc.knockedBack && !npc.soothed) { mode = 'chase'; replanAt = 0; }
    else if (mode === 'chase' && (d > G.LOSE || npc.soothed)) { mode = 'wait'; until = npc.time + 2; npc.planVelocity(v.set(0, 0, 0)); }

    if (mode === 'chase') {
      npc.facePoint = target;
      if (foe && d < G.STRIKE_REACH && npc.time >= nextStrike) strike(npc);
      if (npc.time >= replanAt) {
        replanAt = npc.time + 0.5;
        // corre y, cerca, afloja según lo que le falta: la orden llega hasta ~1,1 s tarde (replaneo + decisionLead) y a
        // toda carrera se pasaría de largo y te quedaría encima
        const gap = d - (foe ? 2 : 2.8);
        npc.planVelocity(gap > 0.1 ? v.copy(to).normalize().multiplyScalar(Math.min(npc.runSpeed * (npc.rioted ? 1.3 : 1), gap / 1.2)) : v.set(0, 0, 0));
      }
    } else if (mode === 'wait') {
      npc.facePoint = null;
      if (npc.time >= until) { mode = 'patrol'; wp = (wp + 1) % waypoints.length; replanAt = 0; }
    } else {
      const way = v.subVectors(waypoints[wp], npc.position).setY(0);
      if (way.length() < 1) { mode = 'wait'; until = npc.time + 1.5 + Math.random() * 2; npc.planVelocity(v.set(0, 0, 0)); }
      else if (npc.time >= replanAt) { replanAt = npc.time + 2; npc.planVelocity(way.normalize().multiplyScalar(npc.walkSpeed)); }
    }
  }

  const npc = createNpc({ scene, heightAt, cast, at, height: 1.85, color: 0x7a3a2c, registry, metal: 'iron', mass: G.MASS,
    walkSpeed: 1.7, runSpeed: 4.2, decisionLead: 0.6, xpReward: G.XP, lootCoins: G.LOOT, onDefeat,
    think: (n, dt) => think(n, dt) });
  // (no se cuelga de update: el ataque avanza aunque esté pensando otra cosa, y se corta si lo aturden o lo noquean)
  const baseUpdate = npc.update;
  npc.update = (dt) => {
    if (attack) {
      attack.t += dt;
      if (npc.down || npc.stunned) attack = null;
      else {
        if (!attack.hit && attack.t >= G.ATTACK_LEN * G.IMPACT_AT) {
          attack.hit = true;
          to.subVectors(player.position(), npc.position).setY(0);
          if (!player.down() && to.length() <= G.STRIKE_REACH + 0.5) player.hit(to.normalize().multiplyScalar(5), G.STRIKE_DAMAGE, npc);
        }
        if (attack.t >= G.ATTACK_LEN) attack = null;
      }
    }
    npc.gesture = attack ? { u: Math.min(attack.t / G.ATTACK_LEN, 1), at: player.position().clone().setY(player.position().y + 1.2) } : null;
    baseUpdate(dt);
  };
  // (L36: con el Sosiego cerca, se olvida en la mitad del tiempo)
  npc.onHit = (attacker) => { if (attacker === 'player') provokedUntil = npc.time + G.PROVOKED_TIME * (PLAYER_AURA.attackDelay(npc.position) > 1 ? 0.5 : 1); };
  npc.isArmed = () => !npc.disarmed;   // la lanza (sin ella pega igual: así estaba en Godot)
  npc.mode = () => mode;
  npc.provoked = () => npc.time < provokedUntil;
  return npc;
}
