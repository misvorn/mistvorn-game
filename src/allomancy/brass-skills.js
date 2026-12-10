// Las habilidades de latón (L36, L71, L84; plan v2, docs/habilidades/PLAN_V2.md), sobre los estados de los NPC (L29,
// npc.js). El espejo frío del cinc: apaga a la gente en vez de moverla. Cada nivel del poder dura un 15 % más. Con la
// resistencia alomántica del NPC (resistance.js, L70) el casteo se alarga y a veces lo resiste.
// - Aplacar: barra de 3 s sobre el de la mira (25 m); llena, queda dormido 10 s (no te ataca). Un golpe lo despierta y
//   ese primer golpe pega más (crítico). Se corta si lo perdés de vista o te hieren.
// - Zona de sosiego: 8 s, 6 m, 8 m adelante: los enemigos adentro van al 50 % de velocidad.
// - Desaliento: el de la mira 10 s pegando un 40 % menos y más lento.
// - Alivio: te limpia a vos y a tu grupo (party.js, L74) a 15 m de las emociones: enardecido, aplacado, desalentado,
//   huyendo, lento; y te vuelve a dejar avivar.
// - Rendición: el de la mira, con menos del 25 % de vida, se rinde: suelta el arma y su botín y te da la mitad de su
//   experiencia sin caer.
// Quien quema cobre lo resiste (npc.feelsEmotions). Barra y zona provisorias hasta LG7 (efectos); el gesto lo pone F18.
//   const brassSkills = createBrassSkills({ camera, slots, player, scene, vitals, party, allomancy, progress, cleanse, targets });
//   cada cuadro: brassSkills.update(dt)
import * as THREE from 'three';
import { skillStat } from '../progression/skill-stats.js';
import { casteoContra, resiste } from './resistance.js';

export const BRASS = {
  RANGE: 25, AIM_CONE: THREE.MathUtils.degToRad(9),
  CALM_TIME: 10, CALM_CAST: 3, KEEP_CONE: THREE.MathUtils.degToRad(25), DISHEARTEN_TIME: 10, YIELD_XP: 0.5,
  FIELD_TIME: 8, FIELD_RADIUS: 6, FIELD_AHEAD: 8, FIELD_SLOW: 0.5, RELIEF_RADIUS: 15,
};

export function createBrassSkills({ player, camera, slots, vitals = null, party = null, allomancy = null, progress = null, now = () => 0, cleanse = () => [], aim = null, targets = () => [] }) {
  const B = BRASS, events = [], zones = [];
  let cast = null;
  const mine = (n) => !!party?.isMember(n);
  const scale = (id) => skillStat(id, 'power', slots.levelOf(id));

  /** El NPC más cerca de la mira, hasta `range` m (_aim_npc). */
  function aimNpc(range) {
    const taken = aim?.take(range);   // F34: the one marked on screen (aim.js)
    if (taken) return taken;
    const dir = camera.getWorldDirection(new THREE.Vector3()), to = new THREE.Vector3();
    let best = null, bestA = B.AIM_CONE;
    for (const npc of targets()) {
      if (npc.down || npc.position.distanceTo(player.ctl.position) > range) continue;
      const a = dir.angleTo(to.copy(npc.position).setY(npc.position.y + 1).sub(camera.position));
      if (a < bestA) { best = npc; bestA = a; }
    }
    return best;
  }
  const done = (id, target = null) => {
    events.push({ type: id, target });
    slots.emit('cast:hit', id);
    if (target) slots.emit('impact', id, { target, damage: 0 });
    return true;
  };
  /** Al de la mira (_on_target); si lo resiste (cobre), no se usa ni recarga. */
  const onTarget = (id, apply) => ({ press: () => {
    const npc = aimNpc(B.RANGE);
    return !!npc && apply(npc) && done(id, npc);
  } });

  // --- Aplacar: la barra de calma ---
  const stopCast = (why) => { if (!cast) return; events.push({ type: 'calmCancel', why, npc: cast.npc }); cast = null; };
  slots.handle('brass_calm', { press: () => {
    const n = aimNpc(B.RANGE);
    if (!n || cast || mine(n)) return false;
    cast = { npc: n, t: 0, dur: casteoContra(n, B.CALM_CAST) };
    events.push({ type: 'calmStart', npc: n, dur: cast.dur });
    return done('brass_calm');
  } });
  vitals?.on?.((e) => { if (e.type === 'hurt') stopCast('hurt'); });
  function updateCast(dt) {
    if (!cast) return;
    const n = cast.npc, dir = camera.getWorldDirection(new THREE.Vector3());
    const seen = !n.down && n.position.distanceTo(player.ctl.position) <= B.RANGE * 1.3
      && dir.angleTo(new THREE.Vector3().copy(n.position).setY(n.position.y + 1).sub(camera.position)) <= B.KEEP_CONE;
    if (!seen) { stopCast('lost'); return; }
    cast.t += dt;
    if (cast.t < cast.dur) return;
    cast = null;
    if (resiste(n, { level: progress?.level ?? 1 })) { events.push({ type: 'resisted', npc: n }); return; }
    if (n.soothe(B.CALM_TIME * scale('brass_calm'), true)) { events.push({ type: 'calmed', npc: n }); slots.emit('impact', 'brass_calm', { target: n, damage: 0 }); }
  }

  // --- Zona de sosiego ---
  slots.handle('brass_field', { press: () => {
    const at = player.ctl.position.clone().addScaledVector(new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y)), B.FIELD_AHEAD);
    const held = aim?.lockedWithin(B.FIELD_AHEAD * 2);   // F34: on the one you locked
    if (held) at.copy(held.position);
    zones.push({ at, until: now() + B.FIELD_TIME * scale('brass_field') });
    return done('brass_field');
  } });
  function updateZones() {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      if (now() >= z.until) { zones.splice(i, 1); continue; }
      for (const n of targets()) if (!n.down && !mine(n) && n.slow && Math.hypot(n.position.x - z.at.x, n.position.z - z.at.z) <= B.FIELD_RADIUS) n.slow(B.FIELD_SLOW, 0.4);
    }
  }

  // --- Alivio ---
  slots.handle('brass_relief', { press: () => {
    for (const f of cleanse()) f();
    if (allomancy) allomancy.flareBlocked = false;
    const crew = party ? party.near(player.ctl.position, B.RELIEF_RADIUS).filter((m) => m.kind !== 'player') : [];
    for (const m of crew) m.ref?.clearMoods?.();
    events.push({ type: 'relief', count: crew.length + 1, allies: crew.map((m) => m.ref).filter((n) => n?.position) });
    return done('brass_relief');
  } });

  slots.handle('brass_dishearten', onTarget('brass_dishearten', (n) => n.dishearten(B.DISHEARTEN_TIME * scale('brass_dishearten'))));
  slots.handle('brass_yield', onTarget('brass_yield', (n) => n.yieldTo(B.YIELD_XP)));
  return {
    events, BRASS,
    get casting() { return !!cast; },
    get zones() { return zones.length; },
    /** F34, for vfx.js: the bar being filled ({ npc, t, dur }) and the zones ({ at, until }). */
    get cast() { return cast; },
    get zoneList() { return zones; },
    update(dt = 0) { updateCast(dt); updateZones(); },
  };
}
