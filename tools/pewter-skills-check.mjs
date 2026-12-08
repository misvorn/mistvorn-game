// Las habilidades de peltre (L33): en el juego sin pantalla, con dos soldados (?soldados=2), aprendidas y en ranuras.
// Embestida (te lanza, pega 18 × (1 + 0,75 peltre), aturde y tiene recarga), Martillazo (onda de 6 m que pega 26 y aturde
// a los dos; en el aire no sale), Golpe reforzado (con peltre el golpe pega +75 %), Último aliento (no bajás de 1, 3 s
// intocable, te curás y tiene recarga) y Furia (peltre avivado y lleno 8 s, ×1,3 de daño; al terminar, sin aliento).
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
      const keys = { pewter_charge: 'Digit1', pewter_slam: 'Digit2', pewter_fury: 'Digit3' };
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

      // 2: Martillazo: a los 0,3 s, los dos a menos de 6 m: 26 (sin peltre) y aturdidos; en el aire no sale
      await put(3, -4, 2);
      res.martillazo = { usa: await tap('pewter_slam', 1) };
      res.martillazo.antes = hurt(A);
      await step(25);
      res.martillazo.daño = [hurt(A), hurt(B)]; res.martillazo.aturdidos = [A.stunned, B.stunned];
      await step(60 * 13);
      p.ctl.velocity.y = 6; p.ctl.position.y += 1; await step(3);
      res.martillazo.enElAire = await tap('pewter_slam');

      // 3: Golpe reforzado: con peltre encendido, el primer golpe del combo pega 8 × 1,75 = 14; sin la pasiva, 8
      const punch = async () => {
        await put(30, 34, 0);
        A.position.set(0, terrain.heightAt(0, 88.9), 88.9);
        metals.setState('pewter', 1); await step(90);
        A.position.set(0, terrain.heightAt(0, 88.9), 88.9); A.velocity.set(0, 0, 0);
        melee.events.length = 0; melee.attack(); await step(40);
        return melee.events.find((e) => e.type === 'hit')?.damage;
      };
      res.golpe = { sin: await punch() };
      progress.skills.pewter_strike = 1;
      res.golpe.con = await punch();
      progress.skills.pewter_strike = 0;

      // 4: Último aliento: de 30, un golpe de 40 te deja en 1; 3 s nada te toca y te curás 40; en recarga ya no salva
      progress.skills.pewter_last_stand = 1;
      vitals.fixed = false;
      vitals.health = 30; vitals.hurt(40);
      res.aliento = { queda: vitals.health, activo: K.lastStand };
      vitals.hurt(50);
      res.aliento.intocable = vitals.health;
      await step(60 * 3.2);
      res.aliento.curado = +vitals.health.toFixed(1); res.aliento.termina = !K.lastStand;
      vitals.health = 30; vitals.hurt(40);
      res.aliento.recarga = vitals.dead;
      await step(60 * 3);   // vuelve a la vida
      vitals.fixed = true;

      // 5: Furia: peltre avivado y lleno, ×1,3 de daño; a los 12 s (L46) se apaga y quedás sin aliento
      await put(30, 34, 0);
      res.furia = { usa: await tap('pewter_fury') };
      await step(10);
      metals.reserve.pewter = 1;
      await step(2);
      res.furia.avivado = metals.isFlaring('pewter'); res.furia.lleno = metals.reserve.pewter > 0.99 * metals.maxReserve('pewter');
      res.furia.mult = melee.fury();
      vitals.fixed = false;
      await step(60 * 12.2);
      res.furia.termina = !K.furious && !metals.isBurning('pewter');
      res.furia.sinAliento = vitals.exhausted;   // (la resistencia ya empezó a volver)
      vitals.fixed = true;
      res.furia.recarga = await tap('pewter_fury');
      Math.random = random;
      return res;
    });
    const e = r.embestida, m = r.martillazo, a = r.aliento, f = r.furia;
    t(`embestida: te lanza, le pega a A 31,5 y lo aturde; B no (${JSON.stringify(e)})`,
      e.usa && e.avanza > 5 && Math.abs(e.daño[0] - 31.5) < 0.1 && e.daño[1] === 0 && e.aturdido);
    t('embestida: 8 s de recarga', e.recarga === false);
    t(`martillazo: a los 0,3 s pega 26 a los dos y los aturde; en el aire no (${JSON.stringify(m)})`,
      m.usa && m.antes === 0 && m.daño.every((d) => Math.abs(d - 26) < 0.1) && m.aturdidos.every(Boolean) && m.enElAire === false);
    t(`golpe reforzado: 8 sin la pasiva, 14 con peltre (${JSON.stringify(r.golpe)})`,
      Math.abs(r.golpe.sin - 8) < 0.05 && Math.abs(r.golpe.con - 14) < 0.05);
    t(`último aliento: queda en 1, intocable, se cura y tiene recarga (${JSON.stringify(a)})`,
      a.queda === 1 && a.activo && a.intocable === 1 && a.curado > 38 && a.termina && a.recarga);
    t(`furia: peltre avivado y lleno, ×1,3; al terminar se apaga y sin aliento; recarga (${JSON.stringify(f)})`,
      f.usa && f.avivado && f.lleno && f.mult === 1.3 && f.termina && f.sinAliento && f.recarga === false);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('peltre.json', outDir('peltre')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de peltre: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await pewterSkillsCheck()) ? 0 : 1);
