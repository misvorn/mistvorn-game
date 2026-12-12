// La mira (F34, rediseñada; Gabi 2026-12-12: sin los tres trazos, con el aro de las habilidades, .th-skill). El blanco (aim.js: el fijado o el
// más cerca de la mira) queda entre cuatro esquinas: hueso si es solo el de la mira, rojas si lo fijaste. El rombo chico marca dónde va a
// pegar la moneda, ya adelantado si él se mueve; si no llega, no está. Para los metales, un rombo del color del que lo puede
// agarrar (los dos, si podés empujar y tirar), una mota en los pocos más cercanos y, sin nada apuntado, un aro donde pegaría la moneda
// (lleno si se clava al instante). HTML encima del lienzo. El panel de Escape muestra u oculta el texto; se recuerda.
//   const hud = createTargetHud({ camera, steel, coins, aim });   cada cuadro, después de player.update: hud.update()
import * as THREE from 'three';
import { MIST } from '../allomancy/mist.js';
import { find } from '../progression/skill-tree.js';
import { NPC_EVENTS } from '../character/npc.js';
import { ZINC } from '../allomancy/zinc-skills.js';
import { BRASS } from '../allomancy/brass-skills.js';
import { TIN } from '../allomancy/tin-skills.js';
import { BRONZE } from '../allomancy/bronze-skills.js';
import { senseRange } from '../allomancy/steel-iron.js';
import { METALS, effectiveReach, FALLOFF_PLATEAU } from '../allomancy/metals.js';
import { STEEL as STEEL_SKILLS } from '../allomancy/steel-skills.js';

/** (Gabi, 2026-12-12) Las habilidades que van contra alguien y hasta dónde llegan (m; las mismas constantes que usa su lógica).
 *  El círculo del centro solo se pinta si el blanco apuntado está a rango de alguna; las que no apuntan (Escudo, Campo…) no. */
