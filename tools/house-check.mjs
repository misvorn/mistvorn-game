// El kit de casas (W21), medido en node sin navegador. Uso: node tools/house-check.mjs (npm run houses).
//   - las 12 casas de la hoja son distintas y aparecen los 3 estilos, los 3 techos y de 1 a 3 pisos;
//   - cada casa: sin NaN, apoyada en y = 0, más alta que sus pisos (el techo arriba), menos de 2500 triángulos;
//   - materiales válidos (piedra, revoque, madera, teja) y ventanas pintadas en las paredes (aWin con cantidad);
//   - la misma semilla da la misma casa.
// La captura (screens: casas) y las llamadas de dibujo (perf: casas) van en npm run check.
import { pathToFileURL } from 'node:url';
import { createHouse, randomHouse, sheetHouses } from '../src/world/house.js';
import { MAT } from '../src/paint.js';

export async function houseCheck() {
  const fails = [], houses = sheetHouses();
  const keys = new Set(houses.map((h) => JSON.stringify(h)));
  if (keys.size !== 12) fails.push(`hay ${keys.size} casas distintas, no 12`);
  for (const [what, list] of [['estilos', houses.map((h) => h.style)], ['techos', houses.map((h) => h.roof)], ['pisos', houses.map((h) => h.floors)]]) {
    if (new Set(list).size < 3) fails.push(`pocos ${what}: ${[...new Set(list)].join(', ')}`);
  }
  let total = 0;
  houses.forEach((h, i) => {
    const g = createHouse(h), pos = g.attributes.position.array, mat = g.attributes.aMat.array, win = g.attributes.aWin.array;
    const tris = pos.length / 9;
    total += tris;
    let minY = Infinity, maxY = -Infinity, nan = false;
    for (let k = 1; k < pos.length; k += 3) { minY = Math.min(minY, pos[k]); maxY = Math.max(maxY, pos[k]); }
    for (const v of pos) if (!Number.isFinite(v)) nan = true;
    const mats = new Set(mat);
    let windows = 0;
    for (let k = 3; k < win.length; k += 4) if (win[k] >= 1) windows++;
    const tag = `casa ${i + 1} (${h.style}, ${h.roof}, ${h.floors} piso${h.floors > 1 ? 's' : ''})`;
    if (nan) fails.push(`${tag}: NaN en la geometría`);
    if (Math.abs(minY) > 0.01) fails.push(`${tag}: no apoya en el suelo (y mínima ${minY.toFixed(2)})`);
    if (maxY < h.floors * h.floorH + 0.5) fails.push(`${tag}: el techo no pasa de los pisos (${maxY.toFixed(1)} m)`);
    if (tris > 2500) fails.push(`${tag}: ${tris} triángulos (tope 2500)`);
    if (!mats.has(MAT.TILE) || !mats.has(MAT.WOOD)) fails.push(`${tag}: le falta teja o madera`);
    for (const m of mats) if (![MAT.STONE, MAT.ROCK, MAT.WOOD, MAT.TILE].includes(m)) fails.push(`${tag}: material raro ${m}`);
    if (!windows) fails.push(`${tag}: sin ventanas`);
    console.log(`${tag}: ${tris} tri, ${maxY.toFixed(1)} m de alto`);
  });
  const a = createHouse(randomHouse(5)).attributes.position.array, b = createHouse(randomHouse(5)).attributes.position.array;
  if (a.length !== b.length || a.some((v, k) => v !== b[k])) fails.push('la misma semilla dio dos casas distintas');
  console.log(`casas: 12 casas, ${(total / 1000).toFixed(1)}k triángulos en total`);
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await houseCheck()) ? 0 : 1);
