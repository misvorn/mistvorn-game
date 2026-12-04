// La mira de la alomancia: un punto al centro, un anillo sobre el metal que vas a agarrar (con su nombre, la distancia,
// qué pasa si lo agarrás y qué clic usar), un rombo chico sobre cada metal a tu alcance y, sin nada apuntado, un círculo
// donde pegaría la moneda (lleno si se clava al instante). HTML encima del lienzo; el azul es solo de la alomancia.
// I (o el panel de Escape) muestra u oculta el texto; se recuerda.
//   const hud = createTargetHud({ camera, steel, coins });   cada cuadro, después de player.update: hud.update()
import * as THREE from 'three';

const MAX_MARKS = 24;
const CSS = `
.th,.th *{position:fixed;pointer-events:none;z-index:4;font:600 12px system-ui,sans-serif}
.th [hidden]{display:none}
.th-dot{left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#f0e6d8;box-shadow:0 0 0 1px #000}
.th-ring{width:42px;height:42px;margin:-23px;border-radius:50%;border:2px solid #66b8ff;box-shadow:0 0 12px #66b8ff,inset 0 0 8px #66b8ff}
.th-ring.on{width:28px;height:28px;margin:-18px;border:4px solid #d6ecff}
.th-tag{white-space:pre;transform:translate(-50%,0);color:#e8f4ff;background:rgba(8,14,24,.82);padding:4px 8px;border-radius:4px;text-align:center;line-height:1.35}
.th-mark{width:7px;height:7px;margin:-5px;transform:rotate(45deg);border:1.5px solid #66b8ff;opacity:.75}
.th-coin{width:12px;height:12px;margin:-8px;border:2px dashed #ffd27a;border-radius:50%}
.th-coin.now{border-style:solid;background:rgba(255,210,122,.45)}`;

const NAMES = { fixed: 'Ancla', coin: 'Moneda', body: 'Pieza' };

export function createTargetHud({ camera, steel, coins }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'th';
  document.body.appendChild(root);
  const make = (name) => { const el = document.createElement('div'); el.className = name; el.hidden = true; root.appendChild(el); return el; };
  const dot = make('th-dot'), ring = make('th-ring'), tag = make('th-tag'), coin = make('th-coin');
  const marks = Array.from({ length: MAX_MARKS }, () => make('th-mark'));
  dot.hidden = false;
  const p = new THREE.Vector3();
  let showText = localStorage.getItem('mira.texto') !== '0';
  const setText = (v) => { showText = v; localStorage.setItem('mira.texto', v ? '1' : '0'); };
  addEventListener('keydown', (e) => { if (e.code === 'KeyI' && !e.repeat && !e.ctrlKey) setText(!showText); });

  /** Pone `el` sobre el punto del mundo; lo esconde si queda detrás de la cámara o fuera de pantalla. */
  function place(el, world, dy = 0) {
    p.copy(world).project(camera);
    const seen = p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
    el.hidden = !seen;
    if (seen) { el.style.left = `${(p.x + 1) / 2 * innerWidth}px`; el.style.top = `${(1 - p.y) / 2 * innerHeight + dy}px`; }
  }

  const label = (item) => (item.label && item.label !== item.kind ? item.label[0].toUpperCase() + item.label.slice(1) : NAMES[item.kind]);

  return {
    get text() { return showText; },
    set text(v) { setText(v); },
    update() {
      camera.updateMatrixWorld();
      const aim = steel.aimed;
      if (aim) {
        place(ring, aim.item.position);
        ring.classList.toggle('on', aim.gripping);
        if (!showText) tag.hidden = true; else place(tag, aim.item.position, -68);   // (arriba: abajo tapaba al personaje)
        const keys = aim.push && aim.pull ? 'clic izq: tirar · clic der: empujar' : `clic: ${aim.push ? 'empujar' : 'tirar'}`;
        const effect = aim.anchored ? 'te mueve a vos' : aim.item.kind === 'coin' ? 'sale ella' : 'se mueven los dos';
        const text = `${label(aim.item)} · ${Math.round(aim.distance)} m · ${effect}\n${keys}`;
        if (tag.textContent !== text) tag.textContent = text;
      } else ring.hidden = tag.hidden = true;
      const items = steel.reachable().filter((i) => i !== aim?.item);
      marks.forEach((m, i) => { if (i < items.length) place(m, items[i].position); else m.hidden = true; });
      const fall = aim ? null : coins.preview();
      if (fall) { place(coin, fall.point); coin.classList.toggle('now', fall.instant); } else coin.hidden = true;
    },
  };
}
