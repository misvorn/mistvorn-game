// FL5: la defensa del jugador contra los ataques de los NPC.
//  - Voltereta con invulnerabilidad (ctl.iframes, de 0,08 a 0,4 s de empezar): rodar a través de una estocada a tiempo no
//    hace daño; ni demasiado temprano ni tarde (daña). Esquiva perfecta (golpe en los primeros 0,15 s de la ventana): evento
//    attack:dodge con perfect y el atacante queda expuesto (su recuperación dura 0,3 s más).
//  - Aguante: un golpe leve (< 12) no interrumpe el tuyo ni te tambalea; uno mediano te tambalea 0,3 s y corta tu golpe; uno
//    fuerte (koloss) te tira (hurt).
//  - Guardia contra el repertorio: la estocada se bloquea, el lunge rompe la guardia y el golpe en área del koloss (slam) no se
//    bloquea (solo se esquiva).
// Uso: node tools/defense-check.mjs (después de npm run build). Escribe out/defensa/defensa.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function defenseCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&en=40,62');
    r = await page.evaluate(async () => {
      const { player: p, enemies, vitals, melee, npcEvents, terrain } = window.game, res = {}, DT = 1 / 60;
      const V = p.ctl.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const input = (o = {}) => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false, ...o }; };
      const events = [];
      npcEvents.on('attack:dodge', (e) => events.push({ ...e, kind2: 'dodge', recover: e.npc?.attack?.recover }));
      npcEvents.on('attack:hit', (e) => events.push({ ...e, kind2: 'hit' }));
      const home = () => { vitals.fixed = false; vitals.dead = false; vitals.health = vitals.maxHealth; p.ctl.position.set(40, terrain.heightAt(40, 62), 62); p.ctl.velocity.set(0, 0, 0); input(); };

      // 1. voltereta a través de una estocada, empezándola en distintos cuadros (la activa va de 0,55 a 0,67 s)
      const dodge = async (rollFrame) => {
        enemies.clear(); home(); events.length = 0; await step(70);
        const S = enemies.spawn('soldado', 'medio');
        S.position.set(p.ctl.position.x, p.ctl.position.y, p.ctl.position.z - 1.5); S.velocity.set(0, 0, 0);
        const h0 = vitals.health;
        S.strike('thrust');
        const rec0 = S.attack?.recover;
        for (let f = 0; f < 100; f++) {
          input({ roll: f === rollFrame });
          await step(1);
        }
        input();
        return { daño: +(h0 - vitals.health).toFixed(1), eventos: events.map((e) => `${e.kind2}${e.perfect ? ':perfecta' : ''}${e.kind2 === 'hit' ? ':' + e.hit : ''}`), recuperacion: [rec0, events.find((e) => e.kind2 === 'dodge')?.recover ?? null] };
      };
      res.perfecta = await dodge(21);
      res.tarde = await dodge(40);
      res.sinRodar = await dodge(-1);

      // 1b. la ventana de invulnerabilidad de la voltereta, cuadro a cuadro
      enemies.clear(); home(); await step(70);
      const linea = [];
      for (let f = 0; f < 60; f++) { input({ roll: f === 2 }); await step(1); const w = p.ctl.iframes, r = p.ctl.roll; linea.push(r == null ? null : { s: +(r * 0.75).toFixed(2), on: !!w, perfect: !!w?.perfect }); }
      input();
      const rod = linea.filter(Boolean);
      res.ventana = { desde: rod.find((x) => x.on)?.s ?? null, hasta: [...rod].reverse().find((x) => x.on)?.s ?? null, perfectaHasta: [...rod].reverse().find((x) => x.perfect)?.s ?? null, total: rod.length };

      // 2. aguante
      const hit = (damage, extra = {}) => melee.takeHit(new V(0, 0, 2), damage, { position: new V(p.ctl.position.x, p.ctl.position.y, p.ctl.position.z - 3), stun() {}, hitstop() {}, ...extra });
      const aguante = async (damage, extra) => {
        enemies.clear(); home(); await step(60);
        melee.attack(); await step(1);
        const antes = melee.attacking;
        hit(damage, extra); await step(1);
        const out = { atacandoAntes: antes, atacandoDespues: melee.attacking, tambaleo: p.ctl.staggered, tirado: p.ctl.impact?.kind === 'hurt' };
        await step(60 * 4); home(); await step(5);
        return out;
      };
      res.leve = await aguante(10);
      res.mediano = await aguante(14);
      res.fuerte = await aguante(26, { heavy: true, attack: { kind: 'smash' } });

      // 3. guardia: buscar de qué lado mira (la estocada se bloquea) y probar lunge y slam desde ahí
      enemies.clear(); home(); await step(60);
      let side = null;
      for (const [dx, dz] of [[0, -3], [0, 3], [3, 0], [-3, 0]]) {
        home(); melee.block(true); await step(30);
        const at = new V(p.ctl.position.x + dx, p.ctl.position.y, p.ctl.position.z + dz);
        const rr = melee.takeHit(new V(0, 0, 1), 5, { position: at, attack: { kind: 'thrust' }, stun() {}, hitstop() {} });
        melee.block(false); await step(40);
        if (rr === 'blocked') { side = [dx, dz]; break; }
      }
      res.lado = side;
      const guard = async (kind) => {
        home(); melee.block(true); await step(30);
        const at = new V(p.ctl.position.x + side[0], p.ctl.position.y, p.ctl.position.z + side[1]);
        const out = melee.takeHit(new V(0, 0, 1), 8, { position: at, attack: { kind }, stun() {}, hitstop() {} });
        melee.block(false); await step(40);
        return out;
      };
      if (side) { res.guardia = { thrust: await guardia('thrust'), lunge: await guardia('lunge'), slam: await guardia('slam') }; }
      return res;
      async function guardia(k) { return guard(k); }
    });
    const p = r.perfecta, w = r.ventana;
    t(`rodar a tiempo (perfecta): sin daño, evento perfecto y el atacante queda expuesto (${JSON.stringify(p)})`, p.daño === 0 && p.eventos.some((e) => e.startsWith('dodge:perfecta')) && p.recuperacion[1] > p.recuperacion[0] + 0.25);
    t(`la ventana de la voltereta va de ~0,08 a ~0,4 s y la perfecta hasta ~0,23 (${JSON.stringify(w)})`, w.desde >= 0.05 && w.desde <= 0.14 && w.hasta >= 0.36 && w.hasta <= 0.46 && w.perfectaHasta >= 0.18 && w.perfectaHasta <= 0.28);
    t(`rodar tarde o no rodar duele (${JSON.stringify([r.tarde, r.sinRodar])})`, [r.tarde, r.sinRodar].every((x) => x.daño > 0));
    t(`un golpe leve no corta tu golpe ni te tambalea (${JSON.stringify(r.leve)})`, r.leve.atacandoAntes && r.leve.atacandoDespues && !r.leve.tambaleo && !r.leve.tirado);
    t(`uno mediano te tambalea y corta tu golpe (${JSON.stringify(r.mediano)})`, r.mediano.atacandoAntes && !r.mediano.atacandoDespues && r.mediano.tambaleo && !r.mediano.tirado);
    t(`uno fuerte (koloss) te tira (${JSON.stringify(r.fuerte)})`, r.fuerte.tirado);
    t(`la estocada se bloquea, el lunge rompe la guardia y el golpe en área no se bloquea (${JSON.stringify(r.guardia)})`, !!r.guardia && r.guardia.thrust === 'blocked' && r.guardia.lunge === 'hurt' && r.guardia.slam === 'hurt');
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('defensa.json', outDir('defensa')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`defensa: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await defenseCheck()) ? 0 : 1);
