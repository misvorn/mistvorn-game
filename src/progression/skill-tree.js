// Catálogo del árbol de habilidades, migrado de Godot tal como estaba (scripts/progression/skill_tree.gd y
// scripts/feruchemy/feru_tree.gd, rama `godot`). Cada metal tiene seis poderes en ramas; de las ramas salen los
// requisitos (todos los padres con un punto o más). Atium y feruquimia están pausados (PLANIFICACION, sección 4): se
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

const S = (id, metal, legacy, kind, name) => ({ id, metal, legacy, kind, name, tree: 'allomancy' });
const A = ACTIVE, P = PASSIVE;
const ALLOMANCY = [
  S('steel_light_push', 'steel', 1, A, 'Empuje básico'), S('steel_combat_coin', 'steel', 2, A, 'Moneda de combate'),
  S('steel_coin_burst', 'steel', 3, A, 'Ráfaga de monedas'), S('steel_coin_shield', 'steel', 8, A, 'Escudo de monedas'),
  S('steel_magnetic_field', 'steel', 12, A, 'Campo magnético'), S('steel_spear', 'steel', 20, A, 'Lanza de acero'),
  S('iron_pull', 'iron', 1, A, 'Tirón básico'), S('iron_drag', 'iron', 4, A, 'Arrastre'),
  S('iron_coin_magnet', 'iron', 2, A, 'Imán de monedas'), S('iron_hook', 'iron', 8, A, 'Gancho'),
  S('iron_disarm', 'iron', 12, A, 'Desarme'), S('iron_mass_yank', 'iron', 20, A, 'Atracción masiva'),
  S('pewter_endurance', 'pewter', 1, P, 'Resistencia'), S('pewter_charge', 'pewter', 4, A, 'Embestida'),
  S('pewter_strike', 'pewter', 8, P, 'Golpe reforzado'), S('pewter_slam', 'pewter', 12, A, 'Martillazo'),
  S('pewter_last_stand', 'pewter', 16, P, 'Último aliento'), S('pewter_fury', 'pewter', 20, A, 'Furia'),
  S('tin_senses', 'tin', 1, P, 'Sentidos agudos'), S('tin_focus', 'tin', 4, A, 'Foco'),
  S('tin_ear', 'tin', 8, P, 'Oído agudo'), S('tin_mark', 'tin', 12, A, 'Marca del cazador'),
  S('tin_clear_mind', 'tin', 16, A, 'Mente despejada'), S('tin_extreme', 'tin', 20, A, 'Sentidos extremos'),
  S('zinc_fury', 'zinc', 1, A, 'Ira'), S('zinc_panic', 'zinc', 4, A, 'Pánico'),
  S('zinc_greed', 'zinc', 8, A, 'Avaricia'), S('zinc_tame', 'zinc', 12, A, 'Domar'),
  S('zinc_contagion', 'zinc', 16, P, 'Contagio emocional'), S('zinc_storm', 'zinc', 20, A, 'Tormenta de emociones'),
  S('brass_calm', 'brass', 1, A, 'Calma'), S('brass_dishearten', 'brass', 4, A, 'Desaliento'),
  S('brass_quiet', 'brass', 8, P, 'Sosiego'), S('brass_yield', 'brass', 12, A, 'Rendición'),
  S('brass_crowd', 'brass', 16, A, 'Sosegar multitud'), S('brass_peace', 'brass', 20, A, 'Paz absoluta'),
  S('copper_vanish', 'copper', 1, A, 'Desvanecerse'), S('copper_decoy', 'copper', 4, A, 'Señuelo'),
  S('copper_ambush', 'copper', 8, P, 'Golpe a traición'), S('copper_shared', 'copper', 12, A, 'Nube compartida'),
  S('copper_closed_mind', 'copper', 16, P, 'Mente cerrada'), S('copper_ghost', 'copper', 20, A, 'Fantasma'),
  S('bronze_pulse', 'bronze', 1, A, 'Pulso'), S('bronze_foresee', 'bronze', 4, P, 'Anticipar'),
  S('bronze_rhythm', 'bronze', 8, P, 'Ritmo'), S('bronze_hunt', 'bronze', 12, A, 'Cazar'),
  S('bronze_resonance', 'bronze', 16, P, 'Resonancia'), S('bronze_counter', 'bronze', 20, A, 'Contrapulso'),
  S('atium_shadows', 'atium', 1, A, 'Sombras del futuro'), S('atium_perfect', 'atium', 4, P, 'Esquiva perfecta'),
  S('atium_disarm', 'atium', 8, P, 'Desarme'), S('atium_guided', 'atium', 12, A, 'Monedas guiadas'),
  S('atium_read', 'atium', 16, P, 'Leer la pelea'), S('atium_eternal', 'atium', 20, A, 'Momento eterno'),
];

