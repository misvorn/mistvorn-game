// El soldado de prueba (L27): en el juego sin pantalla, con un soldado (?soldados=1). Que una moneda rápida le pegue
// (daño, barra de vida y queda provocado), que entonces te persiga y te pegue con la lanza, que sin provocar solo te
// mire, que el acero lo empuje y el hierro lo traiga, que sin vida quede noqueado (experiencia y monedas) y se levante
// con toda la vida, y que solo recorra su ronda.
// Uso: node tools/soldier-check.mjs (después de npm run build). Escribe out/soldado/soldado.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function soldierCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=1');
    r = await page.evaluate(async () => {
      const { player: p, coins, terrain, camera, metals, steel, vitals, progress, soldiers } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor, S = soldiers[0];
      const step = (n = 1) => window.lab.step(DT, n);
      let hurt = 0, xp = 0;
      const hurt0 = vitals.hurt, xp0 = progress.addXp;
      vitals.hurt = (a) => { hurt += a; hurt0(a); };
      progress.addXp = (a) => { xp += a; return xp0(a); };
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      // el jugador en (x, z) y el soldado `d` m adelante (hacia -z), quietos, de pie y sin provocar
      const put = async (x, z, d) => {
        steel.release('push'); steel.release('pull'); metals.stopAll(); coins.collect();
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); still(); p.look.set(-0.1, 0, 0);
        S.revive(); S.position.set(x, terrain.heightAt(x, z - d), z - d); S.velocity.set(0, 0, 0);
        await step(2);
      };
      const aimAt = async (pt) => {
        for (let i = 0; i < 4; i++) {
          const d = pt.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
      };
      const chest = () => S.position.clone().setY(S.position.y + 1.2);

      // 1: sin provocar, cerca: se acerca y te mira, pero no pega
      await put(0, 90, 8);
      hurt = 0; await step(240);
      res.sinProvocar = { modo: S.mode(), distancia: +flat(S.position, p.ctl.position).toFixed(2), daño: hurt };

      // 2: una moneda rápida: daño, barra y provocado; después te persigue y te pega
      await put(0, 90, 6);
      await step(40);   // (la recarga de la moneda)
      const h0 = S.health;
      const from = p.ctl.position.clone().setY(p.ctl.position.y + 1.3);
      const coin = coins.throw(chest().sub(from));
      for (let i = 0; i < 30 && S.health === h0; i++) await step();
      res.moneda = { tirada: !!coin, daño: +(h0 - S.health).toFixed(1), provocado: S.provoked(), enCombate: S.inCombat,
        evento: coins.events.some((e) => e.type === 'hitBody' && e.body === S) };
      hurt = 0; await step(300);
      res.persigue = { modo: S.mode(), distancia: +flat(S.position, p.ctl.position).toFixed(2), daño: hurt };

      // 3 (L49): ni el acero lo empuja ni el hierro lo trae, armado o no (a la gente, solo con las habilidades de hierro)
      await put(0, 90, 6);
      metals.toggleBurn('steel'); await step(2);
      await aimAt(chest());
      const e0 = flat(S.position, p.ctl.position);
      steel.press('push'); await step(30);
      res.empuje = { agarro: steel.grips.push.target?.label, desde: +e0.toFixed(2), hasta: +flat(S.position, p.ctl.position).toFixed(2) };
      steel.release('push'); metals.stopAll();
      await put(0, 90, 12);
      metals.toggleBurn('iron'); await step(2);
      await aimAt(chest());
      const t0 = flat(S.position, p.ctl.position);
      steel.press('pull'); await step(30);
      res.tiron = { agarro: steel.grips.pull.target?.label, desde: +t0.toFixed(2), hasta: +flat(S.position, p.ctl.position).toFixed(2) };
      steel.release('pull'); metals.stopAll();
      // L49: desarmado (sin metal en la mano) no es un blanco
      await put(0, 90, 12);
      S.disarm(30); metals.toggleBurn('iron'); await step(2);
      await aimAt(chest());
      steel.press('pull'); await step(10);
      res.desarmado = { agarro: steel.grips.pull.target?.label ?? null };
      steel.release('pull'); metals.stopAll(); S.disarm(0);

      // 4: sin vida: noqueado, experiencia y monedas una sola vez; a los 8 s se levanta con toda la vida
      await put(0, 90, 6);
      const n0 = coins.coins.length;
      xp = 0;
      S.takeHit(new V(0, 0, -1), 1000, 'player');
      S.takeHit(new V(0, 0, -1), 1000, 'player');
      res.noqueado = { abajo: S.down, xp, monedas: coins.coins.length - n0 };
      await step(60 * 5);
      res.noqueado.sigueAbajo = S.down;
      await step(60 * 4);
      res.noqueado.levantado = !S.down && S.health === S.maxHealth;

      // 5: lejos de todo, recorre su ronda
      await put(0, 90, 60);
      const r0 = S.position.clone();
      let patrulla = false;
      for (let i = 0; i < 8 * 60; i++) { await step(); if (S.mode() === 'patrol') patrulla = true; }
      res.ronda = { patrulla, anduvo: +flat(S.position, r0).toFixed(2) };
      vitals.hurt = hurt0; progress.addXp = xp0;
      return res;
    });
    t(`sin provocar se acerca y te mira sin pegarte (${JSON.stringify(r.sinProvocar)})`,
      r.sinProvocar.modo === 'chase' && r.sinProvocar.distancia > 1.8 && r.sinProvocar.distancia < 3.5 && r.sinProvocar.daño === 0);
    t(`una moneda le pega: daño, barra y provocado (${JSON.stringify(r.moneda)})`,
      r.moneda.tirada && r.moneda.evento && r.moneda.daño >= 3 && r.moneda.provocado && r.moneda.enCombate);
    t(`provocado te persigue y te pega con la lanza (${JSON.stringify(r.persigue)})`,
      r.persigue.modo === 'chase' && r.persigue.distancia < 2.6 && r.persigue.daño >= 24);
    t(`L49: el acero no lo empuja (${JSON.stringify(r.empuje)})`, r.empuje.agarro !== 'soldado');
    t(`L49: el hierro no lo trae (${JSON.stringify(r.tiron)})`, r.tiron.agarro !== 'soldado');
    t(`L49: desarmado tampoco (${JSON.stringify(r.desarmado)})`, r.desarmado.agarro !== 'soldado');
    t(`sin vida queda noqueado, da 180 de experiencia y 4 a 8 monedas una vez (${JSON.stringify(r.noqueado)})`,
      r.noqueado.abajo && r.noqueado.xp === 180 && r.noqueado.monedas >= 4 && r.noqueado.monedas <= 8);
    t('a los 8 s se levanta con toda la vida', r.noqueado.sigueAbajo && r.noqueado.levantado);
    t(`solo, recorre su ronda (${JSON.stringify(r.ronda)})`, r.ronda.patrulla && r.ronda.anduvo > 1);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('soldado.json', outDir('soldado')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`soldado: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await soldierCheck()) ? 0 : 1);
