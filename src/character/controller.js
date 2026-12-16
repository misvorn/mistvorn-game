// El cuerpo del jugador: una cápsula cinemática (sin física de cuerpos) que camina, corre, salta y cae contra el suelo
// (heightAt del terreno) y contra lo que no se atraviesa (mallas fijas, juntas en un BVH de three-mesh-bvh). Los números
// salen de scripts/player/player.gd: correr y esprintar, aceleración en el suelo y en el aire,
// saltos con altura y distancia según la velocidad, y pendientes de más de 45° que no sostienen.
//   const ctl = createController({ heightAt, meshes, start });
//   ctl.update(dt, { x, y, jump, jumpHeld, walk, sprint, crouch, roll }, yaw)   (x: derecha, y: adelante, respecto de la cámara;
//     jump, crouch y roll son pulsaciones: se consumen)
// Agacharse (crouch alterna): la cápsula baja a CROUCH_HEIGHT y anda a CROUCH_SPEED; no se para si no hay lugar.
// Rodar (roll en el piso): ROLL_TIME s a ROLL_SPEED hacia donde pulsas (o adelante), con la cápsula a ROLL_HEIGHT.
// En el aire, roll es la misma voltereta sin empujón (no suma velocidad: encadenarla con el salto no acelera).
// Cuerpos de la física (setSolids): cajas orientadas que la cápsula y los rayos no atraviesan; las livianas se corren.
// Deslizarse: crouch corriendo a más de SLIDE_MIN_SPEED; se mueve como la voltereta.
// Saltar perdona: vale hasta COYOTE s después de salir de un borde (si no saltó), y un salto pulsado hasta JUMP_BUFFER s
// antes de tocar el piso (o de terminar una voltereta) sale al apoyarse.
// Nadar: donde el agua (waterAt) cubre más de SWIM_DEPTH, flota con los pies SWIM_FLOAT bajo la superficie y anda a
// SWIM_SPEED de correr; saltando sale, solo con una orilla o pared delante.
// Bordes: en el aire, yendo contra una pared con un borde a mano (LEDGE_REACH sobre los pies, libre arriba y con lugar
// para pararse), se cuelga con los pies HANG_DROP abajo; adelante o saltar trepa en CLIMB_TIME s, atrás o roll suelta.
//   ctl.position (los pies), ctl.velocity, ctl.onFloor, ctl.groundAt(x, z), ctl.cast(origen, dirección, largo)
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FEEL } from './feel-tuning.js';

export const RADIUS = 0.3, HEIGHT = 1.7;
const GRAVITY = 9.8;
const RUN = 6, SPRINT = 9, WALK = 1.6, TROT_RAMP = 0.3, WALK_RESET = 0.3;   // walk_speed y _walk_limit
const GROUND_ACCEL = 30, GROUND_BRAKE = 22, AIR_ACCEL = 8;
// L44: en un salto común (no empujado ni volando rápido) se corrige menos y cuesta más frenarlo o darlo vuelta
const JUMP_AIR_ACCEL = 4, JUMP_AIR_BACK = 0.4;   // (con peso: frenar de correr lleva 0,27 s)
// Parkour (esprintando contra algo): hasta VAULT_MAX se salta por encima sin frenar; hasta CLIMB_MAX se corre pared
// arriba y se sube. En el aire contra una pared, saltar rebota (uno por pared hasta volver a pisar).
const LOW = 0.75;   // up to here she clears it in stride, without raising her hips much
const VAULT_TIMES = { vault: 0.56, vault2: 0.64, vault3: 0.72 };   // (más lentos que en Godot: que se vea el salto)
const RUN_UP = 0.42, MANTLE_FROM = 1.05;   // trepando: la parte que corre pared arriba, y a cuánto bajo el borde pasa a izarse
const VAULT_MIN = 0.36, VAULT_MAX = 1.35, CLIMB_MAX = 3.8, KICK_OUT = 6, KICK_UP = 5.6, KICK_REACH = 0.35;
// en el aire, empujando contra una pared mientras cae, se afirma y baja a WALL_SLIDE; saltar desde ahí rebota (Mario)
const WALL_SLIDE = 2, SLIDE_REACH = 0.15;
// trepando: soltar Shift antes de izarse la deja colgada (si la pared da para colgar); soltarlo justo antes de
// llegar todavía corre pared arriba durante CLIMB_GRACE s
const CLIMB_GRACE = 0.6;
const JUMP_CUT = 1.8;   // soltando el salto mientras sube, esta gravedad de más: un toque salta mucho menos
const JUMP_HEIGHT = [1.0, 1.5], JUMP_DIST = [2.0, 3.0];   // parado y corriendo
const FLOOR = Math.cos(THREE.MathUtils.degToRad(45));      // floor_max_angle
const SUBSTEP = 1 / 240;   // (a 15 m/s de caída son 6 cm por paso: no cruza una pared de 30 cm)
const CROUCH_HEIGHT = 1.15, CROUCH_SPEED = 0.2 * RUN;         // CROUCH_SPEED de player.gd
const ROLL_HEIGHT = 0.9, ROLL_SPEED = 7.5, ROLL_TIME = 0.75;   // roll_speed, roll_duration
/** FL5 (hipótesis): la voltereta es invulnerable de IFRAMES[0] a IFRAMES[1] s de empezar; si el golpe llega en los primeros
 *  PERFECT s de esa ventana, es una esquiva perfecta. Los lee `ctl.iframes`. */
export const ROLL = { TIME: ROLL_TIME, IFRAMES: [0.08, 0.4], PERFECT: 0.15, STAGGER: 0.3 };
const ROLL_BUFFER = 0.35;
// frenadas: cambiar de golpe de dirección corriendo, o soltar esprintando, se afirma en el piso
const SKID = { turn: 0.36, stop: 0.45 }, SKID_TURN_FROM = 5.5, SKID_STOP_FROM = 7.2;
// contra una pared: de cerca se apoyan las manos (BRACE); esprintando contra una que no se puede trepar, corre unos
// pasos arriba y resbala. Colgado, A y D se desplazan por el borde (SHIMMY m/s).
const BRACE = 0.38, SCRAMBLE_UP = 2, SCRAMBLE_TIME = 0.55, SLIP_TIME = 0.8, FLIP_TIME = 0.75, SHIMMY = 1.3;
// balanceo (como Spider-Man): una cuerda al ancla; se recoge para no rozar el piso, WASD empuja el péndulo y al soltar
// sales con envión. En el aire, rápido, WASD curva el vuelo sin sumar velocidad (AIR_STEER rad/s).
const ROPE_AT = 1.2, ROPE_CLEAR = 2, REEL = 9, SWING_ACCEL = 10, SWING_PUMP = 5, SWING_MAX = 21;
const ROPE_MIN = 4;
const SWING_GRAVITY = 0.6, SWING_KEEP = 0.85, PUMP_TO = 17;   // colgado pesa más (péndulo vivo); al tensarse conserva KEEP
const FLING = 1.05, FLING_UP = 1.5, FLING_VY = 9, AIR_STEER = 1.8, STEER_FROM = 8;
// golpes (m/s): caer a EPIC (unos 6 m) es un aterrizaje a lo grande; a HURT (unos 17 m), o chocar de frente a CRASH_HURT,
// duele. `lock`: cuánto no responde. Con peltre aguanta un 30 % más; rodar (Q justo antes) salva el aterrizaje.
const EPIC = 10.5, HURT = 18, CRASH = 13, CRASH_HURT = 20;
const IMPACTS = { epic: { dur: 0.8, lock: 0.35 }, crash: { dur: 0.8, lock: 0.5 }, hurt: { dur: 3.2, lock: 3.2 } };
const HORIZONTAL_IMPACT = 0.6;   // player.gd: parte de la velocidad perdida de costado que cuenta como golpe (L15)
const SHOVED_TIME = 0.35, SHOVE_MIN = 2, SHOVED_FRICTION = 0.25, PUSH_FLY = 4;   // player.gd _shoved, _push_slide y 'accel > 4 vuela' (W18)
const SLIDE_MIN_SPEED = 4;
const SWIM_DEPTH = 1.3, SWIM_FLOAT = 0.1, SWIM_SPEED = 0.4;
const LEDGE_REACH = [1.6, 2.6], HANG_DROP = 2.0, CLIMB_TIME = 0.85;   // (Godot agarra desde 1 m: colgado, los pies quedaban bajo el piso)
const ROOF_FLOOR = Math.cos(THREE.MathUtils.degToRad(54));   // meshes (tiled roofs go up to 52°); the terrain stays at 45°
const SNAP = 0.3;          // bajando un escalón o una loma, sigue pegado al suelo si está a menos de esto
const STEP_UP = 0.35;      // sube solo un escalón de hasta esto; más alto hay que saltar
const COYOTE = 0.1, JUMP_BUFFER = 0.12;   // (s) notes/port-web-game-feel.md: no estaban en player.gd

