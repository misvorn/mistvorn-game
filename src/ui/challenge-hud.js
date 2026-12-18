// L92: the screen of a challenge, the least that works: the clock at the top, why she lost (0,35 s, then it starts again) and, on
// winning, the time and the medal with what to press. G23 (Gabi) makes it nice: she only has to answer `set(info)`.
//   const hud = createChallengeHud();   hud.set({ state: 'ready' | 'playing' | 'lost' | 'won', time, challenge, why?, medal?, best?, record?, next? })
// LG12 (Gabi, 2026-12-18), ticket 1: el reloj va abajo del minimapa (pregunta 19) con una moneda chica de la medalla que todavía
// alcanzás y un aro que se vacía hasta perderla; al ganar, la moneda grande (bronce, plata u oro con el símbolo del metal del
// desafío), arriba al centro, sin tapar el medio (pregunta 20: "que se vea, que no sea molesto pero se vea bien").
import { metalGlyph, pen } from './glyphs.js';

/** Abajo del minimapa (city-map.js: MARGIN 16, MINI_SIZE 220; la S del aro llega a ~246) y arriba del cartel de la sala, que en un
 *  desafío se corre 32 px para abajo (level-card.js de Fabri: top 262; se pisa desde acá con body.ch-on, no se tocó su archivo). */
