// L65: los salones de baile. La mansión Venture (se entra por la puerta principal, el vestíbulo y se sube al balcón por la
// escalera) y el torreón de cada otra casa (portal al frente, escalera al balcón).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { KEEPS } from '../src/world/places.js';

export async function hallsCheck() {
  const fails = [];
  const t = (name, ok, extra = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${extra ? ` (${extra})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = null;
  try {
    const page = await lab.open(`?q=low&capture&debug&en=${KEEPS[0].x},${KEEPS[0].z + 80}`);
    r = await page.evaluate(async (KEEPS) => {
      const { player: p, manor, landmarks, terrain } = window.game, DT = 1 / 60, res = {};
      const D = () => ({ x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false });
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      res.venture = { ...manor.hall, hall: manor.HALL };
      res.keeps = landmarks.halls.map((h) => ({ house: h.house, pillars: h.pillars, tables: h.tables, banners: h.banners, lamps: h.lamps, by: +h.balconyY.toFixed(1) }));
      // a pie: de afuera a un punto local, por una lista de puntos locales (con la rotación del lugar)
      const walkIn = async (o, pts, y0, frames = 1200) => {
        const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
        for (const [lx, lz] of pts) {
          const wx = o.x + lx * c + lz * s, wz = o.z - lx * s + lz * c;
          for (let i = 0; i < frames; i++) {
            const dx = wx - p.ctl.position.x, dz = wz - p.ctl.position.z;
            if (Math.hypot(dx, dz) < 0.9) break;
            if (i === frames - 1) (res.stuck ??= []).push([lx, lz, +(p.ctl.position.x - o.x).toFixed(1), +(p.ctl.position.y - y0).toFixed(1), +(p.ctl.position.z - o.z).toFixed(1)]);
            p.look.set(0, Math.atan2(-dx, -dz), 0); p.drive = D(); await window.lab.step(DT, 1);
          }
        }
        still(); await window.lab.step(DT, 20);
        return +(p.ctl.position.y - y0).toFixed(1);
      };
      const putAt = (o, lx, lz) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); p.ctl.position.set(o.x + lx * c + lz * s, terrain.heightAt(o.x, o.z) + 1, o.z - lx * s + lz * c); p.ctl.velocity.set(0, 0, 0); };
      await window.lab.step(DT, 30);
      // Venture: puerta (0, 30), vestíbulo, salón, pie de la escalera y arriba
      const V = { x: KEEPS[0].x, z: KEEPS[0].z + 3, yaw: 0 }, y0 = terrain.heightAt(V.x, V.z);
      putAt(V, 0, 52);
      const H = manor.HALL, st = manor.hall.stair;
      res.ventureHall = await walkIn(V, [[0, 40], [0, 34], [0, 27], [0, 20]], y0);
      res.ventureStair = await walkIn(V, [[st.u1 + 1, 12], [st.u0 + 0.5, 11.6], [H.u0 + 2, 12], [H.u0 + 2, 22]], y0);
      res.vpos = [+(p.ctl.position.x - V.x).toFixed(1), +(p.ctl.position.z - V.z).toFixed(1)]; res.st = st;
      // un torreón sin torre al frente (Lekal) y la alta (Hasting)
      res.keepWalk = {};
      for (const name of ['Lekal', 'Hasting']) {
        const k = KEEPS.find((q) => q.house === name), h = landmarks.halls.find((q) => q.house === name);
        const L = h.stair, hallLen = L.u1 - L.u0;
        putAt(k, 0, 18 + 40);
        const ky0 = h.y;
        const inside = await walkIn(k, [[0, 30], [0, 16]], ky0);
        const up = await walkIn(k, [[(L.v0 + L.v1) / 2, L.u1 + 1], [(L.v0 + L.v1) / 2, L.u0 + 0.3], [(L.v0 + L.v1) / 2, L.u0 - 2], [0, L.u0 - 2]], ky0);
        res.keepWalk[name] = { inside, up, by: h.balconyY, st: h.stair, at: [+(p.ctl.position.x - k.x).toFixed(1), +(p.ctl.position.z - k.z).toFixed(1)] };
      }
      return res;
    }, KEEPS);
  } finally {
    await lab.close();
  }
  const v = r.venture;
  t('Venture: el salón es varias veces más largo que ancho y de cuatro pisos de alto', (r.venture.hall.u1 - r.venture.hall.u0) / (r.venture.hall.v1 - r.venture.hall.v0) >= 3 && r.venture.balconyY > 0, JSON.stringify(r.venture.hall));
  t('Venture: pilares con animales, galería con mesas, estandartes y faroles azules', v.pillars >= 10 && v.tables >= 6 && v.banners >= 6 && v.lamps >= 4, `${v.pillars}/${v.tables}/${v.banners}/${v.lamps}`);
  t('Venture: se entra por la puerta principal y el vestíbulo al salón (a nivel del piso)', Math.abs(r.ventureHall - 2.4) < 0.7, `${r.ventureHall}`);
  t('Venture: la escalera sube al balcón corrido', r.ventureStair > r.venture.balconyY - 3.5, `${r.ventureStair} (balcón ${r.venture.balconyY.toFixed(1)}) en ${r.vpos} ${JSON.stringify(r.stuck)}`);
  t('hay un salón en cada uno de los nueve torreones', r.keeps.length === 9 && r.keeps.every((k) => k.pillars >= 4 && k.lamps >= 2 && k.by > 5), JSON.stringify(r.keeps.map((k) => k.house + k.pillars)));
  for (const [n, w] of Object.entries(r.keepWalk)) {
    t(`${n}: se entra por el portal y la escalera sube al balcón`, w.inside < 1 && w.up > w.by - 3.5, JSON.stringify(w));
  }
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await hallsCheck()) ? 0 : 1);
