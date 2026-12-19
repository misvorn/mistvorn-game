// G26 (Gabi): el arma del koloss, en su mano derecha. Las espadas son las del campamento de la rama `godot`
// (assets/koloss/campamento/KolossEspada1-3.glb). La espada rota y el hacha las modela Gabi; cuál lleva cada uno (con probabilidad
// según el tamaño) es de Lucho (GL13): mientras tanto, una de las tres espadas al azar.
//   const weapon = createKolossWeapon({ man, height, byName });   (al ponerse la piel, con los huesos en reposo)
//   cada cuadro, después de posar los huesos: weapon.update()
// Deja `man.weapon = { mesh, tip, hilt, length }` (en el mundo) para la estela y la sangre (vfx.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import sword1 from './koloss-espada1.glb?url';
import sword2 from './koloss-espada2.glb?url';
import sword3 from './koloss-espada3.glb?url';

/** El arma mide LENGTH de la altura del koloss; en el modelo (2,6 m a lo largo de x) la punta está en -x y el mango en +x. */
export const WEAPON = {
  LENGTH: 0.72,
  MODEL: { long: 2.6, grip: [0.72, 0.3, 0], tip: [-1.3, 0.3, 0], hilt: [0.15, 0.3, 0] },
  PALM: 0.35,   // (cuánto se mete el mango hacia la palma, en largos de mano)
  TILT: -0.9,   // (rad, hacia los dedos: la hoja baja hacia adelante, como si la arrastrara)
  ROLL: 0.3,    // (rad, sobre el antebrazo: la hoja derecho hacia adelante y no hacia adentro, cruzando el cuerpo)
};
const SWORDS = [sword1, sword2, sword3];
const loader = new GLTFLoader();
const cache = new Map();
const load = (url) => cache.get(url) ?? cache.set(url, loader.loadAsync(url)).get(url);

export function createKolossWeapon({ man, height, byName, which = Math.floor(Math.random() * SWORDS.length) }) {
  const hand = byName.RightHand, at = (n) => byName[n].getWorldPosition(new THREE.Vector3());
  if (!hand || !byName.RightHandMiddle1 || !byName.RightHandThumb1 || !byName.RightHandPinky1) return null;
  // la empuñadura con los huesos en reposo: el mango cruza la mano de pulgar a meñique, el filo hacia donde apuntan los dedos
  const wrist = at('RightHand'), knuckle = at('RightHandMiddle1');
  const across = at('RightHandPinky1').sub(at('RightHandThumb1')).normalize();
  const fingers = knuckle.clone().sub(wrist), size = fingers.length();
  fingers.addScaledVector(across, -fingers.dot(across)).normalize();
  const palm = new THREE.Vector3().crossVectors(across, fingers).normalize();
  const grip = wrist.clone().lerp(knuckle, 0.55).addScaledVector(palm, WEAPON.PALM * size);
  const M = WEAPON.MODEL, s = WEAPON.LENGTH * height / M.long, handInv = hand.matrixWorld.clone().invert(), offset = new THREE.Matrix4();
  const basis = new THREE.Matrix4().makeBasis(across, fingers, palm), m = new THREE.Matrix4();
  function fit() {   // (la espada, vista desde el hueso de la mano; se rehace si cambian los WEAPON, para afinarlos en vivo)
    offset.copy(handInv).multiply(m.makeTranslation(grip.x, grip.y, grip.z)).multiply(basis).multiply(m.makeRotationY(WEAPON.ROLL)).multiply(m.makeRotationZ(WEAPON.TILT))
      .multiply(m.makeScale(s, s, s)).multiply(m.makeTranslation(-M.grip[0], -M.grip[1], -M.grip[2]));
  }
  fit();

  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  const world = new THREE.Matrix4(), local = new THREE.Matrix4();
  const info = { mesh: group, tip: new THREE.Vector3(), hilt: new THREE.Vector3(), length: WEAPON.LENGTH * height, which, fit, cfg: WEAPON };   // (fit y cfg: para afinar la empuñadura en vivo con ?debug)
  const TIP = new THREE.Vector3(...M.tip), HILT = new THREE.Vector3(...M.hilt);
  let gone = false;
  load(SWORDS[which % SWORDS.length]).then((gltf) => {
    if (gone) return;
    const model = gltf.scene.clone(true);
    model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    group.add(model);
  }).catch((e) => console.error('koloss-espada.glb', e));
  man.object.add(group);
  man.weapon = info;

  return {
    info,
    update() {
      world.multiplyMatrices(hand.matrixWorld, offset);
      man.object.updateWorldMatrix(true, false);
      group.matrix.multiplyMatrices(local.copy(man.object.matrixWorld).invert(), world);
      group.matrixWorldNeedsUpdate = true;
      info.tip.copy(TIP).applyMatrix4(world); info.hilt.copy(HILT).applyMatrix4(world);
    },
    dispose() { gone = true; group.removeFromParent(); if (man.weapon === info) man.weapon = null; },
  };
}
