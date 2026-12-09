// L66: las afueras. Estático (el camino alomántico, Fellise, los Pozos, las plantaciones) y a pie: entrar a la Mansión Renoux
// y bajar por el desfiladero hasta la cuenca de Hathsin.
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { HATHSIN, groundHeight } from '../src/world/ground.js';
import { FELLISE, MANSION, PLANTATIONS } from '../src/world/region.js';

export async function regionCheck() {
  const fails = [];
  const t = (name, ok, extra = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${extra ? ` (${extra})` : ''}`); if (!ok) fails.push(name); };
  // el desfiladero baja: hondo en el fondo y sin pendientes de más de 35° por el eje
  const P = HATHSIN.path, ax = [];
  for (let i = 0; i + 1 < P.length; i++) for (let s = 0; s < 1; s += 0.02) ax.push([P[i][0] + (P[i + 1][0] - P[i][0]) * s, P[i][1] + (P[i + 1][1] - P[i][1]) * s]);
  const hs = ax.map(([x, z]) => groundHeight(x, z)), steep = Math.max(...hs.slice(1).map((h, i) => Math.abs(h - hs[i]) / (Math.hypot(ax[i + 1][0] - ax[i][0], ax[i + 1][1] - ax[i][1]) || 1)));
  const rim = groundHeight(P[2][0] + 30, P[2][1] - 80), floor = groundHeight(P[2][0], P[2][1]);
  t('el desfiladero de Hathsin baja 14 m y se camina por el fondo (pendiente máxima 35°)', floor < rim - 10 && Math.atan(steep) < 35 * Math.PI / 180, `fondo ${floor.toFixed(1)} / borde ${rim.toFixed(1)} / ${(Math.atan(steep) * 180 / Math.PI).toFixed(0)}°`);
  const lab = await openLab();
  let r = null;
  try {
    const page = await lab.open(`?q=low&capture&debug&en=${MANSION.x},${MANSION.z + 40}`);
    r = await page.evaluate(async ({ MANSION, FELLISE, P, PLANTATIONS }) => {
      const { player: p, region, terrain } = window.game, DT = 1 / 60, res = {};
      const D = () => ({ x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false });
      const walk = async (pts, frames = 1500) => {
        for (const [x, z] of pts) for (let i = 0; i < frames; i++) {
          const dx = x - p.ctl.position.x, dz = z - p.ctl.position.z;
          if (Math.hypot(dx, dz) < 1.2) break;
          p.look.set(0, Math.atan2(-dx, -dz), 0); p.drive = D(); await window.lab.step(DT, 1);
        }
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
      };
      await window.lab.step(DT, 30);
      res.stats = region.stats; res.rods = region.rods.length; res.plant = region.plantations.length;
      res.rodsAnchored = region.rods.filter((q) => q.kind === 'fixed').length;
      // la Mansión Renoux: la puerta está a x + hw - 0 (hw - 2 .. hw + 2 desde -hw: centro en x + 13 ... ver region.js)
      const y0 = terrain.heightAt(MANSION.x, MANSION.z);
      await walk([[MANSION.x, MANSION.z + 20], [MANSION.x, MANSION.z + 6], [MANSION.x, MANSION.z - 2]]);
      res.mansion = { dz: +(p.ctl.position.z - MANSION.z).toFixed(1), dy: +(p.ctl.position.y - y0).toFixed(1) };
      // bajar por el desfiladero hasta la cuenca
      p.ctl.position.set(P[0][0], terrain.heightAt(P[0][0], P[0][1]) + 1, P[0][1]); p.ctl.velocity.set(0, 0, 0);
      await window.lab.step(DT, 20);
      await walk([...P.slice(1), [window.game.region.hathsin.basin[0], window.game.region.hathsin.basin[1]]], 2400);
      await window.lab.step(DT, 120);
      res.gorge = { x: +p.ctl.position.x.toFixed(0), z: +p.ctl.position.z.toFixed(0), y: +p.ctl.position.y.toFixed(1), rim: +terrain.heightAt(P[0][0], P[0][1]).toFixed(1) };
      return res;
    }, { MANSION, FELLISE, P, PLANTATIONS });
  } finally {
    await lab.close();
  }
  t('el camino alomántico: más de 15 barras de bronce, todas anclas para el acero', r.rods >= 15 && r.rodsAnchored === r.rods, `${r.rods}`);
  t('Fellise: casas blancas y álamos; tres plantaciones skaa', r.stats.houses >= 25 && r.stats.trees >= 30 && r.plant === 3, `${r.stats.houses} casas, ${r.stats.trees} álamos`);
  t('se entra a la Mansión Renoux por su puerta', r.mansion.dz < -0.5 && Math.abs(r.mansion.dy) < 0.6, JSON.stringify(r.mansion));
  t('se baja por el desfiladero hasta la cuenca de los Pozos', r.gorge.y < r.gorge.rim - 10 && Math.hypot(r.gorge.x - HATHSIN.basin[0], r.gorge.z - HATHSIN.basin[1]) < 6, JSON.stringify(r.gorge));
  t('costo: las afueras pesan menos de 150 mil triángulos y se crean en menos de 400 ms', r.stats.tris < 150000 && r.stats.ms < 400, `${r.stats.tris | 0} triángulos, ${r.stats.ms} ms`);
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await regionCheck()) ? 0 : 1);