// Ramas de la alomancia, en el orden de la tabla y de F1 a F8 (L25): [poder, posición respecto de la raíz (x, y), padres]. Los padres van antes que los hijos.
const ALLOMANCY_LAYOUT = {
  // Acero: un brazo de ataque a distancia con monedas (arriba) y otro de defensa (abajo).
  steel: [['steel_light_push', [75, -60], ['root']], ['steel_combat_coin', [140, -175], ['steel_light_push']],
    ['steel_coin_burst', [290, -235], ['steel_combat_coin']], ['steel_spear', [345, -95], ['steel_coin_burst']],
    ['steel_coin_shield', [75, 145], ['root']], ['steel_magnetic_field', [255, 220], ['steel_coin_shield']]],
  // Hierro: arriba, sobre los enemigos; en medio, sobre las monedas; abajo, para moverte vos.
  iron: [['iron_pull', [75, -65], ['root']], ['iron_drag', [170, -185], ['iron_pull']],
    ['iron_disarm', [335, -240], ['iron_drag']], ['iron_mass_yank', [350, -115], ['iron_drag']],
    ['iron_coin_magnet', [255, 10], ['iron_pull']], ['iron_hook', [80, 150], ['root']]],
  // Peltre: la defensa arriba y la ofensa abajo, que acaba en Furia.
  pewter: [['pewter_endurance', [75, -100], ['root']], ['pewter_last_stand', [250, -195], ['pewter_endurance']],
    ['pewter_strike', [110, 95], ['root']], ['pewter_charge', [190, 215], ['pewter_strike']],
    ['pewter_slam', [345, 130], ['pewter_strike']], ['pewter_fury', [355, 255], ['pewter_charge', 'pewter_slam']]],
  // Estaño: el oído llega a los sentidos extremos; el foco lleva a marcar; abajo, la cabeza fría.
  tin: [['tin_senses', [75, -65], ['root']], ['tin_ear', [185, -190], ['tin_senses']],
    ['tin_extreme', [340, -240], ['tin_ear']], ['tin_focus', [255, -10], ['tin_senses']],
    ['tin_mark', [345, 105], ['tin_focus']], ['tin_clear_mind', [80, 150], ['root']]],
  // Cinc: arriba la ira; abajo, llevar a la gente. Las dos ramas se juntan en la Tormenta.
  zinc: [['zinc_fury', [75, -65], ['root']], ['zinc_contagion', [190, -190], ['zinc_fury']],
    ['zinc_panic', [80, 150], ['root']], ['zinc_greed', [200, 220], ['zinc_panic']],
    ['zinc_tame', [345, 130], ['zinc_greed']], ['zinc_storm', [355, -60], ['zinc_contagion', 'zinc_tame']]],
  // Latón: arriba, apagar a uno; abajo, pasar desapercibido y calmar a muchos.
  brass: [['brass_calm', [75, -65], ['root']], ['brass_dishearten', [190, -190], ['brass_calm']],
    ['brass_yield', [345, -130], ['brass_dishearten']], ['brass_quiet', [80, 150], ['root']],
    ['brass_crowd', [230, 200], ['brass_quiet']], ['brass_peace', [380, 40], ['brass_yield', 'brass_crowd']]],
  // Cobre: arriba, desaparecer; abajo, proteger (a los tuyos y tu mente).
  copper: [['copper_vanish', [75, 0], ['root']], ['copper_decoy', [170, -150], ['copper_vanish']],
    ['copper_ambush', [320, -220], ['copper_decoy']], ['copper_shared', [170, 150], ['copper_vanish']],
    ['copper_closed_mind', [320, 220], ['copper_shared']], ['copper_ghost', [400, 0], ['copper_ambush', 'copper_closed_mind']]],
  // Bronce: arriba, leer al que tenés enfrente; abajo, encontrar a los que se esconden.
  bronze: [['bronze_pulse', [75, 0], ['root']], ['bronze_foresee', [170, -150], ['bronze_pulse']],
    ['bronze_rhythm', [320, -220], ['bronze_foresee']], ['bronze_hunt', [170, 150], ['bronze_pulse']],
    ['bronze_resonance', [320, 220], ['bronze_hunt']], ['bronze_counter', [400, 0], ['bronze_rhythm', 'bronze_resonance']]],
  // Atium: arriba, pelear viendo el futuro; abajo, verlo de lejos.
  atium: [['atium_shadows', [75, 0], ['root']], ['atium_perfect', [170, -150], ['atium_shadows']],
    ['atium_disarm', [320, -220], ['atium_perfect']], ['atium_guided', [170, 150], ['atium_shadows']],
    ['atium_read', [320, 220], ['atium_guided']], ['atium_eternal', [400, 0], ['atium_disarm', 'atium_read']]],
};

