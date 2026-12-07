// El panel del mundo: Escape lo abre y lo cierra. Cambia el mundo en vivo, sin recargar: hora, clima, niebla, bruma y
// calidad; llena los metales y las monedas; lleva al jugador a una zona de prueba (world/test-zones.js) y reinicia todo.
// Escape con el mouse tomado lo suelta el navegador: el panel se abre al soltarse (salvo que lo suelte Tab, que es de
// la lista de metales). "Volver al juego" vuelve a tomar el mouse.
//   createWorldPanel({ weather, metals, coins, player, terrain, quality, canvas })
import { ZONES } from '../world/test-zones.js';
import { ROOMS } from '../world/rooms.js';

const CSS = `
.wp{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,8,7,.55);z-index:20;
  font:13px system-ui,sans-serif;color:#f0e6d8}
.wp.open{display:flex}
.wp-box{width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;background:rgba(24,19,16,.96);
  border:1px solid #6b5a4a;border-radius:8px;padding:16px 18px}
.wp h2{margin:0 0 10px;font-size:16px;font-weight:600}
.wp-row{display:grid;grid-template-columns:96px 1fr;gap:8px;align-items:center;margin:8px 0}
.wp-row>span{opacity:.75}
.wp button{margin:0 4px 4px 0;padding:5px 10px;font:inherit;color:inherit;cursor:pointer;border-radius:4px;
  border:1px solid #6b5a4a;background:#2e2520}
.wp button:hover{background:#3d3129}
.wp button:focus-visible{outline:2px solid #e0b070;outline-offset:1px}
.wp button.on{border-color:#e0b070;background:#5a4330}
.wp-main{display:flex;gap:8px;margin-top:14px}
.wp-main button{padding:7px 14px}
.wp details{margin-top:12px;opacity:.85}
.wp summary{cursor:pointer}
.wp ul{margin:6px 0 0;padding-left:18px;line-height:1.6}
`;

