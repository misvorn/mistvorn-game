// Ranuras de habilidades (L13), como en Godot (player.gd _slot_key, metal_powers.gd): cada tecla busca su ranura en la
// progresión (o es la de la moneda de combate) y usa esa habilidad, si tiene puntos y no está recargando. Apretar la
// tecla la empieza y soltarla la termina. La lógica de cada habilidad se registra con su skill_id:
//   const slots = createSlots({ progress, canvas, now: () => clock.time });
//   slots.handle('steel_light_push', { press() { …; return true }, release() { … }, cooldown: () => 0 });
//   (aimed: true para las que se apuntan y salen al soltar: el metal sigue encendido TAP_BURN s después; burn: otro
//   tiempo para una de un toque)
//   slots.on('cast:start', ({ skill_id }) => …)   también 'cast:end'; y 'cast:hit' (sale el poder) e 'impact' (pega en
//   alguien: { skill_id, target, damage }), que emite la lógica de cada habilidad con slots.emit(tipo, skill_id, datos)
// press devuelve si se usó: si no, no hay recarga ni eventos. Las que no tienen lógica todavía no hacen nada.
// Metal automático (L14, player.gd _skill_burn_on/_off): usar una habilidad enciende su metal; una sostenida lo apaga al
// soltarla y una de un toque TAP_BURN segundos después (si otra no lo volvió a pedir). Solo apaga lo que encendió ella:
// si el jugador lo había encendido a mano, queda. Si no enciende (sin aprender o sin reserva), la habilidad no se usa.
//   cada cuadro: slots.update()
import { find } from './skill-tree.js';
import { OFF, BURN } from '../allomancy/metals.js';
/** Recarga (s) de cada activa, de Godot (skill_tree.gd *_COOLDOWN y los `cooldowns` de cada metal). Las que no están,
 *  sin recarga propia (el Empuje y el Tirón se sostienen; la moneda lleva la suya en coins.js). */
export const COOLDOWNS = {
  steel_spear: 6, steel_magnetic_field: 14,
  iron_drag: 6, iron_hook: 4, iron_disarm: 12, iron_mass_yank: 25,
  pewter_charge: 7, pewter_slam: 12, pewter_fury: 45, pewter_last_stand: 60,
  tin_focus: 15, tin_mark: 25, tin_clear_mind: 30, tin_extreme: 40,
  zinc_fury: 16, zinc_panic: 20, zinc_greed: 18, zinc_tame: 45, zinc_storm: 60,
  brass_calm: 18, brass_dishearten: 18, brass_yield: 25, brass_crowd: 30, brass_peace: 60,
  copper_vanish: 20, copper_decoy: 18, copper_shared: 30, copper_ghost: 60,
  bronze_pulse: 12, bronze_hunt: 40, bronze_counter: 40,
  atium_shadows: 20, atium_guided: 15, atium_eternal: 90,
};
/** L46: reserva de su metal (de 100) que gasta cada activa al salir: 5 las chicas, 10 las medianas, 20 las definitivas.
 *  Las sostenidas (Empuje, Tirón, moneda, Imán) gastan quemando, no acá; el Escudo gasta monedas. Sin reserva no sale. */
export const COSTS = {
  steel_coin_burst: 5, steel_magnetic_field: 10, steel_spear: 10,
  iron_drag: 5, iron_hook: 5, iron_disarm: 10, iron_mass_yank: 20,
  pewter_charge: 5, pewter_slam: 10, pewter_fury: 20,
  tin_focus: 5, tin_mark: 5, tin_clear_mind: 10, tin_extreme: 20,
  zinc_fury: 5, zinc_panic: 10, zinc_greed: 10, zinc_tame: 20, zinc_storm: 20,
  brass_calm: 5, brass_dishearten: 5, brass_yield: 10, brass_crowd: 10, brass_peace: 20,
  copper_vanish: 5, copper_decoy: 10, copper_shared: 10, copper_ghost: 20,
  bronze_pulse: 5, bronze_hunt: 10, bronze_counter: 20,
};
/** La moneda de combate no va en ranura: tiene su propia tecla (progress.coinKey). */
const COIN = 'steel_combat_coin';
/** Cuánto queda encendido el metal que encendió una habilidad de un toque (s; SKILL_TAP_BURN_MS de Godot). */
export const TAP_BURN = 1.2;

