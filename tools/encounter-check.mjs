// L52: el encuentro de referencia (?encuentro). Que arranque esperando, empiece al entrar a la arena, mande las cuatro
// oleadas (soldados, lanzamonedas, koloss), se gane al vencerlas a todas (por cuerpo a cuerpo, monedas y control), se
// pierda al morir, el reinicio (Y) deje todo limpio y lleno, y que la arena tenga altura (plataforma), cobertura y anclas.
// Uso: node tools/encounter-check.mjs (después de npm run build). Escribe out/encuentro/encuentro.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function encounterCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&encuentro');
    r = await page.evaluate(async () => {
      const { player: p, terrain, encounter: E, enemies, vitals, registry, camera, metals, coins } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const AT = [56, 84];
      const flat = (a, b) => Math.hypot(a.x - b[0], a.z - b[1]);
      res.inicio = { estado: E.state, distancia: +flat(p.ctl.position, AT).toFixed(1), enemigos: enemies.count };
      // la arena: la plataforma (altura), y anclas de hierro cerca
      const top = p.ctl.cast(new V(AT[0], terrain.heightAt(...AT) + 8, AT[1]), new V(0, -1, 0), 12, false);
      res.arena = { plataforma: top ? +(top.point.y - terrain.heightAt(...AT)).toFixed(2) : null, anclas: registry.list().filter((i) => i.kind === 'fixed' && Math.hypot(i.position.x - AT[0], i.position.z - AT[1]) < 25).length };
      // entrar: cuenta y primera oleada
      p.ctl.position.set(AT[0] - 8, terrain.heightAt(AT[0] - 8, AT[1] + 8), AT[1] + 8); still();
      await step(5);
      res.entrar = { estado: E.state };
      await step(60 * 3.2);
      res.primera = { estado: E.state, oleada: E.wave, vivos: E.alive().length, tipos: E.foes.map((f) => f.kind) };
      // vienen a buscarte (el aviso los trae desde el borde)
      const d0 = E.alive().map((f) => flat(f.position, AT));
      await step(60 * 4);
      res.vienen = { antes: d0.map((x) => +x.toFixed(0)), despues: E.alive().map((f) => +flat(f.position, AT).toFixed(0)) };
      // las oleadas: cada una se vence de una forma distinta (cuerpo a cuerpo, monedas, controles), hasta ganar
      const killBy = (f, how) => {
        const imp = new V(0, 0, -1);
        if (how === 'coin') f.takeHit(imp, 1000, 'player', 'coin');
        else if (how === 'stun') { f.stun(2, p.ctl.position); f.takeHit(imp, 1000, 'player'); }
        else f.takeHit(imp, 1000, 'player', 'melee');
      };
      const tipos = [res.primera.tipos];
      for (let w = 0; w < 4; w++) {
        if (w > 0) { await step(60 * 5); still(); tipos.push(E.foes.map((f) => f.kind)); }
        const how = ['melee', 'coin', 'stun', 'melee'][w];
        for (let k = 0; k < 3; k++) for (const f of E.alive()) killBy(f, how);
        await step(5);
      }
      await step(10);
      res.ganar = { estado: E.state, oleadas: tipos };
      // reiniciar: limpio, lleno y en la entrada
      vitals.health = 10; coins.held = 3;
      E.restart(); await step(2);
      res.reinicio = { estado: E.state, enemigos: enemies.count, vida: vitals.health === vitals.maxHealth, entrada: +flat(p.ctl.position, [34, 90]).toFixed(1), monedas: coins.held };
      // perder: entrar, empezar y morir
      p.ctl.position.set(AT[0] - 8, terrain.heightAt(AT[0] - 8, AT[1] + 8), AT[1] + 8);
      await step(60 * 3.5);
      const antes = E.state;
      vitals.fixed = false; vitals.hurt(9999); await step(5);
      res.perder = { antes, estado: E.state, muerto: vitals.dead };
      await step(60 * 12);
      res.perder.reinicio = E.state;
      return res;
    });
    t(`arranca esperando, lejos de la arena y sin enemigos (${JSON.stringify(r.inicio)})`, r.inicio.estado === 'waiting' && r.inicio.distancia > 20 && r.inicio.enemigos === 0);
    t(`la arena tiene altura y anclas (${JSON.stringify(r.arena)})`, r.arena.plataforma > 1.8 && r.arena.anclas >= 5);
    t(`al entrar hay cuenta y sale la primera oleada de soldados (${JSON.stringify(r.entrar)} ${JSON.stringify(r.primera)})`, r.entrar.estado === 'countdown'
      && r.primera.estado === 'running' && r.primera.oleada === 0 && r.primera.vivos === 3 && r.primera.tipos.every((k) => k === 'soldado'));
    t(`vienen a buscarte (${JSON.stringify(r.vienen)})`, r.vienen.despues.length > 0 && r.vienen.despues.reduce((a, b) => a + b, 0) < r.vienen.antes.reduce((a, b) => a + b, 0) - 6);
    const ol = r.ganar.oleadas;
    t(`las cuatro oleadas traen soldados, un lanzamonedas y un koloss, y se gana (${JSON.stringify(r.ganar)})`, ol.length === 4 && ol[1].includes('lanzamonedas') && ol[2].includes('koloss') && ol[3].includes('koloss') && ol[3].includes('lanzamonedas') && r.ganar.estado === 'won');
    t(`el reinicio saca a todos, te llena y te deja en la entrada (${JSON.stringify(r.reinicio)})`, r.reinicio.estado === 'waiting' && r.reinicio.enemigos === 0 && r.reinicio.vida && r.reinicio.entrada < 3 && r.reinicio.monedas >= 100);
    t(`al morir se pierde y al volver a la entrada se reinicia (${JSON.stringify(r.perder)})`, r.perder.antes === 'running' && r.perder.estado === 'lost' && r.perder.muerto && r.perder.reinicio === 'waiting');
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('encuentro.json', outDir('encuentro')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`encuentro: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await encounterCheck()) ? 0 : 1);
