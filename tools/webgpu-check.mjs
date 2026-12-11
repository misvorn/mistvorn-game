// L93: sin WebGPU el juego no arranca y dice qué hacer (?sinwebgpu simula el navegador sin ella); con WebGPU arranca como siempre.
//   npm run build && node tools/webgpu-check.mjs      (in check: `webgpu`)
import { openLab } from './lab.mjs';

export async function webgpuCheck() {
  const lab = await openLab({ width: 960, height: 540 });
  let fails = 0;
  const t = (name, ok, more = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${more ? ` (${more})` : ''}`); if (!ok) fails++; };
  try {
    const page = await lab.raw('?sinwebgpu&sala=metal-acero');
    await page.waitForSelector('.nw', { timeout: 60_000 });
    const info = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 1500));
      const nw = document.querySelector('.nw'), box = nw.getBoundingClientRect();
      return { title: nw.querySelector('h1')?.textContent, reason: nw.querySelector('small')?.textContent, cover: box.width === innerWidth && box.height === innerHeight,
        retry: !!nw.querySelector('button'), started: !!window.lab || !!window.game, hud: !!document.querySelector('.lc, .ch') };
    });
    t('sin WebGPU: pantalla que cubre todo y dice qué hacer', info.title === 'Mistvorn necesita WebGPU' && info.cover && info.retry && !!info.reason, JSON.stringify(info));
    t('sin WebGPU: el juego no arranca', !info.started && !info.hud);
    await page.close();
    const ok = await lab.open('?capture&debug&sala=metal-acero');
    t('con WebGPU: arranca y no hay pantalla', await ok.evaluate(() => !document.querySelector('.nw') && !!window.game));
    await ok.close();
  } finally { await lab.close(); }
  return fails === 0;
}

if (process.argv[1]?.endsWith('webgpu-check.mjs')) process.exit(await webgpuCheck() ? 0 : 1);