// --- Feruquimia (feru_tree.gd): la Mente junto a la raíz, una rama arriba, otra abajo y el final, que pide las dos ---
/** Metales que solo son de feruquimia (no se queman). */
export const FERU_ONLY_METALS = { gold: { label: 'Oro', color: [1, 0.78, 0.22] } };
/** Orden de los metales de la feruquimia en el árbol. */
export const FERU_METALS = ['steel', 'iron', 'pewter', 'atium', 'zinc', 'copper', 'bronze', 'tin', 'brass', 'gold'];
/** Qué guarda cada metal (lo que dice el árbol debajo del nombre). */
export const FERU_ATTRIBUTE = {
  steel: 'Velocidad', iron: 'Peso', pewter: 'Fuerza', atium: 'Edad', zinc: 'Rapidez mental',
  copper: 'Recuerdos', bronze: 'Vigilia', tin: 'Sentidos', brass: 'Calor', gold: 'Salud',
};
// [metal, clave, activa (1) o pasiva (0), nombre, lugar]
const FERU_SPEC = [
  ['iron', 'mind', 1, 'Mente de hierro', 'mind'], ['iron', 'feather', 1, 'Pluma', 'a1'], ['iron', 'lead', 1, 'Caída de plomo', 'a2'],
  ['iron', 'anvil', 1, 'Golpe de yunque', 'b1'], ['iron', 'anchor', 1, 'Ancla', 'b2'], ['iron', 'juggernaut', 1, 'Masa imparable', 'end'],
  ['steel', 'mind', 1, 'Mente de acero', 'mind'], ['steel', 'dash', 1, 'Paso veloz', 'a1'], ['steel', 'wallrun', 0, 'Correr por paredes', 'a2'],
  ['steel', 'hands', 1, 'Manos rápidas', 'b1'], ['steel', 'evade', 0, 'Esquiva veloz', 'b2'], ['steel', 'whirl', 1, 'Torbellino', 'end'],
  ['tin', 'mind', 1, 'Mente de estaño', 'mind'], ['tin', 'trail', 1, 'Rastro', 'a1'], ['tin', 'eavesdrop', 1, 'Oído lejano', 'a2'],
  ['tin', 'numb', 0, 'Insensible', 'b1'], ['tin', 'dull', 1, 'Sentidos dormidos', 'b2'], ['tin', 'echo', 1, 'Ecolocación', 'end'],
  ['pewter', 'mind', 1, 'Mente de peltre', 'mind'], ['pewter', 'bull', 0, 'Brazos de toro', 'a1'], ['pewter', 'grab', 1, 'Agarre', 'a2'],
  ['pewter', 'shove', 1, 'Empujón de gigante', 'b1'], ['pewter', 'guardbreak', 0, 'Rompeguardias', 'b2'], ['pewter', 'colossus', 1, 'Coloso', 'end'],
  ['zinc', 'mind', 1, 'Mente de cinc', 'mind'], ['zinc', 'reflex', 0, 'Reflejo mental', 'a1'], ['zinc', 'instant', 1, 'Respuesta inmediata', 'a2'],
  ['zinc', 'tactician', 0, 'Táctico', 'b1'], ['zinc', 'plan', 1, 'Plan rápido', 'b2'], ['zinc', 'blaze', 1, 'Mente en llamas', 'end'],
  ['brass', 'mind', 1, 'Mente de latón', 'mind'], ['brass', 'hand', 1, 'Mano ardiente', 'a1'], ['brass', 'wave', 1, 'Ola de calor', 'a2'],
  ['brass', 'kiln', 0, 'Piel de horno', 'b1'], ['brass', 'furnace', 1, 'Horno', 'end'],
  ['copper', 'mind', 1, 'Mente de cobre', 'mind'], ['copper', 'places', 0, 'Memoria de lugares', 'a1'], ['copper', 'path', 1, 'Recordar camino', 'a2'],
  ['copper', 'scholar', 0, 'Estudioso', 'b1'], ['copper', 'faces', 0, 'Recordar rostros', 'b2'], ['copper', 'archive', 1, 'Memoria del guardador', 'end'],
  ['bronze', 'mind', 1, 'Mente de bronce', 'mind'], ['bronze', 'nap', 1, 'Siesta', 'a1'], ['bronze', 'light_sleep', 0, 'Sueño ligero', 'a2'],
  ['bronze', 'alert', 0, 'Alerta', 'b1'], ['bronze', 'wake', 1, 'Despertar', 'b2'], ['bronze', 'open_eye', 1, 'Ojo abierto', 'end'],
  ['atium', 'mind', 1, 'Mente de atium', 'mind'], ['atium', 'young', 0, 'Cuerpo joven', 'a1'], ['atium', 'shake', 1, 'Años de golpe', 'b1'],
  ['atium', 'youth', 1, 'Juventud plena', 'end'],
  ['gold', 'mind', 1, 'Mente de oro', 'mind'], ['gold', 'mend', 1, 'Cerrar heridas', 'a1'], ['gold', 'blood', 0, 'Sangre de oro', 'a2'],
  ['gold', 'reserve', 0, 'Reserva de vida', 'b1'], ['gold', 'second', 0, 'Segunda vida', 'end'],
];
const FERU_SPOT = { mind: [75, 0], a1: [170, -150], a2: [320, -220], b1: [170, 150], b2: [320, 220], end: [400, 0] };
const feruId = (metal, key) => `feru_${metal}_${key}`;
const FERUCHEMY = FERU_SPEC.map(([metal, key, active, name]) => ({ id: feruId(metal, key), metal, legacy: 1, kind: active ? A : P, name, tree: 'feruchemy' }));
const FERU_LAYOUT = Object.fromEntries(FERU_METALS.map((metal) => {
  const places = Object.fromEntries(FERU_SPEC.filter((e) => e[0] === metal).map((e) => [e[4], feruId(metal, e[1])]));
  const rows = [[places.mind, FERU_SPOT.mind, ['root']]], ends = [];
  for (const branch of ['a', 'b']) {
    let prev = places.mind;
    for (const step of ['1', '2']) {
      const place = branch + step;
      if (places[place]) { rows.push([places[place], FERU_SPOT[place], [prev]]); prev = places[place]; }
    }
    ends.push(prev);
  }
  if (places.end) rows.push([places.end, FERU_SPOT.end, ends]);
  return [metal, rows];
}));