const CLOCK = { TOP: 250, RIGHT: 16 + 110, COIN: 22 };
const WIN_COIN = 64;
/** Los colores de cada medalla: base, luz y sombra; sin medalla, hierro oscuro. */
export const MEDAL_RGB = {
  oro: [[0.93, 0.74, 0.3], [1, 0.93, 0.66], [0.55, 0.38, 0.1]],
  plata: [[0.78, 0.8, 0.84], [0.98, 0.99, 1], [0.42, 0.45, 0.5]],
  bronce: [[0.74, 0.46, 0.25], [0.95, 0.72, 0.5], [0.4, 0.22, 0.1]],
  none: [[0.36, 0.34, 0.33], [0.6, 0.57, 0.54], [0.16, 0.15, 0.15]],
};
const NAMES = { oro: 'Oro', plata: 'Plata', bronce: 'Bronce' };
const rgb = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`;

const CSS = `
body.ch-on .lc{top:294px;max-height:calc(100vh - 457px)}
@media (max-height:800px){body.ch-on .lc{top:342px;max-height:calc((100vh - 457px) / .86)}}
.ch{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9;text-align:center;font:13px system-ui,sans-serif;
  color:#f0e6d8;text-shadow:0 1px 3px #000;pointer-events:none;max-width:min(560px,90vw)}
.ch-text{font-size:14px;opacity:.9;letter-spacing:.02em}
.ch-teach{margin-top:3px;font-size:12px;opacity:.65;font-style:italic;transition:opacity .4s}
.ch-msg{margin-top:6px;font-size:15px}
.ch-clock{position:fixed;top:${CLOCK.TOP}px;right:${CLOCK.RIGHT}px;transform:translateX(50%);z-index:9;pointer-events:none;
  display:flex;align-items:center;gap:7px;padding:2px 10px 2px 4px;border-radius:14px;background:rgba(12,10,9,.55);
  box-shadow:0 0 0 1px rgba(184,159,115,.35);color:#f0e6d8;text-shadow:0 1px 2px #000}
.ch-clock canvas{width:${CLOCK.COIN}px;height:${CLOCK.COIN}px;display:block}
.ch-time{font:600 18px ui-monospace,Consolas,monospace;letter-spacing:.04em;min-width:4.2ch;text-align:right}
.ch-clock.ready .ch-time{opacity:.5}
.ch-win{position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:9;pointer-events:none;display:none;
  flex-direction:column;align-items:center;gap:4px;color:#f0e6d8;text-shadow:0 1px 3px #000;font:14px system-ui,sans-serif}
.ch-win.on{display:flex;animation:ch-in .5s cubic-bezier(.2,.9,.3,1.3)}
.ch-win canvas{width:${WIN_COIN}px;height:${WIN_COIN}px;filter:drop-shadow(0 3px 8px rgba(0,0,0,.6))}
.ch-win b{font-size:20px;letter-spacing:.06em}
.ch-win .rec{color:#e8c890}
.ch-win small{opacity:.7;font-size:12px}
/* (ticket 2, Gabi 2026-12-18: la derrota, fiel a Celeste) un fundido a negro medio borroso, rápido, con el motivo; se reinicia solo */
.ch-lost{position:fixed;inset:0;z-index:8;pointer-events:none;opacity:0;transition:opacity .3s ease-out;
  background:radial-gradient(ellipse at center,rgba(0,0,0,.55) 0%,rgba(0,0,0,.82) 60%,#000 100%);backdrop-filter:blur(7px) saturate(.4);
  display:flex;align-items:center;justify-content:center}
.ch-lost.on{opacity:1;transition:opacity .12s ease-in}
.ch-lost span{margin-top:-18vh;font:600 22px system-ui,sans-serif;letter-spacing:.08em;color:#ff8a78;text-shadow:0 2px 10px #000;
  transform:scale(.96);transition:transform .3s}
.ch-lost.on span{transform:scale(1)}
@keyframes ch-in{from{opacity:0;transform:translate(-50%,-8px) scale(.85)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
@media (prefers-reduced-motion:reduce){.ch-win.on{animation:none}}
`;
const seconds = (t) => t.toFixed(1);

/** Una moneda: disco con luz arriba a la izquierda, canto y el símbolo del metal grabado. `fill` (0-1): el aro que queda. */
export function drawCoin(cv, size, medal, metal, fill = 1) {
  const dpr = devicePixelRatio || 1, [base, light, dark] = MEDAL_RGB[medal ?? 'none'], c = size / 2, r = size / 2 - 3;
  if (cv.width !== size * dpr) cv.width = cv.height = size * dpr;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.1, c, c, r);
  g.addColorStop(0, rgb(light)); g.addColorStop(0.55, rgb(base)); g.addColorStop(1, rgb(dark));
  ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1, size / 22); ctx.strokeStyle = rgb(dark, 0.9); ctx.stroke();
  ctx.beginPath(); ctx.arc(c, c, r * 0.8, 0, Math.PI * 2); ctx.lineWidth = Math.max(0.8, size / 40); ctx.strokeStyle = rgb(light, 0.35); ctx.stroke();
  if (metal) metalGlyph(pen(ctx), metal, [c, c], r * 0.6, [...dark, 0.9], Math.max(1.2, size / 24));
  if (fill < 1) {   // (el aro: cuánto falta para perder esta medalla)
    ctx.beginPath(); ctx.arc(c, c, r + 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill);
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.strokeStyle = rgb(light, 0.95); ctx.stroke();
  }
}

/** La medalla que todavía se alcanza a los `t` s y cuánto le queda (0-1) antes de perderla. */
function onTrack(c, t) {
  const times = c?.times ?? [], i = times.findIndex((x) => t <= x);
  if (i < 0) return { medal: null, fill: 1 };
  const from = i ? times[i - 1] : 0;
  return { medal: ['oro', 'plata', 'bronce'][i], fill: 1 - (t - from) / (times[i] - from) };
}

export function createChallengeHud() {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.className = 'ch';
  el.innerHTML = '<div class="ch-text"></div><div class="ch-teach"></div><div class="ch-msg"></div>';
  const clockEl = document.createElement('div'); clockEl.className = 'ch-clock ready';
  clockEl.innerHTML = '<canvas></canvas><span class="ch-time">0.0</span>';
  const win = document.createElement('div'); win.className = 'ch-win';
  win.innerHTML = '<canvas></canvas><b></b><span></span><small></small>';
  const fade = document.createElement('div'); fade.className = 'ch-lost'; fade.innerHTML = '<span></span>';
  document.body.append(el, clockEl, win, fade);
  document.body.classList.add('ch-on');
  const [text, teach, msg] = el.children, [coin, time] = clockEl.children, [bigCoin, title, line, keys] = win.children;
  let drawn = '', drawnAt = -1;
  return {
    root: el,
    set({ state, time: t = 0, challenge, why, medal = null, best = false, record = null, next = null }) {
      text.textContent = challenge?.text ?? '';
      teach.textContent = challenge?.teaches ?? '';
      teach.style.opacity = state === 'ready' ? '.65' : '0';
      time.textContent = seconds(t);
      clockEl.className = `ch-clock ${state}`;
      const track = state === 'won' ? { medal, fill: 1 } : onTrack(challenge, t), key = `${track.medal}${Math.round(track.fill * 60)}`;
      if (key !== drawn || performance.now() - drawnAt > 500) { drawCoin(coin, CLOCK.COIN, track.medal, challenge?.metal, track.fill); drawn = key; drawnAt = performance.now(); }   // (el símbolo carga tarde: se repinta)
      msg.className = `ch-msg ${state}`;
      msg.textContent = '';
      if (state === 'lost') fade.firstChild.textContent = why ?? '';
      fade.classList.toggle('on', state === 'lost');
      if (state === 'won') {
        if (!win.classList.contains('on')) {
          drawCoin(bigCoin, WIN_COIN, medal, challenge?.metal);
          setTimeout(() => drawCoin(bigCoin, WIN_COIN, medal, challenge?.metal), 300);
        }
        win.classList.add('on');
        title.textContent = medal ? NAMES[medal] : 'Hecho';
        title.style.color = rgb(MEDAL_RGB[medal ?? 'none'][1]);
        line.innerHTML = `${seconds(t)} s${best ? ' · <span class="rec">¡récord!</span>' : record ? ` · mejor ${seconds(record.best)} s` : ''}`;
        keys.textContent = `8 otra vez · ${next ? 'Enter el siguiente' : 'Enter vuelve a Luthadel'}`;
      } else win.classList.remove('on');
    },
  };
}
