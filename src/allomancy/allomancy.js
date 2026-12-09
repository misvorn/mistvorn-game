// Las reservas de metales y su estado (apagado, quemando, avivando), de allomancy.gd. Cada poder pregunta
// strength(metal): 0 apagado, 1 quemando, FLARE_STRENGTH avivando. Sin escena ni teclado: se prueba en node
// (tools/metal-check.mjs) y la sirve igual al jugador que a un PNJ.
//   const a = createAllomancy({ canBurn, metalLevel });   cada cuadro: a.update(segundos reales)
//   a.on((ev) => …)   ev = { type: 'state', metal, from, to, why } | { type: 'denied', metal, why: 'locked'|'empty' }
// El consumo va con el tiempo real (main.js le pasa clock.real), como en Godot: si el mundo se frena (una pausa de
// golpe, cámara lenta), las reservas no duran más. En pausa no se gasta.
import { METALS, METAL_IDS, OFF, BURN, FLARE, FLARE_STRENGTH } from './metals.js';

/**
 * canBurn(metal): si está aprendido (el árbol de habilidades, W34); sin ella, todos valen.
 * metalLevel(metal): nivel del metal, que escala consumo y reserva (SkillTree.METAL_SCALING, W34); sin ella, escala 1.
 * burnScale/reserveScale(metal, level): las escalas del árbol; por ahora 1.
 */
export function createAllomancy({ canBurn = null, metalLevel = null, burnScale = () => 1, reserveScale = () => 1 } = {}) {
  const listeners = [];
  const emit = (ev) => { for (const f of listeners) f(ev); };
  const reserve = {}, state = {}, drained = {};
  let time = 0, flareBlocked = false;

  const a = {
    reserve, state,
    /** L40: los metales que encendió una habilidad (slots.js) y no vos: los apaga ella al terminar; si los encendés con
     *  su tecla mientras tanto, pasan a ser tuyos y quedan encendidos (metal-keys.js). */
    lit: new Set(),
    /** Escucha los cambios (la lista de la pantalla, el sonido cuando haya). Devuelve cómo dejar de escuchar. */
    on(f) { listeners.push(f); return () => listeners.splice(listeners.indexOf(f), 1); },

    maxReserve(m) {
      const base = METALS[m].max;
      return metalLevel ? base * reserveScale(m, metalLevel(m)) : base;
    },
    /** Aprendido y sin que nadie se lo haya apagado (drain). */
    isLearned(m) {
      if (time < (drained[m] ?? 0)) return false;
      return !canBurn || canBurn(m);
    },
    isBurning: (m) => state[m] !== OFF,
    isFlaring: (m) => state[m] === FLARE,
    strength: (m) => (state[m] === BURN ? 1 : state[m] === FLARE ? FLARE_STRENGTH : 0),
    burningMetals: () => METAL_IDS.filter((m) => state[m] !== OFF),

    /** Cambia el estado; sin aprender o sin reserva no enciende (avisa 'denied'); aplacado no aviva. */
    setState(m, to) {
      if (to !== OFF && !a.isLearned(m)) { emit({ type: 'denied', metal: m, why: 'locked' }); to = OFF; }
      if (to !== OFF && reserve[m] <= 0) { emit({ type: 'denied', metal: m, why: 'empty' }); to = OFF; }
      if (to === FLARE && flareBlocked) to = BURN;
      set(m, to, 'input');
    },
    toggleBurn(m) { a.setState(m, state[m] !== OFF ? OFF : BURN); },
    toggleFlare(m) { a.setState(m, state[m] === FLARE ? BURN : FLARE); },
    stopAll() { for (const m of METAL_IDS) set(m, OFF, 'input'); a.lit.clear(); },
    refill(m, amount) { reserve[m] = Math.min(reserve[m] + amount, a.maxReserve(m)); },
    refillAll() { for (const m of METAL_IDS) reserve[m] = a.maxReserve(m); },

    /** No deja quemar `metals` durante `seconds` y los apaga ya (el bronce del jugador: Cazar, Contrapulso). */
    drain(metals, seconds) {
      for (const m of metals) { drained[m] = time + seconds; set(m, OFF, 'drained'); }
    },
    /** Aplacado por el latón de otro: no podés avivar (lo avivado baja a quemar). */
    get flareBlocked() { return flareBlocked; },
    set flareBlocked(v) {
      flareBlocked = v;
      if (v) for (const m of METAL_IDS) if (state[m] === FLARE) set(m, BURN, 'soothed');
    },

    /** Gasta `real` segundos de reserva de lo que esté encendido; lo que se vacía se apaga solo. */
    update(real) {
      time += real;
      for (const m of METAL_IDS) {
        if (state[m] === OFF) continue;
        if (!a.isLearned(m)) { set(m, OFF, 'locked'); continue; }   // se reasignaron los puntos con el metal encendido
        let rate = state[m] === FLARE ? METALS[m].flare : METALS[m].burn;
        if (metalLevel) rate *= burnScale(m, metalLevel(m));
        reserve[m] = Math.max(reserve[m] - rate * real, 0);
        if (reserve[m] <= 0) set(m, OFF, 'empty');
      }
    },
  };

  function set(m, to, why) {
    const from = state[m];
    if (from === to) return;
    state[m] = to;
    emit({ type: 'state', metal: m, from, to, why });
  }

  for (const m of METAL_IDS) { reserve[m] = a.maxReserve(m); state[m] = OFF; }
  return a;
}
