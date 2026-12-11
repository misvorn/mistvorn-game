// La mira de la alomancia: un punto al centro, un anillo de bruma sobre el metal que vas a agarrar (con su nombre, la distancia,
// qué pasa si lo agarrás y qué tecla usar), una mota tenue sobre los pocos metales más cercanos y, sin nada apuntado, un círculo
// donde pegaría la moneda (lleno si se clava al instante). HTML encima del lienzo; el color es el del metal que lo puede agarrar.
// El panel de Escape muestra u oculta el texto (la I quedó para el inventario, L20); se recuerda.
//   const hud = createTargetHud({ camera, steel, coins });   cada cuadro, después de player.update: hud.update()
import * as THREE from 'three';
import { MIST } from '../allomancy/mist.js';

const MAX_MARKS = 6;   // the nearest few, barely there: only what you aim at stands out
const CSS = `
.th,.th *{position:fixed;pointer-events:none;z-index:4;font:600 12px system-ui,sans-serif}
.th [hidden]{display:none}
.th-dot{left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#f0e6d8;box-shadow:0 0 0 1px #000}
.th-ring{width:54px;height:54px;margin:-27px;border-radius:50%;--c:#59a0ff;--d:#59a0ff;opacity:.56;box-shadow:0 0 12px 4px rgba(10,14,22,.22),inset 0 0 12px rgba(10,14,22,.22)}
.th-ring::before,.th-ring::after{content:'';position:absolute;inset:0;border-radius:50%;filter:blur(2px);
  -webkit-mask:radial-gradient(closest-side,transparent 45%,#000 70%,transparent 100%);mask:radial-gradient(closest-side,transparent 45%,#000 70%,transparent 100%);
  background:conic-gradient(var(--c),transparent 22%,var(--d) 50%,transparent 72%,var(--c));animation:th-mist 3.2s linear infinite}
.th-ring::after{inset:4px;filter:blur(4px);animation:th-mist 5s linear infinite reverse}
.th-ring.on{width:42px;height:42px;margin:-21px;opacity:.7}   /* G12: el anillo un 30 % más tenue */
@keyframes th-mist{to{transform:rotate(360deg)}}
.th-tag{white-space:pre;transform:translate(-50%,0);color:#e8f4ff;background:rgba(8,14,24,.62);padding:4px 8px;border-radius:4px;text-align:center;line-height:1.35}
.th-mark{width:12px;height:12px;margin:-6px;border-radius:50%;background:radial-gradient(closest-side,var(--c,#59a0ff),transparent);opacity:.45}
.th-coin{width:22px;height:22px;margin:-11px;border-radius:50%;background:radial-gradient(closest-side,transparent 30%,rgba(255,210,122,.65) 62%,transparent);opacity:.7}
/* LG4: el reloj de una habilidad (Arrebatar y las que vengan) es la misma mira del centro: la línea del círculo se va
   vaciando (--k de 1 a 0) con el punto adentro; late en los avisos. Mientras corre, no hay otra mira. */
.th-timer{left:50%;top:50%;width:18px;height:18px;margin:-9px;border-radius:50%;--k:1;filter:drop-shadow(0 0 1px rgba(0,0,0,.6));transition:transform .06s}
.th-timer::before{content:'';position:absolute;inset:0;border-radius:50%;background:conic-gradient(#fff calc(var(--k) * 360deg),rgba(255,255,255,.18) 0);
  -webkit-mask:radial-gradient(closest-side,transparent calc(100% - 1.5px),#000 calc(100% - 1px));mask:radial-gradient(closest-side,transparent calc(100% - 1.5px),#000 calc(100% - 1px))}
.th-timer::after{content:'';position:absolute;inset:4.5px;border-radius:50%;background:#fff}
.th-timer.warn{transform:scale(1.3)}
/* LG4: la mira de la Garra lista: un círculo de línea fina; si hay a quién agarrar, un punto blanco adentro con un anillo
   vacío 3 veces más ancho que la línea entre los dos */
.th-claw{left:50%;top:50%;width:18px;height:18px;margin:-9px;border-radius:50%;border:1.5px solid #fff;box-sizing:border-box;filter:drop-shadow(0 0 1px rgba(0,0,0,.6))}
.th-claw.full::after{content:'';position:absolute;inset:4.5px;border-radius:50%;background:#fff}
.th-hit{left:50%;top:50%;width:22px;height:22px;margin:-11px;--h:#fff;opacity:0}
.th-hit::before,.th-hit::after{content:'';position:absolute;inset:0;background:linear-gradient(45deg,transparent 46%,var(--h) 46% 54%,transparent 54%),linear-gradient(-45deg,transparent 46%,var(--h) 46% 54%,transparent 54%);
  -webkit-mask:radial-gradient(closest-side,transparent 42%,#000 44%);mask:radial-gradient(closest-side,transparent 42%,#000 44%);filter:drop-shadow(0 0 1px #000)}
.th-hit.kill{--h:#ff6a55}
.th-hit.on{animation:th-hit var(--t,.12s) ease-out}
@keyframes th-hit{from{opacity:1;transform:scale(1.25)}to{opacity:0;transform:scale(.9)}}
.th-coin.now{background:radial-gradient(closest-side,rgba(255,210,122,.9),rgba(255,210,122,.4) 55%,transparent);opacity:1}`;

