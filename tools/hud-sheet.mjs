// La barra (retrato en vivo, G8) y el minimapa con la brújula (G9) de día y de noche, y la viñeta de daño (G7): un
// golpe de 30 y con 12 de vida. Para revisarlos a ojo.
// Uso: node tools/hud-sheet.mjs (después de npm run build). Deja out/hud/*.png.
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const lab = await openLab({ width: 1280, height: 720 }), dir = outDir('hud');
try {
  for (const [name, q] of [['dia', ''], ['noche', '&hora=noche'], ['monigote', '&skin=stick']]) {
    const page = await lab.open(`?q=low&debug${name === 'monigote' ? '' : '&skin=vin'}${q}&en=-10,74`);
    await page.waitForFunction(() => window.game?.player && (window.game.player.skin.ready || !window.game.player.skin.on));
    await page.evaluate(() => window.lab.step(1 / 60, 40));
    await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, dir)) });
    if (name === 'dia') {
      const v = await page.evaluate(async () => {
        const g = window.game, out = {};
        g.vitals.hurt(30); await window.lab.step(1 / 60, 2); out.golpe = g.hurtVignette?.amount;
        await window.lab.step(1 / 60, 60); out.unSegundoDespues = g.hurtVignette?.amount;
        return out;
      });
      console.log('viñeta', JSON.stringify(v));
      await page.evaluate(async () => { const g = window.game; g.vitals.hurt(30); await window.lab.step(1 / 60, 2); });
      await page.screenshot({ path: fileURLToPath(new URL('golpe.png', dir)) });
      const low = await page.evaluate(async () => {
        const g = window.game, seen = [];
        g.vitals.health = 12; for (let i = 0; i < 12; i++) { await window.lab.step(1 / 60, 5); seen.push(g.hurtVignette.amount); }
        return seen;
      });
      console.log('poca vida', JSON.stringify(low));
      await page.screenshot({ path: fileURLToPath(new URL('poca-vida.png', dir)) });
    }
    await page.close();
  }
} finally { await lab.close(); }
