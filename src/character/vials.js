// Frascos de metal (L20), migrados de Godot tal como estaban (items.gd, player.gd drink_vial): llevás un tipo de frasco en
// el cinturón con algunas cargas; T bebe uno y, cuando el frasco llega a la boca, recupera `refill` de cada metal menos el
// atium. Por ahora solo hay frascos: el resto del equipo (capa, ropa, armas) llega más adelante.
// El gesto (F9, solo en Vin) está en skin.js: la mano llega a la boca a los DRINK_AT segundos. Rodar antes lo corta sin
// gastar el frasco (FL1).
//   const vials = createVials({ allomancy, vitals });   cada cuadro: vials.update(dt) · vials.on(e => ...) para gesto y VFX
import { METAL_IDS } from '../allomancy/metals.js';

export const VIAL_ITEMS = {
  glass_vials: { name: 'Frascos de vidrio', color: [0.45, 0.7, 1.0], metal: true,
    desc: 'Tapón y cierre de estaño: un alomántico puede tirar de tu cinturón.', charges: 3, refill: 40 },
  wooden_vials: { name: 'Frascos de madera', color: [0.5, 0.36, 0.2], metal: false,
    desc: 'Tallados y sellados con cera, sin nada de metal por fuera.', charges: 3, refill: 35 },
  large_vials: { name: 'Frascos grandes de cristal', color: [0.6, 0.85, 1.0], metal: true,
    desc: 'Más reserva por trago y uno más en el cinturón. Tapones de metal.', charges: 4, refill: 55 },
};
/** Con qué empieza el jugador (START_EQUIPPED) y cuánto tarda el frasco en llegar a la boca (1,2 s × 0,42). */
export const START_VIALS = 'glass_vials', DRINK_AT = 0.5;

export function createVials({ allomancy, vitals = null }) {
  const listeners = [];
  const v = {
    /** Frascos equipados ('' = ninguno) y cuántos quedan. */
    kind: START_VIALS, charges: VIAL_ITEMS[START_VIALS].charges, drinking: 0,
    get max() { return VIAL_ITEMS[v.kind]?.charges ?? 0; },
    get refill() { return VIAL_ITEMS[v.kind]?.refill ?? 0; },
    /** Empieza a beber (T): false si no se puede. */
    drink() {
      if (vitals?.dead || !v.kind || v.charges <= 0 || v.drinking > 0) return false;
      v.drinking = DRINK_AT;
      emit({ type: 'start' });
      return true;
    },
    /** FL1: corta el trago antes de que llegue a la boca (la voltereta, _cancel_action): no gasta el frasco. */
    cancel() {
      if (v.drinking <= 0) return false;
      v.drinking = 0;
      emit({ type: 'cancel' });
      return true;
    },
    /** Cambia de frascos (cheat o, más adelante, el inventario): las cargas no pasan del máximo del nuevo. */
    equip(kind) { v.kind = kind; v.charges = Math.min(v.charges, v.max); v.onChange?.(); },
    /** Llena el cinturón. */
    fill() { v.charges = v.max; v.onChange?.(); },
    /** Aviso cuando cambian las cargas (lo usa el inventario). */
    onChange: null,
    update(dt) {
      if (v.drinking <= 0) return;
      if (vitals?.dead) { v.drinking = 0; return; }
      if ((v.drinking -= dt) > 0) return;
      v.drinking = 0;
      v.charges--;
      for (const m of METAL_IDS) if (m !== 'atium') allomancy.refill(m, v.refill);
      emit({ type: 'drink', refill: v.refill });
      v.onChange?.();
    },
    /** Avisos para el gesto y los efectos: { type: 'start' } al empezar a beber · { type: 'drink', refill } al tomarlo ·
     *  { type: 'cancel' } si se cortó antes. */
    on(f) { listeners.push(f); },
  };
  const emit = (e) => { for (const f of listeners) f(e); };
  return v;
}
