// Experimento de red (L10): abre 2 y después 4 clientes con `?red` contra el relevo de tools/red-relay.mjs, mueve a uno
// y mide, en los otros, dónde se ve su fantasma. Mide la ida y vuelta (ping), cuánto se atrasa el fantasma con el
// jugador en movimiento y si después se junta con él al quedarse quieto.
// Uso: node tools/net-check.mjs (después de npm run build). Escribe out/red.json.
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { openLab, outDir } from './lab.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const STEP = 0.1;   // m que avanza el que se mueve en cada cuadro

async function round(lab, n) {
  const pages = [];
  for (let i = 0; i < n; i++) pages.push(await lab.open(`?red&capture&debug&en=${i * 3},40`));
  const tick = () => Promise.all(pages.map((p) => p.evaluate(() => window.lab.step(1 / 60))));
  const loop = async (ms, each = null) => { const end = Date.now() + ms; while (Date.now() < end) { if (each) await each(); await tick(); await wait(16); } };
  await loop(1500);   // que se conozcan
  const ids = await Promise.all(pages.map((p) => p.evaluate(() => window.game.net.id)));
  const seen = await Promise.all(pages.map((p) => p.evaluate(() => window.game.net.peers.size)));

  // el primero camina en línea recta; los demás miran dónde lo ven
  const mover = pages[0], move = () => mover.evaluate((d) => { window.game.player.position.x += d; }, STEP);
  const lag = [];
  const sample = async () => {
    const [real, ghosts] = await Promise.all([
      mover.evaluate(() => window.game.player.position.toArray()),
      Promise.all(pages.slice(1).map((p) => p.evaluate((id) => window.game.net.ghostAt(id)?.toArray() ?? null, ids[0]))),
    ]);
    for (const g of ghosts) if (g) lag.push(Math.hypot(real[0] - g[0], real[2] - g[2]));
  };
  const t0 = Date.now(), x0 = await mover.evaluate(() => window.game.player.position.x);
  let k = 0;
  await loop(2000, async () => { await move(); if (++k % 10 === 0) await sample(); });
  const speed = (await mover.evaluate(() => window.game.player.position.x) - x0) / ((Date.now() - t0) / 1000);
  await loop(800);   // quieto: el fantasma tiene que alcanzarlo
  const rest = [];
  const real = await mover.evaluate(() => window.game.player.position.toArray());
  for (const p of pages.slice(1)) {
    const g = await p.evaluate((id) => window.game.net.ghostAt(id)?.toArray() ?? null, ids[0]);
    rest.push(g ? Math.hypot(real[0] - g[0], real[2] - g[2]) : Infinity);
  }
  const rtt = await Promise.all(pages.map((p) => p.evaluate(() => window.game.net.rtt)));
  for (const p of pages) await p.close();
  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  return { clients: n, seen, speed, lagAvg: avg(lag), lagMax: Math.max(...lag), rest: Math.max(...rest), rttAvg: avg(rtt), rttMax: Math.max(...rtt) };
}

export async function netCheck() {
  const lab = await openLab({ width: 480, height: 270 }), rows = [];
  try { for (const n of [2, 4]) rows.push(await round(lab, n)); } finally { await lab.close(); }
  writeFileSync(new URL('red.json', outDir('')), JSON.stringify(rows, null, 2));
  let ok = lab.errors.length === 0;
  for (const r of rows) {
    const all = r.seen.every((s) => s === r.clients - 1);
    // a ~6 m/s, 100 ms de interpolación más la red dan alrededor de un metro de atraso; quieto, se juntan
    const pass = all && r.rest < 0.05 && r.rttMax < 200 && r.lagMax < r.speed * 0.4;
    ok &&= pass;
    console.log(`${pass ? 'ok   ' : 'FALLA'} red ${r.clients} clientes: se ven ${r.seen.join('/')}, ping ${r.rttAvg.toFixed(0)} ms (máx ${r.rttMax.toFixed(0)}), `
      + `a ${r.speed.toFixed(1)} m/s el fantasma va ${r.lagAvg.toFixed(2)} m atrás (máx ${r.lagMax.toFixed(2)}), quieto ${r.rest.toFixed(3)} m`);
  }
  for (const e of lab.errors) console.log(`  error en la página: ${e}`);
  return ok;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await netCheck() ? 0 : 1);
