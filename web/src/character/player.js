// El jugador: el monigote (stickman.js) llevado por la cápsula (controller.js), con la cámara en tercera persona de
// player.gd: sobre el hombro derecho, a 3,8 m, que se acerca si algo se interpone y vuelve despacio.
// Clic en la pantalla para mirar con el mouse (Esc suelta). WASD o flechas: correr; Shift: esprintar; X: caminar
// (alterna); Espacio: saltar (un toque salta menos); C o Alt: agacharse (alterna; corriendo, se desliza); Q: rodar (en el
// aire, voltereta sin empujón). Contra una pared alta en el aire se cuelga del borde: W o Espacio trepa, S o Q suelta. En el río nada.
//   const player = createPlayer({ scene, camera, canvas, heightAt, meshes, start, yaw });  cada cuadro: player.update(dt)
//   player.drive = { x, y, jump, walk, sprint, crouch, roll }   maneja sin teclado (los chequeos); null vuelve al teclado
import * as THREE from 'three';
import { createStickman } from './stickman.js';
import { createController, HEIGHT } from './controller.js';
import { createReadable } from './readable.js';
import { groundHeight, WATER_LEVEL } from '../world/ground.js';

const LOOK = 0.0025;   // mouse_sensitivity
const PITCH = [THREE.MathUtils.degToRad(-89), THREE.MathUtils.degToRad(60)];
const EYE = 1.6, SHOULDER = 0.55, ARM = 3.8, MARGIN = 0.3, RETURN = 2.5;   // yaw_pivot, CAMERA_SHOULDER, spring_arm, CAMERA_RETURN
const FOV = 75, SPEED_FOV = 5, SPEED_FOV_FROM = 6, SPEED_FOV_TO = 9;    // la cámara se abre al esprintar
const DIP = 0.4, DIP_K = 120, DIP_DAMP = 18;                             // y se hunde al aterrizar (un resorte)
/** Las articulaciones que miden los chequeos, con los nombres de los huesos de siempre (como demos/monigote.js). */
const PROBE = { Head: 'head', LeftHand: 'handL', RightHand: 'handR', LeftFoot: 'ankleL', RightFoot: 'ankleR', Hips: 'pelvis' };

