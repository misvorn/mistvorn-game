// La brecha del barrio (L9), en el recorrido de referencia (docs/RECORRIDO_REFERENCIA.md, tramos 4 a 6): un muro viejo
// de ladrillo cierra el callejón entre dos casas de la hilera sur, con un carro de hierro delante. El acero empuja el
// carro contra el muro, el muro cae y el callejón queda abierto: un atajo de la calle a la parte de atrás de las casas
// (sin el muro hay que subir al techo con acero o rodear la hilera). En la calle, dos cajones con flejes de hierro
// que sirven de cobertura y se empujan o se tiran.
//   const breach = createBreach({ world, scene, heightAt, registry });   await breach.settle();
//   cada cuadro, si nadie más avanza el mundo: world.update(dt); después breach.draw();
// shortcut: sin WebGPU no hay física ni muro (el callejón queda abierto); se resuelve con la decisión WebGPU o fallback.
import * as THREE from 'three';
import { Builder } from '../physics/structure/builder.ts';
import { Structure } from '../physics/structure/structure.ts';
import { createBodyDraw } from '../physics/draw.js';
import { oneMesh } from './one-mesh.js';

export const BREACH = {
  // el callejón entre las casas (−24, 40) y (−36, 40) de test-zones.js: libre de x −31,15 a −27,85 (medido), de la calle
  // (z 35,2) al fondo; el muro, 5 m adentro para que el carro llegue lanzado (con 1 m de carrera no lo rompe)
  at: [-29.5, 41.2],
  MURO: { length: 3.4, courses: 10, course: 0.25, block: 0.5, thick: 0.2, STRENGTH: 0.08 },   // 2,5 m de alto; 0,2 (el de W19) aguanta el carro
  CARRO: { size: [1.3, 0.9, 2], mass: 120, at: [-29.5, 36.3] },   // en la boca del callejón, apuntando al muro
  CAJON: { size: [0.9, 1.1, 0.9], mass: 80 },   // a la altura del pecho agachado: cobertura
  CAJONES: [[-26, 34.6], [-33, 34.7]],
  /** La losa de la física (el terreno no está en ella): calle y callejón, hasta el fondo de las casas. */
  LOSA: { x: [-35, -24], z: [31.6, 47] },
};

const B = (x, y, z) => [x, -z, y];   // de la escena (y arriba) al constructor (z arriba)

export function createBreach({ world, scene, heightAt, registry }) {
  const [cx, cz] = BREACH.at, y0 = heightAt(cx, cz), M = BREACH.MURO, L = BREACH.LOSA;
  const b = new Builder(9);
  b.span('ground', B(L.x[0], y0 - 1, L.z[1]), B(L.x[1], y0, L.z[0]), { fixed: true, role: 'ground' });
  for (let c = 0; c < M.courses; c++) {
    const x0 = cx - M.length / 2, x1 = cx + M.length / 2, y = y0 + c * M.course;
    const marks = [x0];
    for (let x = x0 + (c % 2 ? M.block / 2 : M.block); x < x1 - 0.2; x += M.block) marks.push(x);
    marks.push(x1);
    for (let k = 0; k + 1 < marks.length; k++) {
      b.span('brick', B(marks[k], y, cz + M.thick / 2), B(marks[k + 1], y + M.course, cz - M.thick / 2), { role: 'muro' });
    }
  }
  b.autoWeld();
  const structure = Structure.build(world, b, { strength: M.STRENGTH, density: 1, friction: 1 });
  world.onBreak((j) => structure.markBroken(j));
  const loose = b.pieces.flatMap((p, i) => (p.fixed ? [] : [i]));
  const bricks = loose.map((i) => structure.bodies[i]);
  let start = null;

  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3733, metalness: 0.6, roughness: 0.55 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.85 });
  const items = [];
  function add(label, def, x, z, friction, group) {
    const position = new THREE.Vector3(x, y0 + def.size[1] / 2 + 0.01, z), kg = def.mass;
    const body = world.addBox({ size: def.size, position: position.toArray(), density: kg / 1000 / (def.size[0] * def.size[1] * def.size[2]), friction });
    const item = registry.add({ kind: 'body', metal: 'iron', position: position.clone(), mass: kg, label, ref: { body, mass: kg / 1000, size: def.size } });
    group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    oneMesh(group);
    scene.add(group);
    items.push({ item, group });
    return item;
  }
  // el carro: caja de madera con dos flejes y cuatro ruedas (rueda: casi no roza)
  const C = BREACH.CARRO, carroG = new THREE.Group();
  carroG.add(new THREE.Mesh(new THREE.BoxGeometry(C.size[0], C.size[1] * 0.7, C.size[2]), wood));
  for (const z of [-0.8, 0.8]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(C.size[0] + 0.04, C.size[1] * 0.72, 0.1), iron);
    strap.position.z = z;
    carroG.add(strap);
  }
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12).rotateZ(Math.PI / 2), iron);
    wheel.position.set(x * (C.size[0] / 2 + 0.02), -C.size[1] / 2 + 0.3, z);
    carroG.add(wheel);
  }
  const carro = add('carro', C, ...C.at, 0.05, carroG);
  // los cajones: madera con un fleje arriba y otro abajo (el metal que agarra la alomancia)
  const K = BREACH.CAJON;
  const cajones = BREACH.CAJONES.map(([x, z]) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(...K.size), wood));
    for (const y of [-0.35, 0.35]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(K.size[0] + 0.03, 0.08, K.size[2] + 0.03), iron);
      band.position.y = y;
      g.add(band);
    }
    return add('cajón', K, x, z, 0.5, g);
  });

  const stones = createBodyDraw(scene, new THREE.BoxGeometry(1, 1, 1), bricks.length);
  const color = new THREE.Color();
  b.pieces.forEach((p, i) => { if (!p.fixed) stones.add(structure.bodies[i], p.size, color.setHSL(0.05, 0.25, 0.3 + p.seed * 0.12)); });

  return {
    structure, carro, cajones, bricks, at: [cx, y0, cz],
    /** Lo que el jugador no atraviesa: los ladrillos, el carro y los cajones. */
    solids: [...loose.map((i) => ({ body: structure.bodies[i], size: b.pieces[i].size })),
      ...items.map(({ item }) => ({ body: item.ref.body, size: item.ref.size, nudge: item.mass < 70 ? item.mass : 0 }))],
    /** Asienta el muro al cargar (irrompible mientras tanto) y lo arma. */
    async settle() { while (!structure.settle(6)) await world.read(); start = bricks.map((body) => [...body.position]); },
    /** ¿Cuántos ladrillos siguen en el muro? (a menos de 0,3 m de donde quedaron al asentarse) */
    standing() {
      if (!start) start = bricks.map((body) => [...body.position]);
      return bricks.filter((body, i) => body.alive && Math.hypot(...body.position.map((v, k) => v - start[i][k])) < 0.3).length;
    },
    draw() {
      stones.draw();
      for (const { item, group } of items) {
        const body = item.ref.body;
        if (!body.alive) continue;
        item.position.fromArray(body.position);
        if (item.position.y < y0 - 20) { registry.remove(item); body.remove(); group.visible = false; continue; }
        group.position.copy(item.position);
        group.quaternion.fromArray(body.rotation);
      }
    },
  };
}
