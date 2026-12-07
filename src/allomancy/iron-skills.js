// Las habilidades de hierro que faltaban (L32), migradas de Godot tal como estaban (scripts/player/player.gd:
// start_iron_drag, start_mass_yank, start_iron_hook, start_disarm, start_gather, _update_iron_powers, _update_gather,
// _field_blast; constantes de skill_tree.gd), todas de un toque:
// - Arrastre: el enemigo con metal bajo la mira (que pese hasta tu poder de tirón y a la vista) viene hacia vos 1,5 s a
//   16 m/s y, a 2 m, queda aturdido 1 s.
// - Atracción masiva: lo mismo con todos los que lleven metal a 12 m, hasta un anillo de 3 m (aturdidos 1,2 s).
// - Gancho: clava una moneda en lo fijo bajo la mira (hasta 25 m, a la vista) y una soga te tira hacia ella 1,6 s (80
//   m/s², hasta 28 m/s); al llegar frenás a 12 y, un segundo, los golpes contra el piso duelen menos.
// - Desarme: al enemigo armado bajo la mira se le cae el arma 8 s (sale volando hasta la mitad del camino).
// - Imán de monedas: las monedas a 15 m en el abanico hacia la mira (crece con el nivel) vuelan hacia vos 2,5 s y se
//   guardan al tocarte. Con el Campo magnético puesto vienen todas, se juntan contra el campo y rebotan hacia afuera
//   con daño: el campo se rompe en una onda de choque.
// Sin gesto ni efecto propios todavía (F14, G13): el gesto de tirar, una soga y un arma caída de prueba.
//   const ironSkills = createIronSkills({ player, camera, coins, allomancy, progress, slots, vitals, steel, steelSkills,
//     registry, scene, now });   cada cuadro: ironSkills.update(dt)
import * as THREE from 'three';
import { equivLevel, powerMass } from '../progression/skill-tree.js';
import { fanCount, fanAngle } from '../progression/skill-text.js';
import { STEEL as GRIP, senseRange } from './steel-iron.js';

export const IRON = {
  DRAG_SPEED: 16, DRAG_TIME: 1.5, DRAG_STOP: 2, DRAG_STUN: 1, BODY_CONTACT: 0.7, YANK_STOP: 3, YANK_STUN: 1.2, YANK_RADIUS: 12,
  HOOK_RANGE: 25, HOOK_TIME: 1.6, HOOK_ACCEL: 80, HOOK_MAX_SPEED: 28, HOOK_EXIT_SPEED: 12, HOOK_SAFE: 1,
  HOOK_FALL_CAP: 16, HOOK_FALL_BRAKE: 45, HOOK_COIN_LIFE: 5, HOOK_SAFE_IMPACT: 0.7,
  DISARM_SECONDS: 8, WEAPON_FLIGHT: 0.6, WEAPON_LIFE: 40,
  GATHER_TIME: 2.5, GATHER_RADIUS: 15, GATHER_SPEED: 24, CATCH: 0.6,
  BLAST_WAIT: 1.1, BLAST_DAMAGE: 20, BLAST_FORCE: 16, BLAST_COIN_SPEED: 34, FIELD_RADIUS: 3.5,
};

