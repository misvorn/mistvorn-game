// La ventana del árbol de habilidades (tecla K, L17), migrada de Godot tal como estaba (skill_tree_window.gd, vista de
// lista): una columna por metal con sus habilidades (cada una con "−  n/5  +"), el detalle de la elegida (qué hace, cómo
// mejora, en qué ranura está y con qué tecla) y abajo las ranuras. Arriba, el nivel, la experiencia y los puntos libres.
// Los puntos se reasignan cuando quieras. El atium se ve con candado (pausados). Las habilidades que
// todavía no hacen nada en la web dicen "sin lógica todavía". Mientras está abierta el juego sigue, pero el ratón y las
// teclas son de la ventana. K o Esc la cierran.
// Ranuras: clic = ver su habilidad, clic derecho = vaciarla, doble clic = cambiar la tecla (la próxima que pulses; Esc
// cancela; la moneda acepta también un botón del ratón, menos el izquierdo). Ctrl + la tecla de una ranura, con el ratón
// sobre una habilidad, la pone ahí, como en Godot; y además, porque el navegador se queda con Ctrl + 1 a 5, el detalle
// tiene los botones "Poner en".
// Vista de árbol (botón "Árbol", la que abre por defecto, como en Godot): skill-tree-view.js (L18).
//   const win = createSkillWindow({ progress, slots, canvas });   win.toggle()
import { LAYOUTS, find, skillsOf, maxLevel, skillCost, parents, isPaused, isSoon, isAssignable, FIXED_KEY, ACTIVE, SHOWN_METALS } from '../progression/skill-tree.js';
import { keyName, xpForNext, SLOT_COUNT, MAX_LEVEL } from '../progression/progression.js';
import { describe } from '../progression/skill-text.js';
import { METALS } from '../allomancy/metals.js';
import { pen, skillIcon, metalGlyph, css, lightened, darkened } from './glyphs.js';
import { createTreeView } from './skill-tree-view.js';

/** Lo que hace cada metal, bajo su nombre (METAL_TAGLINE). */
const TAGLINE = {
  steel: 'Empuja objetos metálicos', iron: 'Atrae objetos metálicos', pewter: 'Refuerza el cuerpo', tin: 'Agudiza los sentidos',
  zinc: 'Enciende emociones', brass: 'Apaga emociones', copper: 'Oculta y protege', bronze: 'Lee al enemigo', atium: 'Ve el futuro',
};
const LABEL = { atium: 'Atium' };
const COIN = 'steel_combat_coin', BASIC = [10, 11];
/** Pasivas que ya hacen algo en la web (las activas lo dicen las ranuras: slots.has). */
const PASSIVE_LOGIC = ['tin_senses', 'tin_read', 'bronze_warning', 'bronze_reserves'];
const colorOf = (m) => METALS[m]?.color ?? [0.8, 0.8, 0.88];
const labelOf = (m) => METALS[m]?.label ?? LABEL[m] ?? m;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Tamaño de diseño: la ventana entera se escala (zoom) para entrar sin barras de desplazamiento en cualquier pantalla. */
const DESIGN = [2200, 1060];
/** Metales por página en la vista de lista (L26). */
const PER_PAGE = 4;

