// Las habilidades de cobre (L37, L71, L81): en el juego sin pantalla, con tres soldados (?soldados=3), aprendidas y en ranuras:
// Desvanecerse, Nube, Señuelo, Espejo mental y Paso de humo.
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
      const { player: p, terrain, progress, slots, soldiers, metals, melee, camera } = window.game, res = {}, DT = 1 / 60;
      const [A, B, C] = soldiers, V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const { copperSkills: K } = window.game;
      slots.noCooldown = true;
      const keys = { copper_vanish: 'Digit1', copper_decoy: 'Digit2', copper_cloud: 'Digit3', copper_mirror: 'Digit4', copper_step: 'Digit5' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const flat = (s, q = p.ctl.position) => +Math.hypot(s.position.x - q.x, s.position.z - q.z).toFixed(2);
      const provoke = (s) => s.takeHit(new V(0, 0, 0), 0.001, 'player');
      const hit = (s) => { const h = s.health; s.takeHit(new V(0, 0, 0), 10, 'player'); return +(h - s.health).toFixed(2); };
      const put = async (dA, b, c) => {
        metals.stopAll(); melee.block(false);
        for (const k of Object.keys(metals.reserve)) metals.reserve[k] = metals.maxReserve(k);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; p.look.set(-0.1, 0, 0);
        for (const [s, [x, z]] of [[A, [0, 90 - dA]], [B, b], [C, c]]) { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); }
        await step(5);
      };
      const far = [[60, 20], [80, 20]];

      // 1: Desvanecerse: A te persigue y te pierde; seguís oculto; al atacar se rompe y ese golpe es ×1,5; a los 8 s se va solo
      await put(10, ...far);
      provoke(A); await step(30);
      res.desvanecerse = { usa: await tap('copper_vanish'), perdido: A.lost, oculto: K.hidden && K.vanished };
      const d0 = flat(A); await step(60 * 3);
      res.desvanecerse.quieto = Math.abs(flat(A) - d0) < 1; res.desvanecerse.sigue = K.vanished;
      A.position.set(0, terrain.heightAt(0, 88.2), 88.2); A.velocity.set(0, 0, 0); p.look.set(-0.1, 0, 0); await step(2);
      melee.attack(); await step(2);
      res.desvanecerse.seRompe = !K.vanished; res.desvanecerse.golpe = hit(A); res.desvanecerse.segundo = hit(A);
      await put(10, ...far); await tap('copper_vanish'); await step(60 * 8 + 10);
      res.desvanecerse.finDe8s = !K.vanished;

      // 2: Nube: delante tuyo (6 m); el que entra te pierde; adentro estás oculto; gasta cobre; se va a los 10 s
      await put(6, ...far);
      provoke(A); await step(30);
      const cu0 = metals.reserve.copper;
      res.nube = { usa: await tap('copper_cloud'), cuantas: K.clouds };
      await step(40);
      res.nube.perdido = A.lost; res.nube.gasta = metals.reserve.copper < cu0 - 1;
      p.ctl.position.set(0, terrain.heightAt(0, 84), 84); await step(2);
      res.nube.oculto = K.hidden;
      await step(60 * 11); res.nube.seVa = K.clouds === 0;

      // 3: Señuelo: un clon quieto; A lo ve (Distraído) y va; a los 3 golpes explota y lo pierde y lo aturde
      await put(10, ...far);
      res.senuelo = { usa: await tap('copper_decoy'), esta: !!K.decoy, estado: null };
      p.ctl.position.set(25, terrain.heightAt(25, 90), 90);
      let aturdido = false, vio = false;
      for (let i = 0; i < 60 * 8 && K.decoy; i++) { await step(1); vio ||= A.state === 'lured'; aturdido ||= A.stunned; }
      Object.assign(res.senuelo, { vio, exploto: !K.decoy, aturdido, perdido: A.lost, evento: K.events.some((e) => e.type === 'decoyBlast') });

      // 4: Espejo: inmune a las emociones y las devuelve; 5 s
      await put(10, ...far);
      const got = [];
      res.espejo = { usa: await tap('copper_mirror'), activo: K.mirror };
      K.reflect('zinc', { applyEmotion: (m) => got.push(m) });
      res.espejo.devuelve = got.join() === 'zinc';
      await step(60 * 6); res.espejo.seVa = !K.mirror;

      // 5: Paso de humo: te mueve y deja una estela; el que está adentro limpia emociones y recupera reserva; un aliado también
      await put(10, ...far);
      let limpio = 0; K.cleanse.push(() => { limpio++; });
      const z0 = p.ctl.position.z;
      metals.reserve.steel = 10;
      res.paso = { usa: await tap('copper_step') };
      await step(30);
      res.paso.mueve = +(z0 - p.ctl.position.z).toFixed(1); res.paso.estela = K.stepping;
      const mid = new V(p.ctl.position.x, p.ctl.position.y, (z0 + p.ctl.position.z) / 2);
      p.ctl.position.copy(mid); B.position.copy(mid).add(new V(1, 0, 0));
      B.riot(10); B.tame(60, p.ctl); res.paso.enardecido = B.rioted; await step(2);
      await step(30);
      res.paso.limpia = limpio > 0; res.paso.reserva = metals.reserve.steel > 10; res.paso.aliado = !B.rioted;
      await step(60 * 6); res.paso.seVa = !K.stepping;
      return res;
    });
    const v = r.desvanecerse, n = r.nube, d = r.senuelo, e = r.espejo, pa = r.paso;
    t(`Desvanecerse: te pierde, oculto, se rompe al atacar con golpe ×1,5 y a los 8 s se va (${JSON.stringify(v)})`,
      v.usa && v.perdido && v.oculto && v.quieto && v.sigue && v.seRompe && v.golpe === 15 && v.segundo === 10 && v.finDe8s);
    t(`Nube: el que entra te pierde, adentro estás oculto, gasta cobre y a los 10 s se va (${JSON.stringify(n)})`, n.usa && n.cuantas === 1 && n.perdido && n.gasta && n.oculto && n.seVa);
    t(`Señuelo: lo ven (Distraído), le pegan y explota: lo pierde y lo aturde (${JSON.stringify(d)})`, d.usa && d.esta && d.vio && d.exploto && d.evento && (d.aturdido || d.perdido));
    t(`Espejo: activo, devuelve la emoción y dura 5 s (${JSON.stringify(e)})`, e.usa && e.activo && e.devuelve && e.seVa);
    t(`Paso de humo: te mueve, estela 5 s; adentro limpia, recupera reserva y limpia al aliado (${JSON.stringify(pa)})`,
      pa.usa && pa.mueve > 3 && pa.estela && pa.enardecido && pa.limpia && pa.reserva && pa.aliado && pa.seVa);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('cobre.json', outDir('cobre')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de cobre: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await copperSkillsCheck()) ? 0 : 1);
