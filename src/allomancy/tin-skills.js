// Las habilidades de estaño (L34, L71), migradas de Godot (scripts/player/player.gd: start_mark, start_extreme, mark_bonus,
// _aim_npc; tin_vision.gd; constantes de skill_tree.gd). De un toque, con el estaño encendido mientras duran:
// - Marca del cazador: el enemigo más cerca de la mira (9°, hasta 80 m) queda marcado 15 s: tus golpes le hacen ×1,25 y
//   el estaño lo muestra (borde fuerte de frente, humo denso con 0,2 s de retraso detrás de una pared).
// - Sentidos extremos: 12 s viendo a todos a 45 m, en tiempo real.
// L71: Foco, Oído agudo y Mente despejada se retiraron (plan v2). Ver gente con el estaño encendido ya no pide una pasiva aparte.
// L80:
// - Lectura de combate (pasiva, con el estaño encendido): el ataque de un enemigo se marca sobre su cabeza mientras se prepara
//   y pega (`events` 'read'); si esquivás justo (la voltereta en su ventana perfecta) ganás +25 % de velocidad de movimiento 4 s
//   (haste). El tiempo no se frena nunca.
// - Rastro (de un toque, 8 s): de los 3 enemigos más cerca que no te vieron, un halo de bruma muestra 10 s de donde estuvieron
//   (de ahí sale su `trail`) y 10 s de donde van (los puntos de patrulla de guard.js, `futureRoute`), que se difumina del
//   pasado al futuro.
// El gesto lo pone F16 con cast:start (main.js); los efectos, G15.
//   const tinSkills = createTinSkills({ camera, slots, senses, progress, allomancy, player, scene, targets, now });
//   cada cuadro: tinSkills.update()
import * as THREE from 'three';
import { skillStat } from '../progression/skill-stats.js';
import { NPC_EVENTS } from '../character/npc.js';

export const TIN = {
  MARK_TIME: 15, MARK_BONUS: 1.25, MARK_RANGE: 80, MARK_CONE: THREE.MathUtils.degToRad(9),
  EXTREME_TIME: 12,
  READ_RANGE: 40, HASTE: 0.25, HASTE_TIME: 4,
  TRAIL_TIME: 8, TRAIL_NPCS: 3, TRAIL_STEPS: 10, TRAIL_RANGE: 60,
};

