// El menú de Escape (L57): Escape lo abre y lo cierra, con pestañas: Mundo (hora, clima, niebla, bruma), Gráficos
// (calidad), Controles (las teclas), Personaje (nivel, vida, la partida: guardar, cargar y borrar, L59), Salas (las de práctica) y
// Opciones (texto de la mira). Abajo, siempre: Volver al juego y Reiniciar el mundo. Los trucos (llenar metales, monedas,
// vida fija, subir de nivel) están en el panel de prueba (º, siempre: Lucho, 2026-12-09); el "Ir a" lo reemplaza el
// mapa (M, L58).
// Escape con el mouse tomado lo suelta el navegador: el menú se abre al soltarse (salvo que lo suelte Tab, que es de la
// lista de metales). "Volver al juego" vuelve a tomar el mouse.
//   createWorldPanel({ weather, quality, hud, sala, progress, vitals, save, canvas })
import { ROOMS } from '../world/rooms.js';
import { LEVELS } from '../levels/index.js';
import { CHALLENGES, MEDALS } from '../levels/challenges.js';
import { METALS, metalCss } from '../allomancy/metals.js';
import { drawCoin, MEDAL_RGB } from './challenge-hud.js';   // LG12
import { createRecords, challengeUrl } from '../levels/challenge-mode.js';
import { feelSettings } from '../character/hit-feel.js';
import { sfxSettings } from '../audio/sfx.js';
import { LOCK_BUTTONS, lockSettings, BLOCK_BUTTONS, blockSettings } from '../character/lock-on.js';

const CSS = `
.wp{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,8,7,.55);z-index:20;
  font:13px system-ui,sans-serif;color:#f0e6d8}
.wp.open{display:flex}
.wp-box{width:min(760px,calc(100vw - 32px));height:min(640px,calc(100vh - 32px));display:flex;flex-direction:column;
  background:rgba(24,19,16,.96);border:1px solid #6b5a4a;border-radius:8px;padding:16px 18px}
.wp h2{margin:0 0 10px;font-size:16px;font-weight:600}
.wp-tabs{display:flex;flex-wrap:wrap;gap:2px;border-bottom:1px solid #6b5a4a;margin-bottom:6px}
.wp-tabs button{margin:0;border-radius:4px 4px 0 0;border-bottom:none;background:transparent;opacity:.75}
.wp-tabs button[aria-selected=true]{background:#5a4330;border-color:#e0b070;opacity:1}
.wp-page{flex:1;overflow:auto}   /* (L57: mismo tamaño en todas las pestañas; scroll solo en pantallas chicas) */
.wp-page[hidden]{display:none}
.wp-row{display:grid;grid-template-columns:120px 1fr;gap:8px;align-items:center;margin:8px 0}
.wp-row>span{opacity:.75}
.wp button{margin:0 4px 4px 0;padding:5px 10px;font:inherit;color:inherit;cursor:pointer;border-radius:4px;
  border:1px solid #6b5a4a;background:#2e2520}
.wp button:hover{background:#3d3129}
.wp button:focus-visible{outline:2px solid #e0b070;outline-offset:1px}
.wp button.on{border-color:#e0b070;background:#5a4330}
.wp-main{display:flex;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid #4a3d33}
.wp-main button{padding:7px 14px}
.wp-keys{display:grid;grid-template-columns:150px 1fr;gap:4px 10px;margin:8px 0;line-height:1.4}
.wp-keys b{font-weight:600;color:#e8c890}
.wp-note{opacity:.7;margin:6px 0}
`;

/** [tecla, qué hace] de la pestaña Controles. */
const KEYS = [
  ['Mouse', 'mirar (clic en la pantalla para tomarlo)'],
  ['W A S D', 'correr; doble toque de una dirección rueda (justo antes de caer, salva el aterrizaje)'],
  ['Shift', 'esprintar; contra un obstáculo lo salta o lo trepa'],
  ['Bloq Mayús', 'caminar'],
  ['Espacio', 'saltar (un toque salta menos); sostenido cayendo, con acero, frena la caída'],
  ['Alt', 'agacharse; corriendo, deslizarse'],
  ['Clic izquierdo', 'pegar (combo)'],
  ['Lateral 1 del mouse', 'guardia; apretado justo al golpe, parry. Se elige en Opciones'],
  ['Rueda del mouse', 'fijar al enemigo; otra vez, el siguiente (solo, lo suelta). Se elige en Opciones'],
  ['Q / E', 'empujar con acero / tirar con hierro del metal de la mira; E en el aire balancea'],
  ['Clic derecho', 'tirar una moneda (mantenido, el acero la acelera; contra el piso te impulsa)'],
  ['H', 'soltar una moneda a los pies'],
  ['1-5, R, F, Z, X, C', 'las habilidades de las ranuras'],
  ['K', 'árbol de habilidades'],
  ['F1-F8', 'quemar un metal (doble toque y mantener: avivar)'],
  ['N', 'apagar todos los metales'],
  ['Tab', 'soltar el mouse para usar la lista de metales'],
  ['T', 'beber un frasco'],
  ['I', 'inventario'],
  ['M', 'mapa grande (clic en un lugar: ir ahí)'],
  ['Y / U', 'cambiar el clima / la niebla'],
  ['O', 'pantalla completa'],
  ['Esc', 'este menú'],
];

