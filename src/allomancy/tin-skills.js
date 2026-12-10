// Las habilidades de estaño (L34, L71), migradas de Godot (scripts/player/player.gd: start_mark, start_extreme, mark_bonus,
// _aim_npc; tin_vision.gd; constantes de skill_tree.gd). De un toque, con el estaño encendido mientras duran:
// - Marca del cazador: el enemigo más cerca de la mira (9°, hasta 80 m) queda marcado 15 s: tus golpes le hacen ×1,25 y
//   el estaño lo muestra (borde fuerte de frente, humo denso con 0,2 s de retraso detrás de una pared).
// - Sentidos extremos: 12 s viendo a todos a 45 m, en tiempo real.
// L71: Foco, Oído agudo y Mente despejada se retiraron (plan v2); Lectura de combate y Rastro llegan con L80. Ver gente
// con el estaño encendido ya no pide una pasiva aparte.
// El gesto lo pone F16 con cast:start (main.js); los efectos, G15.
//   const tinSkills = createTinSkills({ camera, slots, senses, targets, now });
//   cada cuadro: tinSkills.update()
import * as THREE from 'three';
import { skillStat } from '../progression/skill-stats.js';

export const TIN = {
  MARK_TIME: 15, MARK_BONUS: 1.25, MARK_RANGE: 80, MARK_CONE: THREE.MathUtils.degToRad(9),
  EXTREME_TIME: 12,
};

export function createTinSkills({ camera, slots, senses, targets = () => [], now }) {
  const T = TIN, events = [];
  let extremeUntil = -1, marked = null, markUntil = -1;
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

  return {
    events, TIN,
    get extreme() { return extreme(); },
    get marked() { return markedNpc(); },
    update() { if (marked && !markedNpc()) unmark(); },
  };
}
