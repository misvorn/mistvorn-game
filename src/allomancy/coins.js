// Las monedas (W17, F7): clic derecho tira una; vuela derecho a COIN_SPEED m/s sin gravedad y la trayectoria se resuelve con
// rayos contra las mallas (el BVH del controlador) y el terreno. No se clavan: en el piso quedan apoyadas y de una pared
// rebotan apenas y caen. Si lo fijo está a menos de ANCHOR_RANGE llega al instante (con ANCHOR_COOLDOWN entre una y otra).
// Mientras el acero la empuja contra la superficie que toca, queda apretada ahí y te mueve a vos (steel-iron.js). Se recoge
// pasando cerca, salvo la que tiraste hasta que te alejes SHOOTER_CLEAR m o pasen SHOOTER_GRACE s. Cada moneda en el mundo
// está en el registro de metales (metal-registry.js). Solo acero: el atium está pausado y no hay otro metal de moneda.
//   const coins = createCoins({ camera, player, heightAt, registry, scene, canvas });  cada cuadro: coins.update(dt)
//   coins.free(coin) / coins.catch(coin)   (W18: la suelta un metal / la trae a la mano)
//   coins.throw()  tira una (null si no hay o no pasó la recarga) · coins.drop()  suelta una a los pies · coins.held
// L27: las que van a más de HARMFUL_SPEED lastiman a quien esté en coins.bodies (el soldado: { position, height, radius,
// down, takeHit(impulso, daño, atacante) }), como en Godot (coin.gd _on_body_entered); coins.scatter(pos, vel) suelta
// una que no sale del monedero (el botín).
// L76: `range` (m): pasado eso la moneda cae y se recoge; `damageMult` y `knock` (empujón) para la Metralla.
// L31: coins.launch(pos, vel, { pierce, power, life, onHit }) dispara una del monedero que va derecho sin caer (la
// Ráfaga y la Lanza de acero): `pierce` atraviesa a tantos, `power` > 1 pega como la lanza (45 de daño, empujón de 30),
// `life` s y desaparece, `onHit(cuerpo, daño)` avisa cada golpe. `owner`: de quién es (null: tuya; un enemigo para las
// que tire él, que el Campo magnético devuelve). coins.chest(out) y coins.aim(desde) dan el pecho y la mira.
// L43: la del clic derecho sale de la mano a HAND_SPEED y el acero la acelera (SHOT_ACCEL) hasta SPEED mientras se
// mantiene (`boost`); al soltar (coins.release) deja de empujarse y cae. Una cada COOLDOWN s; pega de 3 a MAX_DAMAGE
// según la velocidad (a toda velocidad, 12). El acero la sigue empujando hasta SHOT_RANGE m (`shot`; una moneda
// cualquiera, ~17 m): más lejos se corta y se suelta el poder (steel-iron.js onLost). Una moneda suelta que empujás no pasa de PUSHED_SPEED (steel-iron.js), como
// GUIDED_COIN_SPEED de Godot.
// L30: la de un enemigo (`owner`) no sale de tu monedero; en coins.bodies puede estar tu cuerpo (`isPlayer`): solo le
// pegan las de otros.
import * as THREE from 'three';
import { HIT_PUNCH } from '../character/hit-punch.js';

export const COIN = {
  SPEED: 60, MAX_FLIGHT: 80, ANCHOR_RANGE: 25, ANCHOR_COOLDOWN: 1.0, COOLDOWN: 0.45, AIM_RANGE: 150,
  HAND_SPEED: 13, SHOT_ACCEL: 150, PUSHED_SPEED: 20, MAX_DAMAGE: 12, SHOT_RANGE: 30,   // (L43)
  START: 1000, MAX_HELD: 9999, MAX_WORLD: 256, PICKUP: 0.8, SHOOTER_CLEAR: 1.5, SHOOTER_GRACE: 4, GRAVITY: 9.8,
  ENEMY_DAMAGE: 0.6, HARMFUL_SPEED: 12, DRAG: 2.5, BOUNCE: 0.3, WALL_BOUNCE: 0.05, SLIDE: 0.8, REST_SPEED: 1.5, RADIUS: 0.06, THICK: 0.014, CHEST: 1.2, MAX_AIR_TIME: 8,
};

