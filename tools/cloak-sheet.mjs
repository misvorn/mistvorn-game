// La capa de bruma (G5) sobre Vin: cuadros quieta, caminando, corriendo, esprintando y agachada, de costado y de
// frente, para revisarla a ojo. "arranque": quieta y de golpe a correr, cuadros a los 5, 10 y 15 pasos (ahí volaba).
// "caer": soltada a 50 m, cuadros a unos 12-14 m/s; "subir": lanzada para arriba a 22 m/s (ahí se estiraban como varas).
// Uso: node tools/cloak-sheet.mjs (después de npm run build). Deja out/capa/*.png.
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';

const CASES = [
  ['quieta', {}], ['arranque', { x: 1 }, { early: true }], ['caminar', { x: 1, walk: true }], ['correr', { x: 1 }], ['esprintar', { x: 1, sprint: true }],
  ['agachada', { x: 1, crouch: true }], ['caer', {}, { lift: 50, wait: 70 }], ['subir', {}, { lift: 0.5, vy: 22, wait: 4, every: 5 }],
];
const lab = await openLab({ width: 640, height: 720 }), dir = outDir('capa');
try {
  const page = await lab.open('?q=low&capture&debug&skin=vin&capa&en=-10,74');
  await page.waitForFunction(() => window.game?.player.skin.ready);
  await page.waitForFunction(() => { let n = 0; window.game.scene.traverse((o) => { if (o.isSkinnedMesh) n++; }); return n >= 2; });
  for (const [name, input, opt = {}] of CASES) {
    for (const [view, yaw] of [['costado', 0], ['frente', Math.PI / 2]]) {
      // de costado: se mueve hacia la derecha de la cámara; de frente: la cámara gira a mirarla de cara
      await page.evaluate(async ({ input, yaw, opt }) => {
        const p = window.game.player;
        window.groundY ??= p.ctl.position.y;
        p.ctl.position.set(-10, window.groundY, 74); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false, ...input };
        p.look.set(-0.1, 1.4 + yaw, 0);
        if (yaw) p.drive = { ...p.drive, x: 0, y: input.x ? -1 : 0 };
        const go = p.drive;
        if (opt.early) p.drive = { ...go, x: 0, y: 0 };
        await window.lab.step(1 / 60, 50);
        p.drive = go;
        if (opt.lift) p.ctl.position.y += opt.lift;
        if (opt.vy) p.ctl.velocity.y = opt.vy;
        if (opt.wait) await window.lab.step(1 / 60, opt.wait);
      }, { input, yaw, opt });
      for (const k of [0, 1, 2]) {
        await page.evaluate((n) => window.lab.step(1 / 60, n), opt.every ?? (opt.early ? 5 : 7));
        await page.screenshot({ path: fileURLToPath(new URL(`${name}_${view}_${k}.png`, dir)) });
        if (opt.lift && k === 2) console.log(name, view, 'vy', await page.evaluate(() => window.game.player.ctl.velocity.y.toFixed(1)));
      }
    }
  }
} finally { await lab.close(); }
