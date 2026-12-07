// La lista de metales a la izquierda de la pantalla, en HTML (de MetalList, hud.gd; L19: el símbolo de cada metal como en
// metal_list.gd y el peltre tachado durante su resaca): un círculo por metal con su
// reserva en el anillo y su tecla al lado (F1 a F8: 8 metales, el atium está pausado). Discreta: lo apagado se ve tenue, lo que quema se ilumina y lo
// avivado late. Responde a cada cosa: al encender salta un poco, al avivar late más fuerte, si no se puede (sin
// aprender o sin reserva) tiembla en rojo, y cuando una reserva se acaba destella. Con menos del 15 % el anillo titila.
// Clic en un círculo enciende o apaga; doble clic y mantener aviva (igual que las teclas). El mouse está libre con
// Esc o mientras mantenés Tab.
//   const list = createMetalList(allomancy, keys);   cada cuadro: list.update()
import { METALS, METAL_IDS, metalCss } from '../allomancy/metals.js';
import { pen, metalGlyph, lightened } from './glyphs.js';

const SLOT = 38, GAP = 9, LOW = 0.15, EVERY = 1 / 15;   // px, px, fracción de reserva, s entre repintados del anillo

const CSS = `
.ml{position:fixed;left:12px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:${GAP}px;
  z-index:5;font:600 13px system-ui,sans-serif;user-select:none;pointer-events:none}
.ml-s{display:flex;align-items:center;gap:7px;opacity:.62;transition:opacity .15s}
.ml.free .ml-s,.ml-s.on{opacity:1}
.ml-c{position:relative;width:${SLOT}px;height:${SLOT}px;border-radius:50%;pointer-events:auto;cursor:pointer;
  background:var(--ring);box-shadow:0 0 0 1.8px #8b8f99 inset,0 0 0 0 transparent;transition:box-shadow .12s}
.ml-c::after{content:'';position:absolute;inset:4px;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(circle at 35% 30%,var(--hi),var(--lo));color:var(--glyph);letter-spacing:.5px}
.ml-s.on .ml-c{box-shadow:0 0 0 1.8px var(--tint) inset,0 0 10px 2px var(--glow)}
.ml-s.flare .ml-c{animation:ml-beat .35s ease-in-out infinite alternate}
.ml-s.low.on .ml-c{animation:ml-low .5s steps(2) infinite}
.ml-s.flare.low .ml-c{animation:ml-beat .35s ease-in-out infinite alternate,ml-low .5s steps(2) infinite}
.ml-g{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}
.ml-k{color:#fff;opacity:.4;font:11px ui-monospace,Consolas,monospace;text-shadow:0 1px 2px #000}
.ml-s.on .ml-k{opacity:.85}
.ml-lock{position:absolute;right:-3px;bottom:-3px;width:14px;height:14px;border-radius:50%;background:rgba(0,0,0,.8);
  display:none;place-items:center;font-size:9px;z-index:1}
.ml-s.locked .ml-lock{display:grid}
@keyframes ml-beat{from{box-shadow:0 0 0 2px #fff inset,0 0 8px 2px var(--glow)}to{box-shadow:0 0 0 2px #fff inset,0 0 20px 7px var(--glow)}}
@keyframes ml-low{50%{background:conic-gradient(rgba(255,70,50,.9) 0 100%)}}
`;

