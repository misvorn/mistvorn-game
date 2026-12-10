// Aviso de ataque entrante (L75): 'attack:incoming' sale con dirección, metal, distancia y tipo solo si el ataque viene de
// más de 20 m; el Lanzamonedas (moneda de acero) lo emite al disparar desde lejos. Uso: node tools/incoming-check.mjs
// (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

export async function incomingCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=1&alomanticos=lanzamonedas');
    const r = await page.evaluate(async () => {
      const g = window.game, { player: p, terrain, allomancers, soldiers, npcEvents, announceIncoming, metals, coins } = g, out = {}, step = (n) => window.lab.step(1 / 60, n);
      const got = [];
      npcEvents.on('attack:incoming', (e) => got.push({ dir: e.dir, metal: e.metal, dist: +e.dist.toFixed(1), tipo: e.tipo, npc: e.npc }));
      const A = allomancers[0], S = soldiers[0];
      const put = async (npc, x, z) => { npc.revive(); npc.position.set(x, terrain.heightAt(x, z), z); npc.velocity.set(0, 0, 0); };
      p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0); p.look.set(-0.1, 0, 0);
      await put(S, 300, 400);
      // 1: el contrato a mano, con un soldado a 30 m al este y a 10 m
      await put(S, 30, 90);
      const target = p.ctl.position;
      announceIncoming(S, target, { tipo: 'cuerpo' });
      out.lejos = got.map((e) => ({ ...e, npc: undefined }));
      got.length = 0; S.time += 5;
      await put(S, 10, 90);
      announceIncoming(S, target, { tipo: 'cuerpo' });
      out.cerca = got.length;
      // 2: el mismo atacante y tipo no repite en 1,5 s
      await put(S, 30, 90); S.time += 5; got.length = 0;
      announceIncoming(S, target, { tipo: 'moneda', metal: 'steel' }); announceIncoming(S, target, { tipo: 'moneda', metal: 'steel' });
      out.repite = got.length;
      S.time += 2; announceIncoming(S, target, { tipo: 'moneda', metal: 'steel' });
      out.despues = got.length;
      // 3: el Lanzamonedas dispara desde 22 m: sale con acero, tipo moneda y la dirección hacia él
      got.length = 0;
      await put(S, 300, 400);
      metals.stopAll();
      A.stun(0); A.revive(); A.position.set(0, terrain.heightAt(0, 68), 68); A.velocity.set(0, 0, 0);
      for (let i = 0; i < 120 && !got.some((e) => e.npc === A); i++) await step(1);
      const e = got.find((x) => x.npc === A);
      out.moneda = e ? { metal: e.metal, tipo: e.tipo, dist: e.dist, dir: [+e.dir.x.toFixed(2), +e.dir.z.toFixed(2)] } : null;
      // el panel de pruebas (º → Enemigos): simular un disparo y ver el último aviso
      const tp = g.testPanel; tp.toggle(true);
      [...tp.root.querySelectorAll('.tp-tabs button')].find((b) => b.textContent === 'Enemigos')?.click();
      A.position.set(5, terrain.heightAt(5, 90), 90);
      [...tp.root.querySelectorAll('button')].find((b) => b.textContent.startsWith('Simular un disparo'))?.click();
      out.panel = tp.root.textContent.includes('Último aviso: moneda de steel a 30 m');
      return out;
    });
    console.log(JSON.stringify(r));
    const l = r.lejos[0];
    t('a 30 m avisa con dirección unitaria hacia el atacante', r.lejos.length === 1 && l.dist === 30 && l.dir.x > 0.99 && Math.abs(Math.hypot(l.dir.x, l.dir.y, l.dir.z) - 1) < 1e-6, JSON.stringify(l));
    t('sin metal el aviso trae metal null y el tipo', l.metal === null && l.tipo === 'cuerpo');
    t('a 10 m no avisa (se ve venir)', r.cerca === 0);
    t('el mismo atacante y tipo no repite en 1,5 s y vuelve a avisar después', r.repite === 1 && r.despues === 2, `${r.repite}/${r.despues}`);
    t('el Lanzamonedas a ~22 m avisa: moneda de acero, hacia él (−z)', r.moneda && r.moneda.metal === 'steel' && r.moneda.tipo === 'moneda' && r.moneda.dist > 20 && r.moneda.dir[1] < -0.9, JSON.stringify(r.moneda));
    t('el panel de pruebas simula un aviso y lo muestra', r.panel === true);
    for (const e of lab.errors) t('sin errores en la página', false, e);
  } finally { await lab.close(); }
  console.log(`aviso de ataque: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await incomingCheck()) ? 0 : 1);
