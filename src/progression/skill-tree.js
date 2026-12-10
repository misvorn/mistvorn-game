// Catálogo del árbol de habilidades, migrado de Godot tal como estaba (scripts/progression/skill_tree.gd, rama
// `godot`). Cada metal tiene poderes en ramas (L71 retiró 32; L72 deja 5 por metal, las nuevas bloqueadas); de las ramas salen los
// requisitos (todos los padres con un punto o más). El atium está pausado (PLANIFICACION, sección 4): se
// ven en el árbol, con candado, y no se les pueden poner puntos.
//   import { SKILLS, LAYOUTS, find, parents, requirementsMet, ... } from './skill-tree.js';
// Sin estado: los niveles del jugador los lleva progression.js y se pasan como `levels` (id → puntos).

export const ACTIVE = 'activa', PASSIVE = 'pasiva';
/** Niveles de cada poder si su entrada no dice `max`. */
export const DEFAULT_MAX = 5;
/** Tope de la escala vieja de nivel de metal (ver equivLevel). */
export const MAX_EQUIV = 20;
/** Puntos por nivel de un poder de atium (el metal más fuerte); el resto cuesta 1. */
export const ATIUM_COST = 2;
/** Cómo cambia el metal con cada punto en sus poderes: consumo (`burn`) y reserva (`max`). Provisorio en Godot (D7). */
export const DEFAULT_METAL_SCALING = { burn: -0.02, max: 0.03 };
export const METAL_SCALING = {};
export const MIN_BURN_SCALE = 0.4;
/** Peso del personaje (kg) y cuánto crece el poder de empuje y tirón por nivel de metal (ver powerMass). */
export const BODY_MASS = 70, POWER_PER_LEVEL = 0.15;
/** Activas con tecla propia fuera de las ranuras (la moneda de combate es el clic derecho). */
export const FIXED_KEY = ['steel_combat_coin'];
/** Los metales que muestran la lista y el árbol (L26), en el orden de la tabla alomántica y de a pares (acero-hierro,
 *  peltre-estaño, cinc-latón, cobre-bronce). El atium (pausado) no se muestra. */
export const SHOWN_METALS = ['steel', 'iron', 'pewter', 'tin', 'zinc', 'brass', 'copper', 'bronze'];

const S = (id, metal, legacy, kind, name) => ({ id, metal, legacy, kind, name, tree: 'allomancy' });
const A = ACTIVE, P = PASSIVE;
const ALLOMANCY = [
  S('steel_light_push', 'steel', 1, A, 'Empuje básico'),
  S('steel_combat_coin', 'steel', 2, A, 'Moneda de combate'),
  S('steel_shotgun', 'steel', 3, A, 'Escopetazo de monedas'),
  S('steel_coin_shield', 'steel', 8, A, 'Escudo de monedas'),
  S('steel_magnetic_field', 'steel', 12, A, 'Campo magnético'),
  S('iron_pull', 'iron', 1, A, 'Tirón básico'),
  S('iron_swing', 'iron', 4, A, 'Columpio'),
  S('iron_claw', 'iron', 8, A, 'Garra'),
  S('iron_snatch', 'iron', 12, A, 'Arrebatar'),
  S('iron_well', 'iron', 20, A, 'Pozo gravitatorio'),
  S('pewter_dash', 'pewter', 1, A, 'Paso de peltre'),
  S('pewter_charge', 'pewter', 4, A, 'Embestida'),
  S('pewter_riposte', 'pewter', 8, A, 'Contragolpe'),
  S('pewter_postpone', 'pewter', 16, A, 'Postergar'),
  S('pewter_frenzy', 'pewter', 20, A, 'Frenesí'),
  S('tin_senses', 'tin', 1, P, 'Sentidos agudos'),
  S('tin_read', 'tin', 8, P, 'Lectura de combate'),
  S('tin_mark', 'tin', 12, A, 'Marca del cazador'),
  S('tin_trail', 'tin', 16, A, 'Rastro'),
  S('tin_extreme', 'tin', 20, A, 'Sentidos extremos'),
  S('zinc_provoke', 'zinc', 1, A, 'Provocar'),
  S('zinc_rally', 'zinc', 8, A, 'Arenga'),
  S('zinc_discord', 'zinc', 12, A, 'Discordia'),
  S('zinc_contagion', 'zinc', 16, A, 'Contagio'),
  S('zinc_burst', 'zinc', 20, A, 'Estallido'),
  S('brass_calm', 'brass', 1, A, 'Calma'),
  S('brass_dishearten', 'brass', 4, A, 'Desaliento'),
  S('brass_field', 'brass', 8, A, 'Zona de sosiego'),
  S('brass_yield', 'brass', 12, A, 'Rendición'),
  S('brass_relief', 'brass', 16, A, 'Alivio'),
  S('copper_vanish', 'copper', 1, A, 'Desvanecerse'),
  S('copper_decoy', 'copper', 4, A, 'Señuelo'),
  S('copper_cloud', 'copper', 8, A, 'Nube de cobre'),
  S('copper_mirror', 'copper', 12, A, 'Espejo mental'),
  S('copper_step', 'copper', 16, A, 'Paso de humo'),
  S('bronze_pulse', 'bronze', 1, A, 'Pulso'),
  S('bronze_probe', 'bronze', 4, A, 'Sondeo'),
  S('bronze_warning', 'bronze', 8, P, 'Sentir el golpe'),
  S('bronze_reserves', 'bronze', 12, P, 'Leer reservas'),
  S('bronze_heartbeat', 'bronze', 16, A, 'Latido compartido'),
  S('atium_shadows', 'atium', 1, A, 'Sombras del futuro'), S('atium_perfect', 'atium', 4, P, 'Esquiva perfecta'),
  S('atium_disarm', 'atium', 8, P, 'Desarme'), S('atium_guided', 'atium', 12, A, 'Monedas guiadas'),
  S('atium_read', 'atium', 16, P, 'Leer la pelea'), S('atium_eternal', 'atium', 20, A, 'Momento eterno'),
];

