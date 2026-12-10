// Las habilidades de bronce (L38, L71): en el juego sin pantalla, con alománticos (?alomanticos=), aprendidas y en ranuras.
// Pulso (sin quemar bronce, ves de lejos lo que quema cada uno; al de la nube, no). Anticipar, Ritmo, Cazar, Resonancia y
// Contrapulso se retiraron (L71).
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
      const keys = { bronze_pulse: 'Digit1' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const label = (s) => K.labels.get(s)?.text ?? null;
      // el jugador quieto en (0, 90); cada tipo pedido en (x, z) y los demás lejos
      const put = async (at) => {
        metals.stopAll(); melee.block(false);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        allomancers.forEach((a, i) => {
          const [x, z] = at[a.kind] ?? [300 + i * 40, 400];
          a.revive(); a.position.set(x, terrain.heightAt(x, z), z); a.velocity.set(0, 0, 0); a.stun(0.05);
        });
        await step(5);
      };

      // 1: Pulso: sin bronce no ves nada; con el Pulso, el Buscador a 30 m dice "◆ Bronce"; el Humeador (en su nube), no
      await put({ buscador: [0, 60], humeador: [30, 90] });
      await step(10);
      res.pulso = { antes: label(by('buscador')), usa: await tap('bronze_pulse') };
      await step(90);   // (el toque enciende el bronce 1,2 s: de cerca, sin el ◆)
      Object.assign(res.pulso, { buscador: label(by('buscador')), humeador: label(by('humeador')) });
      await step(60 * 6);
      res.pulso.termina = label(by('buscador'));
      await put({ buscador: [0, 60] });
      metals.setState('bronze', 1); await step(5);
      res.pulso.cerca = label(by('buscador'));   // (quemando bronce, sin el ◆)

      return res;
    });
    const pu = r.pulso;
    t(`Pulso: de lejos y sin bronce, lo que quema; al de la nube, no (${JSON.stringify(pu)})`,
      pu.antes === null && pu.usa && pu.buscador === '◆ Bronce' && pu.humeador === null && pu.termina === null && pu.cerca === 'Bronce');
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('bronce.json', outDir('bronce')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de bronce: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await bronzeSkillsCheck()) ? 0 : 1);
