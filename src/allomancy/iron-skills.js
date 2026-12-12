// Habilidades de hierro con lógica (L77; las viejas se retiraron en L71, el código está en el commit eefb0a9):
// - Garra (`iron_claw`): el enemigo con metal bajo la mira (que pese hasta tu poder de tirón y a la vista) viene hacia vos
//   1,5 s a 16 m/s y, a 2 m, queda aturdido 1 s (adapta el Gancho/Arrastre de Godot). Lo que lleva sale de gear.js (L70):
//   sin metal no se agarra.
// - Arrebatar (`iron_snatch`): al que lleva un arma de metal se la sacás de la mano; queda flotando delante tuyo 2 s y
//   se lanza sola hacia él: lo hiere y la recupera. Si antes le tirás un empuje de acero, sale con ese empuje (adapta el Desarme).
// - Ancla de vuelo (`iron_swing`): mantenés la tecla y te colgás de un ancla fija (la que apuntás o, si no, la mejor de adelante y
//   arriba), sin soltarte sola como el balanceo del tirón; al soltar salís disparado con lo que traías (× poder por nivel).
//   Soltás y volvés a apretar en otra: encadenás anclas.
// - Pozo gravitatorio (`iron_well`): marcás un punto (adonde apuntás) y 6 s junta ahí las monedas sueltas y a los enemigos
//   con armadura de metal a 14 m a la redonda (adapta Atracción masiva).
//   const ironSkills = createIronSkills({ player, camera, coins, allomancy, slots, registry, targets, scene, now });
//   cada cuadro: ironSkills.update(dt)
import * as THREE from 'three';
import { powerMass } from '../progression/skill-tree.js';
import { skillStat } from '../progression/skill-stats.js';
import { metalItems } from '../character/gear.js';
import { senseRange } from './steel-iron.js';

export const IRON = {
  DRAG_SPEED: 16, DRAG_TIME: 1.5, DRAG_STOP: 2, DRAG_STUN: 1, BODY_CONTACT: 1.5,
  SWING_REACH: 30, SWING_MAX_TIME: 8, SWING_CONE: THREE.MathUtils.degToRad(14), SWING_EXTRA_CAP: 28,
  WELL_RANGE: 30, WELL_RADIUS: 14, WELL_TIME: 6, WELL_PULL: 12, WELL_NPC_PULL: 7, WELL_HOLD: 1.2,
  MASS_FACTOR: 1.5,   // cuánto pesa lo que agarra: el poder de tirón del nivel de la habilidad × esto (un soldado, 95 kg, desde el nivel 1)
  /** L90: el Imán. RADIUS: m; SPEED: m/s con que vuelan; CATCH: m a los que se guardan; MAX_HOLD: s sostenido (1 s de recarga por cada uno). */
  MAGNET: { RADIUS: 15, SPEED: 16, CATCH: 1.1, MAX_HOLD: 10 },
  SNATCH_SECONDS: 8, SNATCH_FLIGHT: 0.35, HOVER_TIME: 2, THROW_SPEED: 24, HOMING: 8, HOVER_DIST: 2.4, WEAPON_MASS: 4, HIT_SPEED: 7, HIT_RADIUS: 0.9, WEAPON_DAMAGE: 22, WEAPON_KNOCK: 9,
};