export function createSlots({ progress, allomancy, canvas = null, now }) {
  const handlers = {}, listeners = { 'cast:start': [], 'cast:end': [], 'cast:hit': [], impact: [] };
  const readyAt = {};
  /** Metales que encendió una habilidad (no el jugador) → cuándo apagarlos (Infinity: mientras se sostenga). */
  const started = {};
  const lit = allomancy.lit ?? new Set();   // (L40: los que encendió una habilidad; si los encendiste vos, no se tocan)
  const burnOn = (m) => {
    if (allomancy.isBurning(m)) { if (lit.has(m)) started[m] = Infinity; return true; }
    allomancy.setState(m, BURN);
    if (!allomancy.isBurning(m)) return false;
    started[m] = Infinity; lit.add(m);
    return true;
  };
  /** L50: si se podría encender (aprendido, con reserva) sin encenderlo. */
  const canBurn = (m) => allomancy.isBurning(m) || (allomancy.isLearned(m) && allomancy.reserve[m] > 0);
  /** L46: si alcanza la reserva para su costo, y cobrarlo. */
  const affords = (id, m) => (allomancy.reserve?.[m] ?? Infinity) >= (COSTS[id] ?? 0);
  const pay = (id, m) => { if (COSTS[id] && allomancy.reserve) allomancy.reserve[m] = Math.max(allomancy.reserve[m] - COSTS[id], 0); };
  const burnOff = (m) => {
    delete started[m];
    if (!lit.has(m)) return;
    lit.delete(m);
    allomancy.setState(m, OFF);
  };
  /** Tecla → habilidad que empezó con ella (para terminarla al soltar, aunque la ranura cambie en el medio). */
  const held = new Map();
  const emit = (type, skill_id, data = null) => { for (const f of listeners[type]) f({ type, skill_id, ...data }); };

  const api = {
    handle(id, h) { handlers[id] = h; },
    emit,
    /** Si la habilidad ya tiene lógica en la web (las demás, en el árbol: "sin lógica todavía"). */
    has: (id) => id in handlers,
    /** Con una ventana abierta (el árbol), las teclas no usan habilidades. */
    blocked: false,
    /** L47: sin recargas (el panel de prueba). */
    noCooldown: false,
    /** L48: si el jugador está caído (no usa habilidades ni monedas, y suelta las que mantenía). */
    downed: () => false,
    on(type, f) { listeners[type].push(f); },
    /** Habilidad de una tecla ('' si ninguna). */
    skillFor: (code) => (code === progress.coinKey ? COIN : progress.slots[progress.slotForKey(code)] ?? ''),
    /** Si se está usando ahora (una sostenida con la tecla apretada), para el HUD. */
    active: (id) => [...held.values()].some((h) => h.id === id && h.used),
    /** Lo que falta de recarga (1 = recién usada, 0 = lista), para el HUD. */
    cooldown(id) {
      if (handlers[id]?.cooldown) return handlers[id].cooldown();
      return COOLDOWNS[id] ? Math.min(Math.max((readyAt[id] ?? 0) - now(), 0) / COOLDOWNS[id], 1) : 0;
    },
    /** L45: los segundos que le faltan a la recarga (0 si está lista o no tiene), para el número de la barra. */
    secondsLeft: (id) => (COOLDOWNS[id] && !handlers[id]?.cooldown ? Math.max((readyAt[id] ?? 0) - now(), 0) : 0),
    /** Usa la habilidad de esa tecla. Devuelve si se usó. */
    press(code) {
      if (held.has(code) || api.blocked || api.downed()) return false;
      const id = api.skillFor(code), h = handlers[id];
      if (!id || !h || progress.skillLevel(id) < 1 || now() < (readyAt[id] ?? 0)) return false;
      const metal = find(id).metal;
      // (light: false, las que no encienden su metal; L50: las que se apuntan lo encienden al salir, al soltar)
      if (!affords(id, metal)) return false;
      if (h.light !== false && (h.aimed ? !canBurn(metal) : !burnOn(metal))) return false;
      if (!h.press()) {
        if (!h.aimed) burnOff(metal);
        if (h.release) held.set(code, { id, used: false });
        return false;
      }
      if (!h.aimed) pay(id, metal);
      if (COOLDOWNS[id] && !h.aimed && !api.noCooldown) readyAt[id] = now() + COOLDOWNS[id];   // (L42: las que se apuntan, al soltar)
      emit('cast:start', id);
      if (h.release) held.set(code, { id, used: true });
      else {
        if (lit.has(metal)) started[metal] = now() + (h.burn ?? TAP_BURN);   // (burn: lo suyo, como el Imán)
        emit('cast:end', id);
      }
      return true;
    },
    release(code) {
      const was = held.get(code);
      if (!was) return;
      held.delete(code);
      const h = handlers[was.id], metal = find(was.id).metal;
      if (h.aimed) {   // (salen al soltar: recién ahí enciende su metal, que queda TAP_BURN más, como las de un toque)
        if (was.used && affords(was.id, metal) && (h.light === false || burnOn(metal))) {
          pay(was.id, metal);
          h.release();
          if (COOLDOWNS[was.id] && !api.noCooldown) readyAt[was.id] = now() + COOLDOWNS[was.id];
          if (lit.has(metal)) started[metal] = now() + TAP_BURN;
        }
      } else {
        h.release?.();
        burnOff(metal);
      }
      if (was.used) emit('cast:end', was.id);
    },
    /** Apaga los metales de las habilidades de un toque que ya terminaron. */
    update() {
      if (api.downed()) api.releaseAll();
      for (const m in started) if (now() >= started[m]) burnOff(m);
    },
    releaseAll() { for (const code of [...held.keys()]) api.release(code); },
    /** L43: termina la habilidad `id` aunque su tecla siga apretada (se cortó el lazo): como soltarla. */
    end(id) { for (const [code, h] of [...held]) if (h.id === id) api.release(code); },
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