// Ramas de la alomancia, en el orden de la tabla y de F1 a F8 (L25): [poder, posición respecto de la raíz (x, y), padres]. Los padres van antes que los hijos.
const ALLOMANCY_LAYOUT = {
  // L72: las 40 del plan v2 (docs/habilidades/PLAN_V2.md), de a 5 por metal; a mano: x es la distancia a la raíz y y el lado; paralelas o abanico, sin cruces ni textos pisados (unos 215 entre nodos del mismo nivel).
  steel: [
    ['steel_light_push', [75, -108], ['root']],
    ['steel_combat_coin', [205, -108], ['steel_light_push']],
    ['steel_shotgun', [335, -108], ['steel_combat_coin']],
    ['steel_coin_shield', [75, 108], ['root']],
    ['steel_magnetic_field', [205, 108], ['steel_coin_shield']],
  ],
  iron: [
    ['iron_pull', [75, 0], ['root']],
    ['iron_swing', [205, -108], ['iron_pull']],
    ['iron_claw', [205, 108], ['iron_pull']],
    ['iron_snatch', [335, 108], ['iron_claw']],
    ['iron_well', [335, -108], ['iron_swing']],
  ],
  pewter: [
    ['pewter_dash', [75, -108], ['root']],
    ['pewter_charge', [75, 108], ['root']],
    ['pewter_riposte', [205, -108], ['pewter_dash']],
    ['pewter_postpone', [335, -108], ['pewter_riposte']],
    ['pewter_frenzy', [205, 108], ['pewter_charge']],
  ],
  tin: [
    ['tin_senses', [75, 0], ['root']],
    ['tin_read', [205, -215], ['tin_senses']],
    ['tin_mark', [205, 0], ['tin_senses']],
    ['tin_trail', [335, 0], ['tin_mark']],
    ['tin_extreme', [205, 215], ['tin_senses']],
  ],
  zinc: [
    ['zinc_provoke', [75, -108], ['root']],
    ['zinc_rally', [75, 108], ['root']],
    ['zinc_discord', [205, -215], ['zinc_provoke']],
    ['zinc_contagion', [205, 0], ['zinc_provoke']],
    ['zinc_burst', [335, -215], ['zinc_discord']],
  ],
  brass: [
    ['brass_calm', [75, -108], ['root']],
    ['brass_dishearten', [205, -108], ['brass_calm']],
    ['brass_field', [205, 108], ['brass_calm']],
    ['brass_yield', [335, -108], ['brass_dishearten']],
    ['brass_relief', [75, 108], ['root']],
  ],
  copper: [
    ['copper_vanish', [75, -108], ['root']],
    ['copper_decoy', [205, -215], ['copper_vanish']],
    ['copper_cloud', [75, 108], ['root']],
    ['copper_mirror', [205, 215], ['copper_cloud']],
    ['copper_step', [205, 0], ['copper_vanish']],
  ],
  bronze: [
    ['bronze_pulse', [75, 0], ['root']],
    ['bronze_probe', [205, -108], ['bronze_pulse']],
    ['bronze_warning', [205, 108], ['bronze_pulse']],
    ['bronze_reserves', [335, 108], ['bronze_warning']],
    ['bronze_heartbeat', [335, -108], ['bronze_probe']],
  ],
  // Atium: arriba, pelear viendo el futuro; abajo, verlo de lejos.
  atium: [['atium_shadows', [75, 0], ['root']], ['atium_perfect', [170, -150], ['atium_shadows']],
    ['atium_disarm', [320, -220], ['atium_perfect']], ['atium_guided', [170, 150], ['atium_shadows']],
    ['atium_read', [320, 220], ['atium_guided']], ['atium_eternal', [400, 0], ['atium_disarm', 'atium_read']]],
};