export function createIronSkills({ player, camera, coins, allomancy, slots, registry, aim = null, targets = () => [], scene = null, now }) {
  const I = IRON, ctl = player.ctl;
  const chest = () => coins.chest(new THREE.Vector3());
  const look = () => camera.getWorldDirection(new THREE.Vector3());
  const events = [];
  let drags = [], landing = [];
  const weapons = [];

  /** ¿Se ve `point` desde el pecho? (nada del mundo en el medio) */
  function inSight(point) {
    const from = chest(), d = point.distanceTo(from);
    const hit = coins.castWorld(from, point.clone().sub(from).divideScalar(d), d);
    return !hit || hit.distance > d - 0.3;
  }
  /** El enemigo bajo la mira (el de menor ángulo en el cono) que cumpla `ok`, al alcance del hierro y a la vista. */
  function aimTarget(ok) {   // (the one marked on screen: aim.js)
    return aim?.take(senseRange(Math.max(allomancy.strength('iron'), 1)), (npc) => ok(npc) && inSight(npc.position.clone().setY(npc.position.y + 1))) ?? null;
  }
  const armored = (npc) => (npc.gear ?? []).some((g) => g.metal && g.slot === 'cuerpo');
  const hasMetalOn = (npc) => metalItems(npc).length > 0;
  const heldWeapon = (npc) => metalItems(npc).find((i) => i.slot === 'arma') ?? null;
  const liftable = (npc, id) => npc.mass <= powerMass(slots.levelOf(id)) * I.MASS_FACTOR;
  const canYank = (npc) => hasMetalOn(npc) && liftable(npc, 'iron_claw');

  // --- Garra ---
  function claw() {
    const npc = aimTarget(canYank);
    if (!npc) return false;
    const lvl = slots.levelOf('iron_claw');
    drags = drags.filter((d) => d.npc !== npc);
    drags.push({ npc, until: now() + I.DRAG_TIME, stun: I.DRAG_STUN * skillStat('iron_claw', 'power', lvl) });
    events.push({ type: 'claw', npc });
    slots.emit('cast:hit', 'iron_claw');
    slots.emit('impact', 'iron_claw', { target: npc, damage: 0 });
    return true;
  }

  // --- Arrebatar: el arma queda flotando y un empuje de acero la devuelve ---
  function snatch() {
    const npc = aimTarget((n) => !!heldWeapon(n) && liftable(n, 'iron_snatch'));
    if (!npc) return false;
    const item = heldWeapon(npc), lvl = slots.levelOf('iron_snatch');
    npc.disarm(I.SNATCH_SECONDS);
    const from = npc.position.clone().setY(npc.position.y + 1.2);
    const w = { thrown: false, from, owner: npc, name: item.name, born: now(), until: now() + I.SNATCH_SECONDS, hover: null, velocity: new THREE.Vector3(), flying: false,
      damage: I.WEAPON_DAMAGE * skillStat('iron_snatch', 'damage', lvl), mesh: null, pos: from.clone() };
    w.applyImpulse = (dv) => { w.velocity.add(dv); };
    w.item = registry.add({ kind: 'weapon', metal: 'iron', position: w.pos, mass: I.WEAPON_MASS, label: item.name.toLowerCase(), ref: w });
    if (scene) {
      w.mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.8, roughness: 0.4 }));
      w.mesh.position.copy(from); scene.add(w.mesh);
    }
    weapons.push(w);
    events.push({ type: 'snatch', npc, name: item.name });
    slots.emit('cast:hit', 'iron_snatch');
    slots.emit('impact', 'iron_snatch', { target: npc, damage: 0 });
    return true;
  }
  function dropWeapon(w) {
    registry.remove(w.item);
    if (w.mesh) scene.remove(w.mesh);
    weapons.splice(weapons.indexOf(w), 1);
  }
  const hoverPoint = () => chest().addScaledVector(look().setY(0).normalize(), I.HOVER_DIST).setY(chest().y + 0.2);
  function updateWeapon(w, dt) {
    if (now() >= w.until) return dropWeapon(w);
    if (!w.flying) {
      const k = Math.min((now() - w.born) / I.SNATCH_FLIGHT, 1);
      w.hover = hoverPoint();
      w.pos.lerpVectors(w.from, w.hover, k);
      if (k >= 1) w.pos.y += Math.sin(now() * 3) * 0.04;
      if (w.velocity.length() > 0.5) w.flying = true;   // un empuje de acero (o un tirón de hierro) la suelta
      else w.velocity.set(0, 0, 0);
      if (!w.flying && now() - w.born >= I.SNATCH_FLIGHT + I.HOVER_TIME) {   // se lanza sola hacia el que la tenía
        w.thrown = true; w.flying = true;
        w.velocity.copy(w.owner.position).setY(w.owner.position.y + 1).sub(w.pos).setLength(I.THROW_SPEED);
        events.push({ type: 'throw', npc: w.owner });
      }
    }
    if (w.flying) {
      if (w.thrown) {   // va sobre él aunque se mueva
        if (w.owner.down) return dropWeapon(w);
        const want = w.owner.position.clone().setY(w.owner.position.y + 1).sub(w.pos).setLength(I.THROW_SPEED);
        w.velocity.lerp(want, Math.min(I.HOMING * dt, 1));
      }
      const next = w.pos.clone().addScaledVector(w.velocity, dt), sp = w.velocity.length();
      const wall = sp > 0.1 ? coins.castWorld(w.pos, w.velocity.clone().normalize(), sp * dt + 0.2) : null;
      if (wall && !w.thrown) { events.push({ type: 'weaponWall' }); return dropWeapon(w); }
      w.pos.copy(next);
      if (!w.thrown) w.velocity.multiplyScalar(Math.max(1 - 0.5 * dt, 0));
      if (sp > I.HIT_SPEED) for (const npc of targets()) {
        if (!npc || npc.down || npc.tamed) continue;
        const dy = w.pos.y - npc.position.y;
        if (dy < -0.3 || dy > npc.height + 0.3 || Math.hypot(w.pos.x - npc.position.x, w.pos.z - npc.position.z) > I.HIT_RADIUS) continue;
        const dir = w.velocity.clone().normalize(), damage = w.damage * Math.min(sp / 20, 1.5);
        npc.takeHit(dir.clone().multiplyScalar(I.WEAPON_KNOCK), damage, 'player', 'weapon', w.pos.clone());
        slots.emit('impact', 'iron_snatch', { target: npc, damage });
        events.push({ type: 'weaponHit', npc, damage });
        if (npc === w.owner) npc.disarm(0);   // la recupera
        return dropWeapon(w);
      }
    }
    if (w.mesh) {
      w.mesh.position.copy(w.pos);
      const up = w.flying && w.velocity.lengthSq() > 1 ? w.velocity.clone().normalize() : new THREE.Vector3(0, 0, 1);
      w.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    }
  }

  // --- Ancla de vuelo ---
  let swing = null;   // { item, until }
  function swingAnchor() {
    const dir = look(), from = chest();
    const aimed = registry.pick(camera.position, dir, { range: I.SWING_REACH + 6, cone: I.SWING_CONE, filter: (i) => i.kind === 'fixed' && from.distanceTo(i.position) <= I.SWING_REACH && inSight(i.position) });
    if (aimed) return aimed;
    const flatDir = dir.clone().setY(0).normalize();
    let best = null, score = Infinity;
    for (const item of registry.list('fixed')) {   // la mejor de adelante y arriba (la del balanceo del tirón)
      const to = item.position.clone().sub(from), d = to.length(), flat = Math.hypot(to.x, to.z);
      if (to.y < 3 || d > I.SWING_REACH || flat < 1e-3) continue;
      const a = Math.acos(THREE.MathUtils.clamp((to.x * flatDir.x + to.z * flatDir.z) / flat, -1, 1)), sc = a + Math.abs(d - 16) / 14;
      if (a < 1.6 && sc < score && inSight(item.position)) { best = item; score = sc; }
    }
    return best;
  }
  function swingEnd(bonus = true) {
    if (!swing) return;
    swing = null;
    ctl.tether(null);   // el controlador ya lo despide con envión
    if (bonus && !ctl.onFloor) {
      const k = skillStat('iron_swing', 'power', slots.levelOf('iron_swing'));
      ctl.velocity.multiplyScalar(k).clampLength(0, I.SWING_EXTRA_CAP);
    }
    events.push({ type: 'swingEnd' });
  }
  slots.handle('iron_swing', {
    press: () => {
      if (allomancy.strength('iron') <= 0) return false;
      const item = swingAnchor();
      if (!item) return false;
      swing = { item, until: now() + I.SWING_MAX_TIME };
      ctl.tether(item.position);
      events.push({ type: 'swing', item });
      slots.emit('cast:hit', 'iron_swing');
      return true;
    },
    release: () => swingEnd(),
  });

  // --- Pozo gravitatorio ---
  let well = null;   // { point, until, coins: Set }
  function startWell() {
    const dir = look(), hit = coins.castWorld(camera.position, dir, I.WELL_RANGE + 4);
    const held = aim?.lockedWithin(I.WELL_RANGE);   // F34: on the one you locked, whatever is behind the crosshair
    const point = held ? held.position.clone().setY(held.position.y + 0.8) : hit ? hit.point.clone().addScaledVector(hit.normal, 0.8) : camera.position.clone().addScaledVector(dir, I.WELL_RANGE * 0.6);
    if (point.distanceTo(chest()) > I.WELL_RANGE) return false;
    well = { point, until: now() + I.WELL_TIME * skillStat('iron_well', 'power', slots.levelOf('iron_well')) };
    events.push({ type: 'well', point });
    slots.emit('cast:hit', 'iron_well');
    return true;
  }
  function updateWell(dt) {
    if (!well) return;
    if (now() >= well.until) { well = null; events.push({ type: 'wellEnd' }); return; }
    for (const coin of coins.coins) {
      if (coin.owner || coin.state === 'held') continue;
      const to = well.point.clone().sub(coin.pos), d = to.length();
      if (d > I.WELL_RADIUS) continue;
      coins.free(coin);
      coin.state = 'loose'; coin.pulled = true;
      if (d < 0.25) { coin.pos.copy(well.point); coin.vel.set(0, 0, 0); }   // queda clavada en el centro del pozo
      else coin.vel.copy(to).setLength(Math.min(I.WELL_PULL * 2, d * 4 + 2, d / dt * 0.5));
    }
    for (const npc of targets()) {
      if (!npc || npc.down || npc.tamed || !armored(npc) || !liftable(npc, 'iron_well')) continue;
      const to = well.point.clone().setY(npc.position.y).sub(npc.position);
      if (Math.hypot(to.x, to.z) > I.WELL_RADIUS || Math.abs(well.point.y - npc.position.y) > 6) continue;
      if (Math.hypot(to.x, to.z) > I.WELL_HOLD) npc.pullToward(to, I.WELL_NPC_PULL, dt);
    }
  }
  slots.handle('iron_well', { press: startWell });

  // --- Imán de monedas (L90) ---
  let magnet = null;   // { since }
  function updateMagnet(dt) {
    if (!magnet) return;
    const M = I.MAGNET, c = chest(), radius = M.RADIUS * skillStat('iron_coin_magnet', 'power', slots.levelOf('iron_coin_magnet'));
    if (now() - magnet.since >= M.MAX_HOLD) { slots.end('iron_coin_magnet'); return; }
    for (const coin of [...coins.coins]) {
      if (coin.owner || (coin.state !== 'rest' && !coin.magnet)) continue;
      const to = c.clone().sub(coin.pos), d = to.length();
      if (d > radius) { if (coin.magnet) { coin.magnet = false; coin.state = 'falling'; } continue; }
      if (d < M.CATCH) { coins.catch(coin); continue; }
      coins.free(coin);
      coin.magnet = true; coin.pulled = true; coin.left = true;
      coin.vel.copy(to).setLength(Math.min(M.SPEED, d * 6 + 3));
    }
  }
  slots.handle('iron_coin_magnet', {
    press: () => { magnet = { since: now() }; events.push({ type: 'magnet' }); slots.emit('cast:hit', 'iron_coin_magnet'); return true; },
    release: () => {
      if (!magnet) return;
      for (const coin of coins.coins) if (coin.magnet) { coin.magnet = false; coin.state = 'falling'; }
      slots.setCooldown('iron_coin_magnet', Math.min(now() - magnet.since, I.MAGNET.MAX_HOLD));
      magnet = null; events.push({ type: 'magnetEnd' });
    },
  });

  slots.handle('iron_claw', { press: claw });
  slots.handle('iron_snatch', { press: snatch });

  return {
    events, IRON,
    /** F35: everything off at once (a station of a level that starts over). */
    reset() { swingEnd(false); well = null; magnet = null; drags = []; landing = []; for (const w of [...weapons]) dropWeapon(w); },
   
    get dragging() { return drags.length; },
    get weapons() { return weapons.length; },
    /** Lo que dibuja vfx.js: las armas arrebatadas ({ pos, born }) y a quién arrastra la Garra. */
    get weaponList() { return weapons; },
    drags: (npc) => drags.some((d) => d.npc === npc),
    get swinging() { return !!swing; },
    get swingItem() { return swing?.item ?? null; },
    get wellOn() { return !!well; },
    /** LG11: si el Imán está puesto (para el efecto). Solo lee. */
    get magnetOn() { return !!magnet; },
    /** LG4: segundos que le quedan al Pozo (0 si no hay), para que el efecto se cierre antes. Solo lee. */
    get wellLeft() { return well ? Math.max(well.until - now(), 0) : 0; },
    /** LG4: a quién agarraría la Garra ahora (para la mira); null si a nadie. Solo lee. */
    clawTarget: () => aimTarget(canYank),
    /** LG4: las armas arrebatadas, para los efectos y la mira (solo lee): left = s hasta que se lance sola (0 si ya vuela). */
    get held() { return weapons.map((w) => ({ pos: w.pos, mesh: w.mesh, owner: w.owner, flying: w.flying, thrown: w.thrown, velocity: w.velocity,
      left: w.flying ? 0 : Math.max(w.born + I.SNATCH_FLIGHT + I.HOVER_TIME - now(), 0) })); },
    get well() { return well; },   // ({ point }: lo dibuja vfx.js)
    update(dt) {
      const c = chest();
      for (let i = drags.length - 1; i >= 0; i--) {
        const d = drags[i];
        if (d.npc.down) { drags.splice(i, 1); continue; }
        const to = c.clone().sub(d.npc.position);
        if (Math.hypot(to.x, to.z) <= I.DRAG_STOP || now() >= d.until) {   // llegó: aturdido
          d.npc.stun(d.stun, ctl.position);
          drags.splice(i, 1);
          landing.push({ npc: d.npc, until: now() + 1 });
          events.push({ type: 'arrived', npc: d.npc });
          continue;
        }
        d.npc.pullToward(to, I.DRAG_SPEED, dt);
      }
      // los NPC no chocan con el jugador: al que llega con impulso se lo frena
      for (let i = landing.length - 1; i >= 0; i--) {
        const { npc, until } = landing[i], v = npc.velocity;
        const tx = ctl.position.x - npc.position.x, tz = ctl.position.z - npc.position.z, h = Math.hypot(tx, tz);
        if (now() >= until || npc.down) { landing.splice(i, 1); continue; }
        const toward = (v.x * tx + v.z * tz) / (h || 1);
        if (h < I.BODY_CONTACT && toward > 0) { v.x -= toward * tx / h; v.z -= toward * tz / h; }
      }
      for (let i = weapons.length - 1; i >= 0; i--) updateWeapon(weapons[i], dt);
      if (swing && (now() >= swing.until || !ctl.swinging)) swingEnd(now() >= swing.until);   // saltó, se golpeó o se agotó
      updateWell(dt);
      updateMagnet(dt);
    },
  };
}
