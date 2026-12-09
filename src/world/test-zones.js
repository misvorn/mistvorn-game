// Las zonas de prueba del mundo (la única ruta del juego): todo lo que hay para probar está en la plaza, a pie.
//   - el patio (W13–W14: pared, columnas, escalera, rampa, viga, plataforma) y la gente de prueba (W20);
//   - las piezas de metal de la W19 frente a su muro viejo;
//   - el pórtico de la W5 (piedra y madera soldadas por la carga), con un carro de hierro y lingotes para tirarle encima;
//   - un barrio de casas del kit (W21), que no se atraviesan;
//   - los faroles de la W18.
// ZONES dice dónde está cada una (L58: son los lugares del mapa de la M).
import * as THREE from 'three';
import { createHouse, createHouseMaterial, randomHouse } from './house.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBodyDraw } from '../physics/draw.js';
import { Builder } from '../physics/structure/builder.ts';
import { Structure } from '../physics/structure/structure.ts';

/** [nombre, x, z, mirando hacia (x, z), de prueba] (L58: el mapa de la M muestra las de prueba solo probando) */
export const ZONES = [
  ['Inicio', 0, 44, 0, 0],
  ['Plaza de la Fuente (patio y fuentes)', 24, -24, 0, 0],
  ['Patio de movimiento', 0, 42, 0, 30, true],
  ['Reja contra el muro viejo', 22, 40, 22, 30, true],
  ['Pórtico y carro de hierro', 32, 41, 32, 52, true],
  ['Barrio de casas', -22, 50, -32, 30],
  ['Casa que se rompe (B: bala de cañón)', -40, 54, -40, 64, true],
  ['Faroles', 0, 60, 6, 64],
  ['Kredik Shaw (rampa)', 468, 267, 468, 212],
  ['Kredik Shaw (salón del trono)', 468, 169, 468, 146],
  ['Tienda de Clubs (puerta)', -84, 26, -84, 42],
  ['Torreón Venture (entrada)', 524, -54, 524, -103],
  ['Torreón Hasting', -62, 138, -62, 176],
  ['Cantón de las Finanzas', 79, 306, 79, 338],
  ['Rotonda de la Muralla Vieja', 454, -20, 454, -53],
  ['Río (nadar)', 290, -80, 264, -81],
  ['Lago Luthadel', 1010, 170, 1060, 170],
  ['Puerta del Hierro (oeste)', -600, 100, -640, 106],
  ['Puerta del Cinc (este)', 880, 185, 930, 185],
  ['Puerta del Cobre (sur)', 354, 670, 354, 720],
  ['Plaza Ahlstrom', 615, -130, 615, -159],
  ['Cruce Quince', 89, 365, 89, 391],
  ['The Cracks', 327, 500, 327, 540],
  ['Muelles', 430, 590, 460, 590],
  ['Mercado skaa', 58, 655, 58, 690],
  ['Guarnición de Luthadel', -360, -190, -360, -232],
  ['Foso de ceniza (borde)', -790, 420, -920, 420],
  ['Aldea del sur (puerta norte)', -20, 770, -20, 900],
];

// El barrio: 6 casas del kit en dos hileras, al oeste del patio (la plaza es plana a 9,5 m).
const HOUSES = [
  [-24, 26, 0, { style: 'piedra', floors: 2, roof: 'dos aguas' }],
  [-36, 26, 0, { style: 'entramado', floors: 3, roof: 'dos aguas de costado' }],
  [-46, 27, 0, { style: 'mixta', floors: 2, roof: 'un agua' }],
  [-24, 40, Math.PI, { style: 'mixta', floors: 3, roof: 'dos aguas' }],
  [-36, 40, Math.PI, { style: 'piedra', floors: 1, roof: 'un agua' }],
  [-46, 40, Math.PI, { style: 'entramado', floors: 2, roof: 'dos aguas' }],
];

