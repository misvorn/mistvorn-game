// La mira (F34, rediseñada; Gabi 2026-12-12: sin los tres trazos, con el aro de las habilidades, .th-skill). El blanco (aim.js: el fijado o el
// más cerca de la mira) queda entre cuatro esquinas: hueso si es solo el de la mira, rojas si lo fijaste. El rombo chico marca dónde va a
// pegar la moneda, ya adelantado si él se mueve; si no llega, no está. Para los metales, un rombo del color del que lo puede
// agarrar (los dos, si podés empujar y tirar), una mota en los pocos más cercanos y, sin nada apuntado, un aro donde pegaría la moneda
// (lleno si se clava al instante). HTML encima del lienzo. El panel de Escape muestra u oculta el texto; se recuerda.
//   const hud = createTargetHud({ camera, steel, coins, aim });   cada cuadro, después de player.update: hud.update()
import * as THREE from 'three';
import { MIST } from '../allomancy/mist.js';
import { METALS } from '../allomancy/metals.js';
import { find } from '../progression/skill-tree.js';

const MAX_MARKS = 6;   // the nearest few, barely there: only what you aim at stands out
const CSS = `
.th,.th *{position:fixed;pointer-events:none;z-index:4;font:600 12px system-ui,sans-serif}
.th [hidden]{display:none}
.th-dot{left:50%;top:50%;width:0;height:0;--gap:11px;--c:#efe6d6;opacity:.6;transition:opacity .12s}
.th-dot::before{content:'';position:absolute;left:-1.5px;top:-1.5px;width:3px;height:3px;border-radius:50%;background:var(--c);box-shadow:0 0 0 1px rgba(0,0,0,.65)}
.th-dot i{position:absolute;left:-1px;top:-8px;width:2px;height:8px;background:linear-gradient(var(--c),transparent);box-shadow:0 0 0 1px rgba(0,0,0,.28);transform-origin:1px 8px;transition:transform .12s ease-out}
.th-dot i:nth-child(1){transform:rotate(180deg) translateY(calc(-1*var(--gap)))}
.th-dot i:nth-child(2){transform:rotate(60deg) translateY(calc(-1*var(--gap)))}
.th-dot i:nth-child(3){transform:rotate(-60deg) translateY(calc(-1*var(--gap)))}
.th-dot.on{--gap:5px;opacity:1}   /* (Gabi, 2026-12-12: blanco, no amarillo) */
.th-dot.held{--gap:5px;--c:#ff8f74;opacity:.85}
.th-foe{--c:rgba(239,226,200,.72);--w:1.5px;--l:9px;border-radius:1px;filter:drop-shadow(0 0 1px #000);
  background:linear-gradient(var(--c) 0 0) 0 0/var(--l) var(--w),linear-gradient(var(--c) 0 0) 0 0/var(--w) var(--l),linear-gradient(var(--c) 0 0) 100% 0/var(--l) var(--w),linear-gradient(var(--c) 0 0) 100% 0/var(--w) var(--l),
    linear-gradient(var(--c) 0 0) 0 100%/var(--l) var(--w),linear-gradient(var(--c) 0 0) 0 100%/var(--w) var(--l),linear-gradient(var(--c) 0 0) 100% 100%/var(--l) var(--w),linear-gradient(var(--c) 0 0) 100% 100%/var(--w) var(--l);
  background-repeat:no-repeat}
.th-foe.held{--c:#f2573f;--w:2.5px;--l:13px;animation:th-lock .2s ease-out}
@keyframes th-lock{from{transform:scale(1.45);opacity:0}to{transform:none;opacity:1}}
.th-lead{width:9px;height:9px;margin:-4.5px;transform:rotate(45deg);padding:1.5px;box-sizing:border-box;--g:#fff;background:var(--g);filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 3px rgba(0,0,0,.5));
  -webkit-mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}   /* (Gabi: del color de los metales que podés usar; varios, en gajos) */
.th-ring{width:24px;height:24px;margin:-12px;--c:#59a0ff;--d:#59a0ff;transform:rotate(45deg);filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 5px var(--c));
  background:linear-gradient(135deg,var(--c) 50%,var(--d) 50%);-webkit-mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);padding:2px;
  transition:width .1s,height .1s,margin .1s}
.th-ring.on{width:14px;height:14px;margin:-7px;padding:3px}
.th-tag{white-space:pre;transform:translate(-50%,0);color:#e8f4ff;background:rgba(8,14,24,.62);padding:4px 8px;border-radius:4px;text-align:center;line-height:1.35}
.th-mark{width:5px;height:5px;margin:-2.5px;transform:rotate(45deg);background:var(--c,#59a0ff);opacity:.4;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.th-coin{width:14px;height:14px;margin:-7px;border-radius:50%;border:1.5px solid rgba(255,255,255,.7);box-shadow:0 0 0 1px rgba(0,0,0,.45),inset 0 0 0 1px rgba(0,0,0,.35)}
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
.th-coin.now{background:radial-gradient(closest-side,#fff 45%,transparent 50%)}
/* (Gabi, 2026-12-12) El círculo de adentro (el aro de afuera es el de la moneda): del color del metal de la que podés usar (de las de
   la barra); al usarla, un relojito de su recarga; canalizando (la tecla apretada), brilla. Apagado si no hay ninguna lista. */
.th-skill{left:50%;top:50%;width:7px;height:7px;margin:-3.5px;border-radius:50%;--c:#999;--k:1;opacity:.3;transition:opacity .15s,transform .15s;
  background:conic-gradient(var(--c) calc(var(--k) * 360deg),rgba(255,255,255,.16) 0);box-shadow:0 0 0 1px rgba(0,0,0,.55)}
.th-skill.ready{opacity:.95;filter:drop-shadow(0 0 2px var(--c))}
.th-skill.cd{opacity:.85}
.th-skill.channel{opacity:1;transform:scale(1.35);animation:th-glow .55s ease-in-out infinite alternate}
@keyframes th-glow{from{filter:drop-shadow(0 0 3px var(--c))}to{filter:drop-shadow(0 0 7px var(--c)) drop-shadow(0 0 12px var(--c))}}`;

