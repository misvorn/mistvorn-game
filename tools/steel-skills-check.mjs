// Las habilidades de acero (L31): en el juego sin pantalla, con dos soldados (?soldados=2), aprendidas y en ranuras.
// Ráfaga (cuántas monedas por nivel y hacia dónde, que pegan), Lanza (gasta 5, atraviesa a los dos con 45 y tiene
// recarga), Escudo (gasta y devuelve las monedas, desvía golpes) y su reventón con la Ráfaga, y el Campo (devuelve una
// moneda enemiga). Más los eventos cast:start, cast:hit, cast:end e impact.
// Uso: node tools/steel-skills-check.mjs (después de npm run build). Escribe out/acero/acero.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { burstDirs } from '../src/allomancy/steel-skills.js';
import { openLab, outDir } from './lab.mjs';

function rules() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const d3 = burstDirs(3, 3);
  t(`ráfaga nivel 3: 3 en un cono de 30° (${JSON.stringify(d3)})`, d3.length === 3 && Math.abs(d3[0][0] + 0.2618) < 1e-3 && d3[1][0] === 0);
  const d20 = burstDirs(20, 19);
  t('ráfaga nivel 20: 15 en círculo y 2 pares arriba y abajo', d20.length === 19 && d20.slice(15).every(([y, p]) => y === 0 && p !== 0));
  return fails;
}

