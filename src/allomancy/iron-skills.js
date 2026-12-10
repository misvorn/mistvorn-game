// Habilidades de hierro con lógica (L77; las viejas se retiraron en L71, el código está en el commit eefb0a9):
// - Garra (`iron_claw`): el enemigo con metal bajo la mira (que pese hasta tu poder de tirón y a la vista) viene hacia vos
//   1,5 s a 16 m/s y, a 2 m, queda aturdido 1 s (adapta el Gancho/Arrastre de Godot). Lo que lleva sale de gear.js (L70):
//   sin metal no se agarra.
// - Arrebatar (`iron_snatch`): al que lleva un arma de metal se la sacás de la mano; queda flotando delante tuyo 2 s y
//   se lanza sola hacia él: lo hiere y la recupera. Si antes le tirás un empuje de acero, sale con ese empuje (adapta el Desarme).
//   const ironSkills = createIronSkills({ player, camera, coins, allomancy, slots, registry, targets, scene, now });
//   cada cuadro: ironSkills.update(dt)
import * as THREE from 'three';
import { powerMass } from '../progression/skill-tree.js';
import { skillStat } from '../progression/skill-stats.js';
import { metalItems } from '../character/gear.js';
import { STEEL as GRIP, senseRange } from './steel-iron.js';

export const IRON = {
  DRAG_SPEED: 16, DRAG_TIME: 1.5, DRAG_STOP: 2, DRAG_STUN: 1, BODY_CONTACT: 0.7,
  MASS_FACTOR: 1.5,   // cuánto pesa lo que agarra: el poder de tirón del nivel de la habilidad × esto (un soldado, 95 kg, desde el nivel 1)
  SNATCH_SECONDS: 8, SNATCH_FLIGHT: 0.35, HOVER_TIME: 2, THROW_SPEED: 24, HOMING: 8, HOVER_DIST: 2.4, WEAPON_MASS: 4, HIT_SPEED: 7, HIT_RADIUS: 0.9, WEAPON_DAMAGE: 22, WEAPON_KNOCK: 9,
};

export function createIronSkills({ player, camera, coins, allomancy, slots, registry, targets = () => [], scene = null, now }) {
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
  function aimTarget(ok) {
    const dir = look(), reach = senseRange(Math.max(allomancy.strength('iron'), 1)), from = chest();
    let best = null, bestA = GRIP.SELECT_CONE;
    for (const npc of targets()) {
      if (!npc || npc.down || npc.tamed || !ok(npc)) continue;
      const at = npc.position.clone().setY(npc.position.y + 1);
      if (from.distanceTo(at) > reach) continue;
      const a = at.clone().sub(camera.position).angleTo(dir);
      if (a < bestA && inSight(at)) { best = npc; bestA = a; }
    }
    return best;
  }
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

  slots.handle('iron_claw', { press: claw });
  slots.handle('iron_snatch', { press: snatch });

  return {
    events, IRON,
    get dragging() { return drags.length; },
    get weapons() { return weapons.length; },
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
    },
  };
}