/** Las mallas, juntas en una sola geometría en coordenadas del mundo y con su BVH. Null si no hay ninguna. */
function buildBVH(meshes) {
  if (!meshes.length) return null;
  const parts = meshes.map((m) => {
    m.updateMatrixWorld(true);
    const g = new THREE.BufferGeometry().setAttribute('position', m.geometry.attributes.position.clone());
    // (LG2: de qué es cada cara, para romper el piso como corresponde: `mat` en lo que devuelve cast)
    const n = g.attributes.position.count, mat = m.geometry.attributes.aMat, kinds = new Uint8Array(n);
    for (let i = 0; i < n; i++) kinds[i] = mat ? Math.round(mat.getX(i)) : 2;
    g.setAttribute('aMat', new THREE.BufferAttribute(kinds, 1));
    g.setIndex(m.geometry.index?.clone() ?? null);
    return g.applyMatrix4(m.matrixWorld).toNonIndexed();
  });
  return new MeshBVH(mergeGeometries(parts));
}

export function createController({ heightAt, waterAt = () => null, meshes = [], start = new THREE.Vector3() }) {
  const bvh = buildBVH(meshes);
  /** L64: mallas que se pueden sacar en juego (el vitral que se rompe): { mesh, bvh, onImpact } (addDynamic / removeDynamic). */
  const dyn = [];
  const position = start.clone(), velocity = new THREE.Vector3();
  const seg = new THREE.Line3(), box = new THREE.Box3(), triPt = new THREE.Vector3(), capPt = new THREE.Vector3();
  const push = new THREE.Vector3(), before = new THREE.Vector3(), dir = new THREE.Vector3(), n = new THREE.Vector3();
  const ray = new THREE.Ray(), pre = new THREE.Vector3(), resolved = new THREE.Vector3();
  let lowContact = Infinity;   // la altura del punto más bajo que tocó la última separación
  const lowAt = new THREE.Vector3();   // y dónde está
  let airT = 1;   // (s) desde que tocó piso por última vez
  let onFloor = false, walkT = 0, stillT = 0, hcap = WALK;
  let chargeT = 0, chargeSpeed = 0;
  const chargeDir = new THREE.Vector3();
  let tall = HEIGHT, crouched = false, rollT = 0, rollCd = 0, rollBuffer = 0, airRoll = false;
  const facing = new THREE.Vector3(0, 0, -1), rollDir = new THREE.Vector3();
  let sliding = false, swimming = false, hanging = false, climbT = -1, ledgeCd = 0;
  // W18: la aceleración del acero y el hierro de este cuadro (allomantic) y cuánto queda de "empujado" (player.gd _shoved):
  // mientras dura, el piso no frena hasta clavarte ni el aire recorta la velocidad
  const ext = new THREE.Vector3();
  let shovedT = 0;
  const boost = { speed: 1, jump: 1, roll: 1 };   // W20: lo que suma el peltre (o resta su resaca)
  let jumpBuf = 0, coyoteT = Infinity, jumped = false;   // salto guardado (s que le quedan), s desde el último piso
  // feel-tuning (salto): hop, solo en un salto común (jump()); gmul, la gravedad de este cuadro; extraV2, lo que la caída
  // más pesada sumó a vy² (se descuenta del golpe al aterrizar: el daño por caída queda como antes)
  let hop = false, hopY = 0, gmul = 1, extraV2 = 0;   // hopY: de dónde saltó
  const ledge = { top: new THREE.Vector3(), normal: new THREE.Vector3() }, climbFrom = new THREE.Vector3();

  // --- los cuerpos de la física: cajas orientadas { body, size, nudge } ---
  let solids = [], boxes = [];
  const ghosts = new Map();   // GL2: cuerpos que la Embestida ya rompió: no te chocan unos segundos (si no, te sacan volando)
  const lp0 = new THREE.Vector3(), lp1 = new THREE.Vector3(), sp = new THREE.Vector3(), bp = new THREE.Vector3(), seg3 = new THREE.Line3();
  const lo3 = new THREE.Vector3(), ld3 = new THREE.Vector3(), bn = new THREE.Vector3();
  /** Una vez por cuadro: las cajas cercanas, con su lugar de la última lectura. */
  function gather() {
    boxes = [];
    for (const s of solids) {
      if (!s.body.alive || ghosts.has(s.body)) continue;
      const p = s.body.position, half = new THREE.Vector3(...s.size).multiplyScalar(0.5);
      if (Math.hypot(p[0] - position.x, p[2] - position.z) > 9 + half.length()) continue;
      const center = new THREE.Vector3().fromArray(p), q = new THREE.Quaternion().fromArray(s.body.rotation);
      boxes.push({ solid: s, center, q, inv: q.clone().invert(), half, box: new THREE.Box3(half.clone().negate(), half), r: half.length(), nudged: false });
    }
  }
  /** Saca la cápsula (en `seg`) de las cajas. */
  function resolveBoxes() {
    for (const b of boxes) {
      sp.addVectors(seg.start, seg.end).multiplyScalar(0.5);
      if (sp.distanceTo(b.center) > b.r + tall / 2 + RADIUS) continue;
      lp0.copy(seg.start).sub(b.center).applyQuaternion(b.inv);
      lp1.copy(seg.end).sub(b.center).applyQuaternion(b.inv);
      seg3.set(lp0, lp1);
      sp.addVectors(lp0, lp1).multiplyScalar(0.5);
      for (let i = 0; i < 4; i++) { b.box.clampPoint(sp, bp); seg3.closestPointToPoint(bp, true, sp); }
      b.box.clampPoint(sp, bp);
      let d = sp.distanceTo(bp);
      if (d >= RADIUS) continue;
      if (d > 1e-5) { bn.subVectors(sp, bp).divideScalar(d); d = RADIUS - d; } else {
        // el eje metido en la caja: sale por la cara más cercana
        const pen = ['x', 'y', 'z'].map((k) => [b.half[k] - Math.abs(sp[k]), k]).sort((x, y) => x[0] - y[0])[0];
        bn.set(0, 0, 0)[pen[1]] = Math.sign(sp[pen[1]]) || 1;
        d = pen[0] + RADIUS;
      }
      bp.applyQuaternion(b.q).add(b.center);
      bn.applyQuaternion(b.q);
      if (bp.y < lowContact) { lowContact = bp.y; lowAt.copy(bp); }
      seg.start.addScaledVector(bn, d); seg.end.addScaledVector(bn, d);
      if (b.solid.nudge && !b.nudged && Math.abs(bn.y) < 0.5) {   // lo liviano se corre al llevárselo por delante
        const into = -(velocity.x * bn.x + velocity.z * bn.z), k = Math.min(into, 4) * 0.35 * b.solid.nudge / 1000;
        if (into > 0.5) { b.nudged = true; b.solid.body.applyImpulse([-bn.x * k, 0, -bn.z * k]); }
      }
    }
  }
  /** El rayo contra las cajas: la más cercana a menos de `far`, o null. */
  function castBoxes(origin, direction, far) {
    let best = null;
    for (const b of boxes) {
      lo3.copy(origin).sub(b.center).applyQuaternion(b.inv);
      ld3.copy(direction).applyQuaternion(b.inv);
      let near = 0, out = far, axis = null, ok = true;
      for (const k of ['x', 'y', 'z']) {
        if (Math.abs(ld3[k]) < 1e-9) { if (Math.abs(lo3[k]) > b.half[k]) { ok = false; break; } continue; }
        let t0 = (-b.half[k] - lo3[k]) / ld3[k], t1 = (b.half[k] - lo3[k]) / ld3[k];
        if (t0 > t1) [t0, t1] = [t1, t0];
        if (t0 > near) { near = t0; axis = k; }
        out = Math.min(out, t1);
        if (near > out) { ok = false; break; }
      }
      if (!ok || !axis || (best && near >= best.distance)) continue;
      const normal = new THREE.Vector3(); normal[axis] = -Math.sign(ld3[axis]);
      best = { distance: near, point: origin.clone().addScaledVector(direction, near), normal: normal.applyQuaternion(b.q) };
    }
    return best;
  }

  /** Normal del terreno en (x, z), por diferencias. */
  function terrainNormal(x, z, out) {
    const e = 0.25;
    return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
  }

  /** Lo primero que toca un rayo contra las mallas: { distance, point, normal } o null. */
  function cast(origin, direction, far = Infinity, withSolids = true) {
    let hit = null;
    if (bvh) {
      ray.set(origin, direction);
      hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far);
      if (hit) { hit.mat = bvh.geometry.attributes.aMat.getX(hit.face.a); hit.normal = hit.face.normal.clone(); if (hit.normal.dot(direction) > 0) hit.normal.negate(); }
    }
    for (const h of dyn) {   // L64
      ray.set(origin, direction);
      const d = h.bvh.raycastFirst(ray, THREE.DoubleSide, 0, hit ? hit.distance : far);
      if (d) { hit = d; hit.normal = d.face.normal.clone(); if (hit.normal.dot(direction) > 0) hit.normal.negate(); hit.dynamic = h; }
    }
    const solid = withSolids && boxes.length ? castBoxes(origin, direction, hit ? hit.distance : far) : null;
    return solid ?? hit;
  }

  /** Separa la cápsula de las mallas; devuelve cuánto la movió (en `push`). */
  function resolveMeshes() {
    push.set(0, 0, 0);
    lowContact = Infinity;
    if (!bvh && !boxes.length && !dyn.length) return push;
    seg.start.copy(position).y += RADIUS;
    seg.end.copy(position).y += tall - RADIUS;
    before.copy(seg.start);
    let rammed = null;
    const scan = (b, h) => b.shapecast({
      intersectsBounds: (bb) => {
        box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end);
        box.min.addScalar(-RADIUS); box.max.addScalar(RADIUS);
        return bb.intersectsBox(box);
      },
      intersectsTriangle: (tri) => {
        const d = tri.closestPointToSegment(seg, triPt, capPt);
        if (d >= RADIUS) return;
        if (h) rammed = h;
        if (triPt.y < lowContact) { lowContact = triPt.y; lowAt.copy(triPt); }
        // (si el eje de la cápsula corta el triángulo no hay hacia dónde: sale por la normal, del lado de donde venía)
        if (d < 1e-6) tri.getNormal(dir); else dir.subVectors(capPt, triPt).normalize();
        seg.start.addScaledVector(dir, RADIUS - d);
        seg.end.addScaledVector(dir, RADIUS - d);
      },
    });
    if (bvh) scan(bvh, null);
    for (const h of dyn.slice()) scan(h.bvh, h);
    if (rammed?.onImpact) rammed.onImpact({ kind: 'ram', speed: velocity.length(), point: position.clone() });   // L64: lo chocaste a velocidad
    resolveBoxes();
    push.subVectors(seg.start, before);
    position.add(push);
    return push;
  }

  /** Lo que tocó lo frena: contra un piso (normal hacia arriba) queda apoyado; contra una pared pierde lo que iba hacia ella. */
  function touch(normal, limit = FLOOR) {
    if (normal.y > limit) { onFloor = true; if (velocity.y < 0) velocity.y = 0; return; }
    const into = velocity.dot(normal);
    if (into < 0) velocity.addScaledVector(normal, -into);
  }

  function step(h) {
    if (!swimming || velocity.y > 2) {
      if (gmul !== 1 && velocity.y < 0) extraV2 += 2 * -velocity.y * (gmul - 1) * GRAVITY * h;
      velocity.y -= GRAVITY * gmul * h;
    }
    position.addScaledVector(velocity, h);
    airT = onFloor ? 0 : airT + h;
    // (recién apoyado: contra el borde de un escalón queda colgado unos mm sobre el piso, sin tocarlo)
    const wasFloor = airT < 0.1 && velocity.y <= 0;
    onFloor = false;
    pre.copy(position);
    const p = resolveMeshes();
    if (p.lengthSq() > 1e-12) {
      n.copy(p).normalize();
      if (!(wasFloor && n.y <= ROOF_FLOOR && lowContact < pre.y + STEP_UP && climb())) {
        if (n.y > ROOF_FLOOR && velocity.y <= 0) standStill(p.length() / n.y);
        touch(n, ROOF_FLOOR);
      }
    }
    const ground = heightAt(position.x, position.z);
    if (position.y < ground) {
      position.y = ground;
      touch(terrainNormal(position.x, position.z, n));
    }
    // Pegado al suelo bajando: si recién estaba apoyado y no sube, busca piso un poco más abajo.
    if (wasFloor && !onFloor) {
      const below = groundAt(position.x, position.z);
      if (position.y - below < SNAP && terrainOrMeshFloor(below)) {
        resolved.copy(position);
        position.y = below;
        onFloor = true;
        velocity.y = 0;
        // (en una rampa la punta de la cápsula queda un poco adentro y sale; si la empuja de costado es que estaba
        // apoyada en el borde de un escalón recién subido, que el piso bajo el centro no ve: se queda ahí)
        const r = resolveMeshes();
        if (r.x * r.x + r.z * r.z > 1e-6) position.copy(resolved);
      }
    }
  }

  /** Standing on a slope or an edge, gravity must not creep her downhill: lift her straight up instead of along the
   * normal (unless that leaves her pushed sideways by something else). */
  const slid = new THREE.Vector3();
  function standStill(up) {
    slid.copy(position);
    position.copy(pre).y += up;
    const r = resolveMeshes();
    if (r.x * r.x + r.z * r.z > 4e-6) position.copy(slid);
  }

  /** Chocó algo bajo apoyado en el piso: lo prueba subido STEP_UP y, si arriba está libre, se para encima. */
  function climb() {
    resolved.copy(position);
    position.copy(pre).y += STEP_UP;
    const q = resolveMeshes();
    if (q.x * q.x + q.z * q.z < 1e-8) {
      // (el piso del escalón, apenas pasando el borde que tocó: el centro todavía no está encima)
      const ax = lowAt.x - pre.x, az = lowAt.z - pre.z, al = Math.hypot(ax, az) || 1;
      const top = groundAt(lowAt.x + ax / al * 0.02, lowAt.z + az / al * 0.02);
      if (top > pre.y - 0.05 && top <= pre.y + STEP_UP) {
        position.y = top;
        // (bajado a ese piso puede rozar el borde de otro escalón: si lo empuja de costado, no subió)
        const r = resolveMeshes();
        if (r.x * r.x + r.z * r.z < 1e-6) { onFloor = true; velocity.y = 0; return true; }
      }
    }
    position.copy(resolved);
    return false;
  }

  /** El piso hallado por groundAt, ¿se puede pisar (no es una pared de más de 45°)? */
  function terrainOrMeshFloor(y) {
    const hit = cast(n.set(position.x, position.y + 0.5, position.z), dir.set(0, -1, 0), 0.5 + SNAP + 0.01);
    if (hit && Math.abs(hit.point.y - y) < 1e-3) return hit.normal.y > ROOF_FLOOR;
    return terrainNormal(position.x, position.z, n).y > FLOOR;
  }

  /** La altura del piso en (x, z) bajo el jugador: el terreno o lo que haya encima (para los pies del monigote). */
  function groundAt(x, z) {
    const g = heightAt(x, z);
    const hit = cast(capPt.set(x, position.y + 0.6, z), triPt.set(0, -1, 0), position.y + 0.6 - g);
    return hit ? Math.max(g, hit.point.y) : g;
  }

  /** ¿Cabe parado (o de `h` m de alto) donde está? */
  function fits(h) {
    const was = tall;
    tall = h;
    const deep = api.inside();
    tall = was;
    return deep < 0.01;
  }

  /** La altura de la cápsula según lo que hace; si al volver a pararse no hay lugar, queda agachado. */
  function setTall() {
    const want = rollT > 0 ? ROLL_HEIGHT : crouched ? CROUCH_HEIGHT : HEIGHT;
    if (want > tall && !fits(want)) { crouched = true; tall = Math.max(tall, fits(CROUCH_HEIGHT) ? CROUCH_HEIGHT : tall); return; }
    tall = want;
  }

  /** ¿Hay un borde para colgarse adelante (`dir`)? Lo deja en `ledge`. */
  const upv2 = new THREE.Vector3();
  const lv = new THREE.Vector3(), lo = new THREE.Vector3(), ld = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), upv = new THREE.Vector3(0, 1, 0);
  /** Is there something between a point just outside the wall and the place she would end up? (A plinth or a cornice
   * is not a way in: without this she vaulted or climbed into the houses.) */
  const gapFrom = new THREE.Vector3(), gapDir = new THREE.Vector3();
  function walled(face, inward, to, y) {
    gapFrom.copy(face).addScaledVector(inward, -0.35).setY(y);
    gapDir.copy(to).setY(y).sub(gapFrom);
    const far = gapDir.length() + RADIUS;
    gapDir.normalize();
    return [0.45, 1.1, 1.6].some((h) => cast(gapFrom.setY(y + h), gapDir, far));
  }

  function findLedge(dir) {
    const wall = cast(lo.copy(position).setY(position.y + 1.2), dir, RADIUS + 0.2);
    if (!wall || Math.abs(wall.normal.y) > 0.3) return false;
    const nh = lv.copy(wall.normal).setY(0).normalize();
    lo.copy(wall.point).addScaledVector(nh, -0.35).setY(position.y + LEDGE_REACH[1] + 0.4);
    const top = cast(lo, down, LEDGE_REACH[1] + 0.4 - LEDGE_REACH[0]);
    if (!top || top.normal.y < 0.6) return false;
    if (cast(lo.copy(top.point).setY(top.point.y + 0.1), upv, 1.8)) return false;   // libre arriba
    if (walled(wall.point, nh.clone().negate(), top.point.clone().addScaledVector(nh, -0.1), top.point.y)) return false;
    ledge.top.copy(top.point);
    ledge.normal.copy(nh);
    // que quepa parado arriba
    const was = lo.copy(position);
    position.copy(top.point).addScaledVector(nh, -0.45).setY(top.point.y + 0.02);
    const ok = fits(HEIGHT);
    position.copy(was);
    if (!ok) return false;
    ledge.wall = wall.point.clone();
    return true;
  }

  function grab() {
    hanging = true; upHeld = true; climbT = -1; jumpBuf = 0; coyoteT = Infinity;
    position.copy(ledge.wall).addScaledVector(ledge.normal, RADIUS + 0.07).setY(ledge.top.y - HANG_DROP);
    velocity.set(0, 0, 0);
    rollT = 0; crouched = false;
  }

  let trav = null, kicked = false, styles = 0, blow = null, rope = null, staggerT = 0;
  let skid = null, brace = null, onWall = false, upHeld = false, sprintT = 0, slipT = 0, flipT = 0, scrambleCd = 0, shimmy = 0, ledgeEnd = 0;
  const wallN = new THREE.Vector3(), wallAt = new THREE.Vector3(), slipN = new THREE.Vector3(), slipAt = new THREE.Vector3();
  const tan = new THREE.Vector3(), was3 = new THREE.Vector3();
  /** Colgado: un paso por el borde hacia `s` (±1 a lo largo de la pared), si sigue habiendo borde. */
  function sidle(s, dt) {
    const keep = { top: ledge.top.clone(), normal: ledge.normal.clone(), wall: ledge.wall.clone() };
    was3.copy(position);
    position.addScaledVector(tan, s * SHIMMY * dt);
    if (findLedge(ld.copy(keep.normal).negate()) && Math.abs(ledge.top.y - keep.top.y) < 0.25) { grab(); return true; }
    position.copy(was3); ledge.top.copy(keep.top); ledge.normal.copy(keep.normal); ledge.wall = keep.wall;
    return false;
  }
  /** ¿Una pared al alcance de las manos, adelante? */
  function feelWall(dir) {
    const hit = cast(lo.copy(position).setY(position.y + 1.25), ld.copy(dir).setY(0).normalize(), RADIUS + BRACE);
    brace = hit && Math.abs(hit.normal.y) < 0.3 && hit.normal.dot(ld) < -0.7
      ? { point: hit.point.clone(), normal: hit.normal.clone().setY(0).normalize() } : null;
  }
  const out3 = new THREE.Vector3();
  function release() {
    if (!rope) return;
    rope = null;
    if (onFloor) return;
    velocity.x *= FLING; velocity.z *= FLING; velocity.y = Math.min(Math.max(velocity.y, 0) + FLING_UP, FLING_VY);   // (más hacia adelante que hacia arriba)
    velocity.clampLength(0, SWING_MAX + 4);
    hcap = Math.hypot(velocity.x, velocity.z); shovedT = SHOVED_TIME; jumped = false;
  }
  /** La cuerda es una liana: no se estira nunca. Lo que ibas hacia afuera se convierte en péndulo (la velocidad sigue,
   * tangente). */
  function pendulum(h) {
    const free = rope.point.y - groundAt(position.x, position.z) - ROPE_AT - ROPE_CLEAR;
    if (rope.len > free) rope.len = Math.max(rope.len - REEL * h, free, 2);
    velocity.y -= GRAVITY * SWING_GRAVITY * h;   // (subiendo y bajando: no regala energía)
    velocity.clampLength(0, SWING_MAX);
    out3.copy(position).y += ROPE_AT;
    out3.sub(rope.point);
    const d = out3.length();
    if (d <= rope.len) {   // la liana nunca queda floja: así se tensa en el punto más cercano, sin tirón
      if (out3.y < 0) rope.len = Math.max(d, Math.min(rope.len, ROPE_MIN));
      return;
    }
    out3.divideScalar(d);
    position.addScaledVector(out3, rope.len - d);
    const v = velocity.dot(out3);
    if (v <= 0) return;
    const speed = velocity.length();
    velocity.addScaledVector(out3, -v);
    const left = velocity.length();
    if (left > 0.5) velocity.multiplyScalar(Math.min(speed * (v > 4 ? SWING_KEEP : 1), SWING_MAX) / left);
  }
  const last = new THREE.Vector3().copy(position);
  function hurt(kind) {
    blow = { kind, t: 0 };
    rope = null;
    rollT = 0; rollBuffer = 0; trav = null;
    if (kind === 'hurt') { velocity.x *= 0.2; velocity.z *= 0.2; }
  }
  const kickN = new THREE.Vector3();

  function fitsAt(p) {
    const was = position.clone();
    position.copy(p);
    const ok = fits(HEIGHT);
    position.copy(was);
    return ok;
  }

  /** ¿Hay algo adelante para pasarle por encima o treparlo? Si lo hay, arranca el movimiento. */
  function tryTraverse(move, sprinting) {
    const dir = new THREE.Vector3().copy(move).setY(0).normalize(), speed = Math.hypot(velocity.x, velocity.z);
    const reach = RADIUS + 0.25 + speed * 0.07;
    let wall = null;
    for (const up of [0.45, 1.2, 2.0]) if ((wall = cast(lo.copy(position).setY(position.y + up), dir, reach))) break;
    if (!wall || Math.abs(wall.normal.y) > 0.3) return false;
    const inward = wall.normal.clone().setY(0).normalize().negate();
    if (inward.dot(dir) < 0.6) return false;
    if (speed > 5 && onFloor && cast(lo.copy(position).setY(position.y + CLIMB_MAX + 0.25), dir, reach + 0.3)) {
      // demasiado alta: unos pasos pared arriba y resbala
      if (scrambleCd > 0 || !sprinting) return false;
      const from = position.clone(), at = wall.point.clone().addScaledVector(inward, -RADIUS - 0.05).setY(from.y);
      const lid = cast(lo.copy(at).setY(from.y + 1), upv, SCRAMBLE_UP + HEIGHT);   // an overhang stops the run up
      const up = lid ? THREE.MathUtils.clamp(lid.point.y - from.y - HEIGHT - 0.1, 0, SCRAMBLE_UP) : SCRAMBLE_UP;
      trav = { kind: 'scramble', t: 0, dur: SCRAMBLE_TIME, from, to: at.clone().setY(from.y + up), inward, wall: wall.point.clone() };
      scrambleCd = 1.6; velocity.set(0, 0, 0); rollT = 0; crouched = false; onFloor = false;
      return true;
    }
    const over = wall.point.clone().addScaledVector(inward, 0.12).setY(position.y + CLIMB_MAX + 0.6);
    const top = cast(over, down, CLIMB_MAX + 0.4);
    if (!top || top.normal.y < 0.7) return false;
    const h = top.point.y - position.y;
    if (h < VAULT_MIN || h > CLIMB_MAX) return false;
    const hangs = h >= HANG_DROP + 0.1;
    if (!sprinting && (!hangs || speed < 4)) return false;
    let to = null, over2 = false;
    if (h <= VAULT_MAX) {
      // ¿angosto? se cae del otro lado
      for (const d of [0.9, 1.3, 1.8]) {
        const q = wall.point.clone().addScaledVector(inward, d).setY(top.point.y + 0.3);
        const under = cast(q, down, h + 0.6);
        q.y = Math.max(heightAt(q.x, q.z), under ? under.point.y : -Infinity) + 0.02;
        if (q.y < top.point.y - 0.25 && fitsAt(q) && !walled(wall.point, inward, q, top.point.y)) { to = q; over2 = true; break; }
      }
    }
    if (!to) to = top.point.clone().addScaledVector(inward, 0.4).add(upv.clone().multiplyScalar(0.02));
    if (!fitsAt(to) || walled(wall.point, inward, to, top.point.y)) return false;
    const climbing = h > VAULT_MAX;
    // nor through an overhang above the way up (jettied upper floors)
    if (climbing && cast(lo.copy(wall.point).addScaledVector(inward, -RADIUS - 0.05).setY(position.y + 1.6), upv, Math.max(top.point.y - position.y - 0.9, 0.1))) return false;
    const via = climbing ? wall.point.clone().addScaledVector(inward, -RADIUS - 0.05).setY(Math.max(position.y, top.point.y - MANTLE_FROM))
      : wall.point.clone().setY(top.point.y + (h < LOW ? 0.08 : 0.3));
    const edge = wall.point.clone().addScaledVector(inward, -0.12).setY(top.point.y + 0.12);
    const style = climbing ? null : h < LOW ? 'hurdle' : speed > 7.5 && styles % 3 === 2 ? (styles++, 'vault3') : ['vault', 'vault2'][styles++ % 2];
    trav = { kind: climbing ? 'climb' : 'vault', style, edge, t: 0, dur: climbing ? 0.36 + h * 0.13 : style === 'hurdle' ? THREE.MathUtils.clamp(position.distanceTo(to) / Math.max(speed, 1), 0.3, 0.44) : VAULT_TIMES[style], from: position.clone(), via, to, inward,
      hangs: climbing && hangs, top: top.point.clone(), wall: wall.point.clone(),
      exit: climbing ? 3 : Math.max(speed, 5), lands: over2 || climbing };
    onFloor = false; jumped = true; jumpBuf = 0; crouched = false; rollT = 0; hanging = false;
    return true;
  }

  /** Pasar el borde: una curva que sube y entra a la vez (con las manos ya arriba, los pies no siguen por la pared). */
  const m0 = new THREE.Vector3(), m1 = new THREE.Vector3();
  function mantle(from, edge, to, u) {
    const k = THREE.MathUtils.smoothstep(u, 0, 1);
    m0.lerpVectors(from, edge, k); m1.lerpVectors(edge, to, k);
    position.lerpVectors(m0, m1, k);
  }

  function stepTraverse(dt, sprinting) {
    if (trav.kind === 'scramble') {
      const k = trav; k.t = Math.min(k.t + dt / k.dur, 1);
      position.lerpVectors(k.from, k.to, 1 - (1 - k.t) ** 2);
      if (k.t < 1) return;
      velocity.copy(k.inward).multiplyScalar(-2.4); facing.copy(k.inward);
      slipN.copy(k.inward).negate(); slipAt.copy(k.wall);
      trav = null; slipT = SLIP_TIME; ledgeCd = 0.8; jumped = false; hcap = 2.4; onFloor = false;
      return;
    }
    const k = trav;
    k.t = Math.min(k.t + dt / k.dur, 1);
    const before = position.clone();
    if (k.hangs && k.t >= RUN_UP && !k.decided) {
      k.decided = true;
      if (!sprinting) {   // soltó Shift: queda colgada del borde
        ledge.top.copy(k.top); ledge.normal.copy(k.inward).negate(); ledge.wall = k.wall;
        trav = null; grab();
        return;
      }
    }
    if (k.kind === 'vault') {
      // una curva por arriba del borde
      const a = k.from.clone().lerp(k.via, k.t), b = k.via.clone().lerp(k.to, k.t);
      position.copy(a.lerp(b, k.t));
    } else if (k.t < RUN_UP) {
      position.lerpVectors(k.from, k.via, 1 - (1 - k.t / RUN_UP) ** 2);
    } else mantle(k.via, k.edge, k.to, (k.t - RUN_UP) / (1 - RUN_UP));
    velocity.subVectors(position, before).divideScalar(Math.max(dt, 1e-4));
    if (k.t >= 1) {
      velocity.set(k.inward.x * k.exit, 0, k.inward.z * k.exit);
      onFloor = true; airT = 0; coyoteT = 0; jumped = false; hcap = k.exit; walkT = TROT_RAMP; trav = null;
    }
  }

  /** Sale despedida de una pared que mira hacia `out`, con la mortal. */
  function kickOff(out) {
    flipT = FLIP_TIME; slipT = 0;
    kicked = true; kickN.copy(out);
    velocity.set(out.x * KICK_OUT, KICK_UP, out.z * KICK_OUT);
    facing.copy(out);
    hcap = KICK_OUT; jumped = true; jumpBuf = 0; ledgeCd = 0.15; onFloor = false; hop = false;
  }

  /** Rebote contra una pared en el aire. */
  function wallKick(move, sliding) {
    for (const dir of [sliding ? wallN.clone().negate() : move, move, facing]) {
      if (dir.lengthSq() < 0.01) continue;
      const wall = cast(lo.copy(position).setY(position.y + 1), ld.copy(dir).setY(0).normalize(), RADIUS + KICK_REACH);
      if (!wall || Math.abs(wall.normal.y) > 0.3) continue;
      const out = wall.normal.clone().setY(0).normalize();
      if (kicked && out.dot(kickN) > 0.7) return false;
      if (!pay('jump')) return false;
      kickOff(out);
      return true;
    }
    return false;
  }

  function startRoll(move) {
    rollDir.copy(move.lengthSq() > 0.01 ? move : facing).setY(0).normalize();
    rollT = ROLL_TIME;
    rollCd = ROLL_TIME + 0.15;
    crouched = false;
  }

  /** Arranca desde el paso (WALK) y en TROT_RAMP s llega a correr, o a esprintar con `sprint`. */
  function walkLimit(dt, moving, walk, sprint) {
    const based = onFloor || swimming;   // (swimming builds up speed too: it used to stay at a walk)
    if (moving && based) { stillT = 0; walkT += dt; } else if (based && (stillT += dt) > WALK_RESET) walkT = 0;
    if (walk) return WALK;
    return THREE.MathUtils.lerp(WALK, sprint ? SPRINT : RUN, THREE.MathUtils.smoothstep(walkT, 0, TROT_RAMP));
  }

  function wayOut(move) {
    const dir = move.lengthSq() > 0.01 ? move : facing, x = position.x + dir.x * 1.5, z = position.z + dir.z * 1.5;
    const top = waterAt(x, z);
    return top == null || top - heightAt(x, z) <= SWIM_DEPTH || !!cast(lo.copy(position).setY(position.y + 0.9), dir, 1.5);
  }

  /** player.gd _ground_jump: más alto y más lejos cuanto más rápido iba; conserva la velocidad que traía. */
  function jump(move) {
    if (!pay('jump')) { jumpBuf = 0; return; }
    const flat = Math.hypot(velocity.x, velocity.z);
    const run = Math.min(flat / RUN, 1);
    const H = THREE.MathUtils.lerp(JUMP_HEIGHT[0], JUMP_HEIGHT[1], run), J = FEEL.JUMP, shaped = FEEL.on('salto');
    // (feel-tuning: misma altura con más gravedad; la distancia de JUMP_DIST con el tiempo de vuelo nuevo)
    const vy = Math.sqrt(2 * (shaped ? J.UP : GRAVITY) * H);
    const air = shaped ? vy / J.UP + Math.sqrt(2 * H / (J.UP * J.FALL)) : 2 * vy / GRAVITY;
    const hs = THREE.MathUtils.lerp(JUMP_DIST[0], JUMP_DIST[1], run) / air;
    const speed = Math.max(hs, flat);
    if (move.lengthSq() > 0.01) { velocity.x = move.x * speed; velocity.z = move.z * speed; }
    velocity.y = vy * boost.jump;
    hcap = speed;
    onFloor = false;
    jumped = true; jumpBuf = 0; coyoteT = Infinity; hop = true; hopY = position.y; extraV2 = 0;
  }

  const move = new THREE.Vector3(), target = new THREE.Vector3();
  /** L15: pide la resistencia de un salto o una voltereta (sin `spend`, gratis). */
  const pay = (kind) => !api.spend || api.spend(kind);
  const api = {
    /** L15 (vitals.js): spend(kind) → si alcanza la resistencia; landed(m/s, rodó) al golpear; tired: × velocidad. */
    spend: null, landed: null, tired: 1,
    position, velocity, groundAt, cast, boost,
    /** Colgarse de `point` (balanceo) o, con null, soltarse con envión. */
    tether(point) {
      if (!point) return release();
      rope = { point: point.clone(), len: Math.hypot(point.x - position.x, point.y - position.y - ROPE_AT, point.z - position.z) };
      trav = null; hanging = false; climbT = -1; rollT = 0; crouched = false;
      if (onFloor) { velocity.y = Math.max(velocity.y, 6); onFloor = false; jumped = false; }
    },
    get swinging() { return rope ? rope.point : null; },
    /** Frenando de golpe: { kind: 'turn'|'stop', t 0 a 1, dir (hacia donde venía) }, o null. */
    get skid() { return skid ? { kind: skid.kind, t: skid.t / SKID[skid.kind], dir: skid.dir } : null; },
    /** La pared a mano, quieto de frente: { point, normal }, o null. */
    get brace() { return brace; },
    /** Resbalando de una pared o dando la voltereta del rebote: 0 a 1, o null. */
    get slip() { return slipT > 0 ? 1 - slipT / SLIP_TIME : null; },
    get flip() { return flipT > 0 ? 1 - flipT / FLIP_TIME : null; },
    /** Colgado: el borde ({ top, wall, normal }) y hacia dónde se desplaza (-1 a su derecha, 0, 1 a su izquierda). */
    get ledge() { return hanging ? ledge : null; },
    get shimmy() { return shimmy; },
    /** Colgado, pidiendo seguir donde ya no hay borde (mismo signo que shimmy): solo para la animación. */
    get ledgeEnd() { return ledgeEnd; },
    /** Resbalando pegada a una pared, o dando la mortal al salir de ella: hacia dónde mira la pared, o null. */
    get wallSlide() { return onWall ? wallN : null; },
    /** La pared que está tocando: { point, normal, rise? (con `rise`, las manos van apoyadas a esa altura del hombro) }. */
    get contact() {
      if (hanging) return { point: ledge.wall, normal: ledge.normal, keep: true };   // `keep`: las manos no se sueltan del borde
      if (onWall) return { point: wallAt, normal: wallN, rise: 0.22 };
      if (brace) return { point: brace.point, normal: brace.normal, rise: -0.1 };
      if (trav?.kind === 'scramble') return { point: trav.wall, normal: slipN.copy(trav.inward).negate() };
      return slipT > 0 && !onFloor ? { point: slipAt, normal: slipN } : null;
    },
    /** La altura del borde que está pasando (saltando un obstáculo o izándose), o null. */
    get lip() { return trav?.top ? trav.top.y : climbT >= 0 ? ledge.top.y : null; },
    get kickWall() { return flipT > 0 ? kickN : null; },
    /** Para medir: cuánto se pasa del largo de la cuerda (m). */
    get stretch() { return rope ? Math.hypot(rope.point.x - position.x, rope.point.y - position.y - ROPE_AT, rope.point.z - position.z) - rope.len : 0; },
    /** El golpe en curso: { kind: 'epic'|'crash'|'hurt', t 0 a 1 }, o null. */
    get impact() { return blow ? { kind: blow.kind, t: blow.t / IMPACTS[blow.kind].dur } : null; },
    /** Los cuerpos de la física que son sólidos: [{ body, size, nudge? (kg, si es liviano y se corre) }]. */
    setSolids(list) { solids = list; },
    /** GL2: los cuerpos de la física que chocás (la Embestida los rompe). */
    get solids() { return solids; },
    /** GL2: `body` deja de chocarte `seconds` s. */
    ghost(body, seconds) { ghosts.set(body, seconds); },
    get onFloor() { return onFloor; },
    /** Saltando un obstáculo o trepando corriendo: { kind: 'vault'|'climb', t 0 a 1 }, o null. */
    get traverse() { return trav; },
    runUp: RUN_UP,
    get crouched() { return crouched; },
    /** Cuánto lleva de la voltereta (0 a 1), o null si no rueda. */
    get roll() { return rollT > 0 ? 1 - rollT / ROLL_TIME : null; },
    /** FL5: la ventana de invulnerabilidad de la voltereta (no la del deslizamiento): { t (s desde que empezó), perfect } o null.
     *  Los ataques de los NPC fallan mientras no sea null (`invulnerable` en guard.js y koloss.js). */
    get staggered() { return staggerT > 0; },
    /** L64: suma una malla que se puede sacar después (con `onImpact({ kind, speed, point })` cuando la chocás a velocidad). */
    addDynamic(mesh, onImpact = null) {
      mesh.updateMatrixWorld(true);
      const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).toNonIndexed();
      const h = { mesh, bvh: new MeshBVH(g), onImpact };
      dyn.push(h);
      return h;
    },
    removeDynamic(h) { const i = dyn.indexOf(h); if (i >= 0) dyn.splice(i, 1); },
    get iframes() {
      if (!(rollT > 0) || sliding) return null;
      const t = ROLL_TIME - rollT;
      return t >= ROLL.IFRAMES[0] && t <= ROLL.IFRAMES[1] ? { t, perfect: t < ROLL.IFRAMES[0] + ROLL.PERFECT } : null;
    },
    /** FL5: un golpe fuerte lo tira (el `hurt` de F10) y uno mediano lo tambalea `s` s sin dejarlo actuar. */
    knockDown() { hurt('hurt'); },
    stagger(s = ROLL.STAGGER) { staggerT = Math.max(staggerT, s); },
    get height() { return tall; },
    get sliding() { return rollT > 0 && sliding; },
    get swimming() { return swimming; },
    /** Colgado o trepando (con cuánto lleva de la trepada, 0 a 1). */
    get hanging() { return hanging; },
    get climb() { return climbT >= 0 ? climbT : null; },
    /** Hacia dónde mira colgado: la pared. */
    get wall() { return trav ? trav.inward : hanging || climbT >= 0 ? lv.copy(ledge.normal).negate() : null; },
    /** ¿Lo está moviendo el acero o el hierro (o lo hizo hace menos de SHOVED_TIME s)? */
    get shoved() { return shovedT > 0; },
    /** W18: aceleración (m/s²) del acero y el hierro para el próximo update (player.gd add_allomantic_acceleration);
     *  se suman las de este cuadro (el agarre y el Gancho de L32). */
    allomantic(accel) { ext.add(accel); },
    /** L33: la Embestida: `time` s a `speed` m/s hacia `dir` (en el plano), pise o no (player.gd _charge_t). */
    charge(dir, speed, time) { chargeDir.set(dir.x, 0, dir.z).normalize(); chargeSpeed = speed; chargeT = time; },
    get charging() { return chargeT > 0; },
    /** W18: salir lanzado con esta velocidad: el aire no la recorta. */
    launch(v) {
      blow = null; rope = null; velocity.copy(v); onFloor = false; hcap = Math.max(hcap, Math.hypot(v.x, v.z)); shovedT = SHOVED_TIME;
      hanging = false; climbT = -1; rollT = 0; crouched = false; jumped = false; trav = null;
    },
    update(dt, input, yaw) {
      for (const [b, t] of ghosts) if (t - dt <= 0) ghosts.delete(b); else ghosts.set(b, t - dt);
      gather();
      if (position.distanceTo(last) > 3) { blow = rope = trav = skid = null; hanging = false; climbT = slipT = flipT = -1; }   // lo movieron de lugar
      last.copy(position);
      if (blow && (blow.t += dt) >= IMPACTS[blow.kind].dur) blow = null;
      if (blow) {
        const locked = blow.t < IMPACTS[blow.kind].lock;
        if (!locked && blow.kind === 'epic' && (input.x || input.y || input.jump)) blow = null;   // moverse corta la pose
        else if (locked) { input.jump = input.crouch = input.roll = false; input = { x: 0, y: 0 }; jumpBuf = 0; }
      }
      if (staggerT > 0) { staggerT -= dt; input.jump = input.crouch = input.roll = false; input = { x: 0, y: 0 }; jumpBuf = 0; }   // FL5: tambaleándose
      // (adelante de la cámara es -z girado por yaw)
      move.set(input.x * Math.cos(yaw) - input.y * Math.sin(yaw), 0, -input.x * Math.sin(yaw) - input.y * Math.cos(yaw));
      if (move.lengthSq() > 1) move.normalize();
      let limit = walkLimit(dt, move.lengthSq() > 0.01, input.walk, input.sprint) * boost.speed * api.tired;
      rollCd -= dt; rollBuffer -= dt; ledgeCd -= dt; slipT -= dt; flipT -= dt; scrambleCd -= dt;
      brace = null;
      const wasOnWall = onWall;
      onWall = false;
      if (!hanging) shimmy = 0;
      ledgeEnd = 0;
      // colgado y trepando: no hay física, solo el borde
      if (hanging && ext.length() > SHOVE_MIN) hanging = false;   // un tirón o un empujón fuerte te suelta del borde
      if (hanging) {
        ext.set(0, 0, 0);
        shimmy = 0;
        tan.crossVectors(upv, ledge.normal).negate();   // la derecha del cuerpo, de cara a la pared
        const along = move.dot(tan);
        if (input.jump && input.y < -0.5) {   // S + Espacio: se impulsa lejos de la pared, con voltereta
          hanging = false; velocity.copy(ledge.normal).multiplyScalar(KICK_OUT); velocity.y = KICK_UP;
          hcap = KICK_OUT; jumped = true; flipT = FLIP_TIME; ledgeCd = 0.5; facing.copy(ledge.normal); kickN.copy(ledge.normal); hop = false;
        } else if (input.jump || (input.y > 0.5 && (!upHeld || input.sprint))) { hanging = false; climbT = 0; climbFrom.copy(position); }
        else if (Math.abs(along) > 0.5) { if (sidle(Math.sign(along), dt)) shimmy = Math.sign(along); else ledgeEnd = Math.sign(along); }
        else if (input.y < -0.5 || input.roll) { hanging = false; velocity.copy(ledge.normal).multiplyScalar(2); ledgeCd = 0.5; }
        if (input.y <= 0.5) upHeld = false;   // trepar pide volver a apretar W: quedarse apretando la deja colgada
        input.jump = input.crouch = input.roll = false;
        return;
      }
      if (climbT >= 0) {
        ext.set(0, 0, 0);
        // se iza hasta tener las manos sobre el borde y lo pasa en curva
        climbT = Math.min(climbT + dt / CLIMB_TIME, 1);
        lo.copy(climbFrom).setY(ledge.top.y - MANTLE_FROM);
        if (climbT < RUN_UP) position.lerpVectors(climbFrom, lo, THREE.MathUtils.smoothstep(climbT / RUN_UP, 0, 1));
        else {
          ld.copy(ledge.wall).addScaledVector(ledge.normal, 0.12).setY(ledge.top.y + 0.12);
          upv2.copy(ledge.top).addScaledVector(ledge.normal, -0.6).setY(ledge.top.y + 0.05);
          mantle(lo, ld, upv2, (climbT - RUN_UP) / (1 - RUN_UP));
        }
        velocity.set(0, 0, 0);
        if (climbT >= 1) { climbT = -1; ledgeCd = 0.3; onFloor = true; airT = 0; }
        input.jump = input.crouch = input.roll = false;
        return;
      }
      // demasiado alta para treparla: corriendo pared arriba o resbalando, saltar todavía la despide
      if (input.jump && !swimming && (trav?.kind === 'scramble' || (slipT > 0 && !onFloor))) {
        kickOff(trav ? slipN.copy(trav.inward).negate() : slipN);
        trav = null; input.jump = false;
      }
      if (trav && ext.length() > SHOVE_MIN) trav = null;   // el metal manda
      sprintT = input.sprint ? CLIMB_GRACE : sprintT - dt;
      if (!trav && sprintT > 0 && move.lengthSq() > 0.25 && !swimming && !crouched && rollT <= 0 && ext.lengthSq() === 0) tryTraverse(move, !!input.sprint);
      if (trav) {
        // feel-tuning (vault): un salto pulsado en los últimos VAULT_BUFFER s sale al terminar el vault o la trepada
        if (FEEL.on('vault')) jumpBuf = input.jump ? FEEL.VAULT_BUFFER : jumpBuf - dt;
        stepTraverse(dt, input.sprint); input.jump = input.crouch = input.roll = false; return;
      }
      if (rope && input.jump) { release(); input.jump = false; }
      if (input.jump) jumpBuf = JUMP_BUFFER;
      const wantJump = jumpBuf > 0;
      const top = waterAt(position.x, position.z);
      const wasSwimming = swimming;
      swimming = top != null && top - heightAt(position.x, position.z) > SWIM_DEPTH && position.y < top - 0.05;
      if (swimming) {
        if (!wasSwimming) velocity.y *= 0.2;   // el agua frena la caída
        crouched = false; rollT = 0;
        limit *= SWIM_SPEED;
        if (velocity.y <= 2) {
          // flota: un resorte hacia la superficie
          const want = (top - SWIM_FLOAT - position.y) * 3, a = 15 * dt;
          velocity.y += THREE.MathUtils.clamp(want - velocity.y, -a, a);
        }
      }
      if (input.crouch && rollT <= 0 && onFloor && Math.hypot(velocity.x, velocity.z) > SLIDE_MIN_SPEED) {
        startRoll(move); sliding = true; input.crouch = false;
      }
      if (input.crouch && rollT <= 0) crouched = !crouched;
      if (crouched) limit = Math.min(limit, CROUCH_SPEED * boost.speed);
      if (input.roll && rollCd <= 0 && !swimming && pay(onFloor ? 'roll' : 'airRoll')) {
        startRoll(move); sliding = false; airRoll = !onFloor;
        if (airRoll) rollBuffer = ROLL_BUFFER;   // (apretada justo antes de tocar el piso: rueda al apoyar)
      }
      if (onFloor && rollBuffer > 0 && rollT <= 0) { rollBuffer = 0; startRoll(move); sliding = false; airRoll = false; }
      shovedT -= dt;
      const flying = ext.length() > PUSH_FLY;   // con más de 4 m/s² de metal, el piso no te frena (vas "volando")
      if (ext.lengthSq() > 0) {
        if (ext.length() > SHOVE_MIN) shovedT = SHOVED_TIME;
        velocity.addScaledVector(ext, dt);
        if (ext.y > 0 && velocity.y > 0) onFloor = false;
        ext.set(0, 0, 0);
      }
      if (rope) shovedT = SHOVED_TIME;
      if (shovedT > 0) hcap = Math.max(hcap, Math.hypot(velocity.x, velocity.z));
      if (chargeT > 0) {
        chargeT -= dt;
        velocity.x = chargeDir.x * chargeSpeed; velocity.z = chargeDir.z * chargeSpeed;
        hcap = Math.max(hcap, chargeSpeed);
      } else if (rollT > 0) {
        rollT -= dt;
        // la del piso lleva a ROLL_SPEED; la que empezó en el aire solo sigue con lo que traía
        const rs = airRoll ? Math.min(Math.hypot(velocity.x, velocity.z), ROLL_SPEED * boost.roll) : ROLL_SPEED * boost.roll;
        if (onFloor) { velocity.x = rollDir.x * rs; velocity.z = rollDir.z * rs; }
        hcap = Math.max(hcap, rs);
        if (wantJump && onFloor) { rollT = 0; jump(move); }
      } else if (onFloor || swimming) {
        target.copy(move).multiplyScalar(limit);
        const run = Math.hypot(velocity.x, velocity.z);
        if (skid && ((skid.t += dt) >= SKID[skid.kind] || !onFloor || wantJump)) skid = null;
        if (!skid && onFloor && !swimming && !crouched && shovedT <= 0 && run > SKID_TURN_FROM) {
          const dot = move.lengthSq() > 0.25 ? (move.x * velocity.x + move.z * velocity.z) / (run * move.length()) : null;
          const kind = dot != null && dot < -0.35 ? 'turn' : dot == null && run > SKID_STOP_FROM ? 'stop' : null;
          if (kind) skid = { kind, t: 0, dir: new THREE.Vector3(velocity.x / run, 0, velocity.z / run) };
        }
        // empujado por un metal: el piso frena poco (se desliza) hasta que se pasa el empujón
        const dx = target.x - velocity.x, dz = target.z - velocity.z, d = Math.hypot(dx, dz);
        const grip = move.lengthSq() > 0.01 ? GROUND_ACCEL : GROUND_BRAKE;
        const dig = skid?.kind === 'turn' ? (skid.t < 0.18 ? 0.75 : 1.5) : 1;   // se afirma y recién ahí sale
        const a = flying ? 0 : grip * dig * boost.speed * (shovedT > 0 ? SHOVED_FRICTION : 1) * dt;
        if (d <= a) { velocity.x = target.x; velocity.z = target.z; } else { velocity.x += dx / d * a; velocity.z += dz / d * a; }
        hcap = Math.max(WALK, Math.hypot(velocity.x, velocity.z));
        // in open water there is nothing to jump from: only with a bank or a wall in front, to get out
        if (wantJump && swimming && !wayOut(move)) jumpBuf = 0;
        else if (wantJump) { if (crouched && fits(HEIGHT)) crouched = false; jump(move); swimming = false; }
      } else if (wantJump && !jumped && coyoteT < COYOTE) {
        jump(move);   // coyote: recién salido del borde, todavía vale
      } else if (rope) {
        velocity.addScaledVector(move, SWING_ACCEL * dt);
        const s = velocity.length();
        if (input.y > 0 && s > 1 && s < PUMP_TO && velocity.y < 0) velocity.multiplyScalar(1 + SWING_PUMP * dt / s);
        hcap = Math.max(hcap, Math.hypot(velocity.x, velocity.z));
      } else if (!(wantJump && wallKick(move, wasOnWall))) {
        const fast = Math.hypot(velocity.x, velocity.z);
        if (fast > STEER_FROM && move.lengthSq() > 0.25) {   // curvar: gira la velocidad, no la agranda ni la frena
          const diff = Math.atan2(velocity.z * move.x - velocity.x * move.z, velocity.x * move.x + velocity.z * move.z);
          const a = THREE.MathUtils.clamp(diff, -AIR_STEER * dt, AIR_STEER * dt) * (Math.abs(diff) < 2.4 ? 1 : 0), cs = Math.cos(a), sn = Math.sin(a);
          const x = velocity.x * cs + velocity.z * sn, z = velocity.z * cs - velocity.x * sn;
          velocity.x = x; velocity.z = z;
        }
        let ax = move.x, az = move.z, k = AIR_ACCEL;
        if (jumped && shovedT <= 0 && fast <= STEER_FROM) {   // L44: salto común
          k = hop && FEEL.on('salto') ? FEEL.JUMP.AIR_ACCEL : JUMP_AIR_ACCEL;
          const back = fast > 0.5 ? (ax * velocity.x + az * velocity.z) / fast : 0;   // lo que va contra donde ibas
          if (back < 0) { ax -= velocity.x / fast * back * (1 - JUMP_AIR_BACK); az -= velocity.z / fast * back * (1 - JUMP_AIR_BACK); }
        }
        velocity.x += ax * k * dt;
        velocity.z += az * k * dt;
        const s = Math.hypot(velocity.x, velocity.z);
        if (s > hcap) { velocity.x *= hcap / s; velocity.z *= hcap / s; }
      }
      input.jump = input.crouch = input.roll = false;
      // salto variable (jumpHeld === false: soltó; sin el dato, como en los chequeos, salta entero)
      if (jumped && input.jumpHeld === false && velocity.y > 0 && shovedT <= 0) velocity.y -= GRAVITY * JUMP_CUT * dt;
      setTall();
      // feel-tuning (salto): sube con UP, flota en la punta si mantiene Espacio y cae más rápido (solo en un salto común)
      // (el arco pesado es solo el del salto: no sigue por debajo de donde saltó, ni después de un metal o una liana)
      if (hop && (shovedT > 0 || rope || position.y < hopY)) hop = false;
      if (!(hop && jumped && FEEL.on('salto')) || shovedT > 0 || rope || swimming || onFloor) gmul = 1;
      else {
        const J = FEEL.JUMP, up = J.UP / GRAVITY;
        gmul = velocity.y > J.APEX_BAND ? up : velocity.y > -J.APEX_BAND && input.jumpHeld !== false ? up * J.APEX : up * J.FALL;
      }
      const k = Math.max(1, Math.ceil(dt / SUBSTEP));
      const wasUp = !onFloor && !swimming, vx = velocity.x, vz = velocity.z;
      let fall = -velocity.y, roped = 0;   // lo que la liana convierte en subida no es un choque
      for (let i = 0; i < k; i++) {
        step(dt / k);
        if (rope) { const before = Math.hypot(velocity.x, velocity.z); pendulum(dt / k); roped += before - Math.hypot(velocity.x, velocity.z); }
      }
      const tough = boost.jump > 1 ? 1.3 : 1;
      if (extraV2 > 0 && onFloor) fall = Math.sqrt(Math.max(0, fall * fall - extraV2));   // (el golpe, como con la gravedad de siempre)
      const lost = (Math.hypot(vx, vz) - Math.hypot(velocity.x, velocity.z) - roped) / tough;
      // L15: el golpe a la vida (player.gd _check_impact; de costado cuenta HORIZONTAL_IMPACT)
      const hit = Math.max(wasUp && onFloor && !swimming ? fall / tough : 0, lost * HORIZONTAL_IMPACT);
      if (hit > 0) api.landed?.(hit, rollBuffer > 0 || rollT > 0);
      if (wasUp && onFloor && !swimming && fall / tough >= EPIC) {
        if (fall / tough >= HURT) hurt('hurt');
        else if (rollBuffer <= 0 && rollT <= 0) { hurt('epic'); velocity.x *= 0.35; velocity.z *= 0.35; }
      } else if (lost >= CRASH) hurt(lost >= CRASH_HURT ? 'hurt' : 'crash');
      last.copy(position);
      if (onFloor && !swimming && !crouched && rollT <= 0 && Math.hypot(velocity.x, velocity.z) < 2) feelWall(move.lengthSq() > 0.09 ? move : facing);
      jumpBuf -= dt;   // (al final: una pulsación vale JUMP_BUFFER s contando desde este cuadro)
      if (onFloor || swimming) { coyoteT = 0; kicked = false; if (velocity.y <= 0) { jumped = false; hop = false; extraV2 = 0; } } else coyoteT += dt;
      const fl = Math.hypot(velocity.x, velocity.z);
      if (fl > 0.3) facing.set(velocity.x / fl, 0, velocity.z / fl);
      // en el aire contra una pared, hacia donde pulsas: ¿hay un borde?
      if (!onFloor && !swimming && ledgeCd <= 0 && move.lengthSq() > 0.25 && findLedge(ld.copy(move).normalize())) grab();
      if (!hanging && !onFloor && !swimming && !rope && rollT <= 0 && velocity.y < 0 && move.lengthSq() > 0.25) {
        const wall = cast(lo.copy(position).setY(position.y + 1), ld.copy(move).normalize(), RADIUS + SLIDE_REACH);
        if (wall && Math.abs(wall.normal.y) < 0.3) {
          wallN.copy(wall.normal).setY(0).normalize();
          if (-wallN.dot(ld) > 0.6 && !(kicked && wallN.dot(kickN) > 0.7) && position.y - groundAt(position.x, position.z) > 0.5) {
            onWall = true; wallAt.copy(wall.point); flipT = 0; velocity.y = Math.max(velocity.y, -WALL_SLIDE); facing.copy(wallN).negate();
          }
        }
      }
    },
    /** ¿La cápsula está metida en alguna malla? (para el chequeo: la profundidad máxima en m) */
    inside() {
      let worst = 0;
      if (!bvh) return 0;
      seg.start.copy(position).y += RADIUS;
      seg.end.copy(position).y += tall - RADIUS;
      bvh.shapecast({
        intersectsBounds: (b) => {
          box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end);
          box.min.addScalar(-RADIUS); box.max.addScalar(RADIUS);
          return b.intersectsBox(box);
        },
        intersectsTriangle: (tri) => { worst = Math.max(worst, RADIUS - tri.closestPointToSegment(seg, triPt, capPt)); },
      });
      return worst;
    },
  };
  facing.set(0, 0, -1);
  return api;
}
