// Los lugares de Luthadel según los libros (L63, docs/mundo/luthadel.md e interiores.md), con el terreno de places.js:
//  - los torreones de nueve grandes casas (Venture es la mansión de manor.js): un kit catedralicio (nave alta con techo a dos
//    aguas, contrafuertes, vitrales del color de la casa, rosetón, crucero bajo con el salón de baile, balcones, torres con
//    aguja y estandartes, y el jardín cerrado por un muro con portón). Variantes por casa: tamaño, torres, colores; Hasting
//    con su torre alta;
//  - los cuatro cantones del Ministerio: el mismo kit, sin jardín ni color, en piedra oscura; el de Finanzas, con la nave
//    larga del pasillo de entrada;
//  - la Guarnición (cuadras alrededor de un patio), la Casa del Rito, el escondite de Camon (una casa del barrio), los
//    puestos de aplacamiento y los muelles del río.
// Todo con cajas y color por vértice, en una malla sólida (el jugador no la atraviesa y la trepa) y otra que brilla (los
// vitrales, que no chocan). Por dentro, nada todavía (L65).
//   const { meshes } = createLandmarks({ scene, heightAt });   (la primera es la sólida: va con las mallas del controlador)
// shortcut: macizos por fuera (sin puertas que se abran ni interiores); los muelles sin barcas. Colores de las casas
// propuestos (los libros no los dicen).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createHouse, createHouseMaterial, randomHouse } from './house.js';
import { CAMON, CANTONS, DOCKS, GARRISON, KEEPS, RITE_HOUSE, SOOTHING } from './places.js';
import { rng } from './city-plan.js';
import { furnishHall } from './ballroom.js';

/** Cada casa: color (vitrales y estandartes), escala de la nave y cuántas torres al frente (1 o 2), más una alta atrás. */
export const HOUSES = {
  Hasting: { color: '#2d4a7a', scale: 1.1, towers: 2, tall: 70 },
  Elariel: { color: '#5a2d6b', scale: 1.05, towers: 2 },
  Tekiel: { color: '#3d6b3a', scale: 1, towers: 2 },
  Lekal: { color: '#7a2d2d', scale: 1, towers: 1 },
  Erikeller: { color: '#7a6a2d', scale: 0.95, towers: 2 },
  Erikell: { color: '#2d6b6b', scale: 0.95, towers: 1 },
  Haught: { color: '#6b3d2d', scale: 0.9, towers: 1 },
  Urbain: { color: '#4a4a6b', scale: 0.9, towers: 2 },
  Buvidas: { color: '#6b6b2d', scale: 0.85, towers: 1 },
};
/** Las medidas del kit (escala 1): la nave, el crucero y las torres del frente. */
export const KIT = { naveW: 16, naveL: 36, naveH: 22, crossW: 32, crossL: 12, crossH: 14, tower: 6, towerUp: 18, wall: 2.6 };