const CSS = `
.sk{position:fixed;inset:0;z-index:30;display:none;background:rgba(4,5,8,.72);font:14px system-ui,sans-serif;color:#dfe3ea}
.sk.open{display:flex}.sk *{box-sizing:border-box}
.sk-win{margin:auto;width:${DESIGN[0]}px;height:${DESIGN[1]}px;flex:none;display:flex;flex-direction:column;gap:10px;padding:16px 18px;
  background:rgba(9,10,14,.98);border:1px solid rgba(199,168,255,.35);border-radius:8px}
.sk-head{display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.sk-title{font-size:28px;color:#c7edff;margin-right:6px}
.sk button{font:inherit;color:#dfe3ea;background:#1b1e27;border:1px solid #3a3f4d;border-radius:4px;padding:4px 10px;cursor:pointer}
.sk button:hover:not(:disabled){border-color:#c7a8ff}.sk button:disabled{opacity:.35;cursor:default}
.sk button.on{background:#2c2540;border-color:#c7a8ff}
.sk-sp{flex:1}.sk-dim{color:#9a9eab}.sk-lvl{font-size:20px}
.sk-xp{display:flex;align-items:center;gap:8px}.sk-xpbar{width:220px;height:9px;background:#14161d;border:1px solid #3a3f4d;border-radius:5px;overflow:hidden}
.sk-xpbar i{display:block;height:100%;background:linear-gradient(#f1cf6a,#b8923b)}
.sk-pts{font-size:20px}.sk-pts.free{color:#c7a8ff}
.sk-body{flex:1;display:flex;gap:12px;min-height:0}
.sk-list{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0}
.sk-cols{flex:1;display:flex;gap:10px;min-height:0}
.sk-pager{display:flex;align-items:center;justify-content:center;gap:10px}.sk-pager button{min-width:38px}
.sk-dot{width:9px;height:9px;border-radius:50%;background:#3a3f4d;cursor:pointer}.sk-dot.on{background:#c7a8ff}
.sk-col{flex:0 0 calc(25% - 7.5px);min-width:0;display:flex;flex-direction:column;gap:2px;background:#0e1016;border:1px solid var(--c);border-radius:6px;padding:8px}
.sk-colhead{display:flex;gap:8px;align-items:center;min-height:52px}.sk-colname{font-size:17px;color:#c7edff;letter-spacing:.5px}
.sk-mlvl{margin:6px 0 6px;font-size:13px}
.sk-row{display:grid;grid-template-columns:38px 1fr;column-gap:6px;row-gap:2px;align-items:start;padding:4px;border:1px solid transparent;border-radius:6px;cursor:pointer}
.sk-row:hover{background:rgba(255,255,255,.03)}.sk-row.sel{border-color:rgba(199,168,255,.8);background:var(--sel)}
.sk-row.off{opacity:.6}.sk-txt{min-width:0}.sk-state{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sk-low{grid-column:1/3;display:flex;align-items:center;gap:4px;font-size:11.5px;min-height:22px}
.sk-top{display:flex;gap:6px;align-items:center;font-size:11px}.sk-name{font-size:15px;color:#fff}.sk-row.off .sk-name{color:#b3b7c2}
.sk-desc{font-size:11.5px;color:#9a9eab;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;grid-column:1/3}
.sk-chip{font-size:10.5px;padding:0 5px;border:1px solid var(--c);color:var(--c);border-radius:3px;white-space:nowrap}
.sk-btns{display:flex;align-items:center;gap:3px;margin-left:auto}.sk-btns button{width:24px;height:22px;padding:0}.sk-n{width:30px;text-align:center;font-size:12px}
.sk-need{color:#ffa65a}.sk-good{color:#80e68c}.sk-nolog{color:#d9b25a}
.sk-detail{width:330px;flex:none;display:flex;flex-direction:column;gap:10px;background:#0e1016;border:1px solid #2a2e3a;border-radius:6px;padding:14px;min-height:0}
.sk-dname{font-size:23px;color:#c7edff}.sk-dtext{flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.35}
.sk-put{display:flex;flex-wrap:wrap;gap:4px}.sk-put button{min-width:34px;padding:3px 6px}
.sk-foot{display:flex;flex-direction:column;gap:6px}
.sk-slots{display:flex;gap:8px;align-items:flex-end}
.sk-cap{position:relative;width:52px;height:52px;border:1.5px solid #b89f73;border-radius:4px;background:#0b0c11;cursor:pointer}
.sk-cap.hi{border-color:#c7a8ff;box-shadow:0 0 0 1px #c7a8ff}.sk-cap.rb{border-color:#80e68c;animation:skb .6s infinite alternate}
@keyframes skb{to{box-shadow:0 0 8px #80e68c}}
.sk-cap span{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);font-size:11px;background:#07080b;border:1px solid #6d604a;padding:0 5px;border-radius:2px;white-space:nowrap}
.sk-toast{min-height:20px;font-size:14px}
.sk-tree{flex:1;min-width:0;display:none;border:1px solid #2a2e3a;border-radius:6px;overflow:hidden}
.sk.tree .sk-tree{display:block}.sk.tree .sk-list,.sk.tree .sk-detail{display:none}
.sk-tip{position:fixed;z-index:31;display:none;flex-direction:column;gap:7px;width:380px;padding:12px 16px 14px;pointer-events:none;
  background:rgba(11,13,18,.98);border:2px solid #c7a8ff;border-radius:8px;box-shadow:0 0 10px rgba(0,0,0,.55);font-size:15px;line-height:1.35}
.sk-tip hr{border:0;border-top:1px solid #2a2e3a;margin:0}.sk-tipname{font-size:20px;color:#c7a8ff}
`;

