// FL3: el grupo pelea como grupo. Con ?soldados=5&hostiles, 30 s de pelea simulada con vos quieto: nunca pegan más de 2
// a la vez, no se amontonan ni se atraviesan (distancia mínima entre ellos), el resto circula a 3-5 m, alguien te busca la
// espalda, al soltar un turno entra el que esperaba, si cae uno los otros dudan, el enardecido ignora los turnos y
// el cuerpo sabe si avanza, retrocede o camina de lado (desiredLocal).
// Uso: node tools/crowd-check.mjs (después de npm run build). Escribe out/grupo/grupo.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function crowdCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=5&hostiles');
    r = await page.evaluate(async () => {
      const { player: p, terrain, soldiers, vitals, crowd } = window.game, res = {}, DT = 1 / 60;
      const step = (n = 1) => window.lab.step(DT, n);
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      let hurt = 0; vitals.hurt = (a) => { hurt += a; };   // (no se muere: se mide la pelea)
      const ev = window.game.npcEvents, starts = [];
      ev.on('attack:start', (e) => starts.push(e.npc));
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      // vos en (40, 62) quieto; los cinco alrededor a ~10 m, todos de pie
      const setup = async () => {
        still(); p.ctl.position.set(40, terrain.heightAt(40, 62), 62); p.ctl.velocity.set(0, 0, 0); p.look.set(-0.1, 0, 0);
        soldiers.forEach((s, i) => { s.revive(); const a = i / soldiers.length * Math.PI * 2, x = 40 + Math.sin(a) * 10, z = 62 + Math.cos(a) * 10;
          s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); });
        await step(2);
      };

      // 1: 30 s de pelea: ataques simultáneos, distancia mínima, quiénes esperan y a qué distancia
      await setup();
      let maxAtt = 0, minSep = Infinity, behind = false, ringed = 0, ringTotal = 0, waits = 0, circle = 0;
      for (let i = 0; i < 30 * 60; i++) {
        await step(); still(); p.ctl.position.set(40, terrain.heightAt(40, 62), 62);
        const att = soldiers.filter((s) => s.attack && ['thrust', 'sweep', 'lunge'].includes(s.attack.kind)).length;
        maxAtt = Math.max(maxAtt, att);
        for (let a = 0; a < soldiers.length; a++) for (let b = a + 1; b < soldiers.length; b++) {
          if (i > 60 * 5) minSep = Math.min(minSep, flat(soldiers[a].position, soldiers[b].position));
        }
        if (i % 30 === 0 && i > 60 * 5) {
          const st = crowd.stats();
          if (st.flanker && Math.abs(crowd.relAngle(st.flanker)) > 2.2) behind = true;
          for (const n of st.waiting) { ringTotal++; const d = flat(n.position, p.ctl.position); if (d > 2.5 && d < 7) ringed++; if (Math.hypot(n.velocity.x, n.velocity.z) > 0.3) circle++; waits++; }
        }
      }
      res.pelea = { maxSimultaneos: maxAtt, distMinima: +minSep.toFixed(2), ataques: starts.length, daño: +hurt.toFixed(1),
        esperan: waits, enAnillo: ringed, enAnilloDe: ringTotal, circulan: circle, atrasEspalda: behind };

      // 2: el turno se devuelve y entra otro: dos tienen turno, uno cae, entra el siguiente
      await setup(); starts.length = 0;
      let k = 0;
      while (k++ < 20 * 60 && crowd.stats().tokens.length < 2) { await step(); still(); }
      const antes = crowd.stats().tokens.slice();
      if (antes.length) { antes[0].takeHit(new (p.ctl.position.constructor)(0, 0, 1), 1000, 'player'); antes[0].takeHit(new (p.ctl.position.constructor)(0, 0, 1), 1000, 'player'); }
      await step(2);
      res.turnoAlCaer = { tenian: antes.length, caidoSuelta: antes[0] ? !crowd.stats().tokens.includes(antes[0]) : null };
      let nuevo = false;
      for (let i = 0; i < 10 * 60 && !nuevo; i++) { await step(); still(); nuevo = crowd.stats().tokens.some((n) => !antes.includes(n)); }
      res.turnoAlCaer.entroOtro = nuevo;

      // 3: cae uno cerca: los otros dudan (0,3-0,5 s)
      await setup(); await step(60 * 3);
      const live = soldiers.filter((s) => !s.down);
      live[0].takeHit(new (p.ctl.position.constructor)(0, 0, 1), 1000, 'player'); live[0].takeHit(new (p.ctl.position.constructor)(0, 0, 1), 1000, 'player');
      await step(9);   // (F32: a kill freezes the game ~5 frames first)
      res.duda = soldiers.filter((s) => s !== live[0] && !s.down && crowd.hesitating(s)).length;

      // 4: enardecido ignora los turnos; aplacado los devuelve
      await setup(); await step(60 * 5);
      const [a, b] = soldiers.filter((s) => !s.down);
      b.riot(30); await step(2);
      res.enardecido = { turno: crowd.advancing(b) };
      a.soothe(30); await step(2);
      res.aplacado = { suelta: !crowd.stats().tokens.includes(a) };
      a.soothe(0); b.riot(0);

      // 5: lo que necesita el cuerpo: avanza / retrocede / de lado respecto de hacia dónde mira
      await setup();
      const dl = []; for (let i = 0; i < 10 * 60; i++) { await step(); still(); soldiers.forEach((s) => { const l = s.desiredLocal; if (!s.attack) dl.push([l.fwd, l.side]); }); }
      res.cuerpo = { muestras: dl.length, tieneFwd: dl.some((x) => Math.abs(x[0]) > 0.3), tieneLado: dl.some((x) => Math.abs(x[1]) > 0.3), finito: dl.every((x) => Number.isFinite(x[0]) && Number.isFinite(x[1])) };
      return res;
    });
    const R = r;
    t('nunca más de 2 pegando a la vez', R.pelea.maxSimultaneos <= 2);
    t('pegan alguna vez', R.pelea.ataques >= 4);
    t('no se amontonan (≥ 0,7 m)', R.pelea.distMinima >= 0.7);
    t('los que esperan circulan en el anillo', R.pelea.esperan > 0 && R.pelea.enAnillo / R.pelea.enAnilloDe >= 0.6 && R.pelea.circulan > 0);
    t('alguien te busca la espalda', R.pelea.atrasEspalda);
    t('el turno de quien cae lo toma otro', R.turnoAlCaer.tenian === 2 && R.turnoAlCaer.caidoSuelta && R.turnoAlCaer.entroOtro);
    t('si cae uno cerca, los otros dudan', R.duda >= 1);
    t('el enardecido ignora los turnos', R.enardecido.turno === true);
    t('el aplacado devuelve el turno', R.aplacado.suelta);
    t('el cuerpo sabe avanzar, retroceder o ir de lado', R.cuerpo.finito && R.cuerpo.tieneLado);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('grupo.json', outDir('grupo')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`grupo: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await crowdCheck()) ? 0 : 1);
