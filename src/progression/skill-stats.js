// Los números de cada habilidad por nivel (L73, plan v2): costo de reserva, recarga, daño y rendimiento. Las habilidades
// los piden con skillStat(id, stat, level) en vez de tener constantes sueltas.
//   stat 'cost'     reserva del metal (de 100) que gasta cada vez; baja con el nivel.
//   stat 'cooldown' segundos de recarga; baja con el nivel.
//   stat 'damage'   multiplicador del daño (1 en el nivel 1); sube con el nivel.
//   stat 'power'    multiplicador del rendimiento (duración, alcance, cantidad; 1 en el nivel 1); sube con el nivel.
//   stat 'drain'    reserva por segundo de una pasiva mientras el metal arde (lento; las pasivas se apagan con el metal).
// `level` es el nivel efectivo: los puntos más el bono del equipo (progress.effectiveLevel), de 1 a 5.
// Los valores marcados "provisional" son de las habilidades que todavía no tienen lógica: los ajusta su tarea.
export const LEVEL_STEP = { cost: -0.06, cooldown: -0.08, damage: 0.15, power: 0.15 };
const MIN_FACTOR = 0.5;

/** Base (nivel 1) de cada habilidad. Sin entrada = no gasta reserva ni tiene recarga propia (se sostiene o va por monedas). */
export const SKILL_STATS = {
  // acero (el Empuje y la Moneda se sostienen; el Escudo gasta monedas)
  steel_magnetic_field: { cost: 10, cooldown: 14 },
  steel_coin_rain: { cost: 10, cooldown: 15, damage: 1 },   // provisional (L89)
  steel_shotgun: { cost: 10, cooldown: 6, damage: 1 },   // provisional (L76)
  // hierro (el Tirón se sostiene)
  iron_claw: { cost: 5, cooldown: 4 }, iron_swing: { cost: 5, cooldown: 3 }, iron_snatch: { cost: 10, cooldown: 12, damage: 1 }, iron_well: { cost: 20, cooldown: 25 },   // provisional (L77, L78)
  // peltre
  pewter_charge: { cost: 5, cooldown: 7, damage: 1 },
  pewter_dash: { cost: 5, cooldown: 4 }, pewter_riposte: { cost: 10, cooldown: 8 }, pewter_postpone: { cost: 20, cooldown: 60 }, pewter_frenzy: { cost: 20, cooldown: 45 },   // provisional (L79)
  // estaño (Sentidos agudos y Lectura de combate son pasivas)
  tin_mark: { cost: 5, cooldown: 25 }, tin_extreme: { cost: 20, cooldown: 40 },
  tin_trail: { cost: 10, cooldown: 20 }, tin_read: { drain: 0.5 },   // provisional (L80)
  // cinc
  zinc_provoke: { cost: 5, cooldown: 16 }, zinc_discord: { cost: 20, cooldown: 45 }, zinc_contagion: { cost: 10, cooldown: 30 },
  zinc_rally: { cost: 10, cooldown: 30 }, zinc_burst: { cost: 20, cooldown: 20 },   // provisional (L83)
  // latón
  brass_calm: { cost: 5, cooldown: 18 }, brass_dishearten: { cost: 5, cooldown: 18 }, brass_yield: { cost: 10, cooldown: 25 },
  brass_field: { cost: 10, cooldown: 30 }, brass_relief: { cost: 10, cooldown: 30 },   // provisional (L84)
  // cobre
  copper_vanish: { cost: 5, cooldown: 20 }, copper_decoy: { cost: 10, cooldown: 18 },
  copper_cloud: { cost: 10, cooldown: 8 }, copper_mirror: { cost: 10, cooldown: 30 }, copper_step: { cost: 10, cooldown: 20 },   // provisional (L81)
  // bronce
  bronze_pulse: { cost: 5, cooldown: 12 },
  bronze_probe: { cost: 5, cooldown: 15 }, bronze_heartbeat: { cost: 10, cooldown: 60 },
  bronze_warning: { drain: 0.5 }, bronze_reserves: { drain: 0.5 },   // provisional (L82)
  // atium (pausado)
  atium_shadows: { cost: 20, cooldown: 20 }, atium_guided: { cost: 10, cooldown: 15 }, atium_eternal: { cost: 20, cooldown: 90 },
};

/** El número de `stat` de la habilidad con ese nivel (1-5). 0 en 'cost', 'cooldown' y 'drain' si no tiene; 1 en 'damage' y 'power'. */
export function skillStat(id, stat, level = 1) {
  const base = SKILL_STATS[id]?.[stat];
  const lvl = Math.max(level, 1);
  if (stat === 'damage' || stat === 'power') return (base ?? 1) * (1 + LEVEL_STEP[stat] * (lvl - 1));
  if (base === undefined) return 0;
  if (stat === 'drain') return base;
  return base * Math.max(1 + LEVEL_STEP[stat] * (lvl - 1), MIN_FACTOR);
}