export function createLandmarks({ scene, heightAt }) {
  const solid = [], glow = [], halls = [], c = new THREE.Color(), r = rng(6363);
  let place = { x: 0, z: 0, yaw: 0, y: 0 };
  /** Una forma en coordenadas del lugar (x, z locales; y sobre su suelo). */
  const put = (list, g, color, x, y, z, ry = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.rotateY(ry).translate(x, y, z).rotateY(place.yaw).translate(place.x, place.y, place.z);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    list.push(g);
  };
  /** Caja entre (x0, z0) y (x1, z1), de y0 a y1 (enterrada 1 m para no flotar en las pendientes). */
  const box = (x0, z0, x1, z1, y0, y1, color, list = solid) =>
    put(list, new THREE.BoxGeometry(x1 - x0, y1 - y0 + (y0 <= 0 ? 1 : 0), z1 - z0), color, (x0 + x1) / 2, (y0 + y1) / 2 - (y0 <= 0 ? 0.5 : 0), (z0 + z1) / 2);
  /** Techo a dos aguas: prisma triangular de ancho `w` y largo `len` con la base en y, a lo largo de z (o de x con `alongX`),
   *  centrado en (x, z). */
  const roof = (w, len, y, color, x = 0, z = 0, alongX = false) => {
    const rad = w / Math.sqrt(3), g = new THREE.CylinderGeometry(rad, rad, len, 3).rotateX(-Math.PI / 2);
    put(solid, g, color, x, y + rad / 2, z, alongX ? Math.PI / 2 : 0);
  };
  const spire = (x, z, rad, y, h, color = '#2f3238') => put(solid, new THREE.ConeGeometry(rad, h, 8), color, x, y + h / 2, z, Math.PI / 8);
  const at = (l) => { place = { x: l.x, z: l.z, yaw: l.yaw ?? 0, y: heightAt(l.x, l.z) }; };
  const stone = (l = 0.24) => c.setHSL(0.08, 0.06, l + r() * 0.05).getStyle();   // (piedra oscura, como la de Luthadel)

  /** El kit catedralicio: el frente mira a +z local. `o`: { color, scale, towers, tall, dark, hall, garden, hw, hd }. */
  function cathedral(o) {
    let info = null;
    const s = o.scale ?? 1, W = KIT.naveW * s / 2, L = KIT.naveL * s * (o.hall ? 1.3 : 1) / 2, H = KIT.naveH * s;
    const wallTone = o.dark ? '#3e3b38' : stone(), glass = o.dark ? '#5a5650' : o.color, front = L;
    const wt = KIT.wall * 0.45;   // (el grosor de los muros del salón: 1,2 m)
    if (o.interior) {   // L65: la nave es el salón de baile, hueca y con el portal abierto al frente
      box(-W, -L, W, -L + wt, 0, H, wallTone); box(-W, -L, -W + wt, L, 0, H, wallTone); box(W - wt, -L, W, L, 0, H, wallTone);
      box(-W, L - wt, -2.6, L, 0, H, wallTone); box(2.6, L - wt, W, L, 0, H, wallTone); box(-2.6, L - wt, 2.6, L, 7.5, H, wallTone);
      box(-W + wt, -L + wt, W - wt, L - wt, -1.5, 0.05, '#4a4743');   // el piso
      box(-W, -L, W, L, H - 0.8, H, wallTone);                          // el cielorraso
      info = furnishHall({ box: (a0, b0, a1, b1, y0, y1, col, gl) => box(a0, b0, a1, b1, y0, y1, col, gl ? glow : solid), ramp: (uBot, yBot, uTop, yTop, vA, vB, col) => {   // (el largo va por z: la rampa sube hacia -z)
        const dz = uBot - uTop, dy = yTop - yBot, len = Math.hypot(dz, dy), a = Math.atan2(dy, dz);
        put(solid, new THREE.BoxGeometry(vB - vA, 0.2, len).translate(0, -0.1, 0).rotateX(a), col, (vA + vB) / 2, (yBot + yTop) / 2, (uBot + uTop) / 2);
      }, u0: -L + wt, u1: L - wt, v0: -W + wt, v1: W - wt, f: 0.05, h: H - 0.9, color: o.color, swap: true });
    } else box(-W, -L, W, L, 0, H, wallTone);   // la nave
    roof(W * 2 + 1.2, L * 2 + 1.2, H, o.dark ? '#26282c' : '#2f3238');
    const cw = KIT.crossW * s / 2, cl = KIT.crossL * s / 2, ch = KIT.crossH * s, cz = -L * 0.35;   // el crucero: el salón de baile
    if (o.interior) { box(-cw, cz - cl, -W, cz + cl, 0, ch, wallTone); box(W, cz - cl, cw, cz + cl, 0, ch, wallTone); }   // (con la nave hueca, solo las alas del crucero son macizas)
    else box(-cw, cz - cl, cw, cz + cl, 0, ch, wallTone);
    roof(cl * 2 + 1, cw * 2, ch, o.dark ? '#26282c' : '#34363b', 0, cz, true);
    for (const sx of [-1, 1]) {
      // contrafuertes y vitrales a lo largo de la nave
      for (let z = -L + 4; z < L - 2; z += 6) {
        if (Math.abs(z - cz) < cl + 2) continue;
        box(sx * W - (sx < 0 ? 1.2 : 0), z - 0.8, sx * W + (sx > 0 ? 1.2 : 0), z + 0.8, 0, H * 0.82, wallTone);
        box(sx * (W + 0.05) - 0.08, z + 1.4, sx * (W + 0.05) + 0.08, z + 4.2, H * 0.3, H * 0.78, glass, glow);
      }
      box(sx * cw - 0.08, cz - cl * 0.5, sx * cw + 0.08, cz + cl * 0.5, ch * 0.3, ch * 0.8, glass, glow);   // vitral del crucero
      box(sx * W, front - 6, sx * (W + 2.2), front - 4, H * 0.45, H * 0.45 + 0.3, wallTone);   // un balcón a cada lado
    }
    // el frente: el rosetón, el portal y las torres con aguja
    put(glow, new THREE.CylinderGeometry(W * 0.45, W * 0.45, 0.2, 16).rotateX(Math.PI / 2), glass, 0, H * 0.68, front + 0.12);
    if (!o.interior) box(-2.5, front, 2.5, front + 0.3, 0, 7, '#3a2c20');
    const T = KIT.tower * s / 2, up = H + KIT.towerUp * s;
    const towerXs = (o.towers ?? 2) === 2 || o.interior ? (o.towers === 1 ? [W + T - 1] : [-W - T + 1, W + T - 1]) : [0];
    for (const tx of towerXs) {
      const tz = towerXs.length === 2 || o.interior ? front - T : front + T - 1;
      box(tx - T, tz - T, tx + T, tz + T, 0, up, wallTone);
      if (!o.dark) spire(tx, tz, T * 1.3, up, T * 7);
      else box(tx - T - 0.4, tz - T - 0.4, tx + T + 0.4, tz + T + 0.4, up, up + 1.2, '#34322f');   // (el Ministerio: azotea, sin aguja)
      if (!o.dark) box(tx - 0.6, tz + T + 0.05, tx + 0.6, tz + T + 0.12, up * 0.45, up * 0.8, o.color);   // el estandarte
    }
    if (o.tall) {   // la torre alta (Hasting)
      const tz = o.interior ? -L - 5 : -L + 4;   // (con el salón hueco, la torre alta va detrás de la nave)
      box(-4, tz - 4, 4, tz + 4, 0, o.tall, wallTone);
      spire(0, tz, 5.5, o.tall, 26);
    }
    if (o.garden) {   // el jardín cerrado: un muro bajo alrededor del terreno, con el portón al frente
      const hw = o.hw - 1, hd = o.hd - 1, h = KIT.wall;
      box(-hw, -hd, hw, -hd + 0.6, 0, h, stone(0.21));
      box(-hw, -hd, -hw + 0.6, hd, 0, h, stone(0.21));
      box(hw - 0.6, -hd, hw, hd, 0, h, stone(0.21));
      box(-hw, hd - 0.6, -4, hd, 0, h, stone(0.21));
      box(4, hd - 0.6, hw, hd, 0, h, stone(0.21));
      for (const sx of [-1, 1]) box(sx * 4 - 0.6, hd - 0.9, sx * 4 + 0.6, hd + 0.3, 0, h + 1.4, stone(0.19));
    }
    return info;
  }

  for (const k of KEEPS.slice(1)) {   // (Venture es la mansión)
    at(k);
    const hall = cathedral({ ...HOUSES[k.house], garden: true, hw: k.hw, hd: k.hd, interior: true });
    halls.push({ house: k.house, x: k.x, z: k.z, yaw: k.yaw ?? 0, y: place.y, ...hall });
  }
  for (const k of CANTONS) {
    at(k);
    cathedral({ dark: true, scale: 0.9, towers: 1, hall: k.hall });
  }
  // la Guarnición: tres cuadras largas alrededor de un patio, con muro bajo
  at(GARRISON);
  box(-38, -28, 38, -18, 0, 7, stone(0.21)); roof(10.6, 76, 7, '#2f3238', 0, -23, true);
  for (const sx of [-1, 1]) box(sx * 38 - (sx > 0 ? 9 : 0), -14, sx * 38 + (sx < 0 ? 9 : 0), 22, 0, 6, stone(0.21));
  box(-38, 27, -6, 28, 0, 2.6, stone(0.19)); box(6, 27, 38, 28, 0, 2.6, stone(0.19));
  // la Casa del Rito: un edificio chico del Ministerio
  at(RITE_HOUSE);
  box(-9, -7, 9, 7, 0, 9, '#3e3b38'); roof(19, 15.2, 9, '#26282c');
  // los puestos de aplacamiento: casetas de piedra con techo, una puerta angosta
  for (const [x, z] of SOOTHING) {
    at({ x, z });
    box(-1.6, -1.6, 1.6, 1.6, 0, 3, '#4a4642'); roof(3.8, 3.8, 3, '#2a2c30');
  }
  // los muelles: pasarelas de madera sobre pilotes, del borde hasta el agua
  at({ x: DOCKS.x, z: DOCKS.z });
  for (const z of [-12, 0, 12]) {
    box(-DOCKS.hw, z - 1.5, DOCKS.hw + 14, z + 1.5, 0.3, 0.6, '#5a4129');
    for (let x = -DOCKS.hw + 2; x < DOCKS.hw + 14; x += 4) for (const dz of [-1.3, 1.3]) box(x - 0.2, z + dz - 0.2, x + 0.2, z + dz + 0.2, -4, 0.3, '#3a2c20');
  }
  // el escondite de Camon: una casa del barrio, como las de la ciudad
  const camon = createHouse(randomHouse(777, { style: 'piedra', floors: 2, roof: 'dos aguas' }));
  camon.translate(CAMON.x, heightAt(CAMON.x, CAMON.z) - 0.05, CAMON.z);
  const house = new THREE.Mesh(camon, createHouseMaterial());
  house.castShadow = house.receiveShadow = true;
  scene.add(house);

  const sol = new THREE.Mesh(mergeGeometries(solid), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  sol.castShadow = sol.receiveShadow = true;
  scene.add(sol);
  const win = new THREE.Mesh(mergeGeometries(glow), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.12 }));
  scene.add(win);
  return { meshes: [sol, house], solid: sol, glass: win, halls };
}
