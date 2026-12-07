// Los VFX del acero y el hierro (G4) en el juego, para revisarlos a ojo: empujar y tirar de un farol, una moneda contra
// la pared (llega al instante) y una tirada lejos (vuela). Cuadros a los 2, 6, 10, 15, 21 y 30 pasos de 1/60 s.
// Uso: node tools/vfx-sheet.mjs (después de npm run build). Deja out/vfx/*.png.
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const FRAMES = [2, 6, 10, 13, 16, 21, 30];
const lab = await openLab({ width: 960, height: 540 }), dir = outDir('vfx');
try {
  const page = await lab.open('?q=low&capture&debug&skin=vin');
  await page.waitForFunction(() => window.game?.player.skin.ready);
  for (const name of ['empujar', 'tirar', 'moneda-cerca', 'moneda-lejos']) {
    await page.evaluate(async (name) => {
      const { player: p, coins, registry, terrain, camera, metals, steel } = window.game, step = (n) => window.lab.step(1 / 60, n);
      const put = async (x, z) => {
        steel.release('push'); steel.release('pull'); metals.stopAll(); coins.collect();
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.2, 0, 0);
        await step(40);
      };
      const aimAt = async (pt) => {
        for (let i = 0; i < 4; i++) {
          const d = pt.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
      };
      const F = registry.list('fixed').find((i) => Math.abs(i.position.x - 6) < 0.1 && Math.abs(i.position.z - 52) < 0.1);
      if (name === 'empujar' || name === 'tirar') {
        await put(6, name === 'empujar' ? 60 : 64);
        metals.toggleBurn(name === 'empujar' ? 'steel' : 'iron'); await step(2);
        await aimAt(F.position);
        steel.press(name === 'empujar' ? 'push' : 'pull');
      } else {
        await put(-5, 38);
        metals.toggleBurn('steel'); await step(2);
        p.look.set(name === 'moneda-cerca' ? 0 : 0.12, name === 'moneda-cerca' ? 0 : 2.6, 0); await step(3);
        window.thrown = coins.throw();
      }
    }, name);
    let at = 0;
    for (const f of FRAMES) {
      await page.evaluate((n) => window.lab.step(1 / 60, n), f - at);
      at = f;
      await page.screenshot({ path: fileURLToPath(new URL(`${name}_${String(f).padStart(2, '0')}.png`, dir)) });
      console.log(name, f, await page.evaluate(() => ({ vivos: window.game.vfx.live, aire: window.game.post.air.active,
        moneda: window.thrown?.state })));
    }
  }
} finally { await lab.close(); }
