// Gente de prueba para los sentidos (W20), hasta que haya NPC (W29): monigotes que van y vienen detrás de las paredes del
// patio, cada uno quemando lo suyo.
//   const people = createDummies({ scene, heightAt });   cada cuadro: for (const p of people) p.update(dt)
import * as THREE from 'three';
import { createStickman } from '../character/stickman.js';

// [x, z, medio recorrido en x, m/s, metales que quema]
const PEOPLE = [
  [-5, 31, 2, 0.9, ['pewter']],           // detrás de la primera pared
  [-4, 22, 3, 1.2, ['steel', 'iron']],    // detrás del muro alto
  [12, 24, 2, 0.8, ['copper']],           // un Humeador: el bronce no lo siente
];

export function createDummies({ scene, heightAt, list = PEOPLE }) {
  return list.map(([x, z, half, speed, burning, seeker = false], i) => {
    const man = createStickman({ height: 1.7, color: seeker ? 0x8f4a3a : 0x9a8f80, groundAt: heightAt });
    scene.add(man.object);
    const position = new THREE.Vector3(x, heightAt(x, z), z), velocity = new THREE.Vector3();
    let t = i * 2;
    const person = {
      position, burning, man, seeker,
      update(dt) {
        if (dt <= 0) return;
        t += dt;
        const nx = x + Math.sin(t * speed / half) * half;
        velocity.set((nx - position.x) / dt, 0, 0).clampLength(0, speed);
        position.set(nx, heightAt(nx, z), z);
        man.update(dt, { position, velocity, onFloor: true });
      },
    };
    person.update(1 / 60);
    return person;
  });
}
