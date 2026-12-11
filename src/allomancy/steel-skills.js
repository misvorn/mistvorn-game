// Las habilidades de acero (L31, L71), migradas de Godot (scripts/player/player.gd: toggle_coin_shield, activate_magnetic_field,
// _shield_nova, _magnetic_wave), sobre las monedas de coins.js:
// - Escudo de monedas (un toque; otro lo guarda): monedas del monedero giran alrededor 5,5 s y desvían golpes cuerpo a
//   cuerpo con una probabilidad (40 % con 8, +3 % por moneda). Vuelven al monedero.
// - Campo magnético (se apunta): 5 s a 3,5 m, las monedas de los enemigos que se acercan vuelven a quien las tiró.
// - Campo con el Escudo puesto: el escudo revienta (sus monedas y 40 más en todas direcciones) con una onda
//   magnética que hiere y empuja alrededor (8 m).
// - Metralla (L76): 5 monedas en un abanico angosto, de corto alcance (8 m; después caen y se recogen), con un empujón corto.
//   Se apunta y sale al soltar la tecla. Daño y alcance suben con el nivel (skill-stats.js).
// L71: la Ráfaga y la Lanza se retiraron (plan v2, docs/habilidades/PLAN_V2.md); la Metralla (L76) las reemplaza.
// El poder sale cuando el gesto llega a su golpe (el cuadro de impacto del clip de Godot, proporcional a su tramo).
// Las ondas y la bruma de cada una las pone G12 (vfx.js, con `events`); acá quedan las monedas del escudo girando.
//   const steelSkills = createSteelSkills({ player, camera, coins, allomancy, progress, slots, melee, targets, scene, now });
//   cada cuadro: steelSkills.update(dt)
import * as THREE from 'three';
import { equivLevel } from '../progression/skill-tree.js';
import { shieldCount, shieldBlockChance } from '../progression/skill-text.js';
import { skillStat } from '../progression/skill-stats.js';

export const STEEL = {
  COIN_HAND_SPEED: 13, COIN_STEEL_SPEED: 14,
  SHIELD_DURATION: 5.5, SHIELD_RADIUS: 0.95,
  FIELD_RADIUS: 3.5, FIELD_DURATION: 5, ARMS_OPEN_TIME: 0.18,
  NOVA_EXTRA_COINS: 40, NOVA_RADIUS: 8, NOVA_DAMAGE: 25, NOVA_FORCE: 14,
  /** Cuándo sale cada poder (s desde que empieza el gesto): (golpe − desde) / (hasta − desde) × duración del clip. */
  SHOTGUN_COINS: 5,
  /** LF5: el Escopetazo como una escopeta (a ajustar jugando). SPEED: m/s, más lo del acero; SPREAD: rad del cono; RANGE: m; FADE:
   *  [m, parte]: hasta ahí pega entero y al final del alcance, esa parte; BLAST monedas en el mismo a menos de CLOSE m lo
   *  levantan (THROW m/s) y lo aturden STUN s; RECOIL: m/s hacia atrás, parada y en el aire; KICK [m, s] y PUNCH [grados, s]: la cámara. */
  SHOTGUN: { SPEED: 40, SPREAD: 0.05, RANGE: 9, KNOCK: 3, FADE: [2.5, 0.4], BLAST: 3, CLOSE: 4, THROW: 6, STUN: 0.9, RECOIL: [2.5, 5], KICK: [0.1, 0.24], PUNCH: [6, 0.2] },
  IMPACT: { shield: 0.45, field: 0.67, shotgun: 0.18 },
};

