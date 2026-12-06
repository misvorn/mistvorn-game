// Edificios que se recorren (W27): el taller de Clubs (entrar, bajar al sótano y salir), la mansión Venture y la aldea del sur. En el navegador:
// un jugador camina por puntos del mundo y se mide dónde queda. Uso: node tools/buildings-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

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
    // taller (-60, 189.5), de cara al norte: la puerta está en z = 180.5; la escalera, a x = -62.8, de z = 190.5 a 195.2
    const base = (await walkRoute(lab, [-60, 170], [[-60, 170]]))[0].y;
    const r = await walkRoute(lab, [-60, 170], [[-60, 179], [-62, 184], [-62.8, 189.5], [-62.8, 193], [-62.8, 195.6], [-60, 197], [-62.8, 193], [-62.8, 189.5], [-62, 184], [-60, 179], [-60, 172]]);
    t('el taller: se entra por la puerta (queda a la altura del suelo)', Math.abs(r[2].y - base) < 0.4 && r[2].z > 183, JSON.stringify(r[2]));
    t('el taller: se baja al sótano por la escalera (2,75 m)', r[5].y < base - 2.4, `${(r[5].y - base).toFixed(2)} m`);
    t('el taller: se sube y se sale', r[7].y > base - 0.4 && r[10].z < 175 && Math.abs(r[10].y - base) < 0.4, JSON.stringify(r[10]));
    // mansión Venture (-222, -277): rampa al sur, puerta principal, gran salón, arco al patio
    const mb = (await walkRoute(lab, [-222, -215], [[-222, -215]]))[0].y;
    const m = await walkRoute(lab, [-222, -215], [[-222, -225], [-222, -238], [-222, -250], [-222, -262], [-222, -273], [-216, -283]]);
    t('la mansión: se sube por la rampa y se entra por la puerta principal', m[2].y > mb + 2 && m[2].z < -246, JSON.stringify(m[2]));
    t('la mansión: se cruza el gran salón y el arco hasta el patio', m[5].z < -276 && Math.abs(m[5].y - m[2].y) < 0.5, JSON.stringify(m[5]));
    // aldea del sur (-20, 715): por la puerta norte hasta la plaza
    const v = await walkRoute(lab, [-20, 560], [[-20, 590], [-20, 640], [-30, 690], [-40, 700]]);
    t('la aldea: se pasa la puerta norte y se llega a la plaza', v[2].z > 680 && v[3].z > 690, JSON.stringify(v[3]));
  } finally { await lab.close(); }
  for (const f of fails) console.log(`FALLA ${f}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await buildingsCheck()) ? 0 : 1);