const rgb = (metal) => `rgb(${MIST[metal].map((v) => Math.round(v * 255))})`;

const NAMES = { fixed: 'Ancla', coin: 'Moneda', body: 'Pieza' };

export function createTargetHud({ camera, steel, coins, aim = null, slots = null, progress = null }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'th';
  document.body.appendChild(root);
  const make = (name) => { const el = document.createElement('div'); el.className = name; el.hidden = true; root.appendChild(el); return el; };
  const dot = make('th-dot'), ring = make('th-ring'), tag = make('th-tag'), coin = make('th-coin'), hit = make('th-hit'), foe = make('th-foe'), lead = make('th-lead');
  // (Gabi, 2026-12-12: sin las tres pestañitas; el aro de las habilidades va debajo del punto)
  const skill = make('th-skill');   // (el círculo de adentro: tapa el punto de siempre)
  let lastUsed = null;
  slots?.on('cast:start', ({ skill_id }) => { if (skill_id !== 'steel_combat_coin') lastUsed = skill_id; });
  const colorOf = (id) => METALS[find(id)?.metal]?.color ?? [0.6, 0.6, 0.6];
  /** Los colores de los metales de la barra que podés usar ya, en gajos (blanco si ninguno). */
  const usable = () => {
    const ready = progress && slots ? progress.slots.filter((id) => id && slots.has(id) && progress.skillLevel(id) >= 1 && slots.cooldown(id) <= 0) : [];
    const cols = [...new Set(ready.map((id) => find(id)?.metal).filter((m) => METALS[m]))].map((m) => `rgb(${METALS[m].color.map((v) => Math.round(v * 255))})`);
    if (!cols.length) return '#fff';
    if (cols.length === 1) return cols[0];
    return `conic-gradient(${cols.map((c, i) => `${c} ${(i / cols.length) * 360}deg ${((i + 1) / cols.length) * 360}deg`).join(',')})`;
  };
  hit.hidden = false;
  const claw = make('th-claw'), timer = make('th-timer');
  let clawState = null, timerState = null;
  const marks = Array.from({ length: MAX_MARKS }, () => make('th-mark'));
  dot.hidden = false;
  const p = new THREE.Vector3();
  let hitMarks = 0;
  let smart = localStorage.getItem('mira.inteligente') === '1';   // (Gabi, 2026-12-12: la mira inteligente, el aro y el rombo de la moneda, solo si la prendés en Escape)
  let showText = localStorage.getItem('mira.texto') === '1';   // G12: sin texto salvo que se pida en Escape (Gabi no lo quería)
  const setText = (v) => { showText = v; localStorage.setItem('mira.texto', v ? '1' : '0'); };

  /** Pone `el` sobre el punto del mundo; lo esconde si queda detrás de la cámara o fuera de pantalla. */
  function place(el, world, dy = 0) {
    p.copy(world).project(camera);
    const seen = p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
    el.hidden = !seen;
    if (seen) { el.style.left = `${(p.x + 1) / 2 * innerWidth}px`; el.style.top = `${(1 - p.y) / 2 * innerHeight + dy}px`; }
  }

  const head = new THREE.Vector3(), chest = new THREE.Vector3();
  let framed = null;
  /** The four corners around the target and where the coin will land on him. */
  function frame() {
    const npc = aim?.update() ?? null, held = !!npc && aim.locked;
    let shown = false;
    if (npc) {
      p.copy(npc.position).project(camera);
      head.copy(npc.position).setY(npc.position.y + (npc.height ?? 1.8) + 0.12).project(camera);
      if ((shown = p.z < 1 && Math.abs(head.x) < 1.1 && Math.abs(p.x) < 1.1)) {
        const y0 = (1 - head.y) / 2 * innerHeight, h = Math.max((1 - p.y) / 2 * innerHeight - y0, 26), w = Math.max(h * 0.5, 22);
        Object.assign(foe.style, { left: `${(p.x + 1) / 2 * innerWidth - w / 2}px`, top: `${y0}px`, width: `${w}px`, height: `${h}px` });
      }
    }
    foe.hidden = !shown;
    if (npc !== framed) { foe.classList.remove('held'); void foe.offsetWidth; framed = npc; }   // (the corners close again on the new one)
    foe.classList.toggle('held', held);
    const start = npc && coins?.held > 0 ? coins.chest(chest) : null, shot = start && aim.shot(start);
    const lands = !!shot && shot.point.distanceTo(start) <= coins.COIN.SHOT_RANGE;
    if (lands && smart) { place(lead, shot.point); lead.style.setProperty('--g', usable()); } else lead.hidden = true;
    dot.classList.toggle('on', lands && !held); dot.classList.toggle('held', held);
    return npc;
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
    get smart() { return smart; },
    set smart(v) { smart = v; localStorage.setItem('mira.inteligente', v ? '1' : '0'); },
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
      skill.hidden = dot.hidden;   // (con la Garra o un reloj, una sola mira)
      if (slots && progress && !skill.hidden) {
        const bar = progress.slots.filter((id) => id && slots.has(id) && progress.skillLevel(id) >= 1);
        let id = bar.find((i) => slots.active(i)), mode = id ? 'channel' : '';
        if (!id && lastUsed && slots.cooldown(lastUsed) > 0) { id = lastUsed; mode = 'cd'; }
        if (!id) { const ready = bar.filter((i) => slots.cooldown(i) <= 0); id = ready.includes(lastUsed) ? lastUsed : ready[0]; mode = id ? 'ready' : ''; }
        const col = id ? colorOf(id) : [0.6, 0.6, 0.6];
        skill.style.setProperty('--c', `rgb(${col.map((v) => Math.round(v * 255))})`);
        skill.style.setProperty('--k', mode === 'cd' ? (1 - slots.cooldown(id)).toFixed(3) : '1');
        const cls = `th-skill ${mode}`;
        if (skill.className !== cls) skill.className = cls;
      }
      const target = frame(), metal = steel.aimed;
      if (metal) {
        place(ring, metal.item.position);
        ring.classList.toggle('on', metal.gripping);
        // the colour of the power that can take it; both burning, both colours swirl
        ring.style.setProperty('--c', rgb(metal.pull ? 'iron' : 'steel'));
        ring.style.setProperty('--d', rgb(metal.push ? 'steel' : 'iron'));
        if (!showText) tag.hidden = true; else place(tag, metal.item.position, -68);   // (arriba: abajo tapaba al personaje)
        const keys = [metal.push && 'Q: empujar', metal.pull && 'E: tirar'].filter(Boolean).join(' · ');
        const effect = metal.anchored ? 'te mueve a vos' : metal.item.kind === 'coin' ? 'sale ella' : 'se mueven los dos';
        const text = `${label(metal.item)} · ${Math.round(metal.distance)} m · ${effect}\n${keys}`;
        if (tag.textContent !== text) tag.textContent = text;
      } else ring.hidden = tag.hidden = true;
      // (only the nearest few others, in the colour of what is burning)
      const items = steel.reachable().filter((i) => i !== metal?.item)
        .sort((a, b) => a.position.distanceToSquared(camera.position) - b.position.distanceToSquared(camera.position));
      const burning = rgb(metal && !metal.push ? 'iron' : 'steel');
      marks.forEach((m, i) => {
        if (i >= items.length || metal?.gripping) { m.hidden = true; return; }   // holding one: nothing else
        place(m, items[i].position);
        m.style.setProperty('--c', burning);
      });
      const fall = metal || target || !smart ? null : coins.preview();
      if (fall) { place(coin, fall.point); coin.classList.toggle('now', fall.instant); } else coin.hidden = true;
    },
  };
}
