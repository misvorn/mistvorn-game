// G7: la viñeta roja de daño, como en Godot (hud.gd, _vignette_mat): destella con cada golpe (más fuerte cuanto más
// daño, de 0,35 a 1 con 40 de daño, y se apaga a 1,5 por segundo) y, con menos del 30 % de vida, late (dos veces por
// segundo, más fuerte cuanto menos vida). Es una capa CSS sobre el juego, como la viñeta de post.js.
//   const hurt = createDamageVignette({ vitals });   cada cuadro: hurt.update(segundos reales)
import { VITALS } from '../character/vitals.js';

const LOW = 0.3;

export function createDamageVignette({ vitals }) {
  const el = document.createElement('div');
  // smoothstep(0.2, 0.75, distancia al centro) de Godot, en rojo oscuro
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;'
    + 'background:radial-gradient(ellipse at center,rgba(140,0,0,0) 40%,rgba(140,0,0,.4) 72%,rgba(140,0,0,1) 110%)';
  document.body.appendChild(el);
  let flash = 0, time = 0, shown = -1;
  vitals.on((e) => { if (e.type === 'hurt' && e.amount > 0) flash = Math.min(Math.max(e.amount / 40, 0.35), 1); });
  return {
    get amount() { return shown; },
    update(dt) {
      time += dt;
      flash = Math.max(flash - dt * 1.5, 0);
      const low = vitals.dead ? 0 : Math.max(LOW - vitals.health / VITALS.MAX_HEALTH, 0) / LOW;
      const pulse = low * (0.45 + 0.25 * Math.sin(time * 4 * Math.PI));
      const a = Math.round(Math.max(flash, pulse) * 100) / 100;
      if (a !== shown) el.style.opacity = shown = a;
    },
  };
}