export async function steelSkillsCheck() {
  const fails = rules(), lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=2');
    r = await page.evaluate(async () => {
      const { player: p, terrain, coins, progress, slots, steelSkills: K, soldiers, melee, camera } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor, [A, B] = soldiers;
      const step = (n = 1) => window.lab.step(DT, n);
      const random = Math.random;
      for (const s of soldiers) s.onHit = null;   // que no se enojen ni peguen
      const ev = [];
      for (const type of ['cast:start', 'cast:hit', 'cast:end', 'impact']) slots.on(type, (e) => ev.push(e));
      const keys = { steel_coin_burst: 'Digit1', steel_coin_shield: 'Digit2', steel_magnetic_field: 'Digit3', steel_spear: 'Digit4' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id, hold = 2) => { const ok = slots.press(keys[id]); await step(hold); slots.release(keys[id]); return ok; };
      // el jugador en (0, 90) mirando a -z; los soldados en fila delante, quietos
      const put = async (dA = 6, dB = 9) => {
        coins.collect(); K.update(0);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        for (const [s, d] of [[A, dA], [B, dB]]) { s.revive(); s.position.set(0, terrain.heightAt(0, 90 - d), 90 - d); s.velocity.set(0, 0, 0); s.stun(30); }
        const aim = A.position.clone().setY(A.position.y + 1.1);
        for (let i = 0; i < 4; i++) {
          const d = aim.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
        ev.length = 0; K.events.length = 0;
      };
      const hurt = (s) => +(s.maxHealth - s.health).toFixed(1);

      // 1: Ráfaga nivel 1: 3 monedas, a la mira; el del medio le pega al primero
      await put();
      let held = coins.held;
      res.rafaga = { usa: await tap('steel_coin_burst') };
      await step(60);
      res.rafaga.gasta = held - coins.held;
      res.rafaga.salen = K.events.find((e) => e.type === 'burst')?.count;
      res.rafaga.daño = hurt(A);
      res.rafaga.eventos = [...new Set(ev.map((e) => e.type))];
      res.rafaga.impacto = ev.some((e) => e.type === 'impact' && e.skill_id === 'steel_coin_burst' && e.target === A);
      // al máximo: 19 (impar), 15 en círculo y 4 arriba y abajo
      progress.skills.steel_coin_burst = 5;
      await put(); await step(60 * 3);   // (L46: recarga de 3 s)
      await tap('steel_coin_burst'); await step(60);
      res.rafaga.alMaximo = K.events.find((e) => e.type === 'burst')?.count;
      progress.skills.steel_coin_burst = 1;

      // 2: Lanza: gasta 5, atraviesa a los dos (45 cada uno) y tiene recarga de 4 s
      await put();
      held = coins.held;
      res.lanza = { usa: await tap('steel_spear') };
      await step(60);
      res.lanza.gasta = held - coins.held;
      res.lanza.daño = [hurt(A), hurt(B)];
      res.lanza.recarga = await tap('steel_spear');
      // L42: apuntada 3 s, la recarga arranca al soltar (recién soltada, entera)
      await step(60 * 5); await put();
      slots.press(keys.steel_spear); await step(180);
      res.lanza.apuntando = +slots.cooldown('steel_spear').toFixed(2);
      res.lanza.aceroApuntando = window.game.metals.isBurning('steel');   // (L50: el acero se enciende recién al salir)
      slots.release(keys.steel_spear); await step(1);
      res.lanza.alSoltar = +slots.cooldown('steel_spear').toFixed(2);
      res.lanza.aceroAlSoltar = window.game.metals.isBurning('steel');
      await step(90);   // (que salga la lanza antes del Escudo)

      // 3: Escudo: 8 monedas (nivel 1) que vuelven; desvía un golpe; a los 5,5 s se va solo
      await put();
      held = coins.held;
      res.escudo = { usa: await tap('steel_coin_shield') };
      await step(40);
      res.escudo.monedas = K.shield; res.escudo.gasta = held - coins.held;
      Math.random = () => 0;
      p.look.set(0, Math.PI, 0); await step(2);   // de espaldas: sin guardia ni parry
      melee.events.length = 0;
      melee.takeHit(new V(0, 0, 5), 12, A);
      res.escudo.desvia = melee.events.map((e) => e.type);
      Math.random = random;
      await step(60 * 6);
      res.escudo.seVa = K.shield === 0 && coins.held === held;

      // 4: Ráfaga con el escudo puesto: revienta (8 + 40 monedas) y la onda hiere alrededor
      await put(3, 6);
      await tap('steel_coin_shield'); await step(40);
      held = coins.held;
      await tap('steel_coin_burst'); await step(60);
      res.reventon = { salen: K.events.find((e) => e.type === 'nova')?.count, escudo: K.shield, daño: [hurt(A), hurt(B)] };

      // 5: Campo: una moneda de un enemigo que viene hacia vos vuelve hacia él
      await put(10, 14);
      await tap('steel_magnetic_field'); await step(50);
      res.campo = { prendido: K.fieldOn };
      const chest = p.ctl.position.clone().setY(p.ctl.position.y + 1.2);
      const from = chest.clone().add(new V(0, 0, -6));
      const enemy = coins.launch(from, chest.clone().sub(from).normalize().multiplyScalar(20), { owner: A });
      await step(20);
      res.campo.devuelta = K.events.some((e) => e.type === 'deflect' && e.coin === enemy) && enemy.owner === null;
      await step(60 * 6);
      res.campo.seApaga = !K.fieldOn;
      return res;
    });
    t(`ráfaga: sale, gasta 3 y le pega al de adelante (${JSON.stringify(r.rafaga)})`,
      r.rafaga.usa && r.rafaga.gasta === 3 && r.rafaga.salen === 3 && r.rafaga.daño > 0 && r.rafaga.impacto);
    t(`eventos cast:start, cast:hit, cast:end e impact (${JSON.stringify(r.rafaga.eventos)})`,
      ['cast:start', 'cast:hit', 'cast:end', 'impact'].every((e) => r.rafaga.eventos.includes(e)));
    t(`ráfaga al máximo: 19 monedas (${r.rafaga.alMaximo})`, r.rafaga.alMaximo === 19);
    t(`lanza: gasta 5 y atraviesa a los dos con 45 (${JSON.stringify(r.lanza)})`, r.lanza.usa && r.lanza.gasta === 5 && r.lanza.daño.every((d) => d === 45));
    t('lanza: 4 s de recarga', r.lanza.recarga === false);
    t(`L50: apuntando la Lanza el acero sigue apagado y se enciende al soltar (${r.lanza.aceroApuntando}, ${r.lanza.aceroAlSoltar})`, r.lanza.aceroApuntando === false && r.lanza.aceroAlSoltar === true);
    t(`L42: la recarga de la Lanza arranca al soltar (apuntando ${r.lanza.apuntando}, al soltar ${r.lanza.alSoltar})`, r.lanza.apuntando === 0 && r.lanza.alSoltar > 0.98);
    t(`escudo: 8 monedas del monedero, desvía el golpe y vuelven al monedero (${JSON.stringify(r.escudo)})`,
      r.escudo.usa && r.escudo.monedas === 8 && r.escudo.gasta === 8 && JSON.stringify(r.escudo.desvia) === '["deflected"]' && r.escudo.seVa);
    t(`ráfaga con escudo: revienta 48 monedas y la onda hiere a los dos (${JSON.stringify(r.reventon)})`,
      r.reventon.salen === 48 && r.reventon.escudo === 0 && r.reventon.daño.every((d) => d > 10));
    t(`campo: devuelve la moneda enemiga y se apaga solo (${JSON.stringify(r.campo)})`, r.campo.prendido && r.campo.devuelta && r.campo.seApaga);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('acero.json', outDir('acero')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de acero: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await steelSkillsCheck()) ? 0 : 1);
