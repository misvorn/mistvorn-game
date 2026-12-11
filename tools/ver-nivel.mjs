// F35: captures of a level as it starts in each station, to look at it.  npm run build && node tools/ver-nivel.mjs acero [max]
import { fileURLToPath } from 'node:url';
import { openLab, outDir } from './lab.mjs';
const [id, power = 'min'] = process.argv.slice(2), dir = fileURLToPath(outDir('niveles')), lab = await openLab({ width: 1280, height: 720 });
try {
  const page = await lab.open(`?capture&debug&sala=${id.includes('-') ? id : `metal-${id}`}&poder=${power}`);
  const n = await page.evaluate(() => window.game.stage?.def.stations.length ?? 0);
  if (!n) throw new Error(`no abrió ${id}`);
  for (let i = 0; i < n; i++) {
    const info = await page.evaluate(async (k) => { const { stage, player } = window.game; stage.go(k); await window.lab.step(1 / 60, 75); return { p: player.ctl.position.toArray().map((v) => +v.toFixed(1)), foes: stage.foes.length }; }, i);
    await page.screenshot({ path: `${dir}${id}-${i + 1}.png` });
    console.log(i + 1, JSON.stringify(info));
  }
  console.log('errores:', [...new Set(lab.errors)].slice(0, 5));
} finally { await lab.close(); }
