// Acero (empujar) y hierro (tirar), W18, de steel_iron.gd y metals.gd: dos agarres independientes que pueden ir a la vez.
// Con los dos metales encendidos, clic izquierdo tira (hierro) y clic derecho empuja (acero); con uno solo, cualquier clic
// usa ese. Mientras mantenés el clic, agarra el metal del registro (metal-registry.js) más alineado con la mira, dentro de
// SELECT_CONE y de su alcance según la masa (una moneda sirve de cerca, un farol desde lejos), con línea de vista. La fuerza
// es la de metals.js pushPull (1800 N a distancia 0 quemando, el doble avivando, 3ª ley): lo anclado (un farol, una moneda
// clavada, o una moneda apoyada que empujás contra el piso) te mueve a vos; una moneda suelta sale disparada (empujar) o
// vuela a tu mano (tirar). Arranca al 35 % y llega entera en RAMP_TIME s. Líneas azules del pecho a cada metal a tu alcance
// (el azul es solo de la alomancia): tenues lejos, claras cerca, brillantes la que agarrás. Al agarrar, el FOV se abre
// FOV_PUSH grados empujando y se cierra FOV_PULL tirando (con resorte), y la cámara tiembla un poco.
// Salto de acero: con acero encendido y monedas, doble Espacio (300 ms) deja una moneda en el piso y te lanza: 3,5 m de alto y
// 10 m hacia donde ibas, o 5 m derecho para arriba si estabas quieto (recarga 4 s). Sin atium: solo acero y hierro.
//   const steel = createSteelIron({ player, camera, allomancy, registry, coins, heightAt, scene, canvas });
//   cada cuadro, ANTES de player.update: steel.update(dt)   ·   steel.press('push'|'pull') / steel.release(...) / steel.leap()
import * as THREE from 'three';
import { pushPull, effectiveReach } from './metals.js';

export const STEEL = {
  SENSE_RANGE: 40, SELECT_CONE: THREE.MathUtils.degToRad(12), STICKY: THREE.MathUtils.degToRad(3), RAMP_FROM: 0.35, RAMP_TIME: 0.12, USER_MASS: 70,
  MAX_HEIGHT: 40, CHEST: 1.2, INTO_SURFACE: -0.3, LOS_SLACK: 0.3,
  FOV_PUSH: 4, FOV_PULL: -2.5, FOV_HZ: 3.2, FOV_DAMP: 0.75, TRAUMA_PUSH: 0.22, TRAUMA_PULL: 0.12, SHAKE: 0.1,
  PULL_COIN_SPEED: 22, PULL_COIN_ACCEL: 160, CATCH_DIST: 1.1,
  LEAP_DIST: 10, LEAP_HEIGHT: 3.5, LEAP_UP_HEIGHT: 5, LEAP_COOLDOWN: 4, LEAP_BACK: 0.4, DOUBLE_TAP: 0.3, LEAP_FLASH: 0.3,
  MAX_LINES: 96,
};

/** La fuerza del agarre según cuánto lleva: del 35 % al 100 % en RAMP_TIME s (Grip.ramp). */
export function ramp(held) { return THREE.MathUtils.lerp(STEEL.RAMP_FROM, 1, THREE.MathUtils.clamp(held / STEEL.RAMP_TIME, 0, 1)); }
/** Qué agarre usa un clic (0 izquierdo, 2 derecho) según qué metales estén encendidos: 'push', 'pull' o null. */
export function gripFor(button, steelOn, ironOn) {
  if (steelOn && ironOn) return button === 0 ? 'pull' : button === 2 ? 'push' : null;
  if (steelOn) return 'push';
  if (ironOn) return 'pull';
  return null;
}
/** Alcance de los sentidos: 40 m quemando, 60 avivando. */
export const senseRange = (strength) => STEEL.SENSE_RANGE * (1 + 0.5 * Math.max(strength - 1, 0));

