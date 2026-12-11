// El alomántico enemigo (L30), migrado de Godot tal como estaba (scripts/npc/allomancer_npc.gd, rama `godot`), sin el
// atium (pausado), el botín de objetos ni los equipos (todos pelean contra el jugador). Quema sus propios metales (los
// recarga a 2/s: lleva frascos de sobra), así que el bronce lo siente y el cobre lo tapa (senses.js lee `burning`).
// Nueve tipos:
// - Violento (peltre): 140 de vida, 95 kg; aviva el peltre a menos de 6 m, corre más y pega 14.
// - Lanzamonedas (acero): tirador móvil (L51): a ~12 m se mueve de costado, tira ráfagas de tres monedas, esquiva las tuyas
//   saltando con acero, a menos de 6 m se aleja saltando, a más de 18 sube de un salto alto y amortigua las caídas con una moneda.
// - Atraedor (hierro): desvía las monedas que le tirás, se lanza hacia vos entre 6 y 16 m y te pega de cerca (L51).
// - Ojo de estaño, Humeador (cobre) y Buscador (bronce): vigilan a 12-20 m; el Ojo y el Buscador dan la alarma a 45 m (evento
//   `alarm`) y el Humeador cubre a un aliado con humo.
// - Nacido de la bruma: estaño y bronce (y cobre la mitad), peltre en pelea; lejos te tira o salta, a media distancia
//   dispara monedas, te tira o esquiva saltando, y de cerca pega con las dagas (o la espada).
// - Aplacador (latón) y Encendedor (cinc): vigilan como los de apoyo y te aplacan o enardecen (20 m, a la vista;
//   avivando a menos de 8): el cobre o la Mente despejada te protegen.
// Te ve a sightRange × (1 + 1,4 × estaño) si no hay paredes en medio; con bronce te siente a 60 m por cada nivel si
// quemás algo que no sea cobre (y no cobre). Te olvida 4 s después de perderte de vista; al verte avisa a los suyos a
// 35 m; pelea si le pegás o lo empujás. El peltre lo hace pegar más (×(1 + 0,4 p), L54), más seguido y recibir menos.
// Empuja y tira con el pushPull de siempre (agarres de `until` s). Sus monedas salen de su bolsa, no de la tuya.
//   const a = createAllomancer({ kind: 'lanzamonedas', scene, heightAt, cast, at, registry, coins, weather, foe, onDefeat })
//   foe: { position(), velocity, chest(out), down(), hit(impulso, daño, atacante), burning(), carriesMetal(),
//          push(aceleración), emotion(metal) }
import * as THREE from 'three';
import { createNpc, PLAYER_AURA, NPC_EVENTS, NPCS, announceIncoming } from './npc.js';
import { createAllomancy } from '../allomancy/allomancy.js';
import { METAL_IDS, BURN, FLARE, OFF, pushPull } from '../allomancy/metals.js';
import { sightRange } from '../world/weather.js';

export const ALLOMANCER = {
  REACH: 40, ALERT: 35, SHOUT: 45, FORGET: 4, EMOTION_RANGE: 20, REFILL: 2, BRONZE: 60, STEER_EVERY: 0.3, COMBAT_NEAR: 30,
  COIN_SPEED: 45, JUMP_COOLDOWN: 2.5, ATTACK_LEN: 0.55, IMPACT_AT: 0.4, XP: 120, LOOT: [3, 6],
};
/** Los tipos: nombre (NAMES), color del monigote, vida, masa y carrera (_setup). */
export const KINDS = {
  violento: { name: 'Violento', color: 0x8a4a2a, health: 140, mass: 95, run: 5 },
  lanzamonedas: { name: 'Lanzamonedas', color: 0x3a5a8a, health: 70, mass: 75, run: 4.6 },
  atraedor: { name: 'Atraedor', color: 0x5a6070, health: 70, mass: 75, run: 4.6 },
  ojo: { name: 'Ojo de estaño', color: 0x9aa080, health: 70, mass: 75, run: 4.6 },
  humeador: { name: 'Humeador', color: 0x7a5038, health: 70, mass: 75, run: 4.6 },
  buscador: { name: 'Buscador', color: 0x8a7040, health: 70, mass: 75, run: 4.6 },
  nacido: { name: 'Nacido de la bruma', color: 0x2a2a34, health: 120, mass: 75, run: 5.5 },
  aplacador: { name: 'Aplacador', color: 0x4a7a5a, health: 70, mass: 75, run: 4.6 },
  encendedor: { name: 'Encendedor', color: 0x9a3a30, health: 70, mass: 75, run: 4.6 },
};
/** Todos los alománticos vivos (para avisar a los suyos y para que el Humeador busque a quién cubrir). */
export const ALLOMANCERS = new Set();

