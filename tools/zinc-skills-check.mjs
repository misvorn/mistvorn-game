// Las habilidades de cinc (L83): en el juego sin pantalla, con tres soldados (?soldados=3), aprendidas y en ranuras:
// Provocar, Discordia (barra de 3 s, control 10 s), Contagio, Arenga y Estallido (3 cargas).
// Uso: node tools/zinc-skills-check.mjs (después de npm run build). Escribe out/cinc/cinc.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function zincSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=3');
    r = await page.evaluate(async () => {
      const { player: p, terrain, progress, slots, soldiers, metals, melee, vitals, camera, zincSkills: K } = window.game, res = {}, DT = 1 / 60;
      const [A, B, C] = soldiers, V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      slots.noCooldown = true; vitals.fixed = false;
      const keys = { zinc_provoke: 'Digit1', zinc_discord: 'Digit2', zinc_contagion: 'Digit3', zinc_rally: 'Digit4', zinc_burst: 'Digit5' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const flat = (s, q = p.ctl.position) => +Math.hypot(s.position.x - q.x, s.position.z - q.z).toFixed(1);
      const place = (s, x, z) => { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); };
      const put = async (a, b, c) => {
        metals.stopAll(); melee.block(false); K.reset();
        for (const k of Object.keys(metals.reserve)) metals.reserve[k] = metals.maxReserve(k);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        for (const [s, [x, z]] of [[A, a], [B, b], [C, c]]) { place(s, x, z); s.untame(); }
        await step(5);
      };
      const far = [[70, 20], [90, 20]];

      // 1: Provocar: A y B (a 12 y 15 m) quedan enardecidos y vienen a vos; C (60 m) no; 1 carga cada uno
      await put([0, 78], [8, 80], [60, 40]);
      res.provocar = { usa: await tap('zinc_provoke'), a: A.rioted, b: B.rioted, c: C.rioted, cargas: K.charges(A) };
      const d0 = flat(A); await step(90);
      res.provocar.viene = flat(A) < d0 - 2;

      // 2: Discordia: barra de 3 s sobre A (15 m adelante); sale: controlado 10 s; con B cerca, lo ataca; 1 carga
      await put([0, 75], [3, 75], far[1]);
      res.discordia = { usa: await tap('zinc_discord'), barra: K.casting };
      await step(60); res.discordia.aMitad = !A.controlled;
      await step(150);
      B.maxHealth = B.health = 5000;   // (que no muera: los muertos salen de la lista de gente)
      const hpB = B.health;
      Object.assign(res.discordia, { controlado: A.controlled, carga: K.charges(A) });
      await step(60 * 5);
      res.discordia.pelea = B.health < hpB;
      await step(60 * 6); res.discordia.termina = !A.controlled;
      // sin otro enemigo cerca: se queda quieto
      await put([0, 75], far[0], far[1]);
      await tap('zinc_discord'); await step(60 * 6);
      const q0 = A.position.clone(); await step(90);
      res.discordia.quieto = A.controlled && Math.hypot(A.position.x - q0.x, A.position.z - q0.z) < 0.5;
      // se corta si lo perdés de vista (girás)
      await put([0, 75], far[0], far[1]);
      await tap('zinc_discord'); p.look.set(-0.1, 2, 0); await step(5);
      res.discordia.corta = !K.casting && K.events.some((e) => e.type === 'discordCancel' && e.why === 'lost');
      p.look.set(-0.1, 0, 0);
      // y si te hieren
      await put([0, 75], far[0], far[1]);
      await tap('zinc_discord'); vitals.hurt?.(5); await step(3);
      res.discordia.cortaHerido = !K.casting;

      // 3: Contagio: sin emoción no hace nada; con A enardecido, B (a 3 m) se enardece; 1 carga en A
      await put([0, 75], [3, 75], far[1]);
      res.contagio = { sinEmocion: !(await tap('zinc_contagion')) };
      A.riot(10); await step(2);
      res.contagio.usa = await tap('zinc_contagion');
      res.contagio.b = B.rioted; res.contagio.c = C.rioted; res.contagio.carga = K.charges(A);

      // 4: Arenga: vos +25 % de daño, el aliado (domado) +25 % de poder; a los 10 s vuelve
      await put([0, 80], [4, 90], far[1]);
      B.tame(60, p.ctl); const pw0 = B.power; await step(2);
      res.arenga = { usa: await tap('zinc_rally'), activa: K.rallied, fury: melee.fury(), aliado: pw0 ? +(B.power / pw0).toFixed(2) : null };
      await step(60 * 11);
      res.arenga.termina = !K.rallied && melee.fury() === 1 && (!pw0 || B.power === pw0);

      // 4b: Estallido: sin 3 cargas no; con 3 explota a A (15 m) y a B (3 m), no a C (lejos); gasta las cargas
      await put([0, 75], [3, 75], far[1]);
      res.estallido = { sin: !(await tap('zinc_burst')) };
      for (let i = 0; i < 3; i++) await tap('zinc_provoke');
      const hA = A.health, hB = B.health, hC = C.health;
      res.estallido.cargas = K.charges(A);
      res.estallido.usa = await tap('zinc_burst');
      Object.assign(res.estallido, { a: +(hA - A.health).toFixed(1), b: +(hB - B.health).toFixed(1), c: +(hC - C.health).toFixed(1), despues: K.charges(A) });
      return res;
    });
    const pr = r.provocar, di = r.discordia, co = r.contagio, ar = r.arenga, es = r.estallido;
    t(`Provocar: enardece a los cercanos y vienen a vos, 1 carga, el lejano no (${JSON.stringify(pr)})`, pr.usa && pr.a && pr.b && !pr.c && pr.cargas === 1 && pr.viene);
    t(`Discordia: barra de 3 s, controlado 10 s, pelea con el que tiene cerca, quieto sin nadie, se corta (${JSON.stringify(di)})`,
      di.usa && di.barra && di.aMitad && di.controlado && di.carga === 1 && di.pelea && di.termina && di.quieto && di.corta && di.cortaHerido);
    t(`Contagio: sin emoción nada; con ella se pega al cercano, 1 carga (${JSON.stringify(co)})`, co.sinEmocion && co.usa && co.b && !co.c && co.carga === 1);
    t(`Arenga: +25 % de daño tuyo y de tu aliado, y a los 10 s vuelve (${JSON.stringify(ar)})`, ar.usa && ar.activa && ar.fury === 1.25 && (ar.aliado === null || ar.aliado === 1.25) && ar.termina);
    t(`Estallido: con 3 cargas explota en área (no al lejano) y las gasta (${JSON.stringify(es)})`, es.sin && es.cargas === 3 && es.usa && es.a > 20 && es.b > 10 && es.c === 0 && es.despues === 0);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('cinc.json', outDir('cinc')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de cinc: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await zincSkillsCheck()) ? 0 : 1);
