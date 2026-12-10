// Las habilidades de peltre (L33, L71): en el juego sin pantalla, con dos soldados (?soldados=2), aprendidas y en ranuras.
// Embestida (te lanza, pega 18 × (1 + 0,75 peltre), aturde y tiene recarga) y, desde L79, Paso, Contragolpe, Postergar y Frenesí.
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
      const { player: p, terrain, progress, slots, pewterSkills: K, soldiers, melee, metals, vitals } = window.game, res = {}, DT = 1 / 60;
      const [A, B] = soldiers;
      const step = (n = 1) => window.lab.step(DT, n);
      const random = Math.random;
      Math.random = () => 0.5;   // sin críticos de suerte
      for (const s of soldiers) s.onHit = null;
      const keys = { pewter_charge: 'Digit1', pewter_dash: 'Digit2', pewter_riposte: 'Digit3', pewter_postpone: 'Digit4', pewter_frenzy: 'Digit5' };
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

      slots.noCooldown = true;
      vitals.fixed = false;
      const fresh = () => { vitals.dead = false; vitals.health = vitals.maxHealth; vitals.stamina = vitals.maxStamina ?? vitals.stamina; };
      // 2: Paso: te tira 3+ m hacia atrás y mientras dura no recibís daño; después sí
      await put(4, 6, 0); fresh();
      const zd = p.ctl.position.z;
      res.paso = { usa: await tap('pewter_dash', 1) };
      await step(6);
      res.paso.mueve = +(p.ctl.position.z - zd).toFixed(1); res.paso.invulnerable = K.dashing;
      const h0 = vitals.health; vitals.hurt(30); res.paso.sinDaño = vitals.health === h0;
      await step(40); vitals.hurt(30); res.paso.despues = vitals.health < h0;
      // 3: Contragolpe: sin ventana el golpe te lastima; con la ventana abierta se frena, rompe su guardia y le pega
      await put(1.2, 6, 0); fresh();
      res.contra = { usa: await tap('pewter_riposte', 1), abierta: K.riposteOpen };
      const hpA = A.health;
      const r1 = melee.takeHit(new p.ctl.velocity.constructor(0, 0, -3), 10, A);
      await step(2);
      res.contra.resultado = r1; res.contra.daño = +(hpA - A.health).toFixed(1); res.contra.aturdido = !!A.stunned; res.contra.vida = vitals.health === vitals.maxHealth;
      // 4: Postergar: 5 s sin perder vida; después se paga en cuotas y nunca te mata; si lo acumulado mata, queda en 1
      await put(6, 6, 0); fresh(); await step(70);   // (que pase el respiro tras un daño)
      res.postergar = { usa: await tap('pewter_postpone', 1) };
      const hp0 = vitals.health;
      vitals.hurt(20); vitals.hurt(15);
      res.postergar.sinPerder = vitals.health === hp0; res.postergar.debe = +K.owed.toFixed(1);
      await step(60 * 5 + 5);
      res.postergar.empiezaAPagar = vitals.health < hp0;
      await step(60 * 6);
      res.postergar.pagado = +(hp0 - vitals.health).toFixed(1); res.postergar.debeAhora = +K.owed.toFixed(1);
      fresh(); await step(5);
      await tap('pewter_postpone', 1); vitals.hurt(vitals.maxHealth + 50);
      res.postergar.corte = vitals.health === 1 && !vitals.dead && !K.postponing;
      await step(60 * 7); fresh();
      // 5: Frenesí: cada golpe seguido suma velocidad; sin golpear dos segundos vuelve a cero
      await put(1.6, 6, 0); A.health = A.maxHealth = 5000;
      res.frenesi = { usa: await tap('pewter_frenzy', 1), base: melee.haste() };
      for (let i = 0; i < 4; i++) { melee.attack(); await step(25); }
      res.frenesi.golpes = K.frenzyStacks; res.frenesi.haste = +melee.haste().toFixed(2);
      await step(60 * 3);
      res.frenesi.alFinal = K.frenzyStacks;

      Math.random = random;
      return res;
    });
    const e = r.embestida;
    t(`embestida: te lanza, le pega a A 31,5 y lo aturde; B no (${JSON.stringify(e)})`,
      e.usa && e.avanza > 5 && Math.abs(e.daño[0] - 31.5) < 0.1 && e.daño[1] === 0 && e.aturdido);
    t('embestida: 8 s de recarga', e.recarga === false);
    const d = r.paso, c = r.contra, z = r.postergar, f = r.frenesi;
    t(`paso: te mueve, no hay daño mientras dura y después sí (${JSON.stringify(d)})`, d.usa && d.mueve > 2 && d.invulnerable && d.sinDaño && d.despues);
    t(`contragolpe: el golpe de frente se frena, lo aturde y le pega (${JSON.stringify(c)})`, c.usa && c.abierta && c.resultado === 'parry' && c.daño > 20 && c.aturdido && c.vida);
    t(`postergar: no perdés vida 5 s, después paga en cuotas, y si matara queda en 1 (${JSON.stringify(z)})`,
      z.usa && z.sinPerder && Math.abs(z.debe - 35) < 0.1 && z.empiezaAPagar && z.pagado > 10 && z.debeAhora === 0 && z.corte);
    t(`frenesí: los golpes seguidos suman velocidad y sin golpear vuelve a cero (${JSON.stringify(f)})`, f.usa && f.base === 1 && f.golpes >= 2 && f.haste > 1.2 && f.alFinal === 0);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('peltre.json', outDir('peltre')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de peltre: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await pewterSkillsCheck()) ? 0 : 1);
