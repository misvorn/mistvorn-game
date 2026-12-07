// Una captura de cada pantalla, con el reloj avanzado a mano (?capture): salen iguales cada vez.
// Uso: node tools/screens.mjs [nombre...]   (sin nombres, todas). Escribe out/screens/<nombre>.png.
// Cada tarea que suma algo que se ve suma su captura a SHOTS.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export const SHOTS = [
  { name: 'inicio', query: '?q=high', steps: 60 },
  { name: 'noche', query: '?q=high&hora=noche&bruma=0', steps: 60 },
  { name: 'bruma', query: '?q=high&hora=noche&niebla=mucha', steps: 60 },
  { name: 'ceniza', query: '?q=high&clima=ceniza', steps: 60 },
  { name: 'lluvia', query: '?q=high&clima=lluvia', steps: 60 },
  { name: 'rio', query: '?q=high&cam=245,32,5,205,15', steps: 60 },
  { name: 'monigote', query: '?q=high&demo=monigote', steps: 400 },   // (corriendo)
  { name: 'casas', query: '?q=high&en=-22,50&niebla=ninguna&bruma=0', steps: 60 },
  { name: 'casas-noche', query: '?q=high&en=-22,50&hora=noche&niebla=ninguna', steps: 60 },
  { name: 'ciudad', query: '?q=high&cam=-20,250,90,-20,60&niebla=ninguna&bruma=0', steps: 90 },   // (desde el aire, mirando al norte)
  { name: 'calle-skaa', query: '?q=high&en=-100,172&niebla=ninguna&bruma=0', steps: 90 },
  { name: 'avenida', query: '?q=high&en=-150,-61&hora=noche&niebla=poca', steps: 90 },
  { name: 'zonas-metal', query: '?q=high&en=27,40&niebla=ninguna&bruma=0', steps: 240 },   // (la reja, el pórtico y el carro, ya asentados)
  { name: 'barra', query: '?q=high&progreso&niebla=ninguna&bruma=0', steps: 60 },   // L16: la barra inferior
];

export async function screens(names = []) {
  const lab = await openLab(), dir = outDir('screens'), shots = SHOTS.filter((s) => !names.length || names.includes(s.name));
  try {
    for (const s of shots) {
      const page = await lab.open(`${s.query}&capture&debug`);
      await page.evaluate((n) => window.lab.step(1 / 60, n), s.steps);
      await page.screenshot({ path: fileURLToPath(new URL(`${s.name}.png`, dir)) });
      console.log(`captura: out/screens/${s.name}.png`);
      await page.close();
    }
  } finally { await lab.close(); }
  for (const e of lab.errors) console.log(`ERROR en la página: ${e}`);
  return lab.errors.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await screens(process.argv.slice(2))) ? 0 : 1);
