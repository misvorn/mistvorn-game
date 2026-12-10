// Las habilidades de estaño (L34, L71): en el juego sin pantalla, con dos soldados (?soldados=2), aprendidas y en ranuras.
// Marca del cazador (el de la mira, ×1,25 de daño tuyo, visto a 50 m; se va a los 15 s) y Sentidos extremos (todos a
// 45 m). Foco, Oído agudo y Mente despejada se retiraron (L71).
// Uso: node tools/tin-skills-check.mjs (después de npm run build). Escribe out/estano/estano.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function tinSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=2');
    r = await page.evaluate(async () => {
      const { player: p, terrain, progress, slots, tinSkills: K, soldiers, melee, metals, senses, camera } = window.game, res = {}, DT = 1 / 60;
      const [A, B] = soldiers;
      const step = (n = 1) => window.lab.step(DT, n);
      const random = Math.random;
      Math.random = () => 0.5;
      for (const s of soldiers) s.onHit = null;
      const keys = { tin_mark: 'Digit1', tin_extreme: 'Digit2' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id, hold = 2) => { const ok = slots.press(keys[id]); await step(hold); slots.release(keys[id]); return ok; };
      const modes = () => senses.seen.map((s) => (s.person === A ? 'A' : s.person === B ? 'B' : '?') + ':' + s.mode).sort();
      // el jugador en (0, 90) mirando a A; A a `dA` m delante y B a `dB` m, a un costado
      const put = async (dA = 6, dB = 10) => {
        metals.stopAll();
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        for (const [s, x, z] of [[A, 0, 90 - dA], [B, 6, 90 - dB]]) { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(30); }
        const aim = A.position.clone().setY(A.position.y + 1.1);
        for (let i = 0; i < 4; i++) {
          const d = aim.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
        K.events.length = 0; melee.events.length = 0;
      };

      // 1: Marca del cazador: A, a 50 m; se lo ve y tus golpes le hacen ×1,25; a los 15 s se va
      await put(50, 60);
      res.marca = { usa: await tap('tin_mark') };
      await step(20);
      res.marca.marcado = K.marked === A; res.marca.visto = modes();
      A.position.set(0, terrain.heightAt(0, 88.9), 88.9); A.velocity.set(0, 0, 0); A.stun(0);   // (aturdido sería crítico)
      p.look.set(-0.1, 0, 0); await step(2);
      melee.attack(); await step(40);
      res.marca.daño = melee.events.find((e) => e.type === 'hit') && +(A.maxHealth - A.health).toFixed(1);
      await step(60 * 15);
      res.marca.seVa = K.marked === null && A.playerHurt === 1;

      // 2: Sentidos extremos: A a 40 m y B a 44, se ven
      await put(40, 44);
      res.extremos = { usa: await tap('tin_extreme') };
      await step(20);
      res.extremos.visto = modes();
      Math.random = random;
      return res;
    });
    const m = r.marca;
    t(`marca: A a 50 m, visto, ×1,25 (10) y se va a los 15 s (${JSON.stringify(m)})`,
      m.usa && m.marcado && JSON.stringify(m.visto) === '["A:mark"]' && Math.abs(m.daño - 10) < 0.05 && m.seVa);
    t(`sentidos extremos: los dos a 40-44 m (${JSON.stringify(r.extremos)})`, r.extremos.usa && JSON.stringify(r.extremos.visto) === '["A:extreme","B:extreme"]');
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('estano.json', outDir('estano')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de estaño: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await tinSkillsCheck()) ? 0 : 1);