const RANGED = {
  steel_shotgun: () => STEEL_SKILLS.SHOTGUN.RANGE,   // (la Metralla sí; la Lluvia no: tiene su cono para apuntar)
  iron_claw: () => senseRange(1), iron_snatch: () => senseRange(1),
  tin_mark: () => TIN.MARK_RANGE,
  zinc_discord: () => ZINC.RANGE, zinc_contagion: () => ZINC.RANGE, zinc_burst: () => ZINC.RANGE,
  brass_calm: () => BRASS.RANGE, brass_dishearten: () => BRASS.RANGE, brass_yield: () => BRASS.RANGE,
  bronze_probe: () => BRONZE.PROBE_RANGE,
};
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
.th-o{left:50%;top:50%;width:15px;height:15px;margin:-7.5px;border-radius:50%;border:1.5px solid rgba(255,255,255,.78);box-sizing:border-box;filter:drop-shadow(0 0 1px rgba(0,0,0,.75))}
.th-warn{left:50%;top:50%;width:0;height:0}
.th-warn svg{position:absolute;left:-20px;top:-20px;width:40px;height:40px;overflow:visible;filter:drop-shadow(0 0 1px rgba(0,0,0,.8)) drop-shadow(0 0 4px var(--c))}
@keyframes th-glow{from{filter:drop-shadow(0 0 3px var(--c))}to{filter:drop-shadow(0 0 7px var(--c)) drop-shadow(0 0 12px var(--c))}}`;

const rgb = (metal) => `rgb(${MIST[metal].map((v) => Math.round(v * 255))})`;

const NAMES = { fixed: 'Ancla', coin: 'Moneda', body: 'Pieza' };

export function createTargetHud({ camera, steel, coins, aim = null, slots = null, progress = null, player = null, now = null }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'th';
  document.body.appendChild(root);
  const make = (name) => { const el = document.createElement('div'); el.className = name; el.hidden = true; root.appendChild(el); return el; };
  const dot = make('th-dot'), ring = make('th-ring'), tag = make('th-tag'), coin = make('th-coin'), hit = make('th-hit'), foe = make('th-foe'), lead = make('th-lead');
  // (Gabi, 2026-12-12: sin las tres pestañitas; el aro de las habilidades va debajo del punto)
  // (Gabi, 2026-12-12: la mira son tres círculos: el blanco vacío, adentro el relleno con el reloj de la habilidad y
  //  afuera el aviso: un arco del color del ataque, del lado de donde viene, para cubrirte, esquivar o contraatacar)
  const ring0 = make('th-o'); ring0.hidden = false;
  const skill = make('th-skill');   // (el círculo de adentro: tapa el punto de siempre)
  const warnBox = make('th-warn'); warnBox.hidden = false;
  const WARN_SPAN = 0.7, WARN_R = 15, MELEE_RANGE = 12, FIST = [1, 0.45, 0.32];
  const arc = `M ${(-WARN_R * Math.sin(WARN_SPAN)).toFixed(2)} ${(-WARN_R * Math.cos(WARN_SPAN)).toFixed(2)} A ${WARN_R} ${WARN_R} 0 0 1 ${(WARN_R * Math.sin(WARN_SPAN)).toFixed(2)} ${(-WARN_R * Math.cos(WARN_SPAN)).toFixed(2)}`;
  const warnEls = Array.from({ length: 6 }, () => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '-20 -20 40 40');
    s.innerHTML = `<path d="${arc}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`; s.style.display = 'none'; warnBox.appendChild(s); return s;
  });
  const warns = [];   // { from: () => Vector3, color, t0, hit (cuándo pega), end }
  const nowS = now ?? (() => performance.now() / 1000);   // (el tiempo del juego: con pausa o freno del golpe, el destello no se corre)
  const hex = (c) => `rgb(${c.map((v) => Math.round(v * 255))})`;
  const pos = () => player?.position ?? camera.position;
  /** Un aviso nuevo (el mismo atacante reemplaza el suyo). */
  const warn = (src, from, color, hitIn, life) => {
    const t = nowS(), old = warns.findIndex((w) => w.src === src);
    if (old >= 0) warns.splice(old, 1);
    warns.push({ src, from, color, t0: t, hit: t + hitIn, end: t + life });
    if (warns.length > warnEls.length) warns.shift();
  };
  NPC_EVENTS.on('attack:start', ({ npc, windup, active }) => {   // (de cerca: la carga del golpe; el arco crece hasta que pega)
    if (!npc?.position || npc.position.distanceTo(pos()) > MELEE_RANGE) return;
    const m = (npc.burning ?? []).find((x) => METALS[x] && x !== 'copper');
    warn(npc, () => npc.position, m === 'pewter' || !m ? FIST : METALS[m].color, windup, windup + (active ?? 0.2) + 0.25);
  });
  NPC_EVENTS.on('attack:cancel', ({ npc }) => { const i = warns.findIndex((w) => w.src === npc); if (i >= 0) warns.splice(i, 1); });
  NPC_EVENTS.on('attack:incoming', ({ npc, metal }) => { if (npc?.position) warn(npc, () => npc.position, METALS[metal]?.color ?? FIST, 0.5, 1.1); });
  const seenCoins = new WeakSet(), toMe = new THREE.Vector3();
  const watchCoins = () => {   // (las monedas de un enemigo que vienen hacia vos, de cerca: azul acero)
    for (const e of coins?.events ?? []) {
      if (e.type !== 'launch' || !e.coin.owner || seenCoins.has(e.coin)) continue;
      seenCoins.add(e.coin);
      const c = e.coin, at = c.pos.clone();
      toMe.subVectors(pos(), at);
      const d = toMe.length();
      if (d > 30 || toMe.normalize().dot(c.vel.clone().normalize()) < 0.85) continue;
      warn(c, () => at, METALS.steel.color, Math.min(d / Math.max(c.vel.length(), 1), 0.4), 0.7);
    }
  };
  const fwd = new THREE.Vector3(), to = new THREE.Vector3();
  const drawWarns = () => {
    watchCoins();
    const t = nowS();
    for (let i = warns.length - 1; i >= 0; i--) if (t >= warns[i].end) warns.splice(i, 1);
    camera.getWorldDirection(fwd).setY(0).normalize();
    warnEls.forEach((el, i) => {
      const w = warns[i];
      if (!w) { el.style.display = 'none'; return; }
      to.subVectors(w.from(), pos()).setY(0);
      const ang = Math.atan2(to.x * -fwd.z + to.z * fwd.x, to.x * fwd.x + to.z * fwd.z);
      const before = t < w.hit, k = before ? 0.35 + 0.65 * Math.min((t - w.t0) / Math.max(w.hit - w.t0, 0.05), 1) : Math.max(1 - (t - w.hit) / Math.max(w.end - w.hit, 0.05), 0);
      const pulse = before ? 1 : 1 + 0.25 * Math.sin((t - w.hit) * 30);
      el.style.display = '';
      el.style.setProperty('--c', hex(w.color));
      // (FG2: en el momento justo de esquivar o cubrirte, el arco destella en blanco)
      const flash = t >= w.hit - 0.2 && t < w.hit;   // (0,2 s: la ventana del parry, MELEE.PARRY_WINDOW)
      el.firstChild.setAttribute('stroke', flash ? '#fff' : hex(w.color));
      el.style.opacity = (flash ? 1 : k).toFixed(3);
      el.style.transform = `rotate(${ang}rad) scale(${(flash ? 1.35 : before ? 1.25 - 0.25 * k : pulse).toFixed(3)})`;
    });
  };
  let lastUsed = null;
  slots?.on('cast:start', ({ skill_id }) => { if (skill_id !== 'steel_combat_coin') lastUsed = skill_id; });
  const colorOf = (id) => METALS[find(id)?.metal]?.color ?? [0.6, 0.6, 0.6];
  /** Los colores de los metales de la barra que podés usar ya, en gajos (blanco si ninguno). */
  const usable = () => {
    const d = framed && !framed.down ? framed.position.distanceTo(pos()) : Infinity;
    const ready = progress && slots ? progress.slots.filter((id) => id && RANGED[id] && d <= RANGED[id]() && slots.has(id) && progress.skillLevel(id) >= 1 && slots.cooldown(id) <= 0) : [];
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
  let framed = null, coinGround = false, pushReach = false;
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
    // (Gabi, 2026-12-12: en el aire, el centro: azul si apuntás a un metal para empujarte a rango, blanco si el monedazo al suelo llega)
    const air = player?.ctl?.onFloor === false;
    // (sin nadie apuntado: dónde cae la moneda)
    const fall = !npc && air && coins?.held > 0 ? coins.preview() : null;
    // (Gabi, 2026-12-12: a rango de verdad: donde el empuje todavía tiene al menos media fuerza, no antes)
    const useful = (mass) => effectiveReach(mass, senseRange(1)) * (FALLOFF_PLATEAU + (1 - FALLOFF_PLATEAU) * 0.5);
    const metal = steel?.aimed;
    pushReach = air && !!metal?.push && metal.distance <= useful(metal.anchored ? 0 : metal.item.mass);   // (en el aire, un metal para empujarte: azul)
    coinGround = !pushReach && !!fall && fall.point.distanceTo(coins.chest(chest)) <= Math.min(useful(0), coins.COIN.SHOT_RANGE);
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
      drawWarns();   // (Gabi: el aviso de ataque, en el aro de afuera)
      const target = frame();   // (antes que el círculo del centro, así usa el blanco de este cuadro)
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
        // (Gabi, 2026-12-12: la moneda se da por hecho que siempre se puede tirar: no pinta el círculo de azul)
        // (Gabi, 2026-12-12: solo las que van contra alguien y con el blanco a rango; si no, el círculo queda apagado)
        const d = framed && !framed.down ? framed.position.distanceTo(pos()) : Infinity;
        const bar = progress.slots.filter((id) => id && RANGED[id] && slots.has(id) && progress.skillLevel(id) >= 1 && d <= RANGED[id]());
        let id = bar.find((i) => slots.active(i)), mode = id ? 'channel' : '';
        if (!id && lastUsed && bar.includes(lastUsed) && slots.cooldown(lastUsed) > 0) { id = lastUsed; mode = 'cd'; }   // (Gabi, G25: la que usaste, con su reloj, antes que las otras listas)
        if (!id) { const ready = bar.filter((i) => slots.cooldown(i) <= 0); id = ready.includes(lastUsed) ? lastUsed : ready[0]; mode = id ? 'ready' : ''; }
        if (!id && bar.length) { id = bar.includes(lastUsed) ? lastUsed : bar[0]; mode = 'cd'; }   // (a rango pero recargando: el reloj)
        const col = id ? colorOf(id) : [0.6, 0.6, 0.6];
        skill.style.setProperty('--c', `rgb(${col.map((v) => Math.round(v * 255))})`);
        skill.style.setProperty('--k', mode === 'cd' ? (1 - slots.cooldown(id)).toFixed(3) : '1');
        if (pushReach || coinGround) { mode = 'ready'; skill.style.setProperty('--c', pushReach ? '#59a0ff' : '#fff'); skill.style.setProperty('--k', '1'); }   // (Gabi: en el aire, blanco si el monedazo llega al suelo para seguir volando; la moneda contra enemigos no pinta)
        const cls = `th-skill ${mode}`;
        if (skill.className !== cls) skill.className = cls;
      }
      const metal = steel.aimed;
      ring.hidden = true;   // (Gabi, 2026-12-12: sin el rombo azul del metal apuntado ni los chiquitos de los demás)
      if (metal) {
        ring.classList.toggle('on', metal.gripping);
        // the colour of the power that can take it; both burning, both colours swirl
        ring.style.setProperty('--c', rgb(metal.pull ? 'iron' : 'steel'));
        ring.style.setProperty('--d', rgb(metal.push ? 'steel' : 'iron'));
        if (!showText) tag.hidden = true; else place(tag, metal.item.position, -68);   // (arriba: abajo tapaba al personaje)
        const keys = [metal.push && 'Q: empujar', metal.pull && 'E: tirar'].filter(Boolean).join(' · ');
        const effect = metal.anchored ? 'te mueve a vos' : metal.item.kind === 'coin' ? 'sale ella' : 'se mueven los dos';
        const text = `${label(metal.item)} · ${Math.round(metal.distance)} m · ${effect}\n${keys}`;
        if (tag.textContent !== text) tag.textContent = text;
      } else tag.hidden = true;
      for (const m of marks) m.hidden = true;   // (Gabi, 2026-12-12: sin los rombos de los metales al alcance)
      const fall = metal || target || !smart ? null : coins.preview();
      if (fall) { place(coin, fall.point); coin.classList.toggle('now', fall.instant); } else coin.hidden = true;
    },
  };
}
