// Las habilidades de cobre (L37, L71), migradas de Godot (scripts/allomancy/copper_powers.gd; constantes de skill_tree.gd):
// sigilo y defensa contra la alomancia. La nube de siempre viene con quemar cobre (senses.js). Cada nivel del poder dura
// un 15 % más:
// - Desvanecerse: los NPC a 35 m te pierden 4 s y se quedan buscando (npc.loseTrack); tu próximo golpe, hasta 2 s
//   después, es a traición (+50 %).
// - Señuelo: una nube falsa donde estás; 6 s los enemigos a 25 m van hacia ella (npc.lure, aunque quemen cobre) y al
//   que llega (1,8 m) lo encandila 2 s.
// L71: Golpe a traición, Nube compartida, Mente cerrada y Fantasma se retiraron (plan v2); Nube de cobre, Espejo mental y
// Paso de humo llegan con L81.
// Los golpes pasan por npc.takeHit (PLAYER_AURA.strikeBonus, antes de marcar el combate), como en Godot.
// El gesto lo pone F19 con cast:start (main.js); los efectos, G18.
//   const copperSkills = createCopperSkills({ player, slots, targets, now });
//   cada cuadro: copperSkills.update()
import { PLAYER_AURA } from '../character/npc.js';
import { skillStat } from '../progression/skill-stats.js';

export const COPPER = {
  VANISH_TIME: 4, VANISH_RADIUS: 35, AMBUSH: 1.5, AMBUSH_GRACE: 2,
  DECOY_TIME: 6, DECOY_RADIUS: 25, DECOY_STUN: 2, DECOY_REACH: 1.8,
};

export function createCopperSkills({ player, slots, targets = () => [], now }) {
  const C = COPPER, events = [];
  let ambushUntil = -1, decoyUntil = -1, decoyHit = new Set();
  const decoyAt = player.ctl.position.clone();
  const scale = (id) => skillStat(id, 'power', slots.levelOf(id));
  const near = (center, radius) => targets().filter((n) => !n.down && n.position.distanceTo(center) <= radius);

  /** strike_bonus: después de Desvanecerse, el próximo golpe es a traición. */
  PLAYER_AURA.strikeBonus = () => {
    if (now() < ambushUntil) { ambushUntil = -1; return C.AMBUSH; }
    return 1;
  };

  const done = (id) => { events.push({ type: id }); slots.emit('cast:hit', id); return true; };
  slots.handle('copper_vanish', { press: () => {
    const time = C.VANISH_TIME * scale('copper_vanish');
    for (const n of near(player.ctl.position, C.VANISH_RADIUS)) n.loseTrack(time);
    ambushUntil = now() + time + C.AMBUSH_GRACE;
    return done('copper_vanish');
  } });
  slots.handle('copper_decoy', { press: () => {
    const time = C.DECOY_TIME * scale('copper_decoy');
    decoyAt.copy(player.ctl.position); decoyUntil = now() + time; decoyHit = new Set();
    const count = near(decoyAt, C.DECOY_RADIUS).filter((n) => n.lure(decoyAt, time)).length;
    events.push({ type: 'decoyCount', count, at: decoyAt.clone(), time });
    return done('copper_decoy');
  } });
  return {
    events, COPPER,
    get decoy() { return now() < decoyUntil ? decoyAt : null; },
    update() {
      if (now() < decoyUntil) {   // al que llega a la nube, lo encandila
        for (const n of near(decoyAt, C.DECOY_REACH)) if (!decoyHit.has(n)) { decoyHit.add(n); n.stun(C.DECOY_STUN, decoyAt); }
      }
    },
  };
}
