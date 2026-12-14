// El jugador: el monigote (stickman.js) llevado por la cápsula (controller.js), con la cámara en tercera persona de
// player.gd: sobre el hombro derecho, a 3,8 m, que se acerca si algo se interpone y vuelve despacio.
// Clic en la pantalla para mirar con el mouse (Esc suelta). WASD o flechas: correr; Shift: esprintar; X: caminar
// (alterna); Espacio: saltar (un toque salta menos); Alt: agacharse (alterna; corriendo, se desliza); doble toque de una dirección: rodar (en el
// aire, voltereta sin empujón). Contra una pared alta en el aire se cuelga del borde: W o Espacio trepa, S o Q suelta. En el río nada.
//   const player = createPlayer({ scene, camera, canvas, heightAt, meshes, start, yaw });  cada cuadro: player.update(dt)
//   player.drive = { x, y, jump, walk, sprint, crouch, roll }   maneja sin teclado (los chequeos); null vuelve al teclado
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { paint } from '../paint.js';
import * as THREE from 'three';
import { SKILLS } from './gestures.js';
import { DOUBLE_TAP_MS } from '../allomancy/metal-keys.js';
import { createStickman } from './stickman.js';
import { createController, HEIGHT } from './controller.js';
import { createReadable } from './readable.js';
import { createSkin } from './skin.js';
import { flags } from '../flags.js';
import { groundHeight, WATER_LEVEL, pitDepth, hathsinDepth } from '../world/ground.js';
import { createKick, feelSettings } from './hit-feel.js';
import { FEEL } from './feel-tuning.js';
import { REACTIONS, weightAt } from './reactions.js';

const LOOK = 0.0025;   // mouse_sensitivity
const PITCH = [THREE.MathUtils.degToRad(-89), THREE.MathUtils.degToRad(60)];
const EYE = 1.6, SHOULDER = 0.55, ARM = 3.8, MARGIN = 0.3, RETURN = 2.5;   // yaw_pivot, CAMERA_SHOULDER, spring_arm, CAMERA_RETURN
const NEAR = [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]], UPWARD = new THREE.Vector3(0, 1, 0);
const SQUEEZED = 1.3, LIFT = 1.25, TILT = 1.12;   // closer than SQUEEZED m, the camera climbs up to LIFT m and tips TILT rad
const FOV = 75, SPEED_FOV = 5, SPEED_FOV_FROM = 6, SPEED_FOV_TO = 9;    // la cámara se abre al esprintar
const DIP = 0.4, DIP_K = 120, DIP_DAMP = 18;                             // y se hunde al aterrizar (un resorte)
/** Las articulaciones que miden los chequeos, con los nombres de los huesos de siempre (como demos/monigote.js). */
const PROBE = { Head: 'head', LeftHand: 'handL', RightHand: 'handR', LeftFoot: 'ankleL', RightFoot: 'ankleR', Hips: 'pelvis' };