const rgb = (metal) => `rgb(${MIST[metal].map((v) => Math.round(v * 255))})`;

const NAMES = { fixed: 'Ancla', coin: 'Moneda', body: 'Pieza' };

export function createTargetHud({ camera, steel, coins }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'th';
  document.body.appendChild(root);
  const make = (name) => { const el = document.createElement('div'); el.className = name; el.hidden = true; root.appendChild(el); return el; };
  const dot = make('th-dot'), ring = make('th-ring'), tag = make('th-tag'), coin = make('th-coin'), hit = make('th-hit');
  hit.hidden = false;
  const claw = make('th-claw'), timer = make('th-timer');
  let clawState = null, timerState = null;
  const marks = Array.from({ length: MAX_MARKS }, () => make('th-mark'));
  dot.hidden = false;
  const p = new THREE.Vector3();
  let hitMarks = 0;
  let showText = localStorage.getItem('mira.texto') === '1';   // G12: sin texto salvo que se pida en Escape (Gabi no lo quería)
  const setText = (v) => { showText = v; localStorage.setItem('mira.texto', v ? '1' : '0'); };

  /** Pone `el` sobre el punto del mundo; lo esconde si queda detrás de la cámara o fuera de pantalla. */
  function place(el, world, dy = 0) {
    p.copy(world).project(camera);
    const seen = p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
    el.hidden = !seen;
    if (seen) { el.style.left = `${(p.x + 1) / 2 * innerWidth}px`; el.style.top = `${(1 - p.y) / 2 * innerHeight + dy}px`; }
  }

  const label = (item) => (item.label && item.label !== item.kind ? item.label[0].toUpperCase() + item.label.slice(1) : NAMES[item.kind]);

  return {
    /** F32: a hit marker at the centre for `s` seconds (white; red-ish when it kills). */
    hitMark(kill = false, s = 0.12) {
      hit.classList.remove('on'); void hit.offsetWidth;   // (restarts the animation)
      hit.classList.toggle('kill', kill); hit.style.setProperty('--t', `${s}s`); hit.classList.add('on');
      hitMarks++;
    },
    get hitMarks() { return hitMarks; },
    /** LG4: () => null (sin mira de Garra), false (vacía) o true (llena). */
    set claw(f) { clawState = f; },
    /** LG4: () => null (sin temporizador) o { k: 1 → 0, warn }. */
    set timer(f) { timerState = f; },
    get text() { return showText; },
    set text(v) { setText(v); },
    update() {
      camera.updateMatrixWorld();
      const c = clawState?.() ?? null;
      claw.hidden = c === null;
      dot.hidden = c !== null;   // (con la mira de la Garra, el punto de siempre sobra)
      const tm = timerState?.() ?? null;
      timer.hidden = !tm;
      if (tm) claw.hidden = dot.hidden = true;   // (una sola mira: el reloj)
      if (tm) { timer.style.setProperty('--k', tm.k.toFixed(3)); timer.classList.toggle('warn', tm.warn); }
      if (c !== null) claw.classList.toggle('full', c);
      const aim = steel.aimed;
      if (aim) {
        place(ring, aim.item.position);
        ring.classList.toggle('on', aim.gripping);
        // the colour of the power that can take it; both burning, both colours swirl
        ring.style.setProperty('--c', rgb(aim.pull ? 'iron' : 'steel'));
        ring.style.setProperty('--d', rgb(aim.push ? 'steel' : 'iron'));
        if (!showText) tag.hidden = true; else place(tag, aim.item.position, -68);   // (arriba: abajo tapaba al personaje)
        const keys = [aim.push && 'Q: empujar', aim.pull && 'E: tirar'].filter(Boolean).join(' · ');
        const effect = aim.anchored ? 'te mueve a vos' : aim.item.kind === 'coin' ? 'sale ella' : 'se mueven los dos';
        const text = `${label(aim.item)} · ${Math.round(aim.distance)} m · ${effect}\n${keys}`;
        if (tag.textContent !== text) tag.textContent = text;
      } else ring.hidden = tag.hidden = true;
      // (only the nearest few others, in the colour of what is burning)
      const items = steel.reachable().filter((i) => i !== aim?.item)
        .sort((a, b) => a.position.distanceToSquared(camera.position) - b.position.distanceToSquared(camera.position));
      const burning = rgb(aim && !aim.push ? 'iron' : 'steel');
      marks.forEach((m, i) => {
        if (i >= items.length || aim?.gripping) { m.hidden = true; return; }   // holding one: nothing else
        place(m, items[i].position);
        m.style.setProperty('--c', burning);
      });
      const fall = aim ? null : coins.preview();
      if (fall) { place(coin, fall.point); coin.classList.toggle('now', fall.instant); } else coin.hidden = true;
    },
  };
}
