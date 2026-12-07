// El cinturón de frascos (G6) sobre Vin: de costado, de frente y de espaldas, con 3, 2 y 0 frascos, el trago (sin efecto
// todavía, G11) y el inventario con sus iconos. Uso: node tools/belt-sheet.mjs (después de npm run build). Deja out/frascos/*.png.
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const lab = await openLab({ width: 640, height: 720 }), dir = outDir('frascos');
try {
  const page = await lab.open('?q=low&capture&debug&skin=vin&en=-10,74');
  await page.waitForFunction(() => window.game?.player.skin.belt);
  const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, dir)) });
  for (const [view, yaw] of [['costado', 0], ['frente', Math.PI / 2], ['espalda', -Math.PI / 2]]) {
    for (const n of [3, 2, 0]) {
      await page.evaluate(async ({ yaw, n }) => {
        const g = window.game, p = g.player;
        p.drive = { x: 0, y: 0 };
        p.look.set(-0.25, 1.4 + yaw, 0);
        g.vials.charges = n;
        await window.lab.step(1 / 60, 20);
      }, { yaw, n });
      await shot(`${view}_${n}`);
    }
  }
  await page.evaluate(async () => { const g = window.game; g.vials.fill(); g.player.look.set(-0.1, 1.4 + Math.PI / 2, 0); g.vials.drink(); await window.lab.step(1 / 60, 30); });
  for (const k of [0, 1, 2]) { await shot(`trago_${k}`); await page.evaluate(() => window.lab.step(1 / 60, 12)); }
  // los iconos del inventario (I), con los otros dos frascos en la mochila
  await page.setViewportSize({ width: 1000, height: 600 });
  await page.evaluate(() => { const inv = window.game.inventory; inv.bag.push('wooden_vials', 'large_vials'); inv.toggle(true); });
  await shot('inventario');
} finally { await lab.close(); }