export function createCoins({ camera, player, heightAt, registry, scene = null, canvas = null }) {
  const world = { held: COIN.START };
  const coins = [];   // en el mundo: { pos, vel, state: 'flying' | 'falling' | 'loose' | 'rest', normal, wall, born, left, item, flown }
  let time = 0, nextAt = 0, anchorAt = 0;
  const events = [];
  const up = new THREE.Vector3(0, 1, 0);
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), look = new THREE.Vector3();

  // --- el dibujo: una sola malla instanciada para todas ---
  let mesh = null;
  const dummy = new THREE.Object3D();
  if (scene) {
    const g = new THREE.CylinderGeometry(COIN.RADIUS, COIN.RADIUS, COIN.THICK, 14);
    mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xb9bec7, metalness: 0.9, roughness: 0.35,
      emissive: 0x3a3836, emissiveIntensity: 0.5 }), COIN.MAX_WORLD);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
  }

  // --- rayos contra el mundo: mallas (BVH) y terreno ---
  function terrainNormal(x, z, out) {
    const e = 0.25;
    return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
  }
  /** Primer choque de un rayo con el terreno: { distance, point, normal } o null. Marcha de a 0,5 m y afina. */
  function terrainHit(origin, dir, far) {
    const below = (t) => { const x = origin.x + dir.x * t, z = origin.z + dir.z * t; return origin.y + dir.y * t - heightAt(x, z); };
    if (below(0) < 0) return { distance: 0, point: origin.clone(), normal: terrainNormal(origin.x, origin.z, new THREE.Vector3()) };
    let prev = 0;
    for (let t = 0.5; ; t += 0.5) {
      const tt = Math.min(t, far);
      if (below(tt) < 0) {
        let lo = prev, hi = tt;
        for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (below(mid) < 0) hi = mid; else lo = mid; }
        const point = origin.clone().addScaledVector(dir, hi);
        return { distance: hi, point, normal: terrainNormal(point.x, point.z, new THREE.Vector3()) };
      }
      if (tt >= far) return null;
      prev = tt;
    }
  }
  /** Lo más cerca que toca un rayo, mallas o terreno: { distance, point, normal } o null. */
  function castWorld(origin, dir, far) {
    // (sin los cuerpos de la física: taparían la línea de vista al propio metal, y una moneda clavada en uno quedaría flotando)
    let best = player.ctl.cast(origin, dir, far, false);
    const t = terrainHit(origin, dir, far);
    if (t && (!best || t.distance < best.distance)) best = t;
    return best;
  }

  function chest(out) { out.copy(player.position); out.y += COIN.CHEST; return out; }

  // --- una moneda ---
  function spawn(pos, vel, state, normal = up) {
    if (coins.length >= COIN.MAX_WORLD) recycle();
    const coin = { pos: pos.clone(), vel: vel.clone(), state, normal: normal.clone(), born: time, left: false, flown: 0, item: null, wall: null };
    coin.item = registry.add({ kind: 'coin', metal: 'steel', position: coin.pos, anchored: false, mass: 0.01, ref: coin });
    coins.push(coin);
    world.held--;
    return coin;
  }
  function remove(coin, back = true) {
    registry.remove(coin.item);
    coins.splice(coins.indexOf(coin), 1);
    if (back) world.held = Math.min(COIN.MAX_HELD, world.held + 1);
  }
  /** Con más de MAX_WORLD en el mundo, la más vieja de las quietas vuelve al monedero. */
  function recycle() {
    const old = coins.find((c) => c.state === 'rest') ?? coins[0];
    remove(old);
  }
  function rest(coin, hit, speed = 0) {   // (F12: speed, la del golpe, para el sonido)
    coin.state = 'rest'; coin.spent = false;   // (L50: apoyada vuelve a ser un ancla)
    coin.vel.set(0, 0, 0);
    coin.normal.copy(hit.normal);
    coin.wall = null;
    coin.pos.copy(hit.point).addScaledVector(hit.normal, COIN.THICK / 2);
    events.push({ type: 'land', coin, speed });
  }
  /** Choque: en el piso resbala y se apoya; de una pared rebota apenas y cae (recordando la pared, para empujar contra ella). */
  function impact(coin, hit, flying) {
    if (flying) hit.dynamic?.onImpact?.({ kind: 'coin', speed: coin.vel.length(), strong: coin.power > 1, point: hit.point.clone() });   // L64: el vitral
    coin.boost = false;
    const floor = hit.normal.y > 0.5, speed = coin.vel.length();
    if (floor && flying) { rest(coin, hit, speed); return; }
    const into = coin.vel.dot(hit.normal);
    if (into < 0) coin.vel.addScaledVector(hit.normal, -(1 + COIN.BOUNCE) * into);
    coin.vel.multiplyScalar(flying ? COIN.WALL_BOUNCE : floor ? COIN.SLIDE : 1);
    if (floor && coin.vel.length() < COIN.REST_SPEED) { rest(coin, hit, speed); return; }
    coin.pos.copy(hit.point).addScaledVector(hit.normal, 0.04);
    if (!floor) coin.wall = { point: hit.point.clone(), normal: hit.normal.clone() };
    if (flying) { coin.state = 'loose'; coin.airSince = time; events.push({ type: 'wall', coin, speed }); }
  }

  /** Adónde apunta la cámara: el punto del mundo bajo la mira (lejos si no hay nada) y la dirección de la mira. */
  function aim(start) {
    camera.getWorldDirection(look);
    const hit = castWorld(camera.position, look, COIN.AIM_RANGE);
    let target = hit ? hit.point.clone() : v1.copy(camera.position).addScaledVector(look, COIN.AIM_RANGE).clone();
    // un punto detrás de vos (la cámara pegada a un muro): se usa uno lejano en la dirección de la mira
    if (v2.copy(target).sub(start).dot(look) < 0.5) target = camera.position.clone().addScaledVector(look, COIN.AIM_RANGE);
    return v3.copy(target).sub(start).normalize().clone();
  }

  // --- L27: golpear a alguien (coin.gd _on_body_entered): daño según la velocidad y un empujoncito ---
  const hitAt = new THREE.Vector3();
  /** Si en este tramo (de coin.pos hacia `dir`, `step` m) pega en alguien de api.bodies: le pega y rebota. */
  function hitBody(coin, dir, step) {
    const speed = coin.vel.length();
    if (speed < COIN.HARMFUL_SPEED || !api.bodies.length) return false;
    const n = Math.max(Math.ceil(step / 0.1), 1);
    for (let k = 1; k <= n; k++) {
      hitAt.copy(coin.pos).addScaledVector(dir, step * k / n);
      for (const b of api.bodies) {
        if (b.down) continue;
        const p = b.position, up = hitAt.y - p.y;
        if (up < 0 || up > b.height || Math.hypot(hitAt.x - p.x, hitAt.z - p.z) > b.radius) continue;
        if (coin.passed?.has(b) || coin.owner === b || (b.isPlayer && !coin.owner)) continue;   // (las tuyas no te pegan)
        const strong = coin.power > 1;   // la lanza (coin.gd hit_power)
        let damage = strong ? 45 : THREE.MathUtils.clamp((speed - 10) * 0.25, 3, COIN.MAX_DAMAGE);   // (L43: antes ×1,1 hasta 25)
        if (coin.fade && coin.range) damage *= 1 - (1 - coin.fade[1]) * THREE.MathUtils.clamp((coin.flown - coin.fade[0]) / (coin.range - coin.fade[0]), 0, 1);   // (LF5: la Metralla pierde con la distancia)
        damage *= coin.damageMult ?? 1;   // (L76: la Metralla, por nivel)
        if (coin.owner?.power != null) damage *= COIN.ENEMY_DAMAGE * coin.owner.power;   // (L54: las de un enemigo pegan menos que las tuyas, y según su dificultad)
        b.takeHit(v3.copy(dir).multiplyScalar(strong ? 30 : coin.knock || speed * 0.06), damage, coin.owner ?? 'player', strong ? 'spear' : 'coin', hitAt.clone());   // (F32: 'spear', the Lance: it already sounds as coin_hit; hitAt: where it went in)
        events.push({ type: 'hitBody', coin, body: b, damage, speed });
        coin.onHit?.(b, damage);
        if (coin.pierce > 0) {   // sigue de largo, sin volver a chocar con quien atravesó y con su velocidad
          coin.pierce--;
          (coin.passed ??= new Set()).add(b);
          continue;
        }
        coin.pos.copy(hitAt).addScaledVector(dir, -0.1);
        const [back, lift, aside] = HIT_PUNCH.COIN.RICOCHET;   // pierde todo el envión y cae al lado (F32: saltando, que se vea)
        coin.vel.set(-dir.z, 0, dir.x).multiplyScalar((Math.random() * 2 - 1) * aside).addScaledVector(dir, -back);
        coin.vel.y += lift;
        api.free(coin);
        coin.boost = false; coin.spent = true;   // (L50: gastada: el acero la suelta)
        return true;
      }
    }
    return false;
  }

  /** ¿Hay alguien de pie entre `start` y `far` m sobre la línea? (lo más cerca del eje de cada cuerpo) */
  function bodyBefore(start, dir, far) {
    return api.bodies.some((b) => {
      if (b.down) return false;
      const t = (b.position.x - start.x) * dir.x + (b.position.z - start.z) * dir.z;
      const h = Math.hypot(dir.x, dir.z) ** 2, k = h > 1e-6 ? t / h : 0;
      if (k <= 0 || k >= far) return false;
      hitAt.copy(start).addScaledVector(dir, k);
      const up = hitAt.y - b.position.y;
      return up >= 0 && up <= b.height && Math.hypot(hitAt.x - b.position.x, hitAt.z - b.position.z) <= b.radius;
    });
  }

  const api = world;
  Object.assign(api, {
    /** F34: aim.shot, si hay (main.js). */
    assist: null,
    /** L27: a quiénes lastiman las monedas rápidas. */
    bodies: [],
    /** L27: una moneda suelta que no sale del monedero (el botín de un soldado). */
    scatter(pos, vel) { const coin = spawn(pos, vel, 'falling'); world.held++; coin.left = true; return coin; },
    coins, events, castWorld, terrainHit, COIN, chest, aim,
    /** L31: dispara una del monedero derecho, sin caer (ver arriba). Null sin monedas. */
    launch(pos, vel, { pierce = 0, power = 1, life = 0, onHit = null, owner = null, range = 0, damageMult = 1, knock = 0, fade = null, pellet = false } = {}) {
      if (!owner && api.held <= 0) return null;
      const coin = spawn(pos, vel, 'flying');
      if (owner) { world.held++; coin.left = true; }   // (L30: la de un enemigo sale de su bolsa, no de la tuya)
      Object.assign(coin, { straight: true, pierce, power, life, onHit, owner, range, damageMult, knock, fade, pellet });
      events.push({ type: 'launch', coin });
      return coin;
    },
    /** Lo que falta para poder anclar otra al instante (1 = recién anclada, 0 = lista), para el HUD. */
    anchorCooldown: () => Math.min(Math.max(anchorAt - time, 0) / COIN.ANCHOR_COOLDOWN, 1),
    /** Tira una moneda hacia donde mira la cámara (o hacia `dir`). Null si no hay monedas o no pasó la recarga. */
    throw(dirOverride = null) {
      if (api.held <= 0 || time < nextAt) return null;
      nextAt = time + COIN.COOLDOWN;
      let start = chest(new THREE.Vector3());
      let dir = dirOverride ? dirOverride.clone().normalize() : aim(start);
      player.gesture?.('throw', start.clone().addScaledVector(dir, 5));
      if (!dirOverride) {   // L43: sale sobre la línea de la mira (a la altura del pecho) y va por ella: siempre bajo el puntero
        camera.getWorldDirection(look);
        start = camera.position.clone().addScaledVector(look, Math.max(v1.copy(start).sub(camera.position).dot(look), 0));
        dir = look.clone();
      }
      const helped = dirOverride ? null : api.assist?.(start);   // F34: onto the target (aim.js), leading him if he moves
      if (helped) dir = helped.dir;
      else if (time >= anchorAt) {
        const fixed = castWorld(start, dir, COIN.ANCHOR_RANGE);
        if (fixed && !bodyBefore(start, dir, fixed.distance)) {   // algo fijo al alcance y nadie en el medio: llega al instante
          anchorAt = time + COIN.ANCHOR_COOLDOWN;
          const coin = spawn(fixed.point, dir.clone().multiplyScalar(COIN.SPEED), 'flying', fixed.normal);
          impact(coin, fixed, true);
          events.push({ type: 'throw', coin, instant: true });
          return coin;
        }
      }
      const coin = spawn(start.addScaledVector(dir, 0.35), dir.clone().multiplyScalar(COIN.HAND_SPEED), 'flying');
      coin.sure = !!helped?.locked;   // F34: at the one you locked a tap is enough: the steel takes it all the way
      coin.boost = coin.shot = true;   // (L43: el acero la acelera mientras mantenés el clic)
      events.push({ type: 'throw', coin, instant: false });
      return coin;
    },
    /** Dónde pegaría una moneda tirada ahora: { point, instant } o null (sin monedas o sin nada a tiro). */
    preview() {
      if (api.held <= 0) return null;
      const start = chest(new THREE.Vector3()), dir = aim(start);
      const hit = castWorld(start, dir, COIN.MAX_FLIGHT);
      return hit ? { point: hit.point, instant: time >= anchorAt && start.distanceTo(hit.point) <= COIN.ANCHOR_RANGE } : null;
    },
    /** W18: deja una apoyada en `point`. Null si no hay monedas. */
    place(point, normal = up) {
      if (api.held <= 0) return null;
      const coin = spawn(point, v2.set(0, 0, 0), 'rest', normal);
      rest(coin, { point, normal });
      return coin;
    },
    /** Suelta una a los pies. */
    drop() {
      if (api.held <= 0) return null;
      const coin = spawn(v1.copy(player.position).setY(player.position.y + 0.3), v2.set(0, 0, 0), 'falling');
      coin.left = false;
      return coin;
    },
    /** L43: soltaste el clic: deja de acelerarla y, si seguía volando, cae. */
    release(coin) {
      if (!coin?.boost || coin.sure) return;
      coin.boost = false;
      if (coin.state === 'flying') coin.state = 'falling';
    },
    /** W18: la suelta (la empujó o la tira un metal): deja de estar anclada y se mueve con su velocidad. */
    free(coin) {
      if (coin.state === 'loose') return;
      coin.state = 'loose'; coin.airSince = time;
    },
    /** W18: la agarrás en la mano (la trajo el hierro): vuelve al monedero. */
    catch(coin) { events.push({ type: 'catch', coin }); remove(coin); },
    /** ¿Esta no se recoge aunque la pises? (W18: la que estás empujando o tirando sigue siendo tu ancla) */
    keep: () => false,
    /** L32: la saca del mundo sin devolverla al monedero (la del Gancho, a los 5 s). */
    discard(coin) { if (coins.includes(coin)) remove(coin, false); },
    /** Quita todas las del mundo y las devuelve al monedero. */
    collect() { while (coins.length) remove(coins[0]); },
    update(dt) {
      time += dt;
      for (let i = coins.length - 1; i >= 0; i--) {
        const coin = coins[i];
        if (coin.pinned) { coin.pinned = false; coin.vel.set(0, 0, 0); }   // el acero la aprieta contra la superficie
        else if (coin.state === 'loose') {
          // suelta (rebotó, o la empujó o la tira un metal): gravedad salvo que la estén tirando
          if (!coin.pulled) coin.vel.y -= COIN.GRAVITY * dt;
          coin.pulled = false;
          const sp = coin.vel.length(), step = sp * dt;
          if (step > 0) {
            v2.copy(coin.vel).divideScalar(sp);
            if (hitBody(coin, v2, step)) continue;
            const hit = castWorld(coin.pos, v2, step);
            if (hit) impact(coin, hit, false);
            else coin.pos.addScaledVector(coin.vel, dt);
          }
        } else if (coin.state === 'flying' || coin.state === 'falling') {
          if (coin.range && coin.flown >= coin.range) { coin.range = 0; coin.straight = false; coin.state = 'falling'; }   // L76: la Metralla no llega lejos: cae y se recoge
          if (coin.life && time - coin.born > coin.life) { remove(coin, false); continue; }   // la lanza se deshace
          if (coin.state === 'falling' || (coin.flown >= COIN.MAX_FLIGHT && !coin.straight)) {
            coin.state = 'falling';   // se le acabó el impulso: pierde fuerza en el aire y cae
            coin.vel.multiplyScalar(Math.exp(-COIN.DRAG * dt));
            coin.vel.y -= COIN.GRAVITY * dt;
          }
          if (coin.boost) {   // L43: el acero la lleva hasta SPEED
            const sp = coin.vel.length();
            if (sp < COIN.SPEED) coin.vel.multiplyScalar(Math.min(sp + COIN.SHOT_ACCEL * dt, COIN.SPEED) / sp);
          }
          if (coin.sure && coin.flown >= COIN.SHOT_RANGE) { coin.sure = false; api.release(coin); }
          const step = coin.vel.length() * dt;
          if (step > 0) {
            v2.copy(coin.vel).normalize();
            if (hitBody(coin, v2, step)) continue;
            const hit = castWorld(coin.pos, v2, step);
            if (hit) impact(coin, hit, true);
            else { coin.pos.addScaledVector(coin.vel, dt); coin.flown += step; }
          }
        }
        if (coin.state !== 'rest' && time - (coin.airSince ?? coin.born) > COIN.MAX_AIR_TIME) {   // se le acabó el aire: al piso
          coin.pos.y = heightAt(coin.pos.x, coin.pos.z) + COIN.THICK / 2;
          coin.state = 'rest'; coin.vel.set(0, 0, 0); coin.normal.copy(up); coin.wall = null;
        }
        // la moneda que tiraste no se guarda de vuelta hasta que te alejes un poco (o pasen unos segundos)
        if (!coin.left && (distToPlayer(coin.pos) > COIN.SHOOTER_CLEAR || time - coin.born > COIN.SHOOTER_GRACE)) coin.left = true;
        if (coin.state === 'rest' && coin.left && distToPlayer(coin.pos) < COIN.PICKUP && !api.keep(coin)) {
          events.push({ type: 'pickup', coin });
          remove(coin);
        }
      }
      if (events.length > 64) events.splice(0, events.length - 64);
      draw();
    },
  });

  /** Distancia de un punto al cuerpo (el segmento de los pies a la cabeza). */
  function distToPlayer(p) {
    const a = player.position, y = THREE.MathUtils.clamp(p.y - a.y, 0.1, 1.6);
    return Math.hypot(p.x - a.x, p.y - (a.y + y), p.z - a.z);
  }

  function draw() {
    if (!mesh) return;
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      dummy.position.copy(c.pos);
      if (c.state !== 'rest') dummy.rotation.set(time * 24, time * 17, 0);   // gira en el aire
      else dummy.quaternion.setFromUnitVectors(up, c.normal);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = coins.length;
    mesh.instanceMatrix.needsUpdate = true;
  }

  // --- teclas: la "moneda al pie" es la H; tirarla va por su ranura (L13: progression/slots.js) ---
  if (canvas) {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === 'KeyH') api.drop();
    });
  }
  return api;
}
