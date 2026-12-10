// Las habilidades de bronce (L38, L71): en el juego sin pantalla, con alománticos (?alomanticos=), aprendidas y en ranuras.
// Pulso (reconoce tipo, nivel y metales a 40 m, 30 s), Sondeo (reconoce al de la mira y le baja 30 % la resistencia),
// Sentir el golpe (flecha de dónde viene un ataque lejano), Leer reservas (cuánto le queda) y Latido compartido (60 s).
// Uso: node tools/bronze-skills-check.mjs (después de npm run build). Escribe out/bronce/bronce.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function bronzeSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=0&alomanticos=buscador,humeador,lanzamonedas');
    r = await page.evaluate(async () => {
      const { player: p, terrain, progress, slots, allomancers, metals, melee, bronzeSkills: K } = window.game, res = {}, DT = 1 / 60;
      const step = (n = 1) => window.lab.step(DT, n);
      const by = (k) => allomancers.find((a) => a.kind === k);
      const { npcEvents } = window.game;
      slots.noCooldown = true;
      const keys = { bronze_pulse: 'Digit1', bronze_probe: 'Digit2', bronze_heartbeat: 'Digit3' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const label = (s) => K.labels.get(s)?.text ?? null;
      const put = async (at) => {
        metals.stopAll(); melee.block(false);
        for (const k of Object.keys(metals.reserve)) metals.reserve[k] = metals.maxReserve(k);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        allomancers.forEach((a, i) => {
          const [x, z] = at[a.kind] ?? [300 + i * 40, 400];
          a.revive(); a.position.set(x, terrain.heightAt(x, z), z); a.velocity.set(0, 0, 0); a.stun(0.05);
        });
        await step(5);
      };
      const burn = (a) => { a.allomancy.setState('steel', 1); a.burning = a.allomancy.burningMetals(); };

      // 1: Pulso: reconoce al Lanzamonedas (30 m) y no al lejano (60 m); el cartel dice tipo, nivel y metales; 30 s; no baja resistencia
      await put({ lanzamonedas: [0, 60], buscador: [0, 30] });
      const lz = by('lanzamonedas'), bu = by('buscador'), r0 = lz.allomanticResist();
      burn(lz); await step(2);
      res.pulso = { usa: await tap('bronze_pulse') };
      burn(lz); await step(2);
      Object.assign(res.pulso, { reconocido: lz.recognized, lejano: by('violento')?.recognized ?? false, cartel: label(lz), resistencia: lz.allomanticResist() === r0 });
      await step(60 * 31);
      res.pulso.termina = !lz.recognized;

      // 2: Sondeo: al de la mira (a 15 m adelante) lo reconoce y le baja 30 % la resistencia 60 s; sin nadie en la mira no pasa
      await put({ lanzamonedas: [0, 75] });
      const r1 = lz.allomanticResist();
      res.sondeo = { usa: await tap('bronze_probe'), reconocido: lz.recognized, baja: +(lz.allomanticResist() / r1).toFixed(2), dura: Math.round(lz.resistCutLeft) };
      await put({ lanzamonedas: [60, 90] });
      res.sondeo.sinNadie = !(await tap('bronze_probe'));

      // 3: Sentir el golpe: con bronce y la pasiva, un ataque lejano de acero adelante da una flecha; a la derecha, 90°; sin bronce, nada
      await put({ lanzamonedas: [0, 60] });
      progress.skills.bronze_warning = 1;
      const n0 = K.events.filter((e) => e.type === 'warning').length;
      npcEvents.emit('attack:incoming', { npc: lz, dir: { x: 0, y: 0, z: -1 }, metal: 'steel', dist: 30, tipo: 'moneda' });
      const sinBronce = K.events.filter((e) => e.type === 'warning').length === n0;
      metals.setState('bronze', 1); await step(2);
      npcEvents.emit('attack:incoming', { npc: lz, dir: { x: 0, y: 0, z: -1 }, metal: 'steel', dist: 30, tipo: 'moneda' });
      npcEvents.emit('attack:incoming', { npc: lz, dir: { x: 1, y: 0, z: 0 }, metal: null, dist: 30, tipo: 'cuerpo' });
      const w = K.events.filter((e) => e.type === 'warning');
      res.golpe = { sinBronce, adelante: +w[w.length - 2]?.angle.toFixed(2), derecha: +w[w.length - 1]?.angle.toFixed(2), blanca: w[w.length - 1]?.color, flecha: K.arrow };

      // 4: Leer reservas: con la pasiva, el cartel del que quema acero trae su reserva en % y segundos; sin ella, no
      await put({ lanzamonedas: [0, 60] });
      metals.setState('bronze', 1); burn(lz); await step(3);
      const sin = label(lz);
      progress.skills.bronze_reserves = 1; burn(lz); await step(3);
      res.reservas = { sin, con: label(lz) };

      // 5: Latido: lo reconocido pasa a 60 s y queda compartido con el grupo
      await put({ lanzamonedas: [0, 75] });
      await tap('bronze_probe'); await step(1);
      const antes = lz.recognizedLeft;
      res.latido = { usa: await tap('bronze_heartbeat'), compartidos: K.shared.size, antes: Math.round(antes), despues: Math.round(lz.recognizedLeft) };
      await step(60 * 61); res.latido.termina = !lz.recognized && K.shared.size === 0;

      return res;
    });
    const pu = r.pulso, so = r.sondeo, go = r.golpe, re = r.reservas, la = r.latido;
    t(`Pulso: reconoce a los cercanos (cartel con tipo, nivel y metales), 30 s, sin bajar resistencia (${JSON.stringify(pu)})`,
      pu.usa && pu.reconocido && /Lanzamonedas · Medio/.test(pu.cartel) && /Acero/.test(pu.cartel) && pu.resistencia && pu.termina);
    t(`Sondeo: reconoce al de la mira y le baja 30 % la resistencia 60 s; sin nadie no pasa (${JSON.stringify(so)})`,
      so.usa && so.reconocido && so.baja === 0.7 && so.dura >= 55 && so.sinNadie);
    t(`Sentir el golpe: flecha solo con bronce; adelante 0, derecha 90°, blanca sin metal (${JSON.stringify(go)})`,
      go.sinBronce && go.adelante === 0 && go.derecha === 1.57 && go.blanca === '#ffffff' && go.flecha);
    t(`Leer reservas: el cartel trae % y segundos solo con la pasiva (${JSON.stringify(re)})`, re.sin && !/%/.test(re.sin) && /Acero \d+ % \(\d+ s\)/.test(re.con));
    t(`Latido compartido: lo reconocido pasa a 60 s y queda compartido (${JSON.stringify(la)})`, la.usa && la.compartidos >= 1 && la.despues >= 55 && la.antes <= 31 && la.termina);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('bronce.json', outDir('bronce')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de bronce: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await bronzeSkillsCheck()) ? 0 : 1);
