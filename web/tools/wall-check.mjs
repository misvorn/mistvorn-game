// La muralla, las puertas y los puentes (W24), medidos en node sin navegador. Uso: node tools/wall-check.mjs (npm run wall).
//   muralla: tramos de 12 m de varias alturas que rodean toda la ciudad, torres en cada vértice;
//   puertas: las 12 quedan abiertas (ninguna pieza de muralla a menos de 9 m) y con una torre a cada lado;
//   río: cruza la muralla en dos pasos (arco y rejas), y hay puentes donde las calles lo cruzan.
// Las capturas y las llamadas de dibujo las miden screens.mjs y perf.mjs.
import { pathToFileURL } from 'node:url';
import { wallPlan } from '../src/world/wall.js';
import { WALL } from '../src/world/ground.js';

export async function wallCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const p = wallPlan(), p2 = wallPlan();
  t('siempre la misma muralla', p.pieces.length === p2.pieces.length && p.pieces.every((q, i) => q.x === p2.pieces[i].x && q.h === p2.pieces[i].h));
  t('tramos de 12 m a lo largo de toda la muralla', p.pieces.length > 150, `${p.pieces.length} tramos`);
  t('tramos de varias alturas', new Set(p.pieces.map((q) => q.h)).size >= 4);
  t('una torre en cada vértice', p.towers.length >= WALL.length, `${p.towers.length} torres`);
  t('12 puertas', p.gates.length === 12);
  t('puertas abiertas: ninguna pieza a menos de 9 m', p.gates.every((g) => p.pieces.every((q) => Math.hypot(q.x - g.x, q.z - g.z) > 9)));
  t('cada puerta con una torre a cada lado', p.gates.every((g) => p.towers.filter((q) => Math.abs(Math.hypot(q.x - g.x, q.z - g.z) - 12) < 0.5).length >= 2));
  t('el río cruza la muralla en dos pasos', p.waterGates.length === 2, `${p.waterGates.length}`);
  t('puentes donde las calles cruzan el río', p.bridges.length >= 3, `${p.bridges.length}`);
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await wallCheck()) ? 0 : 1);
