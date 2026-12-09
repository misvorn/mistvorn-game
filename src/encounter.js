// El encuentro de referencia de H2 (L52, `?encuentro`): oleadas de enemigos en la arena (src/world/arena.js).
//  - Empieza solo cuando entrás al anillo de la arena (cuenta de 3 s); cada oleada empieza al vencer a todos los de la anterior.
//  - Se gana al vencer la última; se pierde al morir. La tecla Y lo reinicia igual (en cualquier momento): saca a todos, te
//    deja con todo lleno en la entrada y vuelve a esperar.
//  - Los enemigos salen en un anillo alrededor de la arena y vienen a buscarte (soldados hostiles, el koloss directo); `level`
//    es la dificultad (la de ?dificultad si no se da).
//   const enc = createEncounter({ spawn(kind, [x, z], level), clear(), player: { position(), reset() }, vitals, hud: true });
//   cada cuadro: enc.update(dt);  enc.restart()  ·  enc.state  ·  enc.wave  ·  enc.alive()
import { ARENA } from './world/arena.js';

/** Las oleadas: nombre y [tipo, cantidad]. */
export const WAVES = [
  { name: 'Guardias', foes: [['soldado', 3]] },
  { name: 'Refuerzos', foes: [['soldado', 2], ['lanzamonedas', 1]] },
  { name: 'La bestia', foes: [['koloss', 1], ['soldado', 2]] },
  { name: 'Todos juntos', foes: [['koloss', 1], ['lanzamonedas', 1], ['soldado', 3]] },
];
export const ENCOUNTER = { COUNTDOWN: 3, BETWEEN: 4, SPAWN_RADIUS: 24, CALL_EVERY: 2 };

export function createEncounter({ spawn, clear, player, vitals, level = 'medio', hud = true }) {
  const E = ENCOUNTER;
  let state = 'waiting', wave = 0, timer = 0, foes = [], clock = 0, callAt = 0, startedAt = 0, took = 0;
  let el = null;
  if (hud && typeof document !== 'undefined') {
    el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:44px;left:50%;transform:translateX(-50%);z-index:20;padding:6px 16px;border-radius:8px;'
      + 'background:rgba(24,19,16,.82);border:1px solid #6b5a4a;color:#f0e6d8;font:600 14px system-ui,sans-serif;text-align:center;pointer-events:none';
    document.body.appendChild(el);
    addEventListener('keydown', (e) => { if (e.code === 'KeyY' && !e.repeat && !e.ctrlKey) { e.preventDefault(); api.restart(); } });
  }
  const flat = (a, b) => Math.hypot(a.x - b[0], a.z - b[1]);
  const alive = () => foes.filter((f) => !f.down);

  function spawnWave() {
    const w = WAVES[wave], list = w.foes.flatMap(([kind, n]) => Array.from({ length: n }, () => kind));
    list.forEach((kind, i) => {
      const a = (i / list.length) * Math.PI * 2 + wave * 0.9;
      const at = [ARENA.at[0] + Math.sin(a) * E.SPAWN_RADIUS, ARENA.at[1] + Math.cos(a) * E.SPAWN_RADIUS];
      const f = spawn(kind, at, level);
      f.alert?.();
      foes.push(f);
    });
  }
  const text = () => {
    if (state === 'waiting') return 'Encuentro: entrá a la arena para empezar · Y reinicia';
    if (state === 'countdown') return `Empieza en ${Math.ceil(timer)}…`;
    if (state === 'between') return `Oleada ${wave + 1} de ${WAVES.length} en ${Math.ceil(timer)}…`;
    if (state === 'running') return `Oleada ${wave + 1}/${WAVES.length}: ${WAVES[wave].name} · quedan ${alive().length}`;
    if (state === 'won') return `¡Ganaste! (${Math.round(took)} s) · Y para repetir`;
    return 'Perdiste · Y para reintentar';
  };

  const api = {
    get state() { return state; },
    get wave() { return wave; },
    get foes() { return foes; },
    alive,
    /** Saca a todos, te deja lleno en la entrada y espera de nuevo. */
    restart() {
      clear(); foes = []; state = 'waiting'; wave = 0; timer = 0;
      player.reset();
    },
    update(dt) {
      clock += dt;
      if (state === 'waiting') {
        if (!vitals.dead && flat(player.position(), ARENA.at) < ARENA.radius) { state = 'countdown'; timer = E.COUNTDOWN; }
      } else if (state === 'countdown' || state === 'between') {
        timer -= dt;
        if (timer <= 0) { if (state === 'countdown') startedAt = clock; state = 'running'; spawnWave(); callAt = 0; }
      } else if (state === 'running') {
        if (clock >= callAt) { callAt = clock + E.CALL_EVERY; for (const f of alive()) f.alert?.(); }   // (el aviso los trae aunque estén lejos)
        if (alive().length === 0) {
          if (wave + 1 >= WAVES.length) { state = 'won'; took = clock - startedAt; } else { wave++; state = 'between'; timer = E.BETWEEN; foes = []; }
        }
      }
      if (vitals.dead && state !== 'lost' && state !== 'won' && state !== 'waiting') state = 'lost';
      if (state === 'lost' && !vitals.dead) api.restart();   // (volvió a la entrada: empieza de cero)
      if (el) { const t = text(); if (el.textContent !== t) el.textContent = t; }
    },
  };
  return api;
}