export function createAllomancer({ kind = 'violento', scene, heightAt, cast, at, registry, coins, weather, foe, onDefeat = null,
  sword = Math.random() < 0.5, usesCopper = Math.random() < 0.5 }) {
  const A = ALLOMANCER, K = KINDS[kind];
  const metals = createAllomancy();
  metals.refillAll();
  const set = (m, to) => metals.setState(m, to);
  const home = new THREE.Vector3(at[0], 0, at[1]);
  let target = false, seenAt = -Infinity, cooldown = 0, meleeCd = 0, jumpCd = 0, replanAt = 0, wanderAt = 0, inCombat = false;
  let attack = null, shoutAt = -Infinity, strafe = 1, strafeAt = 0, dashCd = 0, deflectCd = 0, landAt = 0, volley = 0;
  const grips = [];   // { target: { center, mass, velocity, impulse? } | 'foe', sign, metal, until }
  const to = new THREE.Vector3(), dd = new THREE.Vector3(), v = new THREE.Vector3(), from = new THREE.Vector3(), dir = new THREE.Vector3(), chest = new THREE.Vector3();

  const npc = createNpc({ scene, heightAt, cast, at, height: 1.8, color: K.color, registry, metal: 'steel', mass: K.mass, kind: 'alomantico',
    maxHealth: K.health, walkSpeed: 1.5, runSpeed: K.run, decisionLead: 0.2, xpReward: A.XP, lootCoins: A.LOOT, onDefeat,
    think: (n, dt) => think(dt) });
  npc.kind = kind;
  npc.allomancy = metals;
  if (npc.item) npc.item.label = K.name.toLowerCase();

  // --- percepción (_can_perceive, _line_of_sight, _update_target, _engage) ---
  function lineOfSight() {
    from.copy(npc.position).setY(npc.position.y + 1.6);
    dir.copy(foe.position()).setY(foe.position().y + 1.2).sub(from);
    const d = dir.length();
    return !cast || !cast(from, dir.normalize(), d);
  }
  function perceives() {
    const d = npc.position.distanceTo(foe.position());
    const sight = sightRange(weather.state) * (1 + 1.4 * metals.strength('tin')) * PLAYER_AURA.concealment() * npc.sight;   // (L36: el Sosiego)
    if (d <= sight && lineOfSight()) return true;
    const bronze = metals.strength('bronze'), burning = foe.burning();
    return bronze > 0 && d <= A.BRONZE * bronze && !burning.includes('copper') && burning.some((m) => m !== 'copper');
  }
  function engage() {
    if (npc.surrendered) return;
    target = true; seenAt = npc.time;
    for (const ally of ALLOMANCERS) {   // avisa a los suyos cerca (el Ojo y el Buscador sirven de vigías)
      if (ally !== api && !ally.hasTarget && !ally.npc.down && ally.npc.position.distanceTo(npc.position) < A.ALERT) ally.alert();
    }
  }
  function updateTarget() {
    if (npc.surrendered || npc.soothed || foe.down()) { target = false; return; }   // aplacado: se olvida de pelear
    if (target) {
      if (perceives()) {
        seenAt = npc.time;
        if (npc.position.distanceTo(foe.position()) < A.COMBAT_NEAR) npc.markCombat();
      } else if (npc.time - seenAt > A.FORGET) target = false;   // te perdió de vista
      return;
    }
    if (perceives()) engage();
  }
  npc.onHit = (attacker) => { if (attacker === 'player' && !target) engage(); };

  // --- metales ---
  function setCombat(on) {
    if (on === inCombat) return;
    inCombat = on;
    if (!on) { for (const m of ['steel', 'iron', 'pewter']) set(m, OFF); npc.facePoint = null; }
  }
  function passiveMetals() {
    const f = inCombat ? FLARE : BURN;
    if (kind === 'ojo') set('tin', f);
    else if (kind === 'humeador') set('copper', f);
    else if (kind === 'buscador') set('bronze', f);
    else if (kind === 'aplacador' || kind === 'encendedor') set(kind === 'aplacador' ? 'brass' : 'zinc', inCombat ? BURN : OFF);
    else if (kind === 'nacido') {
      set('tin', BURN); set('bronze', BURN); set('copper', usesCopper ? BURN : OFF); set('pewter', inCombat ? BURN : OFF);
    }
  }

  // --- moverse ---
  function wander() {
    if (npc.time < wanderAt) return;
    npc.pursue = null;
    wanderAt = npc.time + 4 + Math.random() * 4;
    const a = Math.random() * Math.PI * 2, r = Math.random() * 8;
    v.set(home.x + Math.cos(a) * r - npc.position.x, 0, home.z + Math.sin(a) * r - npc.position.z);
    npc.planVelocity(v.length() > 1 ? v.normalize().multiplyScalar(npc.walkSpeed) : v.set(0, 0, 0));
  }
  /** Cambia de rumbo como mucho cada 0,3 s (_steer). */
  function steer(vel) {
    if (npc.time < replanAt) return;
    replanAt = npc.time + A.STEER_EVERY;
    npc.planVelocity(vel);
  }
  const toFoe = () => { npc.pursue = foe.position(); return to.subVectors(npc.pursue, npc.position).setY(0); };   // (FL2: rodea las paredes)

  // --- acciones ---
  /** Golpe con arma o puños; el peltre lo hace más rápido, fuerte y potente (_melee). */
  function melee(damage, knockback, reach, every) {
    if (npc.disarmed) damage *= 0.3;   // sin su arma pega poco
    const p = metals.strength('pewter');
    meleeCd = every / (1 + 0.5 * p) / npc.tempo * PLAYER_AURA.attackDelay(npc.position);
    announceIncoming(npc, foe.position(), { tipo: 'cuerpo' });   // L75
    attack = { t: 0, len: A.ATTACK_LEN * npc.windupScale / (1 + 0.4 * p), hit: false, damage: damage * npc.power * (1 + 0.4 * p), knock: knockback * (1 + p), reach };
  }
  function updateAttack(dt) {
    if (!attack) return;
    attack.t += dt;
    if (npc.down || npc.stunned) { attack = null; return; }   // parado antes de llegar: el golpe no sale
    if (!attack.hit && attack.t >= attack.len * A.IMPACT_AT) {
      attack.hit = true;
      toFoe();
      if (!foe.down() && to.length() <= attack.reach) foe.hit(to.normalize().multiplyScalar(attack.knock), attack.damage, npc);
    }
    if (attack.t >= attack.len) attack = null;
  }
  function grip(t, sign, metal, time) {
    if (!metals.isBurning(metal)) set(metal, BURN);
    grips.push({ target: t, sign, metal, until: npc.time + time });
  }
  /** Le dispara una moneda (_shoot_coin): sale a 14 m/s y el acero la lleva a ~45; acá sale ya a 45. */
  function shootCoin() {
    const fp = foe.position();
    from.copy(npc.position).setY(npc.position.y + 1.25);
    dir.copy(fp).setY(fp.y + 1.1).addScaledVector(foe.velocity, 0.15).sub(from).normalize();
    // shortcut: sin el agarre de 0,45 s sobre la moneda (Godot la aceleraba de 14 a ~45 m/s); si hace falta esquivarla al salir, portarlo
    coins.launch(from.addScaledVector(dir, 0.6), dir.clone().multiplyScalar(A.COIN_SPEED), { owner: npc });
    announceIncoming(npc, fp, { metal: 'steel', tipo: 'moneda' });   // L75
    npc.facePoint = fp;
  }
  /** Salto con acero (_steel_jump): una moneda a los pies, empujada contra el piso, y un envión hacia `d`. */
  function steelJump(d) {
    jumpCd = A.JUMP_COOLDOWN * (kind === 'lanzamonedas' ? 1.6 : 1);
    const coin = coins.scatter(npc.position.clone().setY(npc.position.y + 0.05), new THREE.Vector3());
    npc.applyImpulse(v.copy(d).multiplyScalar(kind === 'lanzamonedas' ? 3.2 : 5));   // FL8: el lanzamonedas salta menos
    grip({ center: coin.pos, mass: 0 }, 1, 'steel', 0.45);   // (apoyada en el piso: no se mueve, lo mueve a él)
  }
  const foeTarget = { center: new THREE.Vector3(), mass: 70, velocity: null, impulse: (dv) => foeDv.add(dv) };
  const foeDv = new THREE.Vector3();
  function applyGrips(dt) {
    let push = null, pull = null;
    for (let i = grips.length - 1; i >= 0; i--) {
      const g = grips[i];
      // se suelta al terminar o si dejás de llevar metal (sin monedas)
      if (npc.down || npc.time > g.until || (g.target === 'foe' && (!foe.carriesMetal() || foe.down()))) { grips.splice(i, 1); continue; }
      const s = Math.max(metals.strength(g.metal), 1);
      let t = g.target;
      if (t === 'foe') { foe.chest(foeTarget.center); foeTarget.velocity = foe.velocity; foeDv.set(0, 0, 0); t = foeTarget; }
      chest.copy(npc.position).setY(npc.position.y + npc.height * 0.6);
      const a = pushPull(chest, npc.mass, t, s, g.sign, dt, A.REACH * (1 + 0.5 * (s - 1)));
      npc.applyImpulse(v.set(a.x * dt, a.y * dt, a.z * dt));
      if (t === foeTarget && foeDv.lengthSq() > 0) foe.push(foeDv.divideScalar(dt));
      if (g.sign > 0) push = t.center; else pull = t.center;
    }
    return push ?? pull;
  }

  // --- decisiones (_think) ---
  function think(dt) {
    const haste = npc.rioted ? 1.5 : 1;   // enardecido ataca más seguido
    cooldown -= dt * haste; meleeCd -= dt * haste; jumpCd -= dt; dashCd -= dt; deflectCd -= dt;
    for (const m of METAL_IDS) metals.refill(m, A.REFILL * dt);
    updateTarget();
    setCombat(target);
    passiveMetals();
    if (!target) { wander(); return; }
    npc.facePoint = foe.position();
    ({ violento: thug, lanzamonedas: coinshot, atraedor: lurcher, nacido: mistborn, aplacador: emotions, encendedor: emotions }[kind] ?? support)();
  }
  /** Violento: una bestia de peltre, va derecho a pegarte (no rodea). */
  function thug() {
    const d = toFoe().length();
    set('pewter', d < 6 ? FLARE : BURN);
    steer(d > 1.8 ? to.normalize().multiplyScalar(npc.runSpeed * (1 + 0.4 * metals.strength('pewter'))) : v.set(0, 0, 0));
    if (d < 2.5 && meleeCd <= 0 && !attack) melee(9, 5, 2.7, 1.3);   // FL8: con peltre avivado eran 20 cada 0,5 s
  }
  /** Una moneda tuya que va hacia él (rápida, a menos de 14 m, casi de frente), o null. */
  function incomingCoin() {
    for (const c of coins.coins) {
      if (c.owner || c.state !== 'flying') continue;
      const sp = c.vel.length();
      if (sp < 18) continue;
      v.subVectors(npc.position, c.pos); v.y += 1;
      const dist = v.length();
      if (dist < 14 && c.vel.dot(v) / (sp * dist) > 0.93) return c;
    }
    return null;
  }
  /** Esquiva de costado saltando con acero si viene una moneda tuya. */
  function dodgeCoin() {
    if (jumpCd > 0 || !incomingCoin()) return false;
    to.normalize(); dd.set(-to.z, 0, to.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1);
    steelJump(dd);
    return true;
  }
  /** Caída controlada: cayendo rápido y cerca del piso, suelta una moneda debajo y se empuja contra ella para frenar. */
  function softLand() {
    const h = npc.position.y - heightAt(npc.position.x, npc.position.z);
    if (npc.velocity.y < -7 && h > 0.6 && h < 4 && npc.time >= landAt) {
      landAt = npc.time + 0.8;
      coins.scatter(npc.position.clone().setY(npc.position.y - h + 0.05), new THREE.Vector3());
      npc.applyImpulse(v.set(0, -npc.velocity.y * 0.75, 0));
    }
  }
  /** Lanzamonedas: tirador móvil. Se mueve de costado a unos 12 m (cambia de lado cada tanto), tira ráfagas de tres monedas, esquiva
   *  las tuyas saltando con acero, se aleja saltando si lo alcanzás, sube de un salto alto para tirar desde arriba y amortigua las caídas. */
  function coinshot() {
    const d = toFoe().length();
    set('steel', d < 7 || npc.health < npc.maxHealth * 0.4 ? FLARE : BURN);
    to.normalize();
    softLand();
    if (npc.time >= strafeAt) { strafe = -strafe; strafeAt = npc.time + 1.5 + Math.random() * 2; }
    if (dodgeCoin()) return;
    const side = dd.set(-to.z, 0, to.x).multiplyScalar(strafe);
    const homeD = Math.hypot(npc.position.x - home.x, npc.position.z - home.z);
    if (homeD > 50) {   // FL8: no se aleja más de ~50 m de su puesto: si pasa, vuelve a pie y sin saltar
      steer(v.set(home.x - npc.position.x, 0, home.z - npc.position.z).normalize().multiplyScalar(npc.runSpeed));
    } else if (d < 6 && !npc.rioted) {   // enardecido no retrocede
      steer(v.copy(to).multiplyScalar(-npc.runSpeed));
      if (jumpCd <= 0) steelJump(v.copy(to).negate());
    } else if (d > 18) {
      steer(v.copy(to).multiplyScalar(npc.runSpeed * 0.9));
      if (jumpCd <= 0 && Math.random() < 0.01) steelJump(v.set(to.x * 0.6, 1.0, to.z * 0.6));   // salto alto: se acerca y gana altura
    } else steer(v.copy(side).multiplyScalar(npc.runSpeed * 0.75).addScaledVector(to, (d - 12) * 0.3));
    if (cooldown <= 0 && d < 24 && lineOfSight()) {
      shootCoin(); volley++;
      cooldown = (volley % 3 === 0 ? (metals.isFlaring('steel') ? 1.1 : 1.7) : 0.22) / npc.tempo;   // ráfagas de tres
    }
    // L53: no te empuja por tus monedas como a un objeto (injugable)
  }
  /** Atraedor (hierro): desvía las monedas que le tirás (las frena y las deja caer), se lanza hacia vos como si tirara de un ancla
   *  de hierro y te pega de cerca. L53: ya no te atrae por tus monedas (injugable). */
  function lurcher() {
    const d = toFoe().length();
    to.normalize();
    const coin = incomingCoin();
    set('iron', coin || d > 10 ? FLARE : BURN);
    if (coin && deflectCd <= 0) { deflectCd = 0.4; coin.vel.multiplyScalar(0.12); coin.vel.y = -1; coin.state = 'falling'; }
    if (dashCd <= 0 && d > 6 && d < 16 && !attack) { dashCd = 4.5 / npc.tempo; npc.applyImpulse(v.copy(to).multiplyScalar(9).setY(2)); }
    steer(d > 2.5 ? v.copy(to).multiplyScalar(npc.runSpeed) : v.set(0, 0, 0));
    if (d < 2.3 && meleeCd <= 0 && !attack) melee(10, 4, 2.5, 1);
  }
  /** Da la voz de alarma: avisa a los alománticos y a la gente armada de alrededor (el grito lo pone Fabri, LF3). */
  function shout() {
    shoutAt = npc.time;
    NPC_EVENTS.emit('alarm', { npc, kind, radius: A.SHOUT });
    for (const o of NPCS) if (o !== npc && !o.down && o.kind !== 'koloss' && o.position.distanceTo(npc.position) < A.SHOUT) o.alert?.();
    for (const ally of ALLOMANCERS) if (ally !== api && !ally.npc.down && ally.npc.position.distanceTo(npc.position) < A.SHOUT) ally.alert();
  }
  /** Ojo, Humeador y Buscador: se mantienen a distancia (el Humeador, cerca de un aliado que pelea). */
  function support() {
    const d = toFoe().length();
    // el Ojo (te ve) y el Buscador (te siente con bronce) dan la alarma al detectarte y cada 8 s mientras te siguen
    if ((kind === 'ojo' || kind === 'buscador') && npc.time - shoutAt > 8) shout();
    if (kind === 'humeador') {
      let ally = null, best = Infinity;
      for (const a of ALLOMANCERS) {
        const dd = a.npc.position.distanceTo(npc.position);
        if (a !== api && a.hasTarget && !a.npc.down && dd < best) { best = dd; ally = a.npc; }
      }
      if (ally) {
        ally.cloud(0.4);   // lo cubre con su nube: no lo ve el estaño ni lo siente el bronce
        v.subVectors(ally.position, npc.position).setY(0);
        steer(v.length() > 4 ? v.normalize().multiplyScalar(npc.runSpeed) : v.set(0, 0, 0));
        return;
      }
    }
    to.normalize();
    if (d < 12) steer(v.copy(to).multiplyScalar(-npc.runSpeed));
    else if (d > 20) steer(v.copy(to).multiplyScalar(npc.walkSpeed));
    else steer(v.set(0, 0, 0));
    if (d < 2 && meleeCd <= 0) melee(6, 3, 2.2, 1.2);
  }
  /** Aplacador y Encendedor: latón o cinc sobre vos, cerca y a la vista (_think_emotions). */
  function emotions() {
    support();
    const metal = kind === 'aplacador' ? 'brass' : 'zinc', d = npc.position.distanceTo(foe.position());
    if (d > A.EMOTION_RANGE || !lineOfSight()) return;
    set(metal, d < 8 ? FLARE : BURN);
    announceIncoming(npc, foe.position(), { metal, tipo: 'emocion' });   // L75
    foe.emotion(metal, metals.strength(metal), npc);
  }
  function mistborn() {
    const d = toFoe().length();
    to.normalize();
    softLand();
    if (dodgeCoin()) return;
    set('pewter', d < 4 ? FLARE : BURN);
    if (d > 14) {   // lejos: corre, salta o te tira
      steer(v.copy(to).multiplyScalar(npc.runSpeed * 1.3));
      if (cooldown <= 0) {
        cooldown = 2.2;
        if (jumpCd <= 0) steelJump(to);   // (L53: ya no te tira hacia él)
      }
    } else if (d > 3.2) {
      steer(v.copy(to).multiplyScalar(npc.runSpeed));
      if (cooldown <= 0) {
        cooldown = (0.8 + Math.random() * 0.5) / npc.tempo;
        const r = Math.random();
        if (r < 0.75) shootCoin();   // (L53: ya no te acerca con hierro para rematarte)
        else if (jumpCd <= 0) steelJump(v.set(-to.z, 0, to.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1));   // esquiva de costado
      }
    } else {
      steer(v.set(0, 0, 0));
      if (meleeCd <= 0 && !attack) { if (sword) melee(13, 6, 2.9, 1.2); else melee(8, 4, 2.4, 0.8); }   // FL8: más lento
    }
  }

  // el peltre endurece el cuerpo: menos empujón y daño (take_hit)
  const baseTakeHit = npc.takeHit;
  npc.takeHit = (impulse, damage, attacker, kind = null, point = null) => {
    const p = metals.strength('pewter');
    baseTakeHit(impulse.clone().divideScalar(1 + 0.5 * p), damage / (1 + 0.6 * p), attacker, kind, point);
  };
  npc.isArmed = () => (kind === 'violento' || kind === 'nacido') && !npc.disarmed;
  const baseUpdate = npc.update;
  let gripAt = null;
  npc.update = (dt) => {
    if (dt > 0) {
      // empujado o tirado por el jugador (_on_pushed): si quemás acero o hierro cerca, sos vos
      if (!target && npc.knockedBack && !npc.down && npc.position.distanceTo(foe.position()) < 45 && foe.burning().some((m) => m === 'steel' || m === 'iron')) engage();
      updateAttack(dt);
      gripAt = npc.down ? null : applyGrips(dt);
      metals.update(dt);
      if (npc.down) { metals.stopAll(); grips.length = 0; target = false; }
      npc.burning = metals.burningMetals();
      if (metals.isBurning('copper')) npc.cloud(0.1);   // en su nube: el cinc y el latón no le hacen nada
    }
    const fp = foe.position();
    npc.gesture = attack ? { u: Math.min(attack.t / attack.len, 1), at: fp.clone().setY(fp.y + 1.2) }
      : gripAt ? { u: 0.5, at: gripAt.clone() } : null;
    baseUpdate(dt);
  };
  const baseDispose = npc.dispose;
  npc.dispose = () => { ALLOMANCERS.delete(api); baseDispose(); };

  const api = {
    npc, kind, name: K.name, grips,
    get hasTarget() { return target; },
    alert() { if (!npc.surrendered) { target = true; seenAt = npc.time; } },
  };
  npc.mode = () => (target ? 'fight' : 'wander');
  npc.alert = () => api.alert();   // (L52: el encuentro los llama desde lejos)
  /** Cuánto falta para su próximo poder, si pelea (_cooldown; L38: Anticipar avisa medio segundo antes). */
  npc.powerIn = () => (target ? cooldown : Infinity);
  ALLOMANCERS.add(api);
  return npc;
}

