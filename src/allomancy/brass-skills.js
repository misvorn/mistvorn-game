// Las habilidades de latón (L36, L71), migradas de Godot (scripts/allomancy/brass_powers.gd; constantes de skill_tree.gd),
// sobre los estados de los NPC (L29, npc.js). El espejo frío del cinc: apaga a la gente en vez de moverla. Cada nivel del
// poder dura un 15 % más:
// - Calma: el NPC de la mira (25 m) deja de atacarte 10 s; un golpe tuyo lo despierta.
// - Desaliento: el de la mira 10 s pegando un 40 % menos y más lento.
// - Rendición: el de la mira, con menos del 30 % de vida, se rinde: suelta el arma y su botín y te da la mitad de su
//   experiencia sin caer.
// L71: Sosiego, Sosegar multitud y Paz absoluta se retiraron (plan v2); Aplacar, Zona de sosiego y Alivio llegan con L84.
// Quien quema cobre lo resiste (npc.feelsEmotions). Sin avisos en pantalla todavía ("Lo resiste").
// El gesto lo pone F18 con cast:start (main.js); los efectos, G17.
//   const brassSkills = createBrassSkills({ camera, slots, player, targets });
import * as THREE from 'three';
import { skillStat } from '../progression/skill-stats.js';

export const BRASS = {
  RANGE: 25, AIM_CONE: THREE.MathUtils.degToRad(9),
  CALM_TIME: 10, DISHEARTEN_TIME: 10, YIELD_XP: 0.5,
};

export function createBrassSkills({ player, camera, slots, targets = () => [] }) {
  const B = BRASS, events = [];
  const scale = (id) => skillStat(id, 'power', slots.levelOf(id));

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
  return {
    events, BRASS,
  };
}
