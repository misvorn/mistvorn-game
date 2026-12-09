// Las monedas (W17): primero el registro de metales solo en node, después el juego en el navegador sin pantalla: tirar contra
// una pared (se clava al instante), la recarga, un tiro lejano que vuela y pega donde apunta la mira (rayos contra el BVH y
// el terreno), un tiro al cielo que cae y queda apoyado, recoger pasando cerca (menos la que acabás de tirar), el monedero
// vacío, el tope de monedas en el mundo y el clic derecho. Uso: node tools/coin-check.mjs (después de npm run build).
// Escribe out/coins/coins.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { createMetalRegistry } from '../src/allomancy/metal-registry.js';
import { openLab, outDir } from './lab.mjs';

function rules() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const r = createMetalRegistry(), at = (x, y, z) => new THREE.Vector3(x, y, z);
  const a = r.add({ kind: 'coin', position: at(0, 0, -10) }), b = r.add({ kind: 'coin', position: at(3, 0, -10), anchored: true });
  const f = r.addFixed(at(0, 5, -30), 'farol');
  t('3 en el registro, 2 monedas y 1 fija', r.size === 3 && r.list('coin').length === 2 && r.list('fixed').length === 1);
  t('la fija está anclada y pesa mucho', f.anchored && f.mass > 1e5 && f.metal === 'steel');
  t('pick: la más alineada con la mira', r.pick(at(0, 0, 0), at(0, 0, -1), { range: 60 }) === a);
  t('pick: respeta el alcance', r.pick(at(0, 0, 0), at(0, 0, -1), { range: 5 }) === null);
  t('pick: respeta el cono', r.pick(at(0, 0, 0), at(1, 0, 0), { cone: 0.2 }) === null);
  t('pick: filtra', r.pick(at(0, 0, 0), at(0, 0, -1), { filter: (i) => i.anchored }) === b || r.pick(at(0, 0, 0), at(0, 0, -1), { filter: (i) => i.anchored }) === f);
  t('near ordena por cercanía', r.near(at(0, 0, -10), 4)[0] === a && r.near(at(0, 0, -10), 4).length === 2);
  a.position.set(0, 0, -50);
  t('la posición es viva (se mueve la moneda, se mueve el registro)', r.near(at(0, 0, -50), 1)[0] === a);
  r.remove(a);
  t('remove', r.size === 2);
  let threw = false; try { r.add({ metal: 'atium', position: at(0, 0, 0) }); } catch { threw = true; }
  t('el atium está pausado: no entra al registro', threw);
  threw = false; try { r.add({ kind: 'cosa', position: at(0, 0, 0) }); } catch { threw = true; }
  t('un tipo desconocido falla', threw);
  return fails;
}