export function createSteelSkills({ player, camera, coins, allomancy, progress, slots, melee = null, targets = () => [], scene = null, now }) {
  const S = STEEL, ctl = player.ctl, up = new THREE.Vector3(0, 1, 0);
  const level = (id) => equivLevel(id, progress.skillLevel(id));
  const speed = () => S.COIN_HAND_SPEED + S.COIN_STEEL_SPEED * allomancy.strength('steel');
  let shield = 0, shieldUntil = -1, fieldUntil = -1, spin = 0;
  const pending = [];   // poderes que salen cuando el gesto llega a su golpe: { at, fire }
  const events = [];

  /** El gesto de la habilidad (F13) y, en su golpe, el poder. */
  function cast(id, delay, fire) {
    const start = coins.chest(new THREE.Vector3());
    player.skill?.(id, start.clone().addScaledVector(coins.aim(start), 5), delay);
    pending.push({ at: now() + delay, fire: () => { fire(); slots.emit('cast:hit', id); } });
  }
  const hit = (id) => (body, damage) => slots.emit('impact', id, { target: body, damage });
  // --- Metralla ---
  /** Desde dónde y hacia dónde salen (_coin_origin): del punto de la línea de la cámara más cercano al pecho, por esa línea. */
  function shot() {
    const chest = coins.chest(new THREE.Vector3()), look = camera.getWorldDirection(new THREE.Vector3());
    const start = camera.position.clone().addScaledVector(look, Math.max(chest.sub(camera.position).dot(look), 0.5));
    return { start, dir: coins.assist?.(start, S.SHOTGUN.SPEED)?.dir ?? look };   // (F34: hacia el blanco, aim.js)
  }
  function fireShotgun() {
    const n = Math.min(S.SHOTGUN_COINS, coins.held);
    if (n <= 0) return;
    const { start, dir: base } = shot(), G = S.SHOTGUN;
    const right = new THREE.Vector3().crossVectors(base, up);
    if (right.length() > 0.05) right.normalize(); else right.set(Math.cos(player.look.y), 0, -Math.sin(player.look.y));
    const rise = new THREE.Vector3().crossVectors(right, base), turn = Math.random() * Math.PI * 2;
    const lvl = slots.levelOf('steel_shotgun'), sp = G.SPEED + S.COIN_STEEL_SPEED * allomancy.strength('steel');
    const damageMult = skillStat('steel_shotgun', 'damage', lvl), range = G.RANGE * skillStat('steel_shotgun', 'power', lvl);
    const took = new Map(), emit = hit('steel_shotgun');
    const onHit = (body, damage) => {
      emit(body, damage);
      const k = (took.get(body) ?? 0) + 1;
      took.set(body, k);
      if (k === G.BLAST && !body.down && body.position.distanceTo(ctl.position) < G.CLOSE) {   // a quemarropa, lo levanta del piso
        body.applyImpulse?.(base.clone().setY(0).normalize().multiplyScalar(G.THROW).setY(G.THROW * 0.35));
        body.stun?.(G.STUN, ctl.position);
        events.push({ type: 'blast', target: body });
      }
    };
    for (let i = 0; i < n; i++) {   // una al centro del puntero y las demás en ronda: se abren con la distancia, como los perdigones
      const a = turn + (Math.PI * 2 * i) / (n - 1), open = i ? G.SPREAD * (0.75 + 0.35 * Math.random()) : 0;
      const dir = base.clone().addScaledVector(right, Math.cos(a) * open).addScaledVector(rise, Math.sin(a) * open).normalize();
      coins.launch(start.clone().addScaledVector(dir, 0.5), dir.multiplyScalar(sp), { range, damageMult, knock: G.KNOCK, fade: G.FADE, pellet: true, onHit });
    }
    // el retroceso: la empuja hacia atrás (en el aire, más), patea la cámara y la abre de golpe
    ctl.velocity.addScaledVector(base, -(ctl.onFloor ? G.RECOIL[0] : G.RECOIL[1]));
    player.kick?.(...G.KICK, base.clone().negate());
    player.punch?.(...G.PUNCH);
    events.push({ type: 'shotgun', count: n, dir: base.clone() });
  }

  // --- Escudo y su reventón ---
  function dismissShield() { coins.held += shield; shield = 0; }
  function nova(id) {
    const center = coins.chest(new THREE.Vector3()), sp = speed();
    const orbiting = shield;
    dismissShield();
    const count = Math.min(orbiting + S.NOVA_EXTRA_COINS, coins.held);
    for (let i = 0; i < count; i++) {   // espiral de Fibonacci: parejo, casi todo por encima del piso
      const y = 0.75 + (-0.25 - 0.75) * (i + 0.5) / count, around = i * 2.39996, flat = Math.sqrt(1 - y * y);
      const dir = new THREE.Vector3(Math.cos(around) * flat, y, Math.sin(around) * flat);
      coins.launch(center.clone().addScaledVector(dir, 0.5), dir.multiplyScalar(sp), { onHit: hit(id) });
    }
    magneticWave(S.NOVA_RADIUS, S.NOVA_DAMAGE, S.NOVA_FORCE, id);
    events.push({ type: 'nova', count });
  }
  /** Onda de choque magnética (_magnetic_wave): hiere y empuja a todos en `radius`, menos cuanto más lejos. */
  function magneticWave(radius, damage, force, id) {
    for (const npc of targets()) {
      if (npc.down) continue;
      const to = npc.position.clone().sub(ctl.position), d = to.length();
      if (d > radius) continue;
      const k = 1 - 0.6 * d / radius;
      npc.takeHit(to.normalize().addScaledVector(up, 0.35).multiplyScalar(force * k), damage * k, 'player');
      slots.emit('impact', id, { target: npc, damage: damage * k });
    }
  }

  // --- Campo: devuelve las monedas enemigas que se acercan ---
  function updateField() {
    if (now() > fieldUntil) return;
    const center = coins.chest(new THREE.Vector3());
    for (const coin of coins.coins) {
      if (!coin.owner || coin.owner === 'player' || coin.state === 'rest') continue;
      const toMe = center.clone().sub(coin.pos), sp = coin.vel.length();
      if (toMe.length() > S.FIELD_RADIUS || sp < 8 || coin.vel.dot(toMe) <= 0) continue;
      const back = coin.owner.position ? coin.owner.position.clone().setY(coin.owner.position.y + 1.2).sub(coin.pos).normalize() : coin.vel.clone().normalize().negate();
      coin.vel.copy(back).multiplyScalar(sp * 1.1);
      coin.owner = null;   // desde ahora es tuya: hiere a los demás
      coin.straight = true;
      events.push({ type: 'deflect', coin });
    }
  }

  const api = {
    events, STEEL,
    /** F35: everything off at once (a station of a level that starts over). */
    reset() { dismissShield(); shieldUntil = fieldUntil = -1; pending.length = 0; },
   
    get shield() { return shield; },
    get fieldOn() { return now() <= fieldUntil; },
    magneticWave,
    /** El escudo desvía un golpe cuerpo a cuerpo (player.gd take_hit: SkillTree.shield_block_chance). */
    deflect() { return shield > 0 && Math.random() < shieldBlockChance(shield); },
    update(dt) {
      for (let i = pending.length - 1; i >= 0; i--) if (now() >= pending[i].at) { const p = pending.splice(i, 1)[0]; p.fire(); }
      if (shield > 0 && now() > shieldUntil) { dismissShield(); events.push({ type: 'shieldOver' }); }
      updateField();
      spin += dt;
      draw();
    },
  };

  // (el Campo se apunta y sale al soltar la tecla)
  slots.handle('steel_coin_shield', {
    press: () => {
      if (shield > 0) { dismissShield(); events.push({ type: 'shieldDown' }); return true; }
      if (coins.held <= 0) return false;
      cast('steel_coin_shield', S.IMPACT.shield, () => {
        shield = Math.min(shieldCount(level('steel_coin_shield')), coins.held);
        coins.held -= shield;
        shieldUntil = now() + S.SHIELD_DURATION;
        events.push({ type: 'shieldUp', count: shield });
      });
      return true;
    },
  });
  slots.handle('steel_magnetic_field', {
    aimed: true,
    press: () => true,
    release: () => {
      fieldUntil = now() + S.FIELD_DURATION + S.ARMS_OPEN_TIME;
      cast('steel_magnetic_field', S.IMPACT.field, () => { events.push({ type: 'field' }); if (shield > 0) nova('steel_magnetic_field'); });
    },
  });
  slots.handle('steel_shotgun', {
    aimed: true,
    press: () => coins.held >= S.SHOTGUN_COINS,
    release: () => cast('steel_shotgun', S.IMPACT.shotgun, fireShotgun),
  });
  if (melee) melee.deflect = api.deflect;

  // --- las monedas del escudo girando (el campo y las ondas los dibuja vfx.js, G12) ---
  // G12: un 30 % más chicas, con el borde apenas azul y una bruma azul muy tenue alrededor de cada una
  let ring = null, haze = null;
  const hazeTime = { value: 0 };
  if (scene) {
    const metal = new THREE.MeshStandardMaterial({ color: 0xb9bec7, metalness: 0.9, roughness: 0.35, emissive: 0x3a3836, emissiveIntensity: 0.5 });
    metal.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.3, 0.55, 1.0) * 0.45 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);`);
    };
    ring = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.042, 0.042, 0.01, 12), metal, 24);
    ring.count = 0; ring.frustumCulled = false; scene.add(ring);
    // F34: the haze is the trail each coin drags, not a ball around it (it read as a soap bubble)
    const trail = new THREE.SphereGeometry(0.1, 10, 12).scale(0.32, 0.32, 3).translate(0, 0, -0.27); trail.computeVertexNormals();
    haze = new THREE.InstancedMesh(trail, new THREE.ShaderMaterial({
      uniforms: { uTime: hazeTime },
      vertexShader: `varying vec3 vN, vV, vP;
        void main() {
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0), mv = viewMatrix * w;
          vP = position * 10.0; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uTime; varying vec3 vN, vV, vP;
        void main() {
          float face = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
          float n = 0.6 + 0.4 * sin(vP.x * 3.0 + uTime * 2.3) * sin(vP.y * 3.7 - uTime * 1.7) * sin(vP.z * 2.9 + uTime);
          gl_FragColor = vec4(0.5, 0.66, 0.95, 0.5 * face * n * smoothstep(-5.7, 0.3, vP.z));
        }`,
      transparent: true, depthWrite: false,
    }), 24);
    haze.count = 0; haze.frustumCulled = false; scene.add(haze);
  }
  const dummy = new THREE.Object3D(), tilt = new THREE.Euler(), along = new THREE.Vector3();
  function draw() {
    if (!ring) return;
    const c = coins.chest(new THREE.Vector3());
    const n = Math.min(shield, 24);
    for (let i = 0; i < n; i++) {   // tres órbitas inclinadas que se cruzan
      const orbit = i % 3, a = spin * (2.2 + orbit * 0.4) * (orbit === 1 ? -1 : 1) + i * 2 * Math.PI / Math.max(n, 1) * 3;
      tilt.set(orbit === 0 ? 0.5 : orbit === 1 ? -0.5 : 0, orbit * 2.1, orbit === 2 ? 0.6 : 0);
      dummy.position.set(Math.cos(a) * S.SHIELD_RADIUS, 0, Math.sin(a) * S.SHIELD_RADIUS).applyEuler(tilt).add(c);
      dummy.rotation.set(spin * 9, spin * 7, 0);
      dummy.updateMatrix();
      ring.setMatrixAt(i, dummy.matrix);
      along.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(orbit === 1 ? -1 : 1).applyEuler(tilt);
      dummy.lookAt(along.add(dummy.position));
      dummy.updateMatrix();
      haze.setMatrixAt(i, dummy.matrix);
    }
    ring.count = n; ring.instanceMatrix.needsUpdate = true;
    haze.count = n; haze.instanceMatrix.needsUpdate = true;
    hazeTime.value = spin;
  }
  return api;
}
