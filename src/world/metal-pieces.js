// Piezas despiertas de metal (W19): una reja, una puerta de hierro con bisagras y un carro con herrajes, en la física
// (three-avbd), frente a un muro viejo de piedra que sí se derrumba. El acero y el hierro las empujan y tiran con un
// impulso (applyImpulse) por cuadro: la tercera ley de pushPull decide cuánto se mueve la pieza y cuánto vos.
// "Una reja empujada tumba un muro": la reja sale volando contra el muro y lo voltea.
//   const pieces = createMetalPieces({ world, scene, heightAt, registry });   (después de crear el registro)
//   cada cuadro, DESPUÉS de steel.update (los impulsos entran en este paso):  pieces.update(dt); pieces.draw();
// Sin WebGPU no hay física: el juego no llama esto (main.js avisa).
//
// Unidades de la física: metros y toneladas (materials.ts). El registro de metales usa kg.
import * as THREE from 'three';
import { Builder } from '../physics/structure/builder.ts';
import { Structure } from '../physics/structure/structure.ts';
import { createBodyDraw } from '../physics/draw.js';
import { oneMesh } from './one-mesh.js';

/** Dónde va todo (x, z): en la parte plana de la plaza, al este del patio de prueba (lejos de los chequeos de movimiento). */
export const PIECES_AT = [22, 36];
export const PIECE = {
  // reja de hierro de 2 × 2,2 m: liviana para el acero (60 kg) y parada sobre sus pies
  REJA: { size: [2, 2.2, 0.3], mass: 60, at: [0, -1] },   // (0,3 m de espesor para chocar: los barrotes se dibujan finos)
  // puerta de hierro de 1 × 2,1 m colgada de dos bisagras (en su borde izquierdo), en un marco de piedra
  PUERTA: { size: [1, 2.1, 0.08], mass: 40, at: [-6, -1] },
  // carro con herrajes: pesa más que vos (150 kg): el acero lo mueve y también te mueve a vos
  CARRO: { size: [1.4, 0.9, 2.2], mass: 150, at: [6, -1] },
  // el muro viejo: ladrillo trabado de 6 m × 2 m × 0,2 m, con el mortero gastado (STRENGTH escala las soldaduras),
  // 4 m detrás de la reja (así la reja llega lanzada; con más carrera atraviesa el muro sin tocarlo)
  MURO: { mat: 'brick', length: 6, courses: 8, course: 0.25, block: 0.5, thick: 0.2, at: [0, -5], STRENGTH: 0.2 },
  /** Al pisar el muro o la puerta no se choca todavía: la física corre aparte del controlador (pendiente). */
};

const massT = (kg) => kg / 1000;
const vol = (s) => s[0] * s[1] * s[2];

