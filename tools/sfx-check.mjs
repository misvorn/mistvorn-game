// F12: cada archivo de los bancos de sonido (src/audio/sfx.js) existe en public/audio/, no está vacío y tiene su licencia.
// Uso: node tools/sfx-check.mjs (no abre navegador).
import { existsSync, readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { BANKS } from '../src/audio/sfx.js';

export async function sfxCheck() {
  const fails = [];
  const t = (name, ok) => { console.log(`${ok ? '  ok   ' : '  falla'} ${name}`); if (!ok) fails.push(name); };
  const lic = readFileSync('public/audio/LICENCIAS.md', 'utf8');
  for (const [name, [list]] of Object.entries(BANKS)) {
    const bad = list.filter((f) => !existsSync(`public/audio/${f}`) || statSync(`public/audio/${f}`).size < 1000);
    t(`${name}: ${list.length} archivos`, list.length > 0 && !bad.length);
    if (bad.length) console.log('    faltan:', bad.join(', '));
  }
  t('licencias (Kenney, CC0)', /Kenney/.test(lic) && /CC0/.test(lic));
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await sfxCheck()) ? 0 : 1);
