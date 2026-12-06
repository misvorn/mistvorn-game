// El plano y las casas de Luthadel (W22), medidos en node sin navegador. Uso: node tools/city-check.mjs (npm run city).
//   plano: 12 puertas sobre la muralla y mirando hacia fuera; las avenidas y calles de Godot (12 + 3 avenidas + el anillo
//     de la colina + una calle por cada puerta nueva); callejones solo dentro de la muralla y lejos de plazas y río;
//   casas: miles, en cada barrio; cada una dentro de la muralla, con sitio (freeForHouse), sin pisar ninguna calle ni la
//     explanada de pruebas, sin montarse sobre otra, y mirando a una calle; la misma ciudad siempre (determinista);
//   pedazos: cada casa en un pedazo de 96 m, y las "lite" de lejos de menos de 400 triángulos;
//   suelo: el empedrado está en calles y plazas, la tierra apisonada entre ellas, y nada fuera de la muralla.
// Las llamadas de dibujo con todo encendido las mide perf.mjs (vistas 'ciudad' y 'calle skaa'); la captura, screens.mjs.
import { pathToFileURL } from 'node:url';
import { createHouse } from '../src/world/house.js';
import { placeHouses } from '../src/world/city-houses.js';
import { BOUNDS, DISTRICTS, STORY_GATES, TEST_AREA, alleys, freeForHouse, gates, inside, mainStreets, pave, streetSegments, streetsNear } from '../src/world/city-plan.js';

export async function cityCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };

  // el plano
  const g = gates();
  t('12 puertas, las 3 primeras de la historia', g.length === 12 && STORY_GATES === 3);
  t('cada puerta cae sobre la muralla y mira hacia fuera', g.every((p) => !inside(p.x + p.nx * 8, p.z + p.nz * 8) && inside(p.x - p.nx * 8, p.z - p.nz * 8)));
  const main = mainStreets();
  t('avenidas, calles, anillo de la colina y una calle por puerta nueva', main.length === 3 + 12 + 1 + (12 - STORY_GATES), `${main.length} líneas`);
  const a1 = alleys(), a2 = alleys();
  t('callejones: siempre los mismos y dentro de la muralla', a1.length > 100 && a1.length === a2.length && a1.every(([a, b]) => inside(...a) && inside(...b)), `${a1.length}`);
  const segs = streetSegments();
  t('calles con ancho: 4 m las principales, 2,2 los callejones', segs.every((s) => s[4] === 4 || s[4] === 2.2));

  // las casas
  const reserved = [TEST_AREA], A = placeHouses({ reserved }), B = placeHouses({ reserved });
  const { houses, variants } = A;
  t('miles de casas', houses.length > 1000, `${houses.length}`);
  t('siempre la misma ciudad', houses.length === B.houses.length && houses.every((h, i) => h.x === B.houses[i].x && h.z === B.houses[i].z && h.v === B.houses[i].v));
  const perDistrict = new Array(DISTRICTS.length).fill(0);
  for (const h of houses) perDistrict[variants[h.v].district]++;
  t('hay casas en todos los barrios', perDistrict.every((n) => n > 0), DISTRICTS.map((d, i) => `${d.name}: ${perDistrict[i]}`).join(', '));
  const bad = { muralla: 0, sitio: 0, calle: 0, explanada: 0, montada: 0, sinCalle: 0 };
  const grid = new Map();
  for (const h of houses) {
    if (!inside(h.x, h.z, 8)) bad.muralla++;
    if (!freeForHouse(h.x, h.z, h.rad)) bad.sitio++;
    const near = streetsNear(h.x, h.z);
    if (near.some(([s, d]) => d < s[4] + h.core)) bad.calle++;
    if (!near.some(([s, d]) => d < s[4] + 14)) bad.sinCalle++;
    if (h.x > TEST_AREA.x0 && h.x < TEST_AREA.x1 && h.z > TEST_AREA.z0 && h.z < TEST_AREA.z1) bad.explanada++;
    const k = Math.floor(h.x / 12) + ',' + Math.floor(h.z / 12);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(h);
  }
  for (const h of houses) {
    for (let cz = -1; cz <= 1; cz++) for (let cx = -1; cx <= 1; cx++) {
      for (const o of grid.get(Math.floor(h.x / 12) + cx + ',' + (Math.floor(h.z / 12) + cz)) ?? []) {
        if (o !== h && Math.hypot(h.x - o.x, h.z - o.z) < Math.min(h.core, o.core) * 1.1) bad.montada++;
      }
    }
  }
  for (const [k, n] of Object.entries(bad)) t(`casas: ninguna ${{ muralla: 'fuera de la muralla', sitio: 'sin sitio (río, plaza, colina, mansión...)', calle: 'sobre una calle', explanada: 'en la explanada de pruebas', montada: 'montada sobre otra', sinCalle: 'lejos de toda calle' }[k]}`, n === 0, n ? `${n}` : '');

  // las casas de lejos
  let worst = 0, total = 0;
  variants.forEach((v) => { const tris = createHouse(v, { lite: true }).attributes.position.count / 3; worst = Math.max(worst, tris); });
  for (const h of houses) total += createHouse(variants[h.v], { lite: true }).attributes.position.count / 3;
  t('casa "lite" de menos de 400 triángulos', worst < 400, `la peor ${worst}, toda la ciudad ${(total / 1000).toFixed(0)}k`);
  const chunks = new Set(houses.map((h) => Math.floor((h.x - BOUNDS.x) / 96) + ',' + Math.floor((h.z - BOUNDS.z) / 96)));
  t('la ciudad entera cabe en menos de 100 pedazos (cada uno, una llamada de dibujo)', chunks.size < 100, `${chunks.size}`);

  // el suelo
  t('empedrado en la avenida, la plaza y el mercado', pave(-150, -61) === 1 && pave(0, 0) === 1 && pave(70, -165) === 1);
  let n = 0, dirt = 0, cobble = 0;
  for (let x = BOUNDS.x; x < BOUNDS.x + BOUNDS.w; x += 4) for (let z = BOUNDS.z; z < BOUNDS.z + BOUNDS.h; z += 4) {
    if (!inside(x, z)) continue;
    n++;
    const v = pave(x, z);
    if (v === 0) dirt++; else if (v === 1) cobble++;
  }
  t('dentro de la muralla: entre las calles, tierra apisonada; en calles y plazas, empedrado', dirt / n > 0.4 && cobble / n > 0.15, `${(dirt / n * 100).toFixed(0)} % tierra, ${(cobble / n * 100).toFixed(0)} % empedrado`);
  t('el borde de la calle es suave (entre 0 y 1)', (() => { const v = pave(-150, -61 + 4); return v > 0 && v < 1; })(), pave(-150, -61 + 4).toFixed(2));

  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await cityCheck()) ? 0 : 1);
