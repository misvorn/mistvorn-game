// Las habilidades de peltre (L33, L71): en el juego sin pantalla, con dos soldados (?soldados=2), aprendidas y en ranuras.
// Hoy solo la Embestida (te lanza, pega 18 × (1 + 0,75 peltre), aturde y tiene recarga); el resto se retiró (L71).
// Uso: node tools/pewter-skills-check.mjs (después de npm run build). Escribe out/peltre/peltre.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function pewterSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=2');
    r = await page.evaluate(async () => {
      const { player: p, terrain, progress, slots, pewterSkills: K, soldiers, melee, metals } = window.game, res = {}, DT = 1 / 60;
      const [A, B] = soldiers;
      const step = (n = 1) => window.lab.step(DT, n);
      const random = Math.random;
      Math.random = () => 0.5;   // sin críticos de suerte
      for (const s of soldiers) s.onHit = null;
      const keys = { pewter_charge: 'Digit1' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id, hold = 2) => { const ok = slots.press(keys[id]); await step(hold); slots.release(keys[id]); return ok; };
      const hurt = (s) => +(s.maxHealth - s.health).toFixed(1);
      // el jugador en (0, 90) mirando a -z; A delante a `dA` m, B a un costado
      const put = async (dA = 4, bx = 3, bz = 0) => {
        metals.setState('pewter', 0);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        for (const [s, x, z] of [[A, 0, 90 - dA], [B, bx, 90 + bz]]) { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); }
        await step(5);
        K.events.length = 0; melee.events.length = 0;
      };

      // 1: Embestida: te lleva adelante y le pega a A (18 × 1,75 con el peltre que enciende) y lo aturde; recarga
      await put(4, 6, 0);
      const z0 = p.ctl.position.z;
      res.embestida = { usa: await tap('pewter_charge') };
      await step(30);
      res.embestida.avanza = +(z0 - p.ctl.position.z).toFixed(1);
      res.embestida.daño = [hurt(A), hurt(B)]; res.embestida.aturdido = A.stunned;
      res.embestida.recarga = await tap('pewter_charge');

      Math.random = random;
      return res;
    });
    const e = r.embestida;
    t(`embestida: te lanza, le pega a A 31,5 y lo aturde; B no (${JSON.stringify(e)})`,
      e.usa && e.avanza > 5 && Math.abs(e.daño[0] - 31.5) < 0.1 && e.daño[1] === 0 && e.aturdido);
    t('embestida: 8 s de recarga', e.recarga === false);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('peltre.json', outDir('peltre')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de peltre: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await pewterSkillsCheck()) ? 0 : 1);
