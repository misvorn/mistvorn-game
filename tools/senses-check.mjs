// Peltre, estaño, bronce y cobre (W20): en el juego sin pantalla, con la gente de prueba del patio. Mide cuánto corre con peltre, la resaca,
// que el estaño aparte la niebla y perciba a la gente, que el bronce sienta a quien quema y que el cobre lo tape.
// Uso: node tools/senses-check.mjs (después de npm run build). Escribe out/senses/senses.json y una captura.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function sensesCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&hora=noche');
    r = await page.evaluate(async () => {
      const { player: p, metals, senses, terrain, camera, scene, progress } = window.game, res = {}, DT = 1 / 60;
      progress.skills.tin_ear = 1;   // (L34: ver gente con el estaño es la pasiva Oído agudo)
      const step = (n = 1) => window.lab.step(DT, n);
      const put = async (x, z) => {
        metals.stopAll();
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.15, 0, 0);
        await step(40);
      };
      const topSpeed = async (burn, flare) => {
        await put(0, 90);
        if (burn) metals.toggleBurn('pewter');
        if (flare) metals.toggleFlare('pewter');
        p.drive.y = 1;
        let v = 0;
        for (let i = 0; i < 150; i++) { await step(); v = Math.max(v, Math.hypot(p.ctl.velocity.x, p.ctl.velocity.z)); }
        return { v, fov: camera.fov };
      };
      res.run = await topSpeed(false, false);
      res.burn = await topSpeed(true, false);
      res.flare = await topSpeed(true, true);
      metals.reserve.pewter = 0.05; await step(10);
      res.drag = { left: senses.drag, speed: p.ctl.boost.speed, jump: p.ctl.boost.jump };
      metals.refill('pewter', 100); metals.toggleBurn('pewter');
      res.drag.locked = !metals.isBurning('pewter');

      await put(-5, 40);
      const fog0 = scene.fog.density;
      res.blind = senses.seen.length;
      metals.toggleBurn('tin'); await step(90);
      res.tin = { fog0, fog: scene.fog.density, seen: senses.seen.length, through: senses.seen.filter((s) => s.through).length };
      metals.toggleBurn('bronze'); await step(60);
      res.bronze = { felt: senses.felt.map((x) => x.burning.join()), pulses: senses.pulses };
      await step(6);
      return res;
    });
    await page.screenshot({ path: fileURLToPath(new URL('senses.png', outDir('senses'))) });
    r.copper = await page.evaluate(async () => {
      const { metals, senses, scene } = window.game;
      metals.toggleBurn('copper'); await window.lab.step(1 / 60, 5);
      const covered = senses.felt.length;
      await window.lab.step(1 / 60, 1);
      metals.stopAll(); await window.lab.step(1 / 60, 150);
      return { covered, off: senses.felt.length, fog: scene.fog.density };
    });
    t('peltre: quemando corre 1,6 veces', Math.abs(r.burn.v / r.run.v - 1.6) < 0.05);
    t('peltre: avivando corre 2,2 veces', Math.abs(r.flare.v / r.run.v - 2.2) < 0.07);
    t('peltre: abre el FOV', r.flare.fov > r.run.fov + 8);
    t('resaca al vaciarse avivando: lento, salta menos y no enciende', r.drag.left > 14 && r.drag.speed === 0.6 && r.drag.jump === 0.7 && r.drag.locked);
    t('sin estaño no percibe a nadie', r.blind === 0);
    t('estaño: aparta la niebla', r.tin.fog < r.tin.fog0 * 0.7);
    t('estaño: percibe a la gente, alguna tras una pared', r.tin.seen >= 2 && r.tin.through >= 1);
    t('bronce: siente al de peltre y al de acero, no al Humeador', r.bronze.felt.join('|') === 'pewter|steel,iron' && r.bronze.pulses >= 2);
    t('cobre propio: la nube tapa a los cercanos', r.copper.covered < r.bronze.felt.length);
    t('apagado: no siente y vuelve la niebla', r.copper.off === 0 && Math.abs(r.copper.fog - r.tin.fog0) < 1e-6);
    t('sin errores en la página', lab.errors.length === 0);
  } finally {
    await lab.close();
  }
  writeFileSync(new URL('senses.json', outDir('senses')), JSON.stringify(r, null, 2));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  FALLA: ${f}`);
  if (lab.errors.length) console.log(lab.errors.join('\n'));
  console.log(`sentidos: ${fails.length ? 'FALLA' : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await sensesCheck() ? 0 : 1);
