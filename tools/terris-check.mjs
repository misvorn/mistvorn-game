// L68: Terris bloqueada. La cordillera es una pared maciza al norte (no se pasa ni a pie ni volando) y el camino del norte
// termina en un puesto cerrado.
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { TERRIS } from '../src/world/terris.js';

export async function terrisCheck() {
  const fails = [];
  const t = (name, ok, extra = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${extra ? ` (${extra})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = null;
  try {
    const page = await lab.open(`?q=low&capture&debug&silencio&en=${TERRIS.gateX},${TERRIS.postZ + 60}`);
    r = await page.evaluate(async (T) => {
      const { player: p, terris, terrain } = window.game, DT = 1 / 60, res = {};
      const V = p.ctl.position.constructor, still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      await window.lab.step(DT, 30);
      let minTop = 1e9; for (let x = -1600; x <= 1600; x += 50) minTop = Math.min(minTop, terris.ridge(x));
      res.minTop = Math.round(minTop);
      // por el camino hasta el portón: no se pasa
      for (let i = 0; i < 900; i++) { p.look.set(0, 0, 0); p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false }; await window.lab.step(DT, 1); }
      still(); res.road = +(p.ctl.position.z - T.postZ).toFixed(1);
      // a pie por afuera de la palizada, hacia la pared
      p.ctl.position.set(-60, terrain.heightAt(-60, -1400) + 1, -1400); p.ctl.velocity.set(0, 0, 0); await window.lab.step(DT, 20);
      for (let i = 0; i < 900; i++) { p.look.set(0, 0, 0); p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false }; await window.lab.step(DT, 1); }
      still(); res.walk = +p.ctl.position.z.toFixed(1);
      // volando: a 300 m de alto, a toda velocidad hacia el norte
      p.ctl.position.set(500, 300, -1420); p.ctl.velocity.set(0, 0, 0);
      let minZ = 0; minZ = p.ctl.position.z;
      for (let i = 0; i < 300; i++) { p.ctl.launch(new V(0, 4, -45)); await window.lab.step(DT, 1); minZ = Math.min(minZ, p.ctl.position.z); }
      res.fly = { z: +minZ.toFixed(1), y: +p.ctl.position.y.toFixed(0) };
      res.far = terris.far.visible;
      return res;
    }, TERRIS);
  } finally {
    await lab.close();
  }
  t('la cordillera mide más de 400 m en todo el ancho', r.minTop > 400, `${r.minTop} m`);
  t('el camino del norte termina en el puesto: el portón cerrado no deja pasar', r.road > 0 && r.road < 12, `${r.road} m al sur del portón`);
  t('a pie no se llega a la pared más allá de los 1500 m', r.walk > TERRIS.wallZ - 1, `z ${r.walk}`);
  t('volando a 300 m de alto y a 45 m/s hacia el norte tampoco se pasa', r.fly.z > TERRIS.wallZ - 26, JSON.stringify(r.fly));
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await terrisCheck()) ? 0 : 1);
