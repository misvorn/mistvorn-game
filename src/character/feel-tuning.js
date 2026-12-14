// Pulido de game feel (2026-12-12, rama fabri/pulido-game-feel). Todo lo nuevo se apaga desde la URL:
//   ?feel=0             apaga todo lo de este archivo (queda el juego como estaba)
//   ?feel=-salto,-fov   apaga solo esas partes (salto, vault, fov, inclinar, viento, agarre, aterrizaje)
//   ?salto=viejo        lo mismo que ?feel=-salto (para comparar el salto de antes y el de ahora)
// Los números son una primera propuesta para afinar jugando (hipótesis, no medidos con una persona).
const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const spec = params.get('feel');
const all = spec === '0' || spec === 'off';
const off = new Set((spec ?? '').split(',').filter((s) => s.startsWith('-')).map((s) => s.slice(1)));
if (params.get('salto') === 'viejo') off.add('salto');

export const FEEL = {
  /** ¿Está prendida esta parte? */
  on: (part) => !all && !off.has(part),
  /** Para los chequeos en node: prender o apagar una parte a mano. */
  set(part, value) { if (value) off.delete(part); else off.add(part); },
  // salto: misma altura que antes (JUMP_HEIGHT), menos tiempo en el aire (1,1 s → ~0,85 s corriendo).
  // Sube con UP m/s², flota un poco en la punta si mantenés Espacio (APEX × UP mientras |vy| < APEX_BAND) y cae FALL × UP.
  // El control en el aire de L44 sube en la misma proporción en que baja el tiempo: corregís lo mismo en total.
  JUMP: { UP: 18, APEX: 0.7, APEX_BAND: 1, FALL: 1.3, AIR_ACCEL: 6 },
  // vault y trepada: un salto pulsado en los últimos VAULT_BUFFER s sale al terminar (antes se perdía)
  VAULT_BUFFER: 0.2,
  // volando con acero o hierro: el FOV se abre con la velocidad (Titanfall, Spider-Man), de FROM a TO m/s, hasta DEG grados
  FLIGHT_FOV: { FROM: 9, TO: 24, DEG: 8 },
  // la cámara se inclina un poco en las curvas rápidas (rad por rad/s de giro × m/s), con tope MAX
  ROLL: { K: 0.0035, MAX: 0.06, FROM: 7 },
  // a mucha velocidad, un temblor fino de viento (m), de FROM a TO m/s
  WIND: { FROM: 14, TO: 28, AMP: 0.025 },
  // al agarrar con acero o hierro, la cámara da un tirón hacia donde te lleva [m, s]
  GRIP_KICK: [0.05, 0.16],
  // aterrizaje fuerte (más de FROM m/s de caída): golpe de cámara [m, s] proporcional, hasta TO m/s
  LAND: { FROM: 8, TO: 16, KICK: [0.09, 0.22] },
};
