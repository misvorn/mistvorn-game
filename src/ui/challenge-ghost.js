// LG12 (Gabi, 2026-12-18), ticket 3: el fantasma de tu mejor vuelta en un desafío. El modo (L92) ya lo graba y lo da
// (`mode.ghostNow()` → { x, y, z, yaw, pose }); acá se dibuja: un monigote translúcido que brilla un poco, del color del metal que
// estás quemando (blanco si ninguno, respuesta 21 de Gabi), para que no se confunda con un enemigo (rojos, opacos) ni con Vin.
//   const ghost = createChallengeGhost({ scene, mode, metals });   cada cuadro: ghost.update(dt)
import * as THREE from 'three';
import { createStickman } from '../character/stickman.js';
import { METALS, METAL_IDS } from '../allomancy/metals.js';

export const GHOST = {
  OPACITY: 0.28,
  GLOW: 1.0,   // (cuánto brilla su color)
  WHITE: [0.92, 0.94, 1],
  TINT: 4,   // (qué tan rápido cambia de color, por segundo)
  NEAR: 0.9,   // (m: si se te pega, se apaga, que no tape la cámara)
};

export function createChallengeGhost({ scene, mode, metals }) {
  const man = createStickman({ height: 1.7 });
  const want = new THREE.Color();
  const material = new THREE.MeshLambertMaterial({ color: 0x000000, emissive: new THREE.Color(...GHOST.WHITE), emissiveIntensity: GHOST.GLOW,
    transparent: true, opacity: GHOST.OPACITY, depthWrite: false });
  const color = material.emissive;   // (el material copia el color: se cambia el suyo)
  man.object.traverse((o) => { if (o.isMesh) { o.material = material; o.castShadow = false; o.receiveShadow = false; o.userData.noMap = true; } });
  man.object.visible = false;
  scene.add(man.object);
  const at = new THREE.Vector3(), last = new THREE.Vector3(), velocity = new THREE.Vector3(), face = new THREE.Vector3();
  let had = false;

  return {
    man,
    update(dt, player = null) {
      const g = mode.ghostNow?.();
      if (!g || dt <= 0) { man.object.visible = false; had = false; return; }
      at.set(g.x, g.y, g.z);
      velocity.subVectors(at, had ? last : at).divideScalar(dt);
      last.copy(at); had = true;
      face.set(-Math.sin(g.yaw), 0, -Math.cos(g.yaw));
      man.object.visible = true;
      man.update(dt, { position: at, velocity, onFloor: g.pose !== 1, crouch: g.pose === 2, face });
      const m = METAL_IDS.find((id) => metals?.isBurning?.(id));
      want.setRGB(...(m ? METALS[m].color : GHOST.WHITE));
      color.lerp(want, Math.min(GHOST.TINT * dt, 1));
      const near = player ? THREE.MathUtils.smoothstep(at.distanceTo(player), GHOST.NEAR * 0.5, GHOST.NEAR) : 1;
      material.opacity = GHOST.OPACITY * near;
    },
  };
}
