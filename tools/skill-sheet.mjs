// See each power's gesture on Vin: one row per skill, six moments from the start to the end of it, front-side view.
//   npm run build && node tools/skill-sheet.mjs [regex]   ->  out/sheets/skills-N.png
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';
import { SKILLS } from '../src/character/gestures.js';

const only = new RegExp(process.argv[2] ?? '.');
const ids = Object.keys(SKILLS).filter((id) => only.test(id));
const lab = await openLab({ width: 300, height: 300 });
try {
  const page = await lab.open('?q=low&capture&debug&skin=vin&en=-10,160');
  await page.waitForFunction(() => window.game.player.skin.ready);
  await page.evaluate(() => { window.game.renderer.domElement.id = 'view'; });
  await page.addStyleTag({ content: 'body > :not(#view) { display: none !important }' });
  await page.evaluate(() => {
    const p = window.game.player, base = p.view.bind(p);
    p.look.set(0, 0, 0);
    p.view = (cam, dt) => { base(cam, dt); const b = p.ctl.position; cam.position.set(b.x + 2, b.y + 1.5, b.z - 2.2); cam.lookAt(b.x, b.y + 0.9, b.z); };
    p.drive = { x: 0, y: 0 };
  });
  const rows = [];
  for (const id of ids) {
    const has = await page.evaluate(async (id) => {
      const p = window.game.player;
      await window.lab.step(1 / 60, 90);
      const at = p.ctl.position.clone(); at.z -= 6; at.y += 1.3;
      return p.skill(id, at);
    }, id);
    if (!has) continue;
    const frames = [], seen = new Set();
    for (let i = 0; i < 6; i++) {
      seen.add(await page.evaluate(async () => { await window.lab.step(1 / 60, 13); return window.game.player.skin.move.replace(/#\d+/, ''); }));
      frames.push((await page.screenshot()).toString('base64'));
    }
    rows.push({ id, frames, seen: [...seen].join(' > ') });
  }
  const pages = Math.ceil(rows.length / 6);
  for (let n = 0; n < pages; n++) {
    const part = rows.slice(n * 6, n * 6 + 6);
    await page.setViewportSize({ width: 1320, height: 220 * part.length });
    await page.setContent(`<body style="margin:0;background:#222;font:13px sans-serif">${part.map((r) => `<div style="display:flex;position:relative">${r.frames
      .map((f) => `<img width="220" src="data:image/png;base64,${f}">`).join('')}<b style="position:absolute;left:4px;top:4px;color:#fff;background:#000b;padding:1px 5px">${r.id} · ${r.seen}</b></div>`).join('')}</body>`);
    writeFileSync(fileURLToPath(new URL(`skills-${n + 1}.png`, outDir('sheets'))), await page.screenshot());
  }
  console.log(`${rows.length} gestos en ${pages} hojas`, lab.errors.slice(0, 5));
} finally { await lab.close(); }