export function createMetalPieces({ world, scene, heightAt, registry, at = PIECES_AT }) {
  const [cx, cz] = at, y0 = heightAt(cx, cz);
  // de la escena (x, y arriba, z) al constructor (x, y, z arriba): (X, -Z, Y)
  const B = (x, y, z) => [x, -z, y];
  const b = new Builder(19);
  // el piso: fijo, una losa de 40 × 40 m al ras del terreno en el centro (la plaza es plana)
  b.span('ground', [cx - 20, -(cz + 20), y0 - 1], [cx + 20, -(cz - 20), y0], { fixed: true, role: 'ground' });
  const M = PIECE.MURO, mz = cz + M.at[1];
  for (let c = 0; c < M.courses; c++) {
    const x0 = cx - M.length / 2, x1 = cx + M.length / 2, y = y0 + c * M.course;
    const marks = [x0];
    for (let x = x0 + (c % 2 ? M.block / 2 : M.block); x < x1 - 0.2; x += M.block) marks.push(x);
    marks.push(x1);
    for (let k = 0; k + 1 < marks.length; k++) {
      b.span(M.mat, B(marks[k], y, mz + M.thick / 2), B(marks[k + 1], y + M.course, mz - M.thick / 2), { role: 'muro' });
    }
  }
  // el marco de la puerta: dos postes de piedra (la puerta cuelga de dos bisagras en el izquierdo, sin soldarse)
  const P = PIECE.PUERTA, px = cx + P.at[0], pz = cz + P.at[1], post = 0.3, ph = P.size[1] + 0.3;
  for (const s of [-1, 1]) {
    const x = px + s * (P.size[0] / 2 + post / 2 + 0.04);
    b.span('stone', B(x - post / 2, y0, pz + post / 2), B(x + post / 2, y0 + ph, pz - post / 2), { role: 'marco' });
  }
  b.autoWeld();
  const structure = Structure.build(world, b, { strength: M.STRENGTH, density: 1, friction: 1 });
  world.onBreak((j) => structure.markBroken(j));

  // --- las piezas de metal: cuerpos sueltos, cada uno en el registro como 'body' ---
  const items = [];
  function piece(def, label, pos, opts = {}) {
    const body = world.addBox({ size: def.size, position: pos.toArray(), density: massT(def.mass) / vol(def.size), friction: opts.friction ?? 0.5 });
    const item = registry.add({ kind: 'body', metal: 'iron', position: pos.clone(), mass: def.mass, label, ref: { body, mass: massT(def.mass), size: def.size } });
    items.push(item);
    return item;
  }
  const R = PIECE.REJA, C = PIECE.CARRO;
  const reja = piece(R, 'reja', new THREE.Vector3(cx + R.at[0], y0 + R.size[1] / 2 + 0.01, cz + R.at[1]), { friction: 0.15 });   // (resbala parada en vez de volcarse)
  // la puerta: un poco arriba del piso (no roza) y colgada de dos rótulas en su borde izquierdo = una bisagra
  const puerta = piece(P, 'puerta', new THREE.Vector3(px, y0 + P.size[1] / 2 + 0.06, pz));
  const hinge = (dy) => world.addWorldJoint(puerta.ref.body, {
    anchorWorld: [px - P.size[0] / 2, y0 + P.size[1] / 2 + 0.06 + dy, pz], anchorBody: [-P.size[0] / 2, dy, 0] });
  const hinges = [hinge(-0.8), hinge(0.8)];
  const carro = piece(C, 'carro', new THREE.Vector3(cx + C.at[0], y0 + C.size[1] / 2 + 0.01, cz + C.at[1]), { friction: 0.05 });   // (rueda: casi no roza)

  // --- el dibujo ---
  const stones = createBodyDraw(scene, new THREE.BoxGeometry(1, 1, 1), b.pieces.length);
  const color = new THREE.Color();
  b.pieces.forEach((p, i) => { if (!p.fixed) stones.add(structure.bodies[i], p.size, color.setHSL(0.08, 0.1, 0.36 + p.seed * 0.14)); });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3733, metalness: 0.6, roughness: 0.55 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.85 });
  // la reja: barrotes y dos travesaños (se lee como reja, no como chapa)
  const rejaG = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, R.size[1], 0.05), iron);
    bar.position.x = -R.size[0] / 2 + 0.06 + i * (R.size[0] - 0.12) / 8;
    rejaG.add(bar);
  }
  for (const y of [-0.85, 0.85]) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(R.size[0], 0.08, 0.06), iron);
    cross.position.y = y;
    rejaG.add(cross);
  }
  const puertaG = new THREE.Group();
  puertaG.add(new THREE.Mesh(new THREE.BoxGeometry(...P.size), iron));
  const dark = new THREE.MeshStandardMaterial({ color: 0x24221f, metalness: 0.7, roughness: 0.4 });
  for (const y of [-0.7, 0, 0.7]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(P.size[0], 0.07, P.size[2] + 0.03), dark);
    band.position.y = y;
    puertaG.add(band);
  }
  const carroG = new THREE.Group();
  carroG.add(new THREE.Mesh(new THREE.BoxGeometry(C.size[0], C.size[1] * 0.7, C.size[2]), wood));
  for (const z of [-0.9, 0.9]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(C.size[0] + 0.04, C.size[1] * 0.72, 0.1), iron);
    strap.position.z = z;
    carroG.add(strap);
  }
  for (const [x, z] of [[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12).rotateZ(Math.PI / 2), iron);
    wheel.position.set(x * (C.size[0] / 2 + 0.02), -C.size[1] / 2 + 0.3, z);
    carroG.add(wheel);
  }
  const groups = new Map([[reja, rejaG], [puerta, puertaG], [carro, carroG]]);
  for (const g of groups.values()) { g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); oneMesh(g); scene.add(g); }

  const v = new THREE.Vector3();
  const api = {
    structure, items, reja, puerta, carro, hinges, at: [cx, y0, cz],
    /** Lo que el jugador no atraviesa: el muro, el marco y las piezas (las livianas se corren). */
    solids: [...b.pieces.flatMap((p, i) => (p.fixed ? [] : [{ body: structure.bodies[i], size: p.size }])),
      ...items.map((it) => ({ body: it.ref.body, size: it.ref.size, nudge: it.mass < 70 ? it.mass : 0 }))],
    /** ¿Ya se asentó el muro? (antes, las soldaduras no se rompen y nada se mueve de verdad) */
    get armed() { return structure.armed; },
    /** La velocidad de una pieza (m/s), de la última lectura. */
    velocity(item) { const a = item.ref.body.velocity; return v.set(a[0], a[1], a[2]); },
    /** Un cambio de velocidad `dv` (m/s) a la pieza: su impulso en el próximo paso. */
    kick(item, dv) { const m = item.ref.mass; item.ref.body.applyImpulse([dv.x * m, dv.y * m, dv.z * m]); },
    update(dt) {
      if (!structure.settle(6)) return;   // asentándose: settle avanza el mundo, irrompible
      world.update(dt);
    },
    draw() {
      stones.draw();
      for (const [item, g] of groups) {
        const body = item.ref.body;
        if (!body.alive) continue;
        item.position.fromArray(body.position);
        // se cayó de la losa (voló lejos): sale de la física y del registro
        if (item.position.y < y0 - 20) { registry.remove(item); body.remove(); g.visible = false; continue; }
        g.position.copy(item.position);
        g.quaternion.fromArray(body.rotation);
      }
    },
  };
  return api;
}
