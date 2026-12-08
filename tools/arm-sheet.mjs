// Close-ups of the arms: one power per row at three moments, from the front and from her left, big enough to see a joint.
//   npm run build && node tools/arm-sheet.mjs <regex> [fraction,fraction,...]   ->  out/sheets/arms-N.png
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';
import { SKILLS } from '../src/character/gestures.js';

const ids = Object.keys(SKILLS).filter((id) => new RegExp(process.argv[2] ?? '.').test(id));
const lab = await openLab({ width: 480, height: 480 });
try {
  const page = await lab.open('?q=low&capture&debug&skin=vin&en=-10,160&soldados=0');
  await page.waitForFunction(() => window.game.player.skin.ready);
  await page.evaluate(() => { window.game.renderer.domElement.id = 'view'; });
  await page.addStyleTag({ content: 'body > :not(#view) { display: none !important }' });
  await page.evaluate(() => {
    const p = window.game.player, base = p.view.bind(p);
    p.look.set(0, 0, 0);
    p.drive = { x: 0, y: 0 };
    window.side = [0, -1.25];
    p.view = (cam, dt) => {
      base(cam, dt);
      const b = p.ctl.position;
      cam.position.set(b.x + window.side[0], b.y + 1.35, b.z + window.side[1]);
      cam.lookAt(b.x, b.y + 1.2, b.z);
    };
  });
  const rows = [];
  for (const id of ids) {
    const s = SKILLS[id], shots = [];
    for (const side of [[0, -1.25], [-1.25, -0.15]]) {
      for (const fraction of (process.argv[3] ?? '0.25,0.5,0.7').split(',').map(Number)) {
        await page.evaluate(async ([id, side, frames]) => {
          const p = window.game.player;
          window.side = side;
          await window.lab.step(1 / 60, 150);
          const at = p.ctl.position.clone(); at.z -= 6; at.y += 1.3;
          p.skill(id, at);
          if (id === 'pewter_charge') p.ctl.charge({ x: 0, z: -1 }, 19, 0.4);
          await window.lab.step(1 / 60, frames);
        }, [id, side, Math.max(Math.round(s.dur * 60 * fraction), 1)]);
        shots.push((await page.screenshot()).toString('base64'));
      }
    }
    rows.push({ id, shots });
  }
  for (let n = 0; n * 4 < rows.length; n++) {
    const part = rows.slice(n * 4, n * 4 + 4);
    await page.setViewportSize({ width: 1800, height: 300 * part.length });
    await page.setContent(`<body style="margin:0;background:#222;font:14px sans-serif">${part.map((r) => `<div style="display:flex;position:relative">${r.shots
      .map((f) => `<img width="300" src="data:image/png;base64,${f}">`).join('')}<b style="position:absolute;left:4px;top:4px;color:#fff;background:#000b;padding:1px 5px">${r.id}</b></div>`).join('')}</body>`);
    writeFileSync(fileURLToPath(new URL(`arms-${n + 1}.png`, outDir('sheets'))), await page.screenshot());
  }
  console.log(`${rows.length} poderes`, lab.errors.slice(0, 5));
} finally { await lab.close(); }