export const SKILLS = [...ALLOMANCY, ...FERUCHEMY];
/** Ramas por árbol y metal: [id, [x, y], padres]. Es dato del árbol: de acá salen los requisitos. */
export const LAYOUTS = { allomancy: ALLOMANCY_LAYOUT, feruchemy: FERU_LAYOUT };

const byId = new Map(SKILLS.map((s) => [s.id, s]));
const parentsOf = new Map();
for (const tree of Object.values(LAYOUTS)) for (const rows of Object.values(tree)) for (const [id, , ps] of rows) parentsOf.set(id, ps.filter((p) => p !== 'root'));

export const find = (id) => byId.get(id) ?? null;
/** Poderes de un metal; con `tree`, solo los de ese árbol (sin él, los dos: el nivel del metal suma alomancia y feruquimia). */
export const skillsOf = (metal, tree = null) => SKILLS.filter((s) => s.metal === metal && (!tree || s.tree === tree));
export const maxLevel = (id) => find(id)?.max ?? DEFAULT_MAX;
export const skillCost = (id) => (find(id)?.metal === 'atium' ? ATIUM_COST : 1);
/** Pausado (atium y feruquimia): se ve con candado y no admite puntos. */
export const isPaused = (id) => { const s = find(id); return !s || s.metal === 'atium' || s.tree === 'feruchemy'; };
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
