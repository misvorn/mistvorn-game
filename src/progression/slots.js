// Ranuras de habilidades (L13), como en Godot (player.gd _slot_key, metal_powers.gd): cada tecla busca su ranura en la
// progresión (o es la de la moneda de combate) y usa esa habilidad, si tiene puntos y no está recargando. Apretar la
// tecla la empieza y soltarla la termina. La lógica de cada habilidad se registra con su skill_id:
//   const slots = createSlots({ progress, canvas, now: () => clock.time });
//   slots.handle('steel_light_push', { press() { …; return true }, release() { … }, cooldown: () => 0 });
//   slots.on('cast:start', ({ skill_id }) => …)   también 'cast:end'
// press devuelve si se usó: si no, no hay recarga ni eventos. Las que no tienen lógica todavía no hacen nada.
/** Recarga (s) de cada activa, de Godot (skill_tree.gd *_COOLDOWN y los `cooldowns` de cada metal). Las que no están,
 *  sin recarga propia (el Empuje y el Tirón se sostienen; la moneda lleva la suya en coins.js). */
export const COOLDOWNS = {
  steel_spear: 4, steel_magnetic_field: 12,
  iron_drag: 6, iron_hook: 3, iron_disarm: 8, iron_mass_yank: 20,
  pewter_charge: 8, pewter_slam: 12, pewter_fury: 45, pewter_last_stand: 60,
  tin_focus: 20, tin_mark: 25, tin_clear_mind: 30, tin_extreme: 35,
  zinc_fury: 12, zinc_panic: 20, zinc_greed: 18, zinc_tame: 40, zinc_storm: 60,
  brass_calm: 12, brass_dishearten: 15, brass_yield: 20, brass_crowd: 30, brass_peace: 60,
  copper_vanish: 20, copper_decoy: 18, copper_shared: 30, copper_ghost: 60,
  bronze_pulse: 12, bronze_hunt: 40, bronze_counter: 60,
  atium_shadows: 20, atium_guided: 15, atium_eternal: 90,
};
/** La moneda de combate no va en ranura: tiene su propia tecla (progress.coinKey). */
const COIN = 'steel_combat_coin';

export function createSlots({ progress, canvas = null, now }) {
  const handlers = {}, listeners = { 'cast:start': [], 'cast:end': [] };
  const readyAt = {};
  /** Tecla → habilidad que empezó con ella (para terminarla al soltar, aunque la ranura cambie en el medio). */
  const held = new Map();
  const emit = (type, skill_id) => { for (const f of listeners[type]) f({ type, skill_id }); };

  const api = {
    handle(id, h) { handlers[id] = h; },
    on(type, f) { listeners[type].push(f); },
    /** Habilidad de una tecla ('' si ninguna). */
    skillFor: (code) => (code === progress.coinKey ? COIN : progress.slots[progress.slotForKey(code)] ?? ''),
    /** Lo que falta de recarga (1 = recién usada, 0 = lista), para el HUD. */
    cooldown(id) {
      if (handlers[id]?.cooldown) return handlers[id].cooldown();
      return COOLDOWNS[id] ? Math.min(Math.max((readyAt[id] ?? 0) - now(), 0) / COOLDOWNS[id], 1) : 0;
    },
    /** Usa la habilidad de esa tecla. Devuelve si se usó. */
    press(code) {
      if (held.has(code)) return false;
      const id = api.skillFor(code), h = handlers[id];
      if (!id || !h || progress.skillLevel(id) < 1 || now() < (readyAt[id] ?? 0)) return false;
      if (!h.press()) { held.set(code, { id, used: false }); return false; }
      if (COOLDOWNS[id]) readyAt[id] = now() + COOLDOWNS[id];
      emit('cast:start', id);
      if (h.release) held.set(code, { id, used: true });
      else emit('cast:end', id);
      return true;
    },
    release(code) {
      const was = held.get(code);
      if (!was) return;
      held.delete(code);
      handlers[was.id].release?.();
      if (was.used) emit('cast:end', was.id);
    },
    releaseAll() { for (const code of [...held.keys()]) api.release(code); },
  };

  if (canvas) {
    addEventListener('keydown', (e) => { if (!e.repeat && !e.ctrlKey && !e.metaKey) api.press(e.code); });
    addEventListener('keyup', (e) => api.release(e.code));
    addEventListener('blur', api.releaseAll);
    canvas.addEventListener('mousedown', (e) => { if (e.button !== 0 && api.press(`Mouse${e.button}`)) e.preventDefault(); });
    addEventListener('mouseup', (e) => api.release(`Mouse${e.button}`));
  }
  return api;
}
