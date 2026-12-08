// Empujar y tirar (W18): primero las reglas en node (rampa del agarre, qué tecla es qué, alcance), después el juego en el
// navegador sin pantalla: tirón a un farol, empujar un farol, salto de acero empujando una moneda apoyada (con la rampa de
// 0,12 s), el salto de acero con doble Espacio (parado y corriendo, con su recarga), tirar de una moneda suelta hasta la mano,
// fuera de alcance, detrás de una pared, sin metal encendido, FOV (+4 empujando, −2,5 tirando) y líneas azules.
// Uso: node tools/steel-check.mjs (después de npm run build). Escribe out/steel/steel.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ramp, senseRange } from '../src/allomancy/steel-iron.js';
import { openLab, outDir } from './lab.mjs';

const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

function rules() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  t('rampa: arranca al 35 %', near(ramp(0), 0.35));
  t('rampa: a mitad de 0,12 s va por la mitad', near(ramp(0.06), 0.675));
  t('rampa: entera a los 0,12 s y no pasa de 1', near(ramp(0.12), 1) && near(ramp(5), 1));
  t('alcance: 40 m quemando, 60 avivando', senseRange(1) === 40 && senseRange(2) === 60);
  return fails;
}

export async function steelCheck() {
  const fails = rules(), lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug');
    r = await page.evaluate(async () => {
      const { player: p, coins, registry, terrain, camera, metals, steel } = window.game, res = {}, DT = 1 / 60;
      const V = camera.position.constructor;
      const step = (n = 1) => window.lab.step(DT, n);
      const still = () => { p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false }; };
      const put = async (x, z) => {
        steel.release('push'); steel.release('pull'); metals.stopAll(); coins.collect();
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0); still(); p.look.set(-0.2, 0, 0);
        await step(40);
      };
      const aimAt = async (pt) => {
        for (let i = 0; i < 4; i++) {
          const d = pt.clone().sub(camera.position);
          p.look.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0);
          await step(1);
        }
      };
      const farol = (x, z) => registry.list('fixed').find((i) => Math.abs(i.position.x - x) < 0.1 && Math.abs(i.position.z - z) < 0.1);
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      const up = () => p.ctl.position.y - terrain.heightAt(p.ctl.position.x, p.ctl.position.z);

      // 1: tirón a un farol (hierro), desde 12 m
      await put(6, 64);
      const F = farol(6, 52);
      metals.toggleBurn('iron'); await step(2);
      await aimAt(F.position);
      steel.press('pull');
      let d0 = flat(p.ctl.position, F.position), dMin = d0, vMax = 0, fovMid = null, lines = 0, t1 = null, label = null;
      for (let i = 0; i < 120; i++) {
        await step();
        const d = flat(p.ctl.position, F.position);
        dMin = Math.min(dMin, d); vMax = Math.max(vMax, p.ctl.velocity.length());
        if (i === 35) { fovMid = camera.fov; lines = steel.lineCount; label = steel.grips.pull.target?.label; }
        if (t1 == null && d < 3) t1 = (i + 1) * DT;
      }
      res.tiron = { agarro: label, desde: +d0.toFixed(2), minimo: +dMin.toFixed(2), velMax: +vMax.toFixed(1),
        tA3m: t1 && +t1.toFixed(2), fov: fovMid && +fovMid.toFixed(2), lineas: lines };
      steel.release('pull'); await step(60);
      res.tiron.fovVuelve = +camera.fov.toFixed(2);

      // 2: empujar un farol (acero), desde 4 m
      await put(6, 56);
      metals.toggleBurn('steel'); await step(2);
      await aimAt(F.position);
      steel.press('push');
      const e0 = flat(p.ctl.position, F.position);
      let fovPush = null;
      for (let i = 0; i < 40; i++) { await step(); if (i === 35) fovPush = camera.fov; }
      res.empuje = { desde: +e0.toFixed(2), hasta: +flat(p.ctl.position, F.position).toFixed(2), fov: fovPush && +fovPush.toFixed(2), agarro: steel.grips.push.target?.label };
      steel.release('push'); await step(90);
      res.empuje.frena = +Math.hypot(p.ctl.velocity.x, p.ctl.velocity.z).toFixed(2);

      // 3: salto de acero a mano: una moneda apoyada a los pies y empujar (con la rampa de 0,12 s)
      await put(0, 64);
      metals.toggleBurn('steel'); await step(2);
      p.look.set(-1.45, 0, 0); await step(3);
      const C = coins.place(p.ctl.position.clone().setY(terrain.heightAt(p.ctl.position.x, p.ctl.position.z)));
      await step(1);
      steel.press('push');
      const acc = [];
      let hMax = 0;
      for (let i = 0; i < 72; i++) { await step(); acc.push(steel.accel); hMax = Math.max(hMax, up()); }
      res.empujeMoneda = { moneda: C?.state, aPies: C && +flat(C.pos, p.ctl.position).toFixed(2), alturaMax: +hMax.toFixed(2),
        acel0: +acc[0].toFixed(1), acel10: +acc[10].toFixed(1), rampa: +(acc[0] / acc[10]).toFixed(2) };
      steel.release('push');
      for (let i = 0; i < 240 && !p.ctl.onFloor; i++) await step();

      // 4: salto de acero con doble Espacio, parado: 5 m para arriba; enseguida otro no sale (recarga)
      await put(0, 64);
      metals.toggleBurn('steel'); await step(2);
      const held0 = coins.held;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      await step(2);
      const gasto = held0 - coins.held, abajo = coins.coins.some((c) => c.state === 'rest' && flat(c.pos, p.ctl.position) < 1);
      let lh = 0;
      for (let i = 0; i < 150; i++) { await step(); lh = Math.max(lh, up()); }
      res.saltoParado = { saltos: steel.stats.leaps, altura: +lh.toFixed(2), monedero: gasto, monedaAbajo: abajo, recarga: steel.leap() === false };

      // 5: salto de acero corriendo: 3,5 m de alto y ~10 m hacia adelante
      await put(0, 64);
      metals.toggleBurn('steel');
      p.drive = { ...p.drive, y: 1 }; await step(80);
      still();
      const z0 = p.ctl.position.z, y0 = p.ctl.position.y, leapt = steel.leap();
      let rh = 0;
      await step(2);
      for (let i = 0; i < 200 && !p.ctl.onFloor; i++) { await step(); rh = Math.max(rh, p.ctl.position.y - y0); }
      res.saltoCorriendo = { salio: leapt, altura: +rh.toFixed(2), avance: +Math.abs(p.ctl.position.z - z0).toFixed(2) };

      // 6: tirar de una moneda suelta: vuela a la mano y vuelve al monedero
      await put(0, 64);
      coins.drop(); await step(30);
      const D = coins.coins[0];
      p.ctl.position.set(0, terrain.heightAt(0, 70), 70); await step(5);
      metals.toggleBurn('iron'); await step(2);
      await aimAt(D.pos);
      const before = coins.held;
      steel.press('pull');
      let tc = null;
      for (let i = 0; i < 90 && tc == null; i++) { await step(); if (coins.held === before + 1) tc = (i + 1) * DT; }
      res.monedaALaMano = { estabaApoyada: D.state, atrapada: tc != null, en: tc && +tc.toFixed(2), atrapadas: steel.stats.catches };
      steel.release('pull');

      // 6b: contra la pared con Q apretada: la moneda queda apretada ahí y te echa para atrás; al soltar, cae
      await put(-5, 38);
      metals.toggleBurn('steel'); await step(2);
      p.look.set(0, 0, 0); await step(3);
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
      const W = coins.throw();
      const wz = p.ctl.position.z;
      await step(20);
      res.contraPared = { apretada: steel.grips.push.target === W.item && W.state === 'loose', alto: +(W.pos.y - terrain.heightAt(W.pos.x, W.pos.z)).toFixed(2), atras: +(p.ctl.position.z - wz).toFixed(2) };
      dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ' }));
      for (let i = 0; i < 150 && W.state !== 'rest' && coins.coins.includes(W); i++) await step();
      res.contraPared.cae = W.state === 'rest';

      // 6c (L24): clic derecho mantenido contra la pared, sin Q y con el acero apagado: lo enciende, te echa para atrás
      // y al soltar lo apaga
      await put(-5, 38);
      metals.stopAll(); p.look.set(0, 0, 0); await step(3);
      window.game.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
      const mz = p.ctl.position.z;
      await step(20);
      res.clicMoneda = { atras: +(p.ctl.position.z - mz).toFixed(2), acero: metals.isBurning('steel') };
      dispatchEvent(new MouseEvent('mouseup', { button: 2 }));
      await step(1);
      res.clicMoneda.apagado = !metals.isBurning('steel') && !steel.grips.push.target;

      // 7: fuera de alcance (el farol de (-6, 60) desde 50 m)
      await put(-6, 110);
      metals.toggleBurn('iron'); await step(2);
      await aimAt(farol(-6, 60).position);
      steel.press('pull'); await step(20);
      res.lejos = { agarro: !!steel.grips.pull.target };

      // 8: detrás de una pared (un ancla de prueba atrás del muro del patio)
      await put(-5, 40);
      const hidden = registry.addFixed(new V(-5, terrain.heightAt(-5, 31) + 1, 31), 'prueba');
      metals.toggleBurn('iron'); await step(2);
      await aimAt(hidden.position);
      steel.press('pull'); await step(20);
      res.detrasDePared = { agarro: !!steel.grips.pull.target };
      registry.remove(hidden);

      // 10 (L41): el agarre se queda en el elegido aunque la mira pase por otro; perdido, no agarra otro hasta volver a apretar
      await put(0, 66);
      const G = farol(-6, 60);
      metals.toggleBurn('iron'); await step(2);
      await aimAt(F.position); steel.press('pull'); await step(3);
      res.fijo = { primero: steel.grips.pull.target === F };
      await aimAt(G.position); await step(3);
      res.fijo.sigue = steel.grips.pull.target === F;
      steel.release('pull'); await put(0, 66); metals.toggleBurn('iron'); await step(2);
      const tmpA = registry.addFixed(new V(0, terrain.heightAt(0, 58) + 1.5, 58), 'prueba');
      await aimAt(tmpA.position); steel.press('pull'); await step(3);
      res.fijo.agarroPrueba = steel.grips.pull.target === tmpA;
      registry.remove(tmpA); await aimAt(F.position); await step(3);
      res.fijo.noOtro = !steel.grips.pull.target;
      steel.release('pull'); steel.press('pull'); await step(3);
      res.fijo.otraVez = steel.grips.pull.target === F;
      steel.release('pull');

      // 9: sin metal encendido no agarra nada
      await put(6, 64);
      await aimAt(F.position);
      steel.press('pull'); await step(20);
      res.sinMetal = { agarro: !!steel.grips.pull.target, lineas: steel.lineCount };
      await put(0, 44);
      return res;
    });
    const t = (name, ok) => { if (!ok) fails.push(name); };
    t(`tirón: agarra el farol (${r.tiron.agarro})`, r.tiron.agarro === 'farol');
    t(`L41: se queda en el elegido; perdido, no agarra otro hasta volver a apretar (${JSON.stringify(r.fijo)})`,
      r.fijo.primero && r.fijo.sigue && r.fijo.agarroPrueba && r.fijo.noOtro && r.fijo.otraVez);
    t(`tirón: te lleva al farol (de ${r.tiron.desde} a ${r.tiron.minimo} m; a 3 m en ${r.tiron.tA3m} s)`, r.tiron.minimo < 1.5 && r.tiron.tA3m != null && r.tiron.tA3m < 1.6);
    t(`tirón: el FOV se cierra ~2,5° (${r.tiron.fov})`, Math.abs(r.tiron.fov - 72.5) < 0.6);
    t(`tirón: el FOV vuelve al soltar (${r.tiron.fovVuelve})`, Math.abs(r.tiron.fovVuelve - 75) < 0.3);
    t(`un solo hilo de bruma, al metal que agarrás (${r.tiron.lineas})`, r.tiron.lineas === 1);
    t(`empuje: te aleja del farol (de ${r.empuje.desde} a ${r.empuje.hasta} m)`, r.empuje.agarro === 'farol' && r.empuje.hasta - r.empuje.desde > 3);
    t(`empuje: el FOV se abre ~4° (${r.empuje.fov})`, Math.abs(r.empuje.fov - 79) < 0.8);
    t(`empuje: al soltar, el piso frena (${r.empuje.frena} m/s)`, r.empuje.frena < 0.5);
    t(`empujar una moneda apoyada a los pies te levanta (${r.empujeMoneda.alturaMax} m)`, r.empujeMoneda.alturaMax > 2.5);
    t(`clic derecho mantenido contra la pared: te echa para atrás y al soltar apaga el acero (${JSON.stringify(r.clicMoneda)})`,
      r.clicMoneda.acero && r.clicMoneda.atras > 1 && r.clicMoneda.apagado);
    t(`Q con la moneda en la pared: la aprieta y te echa para atrás (${r.contraPared.atras} m)`, r.contraPared.apretada && r.contraPared.alto > 0.5 && r.contraPared.atras > 1);
    t('al soltar Q la moneda cae de la pared', r.contraPared.cae);
    t(`la fuerza arranca al ~35 % (${r.empujeMoneda.rampa})`, r.empujeMoneda.rampa > 0.25 && r.empujeMoneda.rampa < 0.5);
    t(`salto de acero parado: ~5 m (${r.saltoParado.altura})`, r.saltoParado.saltos === 1 && Math.abs(r.saltoParado.altura - 5) < 0.6);
    t('salto de acero: gasta una moneda y la deja abajo', r.saltoParado.monedero === 1 && r.saltoParado.monedaAbajo);
    t('salto de acero: recarga de 4 s', r.saltoParado.recarga);
    t(`salto de acero corriendo: ~3,5 m de alto (${r.saltoCorriendo.altura}) y ~10 m de avance (${r.saltoCorriendo.avance})`,
      r.saltoCorriendo.salio && Math.abs(r.saltoCorriendo.altura - 3.5) < 0.6 && r.saltoCorriendo.avance > 8.5 && r.saltoCorriendo.avance < 12);
    t(`tirar de una moneda suelta la trae a la mano (${r.monedaALaMano.en} s)`, r.monedaALaMano.atrapada && r.monedaALaMano.en < 1.2);
    t('fuera de alcance no agarra', !r.lejos.agarro);
    t('detrás de una pared no agarra', !r.detrasDePared.agarro);
    t('sin acero ni hierro no agarra ni dibuja líneas', !r.sinMetal.agarro && r.sinMetal.lineas === 0);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('steel.json', outDir('steel')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`empujar y tirar: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await steelCheck()) ? 0 : 1);
