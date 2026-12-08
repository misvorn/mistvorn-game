// Las habilidades de cobre (L37): en el juego sin pantalla, con tres soldados (?soldados=3), aprendidas y en ranuras.
// Desvanecerse (te pierden y el próximo golpe es a traición, ×1,5), Señuelo (van a la nube y al que llega lo encandila),
// Golpe a traición (pasiva: ×1,5 al que no pelea, solo con cobre), Nube compartida (el domado, inmune), Mente cerrada
// (lo emocional ajeno, la mitad) y Fantasma (no te ven ni se acercan; el golpe es ×2 y lo termina).
// Uso: node tools/copper-skills-check.mjs (después de npm run build). Escribe out/cobre/cobre.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function copperSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=3');
    r = await page.evaluate(async () => {
      const { player: p, terrain, progress, slots, soldiers, metals, melee, camera, copperSkills: K } = window.game, res = {}, DT = 1 / 60;
      const [A, B, C] = soldiers, V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const keys = { copper_vanish: 'Digit1', copper_decoy: 'Digit2', copper_shared: 'Digit3', copper_ghost: 'Digit4' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const flat = (s, q = p.ctl.position) => +Math.hypot(s.position.x - q.x, s.position.z - q.z).toFixed(2);
      const provoke = (s) => s.takeHit(new V(0, 0, 0), 0.001, 'player');
      const hit = (s) => { const h = s.health; s.takeHit(new V(0, 0, 0), 10, 'player'); return +(h - s.health).toFixed(2); };
      const put = async (dA, b, c) => {
        metals.stopAll(); melee.block(false);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        for (const [s, [x, z]] of [[A, [0, 90 - dA]], [B, b], [C, c]]) { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); }
        await step(5);
      };
      const far = [[60, 20], [80, 20]];

      // 1: Desvanecerse: A te persigue (provocado, a 10 m); te pierde y se queda; el próximo golpe es ×1,5 (15)
      await put(10, ...far);
      provoke(A); await step(30);
      res.desvanecerse = { usa: await tap('copper_vanish'), perdido: A.lost };
      const d0 = flat(A); await step(60 * 3);
      res.desvanecerse.quieto = Math.abs(flat(A) - d0) < 1; res.desvanecerse.golpe = hit(A); res.desvanecerse.segundo = hit(A);

      // 2: Señuelo: la nube donde estabas; te vas a 25 m; A y B (a 6 m de la nube) van, y al llegar quedan aturdidos
      await put(8, [4, 84], far[1]);
      res.senuelo = { usa: await tap('copper_decoy') };
      p.ctl.position.set(25, terrain.heightAt(25, 90), 90);
      let aturdido = false;
      for (let i = 0; i < 60 * 4; i++) { await step(1); aturdido ||= A.stunned; }
      Object.assign(res.senuelo, { a: flat(A, { x: 0, z: 90 }), b: flat(B, { x: 0, z: 90 }), aturdido, lejos: C.greedy });

      // 3: Golpe a traición: a quien no pelea, ×1,5 con cobre; sin cobre, normal
      progress.skills.copper_ambush = 1;
      await put(8, ...far);
      res.traicion = { sinCobre: hit(C) };   // (cada uno, uno que no peleó todavía)
      metals.setState('copper', 1); await step(2);
      res.traicion.conCobre = hit(B); res.traicion.yaPelea = hit(B);
      metals.stopAll(); progress.skills.copper_ambush = 0;

      // 4: Nube compartida: el domado a 8 m queda inmune a las emociones; uno que no es tuyo, no
      await put(5, [3, 86], far[1]);
      A.tame(30, { position: p.ctl.position });
      res.nube = { usa: await tap('copper_shared'), domado: !A.feelsEmotions, otro: !B.feelsEmotions };

      // 5: Mente cerrada: la mitad
      res.mente = { sin: K.emotionResist() };
      progress.skills.copper_closed_mind = 1; res.mente.con = K.emotionResist(); progress.skills.copper_closed_mind = 0;

      // 6: Fantasma: A provocado a 10 m no se te acerca; el golpe es ×2 (20) y lo termina
      await put(10, ...far);
      provoke(A); await step(10);
      res.fantasma = { usa: await tap('copper_ghost'), activo: K.ghost };
      const g0 = flat(A); await step(60 * 3);
      res.fantasma.noSeAcerca = flat(A) > g0 - 1; res.fantasma.golpe = hit(A); res.fantasma.termina = !K.ghost;
      return res;
    });
    const v = r.desvanecerse, s = r.senuelo, tr = r.traicion, n = r.nube, m = r.mente, f = r.fantasma;
    t(`Desvanecerse: te pierde, se queda y el próximo golpe es ×1,5 (${JSON.stringify(v)})`, v.usa && v.perdido && v.quieto && v.golpe === 15 && v.segundo === 10);
    t(`Señuelo: van a la nube y al llegar los encandila (${JSON.stringify(s)})`, s.usa && s.a < 2.5 && s.b < 2.5 && s.aturdido && !s.lejos);
    t(`Golpe a traición: ×1,5 al que no pelea, solo con cobre (${JSON.stringify(tr)})`, tr.sinCobre === 10 && tr.conCobre === 15 && tr.yaPelea === 10);
    t(`Nube compartida: el domado, inmune; el otro no (${JSON.stringify(n)})`, n.usa && n.domado && !n.otro);
    t(`Mente cerrada: la mitad (${JSON.stringify(m)})`, m.sin === 1 && m.con === 0.5);
    t(`Fantasma: no se acerca; el golpe es ×2 y lo termina (${JSON.stringify(f)})`, f.usa && f.activo && f.noSeAcerca && f.golpe === 20 && f.termina);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('cobre.json', outDir('cobre')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de cobre: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await copperSkillsCheck()) ? 0 : 1);
