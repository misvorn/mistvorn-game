// Habilidades de peltre (L33, L71, L79). Migradas de Godot (scripts/player/player.gd: start_charge, start_fury, take_damage) y
// rediseñadas en el plan v2 (docs/habilidades/PLAN_V2.md):
// - Embestida (un toque): 0,4 s a 19 m/s (más con el peltre) hacia donde mirás; a quien toques en el camino le pegás 18
//   (×1 + 0,75 peltre), lo empujás 14 y queda aturdido 1,5 s.
// - Paso de peltre (L79): un tirón corto de 0,25 s a 15 m/s hacia donde ibas (o hacia atrás si estabas quieto), invulnerable 0,4 s:
//   los ataques cuerpo a cuerpo fallan y no recibís daño.
// - Contragolpe (L79): abre 0,7 s una ventana de parry automático; el golpe cuerpo a cuerpo de frente que entra en ella se
//   frena, rompe la guardia del atacante (aturdido 2,5 s) y recibe 26 de daño de vuelta.
// - Postergar (L79): 5 s sin perder vida; el daño se acumula y después se paga en 5 cuotas de a 1 s. Si lo acumulado te
//   matara, se corta y quedás con 1 de vida (las cuotas nunca te matan).
// - Frenesí (L79): 10 s en que cada golpe seguido (a menos de 2 s del anterior) suma +12 % de velocidad de ataque, hasta 6
//   golpes (+72 %); sin golpear 2 s, vuelve a cero.
// El gesto lo pone F15 con cast:start (main.js); los efectos, G14.
//   const pewterSkills = createPewterSkills({ player, allomancy, slots, vitals, melee, targets, now });
//   cada cuadro: pewterSkills.update(dt)
import * as THREE from 'three';
import { skillStat } from '../progression/skill-stats.js';

export const PEWTER = {
  CHARGE_SPEED: 19, CHARGE_TIME: 0.4, CHARGE_DAMAGE: 18, CHARGE_PUSH: 14, CHARGE_STUN: 1.5, CHARGE_REACH: 1.8,
  /** GL2: la Embestida rompe lo destructible: a cada cuerpo de la física que lleva por delante le da BREAK_DV m/s (como una bala de cañón) a menos de BREAK_REACH m de la cápsula; BREAK_DENSITY: t/m³ para estimar su masa. */
  BREAK_DV: 5, BREAK_REACH: 1.4, BREAK_DENSITY: 2.4,
  DASH_SPEED: 15, DASH_TIME: 0.25, DASH_INVULN: 0.4,
  RIPOSTE_WINDOW: 0.7, RIPOSTE_DAMAGE: 26, RIPOSTE_PUSH: 10, RIPOSTE_STUN: 2.5,
  POSTPONE_TIME: 5, POSTPONE_PAYMENTS: 5, POSTPONE_STEP: 1,
  FRENZY_TIME: 10, FRENZY_CHAIN: 2, FRENZY_STEP: 0.12, FRENZY_MAX: 6,
};

