// El plano y las casas de Luthadel (W22), medidos en node sin navegador. Uso: node tools/city-check.mjs (npm run city).
//   plano: 8 puertas sobre la muralla y mirando hacia fuera; las calles calcadas del plano de Nazh (L61-L62: miles de
//     tramos, con su ancho, dentro de la muralla y fuera del agua, la colina y la explanada) y los 4 puentes;
//   casas: miles, en cada barrio; cada una dentro de la muralla, con sitio (freeForHouse), sin pisar ninguna calle ni la
//     explanada de pruebas, sin montarse sobre otra, y mirando a una calle; la misma ciudad siempre (determinista);
//   pedazos: cada casa en un pedazo de 96 m, menos de 100 a la vista, y las "lite" de lejos de menos de 400 triángulos;
//   suelo: el empedrado está en calles y plazas, la tierra apisonada entre ellas, y nada fuera de la muralla.
// Las llamadas de dibujo con todo encendido las mide perf.mjs (vistas 'ciudad' y 'calle skaa'); la captura, screens.mjs.
import { pathToFileURL } from 'node:url';
import { createHouse } from '../src/world/house.js';
import { placeHouses } from '../src/world/city-houses.js';
import { CHUNK, FAR } from '../src/world/city.js';
import { BOUNDS, BRIDGES, DISTRICTS, MARKET, STORY_GATES, TEST_AREA, freeForHouse, gates, inside, nearHill, pave, streetSegments, streetsNear, tracedLines } from '../src/world/city-plan.js';
import { RIVER_WIDTH, distToRiver, distToWater } from '../src/world/ground.js';

export async function cityCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };

  // el plano
  const g = gates();
  t('8 puertas con nombre de metal, las 3 primeras de la historia (L61)', g.length === 8 && STORY_GATES === 3 && g.every((p) => p.name.startsWith('Puerta del')) && g[0].story === 'Puerta Este');
  t('cada puerta cae sobre la muralla y mira hacia fuera', g.every((p) => !inside(p.x + p.nx * 8, p.z + p.nz * 8) && inside(p.x - p.nx * 8, p.z - p.nz * 8)));
  const lines = tracedLines(), pts = lines.flatMap((l) => l.pts);
  t('las calles calcadas del plano (L61): miles, dentro de la muralla, fuera del agua y de la colina', lines.length > 2000
    && pts.every(([x, z]) => inside(x, z) && distToWater(x, z) > 0 && !nearHill(x, z)), `${lines.length} calles, ${pts.length} puntos`);
  const shore = (p) => distToRiver(...p) - RIVER_WIDTH / 2;   // > 0: en la orilla
  t('los 4 puentes del plano, de orilla a orilla del río', BRIDGES.length === 4 && BRIDGES.every(([a, b]) => shore(a) > 0 && shore(b) > 0 && shore([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) < 0),
    BRIDGES.map(([a, b]) => `${shore(a).toFixed(0)}/${shore(b).toFixed(0)}`).join(' '));
  t('los barrios del plano (L62)', ['Ashwarrens', 'The Twists', 'The Cracks', 'Sootwarrens', 'Distrito Industrial'].every((n) => DISTRICTS.some((d) => d.name === n)));
  const segs = streetSegments(), avenues = segs.filter((s) => s[4] >= 3);
  t('calles con el ancho del plano: de 2,2 a 12 m, con avenidas', segs.every((s) => s[4] >= 1.1 && s[4] <= 6) && avenues.length > 100, `${avenues.length} tramos de avenida`);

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
  for (const [k, n] of Object.entries(bad)) t(`casas: ninguna ${{ muralla: 'fuera de la muralla', sitio: 'sin sitio (agua, plaza, colina, torreón...)', calle: 'sobre una calle', explanada: 'en la explanada de pruebas', montada: 'montada sobre otra', sinCalle: 'lejos de toda calle' }[k]}`, n === 0, n ? `${n}` : '');

  // las casas de lejos
  let worst = 0, total = 0;
  variants.forEach((v) => { const tris = createHouse(v, { lite: true }).attributes.position.count / 3; worst = Math.max(worst, tris); });
  for (const h of houses) total += createHouse(variants[h.v], { lite: true }).attributes.position.count / 3;
  t('casa "lite" de menos de 400 triángulos', worst < 400, `la peor ${worst}, toda la ciudad ${(total / 1000).toFixed(0)}k`);
  // (L61: la ciudad calcada tiene más pedazos que antes, pero solo se dibujan los que están a menos de FAR)
  const chunks = [...new Set(houses.map((h) => Math.floor((h.x - BOUNDS.x) / CHUNK) + ',' + Math.floor((h.z - BOUNDS.z) / CHUNK)))].map((k) => k.split(',').map(Number));
  const seen = (cx, cz) => chunks.filter(([x, z]) => Math.hypot(Math.max(Math.abs(x - cx) - 1, 0), Math.max(Math.abs(z - cz) - 1, 0)) * CHUNK < FAR).length;
  const worstSeen = Math.max(...chunks.map(([x, z]) => seen(x, z)));
  t('a la vista, menos de 100 pedazos desde cualquier lugar (cada uno, una llamada de dibujo)', worstSeen < 100, `${worstSeen} de ${chunks.length}`);

  // el suelo
  const av = avenues.find((s) => Math.hypot(s[2] - s[0], s[3] - s[1]) > 6), [ax, az] = [(av[0] + av[2]) / 2, (av[1] + av[3]) / 2];
  const al = Math.hypot(av[2] - av[0], av[3] - av[1]), [nx, nz] = [-(av[3] - av[1]) / al, (av[2] - av[0]) / al];
  t('empedrado en la avenida, la plaza y el mercado', pave(ax, az) === 1 && pave(0, 0) === 1 && pave(...MARKET) === 1);
  let n = 0, dirt = 0, cobble = 0;
  for (let x = BOUNDS.x; x < BOUNDS.x + BOUNDS.w; x += 4) for (let z = BOUNDS.z; z < BOUNDS.z + BOUNDS.h; z += 4) {
    if (!inside(x, z)) continue;
    n++;
    const v = pave(x, z);
    if (v === 0) dirt++; else if (v === 1) cobble++;
  }
  t('dentro de la muralla: entre las calles, tierra apisonada; en calles y plazas, empedrado', dirt / n > 0.4 && cobble / n > 0.15, `${(dirt / n * 100).toFixed(0)} % tierra, ${(cobble / n * 100).toFixed(0)} % empedrado`);
  const edge = pave(ax + nx * av[4], az + nz * av[4]);
  t('el borde de la calle es suave (entre 0 y 1)', edge > 0 && edge < 1, edge.toFixed(2));

  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await cityCheck()) ? 0 : 1);
