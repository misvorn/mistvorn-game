// El cuerpo a cuerpo del jugador (L28): en el juego sin pantalla, con un soldado (?soldados=1) delante. Que el combo de
// puños encadene sus 4 golpes con su daño (8; 8,8; 9,6; 13,6) y el remate empuje más, que se corte si esperás, que contra
// un aturdido sea crítico (×2), que en guardia no se pegue, que la guardia haga el 20 % de frente y no de espaldas, que el
// parry no haga daño y aturda, y el respiro de 0,4 s entre golpes recibidos.
// Uso: node tools/melee-check.mjs (después de npm run build). Escribe out/golpe/golpe.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function meleeCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=1');
    r = await page.evaluate(async () => {
      const { player: p, terrain, melee, soldiers, camera } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor, S = soldiers[0];
      const step = (n = 1) => window.lab.step(DT, n);
      const random = Math.random;
      Math.random = () => 0.5;   // sin críticos de suerte
      S.onHit = null;   // que no se enoje: sus golpes ensuciarían lo que se mide
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      // el jugador en (0, 90) mirando a -z y el soldado `d` m adelante, de pie y quieto
      const put = async (d) => {
        melee.block(false);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        S.revive(); S.position.set(0, terrain.heightAt(0, 90 - d), 90 - d); S.velocity.set(0, 0, 0);
        await step(90);   // (pasa la ventana del combo)
        S.position.set(0, terrain.heightAt(0, 90 - d), 90 - d); S.velocity.set(0, 0, 0);
        melee.events.length = 0;
      };
      const hits = () => melee.events.filter((e) => e.type === 'hit');

      // 1: el combo, de a un golpe apenas se puede encadenar; el soldado vuelve a su lugar entre golpes
      await put(1.1);
      const pushes = [];
      for (let i = 0; i < 4; i++) {
        S.position.set(0, terrain.heightAt(0, 88.9), 88.9); S.velocity.set(0, 0, 0);
        const z0 = S.position.z;
        melee.attack();
        let k = 0;
        while (melee.attacking && k++ < 60) await step();
        await step(6);
        pushes.push(+(z0 - S.position.z).toFixed(2));
      }
      res.combo = { golpes: melee.events.filter((e) => e.type === 'swing').map((e) => e.combo), daño: hits().map((e) => +e.damage.toFixed(1)), empuje: pushes };

      // 2: esperando se corta y vuelve al primero
      await step(90);
      melee.events.length = 0; melee.attack();
      res.corta = melee.events[0]?.combo;

      // 3: contra un aturdido, crítico
      await put(1.1);
      S.stun(3, p.ctl.position);
      melee.attack(); await step(30);
      res.critico = hits().map((e) => ({ crit: e.crit, daño: e.damage }));

      // 4: en guardia no se pega; de frente, el 20 %; de espaldas, entero
      await put(1.5);
      melee.block(true); await step(20);
      res.guardia = { pega: melee.attack(), bloqueando: melee.blocking };
      melee.takeHit(new V(0, 0, 5), 12, S); await step(30);
      S.position.set(0, S.position.y, 91.5);   // detrás
      melee.takeHit(new V(0, 0, -5), 12, S); await step(30);
      res.guardia.eventos = melee.events.map((e) => [e.type, e.damage && +e.damage.toFixed(1)]);

      // 5: parry: Ctrl justo antes del golpe, sin daño y el atacante aturdido
      await put(1.5);
      melee.block(true); await step(3);
      melee.takeHit(new V(0, 0, 5), 12, S);
      res.parry = { eventos: melee.events.map((e) => e.type), aturdido: S.stunned };
      melee.block(false);

      // 6: dos golpes juntos: el segundo no entra (0,4 s)
      await put(1.5);
      melee.takeHit(new V(0, 0, 5), 12, S); await step(6); melee.takeHit(new V(0, 0, 5), 12, S);
      res.respiro = melee.events.filter((e) => e.type === 'hurt').length;

      // 7 (F30): a blow freezes his pose an instant (the hitstop), then he reacts
      await put(1.1);
      const rel = () => { const j = S.man.joints; return [j.head.x - j.pelvis.x, j.head.y - j.pelvis.y, j.head.z - j.pelvis.z, j.handL.y - j.pelvis.y]; };
      melee.attack();
      let k = 0;
      while (!hits().length && k++ < 60) await step();
      const a0 = rel(); await step(1); const a1 = rel(); await step(12); const a2 = rel();
      const moved = (x, y) => Math.max(...x.map((v, i) => Math.abs(v - y[i])));
      res.pausa = { quieto: +moved(a0, a1).toFixed(4), después: +moved(a0, a2).toFixed(3) };
      // the camera kicks when you are hit, and not with Temblor de cámara off
      const kicked = async (v) => {
        localStorage.setItem('temblor', String(v));
        await put(1.5);
        await step(1);
        const c0 = camera.position.clone();
        melee.takeHit(new V(0, 0, 5), 12, S); await step(1);
        return +camera.position.distanceTo(c0).toFixed(3);
      };
      res.temblor = { normal: await kicked(1), apagado: await kicked(0) };
      localStorage.removeItem('temblor');
      // 8 (F31): locking selects the soldier in front; a blow aimed far off (past the arc) still goes to him; releasing clears it
      const { lockOn } = window.game;
      await put(1.1);
      await step(2);
      lockOn.next();
      res.fijar = { objetivo: lockOn.target === S };
      p.look.y = 1.5;   // looking 86 degrees away: unlocked, the blow misses
      melee.attack(); await step(30);
      res.fijar.golpe = hits().length;
      lockOn.next();   // (alone, the same button again lets him go)
      res.fijar.suelto = lockOn.target === null && p.lockFace === null;
      Math.random = random;
      return res;
    });
    const want = [8, 8.8, 9.6, 13.6];
    t(`el combo encadena los 4 golpes (${JSON.stringify(r.combo.golpes)})`, JSON.stringify(r.combo.golpes) === '[0,1,2,3]');
    t(`con su daño (${JSON.stringify(r.combo.daño)})`, r.combo.daño.length === 4 && r.combo.daño.every((d, i) => Math.abs(d - want[i]) < 0.05));
    t(`el remate empuja más que los otros (${JSON.stringify(r.combo.empuje)})`, r.combo.empuje[3] > 2 * Math.max(...r.combo.empuje.slice(0, 3)) && r.combo.empuje[3] > 0.3);
    t(`esperando, el combo vuelve al primero (${r.corta})`, r.corta === 0);
    t(`contra un aturdido es crítico ×2 (${JSON.stringify(r.critico)})`, r.critico.length === 1 && r.critico[0].crit && Math.abs(r.critico[0].daño - 16) < 0.05);
    t(`en guardia no se pega (${JSON.stringify(r.guardia)})`, r.guardia.bloqueando && r.guardia.pega === false);
    t(`la guardia: de frente el 20 %, de espaldas entero (${JSON.stringify(r.guardia.eventos)})`,
      JSON.stringify(r.guardia.eventos) === '[["blocked",2.4],["hurt",12]]');
    t(`parry: sin daño y lo aturde (${JSON.stringify(r.parry)})`, JSON.stringify(r.parry.eventos) === '["parry"]' && r.parry.aturdido);
    t(`dos golpes juntos: entra uno (${r.respiro})`, r.respiro === 1);
    t(`F30: el golpe congela su pose un instante y después reacciona (${JSON.stringify(r.pausa)})`, r.pausa.quieto < 0.002 && r.pausa.después > 0.02);
    t(`F30: recibir un golpe sacude la cámara, y no con el temblor apagado (${JSON.stringify(r.temblor)})`, r.temblor.normal > r.temblor.apagado + 0.03);
    t(`F31: fijar elige al soldado, el golpe va hacia él aunque mires a otro lado y soltar lo limpia (${JSON.stringify(r.fijar)})`,
      r.fijar.objetivo && r.fijar.golpe === 1 && r.fijar.suelto);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('golpe.json', outDir('golpe')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`golpe: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await meleeCheck()) ? 0 : 1);