export function createPewterSkills({ player, allomancy, slots, vitals, melee = null, targets = () => [], now = () => 0 }) {
  const P = PEWTER, ctl = player.ctl, events = [];
  let charge = null, invulnUntil = -1, riposteUntil = -1, postpone = null, paying = null;
  let frenzyUntil = -1, frenzyStacks = 0, lastHit = -Infinity;
  const pw = () => allomancy.strength('pewter');
  const lvl = (id) => slots.levelOf(id);
  const strength = () => (1 + 0.75 * allomancy.strength('pewter')) * skillStat('pewter_charge', 'damage', slots.levelOf('pewter_charge'));
  const flat = (npc) => new THREE.Vector3(npc.position.x - ctl.position.x, 0, npc.position.z - ctl.position.z);
  const hit = (npc, push, damage, stun, id) => {
    npc.takeHit(push, damage, 'player');
    npc.stun(stun, ctl.position);
    slots.emit('impact', id, { target: npc, damage });
  };

  // El daño que te llega: invulnerable en el Paso; en Postergar se acumula en vez de restar (se paga después)
  vitals.beforeHurt = (amount) => {
    if (now() < invulnUntil) return 0;
    if (postpone) {
      postpone.debt += amount;
      if (postpone.debt >= vitals.health) {   // lo acumulado te mataría: se corta y quedás con 1 de vida
        vitals.health = Math.min(vitals.health, 1);
        postpone = null;
        events.push({ type: 'postponeCut' });
        slots.emit('cast:end', 'pewter_postpone');
      }
      return 0;
    }
    return amount;
  };
  const payDebt = (amount) => { vitals.health = Math.max(vitals.health - amount, Math.min(vitals.health, 1)); };

  slots.handle('pewter_dash', {
    press: () => {
      if (vitals.dead || ctl.swimming || ctl.hanging) return false;
      const v = ctl.velocity, moving = Math.hypot(v.x, v.z) > 2;
      const dir = moving ? new THREE.Vector3(v.x, 0, v.z).normalize() : new THREE.Vector3(Math.sin(player.look.y), 0, Math.cos(player.look.y));   // quieto: hacia atrás
      ctl.charge(dir, P.DASH_SPEED * (1 + 0.3 * pw()), P.DASH_TIME);
      invulnUntil = now() + P.DASH_INVULN * skillStat('pewter_dash', 'power', lvl('pewter_dash'));
      events.push({ type: 'dash' });
      slots.emit('cast:hit', 'pewter_dash');
      return true;
    },
  });
  slots.handle('pewter_riposte', {
    press: () => {
      if (vitals.dead || !ctl.onFloor) return false;
      riposteUntil = now() + P.RIPOSTE_WINDOW * skillStat('pewter_riposte', 'power', lvl('pewter_riposte'));
      events.push({ type: 'riposteReady' });
      return true;
    },
  });
  slots.handle('pewter_postpone', {
    press: () => {
      if (vitals.dead || postpone || paying) return false;
      postpone = { until: now() + P.POSTPONE_TIME * skillStat('pewter_postpone', 'power', lvl('pewter_postpone')), debt: 0 };
      events.push({ type: 'postpone' });
      slots.emit('cast:hit', 'pewter_postpone');
      return true;
    },
  });
  slots.handle('pewter_frenzy', {
    press: () => {
      if (vitals.dead) return false;
      frenzyUntil = now() + P.FRENZY_TIME * skillStat('pewter_frenzy', 'power', lvl('pewter_frenzy'));
      frenzyStacks = 0; lastHit = -Infinity;
      events.push({ type: 'frenzy' });
      slots.emit('cast:hit', 'pewter_frenzy');
      return true;
    },
  });
  if (melee) {
    melee.haste = () => (now() < frenzyUntil ? 1 + P.FRENZY_STEP * frenzyStacks : 1);
    melee.riposting = () => now() < riposteUntil;
    melee.onHit = () => {
      if (now() >= frenzyUntil) return;
      frenzyStacks = now() - lastHit <= P.FRENZY_CHAIN ? Math.min(frenzyStacks + 1, P.FRENZY_MAX) : 1;
      lastHit = now();
    };
    melee.onParry = (attacker) => {   // el Contragolpe: parry automático → guardia rota y contraataque
      if (now() >= riposteUntil || !attacker?.takeHit) return;
      riposteUntil = -1;
      const to = new THREE.Vector3(attacker.position.x - ctl.position.x, 0, attacker.position.z - ctl.position.z).normalize();
      const damage = P.RIPOSTE_DAMAGE * (1 + 0.75 * pw()) * skillStat('pewter_riposte', 'damage', lvl('pewter_riposte'));
      attacker.takeHit(to.clone().multiplyScalar(P.RIPOSTE_PUSH), damage, 'player', 'melee');
      attacker.stun?.(P.RIPOSTE_STUN, ctl.position);
      slots.emit('cast:hit', 'pewter_riposte');
      slots.emit('impact', 'pewter_riposte', { target: attacker, damage });
      events.push({ type: 'riposte', npc: attacker, damage });
    };
  }

  /** GL2: contra lo que se rompe (paredes, cajas, piezas): un empujón a cada cuerpo de la física que va por delante. */
  function ramScenery() {
    for (const s of ctl.solids) {
      const b = s.body;
      if (!b?.alive || charge.broke.has(b)) continue;
      const to = new THREE.Vector3(b.position[0] - ctl.position.x, 0, b.position[2] - ctl.position.z), d = to.length();
      const half = Math.hypot(...s.size) / 2;
      if (d > half + P.BREAK_REACH || Math.abs(b.position[1] - ctl.position.y - 1) > half + 1.6 || (d > half && charge.dir.dot(to.normalize()) < 0.3)) continue;
      const m = s.size[0] * s.size[1] * s.size[2] * P.BREAK_DENSITY;
      b.applyImpulse([charge.dir.x * m * P.BREAK_DV, 0, charge.dir.z * m * P.BREAK_DV]);
      charge.broke.add(b); ctl.ghost(b, 1.5);
      if (charge.broke.size === 1) {
        const point = new THREE.Vector3().fromArray(b.position);
        if (!charge.hit.size) slots.emit('cast:hit', 'pewter_charge');
        slots.emit('impact', 'pewter_charge', { target: null, point, damage: 0 });
        events.push({ type: 'chargeBreak', point });
      }
    }
  }
  slots.handle('pewter_charge', {
    press: () => {
      if (vitals.dead || ctl.swimming || ctl.hanging) return false;
      const dir = new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
      ctl.charge(dir, P.CHARGE_SPEED * (1 + 0.3 * allomancy.strength('pewter')), P.CHARGE_TIME);
      charge = { dir, hit: new Set(), broke: new Set() };
      events.push({ type: 'charge' });
      return true;
    },
  });

  /** F34: lo activo, para la barra de efectos (effects.js). */
  function status() {
    const t = now(), out = [], add = (id, name, left, total, buff = true) => out.push({ id, name, buff, left, total, metal: 'pewter' });
    if (t < frenzyUntil) add('frenzy', `Frenesí ×${frenzyStacks}`, frenzyUntil - t, P.FRENZY_TIME);
    if (postpone) add('postpone', `Postergar: debés ${Math.round(postpone.debt)}`, postpone.until - t, P.POSTPONE_TIME);
    else if (paying) add('paying', `Pagando: faltan ${Math.round(paying.left)}`, -1, 0, false);
    if (t < riposteUntil) add('riposte', 'Contragolpe listo', riposteUntil - t, P.RIPOSTE_WINDOW);
    return out;
  }

  return {
    events, PEWTER, status,
    /** F35: everything off at once (a station of a level that starts over). */
    reset() { charge = postpone = paying = null; invulnUntil = riposteUntil = frenzyUntil = -1; frenzyStacks = 0; },
    get dashing() { return now() < invulnUntil; },
    get riposteOpen() { return now() < riposteUntil; },
    get postponing() { return !!postpone; },
    get owed() { return (postpone?.debt ?? 0) + (paying?.left ?? 0); },
    get frenzyOn() { return now() < frenzyUntil; },
    get frenzyStacks() { return now() < frenzyUntil ? frenzyStacks : 0; },
    update(dt) {
      const t = now();
      if (postpone && t >= postpone.until) {   // se acabó: lo acumulado se paga en cuotas
        if (postpone.debt > 0) paying = { left: postpone.debt, rate: postpone.debt / (P.POSTPONE_PAYMENTS * P.POSTPONE_STEP) };
        postpone = null;
        events.push({ type: 'postponeEnd', owed: paying?.left ?? 0 });
        slots.emit('cast:end', 'pewter_postpone');
      }
      if (paying) {
        const chunk = Math.min(paying.rate * dt, paying.left);
        payDebt(chunk); paying.left -= chunk;
        if (paying.left <= 1e-6 || vitals.dead) paying = null;
      }
      if (frenzyStacks && t - lastHit > P.FRENZY_CHAIN) frenzyStacks = 0;
      if (frenzyUntil > 0 && t >= frenzyUntil) { frenzyUntil = -1; frenzyStacks = 0; events.push({ type: 'frenzyEnd' }); }
      if (!charge) return;
      if (!ctl.charging) { if (!charge.hit.size && !charge.broke.size) slots.emit('cast:hit', 'pewter_charge'); charge = null; return; }
      ramScenery();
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