/** L72: las 25 que todavía no tienen lógica (24 nuevas y Contagio): salen en el árbol, bloqueadas ("próximamente"), y no
 *  se les ponen puntos ni van en ranura. Cada tarea que implementa una la saca de acá. */
export const SOON = new Set(['steel_shotgun', 'iron_swing', 'iron_claw', 'iron_snatch', 'iron_well', 'pewter_dash', 'pewter_riposte',
  'pewter_postpone', 'pewter_frenzy', 'tin_read', 'tin_trail', 'zinc_provoke', 'zinc_rally', 'zinc_discord', 'zinc_contagion', 'zinc_burst',
  'brass_field', 'brass_relief', 'copper_cloud', 'copper_mirror', 'copper_step', 'bronze_probe', 'bronze_warning', 'bronze_reserves',
  'bronze_heartbeat']);

export const SKILLS = ALLOMANCY;
/** Ramas por árbol y metal: [id, [x, y], padres]. Es dato del árbol: de acá salen los requisitos. */
export const LAYOUTS = { allomancy: ALLOMANCY_LAYOUT };

const byId = new Map(SKILLS.map((s) => [s.id, s]));
const parentsOf = new Map();
for (const tree of Object.values(LAYOUTS)) for (const rows of Object.values(tree)) for (const [id, , ps] of rows) parentsOf.set(id, ps.filter((p) => p !== 'root'));

export const find = (id) => byId.get(id) ?? null;
/** Poderes de un metal; con `tree`, solo los de ese árbol. */
export const skillsOf = (metal, tree = null) => SKILLS.filter((s) => s.metal === metal && (!tree || s.tree === tree));
export const maxLevel = (id) => find(id)?.max ?? DEFAULT_MAX;
export const skillCost = (id) => (find(id)?.metal === 'atium' ? ATIUM_COST : 1);
/** Próximamente (sin lógica todavía, ver SOON): se ve con candado y no admite puntos. */
export const isSoon = (id) => SOON.has(id);
/** Pausado (atium) o próximamente: se ve con candado y no admite puntos. */
export const isPaused = (id) => { const s = find(id); return !s || s.metal === 'atium' || SOON.has(id); };
/** Padres del poder en su rama (vacío = nace de la raíz). */
export const parents = (id) => parentsOf.get(id) ?? [];
export const children = (id) => SKILLS.filter((s) => parents(s.id).includes(id)).map((s) => s.id);
/** Se le puede poner un punto (con estos niveles): no está pausado y todos sus padres tienen uno o más. */
export const requirementsMet = (id, levels) => !isPaused(id) && parents(id).every((p) => (levels[p] ?? 0) >= 1);
/** Activa, sin pausar y sin tecla fija: va en una ranura. */
export const isAssignable = (id) => find(id)?.kind === ACTIVE && !isPaused(id) && !FIXED_KEY.includes(id);

/**
 * Nivel del poder (1..max) en la escala vieja de nivel de metal (1-20): va de su desbloqueo viejo a 20. 0 = sin puntos.
 * Ráfaga (desbloqueo 3): 3, 7, 12, 16, 20. El balance se ajusta acá, no en las fórmulas de cada poder.
 */
export function equivLevel(id, lvl) {
  const s = find(id);
  if (!s || lvl <= 0) return 0;
  const top = maxLevel(id);
  if (top <= 1) return MAX_EQUIV;
  return Math.round(s.legacy + (MAX_EQUIV - s.legacy) * (Math.min(lvl, top) - 1) / (top - 1));
}
/** Multiplicador del consumo (quemar y avivar) con ese nivel de metal. */
export const burnScale = (metal, level) => Math.max(1 + (METAL_SCALING[metal] ?? DEFAULT_METAL_SCALING).burn * level, MIN_BURN_SCALE);
/** Multiplicador de la reserva máxima con ese nivel de metal. */
export const reserveScale = (metal, level) => 1 + (METAL_SCALING[metal] ?? DEFAULT_METAL_SCALING).max * level;
/** Hasta qué masa (kg) movés lo que empujás o tirás: tu peso en el nivel 1 y un 15 % más por nivel. */
export const powerMass = (level, body = BODY_MASS) => body * (1 + POWER_PER_LEVEL * Math.max(level - 1, 0));
