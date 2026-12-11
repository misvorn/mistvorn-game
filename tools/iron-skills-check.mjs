// Garra y Arrebatar de hierro (L77): en el juego sin pantalla, con dos soldados (?soldados=2). Garra trae al enemigo con
// metal hasta vos y lo aturde; no agarra al que no lleva metal. Arrebatar le saca el arma (queda flotando delante tuyo 2 s), se
// lanza sola, lo hiere y la recupera; un empuje antes también la devuelve; sin arma de metal no sale.
// Uso: node tools/iron-skills-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

export async function ironSkillsCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=2&probar=hierro');
    const r = await page.evaluate(async () => {
      const { player: p, terrain, coins, progress, slots, ironSkills: K, soldiers, camera } = window.game, res = {}, DT = 1 / 60;
      const [A, B] = soldiers, step = (n = 1) => window.lab.step(DT, n);
      for (const s of soldiers) s.onHit = null;
      const ev = [];
      for (const type of ['cast:start', 'cast:hit', 'cast:end', 'impact']) slots.on(type, (e) => ev.push(e));
      const keys = { iron_claw: 'Digit1', iron_snatch: 'Digit2', iron_swing: 'Digit3', iron_well: 'Digit4' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id, hold = 2) => { const ok = slots.press(keys[id]); await step(hold); slots.release(keys[id]); return ok; };
      const put = async (dA = 8) => {
        K.update(0);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        for (const [s, d] of [[A, dA], [B, 30]]) { s.revive(); s.position.set(s === B ? 12 : 0, terrain.heightAt(0, 90 - d), 90 - d); s.velocity.set(0, 0, 0); s.stun(30); }
        for (let i = 0; i < 4; i++) {
          const d = A.position.clone().setY(A.position.y + 1.1).sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
        ev.length = 0; K.events.length = 0; slots.cooldowns?.clear?.();
      };
      const V = camera.position.constructor;
      const flat = (s) => Math.hypot(s.position.x - p.ctl.position.x, s.position.z - p.ctl.position.z);
      slots.noCooldown = true;
      const gear = JSON.parse(JSON.stringify(A.gear));

      // 1: Garra: el soldado a 8 m llega a ~2 m y queda aturdido
      await put(8);
      res.garra = { usa: await tap('iron_claw'), antes: +flat(A).toFixed(1) };
      for (let i = 0; i < 150 && !K.events.some((e) => e.type === 'arrived'); i++) await step(1);
      await step(3);
      res.garra.despues = +flat(A).toFixed(1); res.garra.aturdido = !!A.stunned;
      res.garra.eventos = ['cast:hit', 'impact'].every((e) => ev.some((x) => x.type === e));
      // 2: sin metal no se agarra
      await put(8); A.gear = [];
      res.sinMetal = { garra: await tap('iron_claw'), snatch: await tap('iron_snatch') };
      A.gear = gear;
      // 3: Arrebatar: le saca el arma, flota delante tuyo; un empuje la devuelve y lo hiere
      await put(7);
      res.arma = { usa: await tap('iron_snatch'), desarmado: !A.isArmed() };
      await step(40);
      const w = K.weapons;
      const wi = window.game.registry?.list?.('weapon')?.[0] ?? null;
      res.arma.flota = w === 1; res.arma.registro = !!wi;
      const item = wi ?? { ref: null, position: A.position };
      res.arma.dist = item.position ? +item.position.distanceTo(p.ctl.position).toFixed(1) : -1;
      const hp = A.health, dir = A.position.clone().setY(A.position.y + 1.1).sub(item.position).normalize();
      if (item.ref) item.ref.applyImpulse(dir.multiplyScalar(25));
      await step(40);
      res.arma.pego = A.health < hp; res.arma.quedan = K.weapons;
      // 4: sin empuje, a los 2 s se lanza sola: lo hiere y la recupera (deja de estar desarmado)
      await put(7); A.health = A.maxHealth;
      await tap('iron_snatch'); await step(60);
      res.sola = { flotaAun: K.weapons === 1, desarmado: !A.isArmed() };
      await step(60 * 2);
      res.sola.pego = A.health < A.maxHealth; res.sola.recupera = A.isArmed(); res.sola.quedan = K.weapons;
      // 5: Ancla de vuelo: te colgás del ancla fija, seguís colgado (no se suelta solo) y al soltar salís con velocidad
      const { registry } = window.game;
      await put(7); p.ctl.position.set(0, terrain.heightAt(0, 90), 90);
      const anc = registry.addFixed(new V(0, terrain.heightAt(0, 80) + 14, 80), 'farol de prueba');
      p.look.set(0.5, 0, 0); await step(3);
      res.columpio = { usa: slots.press(keys.iron_swing) }; await step(2); res.columpio.cuelga = !!p.ctl.swinging;
      await step(90);
      res.columpio.sigue = K.swinging && !!p.ctl.swinging; res.columpio.vel = +Math.hypot(p.ctl.velocity.x, p.ctl.velocity.z).toFixed(1);
      slots.release(keys.iron_swing); await step(2);
      res.columpio.suelta = !K.swinging && !p.ctl.swinging;
      res.columpio.sale = +p.ctl.velocity.length().toFixed(1);
      registry.remove(anc); await step(200);
      // 6: Pozo: junta las monedas sueltas y al soldado con armadura al punto apuntado; el que está lejos, no
      await put(7); p.ctl.position.set(0, terrain.heightAt(0, 90), 90);
      for (const s of [A, B]) s.revive();
      A.position.set(6, terrain.heightAt(6, 76), 76); B.position.set(40, terrain.heightAt(40, 40), 40); B.velocity.set(0, 0, 0); B.stun(30);
      p.look.set(-0.12, 0, 0); await step(3);
      const loose = [[-5, 78], [5, 80], [0, 74]].map(([x, z]) => coins.scatter(new V(x, terrain.heightAt(x, z) + 0.3, z), new V(0, 0, 0)));
      const far = coins.scatter(new V(60, terrain.heightAt(60, 60) + 0.3, 60), new V(0, 0, 0));
      res.pozo = { usa: await tap('iron_well', 1), activo: K.wellOn };
      const point = K.events.find((e) => e.type === 'well')?.point;
      await step(150);
      const near = (o, r) => point && Math.hypot(o.x - point.x, o.z - point.z) < r;
      res.pozo.monedas = loose.filter((c) => near(c.pos, 0.6) && Math.abs(c.pos.y - point.y) < 0.6).length;
      res.pozo.lejana = !near(far.pos, 10);
      res.pozo.soldado = !!point && Math.hypot(A.position.x - point.x, A.position.z - point.z) < 4;
      res.pozo.lejos = Math.hypot(B.position.x - 40, B.position.z - 40) < 3;
      A.gear = A.gear.filter((g) => g.slot !== 'cuerpo');
      await step(60 * 6); res.pozo.seApaga = !K.wellOn;
      // L90: Imán: mantenido trae las monedas del piso a menos de 15 m y las guarda; no las de 30 m; al soltar deja recarga = lo mantenido
      progress.skills.iron_coin_magnet = 1; progress.assignToSlot('iron_coin_magnet', 4); keys.iron_coin_magnet = 'Digit5'; slots.noCooldown = false;
      await put(7); coins.collect(); p.ctl.position.set(0, terrain.heightAt(0, 90), 90);
      const piso = [[-6, 80], [5, 82], [0, 78]].map(([x, z]) => coins.scatter(new V(x, terrain.heightAt(x, z) + 0.2, z), new V(0, 0, 0)));
      const lejos = coins.scatter(new V(0, terrain.heightAt(0, 55) + 0.2, 55), new V(0, 0, 0));
      await step(120);
            res.iman = { usa: slots.press('Digit5') };
      await step(120);
      res.iman.guardo = piso.filter((c) => !coins.coins.includes(c)).length; res.iman.lejana = coins.coins.includes(lejos);
      slots.release('Digit5');
      res.iman.recarga = +slots.secondsLeft('iron_coin_magnet').toFixed(1);
      return res;
    });
    console.log(JSON.stringify(r));
    t('Garra: trae al soldado de 8 m a ~2 m y lo aturde', r.garra.usa && r.garra.despues < 3.2 && r.garra.antes > 6 && r.garra.aturdido && r.garra.eventos, JSON.stringify(r.garra));
    t('sin metal no se agarra ni se arrebata', !r.sinMetal.garra && !r.sinMetal.snatch, JSON.stringify(r.sinMetal));
    t('Arrebatar: lo desarma y el arma flota delante tuyo, en el registro', r.arma.usa && r.arma.desarmado && r.arma.flota && r.arma.registro && r.arma.dist > 1.5 && r.arma.dist < 3.5, JSON.stringify(r.arma));
    t('un empuje la devuelve: le pega y desaparece', r.arma.pego && r.arma.quedan === 0, JSON.stringify(r.arma));
    t('sin empuje: flota ~2 s, se lanza sola, lo hiere y él recupera el arma', r.sola.flotaAun && r.sola.desarmado && r.sola.pego && r.sola.recupera && r.sola.quedan === 0, JSON.stringify(r.sola));
    t('Ancla de vuelo: te colgás, seguís colgado y al soltar salís disparado', r.columpio.usa && r.columpio.cuelga && r.columpio.sigue && r.columpio.suelta && r.columpio.sale > 8, JSON.stringify(r.columpio));
    t('Pozo: junta monedas sueltas y al soldado con armadura; no a lo lejano; se apaga', r.pozo.usa && r.pozo.activo && r.pozo.monedas >= 3 && r.pozo.lejana && r.pozo.soldado && r.pozo.lejos && r.pozo.seApaga, JSON.stringify(r.pozo));
    t('Imán: guarda las 4 del piso a menos de 15 m (no la de 35 m) y deja ~2 s de recarga', r.iman.usa && r.iman.guardo === 3 && r.iman.lejana && r.iman.recarga > 1.5 && r.iman.recarga < 2.5, JSON.stringify(r.iman));
    for (const e of lab.errors) t('sin errores en la página', false, e);
  } finally { await lab.close(); }
  console.log(`hierro: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await ironSkillsCheck()) ? 0 : 1);
