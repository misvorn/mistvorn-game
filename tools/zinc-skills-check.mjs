// Las habilidades de cinc (L35): en el juego sin pantalla, con tres soldados (?soldados=3), aprendidas y en ranuras.
// Ira (el de la mira enardecido y te da el 50 % de lo que mate; con Contagio pasa a los de 6 m), Pánico (huye; el que
// lo ve, también), Avaricia (cuesta una moneda y los de 12 m van a buscarla), Domar (uno solo a la vez; lo que mata te
// da experiencia) y Tormenta (el más débil domado y los demás peleando entre ellos).
// Uso: node tools/zinc-skills-check.mjs (después de npm run build). Escribe out/cinc/cinc.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function zincSkillsCheck() {
  const fails = [], lab = await openLab(), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=3');
    r = await page.evaluate(async () => {
      const { player: p, terrain, progress, slots, soldiers, metals, coins, camera } = window.game, res = {}, DT = 1 / 60;
      let [A, B, C] = soldiers;
      const step = (n = 1) => window.lab.step(DT, n);
      for (const s of soldiers) s.onHit = null;   // (que no te persigan por los golpes de la prueba)
      const keys = { zinc_fury: 'Digit1', zinc_panic: 'Digit2', zinc_greed: 'Digit3', zinc_tame: 'Digit4', zinc_storm: 'Digit5' };
      Object.keys(keys).forEach((id, i) => { progress.skills[id] = 1; progress.assignToSlot(id, i); });
      const tap = async (id) => { const ok = slots.press(keys[id]); await step(2); slots.release(keys[id]); return ok; };
      const flat = (s, q) => +Math.hypot(s.position.x - q.x, s.position.z - q.z).toFixed(2);
      // el jugador en (0, 90) mirando a A (a `dA` m); B y C donde se pidan; quietos un momento
      const put = async (dA, b, c) => {
        metals.stopAll();
        p.ctl.position.set(0, terrain.heightAt(0, 90), 90); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        for (const [s, [x, z]] of [[A, [0, 90 - dA]], [B, b], [C, c]]) { s.revive(); s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(0.05); }
        const aim = A.position.clone().setY(A.position.y + 1.1);
        for (let i = 0; i < 4; i++) {
          const d = aim.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
      };
      const far = [60, 20];

      // 1: Ira: A enardecido, te da el 50 %; sin Contagio, B (a 3 m de A) no; con Contagio, sí
      await put(10, [3, 80], far);
      res.ira = { usa: await tap('zinc_fury'), a: A.rioted, parte: A.xpShare, b: B.rioted, recarga: await tap('zinc_fury') };
      progress.skills.zinc_contagion = 1;
      await step(60 * 17);   // (L46: recarga de 16 s)
      await put(10, [3, 80], far);
      await tap('zinc_fury');
      res.ira.contagio = B.rioted; res.ira.lejos = C.rioted;
      progress.skills.zinc_contagion = 0;

      // 2: Pánico: A huye; B, a 5 m, lo ve y huye; C, lejos, no
      await put(10, [5, 80], far);
      res.panico = { usa: await tap('zinc_panic'), a: A.panicked, b: B.panicked, c: C.panicked };
      await step(90);
      res.panico.seAleja = flat(A, p.ctl.position) > 11;

      // 3: Avaricia: una moneda adonde apuntás; A y B (a 12 m) van a buscarla; C (lejos) no
      await put(10, [4, 78], far);
      for (let k = 0; k < 4; k++) {   // (a los pies de A: la moneda cae ahí)
        const d = A.position.clone().sub(camera.position);
        p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
        await step(1);
      }
      const held = coins.held, start = coins.chest(p.ctl.position.clone()), dir = coins.aim(start);
      const point = coins.castWorld(start, dir, 25)?.point ?? A.position;
      res.avaricia = { usa: await tap('zinc_greed'), monedas: held - coins.held, a: A.greedy, b: B.greedy, c: C.greedy };
      const b0 = flat(B, point);
      await step(90);
      res.avaricia.vaB = b0 - flat(B, point) > 1;

      // 4: Domar: A te sigue; domar a B suelta a A; lo que mata B te da su experiencia entera
      await put(10, [4, 70], [8, 70]);
      res.domar = { usa: await tap('zinc_tame'), a: A.tamed };
      await step(60 * 46);   // (L46: recarga de 45 s)
      await put(10, [0, 80], [3, 80]);
      A.position.set(15, terrain.heightAt(15, 80), 80);
      const aim = B.position.clone().setY(B.position.y + 1.1), d = aim.clone().sub(camera.position);
      p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0); await step(2);
      A.tame(30, { position: p.ctl.position });
      res.domar.otro = await tap('zinc_tame');
      res.domar.suelta = !A.tamed; res.domar.b = B.tamed;
      C.health = 1; C.markCombat(); C.stun(30);
      let xp = 0;
      const addXp = progress.addXp;
      progress.addXp = (n) => { xp += n; addXp(n); };   // (puede subir de nivel: se cuenta lo que entra)
      await step(60 * 4);
      res.domar.experiencia = xp; progress.addXp = addXp; res.domar.cAbajo = C.down;

      // 5: Tormenta: los tres a 15 m; el más débil domado, los otros enardecidos y peleando entre ellos (C murió en 4 y
      // reventó, F32: otro soldado en su lugar)
      C = window.game.enemies.spawn('soldado', 'medio'); C.onHit = null;
      await put(6, [3, 84], [-3, 84]);
      C.maxHealth = 40; C.health = 40;
      res.tormenta = { usa: await tap('zinc_storm'), c: C.tamed, a: A.rioted && A.raging, b: B.rioted && B.raging };
      const h = A.health + B.health;
      await step(60 * 4);
      res.tormenta.sePegan = A.health + B.health < h;
      C.maxHealth = 60;
      return res;
    });
    const i = r.ira, pa = r.panico, a = r.avaricia, d = r.domar, s = r.tormenta;
    t(`Ira: enardecido, 50 % de experiencia, recarga; con Contagio pasa a 6 m (${JSON.stringify(i)})`,
      i.usa && i.a && i.parte === 0.5 && !i.b && !i.recarga && i.contagio && !i.lejos);
    t(`Pánico: huye y el que lo ve también (${JSON.stringify(pa)})`, pa.usa && pa.a && pa.b && !pa.c && pa.seAleja);
    t(`Avaricia: cuesta una moneda y los de 12 m van a buscarla (${JSON.stringify(a)})`, a.usa && a.monedas === 1 && a.a && a.b && !a.c && a.vaB);
    t(`Domar: uno a la vez y lo que mata te da experiencia (${JSON.stringify(d)})`, d.usa && d.a && d.otro && d.suelta && d.b && d.cAbajo && d.experiencia === 180);
    t(`Tormenta: el más débil domado y los demás peleando entre ellos (${JSON.stringify(s)})`, s.usa && s.c && s.a && s.b && s.sePegan);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('cinc.json', outDir('cinc')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`habilidades de cinc: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await zincSkillsCheck()) ? 0 : 1);
