// The H1 reference route (docs/RECORRIDO_REFERENCIA.md), played from start to end: plaza (vault), lamp post (anchor),
// house row (steel jump onto a roof), streets and Clubs' workshop (interior and basement). The player is never moved by
// hand between legs. Usage: node tools/route-check.mjs (after npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

export async function routeCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&debug&en=4,24');
    const r = await page.evaluate(async () => {
      const { player: p, metals } = window.game;
      const still = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false };
      const step = async (input, n, each) => { for (let i = 0; i < n; i++) { p.drive = { ...still, ...input }; await window.lab.step(1 / 60, 1); if (each?.()) return; } };
      const at = () => ({ x: +p.ctl.position.x.toFixed(1), y: +p.ctl.position.y.toFixed(2), z: +p.ctl.position.z.toFixed(1) });
      const face = (x, z) => p.look.set(0, Math.atan2(p.ctl.position.x - x, p.ctl.position.z - z), 0);
      const go = async (points, input = {}) => {
        const seen = new Set();
        for (const [x, z] of points) {
          await step({ ...input, y: 1 }, 900, () => {
            face(x, z);
            if (p.ctl.traverse) seen.add(p.ctl.traverse.kind);
            return Math.hypot(x - p.ctl.position.x, z - p.ctl.position.z) < 1;
          });
        }
        return { ...at(), seen: [...seen], missed: +Math.hypot(points.at(-1)[0] - p.ctl.position.x, points.at(-1)[1] - p.ctl.position.z).toFixed(1) };
      };
      await step({}, 40);
      const out = { start: at() };
      out.vault = await go([[4.4, 16], [4.4, 2.5]], { sprint: true });
      out.lamp = await go([[12, 14], [10, 50], [6, 66]]);
      // pull on the lamp post: it is fixed, so it takes her to it
      metals.toggleBurn('iron'); await step({}, 2);
      const before = Math.hypot(6 - p.ctl.position.x, 72 - p.ctl.position.z);
      p.look.set(0.25, Math.atan2(p.ctl.position.x - 6, p.ctl.position.z - 72), 0); await step({}, 2);
      window.game.steel.press('pull'); await step({}, 45); window.game.steel.release('pull');
      out.pulled = +(before - Math.hypot(6 - p.ctl.position.x, 72 - p.ctl.position.z)).toFixed(1);
      metals.toggleBurn('iron'); await step({}, 60);
      out.row = await go([[0, 50], [-16, 33], [-30, 33], [-36, 34.2]]);
      const ground = p.ctl.position.y;
      face(-36, 40); await step({}, 20);
      // (L44/L55: el salto de acero es empujar una moneda apoyada a los pies, mirando hacia abajo)
      const { coins, steel } = window.game;
      metals.toggleBurn('steel'); await step({}, 2);
      const look0 = p.look.x; p.look.x = -1.45; await step({}, 3);
      coins.place(p.ctl.position.clone().setY(p.ctl.position.y));
      await step({}, 1);
      let top = 0;
      steel.press('push');
      await step({}, 40, () => { top = Math.max(top, p.ctl.position.y - ground); });
      steel.release('push'); p.look.x = look0;
      await step({ y: 1 }, 90, () => { face(-36, 40); top = Math.max(top, p.ctl.position.y - ground); return p.ctl.onFloor || p.ctl.position.z > 38.5; });
      await step({}, 40);
      out.ledge = +(p.ctl.position.y - ground).toFixed(2);
      // from the door cornice up to the roof: climb, with a jump if the wall is not met running
      const used = new Set();
      await step({ y: 1, sprint: true }, 120, () => { face(-36, 42); if (p.ctl.traverse) used.add(p.ctl.traverse.kind); return p.ctl.position.y - ground > 3.9 && p.ctl.onFloor; });
      if (p.ctl.position.y - ground < 3.9) {
        face(-36, 42); await step({ y: 1, sprint: true, jump: true }, 1);
        await step({ y: 1, sprint: true }, 120, () => { face(-36, 42); if (p.ctl.traverse) used.add(p.ctl.traverse.kind); return p.ctl.position.y - ground > 3.9 && p.ctl.onFloor; });
      }
      await step({}, 40);
      out.climbed = [...used];
      out.roof = { ...at(), height: +(p.ctl.position.y - ground).toFixed(2), top: +top.toFixed(2) };
      metals.toggleBurn('steel');
      // (L63: la tienda de Clubs está al oeste del barrio, en (-84, 42), con la puerta al norte en z = 33)
      out.down = await go([[-36, 48], [-54, 56], [-58, 14]]);
      out.streets = await go([[-70, 14], [-84, 18], [-84, 24.5]]);
      const street = p.ctl.position.y;
      out.inside = await go([[-84, 31.5], [-86, 36.5], [-86.8, 42], [-86.8, 45.5], [-86.8, 48.1], [-84, 49.5]]);
      out.basement = +(p.ctl.position.y - street).toFixed(2);
      out.exit = await go([[-86.8, 45.5], [-86.8, 42], [-86, 36.5], [-84, 31.5], [-84, 24.5]]);
      return out;
    });
    console.log(JSON.stringify(r));
    t('recorrido: salta el banco de la plaza', r.vault.seen.length > 0 && r.vault.missed < 1.2, r.vault.seen.join(','));
    t('recorrido: llega al farol y el hierro la acerca', r.lamp.missed < 1.2 && r.pulled > 2, `${r.pulled} m`);
    t('recorrido: llega al barrio de casas', r.row.missed < 1.2);
    t('recorrido: sube a un techo empujando una moneda', r.roof.height > 3, `${r.roof.height} m`);
    t('recorrido: baja y cruza las calles hasta el taller', r.down.missed < 1.2 && r.streets.missed < 1.2);
    t('recorrido: entra al taller y baja al sótano', r.basement < -2.4, `${r.basement} m`);
    t('recorrido: sale del taller', r.exit.missed < 1.2);
    t('recorrido: sin errores en la página', lab.errors.length === 0, lab.errors[0] ?? '');
  } finally { await lab.close(); }
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await routeCheck()) ? 0 : 1);
