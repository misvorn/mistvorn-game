// Progreso del jugador, migrado de Godot tal como estaba (scripts/progression/progression.gd, rama `godot`): nivel,
// experiencia, puntos en cada poder y ranuras con su tecla. Lo único que se guarda es el nivel de cada poder; el nivel
// de un metal es la suma de los puntos en sus poderes. Hay max(nivel, START_POINTS) puntos: 3 en los niveles 1 a 3 y
// uno más por nivel hasta 100. Se reasigna gratis. Se guarda en el navegador (localStorage).
//   const progress = createProgression();          (o { storage: null } para no guardar, como en las pruebas)
//   progress.on(() => …)   cada vez que algo cambia (nivel, puntos, ranuras, teclas)
import { STAT_IDS, STAT_MAX_POINTS } from '../character/stats.js';
import { LAYOUTS, find, maxLevel, skillCost, requirementsMet, skillsOf, isAssignable } from './skill-tree.js';

export const MAX_LEVEL = 100;
export const START_POINTS = 3;
/** Inicio recomendado (los 3 puntos del comienzo): Empuje y Tirón básicos y la Moneda de combate. */
export const START_SKILLS = { steel_light_push: 1, iron_pull: 1, steel_combat_coin: 1 };
/** Teclas de las ranuras (KeyboardEvent.code), las de F7: 1-5, R, F, Z, X, C, Q y E. */
export const DEFAULT_SLOT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyR', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyQ', 'KeyE'];
export const SLOT_COUNT = DEFAULT_SLOT_KEYS.length;
/** Ranuras de Q y E: el Empuje básico y el Tirón básico vienen puestos ahí. */
export const BASIC_PUSH_SLOT = 10, BASIC_PULL_SLOT = 11;
/** Tecla de la moneda de combate: un código de teclado o 'Mouse<botón>' (por defecto, el clic derecho). */
export const DEFAULT_COIN_KEY = 'Mouse2';
/** Experiencia por usar una habilidad (provisoria, hasta que haya combate y misiones). */
export const SKILL_USE_XP = 2;
const SAVE_KEY = 'mistvorn.progreso', VERSION = 1;

/** Experiencia necesaria para pasar del nivel `lvl` al siguiente (curva de prueba de Godot). */
export const xpForNext = (lvl) => 60 + 25 * lvl + Math.floor(lvl * lvl / 2);

/** Nombre corto de una tecla de ranura o de la moneda ('KeyQ' → 'Q', 'Digit1' → '1', 'Mouse2' → 'RMB'). */
export function keyName(code) {
  if (code.startsWith('Mouse')) return { 1: 'MMB', 2: 'RMB', 3: 'Ratón 4', 4: 'Ratón 5' }[code.slice(5)] ?? `Ratón ${code.slice(5)}`;
  return code.replace(/^Key|^Digit/, '');
}

