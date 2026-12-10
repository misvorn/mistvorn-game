// Stats de un personaje (L69): resistencias, sigilo y detección. El jugador y cada NPC tienen los suyos; después se suman
// más. Valor de un stat = base + puntos gastados en el pozo de stat × STAT_PER_POINT + modificadores (equipamiento,
// efectos). Los pozos de puntos (habilidad y stat) los lleva `progression.js`; el equipamiento llega más adelante y
// entra por `addMod(origen, id, valor)`.
//   const stats = createStats({ base: PLAYER_BASE, points: progress.statLevel });
//   stats.stat('resist_allomantic')   ·   stats.addMod('anillo', 'resist_allomantic', 5)   ·   stats.removeMod('anillo')
export const STATS = {
  resist_allomantic: { name: 'Resistencia alomántica', hint: 'Alarga el casteo de lo que te hacen con alomancia y da chance de resistir.' },
  resist_emotional: { name: 'Resistencia emocional', hint: 'Contra cinc y latón (ira, miedo, calma).' },
  resist_physical: { name: 'Resistencia física', hint: 'Menos daño de golpes.' },
  stealth: { name: 'Sigilo', hint: 'Qué tan difícil es que te vean.' },
  detection: { name: 'Detección', hint: 'Qué tan fácil es ver a otros.' },
};
export const STAT_IDS = Object.keys(STATS);
/** Cuánto suma cada punto del pozo de stat, y el tope de puntos por stat. */
export const STAT_PER_POINT = 2, STAT_MAX_POINTS = 50;
export const PLAYER_BASE = { resist_allomantic: 0, resist_emotional: 0, resist_physical: 0, stealth: 10, detection: 10 };

/** Base de un NPC por tipo (kind) y rango; `perRank` es lo que suma cada rango por encima del 1. */
const NPC_BASE = {
  soldado: { base: { resist_allomantic: 5, resist_emotional: 5, resist_physical: 10, stealth: 0, detection: 10 }, perRank: 2 },
  alomantico: { base: { resist_allomantic: 25, resist_emotional: 20, resist_physical: 10, stealth: 10, detection: 25 }, perRank: 4 },
  koloss: { base: { resist_allomantic: 15, resist_emotional: 30, resist_physical: 35, stealth: 0, detection: 5 }, perRank: 3 },
  npc: { base: { resist_allomantic: 0, resist_emotional: 0, resist_physical: 0, stealth: 0, detection: 10 }, perRank: 1 },
};
export function npcBase(kind = 'npc', rank = 1) {
  const t = NPC_BASE[kind] ?? NPC_BASE.npc, r = Math.max(rank - 1, 0), out = {};
  for (const id of STAT_IDS) out[id] = t.base[id] + t.perRank * r;
  return out;
}

export function createStats({ base = {}, points = null } = {}) {
  const mods = new Map();   // origen → { id → valor }
  const api = {
    base: { ...base },
    /** Valor actual de un stat (0 si no existe). */
    stat(id) {
      if (!STATS[id]) return 0;
      let v = (api.base[id] ?? 0) + (points ? points(id) * STAT_PER_POINT : 0);
      for (const m of mods.values()) v += m[id] ?? 0;
      return v;
    },
    /** Todos los valores, para mostrar o guardar. */
    all() { return Object.fromEntries(STAT_IDS.map((id) => [id, api.stat(id)])); },
    /** Un modificador de `origen` (equipamiento, efecto): reemplaza el que ese origen ya tenía en ese stat. */
    addMod(origin, id, value) { if (!STATS[id]) return false; mods.set(origin, { ...mods.get(origin), [id]: value }); return true; },
    removeMod(origin) { return mods.delete(origin); },
    mods: () => [...mods.keys()],
  };
  return api;
}