export function createSteelIron({ player, camera, allomancy, registry, coins, heightAt, scene = null, canvas = null }) {
  const grips = {
    push: { name: 'push', metal: 'steel', sign: 1, input: false, target: null, held: 0 },
    pull: { name: 'pull', metal: 'iron', sign: -1, input: false, target: null, held: 0 },
  };
  const chest = new THREE.Vector3(), camDir = new THREE.Vector3(), to = new THREE.Vector3(), acc = new THREE.Vector3();
  const tmp = new THREE.Vector3(), bodyVel = new THREE.Vector3(), zero = { x: 0, y: 0, z: 0 };
  let time = 0, fov = 0, fovVel = 0, trauma = 0, leapCd = 0, leapFlash = 0, leapCoin = null, lastSpace = -1;
  const shake = new THREE.Vector3();
  // balanceo (E, con hierro) y freno de caída (Espacio sostenido, con acero y una moneda)
  const SWING_LET = 0.8, SWING_REACH = 27, BRAKE_FROM = -7, BRAKE_TO = -4, BRAKE_HIGH = 16, BRAKE_ACCEL = 30;
  const eye = new THREE.Vector3();
  let swingAnchor = null, swingWait = 0, braking = null;
  /** El ancla de hierro para balancearse: arriba, adelante de la cámara y ni muy cerca ni muy lejos. */
  function swingPick() {
    let best = null, score = Infinity;
    camera.getWorldDirection(eye).setY(0).normalize();
    for (const item of registry.list()) {
      if (item.kind !== 'fixed' || item === swingAnchor?.last) continue;
      to.copy(item.position).sub(chest);
      const d = to.length(), flat = Math.hypot(to.x, to.z);
      if (to.y < 3 || d > SWING_REACH || flat < 1e-3) continue;
      const a = Math.acos(THREE.MathUtils.clamp((to.x * eye.x + to.z * eye.z) / flat, -1, 1));
      const sc = a + Math.abs(d - 16) / 14;
      if (a < 1.6 && sc < score && visible(item)) { best = item; score = sc; }
    }
    return best;
  }
  /** Con E sostenida vas de ancla en ancla: se suelta solo al subir más allá del ancla y agarra la siguiente. */
  function swing(dt) {
    swingWait -= dt;
    const held = api.swingHeld && allomancy.strength('iron') > 0;
    if (!held && swingAnchor?.item) { player.ctl.tether(null); swingAnchor.item = null; swingWait = 0; }
    if (swingAnchor?.item && !player.ctl.swinging) { swingAnchor.item = null; swingWait = 0.2; }   // (saltó o se golpeó)
    if (swingAnchor?.item) {   // arriba del péndulo, ya pasada el ancla: soltar
      const v = player.ctl.velocity, p = swingAnchor.item.position, dx = player.position.x - p.x, dz = player.position.z - p.z;
      swingAnchor.t += dt;
      const high = p.y - player.position.y - STEEL.CHEST, angle = Math.atan2(Math.hypot(dx, dz), high);
      // alejándose del ancla: o ya subió lo suficiente, o quedó casi a su altura (seguir colgado lo devolvería)
      const passed = dx * v.x + dz * v.z > 0 && Math.hypot(v.x, v.z) > 5;
      if (swingAnchor.t > 0.25 && passed && ((angle > SWING_LET && v.y > 0) || angle > 1.25 || high < 2)) { player.ctl.tether(null); swingAnchor.item = null; swingWait = 0.28; }
    }
    if (held && !swingAnchor?.item && swingWait <= 0) {
      const item = swingPick();
      if (item) { swingAnchor = { item, last: item, t: 0 }; player.ctl.tether(item.position); stats.swings++; }
    }
    if (player.ctl.onFloor && !swingAnchor?.item) swingAnchor = null;   // en el piso se puede volver al mismo
  }
  /** Cayendo cerca del piso con Espacio sostenido: una moneda abajo y se empuja contra ella hasta caer suave. */
  function brake() {
    const v = player.ctl.velocity, ground = player.ctl.groundAt(chest.x, chest.z), high = player.position.y - ground;
    const can = api.brakeHeld && allomancy.strength('steel') > 0 && !player.ctl.onFloor && !grips.push.target;
    if (braking && (!can || v.y > BRAKE_TO || !registry.list().includes(braking.item))) braking = null;
    if (!braking && can && v.y < BRAKE_FROM && high < BRAKE_HIGH) braking = coins.place(tmp.set(chest.x, ground, chest.z).clone());
    if (!braking) return;
    acc.y += BRAKE_ACCEL * THREE.MathUtils.clamp(-v.y / 12, 0.5, 1.6);
    stats.brakes++;
  }
  /** Tirando de un ancla, la llegada se amortigua: no te estrellás contra ella. */
  function cushion(item) {
    to.copy(item.position).sub(chest);
    const d = to.length();
    if (d < 1e-3) return;
    to.divideScalar(d);
    const over = player.ctl.velocity.dot(to) - (3 + d * 3.5);
    if (over > 0) acc.addScaledVector(to, -over * 10);
  }
  const stats = { grabs: 0, leaps: 0, catches: 0, kicks: 0, swings: 0, brakes: 0 };

  // --- qué se puede agarrar ---
  const anchoredFor = (item, sign) => {
    if (item.anchored || item.kind === 'fixed') return true;
    const c = item.ref;
    // una moneda apoyada que empujás contra la superficie donde está no se va a ningún lado: es un ancla
    if (sign > 0 && c && c.state === 'rest') { to.copy(item.position).sub(chest).normalize(); return to.dot(c.normal) < STEEL.INTO_SURFACE; }
    return false;
  };
  const reachFor = (item, strength, sign) => effectiveReach(anchoredFor(item, sign) ? 0 : item.mass, senseRange(strength));
  function visible(item) {
    to.copy(item.position).sub(chest);
    const d = to.length();
    if (d < 1e-3) return true;
    const hit = coins.castWorld(chest, to.divideScalar(d), d);
    return !hit || hit.distance > d - STEEL.LOS_SLACK;
  }
  /** El metal bajo la mira: el de menor ángulo desde la cámara dentro del cono, a su alcance y a la vista. */
  function pick(grip, strength) {
    const cands = [];
    for (const item of registry.list()) {
      to.copy(item.position).sub(camera.position);
      const dc = to.length();
      if (dc < 1e-3) continue;
      const a = Math.acos(THREE.MathUtils.clamp(to.dot(camDir) / dc, -1, 1));
      if (a > STEEL.SELECT_CONE) continue;
      if (chest.distanceTo(item.position) > reachFor(item, strength, grip.sign)) continue;
      cands.push([item === api.aimed?.item ? a - STEEL.STICKY : a, item]);   // (lo ya apuntado no se suelta por un temblor)
    }
    cands.sort((x, y) => x[0] - y[0]);
    for (const [, item] of cands) if (visible(item)) return item;
    return null;
  }

  /** Lo que se agarraría si hicieras clic ahora (o lo ya agarrado), para mostrarlo en pantalla. */
  function preview() {
    const out = { item: null, push: false, pull: false };
    for (const grip of [grips.pull, grips.push]) {
      const strength = allomancy.strength(grip.metal);
      if (strength <= 0) continue;
      const item = grip.target ?? pick(grip, strength);
      if (!item || (out.item && item !== out.item)) continue;
      out.item = item; out[grip.name] = true;
    }
    if (!out.item) return null;
    out.anchored = anchoredFor(out.item, out.push ? 1 : -1);
    out.distance = chest.distanceTo(out.item.position);
    out.gripping = grips.push.target === out.item || grips.pull.target === out.item;
    return out;
  }

  /** Todo lo que está a tu alcance ahora (para marcarlo). */
  function reachable() {
    const strength = Math.max(allomancy.strength('steel'), allomancy.strength('iron'));
    if (strength <= 0) return [];
    return registry.list().filter((i) => chest.distanceTo(i.position) <= reachFor(i, strength, 1));
  }

  function grab(grip, item) {
    grip.target = item; grip.held = 0; stats.grabs++;
    trauma = Math.min(1, trauma + (grip.sign > 0 ? STEEL.TRAUMA_PUSH : STEEL.TRAUMA_PULL));
  }
  function drop(grip) { grip.target = null; grip.held = 0; }

  /** Un paso de un agarre: suma a `acc` lo que te mueve a vos y mueve la moneda si es liviana. */
  function stepGrip(grip, dt) {
    const strength = allomancy.strength(grip.metal);
    if (!grip.input || strength <= 0) { if (grip.target) drop(grip); return; }
    if (grip.target && (!registry.list().includes(grip.target) || (grip.target.kind === 'body' && !grip.target.ref.body.alive) || !visible(grip.target)
      || chest.distanceTo(grip.target.position) > reachFor(grip.target, strength, grip.sign) * 1.1)) drop(grip);
    if (!grip.target) { const item = pick(grip, strength); if (item) grab(grip, item); else return; }
    const item = grip.target, c = item.kind === 'coin' ? item.ref : null;
    grip.held += dt;
    const s = strength * ramp(grip.held), anchored = anchoredFor(item, grip.sign);
    if (c && !anchored && grip.sign < 0) {
      // tirar de una moneda suelta: vuela a tu mano (player.gd _steer_pulled) y la agarrás
      coins.free(c); c.pulled = true;
      to.copy(chest).sub(c.pos);
      const d = to.length();
      if (d < STEEL.CATCH_DIST) { coins.catch(c); stats.catches++; drop(grip); return; }
      tmp.copy(to).divideScalar(d).multiplyScalar(STEEL.PULL_COIN_SPEED * THREE.MathUtils.clamp(d / 2, 0.35, 1)).sub(c.vel);
      const a = STEEL.PULL_COIN_ACCEL * dt, l = tmp.length();
      c.vel.addScaledVector(tmp, l > a ? a / l : 1);
      return;
    }
    // W19: una pieza despierta de la física (reja, puerta, carro): su velocidad leída y un impulso en el próximo paso
    const pb = item.kind === 'body' ? item.ref : null;
    const target = {
      center: item.position, mass: anchored ? 0 : item.mass,
      velocity: c ? c.vel : pb ? bodyVel.fromArray(pb.body.velocity) : zero,
      impulse: c ? (dv) => { coins.free(c); c.vel.x += dv.x; c.vel.y += dv.y; c.vel.z += dv.z; }
        : pb ? (dv) => { pb.body.applyImpulse([dv.x * pb.mass, dv.y * pb.mass, dv.z * pb.mass]); stats.kicks++; } : null,
    };
    const a = pushPull(chest, STEEL.USER_MASS, target, s, grip.sign, dt, effectiveReach(target.mass, senseRange(strength)));
    acc.x += a.x; acc.y += a.y; acc.z += a.z;
    if (anchored && grip.sign < 0) cushion(item);
  }

  // --- el dibujo: líneas azules y el lazo del agarre ---
  let lines = null, ropes = [];
  const lineColors = new Float32Array(STEEL.MAX_LINES * 6), linePos = new Float32Array(STEEL.MAX_LINES * 6);
  if (scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    lines.frustumCulled = false;
    lines.renderOrder = 10;
    scene.add(lines);
    const ropeG = new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(ropeG, new THREE.MeshBasicMaterial({ color: 0x66b8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; m.frustumCulled = false; m.renderOrder = 11;
      scene.add(m); ropes.push(m);
    }
  }
  const BLUE = [0.3, 0.6, 1.0];
  function draw(senseStrength) {
    let n = 0;
    if (lines && senseStrength > 0) {
      const range = senseRange(senseStrength), aimed = [grips.push.target, grips.pull.target];
      for (const item of registry.list()) {
        if (n >= STEEL.MAX_LINES) break;
        const d = chest.distanceTo(item.position);
        if (d > range) continue;
        const inReach = d <= reachFor(item, senseStrength, 1) || d <= reachFor(item, senseStrength, -1);
        // (con algo en la mira, el resto de las líneas casi se apaga: así se lee cuál es)
        const focus = aimed.includes(item) || item === api.aimed?.item;
        const k = focus ? 1 : inReach ? (api.aimed ? 0.16 : 0.4) : 0.05;
        linePos.set([chest.x, chest.y, chest.z, item.position.x, item.position.y, item.position.z], n * 6);
        lineColors.set([BLUE[0] * k * 0.6, BLUE[1] * k * 0.6, BLUE[2] * k * 0.6, BLUE[0] * k, BLUE[1] * k, BLUE[2] * k], n * 6);
        n++;
      }
    }
    if (lines) {
      lines.geometry.setDrawRange(0, n * 2);
      lines.geometry.attributes.position.needsUpdate = true;
      lines.geometry.attributes.color.needsUpdate = true;
    }
    api.lineCount = n;
    // el lazo del agarre: un hilo más grueso y titilante del pecho al metal (y el del salto de acero, un instante)
    const tied = [grips.push.target, grips.pull.target, leapFlash > 0 && leapCoin ? leapCoin.item : null, swingAnchor?.item ?? null];
    // el cuerpo hace el gesto hacia el metal que agarra
    if (tied[1]) player.gesture?.('pull', tied[1].position); else if (tied[0]) player.gesture?.('push', tied[0].position);
    ropes.forEach((m, i) => {
      const item = tied[i];
      m.visible = !!item && registry.list().includes(item);
      if (!m.visible) return;
      m.position.copy(chest);
      const J = i === 3 && player.man?.joints;   // la liana sale de las manos
      if (J) m.position.copy(J.handL).add(J.handR).multiplyScalar(0.5);
      m.lookAt(item.position);
      m.scale.set(1, 1, m.position.distanceTo(item.position));
      m.material.opacity = 0.65 + 0.35 * Math.sin(time * 60 + i);
    });
  }

  coins.keep = (c) => !!c.item && (c.item === grips.push.target || c.item === grips.pull.target);
  const api = {
    grips, stats, STEEL, lineCount: 0, aimed: null, reachable, swingHeld: false, brakeHeld: false,
    get fov() { return fov; },
    get trauma() { return trauma; },
    get leapReady() { return leapCd <= 0; },
    press(which) { grips[which].input = true; },
    release(which) { grips[which].input = false; },
    /** Salto de acero (player.gd _steel_leap). Devuelve false si no se puede (sin acero, sin monedas o en recarga). */
    leap() {
      if (leapCd > 0 || allomancy.strength('steel') <= 0 || coins.held <= 0) return false;
      const v = player.ctl.velocity, flat = Math.hypot(v.x, v.z);
      const dir = flat > 1 ? tmp.set(v.x / flat, 0, v.z / flat) : tmp.set(0, 0, 0);
      const h = flat > 1 ? STEEL.LEAP_HEIGHT : STEEL.LEAP_UP_HEIGHT;
      const up = Math.sqrt(2 * 9.8 * h), ahead = flat > 1 ? STEEL.LEAP_DIST / (2 * up / 9.8) : 0;
      // la moneda queda en el piso, un poco atrás: es la que te empuja
      const p = player.position, x = p.x - dir.x * STEEL.LEAP_BACK, z = p.z - dir.z * STEEL.LEAP_BACK;
      const down = coins.castWorld(new THREE.Vector3(x, p.y + 0.5, z), new THREE.Vector3(0, -1, 0), 3);
      leapCoin = coins.place(down ? down.point : new THREE.Vector3(x, heightAt(x, z), z), down ? down.normal : undefined);
      player.ctl.launch(new THREE.Vector3(dir.x * ahead, up, dir.z * ahead));
      leapCd = STEEL.LEAP_COOLDOWN; leapFlash = STEEL.LEAP_FLASH; stats.leaps++;
      trauma = Math.min(1, trauma + STEEL.TRAUMA_PUSH);
      fovVel += STEEL.FOV_PUSH * 2 * Math.PI * STEEL.FOV_HZ;   // un golpe de FOV que vuelve solo
      return true;
    },
    update(dt) {
      time += dt; leapCd -= dt; leapFlash -= dt;
      chest.copy(player.position); chest.y += STEEL.CHEST;
      camera.getWorldDirection(camDir);
      acc.set(0, 0, 0);
      stepGrip(grips.push, dt);
      stepGrip(grips.pull, dt);
      swing(dt); brake();
      // techo de subida: empujando no pasás de MAX_HEIGHT m sobre el suelo (×1,5 avivando)
      const maxH = STEEL.MAX_HEIGHT * (allomancy.strength('steel') > 1 ? 1.5 : 1);
      if (acc.y > 0 && player.position.y - heightAt(player.position.x, player.position.z) > maxH) acc.y = 0;
      if (acc.lengthSq() > 0) player.ctl.allomantic(acc);
      api.accel = acc.length();
      // FOV con resorte hacia lo que pide el agarre (+4 empujando, −2,5 tirando)
      const want = (grips.push.target ? STEEL.FOV_PUSH : 0) + (grips.pull.target ? STEEL.FOV_PULL : 0);
      const w = 2 * Math.PI * STEEL.FOV_HZ, sub = Math.max(1, Math.ceil(dt / (1 / 120)));
      for (let i = 0; i < sub; i++) {
        const h = dt / sub;
        fovVel += (w * w * (want - fov) - 2 * STEEL.FOV_DAMP * w * fovVel) * h;
        fov += fovVel * h;
      }
      player.fovOffset = fov;
      // temblor por trauma (amplitud trauma²), decae 1/s
      trauma = Math.max(0, trauma - dt);
      const t2 = trauma * trauma * STEEL.SHAKE;
      shake.set(Math.sin(time * 47.3) * t2, Math.sin(time * 39.1 + 1.7) * t2, Math.sin(time * 43.7 + 3.1) * t2);
      player.shake = shake;
      api.aimed = preview();
      draw(Math.max(allomancy.strength('steel'), allomancy.strength('iron')));
    },
  };

  if (canvas) {
    const byButton = new Map();
    canvas.addEventListener('mousedown', (e) => {
      const which = gripFor(e.button, allomancy.strength('steel') > 0, allomancy.strength('iron') > 0);
      if (!which) return;
      e.preventDefault();
      byButton.set(e.button, which);
      api.press(which);
    });
    addEventListener('mouseup', (e) => { const which = byButton.get(e.button); if (which) { byButton.delete(e.button); api.release(which); } });
    addEventListener('blur', () => { byButton.clear(); api.release('push'); api.release('pull'); api.swingHeld = api.brakeHeld = false; });
    const hold = (e, on) => { if (e.code === 'KeyE') api.swingHeld = on; if (e.code === 'Space') api.brakeHeld = on; };
    addEventListener('keydown', (e) => { if (!e.repeat) hold(e, true); });
    addEventListener('keyup', (e) => hold(e, false));
    addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const now = performance.now() / 1000;
      if (lastSpace >= 0 && now - lastSpace < STEEL.DOUBLE_TAP && api.leap()) { lastSpace = -1; return; }
      lastSpace = now;
    });
  }
  return api;
}
