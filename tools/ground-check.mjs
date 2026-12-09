// La altura del suelo (src/world/ground.js) contra la referencia en 400 puntos (tools/fixtures/ground.json, sin el foso de
// ceniza). Hasta L61 la referencia salía de Godot (CityPlan.ground + river_bed); con el plano de los libros se regeneró del
// suelo nuevo: si se cambia el suelo a propósito, se regenera (los mismos x, z con groundHeight(x, z, true, false)).
// Además, lo del plano: el agua del río, el Canal del Lord y el lago tiene hondura, y la plaza y la colina son llanas.
// Uso: node tools/ground-check.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { groundHeight, CANAL, LAKE, PIT, RIVER, WATER_LEVEL } from '../src/world/ground.js';
import { HILL } from '../src/world/places.js';

export async function groundCheck() {
  const ref = JSON.parse(readFileSync(new URL('./fixtures/ground.json', import.meta.url), 'utf8'));
  let worst = 0, at = null;
  for (const [x, z, h] of ref) {
    const e = Math.abs(groundHeight(x, z, true, false) - h);   // (las fixtures son sin el foso)
    if (e > worst) { worst = e; at = [x, z]; }
  }
  console.log(`suelo: ${ref.length} puntos, error máximo ${worst.toFixed(4)} m en ${at}`);
  // el foso (W26): el fondo a 40 m, la rampa de arriba baja de a poco, afuera las lomas suben y lejos no cambia nada
  const c = [PIT.x, PIT.z], base = (x, z) => groundHeight(x, z, true, false);
  let deepest = 0, hill = 0;
  for (let x = c[0] - 120; x <= c[0] + 120; x += 4) for (let z = c[1] - 120; z <= c[1] + 120; z += 4) deepest = Math.max(deepest, base(x, z) - groundHeight(x, z));
  for (let x = c[0] - 320; x <= c[0] + 320; x += 6) for (let z = c[1] - 320; z <= c[1] + 320; z += 6) hill = Math.max(hill, groundHeight(x, z) - base(x, z));
  const far = groundHeight(0, 0) === groundHeight(0, 0, true, false) && groundHeight(250, -300) === groundHeight(250, -300, true, false);
  console.log(`foso: el más hondo ${deepest.toFixed(1)} m, la loma más alta ${hill.toFixed(1)} m`);
  // L61: hondo en el medio del río (dentro de la ciudad), del canal y del lago; llanos la plaza y la colina
  const deep = (x, z) => groundHeight(x, z, false) + WATER_LEVEL - groundHeight(x, z);
  const water = { rio: Math.min(...RIVER.slice(3, 15).map(([x, z]) => deep(x, z))), canal: deep(...CANAL[1]), lago: deep(LAKE.x, LAKE.z) };
  const spread = (cx, cz, r) => { const hs = [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]].map(([dx, dz]) => groundHeight(cx + dx, cz + dz)); return Math.max(...hs) - Math.min(...hs); };
  const flat = { plaza: spread(0, 0, 38), colina: spread(...HILL, 40) };
  console.log(`agua (hondura): ${JSON.stringify(water)} · llanos (desnivel): ${JSON.stringify(flat)}`);
  const wet = water.rio > 1.5 && water.canal > 1 && water.lago > 4, level = flat.plaza < 0.01 && flat.colina < 0.01;
  return worst < 0.01 && deepest > 35 && deepest <= 40.5 && hill > 10 && far && wet && level;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await groundCheck()) ? 0 : 1);
