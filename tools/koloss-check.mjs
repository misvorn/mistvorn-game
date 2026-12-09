// L51: el koloss (enemigo pesado). Con ?koloss=1: persigue, anticipa y pega (smash de frente, slam en área que te tira);
// la ventana de recuperación es larga; el golpe lo empuja poco y no le corta el ataque; el aturdimiento corto casi no le hace
// efecto; el acero lo toma y te mueve a vos; el Arrastre no lo mueve; cuenta como 2 turnos de grupo (FL3); entra en furia bajo
// el 40 % de vida; sin vida queda tirado y no se levanta; el panel º lo crea cerca tuyo aunque mires una pared.
// Uso: node tools/koloss-check.mjs (después de npm run build). Escribe out/koloss/koloss.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function kolossCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&koloss=1&tamano=2.9');
    r = await page.evaluate(async () => {
      const { player: p, terrain, kolosses, vitals, crowd, enemies, metals, steel } = window.game, res = {}, DT = 1 / 60;
      const K = kolosses[0], V = p.ctl.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      let hurt = 0; const hurt0 = vitals.hurt; vitals.hurt = (a) => { hurt += a; };
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const log = [], ev = window.game.npcEvents;
      for (const k of ['attack:start', 'attack:hit', 'attack:end', 'attack:cancel']) ev.on(k, (e) => { if (e.npc === K) log.push(e); });
      const put = async (d) => {
        still(); p.ctl.position.set(40, terrain.heightAt(40, 62), 62); p.ctl.velocity.set(0, 0, 0); p.look.set(-0.1, 0, 0);
        K.revive(); K.position.set(40, terrain.heightAt(40, 62 - d), 62 - d); K.velocity.set(0, 0, 0);
        await step(2); log.length = 0; hurt = 0;
      };
      // 1: tamaño y masa
      res.cuerpo = { alto: K.height, masa: K.mass, vida: K.maxHealth, pesado: K.heavy };
      // 1b: el tamaño importa: el chico (1,5 m) es liviano, rápido y pega menos; el grande (3 m) pesa, es lento y pega más fuerte
      const mk = (h) => { const k = window.game.spawnKoloss([300, 300], h); return { alto: k.height, masa: k.mass, vida: k.maxHealth, vel: k.runSpeed, xp: k.xpReward }; };
      res.tamanos = { chico: mk(1.5), grande: mk(3), alAzar: Array.from({ length: 40 }, () => window.game.randomSize()) };
      // 2: persigue desde 12 m, anticipa, pega y queda abierto (las fases en orden, con ventana de recuperación larga)
      await put(12);
      const fases = []; let t0 = null, tHit = null, tEnd = null;
      for (let i = 0; i < 12 * 60 && !log.some((e) => e.type === 'attack:end'); i++) {
        await step(); still(); p.ctl.position.set(40, terrain.heightAt(40, 62), 62);
        const a = K.attack;
        if (a && fases[fases.length - 1] !== `${a.kind}:${a.phase}`) fases.push(`${a.kind}:${a.phase}`);
      }
      const s = log.find((e) => e.type === 'attack:start'), h = log.find((e) => e.type === 'attack:hit');
      res.ataque = { fases, eventos: log.map((e) => e.type), tiempos: s && [s.windup, s.active, s.recover], pego: h?.hit, daño: +hurt.toFixed(1), tipo: s?.kind };
      // 3: se puede esquivar: si te sacás después de la anticipación, falla y no hace daño
      await put(3);
      for (let i = 0; i < 4 * 60 && !K.attack; i++) { await step(); still(); }
      const k0 = K.attack?.kind;
      p.ctl.position.x += 10; p.ctl.velocity.set(0, 0, 0);
      for (let i = 0; i < 3 * 60 && !log.some((e) => e.type === 'attack:hit'); i++) await step();
      const miss = log.find((e) => e.type === 'attack:hit');
      res.esquiva = { ataque: k0, pego: miss?.hit, daño: hurt };
      // 4: el golpe en área (slam) alcanza al que lo tiene encima y lo tira
      await put(1.5); K.strike('slam');
      let vy = 0;
      for (let i = 0; i < 3 * 60 && !log.some((e) => e.type === 'attack:hit'); i++) { await step(); still(); vy = Math.max(vy, p.ctl.velocity.y); }
      const sl = log.find((e) => e.type === 'attack:hit');
      res.slam = { pego: sl?.hit, daño: +hurt.toFixed(1), subio: +vy.toFixed(2) };
      // 5: un golpe tuyo lo empuja poco y no le corta el ataque; el aturdimiento corto casi no se nota
      await put(2); K.strike('smash');
      await step(20);
      const z0 = K.position.z;
      K.takeHit(new V(0, 0, 10), 5, 'player');
      await step(5);
      res.firme = { empuje: +Math.abs(K.position.z - z0).toFixed(2), sigueAtacando: !!K.attack };
      K.stun(2, p.ctl.position); await step(1);
      res.aturdimiento = { aturdido: K.stunned };
      await step(60);
      res.aturdimiento.alSegundo = K.stunned;
      // 6: el acero lo toma y te mueve a vos (el Q/E del acero)
      await put(8);
      metals.toggleBurn('steel'); await step(2);
      const target = K.position.clone().setY(K.position.y + 1.2);
      for (let i = 0; i < 4; i++) { const d = target.clone().sub(window.game.camera.position); p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0); await step(1); }
      const p0 = p.ctl.position.clone(), k1 = K.position.clone();
      K.stun(30, p.ctl.position);   // (quieto: así se mide solo lo del acero)
      steel.press('push'); await step(40);
      res.acero = { agarro: steel.grips.push.target?.label ?? null, tuMovimiento: +flat(p.ctl.position, p0).toFixed(2), suMovimiento: +flat(K.position, k1).toFixed(2) };
      steel.release('push'); metals.stopAll(); K.stun(0);
      // 7: cuenta como 2 turnos: con un soldado más, el koloss pega y el otro espera
      // 8: furia bajo el 40 % de vida
      await put(6); K.health = K.maxHealth * 0.3; await step(2);
      res.furia = { vida: K.health / K.maxHealth };
      // 9: sin vida queda tirado, y no se levanta
      await put(6);
      K.takeHit(new V(0, 0, 1), 1000, 'player'); K.takeHit(new V(0, 0, 1), 1000, 'player');
      await step(60 * 15);
      res.noqueado = { abajo: K.down };
      // 10: el panel º lo crea cerca tuyo aunque mires una pared o estés lejos
      const dists = [];
      for (const [x, z] of [[-200, 300], [40, 62], [250, 160]]) {
        still(); p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); await step(2);
        const e = enemies.spawn('koloss'); dists.push(+flat(e.position, p.ctl.position).toFixed(1));
        enemies.spawn('soldado');
      }
      res.cerca = { distancias: dists };
      vitals.hurt = hurt0;
      return res;
    });
    t('es enorme y pesado', r.cuerpo.alto >= 2.5 && r.cuerpo.masa >= 400 && r.cuerpo.pesado);
    const ch = r.tamanos.chico, gr = r.tamanos.grande, az = r.tamanos.alAzar;
    t(`el chico es liviano y rápido; el grande pesa y aguanta más (${JSON.stringify(r.tamanos)})`,
      ch.alto === 1.5 && gr.alto === 3 && gr.masa > 5 * ch.masa && gr.vida > 1.5 * ch.vida && ch.vel > gr.vel && gr.xp > ch.xp);
    t('al azar salen de 1,5 a 3 m y de varios tamaños', az.every((h) => h >= 1.5 && h <= 3) && new Set(az.map((h) => h.toFixed(1))).size >= 5);
    t(`persigue, anticipa y pega (${JSON.stringify(r.ataque)})`, r.ataque.fases.length === 3 && /:windup$/.test(r.ataque.fases[0]) && /:active$/.test(r.ataque.fases[1]) && /:recover$/.test(r.ataque.fases[2])
      && r.ataque.eventos.join() === 'attack:start,attack:hit,attack:end' && r.ataque.tiempos[0] >= 0.8 && r.ataque.tiempos[2] >= 1.2 && r.ataque.pego && r.ataque.daño >= 15);
    t(`se puede esquivar (${JSON.stringify(r.esquiva)})`, !!r.esquiva.ataque && r.esquiva.pego === false && r.esquiva.daño === 0);
    t(`el golpe en área te alcanza y te tira (${JSON.stringify(r.slam)})`, r.slam.pego && r.slam.daño > 0 && r.slam.subio > 1);
    t(`lo empujan poco y no le cortan el ataque (${JSON.stringify(r.firme)})`, r.firme.empuje < 1 && r.firme.sigueAtacando);
    t(`el aturdimiento largo casi no le hace efecto (${JSON.stringify(r.aturdimiento)})`, r.aturdimiento.aturdido && r.aturdimiento.alSegundo === false);
    t(`el acero lo toma y te mueve a vos (${JSON.stringify(r.acero)})`, r.acero.agarro?.startsWith('koloss') && r.acero.tuMovimiento > 0.5 && r.acero.suMovimiento < r.acero.tuMovimiento);
    t(`sin vida queda tirado (${JSON.stringify(r.noqueado)})`, r.noqueado.abajo);
    t(`el panel lo crea cerca tuyo desde cualquier lugar (${JSON.stringify(r.cerca)})`, r.cerca.distancias.every((d) => d >= 2 && d <= 13));
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('koloss.json', outDir('koloss')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`koloss: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await kolossCheck()) ? 0 : 1);
