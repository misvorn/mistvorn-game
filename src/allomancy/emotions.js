// Cinc (enardecer) y latón (aplacar) del jugador (L29), migrado de Godot tal como estaba (scripts/allomancy/emotions.gd):
// quemando afecta al NPC más cercano a la mira (25 m, a menos del 15 % del alto de la pantalla del centro); avivando, a
// todos los que tengas delante (un cono de 35° y 20 m). Cada cuadro lo renueva 2 s (npc.applyEmotion); quien está en una
// nube de cobre no lo siente.
//   const emotions = createEmotions({ player, camera, allomancy, targets });   cada cuadro: emotions.update()
import * as THREE from 'three';

export const EMOTIONS = { REACH: 25, SELECT: 0.15, CONE_RANGE: 20, CONE_ANGLE: THREE.MathUtils.degToRad(35) };

export function createEmotions({ player, camera, allomancy, aim = null, targets = () => [] }) {
  const E = EMOTIONS, c = new THREE.Vector3(), to = new THREE.Vector3(), fwd = new THREE.Vector3();

  function underAim() {
    const held = aim?.lockedWithin(E.REACH);   // F34: the one you locked
    if (held) return [held];
    let best = null, bestOff = E.SELECT;
    for (const npc of targets()) {
      c.copy(npc.position).setY(npc.position.y + npc.height * 0.55);
      if (npc.down || c.distanceTo(player.ctl.position) > E.REACH) continue;
      c.project(camera);
      if (c.z > 1) continue;   // detrás de la cámara
      const off = Math.hypot(c.x * camera.aspect, c.y) / 2;   // (en altos de pantalla)
      if (off < bestOff) { bestOff = off; best = npc; }
    }
    return best ? [best] : [];
  }
  function cone() {
    fwd.set(-Math.sin(player.look.y), 0, -Math.cos(player.look.y));
    return targets().filter((npc) => {
      to.subVectors(npc.position, player.ctl.position).setY(0);
      return !npc.down && to.length() <= E.CONE_RANGE && fwd.angleTo(to) <= E.CONE_ANGLE;
    });
  }

  const api = {
    /** Los NPC afectados en el último cuadro. */
    affected: [],
    update() {
      api.affected = [];
      for (const metal of ['zinc', 'brass']) {
        const s = allomancy.strength(metal);
        if (s <= 0) continue;
        for (const npc of s > 1 ? cone() : underAim()) if (npc.applyEmotion?.(metal, s) && !api.affected.includes(npc)) api.affected.push(npc);
      }
    },
  };
  return api;
}
