// Habilidades de peltre (L33, L71). Hoy solo queda la Embestida; Paso, Contragolpe, Postergar y Frenesí llegan con L79
// (plan v2, docs/habilidades/PLAN_V2.md). Migrada de Godot (scripts/player/player.gd: start_charge):
// - Embestida (un toque): 0,4 s a 19 m/s (más con el peltre) hacia donde mirás; a quien toques en el camino le pegás 18
//   (×1 + 0,75 peltre), lo empujás 14 y queda aturdido 1,5 s.
// El gesto lo pone F15 con cast:start (main.js); los efectos, G14.
//   const pewterSkills = createPewterSkills({ player, allomancy, slots, vitals, targets, now });
//   cada cuadro: pewterSkills.update(dt)
import * as THREE from 'three';
import { skillStat } from '../progression/skill-stats.js';

export const PEWTER = {
  CHARGE_SPEED: 19, CHARGE_TIME: 0.4, CHARGE_DAMAGE: 18, CHARGE_PUSH: 14, CHARGE_STUN: 1.5, CHARGE_REACH: 1.8,
};

export function createPewterSkills({ player, allomancy, slots, vitals, targets = () => [] }) {
  const P = PEWTER, ctl = player.ctl, events = [];
  let charge = null;
  const strength = () => (1 + 0.75 * allomancy.strength('pewter')) * skillStat('pewter_charge', 'damage', slots.levelOf('pewter_charge'));
  const flat = (npc) => new THREE.Vector3(npc.position.x - ctl.position.x, 0, npc.position.z - ctl.position.z);
  const hit = (npc, push, damage, stun, id) => {
    npc.takeHit(push, damage, 'player');
    npc.stun(stun, ctl.position);
    slots.emit('impact', id, { target: npc, damage });
  };

  slots.handle('pewter_charge', {
    press: () => {
      if (vitals.dead || ctl.swimming || ctl.hanging) return false;
      const dir = new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
      ctl.charge(dir, P.CHARGE_SPEED * (1 + 0.3 * allomancy.strength('pewter')), P.CHARGE_TIME);
      charge = { dir, hit: new Set() };
      events.push({ type: 'charge' });
      return true;
    },
  });

  return {
    events, PEWTER,
    update() {
      if (!charge) return;
      if (!ctl.charging) { if (!charge.hit.size) slots.emit('cast:hit', 'pewter_charge'); charge = null; return; }
      for (const npc of targets()) {
        if (npc.down || charge.hit.has(npc) || Math.abs(npc.position.y - ctl.position.y) > 2) continue;
        const to = flat(npc), d = to.length();
        if (d > P.CHARGE_REACH || (d > 0.3 && charge.dir.dot(to.normalize()) < 0.2)) continue;
        if (!charge.hit.size) slots.emit('cast:hit', 'pewter_charge');
        charge.hit.add(npc);
        hit(npc, charge.dir.clone().multiplyScalar(P.CHARGE_PUSH), P.CHARGE_DAMAGE * strength(), P.CHARGE_STUN, 'pewter_charge');
      }
    },
  };
}
