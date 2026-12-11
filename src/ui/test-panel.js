// Panel de prueba del personaje (L47): la tecla º (Backquote) lo abre y lo cierra. Desde el 2026-12-09 (Lucho) está
// siempre, no solo con ?test, ?capture o ?debug; se mueve arrastrando el título (el lugar queda guardado).
// L51 (Lucho, 2026-12-09): ordenado en pestañas (Personaje, Metales, Progreso, Enemigos); la pestaña y los "fijo" se recuerdan.
//  - Personaje: vida, resistencia y monedas (ver, cambiar y fijar: cada cuadro vuelven al valor puesto) y los trucos.
//  - Metales: la reserva de cada metal y atajos.  - Progreso: nivel y experiencia.
//  - Enemigos (L53): crear los de cada tipo (de a 1, 3 o 5) y de dificultad fácil, media o difícil, siempre cerca de donde
//    estás, ver los que hay y sacarlos a todos.
//  - Gestos (LF5-LF8): hacer el gesto de cualquier habilidad, tenga lógica o no, y ponerle una pose al enemigo más cerca.
// Abierto, suelta el mouse y las teclas no usan habilidades.
//   const panel = createTestPanel({ vitals, coins, metals, progress, slots, enemies });   cada cuadro: panel.update()
import { METALS, METAL_IDS } from '../allomancy/metals.js';
import { casteoContra, resistChance } from '../allomancy/resistance.js';
import { find, maxLevel } from '../progression/skill-tree.js';
import { NPC_EVENTS } from '../character/npc.js';

const CSS = `
.tp{position:fixed;top:56px;left:12px;z-index:25;display:none;width:340px;max-height:calc(100vh - 80px);overflow:auto;
  background:rgba(24,19,16,.95);border:1px solid #6b5a4a;border-radius:8px;font:12px system-ui,sans-serif;color:#f0e6d8;
  box-shadow:0 6px 24px rgba(0,0,0,.45)}
.tp.open{display:block}
.tp-head{display:flex;align-items:center;justify-content:space-between;padding:8px 10px 6px;cursor:move;user-select:none;touch-action:none;
  border-bottom:1px solid #4a3d33;position:sticky;top:0;background:rgba(24,19,16,.98);z-index:1}
.tp-head b{font-size:13px;font-weight:600}
.tp-head span{opacity:.55;font-size:11px}
.tp-tabs{display:flex;gap:2px;padding:6px 8px 0;position:sticky;top:34px;background:rgba(24,19,16,.98);z-index:1}
.tp-tabs button{flex:1;margin:0;padding:5px 4px;border-radius:5px 5px 0 0;border:1px solid #4a3d33;border-bottom:0;background:#241d18;color:#c9bba8;cursor:pointer;font:inherit}
.tp-tabs button.on{background:#3d3129;color:#fff;border-color:#6b5a4a}
.tp-page{display:none;padding:8px 10px 10px;border-top:1px solid #6b5a4a}
.tp-page.on{display:block}
.tp-sec{margin:10px 0 4px;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;opacity:.55}
.tp-sec:first-child{margin-top:0}
.tp-row{display:grid;grid-template-columns:84px 44px 62px 1fr;gap:6px;align-items:center;margin:3px 0}
.tp-row>span:first-child{opacity:.85}
.tp-row b{font-weight:600;text-align:right}
.tp-info{display:flex;justify-content:space-between;margin:3px 0;opacity:.9}
.tp input[type=number]{width:58px;padding:2px 4px;font:inherit;color:inherit;background:#2e2520;border:1px solid #6b5a4a;border-radius:3px}
.tp label{display:flex;gap:5px;align-items:center;cursor:pointer;opacity:.9}
.tp-btns{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
.tp button{padding:4px 8px;font:inherit;color:inherit;cursor:pointer;border-radius:4px;border:1px solid #6b5a4a;background:#2e2520}
.tp button:hover{background:#3d3129}
.tp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:4px 0}
.tp-grid button{margin:0;padding:6px 4px}
.tp-seg{display:flex;gap:0;margin:4px 0}
.tp-seg button{flex:1;border-radius:0;margin:0 -1px 0 0}
.tp-seg button:first-child{border-radius:4px 0 0 4px}.tp-seg button:last-child{border-radius:0 4px 4px 0;margin:0}
.tp-seg button.on{background:#5a4636;border-color:#9a8068}
.tp-grid button small{display:block;font-size:9.5px;opacity:.6;margin-top:1px;line-height:1.15}
.tp-list{max-height:130px;overflow:auto;margin:2px 0 4px;font-size:11px}
.tp-list div{display:flex;justify-content:space-between;padding:1px 2px;opacity:.9}
.tp-list .tp-down{opacity:.45}
.tp-danger{border-color:#8a4a3a !important}
.tp-checks{display:grid;gap:5px;margin-top:8px}
`;

