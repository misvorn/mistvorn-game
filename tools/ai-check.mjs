// L51: enemigos más inteligentes y dificultad. Que fácil/medio/difícil cambien vida, daño, ritmo y aviso; que el soldado
// dé la voz de alarma y avise a los que están a 20 m; que el Ojo de estaño dé la alarma al verte (y avise a un soldado
// lejos); que el Lanzamonedas se mueva de costado a distancia, tire ráfagas y esquive tus monedas saltando; que el
// Atraedor frene las monedas que le tirás y se lance hacia vos; que el koloss no rodee (va recto) y que el soldado en grupo
// no cruce a tu lado sin pegar.
// Uso: node tools/ai-check.mjs (después de npm run build). Escribe out/inteligencia/inteligencia.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function aiCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&alomanticos=lanzamonedas,atraedor,ojo');
    r = await page.evaluate(async () => {
      const { player: p, terrain, allomancers, enemies, coins, npcEvents, vitals, soldiers } = window.game, res = {}, DT = 1 / 60;
      const V = p.ctl.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      vitals.hurt = () => {};
      const by = (k) => allomancers.find((a) => a.kind === k);
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const base = [40, 62];
      const reset = async () => {
        still(); p.ctl.position.set(base[0], terrain.heightAt(...base), base[1]); p.ctl.velocity.set(0, 0, 0); p.look.set(-0.1, 0, 0);
        allomancers.forEach((a, i) => { a.revive(); a.position.set(300 + i * 40, terrain.heightAt(300, 400), 400); a.velocity.set(0, 0, 0); });
        soldiers.forEach((s) => { s.revive(); s.position.set(-300, terrain.heightAt(-300, 400), 400); });
        await step(3);
      };
      const place = (n, dx, dz) => { n.position.set(base[0] + dx, terrain.heightAt(base[0] + dx, base[1] + dz), base[1] + dz); n.velocity.set(0, 0, 0); };
      // 1: dificultad
      const mk = (k, l) => enemies.spawn(k, l);
      const f = mk('soldado', 'facil'), m = mk('soldado', 'medio'), d = mk('soldado', 'dificil');
      res.nivel = { vida: [f.maxHealth, m.maxHealth, d.maxHealth], poder: [f.power, m.power, d.power], ritmo: [f.tempo, m.tempo, d.tempo], aviso: [f.windupScale, m.windupScale, d.windupScale],
        vista: [f.sight, m.sight, d.sight], etiqueta: d.item?.label, lista: enemies.list().length };
      const kd = mk('koloss', 'dificil'), kf = mk('koloss', 'facil');
      res.nivelKoloss = { facil: kf.maxHealth / kf.mass, dificil: kd.maxHealth / kd.mass, etiqueta: kf.item?.label };
      [f, m, d, kd, kf].forEach((e) => { e.position.set(-300, terrain.heightAt(-300, 400), 400); });
      // 2: el Ojo de estaño da la voz de alarma al verte y avisa a un soldado a 40 m
      await reset();
      const alarms = []; npcEvents.on('alarm', (e) => alarms.push(e.kind));
      place(by('ojo'), 0, -14); place(soldiers[0], 30, -20);
      await step(90);
      res.ojo = { alarmas: alarms.filter((k) => k === 'ojo').length, soldado: soldiers[0].mode() };
      // 3: un soldado que te ve da la alarma y avisa al de 20 m
      await reset(); alarms.length = 0;
      const s1 = enemies.spawn('soldado', 'medio'), s2 = enemies.spawn('soldado', 'medio');
      place(s1, 0, -10); place(s2, 12, -26); s1.standFacing(window.game.player.ctl.position, 5);   // (FE1: he only sees ahead)
      await step(120);
      res.soldado = { alarmas: alarms.filter((k) => k === 'soldado').length, vecino: s2.mode() };
      // 4: el Lanzamonedas: de costado a distancia, ráfagas y esquiva
      await reset();
      const L = by('lanzamonedas'); place(L, 0, -12);
      let lateral = 0, shots = 0, dmin = 99, dmax = 0, prev = L.position.clone();
      const seen = new Set();
      for (let i = 0; i < 6 * 60; i++) {
        await step(); still();
        lateral += Math.abs((L.position.x - prev.x) * 1) ; prev.copy(L.position);
        const dist = flat(L.position, p.ctl.position); dmin = Math.min(dmin, dist); dmax = Math.max(dmax, dist);
        for (const c of coins.coins) if (c.owner === L && !seen.has(c)) { seen.add(c); shots++; }
      }
      res.lanzamonedas = { tiros: shots, costado: +lateral.toFixed(1), dmin: +dmin.toFixed(1), dmax: +dmax.toFixed(1) };
      await reset(); place(L, 0, -12); await step(30);
      let jumped = 0; const j0 = L.position.clone();
      for (let i = 0; i < 40; i++) {
        coins.held = 100;
        if (i % 20 === 0) { const from = p.ctl.position.clone().setY(p.ctl.position.y + 1.3); const dir = L.position.clone().setY(L.position.y + 1.2).sub(from); coins.throw(dir); }
        await step(1); still(); jumped = Math.max(jumped, L.position.y - terrain.heightAt(L.position.x, L.position.z));
      }
      res.esquiva = { salto: +jumped.toFixed(2), desvio: +flat(L.position, j0).toFixed(2) };
      // 5: el Atraedor frena tus monedas y se lanza
      await reset(); const A = by('atraedor'); place(A, 0, -11);
      let minDist = 99;
      const d0 = flat(A.position, p.ctl.position);
      for (let i = 0; i < 60; i++) { await step(); still(); minDist = Math.min(minDist, flat(A.position, p.ctl.position)); }
      res.atraedor = { desde: +d0.toFixed(1), tras1s: +flat(A.position, p.ctl.position).toFixed(1), cerca: +minDist.toFixed(1) };
      await reset(); place(A, 0, -10); await step(2);
      coins.held = 100;
      const from = p.ctl.position.clone().setY(p.ctl.position.y + 1.3), dir = A.position.clone().setY(A.position.y + 1.2).sub(from);
      const coin = coins.throw(dir);
      let desviada = null;
      for (let i = 0; i < 30; i++) { await step(1); still(); if (coin && coin.state === 'falling') { desviada = +coin.vel.length().toFixed(1); break; } }
      res.desvia = { moneda: !!coin, velocidad: desviada, vida: A.health };
      // 6: una moneda no lo noquea ni lo frena; un golpe, sí. Y sin vida muere: no se levanta y (F32) revienta al instante
      await reset();
      const T = enemies.spawn('soldado', 'medio'); place(T, 0, -8);
      T.takeHit(new V(0, 0, -3), 3, 'player', 'coin');
      const coinKnock = T.knockedBack;
      T.takeHit(new V(0, 0, -6), 3, 'player');
      res.moneda = { tambalea: coinKnock, golpeTambalea: T.knockedBack };
      const vivos = enemies.list().length;
      T.takeHit(new V(0, 0, -1), 1000, 'player'); T.takeHit(new V(0, 0, -1), 1000, 'player');
      await step(60);
      const tirado = enemies.list().length;   // (F32: lies POP.LIE s, then pops)
      await step(150);
      res.muerte = { abajo: T.down, enLista: vivos, tirado, trasTresSegundos: enemies.list().length };
      return res;
    });
    const n = r.nivel;
    t(`la dificultad cambia vida, daño, ritmo, aviso y vista (${JSON.stringify(n)})`, n.vida[0] < n.vida[1] && n.vida[1] < n.vida[2] && n.poder[0] < n.poder[1] && n.poder[1] < n.poder[2]
      && n.ritmo[0] < n.ritmo[2] && n.aviso[0] > n.aviso[2] && n.vista[0] < n.vista[2] && /difícil/.test(n.etiqueta));
    t(`también en el koloss (${JSON.stringify(r.nivelKoloss)})`, r.nivelKoloss.dificil > r.nivelKoloss.facil && /fácil/.test(r.nivelKoloss.etiqueta));
    t(`el Ojo de estaño da la alarma y avisa a un soldado lejos (${JSON.stringify(r.ojo)})`, r.ojo.alarmas >= 1 && r.ojo.soldado === 'chase');
    t(`el soldado da la alarma y avisa al vecino a 20 m (${JSON.stringify(r.soldado)})`, r.soldado.alarmas >= 1 && r.soldado.vecino === 'chase');
    const ls = r.lanzamonedas;
    t(`el Lanzamonedas tira ráfagas, se mueve de costado y se mantiene a distancia (${JSON.stringify(ls)})`, ls.tiros >= 5 && ls.costado > 4 && ls.dmin > 4 && ls.dmax < 20);
    t(`el Lanzamonedas esquiva tus monedas saltando (${JSON.stringify(r.esquiva)})`, r.esquiva.salto > 0.5 || r.esquiva.desvio > 1.5);
    t(`el Atraedor se lanza hacia vos (${JSON.stringify(r.atraedor)})`, r.atraedor.tras1s < r.atraedor.desde - 4);
    t(`el Atraedor frena tus monedas (${JSON.stringify(r.desvia)})`, r.desvia.moneda && r.desvia.velocidad != null && r.desvia.velocidad < 10 && r.desvia.vida >= 0);
    t(`una moneda no lo noquea ni lo frena, un golpe sí (${JSON.stringify(r.moneda)})`, r.moneda.tambalea === false && r.moneda.golpeTambalea === true);
    t(`sin vida muere: no se levanta, queda tirado y después el cuerpo revienta y desaparece (F32) (${JSON.stringify(r.muerte)})`, r.muerte.abajo && r.muerte.tirado === r.muerte.enLista && r.muerte.trasTresSegundos === r.muerte.enLista - 1);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('inteligencia.json', outDir('inteligencia')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`inteligencia: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await aiCheck()) ? 0 : 1);
