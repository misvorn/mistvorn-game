// Las habilidades de bronce (L38): en el juego sin pantalla, con alománticos (?alomanticos=), aprendidas y en ranuras.
// Pulso (sin quemar bronce, ves de lejos lo que quema cada uno; al de la nube, no), Cazar (les apaga el cobre y los
// marca a 60 m), Contrapulso (les apaga todo y trastabillan), Resonancia (+25 % al que sentís), Anticipar (el aviso
// medio segundo antes de su poder) y Ritmo (pegarle en esa ventana es un crítico).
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
      const { player: p, terrain, progress, slots, allomancers, metals, melee, camera, bronzeSkills: K } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const by = (k) => allomancers.find((a) => a.kind === k);
      const keys = { bronze_pulse: 'Digit1', bronze_hunt: 'Digit2', bronze_counter: 'Digit3' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const hit = (s) => { const h = s.health; s.takeHit(new V(0, 0, 0), 10, 'player'); return +(h - s.health).toFixed(2); };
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

      // 2: Contrapulso: al Buscador a 8 m se le apaga todo y trastabilla; al de 30 m, no
      await put({ buscador: [0, 82], humeador: [0, 60] });
      await step(10);
      res.contra = { usa: await tap('bronze_counter') };
      Object.assign(res.contra, { buscador: by('buscador').burning.length, aturdido: by('buscador').stunned, lejos: by('humeador').burning.length });
      await step(60 * 5);   // (que se le pase al Buscador y se apague el bronce del toque)

      // 3: Cazar: al Humeador a 10 m se le apaga el cobre (y no lo vuelve a encender); salen en la brújula los de 60 m
      await put({ humeador: [0, 80], buscador: [0, 40], lanzamonedas: [0, 160] });
      await step(10);
      res.cazar = { cobre: by('humeador').burning.includes('copper'), usa: await tap('bronze_hunt') };
      await step(60 * 2);
      Object.assign(res.cazar, { apagado: !by('humeador').burning.includes('copper'), marcados: K.tracked().length });

      // 4: Resonancia: con bronce, +25 % al que sentís (el Buscador a 20 m quema bronce)
      await put({ buscador: [0, 70] });
      metals.setState('bronze', 1); await step(10);
      res.resonancia = { sin: hit(by('buscador')) };
      progress.skills.bronze_resonance = 1;
      res.resonancia.con = hit(by('buscador'));
      progress.skills.bronze_resonance = 0;

      // 5: Anticipar y Ritmo: el Lanzamonedas peleando a 12 m; con bronce, avisa antes de cada moneda; pegarle ahí, ×2
      progress.skills.bronze_foresee = 1; progress.skills.bronze_rhythm = 1;
      await put({ lanzamonedas: [0, 78] });
      metals.setState('bronze', 1);
      by('lanzamonedas').takeHit(new V(0, 0, 0), 0.001, 'player');
      const n0 = K.events.length;
      let avisa = false;
      for (let i = 0; i < 60 * 5 && !avisa; i++) { await step(1); avisa = K.events.slice(n0).some((e) => e.type === 'foresee'); }
      res.ritmo = { avisa, golpe: hit(by('lanzamonedas')), despues: hit(by('lanzamonedas')) };
      progress.skills.bronze_foresee = 0; progress.skills.bronze_rhythm = 0;
      return res;
    });
    const pu = r.pulso, c = r.cazar, k = r.contra, rs = r.resonancia, ri = r.ritmo;
    t(`Pulso: de lejos y sin bronce, lo que quema; al de la nube, no (${JSON.stringify(pu)})`,
      pu.antes === null && pu.usa && pu.buscador === '◆ Bronce' && pu.humeador === null && pu.termina === null && pu.cerca === 'Bronce');
    t(`Cazar: apaga el cobre y marca a los de 60 m (${JSON.stringify(c)})`, c.cobre && c.usa && c.apagado && c.marcados === 2);
    t(`Contrapulso: sin metales y trastabilla; el de lejos, no (${JSON.stringify(k)})`, k.usa && k.buscador === 0 && k.aturdido && k.lejos > 0);
    t(`Resonancia: +25 % al que sentís (${JSON.stringify(rs)})`, rs.sin === 10 && rs.con === 12.5);
    t(`Anticipar y Ritmo: avisa y el golpe es ×2 (una vez) (${JSON.stringify(ri)})`, ri.avisa && ri.golpe === 20 && ri.despues === 10);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('bronce.json', outDir('bronce')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de bronce: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await bronzeSkillsCheck()) ? 0 : 1);
