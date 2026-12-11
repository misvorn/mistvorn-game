// F34: the shared aim (src/allomancy/aim.js), the lock's camera and the marks on screen, with three soldiers (?soldados=3).
// Usage: node tools/aim-check.mjs (after npm run build). Writes out/mira/mira.json and the captures mira-*.png.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function aimCheck() {
  const fails = [], lab = await openLab({ width: 1280, height: 720 }), t = (name, ok) => { if (!ok) fails.push(name); };
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=3');
    r = await page.evaluate(async () => {
      const { player: p, terrain, soldiers, metals, camera, coins, aim, lockOn, progress, slots } = window.game, res = {}, DT = 1 / 60;
      const [A, B, C] = soldiers, deg = (d) => d * Math.PI / 180;
      const step = (n = 1) => window.lab.step(DT, n);
      const place = (s, x, z) => { s.revive(); s.maxHealth = s.health = 5000; s.position.set(x, terrain.heightAt(x, z), z); s.velocity.set(0, 0, 0); s.stun(60); };
      const put = window.put = async (...at) => {
        lockOn.release(); coins.collect(); coins.held = 100; metals.stopAll();
        p.ctl.position.set(0, terrain.heightAt(0, 60), 60); p.ctl.velocity.set(0, 0, 0); p.look.set(-0.1, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        [A, B, C].forEach((s, i) => place(s, ...(at[i] ?? [80 + i * 5, 20])));
        await step(8);
      };
      /** The crosshair on the chest of `s`, `off` degrees to the side. */
      const point = window.point = async (s, off = 0) => {
        for (let i = 0; i < 8; i++) {
          const d = s.position.clone().setY(s.position.y + 1.2).sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z) - deg(off), 0);
          await step();
        }
      };
      const offOf = (s) => { const d = s.position.clone().setY(s.position.y + 1.17).sub(camera.position); return +(camera.getWorldDirection(d.clone()).angleTo(d) * 180 / Math.PI).toFixed(1); };
      /** Throws n coins with the button held; `run`: his sideways speed. How many land on him. */
      const volley = async (s, n, run = 0, off = null) => {
        let hits = 0;
        const base = s.takeHit; s.takeHit = (...a) => { if (a[3] === 'coin') hits++; a[1] = 0; a[0].set(0, 0, 0); return base.apply(s, a); };
        const x0 = s.position.x;
        for (let i = 0; i < n; i++) {
          s.position.x = x0;
          if (off !== null) { s.velocity.set(0, 0, 0); await point(s, off); }
          s.velocity.x = run;
          const coin = coins.throw();
          for (let k = 0; k < 40; k++) { s.velocity.set(run, 0, 0); await step(); }
          if (coin) coins.release(coin);
        }
        s.takeHit = base; s.position.x = x0; s.velocity.set(0, 0, 0);
        return hits;
      };
      const el = (c) => document.querySelector(c);

      // 1: the one next to the crosshair is the target; far from it, nobody
      await put([0, 46], [6, 46]);
      await point(A, 2); res.cerca = { blanco: aim.target === A, marca: !el('.th-foe').hidden, fijado: el('.th-foe').classList.contains('held') };
      await point(A, -25); res.lejos = aim.target === null && el('.th-foe').hidden;
      // 2: a power takes the one that is marked
      await point(B, 2); res.poder = aim.take(25) === B && aim.take(5) === null;
      // 3: coins at 14 m, the crosshair a little off: standing and running sideways
      await put([0, 46]);
      res.monedas = { quieto: await volley(A, 4, 0, 1), corre: await volley(A, 4, 4, 1), lejosDeLaMira: await volley(A, 2, 0, 12) };
      // 4: locked: the camera brings him to the centre, and the coins go to him with the crosshair well off
      await put([3, 46], [-6, 48]);
      await point(A, 4); lockOn.next();
      res.fijar = { es: lockOn.target === A, antes: offOf(A) };
      const thrown = []; { const c = coins.throw(); await step(40); thrown.push(!!c && coins.events.some((e) => e.type === 'hitBody' && e.body === A)); }
      await step(50);
      res.fijar = { ...res.fijar, despues: offOf(A), moneda: thrown[0], marca: el('.th-foe').classList.contains('held') };
      res.fijar.corre = await volley(A, 4, 4);
      // a tap is enough on the one you locked: released at once, the coin still gets to him
      { const hp = A.health, c = coins.throw(); await step(3); coins.release(c); await step(60); res.fijar.toque = A.health < hp; }
      // 5: while the mouse moves the camera gives way; looking straight at another one, the lock goes to him
      await step(60);
      for (let i = 0; i < 30; i++) { lockOn.nudge(); const d = B.position.clone().setY(B.position.y + 1.2).sub(camera.position); p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0); await step(); }
      res.pasaAlOtro = lockOn.target === B;
      // 6: he falls: the lock goes on with the next one near
      B.maxHealth = B.health = 1; B.takeHit(new B.position.constructor(0, 0, 1), 50, 'player'); await step(3);
      res.cae = { abajo: B.down, sigue: lockOn.target === A };
      // 7: close up the camera does not spin and the crosshair does not matter for her to face him
      await put([0.3, 58.8]); await point(A, 0); lockOn.next(); await step(60);
      const y0 = p.look.y; await step(60); res.pegado = +Math.abs(p.look.y - y0).toFixed(3);
      // 8: never one of yours: a tamed one is neither marked nor locked
      lockOn.release(); await put([0, 46]); A.tame(60, p); await point(A, 0); lockOn.next();
      res.domado = { marcado: aim.target === A, fijado: lockOn.target === A }; lockOn.release(); A.untame();
      return res;
    });
    for (const [name, f] of Object.entries({
      libre: async () => { await window.put([0, 50], [4, 48]); await window.point(window.game.soldiers[0], 25); },
      blanco: async () => { await window.point(window.game.soldiers[0], 1); },
      fijado: async () => { window.game.lockOn.next(); await window.lab.step(1 / 60, 50); },
    })) { await page.evaluate(f); await page.waitForTimeout(300); await page.screenshot({ path: fileURLToPath(new URL(`mira-${name}.png`, outDir('mira'))) }); }
    const { monedas: m, fijar: f } = r;
    t(`cerca de la mira es el blanco, sin fijar (${JSON.stringify(r.cerca)})`, r.cerca.blanco && r.cerca.marca && !r.cerca.fijado);
    t('lejos de la mira no hay blanco', r.lejos);
    t('un poder va al marcado, y a nadie fuera de su alcance', r.poder);
    t(`sin fijar, la moneda entra con la mira apenas corrida y adelanta al que corre, pero no gira 12° (la ayuda es de 1,5°) (${JSON.stringify(m)})`, m.quieto === 4 && m.corre >= 3 && m.lejosDeLaMira === 0);
    t(`fijado: la moneda va a él con la mira a 4° y la cámara no se mueve sola (L88) (${JSON.stringify(f)})`, f.es && f.moneda && f.marca && Math.abs(f.despues - f.antes) < 0.5 && f.corre >= 3 && f.toque);
    t('mirando de lleno a otro, el fijado pasa a ese', r.pasaAlOtro);
    t(`al caer, sigue con el próximo (${JSON.stringify(r.cae)})`, r.cae.abajo && r.cae.sigue);
    t(`un domado no se marca ni se fija (${JSON.stringify(r.domado)})`, !r.domado.marcado && !r.domado.fijado);
    t(`pegada a él la cámara no gira sola (${r.pegado})`, r.pegado < 0.05);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('mira.json', outDir('mira')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const x of fails) console.log(`  falla ${x}`);
  console.log(`apuntado: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await aimCheck()) ? 0 : 1);
