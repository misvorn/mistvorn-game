// Las habilidades de acero (L31, L71): en el juego sin pantalla, con dos soldados (?soldados=2), aprendidas y en ranuras.
// Escudo (gasta y devuelve las monedas, desvía golpes) y su reventón con el Campo, y el Campo (devuelve una moneda
// enemiga). Más los eventos cast:start, cast:hit, cast:end e impact. (La Ráfaga y la Lanza se retiraron: L71.)
// Uso: node tools/steel-skills-check.mjs (después de npm run build). Escribe out/acero/acero.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function steelSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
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
      const keys = { steel_coin_shield: 'Digit1', steel_magnetic_field: 'Digit2', steel_shotgun: 'Digit3' };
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

      let held = coins.held;
      // 1: Escudo: 8 monedas (nivel 1) que vuelven; desvía un golpe; a los 5,5 s se va solo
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
      res.escudo.eventos = [...new Set(ev.map((e) => e.type))];

      // 2: Campo con el escudo puesto: revienta (8 + 40 monedas) y la onda hiere alrededor
      await put(3, 6);
      await tap('steel_coin_shield'); await step(40);
      held = coins.held;
      await tap('steel_magnetic_field'); await step(60);
      res.reventon = { salen: K.events.find((e) => e.type === 'nova')?.count, escudo: K.shield, daño: [hurt(A), hurt(B)] };

      // 3: Campo: una moneda de un enemigo que viene hacia vos vuelve hacia él
      await step(60 * 15); await put(10, 14);   // (14 s de recarga)
      await tap('steel_magnetic_field'); await step(50);
      res.campo = { prendido: K.fieldOn };
      const chest = p.ctl.position.clone().setY(p.ctl.position.y + 1.2);
      const from = chest.clone().add(new V(0, 0, -6));
      const enemy = coins.launch(from, chest.clone().sub(from).normalize().multiplyScalar(20), { owner: A });
      await step(20);
      res.campo.devuelta = K.events.some((e) => e.type === 'deflect' && e.coin === enemy) && enemy.owner === null;
      await step(60 * 6);
      res.campo.seApaga = !K.fieldOn;
      // 4: Metralla (L76): 5 monedas del monedero, un soldado a 6 m recibe varias y empuje; otro a 14 m no recibe ninguna
      await step(60 * 15); await put(3, 14);
      held = coins.held;
      const hp = [A.health, B.health];
      ev.length = 0; coins.events.length = 0;
      res.escopeta = { usa: await tap('steel_shotgun') };
      const at = A.position.clone();
      await step(45);
      res.escopeta.vuela = +Math.hypot(A.position.x - at.x, A.position.z - at.z).toFixed(1);
      res.escopeta.daño = +(hp[0] - A.health).toFixed(1);
      res.escopeta.sale = ev.some((e) => e.type === 'cast:hit') && K.events.some((e) => e.type === 'shotgun' && e.count === 5);
      res.escopeta.impactos = ev.filter((e) => e.type === 'impact' && e.skill_id === 'steel_shotgun').length;
      res.escopeta.cerca = A.health < hp[0]; res.escopeta.lejos = B.health === hp[1];
      await step(60 * 3); coins.collect();
      res.escopeta.gasto = held - coins.held;
      // L89: Lluvia: apuntada a un soldado, gasta 30 monedas, la zona hiere y frena a los de adentro (no al de afuera) y las monedas quedan en el piso
      progress.skills.steel_coin_rain = 1; progress.assignToSlot('steel_coin_rain', 3); keys.steel_coin_rain = 'Digit4';
      await put(14, 30); coins.collect();
      held = coins.held; const hp2 = [A.health, B.health];
      res.lluvia = { usa: slots.press('Digit4') };
      await step(30); slots.release('Digit4');
      await step(30);
      res.lluvia.gasta = held - coins.held; res.lluvia.sale = !!K.rain || K.events.some((e) => e.type === 'rain');
      const c0 = K.rain?.center;   // (se pone a uno en la zona y al otro lejos)
      if (c0) { for (const [s, dx] of [[A, 1], [B, 25]]) { s.position.set(c0.x + dx, terrain.heightAt(c0.x + dx, c0.z), c0.z); s.velocity.set(0, 0, 0); } }
      hp2[0] = A.health; hp2[1] = B.health;
      await step(60 * 4);
      res.lluvia.herido = A.health < hp2[0]; res.lluvia.lejos = B.health === hp2[1];
      await step(60 * 3);
      res.lluvia.piso = coins.coins.filter((c) => c.state === 'rest').length; res.lluvia.fin = K.events.some((e) => e.type === 'rainEnd');
      res.lluvia.sinMonedas = (coins.held = 5, !slots.press('Digit4'));
      return res;
    });
    t(`eventos cast:start, cast:end (${JSON.stringify(r.escudo.eventos)})`, ['cast:start', 'cast:end'].every((e) => r.escudo.eventos.includes(e)));
    t(`escudo: 8 monedas del monedero, desvía el golpe y vuelven al monedero (${JSON.stringify(r.escudo)})`,
      r.escudo.usa && r.escudo.monedas === 8 && r.escudo.gasta === 8 && JSON.stringify(r.escudo.desvia) === '["deflected"]' && r.escudo.seVa);
    t(`campo con escudo: revienta 48 monedas y la onda hiere a los dos (${JSON.stringify(r.reventon)})`,
      r.reventon.salen === 48 && r.reventon.escudo === 0 && r.reventon.daño.every((d) => d > 10));
    t(`lluvia: gasta 20 (nivel 1), la mitad queda en el piso, sale, hiere al de la zona (no al lejano), termina y deja monedas en el piso (${JSON.stringify(r.lluvia)})`,
      r.lluvia.usa && r.lluvia.gasta >= 18 && r.lluvia.sale && r.lluvia.herido && r.lluvia.lejos && r.lluvia.fin && r.lluvia.piso >= 6 && r.lluvia.piso <= 14 && r.lluvia.sinMonedas);
    t(`metralla: 5 monedas, casi todas le pegan al de 3 m, que sale volando, y ninguna llega al de 14 m (${JSON.stringify(r.escopeta)})`,
      r.escopeta.usa && r.escopeta.sale && r.escopeta.impactos >= 4 && r.escopeta.cerca && r.escopeta.lejos && r.escopeta.vuela > 2);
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
