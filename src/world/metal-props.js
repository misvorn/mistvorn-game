// Faroles de hierro (W18): anclas fijas del registro de metales para empujar y tirar ("tirón a un farol"). Un poste oscuro
// de FAROL_HEIGHT m con su farol cálido arriba; el poste choca (va con las mallas del controlador) y su punto de metal, a
// FAROL_GRIP m del suelo, entra al registro como ancla fija. Sin azul: el azul queda para la alomancia.
//   const meshes = createMetalProps(scene, heightAt, registry);   (se suman a las mallas del jugador)
import * as THREE from 'three';
import { oneMesh } from './one-mesh.js';

export const FAROL_HEIGHT = 4.5, FAROL_GRIP = 2.6;
/** Dónde van (x, z): a los costados de la pista de prueba al sur del patio, fuera del camino de los chequeos. */
export const FAROLES = [[6, 52], [-6, 60], [6, 72]];
/** L9: los del barrio del recorrido de referencia, en la vereda norte de la calle y detrás de la hilera sur. */
export const BARRIO_FAROLES = [[-21, 32], [-43, 32.2], [-30, 47.5], [-43, 47.5]];

/** La pista de balanceo: pórticos altos con un ancla de hierro colgando en el medio, cada SWING_GAP m hacia el norte. */
export const SWING_HIGH = 14, SWING_ZS = [168, 153, 138, 123, 108];
export function createSwingCourse(scene, heightAt, registry, spots = SWING_ZS.map((z) => [0, z]), high = SWING_HIGH) {
  const meshes = [], drawn = [];
  const iron = new THREE.MeshStandardMaterial({ color: 0x34322f, metalness: 0.7, roughness: 0.5 });
  const poleG = new THREE.CylinderGeometry(0.2, 0.26, high + 1.5, 8);
  const beamG = new THREE.BoxGeometry(14.4, 0.2, 0.2), ringG = new THREE.TorusGeometry(0.28, 0.07, 8, 16);
  const add = (geometry, x, y, z) => { const m = new THREE.Mesh(geometry, iron); m.position.set(x, y, z); m.castShadow = true; scene.add(m); drawn.push(m); return m; };
  for (const [cx, z] of spots) {
    const y = heightAt(cx, z);
    for (const x of [cx - 7, cx + 7]) meshes.push(add(poleG, x, heightAt(x, z) + (high + 1.5) / 2, z));
    add(beamG, cx, y + high + 1.2, z);
    add(ringG, cx, y + high, z);
    registry?.addFixed(new THREE.Vector3(cx, y + high, z), 'viga', 'iron');
  }
  oneMesh(scene, drawn);
  return meshes;
}

export function createMetalProps(scene, heightAt, registry, spots = FAROLES) {
  const meshes = [], drawn = [];
  const iron = new THREE.MeshStandardMaterial({ color: 0x34322f, metalness: 0.7, roughness: 0.5 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb860, emissiveIntensity: 1.2 });
  const poleG = new THREE.CylinderGeometry(0.08, 0.11, FAROL_HEIGHT, 8);
  const armG = new THREE.BoxGeometry(0.6, 0.06, 0.06), lampG = new THREE.BoxGeometry(0.22, 0.3, 0.22);
  for (const [x, z] of spots) {
    const y = heightAt(x, z);
    const pole = new THREE.Mesh(poleG, iron);
    pole.position.set(x, y + FAROL_HEIGHT / 2, z);
    pole.castShadow = true;
    const arm = new THREE.Mesh(armG, iron);
    arm.position.set(x + 0.25, y + FAROL_HEIGHT - 0.1, z);
    const head = new THREE.Mesh(lampG, lamp);
    head.position.set(x + 0.5, y + FAROL_HEIGHT - 0.3, z);
    scene.add(pole, arm, head); drawn.push(pole, arm, head);
    meshes.push(pole);
    registry?.addFixed(new THREE.Vector3(x, y + FAROL_GRIP, z), 'farol', 'iron');
  }
  oneMesh(scene, drawn);
  return meshes;
}
