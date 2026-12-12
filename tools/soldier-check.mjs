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
        S.standFacing(p.ctl.position, 2);   // (FE1: he only sees ahead: looking at her, as before)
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

      // 0 (L87): a 10 m y a la vista no te persigue de una: primero sospecha (se queda mirando), y recién con la barra llena da la alarma
      await put(0, 90, 10); await step(25);
      res.sospecha = { al0_4: S.mode(), nivel: +(S.susp?.level ?? 0).toFixed(2), signo: S.susp?.stage ?? null };
      await step(60 * 4);
      res.sospecha.alFinal = S.mode();
      // FE1: sólo ve hacia adelante: a 5 m por la espalda no sospecha; agachada a 8 m de frente, tampoco (de pie, sí: el 0)
      await put(0, 90, 5); S.standFacing(S.position.clone().setZ(S.position.z - 5));
      await step(60 * 3);
      res.vision = { espalda: { modo: S.mode(), nivel: +(S.susp?.level ?? 0).toFixed(2) } };
      await put(0, 90, 8); p.drive = { ...p.drive, crouch: true }; await step(1); still(); await step(60 * 3);
      res.vision.agachada = { agachada: !!p.ctl.crouched, modo: S.mode(), nivel: +(S.susp?.level ?? 0).toFixed(2) };
      p.drive = { ...p.drive, crouch: true }; await step(1); still(); await step(10);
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

      // 4: sin vida: muere, experiencia y monedas una sola vez; no se levanta (L51) y revienta (F32): otro soldado, que
      // este desaparece
      await put(0, 90, 30);
      const D = window.game.enemies.spawn('soldado', 'medio');
      D.position.set(0, terrain.heightAt(0, 84), 84); D.velocity.set(0, 0, 0);
      const n0 = coins.coins.length;
      xp = 0;
      D.takeHit(new V(0, 0, -1), 1000, 'player');
      D.takeHit(new V(0, 0, -1), 1000, 'player');
      res.noqueado = { abajo: D.down, xp, monedas: coins.coins.length - n0 };
      await step(60 * 5);
      res.noqueado.sigueAbajo = D.down;
      res.noqueado.levantado = !D.down;   // (L51: muerto no se levanta)
      res.noqueado.reventó = !soldiers.includes(D) && !D.man.object.parent;

      // 5: lejos de todo, recorre su ronda
      await put(0, 90, 60);
      const r0 = S.position.clone();
      let patrulla = false;
      for (let i = 0; i < 8 * 60; i++) { await step(); if (S.mode() === 'patrol') patrulla = true; }
      res.ronda = { patrulla, anduvo: +flat(S.position, r0).toFixed(2) };
      // FL4: el contrato del ataque (fases y eventos), el fallo, el barrido de cerca, el bloqueo, la línea de vista y el oído
      const log = [], ev = window.game.npcEvents;
      for (const k of ['attack:start', 'attack:hit', 'attack:end', 'attack:cancel']) ev.on(k, (e) => { if (e.npc === S) log.push(e); });
      const prov = () => S.onHit('player');
      // 6: provocado y a 4 m: un ataque con sus tres fases en orden, attack:start → attack:hit → attack:end
      await put(0, 90, 4); log.length = 0; prov();
      const fases = [];
      for (let i = 0; i < 4 * 60 && !log.some((e) => e.type === 'attack:end'); i++) {
        await step(); prov();
        const ph = S.attack && S.attack.kind !== 'backstep' && `${S.attack.kind}:${S.attack.phase}`;   // (FL3: el grupo lo frena a 0,9 m de vos y el paso atrás que sigue no es parte del ataque)
        if (ph && fases[fases.length - 1] !== ph) fases.push(ph);
      }
      res.contrato = { fases, eventos: log.filter((e) => e.kind !== 'backstep').map((e) => e.type), tiempos: log[0] && [log[0].windup, log[0].active, log[0].recover] };
      // 7: empieza a atacar y te alejás 8 m de costado: falla (attack:hit sin pegar) y no hace daño
      await put(0, 90, 30); await step(120);   // (FL3: que se le pase el paso atrás del ataque anterior)
      await put(0, 90, 2.2); log.length = 0; hurt = 0; prov();
      for (let i = 0; i < 3 * 60 && !S.attack; i++) { await step(); prov(); }
      const k0 = S.attack?.kind;
      p.ctl.position.x += 8; p.ctl.velocity.set(0, 0, 0);
      for (let i = 0; i < 2 * 60 && !log.some((e) => e.type === 'attack:hit'); i++) await step();
      const fallo = log.find((e) => e.type === 'attack:hit');
      res.fallo = { ataque: k0, pego: fallo?.hit, daño: hurt };
      // 8: pegado a él (1,2 m): el barrido, que te alcanza
      await put(0, 90, 30); await step(120);   // (que se le pase la pausa del ataque anterior: si no, retrocede)
      await put(0, 90, 1.2); log.length = 0; hurt = 0; prov();
      for (let i = 0; i < 4 * 60 && !log.some((e) => e.type === 'attack:hit'); i++) { await step(); prov(); p.ctl.position.set(0, terrain.heightAt(0, 90), 90); }
      const barre = log.find((e) => e.type === 'attack:hit');
      res.barrido = { ataque: barre?.kind, pego: barre?.hit, resultado: barre?.result, daño: hurt };
      // 9: le pegás de frente con los puños y "decide" bloquear (azar forzado): block, poco daño
      await put(0, 90, 1.6); log.length = 0; prov();
      await step(60);
      const rnd = Math.random; Math.random = () => 0;
      const vida0 = S.health;
      S.takeHit(new V(0, 0, -2), 10, 'player', 'melee');
      Math.random = rnd;
      res.bloqueo = { evento: log.filter((e) => e.type === 'attack:start').map((e) => e.kind).pop(), daño: +(vida0 - S.health).toFixed(1) };
      await step(60);
      // 10: detrás de una pared a menos de 14 m no te ve; si alguien pelea cerca, te oye y viene
      const dirs = Array.from({ length: 24 }, (_, i) => new V(Math.sin(i / 24 * Math.PI * 2), 0, Math.cos(i / 24 * Math.PI * 2)));
      let wall = null;
      for (const [x, z] of [[-22, 50], [0, 60]]) {   // (el barrio de casas de prueba)
        p.ctl.position.set(x, terrain.heightAt(x, z), z);
        const eye = p.ctl.position.clone().setY(p.ctl.position.y + 1.4);
        for (const d of dirs) {
          const h = p.ctl.cast(eye, d, 10, false);
          if (h && h.distance > 3 && h.distance < 9) { wall = { x, z, d, near: h.distance, far: h.distance + 3.5 }; break; }
        }
        if (wall) break;
      }
      if (wall) {
        const { x, z, d, near, far } = wall;
        S.revive(); S.stun(0, null);
        await put(0, 90, 40); await step(30);   // (lejos: deja de perseguirte y espera)
        const sx = x + d.x * far, sz = z + d.z * far;
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); still();
        S.position.set(sx, terrain.heightAt(sx, sz), sz); S.velocity.set(0, 0, 0);
        // (lo deja quieto en espera: así no se asoma por la ronda)
        await step(90);
        const visto = S.mode() === 'chase';
        const otro = window.game.enemies.spawn('soldado');
        const ox = x + d.x * Math.min(3, near - 1), oz = z + d.z * Math.min(3, near - 1);   // del lado tuyo de la pared
        otro.position.set(ox, terrain.heightAt(ox, oz), oz);
        for (let i = 0; i < 60; i++) { otro.markCombat(); await step(); }
        res.vista = { pared: +far.toFixed(1), loVio: visto, loOyo: S.mode() === 'chase' };
        window.game.enemies.clear?.();
      } else res.vista = { pared: null };
      // FE1: uno nuevo (hostil), de espaldas a 6 m: no te ve hasta que una moneda le pega, y ahí se da vuelta y te persigue
      {
        const x = 0, z = 90, g = window.game.enemies.spawn('soldado', [x, z - 6]);
        steel.release('push'); steel.release('pull'); metals.stopAll(); coins.collect();
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); still();
        g.position.set(x, terrain.heightAt(x, z - 6), z - 6); g.velocity.set(0, 0, 0); g.standFacing(new V(x, 0, z - 12));
        await step(90);
        const antes = g.mode();
        coins.throw(g.position.clone().setY(g.position.y + 1.2).sub(p.ctl.position.clone().setY(p.ctl.position.y + 1.3)));
        await step(60 * 2);
        res.vision.golpeDeAtras = { antes, despues: g.mode() };
        window.game.enemies.clear?.();
      }
      vitals.hurt = hurt0; progress.addXp = xp0;
      return res;
    });
    t(`sin provocar se acerca y te mira sin pegarte (${JSON.stringify(r.sinProvocar)})`,
      r.sinProvocar.modo === 'chase' && r.sinProvocar.distancia > 1.8 && r.sinProvocar.distancia < 3.5 && r.sinProvocar.daño === 0);
    t(`una moneda le pega: daño, barra y provocado (${JSON.stringify(r.moneda)})`,
      r.moneda.tirada && r.moneda.evento && r.moneda.daño >= 3 && r.moneda.provocado && r.moneda.enCombate);
    t(`provocado te persigue y te pega con la lanza (${JSON.stringify(r.persigue)})`,
      r.persigue.modo === 'chase' && r.persigue.distancia < 3.2 && r.persigue.daño >= 20);
    t(`L49: el acero no lo empuja (${JSON.stringify(r.empuje)})`, r.empuje.agarro !== 'soldado');
    t(`L49: el hierro no lo trae (${JSON.stringify(r.tiron)})`, r.tiron.agarro !== 'soldado');
    t(`L49: desarmado tampoco (${JSON.stringify(r.desarmado)})`, r.desarmado.agarro !== 'soldado');
    t(`sin vida queda noqueado, da 180 de experiencia y 4 a 8 monedas una vez (${JSON.stringify(r.noqueado)})`,
      r.noqueado.abajo && r.noqueado.xp === 180 && r.noqueado.monedas >= 4 && r.noqueado.monedas <= 8);
    t(`no se levanta (L51) y el cuerpo revienta y desaparece (F32) (${JSON.stringify(r.noqueado)})`, r.noqueado.sigueAbajo && !r.noqueado.levantado && r.noqueado.reventó);
    t(`solo, recorre su ronda (${JSON.stringify(r.ronda)})`, r.ronda.patrulla && r.ronda.anduvo > 1);
    t(`FL4: un ataque con sus tres fases en orden y sus eventos (${JSON.stringify(r.contrato)})`,
      r.contrato.fases.length === 3 && /:windup$/.test(r.contrato.fases[0]) && /:active$/.test(r.contrato.fases[1]) && /:recover$/.test(r.contrato.fases[2])
      && r.contrato.eventos.join() === 'attack:start,attack:hit,attack:end' && r.contrato.tiempos?.[0] >= 0.45);
    t(`FL4: si te sacás del golpe, falla y no hace daño (${JSON.stringify(r.fallo)})`, !!r.fallo.ataque && r.fallo.pego === false && r.fallo.daño === 0);
    t(`FL4: pegado a él, el barrido te alcanza (${JSON.stringify(r.barrido)})`, r.barrido.ataque === 'sweep' && r.barrido.pego && r.barrido.daño > 0);
    t(`FL4: para tu golpe con la lanza: poco daño (${JSON.stringify(r.bloqueo)})`, r.bloqueo.evento === 'block' && r.bloqueo.daño > 0 && r.bloqueo.daño < 3);
    t(`L87: a la vista no te persigue de golpe: sospecha primero y alarma después (${JSON.stringify(r.sospecha)})`, r.sospecha.al0_4 !== 'chase' && r.sospecha.nivel > 0 && r.sospecha.alFinal === 'chase');
    t(`FE1: por la espalda no te ve, agachada te ve menos y un golpe de atrás lo da vuelta (${JSON.stringify(r.vision)})`,
      r.vision.espalda.modo === 'wait' && r.vision.espalda.nivel === 0 && r.vision.agachada.agachada && !['suspect', 'chase'].includes(r.vision.agachada.modo) && r.vision.agachada.nivel === 0 && r.vision.golpeDeAtras.antes !== 'chase' && r.vision.golpeDeAtras.despues === 'chase');
    t(`FL4: detrás de una pared no te ve, pero oye una pelea cerca (${JSON.stringify(r.vista)})`, r.vista.pared != null && !r.vista.loVio && r.vista.loOyo);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('soldado.json', outDir('soldado')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`soldado: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await soldierCheck()) ? 0 : 1);
