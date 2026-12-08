// Las habilidades de cinc (L35), migradas de Godot tal como estaban (scripts/allomancy/zinc_powers.gd, metal_powers.gd;
// constantes de skill_tree.gd), sobre los estados de los NPC (L29, npc.js). Todas de un toque, con su recarga
// (slots.js); cada nivel del poder dura un 15 % más:
// - Ira: el NPC de la mira (25 m) enardecido 10 s; si mata a otro, te llevás el 50 % de la experiencia.
// - Pánico: el de la mira huye 8 s; los que están a 8 m y lo ven huir, la mitad.
// - Avaricia: una moneda tuya adonde apuntás; los NPC a 12 m van a buscarla 6 s sin hacerte caso.
// - Domar: el de la mira te sigue y pelea por vos 45 s (los de más de 100 de vida, el 45 %); solo uno a la vez.
// - Contagio emocional (pasiva): la Ira y el Pánico pasan a los que están a 6 m del primero, con la mitad.
// - Tormenta de emociones: a 15 m, si pelean más de uno, el más débil queda domado y el resto enardecido, peleando
//   contra el más cercano (y te llevás el 50 % de lo que maten). No hay ciudadanos en la web: nadie entra en pánico.
// Quien quema cobre lo resiste (npc.feelsEmotions). Sin avisos en pantalla todavía ("Lo resiste", "Apuntá a alguien").
// El gesto lo pone F17 con cast:start (main.js); los efectos, G16.
//   const zincSkills = createZincSkills({ player, camera, coins, slots, progress, targets, now });
import * as THREE from 'three';

export const ZINC = {
  RANGE: 25, PER_LEVEL: 0.15, AIM_CONE: THREE.MathUtils.degToRad(9),
  FURY_TIME: 10, FURY_XP: 0.5, PANIC_TIME: 8, PANIC_SEEN: 8, GREED_TIME: 6, GREED_RADIUS: 12,
  TAME_TIME: 45, TAME_STRONG: 0.45, CONTAGION_RADIUS: 6, STORM_TIME: 20, STORM_RADIUS: 15,
};

export function createZincSkills({ player, camera, coins, slots, progress, targets = () => [], now }) {
  const Z = ZINC, events = [], owner = { position: player.ctl.position };
  let tamed = null;
  /** Duración con el nivel del poder (MetalPowers.scale). */
  const scale = (id) => 1 + Z.PER_LEVEL * Math.max(progress.skillLevel(id) - 1, 0);
  const near = (center, radius) => targets().filter((n) => !n.down && n.position.distanceTo(center) <= radius);

  /** El NPC más cerca de la mira, hasta `range` m (_aim_npc). */
  function aimNpc(range) {
    const dir = camera.getWorldDirection(new THREE.Vector3()), to = new THREE.Vector3();
    let best = null, bestA = Z.AIM_CONE;
    for (const npc of targets()) {
      if (npc.down || npc.position.distanceTo(player.ctl.position) > range) continue;
      const a = dir.angleTo(to.copy(npc.position).setY(npc.position.y + 1).sub(camera.position));
      if (a < bestA) { best = npc; bestA = a; }
    }
    return best;
  }
  /** Contagio emocional (_spread): a los que están cerca del primero. */
  function spread(from, apply) {
    if (progress.skillLevel('zinc_contagion') < 1) return;
    for (const n of near(from.position, Z.CONTAGION_RADIUS * scale('zinc_contagion'))) if (n !== from) apply(n);
  }
  const riot = (n, time) => { if (!n.riot(time)) return false; n.shareXp(owner, Z.FURY_XP, time); return true; };
  function tame(n, time) {
    if (tamed && tamed !== n) tamed.untame();
    if (!n.tame(n.maxHealth > 100 ? time * Z.TAME_STRONG : time, owner)) return false;
    tamed = n;
    return true;
  }
  const done = (id, target = null) => {
    events.push({ type: id, target });
    slots.emit('cast:hit', id);
    if (target) slots.emit('impact', id, { target, damage: 0 });
    return true;
  };

  slots.handle('zinc_fury', { press: () => {
    const npc = aimNpc(Z.RANGE), time = Z.FURY_TIME * scale('zinc_fury');
    if (!npc || !riot(npc, time)) return false;
    spread(npc, (n) => riot(n, time * 0.5));
    return done('zinc_fury', npc);
  } });
  slots.handle('zinc_panic', { press: () => {
    const npc = aimNpc(Z.RANGE), time = Z.PANIC_TIME * scale('zinc_panic'), from = player.ctl.position;
    if (!npc || !npc.panic(time, from)) return false;
    for (const n of near(npc.position, Z.PANIC_SEEN)) if (n !== npc) n.panic(time * 0.5, from);   // los que lo ven huir
    spread(npc, (n) => n.panic(time * 0.5, from));
    return done('zinc_panic', npc);
  } });
  slots.handle('zinc_greed', { press: () => {
    if (coins.held <= 0) return false;
    const start = coins.chest(new THREE.Vector3()), dir = coins.aim(start);
    const hit = coins.castWorld(start, dir, Z.RANGE);
    const point = hit ? hit.point.clone() : start.clone().addScaledVector(dir, Z.RANGE);
    coins.scatter(point.clone().setY(point.y + 0.3), new THREE.Vector3());   // (cae ahí; se recoge como cualquiera)
    coins.held--;
    const time = Z.GREED_TIME * scale('zinc_greed');
    const count = near(point, Z.GREED_RADIUS).filter((n) => n.greed(time, point)).length;
    events.push({ type: 'greedCount', count, point });
    return done('zinc_greed');
  } });
  slots.handle('zinc_tame', { press: () => {
    const npc = aimNpc(Z.RANGE);
    if (!npc || !tame(npc, Z.TAME_TIME * scale('zinc_tame'))) return false;
    return done('zinc_tame', npc);
  } });
  slots.handle('zinc_storm', { press: () => {
    const time = Z.STORM_TIME * scale('zinc_storm');
    const fighters = near(player.ctl.position, Z.STORM_RADIUS).filter((n) => n.feelsEmotions);
    let weakest = null;
    for (const n of fighters) if (!weakest || n.maxHealth < weakest.maxHealth) weakest = n;
    if (fighters.length > 1 && weakest) { tame(weakest, time); fighters.splice(fighters.indexOf(weakest), 1); }
    for (const n of fighters) {
      riot(n, time);
      let foe = null, best = Infinity;
      for (const o of fighters) { const d = o.position.distanceTo(n.position); if (o !== n && d < best) { best = d; foe = o; } }
      if (foe) n.rage(foe, time);
    }
    return done('zinc_storm');
  } });

  return {
    events, ZINC,
    /** El domado (o null), para el HUD (active). */
    get tamed() { return tamed?.tamed ? tamed : null; },
  };
}
