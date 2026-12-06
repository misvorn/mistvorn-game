// El contador de la esquina: cuadros por segundo, cuánto tarda un cuadro y cuánto de eso es nuestro código, llamadas
// de dibujo, triángulos y el nivel de calidad. Ctrl+F3 lo muestra y lo esconde (queda guardado); `?fps` lo muestra siempre.
// Abajo, lo que devuelva `info` (L8: el estado del jugador y las fuerzas de acero y hierro). Solo lee: no cambia el juego.
// (Era F3, pero F1 a F9 son los metales desde la W16, como en Godot, donde Ctrl+F… era de depuración.)
// Se escribe dos veces por segundo, no en cada cuadro (escribir en la página cuesta).
import { flags } from './flags.js';

const KEY = 'mistborn.stats', EVERY = 0.5;

export function createStats(renderer, quality, info = () => '') {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;top:6px;right:8px;z-index:10;font:12px/1.35 ui-monospace,Consolas,monospace;'
    + 'color:#f0e6d8;background:rgba(0,0,0,.55);padding:4px 7px;border-radius:4px;white-space:pre;pointer-events:none';
  document.body.appendChild(el);

  let shown = flags.has('fps') || (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
  const show = () => { el.style.display = shown ? '' : 'none'; };
  show();
  addEventListener('keydown', (e) => {
    if (e.code !== 'F3' || !e.ctrlKey) return;
    e.preventDefault();
    shown = !shown; show();
    try { localStorage.setItem(KEY, shown ? '1' : '0'); } catch { /* no se guarda */ }
  });

  let frames = 0, wall = 0, cpu = 0, t = 0, worst = 0;
  /** Cada cuadro, después de dibujar: `real` es lo que duró el cuadro (s) y `cpuMs` lo que tardó nuestro código. */
  return (real, cpuMs) => {
    frames++; wall += real; cpu += cpuMs; t += real; worst = Math.max(worst, real);
    if (t < EVERY) return;
    if (shown) {
      const { calls, triangles } = renderer.info.render, extra = info();
      el.textContent = `${Math.round(frames / wall)} fps  ${(1000 * wall / frames).toFixed(1)} ms  peor ${(1000 * worst).toFixed(1)} ms  cpu ${(cpu / frames).toFixed(1)} ms\n`
        + `${calls} llamadas  ${(triangles / 1000).toFixed(1)}k tri\n`
        + `calidad ${quality.set.name}${quality.searching ? ' (buscando)' : ''}${extra ? `\n${extra}` : ''}`;
    }
    frames = 0; wall = 0; cpu = 0; t = 0; worst = 0;
  };
}
