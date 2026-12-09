// Kredik Shaw por fuera y por dentro (W25a y W25b; L62: en su lugar del plano, sin murallas y con el bosque de agujas). Sin
// navegador: la roca (meseta llana, picos de más de 30 m, el desfiladero de la rampa abierto hasta la ciudad), el bosque de
// agujas, los escalones (de menos de 0,3 m, que el controlador sube solo) y la galería. En el navegador: un recorrido a pie
// desde el pie de la rampa por la Gran Entrada, el patio, la puerta del torreón y el salón hasta la galería del primer piso,
// y las varas de hierro, anclas para el acero y el hierro. Uso: node tools/kredik-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { KEEP, PLINTH, gallery, rockHeight, spireForest, stairSteps } from '../src/world/kredik.js';
import { HILL } from '../src/world/places.js';

export async function kredikCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  // la roca
  let peak = 0;
  for (let x = -170; x <= 170; x += 3) for (let z = -120; z <= 130; z += 3) peak = Math.max(peak, rockHeight(x, z));
  t('la meseta es llana, a 8 m de la ciudad', rockHeight(0, 0) === PLINTH && rockHeight(80, -40) === PLINTH && rockHeight(-60, 30) === PLINTH);
  t('picos de más de 30 m alrededor', peak > 30, `${peak.toFixed(0)} m`);
  t('el desfiladero baja a la ciudad por la rampa (llano a los 34 m)', rockHeight(0, 58) === PLINTH && Math.abs(rockHeight(0, 75) - PLINTH / 2) < 0.5 && rockHeight(0, 92) < 0.1);
  t('fuera del desfiladero, al sur, la roca sube (no se entra por ahí)', rockHeight(40, 70) > 10 && rockHeight(-40, 70) > 10, `${rockHeight(40, 70).toFixed(0)} / ${rockHeight(-40, 70).toFixed(0)} m`);
  // el bosque de agujas (L62): decenas de agujas de grosor distinto y varas de hierro, fuera del torreón y del camino
  const f = spireForest(), radii = f.spires.map((q) => q.r);
  t('el bosque de agujas: más de 30 agujas de grosores distintos y 20 varas de hierro', f.spires.length >= 30 && f.rods.length >= 20 && Math.max(...radii) > 2 * Math.min(...radii), `${f.spires.length} agujas, ${f.rods.length} varas`);
  t('ninguna aguja en el camino de la Gran Entrada ni sobre el torreón', [...f.spires, ...f.rods].every((q) => !(Math.abs(q.x) < 8 + q.r && q.z > 0) && !(Math.abs(q.x) < KEEP.x + q.r && q.z > KEEP.z0 - q.r && q.z < KEEP.z1 + q.r)));
  // la escalera y la galería
  const st = stairSteps(), g = gallery();
  t('escalera: escalones de 0,3 m o menos hasta los 7 m', st.every((s, i) => s.top - (i ? st[i - 1].top : 0) <= 0.3) && Math.abs(st[st.length - 1].top - 7) < 0.01, `${st.length} escalones`);
  t('la galería empieza donde termina la escalera y llega al fondo del salón', Math.abs(g.z1 - st[st.length - 1].z0) < 1e-6 && g.z0 < -18 && g.y === 7);
  t('la puerta del torreón deja pasar (8 m de ancho, 7 de alto)', KEEP.door * 2 >= 8 && KEEP.ceiling > 7);

  // el recorrido a pie
  const lab = await openLab();
  let r = null;
  try {
    const page = await lab.open(`?q=low&capture&debug&en=${HILL[0]},${HILL[1] + 95}`);
    r = await page.evaluate(async (HILL) => {
      const { player: p, terrain, registry } = window.game, O = HILL, DT = 1 / 60, res = {};
      const y0 = terrain.heightAt(...O);
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const walk = async (wp, frames = 900) => {
        for (const [x, z] of wp) {
          const wx = O[0] + x, wz = O[1] + z;
          for (let i = 0; i < frames; i++) {
            const dx = wx - p.ctl.position.x, dz = wz - p.ctl.position.z;
            if (Math.hypot(dx, dz) < 1.0) break;
            p.look.set(0, Math.atan2(-dx, -dz), 0);
            p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false };
            await window.lab.step(DT, 1);
          }
        }
        still();
      };
      await window.lab.step(DT, 30);
      await walk([[0, 80], [0, 60], [0, 40], [0, 25], [0, 12], [0, 8], [-10, 8.7], [-18.75, 8.7], [-18.75, 0], [-18.75, -8]]);
      res.fin = { y: +(p.ctl.position.y - y0).toFixed(2), x: +(p.ctl.position.x - O[0]).toFixed(1), z: +(p.ctl.position.z - O[1]).toFixed(1) };
      // las varas de hierro: anclas fijas del registro, arriba de la meseta
      res.varas = registry.near(new p.ctl.position.constructor(O[0], y0 + 30, O[1]), 160).filter((q) => q.label === 'vara de hierro').length;
      return res;
    }, HILL);
  } finally {
    await lab.close();
  }
  t('se recorre: de la rampa por la Gran Entrada, el patio y la puerta, hasta la galería a 7 m sobre el salón', r.fin.y > PLINTH + 6.5, JSON.stringify(r.fin));
  t('las varas de hierro son anclas para el acero y el hierro (tres por vara)', r.varas >= 60, `${r.varas}`);
  // L64: el interior (vitral, pared del Pozo, salas)
  const lab2 = await openLab();
  let q = null;
  try {
    const page = await lab2.open(`?q=low&capture&debug&en=${HILL[0] + 40},${HILL[1] - 8}`);
    q = await page.evaluate(async () => {
      const { player: p, kredik: k, registry } = window.game, ins = k.inside, [ox, oz] = k.origin, P = k.P, DT = 1 / 60, res = {};
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const put = (x, y, z, vx = 0, vy = 0, vz = 0) => { p.ctl.position.set(ox + x, P + y, oz + z); p.ctl.velocity.set(vx, vy, vz); still(); };
      await window.lab.step(DT, 30);
      // vitral: parado no lo rompe (y no lo atravesás); a velocidad, sí
      put(30, 7.5, -8); await window.lab.step(DT, 20);
      res.solid = !ins.vitral.broken; res.v = [];
      put(25, 8, -8, -3, 0, 0); p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false }; p.look.set(0, Math.PI / 2, 0);
      await window.lab.step(DT, 40); still();
      res.walkOk = !ins.vitral.broken && p.ctl.position.x > ox + 22.1;
      put(26, 8, -8); p.ctl.launch(new p.ctl.position.constructor(-22, 1, 0)); for (let i = 0; i < 30; i++) { await window.lab.step(DT, 1); res.v.push(+p.ctl.velocity.x.toFixed(1)); }
      res.broke = ins.vitral.broken; res.shards = ins.shards.length;
      put(26, 8, -8); p.look.set(0, Math.PI / 2, 0); p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false }; await window.lab.step(DT, 90); still();
      res.through = p.ctl.position.x < ox + 21;
      // pared del Pozo: tirón flojo no abre, tirón fuerte sostenido sí
      for (let i = 0; i < 100; i++) ins.pullPanel(1.0, DT);
      res.weak = !ins.panel.open;
      for (let i = 0; i < 100; i++) ins.pullPanel(1.8, DT);
      res.open = ins.panel.open;
      for (let i = 0; i < 200; i++) { window.game.kredik.update(DT, p.ctl.position); }
      // el pasillo baja a la cámara
      put(20, 0.3, -32); p.look.set(0, -Math.PI / 2, 0); p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false };
      for (let i = 0; i < 700 && p.ctl.position.x < ox + 38; i++) await window.lab.step(DT, 1);
      still(); await window.lab.step(DT, 20);
      res.well = { y: +(p.ctl.position.y - P).toFixed(1), x: +(p.ctl.position.x - ox).toFixed(1), room: ins.roomAt(p.ctl.position.x, p.ctl.position.y, p.ctl.position.z) };
      res.rooms = ['Salón del Trono', 'Estudio del Lord Legislador', 'Pasillo del Pozo', 'Cámara del Pozo de la Ascensión', 'Celdas', 'Sala de la cúpula', 'Casita terrisana'].filter((n) => ins.rooms.some((r) => r[0] === n)).length;
      res.lamps = registry.list('fixed').filter((i) => i.label === 'lámpara de hierro').length;
      // a la sala de la cúpula y a la celda de la derecha, a pie
      const go = async (x, z) => { for (let i = 0; i < 500; i++) { const dx = ox + x - p.ctl.position.x, dz = oz + z - p.ctl.position.z; if (Math.hypot(dx, dz) < 1) break; p.look.set(0, Math.atan2(-dx, -dz), 0); p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false }; await window.lab.step(DT, 1); } still(); };
      put(-15, 0.3, -2); await go(-30, -2); await go(-40, -2);
      res.dome = ins.roomAt(p.ctl.position.x, p.ctl.position.y, p.ctl.position.z);
      put(18, 0.3, 6.5); await go(30, 6.5); await go(30, 6.5);
      res.cells = ins.roomAt(p.ctl.position.x, p.ctl.position.y, p.ctl.position.z);
      put(-10.5, 0.3, -20); await go(-10.5, -26); await go(-5, -30);
      res.study = ins.roomAt(p.ctl.position.x, p.ctl.position.y, p.ctl.position.z);
      put(0, 0.3, 80); await window.lab.step(DT, 3); await window.game.kredik.update(DT, p.ctl.position);
      res.auraFar = ins.aura.level; put(0, 0.3, 20); window.game.kredik.update(DT, p.ctl.position); res.auraNear = ins.aura.level;
      return res;
    });
  } finally {
    await lab2.close();
  }
  t('el vitral no se rompe si caminás contra él, y se rompe chocándolo a velocidad', q.solid && q.walkOk && q.broke && q.shards > 20, JSON.stringify([q.solid, q.walkOk, q.broke, q.shards, q.v.slice(0, 12)]));
  t('roto el vitral se pasa por el hueco', q.through);
  t('la pared del Pozo no abre con un tirón flojo y abre con uno fuerte sostenido', q.weak && q.open);
  t('el pasillo del Pozo baja ocho metros hasta la cámara', q.well.y < -7 && q.well.room === 'Cámara del Pozo de la Ascensión', JSON.stringify(q.well));
  t('están las siete salas y las lámparas de hierro del estudio', q.rooms === 7 && q.lamps === 2, `${q.rooms} salas, ${q.lamps} lámparas`);
  t('se camina a la sala de la cúpula, a las celdas y al estudio', q.dome === 'Sala de la cúpula' && q.cells === 'Celdas' && q.study === 'Estudio del Lord Legislador', JSON.stringify([q.dome, q.cells, q.study]));
  t('el aura de aplacamiento: sin efecto a 80 m, fuerte pegado a la colina', q.auraFar < 0.5 && q.auraNear > 0.9, `${q.auraFar.toFixed(2)} / ${q.auraNear.toFixed(2)}`);
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await kredikCheck()) ? 0 : 1);