export function createMetalList(allomancy, keys, { canvas = null } = {}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'ml';
  const slots = {};
  for (const m of METAL_IDS) {
    const info = METALS[m];
    const s = document.createElement('div');
    s.className = 'ml-s';
    s.dataset.metal = m;
    s.innerHTML = `<div class="ml-c" title="${info.label}"><canvas class="ml-g"></canvas><div class="ml-lock">🔒</div></div>`
      + `<span class="ml-k">${info.key}</span>`;
    const c = s.firstChild;
    c.style.setProperty('--tint', metalCss(m, 0.2));
    c.style.setProperty('--glow', metalCss(m, 0.2, 0.55));
    // clic = la tecla: tocar enciende o apaga, doble clic y mantener aviva
    c.addEventListener('mousedown', (e) => { if (e.button === 0) { e.preventDefault(); e.stopPropagation(); keys.down(info.key, e.timeStamp); } });
    c.addEventListener('mouseup', (e) => { if (e.button === 0) keys.up(info.key); });
    c.addEventListener('mouseleave', () => keys.up(info.key));
    c.addEventListener('click', (e) => e.stopPropagation());
    root.appendChild(s);
    slots[m] = { s, c, g: c.firstChild, frac: -1, key: '' };
  }
  document.body.appendChild(root);

  // Tab mantenido suelta el mouse para clicar (al soltar Tab, un clic en el juego lo vuelve a tomar)
  let tab = false;
  addEventListener('keydown', (e) => {
    if (e.code !== 'Tab') return;
    e.preventDefault();
    if (!tab) { tab = true; document.exitPointerLock?.(); }
  });
  addEventListener('keyup', (e) => { if (e.code === 'Tab') tab = false; });

  function paint(m, force = false) {
    const sl = slots[m], burning = allomancy.isBurning(m), flaring = allomancy.isFlaring(m), learned = allomancy.isLearned(m);
    const frac = allomancy.reserve[m] / allomancy.maxReserve(m), dead = frac <= 0 || !learned;
    const blocked = m === 'pewter' && list.drag() > 0;   // resaca del peltre: no se puede quemar
    const key = `${burning}${flaring}${learned}${dead}${frac < LOW}${blocked}`;
    const f = Math.round(frac * 200) / 200;   // (medio por ciento: no se repinta por cambios que no se ven)
    if (!force && key === sl.key && f === sl.frac) return;
    sl.s.classList.toggle('on', burning);
    sl.s.classList.toggle('flare', flaring);
    sl.s.classList.toggle('locked', !learned);
    sl.s.classList.toggle('dead', dead);
    sl.s.classList.toggle('low', frac > 0 && frac < LOW);
    if (key !== sl.key || force) {
      const k = dead ? null : m;
      sl.c.style.setProperty('--hi', k ? metalCss(k, burning ? -0.35 : -0.6) : '#2a2a2c');
      sl.c.style.setProperty('--lo', k ? metalCss(k, -0.9) : '#111');
      glyph(sl.g, m, flaring ? [1, 1, 1] : lightened(dead ? [0.5, 0.5, 0.52] : METALS[m].color, burning ? 0.3 : 0.12), burning ? 2 : 1.7, blocked);
    }
    const ring = dead ? 'rgba(140,140,145,.5)' : metalCss(m, burning ? 0.15 : 0);
    sl.c.style.setProperty('--ring', `conic-gradient(${ring} 0 ${f * 100}%, rgba(0,0,0,.55) ${f * 100}% 100%)`);
    sl.key = key; sl.frac = f;
  }

  // el símbolo del metal (MetalGlyph) y, si está bloqueado, una raya roja
  function glyph(cv, m, col, w, blocked) {
    const dpr = devicePixelRatio || 1, r = SLOT / 2 - 1;
    cv.width = cv.height = SLOT * dpr;
    const ctx = cv.getContext('2d'), g = pen(ctx), c = [SLOT / 2, SLOT / 2];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    metalGlyph(g, m, c, r * 0.72, col, w);
    if (blocked) g.line([c[0] - r * 0.6, c[1] - r * 0.6], [c[0] + r * 0.6, c[1] + r * 0.6], [0.9, 0.2, 0.15], 2.5);
  }

  const pop = (c, frames, ms) => c.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1.4)' });
  allomancy.on((ev) => {
    const sl = slots[ev.metal];
    if (!sl) return;
    paint(ev.metal);
    if (ev.type === 'denied') {
      // no se puede: tiembla de costado con un destello rojo
      sl.c.animate([{ transform: 'translateX(0)', filter: 'none' }, { transform: 'translateX(-5px)', filter: 'drop-shadow(0 0 6px #f43)' },
        { transform: 'translateX(4px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)', filter: 'none' }], { duration: 260 });
    } else if (ev.to === 2) {
      pop(sl.c, [{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1.08)' }], 180);
    } else if (ev.to === 1 && ev.from === 0) {
      pop(sl.c, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 160);
    } else if (ev.to === 0 && ev.why === 'empty') {
      // se acabó: destello blanco que se apaga
      sl.c.animate([{ filter: 'brightness(3) drop-shadow(0 0 10px #fff)' }, { filter: 'none' }], { duration: 450, easing: 'ease-out' });
    } else if (ev.to === 0) {
      sl.c.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 120 });
    }
  });

  let t = 0;
  const list = {
    root, slots,
    /** Resaca del peltre (senses.drag): mientras dura, el peltre se ve tachado. */
    drag: () => 0,
    /** Cada cuadro (`real` en segundos): el anillo de la reserva se repinta como mucho 15 veces por segundo. */
    update(real = 1 / 60) {
      root.classList.toggle('free', !!canvas && document.pointerLockElement !== canvas);
      t += real;
      if (t < EVERY) return;
      t = 0;
      for (const m of METAL_IDS) paint(m);
    },
  };
  for (const m of METAL_IDS) paint(m, true);
  return list;
}
