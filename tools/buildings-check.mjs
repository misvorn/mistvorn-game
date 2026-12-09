// Edificios que se recorren (W27): el taller de Clubs (entrar, bajar al sótano y salir), el torreón Venture, un torreón del kit
// (L63: el jardín se entra, la nave choca) y la aldea del sur. En el navegador:
// un jugador camina por puntos del mundo y se mide dónde queda. Uso: node tools/buildings-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { KEEPS } from '../src/world/places.js';
import { CENTER as VILLAGE } from '../src/world/village.js';

/** Corre `route` ([[x, z], ...] del mundo) con el jugador que arranca en `start`; devuelve la altura sobre el terreno en cada punto. */
async function walkRoute(lab, start, route) {
  const page = await lab.open(`?q=low&capture&debug&en=${start.join(',')}`);
  try {
    return await page.evaluate(async (route) => {
      const { player: p } = window.game, out = [];
      await window.lab.step(1 / 60, 30);
      for (const [x, z] of route) {
        for (let i = 0; i < 900; i++) {
          const dx = x - p.ctl.position.x, dz = z - p.ctl.position.z;
          if (Math.hypot(dx, dz) < 0.8) break;
          p.look.set(0, Math.atan2(-dx, -dz), 0);
          p.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: false };
          await window.lab.step(1 / 60, 1);
        }
        out.push({ x: +p.ctl.position.x.toFixed(1), z: +p.ctl.position.z.toFixed(1), y: +p.ctl.position.y.toFixed(2) });
      }
      p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
      return out;
    }, route);
  } finally { await page.close(); }
}

export async function buildingsCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  try {
    // taller (-84, 42, L63), de cara al norte: la puerta está en z = 33; la escalera, a x = -86,8, de z = 43 a 47,7
    const T = (x, z) => [x - 24, z - 147.5];   // (los puntos de antes, en el lugar nuevo)
    const base = (await walkRoute(lab, T(-60, 170), [T(-60, 170)]))[0].y;
    const r = await walkRoute(lab, T(-60, 170), [[-60, 179], [-62, 184], [-62.8, 189.5], [-62.8, 193], [-62.8, 195.6], [-60, 197], [-62.8, 193], [-62.8, 189.5], [-62, 184], [-60, 179], [-60, 172]].map(([x, z]) => T(x, z)));
    t('el taller: se entra por la puerta (queda a la altura del suelo)', Math.abs(r[2].y - base) < 0.4 && r[2].z > 183 - 147.5, JSON.stringify(r[2]));
    t('el taller: se baja al sótano por la escalera (2,75 m)', r[5].y < base - 2.4, `${(r[5].y - base).toFixed(2)} m`);
    t('el taller: se sube y se sale', r[7].y > base - 0.4 && r[10].z < 175 - 147.5 && Math.abs(r[10].y - base) < 0.4, JSON.stringify(r[10]));
    // torreón Venture (KEEPS[0], L63): rampa al sur, puerta principal, gran salón, arco al patio (los puntos, relativos a él)
    const V = (x, z) => [x + 222 + KEEPS[0].x, z + 280 + KEEPS[0].z];
    const mb = (await walkRoute(lab, V(-222, -215), [V(-222, -215)]))[0].y;
    const m = await walkRoute(lab, V(-222, -215), [[-222, -225], [-222, -238], [-222, -250], [-222, -262], [-222, -273], [-216, -283]].map(([x, z]) => V(x, z)));
    t('Venture: se sube por la rampa y se entra por la puerta principal', m[2].y > mb + 2 && m[2].z < -246 + 216, JSON.stringify(m[2]));
    t('Venture: se cruza el gran salón y el arco hasta el patio', m[5].z < -276 + 216 && Math.abs(m[5].y - m[2].y) < 0.5, JSON.stringify(m[5]));
    // torreón Tekiel (L63), el frente al este: se entra al jardín por el portón y a la nave (el salón de baile, L65) por el portal
    const tk = KEEPS.find((q) => q.house === 'Tekiel'), k = await walkRoute(lab, [tk.x + 40, tk.z], [[tk.x, tk.z]]);
    t('un torreón: se pasa el portón del jardín y el portal hasta el salón de baile', Math.abs(k[0].x - tk.x) < 4, JSON.stringify(k[0]));
    // aldea del sur (village.js CENTER): por la puerta norte hasta la plaza (los puntos, relativos al centro)
    const A = (x, z) => [x + VILLAGE[0] + 20, z + VILLAGE[1] - 715];
    const v = await walkRoute(lab, A(-20, 560), [[-20, 590], [-20, 640], [-30, 690], [-40, 700]].map(([x, z]) => A(x, z)));
    t('la aldea: se pasa la puerta norte y se llega a la plaza', v[2].z > A(0, 680)[1] && v[3].z > A(0, 690)[1], JSON.stringify(v[3]));
  } finally { await lab.close(); }
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await buildingsCheck()) ? 0 : 1);
