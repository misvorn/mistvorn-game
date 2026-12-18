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
import { METALS } from './metals.js';
import { createMistThread, MIST } from './mist.js';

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
  /** L89: la Lluvia. PER_LEVEL: monedas que tira por nivel (20 en el 1, 100 en el 5); LOST: la parte que se pierde al tocar el piso (el resto queda para juntar); RANGE: m; RADIUS/TIME: la zona; TICK: s entre golpes; DAMAGE: por golpe; SLOW: velocidad de los de adentro;
   *  RISE: s que suben las monedas; EXEC: s hasta que empieza la zona; HEIGHT: m sobre la zona donde se juntan. A ajustar jugando. */
  RAIN: { PER_LEVEL: 20, LOST: 0.5, RANGE: 40, RADIUS: 5, TIME: 4, TICK: 0.5, DAMAGE: 5, SLOW: 0.6, RISE: 1.1, SHOWER: 2.2, EXEC: 2, HEIGHT: 10, UP_SPEED: 45, FALL_SPEED: 45 },
  IMPACT: { shield: 0.45, field: 0.67, shotgun: 0.18, rain: 0.3 },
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

  // --- Lluvia de monedas (L89) ---
  let rain = null, rainAim = null;   // rain: { center, apex, coins, fell, fallAt, start, until, next, lvl }; rainAim: el punto del círculo mientras se apunta
  const rainPoint = (out) => {
    const R = S.RAIN, look = camera.getWorldDirection(new THREE.Vector3()), from = coins.chest(new THREE.Vector3());
    const hit = coins.castWorld(camera.position, look, R.RANGE + 10);
    const p = hit ? hit.point.clone() : camera.position.clone().addScaledVector(look, R.RANGE);
    const flat = p.clone().sub(from).setY(0), d = flat.length();
    if (d > R.RANGE) p.copy(from).addScaledVector(flat.divideScalar(d), R.RANGE).setY(hit ? hit.point.y : from.y - 1.2);
    return out.copy(p);
  };
  function fireRain() {
    const R = S.RAIN, from = coins.chest(new THREE.Vector3()), center = rainPoint(new THREE.Vector3());
    const lvl = slots.levelOf('steel_coin_rain'), n = Math.min(R.PER_LEVEL * lvl, coins.held);
    if (n <= 0) return;
    const apex = center.clone().setY(center.y + R.HEIGHT), toApex = apex.clone().sub(from), dist = toApex.length(), list = [];
    for (let i = 0; i < n; i++) {   // salen de las manos en abanico y suben al punto de reunión
      const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.12);
      const dir = toApex.clone().normalize().add(jitter).normalize();
      const c = coins.launch(from.clone().addScaledVector(dir, 0.5), dir.multiplyScalar(R.UP_SPEED), { range: dist + Math.random() * 1.5 });
      if (c) { c.spot = new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2.4); c.lost = Math.random() < R.LOST; list.push(c); }
    }
    const order = list.map((_, i) => i).sort(() => Math.random() - 0.5), t = now();   // una cada ~SHOWER/n s, en orden al azar y sin grupos
    list.forEach((c, i) => { c.dropAt = t + R.RISE + (order[i] + Math.random() * 0.9) / list.length * R.SHOWER; c.seed = order[(i * 7 + 3) % list.length]; });
    rain = { center, apex, coins: list, start: t + R.RISE + 0.5, until: t + R.RISE + 0.5 + R.TIME * skillStat('steel_coin_rain', 'power', lvl), next: t + R.RISE + 0.5, lvl };
    events.push({ type: 'rain', center: center.clone(), count: list.length });
  }
  function updateRain() {
    if (!rain) return;
    const R = S.RAIN, t = now(), radius = R.RADIUS * skillStat('steel_coin_rain', 'power', rain.lvl);
    for (const c of rain.coins) if (c.lost && c.dropped && c.state === 'rest') coins.discard(c);   // la mitad se pierde al tocar el piso
    // las monedas esperan arriba (quietas junto al punto de reunión) y cada una cae a su hora: llueve, no cae todo junto
    let waiting = 0;
    for (const c of rain.coins) {
      if (!coins.coins.includes(c) || c.dropped) continue;
      if (t < c.dropAt) {
        waiting++;
        if (c.state === 'falling' || c.pos.distanceTo(rain.apex) < 1.6) { c.range = 0; c.pos.copy(rain.apex).add(c.spot); c.pinned = true; c.vel.set(0, 0, 0); c.state = 'flying'; }
        continue;
      }
      const a = c.seed * 2.39996 + Math.random() * 0.5, r = Math.sqrt((c.seed + Math.random()) / rain.coins.length) * radius;   // repartidas parejo por la zona
      const to = rain.center.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      c.pinned = false; c.dropped = true; c.state = 'flying'; c.straight = true; c.boost = false; c.range = 0; c.flown = 0;   // cae como bala
      if (c.pos.distanceTo(rain.apex) > 3) c.pos.copy(rain.apex).add(c.spot);
      c.vel.copy(to.sub(c.pos).setLength(R.FALL_SPEED));
    }
    if (t < rain.start) return;
    if (t >= rain.until) { rain = null; events.push({ type: 'rainEnd' }); return; }
    if (t < rain.next) return;
    rain.next = t + R.TICK;
    const dmg = R.DAMAGE * skillStat('steel_coin_rain', 'damage', rain.lvl), slow = Math.max(R.SLOW - 0.04 * (rain.lvl - 1), 0.3);
    for (const npc of targets()) {
      if (!npc || npc.down || Math.hypot(npc.position.x - rain.center.x, npc.position.z - rain.center.z) > radius || Math.abs(npc.position.y - rain.center.y) > 5) continue;
      npc.takeHit(new THREE.Vector3(), dmg, 'player');
      npc.slow?.(slow, R.TICK + 0.2);
      slots.emit('impact', 'steel_coin_rain', { target: npc, damage: dmg });
    }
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
    reset() { dismissShield(); shieldUntil = fieldUntil = -1; pending.length = 0; rain = rainAim = null; },
    get rain() { return rain; },
    /** LG11: con ownRain, la marca de la Lluvia la dibuja vfx.js (acá no se dibuja nada). */
    ownRain: false,
    /** LG11: dónde marcar la Lluvia: apuntando, el punto de la mira; lloviendo, la zona; si no, null. Solo lee. */
    rainZone() {
      const R = S.RAIN;
      if (rainAim) return { aiming: true, center: rainPoint(rainAim), radius: R.RADIUS * skillStat('steel_coin_rain', 'power', slots.levelOf('steel_coin_rain')), height: R.HEIGHT };
      if (rain) return { aiming: false, center: rain.center, radius: R.RADIUS * skillStat('steel_coin_rain', 'power', rain.lvl), height: R.HEIGHT };
      return null;
    },
   
    get shield() { return shield; },
    get fieldOn() { return now() <= fieldUntil; },
    magneticWave,
    /** El escudo desvía un golpe cuerpo a cuerpo (player.gd take_hit: SkillTree.shield_block_chance). */
    deflect() { return shield > 0 && Math.random() < shieldBlockChance(shield); },
    update(dt) {
      for (let i = pending.length - 1; i >= 0; i--) if (now() >= pending[i].at) { const p = pending.splice(i, 1)[0]; p.fire(); }
      if (shield > 0 && now() > shieldUntil) { dismissShield(); events.push({ type: 'shieldOver' }); }
      updateField();
      updateRain();
      drawRain();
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
  slots.handle('steel_coin_rain', {
    aimed: true,
    press: () => { if (coins.held < S.RAIN.PER_LEVEL * slots.levelOf('steel_coin_rain')) return false; rainAim = new THREE.Vector3(); return true; },
    release: () => { rainAim = null; cast('steel_coin_rain', S.IMPACT.rain, fireRain); },
  });
  slots.on('cast:end', ({ skill_id }) => { if (skill_id === 'steel_coin_rain') rainAim = null; });
  if (melee) melee.deflect = api.deflect;

  // --- las monedas del escudo girando (el campo y las ondas los dibuja vfx.js, G12) ---
  // G12: un 30 % más chicas, con el borde apenas azul y una bruma azul muy tenue alrededor de cada una
  let ring = null, haze = null;
  const hazeTime = { value: 0 };
  if (scene) {
    const metal = new THREE.MeshStandardMaterial({ color: 0xb9bec7, metalness: 0.9, roughness: 0.35, emissive: 0x3a3836, emissiveIntensity: 0.5 });
    metal.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.3, 0.55, 1.0) * 0.45 * pow(max(1.0 - abs(dot(normal, normalize(vViewPosition))), 0.0), 3.0);`);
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
          gl_FragColor = vec4(0.35, 0.6, 1.0, 0.6 * face * n * smoothstep(-5.7, 0.3, vP.z));   // (Gabi, G24: azul acero, no plateado)
        }`,
      transparent: true, depthWrite: false,
    }), 24);
    haze.count = 0; haze.frustumCulled = false; scene.add(haze);
  }
  // el telegraph de la Lluvia (provisorio, LG11): limpio y quieto, con las hebras de bruma de acero del empuje (mist.js): una sola línea
  // suave de la mano al punto de reunión, un aro fino ahí, las generatrices rectas del cono y el borde de la zona con un disco tenue.
  // Una onda de luz sube por la línea y baja por el cono para que se entienda el recorrido.
  const GEN = 12;
  let tele = null;
  const pts = (n) => Array.from({ length: n + 1 }, () => new THREE.Vector3());
  function drawRain() {
    if (!scene || (api.ownRain && !tele)) return;
    if (api.ownRain) { for (const th of [tele.arc, tele.halo, tele.ring, ...tele.gen]) th.hide(); tele.disc.visible = false; return; }   // (LG11: la dibuja vfx.js)
    if (!tele) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color(...MIST.steel) } },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 uColor; varying vec2 vP; void main() { float r = length(vP); gl_FragColor = vec4(uColor, 0.05 + 0.1 * smoothstep(0.55, 1.0, r));\n#include <colorspace_fragment>\n}',
      }));
      disc.renderOrder = 10; disc.visible = false; scene.add(disc);
      tele = {
        disc, arc: createMistThread(scene, 48, 0.22), halo: createMistThread(scene, 40, 0.09), ring: createMistThread(scene, 72, 0.2),
        gen: Array.from({ length: GEN }, () => createMistThread(scene, 12, 0.07)),
        P: { arc: pts(48), halo: pts(40), ring: pts(72), gen: Array.from({ length: GEN }, () => pts(12)) },
      };
    }
    const all = () => [tele.arc, tele.halo, tele.ring, ...tele.gen];
    const R = S.RAIN, center = rainAim ?? (rain && now() < rain.start + R.SHOWER ? rain.center : null);
    if (!center) { for (const th of all()) th.hide(); tele.disc.visible = false; return; }
    const radius = R.RADIUS * skillStat('steel_coin_rain', 'power', rain ? rain.lvl : slots.levelOf('steel_coin_rain'));
    const c = center === rainAim ? rainPoint(rainAim) : center, hand = coins.chest(new THREE.Vector3()), apex = c.clone().setY(c.y + R.HEIGHT), T = now();
    const mid = hand.clone().lerp(apex, 0.5).setY(Math.max(hand.y, apex.y) + 2.5), A = MIST.steel, B = [0.8, 0.9, 1];
    const pulse = (T * 0.8) % 1.4, tilt = new THREE.Vector3();
    tele.P.arc.forEach((p, i, P) => { const u = i / (P.length - 1); p.copy(hand).multiplyScalar((1 - u) ** 2).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(apex, u * u); });
    tele.arc.path(tele.P.arc, A, B, 1, T, camera, pulse);
    tele.P.halo.forEach((p, i, P) => { const a = i / (P.length - 1) * Math.PI * 2; p.set(apex.x + Math.cos(a) * 1.2, apex.y, apex.z + Math.sin(a) * 1.2); });
    tele.halo.path(tele.P.halo, A, B, 0.9, T, camera, -9);
    tele.gen.forEach((th, i) => {
      const a = i / GEN * Math.PI * 2, P = tele.P.gen[i];
      tilt.set(Math.cos(a), 0, Math.sin(a));
      P.forEach((p, j) => { const u = j / (P.length - 1); p.set(apex.x + tilt.x * (1.2 + (radius - 1.2) * u), apex.y + (c.y + 0.08 - apex.y) * u, apex.z + tilt.z * (1.2 + (radius - 1.2) * u)); });
      th.path(P, A, B, 0.55, T, camera, 1.4 - pulse);
    });
    tele.P.ring.forEach((p, i, P) => { const a = i / (P.length - 1) * Math.PI * 2; p.set(c.x + Math.cos(a) * radius, c.y + 0.08, c.z + Math.sin(a) * radius); });
    tele.ring.path(tele.P.ring, A, B, 1, T, camera, -9);
    tele.disc.position.set(c.x, c.y + 0.05, c.z); tele.disc.scale.setScalar(radius); tele.disc.visible = true;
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
