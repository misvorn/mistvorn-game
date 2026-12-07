// Las habilidades de hierro (L32): en el juego sin pantalla, con dos soldados (?soldados=2), aprendidas y en ranuras.
// Arrastre (trae al de la mira y queda aturdido; recarga 6 s), Atracción masiva (trae a los dos hasta ~3 m), Gancho (la
// soga te tira hacia el punto de la mira), Desarme (8 s sin arma), Imán de monedas (las del piso vuelven al monedero) y
// el Imán con el Campo puesto (revienta y apaga el campo).
// Uso: node tools/iron-skills-check.mjs (después de npm run build). Escribe out/hierro/hierro.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function ironSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=2');
    r = await page.evaluate(async () => {
      const { player: p, terrain, coins, progress, slots, ironSkills: K, steelSkills: S, soldiers, camera } = window.game, res = {}, DT = 1 / 60;
      const [A, B] = soldiers;
      const step = (n = 1) => window.lab.step(DT, n);
      for (const s of soldiers) s.onHit = null;
      const keys = { iron_drag: 'Digit1', iron_mass_yank: 'Digit2', iron_hook: 'Digit3', iron_disarm: 'Digit4', iron_coin_magnet: 'Digit5', steel_magnetic_field: 'KeyR' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      progress.skills.iron_pull = 5;   // (un soldado pesa 95 kg: con poco Tirón no se lo puede arrastrar, como en Godot)
      const tap = async (id, hold = 2) => { const ok = slots.press(keys[id]); await step(hold); slots.release(keys[id]); return ok; };
      const flat = (s) => +Math.hypot(s.position.x - p.ctl.position.x, s.position.z - p.ctl.position.z).toFixed(2);
      // el jugador en (0, 90) mirando al soldado A; los dos en fila delante, quietos
      const put = async (dA = 8, dB = 10, xB = 0) => {
        coins.collect();
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        for (const [s, d, x] of [[A, dA, 0], [B, dB, xB]]) { s.revive(); s.position.set(x, terrain.heightAt(x, 90 - d), 90 - d); s.velocity.set(0, 0, 0); s.stun(0.05); }
        const aim = A.position.clone().setY(A.position.y + 1.1);
        for (let i = 0; i < 4; i++) {
          const d = aim.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
        K.events.length = 0;
      };

      // 1: Arrastre: A viene hasta ~2 m y queda aturdido; B no; recarga
      await put(9, 12, 4);
      res.arrastre = { usa: await tap('iron_drag'), antes: flat(A) };
      await step(90);
      res.arrastre.despues = flat(A); res.arrastre.aturdido = A.stunned; res.arrastre.otro = flat(B);
      res.arrastre.recarga = await tap('iron_drag');

      // 2: Atracción masiva: los dos vienen hasta ~3 m
      await put(8, 10, 3);
      res.masiva = { usa: await tap('iron_mass_yank') };
      await step(100);
      res.masiva.distancias = [flat(A), flat(B)]; res.masiva.llegan = K.events.filter((e) => e.type === 'arrived').length;

      // 3: Desarme: A queda sin arma 8 s
      await put(8, 12, 4);
      res.desarme = { armado: A.isArmed(), usa: await tap('iron_disarm') };
      res.desarme.sinArma = !A.isArmed();
      await step(60 * 8.5);
      res.desarme.vuelve = A.isArmed();

      // 4: Gancho: al piso 12 m adelante; la soga te lleva
      await put(30, 34, 6);
      p.look.set(-0.35, 0, 0); await step(2);
      const z0 = p.ctl.position.z;
      res.gancho = { usa: await tap('iron_hook') };
      res.gancho.colgado = K.hooking;
      await step(120);
      res.gancho.avanza = +(z0 - p.ctl.position.z).toFixed(2); res.gancho.suelta = !K.hooking;

      // 5: Imán: 3 monedas en el piso adelante vuelven al monedero
      await put(30, 34, 6);
      p.look.set(-0.3, 0, 0); await step(2);
      const held = coins.held;
      for (const x of [-0.5, 0, 0.5]) coins.place(new camera.position.constructor(x, terrain.heightAt(x, 85) + 0.02, 85));
      await step(5);
      res.iman = { dejadas: held - coins.held, usa: await tap('iron_coin_magnet') };
      await step(150);
      res.iman.vuelven = coins.held === held;

      // 6: Imán con el Campo puesto: revienta y el campo se apaga
      await put(4, 5, 1.5);
      await tap('steel_magnetic_field'); await step(30);
      const h2 = coins.held;
      for (const x of [-2, 2]) coins.place(new camera.position.constructor(x, terrain.heightAt(x, 84) + 0.02, 84));
      res.campo = { prendido: S.fieldOn, usa: await tap('iron_coin_magnet') };
      await step(120);
      res.campo.revienta = K.events.find((e) => e.type === 'blast')?.count ?? 0;
      res.campo.apagado = !S.fieldOn;
      res.campo.daño = [A.maxHealth - A.health, B.maxHealth - B.health].map((d) => +d.toFixed(1));
      res.campo.monedas = h2;
      return res;
    });
    const a = r.arrastre;
    t(`arrastre: trae al de la mira hasta ~2 m y queda aturdido, el otro no (${JSON.stringify(a)})`,
      a.usa && a.despues < 3 && a.aturdido && a.otro > 8);
    t('arrastre: 6 s de recarga', a.recarga === false);
    t(`atracción masiva: los dos llegan (aturdidos) cerca (${JSON.stringify(r.masiva)})`,
      r.masiva.usa && r.masiva.distancias.every((d) => d < 3.5) && r.masiva.llegan === 2);
    t(`desarme: 8 s sin arma (${JSON.stringify(r.desarme)})`, r.desarme.armado && r.desarme.usa && r.desarme.sinArma && r.desarme.vuelve);
    t(`gancho: la soga te lleva y suelta (${JSON.stringify(r.gancho)})`, r.gancho.usa && r.gancho.colgado && r.gancho.avanza > 4 && r.gancho.suelta);
    t(`imán: las monedas del piso vuelven al monedero (${JSON.stringify(r.iman)})`, r.iman.dejadas === 3 && r.iman.usa && r.iman.vuelven);
    t(`imán con campo: revienta, apaga el campo y la onda hiere (${JSON.stringify(r.campo)})`,
      r.campo.prendido && r.campo.usa && r.campo.revienta >= 2 && r.campo.apagado && r.campo.daño.some((d) => d > 10));
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('hierro.json', outDir('hierro')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de hierro: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await ironSkillsCheck()) ? 0 : 1);
