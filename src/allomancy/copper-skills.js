// Las habilidades de cobre (L37, L71, L81; plan v2, docs/habilidades/PLAN_V2.md): sigilo y defensa contra la alomancia.
// La nube de siempre viene con quemar cobre (senses.js). Cada nivel del poder dura un 15 % más:
// - Nube de cobre: humo de 10 s donde apuntás (hasta 12 m; o a tus pies), hasta 3 a la vez; gasta cobre mientras exista y
//   se rompe si no queda. Adentro no te ven y los enemigos que entran te pierden y se desorientan. Placeholder de esferas
//   hasta LG8 (vos la ves como arena en el aire; los aliados, siluetas).
// - Desvanecerse: invisible a los NPC 8 s (los que te tenían te pierden); se rompe al atacar o lanzar otra habilidad, si te
//   golpean o si un enemigo queda a menos de 1,5 m. El golpe que lo rompe es a traición (+50 %). Los aliados no cuentan: los
//   enemigos solo te buscan a vos.
// - Señuelo de pulso: un clon quieto (copper) delante tuyo 10 s; los enemigos a 25 m lo ven como vos (estado "Distraído") y
//   van a pegarle; a los 3 golpes, o al acabarse, explota y los de alrededor (6 m) te pierden 3 s y quedan aturdidos 1,5 s.
// - Espejo mental: 5 s inmune a las emociones (cinc y latón de un enemigo) que además se le devuelven a quien las lanza.
// - Paso de humo: un dash que deja una estela de cobre 5 s; adentro vos y tu grupo (party.js) limpian lo que las emociones
//   os pusieron y recuperan reserva de todos los metales (8/s).
// Los golpes pasan por npc.takeHit (PLAYER_AURA.strikeBonus, antes de marcar el combate), como en Godot.
// El gesto lo pone F19 con cast:start (main.js); los efectos, G18.
//   const copperSkills = createCopperSkills({ player, slots, allomancy, melee, vitals, party, scene, targets, now });
//   cada cuadro: copperSkills.update(dt)
import * as THREE from 'three';
import { PLAYER_AURA } from '../character/npc.js';
import { skillStat } from '../progression/skill-stats.js';

export const COPPER = {
  CLOUD_TIME: 10, CLOUD_RADIUS: 5, CLOUD_MAX: 3, CLOUD_RANGE: 12, CLOUD_DRAIN: 1.5,
  VANISH_TIME: 8, VANISH_RADIUS: 35, VANISH_BUMP: 1.5, AMBUSH: 1.5, AMBUSH_GRACE: 2,
  DECOY_TIME: 10, DECOY_RADIUS: 25, DECOY_HITS: 3, DECOY_REACH: 1.8, DECOY_BLAST: 6, DECOY_LOSE: 3, DECOY_STUN: 1.5,
  MIRROR_TIME: 5,
  STEP_SPEED: 14, STEP_TIME: 0.3, STEP_TRAIL: 5, STEP_RADIUS: 2.5, STEP_REGEN: 8,
};
const COPPER_COLOR = 0xc7794a;