export function createTestPanel({ vitals, coins, metals, progress, slots, enemies = null, party = null, gestures = null }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'tp';
  root.innerHTML = '<div class="tp-head" title="Arrastrá para moverlo"><b>Prueba del personaje</b><span>º cierra</span></div><div class="tp-tabs"></div>';
  document.body.appendChild(root);
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(`mistvorn.${k}`)) ?? d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem(`mistvorn.${k}`, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

  // se mueve arrastrando el título; el lugar se guarda en el navegador
  const head = root.querySelector('.tp-head');
  const place = (x, y) => {
    x = Math.min(Math.max(x, 0), innerWidth - 60); y = Math.min(Math.max(y, 0), innerHeight - 30);
    root.style.left = `${x}px`; root.style.top = `${y}px`;
  };
  const saved = get('panelPrueba', null);
  if (saved) place(saved[0], saved[1]);
  head.addEventListener('pointerdown', (e) => {
    const r = root.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    head.setPointerCapture(e.pointerId);
    const move = (m) => place(m.clientX - dx, m.clientY - dy);
    const up = () => {
      head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up);
      put('panelPrueba', [parseFloat(root.style.left), parseFloat(root.style.top)]);
    };
    head.addEventListener('pointermove', move); head.addEventListener('pointerup', up);
  });

  // pestañas
  const tabs = root.querySelector('.tp-tabs'), pages = {};
  const tabNames = [['pj', 'Personaje'], ['metales', 'Metales'], ['progreso', 'Progreso'], ...(enemies ? [['enemigos', 'Enemigos']] : []), ...(gestures ? [['gestos', 'Gestos']] : [])];
  const show = (id) => {
    for (const [k, p] of Object.entries(pages)) { p.classList.toggle('on', k === id); p.tab.classList.toggle('on', k === id); }
    put('panelPruebaTab', id);
  };
  for (const [id, name] of tabNames) {
    const page = document.createElement('div'); page.className = 'tp-page';
    const tab = document.createElement('button'); tab.textContent = name; tab.addEventListener('click', () => show(id));
    page.tab = tab; pages[id] = page; tabs.appendChild(tab); root.appendChild(page);
  }
  const section = (page, text) => { const h = document.createElement('div'); h.className = 'tp-sec'; h.textContent = text; page.appendChild(h); };
  const buttons = (page, list, cls = 'tp-btns') => {
    const line = document.createElement('div'); line.className = cls;
    for (const [text, f, extra] of list) {
      const b = document.createElement('button');
      b.textContent = text; if (extra) b.className = extra;
      b.addEventListener('click', () => { f(b); refresh(); });
      line.appendChild(b);
    }
    page.appendChild(line);
    return line;
  };

  /** Cada valor: cómo leerlo y escribirlo, y si está fijo (con qué valor). */
  const values = [
    { name: 'Vida', get: () => vitals.health, set: (v) => { vitals.health = Math.min(Math.max(v, 0), vitals.maxHealth); } },
    { name: 'Resistencia', get: () => vitals.stamina, set: (v) => { vitals.stamina = Math.min(Math.max(v, 0), vitals.max); vitals.exhausted = false; } },
    { name: 'Monedas', get: () => coins.held, set: (v) => { coins.held = Math.max(Math.round(v), 0); } },
    ...METAL_IDS.map((m) => ({ name: METALS[m].label, metal: true, get: () => metals.reserve[m], set: (v) => { metals.reserve[m] = Math.min(Math.max(v, 0), metals.maxReserve(m)); } })),
  ];
  const rows = [];
  const addRows = (page, list) => {
    for (const val of list) {
      const row = document.createElement('div');
      row.className = 'tp-row';
      row.innerHTML = `<span>${val.name}</span><b></b><input type="number" step="1"><label><input type="checkbox"> fijo</label>`;
      const [shown, input, lock] = [row.querySelector('b'), row.querySelector('input[type=number]'), row.querySelector('input[type=checkbox]')];
      input.addEventListener('change', () => { val.set(+input.value); if (lock.checked) val.locked = +input.value; });
      lock.addEventListener('change', () => { val.locked = lock.checked ? (input.value === '' ? val.get() : +input.value) : null; });
      rows.push({ val, shown, input, lock });
      page.appendChild(row);
    }
  };

  // --- Personaje ---
  const pj = pages.pj;
  section(pj, 'Estado');
  addRows(pj, values.filter((v) => !v.metal));
  buttons(pj, [
    ['Vida y resistencia al máximo', () => { vitals.health = vitals.maxHealth; vitals.stamina = vitals.max; vitals.exhausted = false; }],
    ['1000 monedas', () => { coins.held = 1000; }],
  ]);
  section(pj, 'Fijar');
  buttons(pj, [
    ['Fijar todo', () => { for (const v of values) v.locked = v.get(); }],
    ['Soltar todo', () => { for (const v of values) v.locked = null; }],
  ]);
  const checks = document.createElement('div'); checks.className = 'tp-checks'; pj.appendChild(checks);
  const check = (text, on) => {
    const l = document.createElement('label'); l.innerHTML = `<input type="checkbox"> ${text}`;
    l.querySelector('input').addEventListener('change', (e) => on(e.target.checked)); checks.appendChild(l); return l.querySelector('input');
  };
  const fixed = check('Vida y resistencia fijas (no te cansás ni te morís)', (c) => { vitals.fixed = c; });
  check('Sin recargas (las habilidades se usan seguido)', (c) => { slots.noCooldown = c; });

  // --- Metales ---
  const mt = pages.metales;
  section(mt, 'Reserva de cada metal');
  addRows(mt, values.filter((v) => v.metal));
  buttons(mt, [
    ['Metales llenos', () => { for (const m of METAL_IDS) metals.reserve[m] = metals.maxReserve(m); }],
    ['Metales vacíos', () => { for (const m of METAL_IDS) metals.reserve[m] = 0; metals.stopAll(); }],
    ['Apagar metales', () => metals.stopAll()],
  ]);

  // --- Progreso ---
  const pg = pages.progreso;
  section(pg, 'Nivel');
  const levelInfo = document.createElement('div'); levelInfo.className = 'tp-info'; pg.appendChild(levelInfo);
  buttons(pg, [['+100 exp', () => progress.addXp(100)], ['+1 nivel', () => progress.levelUp(1)], ['+10 niveles', () => progress.levelUp(10)],
    ['Todo al máximo', () => progress.fillAll()]]);
  // L73: el nivel de las habilidades que ya tenés (cambia costo, recarga, daño y duración) y lo que sale de cada ranura
  section(pg, 'Nivel de tus habilidades (L73)');
  buttons(pg, [1, 2, 3, 4, 5].map((n) => [`Todas al ${n}`, () => { for (const id of Object.keys(progress.skills)) if (progress.skills[id] > 0) progress.skills[id] = Math.min(n, maxLevel(id)); }]));
  buttons(pg, [['Bono de equipo +2 a todas', () => { for (const id of Object.keys(progress.skills)) if (progress.skills[id] > 0) progress.bonus[id] = 2; }],
    ['Sin bono', () => { progress.bonus = {}; }]]);
  const skillInfo = document.createElement('div'); skillInfo.className = 'tp-info'; skillInfo.style.cssText = 'flex-direction:column;align-items:flex-start;gap:3px'; pg.appendChild(skillInfo);

  // --- Enemigos ---
  let incomingInfo = null, partyInfo = null, paintAmount = null, foes = null, list = null, near = null, amount = get('panelPruebaCantidad', 1), level = get('panelPruebaNivel', 'medio');
  if (enemies) {
    const en = pages.enemigos;
    section(en, 'Dificultad (qué tan bueno es jugando)');
    const lvSeg = buttons(en, enemies.levels.map(([id, name]) => [name, () => { level = id; put('panelPruebaNivel', id); }]), 'tp-seg');
    const lvBtns = [...lvSeg.children];
    section(en, 'Cantidad por clic');
    const seg = buttons(en, [1, 3, 5].map((n) => [`× ${n}`, () => { amount = n; put('panelPruebaCantidad', n); }]), 'tp-seg');
    const segBtns = [...seg.children];
    section(en, 'Crear cerca tuyo');
    const grid = buttons(en, enemies.kinds.map(([kind, name]) => [name, () => { for (let i = 0; i < amount; i++) enemies.spawn(kind, level); }]), 'tp-grid');
    [...grid.children].forEach((b, i) => { b.title = enemies.kinds[i][2]; b.innerHTML = `${enemies.kinds[i][1]}<small>${enemies.kinds[i][2]}</small>`; });
    section(en, 'Reconocido y resistencia (L70, el enemigo más cercano)');
    buttons(en, [['Reconocer (30 s)', () => enemies.nearest()?.recognize(30, 'jugador')],
      ['Sondear (−30 % resistencia, 60 s)', () => { const n = enemies.nearest(); n?.recognize(30, 'jugador'); n?.cutResistance(0.3, 60); }]]);
    near = document.createElement('div'); near.className = 'tp-info'; near.style.cssText = 'flex-direction:column;align-items:flex-start;gap:3px'; en.appendChild(near);
    section(en, 'Grupo (L74)');
    buttons(en, [['Hacer aliado al más cercano (60 s)', () => { const n = enemies.nearest(); n?.tame(60, { position: party.members()[0].position }); }],
      ['Soltar aliados', () => { for (const m of party?.members() ?? []) if (m.kind === 'ally') m.ref.untame(); }]]);
    partyInfo = document.createElement('div'); partyInfo.className = 'tp-info'; partyInfo.style.cssText = 'flex-direction:column;align-items:flex-start;gap:3px'; en.appendChild(partyInfo);
    section(en, 'Aviso de ataque entrante (L75)');
    buttons(en, [['Simular un disparo de acero desde 30 m (el más cercano)', () => {
      const n = enemies.nearest(), me = party?.members()[0].position;
      if (!n || !me) return;
      const d = n.position.clone().sub(me).normalize();
      NPC_EVENTS.emit('attack:incoming', { npc: n, dir: { x: d.x, y: d.y, z: d.z }, metal: 'steel', dist: 30, tipo: 'moneda' });
    }]]);
    incomingInfo = document.createElement('div'); incomingInfo.className = 'tp-info'; incomingInfo.textContent = 'Todavía no avisó ningún ataque.'; en.appendChild(incomingInfo);
    NPC_EVENTS.on('attack:incoming', (e) => { incomingInfo.textContent = `Último aviso: ${e.tipo}${e.metal ? ` de ${e.metal}` : ' sin metal'} a ${Math.round(e.dist)} m, dirección (${e.dir.x.toFixed(2)}, ${e.dir.z.toFixed(2)})`; });
    section(en, 'En el mundo');
    foes = document.createElement('div'); foes.className = 'tp-info'; en.appendChild(foes);
    list = document.createElement('div'); list.className = 'tp-list'; en.appendChild(list);
    buttons(en, [['Sacar todos los enemigos', () => enemies.clear(), 'tp-danger']]);
    paintAmount = () => {
      segBtns.forEach((b, i) => b.classList.toggle('on', [1, 3, 5][i] === amount));
      lvBtns.forEach((b, i) => b.classList.toggle('on', enemies.levels[i][0] === level));
    }; 
    [...segBtns, ...lvBtns].forEach((b) => b.addEventListener('click', paintAmount));
  }

  // --- Gestos ---
  if (gestures) {
    const ge = pages.gestos;
    let front = true;
    const opts = document.createElement('div'); opts.className = 'tp-checks'; ge.appendChild(opts);
    opts.innerHTML = '<label><input type="checkbox" checked> Que mire a la cámara (si no, hacia donde mirás)</label>';
    opts.querySelector('input').addEventListener('change', (e) => { front = e.target.checked; });
    for (const [name, list] of gestures.metals) {
      section(ge, name);
      buttons(ge, list.map(([id, label]) => [label, () => gestures.play(id, front)]));
    }
    section(ge, 'Poses del enemigo más cercano (6 s)');
    buttons(ge, gestures.poses.map(([id, label]) => [label, () => gestures.pose(id)]));
  }

  function refresh() {
    for (const { val, shown, input, lock } of rows) {
      shown.textContent = Math.round(val.get());
      if (document.activeElement !== input) input.value = val.locked ?? Math.round(val.get());
      lock.checked = val.locked != null;
    }
    if (foes) {
      foes.innerHTML = `<span>Enemigos vivos o caídos</span><b>${enemies.count}</b>`;
      list.innerHTML = enemies.list().map((e) => `<div class="${e.down ? 'tp-down' : ''}"><span>${e.name}</span><span>${e.down ? 'caído' : e.text ?? `${e.health}/${e.max}`}</span></div>`).join('');
    }
    if (near) {
      const n = enemies.nearest();
      near.innerHTML = !n ? '<span>No hay enemigos vivos: creá uno arriba</span>' : `<span><b>${n.item?.label ?? n.kind}</b> (rango ${n.rank})</span>
        <span>Reconocido: <b>${n.recognized ? `sí, ${Math.ceil(n.recognizedLeft)} s` : 'no'}</b></span>
        <span>Resistencia alomántica: <b>${n.allomanticResist().toFixed(1)}</b> de ${n.stats.stat('resist_allomantic')}${n.resistCutLeft > 0 ? ` (recortada, ${Math.ceil(n.resistCutLeft)} s)` : ''}</span>
        <span>Casteo de 3 s contra él: <b>${casteoContra(n, 3).toFixed(2)} s</b> · chance de resistir (nivel ${progress.level}): <b>${Math.round(resistChance(n, { level: progress.level }) * 100)} %</b></span>
        <span>Metal que lleva: <b>${n.gear.filter((i) => i.metal).map((i) => i.name).join(', ') || 'ninguno'}</b></span>`;
    }
    fixed.checked = vitals.fixed;
    levelInfo.innerHTML = `<span>Nivel <b>${progress.level}</b></span><span>puntos libres: ${progress.pointsFree()}</span>`;
    const eq = progress.slots.filter(Boolean).map((id) => `<span>${find(id).name} (nivel ${progress.effectiveLevel(id)}): costo <b>${+slots.costOf(id).toFixed(1)}</b> · recarga <b>${+slots.cooldownOf(id).toFixed(1)} s</b></span>`);
    skillInfo.innerHTML = eq.join('') || '<span>Sin habilidades en las ranuras.</span>';
    if (partyInfo && party) {
      const ms = party.members();
      partyInfo.innerHTML = `<span>Miembros del grupo: <b>${ms.length}</b> (${ms.map((m) => ({ player: 'vos', mate: 'compañero', ally: 'aliado' })[m.kind]).join(', ')})</span>`;
    }
    paintAmount?.();
  }
  function toggle(open = !root.classList.contains('open')) {
    root.classList.toggle('open', open);
    slots.blocked = open;
    if (open) { slots.releaseAll(); document.exitPointerLock?.(); refresh(); }
  }
  addEventListener('keydown', (e) => {
    if (e.code !== 'Backquote' || e.repeat || e.ctrlKey) return;
    e.preventDefault();
    toggle();
  });
  show(pages[get('panelPruebaTab', 'pj')] ? get('panelPruebaTab', 'pj') : 'pj');

  let frame = 0;
  return {
    toggle, root,
    values,
    get open() { return root.classList.contains('open'); },
    /** Cada cuadro: vuelve a poner lo fijo; abierto, refresca lo que muestra (cada 10 cuadros). */
    update() {
      for (const v of values) if (v.locked != null) v.set(v.locked);
      if (root.classList.contains('open') && ++frame % 10 === 0) refresh();
    },
  };
}