export function createSkillWindow({ progress, slots, canvas }) {
  if (!document.getElementById('sk-css')) {
    const st = document.createElement('style'); st.id = 'sk-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.className = 'sk';
  root.innerHTML = `<div class="sk-win" role="dialog" aria-label="Árbol de habilidades">
    <div class="sk-head"><span class="sk-title">Árbol de habilidades</span>
      <button data-view="list">Lista</button><button data-view="tree">Árbol</button>
      <span class="sk-sp"></span><span class="sk-lvl"></span>
      <span class="sk-xp"><span class="sk-dim">EXP</span><span class="sk-xpt"></span><span class="sk-xpbar"><i></i></span></span>
      <span class="sk-pts"></span><button data-act="respec" title="Vuelve al inicio recomendado: Empuje básico, Tirón básico y Moneda de combate.">Devolver todos los puntos</button></div>
    <div class="sk-body"><div class="sk-list"><div class="sk-cols"></div><div class="sk-pager"></div></div><div class="sk-detail"></div></div>
    <div class="sk-foot"><div style="display:flex;gap:14px;align-items:center">
      <span class="sk-dim" style="flex:1;font-size:12.5px">RANURAS · Ctrl + tecla con el ratón sobre una habilidad: la pone ahí · clic: ver · clic derecho: vaciar · doble clic: cambiar la tecla</span>
      <button data-act="defaults">Ranuras por defecto</button>
      <span class="sk-chip" style="--c:#5c8cc7">Activa</span><span class="sk-chip" style="--c:#d973cc">Pasiva</span><span class="sk-dim">K · Esc  cerrar</span></div>
      <div class="sk-toast"></div><div class="sk-slots"></div></div></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const tree = 'allomancy';
  let selected = 'steel_light_push', hovered = '', rebinding = -1, toastT = 0, treeMode = true, page = 0;
  const view = createTreeView({
    progress, colorOf, labelOf,
    onPoint: (id, raise) => change(id, raise),
    onSelect: (id) => { selected = id; },
    onHover: (id) => { hovered = id; },
  });
  $('.sk-body').appendChild(view.el);
  root.appendChild(view.tip);

  /** Un ícono hexagonal de habilidad o de metal, dibujado (SkillHex). */
  function hex(size, metal, skill, locked, selectedHex = false) {
    const c = document.createElement('canvas'), dpr = devicePixelRatio || 1;
    c.width = c.height = size * dpr; c.style.width = c.style.height = `${size}px`; c.style.flex = 'none';
    const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
    const g = pen(ctx), col = colorOf(metal), r = size / 2 - 2, m = [size / 2, size / 2];
    const pts = Array.from({ length: 7 }, (_, k) => { const a = Math.PI / 6 + k * Math.PI / 3; return [m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r]; });
    g.fill(pts, darkened(col, locked ? 0.88 : 0.75));
    g.poly(pts, selectedHex ? [0.78, 0.66, 1] : lightened(col, locked ? 0 : 0.2), selectedHex ? 2.4 : 1.6);
    if (skill) skillIcon(g, m, r * 0.85, skill, metal, locked ? [0.45, 0.46, 0.5] : col);
    else metalGlyph(g, metal, m, r * 0.7, locked ? [0.45, 0.46, 0.5] : lightened(col, 0.3), 2);
    if (locked) { g.arc([m[0], m[1] + r * 0.28], r * 0.2, Math.PI, Math.PI * 2, [0.95, 0.75, 0.5], 2); g.rect(m[0] - r * 0.28, m[1] + r * 0.3, r * 0.56, r * 0.4, [0.95, 0.75, 0.5]); }
    return c;
  }
  const hasLogic = (id) => slots.has(id) || PASSIVE_LOGIC.includes(id);

  /** Por qué no se puede poner un punto ('' = se puede). */
  function raiseReason(id) {
    if (isSoon(id)) return 'Próximamente: todavía no tiene lógica';
    if (isPaused(id)) return 'Pausada: el atium no se juega por ahora';
    if (progress.skillLevel(id) >= maxLevel(id)) return 'Nivel máximo';
    const missing = parents(id).filter((p) => progress.skillLevel(p) < 1).map((p) => find(p).name);
    if (missing.length) return `Necesita: ${missing.join(', ')}`;
    if (progress.pointsFree() < skillCost(id)) return 'Sin puntos libres: se gana uno por nivel';
    return progress.canRaise(id) ? '' : 'No se puede subir';
  }
  function lowerReason(id) {
    if (progress.skillLevel(id) <= 0) return 'No tiene puntos';
    const b = progress.lowerBlocker(id);
    if (b) return `${find(b).name} depende de este: bajalo primero`;
    return progress.canLower(id) ? '' : 'No se puede bajar';
  }
  function change(id, raise) {
    const why = raise ? raiseReason(id) : lowerReason(id);
    if (why) return say(`${find(id).name}: ${why}`, 'sk-need');
    selected = id;
    if (raise) progress.raise(id); else progress.lower(id);
  }

  function say(text, cls) {
    const t = $('.sk-toast'); t.textContent = text; t.className = `sk-toast ${cls}`;
    clearTimeout(toastT); toastT = setTimeout(() => { if (t.textContent === text) t.textContent = ''; }, 3000);
  }

  function column(metal) {
    const col = colorOf(metal), lvl = progress.metalLevel(metal), paused = metal === 'atium';
    const el = document.createElement('div');
    el.className = 'sk-col'; el.style.setProperty('--c', css(col, 0.4));
    const head = document.createElement('div'); head.className = 'sk-colhead';
    head.appendChild(hex(42, metal, null, lvl <= 0));
    const tag = TAGLINE[metal] ?? '';
    head.insertAdjacentHTML('beforeend', `<div><div class="sk-colname">${esc(labelOf(metal).toUpperCase())}</div><div class="sk-dim" style="font-size:12px">${esc(tag)}</div></div>`);
    el.appendChild(head);
    el.insertAdjacentHTML('beforeend', paused ? '<div class="sk-mlvl sk-need">Pausado</div>'
      : `<div class="sk-mlvl" style="color:${lvl > 0 ? css(lightened(col, 0.3)) : '#9a9eab'}" title="Suma de los puntos en sus poderes. Con más nivel, el metal gasta menos y dura más.">${lvl > 0 ? `Nivel del metal: ${lvl}` : 'Sin aprender'}</div>`);
    for (const [id] of LAYOUTS[tree][metal]) el.appendChild(row(id, col));
    return el;
  }

  function row(id, col) {
    const s = find(id), lvl = progress.skillLevel(id), learned = lvl >= 1, sel = id === selected;
    const r = document.createElement('div');
    r.className = `sk-row${sel ? ' sel' : ''}${learned ? '' : ' off'}`; r.dataset.id = id;
    r.style.setProperty('--sel', css(col, 0.14));
    const unlock = describe(id, progress.skills).unlock.replace(/\.$/, '');
    const state = isSoon(id) ? '<span class="sk-need">Próximamente</span>' : isPaused(id) ? '<span class="sk-need">Pausada</span>'
      : unlock ? `<span class="sk-need">${esc(unlock)}</span>`
        : learned ? '<span class="sk-good">Aprendida</span>' : '<span class="sk-dim">Sin puntos</span>';
    const kind = s.kind === ACTIVE ? '<span class="sk-chip" style="--c:#5c8cc7">Activa</span>' : '<span class="sk-chip" style="--c:#d973cc">Pasiva</span>';
    const nolog = !isPaused(id) && !hasLogic(id) ? '<span class="sk-nolog" title="Todavía no hace nada en la web">sin lógica</span>' : '';
    const up = raiseReason(id), down = lowerReason(id);
    r.appendChild(hex(38, s.metal, id, !learned, sel));
    r.insertAdjacentHTML('beforeend', `<div class="sk-txt"><div class="sk-top"><span class="sk-state">${state}</span>${kind}</div>
      <div class="sk-name">${esc(s.name)}</div></div><div class="sk-desc">${esc(describe(id, progress.skills).body.split('\n')[0])}</div>
      <div class="sk-low">${nolog}<div class="sk-btns"><button data-down="${id}" ${down ? 'disabled' : ''} title="${esc(down || 'Devolver un punto')}">−</button>
      <span class="sk-n" style="color:${lvl > 0 ? '#c7a8ff' : '#9a9eab'}">${lvl}/${maxLevel(id)}</span>
      <button data-up="${id}" ${up ? 'disabled' : ''} title="${esc(up || 'Poner un punto')}">+</button></div></div>`);
    return r;
  }

  function detail() {
    const d = $('.sk-detail'), s = find(selected), lvl = progress.skillLevel(selected), col = colorOf(s.metal);
    const parts = describe(selected, progress.skills), slot = progress.slotOf(selected), learned = lvl >= 1;
    const key = FIXED_KEY.includes(selected) ? keyName(progress.coinKey) : slot >= 0 ? keyName(progress.keys[slot]) : '';
    d.innerHTML = '';
    const head = document.createElement('div'); head.style.cssText = 'display:flex;gap:12px;align-items:center';
    head.appendChild(hex(64, s.metal, selected, !learned));
    head.insertAdjacentHTML('beforeend', `<div style="flex:1"><div class="sk-dname">${esc(s.name)}</div>
      <div style="color:${css(lightened(col, 0.3))}">Nivel ${lvl}/${maxLevel(selected)} · ${s.kind === ACTIVE ? 'Activa' : 'Pasiva'} · ${esc(labelOf(s.metal))}</div></div>
      ${key ? `<span class="sk-chip" style="--c:#c7a8ff;font-size:13px">${esc(key)}</span>` : ''}`);
    d.appendChild(head);
    const text = document.createElement('div'); text.className = 'sk-dtext';
    for (const p of parts.body.split('\n').filter(Boolean)) text.insertAdjacentHTML('beforeend', `<div>${esc(p)}</div>`);
    if (parts.now) text.insertAdjacentHTML('beforeend', `<div class="sk-good">${esc(parts.now).replace(/\n/g, '<br>')}</div>`);
    if (parts.unlock) text.insertAdjacentHTML('beforeend', `<div class="sk-need">${esc(parts.unlock)}</div>`);
    if (isSoon(selected)) text.insertAdjacentHTML('beforeend', '<div class="sk-need">Próximamente: sale con su tarea de lógica; todavía no se puede aprender ni equipar.</div>');
    else if (isPaused(selected)) text.insertAdjacentHTML('beforeend', '<div class="sk-need">Pausada: el atium no se juega por ahora.</div>');
    else if (!hasLogic(selected)) text.insertAdjacentHTML('beforeend', '<div class="sk-nolog">Sin lógica todavía: se puede aprender y poner en una ranura, pero en la web todavía no hace nada.</div>');
    d.appendChild(text);
    if (FIXED_KEY.includes(selected)) {
      d.insertAdjacentHTML('beforeend', '<div class="sk-dim">Tiene su propia tecla (por defecto el clic derecho).</div>');
      if (learned) d.insertAdjacentHTML('beforeend', `<button data-rebind="${SLOT_COUNT}">Cambiar tecla</button>`);
    } else if (learned && isAssignable(selected)) {
      d.insertAdjacentHTML('beforeend', `<div style="color:#c7edff;font-size:13px">Poner en la ranura (o Ctrl + su tecla, con el ratón sobre la habilidad):</div>
        <div class="sk-put">${progress.keys.map((k, i) => `<button data-put="${i}" class="${progress.slots[i] === selected ? 'on' : ''}">${esc(keyName(k))}</button>`).join('')}</div>`);
      if (slot >= 0) d.insertAdjacentHTML('beforeend', `<div style="display:flex;gap:8px"><button data-clear="${slot}" style="flex:1">Quitar de la ranura</button><button data-rebind="${slot}">Cambiar tecla</button></div>`);
    }
  }

  function footer() {
    const row = $('.sk-slots'); row.innerHTML = '';
    const order = [...Array.from({ length: SLOT_COUNT }, (_, i) => i).filter((i) => !BASIC.includes(i)), -1, ...BASIC, SLOT_COUNT];
    for (const i of order) {
      if (i < 0) { row.insertAdjacentHTML('beforeend', '<span style="width:18px"></span>'); continue; }
      const coin = i === SLOT_COUNT, skill = coin ? (progress.skillLevel(COIN) >= 1 ? COIN : '') : progress.slots[i];
      const cap = document.createElement('div');
      cap.className = `sk-cap${skill && skill === selected ? ' hi' : ''}${rebinding === i ? ' rb' : ''}`;
      cap.dataset.slot = i;
      cap.title = skill ? find(skill).name : coin ? 'Moneda de combate (se desbloquea con el acero)' : 'Ranura vacía';
      if (skill) { const h = hex(48, find(skill).metal, skill, false); h.style.margin = '1px'; cap.appendChild(h); }
      cap.insertAdjacentHTML('beforeend', `<span>${rebinding === i ? '…' : esc(keyName(coin ? progress.coinKey : progress.keys[i]))}</span>`);
      row.appendChild(cap);
    }
  }

  function refresh() {
    if (!root.classList.contains('open')) return;
    if (!find(selected)) selected = 'steel_light_push';
    const free = progress.pointsFree(), need = xpForNext(progress.level);
    $('.sk-lvl').textContent = `Nivel ${progress.level}`;
    $('.sk-xpt').textContent = progress.level >= MAX_LEVEL ? 'máximo' : `${progress.xp.toLocaleString('es-AR')} / ${need.toLocaleString('es-AR')}`;
    $('.sk-xpbar i').style.width = `${progress.level >= MAX_LEVEL ? 100 : Math.min(progress.xp / need, 1) * 100}%`;
    const pts = $('.sk-pts'); pts.textContent = `Puntos libres: ${free}`; pts.className = `sk-pts${free > 0 ? ' free' : ''}`;
    for (const b of root.querySelectorAll('[data-view]')) b.classList.toggle('on', (b.dataset.view === 'tree') === treeMode);
    root.classList.toggle('tree', treeMode);
    // L26: de a PER_PAGE metales por página, para que se lean bien
    const metals = SHOWN_METALS.filter((m) => skillsOf(m, tree).length), pages = Math.ceil(metals.length / PER_PAGE);
    page = Math.min(Math.max(page, 0), pages - 1);
    const cols = $('.sk-cols'); cols.innerHTML = '';
    const shown = metals.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
    for (const metal of shown) cols.appendChild(column(metal));
    $('.sk-pager').innerHTML = `<button data-page="${page - 1}" ${page > 0 ? '' : 'disabled'} title="Página anterior">◀</button>`
      + metals.map((_, i) => i % PER_PAGE ? '' : `<span class="sk-dot${i / PER_PAGE === page ? ' on' : ''}" data-page="${i / PER_PAGE}" title="${esc(metals.slice(i, i + PER_PAGE).map(labelOf).join(', '))}"></span>`).join('')
      + `<button data-page="${page + 1}" ${page < pages - 1 ? '' : 'disabled'} title="Página siguiente">▶</button>`;
    detail(); footer();
    if (treeMode) view.draw();
  }

  // --- clics ---
  root.addEventListener('click', (e) => {
    if (e.target === root) return toggle(false);
    const b = e.target.closest('button,[data-slot],[data-page],.sk-row');
    if (!b) return;
    const d = b.dataset;
    if (d.page) page = +d.page;
    else if (d.view) { treeMode = d.view === 'tree'; hovered = ''; view.hideTip(); root.classList.toggle('tree', treeMode); view.fit(); }
    else if (d.act === 'respec') progress.respec();
    else if (d.act === 'defaults') progress.resetSlots();
    else if (d.up) return change(d.up, true);
    else if (d.down) return change(d.down, false);
    else if (d.put) { const k = keyName(progress.keys[+d.put]); progress.assignToSlot(selected, +d.put); say(`${find(selected).name} → ranura ${k}`, 'sk-good'); }
    else if (d.clear) progress.clearSlot(+d.clear);
    else if (d.rebind) rebinding = +d.rebind;
    else if (d.slot) { const i = +d.slot, s = i === SLOT_COUNT ? (progress.skillLevel(COIN) >= 1 ? COIN : '') : progress.slots[i]; if (s) selected = s; }
    else if (d.id) selected = d.id;
    refresh();
  });
  root.addEventListener('dblclick', (e) => { const c = e.target.closest('[data-slot]'); if (c) { rebinding = +c.dataset.slot; refresh(); } });
  root.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const c = e.target.closest('[data-slot]');
    if (c && +c.dataset.slot < SLOT_COUNT) progress.clearSlot(+c.dataset.slot);
  });
  root.addEventListener('mouseover', (e) => { hovered = e.target.closest('.sk-row')?.dataset.id ?? ''; });
  // la moneda también acepta un botón del ratón (menos el izquierdo)
  root.addEventListener('mousedown', (e) => {
    if (rebinding !== SLOT_COUNT || e.button === 0) return;
    e.preventDefault(); progress.rebindCoin(`Mouse${e.button}`); rebinding = -1; refresh();
  });

  // --- teclas (en captura: antes que el juego y que el panel de Esc) ---
  addEventListener('keydown', (e) => {
    const open = root.classList.contains('open');
    if (e.code === 'KeyK' && !e.ctrlKey && !e.repeat && rebinding < 0 && !document.querySelector('.wp.open,.inv.open')) { e.preventDefault(); return toggle(!open); }
    if (!open) return;
    e.stopImmediatePropagation();
    if (e.key === 'Control' && !view.assign) { view.assign = true; view.draw(); }
    if (e.repeat) return;
    if (rebinding >= 0) {
      e.preventDefault();
      if (e.code !== 'Escape') {
        const ok = rebinding === SLOT_COUNT ? progress.rebindCoin(e.code) : progress.rebindSlot(rebinding, e.code);
        if (!ok) say('Esa tecla no se puede usar ahí', 'sk-need');
      }
      rebinding = -1; return refresh();
    }
    if (e.code === 'Escape') { e.preventDefault(); return toggle(false); }
    if (e.ctrlKey && !/^(Control|Shift|Alt|Meta)/.test(e.code)) { e.preventDefault(); assignWithKey(e.code); }
  }, true);
  // Ctrl apretado: el árbol resalta las que se pueden poner en una ranura
  addEventListener('keyup', (e) => { if (e.key === 'Control' && view.assign) { view.assign = false; view.draw(); } }, true);
  addEventListener('blur', () => { if (view.assign) { view.assign = false; view.draw(); } });

  /** Ctrl + tecla: pone en la ranura de esa tecla la habilidad bajo el ratón (o la elegida). */
  function assignWithKey(code) {
    const slot = progress.keys.indexOf(code);
    if (slot < 0) return say(`${keyName(code)} no es la tecla de ninguna ranura`, 'sk-need');
    const skill = hovered || selected, s = find(skill);
    if (!s) return say('Pasá el ratón por una habilidad y pulsá Ctrl + tecla', 'sk-need');
    if (FIXED_KEY.includes(skill)) say(`${s.name} tiene su propia tecla: doble clic en la tecla RMB de abajo`, 'sk-need');
    else if (progress.skillLevel(skill) < 1) say(`${s.name} todavía no tiene puntos: subila con +`, 'sk-need');
    else if (!isAssignable(skill)) say(`${s.name} ${isSoon(skill) ? 'sale próximamente' : isPaused(skill) ? 'está pausada' : 'es pasiva: funciona sola y no va en una ranura'}`, 'sk-need');
    else { progress.assignToSlot(skill, slot); selected = skill; say(`${s.name} → ranura ${keyName(code)}`, 'sk-good'); }
  }

  const win = $('.sk-win');
  function fit() { win.style.zoom = String(Math.min(innerWidth * 0.98 / DESIGN[0], innerHeight * 0.97 / DESIGN[1], 1.3)); }
  addEventListener('resize', () => { fit(); view.draw(); });
  fit();

  function toggle(open = !root.classList.contains('open')) {
    root.classList.toggle('open', open);
    slots.blocked = open;
    rebinding = -1;
    if (open) { slots.releaseAll(); document.exitPointerLock?.(); refresh(); view.fit(); }
    else { view.hideTip(); canvas?.requestPointerLock?.()?.catch?.(() => {}); }
  }
  progress.on(refresh);
  return { root, view, toggle, get open() { return root.classList.contains('open'); }, select(id) { selected = id; refresh(); } };
}