export function createPlayer({ scene, camera, canvas, heightAt, meshes = [], start, yaw = 0, water = null, dry = () => false }) {
  // (el agua del río: su nivel es el del suelo sin cauce más WATER_LEVEL, como en water.js)
  // (sin agua en el foso de ceniza ni en los sótanos, que están cavados bajo ese nivel: `dry`)
  const waterAt = water ?? ((x, z) => (pitDepth(x, z) > 0.5 || hathsinDepth(x, z) > 0.5 || dry(x, z) ? null : groundHeight(x, z, false) + WATER_LEVEL));
  const ctl = createController({ heightAt, waterAt, meshes, start });
  const man = createStickman({ height: HEIGHT, groundAt: ctl.groundAt, cast: ctl.cast });
  scene.add(man.object);
  const fx = createReadable({ scene, camera, man, ctl, allomancy: () => player.allomancy });   // contorno, sombra, estelas, polvo, viñeta
  // V swaps the stickman for Vin's mesh (remembered); ?skin=vin forces it
  const skin = createSkin({ scene, man, height: HEIGHT, on: flags.get('skin') === 'vin' || (!flags.has('capture') && localStorage.getItem('skin') === 'vin') });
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
  const tap = { code: null, at: 0 };
  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code.startsWith('Alt')) e.preventDefault();   // (si no, Alt lleva al menú del navegador)
    if (e.repeat) return;
    if (e.code === 'Space') keyInput.jump = true;
    if (e.code.startsWith('Alt')) keyInput.crouch = true;
    if (e.code === 'CapsLock') keyInput.walk = !keyInput.walk;
    // two quick taps of a direction: roll that way (1-5, R, F, Z, X, C, Q, E are reserved for powers)
    if (/^(Key[WASD]|Arrow)/.test(e.code)) {
      if (e.code === tap.code && e.timeStamp - tap.at < DOUBLE_TAP_MS) { keyInput.roll = true; tap.code = null; }
      else { tap.code = e.code; tap.at = e.timeStamp; }
    }
    if (e.code === 'KeyV') { skin.toggle(); localStorage.setItem('skin', skin.on ? 'vin' : 'stickman'); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const held = (...codes) => codes.some((c) => keys.has(c));

  // el gesto de un poder: { kind: 'throw'|'push'|'pull', t, at (punto al que va) }; push y pull duran mientras los llamen
  let gesture = null;
  let dead = null, risen = null, hit = null, hits = 0;   // F10: seconds dead, since coming back, and since the last blow
  const ONE_SHOT = { throw: 0.55, burn: 1.1, drink: 1.2 };
  // (strike, el golpe de L28: sin clips de golpe en la web, usa los de empujar con los puños; los de verdad, Fabri)
  const VARIANTS = { throw: ['throw', 'throw2', 'throw3'], push: ['push', 'push2', 'push3'], pull: ['pull', 'pull2', 'pull3'], strike: ['push2', 'push3'] };
  const BURNS = { pewter: 'shout', zinc: 'flex', brass: 'flex', copper: 'focus', tin: 'reach', bronze: 'reach' };   // el gesto al encender
  const turns = { throw: 0, push: 0, pull: 0, strike: 0 }, lit = {};
  const span = (g) => g.dur ?? ONE_SHOT[g.kind];   // lo que dura un gesto de una vez (null: mientras lo llamen)
  const pivot = new THREE.Vector3(), back = new THREE.Vector3(), q = new THREE.Quaternion(), probe = new THREE.Vector3();
  let arm = ARM, squeeze = 0, time = 0;
  // dónde se dibuja: la cápsula sube un escalón de golpe; el cuerpo lo sigue con un resorte (en el aire, enseguida)
  const shown = ctl.position.clone();
  // la cámara: su altura sigue a la cápsula con un resorte (sin saltos en los escalones), se hunde al caer y se abre al correr
  let camY = ctl.position.y, dip = 0, dipV = 0, lastVy = 0, wasFloor = true, speedFov = 0;
  // feel-tuning: el FOV que abre la velocidad volando, la inclinación de la cámara en las curvas y el temblor del viento
  let flightFov = 0, roll = 0, lastHeading = null, windAmp = 0;
  const wind = new THREE.Vector3();
  function feel(dt) {
    const y = ctl.position.y, v = ctl.velocity;
    camY += (y - camY) * (1 - Math.exp(-(ctl.onFloor ? 10 : ctl.traverse ? 14 : 60) * dt));
    camY = Math.abs(y - camY) > 2 ? y : THREE.MathUtils.clamp(camY, y - 0.6, y + 0.6);   // (más de 2 m: lo movieron)
    if (ctl.onFloor && !wasFloor && lastVy < -3) { dipV = Math.max(lastVy, -15) * DIP; camY = y; }   // (sin el retraso del aire, que lo tapaba)
    if (ctl.onFloor && !wasFloor && FEEL.on('aterrizaje') && -lastVy > FEEL.LAND.FROM) {   // feel-tuning: un aterrizaje fuerte golpea la cámara
      const L = FEEL.LAND, k = THREE.MathUtils.clamp((-lastVy - L.FROM) / (L.TO - L.FROM), 0.25, 1);
      kicker.kick(L.KICK[0] * k, L.KICK[1]);
    }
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
    // feel-tuning: volando (empujado por un metal o en el aire) el FOV se abre con la velocidad; a mucha, tiembla el viento.
    // Mientras un metal la lleva, el FOV es del acero (W18: empujar lo abre, tirar lo cierra); este solo en vuelo libre
    const fly = ctl.shoved || !ctl.onFloor ? v.length() : 0, F = FEEL.FLIGHT_FOV, W = FEEL.WIND;
    const fk = FEEL.on('fov') && !ctl.shoved ? THREE.MathUtils.clamp((fly - F.FROM) / (F.TO - F.FROM), 0, 1) : 0;
    flightFov += (F.DEG * fk - flightFov) * (1 - Math.exp(-4 * dt));
    const wk = FEEL.on('viento') ? THREE.MathUtils.clamp((fly - W.FROM) / (W.TO - W.FROM), 0, 1) : 0;
    windAmp += (W.AMP * wk * feelSettings.shake - windAmp) * (1 - Math.exp(-3 * dt));
    // feel-tuning: la cámara se inclina hacia la curva cuando vas rápido (yaw: + es a la izquierda, como look.y)
    const flat = Math.hypot(v.x, v.z), heading = Math.atan2(-v.x, -v.z), R = FEEL.ROLL;
    let want = 0;
    if (FEEL.on('inclinar') && flat > R.FROM && lastHeading != null && dt > 0) {
      const rate = Math.atan2(Math.sin(heading - lastHeading), Math.cos(heading - lastHeading)) / dt;
      want = THREE.MathUtils.clamp(rate * flat * R.K, -R.MAX, R.MAX) * Math.min(feelSettings.shake, 1);
    }
    lastHeading = flat > 1 ? heading : null;
    if (dt > 0) roll += (want - roll) * (1 - Math.exp(-5 * dt));
  }

  /** Cuánto se puede alejar la cámara del pivote hacia `dir` sin meterse en una malla ni bajo el suelo. */
  function room(dir) {
    let free = ARM;
    for (const [x, y] of NEAR) {   // a few rays, not one: a corner beside the centre ray would cut the view
      const hit = ctl.cast(probe.set(x, y, 0).applyQuaternion(q).add(pivot), dir, ARM + MARGIN);
      if (hit) free = Math.min(free, Math.max(0, hit.distance - MARGIN));
    }
    for (let d = 0.25; d <= free; d += 0.25) {
      probe.copy(pivot).addScaledVector(dir, d);
      if (probe.y < heightAt(probe.x, probe.z) + MARGIN) { free = Math.max(0, d - 0.25); break; }
    }
    return free;
  }

  // F30: the hitstop (her animation frozen an instant), the camera kick and the FOV punch of a blow
  const kicker = createKick();
  let stopT = 0, punchT = Infinity, punchDeg = 0, punchDur = 1;
  // F32: her guard (melee.blocking, eased in and out) and what just happened on it ('blocked' or 'parry', in real time:
  // it plays through the freeze, the flourish held while the world stands still)
  let guardW = 0, guardFx = null;
  /** The stickman's guard pose this frame (reactions.js) and how much it covers, or null. */
  function guardPose() {
    if (guardFx) {
      const R = REACTIONS[guardFx.kind === 'parry' ? 'vinParry' : 'vinGuardHit'];
      return { name: guardFx.kind === 'parry' ? 'vinParry' : 'vinGuardHit', t: guardFx.t, w: Math.max(guardW, weightAt(guardFx.t, R.dur, R.fade)) };
    }
    return guardW > 1e-3 ? { name: 'vinGuard', t: 1, w: guardW } : null;
  }
  const player = {
    /** F32: a blow on her guard ('blocked') or a parry ('parry'): melee.js calls it as it happens. */
    /** How much of her is gone (0 to 0.8): the Vanish of copper. */
    veil(v) {
      paint.veil.value = v;
      man.object.traverse((o) => { if (o.material?.userData.veil) o.material.userData.veil.value = v; });
      if (skin.belt) skin.belt.group.visible = v < 0.3;
    },
    /** A still copy of her as she is now, all of `material` (the Decoy of copper): whoever asks for it adds it and removes it. */
    double(material) {
      const copy = SkeletonUtils.clone(skin.on && skin.ready ? skin.object : man.object);
      copy.traverse((o) => { if (o.isMesh) o.material = material; });
      return copy;
    },
    guard(kind) { guardFx = { kind, t: 0 }; if (kind === 'blocked') hit = null; },   // (the guard takes it, not a flinch)
    /** F30: freeze her animation `s` seconds (the blow's hitstop); kick the camera; punch the FOV. */
    hitstop(s) { stopT = Math.max(stopT, s); },
    kick(amount, dur, dir) { kicker.kick(amount, dur, dir); },
    punch(deg, dur) { punchDeg = deg; punchDur = dur; punchT = 0; },
    lockFace: null,   // F31: flat direction to the locked enemy (lock-on.js); the body faces it and walks sideways or backwards
    ctl, man, skin, fx, look, drive: null, fovOffset: 0, senseFov: 0, fovScale: 1, shake: null, blocking: false,   // (W18: el FOV y el temblor que pide la alomancia)
    get position() { return ctl.position; },
    /** L48: tirada por un golpe (hasta levantarse) o muerta: no actúa (monedas, habilidades, golpes). */
    get down() { return dead != null || ctl.impact?.kind === 'hurt'; },
    /** Un poder en la mano: tirar moneda (una vez), empujar y tirar (llamar cada cuadro que dure) o encender un metal,
     * hacia `at`. Cada vez toca la variante siguiente. `dur`: un gesto de una vez de esa duración (el golpe). */
    /** F10, from vitals: a blow taken, dying and coming back. */
    hurt(amount) {   // (whoever hit has already shoved the capsule: that is the way the blow is going)
      const v = ctl.velocity, fast = Math.hypot(v.x, v.z);
      if (dead == null) hit = { t: 0, amount, n: hits++, from: fast > 1 ? new THREE.Vector3(v.x / fast, 0, v.z / fast) : null };
    },
    die() { dead = 0; hit = gesture = null; },
    revive() { dead = null; risen = 0; },
    /** A power's own gesture (skill-poses.js), with its blow `lands` seconds in. False if it has none. */
    skill(id, at, lands = null) {
      const s = SKILLS[id];
      if (!s) return false;
      const hit = lands ?? s.lands ?? s.hit * s.dur;
      player.gesture('skill', at, id, hit + (1 - s.hit) * s.dur, hit);
      return true;
    },
    /** FL1: suelta el gesto `kind` si es el que está haciendo (el trago cortado). */
    dropGesture(kind) { if (gesture?.kind === kind) gesture = null; },
    /** LF10: a held power's gesture lets go: it eases back to rest in `secs` (perform.js fades from 0.86 to 1) instead of cutting. */
    releaseGesture(clip, secs = 0.45) {
      const g = gesture, s = SKILLS[clip];
      if (g?.kind !== 'skill' || g.clip !== clip) return;
      const f = (0.86 - s.hit) / (1 - s.hit), tail = secs / (1 - f);   // (a tap shorter than the reach in jumps to the full pose)
      g.dur = g.n + tail; g.t = Math.max(g.t, g.n + f * tail);
    },
    gesture(kind, at, clip = null, dur = null, n = 0) {   // n: which blow of the combo
      if (gesture?.kind === 'throw' && kind !== 'throw' && gesture.t < ONE_SHOT.throw * 0.7) return;
      if (kind === 'throw' || dur || gesture?.kind !== kind) {
        const list = VARIANTS[kind];
        gesture = { kind, clip: clip ?? list[turns[kind]++ % list.length], t: 0, at: new THREE.Vector3(), held: true, dur, n };
      }
      gesture.at.copy(at); gesture.held = true;
    },
    update(dt, real = dt) {   // (F32: `real`, wall time: the camera kick keeps going through a freeze)
      let input = player.drive;
      if (!input) {
        input = keyInput;
        input.x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
        input.y = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
        input.sprint = held('ShiftLeft', 'ShiftRight');
        input.jumpHeld = held('Space');
      }
      if (player.blocking) input = { ...input, walk: true, sprint: false };   // L28: en guardia se camina
      time += dt;
      ctl.update(dt, input, look.y);
      const adt = stopT > 0 ? 0 : dt;   // (F30: the body holds still through a hitstop; she keeps moving)
      stopT -= dt;
      guardW += ((player.blocking && dead == null ? 1 : 0) - guardW) * (1 - Math.exp(-(player.blocking ? 22 : 14) * real));   // (~0.1 s in, a bit slower out)
      if (guardFx && (guardFx.t += real) >= REACTIONS[guardFx.kind === 'parry' ? 'vinParry' : 'vinGuardHit'].dur) guardFx = null;
      const guarding = dead == null && !ctl.impact ? guardPose() : null;
      const tr = ctl.traverse;
      // trepando: primero corre pared arriba (o se iza) y al pasar el borde es el clip de saltar un obstáculo
      const up = tr?.kind === 'climb' ? tr.t : ctl.climb, over = up == null ? null : (up - ctl.runUp) / (1 - ctl.runUp);
      const pose = tr?.kind === 'vault' || over > 0 ? 'vault' : tr ? 'climb' : ctl.hanging ? 'ledge' : up != null ? 'hang' : ctl.swimming ? 'swim' : ctl.sliding ? 'slide' : null;
      // lo que se superpone con un clip entero: colgado del borde, resbalón, voltereta del rebote y frenada
      const skid = ctl.skid, cues = [];
      if (ctl.ledge) cues.push({ clip: ctl.shimmy ? (ctl.shimmy > 0 ? 'shimmyL' : 'shimmyR') : 'ledge', loop: true, ledge: ctl.ledge });
      if (ctl.slip != null) cues.push({ clip: 'slip', u: ctl.slip });
      if (ctl.flip != null && !ctl.onFloor) cues.push({ clip: 'flip', u: ctl.flip });
      if (skid) cues.push({ clip: 'stop', u: skid.t, dir: skid.dir, weight: 1 - THREE.MathUtils.smoothstep(skid.t, 0.65, 1) });
      for (const m in BURNS) {
        const on = player.allomancy?.strength(m) ?? 0;   // lighting it, and again on flaring it
        if (on > lit[m] && !gesture) player.gesture('burn', probe.copy(ctl.position).add(back.set(-Math.sin(look.y) * 4, 1.3, -Math.cos(look.y) * 4)), BURNS[m]);
        lit[m] = on;
      }
      const poseT = over > 0 ? 0.2 + 0.75 * over : tr?.t, style = tr?.kind === 'vault' ? tr.style : 'vault';
      shown.x = ctl.position.x; shown.z = ctl.position.z;
      shown.y += (ctl.position.y - shown.y) * (1 - Math.exp(-(ctl.onFloor ? 18 : 60) * dt));
      if (Math.abs(ctl.position.y - shown.y) > 0.5) shown.y = ctl.position.y;   // (lo movieron de lugar)
      if (dead != null) { dead += dt; gesture = null; }
      if (risen != null && (risen += dt) > 2) risen = null;
      if (hit && (hit.t += dt) > 0.6) hit = null;
      if (gesture) {
        gesture.t += dt;
        if (span(gesture) ? gesture.t >= span(gesture) : !gesture.held && gesture.t > 0.25) gesture = null; else gesture.held = false;
      }
      // F34: standing, her body follows what she casts at and stays that way (she used to turn her back on him when it ended)
      const facing = () => (gesture?.at && (gesture.kind === 'skill' || gesture.kind === 'throw') ? probe.copy(gesture.at).sub(ctl.position).setY(0).lengthSq() > 0.25 ? probe : null : null);
      const act = gesture && { kind: gesture.kind, clip: gesture.clip, at: gesture.at, u: span(gesture) ? gesture.t / span(gesture)
        : gesture.kind === 'push' ? Math.min(gesture.t / 0.22, 1) * 0.55 : 0.85 - Math.min(gesture.t / 0.4, 1) * 0.8 };
      man.update(adt, { cues, brace: ctl.brace, strong: ctl.boost.speed > 1.05, impact: ctl.impact, gesture: gesture?.kind === 'drink' ? null : gesture?.kind === 'skill' ? { ...act, kind: 'throw', clip: 'throw' } : act, swing: ctl.swinging, position: shown, velocity: ctl.velocity, onFloor: ctl.onFloor || ctl.climb != null || !!tr,
        crouch: ctl.crouched, roll: ctl.sliding ? null : ctl.roll, pose, poseT, style, face: ctl.wall ?? (ctl.brace ? probe.copy(ctl.brace.normal).negate() : player.lockFace ?? facing()),
        reaction: guarding });   // (F32: her guard, its blows and parries, over the rest from the hips up)   // (F31: standing, she faces who she locked on)
      // what Vin plays her own clips for (character/moves.js); only the ragdoll and a braced wall stay with the stickman.
      // Powers play on her arms over her own clips, also while steel or iron carry her (the stickman's whole-body pose
      // folded her mesh)
      const pushing = !!gesture && gesture.kind !== 'burn' && gesture.kind !== 'drink', ledge = ctl.ledge;
      const footWall = !!ledge && !!ctl.cast(probe.set(shown.x, shown.y + 0.4, shown.z), back.copy(ledge.normal).negate(), 0.9);
      skin.update({ dt: adt, body: shown, cast: ctl.cast, ground: ctl.groundAt, speed: Math.hypot(ctl.velocity.x, ctl.velocity.z), vy: ctl.velocity.y, crouch: ctl.crouched,
        // sliding off a wall she keeps her palms on it
        contact: ctl.slip != null && ctl.contact ? { ...ctl.contact, rise: 0.2 } : ctl.contact, ledgeEnd: ctl.ledgeEnd, lip: ctl.lip, heading: ctl.wall, low: tr?.style === 'hurdle', grip: ledge ? ledge.top.y + 0.03 : null, strong: ctl.boost.speed > 1.05, edge: tr?.kind === 'vault' ? tr : null, onFloor: ctl.onFloor || ctl.climb != null || !!tr, gesture, carried: pushing || !!ctl.shoved, drift: ctl.velocity, busy: !pushing && !!ctl.brace,
        impact: ctl.impact, swim: ctl.swimming, swing: ctl.swinging, footWall, lock: player.lockFace,
        ledge: !!ctl.ledge, shimmy: ctl.shimmy, slip: ctl.slip, flip: ctl.flip, roll: ctl.roll, sliding: ctl.sliding, skid: skid ? skid.t : null, turning: skid?.kind === 'turn',
        wallSlide: !!ctl.wallSlide, wall: ctl.wallSlide ?? ctl.kickWall, vault: tr?.kind === 'vault' ? tr.t : null, mantle: over > 0 ? over : null,
        wallUp: up != null && !(over > 0) ? Math.min(up / ctl.runUp, 1) : tr?.kind === 'climb' ? tr.t : null,
        dead, risen, hit, guard: Math.min((guarding?.w ?? 0) * 2.5, 1),   // (F32: her upper body follows the stickman's guard; soon, so its arc is hers)
        // F11: the push is throwing her (a coin on the floor or a wall), not the thing she pushes
        launch: gesture?.kind === 'push' && !ctl.onFloor && ctl.velocity.dot(probe.copy(ctl.position).sub(gesture.at).normalize()) > 4,
        scramble: tr?.kind === 'scramble' ? tr.t : null,
        below: ctl.onFloor ? 0 : ctl.position.y - ctl.groundAt(ctl.position.x, ctl.position.z),
        look: { yaw: look.y + Math.PI, pitch: look.x } });
      feel(dt);
      player.view(camera, dt, real);
      fx.update(dt);
    },
    /** Para medir (tools/move-check.mjs): tiempo, estado y dónde está cada articulación. */
    probe() {
      return { t: time, state: man.state, body: shown.toArray(),
        bones: Object.fromEntries(Object.entries(PROBE).map(([k, j]) => [k, man.joints[j].toArray()])) };
    },
    /** La cámara: el pivote a la altura de los ojos, corrido al hombro derecho, y la cámara atrás según la mirada. */
    view(cam, dt = 0, real = dt) {
      q.setFromEuler(look);
      pivot.copy(ctl.position).y = camY + dip + EYE;
      // the shoulder offset stops at walls: past one, the camera would look from the other side
      const side = ctl.cast(pivot, back.set(1, 0, 0).applyQuaternion(q), SHOULDER + MARGIN);
      const shoulder = side ? Math.max(0, side.distance - MARGIN) : SHOULDER;
      pivot.addScaledVector(back, shoulder);
      back.set(0, 0, 1).applyQuaternion(q);
      const free = room(back);
      arm = free < arm ? free : Math.min(free, arm + RETURN * dt);
      cam.position.copy(pivot).addScaledVector(back, arm);
      // pinned with her back to a wall there is no room behind: rise above her head and look down at her
      const pinned = THREE.MathUtils.clamp((SQUEEZED - arm) / SQUEEZED, 0, 1);
      squeeze = dt ? squeeze + (pinned - squeeze) * (1 - Math.exp(-8 * dt)) : pinned;
      cam.quaternion.copy(q);
      if (squeeze > 0.001) {
        cam.position.addScaledVector(back.set(1, 0, 0).applyQuaternion(q), -shoulder * squeeze);
        const up = ctl.cast(cam.position, UPWARD, LIFT + MARGIN), rise = Math.min(LIFT * squeeze, up ? Math.max(0, up.distance - MARGIN) : LIFT);
        cam.position.y += rise;
        cam.rotateX(-TILT * (rise / LIFT));
      }
      if (Math.abs(roll) > 1e-4) cam.rotateZ(roll);   // feel-tuning: inclinación en las curvas
      if (windAmp > 1e-4) cam.position.add(wind.set(Math.sin(time * 31.7), Math.sin(time * 27.3 + 1.3), Math.sin(time * 35.1 + 2.1)).multiplyScalar(windAmp));
      if (player.shake) cam.position.add(player.shake);
      cam.position.add(kicker.offset(real));
      punchT += real;
      const punch = punchT < punchDur ? punchDeg * Math.sin(Math.PI * punchT / punchDur) : 0;
      const fov = (FOV + player.fovOffset + player.senseFov + speedFov + flightFov + punch) * player.fovScale;   // (L34: el Foco, ×0,6)
      if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    },
  };
  return player;
}
