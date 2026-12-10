// El único reloj del juego. Todo lo que se mueve recibe su dt de acá.
//   real  segundos de pared desde el cuadro anterior (para la interfaz y lo que no se frena)
//   dt    segundos de juego: real por `scale`, 0 en pausa (cámara lenta del atium, pausa del menú) o congelado
//   wall  segundos de pared acumulados (sin contar la pausa)
// Un cuadro largo (pestaña escondida, tirón) se recorta a MAX_DT para que nada atraviese paredes.
// F32: clock.freeze(s) congela el juego entero s segundos de pared (el golpe que entra); varios a la vez no se suman.
const MAX_DT = 1 / 15;

export function createClock() {
  let last = performance.now(), freezeLeft = 0;
  const clock = { real: 0, dt: 0, time: 0, wall: 0, scale: 1, paused: false, frozen: false, frame: 0 };

  /** Avanza `real` segundos (en ?capture lo da quien llama, si no lo mide). */
  clock.tick = (real = null) => {
    const now = performance.now();
    clock.real = Math.min(real ?? (now - last) / 1000, MAX_DT);
    last = now;
    clock.frozen = !clock.paused && freezeLeft > 0;
    if (!clock.paused) { freezeLeft -= clock.real; clock.wall += clock.real; }
    clock.dt = clock.paused || clock.frozen ? 0 : clock.real * clock.scale;
    clock.time += clock.dt;
    clock.frame++;
  };
  /** F32: the whole game holds `s` real seconds (the longest of overlapping freezes, never their sum). */
  clock.freeze = (s) => { freezeLeft = Math.max(freezeLeft, s); };
  return clock;
}
