// El salto que perdona (coyote time y jump buffer), medido en el juego sin pantalla. Uso: node tools/jump-check.mjs
// (después de npm run build). Escribe out/jump/jump.json.
//   coyote: se camina de la plataforma de 2,2 m (x = -9, z 27,5 a 30,5) y se pulsa salto N cuadros después de que los pies
//     dejaron de apoyarse. Vale hasta 0,1 s (COYOTE en controller.js): 17, 67 y 83 ms sí; 133 y 200 ms no.
//   no hay doble salto: después de un salto de coyote, otra pulsación en el aire no vuelve a saltar; tampoco si caíste
//     de un salto (el coyote es solo para caer de un borde).
//   buffer: se salta y se pulsa salto antes de aterrizar. Vale hasta 0,12 s (JUMP_BUFFER): a 60 y 90 ms antes sale
//     al apoyarse; a 200 ms antes no. Una sola pulsación da un solo salto (no repite sin soltar).
//   doble toque (300 ms): dos pulsaciones a 250 ms en el aire no deben dar un salto aéreo (la W-del-doble-salto es otra).
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function jumpCheck() {
  const lab = await openLab(), fails = [];
  let report = {};
  try {
    const page = await lab.open('?q=low&capture&debug');
    report = await page.evaluate(async () => {
      const { player: p, terrain } = window.game, res = { coyote: {}, buffer: {} };
      const step = (n = 1) => window.lab.step(1 / 60, n);
      const drive = (o) => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false, ...o }; };
      const put = async (x, z, dy = 0) => { p.ctl.position.set(x, terrain.heightAt(x, z) + dy, z); p.ctl.velocity.set(0, 0, 0); drive({}); await step(40); for (let i = 0; i < 120 && !p.ctl.onFloor; i++) await step(); await step(15); };
      const vy = () => p.ctl.velocity.y;
      // la velocidad vertical de un salto parado, para reconocerlo (sqrt(2 g h) con h = 1 m)
      res.vyJump = Math.sqrt(2 * 9.8 * 1.0);

      // coyote: n cuadros de aire antes de pulsar
      for (const n of [0, 3, 4, 7, 12]) {
        await put(-9, 29.6, 2.4);
        drive({ y: -1 });
        let left = false;
        for (let i = 0; i < 240 && !left; i++) { await step(); left = !p.ctl.onFloor; }
        await step(n);
        drive({ y: -1, jump: true }); await step();
        const v = vy(); drive({ y: -1 }); await step(2);
        // segunda pulsación en el aire: no tiene que saltar de nuevo
        const v2a = vy(); drive({ y: -1, jump: true }); await step(); drive({ y: -1 });
        res.coyote[n] = { left, ms: Math.round((n + 1) / 60 * 1000), vyTrasPulsar: +v.toFixed(2), saltó: v > 1, vyAntes2: +v2a.toFixed(2), vyDespues2: +vy().toFixed(2), segundoSalto: vy() > v2a };
      }
      // caer de un salto (no de un borde): el coyote no vale
      await put(0, 60); drive({ jump: true }); await step(); drive({}); await step(6);
      const a = vy(); drive({ jump: true }); await step(); drive({});
      res.sinCoyoteTrasSalto = { antes: +a.toFixed(2), despues: +vy().toFixed(2), saltoDeNuevo: vy() > a };

      // buffer: pulsar salto `ms` antes de tocar el piso
      for (const ms of [60, 90, 200]) {
        await put(0, 60); drive({ jump: true }); await step(); drive({});
        let pressed = false, jumps = 0, prev = vy(), landedAt = null;
        for (let k = 0; k < 150; k++) {
          const h = p.ctl.position.y - terrain.heightAt(p.ctl.position.x, p.ctl.position.z);
          if (!pressed && vy() < 0 && h < -vy() * ms / 1000) { drive({ jump: true }); pressed = true; } else drive({});
          await step();
          if (pressed && vy() > 2 && prev <= 2) jumps++;   // (un salto: sube de golpe a más de 2 m/s; aterrizar es llegar a 0)
          if (landedAt == null && p.ctl.onFloor) landedAt = k;
          prev = vy();
        }
        const landed = landedAt != null;
        res.buffer[ms] = { pressed, landed, saltos: jumps };
      }
      // doble toque a 250 ms en el aire, sin buffer ni coyote que valgan: no hay salto aéreo
      await put(0, 60); drive({ jump: true }); await step(); drive({}); await step(10);
      drive({ jump: true }); await step(); drive({}); const before2 = vy(); await step(15);
      drive({ jump: true }); await step(); drive({});
      res.dobleToque = { vy: +vy().toFixed(2), saltoAereo: vy() > Math.max(before2, 0) + 2 };
      // L44: corriendo, saltar y mantener atrás en el aire frena pero no da vuelta el salto
      await put(0, 75); p.look.set(0, 0, 0);
      drive({ y: 1 }); await step(60);
      drive({ y: 1, jump: true }); await step(); drive({ y: -1 });
      const h0 = p.ctl.velocity.clone().setY(0), d0 = h0.clone().normalize();
      for (let i = 0; i < 90 && (i < 3 || !p.ctl.onFloor); i++) await step();
      res.atras = { antes: +h0.length().toFixed(2), alCaer: +p.ctl.velocity.clone().setY(0).dot(d0).toFixed(2) };
      drive({}); await step(20);
      return res;
    });
    const t = (name, ok) => { if (!ok) fails.push(name); };
    for (const n of [0, 3, 4]) t(`coyote: salta a ${report.coyote[n].ms} ms de salir del borde`, report.coyote[n].saltó);
    for (const n of [7, 12]) t(`coyote: no salta a ${report.coyote[n].ms} ms`, !report.coyote[n].saltó);
    for (const n of [0, 3, 4]) t(`coyote: sin segundo salto en el aire (${report.coyote[n].ms} ms)`, !report.coyote[n].segundoSalto);
    t('coyote: no vale al caer de un salto', !report.sinCoyoteTrasSalto.saltoDeNuevo);
    for (const ms of [60, 90]) t(`buffer: salto pulsado ${ms} ms antes sale al aterrizar (uno solo)`, report.buffer[ms].saltos === 1);
    t('buffer: 200 ms antes ya no vale', report.buffer[200].saltos === 0);
    t('doble toque a 250 ms en el aire no da salto aéreo', !report.dobleToque.saltoAereo);
    t(`L44: el salto corriendo no se da vuelta en el aire (${JSON.stringify(report.atras)})`, report.atras.antes > 3 && report.atras.alCaer > report.atras.antes * 0.5);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(fileURLToPath(new URL('jump.json', outDir('jump'))), JSON.stringify({ fails, report }, null, 1));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`salto que perdona: ${fails.length ? `${fails.length} fallas` : 'coyote 0,1 s y buffer 0,12 s OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await jumpCheck()) ? 0 : 1);
