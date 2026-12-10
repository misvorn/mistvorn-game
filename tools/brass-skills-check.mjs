// Las habilidades de latón (L36, L71, L84): en el juego sin pantalla, con tres soldados (?soldados=3), aprendidas y en ranuras.
// Aplacar (barra de 3 s, duerme, el primer golpe pega más), Zona de sosiego (lentos), Desaliento, Alivio (te limpia y al
// grupo) y Rendición (solo con menos del 25 % de vida: se rinde, desarmado, y te da la mitad de su experiencia).
// Uso: node tools/brass-skills-check.mjs (después de npm run build). Escribe out/laton/laton.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function brassSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=3');
    r = await page.evaluate(async () => {
      const { player: p, terrain, progress, slots, soldiers, metals, melee, camera } = window.game, res = {}, DT = 1 / 60;
      const [A, B, C] = soldiers, V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const { brassSkills: K, copperSkills: CK } = window.game;
      slots.noCooldown = true;
      const keys = { brass_calm: 'Digit1', brass_dishearten: 'Digit2', brass_yield: 'Digit3', brass_field: 'Digit4', brass_relief: 'Digit5' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const hurts = (from) => melee.events.filter((e) => e.type === 'hurt' && e.attacker === from).length;
      const provoke = (s) => s.takeHit(new V(0, 0, 0), 0.001, 'player');
      // el jugador en (0, 90) mirando a -z hacia A (a `dA` m); B y C donde se pidan
      const put = async (dA, b, c) => {
        metals.stopAll(); melee.block(false);
        for (const k of Object.keys(metals.reserve)) metals.reserve[k] = metals.maxReserve(k);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        for (const [s, [x, z]] of [[A, [0, 90 - dA]], [B, b], [C, c]]) { s.revive(); s.untame(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); }
        for (let i = 0; i < 12; i++) {   // (la cámara tarda en llegar: de cerca, 4 cuadros no alcanzan)
          const d = A.position.clone().setY(A.position.y + 1.1).sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
        melee.events.length = 0;
      };
      const far = [[60, 20], [80, 20]];
      const swing = async () => { const h = A.health; melee.attack(); let k = 0; while (melee.attacking && k++ < 60) await step(); await step(6); return +(h - A.health).toFixed(1); };

      // 1: Aplacar: barra de 3 s; llena, A (provocado, a 2,5 m) duerme y no te pega; el primer golpe pega más y lo despierta
      await put(2.5, ...far);
      provoke(A);
      res.calma = { usa: await tap('brass_calm'), barra: K.casting };
      await step(60); res.calma.aMitad = K.casting;
      await step(150); res.calma.a = A.soothed;
      await step(60 * 3); res.calma.golpes = hurts(A);
      await put(1.1, ...far);
      const normal = await swing();
      await put(1.1, ...far);
      await tap('brass_calm'); await step(60 * 4);
      const dormido = A.soothed; A.position.set(0, terrain.heightAt(0, 88.9), 88.9); A.velocity.set(0, 0, 0); const primero = await swing();
      Object.assign(res.calma, { dormido, normal, primero, despierta: !A.soothed });
      await put(8, ...far);
      await tap('brass_calm'); p.look.set(-0.1, 2, 0); await step(5);
      res.calma.corta = !K.casting && K.events.some((e) => e.type === 'calmCancel' && e.why === 'lost');

      // 2: Zona de sosiego: 8 m adelante, 6 m de radio; el que está adentro va lento, el de afuera no
      await put(8, [3, 83], far[1]);
      res.zona = { usa: await tap('brass_field'), zonas: K.zones };
      await step(10);
      res.zona.adentro = A.slowed && B.slowed; res.zona.afuera = !C.slowed;
      await step(60 * 9); res.zona.termina = K.zones === 0 && !A.slowed;

      // 3: Desaliento
      await put(8, ...far);
      res.desaliento = { usa: await tap('brass_dishearten'), a: A.disheartened };

      // 4: Alivio: te limpia (el aviso de cobre) y al aliado enardecido; el enemigo enardecido sigue
      await put(8, [4, 90], far[1]);
      let limpio = 0; CK.cleanse.push(() => { limpio++; });
      C.riot(20); B.riot(20); B.tame(60, p.ctl); await step(2);
      res.alivio = { antes: B.rioted && C.rioted };
      Object.assign(res.alivio, { usa: await tap('brass_relief') });
      Object.assign(res.alivio, { tuyo: limpio > 0, aliado: !B.rioted, enemigo: C.rioted });

      // 5: Rendición: con el 27 % no; con el 15 %, se rinde, desarmado, y te da la mitad de su experiencia (90, más 2 por usar la habilidad)
      await step(60 * 13);
      await put(8, ...far);
      res.rendicion = { llena: await tap('brass_yield') };
      A.health = A.maxHealth * 0.27; res.rendicion.casi = await tap('brass_yield');
      A.health = A.maxHealth * 0.15;
      let xp = 0;
      const addXp = progress.addXp;
      progress.addXp = (n) => { xp += n; addXp(n); };
      res.rendicion.usa = await tap('brass_yield');
      progress.addXp = addXp;
      Object.assign(res.rendicion, { rendido: A.surrendered, desarmado: A.disarmed, experiencia: xp, enPie: !A.down });

      return res;
    });
    const c = r.calma, z = r.zona, al = r.alivio, y = r.rendicion;
    t(`Aplacar: barra de 3 s, duerme, no te pega, el primer golpe pega más y despierta, se corta si lo perdés (${JSON.stringify(c)})`,
      c.usa && c.barra && c.aMitad && c.a && c.golpes === 0 && c.dormido && c.primero > c.normal * 1.3 && c.despierta && c.corta);
    t(`Zona de sosiego: los de adentro lentos, el de afuera no, a los 8 s termina (${JSON.stringify(z)})`, z.usa && z.zonas === 1 && z.adentro && z.afuera && z.termina);
    t(`Desaliento (${JSON.stringify(r.desaliento)})`, r.desaliento.usa && r.desaliento.a);
    t(`Alivio: te limpia a vos y al aliado, no al enemigo (${JSON.stringify(al)})`, al.antes && al.usa && al.tuyo && al.aliado && al.enemigo);
    t(`Rendición: solo con menos del 25 %; se rinde, desarmado, y te da 90 (${JSON.stringify(y)})`,
      !y.llena && !y.casi && y.usa && y.rendido && y.desarmado && y.experiencia >= 90 && y.experiencia <= 92 && y.enPie);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('laton.json', outDir('laton')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de latón: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await brassSkillsCheck()) ? 0 : 1);