export function createProgression({ storage = globalThis.localStorage ?? null } = {}) {
  const listeners = [];
  const p = {
    level: 1, xp: 0,
    /** id → puntos (falta = 0). */
    skills: {},
    /** id de stat → puntos del pozo de stat (L69; falta = 0). */
    stats: {},
    /** Habilidad de cada ranura ('' = vacía) y su tecla. */
    slots: [], keys: [],
    coinKey: DEFAULT_COIN_KEY,

    on(f) { listeners.push(f); return () => listeners.splice(listeners.indexOf(f), 1); },
    skillLevel: (id) => p.skills[id] ?? 0,
    /** L73: bono de nivel por habilidad que da el equipo (id → niveles); no se guarda. Lo llena el sistema de equipo. */
    bonus: {},
    /** El nivel que usan sus números: puntos más bono, de 1 a 5 (0 si no la tenés). */
    effectiveLevel: (id) => (p.skillLevel(id) < 1 ? 0 : Math.min(p.skillLevel(id) + (p.bonus[id] ?? 0), maxLevel(id))),
    /** Suma de los puntos en los poderes de ese metal (de los dos árboles). 0 = no aprendido. */
    metalLevel: (metal) => skillsOf(metal).reduce((n, s) => n + p.skillLevel(s.id), 0),
    pointsTotal: () => Math.max(p.level, START_POINTS),
    pointsSpent: () => Object.keys(p.skills).reduce((n, id) => n + p.skillLevel(id) * skillCost(id), 0),
    pointsFree: () => p.pointsTotal() - p.pointsSpent(),
    xpForNext,

    /** F35: tells everyone after writing `skills`, `slots` or `level` by hand (the levels of src/levels). */
    refresh: () => changed(),

    /** L69: el pozo de stat, aparte del de habilidad: un punto por nivel, gratis de reasignar. */
    statPointsTotal: () => p.level,
    statPointsSpent: () => STAT_IDS.reduce((n, id) => n + p.statLevel(id), 0),
    statPointsFree: () => p.statPointsTotal() - p.statPointsSpent(),
    statLevel: (id) => p.stats[id] ?? 0,
    canRaiseStat: (id) => STAT_IDS.includes(id) && p.statLevel(id) < STAT_MAX_POINTS && p.statPointsFree() > 0,
    raiseStat(id) { if (!p.canRaiseStat(id)) return false; p.stats[id] = p.statLevel(id) + 1; changed(); return true; },
    lowerStat(id) { if (p.statLevel(id) <= 0) return false; p.stats[id]--; if (!p.stats[id]) delete p.stats[id]; changed(); return true; },
    /** Devuelve todos los puntos de stat. */
    respecStats() { p.stats = {}; changed(); },

    /** Suma experiencia; devuelve cuántos niveles se subieron. */
    addXp(amount) {
      if (amount <= 0 || p.level >= MAX_LEVEL) return 0;
      p.xp += amount;
      let gained = 0;
      while (p.level < MAX_LEVEL && p.xp >= xpForNext(p.level)) { p.xp -= xpForNext(p.level); p.level++; gained++; }
      if (p.level >= MAX_LEVEL) p.xp = 0;
      changed();
      return gained;
    },
    /** Sube de nivel de una (el botón de desarrollo). */
    levelUp(n = 1) { for (let i = 0; i < n && p.level < MAX_LEVEL; i++) p.addXp(xpForNext(p.level) - p.xp); },

    canRaise: (id) => !!find(id) && p.skillLevel(id) < maxLevel(id) && p.pointsFree() >= skillCost(id) && requirementsMet(id, p.skills),
    raise(id) {
      if (!p.canRaise(id)) return false;
      p.skills[id] = p.skillLevel(id) + 1;
      changed();
      return true;
    },
    /** Poder que quedaría sin su requisito si se baja un punto de `id` (null = ninguno, se puede bajar). */
    lowerBlocker(id) {
      if (p.skillLevel(id) <= 0) return null;
      const levels = { ...p.skills, [id]: p.skillLevel(id) - 1 };
      return Object.keys(levels).find((other) => levels[other] > 0 && !requirementsMet(other, levels)) ?? null;
    },
    canLower: (id) => p.skillLevel(id) > 0 && p.lowerBlocker(id) === null,
    lower(id) {
      if (!p.canLower(id)) return false;
      p.skills[id] = p.skillLevel(id) - 1;
      if (!p.skills[id]) delete p.skills[id];
      pruneSlots();
      changed();
      return true;
    },
    /** Devuelve todos los puntos y deja el inicio recomendado; las ranuras con habilidades perdidas se vacían. */
    respec() { p.skills = { ...START_SKILLS }; pruneSlots(); changed(); },
    /** Truco de prueba: nivel 100 y todos los puntos repartidos, rama por rama, mientras alcancen. */
    fillAll() {
      p.level = MAX_LEVEL; p.xp = 0;
      for (const tree of Object.values(LAYOUTS)) for (const rows of Object.values(tree)) {
        for (const [id] of rows) while (p.canRaise(id)) p.skills[id] = p.skillLevel(id) + 1;
      }
      changed();
    },
    /** Los niveles son posibles: cada poder con sus requisitos y sin gastar más puntos de los que hay. */
    isValid: () => p.pointsFree() >= 0 && Object.keys(p.skills).every((id) => p.skillLevel(id) <= 0 || requirementsMet(id, p.skills)),

    /** Ranura (o -1) que tiene esa habilidad. */
    slotOf: (id) => p.slots.indexOf(id),
    /** Ranura (o -1) cuya tecla es `code` y tiene una habilidad puesta. */
    slotForKey: (code) => p.slots.findIndex((s, i) => s && p.keys[i] === code),
    /** Tecla con la que se usa una habilidad (su ranura, o la de la moneda), o null. */
    keyOf(id) {
      if (id === 'steel_combat_coin') return p.coinKey;
      const i = p.slotOf(id);
      return i >= 0 ? p.keys[i] : null;
    },
    /** Pone la habilidad en la primera ranura libre. False si ya estaba, no va en ranuras o no hay lugar. */
    assignSkill(id) {
      if (!isAssignable(id) || p.slotOf(id) >= 0) return false;
      const free = p.slots.indexOf('');
      if (free < 0) return false;
      p.slots[free] = id;
      changed();
      return true;
    },
    /** Pone la habilidad en esa ranura; si estaba en otra, intercambian lugar. */
    assignToSlot(id, index) {
      if (!isAssignable(id)) return false;
      const old = p.slotOf(id);
      if (old === index) return true;
      const displaced = p.slots[index];
      p.slots[index] = id;
      if (old >= 0) p.slots[old] = displaced;
      changed();
      return true;
    },
    clearSlot(index) { p.slots[index] = ''; changed(); },
    /** Ranuras y teclas de fábrica (el botón "Ranuras por defecto" del árbol, Progression.reset_slots). */
    resetSlots() { resetSlots(); pruneSlots(); changed(); },
    /** Cambia la tecla de una ranura; si otra ranura (o la moneda) la tenía, intercambian. */
    rebindSlot(index, code) {
      if (code.startsWith('Mouse')) return false;   // (las ranuras van con teclado, como en Godot)
      const old = p.keys[index], other = p.keys.indexOf(code);
      if (other >= 0 && other !== index) p.keys[other] = old;
      else if (code === p.coinKey) p.coinKey = old;
      p.keys[index] = code;
      changed();
      return true;
    },
    /** Cambia la tecla de la moneda (teclado o mouse, menos el clic izquierdo). Si una ranura la tenía, intercambian. */
    rebindCoin(code) {
      if (code === 'Mouse0') return false;
      const other = p.keys.indexOf(code);
      if (other >= 0) {
        if (p.coinKey.startsWith('Mouse')) return false;   // la ranura no puede quedarse con un botón del mouse
        p.keys[other] = p.coinKey;
      }
      p.coinKey = code;
      changed();
      return true;
    },
    /** Vuelve al inicio: nivel 1 con el inicio recomendado y las teclas de fábrica. */
    reset() { defaults(); changed(); },
    save() {
      storage?.setItem(SAVE_KEY, JSON.stringify({ v: VERSION, level: p.level, xp: p.xp, skills: p.skills, stats: p.stats, slots: p.slots, keys: p.keys, coinKey: p.coinKey }));
    },
  };

  function defaults() {
    p.level = 1; p.xp = 0; p.skills = { ...START_SKILLS }; p.stats = {};
    resetSlots();
  }
  function resetSlots() {
    p.slots = DEFAULT_SLOT_KEYS.map(() => ''); p.keys = [...DEFAULT_SLOT_KEYS];
    p.slots[BASIC_PUSH_SLOT] = 'steel_light_push'; p.slots[BASIC_PULL_SLOT] = 'iron_pull';
    p.coinKey = DEFAULT_COIN_KEY;
  }
  /** Vacía las ranuras cuya habilidad ya no tiene puntos. */
  function pruneSlots() { p.slots = p.slots.map((id) => (id && p.skillLevel(id) >= 1 ? id : '')); }
  function changed() { p.save(); for (const f of listeners) f(p); }

  function load() {
    defaults();
    let data = null;
    try { data = JSON.parse(storage?.getItem(SAVE_KEY) ?? 'null'); } catch { data = null; }
    if (!data || data.v !== VERSION) return;
    p.level = Math.min(Math.max(Math.trunc(data.level) || 1, 1), MAX_LEVEL);
    p.xp = Math.max(Math.trunc(data.xp) || 0, 0);
    p.skills = {};
    for (const [id, lvl] of Object.entries(data.skills ?? {})) {
      const n = Math.min(Math.max(Math.trunc(lvl) || 0, 0), maxLevel(id));
      if (find(id) && n > 0) p.skills[id] = n;
    }
    p.stats = {};
    for (const [id, pts] of Object.entries(data.stats ?? {})) {
      const n = Math.min(Math.max(Math.trunc(pts) || 0, 0), STAT_MAX_POINTS);
      if (STAT_IDS.includes(id) && n > 0) p.stats[id] = n;
    }
    if (p.statPointsFree() < 0) p.stats = {};   // (guardado editado a mano: no da más de lo que paga el nivel)
    for (let i = 0; i < SLOT_COUNT; i++) {
      const id = data.slots?.[i];
      p.slots[i] = typeof id === 'string' && (id === '' || isAssignable(id)) ? id : '';
      if (typeof data.keys?.[i] === 'string') p.keys[i] = data.keys[i];
    }
    if (typeof data.coinKey === 'string') p.coinKey = data.coinKey;
    // Un guardado editado a mano no puede dar más de lo que pagan los puntos ni saltear requisitos.
    if (!p.isValid()) p.skills = { ...START_SKILLS };
    pruneSlots();
  }

  load();
  return p;
}
