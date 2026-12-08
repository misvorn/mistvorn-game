// Las habilidades de acero que faltaban (L31), migradas de Godot tal como estaban (scripts/player/player.gd: fire_coin_burst,
// toggle_coin_shield, activate_magnetic_field, fire_steel_spear, _shield_nova, _magnetic_wave; constantes de
// skill_tree.gd), sobre las monedas de coins.js:
// - Ráfaga de monedas (se apunta: mantener y soltar): un abanico impar de monedas hacia la mira que se abre con el nivel
//   hasta el círculo; las que sobran van arriba y abajo. Una moneda cada una.
// - Escudo de monedas (un toque; otro lo guarda): monedas del monedero giran alrededor 5,5 s y desvían golpes cuerpo a
//   cuerpo con una probabilidad (40 % con 8, +3 % por moneda). Vuelven al monedero.
// - Campo magnético (se apunta): 5 s a 3,5 m, las monedas de los enemigos que se acercan vuelven a quien las tiró.
// - Lanza de acero (se apunta): 5 monedas en un proyectil a 60 m/s que atraviesa hasta 4 y pega 45, lejos.
// - Ráfaga o Campo con el Escudo puesto: el escudo revienta (sus monedas y 40 más en todas direcciones) con una onda
//   magnética que hiere y empuja alrededor (8 m).
// El poder sale cuando el gesto llega a su golpe (el cuadro de impacto del clip de Godot, proporcional a su tramo).
// Las ondas y la bruma de cada una las pone G12 (vfx.js, con `events`); acá quedan las monedas del escudo girando.
//   const steelSkills = createSteelSkills({ player, camera, coins, allomancy, progress, slots, melee, targets, scene, now });
//   cada cuadro: steelSkills.update(dt)
import * as THREE from 'three';
import { equivLevel } from '../progression/skill-tree.js';
import { fanCount, fanAngle, shieldCount, shieldBlockChance, BURST_MIN_LEVEL, BURST_CIRCLE } from '../progression/skill-text.js';

export const STEEL = {
  COIN_HAND_SPEED: 13, COIN_STEEL_SPEED: 14, BURST_COOLDOWN: 0.5,
  SHIELD_DURATION: 5.5, SHIELD_RADIUS: 0.95,
  FIELD_RADIUS: 3.5, FIELD_DURATION: 5, ARMS_OPEN_TIME: 0.18,
  SPEAR_COST: 5, SPEAR_SPEED: 60, SPEAR_PIERCE: 4, SPEAR_LIFE: 3,
  NOVA_EXTRA_COINS: 40, NOVA_RADIUS: 8, NOVA_DAMAGE: 25, NOVA_FORCE: 14,
  /** Cuándo sale cada poder (s desde que empieza el gesto): (golpe − desde) / (hasta − desde) × duración del clip. */
  IMPACT: { burst: 0.77, shield: 0.45, field: 0.67, spear: 0.51 },
};

/** Hacia dónde sale cada moneda de la Ráfaga: [giro a la derecha, elevación] respecto a la mira (SkillTree.burst_dirs). */
export function burstDirs(level, count) {
  const flat = Math.min(count, BURST_CIRCLE), angle = fanAngle(level, BURST_MIN_LEVEL), out = [];
  const wrap = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  for (let i = 0; i < flat; i++) {
    if (angle >= 2 * Math.PI) out.push([wrap(2 * Math.PI * i / flat), 0]);
    else out.push([flat === 1 ? 0 : -angle / 2 + angle * i / (flat - 1), 0]);
  }
  const pairs = Math.trunc((count - flat) / 2);
  for (let k = 0; k < pairs; k++) {
    const up = Math.PI / 2 * (k + 1) / pairs;
    out.push([0, up], [0, -up]);
  }
  return out;
}

