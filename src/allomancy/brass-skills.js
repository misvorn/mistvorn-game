// Las habilidades de latón (L36), migradas de Godot tal como estaban (scripts/allomancy/brass_powers.gd; constantes de
// skill_tree.gd), sobre los estados de los NPC (L29, npc.js). El espejo frío del cinc: apaga a la gente en vez de
// moverla. Cada nivel del poder dura un 15 % más (como el cinc):
// - Calma: el NPC de la mira (25 m) deja de atacarte 10 s; un golpe tuyo lo despierta.
// - Desaliento: el de la mira 10 s pegando un 40 % menos y más lento.
// - Sosiego (pasiva, con latón encendido): te ven desde la mitad de distancia, a 8 m te pegan un 25 % menos seguido
//   (sus golpes tardan ×1/0,75) y un soldado que provocaste se olvida en la mitad del tiempo (npc.js PLAYER_AURA).
// - Rendición: el de la mira, con menos del 30 % de vida, se rinde: suelta el arma y su botín y te da la mitad de su
//   experiencia sin caer.
// - Sosegar multitud: todos los que tenés delante (40°, 10 m) se calman 6 s.
// - Paz absoluta: a 15 m, 15 s de calma para todos (no hay jefes en la web: nadie queda solo desalentado).
// Quien quema cobre lo resiste (npc.feelsEmotions). Sin avisos en pantalla todavía ("Lo resiste", "Todavía tiene ganas").
// El gesto lo pone F18 con cast:start (main.js); los efectos, G17.
//   const brassSkills = createBrassSkills({ player, camera, slots, progress, allomancy, targets });
import * as THREE from 'three';
import { PLAYER_AURA } from '../character/npc.js';

export const BRASS = {
  RANGE: 25, PER_LEVEL: 0.15, AIM_CONE: THREE.MathUtils.degToRad(9),
  CALM_TIME: 10, DISHEARTEN_TIME: 10, QUIET: 0.5, QUIET_AURA: 8, QUIET_ATTACK: 0.75,
  YIELD_XP: 0.5, CROWD_TIME: 6, CROWD_RANGE: 10, CROWD_ANGLE: THREE.MathUtils.degToRad(40), PEACE_TIME: 15, PEACE_RADIUS: 15,
};

export function createBrassSkills({ player, camera, slots, progress, allomancy, targets = () => [] }) {
  const B = BRASS, events = [];
  const scale = (id) => 1 + B.PER_LEVEL * Math.max(progress.skillLevel(id) - 1, 0);
  const near = (center, radius) => targets().filter((n) => !n.down && n.position.distanceTo(center) <= radius);
  const quiet = () => progress.skillLevel('brass_quiet') >= 1 && allomancy.isBurning('brass');

  PLAYER_AURA.concealment = () => (quiet() ? B.QUIET : 1);
  PLAYER_AURA.attackDelay = (pos) => (quiet() && pos.distanceTo(player.ctl.position) <= B.QUIET_AURA ? 1 / B.QUIET_ATTACK : 1);

  /** El NPC más cerca de la mira, hasta `range` m (_aim_npc). */
  function aimNpc(range) {
    const dir = camera.getWorldDirection(new THREE.Vector3()), to = new THREE.Vector3();
    let best = null, bestA = B.AIM_CONE;
    for (const npc of targets()) {
      if (npc.down || npc.position.distanceTo(player.ctl.position) > range) continue;
      const a = dir.angleTo(to.copy(npc.position).setY(npc.position.y + 1).sub(camera.position));
      if (a < bestA) { best = npc; bestA = a; }
    }
    return best;
  }
  /** Los de delante (_cone): hacia donde mirás, en el plano. */
  function cone(range, angle) {
    const fwd = new THREE.Vector3(-Math.sin(player.look.y), 0, -Math.cos(player.look.y)), to = new THREE.Vector3();
    return near(player.ctl.position, range).filter((n) => fwd.angleTo(to.subVectors(n.position, player.ctl.position).setY(0)) <= angle);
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

  slots.handle('brass_calm', onTarget('brass_calm', (n) => n.soothe(B.CALM_TIME * scale('brass_calm'))));
  slots.handle('brass_dishearten', onTarget('brass_dishearten', (n) => n.dishearten(B.DISHEARTEN_TIME * scale('brass_dishearten'))));
  slots.handle('brass_yield', onTarget('brass_yield', (n) => n.yieldTo(B.YIELD_XP)));
  slots.handle('brass_crowd', { press: () => {
    const time = B.CROWD_TIME * scale('brass_crowd');
    const count = cone(B.CROWD_RANGE * scale('brass_crowd'), B.CROWD_ANGLE).filter((n) => n.soothe(time)).length;
    events.push({ type: 'crowdCount', count });
    return done('brass_crowd');
  } });
  slots.handle('brass_peace', { press: () => {
    const time = B.PEACE_TIME * scale('brass_peace');
    for (const n of near(player.ctl.position, B.PEACE_RADIUS)) n.soothe(time);
    return done('brass_peace');
  } });

  return {
    events, BRASS,
    /** Sosiego activo (para el HUD y los chequeos). */
    get quiet() { return quiet(); },
  };
}
