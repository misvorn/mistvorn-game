// Acero (empujar) y hierro (tirar), W18, de steel_iron.gd y metals.gd: dos agarres independientes que pueden ir a la vez.
// Q mantenida empuja (acero) y E mantenida tira (hierro); el clic derecho queda para la moneda. Al apretar agarra el metal del registro (metal-registry.js) más alineado con la mira, dentro de
// SELECT_CONE y de su alcance según la masa (una moneda sirve de cerca, un farol desde lejos), con línea de vista, y se queda en ese (L41: aunque la mira pase por otro; si algo se interpone o se
// sale del alcance se suelta, y para agarrar otro hay que volver a apretar). La fuerza
// es la de metals.js pushPull (1800 N a distancia 0 quemando, el doble avivando, 3ª ley): lo anclado (un farol, una moneda
// o pared contra la que apretás una moneda) te mueve a vos; una moneda suelta sale disparada (empujar) o
// vuela a tu mano (tirar). Arranca al 35 % y llega entera en RAMP_TIME s. Líneas azules del pecho a cada metal a tu alcance
// (el azul es solo de la alomancia): tenues lejos, claras cerca, brillantes la que agarrás. Al agarrar, el FOV se abre
// FOV_PUSH grados empujando y se cierra FOV_PULL tirando (con resorte), y la cámara tiembla un poco.
// Salto de acero: con acero encendido y monedas, doble Espacio (300 ms) deja una moneda en el piso y te lanza: 3,5 m de alto y
// 10 m hacia donde ibas, o 5 m derecho para arriba si estabas quieto (recarga 4 s). Sin atium: solo acero y hierro.
//   const steel = createSteelIron({ player, camera, allomancy, registry, coins, heightAt, scene, canvas });
//   cada cuadro, ANTES de player.update: steel.update(dt)   ·   steel.press('push'|'pull') / steel.release(...) / steel.leap()
import * as THREE from 'three';
import { createMistThread, MIST } from './mist.js';
import { pushPull, effectiveReach } from './metals.js';

export const STEEL = {
  SENSE_RANGE: 40, SELECT_CONE: THREE.MathUtils.degToRad(12), STICKY: THREE.MathUtils.degToRad(3), RAMP_FROM: 0.35, RAMP_TIME: 0.12, USER_MASS: 70,
  MAX_HEIGHT: 40, CHEST: 1.2, INTO_SURFACE: -0.3, TOUCH: 0.15, LOS_SLACK: 0.3,
  FOV_PUSH: 4, FOV_PULL: -2.5, FOV_HZ: 3.2, FOV_DAMP: 0.75, TRAUMA_PUSH: 0.22, TRAUMA_PULL: 0.12, SHAKE: 0.1,
  PULL_COIN_SPEED: 22, PULL_COIN_ACCEL: 160, CATCH_DIST: 1.1,
  LEAP_DIST: 10, LEAP_HEIGHT: 3.5, LEAP_UP_HEIGHT: 5, LEAP_COOLDOWN: 4, LEAP_BACK: 0.4, DOUBLE_TAP: 0.3, LEAP_FLASH: 0.3,
  MAX_LINES: 96,
};

