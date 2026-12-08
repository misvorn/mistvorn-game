// Las habilidades de estaño que faltaban (L34), migradas de Godot tal como estaban (scripts/player/player.gd:
// start_focus, start_mark, start_clear_mind, start_extreme, mark_bonus, _aim_npc; tin_vision.gd; constantes de
// skill_tree.gd). Todas de un toque, con el estaño encendido mientras duran:
// - Foco: 5 s con el campo de visión al 60 % y +25 % de probabilidad de crítico.
// - Oído agudo (pasiva): con estaño, ver a la gente cerca (lo dibuja senses.js; sin la pasiva, no).
// - Marca del cazador: el enemigo más cerca de la mira (9°, hasta 80 m) queda marcado 15 s: tus golpes le hacen ×1,25 y
//   el estaño lo muestra (borde fuerte de frente, humo denso con 0,2 s de retraso detrás de una pared).
// - Mente despejada: 12 s en que los golpes te empujan un 30 % y la guardia no se rompe.
// - Sentidos extremos: 12 s viendo a todos a 45 m, en tiempo real.
// El gesto lo pone F16 con cast:start (main.js); los efectos, G15.
//   const tinSkills = createTinSkills({ player, camera, slots, progress, melee, senses, targets, now });
//   cada cuadro: tinSkills.update(dt)
import * as THREE from 'three';

export const TIN = {
  FOCUS_TIME: 5, FOCUS_FOV: 0.6, FOCUS_CRIT: 0.25,
  MARK_TIME: 15, MARK_BONUS: 1.25, MARK_RANGE: 80, MARK_CONE: THREE.MathUtils.degToRad(9),
  CLEAR_TIME: 12, EXTREME_TIME: 12,
};

export function createTinSkills({ player, camera, slots, progress, melee, senses, targets = () => [], now }) {
  const T = TIN, events = [];
  let focusUntil = -1, clearUntil = -1, extremeUntil = -1, marked = null, markUntil = -1;
  const focused = () => now() < focusUntil;
  const clearMinded = () => now() < clearUntil;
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

  melee.critBonus = () => (focused() ? T.FOCUS_CRIT : 0);
  melee.steady = clearMinded;
  senses.tin.ear = () => progress.skillLevel('tin_ear') >= 1;
  senses.tin.extreme = extreme;
  senses.tin.marked = markedNpc;

  const timed = (id, time, start) => ({
    burn: time,   // (_timed_skill: el estaño arde mientras dura)
    press: () => {
      if (start() === false) return false;
      events.push({ type: id });
      slots.emit('cast:hit', id);
      return true;
    },
  });
  slots.handle('tin_focus', timed('tin_focus', T.FOCUS_TIME, () => { focusUntil = now() + T.FOCUS_TIME; }));
  slots.handle('tin_mark', timed('tin_mark', T.MARK_TIME, () => {
    const npc = aimNpc();
    if (!npc) return false;
    unmark();
    marked = npc; markUntil = now() + T.MARK_TIME; npc.playerHurt = T.MARK_BONUS;
    slots.emit('impact', 'tin_mark', { target: npc, damage: 0 });
  }));
  slots.handle('tin_clear_mind', timed('tin_clear_mind', T.CLEAR_TIME, () => {
    clearUntil = now() + T.CLEAR_TIME;
    if (senses.blinded) senses.blinded = 0;
  }));
  slots.handle('tin_extreme', timed('tin_extreme', T.EXTREME_TIME, () => { extremeUntil = now() + T.EXTREME_TIME; }));

  return {
    events, TIN,
    get focused() { return focused(); },
    get clearMinded() { return clearMinded(); },
    get extreme() { return extreme(); },
    get marked() { return markedNpc(); },
    update(dt) {
      if (marked && !markedNpc()) unmark();
      player.fovScale += ((focused() ? T.FOCUS_FOV : 1) - player.fovScale) * Math.min(6 * dt, 1);
    },
  };
}
