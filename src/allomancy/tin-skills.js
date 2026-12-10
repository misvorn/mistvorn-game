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

export function createTinSkills({ camera, slots, senses, progress = null, allomancy = null, player = null, scene = null, aim = null, targets = () => [], now }) {
  const T = TIN, events = [];
  let extremeUntil = -1, marked = null, markUntil = -1, hasteUntil = -1, trail = null;
  const extreme = () => now() < extremeUntil;
  const markedNpc = () => (marked && now() < markUntil && !marked.down ? marked : null);

  /** El enemigo más cerca de la mira (_aim_npc). */
  function aimNpc() {
    const taken = aim?.take(T.MARK_RANGE);   // F34: the one marked on screen (aim.js)
    if (taken) return taken;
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
  // (F34: a ribbon of mist on the floor with arrows that run the way they go: whole where they were, thinner where they will be)
  const ribbonMat = scene && new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { uTime: { value: 0 } },
    vertexShader: 'attribute vec3 way; varying vec3 vWay; void main() { vWay = way; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec3 vWay;   // way: metres along, side (-1 to 1), strength
      void main() {
        float side = abs(vWay.y), body = smoothstep(1.0, 0.1, side);
        float arrow = fract((vWay.x + side * 0.35) / 1.1 - uTime * 0.9), head = smoothstep(0.0, 0.5, arrow) * smoothstep(1.0, 0.9, arrow);
        gl_FragColor = vec4(mix(vec3(0.45, 0.55, 0.85), vec3(0.95, 0.97, 1.0), head), vWay.z * body * (0.25 + 1.3 * head));
        #include <colorspace_fragment>
      }` });
  const RIBBON = T.TRAIL_STEPS * 2 + 2;
  function ribbon() {
    const g = new THREE.BufferGeometry(), index = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RIBBON * 6), 3));
    g.setAttribute('way', new THREE.BufferAttribute(new Float32Array(RIBBON * 6), 3));
    for (let i = 0; i < RIBBON - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, ribbonMat);
    mesh.frustumCulled = false; mesh.renderOrder = 9; scene.add(mesh);
    return mesh;
  }
  function lay(mesh, pts) {
    const { position, way } = mesh.geometry.attributes, dir = new THREE.Vector3();
    let along = 0;
    pts.forEach(({ pos, a }, i) => {
      if (i) along += pos.distanceTo(pts[i - 1].pos);
      dir.subVectors(pts[Math.min(i + 1, pts.length - 1)].pos, pts[Math.max(i - 1, 0)].pos).setY(0).normalize().multiplyScalar(0.22);
      for (const [k, s] of [[0, -1], [1, 1]]) {
        position.setXYZ(i * 2 + k, pos.x - dir.z * s, pos.y + 0.06, pos.z + dir.x * s);
        way.setXYZ(i * 2 + k, along, s, a);
      }
    });
    position.needsUpdate = way.needsUpdate = true;
    mesh.geometry.setDrawRange(0, Math.max(pts.length - 1, 0) * 6);
  }
  function startTrail() {
    if (!player) return false;
    const list = targets().filter((n) => !n.down && !n.tamed && !n.inCombat && n.position.distanceTo(player.position) <= T.TRAIL_RANGE)
      .sort((a, b) => a.position.distanceTo(player.position) - b.position.distanceTo(player.position)).slice(0, T.TRAIL_NPCS);
    if (!list.length) return false;
    if (trail) clearTrail();
    trail = { until: now() + T.TRAIL_TIME * power('tin_trail'), npcs: list, ribbons: new Map() };
    events.push({ type: 'trail', npcs: list });
    slots.emit('cast:hit', 'tin_trail');
    for (const npc of list) slots.emit('impact', 'tin_trail', { target: npc, damage: 0 });
    return true;
  }
  function clearTrail() {
    for (const mesh of trail?.ribbons.values() ?? []) { scene.remove(mesh); mesh.geometry.dispose(); }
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
    ribbonMat.uniforms.uTime.value = now();
    for (const n of trail.npcs) {
      if (!trail.ribbons.has(n)) trail.ribbons.set(n, ribbon());
      const mesh = trail.ribbons.get(n), past = n.trail.slice(-T.TRAIL_STEPS).length, all = trailPoints(n);
      mesh.visible = !n.down && !n.inCombat && all.length > 0;
      if (mesh.visible) lay(mesh, [...all.slice(0, past), { pos: n.position, a: 0.5 }, ...all.slice(past)]);
    }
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
