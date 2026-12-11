// F31: fijar un enemigo. El botón de fijar (por defecto la rueda del mouse; se elige en Escape → Opciones) fija al de pie
// más cercano al centro de la pantalla (a menos de 20 m y a la vista); otra vez pasa al siguiente hacia la derecha (y vuelve
// a empezar), y si no hay otro lo suelta. El de soltar es opcional (por defecto ninguno). Se suelta solo si cae,
// si pasa de 25 m o si se pierde de vista 2 s. El cuerpo lo mira (player.lockFace) y los golpes salen hacia él (melee.lockTarget).
// F34: la cámara lo lleva al centro de la pantalla (de lejos; de cerca solo gira hacia él) y cede mientras movés el mouse: si mirás
// de lleno a otro, el fijado pasa a ese. Al caer, pasa al que tengas más cerca de la mira. La marca la dibuja target-hud.js.
//   const lock = createLockOn({ player, camera, canvas, targets: () => soldados, hold: () => bool });
//   cada cuadro: lock.update(dt) antes de player.update(dt)
import * as THREE from 'three';
import { bodyUnder } from '../allomancy/aim.js';

const SELECT = 20, DROP = 25, LOST = 2, TURN = 7;
/** F34: s que la cámara cede tras mover el mouse y cuánto tira mientras tanto; a qué distancia (m) empieza a centrarlo del todo;
 *  hasta dónde inclina; y para pasar el fijado a otro: mirarlo a menos de ON y al fijado a más de OFF (rad, desde su borde). */
const YIELD = 0.35, SOFT_PULL = 0.12, CENTRE = [2, 5], TILT = [-0.9, 0.5], ON = 0.012, OFF = 0.1, NEXT = 14;

/** Los botones que se pueden elegir: teclas libres (código) y del mouse ('Mouse1' la rueda, 'Mouse3'/'Mouse4' los laterales). */
export const LOCK_BUTTONS = [['Rueda del mouse', 'Mouse1'], ['G', 'KeyG'], ['L', 'KeyL'], ['Lateral 2', 'Mouse4']];
/** Qué botón fija y cambia, y cuál suelta (null: ninguno). Se guardan en el navegador. (F32: el Lateral 1 es de la guardia y la J, de los stats (L69):
 *  si quedó guardado acá, vale el de fábrica.) */
export const lockSettings = {
  get lock() { const v = localStorage.getItem('mistvorn.lock'); return LOCK_BUTTONS.some(([, c]) => c === v) ? v : 'Mouse1'; },
  set lock(v) { localStorage.setItem('mistvorn.lock', v); },
  get release() { const v = localStorage.getItem('mistvorn.lockRelease'); return LOCK_BUTTONS.some(([, c]) => c === v) ? v : null; },
  set release(v) { localStorage.setItem('mistvorn.lockRelease', v ?? ''); },
  /** L88: ¿la cámara gira sola hacia el fijado? No por defecto: la mira es tuya (el cuerpo sí lo mira). */
  get follow() { return localStorage.getItem('mistvorn.lockCamara') === '1'; },
  set follow(v) { localStorage.setItem('mistvorn.lockCamara', v ? '1' : '0'); },
};

/** F32: la guardia y el parry (antes Ctrl, que el navegador usa para sus atajos): por defecto el Lateral 1 del mouse. */
export const BLOCK_BUTTONS = [['Lateral 1', 'Mouse3'], ['Lateral 2', 'Mouse4'], ['V', 'KeyV'], ['B', 'KeyB']];
export const blockSettings = {
  get button() { const v = localStorage.getItem('mistvorn.block'); return BLOCK_BUTTONS.some(([, c]) => c === v) ? v : 'Mouse3'; },
  set button(v) { localStorage.setItem('mistvorn.block', v); },
};

export function createLockOn({ player, camera, canvas, targets, hold = () => false }) {
  const ctl = player.ctl, look = player.look;
  const p = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), face = new THREE.Vector3();
  let target = null, lost = 0, busy = 0;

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
    /** F34: moved the mouse now (the checks have no mouse). */
    nudge() { busy = YIELD; },
    get target() { return target; },
    release() { target = null; lost = 0; player.lockFace = null; },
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
      busy = Math.max(busy - dt, 0);
      if (target.down) {   // (cayó: el siguiente cerca de la mira, para no soltar la pelea)
        const from = target.position;
        target = candidates().filter((c) => c.n.position.distanceTo(from) < NEXT).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]?.n ?? null;
        if (!target) return api.release();
      }
      if (!targets().includes(target) || target.position.distanceTo(ctl.position) > DROP) return api.release();   // (o lo sacaron del mundo)
      lost = visible(target, DROP) ? 0 : lost + dt;
      if (lost > LOST) return api.release();
      face.subVectors(target.position, ctl.position).setY(0);
      if (face.lengthSq() < 1e-4) return;
      player.lockFace = face.normalize();
      if (hold()) return;   // con un metal en la mano, la cámara es de la alomancia
      const around = busy > 0 ? candidates() : [];   // (before eye and dir: it uses them)
      eye.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir);
      if (busy > 0 && bodyUnder(eye, dir, target, p).off > OFF) {
        const other = around.find((c) => c.n !== target && bodyUnder(eye, dir, c.n, p).off < ON);
        if (other) { target = other.n; return; }
      }
      if (!lockSettings.follow) return;   // L88: la cámara no se mueve sola
      // how far the crosshair is from his chest; up close the shoulder camera would turn too much: there, from her to him
      p.set(target.position.x, target.position.y + (target.height ?? 1.8) * 0.65, target.position.z).sub(eye);
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), far = THREE.MathUtils.smoothstep(target.position.distanceTo(ctl.position), ...CENTRE);
      const turn = THREE.MathUtils.lerp(wrap(Math.atan2(-face.x, -face.z) - look.y), wrap(Math.atan2(-p.x, -p.z) - Math.atan2(-dir.x, -dir.z)), far);
      const tilt = Math.atan2(p.y, Math.hypot(p.x, p.z)) - Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
      const k = (1 - Math.exp(-TURN * dt)) * (busy > 0 ? SOFT_PULL : 1);
      look.y += turn * k;
      if (far > 0) look.x += (THREE.MathUtils.clamp(look.x + tilt, ...TILT) - look.x) * k * far;
    },
  };

  const playing = () => document.pointerLockElement === canvas;
  addEventListener('mousemove', (e) => { if (playing() && Math.abs(e.movementX) + Math.abs(e.movementY) > 1) busy = YIELD; });
  addEventListener('keydown', (e) => { if (!e.repeat && !e.ctrlKey && playing()) api.press(e.code); });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 1 || e.button > 2) { e.preventDefault(); if (playing()) api.press(`Mouse${e.button}`); } });
  addEventListener('mouseup', (e) => { if (e.button > 2) e.preventDefault(); });   // (los laterales no van para atrás en el navegador)
  return api;
}
