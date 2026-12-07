// The six solid houses: no running, vaulting or climbing takes her inside, and she stands still on their roofs.
// Usage: node tools/roof-check.mjs (after npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { randomHouse } from '../src/world/house.js';

// as in world/test-zones.js: x, z, facing, seed overrides
const HOUSES = [[-24, 26, 1, 'piedra', 2, 'dos aguas'], [-36, 26, 1, 'entramado', 3, 'dos aguas de costado'], [-46, 27, 1, 'mixta', 2, 'un agua'],
  [-24, 40, -1, 'mixta', 3, 'dos aguas'], [-36, 40, -1, 'piedra', 1, 'un agua'], [-46, 40, -1, 'entramado', 2, 'dos aguas']]
  .map(([x, z, dir, style, floors, roof], i) => { const h = randomHouse(40 + i, { style, floors, roof }); return { x, z, dir, W: h.width, D: h.depth, top: floors * h.floorH }; });

export async function roofCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&debug&en=-30,33');
    const r = await page.evaluate(async (houses) => {
      const p = window.game.player, still = { x: 0, y: 0, jump: false, walk: false, sprint: false, crouch: false, roll: false };
      const step = async (input, n, each) => { for (let i = 0; i < n; i++) { p.drive = { ...still, ...input }; await window.lab.step(1 / 60, 1); each?.(); } };
      const put = async (x, y, z) => { p.ctl.position.set(x, y, z); p.ctl.velocity.set(0, 0, 0); await step({}, 2); };
      const floor = 9.52, res = { inside: [], slid: [], tries: 0 };
      for (const [i, h] of houses.entries()) {
        for (const side of [1, -1]) for (const dx of [-h.W / 3, 0, h.W / 3]) {
          p.look.set(0, side * h.dir > 0 ? 0 : Math.PI, 0);
          await put(h.x + dx, floor + 0.03, h.z + side * h.dir * (h.D / 2 + 4));
          await step({}, 30);
          let frames = 0;
          await step({ y: 1, sprint: true }, 150, () => {
            const q = p.ctl.position;
            if (Math.abs(q.x - h.x) < h.W / 2 - 0.35 && Math.abs(q.z - h.z) < h.D / 2 - 0.35 && q.y - floor < h.top - 0.2) frames++;
          });
          res.tries++;
          if (frames) res.inside.push(`casa ${i} lado ${side} x${dx.toFixed(1)}`);
        }
        for (const f of [-0.35, 0.35]) {
          await put(h.x, 32, h.z + f * h.D);
          await step({}, 300);
          const a = p.ctl.position.clone();
          await step({}, 90);
          if (a.distanceTo(p.ctl.position) > 0.05) res.slid.push(`casa ${i}`);
        }
      }
      return res;
    }, HOUSES);
    t('casas: ni saltando ni trepando se mete adentro', r.inside.length === 0, r.inside.join('; ') || `${r.tries} intentos`);
    t('casas: parada en un techo no resbala', r.slid.length === 0, r.slid.join(', '));
  } finally { await lab.close(); }
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await roofCheck()) ? 0 : 1);
