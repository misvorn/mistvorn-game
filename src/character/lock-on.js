// F31: fijar un enemigo. El botón de fijar (por defecto la rueda del mouse; se elige en Escape → Opciones) fija al de pie
// más cercano al centro de la pantalla (a menos de 20 m y a la vista); otra vez pasa al siguiente hacia la derecha (y vuelve
// a empezar), y si no hay otro lo suelta. El de soltar es opcional (por defecto ninguno). Se suelta solo si cae,
// si pasa de 25 m o si se pierde de vista 2 s. La cámara gira despacio hacia él (la mira manda: se puede mover), el cuerpo
// lo mira (player.lockFace) y los golpes salen hacia él (melee.lockTarget). La marca es un triángulo rojo, no la mira de metales.
//   const lock = createLockOn({ player, camera, canvas, targets: () => soldados, hold: () => bool });
//   cada cuadro: lock.update(dt) antes de player.update(dt), y lock.mark() después (cámara ya puesta)
import * as THREE from 'three';

const SELECT = 20, DROP = 25, LOST = 2, TURN = 6;
const CSS = '.lock-on{position:fixed;z-index:4;pointer-events:none;width:0;height:0;border:9px solid transparent;border-top:15px solid #e0463c;border-bottom:0;margin:-15px 0 0 -9px;filter:drop-shadow(0 0 2px #000)}';

/** Los botones que se pueden elegir: teclas libres (código) y del mouse ('Mouse1' la rueda, 'Mouse3'/'Mouse4' los laterales). */
export const LOCK_BUTTONS = [['Rueda del mouse', 'Mouse1'], ['G', 'KeyG'], ['L', 'KeyL'], ['Lateral 2', 'Mouse4']];
/** Qué botón fija y cambia, y cuál suelta (null: ninguno). Se guardan en el navegador. (F32: el Lateral 1 es de la guardia y la J, de los stats (L69):
 *  si quedó guardado acá, vale el de fábrica.) */
export const lockSettings = {
  get lock() { const v = localStorage.getItem('mistvorn.lock'); return LOCK_BUTTONS.some(([, c]) => c === v) ? v : 'Mouse1'; },
  set lock(v) { localStorage.setItem('mistvorn.lock', v); },
  get release() { const v = localStorage.getItem('mistvorn.lockRelease'); return LOCK_BUTTONS.some(([, c]) => c === v) ? v : null; },
  set release(v) { localStorage.setItem('mistvorn.lockRelease', v ?? ''); },
};

/** F32: la guardia y el parry (antes Ctrl, que el navegador usa para sus atajos): por defecto el Lateral 1 del mouse. */
export const BLOCK_BUTTONS = [['Lateral 1', 'Mouse3'], ['Lateral 2', 'Mouse4'], ['V', 'KeyV'], ['B', 'KeyB']];
export const blockSettings = {
  get button() { const v = localStorage.getItem('mistvorn.block'); return BLOCK_BUTTONS.some(([, c]) => c === v) ? v : 'Mouse3'; },
  set button(v) { localStorage.setItem('mistvorn.block', v); },
};

export function createLockOn({ player, camera, canvas, targets, hold = () => false }) {
  const ctl = player.ctl, look = player.look;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.className = 'lock-on';
  el.hidden = true;
  document.body.appendChild(el);
  const p = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), face = new THREE.Vector3();
  let target = null, lost = 0;

  /** A la vista: en rango y sin una pared en el medio (ojos a pecho). */
  function visible(npc, range) {
    eye.set(ctl.position.x, ctl.position.y + 1.6, ctl.position.z);
    dir.set(npc.position.x, npc.position.y + 1.2, npc.position.z).sub(eye);
    const d = dir.length();
    return d <= range && !(d > 0.5 && ctl.cast(eye, dir.normalize(), d - 0.5));
  }

  /** Los enemigos de pie que se pueden fijar, con su lugar en la pantalla (x, y en -1..1). */
  function candidates() {
    camera.updateMatrixWorld();
    const out = [];
    for (const n of targets()) {
      if (n.down || !visible(n, SELECT)) continue;
      p.set(n.position.x, n.position.y + 1.2, n.position.z).project(camera);
      if (p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1) out.push({ n, x: p.x, y: p.y });
    }
    return out;
  }

  const api = {
    get target() { return target; },
    release() { target = null; lost = 0; el.hidden = true; player.lockFace = null; },
    /** Sin fijado, fija al más cercano al centro; fijado, pasa al siguiente hacia la derecha (o al primero de la izquierda);
     *  si no hay otro, lo suelta. */
    next() {
      const all = candidates();
      if (!target) {
        let best = null;
        for (const c of all) if (!best || Math.hypot(c.x, c.y) < Math.hypot(best.x, best.y)) best = c;
        if (best) { target = best.n; lost = 0; }
        return;
      }
      camera.updateMatrixWorld();
      const x0 = p.set(target.position.x, target.position.y + 1.2, target.position.z).project(camera).x;
      const others = all.filter((c) => c.n !== target).sort((a, b) => a.x - b.x);
      const pick = others.find((c) => c.x > x0) ?? others[0];
      if (!pick) return api.release();
      target = pick.n; lost = 0;
    },
    /** Un botón apretado ('KeyG', 'Mouse1'…): fijar/cambiar o soltar, según lockSettings. */
    press(button) {
      if (button === lockSettings.release && target) return api.release();
      if (button === lockSettings.lock) api.next();
    },
    update(dt) {
      if (!target) return;
      if (target.down || !targets().includes(target) || target.position.distanceTo(ctl.position) > DROP) return api.release();   // (o lo sacaron del mundo)
      lost = visible(target, DROP) ? 0 : lost + dt;
      if (lost > LOST) return api.release();
      face.subVectors(target.position, ctl.position).setY(0);
      if (face.lengthSq() < 1e-4) return;
      player.lockFace = face.normalize();
      if (hold()) return;   // con un metal en la mano, la cámara es de la alomancia
      const want = Math.atan2(-face.x, -face.z);
      look.y += Math.atan2(Math.sin(want - look.y), Math.cos(want - look.y)) * (1 - Math.exp(-TURN * dt));
    },
    mark() {
      if (!target) return;
      camera.updateMatrixWorld();
      p.set(target.position.x, target.position.y + (target.height ?? 1.8) + 0.4, target.position.z).project(camera);
      const seen = p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
      el.hidden = !seen;
      if (seen) { el.style.left = `${(p.x + 1) / 2 * innerWidth}px`; el.style.top = `${(1 - p.y) / 2 * innerHeight}px`; }
    },
  };

  const playing = () => document.pointerLockElement === canvas;
  addEventListener('keydown', (e) => { if (!e.repeat && !e.ctrlKey && playing()) api.press(e.code); });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 1 || e.button > 2) { e.preventDefault(); if (playing()) api.press(`Mouse${e.button}`); } });
  addEventListener('mouseup', (e) => { if (e.button > 2) e.preventDefault(); });   // (los laterales no van para atrás en el navegador)
  return api;
}
