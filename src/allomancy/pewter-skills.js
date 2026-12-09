// Las habilidades de peltre que faltaban (L33), migradas de Godot tal como estaban (scripts/player/player.gd:
// start_charge, start_slam, _slam_hit, start_fury, _update_pewter_powers, pewter_for, take_damage; constantes de
// skill_tree.gd y player.gd):
// - Embestida (un toque): 0,4 s a 19 m/s (más con el peltre) hacia donde mirás; a quien toques en el camino le pegás 18
//   (×1 + 0,75 peltre), lo empujás 14 y queda aturdido 1,5 s.
// - Golpe reforzado (pasiva): con peltre, el cuerpo a cuerpo pega +75 % por punto de fuerza, empuja +100 % y es más rápido.
// - Martillazo (un toque, en el piso): a los 0,3 s una onda de 6 m que pega 26 (×1 + 0,75 peltre), empuja 16 y aturde 1,2 s.
// - Último aliento (pasiva): un golpe que te dejaría bajo el 20 % te deja con 1 como mínimo; 3 s intocable y te curás el
//   40 % de la vida en ese tiempo. Recarga 60 s.
// - Furia (un toque): 8 s con el peltre avivado y lleno, sin gastar, y ×1,3 de daño; al terminar, sin aliento.
// Sin gesto ni efecto propios acá: el gesto lo pone F15 con cast:start (main.js); los efectos, G14.
//   const pewterSkills = createPewterSkills({ player, allomancy, progress, slots, vitals, melee, senses, targets, now });
//   cada cuadro: pewterSkills.update(dt)
import * as THREE from 'three';
import { FLARE, BURN, OFF } from './metals.js';

export const PEWTER = {
  CHARGE_SPEED: 19, CHARGE_TIME: 0.4, CHARGE_DAMAGE: 18, CHARGE_PUSH: 14, CHARGE_STUN: 1.5, CHARGE_REACH: 1.8,
  SLAM_WAIT: 0.3, SLAM_RADIUS: 6, SLAM_DAMAGE: 26, SLAM_PUSH: 16, SLAM_STUN: 1.2,
  FURY_TIME: 12, FURY_DAMAGE: 1.3,
  LAST_STAND_HEALTH: 0.2, LAST_STAND_HEAL: 0.4, LAST_STAND_TIME: 3, LAST_STAND_COOLDOWN: 60,
};

export function createPewterSkills({ player, allomancy, progress, slots, vitals, melee, senses = null, targets = () => [], now }) {
  const P = PEWTER, ctl = player.ctl, events = [];
  const learned = (id) => progress.skillLevel(id) >= 1;
  /** player.gd pewter_for: la fuerza del peltre para el efecto de una habilidad (0 si no la tenés). */
  const pewterFor = (id) => (learned(id) ? allomancy.strength('pewter') : 0);
  let charge = null, slamAt = -1, furyUntil = -1, furyWasBurning = false, standUntil = -1, standReady = 0;
  const furyMult = () => (furyUntil > 0 ? P.FURY_DAMAGE : 1);
  const strength = () => (1 + 0.75 * allomancy.strength('pewter')) * furyMult();
  const flat = (npc) => new THREE.Vector3(npc.position.x - ctl.position.x, 0, npc.position.z - ctl.position.z);
  const hit = (npc, push, damage, stun, id) => {
    npc.takeHit(push, damage, 'player');
    npc.stun(stun, ctl.position);
    slots.emit('impact', id, { target: npc, damage });
  };

  melee.pewter = () => pewterFor('pewter_strike');
  melee.fury = furyMult;

  // Último aliento: lo recorta take_damage
  vitals.beforeHurt = (amount) => {
    const t = now();
    if (t < standUntil) return 0;   // intocable
    if (t >= standReady && learned('pewter_last_stand') && vitals.health - amount < vitals.maxHealth * P.LAST_STAND_HEALTH) {
      standUntil = t + P.LAST_STAND_TIME;
      standReady = t + P.LAST_STAND_COOLDOWN;
      amount = Math.min(amount, Math.max(vitals.health - 1, 0));
      events.push({ type: 'lastStand' });
      slots.emit('cast:start', 'pewter_last_stand');
      slots.emit('cast:hit', 'pewter_last_stand');
    }
    return amount;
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
  slots.handle('pewter_slam', {
    light: false,
    press: () => {
      if (vitals.dead || !ctl.onFloor) return false;
      slamAt = now() + P.SLAM_WAIT;
      return true;
    },
  });
  slots.handle('pewter_fury', {
    light: false,
    press: () => {
      if (vitals.dead || senses?.drag > 0) return false;   // con la resaca del peltre, no
      furyUntil = now() + P.FURY_TIME;
      furyWasBurning = allomancy.isBurning('pewter');
      events.push({ type: 'fury' });
      slots.emit('cast:hit', 'pewter_fury');
      return true;
    },
  });

  function slam() {
    let n = 0;
    for (const npc of targets()) {
      if (npc.down || Math.abs(npc.position.y - ctl.position.y) > 2.5) continue;
      const to = flat(npc);
      if (to.length() > P.SLAM_RADIUS) continue;
      const away = to.length() > 0.1 ? to.normalize() : new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
      hit(npc, away.multiplyScalar(P.SLAM_PUSH), P.SLAM_DAMAGE * strength(), P.SLAM_STUN, 'pewter_slam');
      n++;
    }
    events.push({ type: 'slam', count: n });
    slots.emit('cast:hit', 'pewter_slam');
  }

  return {
    events, PEWTER,
    get furious() { return furyUntil > 0; },
    get lastStand() { return now() < standUntil; },
    update(dt) {
      const t = now();
      if (charge) {
        if (!ctl.charging) { if (!charge.hit.size) slots.emit('cast:hit', 'pewter_charge'); charge = null; }
        else for (const npc of targets()) {
          if (npc.down || charge.hit.has(npc) || Math.abs(npc.position.y - ctl.position.y) > 2) continue;
          const to = flat(npc), d = to.length();
          if (d > P.CHARGE_REACH || (d > 0.3 && charge.dir.dot(to.normalize()) < 0.2)) continue;
          if (!charge.hit.size) slots.emit('cast:hit', 'pewter_charge');
          charge.hit.add(npc);
          hit(npc, charge.dir.clone().multiplyScalar(P.CHARGE_PUSH), P.CHARGE_DAMAGE * strength(), P.CHARGE_STUN, 'pewter_charge');
        }
      }
      if (slamAt > 0 && t >= slamAt) { slamAt = -1; if (!vitals.dead) slam(); }
      if (furyUntil > 0) {
        if (t < furyUntil && !vitals.dead) {
          allomancy.reserve.pewter = allomancy.maxReserve('pewter');
          if (!allomancy.isFlaring('pewter')) allomancy.setState('pewter', FLARE);
        } else {
          furyUntil = -1;
          allomancy.setState('pewter', furyWasBurning && !vitals.dead ? BURN : OFF);
          if (!vitals.dead && !vitals.fixed) { vitals.stamina = 0; vitals.exhausted = true; }
          events.push({ type: 'furyEnd' });
        }
      }
      if (t < standUntil && !vitals.dead) vitals.health = Math.min(vitals.health + vitals.maxHealth * P.LAST_STAND_HEAL / P.LAST_STAND_TIME * dt, vitals.maxHealth);
      else if (standUntil > 0 && t >= standUntil) { standUntil = -1; slots.emit('cast:end', 'pewter_last_stand'); }
    },
  };
}