export function createCopperSkills({ player, slots, allomancy = null, melee = null, vitals = null, party = null, scene = null, targets = () => [], now }) {
  const C = COPPER, ctl = player.ctl, events = [];
  let vanishUntil = -1, ambushUntil = -1, mirrorUntil = -1, step = null, decoy = null;
  const clouds = [];
  const scale = (id) => skillStat(id, 'power', slots.levelOf(id));
  const near = (center, radius) => targets().filter((n) => !n.down && n.position.distanceTo(center) <= radius);
  const inCloud = (p) => clouds.some((c) => p.distanceTo(c.pos) <= C.CLOUD_RADIUS);
  const hidden = () => now() < vanishUntil || inCloud(ctl.position);

  PLAYER_AURA.concealment = () => (hidden() ? 0 : 1);
  /** strike_bonus: el golpe que rompe Desvanecerse es a traición (hasta 2 s después). */
  PLAYER_AURA.strikeBonus = () => {
    if (now() < ambushUntil) { ambushUntil = -1; return C.AMBUSH; }
    return 1;
  };

  const done = (id) => { events.push({ type: id }); slots.emit('cast:hit', id); return true; };
  const ball = (r, opacity, color = 0xb08a5a) => scene && new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  const drop = (mesh) => { if (mesh) { scene.remove(mesh); mesh.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); } };

  // --- Nube de cobre ---
  slots.handle('copper_cloud', { press: () => {
    const dir = new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
    const pos = ctl.position.clone().addScaledVector(dir, 6);
    pos.y = ctl.groundAt ? ctl.groundAt(pos.x, pos.z) + 1.5 : ctl.position.y + 1.5;
    if (clouds.length >= C.CLOUD_MAX) { drop(clouds[0].mesh); clouds.shift(); }
    const mesh = ball(C.CLOUD_RADIUS, 0.2);
    if (mesh) { mesh.position.copy(pos); mesh.renderOrder = 8; scene.add(mesh); }
    clouds.push({ pos, until: now() + C.CLOUD_TIME * scale('copper_cloud'), mesh });
    return done('copper_cloud');
  } });
  function updateClouds(dt) {
    for (let i = clouds.length - 1; i >= 0; i--) {
      const c = clouds[i];
      if (now() >= c.until || (allomancy && allomancy.reserve.copper <= 0)) { drop(c.mesh); clouds.splice(i, 1); events.push({ type: 'cloudEnd' }); continue; }
      for (const n of near(c.pos, C.CLOUD_RADIUS)) n.loseTrack(0.6);   // adentro pierden el rastro y se desorientan
    }
    if (clouds.length && allomancy) allomancy.reserve.copper = Math.max(allomancy.reserve.copper - C.CLOUD_DRAIN * clouds.length * dt, 0);
  }

  // --- Desvanecerse ---
  function breakVanish(why) {
    if (now() >= vanishUntil) return;
    vanishUntil = -1; ambushUntil = now() + C.AMBUSH_GRACE;
    events.push({ type: 'vanishBreak', why });
  }
  slots.handle('copper_vanish', { press: () => {
    vanishUntil = now() + C.VANISH_TIME * scale('copper_vanish');
    for (const n of near(ctl.position, C.VANISH_RADIUS)) n.loseTrack(vanishUntil - now());
    return done('copper_vanish');
  } });
  slots.on('cast:start', ({ skill_id }) => { if (skill_id !== 'copper_vanish') breakVanish('cast'); });
  vitals?.on?.((e) => { if (e.type === 'hurt') breakVanish('hurt'); });
  if (melee) {
    const swing = melee.attack;
    melee.attack = (...a) => { const ok = swing.apply(melee, a); if (ok) breakVanish('attack'); return ok; };
  }

  // --- Señuelo de pulso ---
  function explode() {
    const at = decoy.pos.clone();
    for (const n of near(at, C.DECOY_BLAST)) { n.lure(at, 0); n.loseTrack(C.DECOY_LOSE); n.stun(C.DECOY_STUN, at); }
    for (const n of near(at, C.DECOY_RADIUS)) n.lure(at, 0);
    events.push({ type: 'decoyBlast', at });
    drop(decoy.mesh); decoy = null;
  }
  slots.handle('copper_decoy', { press: () => {
    if (decoy) explode();
    const dir = new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
    const pos = ctl.position.clone().addScaledVector(dir, 2);
    const time = C.DECOY_TIME * scale('copper_decoy');
    let mesh = null;
    if (scene) {   // un clon quieto de cobre, hasta LG8
      mesh = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: COPPER_COLOR, transparent: true, opacity: 0.6 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 1.2, 10), mat), head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat);
      body.position.y = 0.8; head.position.y = 1.65; mesh.add(body, head);
      mesh.position.copy(pos); scene.add(mesh);
    }
    decoy = { pos, until: now() + time, hits: 0, hitAt: new Map(), mesh };
    const count = near(pos, C.DECOY_RADIUS).filter((n) => n.lure(pos, time)).length;
    events.push({ type: 'decoyCount', count, at: pos.clone(), time });
    return done('copper_decoy');
  } });
  function updateDecoy() {
    if (!decoy) return;
    if (now() >= decoy.until) { explode(); return; }
    for (const n of near(decoy.pos, C.DECOY_REACH)) {   // los que llegan le pegan, uno por segundo cada uno
      if (now() - (decoy.hitAt.get(n) ?? -9) < 1) continue;
      decoy.hitAt.set(n, now()); decoy.hits++;
      events.push({ type: 'decoyHit', npc: n });
    }
    if (decoy.hits >= C.DECOY_HITS) explode();
  }

  // --- Espejo mental ---
  slots.handle('copper_mirror', { press: () => {
    mirrorUntil = now() + C.MIRROR_TIME * scale('copper_mirror');
    return done('copper_mirror');
  } });

  // --- Paso de humo ---
  const cleanse = [];   // (quién más limpia al jugador: main.js pone el cinc y el latón de los alománticos)
  const stepMesh = scene ? new THREE.Mesh(new THREE.CylinderGeometry(C.STEP_RADIUS, C.STEP_RADIUS, 1, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: COPPER_COLOR, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })) : null;
  if (stepMesh) { stepMesh.visible = false; scene.add(stepMesh); }
  slots.handle('copper_step', { press: () => {
    if (vitals?.dead || ctl.swimming || ctl.hanging) return false;
    const v = ctl.velocity, moving = Math.hypot(v.x, v.z) > 2;
    const dir = moving ? new THREE.Vector3(v.x, 0, v.z).normalize() : new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
    ctl.charge(dir, C.STEP_SPEED, C.STEP_TIME);
    step = { a: ctl.position.clone(), b: ctl.position.clone(), until: now() + C.STEP_TRAIL * scale('copper_step') + C.STEP_TIME, going: true };
    return done('copper_step');
  } });
  const onTrail = (p) => {   // ¿cae en la estela? (el segmento a-b con su radio)
    const ab = step.b.clone().sub(step.a), t = ab.lengthSq() > 1e-6 ? THREE.MathUtils.clamp(p.clone().sub(step.a).dot(ab) / ab.lengthSq(), 0, 1) : 0;
    return step.a.clone().addScaledVector(ab, t).distanceTo(p) <= C.STEP_RADIUS;
  };
  function updateStep(dt) {
    if (!step) { if (stepMesh) stepMesh.visible = false; return; }
    if (step.going) { step.b.copy(ctl.position); if (!ctl.charging) step.going = false; }
    if (now() >= step.until) { step = null; events.push({ type: 'stepEnd' }); return; }
    const members = party ? party.members() : [{ kind: 'player', ref: player, position: ctl.position }];
    for (const m of members) {
      if (!onTrail(m.position)) continue;
      if (m.kind === 'player') {
        for (const f of cleanse) f();
        if (allomancy) for (const k of Object.keys(allomancy.reserve)) allomancy.reserve[k] = Math.min(allomancy.reserve[k] + C.STEP_REGEN * dt, allomancy.maxReserve(k));
      } else m.ref?.clearMoods?.();
    }
    if (stepMesh) {
      const ab = step.b.clone().sub(step.a), len = Math.max(ab.length(), 0.01);
      stepMesh.visible = true; stepMesh.scale.set(1, 1, 1);
      stepMesh.geometry.dispose(); stepMesh.geometry = new THREE.CylinderGeometry(C.STEP_RADIUS, C.STEP_RADIUS, len, 14, 1, true);
      stepMesh.position.copy(step.a).addScaledVector(ab, 0.5).setY(step.a.y + 1);
      stepMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ab.lengthSq() > 1e-6 ? ab.normalize() : new THREE.Vector3(0, 0, 1));
    }
  }

  return {
    events, COPPER, cleanse,
    get decoy() { return decoy ? decoy.pos : null; },
    get clouds() { return clouds.length; },
    get hidden() { return hidden(); },
    get vanished() { return now() < vanishUntil; },
    get mirror() { return now() < mirrorUntil; },
    get stepping() { return !!step; },
    /** El Espejo: una emoción (cinc o latón) de `from` hacia vos se le devuelve. */
    reflect(metal, from) {
      if (!from?.applyEmotion) return;
      from.applyEmotion(metal, 1);
      events.push({ type: 'mirrored', npc: from, metal });
    },
    update(dt = 0) {
      if (vanishUntil > 0 && now() < vanishUntil) for (const n of near(ctl.position, C.VANISH_BUMP)) { breakVanish('bump'); break; }
      updateClouds(dt); updateDecoy(); updateStep(dt);
    },
  };
}
