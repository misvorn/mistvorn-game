// Las habilidades de latón (L36): en el juego sin pantalla, con tres soldados (?soldados=3), aprendidas y en ranuras.
// Calma (provocado y a tiro, no te pega; recarga), Desaliento, Sosiego (con latón te notan a la mitad y te pegan menos
// seguido), Rendición (solo con poca vida: se rinde, desarmado, y te da la mitad de su experiencia), Sosegar multitud
// (los de delante) y Paz absoluta (todos alrededor).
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
      const keys = { brass_calm: 'Digit1', brass_dishearten: 'Digit2', brass_yield: 'Digit3', brass_crowd: 'Digit4', brass_peace: 'Digit5' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const hurts = (from) => melee.events.filter((e) => e.type === 'hurt' && e.attacker === from).length;
      const provoke = (s) => s.takeHit(new V(0, 0, 0), 0.001, 'player');
      // el jugador en (0, 90) mirando a -z hacia A (a `dA` m); B y C donde se pidan
      const put = async (dA, b, c) => {
        metals.stopAll(); melee.block(false);
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        for (const [s, [x, z]] of [[A, [0, 90 - dA]], [B, b], [C, c]]) { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); }
        for (let i = 0; i < 12; i++) {   // (la cámara tarda en llegar: de cerca, 4 cuadros no alcanzan)
          const d = A.position.clone().setY(A.position.y + 1.1).sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
        melee.events.length = 0;
      };
      const far = [[60, 20], [80, 20]];

      // 1: Calma: provocado y a 2,5 m, no te pega en 4 s; recarga
      await put(2.5, ...far);
      provoke(A);
      res.calma = { usa: await tap('brass_calm'), a: A.soothed };
      await step(60 * 4);
      res.calma.golpes = hurts(A); res.calma.recarga = await tap('brass_calm');

      // 2: Desaliento
      await put(8, ...far);
      res.desaliento = { usa: await tap('brass_dishearten'), a: A.disheartened };

      // 3: Sosiego: sin él, A a 10 m te nota; con latón y la pasiva, no (7 m); y a 5 m sus golpes tardan ×1/0,75
      await put(10, ...far);
      await step(60 * 2);
      res.sosiego = { sin: A.mode() };
      progress.skills.brass_quiet = 1;
      await put(10, ...far);
      metals.setState('brass', 1); await step(60 * 2);
      res.sosiego.con = A.mode();
      const golpes = async (burn) => { await put(2, ...far); provoke(A); if (burn) metals.setState('brass', 1); await step(60 * 7.5); return hurts(A); };
      res.sosiego.golpesCon = await golpes(true);
      progress.skills.brass_quiet = 0;
      res.sosiego.golpesSin = await golpes(false);

      // 4: Rendición: con toda la vida, no; con el 15 %, se rinde, desarmado, y te da la mitad de su experiencia (90, más 2 por usar la habilidad)
      await step(60 * 13);
      await put(8, ...far);
      res.rendicion = { llena: await tap('brass_yield') };
      A.health = A.maxHealth * 0.15;
      let xp = 0;
      const addXp = progress.addXp;
      progress.addXp = (n) => { xp += n; addXp(n); };
      res.rendicion.usa = await tap('brass_yield');
      progress.addXp = addXp;
      Object.assign(res.rendicion, { rendido: A.surrendered, desarmado: A.disarmed, experiencia: xp, enPie: !A.down });

      // 5: Sosegar multitud: A y B delante, C detrás
      await put(6, [3, 82], [0, 96]);
      res.multitud = { usa: await tap('brass_crowd'), a: A.soothed, b: B.soothed, c: C.soothed };

      // 6: Paz absoluta: los tres alrededor (C detrás) se calman; uno a 20 m, no
      await put(6, [3, 96], [0, 70]);
      res.paz = { usa: await tap('brass_peace'), a: A.soothed, b: B.soothed, lejos: C.soothed };
      return res;
    });
    const c = r.calma, s = r.sosiego, y = r.rendicion, m = r.multitud, pz = r.paz;
    t(`Calma: provocado no te pega y recarga (${JSON.stringify(c)})`, c.usa && c.a && c.golpes === 0 && !c.recarga);
    t(`Desaliento (${JSON.stringify(r.desaliento)})`, r.desaliento.usa && r.desaliento.a);
    t(`Sosiego: con latón te notan a la mitad y te pegan menos seguido (${JSON.stringify(s)})`, s.sin === 'chase' && s.con !== 'chase' && s.golpesCon < s.golpesSin);
    t(`Rendición: solo con poca vida; se rinde, desarmado, y te da 90 (${JSON.stringify(y)})`,
      !y.llena && y.usa && y.rendido && y.desarmado && y.experiencia >= 90 && y.experiencia <= 92 && y.enPie);
    t(`Sosegar multitud: los de delante, no el de atrás (${JSON.stringify(m)})`, m.usa && m.a && m.b && !m.c);
    t(`Paz absoluta: todos a 15 m (${JSON.stringify(pz)})`, pz.usa && pz.a && pz.b && !pz.lejos);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('laton.json', outDir('laton')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de latón: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await brassSkillsCheck()) ? 0 : 1);