export function createPlayer({ scene, camera, canvas, heightAt, meshes = [], start, yaw = 0 }) {
  // (el agua del río: su nivel es el del suelo sin cauce más WATER_LEVEL, como en water.js)
  const waterAt = (x, z) => groundHeight(x, z, false) + WATER_LEVEL;
  const ctl = createController({ heightAt, waterAt, meshes, start });
  const man = createStickman({ height: HEIGHT, groundAt: ctl.groundAt, cast: ctl.cast });
  scene.add(man.object);
  const fx = createReadable({ scene, camera, man, ctl, allomancy: () => player.allomancy });   // contorno, sombra, estelas, polvo, viñeta
  camera.fov = FOV;
  camera.updateProjectionMatrix();

  const look = new THREE.Euler(-0.25, yaw, 0, 'YXZ');
  const keys = new Set(), keyInput = { x: 0, y: 0, jump: false, jumpHeld: false, walk: false, sprint: false, crouch: false, roll: false };
  canvas.addEventListener('click', () => canvas.requestPointerLock?.());
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    look.y -= e.movementX * LOOK;
    look.x = THREE.MathUtils.clamp(look.x - e.movementY * LOOK, PITCH[0], PITCH[1]);
  });
  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code.startsWith('Alt')) e.preventDefault();   // (si no, Alt lleva al menú del navegador)
    if (e.repeat) return;
    if (e.code === 'Space') keyInput.jump = true;
    if (e.code === 'KeyC' || e.code.startsWith('Alt')) keyInput.crouch = true;
    if (e.code === 'KeyQ') keyInput.roll = true;
    if (e.code === 'KeyX') keyInput.walk = !keyInput.walk;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const held = (...codes) => codes.some((c) => keys.has(c));

  // el gesto de un poder: { kind: 'throw'|'push'|'pull', t, at (punto al que va) }; push y pull duran mientras los llamen
  let gesture = null;
  const THROW_TIME = 0.55;
  const pivot = new THREE.Vector3(), back = new THREE.Vector3(), q = new THREE.Quaternion(), probe = new THREE.Vector3();
  let arm = ARM, time = 0;
  // dónde se dibuja: la cápsula sube un escalón de golpe; el cuerpo lo sigue con un resorte (en el aire, enseguida)
  const shown = ctl.position.clone();
  // la cámara: su altura sigue a la cápsula con un resorte (sin saltos en los escalones), se hunde al caer y se abre al correr
  let camY = ctl.position.y, dip = 0, dipV = 0, lastVy = 0, wasFloor = true, speedFov = 0;
  function feel(dt) {
    const y = ctl.position.y, v = ctl.velocity;
    camY += (y - camY) * (1 - Math.exp(-(ctl.onFloor ? 10 : ctl.traverse ? 14 : 60) * dt));
    camY = Math.abs(y - camY) > 2 ? y : THREE.MathUtils.clamp(camY, y - 0.6, y + 0.6);   // (más de 2 m: lo movieron)
    if (ctl.onFloor && !wasFloor && lastVy < -3) { dipV = Math.max(lastVy, -15) * DIP; camY = y; }   // (sin el retraso del aire, que lo tapaba)
    wasFloor = ctl.onFloor; lastVy = v.y;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      dipV += (-DIP_K * dip - DIP_DAMP * dipV) * h; dip += dipV * h;
    }
    // (medido contra lo que da el peltre, y no mientras mueve el acero o el hierro: ellos ya tienen su FOV)
    const run = Math.hypot(v.x, v.z) / ctl.boost.speed;
    const k = ctl.shoved ? 0 : THREE.MathUtils.clamp((run - SPEED_FOV_FROM) / (SPEED_FOV_TO - SPEED_FOV_FROM), 0, 1);
    speedFov += (SPEED_FOV * k - speedFov) * (1 - Math.exp(-5 * dt));
    if (speedFov < 0.01) speedFov = 0;
  }

  /** Cuánto se puede alejar la cámara del pivote hacia `dir` sin meterse en una malla ni bajo el suelo. */
  function room(dir) {
    let free = ARM;
    const hit = ctl.cast(pivot, dir, ARM + MARGIN);
    if (hit) free = Math.max(0, hit.distance - MARGIN);
    for (let d = 0.25; d <= free; d += 0.25) {
      probe.copy(pivot).addScaledVector(dir, d);
      if (probe.y < heightAt(probe.x, probe.z) + MARGIN) { free = Math.max(0, d - 0.25); break; }
    }
    return free;
  }

  const player = {
    ctl, man, fx, look, drive: null, fovOffset: 0, senseFov: 0, shake: null,   // (W18: el FOV y el temblor que pide la alomancia)
    get position() { return ctl.position; },
    /** Un poder en la mano: tirar moneda (una vez) o empujar y tirar (llamar cada cuadro que dure), hacia `at`. */
    gesture(kind, at) {
      if (gesture?.kind === 'throw' && kind !== 'throw' && gesture.t < THROW_TIME * 0.7) return;
      if (kind === 'throw' || gesture?.kind !== kind) gesture = { kind, t: 0, at: new THREE.Vector3(), held: true };
      gesture.at.copy(at); gesture.held = true;
    },
    update(dt) {
      let input = player.drive;
      if (!input) {
        input = keyInput;
        input.x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
        input.y = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
        input.sprint = held('ShiftLeft', 'ShiftRight');
        input.jumpHeld = held('Space');
      }
      time += dt;
      ctl.update(dt, input, look.y);
      const tr = ctl.traverse;
      // trepando: primero corre pared arriba (o se iza) y al pasar el borde es el clip de saltar un obstáculo
      const up = tr?.kind === 'climb' ? tr.t : ctl.climb, over = up == null ? null : (up - ctl.runUp) / (1 - ctl.runUp);
      const pose = tr?.kind === 'vault' || over > 0 ? 'vault' : tr ? 'climb' : ctl.hanging || up != null ? 'hang' : ctl.swimming ? 'swim' : ctl.sliding ? 'slide' : null;
      const poseT = over > 0 ? 0.2 + 0.75 * over : tr?.t, style = tr?.kind === 'vault' ? tr.style : 'vault';
      shown.x = ctl.position.x; shown.z = ctl.position.z;
      shown.y += (ctl.position.y - shown.y) * (1 - Math.exp(-(ctl.onFloor ? 18 : 60) * dt));
      if (Math.abs(ctl.position.y - shown.y) > 0.5) shown.y = ctl.position.y;   // (lo movieron de lugar)
      if (gesture) {
        gesture.t += dt;
        if (gesture.kind === 'throw' ? gesture.t >= THROW_TIME : !gesture.held && gesture.t > 0.25) gesture = null; else gesture.held = false;
      }
      const act = gesture && { kind: gesture.kind, at: gesture.at, u: gesture.kind === 'throw' ? gesture.t / THROW_TIME
        : gesture.kind === 'push' ? Math.min(gesture.t / 0.22, 1) * 0.55 : 0.85 - Math.min(gesture.t / 0.4, 1) * 0.8 };
      man.update(dt, { impact: ctl.impact, gesture: act, swing: ctl.swinging, position: shown, velocity: ctl.velocity, onFloor: ctl.onFloor || ctl.climb != null || !!tr,
        crouch: ctl.crouched, roll: ctl.sliding ? null : ctl.roll, pose, poseT, style, face: ctl.wall });
      feel(dt);
      player.view(camera, dt);
      fx.update(dt);
    },
    /** Para medir (tools/move-check.mjs): tiempo, estado y dónde está cada articulación. */
    probe() {
      return { t: time, state: man.state, body: shown.toArray(),
        bones: Object.fromEntries(Object.entries(PROBE).map(([k, j]) => [k, man.joints[j].toArray()])) };
    },
    /** La cámara: el pivote a la altura de los ojos, corrido al hombro derecho, y la cámara atrás según la mirada. */
    view(cam, dt = 0) {
      q.setFromEuler(look);
      pivot.copy(ctl.position).y = camY + dip + EYE;
      pivot.add(back.set(SHOULDER, 0, 0).applyQuaternion(q));
      back.set(0, 0, 1).applyQuaternion(q);
      const free = room(back);
      arm = free < arm ? free : Math.min(free, arm + RETURN * dt);
      cam.position.copy(pivot).addScaledVector(back, arm);
      if (player.shake) cam.position.add(player.shake);
      cam.quaternion.copy(q);
      const fov = FOV + player.fovOffset + player.senseFov + speedFov;
      if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    },
  };
  return player;
}
