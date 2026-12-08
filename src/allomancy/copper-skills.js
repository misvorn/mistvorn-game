// Las habilidades de cobre (L37), migradas de Godot tal como estaban (scripts/allomancy/copper_powers.gd; constantes de
// skill_tree.gd): sigilo y defensa contra la alomancia. La nube de siempre viene con quemar cobre (senses.js). Cada
// nivel del poder dura un 15 % más (como el cinc):
// - Desvanecerse: los NPC a 35 m te pierden 4 s y se quedan buscando (npc.loseTrack); tu próximo golpe, hasta 2 s
//   después, es a traición (+50 %).
// - Señuelo: una nube falsa donde estás; 6 s los enemigos a 25 m van hacia ella (npc.lure, aunque quemen cobre) y al
//   que llega (1,8 m) lo encandila 2 s.
// - Golpe a traición (pasiva, con cobre encendido): +50 % al que no está peleando o te perdió de vista.
// - Nube compartida: 15 s tu domado a 8 m queda bajo tu nube (npc.cloud: inmune al cinc y al latón ajenos).
// - Mente cerrada (pasiva, sin quemar cobre): lo que te hacen Aplacadores y Encendedores dura la mitad (main.js).
// - Fantasma: 10 s en que ningún NPC te ve (PLAYER_AURA.concealment 0) y los de 35 m te siguen perdiendo; tu golpe lo
//   termina y es un crítico (×2).
// Los golpes pasan por npc.takeHit (PLAYER_AURA.strikeBonus, antes de marcar el combate), como en Godot.
// El gesto lo pone F19 con cast:start (main.js); los efectos, G18.
//   const copperSkills = createCopperSkills({ player, slots, progress, allomancy, targets, now });
//   cada cuadro: copperSkills.update()
import { PLAYER_AURA } from '../character/npc.js';

export const COPPER = {
  PER_LEVEL: 0.15, VANISH_TIME: 4, VANISH_RADIUS: 35, AMBUSH: 1.5, AMBUSH_GRACE: 2,
  DECOY_TIME: 6, DECOY_RADIUS: 25, DECOY_STUN: 2, DECOY_REACH: 1.8, SHARED_TIME: 15, SHARED_RADIUS: 8,
  CLOSED_MIND: 0.5, GHOST_TIME: 10, GHOST_STRIKE: 2,
};

export function createCopperSkills({ player, slots, progress, allomancy, targets = () => [], now }) {
  const C = COPPER, events = [];
  let ambushUntil = -1, ghostUntil = -1, decoyUntil = -1, decoyHit = new Set();
  const decoyAt = player.ctl.position.clone();
  const scale = (id) => 1 + C.PER_LEVEL * Math.max(progress.skillLevel(id) - 1, 0);
  const near = (center, radius) => targets().filter((n) => !n.down && n.position.distanceTo(center) <= radius);
  const ghosting = () => now() < ghostUntil;
  const passive = (id) => progress.skillLevel(id) >= 1 && allomancy.isBurning('copper');

  const baseConceal = PLAYER_AURA.concealment;   // (el Sosiego de latón)
  PLAYER_AURA.concealment = () => (ghosting() ? 0 : baseConceal());
  /** strike_bonus: desde Fantasma, crítico (y lo termina); después de Desvanecerse, a traición; con la pasiva, al que no te ve. */
  PLAYER_AURA.strikeBonus = (npc) => {
    if (ghosting()) { ghostUntil = -1; events.push({ type: 'ghostStrike', target: npc }); return C.GHOST_STRIKE; }
    if (now() < ambushUntil) { ambushUntil = -1; return C.AMBUSH; }
    if (passive('copper_ambush') && (!npc.inCombat || npc.lost)) return C.AMBUSH;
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
  slots.handle('copper_shared', { press: () => {
    const time = C.SHARED_TIME * scale('copper_shared');
    for (const n of near(player.ctl.position, C.SHARED_RADIUS)) if (n.tamed) n.cloud(time);   // (solo vos domás)
    return done('copper_shared');
  } });
  slots.handle('copper_ghost', { press: () => {
    ghostUntil = now() + C.GHOST_TIME * scale('copper_ghost');
    for (const n of near(player.ctl.position, C.VANISH_RADIUS)) n.loseTrack(0.5);
    return done('copper_ghost');
  } });

  return {
    events, COPPER,
    get ghost() { return ghosting(); },
    get decoy() { return now() < decoyUntil ? decoyAt : null; },
    /** Mente cerrada: cuánto te dura lo emocional ajeno (emotion_resist). */
    emotionResist: () => (progress.skillLevel('copper_closed_mind') >= 1 ? C.CLOSED_MIND : 1),
    update() {
      if (now() < decoyUntil) {   // al que llega a la nube, lo encandila
        for (const n of near(decoyAt, C.DECOY_REACH)) if (!decoyHit.has(n)) { decoyHit.add(n); n.stun(C.DECOY_STUN, decoyAt); }
      }
      if (ghosting()) for (const n of near(player.ctl.position, C.VANISH_RADIUS)) n.loseTrack(0.5);   // te siguen perdiendo
    },
  };
}
