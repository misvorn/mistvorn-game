// FL2: los NPC rodean las paredes con la navmesh. En el barrio de casas de Luthadel busca dos puntos con una pared en el
// medio (el rayo a la altura del pecho choca) pero con camino por la navmesh; pone al soldado de un lado y al jugador del otro.
// Con la navmesh llega a pegarle; sin ella (nav.enabled = false) se queda contra la pared. También: cuánto tardó en
// generarse y que se detecte el trabado.
// Uso: node tools/nav-check.mjs (después de npm run build). Escribe out/navmesh/navmesh.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function navCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&hostiles&en=-30,50');
    r = await page.evaluate(async () => {
      const { player: p, terrain, nav, enemies, vitals } = window.game, res = {}, DT = 1 / 60;
      const V = p.ctl.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      vitals.fixed = true;
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      // 1. el primer soldado genera la navmesh
      const first = enemies.spawn('soldado', 'medio');
      await step(5);
      const t0 = performance.now();
      while (!nav.ready && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 100));   // (se genera en un worker)
      res.generacion = { listo: nav.ready, ms: nav.stats.lastMs, cuadro: nav.stats.geoMs, ventana: nav.stats.window, builds: nav.stats.builds };
      enemies.clear();
      // 2. buscar un par con pared en el medio y camino por la navmesh
      const cast = p.ctl.cast;
      const blocked = (a, b) => {
        const d = new V(b.x - a.x, 0, b.z - a.z), len = d.length(); d.normalize();
        return [0.5, 1.3].some((h) => cast(new V(a.x, a.y + h, a.z), d, len));
      };
      const ground = (x, z) => new V(x, terrain.heightAt(x, z), z);
      const pairs = [];
      for (let i = 0; i < 6000 && pairs.length < 5; i++) {
        const a = ground(-60 + Math.random() * 60, 20 + Math.random() * 50), ang = Math.random() * 6.283, dist = 14 + Math.random() * 10;
        const b = ground(a.x + Math.cos(ang) * dist, a.z + Math.sin(ang) * dist);
        if (!nav.covers(a.x, a.z) || !nav.covers(b.x, b.z)) continue;
        const dd = new V(b.x - a.x, 0, b.z - a.z).normalize();
        if (![0.5, 1.3].every((h) => cast(new V(a.x, a.y + h, a.z), dd, dist))) continue;   // la pared tapa el pecho y las rodillas
        const path = nav.path(a, b);
        if (!path) continue;
        let len = 0; for (let k = 1; k < path.length; k++) len += path[k].distanceTo(path[k - 1]);
        if (len > 2.2 * dist && len < 45 && path.length >= 3) pairs.push({ a, b, straight: dist, via: len, path: path.map((q) => [q.x, q.z].map((x) => +x.toFixed(1))) });
      }
      res.pares = pairs.length;
      // con y sin navmesh: el soldado en A, vos en B, 20 s; la menor distancia a la que llegó
      const run = async (pair, enabled) => {
        nav.enabled = enabled; enemies.clear();
        const s = enemies.spawn('soldado', 'medio');
        s.position.copy(pair.a); s.velocity.set(0, 0, 0);
        p.ctl.position.copy(pair.b); p.ctl.velocity.set(0, 0, 0); p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        s.alert?.();
        let min = Infinity;
        for (let k = 0; k < 25 * 60; k += 30) { await step(30); p.ctl.position.copy(pair.b); min = Math.min(min, flat(s.position, pair.b)); }
        const out = { minDist: +min.toFixed(1), trabado: s.stuckCount, fin: [s.position.x, s.position.z].map((x) => +x.toFixed(1)) };
        enemies.clear();
        return out;
      };
      res.corridas = [];
      for (const pair of pairs) {
        res.corridas.push({ a: [pair.a.x, pair.a.z].map((x) => +x.toFixed(1)), b: [pair.b.x, pair.b.z].map((x) => +x.toFixed(1)), recto: +pair.straight.toFixed(1), navmesh: +pair.via.toFixed(1), camino: pair.path,
          sin: await run(pair, false), con: await run(pair, true) });
      }
      nav.enabled = true;
      return res;
    });
    t(`la navmesh se genera en el worker sin trabar el cuadro (${JSON.stringify(r.generacion)})`, r.generacion.listo && r.generacion.builds >= 1 && r.generacion.cuadro < 100);   // (lo que traba el cuadro es juntar la geometría; el resto va en el worker)
    t(`hay pares de puntos con una pared en el medio y camino por la navmesh (${r.pares})`, r.pares >= 3);
    const ok = (r.corridas ?? []).filter((c) => c.con.minDist < 3.2), peor = (r.corridas ?? []).filter((c) => c.sin.minDist > 3.5);
    t(`con navmesh rodea la pared y llega en casi todos (${ok.length} de ${r.corridas?.length})`, ok.length >= (r.corridas?.length ?? 0) - 1 && ok.length >= 2);
    t(`sin navmesh se queda contra la pared en la mayoría (${peor.length} de ${r.corridas?.length})`, peor.length >= Math.ceil((r.corridas?.length ?? 0) / 2));
    t(`con navmesh llega más cerca que sin ella (${(r.corridas ?? []).filter((c) => c.con.minDist < c.sin.minDist).length} de ${r.corridas?.length})`, (r.corridas ?? []).filter((c) => c.con.minDist < c.sin.minDist).length >= Math.ceil(((r.corridas?.length ?? 0) + 1) / 2));
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('navmesh.json', outDir('navmesh')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`navmesh: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await navCheck()) ? 0 : 1);