export function createWorldPanel({ weather, quality, hud, sala = null, progress = null, vitals = null, save = null, canvas }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'wp';
  root.innerHTML = '<div class="wp-box" role="dialog" aria-label="Menú"><h2>Menú <span style="opacity:.55;font-weight:400">(Esc cierra)</span></h2>'
    + '<div class="wp-tabs" role="tablist"></div></div>';
  const box = root.firstChild, tabs = box.querySelector('.wp-tabs');
  document.body.appendChild(root);

  const refreshers = [], pages = [];
  /** Una pestaña: su botón y su página (devuelve la página, para llenarla). */
  function page(name) {
    const b = document.createElement('button');
    b.textContent = name;
    b.setAttribute('role', 'tab');
    const p = document.createElement('div');
    p.className = 'wp-page';
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-label', name);
    b.addEventListener('click', () => show(pages.findIndex((x) => x.p === p)));
    tabs.appendChild(b);
    box.appendChild(p);
    pages.push({ b, p });
    return p;
  }
  let current = 0;
  function show(i) {
    current = (i + pages.length) % pages.length;
    pages.forEach(({ b, p }, k) => { b.setAttribute('aria-selected', k === current); b.tabIndex = k === current ? 0 : -1; p.hidden = k !== current; });
  }
  // flechas izquierda y derecha cambian de pestaña con el foco en las pestañas
  tabs.addEventListener('keydown', (e) => {
    if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
    show(current + (e.code === 'ArrowRight' ? 1 : -1));
    pages[current].b.focus();
  });
  /** Una fila de botones en `into`; `get()` dice cuál está elegido (null: ninguno, son acciones). */
  function row(into, label, options, get, set) {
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
    into.appendChild(r);
    return r;
  }
  const line = (into) => { const l = document.createElement('div'); l.className = 'wp-row'; l.innerHTML = '<span></span><div></div>'; into.appendChild(l); return l; };
  const apply = (k, v) => { weather.state[k] = v; weather.apply(); };

  const world = page('Mundo');
  row(world, 'Hora', [['Día', true], ['Noche', false]], () => weather.state.day, (v) => apply('day', v));
  row(world, 'Clima', [['Despejado', 'despejado'], ['Lluvia', 'lluvia'], ['Ceniza', 'ceniza']], () => weather.state.weather, (v) => apply('weather', v));
  row(world, 'Niebla', [['Ninguna', 'ninguna'], ['Poca', 'poca'], ['Mucha', 'mucha']], () => weather.state.fog, (v) => apply('fog', v));
  row(world, 'Bruma', [['Sí', true], ['No', false]], () => weather.state.mist, (v) => apply('mist', v));

  const graphics = page('Gráficos');
  row(graphics, 'Calidad', [['Auto', 'auto'], ['Alta', 'high'], ['Media', 'medium'], ['Baja', 'low']], () => quality.wanted, (v) => quality.choose(v));
  row(graphics, 'Pantalla completa', [['Entrar o salir', 0]], null, () => {
    if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.();
  });

  const controls = page('Controles');
  const keys = document.createElement('div');
  keys.className = 'wp-keys';
  for (const [k, what] of KEYS) {
    const a = document.createElement('b'), b = document.createElement('span');
    a.textContent = k; b.textContent = what;
    keys.append(a, b);
  }
  controls.appendChild(keys);

  const character = page('Personaje');
  if (progress) {
    const status = line(character);
    status.firstChild.textContent = 'Nivel';
    refreshers.push(() => { status.lastChild.textContent = `${progress.level} · exp ${progress.xp}/${progress.xpForNext(progress.level)} · puntos libres ${progress.pointsFree()} de ${progress.pointsTotal()}`; });
  }
  if (vitals) {
    const status = line(character);
    status.firstChild.textContent = 'Vida';
    refreshers.push(() => { status.lastChild.textContent = `${Math.round(vitals.health)} · resistencia ${Math.round(vitals.stamina)} de ${vitals.max}${vitals.exhausted ? ' (sin aliento)' : ''}`; });
  }
  if (save) {   // L59: la partida
    const msg = line(character);
    msg.firstChild.textContent = 'Partida';
    msg.lastChild.textContent = save.has() ? 'guardada (se guarda sola cada 30 s y al salir)' : 'sin guardar';
    row(character, '', [['Guardar', 'save'], ['Cargar', 'load'], ['Borrar partida', 'clear']], null, (act) => {
      if (act === 'save') msg.lastChild.textContent = save.save() ? 'guardada' : 'no se pudo guardar';
      else if (act === 'load') msg.lastChild.textContent = save.load() ? 'cargada' : 'no hay partida guardada';
      else if (confirm('¿Borrar la partida? Se pierden el lugar, el inventario, el nivel y las habilidades: empezás de cero.')) { save.clear(); location.reload(); }
    });
  } else if (progress) {
    row(character, 'Progresión', [['Reiniciar', 0]], null, () => {
      if (confirm('¿Reiniciar la progresión? Se pierden el nivel y las habilidades aprendidas.')) progress.reset();
    });
  }

  /** Recarga en esa sala ('' = Luthadel), sin arrastrar las banderas del lugar donde estabas. */
  const go = (id, power = null) => {
    const q = new URLSearchParams(location.search);
    for (const k of ['sala', 'poder', 'en', 'alto', 'lanzado', 'test', 'desafio']) q.delete(k);
    if (id) q.set('sala', id);
    if (id && power) q.set('poder', power);
    location.href = location.pathname + (q.size ? `?${q}` : '');
  };
  const rooms = page('Salas');
  // F35: each metal (and each build, F36) at its lowest and at its highest
  const power = new URLSearchParams(location.search).get('poder') === 'max' ? 'max' : 'min';
  for (const [kind, title, ...names] of [['metal', 'Metales', 'nivel mínimo', 'nivel máximo'], ['build', 'Builds', 'nivel 40', 'nivel 100']]) for (const [i, p] of ['min', 'max'].entries()) {
    const list = LEVELS.filter((l) => l.kind === kind);
    if (list.length) row(rooms, `${title}, ${names[i]}`, list.map((l) => [l.name, `${l.id} ${p}`]), () => `${sala} ${power}`, (v) => go(...v.split(' ')));
  }
  row(rooms, 'Salas de práctica', [['Luthadel', ''], ...ROOMS.map(([id, name]) => [name, id])], () => sala ?? '', go);

  // L92: the challenges (F39): one per metal, each one opens when the one before is won
  // LG12 (Gabi, 2026-12-18), ticket 4: cada desafío es una tarjeta con su moneda (la medalla que ganaste, o de hierro oscuro si
  // todavía no), el metal en su color, qué hay que hacer y tu mejor tiempo con los de cada medalla; los cerrados, en gris.
  const challenges = page('Desafíos'), records = createRecords();
  const chStyle = document.createElement('style');
  chStyle.textContent = `
.wp-ch{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:8px;margin-top:8px}
.wp-ch button{all:unset;cursor:pointer;display:grid;grid-template-columns:44px 1fr;gap:4px 10px;align-items:center;padding:8px 10px;
  border-radius:6px;background:linear-gradient(160deg,rgba(40,32,26,.9),rgba(20,16,14,.9));border:1px solid rgba(184,159,115,.35);
  transition:border-color .15s,background .15s}
.wp-ch button:hover:not([disabled]){border-color:#e0b070;background:linear-gradient(160deg,rgba(60,46,34,.95),rgba(26,20,16,.95))}
.wp-ch button[disabled]{cursor:default;filter:grayscale(1);opacity:.42}
.wp-ch canvas{grid-row:span 3;width:44px;height:44px}
.wp-ch .m{font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:600}
.wp-ch .t{font-size:13px;line-height:1.25}
.wp-ch .b{font-size:11px;opacity:.8}
.wp-ch .b i{font-style:normal;display:inline-block;width:7px;height:7px;border-radius:50%;margin:0 3px 0 6px;vertical-align:0}`;
  challenges.append(chStyle);
  const intro = document.createElement('div'); intro.className = 'wp-note';
  intro.textContent = 'Ocho pruebas cortas, una por metal, al nivel mínimo. Ganar una abre la siguiente; las medallas son para volver. 8 reinicia.';
  const grid = document.createElement('div'); grid.className = 'wp-ch';
  challenges.append(intro, grid);
  const dot = (m) => `rgb(${MEDAL_RGB[m][0].map((v) => Math.round(v * 255)).join(',')})`;
  function drawChallenges() {
    grid.replaceChildren();
    for (const [i, c] of CHALLENGES.entries()) {
      const best = records.get(c), open = records.unlocked(c), b = document.createElement('button');
      b.disabled = !open;
      b.innerHTML = '<canvas></canvas><span class="m"></span><span class="t"></span><span class="b"></span>';
      const [coin, metal, text, times] = b.children;
      metal.textContent = `${i + 1} · ${METALS[c.metal]?.label ?? c.metal}`;
      metal.style.color = open ? metalCss(c.metal, 0.25) : '';
      text.textContent = c.text;
      times.innerHTML = !open ? 'cerrado: ganá el anterior'
        : (best ? `mejor ${best.best} s` : 'sin hacer') + MEDALS.map((m, k) => `<i style="background:${dot(m)}"></i>${c.times[k]} s`).join('');
      drawCoin(coin, 44, best?.medal ?? null, c.metal);
      setTimeout(() => drawCoin(coin, 44, best?.medal ?? null, c.metal), 300);   // (el símbolo carga tarde)
      b.addEventListener('click', () => { location.href = challengeUrl(c, location.pathname) + (location.search.includes('silencio') ? '&silencio' : ''); });
      grid.append(b);
    }
  }
  drawChallenges();
  tabs.lastChild.addEventListener('click', drawChallenges);   // (al abrir la pestaña, con los récords de ahora)

  const options = page('Opciones');
  row(options, 'Temblor de cámara', [['Normal', 1], ['Bajo', 0.5], ['No', 0]], () => feelSettings.shake, (v) => { feelSettings.shake = v; });   // F30
  row(options, 'Volumen de efectos', [['Normal', 1], ['Bajo', 0.4], ['No', 0]], () => sfxSettings.volume, (v) => { sfxSettings.volume = v; });   // F12
  // (F31, F32: a button does one thing: choosing one already in use takes it from the other row)
  row(options, 'Guardia y parry', BLOCK_BUTTONS, () => blockSettings.button, (v) => { blockSettings.button = v; if (lockSettings.lock === v) lockSettings.lock = 'Mouse1'; if (lockSettings.release === v) lockSettings.release = null; });   // F32
  row(options, 'Fijar y cambiar de enemigo', LOCK_BUTTONS, () => lockSettings.lock, (v) => { lockSettings.lock = v; if (lockSettings.release === v) lockSettings.release = null; if (blockSettings.button === v) blockSettings.button = 'Mouse3'; });   // F31
  row(options, 'La cámara sigue al fijado', [['Sí', true], ['No', false]], () => lockSettings.follow, (v) => { lockSettings.follow = v; });   // L88
  row(options, 'Soltar el enemigo fijado', [['Ninguno', null], ...LOCK_BUTTONS], () => lockSettings.release, (v) => { lockSettings.release = v === lockSettings.lock || v === blockSettings.button ? null : v; });
  if (hud) row(options, 'Texto de la mira', [['Sí', true], ['No', false]], () => hud.text, (v) => { hud.text = v; });
  if (hud) row(options, 'Mira inteligente', [['Sí', true], ['No', false]], () => hud.smart, (v) => { hud.smart = v; });   // (Gabi: dónde pega la moneda; apagada de entrada)

  const main = document.createElement('div');
  main.className = 'wp-main';
  const back = document.createElement('button');
  back.textContent = 'Volver al juego';
  back.addEventListener('click', () => { close(); canvas.click(); });   // (toma el mouse y vuelve a pantalla completa)
  const reset = document.createElement('button');
  reset.textContent = 'Reiniciar el mundo';
  reset.addEventListener('click', () => go(sala, new URLSearchParams(location.search).get('poder')));
  main.append(back, reset);
  box.appendChild(main);
  show(0);

  const hint = document.createElement('div');
  hint.textContent = 'Esc: menú';
  hint.style.cssText = 'position:fixed;right:12px;bottom:12px;font:12px system-ui,sans-serif;color:#f0e6d8;'
    + 'background:rgba(0,0,0,.45);padding:3px 8px;border-radius:4px;pointer-events:none';
  document.body.appendChild(hint);

  function refresh() { for (const f of refreshers) f(); }
  function open() { refresh(); root.classList.add('open'); hint.style.display = 'none'; back.focus(); }
  function close() { root.classList.remove('open'); hint.style.display = ''; }

  let tabAt = -1e9;
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab' || e.code === 'KeyP' || e.code === 'KeyK' || e.code === 'KeyO' || e.code === 'KeyM' || e.code === 'KeyJ' || e.code === 'Backquote') tabAt = performance.now();   // (P, K, M y º sueltan el mouse para su propio panel; O, la pantalla completa)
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
  return { open, close, show, root, get tab() { return pages[current].b.textContent; } };
}