export function createIronSkills({ player, camera, coins, allomancy, progress, slots, vitals, steel = null, steelSkills = null,
  registry, scene = null, now }) {
  const I = IRON, ctl = player.ctl, up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);
  const level = (id) => equivLevel(id, progress.skillLevel(id));
  const chest = () => coins.chest(new THREE.Vector3());
  const look = () => camera.getWorldDirection(new THREE.Vector3());
  const events = [];
  let drags = [], landing = [], hook = null, safeUntil = -1, gather = null;
  const weapons = [];

  /** ¿Se ve `point` desde el pecho? (nada del mundo en el medio) */
  function inSight(point) {
    const from = chest(), d = point.distanceTo(from);
    const hit = coins.castWorld(from, point.clone().sub(from).divideScalar(d), d);
    return !hit || hit.distance > d - 0.3;
  }
  /** El enemigo con metal bajo la mira (steel_iron.aim_target): el de menor ángulo en el cono, al alcance del hierro. */
  function aimTarget() {
    const dir = look(), reach = senseRange(Math.max(allomancy.strength('iron'), 1));
    let best = null, bestA = GRIP.SELECT_CONE;
    for (const item of registry.list('npc')) {
      const npc = item.ref;
      if (!npc || npc.down || chest().distanceTo(item.position) > reach) continue;
      const to = item.position.clone().sub(camera.position), a = to.angleTo(dir);
      if (a < bestA && inSight(item.position)) { best = npc; bestA = a; }
    }
    return best;
  }
  /** Se puede arrastrar: en pie, con metal, que pese hasta tu poder de tirón y a la vista (_can_yank). */
  const canYank = (npc) => !npc.down && !!npc.item && npc.mass <= powerMass(level('iron_pull'))
    && inSight(npc.position.clone().setY(npc.position.y + 1));
  function beginDrag(npc, stop, stun) {
    drags = drags.filter((d) => d.npc !== npc);
    drags.push({ npc, until: now() + I.DRAG_TIME, stop, stun });
  }
  /** El gesto (placeholder: el de tirar) hacia `at`. */
  const gesture = (at) => player.gesture?.('throw', at.clone());

  // --- el Gancho ---
  function startHook() {
    if (coins.held <= 0) return false;
    const dir = look(), hit = coins.castWorld(camera.position, dir, I.HOOK_RANGE + 4);
    if (!hit || hit.point.distanceTo(chest()) > I.HOOK_RANGE || !inSight(hit.point.clone().addScaledVector(hit.normal, 0.1))) return false;
    const anchor = coins.place(hit.point.clone().addScaledVector(hit.normal, 0.04), hit.normal);
    if (anchor) anchor.left = false;   // (no se recoge: se deshace a los 5 s)
    hook = { point: hit.point.clone(), until: now() + I.HOOK_TIME, anchor, gone: now() + I.HOOK_COIN_LIFE };
    gesture(hit.point);
    if (ctl.onFloor) ctl.velocity.y = Math.max(ctl.velocity.y, 4);
    events.push({ type: 'hook', point: hook.point });
    slots.emit('cast:hit', 'iron_hook');
    return true;
  }
  const hookCoins = [];   // las monedas clavadas que se deshacen solas
  function updateHook(dt) {
    for (let i = hookCoins.length - 1; i >= 0; i--) if (now() >= hookCoins[i].at) { coins.discard(hookCoins[i].coin); hookCoins.splice(i, 1); }
    if (!hook) return;
    if (hook.anchor) { hookCoins.push({ coin: hook.anchor, at: hook.gone }); hook.anchor = null; }
    const pull = hook.point.clone().sub(chest()), v = ctl.velocity;
    if (now() >= hook.until || pull.length() < 2.5 || vitals.dead) {   // llegaste (o se cortó): frenás
      hook = null;
      if (v.length() > I.HOOK_EXIT_SPEED) v.setLength(I.HOOK_EXIT_SPEED);
      safeUntil = now() + I.HOOK_SAFE;
      events.push({ type: 'hookEnd' });
      return;
    }
    safeUntil = now() + I.HOOK_SAFE;
    ctl.allomantic(pull.clone().normalize().multiplyScalar(I.HOOK_ACCEL));
    if (v.y < -I.HOOK_FALL_CAP) v.y = Math.min(v.y + I.HOOK_FALL_BRAKE * dt, -I.HOOK_FALL_CAP);   // la soga retiene la caída
    const cap = Math.min(I.HOOK_MAX_SPEED, Math.max(pull.length() * 3.5, 9));   // cerca de la pared, frena de a poco
    if (v.length() > cap) v.setLength(cap);
  }
  vitals.impactScale = () => (now() < safeUntil ? I.HOOK_SAFE_IMPACT : 1);

  // --- el Desarme: el arma cae a mitad de camino ---
  function dropWeapon(npc) {
    if (!scene) return;
    const from = npc.position.clone().setY(npc.position.y + 1.2);
    const mid = npc.position.clone().add(ctl.position).multiplyScalar(0.5);
    const floor = coins.castWorld(mid.clone().setY(mid.y + 3), down, 9);
    mid.y = (floor ? floor.point.y : npc.position.y) + 0.15;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 6), new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.8, roughness: 0.4 }));
    mesh.position.copy(from); scene.add(mesh);
    const T = I.WEAPON_FLIGHT, g = 9.8;
    const vel = new THREE.Vector3((mid.x - from.x) / T, (mid.y - from.y + 0.5 * g * T * T) / T, (mid.z - from.z) / T);
    weapons.push({ mesh, vel, t: 0, land: mid, gone: now() + I.WEAPON_LIFE, spin: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6) });
  }
  function updateWeapons(dt) {
    for (let i = weapons.length - 1; i >= 0; i--) {
      const w = weapons[i];
      if (now() >= w.gone) { scene.remove(w.mesh); weapons.splice(i, 1); continue; }
      if (w.t >= I.WEAPON_FLIGHT) continue;
      w.t += dt; w.vel.y -= 9.8 * dt;
      w.mesh.position.addScaledVector(w.vel, dt);
      w.mesh.rotation.x += w.spin.x * dt; w.mesh.rotation.y += w.spin.y * dt; w.mesh.rotation.z += w.spin.z * dt;
      if (w.t >= I.WEAPON_FLIGHT) { w.mesh.position.copy(w.land); w.mesh.rotation.set(Math.PI / 2, Math.random() * Math.PI, 0); }
    }
  }

  // --- el Imán de monedas ---
  function startGather() {
    if (allomancy.strength('iron') <= 0) return false;
    const c = chest(), blast = !!steelSkills?.fieldOn;
    const lv = level('iron_coin_magnet'), angle = blast ? 2 * Math.PI : fanAngle(lv);
    const base = look(), front = new THREE.Vector3(base.x, 0, base.z);
    if (front.length() > 0.1) front.normalize(); else front.set(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
    const pushed = steel?.grips.push.target?.ref;
    const found = [];
    for (const coin of coins.coins) {
      if (coin === pushed || coin.owner) continue;
      const to = coin.pos.clone().sub(c), d = to.length();
      if (d > I.GATHER_RADIUS) continue;
      to.y = 0;
      if (angle < 2 * Math.PI && to.length() > 0.5 && front.angleTo(to) > angle / 2) continue;
      found.push([d, coin]);
    }
    found.sort((a, b) => a[0] - b[0]);
    const list = found.slice(0, angle >= 2 * Math.PI ? found.length : fanCount(lv)).map(([, coin]) => coin);
    if (!list.length) return false;
    for (const coin of list) coins.free(coin);
    gather = { coins: list, until: now() + I.GATHER_TIME, blastAt: blast ? now() + I.BLAST_WAIT : 0 };
    gesture(c.clone().addScaledVector(base, 3));
    events.push({ type: 'gather', count: list.length, blast });
    slots.emit('cast:hit', 'iron_coin_magnet');
    return true;
  }
  function updateGather() {
    if (!gather) return;
    if (now() > gather.until) { gather = null; return; }
    const c = chest();
    gather.coins = gather.coins.filter((coin) => coins.coins.includes(coin));
    let waiting = false;
    for (const coin of gather.coins) {
      const to = c.clone().sub(coin.pos), d = to.length();
      if (!gather.blastAt && d < I.CATCH) { coins.catch(coin); continue; }   // te toca: al monedero
      coin.state = 'loose'; coin.pulled = true;   // sin gravedad mientras la trae
      if (gather.blastAt && d < I.FIELD_RADIUS * 0.6) coin.vel.set(0, 0, 0);   // queda pegada al campo hasta que reviente
      else { waiting = true; coin.vel.copy(to).normalize().multiplyScalar(I.GATHER_SPEED); }
    }
    gather.coins = gather.coins.filter((coin) => coins.coins.includes(coin));
    if (gather.blastAt && gather.coins.length && (!waiting || now() > gather.blastAt)) fieldBlast(c);
  }
  /** El Imán con el Campo puesto (_field_blast): las monedas rebotan hacia afuera con daño y el campo se rompe. */
  function fieldBlast(c) {
    for (const coin of gather.coins) {
      const out = coin.pos.clone().sub(c).normalize();
      coin.pulled = false; coin.state = 'flying'; coin.straight = true; coin.flown = 0;
      coin.vel.copy(out).multiplyScalar(I.BLAST_COIN_SPEED);
    }
    events.push({ type: 'blast', count: gather.coins.length });
    gather = null;
    steelSkills.endField();
    steelSkills.magneticWave(I.FIELD_RADIUS * 2, I.BLAST_DAMAGE, I.BLAST_FORCE, 'iron_coin_magnet');
  }

  slots.handle('iron_drag', {
    press: () => {
      const npc = aimTarget();
      if (!npc || !canYank(npc)) return false;
      beginDrag(npc, I.DRAG_STOP, I.DRAG_STUN);
      gesture(npc.position.clone().setY(npc.position.y + 1.2));
      events.push({ type: 'drag', npc });
      slots.emit('cast:hit', 'iron_drag');
      slots.emit('impact', 'iron_drag', { target: npc, damage: 0 });
      return true;
    },
  });
  slots.handle('iron_mass_yank', {
    press: () => {
      const got = registry.list('npc').map((i) => i.ref).filter((npc) => npc && npc.position.distanceTo(ctl.position) <= I.YANK_RADIUS && canYank(npc));
      if (!got.length) return false;
      for (const npc of got) { beginDrag(npc, I.YANK_STOP, I.YANK_STUN); slots.emit('impact', 'iron_mass_yank', { target: npc, damage: 0 }); }
      gesture(chest().addScaledVector(look(), 3));
      events.push({ type: 'yank', count: got.length });
      slots.emit('cast:hit', 'iron_mass_yank');
      return true;
    },
  });
  slots.handle('iron_hook', { press: startHook });
  slots.handle('iron_disarm', {
    press: () => {
      const npc = aimTarget();
      if (!npc || !npc.isArmed()) return false;
      npc.disarm(I.DISARM_SECONDS);
      dropWeapon(npc);
      gesture(npc.position.clone().setY(npc.position.y + 1.2));
      events.push({ type: 'disarm', npc });
      slots.emit('cast:hit', 'iron_disarm');
      slots.emit('impact', 'iron_disarm', { target: npc, damage: 0 });
      return true;
    },
  });
  slots.handle('iron_coin_magnet', { press: startGather, burn: I.GATHER_TIME + 0.2 });

  // la soga del Gancho (de prueba hasta G13)
  const rope = scene ? new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), new THREE.MeshStandardMaterial({ color: 0x6b4d2e, roughness: 0.9 })) : null;
  if (rope) { rope.visible = false; scene.add(rope); }

  return {
    events, IRON,
    get hooking() { return !!hook; },
    get gathering() { return gather ? gather.coins.length : 0; },
    get dragging() { return drags.length; },
    update(dt) {
      const c = chest();
      for (let i = drags.length - 1; i >= 0; i--) {
        const d = drags[i];
        if (d.npc.down) { drags.splice(i, 1); continue; }
        const to = c.clone().sub(d.npc.position);
        if (Math.hypot(to.x, to.z) <= d.stop || now() >= d.until) {   // llegó: aturdido
          d.npc.stun(d.stun, ctl.position);
          drags.splice(i, 1);
          landing.push({ npc: d.npc, until: now() + 1 });
          events.push({ type: 'arrived', npc: d.npc });
          continue;
        }
        d.npc.pullToward(to, I.DRAG_SPEED, dt);
      }
      // en Godot el que llega con impulso choca contra tu cuerpo: acá los NPC no chocan con el jugador, así que se lo frena
      for (let i = landing.length - 1; i >= 0; i--) {
        const { npc, until } = landing[i], v = npc.velocity;
        const tx = ctl.position.x - npc.position.x, tz = ctl.position.z - npc.position.z, h = Math.hypot(tx, tz);
        if (now() >= until || npc.down) { landing.splice(i, 1); continue; }
        const toward = (v.x * tx + v.z * tz) / (h || 1);
        if (h < I.BODY_CONTACT && toward > 0) { v.x -= toward * tx / h; v.z -= toward * tz / h; }
      }
      updateHook(dt);
      updateGather();
      updateWeapons(dt);
      if (rope) {
        rope.visible = !!hook;
        if (hook) {
          const a = chest().setY(c.y - 0.1), span = hook.point.clone().sub(a);
          rope.position.copy(a).addScaledVector(span, 0.5);
          rope.scale.set(1, span.length(), 1);
          rope.quaternion.setFromUnitVectors(up, span.normalize());
        }
      }
    },
  };
}