export async function coinCheck() {
  const fails = rules(), lab = await openLab();
  let r = {};
  try {
    const page = await lab.open('?q=low&capture&debug');
    r = await page.evaluate(async () => {
      const { player: p, coins, registry, terrain, camera } = window.game, res = {}, DT = 1 / 60;
      const step = (n = 1) => window.lab.step(DT, n);
      const put = async (x, z, pitch = 0) => {
        p.ctl.position.set(x, terrain.heightAt(x, z), z); p.ctl.velocity.set(0, 0, 0);
        p.drive = { x: 0, y: 0, jump: false, walk: false, crouch: false, roll: false };
        p.look.set(pitch, 0, 0); await step(30);
      };
      const clear = async () => { coins.collect(); await step(40); };   // (pasa la recarga y la de anclar)
      const dir = () => camera.getWorldDirection(new window.game.camera.position.constructor());
      const pos = (c) => [+c.pos.x.toFixed(2), +c.pos.y.toFixed(2), +c.pos.z.toFixed(2)];

      // A: contra la pared del patio (-5, 34), de frente: llega al instante, rebota y cae
      await put(-5, 40, 0); await clear();
      const held0 = coins.held;
      const A = coins.throw();
      res.pared = { instante: coins.events.at(-1)?.instant, estado: A?.state, pos: A && pos(A), normal: A && [A.normal.x, A.normal.y, A.normal.z].map((v) => +v.toFixed(2)),
        monedero: coins.held, registro: registry.list('coin').length, anclada: A?.item.anchored };
      // B: la recarga
      res.recarga = { inmediata: coins.throw() === null };
      await step(30);   // 0,5 s: ya pasó la recarga de 0,45 (L43) pero no la de anclar (1 s): sale volando y pega en la pared
      const B = coins.throw();
      res.recarga.sale = B?.state;
      for (let i = 0; i < 120 && B.state !== 'rest'; i++) await step();
      res.recarga.pega = { estado: B?.state, z: B && +B.pos.z.toFixed(2), monedas: coins.coins.length };
      res.pared.cae = { estado: A.state, alto: +(A.pos.y - terrain.heightAt(A.pos.x, A.pos.z)).toFixed(2) };

      // C: recoger: no la que acabás de tirar a los pies; sí cuando te alejás y volvés
      await put(-5, 40, 0); await clear();
      p.look.set(-1.3, 0, 0); await step(2);
      const C = coins.throw();
      const cerca = C && Math.hypot(C.pos.x - p.position.x, C.pos.z - p.position.z);
      await step(5);
      const sigue = coins.held === 999;
      p.ctl.position.set(-5, terrain.heightAt(-5, 44), 44); await step(3);
      const lejos = coins.held === 999 && C?.left;
      p.ctl.position.set(C.pos.x, terrain.heightAt(C.pos.x, C.pos.z), C.pos.z); await step(3);
      res.recoger = { cerca: cerca && +cerca.toFixed(2), noLaRecogeAlTirar: sigue, alejado: lejos, vuelve: coins.held === 1000, registro: registry.list('coin').length };

      // D: tiro lejano (>25 m): vuela y pega donde apunta la mira (rayo de la cámara contra el BVH y el terreno)
      await put(0, 90, -0.025); await clear();   // (L61: el suelo sube hacia la plaza)
      const d = dir();
      const mira = coins.castWorld(camera.position, d, 150);
      const D = coins.throw();
      res.lejano = { sale: D?.state, instante: coins.events.at(-1)?.instant, mira: mira && pos({ pos: mira.point }), distancia: mira && +mira.point.distanceTo(p.position.clone().setY(p.position.y + 1.2)).toFixed(1) };   // (desde el pecho, que es de donde sale)
      await step(1); const tramo = D && [D.pos.distanceTo(p.position)];
      let impacto = D.pos.clone();
      for (let i = 0; i < 180 && D.state === 'flying'; i++) { await step(); impacto = D.pos.clone(); }
      res.lejano.pega = { estado: D.state, pos: pos(D), error: mira && +impacto.distanceTo(mira.point).toFixed(2) };

      // E: al cielo: vuela derecha 80 m, cae y queda apoyada
      await put(0, 90, 0.6); await clear();
      const E = coins.throw();
      let vuelo = 0;
      for (let i = 0; i < 60 * 12 && E.state !== 'rest'; i++) { await step(); if (E.state === 'flying') vuelo = Math.max(vuelo, E.pos.distanceTo(p.position)); }
      res.cielo = { estado: E.state, vueloMax: +vuelo.toFixed(1), y: +(E.pos.y - terrain.heightAt(E.pos.x, E.pos.z)).toFixed(3), anclada: E.item.anchored, monedero: coins.held };

      // F: monedero vacío
      await put(-5, 40, 0); await clear();
      coins.held = 0;
      res.vacio = { tira: coins.throw() };
      coins.held = 1000;

      // G: el tope de monedas en el mundo y el monedero siempre cuadra
      await put(0, 90, 0); await clear();
      for (let i = 0; i < 300; i++) coins.drop();
      await step(2);
      res.tope = { enMundo: coins.coins.length, tope: coins.COIN.MAX_WORLD, monedero: coins.held, suma: coins.held + coins.coins.length, registro: registry.list('coin').length };
      await clear();

      // H: el registro sabe cuál es la de la mira, y el monedero (el oro de la esquina derecha, L21)
      await put(-5, 40, 0); await clear();
      coins.throw(); await step(2);
      const mirada = registry.pick(p.position.clone().setY(p.position.y + 1.2), dir(), { range: 60, cone: 0.6 });
      res.registro = { pick: !!mirada, metal: mirada?.metal, anchored: mirada?.anchored };
      res.contador = coins.held;

      // L43: sale de la mano (13 m/s), se acelera a 60 en ~0,3 s mientras se mantiene; soltada, deja de acelerarse y cae
      await put(0, 90, 0.1); await clear();
      const J = coins.throw();
      res.mano = { sale: +J.vel.length().toFixed(1) };
      await step(30);
      res.mano.mantenida = +J.vel.length().toFixed(1);
      await clear();
      const K = coins.throw(); await step(6);
      coins.release(K); const v0 = K.vel.length(); await step(20);
      res.mano.soltada = { estado: K.state, antes: +v0.toFixed(1), despues: +K.vel.length().toFixed(1) };

      // L43: con el clic mantenido, el acero la sigue hasta 30 m; ahí se corta y se suelta el poder (y el acero que encendió)
      await put(0, 90, 0.15); await clear();
      const { slots, progress, metals } = window.game;
      metals.stopAll();
      slots.press(progress.coinKey);
      const L = coins.coins.at(-1), lazo = { a20: null, a35: null };
      for (let i = 0; i < 120; i++) {
        await step(1);
        const d = L.pos.distanceTo(p.position);
        if (lazo.a20 == null && d > 20) lazo.a20 = slots.active('steel_combat_coin');
        if (lazo.a35 == null && d > 35) { lazo.a35 = slots.active('steel_combat_coin'); lazo.acero = metals.isBurning('steel'); }
      }
      slots.release(progress.coinKey);
      res.lazo = lazo;
      // L50: con el clic mantenido le pega a alguien: queda gastada, se suelta el poder y la moneda no sigue de largo por el piso
      await put(0, 90, 0.15); await clear(); metals.stopAll();
      const ahead = camera.position.clone().addScaledVector(dir(), 10), hits = []; ahead.y -= 1;   // (alguien bajo la mira)
      const dummy = { position: ahead, height: 1.8, radius: 0.4, down: false, takeHit: (imp, dmg) => hits.push(dmg) };
      coins.bodies.push(dummy);
      slots.press(progress.coinKey);
      const G = coins.coins.at(-1), gastada = {};
      for (let i = 0; i < 150; i++) {
        await step(1);
        if (hits.length && gastada.lazo == null) { await step(2); gastada.lazo = slots.active('steel_combat_coin'); gastada.en = G.pos.clone(); }
      }
      slots.release(progress.coinKey); coins.bodies.splice(coins.bodies.indexOf(dummy), 1);
      Object.assign(gastada, { pega: hits.length, estado: G.state, siguio: gastada.en ? +Math.hypot(G.pos.x - gastada.en.x, G.pos.z - gastada.en.z).toFixed(2) : null });
      delete gastada.en; res.gastada = gastada;

      // I: el clic derecho tira una (ya pasó la recarga y la de anclar)
      await clear();
      const n0 = coins.coins.length;
      document.querySelector('canvas').dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
      res.clicDerecho = { monedas: coins.coins.length - n0 };
      return res;
    });
    const t = (name, ok) => { if (!ok) fails.push(name); };
    t('pared: llega al instante y no se clava', r.pared.instante === true && r.pared.estado === 'loose');
    t(`pared: queda en la cara de la pared (z ${r.pared.pos?.[2]})`, r.pared.pos && Math.abs(r.pared.pos[2] - 34.24) < 0.1 && Math.abs(r.pared.pos[0] + 5) < 0.8);
    t('pared: mirando hacia afuera de la pared (+z)', r.pared.normal && r.pared.normal[2] > 0.95);
    t('pared: el monedero baja a 999 y el registro suma una suelta', r.pared.monedero === 999 && r.pared.registro === 1 && r.pared.anclada === false);
    t(`pared: cae al piso (${r.pared.cae.alto} m)`, r.pared.cae.estado === 'rest' && r.pared.cae.alto < 0.05);
    t('recarga: dos tiros juntos son uno', r.recarga.inmediata);
    t('recarga: pasada la recarga sale volando (la de anclar sigue) y pega en la pared', r.recarga.sale === 'flying' && r.recarga.pega.estado === 'rest' && Math.abs(r.recarga.pega.z - 34.24) < 1.2);
    t('recoger: la que tiraste a los pies no se guarda sola', r.recoger.cerca != null && r.recoger.cerca < 0.8 && r.recoger.noLaRecogeAlTirar);
    t('recoger: alejado no la recoge pero ya puede', r.recoger.alejado);
    t('recoger: volver la recoge (1000 y registro vacío)', r.recoger.vuelve && r.recoger.registro === 0);
    t('lejano: sale volando (más de 25 m)', r.lejano.sale === 'flying' && r.lejano.instante === false && r.lejano.distancia > 25);
    t(`lejano: pega donde apunta la mira (error ${r.lejano.pega.error} m)`, r.lejano.pega.estado !== 'flying' && r.lejano.pega.error < 1.2);
    t(`cielo: vuela hasta 80 m en línea recta (${r.cielo.vueloMax} m)`, r.cielo.vueloMax > 75 && r.cielo.vueloMax < 86);
    t('cielo: cae y queda apoyada, suelta (no anclada) y en el piso', r.cielo.estado === 'rest' && r.cielo.y < 0.05 && r.cielo.anclada === false && r.cielo.monedero === 999);
    t('vacío: sin monedas no tira', r.vacio.tira === null);
    t(`L50: la que pega a alguien se suelta y no sigue por el piso (${JSON.stringify(r.gastada)})`,
      r.gastada.pega === 1 && r.gastada.lazo === false && r.gastada.estado === 'rest' && r.gastada.siguio < 1.5);
    t(`L43: el lazo llega a 30 m y al cortarse suelta el poder y el acero (${JSON.stringify(r.lazo)})`, r.lazo.a20 === true && r.lazo.a35 === false && r.lazo.acero === false);
    t(`L43: sale de la mano y el acero la lleva a 60 mientras mantenés; soltada cae (${JSON.stringify(r.mano)})`,
      r.mano.sale === 13 && r.mano.mantenida === 60 && r.mano.soltada.estado !== 'flying' && r.mano.soltada.antes < 30 && r.mano.soltada.despues < r.mano.soltada.antes);
    t(`tope: nunca más de ${r.tope.tope} en el mundo y no se pierde ninguna`, r.tope.enMundo <= r.tope.tope && r.tope.suma === 1000 && r.tope.registro === r.tope.enMundo);
    t('registro: la moneda de la mira es acero y está suelta', r.registro.pick && r.registro.metal === 'steel' && r.registro.anchored === false);
    t(`el monedero baja a 999 (${r.contador})`, r.contador === 999);
    t('clic derecho tira una', r.clicDerecho.monedas === 1);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('coins.json', outDir('coins')), JSON.stringify({ fails, r }, null, 1));
  console.log(JSON.stringify(r));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`monedas: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await coinCheck()) ? 0 : 1);
