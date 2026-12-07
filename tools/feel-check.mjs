// La sensación del movimiento, en el juego sin pantalla: velocidades (caminar, correr, esprintar), cuánto tarda en
// arrancar y frenar, el salto corto contra el largo, que la cámara no salte en la escalera, que se abra al esprintar y se
// hunda al aterrizar, y que una prueba del panel abra con su tarjeta y su metal.
// Uso: node tools/feel-check.mjs (después de npm run build). Escribe out/feel/feel.json y una captura.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab, outDir } from './lab.mjs';

export async function feelCheck() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug');
    r = await page.evaluate(async () => {
      const { player: p, terrain, camera } = window.game, res = {}, DT = 1 / 60;
      const step = (n = 1) => window.lab.step(DT, n);
      const drive = (o = {}) => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false, ...o }; };
      const put = async (x, z) => { p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); drive(); p.look.set(-0.2, 0, 0); await step(60); };
      const flat = () => Math.hypot(p.ctl.velocity.x, p.ctl.velocity.z);
      for (const [name, o, top] of [['walk', { walk: true }, 1.6], ['run', {}, 6], ['sprint', { sprint: true }, 9]]) {
        await put(0, 100); drive({ y: 1, ...o });
        let t95 = null;
        for (let i = 1; i <= 120; i++) { await step(); if (t95 == null && flat() >= 0.95 * top) t95 = i * DT; }
        const v = flat(), fov = camera.fov;
        drive();
        let stop = null;
        for (let i = 1; i <= 90; i++) { await step(); if (stop == null && flat() < 0.1) stop = i * DT; }
        res[name] = { v, t95, stop, fov };
      }
      for (const [name, hold] of [['hold', 60], ['tap', 3]]) {
        await put(0, 60);
        const y0 = p.ctl.position.y, rest = camera.position.y;
        let high = 0, camLow = Infinity;
        drive({ jump: true, jumpHeld: true });
        for (let i = 0; i < 100; i++) {
          if (i === hold) p.drive.jumpHeld = false;
          await step(); high = Math.max(high, p.ctl.position.y - y0);
          if (p.ctl.onFloor && i > 20) camLow = Math.min(camLow, camera.position.y);
        }
        res[name] = { high, dip: rest - camLow };
      }
      await put(5, 37.5); drive({ y: 1, walk: true });
      let last = camera.position.y, jolt = 0, bodyJolt = 0, body = p.ctl.position.y;
      for (let i = 0; i < 200; i++) {
        await step();
        jolt = Math.max(jolt, Math.abs(camera.position.y - last)); bodyJolt = Math.max(bodyJolt, Math.abs(p.ctl.position.y - body));
        last = camera.position.y; body = p.ctl.position.y;
      }
      res.stairs = { jolt, bodyJolt, up: p.ctl.position.y - terrain.heightAt(p.ctl.position.x, p.ctl.position.z) };
      // Foot IK, cuadro a cuadro: parado a caballo de un escalón, en la rampa y subiendo la escalera, cuánto se hunde un
      // pie y cuánto flota el más bajo (m)
      const J = p.man.joints, gap = (s) => Math.min(J[`toe${s}`].y - p.ctl.groundAt(J[`toe${s}`].x, J[`toe${s}`].z) - p.man.toe,
        J[`ankle${s}`].y - p.ctl.groundAt(J[`ankle${s}`].x, J[`ankle${s}`].z) - p.man.ankle);
      const feet = async (frames) => {
        let sinkMax = 0; const float = [];
        for (let i = 0; i < frames; i++) { await step(); const l = gap('L'), r = gap('R'); sinkMax = Math.max(sinkMax, -l, -r); float.push(Math.max(Math.min(l, r), 0)); }
        float.sort((a, b) => a - b);
        return { sink: +sinkMax.toFixed(3), float: +float[Math.floor(float.length / 2)].toFixed(3), floatMax: +float.at(-1).toFixed(3) };
      };
      // los golpes: caer de 3, 9 y 24 m, chocar lanzado contra una pared, y salvar el aterrizaje rodando
      const drop = async (height, roll = false) => {
        await put(0, 60); p.ctl.position.y += height; await window.lab.step(1 / 60, 1); drive();
        let kind = null, falling = null, pressed = false, lean = 0;
        for (let i = 0; i < 300 && !(p.ctl.onFloor && i > 5); i++) {
          if (roll && !pressed && p.ctl.position.y - terrain.heightAt(p.ctl.position.x, p.ctl.position.z) < 1.2) { pressed = true; drive({ roll: true }); }
          await step(); falling = p.man.joints.head.y - p.man.joints.pelvis.y;
          lean = Math.max(lean, -(p.man.joints.head.z - p.man.joints.pelvis.z));
        }
        await step(); kind = p.ctl.impact?.kind ?? null;
        // tirado: cuánto bajó la cabeza y cuánto se hundió algo bajo el piso
        let lying = 9, under = 0;
        if (kind === 'hurt') for (let i = 0; i < 80; i++) {
          await step();
          for (const v of Object.values(p.man.joints)) under = Math.max(under, p.ctl.groundAt(v.x, v.z) - v.y);
          lying = p.man.joints.head.y - p.ctl.position.y;
        }
        const z = p.ctl.position.z; drive({ y: 1 }); await window.lab.step(1 / 60, 50);
        const moved = Math.abs(z - p.ctl.position.z); drive(); await window.lab.step(1 / 60, 180);
        return { kind, moved: +moved.toFixed(2), lean: +lean.toFixed(2), lying: +lying.toFixed(2), under: +under.toFixed(3), falling: +falling.toFixed(2), up: +(p.man.joints.head.y - p.ctl.position.y).toFixed(2) };
      };
      res.blows = { low: await drop(3), mid: await drop(9), high: await drop(24), rolled: await drop(9, true) };
      await put(-5, 40); p.ctl.launch(new (p.ctl.position.constructor)(0, 5, -24)); await window.lab.step(1 / 60, 30); res.blows.crash = p.ctl.impact?.kind ?? null;
      await put(0, 60);
      const J0 = p.man.joints, ahead = () => { const f = new (p.ctl.position.constructor)(0, 0, -1); return (J0.handR.clone().add(J0.handL).multiplyScalar(0.5).sub(J0.chest)).dot(f); };
      const rest = ahead(); const to = p.ctl.position.clone(); to.z -= 6; to.y += 1.4;
      for (let i = 0; i < 24; i++) { p.gesture('push', to); await step(); }
      res.gesture = { rest: +rest.toFixed(2), push: +ahead().toFixed(2) };
      await window.lab.step(1 / 60, 60);
      // balanceo: de ancla en ancla con E; freno de caída con Espacio; tirar de un farol sin estrellarse
      const { metals, steel } = window.game;
      await put(0, 180); metals.toggleBurn('iron');
      drive({ y: 1, jump: true }); await step(1); drive({ y: 1 });
      let top = 0, low = 99, hit = null, speed = 0, stretch = 0, tilt = 0;
      await step(8); steel.pullKey(true);   // E apretada en el aire: va sola de ancla en ancla
      for (let i = 0; i < 420 && p.ctl.position.z > 112; i++) {
        await step(); const v = p.ctl.velocity, up = p.ctl.position.y - terrain.heightAt(p.ctl.position.x, p.ctl.position.z);
        if (i > 20) { top = Math.max(top, up); low = Math.min(low, up); }
        speed = Math.max(speed, Math.hypot(v.x, v.z)); hit ??= p.ctl.impact?.kind; stretch = Math.max(stretch, p.ctl.stretch);
        const J = p.man.joints, anchor = p.ctl.swinging;
        // colgado, las manos van del lado del ancla y los pies del otro
        if (anchor && i > 40) tilt = Math.max(tilt, J.ankleL.distanceTo(anchor) < J.handL.distanceTo(anchor) ? 1 : 0);
      }
      steel.pullKey(false); await step(12);
      res.swing = { swings: steel.stats.swings, z: +p.ctl.position.z.toFixed(1), top: +top.toFixed(1), low: +low.toFixed(1), speed: +speed.toFixed(1), hit: hit ?? null, stretch: +stretch.toFixed(2), feetUp: tilt };
      metals.stopAll(); await put(0, 60); metals.toggleBurn('steel'); p.ctl.position.y += 28; await step(1);
      steel.brakeHeld = true; drive();
      let landing = 0, struck = null;
      for (let i = 0; i < 600 && !(p.ctl.onFloor && i > 5); i++) { landing = -p.ctl.velocity.y; await step(); }
      await step(); struck = p.ctl.impact?.kind ?? null; steel.brakeHeld = false; metals.stopAll();
      res.brake = { speed: +landing.toFixed(1), hit: struck, down: p.ctl.onFloor };
      await window.lab.step(1 / 60, 60);
      // variantes, frenada, apoyo en la pared, borde y pared demasiado alta
      const to2 = () => { const t = p.ctl.position.clone(); t.z -= 6; t.y += 1.4; return t; };
      await put(0, 60);
      const clips = new Set();
      for (let k = 0; k < 3; k++) { window.game.coins.throw(); const J1 = p.man.joints; await window.lab.step(1 / 60, 16); clips.add(`${(J1.handR.y - J1.pelvis.y).toFixed(2)}`); await window.lab.step(1 / 60, 50); }
      await put(0, 75); drive({ y: 1, sprint: true }); await window.lab.step(1 / 60, 90);
      drive({ y: -1, sprint: true }); await window.lab.step(1 / 60, 8); const skid = p.ctl.skid?.kind ?? null; await window.lab.step(1 / 60, 80);
      await put(-5, 35.4); drive({ y: 1, walk: true }); await window.lab.step(1 / 60, 80); drive(); await window.lab.step(1 / 60, 40);
      const wallZ = p.ctl.brace?.point.z ?? null, hands = wallZ == null ? 9 : Math.max(Math.abs(p.man.joints.handL.z - wallZ), Math.abs(p.man.joints.handR.z - wallZ));
      await put(0, 60); await window.lab.step(1 / 60, 560); const waited = p.man.joints.handL.distanceTo(p.man.joints.handR);
      res.more = { throws: clips.size, skid, hands: +hands.toFixed(2), waited: +waited.toFixed(2) };
      await put(-9, 31.5); drive({ y: 1, jump: true }); await window.lab.step(1 / 60); drive({ y: 1 });
      for (let i = 0; i < 90 && !p.ctl.hanging; i++) await step();
      drive(); await window.lab.step(1 / 60, 30);
      const x0 = p.ctl.position.x; res.more.hung = p.ctl.hanging;
      drive({ x: 1 }); await window.lab.step(1 / 60, 40); drive(); await window.lab.step(1 / 60, 20);
      res.more.shimmy = +(p.ctl.position.x - x0).toFixed(2); res.more.stillHung = p.ctl.hanging;
      res.more.grip = +Math.abs(p.man.joints.handL.y - (p.ctl.ledge?.top.y ?? 99)).toFixed(2);
      res.feet = {};
      for (const [name, x, z] of [['escalon', 5, 35], ['rampa', 9, 33.5], ['plano', 0, 60]]) { await put(x, z); res.feet[name] = await feet(60); }
      await put(5, 37.5); drive({ y: 1, walk: true }); res.feet.subiendo = await feet(180);
      return res;
    });
    const card = await lab.open('?test=tirar&en=6,64&debug&q=low');
    await card.waitForFunction(() => window.game && document.body.innerText.includes('Tirar de un farol'));
    r.panel = await card.evaluate(() => ({ iron: window.game.metals.isBurning('iron') }));
    await card.screenshot({ path: fileURLToPath(new URL('card.png', outDir('feel'))) });
    await card.keyboard.press('KeyP');
    await card.screenshot({ path: fileURLToPath(new URL('panel.png', outDir('feel'))) });
    t('caminar, correr y esprintar a 1,6, 6 y 9 m/s', Math.abs(r.walk.v - 1.6) < 0.05 && Math.abs(r.run.v - 6) < 0.05 && Math.abs(r.sprint.v - 9) < 0.1);
    t('arranca rápido: 95 % de correr en menos de 0,4 s', r.run.t95 <= 0.4);
    t('frena con peso: entre 0,2 y 0,45 s corriendo', r.run.stop >= 0.2 && r.run.stop <= 0.45);
    t('el sprint abre la cámara', r.sprint.fov > r.run.fov + 2);
    t('salto entero de 1 m y toque bastante menor', Math.abs(r.hold.high - 1) < 0.1 && r.tap.high < 0.65 && r.tap.high > 0.25);
    t('la cámara se hunde al aterrizar', r.hold.dip > 0.04);
    t('en la escalera la cámara no salta', r.stairs.up > 0.9 && r.stairs.jolt < 0.06 && r.stairs.jolt < r.stairs.bodyJolt / 2);
    const bl = r.blows;
    t('caer de 3 m no es golpe', bl.low.kind === null);
    t('caer de 9 m aterriza a lo grande y se puede seguir', bl.mid.kind === 'epic' && bl.mid.moved > 0.5);
    t('caer de 24 m duele: no responde y se levanta', bl.high.kind === 'hurt' && bl.high.moved < 0.3 && bl.high.up > 1.2);
    t('cayendo de muy alto se va de boca y queda tirado, sin hundirse', bl.high.lean > 0.35 && bl.high.lying < 0.45 && bl.high.under < 0.04);
    t('rodar justo antes salva el aterrizaje', bl.rolled.kind === null);
    t('chocar lanzado contra la pared duele', bl.crash === 'crash' || bl.crash === 'hurt');
    t('empujando, las manos van adelante', r.gesture.push - r.gesture.rest > 0.2);
    t('con E se balancea de ancla en ancla sin tocar el piso', r.swing.swings >= 3 && r.swing.z < 150 && r.swing.low > 0.8 && !r.swing.hit);
    t('la liana no se estira', r.swing.stretch < 0.05);
    t('colgado, las manos van hacia el ancla y no los pies', r.swing.feetUp === 0);
    t('el balanceo toma velocidad', r.swing.speed > 11);
    t('Espacio sostenido con acero frena la caída desde 28 m', r.brake.down && r.brake.speed < 10.5 && !r.brake.hit);
    t('las monedas se tiran de tres maneras', r.more.throws === 3);
    t('cambiar de golpe de dirección se afirma en el piso', r.more.skid === 'turn');
    t('quieto contra una pared, las manos se apoyan en ella', r.more.hands < 0.15);
    t('colgado, A y D recorren el borde', r.more.hung && r.more.stillHung && r.more.shimmy > 0.5);
    t('colgado, las manos están en el borde', r.more.grip < 0.15);
    t('Foot IK: ningún pie se hunde más de 3 cm (4 subiendo)', Object.entries(r.feet).every(([n, v]) => v.sink <= (n === 'subiendo' ? 0.04 : 0.03)));
    t('Foot IK: parado, el pie más bajo no flota más de 2 cm', ['escalon', 'rampa', 'plano'].every((n) => r.feet[n].floatMax <= 0.02));
    t('Foot IK: subiendo, el apoyo no flota (mediana bajo 3 cm)', r.feet.subiendo.float <= 0.03);
    t('la prueba del panel abre con su tarjeta y su metal', r.panel.iron);
    t('sin errores en la página', lab.errors.length === 0);
  } finally {
    await lab.close();
  }
  writeFileSync(new URL('feel.json', outDir('feel')), JSON.stringify(r, null, 2));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  FALLA: ${f}`);
  if (lab.errors.length) console.log(lab.errors.join('\n'));
  console.log(`sensación: ${fails.length ? 'FALLA' : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await feelCheck() ? 0 : 1);
