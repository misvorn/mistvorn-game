// Salas de práctica (?sala=): cada una carga sin errores, el jugador entra parado y suelto, y lo propio de la sala anda
// (blancos, guardias, pared demasiado alta, borde para colgarse, cajas en su lugar).
// Uso: node tools/rooms-check.mjs (después de npm run build). Deja una captura de cada sala en out/rooms/.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const IDS = ['hierro', 'acero', 'detectar', 'sigilo', 'parkour', 'lanzamiento', 'balanceo', 'vuelo'];

export async function roomsCheck() {
  const lab = await openLab(), fails = [], res = {}, dir = outDir('rooms');
  const t = (name, ok) => { console.log(`${ok ? '  ok   ' : '  falla'} ${name}`); if (!ok) fails.push(name); };
  try {
    for (const id of IDS) {
      const page = await lab.open(`?q=low&capture&debug&sala=${id}`);
      res[id] = await page.evaluate(async (id) => {
        const { player: p, room, registry, metals, coins, camera, people, pieces } = window.game, DT = 1 / 60;
        const V = camera.position.constructor;
        const step = (n = 1) => window.lab.step(DT, n);
        const drive = (o = {}) => { p.drive = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false, ...o }; };
        const put = async (x, z, yaw = 0) => { p.ctl.position.set(x, 0.05, z); p.ctl.velocity.set(0, 0, 0); drive(); p.look.set(-0.1, yaw, 0); await step(30); };
        drive();
        await step(240);
        const out = { y: +p.ctl.position.y.toFixed(3), inside: +p.ctl.inside().toFixed(3), anchors: registry.list('fixed').length, people: people.length,
          crates: room.crates.length, sunk: room.crates.filter((c) => c.position.y < 0.1).length, physics: !!pieces, burning: metals.burningMetals().join(',') };
        if (id === 'lanzamiento') {
          await put(-3, 11);
          const aim = room.targets[0].at;
          for (let i = 0; i < 4; i++) { const d = aim.clone().sub(camera.position); p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0); await step(); }
          coins.throw(); await step(60);
          out.hits = room.state.hits;
        }
        if (id === 'sigilo') {
          await put(0, 10); await step(60);
          out.safe = room.state.alert === 0 && room.state.caught === 0;
          const g = room.guards[0];
          for (let i = 0; i < 150 && !room.state.caught; i++) {
            const at = g.person.position.clone().addScaledVector(g.facing, 4);
            p.ctl.position.set(at.x, 0.05, at.z); p.ctl.velocity.set(0, 0, 0); await step();
          }
          out.caught = room.state.caught; out.back = +p.ctl.position.distanceTo(new V(0, 0, 10)).toFixed(2);
          await put(0, -46); out.arrived = room.state.arrived;
        }
        if (id === 'parkour') {
          await put(7, -18); drive({ y: 1, sprint: true });
          out.slipped = false; out.top = 0;
          for (let i = 0; i < 150; i++) { await step(); out.slipped ||= p.ctl.slip != null; out.top = Math.max(out.top, +p.ctl.position.y.toFixed(2)); }
          await put(18, -5.4); drive({ y: 1, jump: true }); await step(); drive({ y: 1 });
          for (let i = 0; i < 100 && !p.ctl.hanging; i++) await step();
          out.hung = p.ctl.hanging;
        }
        await put(0, 10);
        p.look.set(-0.2, 0, 0); await step(40);
        return out;
      }, id);
      await page.screenshot({ path: fileURLToPath(new URL(`${id}.png`, dir)) });
      await page.close();
      const r = res[id];
      t(`${id}: entra parado en el piso y sin meterse en nada`, Math.abs(r.y) < 0.05 && r.inside < 0.01);
      if (r.crates) t(`${id}: las cajas quedan apoyadas`, r.sunk === 0);
    }
    t('hierro, balanceo y vuelo tienen anclas', ['hierro', 'balanceo', 'vuelo'].every((id) => res[id].anchors >= 8));
    t('detectar enemigos: gente quemando metales, con estaño y bronce encendidos', res.detectar.people >= 6 && res.detectar.burning.split(',').sort().join() === 'bronze,tin');
    t('lanzamiento: la moneda prende el blanco', res.lanzamiento.hits === 1);
    t('sigilo: en la entrada nadie te ve; delante de un guardia te descubren y volvés', res.sigilo.safe && res.sigilo.caught === 1 && res.sigilo.back < 1);
    t('sigilo: llegar al aro cuenta', res.sigilo.arrived === 1);
    t('parkour: la pared demasiado alta no se trepa, resbala', res.parkour.slipped && res.parkour.top < 4);
    t('parkour: del borde largo se cuelga', res.parkour.hung);
    const page = await lab.open('?q=low&debug&sala=hierro');
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Salas', exact: true }).click();   // (L57: las salas tienen su pestaña)
    await page.screenshot({ path: fileURLToPath(new URL('menu.png', dir)) });
    await page.getByRole('button', { name: 'Parkour', exact: true }).click();
    await page.waitForURL(/sala=parkour/); await page.waitForFunction(() => window.game?.room?.id === 'parkour');
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Salas', exact: true }).click();
    await page.getByRole('button', { name: 'Luthadel', exact: true }).click();
    await page.waitForFunction(() => window.game && !window.game.room && window.game.terrain);
    t('Escape → Salas de práctica: cambia de sala y vuelve a Luthadel', true);
    await page.close();
    const test = await lab.open('?q=low&debug&test=balanceo&sala=balanceo');
    await test.waitForFunction(() => window.game);
    t('la prueba Balanceo del panel P abre la sala, con el hierro encendido', await test.evaluate(() => window.game.room?.id === 'balanceo' && window.game.metals.burningMetals().join() === 'iron'));
    await test.close();
    t('sin errores en la página', lab.errors.length === 0);
  } finally {
    await lab.close();
  }
  writeFileSync(new URL('rooms.json', dir), JSON.stringify({ res, errors: lab.errors, fails }, null, 2));
  if (fails.length) console.log(JSON.stringify(res), lab.errors.slice(0, 5));
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await roomsCheck()) ? 0 : 1);
