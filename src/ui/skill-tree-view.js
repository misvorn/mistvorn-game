// Vista de árbol de la ventana K (L18), migrada de Godot tal como estaba (skill_tree_canvas.gd): cada metal es una rama que
// nace de su hexágono, con sus habilidades repartidas en ramificaciones (en dos filas, cada rama hacia su lado). Se mueve
// arrastrando con el clic izquierdo, se acerca con la rueda y el detalle de cada habilidad sale al pasar el ratón. Clic en
// una habilidad le pone un punto y clic derecho se lo saca (cada una muestra sus puntos con pips). Con Ctrl apretado se
// resaltan las que se pueden poner en una ranura.
//   const view = createTreeView({ progress, colorOf, labelOf, onPoint(id, raise), onSelect(id), onHover(id) });
//   ventana.appendChild(view.el); view.setTree('allomancy'); view.fit(); view.draw()
import { LAYOUTS, find, skillsOf, maxLevel, parents, isAssignable, FIXED_KEY, ACTIVE, FERU_METALS } from '../progression/skill-tree.js';
import { keyName } from '../progression/progression.js';
import { describe } from '../progression/skill-text.js';
import { pen, skillIcon, metalGlyph, css, lightened, alpha } from './glyphs.js';

const BG = [0.035, 0.04, 0.055];
const PICK = [0.78, 0.66, 1.0];   // elegido, teclas y realces (el violeta de los menús)
const SOFT = [0.78, 0.93, 1.0];   // títulos
const GRAY = [0.36, 0.38, 0.43], GOOD = [0.5, 0.9, 0.55], DIM = [0.6, 0.62, 0.68];
/** Con Ctrl apretado (asignar a una ranura): borde de las que se pueden poner; el resto se apaga. */
const ASSIGN = [0.55, 0.85, 1.0];
/** Tamaño (px, sin zoom) mínimo del lienzo; cada metal en una celda, en dos filas. */
const MIN_DESIGN = [1900, 900], CELL = [600, 600], CELL_MARGIN = 60, LOCKED_ROW = 160;
/** Hasta dónde llega una rama desde su raíz (en LAYOUTS, x de 0 a ~400). */
const BRANCH_REACH = 400;
/** Hacia dónde sale la rama de cada metal (grados; 0 = derecha, -90 = arriba). */
const BRANCH_ANGLE = { steel: 0, iron: -90, pewter: 180, atium: 90, zinc: -45, copper: 135, bronze: -135, tin: 45, brass: -30 };
const ROOT_RADIUS = 38, SKILL_RADIUS = 23, LOCKED_RADIUS = 27, ZOOM_MIN = 0.45, ZOOM_MAX = 1.7;
const ALLOMANCY_METALS = ['steel', 'iron', 'pewter', 'tin', 'zinc', 'brass', 'copper', 'bronze', 'atium'];

