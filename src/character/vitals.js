// Vida y resistencia del jugador (L15), migradas de Godot (player.gd: take_damage, _check_impact, _update_stamina,
// _spend_stamina). La vida baja con los golpes (por ahora, caer o chocar fuerte) y vuelve sola REGEN_DELAY s después del
// último; en 0 morís y a los RESPAWN s volvés al inicio con todo lleno. La resistencia la gastan saltar y rodar, y
// caminar en el piso (más cuanto más rápido); quieto en el piso se recupera, en el aire ni una cosa ni la otra. En 0
// quedás sin aliento: más lento y sin saltar ni rodar hasta recuperar EXHAUSTED_RECOVER. El peltre (con Aguante) hace
// gastar menos y recuperar más; su resaca, al revés. Pegar también gasta, cuando haya combate (ATTACK).
// La resistencia es STAMINA_SCALE veces la de Godot (decisión de Lucho: que no se agote tan rápido).
// Con `fixed` (opción del menú de Esc) las dos quedan en 100 %.
//   const vitals = createVitals({ allomancy, progress, senses });   cada cuadro: vitals.update(dt, ctl)
//   vitals.spend('jump'|'roll'|'airRoll'|'attack') → si se puede · vitals.hurt(daño) · vitals.impact(m/s, rodó)
export const STAMINA_SCALE = 3;
export const VITALS = {
  MAX_HEALTH: 100, REGEN_DELAY: 4, REGEN_RATE: 3, SAFE_IMPACT: 12, IMPACT_DAMAGE: 6, ROLL_LANDING: 0.35, RESPAWN: 2.5,
  MAX_STAMINA: 100 * STAMINA_SCALE, STAMINA_REGEN: 14 * STAMINA_SCALE, MOVE_DRAIN: 1.5, WALK_SPEED: 6,
  COST: { jump: 7, roll: 14, airRoll: 14 * 0.7, attack: 6 },
  EXHAUSTED_SPEED: 0.7, EXHAUSTED_RECOVER: 25 * STAMINA_SCALE,
};

export function createVitals({ allomancy, progress = null, senses = null }) {
  const V = VITALS, listeners = [];
  let sinceHit = Infinity, deadT = 0;
  const v = {
    health: V.MAX_HEALTH, stamina: V.MAX_STAMINA, exhausted: false, dead: false,
    /** Vida y resistencia fijas en 100 % (menú de Esc). */
    fixed: false,
    /** Avisos: { type: 'hurt', amount } · { type: 'died' } · { type: 'respawn' } · { type: 'tired' } */
    on(f) { listeners.push(f); },

    /** Peltre de Aguante (pewter_endurance): su fuerza si está aprendido, si no 0 (player.gd pewter_for). */
    pewter: () => (progress && progress.skillLevel('pewter_endurance') < 1 ? 0 : allomancy.strength('pewter')),
    costMult: () => (1 / (1 + 0.5 * v.pewter())) * (senses?.drag > 0 ? 1.5 : 1),

    /** Gasta resistencia si se puede (con poca igual se hace y queda en 0). `amount`: otra cantidad (la guardia, L28). */
    spend(kind, amount = V.COST[kind]) {
      if (v.dead) return false;
      if (v.fixed) return true;
      if (v.exhausted) { emit({ type: 'tired' }); return false; }
      v.stamina = Math.max(v.stamina - amount * v.costMult(), 0);
      if (v.stamina <= 0) v.exhausted = true;
      return true;
    },
    hurt(amount) {
      if (v.dead || v.fixed || amount <= 0) return;
      amount = v.beforeHurt(amount);   // (L33: el Último aliento)
      if (amount <= 0) return;
      v.health -= amount;
      sinceHit = 0;
      emit({ type: 'hurt', amount });
      if (v.health <= 0) { v.health = 0; v.dead = true; deadT = V.RESPAWN; allomancy.stopAll(); emit({ type: 'died' }); }
    },
    /** Un golpe contra el piso o una pared a `speed` m/s; rodando al caer, mucho menos. */
    impact(speed, rolled = false) { v.hurt(Math.max(speed * v.impactScale() - V.SAFE_IMPACT, 0) * V.IMPACT_DAMAGE * (rolled ? V.ROLL_LANDING : 1)); },
    /** L32: cuánto cuenta la velocidad de un golpe (recién llegado con el Gancho, 0,7: la soga te frenó un poco). */
    impactScale: () => 1,
    /** L33: lo que de verdad entra de un golpe (el Último aliento lo recorta o lo anula). */
    beforeHurt: (amount) => amount,
    /** Lo que multiplica la velocidad (sin aliento, más lento). */
    get speed() { return v.exhausted ? V.EXHAUSTED_SPEED : 1; },
    max: V.MAX_STAMINA,
    maxHealth: V.MAX_HEALTH,

    update(dt, ctl) {
      if (v.fixed) { v.health = V.MAX_HEALTH; v.stamina = V.MAX_STAMINA; v.exhausted = false; }
      if (v.dead) {
        if ((deadT -= dt) <= 0) { v.dead = false; v.health = V.MAX_HEALTH; v.stamina = V.MAX_STAMINA; v.exhausted = false; emit({ type: 'respawn' }); }
        return;
      }
      sinceHit += dt;
      if (sinceHit > V.REGEN_DELAY) v.health = Math.min(v.health + V.REGEN_RATE * dt, V.MAX_HEALTH);
      if (!ctl.onFloor) return;
      const flat = Math.hypot(ctl.velocity.x, ctl.velocity.z);
      if (flat < 0.3) v.stamina += V.STAMINA_REGEN * (1 + 0.5 * v.pewter()) * (senses?.drag > 0 ? 0.5 : 1) * dt;
      else v.stamina -= V.MOVE_DRAIN * Math.min(flat / V.WALK_SPEED, 2.5) * v.costMult() * dt;
      v.stamina = Math.min(Math.max(v.stamina, 0), V.MAX_STAMINA);
      if (v.stamina <= 0) v.exhausted = true;
      else if (v.exhausted && v.stamina >= V.EXHAUSTED_RECOVER) v.exhausted = false;
    },
  };
  const emit = (e) => { for (const f of listeners) f(e); };
  return v;
}
