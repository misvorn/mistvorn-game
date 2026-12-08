// Las teclas de los metales, de player.gd (_metal_key_down/_metal_key_up): F1 a F8, una por metal (L25).
//   Tocar: enciende o apaga.  Doble toque y mantener: aviva mientras la mantengas; al soltar vuelve a quemar.
//   N: apaga todos (stop_burning).  Ctrl+F1…F8 no son metales (en Godot eran de depuración; acá Ctrl+F3 es el contador).
// El navegador usa varias F (F1 ayuda, F3 buscar, F5 recargar, F7 cursor): se les saca el comportamiento de siempre
// mientras el juego tiene el foco. F11 y F12 no se tocan.
//   const keys = createMetalKeys(allomancy);  keys.attach();  (o keys.down('F1', ms) / keys.up('F1') en las pruebas)
import { metalsForKey, OFF, BURN, FLARE } from './metals.js';

export const DOUBLE_TAP_MS = 300;

export function createMetalKeys(allomancy, { now = () => performance.now() } = {}) {
  let lastKey = null, lastMs = -1e9;
  const flareHeld = new Map();   // tecla -> metales que aviva mientras está apretada

  const keys = {
    /** Se apretó `code` a los `ms`: true si era una tecla de metal. */
    down(code, ms = now()) {
      const group = metalsForKey(code);
      if (!group.length) return false;
      if (code === lastKey && ms - lastMs < DOUBLE_TAP_MS) {
        lastKey = null;
        for (const m of group) allomancy.setState(m, FLARE);
        flareHeld.set(code, group);
        return true;
      }
      lastKey = code; lastMs = ms;
      // (L40: lo que encendió una habilidad no cuenta: la tecla lo enciende para vos y queda encendido)
      const anyOn = group.some((m) => allomancy.isBurning(m) && !allomancy.lit?.has(m));
      for (const m of group) { allomancy.setState(m, anyOn ? OFF : BURN); allomancy.lit?.delete(m); }
      return true;
    },
    /** Se soltó `code`: si estaba avivando por doble toque, vuelve a quemar. */
    up(code) {
      const group = flareHeld.get(code);
      if (!group) return metalsForKey(code).length > 0;
      for (const m of group) if (allomancy.isFlaring(m)) allomancy.setState(m, BURN);
      flareHeld.delete(code);
      return true;
    },
    /** Soltar todo lo que se mantenía (la ventana perdió el foco). */
    release() { for (const code of [...flareHeld.keys()]) keys.up(code); },

    /** Escucha el teclado de la página. Devuelve cómo dejar de escuchar. */
    attach(target = globalThis) {
      const onDown = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === 'KeyN' && !e.repeat) { allomancy.stopAll(); return; }
        if (!metalsForKey(e.code).length) return;
        e.preventDefault();
        if (!e.repeat) keys.down(e.code, e.timeStamp || now());
      };
      const onUp = (e) => { if (keys.up(e.code)) e.preventDefault(); };
      const onBlur = () => keys.release();
      target.addEventListener('keydown', onDown);
      target.addEventListener('keyup', onUp);
      target.addEventListener('blur', onBlur);
      return () => {
        target.removeEventListener('keydown', onDown);
        target.removeEventListener('keyup', onUp);
        target.removeEventListener('blur', onBlur);
      };
    },
  };
  return keys;
}