export function createSteelSkills({ player, camera, coins, allomancy, progress, slots, melee = null, targets = () => [], scene = null, now }) {
  const S = STEEL, ctl = player.ctl, up = new THREE.Vector3(0, 1, 0);
  const level = (id) => equivLevel(id, progress.skillLevel(id));
  const speed = () => S.COIN_HAND_SPEED + S.COIN_STEEL_SPEED * allomancy.strength('steel');
  let burstReady = 0, shield = 0, shieldUntil = -1, fieldUntil = -1, spin = 0;
  const pending = [];   // poderes que salen cuando el gesto llega a su golpe: { at, fire }
  const events = [];

  /** El gesto de la habilidad (F13) y, en su golpe, el poder. */
  function cast(id, delay, fire) {
    const start = coins.chest(new THREE.Vector3());
    player.skill?.(id, start.clone().addScaledVector(coins.aim(start), 5), delay);
    pending.push({ at: now() + delay, fire: () => { fire(); slots.emit('cast:hit', id); } });
  }
  const hit = (id) => (body, damage) => slots.emit('impact', id, { target: body, damage });
  /** Desde dónde y hacia dónde salen las que van a la mira (_coin_origin, _burst_aim): del punto de la línea de la
   *  cámara más cercano al pecho, por esa línea; así la del medio va justo al centro del puntero y no se corre al costado
   *  (desde el pecho, con la cámara al hombro, pasaba de largo de un soldado a 6 m). */
  function shot() {
    const chest = coins.chest(new THREE.Vector3()), look = camera.getWorldDirection(new THREE.Vector3());
    const start = camera.position.clone().addScaledVector(look, Math.max(chest.sub(camera.position).dot(look), 0.5));
    return { start, dir: look };
  }

  // --- Ráfaga ---
  function releaseBurst() {
    if (coins.held <= 0) return;
    const { start, dir: base } = shot();
    const right = new THREE.Vector3().crossVectors(base, up);
    if (right.length() > 0.05) right.normalize(); else right.set(Math.cos(player.look.y), 0, -Math.sin(player.look.y));
    const viewUp = new THREE.Vector3().crossVectors(right, base).normalize();
    const lv = level('steel_coin_burst');
    let count = Math.min(fanCount(lv, BURST_MIN_LEVEL), coins.held);
    if (count % 2 === 0) count--;   // siempre impar: una al centro, donde apuntás
    const sp = speed();
    for (const [yaw, pitch] of burstDirs(lv, count)) {
      const dir = base.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(right, Math.sin(yaw)).multiplyScalar(Math.cos(pitch)).addScaledVector(viewUp, Math.sin(pitch));
      coins.launch(start.clone().addScaledVector(dir, 0.5), dir.multiplyScalar(sp), { onHit: hit('steel_coin_burst') });
    }
    events.push({ type: 'burst', count });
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
    get shield() { return shield; },
    get fieldOn() { return now() <= fieldUntil; },
    /** L32: el campo se rompe (el Imán con el campo puesto). */
    endField() { fieldUntil = -1; },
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

  // (las tres que se apuntan salen al soltar la tecla; al apretarla solo se fija si se puede)
  slots.handle('steel_coin_burst', {
    aimed: true,
    press: () => now() >= burstReady && (shield > 0 || coins.held > 0),
    release: () => {
      burstReady = now() + S.BURST_COOLDOWN;
      if (shield > 0) cast('steel_coin_burst', S.IMPACT.burst, () => nova('steel_coin_burst'));
      else cast('steel_coin_burst', S.IMPACT.burst, releaseBurst);
    },
    cooldown: () => Math.min(Math.max(burstReady - now(), 0) / S.BURST_COOLDOWN, 1),
  });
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
  slots.handle('steel_spear', {
    aimed: true,
    press: () => coins.held >= S.SPEAR_COST,
    release: () => cast('steel_spear', S.IMPACT.spear, () => {
      if (coins.held < S.SPEAR_COST) return;
      coins.held -= S.SPEAR_COST - 1;   // launch descuenta la última
      const { start, dir } = shot();
      coins.launch(start.addScaledVector(dir, 0.6), dir.multiplyScalar(S.SPEAR_SPEED),
        { pierce: S.SPEAR_PIERCE, power: 2, life: S.SPEAR_LIFE, onHit: hit('steel_spear') });
      events.push({ type: 'spear' });
    }),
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
    haze = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.ShaderMaterial({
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
          gl_FragColor = vec4(0.45, 0.65, 1.0, 0.13 * face * n);
        }`,
      transparent: true, depthWrite: false,
    }), 24);
    haze.count = 0; haze.frustumCulled = false; scene.add(haze);
  }
  const dummy = new THREE.Object3D(), tilt = new THREE.Euler();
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
    }
    ring.count = n; ring.instanceMatrix.needsUpdate = true;
    haze.instanceMatrix.copyArray(ring.instanceMatrix.array); haze.count = n; haze.instanceMatrix.needsUpdate = true;
    hazeTime.value = spin;
  }
  return api;
}