/** El barrio de casas: una malla (una llamada de dibujo) que el jugador no atraviesa. */
export function createHouseRow(scene, heightAt) {
  const parts = HOUSES.map(([x, z, ry, over], i) => {
    const g = createHouse(randomHouse(40 + i, over));
    g.rotateY(ry);
    return g.translate(x, heightAt(x, z) - 0.05, z);
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), createHouseMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// El pórtico de la W5: dos pilares de piedra, un dintel de madera y tres hiladas de piedra encima, soldados y armados por
// la carga (resistencia 1: el muro viejo de la W19 usa 0,2 y con eso el pórtico se desarma solo). Mira al sur. Es otra
// estructura en el mismo mundo: se asienta entera al cargar (settle) y después el paso lo dan las piezas de metal.
const PORTICO = { at: [32, 52], pierX: 1.8, pier: 0.6, courses: 6, h: 0.4, span: 2.4, beamH: 0.4, wallCourses: 3, l: 0.8, thick: 0.5 };

export function createPortico({ world, scene, heightAt, registry }) {
  const P = PORTICO, [cx, cz] = P.at, y0 = heightAt(cx, cz);
  const B = (x, y, z) => [x, -z, y];   // de la escena (y arriba) al constructor (z arriba)
  const b = new Builder(11);
  b.span('ground', B(cx - 5, y0 - 1, cz + 4), B(cx + 5, y0, cz - 4), { fixed: true, role: 'ground' });
  for (const side of [-1, 1]) {
    for (let c = 0; c < P.courses; c++) {
      const x = cx + side * P.pierX;
      b.span('stone', B(x - P.pier / 2, y0 + c * P.h, cz + P.pier / 2), B(x + P.pier / 2, y0 + (c + 1) * P.h, cz - P.pier / 2),
        { role: side < 0 ? 'pier left' : 'pier right' });
    }
  }
  const top = y0 + P.courses * P.h;
  b.member('timber', B(cx - P.span + 0.3, top + P.beamH / 2, cz), B(cx + P.span - 0.3, top + P.beamH / 2, cz), P.thick, P.beamH, 4, { role: 'lintel' });
  for (let c = 0; c < P.wallCourses; c++) {
    const x0 = cx - P.span + 0.3, x1 = cx + P.span - 0.3, y = top + P.beamH + c * P.h;
    const marks = [x0];
    for (let x = x0 + (c % 2 ? P.l / 2 : P.l); x < x1 - 0.2; x += P.l) marks.push(x);
    marks.push(x1);
    for (let k = 0; k + 1 < marks.length; k++) b.span('stone', B(marks[k], y, cz + P.thick / 2), B(marks[k + 1], y + P.h, cz - P.thick / 2), { role: 'load' });
  }
  b.autoWeld();
  const structure = Structure.build(world, b, { strength: 1, density: 1, friction: 1 });
  world.onBreak((j) => structure.markBroken(j));
  const stones = createBodyDraw(scene, new THREE.BoxGeometry(1, 1, 1), b.pieces.length);
  const color = new THREE.Color();
  b.pieces.forEach((p, i) => {
    if (!p.fixed) stones.add(structure.bodies[i], p.size, p.mat === 'timber' ? color.setHSL(0.07, 0.4, 0.22 + p.seed * 0.06) : color.setHSL(0.08, 0.12, 0.42 + p.seed * 0.14));
  });
  const things = createPorticoMetals({ world, scene, heightAt, registry, at: P.at });
  return {
    structure,
    solids: [...b.pieces.flatMap((p, i) => (p.fixed ? [] : [{ body: structure.bodies[i], size: p.size }])), ...things.solids],
    get armed() { return structure.armed; },
    fire: things.fire,
    /** Dónde está el pilar derecho (para apuntarle). */
    pierRight: new THREE.Vector3(cx + P.pierX, y0 + 1, cz),
    /** Asienta y arma el pórtico entero antes de empezar (si se asienta a la par del muro viejo, se arma mal). */
    async settle() { while (!structure.settle(6)) await world.read(); },
    draw() { stones.draw(); things.draw(); },
  };
}

/**
 * Lo que se le tira al pórtico: un carro de hierro y dos lingotes, en el registro de metales (el acero y el hierro los
 * mueven), y balas de cañón para los chequeos (`fire`). En el mismo mundo que el pórtico y las piezas de metal.
 */
function createPorticoMetals({ world, scene, heightAt, registry, at }) {
  const [cx, cz] = at, y0 = heightAt(cx, cz), items = [];
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3733, metalness: 0.6, roughness: 0.55 });
  const add = (label, size, kg, x, z, friction) => {
    const position = new THREE.Vector3(x, y0 + size[1] / 2 + 0.01, z);
    const body = world.addBox({ size, position: position.toArray(), density: kg / 1000 / (size[0] * size[1] * size[2]), friction });
    const item = registry.add({ kind: 'body', metal: 'iron', position: position.clone(), mass: kg, label, ref: { body, mass: kg / 1000, size } });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), iron);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    items.push({ item, mesh });
  };
  add('carro de hierro', [1.2, 1, 1.8], 120, cx, cz - 6, 0.05);
  add('lingote', [0.6, 0.3, 0.3], 25, cx - 2, cz - 4, 0.4);
  add('lingote', [0.6, 0.3, 0.3], 25, cx + 2, cz - 4, 0.4);

  const BALL = { radius: 0.5, density: 7.8, speed: 35 };
  const balls = createBodyDraw(scene, new THREE.SphereGeometry(1, 16, 12), 16, new THREE.MeshLambertMaterial({ color: 0x2b2826 }));
  return {
    solids: items.map(({ item }) => ({ body: item.ref.body, size: item.ref.size, nudge: item.mass < 70 ? item.mass : 0 })),
    /** Una bala de cañón de `from` hacia `to` a `speed` m/s (los chequeos la usan para voltear un pilar). */
    fire(from, to, speed = BALL.speed) {
      const v = new THREE.Vector3().subVectors(to, from).normalize().multiplyScalar(speed);
      const ball = world.addSphere({ radius: BALL.radius, density: BALL.density, position: from.toArray(), velocity: v.toArray() });
      if (ball) balls.add(ball, [BALL.radius, BALL.radius, BALL.radius]);
    },
    draw() {
      balls.draw();
      for (const { item, mesh } of items) {
        const body = item.ref.body;
        if (!body.alive) continue;
        item.position.fromArray(body.position);
        if (item.position.y < y0 - 20) { registry.remove(item); body.remove(); mesh.visible = false; continue; }
        mesh.position.copy(item.position);
        mesh.quaternion.fromArray(body.rotation);
      }
    },
  };
}