export function createTinSkills({ camera, slots, senses, progress = null, allomancy = null, player = null, scene = null, targets = () => [], now }) {
  const T = TIN, events = [];
  let extremeUntil = -1, marked = null, markUntil = -1, hasteUntil = -1, trail = null;
  const extreme = () => now() < extremeUntil;
  const markedNpc = () => (marked && now() < markUntil && !marked.down ? marked : null);

  /** El enemigo más cerca de la mira (_aim_npc). */
  function aimNpc() {
    const dir = camera.getWorldDirection(new THREE.Vector3()), to = new THREE.Vector3();
    let best = null, bestA = T.MARK_CONE;
    for (const npc of targets()) {
      if (npc.down) continue;
      to.copy(npc.position).setY(npc.position.y + 1).sub(camera.position);
      if (to.length() > T.MARK_RANGE) continue;
      const a = dir.angleTo(to);
      if (a < bestA) { best = npc; bestA = a; }
    }
    return best;
  }
  function unmark() { if (marked) marked.playerHurt = 1; marked = null; }

  senses.tin.extreme = extreme;
  senses.tin.marked = markedNpc;

  const power = (id) => skillStat(id, 'power', slots.levelOf(id));   // L73: dura más con el nivel
  const timed = (id, time, start) => ({
    get burn() { return time * power(id); },   // (_timed_skill: el estaño arde mientras dura)
    press: () => {
      if (start() === false) return false;
      events.push({ type: id });
      slots.emit('cast:hit', id);
      return true;
    },
  });
  slots.handle('tin_mark', timed('tin_mark', T.MARK_TIME, () => {
    const npc = aimNpc();
    if (!npc) return false;
    unmark();
    marked = npc; markUntil = now() + T.MARK_TIME * power('tin_mark'); npc.playerHurt = T.MARK_BONUS;
    slots.emit('impact', 'tin_mark', { target: npc, damage: 0 });
  }));
  slots.handle('tin_extreme', timed('tin_extreme', T.EXTREME_TIME, () => { extremeUntil = now() + T.EXTREME_TIME * power('tin_extreme'); }));

  // --- Lectura de combate ---
  const reading = () => !!allomancy && !!progress && progress.skillLevel('tin_read') >= 1 && allomancy.isBurning('tin');
  const warns = [];   // marcas sobre la cabeza del que ataca: { npc, until, mesh }
  const warnGeo = scene ? new THREE.SphereGeometry(0.16, 10, 8) : null;
  NPC_EVENTS.on('attack:start', ({ npc, kind, windup, active }) => {
    if (!reading() || npc.tamed || !player || npc.position.distanceTo(player.position) > T.READ_RANGE) return;
    const mesh = scene ? new THREE.Mesh(warnGeo, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, depthTest: false })) : null;
    if (mesh) { mesh.renderOrder = 10; scene.add(mesh); }
    warns.push({ npc, until: now() + windup + active, mesh, born: now() });
    events.push({ type: 'read', npc, kind, windup });
  });
  NPC_EVENTS.on('attack:dodge', ({ perfect }) => {
    if (!perfect || !reading()) return;
    hasteUntil = now() + T.HASTE_TIME * power('tin_read');
    events.push({ type: 'haste' });
  });
  function updateRead() {
    senses.haste = now() < hasteUntil ? 1 + T.HASTE * power('tin_read') : 1;
    for (let i = warns.length - 1; i >= 0; i--) {
      const w = warns[i];
      if (now() >= w.until || w.npc.down || w.npc.stunned) { if (w.mesh) { scene.remove(w.mesh); w.mesh.material.dispose(); } warns.splice(i, 1); continue; }
      if (w.mesh) { w.mesh.position.copy(w.npc.position).setY(w.npc.position.y + w.npc.height + 0.7); w.mesh.scale.setScalar(1 + 0.3 * Math.sin((now() - w.born) * 22)); }
    }
  }

  // --- Rastro ---
  const trailMat = (a) => new THREE.MeshBasicMaterial({ color: 0xbfd0ff, transparent: true, opacity: a, depthWrite: false });
  const trailGeo = scene ? new THREE.SphereGeometry(0.22, 8, 6) : null;
  function startTrail() {
    if (!player) return false;
    const list = targets().filter((n) => !n.down && !n.tamed && !n.inCombat && n.position.distanceTo(player.position) <= T.TRAIL_RANGE)
      .sort((a, b) => a.position.distanceTo(player.position) - b.position.distanceTo(player.position)).slice(0, T.TRAIL_NPCS);
    if (!list.length) return false;
    if (trail) clearTrail();
    trail = { until: now() + T.TRAIL_TIME * power('tin_trail'), npcs: list, dots: [] };
    events.push({ type: 'trail', npcs: list });
    slots.emit('cast:hit', 'tin_trail');
    for (const npc of list) slots.emit('impact', 'tin_trail', { target: npc, damage: 0 });
    return true;
  }
  function clearTrail() {
    for (const d of trail?.dots ?? []) { scene?.remove(d.mesh); d.mesh.material.dispose(); }
    trail = null;
  }
  /** Los puntos de cada uno: [{ pos, a }] del pasado (a = 0 → 0,5) al futuro (0,5 → 0). */
  function trailPoints(npc) {
    const past = npc.trail.slice(-T.TRAIL_STEPS), future = npc.futureRoute?.(T.TRAIL_STEPS) ?? [];
    return [...past.map((pos, i) => ({ pos, a: 0.5 * (i + 1) / (past.length + 1) })), ...future.map((pos, i) => ({ pos, a: 0.5 * (1 - (i + 1) / (future.length + 1)) }))];
  }
  function updateTrail() {
    if (!trail) return;
    if (now() >= trail.until) { clearTrail(); events.push({ type: 'trailEnd' }); return; }
    const pts = trail.npcs.filter((n) => !n.down && !n.inCombat).flatMap((n) => trailPoints(n)); // (si te ve, deja de ser predecible)
    trail.points = pts;
    if (!scene) return;
    while (trail.dots.length < pts.length) { const mesh = new THREE.Mesh(trailGeo, trailMat(0)); mesh.renderOrder = 9; scene.add(mesh); trail.dots.push({ mesh }); }
    trail.dots.forEach((d, i) => {
      const p = pts[i];
      d.mesh.visible = !!p;
      if (p) { d.mesh.position.copy(p.pos).setY(p.pos.y + 1); d.mesh.material.opacity = p.a; }
    });
  }
  slots.handle('tin_trail', timed('tin_trail', T.TRAIL_TIME, startTrail));

  return {
    events, TIN,
    get tracing() { return !!trail; },
    get trailPoints() { return trail?.points ?? []; },
    get hasteOn() { return now() < hasteUntil; },
    get warnings() { return warns.length; },
    get extreme() { return extreme(); },
    get marked() { return markedNpc(); },
    update() { if (marked && !markedNpc()) unmark(); updateRead(); updateTrail(); },
  };
}