/** La fuerza del agarre según cuánto lleva: del 35 % al 100 % en RAMP_TIME s (Grip.ramp). */
export function ramp(held) { return THREE.MathUtils.lerp(STEEL.RAMP_FROM, 1, THREE.MathUtils.clamp(held / STEEL.RAMP_TIME, 0, 1)); }
/** Las teclas de fábrica de los dos agarres (como el arranque de Godot). El metal se enciende aparte (F1, F2). */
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
  // balanceo (E en el aire, con hierro) y freno de caída (Espacio sostenido, con acero y una moneda)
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
  /** Con E sostenida desde el aire vas de ancla en ancla: se suelta solo al subir más allá del ancla y agarra la siguiente. */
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
    // una moneda que empujás contra la superficie que toca (el piso donde está, o la pared de la que rebotó) es un ancla
    if (sign <= 0 || !c) return false;
    const n = c.state === 'rest' ? c.normal
      : c.wall && tmp.copy(c.pos).sub(c.wall.point).dot(c.wall.normal) < STEEL.TOUCH ? c.wall.normal : null;
    return !!n && to.copy(item.position).sub(chest).normalize().dot(n) < STEEL.INTO_SURFACE;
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
      if (item.kind === 'npc') continue;   // (L49: a la gente no se la empuja ni se la tira; sí con las habilidades de hierro)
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
    return registry.list().filter((i) => i.kind !== 'npc' && chest.distanceTo(i.position) <= reachFor(i, strength, 1));
  }

  /** L41: el agarre queda en lo que elegiste; si se pierde (algo se interpone, se aleja o desaparece) no agarra otro
   *  hasta que sueltes la tecla (`only`). */
  function grab(grip, item) {
    grip.target = item; grip.held = 0; grip.only = true; stats.grabs++;
    trauma = Math.min(1, trauma + (grip.sign > 0 ? STEEL.TRAUMA_PUSH : STEEL.TRAUMA_PULL));
  }
  function drop(grip) { grip.target = null; grip.held = 0; }

  /** Un paso de un agarre: suma a `acc` lo que te mueve a vos y mueve la moneda si es liviana. */
  function stepGrip(grip, dt) {
    const strength = allomancy.strength(grip.metal);
    if (!grip.input || strength <= 0) { if (grip.target) drop(grip); return; }
    const shot = grip.target?.kind === 'coin' && grip.target.ref?.shot;   // (L43: la del clic derecho llega más lejos)
    if (grip.target && (!registry.list().includes(grip.target) || (grip.target.kind === 'body' && !grip.target.ref.body.alive) || !visible(grip.target)
      || chest.distanceTo(grip.target.position) > (shot ? coins.COIN.SHOT_RANGE : reachFor(grip.target, strength, grip.sign) * 1.1))) {
      drop(grip); api.onLost?.(grip.name);   // (L43: se cortó: se suelta el poder)
      return;
    }
    if (!grip.target) { if (grip.only) return; const item = pick(grip, strength); if (item) grab(grip, item); else return; }
    const item = grip.target, c = item.kind === 'coin' ? item.ref : null;
    grip.held += dt;
    const s = strength * ramp(grip.held), anchored = anchoredFor(item, grip.sign);
    if (c && anchored && grip.sign > 0) c.pinned = true;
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
    const np = item.kind === 'npc' ? item.ref : null;   // L27: el soldado (Npc.apply_allomantic_impulse)
    const target = {
      center: item.position, mass: anchored ? 0 : item.mass,
      velocity: c ? c.vel : pb ? bodyVel.fromArray(pb.body.velocity) : np ? np.velocity : zero,
      impulse: c ? (dv) => {
        if (c.boost) return;   // (L43: la del clic derecho la acelera coins.js)
        coins.free(c); c.vel.x += dv.x; c.vel.y += dv.y; c.vel.z += dv.z;
        const sp = c.vel.length(), cap = coins.COIN.PUSHED_SPEED;   // (L43: suelta, no sale disparada a más de 20 m/s)
        if (sp > cap) c.vel.multiplyScalar(cap / sp);
      }
        : pb ? (dv) => { pb.body.applyImpulse([dv.x * pb.mass, dv.y * pb.mass, dv.z * pb.mass]); stats.kicks++; }
        : np ? (dv) => np.applyImpulse(dv) : null,
    };
    const a = pushPull(chest, STEEL.USER_MASS, target, s, grip.sign, dt, effectiveReach(target.mass, senseRange(strength)));
    acc.x += a.x; acc.y += a.y; acc.z += a.z;
    if (anchored && grip.sign < 0) cushion(item);
  }

  // --- the drawing: one thread of mist per grip, and a faint one to what you are aiming at; nothing to the rest ---
  const threads = scene ? Array.from({ length: 4 }, () => createMistThread(scene)) : [];
  const start = new THREE.Vector3();
  function draw(senseStrength) {
    let n = 0;
    const swinging = swingAnchor?.item ?? null;
    const tied = [grips.push.target, grips.pull.target, leapFlash > 0 && leapCoin ? leapCoin.item : null, swinging];
    // el cuerpo hace el gesto hacia el metal que agarra
    if (tied[1]) player.gesture?.('pull', tied[1].position); else if (tied[0]) player.gesture?.('push', tied[0].position);
    const colors = [MIST.steel, MIST.iron, MIST.steel, MIST.iron];
    const aim = senseStrength > 0 && !tied.some(Boolean) ? api.aimed : null;
    const list = registry.list();
    threads.forEach((thread, i) => {
      let item = tied[i], color = colors[i], other = color, strength = 0.95;
      if (i === 0 && aim) {   // nothing held: slot 0 shows what a click would take, in the colour of the power (or both)
        item = aim.item; strength = 0.7;
        color = MIST[aim.pull ? 'iron' : 'steel'];
        other = MIST[aim.push ? 'steel' : 'iron'];
      }
      if (!item || !list.includes(item)) { thread.hide(); return; }
      start.copy(player.position).y += STEEL.CHEST;
      const J = i === 3 && player.man?.joints;   // la liana sale de las manos
      if (J) start.copy(J.handL).add(J.handR).multiplyScalar(0.5);
      thread.show(start, item.position, color, other, strength, time, camera);
      n++;
    });
    api.lineCount = n;
  }

  coins.keep = (c) => !!c.item && (c.item === grips.push.target || c.item === grips.pull.target);
  const api = {
    grips, stats, STEEL, lineCount: 0, aimed: null, reachable, swingHeld: false, brakeHeld: false,
    get fov() { return fov; },
    get trauma() { return trauma; },
    get leapReady() { return leapCd <= 0; },
    press(which) { grips[which].input = true; },
    release(which) { grips[which].input = false; grips[which].only = false; },
    /** Empuja esa moneda (la de combate, L24) mientras no se suelte: no agarra otra cosa aunque la pierda. */
    pushCoin(coin) { const g = grips.push; g.input = true; g.only = true; grab(g, coin.item); },
    /** The pull key: pressed in the air it swings, unless you aim at something loose (that you pull) or no anchor is up there. */
    pullKey(down) {
      const loose = api.aimed && api.aimed.item.kind !== 'fixed';
      if (down && !player.ctl.onFloor && !loose && allomancy.strength('iron') > 0 && swingPick()) { api.swingHeld = true; return; }
      if (!down) api.swingHeld = false;
      api[down ? 'press' : 'release']('pull');
    },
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
    // (el Empuje y el Tirón los usan las ranuras, L13: progression/slots.js)
    const hold = (e, on) => { if (e.code === 'Space') api.brakeHeld = on; };
    addEventListener('keydown', (e) => { if (!e.repeat && !e.ctrlKey && !e.metaKey) hold(e, true); });
    addEventListener('keyup', (e) => hold(e, false));
    addEventListener('blur', () => { api.release('push'); api.release('pull'); api.swingHeld = api.brakeHeld = false; });
    addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const now = performance.now() / 1000;
      if (lastSpace >= 0 && now - lastSpace < STEEL.DOUBLE_TAP && api.leap()) { lastSpace = -1; return; }
      lastSpace = now;
    });
  }
  return api;
}
