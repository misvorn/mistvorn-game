// Resistencia alomántica de un NPC (L70): las habilidades que lo afectan con alomancia (cinc, latón, bronce) le piden
// cuánto dura el casteo y si resiste. La resistencia alarga el casteo y, si supera el poder de quien lo lanza, da chance
// de resistir. El estado "reconocido" y el Sondeo la bajan (`npc.cutResistance`).
//   casteoContra(npc, 3)            → segundos de casteo para esa habilidad base de 3 s
//   resiste(npc, { level: 12 })     → true si esta vez resiste (rng inyectable para las pruebas)
export const RESIST = { CASTING_PER_POINT: 1 / 50, POWER_BASE: 10, POWER_PER_LEVEL: 1, CHANCE_SPAN: 60, CHANCE_MAX: 0.9 };

/** Resistencia alomántica de ese NPC ahora (con el Sondeo aplicado). */
export const resistOf = (npc) => (npc.allomanticResist ? npc.allomanticResist() : npc.stats?.stat('resist_allomantic') ?? 0);

/** Casteo alargado: base × (1 + resistencia / 50). */
export const casteoContra = (npc, base) => base * (1 + Math.max(resistOf(npc), 0) * RESIST.CASTING_PER_POINT);

/** Chance (0 a 0,9) de resistir: sube cuando la resistencia supera el poder de quien lanza (10 + su nivel). */
export function resistChance(npc, caster = { level: 1 }) {
  const power = RESIST.POWER_BASE + (caster.level ?? 1) * RESIST.POWER_PER_LEVEL;
  return Math.min(Math.max((resistOf(npc) - power) / RESIST.CHANCE_SPAN, 0), RESIST.CHANCE_MAX);
}
export const resiste = (npc, caster, rng = Math.random) => rng() < resistChance(npc, caster);