export function createWorldPanel({ weather, metals, coins, player, terrain, quality, hud, sala = null, progress = null, vitals = null, canvas }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'wp';
  root.innerHTML = '<div class="wp-box" role="dialog" aria-label="Panel del mundo"><h2>Mundo <span style="opacity:.55;font-weight:400">(Esc cierra)</span></h2></div>';
  const box = root.firstChild;
  document.body.appendChild(root);

  const refreshers = [];
  /** Una fila de botones; `get()` dice cuál está elegido (null: ninguno, son acciones). */
  function row(label, options, get, set) {
    const r = document.createElement('div');
    r.className = 'wp-row';
    r.innerHTML = `<span>${label}</span><div></div>`;
    for (const [text, value] of options) {
      const b = document.createElement('button');
      b.textContent = text;
      b.addEventListener('click', () => { set(value); refresh(); });
      r.lastChild.appendChild(b);
      if (get) refreshers.push(() => b.classList.toggle('on', get() === value));
    }
    box.appendChild(r);
  }
  const apply = (k, v) => { weather.state[k] = v; weather.apply(); };

  row('Hora', [['Día', true], ['Noche', false]], () => weather.state.day, (v) => apply('day', v));
  row('Clima', [['Despejado', 'despejado'], ['Lluvia', 'lluvia'], ['Ceniza', 'ceniza']], () => weather.state.weather, (v) => apply('weather', v));
  row('Niebla', [['Ninguna', 'ninguna'], ['Poca', 'poca'], ['Mucha', 'mucha']], () => weather.state.fog, (v) => apply('fog', v));
  row('Bruma', [['Sí', true], ['No', false]], () => weather.state.mist, (v) => apply('mist', v));
  row('Calidad', [['Auto', 'auto'], ['Alta', 'high'], ['Media', 'medium'], ['Baja', 'low']], () => quality.wanted, (v) => quality.choose(v));
  row('Metales', [['Llenar reservas', 'fill'], ['Vaciar reservas', 'empty'], ['Apagar todos', 'off']], null, (v) => {
    if (v === 'off') return metals.stopAll();
    for (const m in metals.reserve) metals.reserve[m] = v === 'fill' ? metals.maxReserve(m) : 0;
    if (v === 'empty') metals.stopAll();
  });
  row('Monedas', [['Volver a 1000', 1000]], null, (v) => { coins.held = v; });
  if (vitals) {   // L15: para probar sin morirse ni cansarse
    row('Vida y resistencia', [['Normales', false], ['Fijas al 100 %', true]], () => vitals.fixed, (v) => { vitals.fixed = v; });
    const line = document.createElement('div');
    line.className = 'wp-row';
    box.appendChild(line);
    refreshers.push(() => { line.textContent = `Vida ${Math.round(vitals.health)} · Resistencia ${Math.round(vitals.stamina)} de ${vitals.max}${vitals.exhausted ? ' (sin aliento)' : ''}`; });
  }
  if (progress) {   // L11: botones de desarrollo de la progresión (la experiencia de verdad llega con el combate)
    row('Progresión', [['+100 exp', 'xp'], ['Subir de nivel', 'up'], ['Todo al máximo', 'fill'], ['Reiniciar', 'reset']], null, (v) => {
      if (v === 'xp') progress.addXp(100);
      else if (v === 'up') progress.levelUp();
      else if (v === 'fill') progress.fillAll();
      else progress.reset();
    });
    const status = document.createElement('div');
    status.className = 'wp-row';
    status.innerHTML = '<span></span><div></div>';
    box.appendChild(status);
    refreshers.push(() => { status.lastChild.textContent = `Nivel ${progress.level} · exp ${progress.xp}/${progress.xpForNext(progress.level)} · puntos libres ${progress.pointsFree()} de ${progress.pointsTotal()}`; });
  }
  if (hud) row('Texto de la mira', [['Sí', true], ['No', false]], () => hud.text, (v) => { hud.text = v; });
  /** Recarga en esa sala ('' = Luthadel), sin arrastrar las banderas del lugar donde estabas. */
  const go = (id) => {
    const q = new URLSearchParams(location.search);
    for (const k of ['sala', 'en', 'alto', 'lanzado', 'test']) q.delete(k);
    if (id) q.set('sala', id);
    location.href = location.pathname + (q.size ? `?${q}` : '');
  };
  row('Salas de práctica', [['Luthadel', ''], ...ROOMS.map(([id, name]) => [name, id])], () => sala ?? '', go);
  if (!sala) row('Ir a', ZONES.map(([name], i) => [name, i]), null, (i) => {
    const [, x, z, lx, lz] = ZONES[i];
    player.ctl.position.set(x, terrain.heightAt(x, z) + 0.05, z);
    player.ctl.velocity.set(0, 0, 0);
    player.look.set(-0.25, Math.atan2(x - lx, z - lz), 0);   // (de espaldas a la cámara, mirando hacia lx, lz)
    close();
  });

  const main = document.createElement('div');
  main.className = 'wp-main';
  const back = document.createElement('button');
  back.textContent = 'Volver al juego';
  back.addEventListener('click', () => { close(); canvas.click(); });   // (toma el mouse y vuelve a pantalla completa)
  const reset = document.createElement('button');
  reset.textContent = 'Reiniciar el mundo';
  reset.addEventListener('click', () => go(sala));
  main.append(back, reset);
  box.appendChild(main);

  const help = document.createElement('details');
  help.innerHTML = `<summary>Controles</summary><ul>
    <li>Clic en la pantalla: mirar con el mouse. WASD: correr; Shift esprinta (y trepa lo que tenga adelante); Bloq Mayús camina; Espacio salta (un toque salta menos); Alt agacha (corriendo, se desliza); doble toque de una dirección rueda (también en el aire; justo antes de tocar el piso salva el aterrizaje); E apretada en el aire, con hierro, balancea; Espacio sostenido cayendo, con acero, frena la caída</li>
    <li>Saltá contra un borde para colgarte (W trepa, S suelta); en el río se nada</li>
    <li>F1–F8: quemar metales; doble toque y mantener aviva; N apaga todo; Tab suelta el mouse para clicar la lista</li>
    <li>Monedas: clic derecho tira una (rebota en las paredes y cae); H suelta una a los pies; pasá cerca para recogerla</li>
    <li>Acero (F1) y hierro (F2): mirá un metal y mantené Q para empujar o E para tirar; doble Espacio con acero: salto de acero</li>
    <li>F3 peltre, F8 estaño (ves a la gente tras las paredes), F7 bronce, F6 cobre</li>
    <li>Salas de práctica: arriba en este panel</li>
    <li>P: pruebas guiadas; I: inventario; T: beber un frasco</li>
    <li>Al hacer clic para jugar pasa a pantalla completa, así el navegador no usa las teclas del juego; Esc sale</li>
    <li>T, Y y U: hora, clima y niebla sin abrir el panel</li></ul>`;
  box.appendChild(help);

  const hint = document.createElement('div');
  hint.textContent = 'Esc: mundo';
  hint.style.cssText = 'position:fixed;right:12px;bottom:12px;font:12px system-ui,sans-serif;color:#f0e6d8;'
    + 'background:rgba(0,0,0,.45);padding:3px 8px;border-radius:4px;pointer-events:none';
  document.body.appendChild(hint);

  function refresh() { for (const f of refreshers) f(); }
  function open() { refresh(); root.classList.add('open'); hint.style.display = 'none'; back.focus(); }
  function close() { root.classList.remove('open'); hint.style.display = ''; }

  let tabAt = -1e9;
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab' || e.code === 'KeyP' || e.code === 'KeyK' || e.code === 'KeyO') tabAt = performance.now();   // (P y K sueltan el mouse para su propio panel; O, la pantalla completa)
    if (e.code !== 'Escape' || e.repeat) return;
    if (root.classList.contains('open')) close(); else open();
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) return close();
    if (performance.now() - tabAt > 400) open();   // (soltado por Escape, no por Tab)
  });
  // entrar o salir de pantalla completa también suelta el mouse, y no es para abrir el menú (F26)
  document.addEventListener('fullscreenchange', () => { tabAt = performance.now(); });
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  return { open, close, root };
}