const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createTreeView({ progress, colorOf, labelOf, onPoint, onSelect, onHover }) {
  const el = document.createElement('div');
  el.className = 'sk-tree';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab';
  el.appendChild(canvas);
  const tip = document.createElement('div');
  tip.className = 'sk-tip';
  const ctx = canvas.getContext('2d'), g = pen(ctx);
  let tree = 'allomancy', nodes = [], roots = [], stars = [], links = [], design = [...MIN_DESIGN];
  let offset = [0, 0], zoom = 1, fitPending = true, size = [1, 1];
  let pressing = false, dragging = false, pressPos = [0, 0], pressHit = null, hover = null, last = [0, 0];
  const view = { el, tip, assign: false };

  function build() {
    nodes = []; roots = []; stars = []; links = [];
    const metals = [], locked = [];
    for (const m of tree === 'allomancy' ? ALLOMANCY_METALS : FERU_METALS) (skillsOf(m, tree).length ? metals : locked).push(m);
    // dos filas: la mitad arriba y la otra mitad abajo, cada metal en su celda
    const perRow = Math.ceil(metals.length / 2);
    metals.forEach((metal, i) => {
      const row = Math.floor(i / perRow), inRow = row === 0 ? perRow : metals.length - perRow;
      const col = (i % perRow) + (perRow - inRow) * 0.5;
      const center = [CELL_MARGIN + CELL[0] * (col + 0.5), CELL_MARGIN + CELL[1] * (row + 0.5)];
      // cada rama sale hacia su lado: la raíz se corre al lado opuesto para que entre en su celda
      const angle = (BRANCH_ANGLE[metal] ?? 0) * Math.PI / 180, back = rot([BRANCH_REACH * 0.5, 0], angle);
      const root = [center[0] - back[0], center[1] - back[1]];
      roots.push({ metal, pos: root, radius: ROOT_RADIUS, hasSkills: true, angle });
      const positions = { root };
      for (const [id, p, from] of LAYOUTS[tree][metal] ?? []) {
        const o = rot(p, angle);
        positions[id] = [root[0] + o[0], root[1] + o[1]];
        nodes.push({ id, metal, pos: positions[id], from: from.map((f) => positions[f]), parents: from });
      }
      // habilidades que todavía no tienen lugar en el diseño: cuelgan de la raíz, en una columna
      let extra = 0;
      for (const s of skillsOf(metal, tree)) {
        if (positions[s.id]) continue;
        const o = rot([110, 150 + 90 * extra++], angle);
        positions[s.id] = [root[0] + o[0], root[1] + o[1]];
        nodes.push({ id: s.id, metal, pos: positions[s.id], from: [root], parents: ['root'] });
      }
    });
    const rows = metals.length > perRow ? 2 : 1;
    design = [Math.max(MIN_DESIGN[0], CELL_MARGIN * 2 + CELL[0] * perRow), CELL_MARGIN * 2 + CELL[1] * rows];
    // metales sin habilidades: en una fila abajo de todo
    if (locked.length) {
      design[1] += LOCKED_ROW;
      locked.forEach((metal, i) => {
        const x = CELL_MARGIN + i * (design[0] - 2 * CELL_MARGIN) / Math.max(locked.length - 1, 1);
        roots.push({ metal, pos: [x, design[1] - LOCKED_ROW * 0.5], radius: LOCKED_RADIUS, hasSkills: false });
      });
    }
    // fondo: puntos sueltos unidos con líneas muy tenues, como una constelación (siempre la misma)
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 140; i++) stars.push([rnd() * design[0], rnd() * design[1]]);
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) if (dist(stars[i], stars[j]) < 150 && links.length < 200) links.push([i, j]);
    }
  }

  const toScreen = (p) => [offset[0] + p[0] * zoom, offset[1] + p[1] * zoom];
  function clampOffset() {
    offset[0] = Math.min(Math.max(offset[0], size[0] * 0.2 - design[0] * zoom), size[0] * 0.8);
    offset[1] = Math.min(Math.max(offset[1], size[1] * 0.2 - design[1] * zoom), size[1] * 0.8);
  }
  function applyFit() {
    fitPending = false;
    zoom = Math.min(Math.max(Math.min(size[0] / design[0], size[1] / design[1]), ZOOM_MIN), 1.2);
    offset = [(size[0] - design[0] * zoom) * 0.5, (size[1] - design[1] * zoom) * 0.5];
  }

  /** Lo que hay bajo el puntero: { kind: 'skill' | 'metal', id } o null. */
  function hitAt(p) {
    for (const n of nodes) if (dist(toScreen(n.pos), p) <= SKILL_RADIUS * zoom * 1.15) return { kind: 'skill', id: n.id };
    for (const r of roots) if (dist(toScreen(r.pos), p) <= r.radius * zoom * 1.1) return { kind: 'metal', id: r.metal };
    return null;
  }
  // la ventana se escala con zoom: se pasa del punto en pantalla al del lienzo
  function local(e) {
    const r = canvas.getBoundingClientRect(), k = r.width / (canvas.offsetWidth || 1);
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  }
  const same = (a, b) => (a?.kind ?? '') === (b?.kind ?? '') && (a?.id ?? '') === (b?.id ?? '');
  function setHover(hit, e) {
    if (!same(hit, hover)) { hover = hit; onHover?.(hit?.kind === 'skill' ? hit.id : ''); view.draw(); }
    showTip(hit, e);
  }

  // --- entrada ---
  canvas.addEventListener('mousedown', (e) => {
    const p = local(e);
    if (e.button === 0) { pressing = true; dragging = false; pressPos = [e.clientX, e.clientY]; last = pressPos; pressHit = hitAt(p); }
    else if (e.button === 2) { const hit = hitAt(p); if (hit?.kind === 'skill') onPoint(hit.id, false); }
  });
  addEventListener('mouseup', (e) => {
    if (e.button !== 0 || !pressing) return;
    if (!dragging && pressHit?.kind === 'skill') { onSelect(pressHit.id); onPoint(pressHit.id, true); }
    pressing = false; dragging = false; canvas.style.cursor = 'grab';
  });
  addEventListener('mousemove', (e) => {
    if (!pressing) return;
    if (!dragging && Math.hypot(e.clientX - pressPos[0], e.clientY - pressPos[1]) > 6) { dragging = true; canvas.style.cursor = 'grabbing'; setHover(null); }
    if (!dragging) return;
    const r = canvas.getBoundingClientRect(), k = r.width / (canvas.offsetWidth || 1);
    offset[0] += (e.clientX - last[0]) / k; offset[1] += (e.clientY - last[1]) / k;
    last = [e.clientX, e.clientY];
    clampOffset(); view.draw();
  });
  canvas.addEventListener('mousemove', (e) => { if (!dragging) setHover(hitAt(local(e)), e); });
  canvas.addEventListener('mouseleave', () => { if (!pressing) setHover(null); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e), nz = Math.min(Math.max(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), ZOOM_MIN), ZOOM_MAX);
    offset = [p[0] - (p[0] - offset[0]) * (nz / zoom), p[1] - (p[1] - offset[1]) * (nz / zoom)];
    zoom = nz; clampOffset(); view.draw();
  }, { passive: false });

  // --- detalle al pasar el ratón (tooltip) ---
  let tipAt = null;
  function showTip(hit, e) {
    tipAt = hit && e ? { clientX: e.clientX, clientY: e.clientY } : null;
    if (!tipAt) { tip.style.display = 'none'; return; }
    if (hit.kind === 'skill') {
      const s = find(hit.id), lvl = progress.skillLevel(hit.id), parts = describe(hit.id, progress.skills);
      const kind = FIXED_KEY.includes(hit.id) ? 'Clic derecho' : s.kind === ACTIVE ? 'Activa' : 'Pasiva';
      tip.innerHTML = `<div class="sk-tipname">${esc(s.name)}</div><div class="sk-dim">${kind}  ·  ${esc(labelOf(s.metal))}  ·  nivel ${lvl}/${maxLevel(hit.id)}</div><hr>`
        + parts.body.split('\n').filter(Boolean).map((p) => `<div>${esc(p)}</div>`).join('')
        + (parts.now ? `<div class="sk-good">${esc(parts.now).replace(/\n/g, '<br>')}</div>` : '')
        + (parts.unlock ? `<div class="sk-need">${esc(parts.unlock)}</div>` : '');
    } else {
      const lvl = progress.metalLevel(hit.id);
      tip.innerHTML = `<div class="sk-tipname">${esc(labelOf(hit.id))}</div><div class="sk-dim">${lvl > 0 ? `Nivel ${lvl}` : 'Sin aprender'}</div>
        <div class="sk-good">Suma de los puntos en sus poderes: con más nivel, gasta menos y dura más.</div>`;
    }
    tip.style.display = 'flex';
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.min(e.clientX + 18, innerWidth - w - 8)}px`;
    tip.style.top = `${Math.min(e.clientY + 18, innerHeight - h - 8)}px`;
  }

  // --- dibujo ---
  const hexPts = (c, r) => Array.from({ length: 7 }, (_, k) => { const a = -Math.PI / 2 + (Math.PI * 2 * k) / 6; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
  function hexShape(c, r, fill, border, w) { const p = hexPts(c, r); g.fill(p, fill); if (w > 0) g.poly(p, border, w); }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1];
  function padlock(c, s) {
    g.arc([c[0], c[1] - 3 * s], 4.5 * s, Math.PI, Math.PI * 2, [0.85, 0.8, 0.65, 0.9], 1.8);
    g.rect(c[0] - 6 * s, c[1] - 2 * s, 12 * s, 9 * s, [0.85, 0.8, 0.65, 0.9]);
  }
  function text(s, x, y, px, col, align = 'left') {
    ctx.font = `${px}px system-ui,sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = css(col); ctx.fillText(s, x, y);
  }
  /** Texto en hasta `lines` renglones de `width` px (draw_multiline_string). */
  function wrapped(s, x, y, width, px, lines, col) {
    ctx.font = `${px}px system-ui,sans-serif`;
    const out = [];
    let cur = '';
    for (const w of s.split(' ')) {
      const t = cur ? `${cur} ${w}` : w;
      if (cur && ctx.measureText(t).width > width) { out.push(cur); cur = w; } else cur = t;
    }
    out.push(cur);
    out.slice(0, lines).forEach((l, i) => text(l, x, y + i * px * 1.15, px, col));
  }
  const learned = (id) => progress.skillLevel(id) >= 1;

  // cada línea se enciende cuando su padre tiene al menos un punto (o nace de la raíz), y brilla del todo cuando el hijo
  // también lo tiene
  function drawLink(n) {
    const col = colorOf(n.metal), b = toScreen(n.pos);
    n.from.forEach((f, i) => {
      const a = toScreen(f), parent = n.parents[i], open = parent === 'root' || learned(parent);
      if (learned(n.id)) { g.line(a, b, alpha(col, 0.14), 7 * zoom); g.line(a, b, alpha(col, 0.75), 2 * zoom); }
      else g.line(a, b, open ? alpha(col, 0.4) : alpha(GRAY, 0.4), 1.5 * zoom);
      for (const t of [0.33, 0.66]) g.circle(lerp(a, b, t), 3 * zoom, open ? alpha(col, 0.8) : alpha(GRAY, 0.5));
    });
  }

  function drawRoot(r) {
    const col = colorOf(r.metal), lvl = progress.metalLevel(r.metal), on = lvl > 0, rad = r.radius * zoom, c = toScreen(r.pos);
    const hovered = hover?.kind === 'metal' && hover.id === r.metal, tint = on ? col : GRAY;
    if (on && r.hasSkills) hexShape(c, rad * 1.35, alpha(col, 0.06), col, 0);
    hexShape(c, rad, mix([0.07, 0.085, 0.11], tint, 0.14), hovered ? PICK : tint, (hovered ? 3.2 : 2.6) * zoom);
    metalGlyph(g, r.metal, c, rad * 0.55, lightened(tint, 0.3), 2.6);
    if (!on) { g.fill(hexPts(c, rad), [0.03, 0.035, 0.05, 0.55]); padlock([c[0] + rad * 0.62, c[1] + rad * 0.62], 0.9 * zoom); }
    // placa con el nombre, del lado opuesto a la rama (si no, tapa el primer poder)
    const px = Math.min(Math.max(Math.round((r.hasSkills ? 22 : 16) * zoom), 11), 40), label = labelOf(r.metal).toUpperCase();
    ctx.font = `${px}px system-ui,sans-serif`;
    const tw = ctx.measureText(label).width, plate = [tw + 28 * zoom, px + 10 * zoom];
    const away = rot([-1, 0], r.angle ?? -Math.PI / 2);
    const reach = rad + 12 * zoom + Math.abs(away[0]) * plate[0] * 0.5 + Math.abs(away[1]) * plate[1] * 0.5;
    const px0 = c[0] + away[0] * reach - plate[0] / 2, py0 = c[1] + away[1] * reach - plate[1] / 2;
    g.rect(px0, py0, plate[0], plate[1], [0.06, 0.07, 0.09, 0.95]);
    g.frame(px0, py0, plate[0], plate[1], alpha(tint, on ? 0.7 : 0.35), 1.5);
    text(label, px0 + 14 * zoom, py0 + px * 0.85 + 4 * zoom, px, on ? SOFT : [0.55, 0.57, 0.62]);
    if (on && r.hasSkills) {
      const small = Math.min(Math.max(Math.round(13 * zoom), 9), 24);
      const y = away[1] < -0.3 ? py0 - 6 * zoom : py0 + plate[1] + 16 * zoom;   // del lado de afuera
      text(`Nivel ${lvl}`, px0 + plate[0] / 2, y, small, alpha(lightened(tint, 0.3), 0.9), 'center');
    }
  }

  function drawSkill(n) {
    const s = find(n.id), col = colorOf(n.metal), on = learned(n.id), tint = on ? col : GRAY, rad = SKILL_RADIUS * zoom, c = toScreen(n.pos);
    const hovered = hover?.kind === 'skill' && hover.id === n.id, assignable = on && isAssignable(n.id);
    if (view.assign && assignable) hexShape(c, rad * 1.3, alpha(ASSIGN, 0.07), alpha(ASSIGN, 0.35), 1 * zoom);
    if (hovered) hexShape(c, rad * 1.3, alpha(tint, 0.1), alpha(PICK, 0.35), 1.5);
    hexShape(c, rad, mix([0.07, 0.085, 0.11], tint, 0.12), hovered ? PICK : tint, (hovered ? 3 : 2) * zoom);
    skillIcon(g, c, rad * 0.9, n.id, n.metal, lightened(tint, 0.15));
    if (on) {
      const b = [c[0] + rad * 0.75, c[1] + rad * 0.75];
      g.circle(b, 7 * zoom, [0.04, 0.05, 0.07]);
      g.arc(b, 7 * zoom, 0, Math.PI * 2, alpha(GOOD, 0.9), 1.4);
      g.line([b[0] - 3 * zoom, b[1]], [b[0] - 1 * zoom, b[1] + 2.5 * zoom], alpha(GOOD, 0.95), 1.6);
      g.line([b[0] - 1 * zoom, b[1] + 2.5 * zoom], [b[0] + 3.5 * zoom, b[1] - 2.5 * zoom], alpha(GOOD, 0.95), 1.6);
    } else {
      g.fill(hexPts(c, rad), [0.03, 0.035, 0.05, 0.6]);
      // falta el poder previo; sin candado, solo faltan puntos
      if (!parents(n.id).every(learned)) padlock([c[0] + rad * 0.7, c[1] + rad * 0.7], 0.7 * zoom);
    }
    // pips: un punto por nivel, llenos los que tiene
    const top = maxLevel(n.id), lvl = progress.skillLevel(n.id), step = 9 * zoom;
    for (let k = 0; k < top; k++) {
      const p = [c[0] + (k - (top - 1) * 0.5) * step, c[1] + rad + 8 * zoom];
      if (k < lvl) g.circle(p, 3 * zoom, lightened(col, 0.25)); else g.arc(p, 3 * zoom, 0, Math.PI * 2, alpha(GRAY, 0.8), 1);
    }
    const dimmed = view.assign && !assignable;
    if (dimmed) g.fill(hexPts(c, rad * 1.05), alpha(BG, 0.72));   // pasiva o bloqueada: no va en una ranura
    const px = Math.min(Math.max(Math.round(15 * zoom), 11), 26);
    let tc = on ? [0.88, 0.9, 0.95] : [0.5, 0.52, 0.58];
    if (dimmed) tc = alpha(tc, 0.3); else if (view.assign) tc = lightened(ASSIGN, 0.4);
    wrapped(s.name, c[0] + rad + 12 * zoom, c[1] - 2 * zoom, 125 * zoom, px, 2, tc);
    const slot = progress.slotOf(n.id);
    const key = slot >= 0 ? keyName(progress.keys[slot]) : FIXED_KEY.includes(n.id) && on ? keyName(progress.coinKey) : '';
    if (key) text(`[${key}]`, c[0] + rad + 12 * zoom, c[1] + 30 * zoom, Math.min(Math.max(Math.round(12 * zoom), 8), 22), PICK);
  }

  view.setTree = (t) => { tree = t; hover = null; build(); view.fit(); };
  /** Vuelve a encuadrar todo el árbol (al abrir, cambiar de árbol o de tamaño). */
  view.fit = () => { fitPending = true; view.draw(); };
  /** La habilidad bajo el puntero ('' si ninguna). */
  view.skillUnder = () => (hover?.kind === 'skill' ? hover.id : '');
  view.hideTip = () => showTip(null);
  /** Dónde está una habilidad en la pantalla (clientX, clientY), para los chequeos. */
  view.where = (id) => {
    const n = nodes.find((m) => m.id === id);
    if (!n) return null;
    const r = canvas.getBoundingClientRect(), k = r.width / (canvas.offsetWidth || 1), p = toScreen(n.pos);
    return [r.left + p[0] * k, r.top + p[1] * k];
  };
  view.draw = () => {
    if (!el.isConnected || !el.offsetWidth) return;
    const w = el.clientWidth, h = el.clientHeight, r = canvas.getBoundingClientRect();
    const k = (r.width / (canvas.offsetWidth || 1)) * (devicePixelRatio || 1);
    const cw = Math.round(w * k), ch = Math.round(h * k);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    if (size[0] !== w || size[1] !== h) { size = [w, h]; fitPending = true; }
    if (fitPending) applyFit();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    g.rect(0, 0, w, h, BG);
    for (const [i, j] of links) g.line(toScreen(stars[i]), toScreen(stars[j]), [0.5, 0.55, 0.7, 0.07], 1);
    for (const p of stars) g.circle(toScreen(p), 1.6 * zoom, [0.6, 0.65, 0.8, 0.18]);
    for (const n of nodes) drawLink(n);
    for (const r0 of roots) drawRoot(r0);
    for (const n of nodes) drawSkill(n);
    if (tipAt && hover) showTip(hover, tipAt);   // con los puntos al día
    if (view.assign) text('Ctrl: las resaltadas se pueden poner en una ranura (las pasivas no)  ·  ratón sobre una + tecla de la ranura', 14, h - 12, 13, ASSIGN);
    else text('Clic: poner un punto  ·  Clic derecho: sacarlo  ·  Arrastrar: mover  ·  Rueda: zoom  ·  Ctrl + tecla de una ranura: ponerla ahí', 14, h - 12, 13, alpha(DIM, 0.8));
  };
  build();
  return view;
}
