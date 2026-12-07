// Los 8 metales (W16; el atium está pausado): primero las reglas solas en node (reservas, quemar, avivar, vaciarse, sin aprender, drenado,
// aplacado, el doble toque de las teclas), después el juego en el navegador sin pantalla: F1 a F8 de verdad, que las
// reservas bajen al ritmo de la tabla y que la lista de la pantalla responda. Uso: node tools/metal-check.mjs
// (después de npm run build). Escribe out/metals/metals.json.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { METALS, METAL_IDS, OFF, BURN, FLARE, metalsForKey, pushPull, effectiveReach, falloff } from '../src/allomancy/metals.js';
import { createAllomancy } from '../src/allomancy/allomancy.js';
import { createMetalKeys, DOUBLE_TAP_MS } from '../src/allomancy/metal-keys.js';
import { openLab, outDir } from './lab.mjs';

const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

function rules() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const ORDER = ['steel', 'iron', 'pewter', 'tin', 'zinc', 'brass', 'copper', 'bronze'];
  t('8 metales en el orden de la tabla, F1 a F8 (L25)', METAL_IDS.join() === ORDER.join() && METAL_IDS.every((m, i) => METALS[m].key === `F${i + 1}`));
  t('sin atium (pausado) y F9 libre', !('atium' in METALS) && metalsForKey('F9').length === 0);
  t('cada tecla es un metal', METAL_IDS.every((m) => metalsForKey(METALS[m].key).join() === m) && metalsForKey('KeyW').length === 0);

  let a = createAllomancy(), evs = [];
  a.on((e) => evs.push(e));
  t('empiezan llenas y apagadas', METAL_IDS.every((m) => a.reserve[m] === METALS[m].max && a.state[m] === OFF && a.strength(m) === 0));
  a.toggleBurn('steel'); a.update(10);
  t('quemar acero 10 s gasta 10', near(a.reserve.steel, 90) && a.strength('steel') === 1);
  a.toggleFlare('steel'); a.update(2);
  t('avivar acero 2 s gasta 10 más', near(a.reserve.steel, 80) && a.strength('steel') === 2);
  t('lo apagado no gasta', near(a.reserve.iron, 100));
  a.toggleFlare('steel');
  t('volver a tocar avivar baja a quemar', a.state.steel === BURN);
  a.update(1000);
  t('al vaciarse se apaga solo y avisa', a.reserve.steel === 0 && a.state.steel === OFF && evs.some((e) => e.type === 'state' && e.metal === 'steel' && e.why === 'empty'));
  evs = [];
  a.toggleBurn('steel');
  t('vacío no enciende y avisa', a.state.steel === OFF && evs.some((e) => e.type === 'denied' && e.why === 'empty'));
  a.refill('steel', 500);
  t('rellenar no pasa del máximo', a.reserve.steel === 100);
  a.toggleBurn('copper'); a.update(40);
  t('el cobre dura 400 s quemando', near(a.reserve.copper, 90));
  a.toggleBurn('copper'); a.toggleBurn('tin'); a.stopAll();
  t('apagar todo', a.burningMetals().length === 0);

  a = createAllomancy({ canBurn: (m) => m !== 'zinc' }); evs = [];
  a.on((e) => evs.push(e));
  a.toggleBurn('zinc');
  t('sin aprender no enciende y avisa', a.state.zinc === OFF && evs.some((e) => e.type === 'denied' && e.why === 'locked'));
  a.toggleBurn('tin'); a.drain(['tin'], 3);
  t('drenado lo apaga', a.state.tin === OFF);
  a.update(1); a.toggleBurn('tin');
  t('drenado no deja encender', a.state.tin === OFF);
  a.update(2.5); a.toggleBurn('tin');
  t('al terminar el drenado vuelve', a.state.tin === BURN);
  a.toggleFlare('pewter'); a.flareBlocked = true;
  t('aplacado baja lo avivado', a.state.pewter === BURN);
  a.toggleFlare('pewter');
  t('aplacado no aviva', a.state.pewter === BURN);

  a = createAllomancy({ metalLevel: () => 2, burnScale: () => 0.5, reserveScale: () => 1.5 });
  a.toggleBurn('steel'); a.update(10);
  t('el nivel escala reserva y consumo', near(a.maxReserve('steel'), 150) && near(a.reserve.steel, 145));

  // teclas: tocar, doble toque y mantener, soltar
  a = createAllomancy();
  const k = createMetalKeys(a, { now: () => 0 });
  k.down('F1', 0); k.up('F1');
  t('tocar enciende', a.state.steel === BURN);
  k.down('F1', 1000); k.up('F1');
  t('tocar otra vez apaga', a.state.steel === OFF);
  k.down('F3', 2000); k.up('F3'); k.down('F3', 2000 + DOUBLE_TAP_MS - 50);
  t('doble toque y mantener aviva', a.state.pewter === FLARE);
  k.up('F3');
  t('al soltar vuelve a quemar', a.state.pewter === BURN);
  k.down('F8', 5000); k.up('F8'); k.down('F8', 5000 + DOUBLE_TAP_MS + 50);
  t('dos toques lentos: enciende y apaga', a.state.tin === OFF);
  k.down('F2', 9000); k.up('F2'); k.down('F2', 9100); k.release();
  t('perder el foco suelta lo avivado', a.state.iron === BURN);
  t('las demás teclas no son metales', k.down('KeyW', 0) === false);

  // física portada (para la W18): números de metals.gd
  t('caída de la fuerza', near(falloff(5, 20), 1) && near(falloff(20, 20), 0) && falloff(13.5, 20) > 0 && falloff(13.5, 20) < 1);
  t('alcance por masa', near(effectiveReach(0, 20), effectiveReach(2000, 20)) && effectiveReach(0.01, 20) < effectiveReach(80, 20));
  const anchor = pushPull({ x: 0, y: 0, z: 0 }, 60, { center: { x: 0, y: -2, z: 0 }, mass: 0 }, 1, 1, 1 / 60, 20);
  t('empujar un ancla abajo te sube con 1800/60 m/s²', near(anchor.y, 30, 1e-9) && near(anchor.x, 0));
  let got = null;
  const coin = pushPull({ x: 0, y: 0, z: 0 }, 60, { center: { x: 0, y: 0, z: -3 }, mass: 0.01, impulse: (v) => { got = v; } }, 1, 1, 1 / 60, 20);
  t('una moneda sale despedida y casi no te empuja', got && got.z < 0 && Math.abs(coin.z) < 0.01);
  return fails;
}

export async function metalCheck() {
  const fails = rules().map((f) => `reglas: ${f}`);
  const lab = await openLab(), report = {};
  try {
    const page = await lab.open('?q=low&capture&debug');
    const r = await page.evaluate(async () => {
      const { metals: a, metalList } = window.game;
      const key = (type, code, extra = {}) => {
        const e = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true, ...extra });
        dispatchEvent(e);
        return e.defaultPrevented;
      };
      const cls = (m) => metalList.slots[m].s.className;
      const out = {};
      key('keydown', 'F1'); key('keyup', 'F1');
      await window.lab.step(1 / 60, 120);   // 2 s
      out.steel = { state: a.state.steel, reserve: a.reserve.steel, cls: cls('steel') };
      key('keydown', 'F3'); key('keyup', 'F3'); key('keydown', 'F3');   // doble toque y mantener
      await window.lab.step(1 / 60, 60);
      out.pewterHeld = { state: a.state.pewter, reserve: a.reserve.pewter, cls: cls('pewter') };
      key('keyup', 'F3');
      await window.lab.step(1 / 60, 2);
      out.pewterUp = { state: a.state.pewter, cls: cls('pewter') };
      out.f5Blocked = key('keydown', 'F5');   // (el navegador no recarga)
      key('keyup', 'F5');
      await window.lab.step(1 / 60, 2);
      out.zinc = a.state.zinc;
      out.f4 = (key('keydown', 'F4'), key('keyup', 'F4'), a.burningMetals().join());
      a.setState('tin', 0);
      out.f9 = (key('keydown', 'F9'), key('keyup', 'F9'), a.burningMetals().join());
      out.ctrlF1 = (key('keydown', 'F1', { ctrlKey: true }), a.state.steel);
      key('keydown', 'KeyN');
      await window.lab.step(1 / 60, 2);
      out.afterN = a.burningMetals().length;
      out.slots = document.querySelectorAll('.ml-s').length;
      out.keysShown = [...document.querySelectorAll('.ml-k')].map((e) => e.textContent).join(',');
      // clic en el círculo del estaño
      const c = metalList.slots.tin.c, at = c.getBoundingClientRect();
      const mouse = (type) => c.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientX: at.x + 5, clientY: at.y + 5 }));
      mouse('mousedown'); mouse('mouseup');
      await window.lab.step(1 / 60, 2);
      out.tinClick = { state: a.state.tin, cls: cls('tin') };
      // F8: jugando (mouse tomado) las combinaciones del navegador son del juego; en el menú, no
      const combo = () => key('keydown', 'KeyW', { ctrlKey: true });
      out.menuCtrlW = combo(); key('keyup', 'KeyW');
      const canvas = window.game.renderer.domElement;
      Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => canvas });
      out.playCtrlW = combo(); key('keyup', 'KeyW');
      out.playF11 = key('keydown', 'F11'); key('keyup', 'F11');
      delete document.pointerLockElement;
      return out;
    });
    const empty = await lab.open('?q=low&capture&debug&metales=nada');
    const e = await empty.evaluate(async () => {
      dispatchEvent(new KeyboardEvent('keydown', { code: 'F1', bubbles: true }));
      await window.lab.step(1 / 60, 5);
      return { state: window.game.metals.state.steel, cls: window.game.metalList.slots.steel.s.className };
    });
    const low = await lab.open('?q=low&capture&debug&metales=poco');
    const l = await low.evaluate(async () => {
      const { metals: a, metalList } = window.game;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'F3', bubbles: true }));
      await window.lab.step(1 / 60, 30);
      const lowCls = metalList.slots.pewter.s.className;
      await window.lab.step(1 / 60, 60 * 9);   // 12 de 100 a 1,5/s: se acaba a los 8 s
      return { lowCls, state: a.state.pewter, reserve: a.reserve.pewter };
    });
    Object.assign(report, { r, empty: e, low: l });
    const t = (name, ok) => { if (!ok) fails.push(`juego: ${name}`); };
    t('F1 enciende acero y en 2 s gasta 2', r.steel.state === 1 && Math.abs(r.steel.reserve - 98) < 0.05 && r.steel.cls.includes(' on'));
    t('F3 doble toque y mantener aviva peltre (6/s)', r.pewterHeld.state === 2 && Math.abs(r.pewterHeld.reserve - 94) < 0.1 && r.pewterHeld.cls.includes('flare'));
    t('soltar F3 vuelve a quemar', r.pewterUp.state === 1 && !r.pewterUp.cls.includes('flare'));
    t('F5 enciende cinc sin recargar la página', r.f5Blocked && r.zinc === 1);
    t(`F4 enciende estaño (${r.f4})`, r.f4 === 'steel,pewter,tin,zinc');
    t(`F9 no enciende nada (${r.f9})`, r.f9 === 'steel,pewter,zinc');
    t('Ctrl+F1 no es un metal', r.ctrlF1 === 1);
    t('F8: jugando, Ctrl+W no es del navegador; en el menú sí; F11 siempre libre', r.playCtrlW && !r.menuCtrlW && !r.playF11);
    t('N apaga todo', r.afterN === 0);
    t('la lista muestra 8 metales con su tecla', r.slots === 8 && r.keysShown === 'F1,F2,F3,F4,F5,F6,F7,F8');
    t('clic en el círculo enciende', r.tinClick.state === 1 && r.tinClick.cls.includes(' on'));
    t('vacío no enciende y se ve apagado', e.state === 0 && e.cls.includes('dead') && !e.cls.includes(' on'));
    t('poca reserva titila y al acabarse se apaga', l.lowCls.includes('low') && l.state === 0 && l.reserve === 0);
  } finally { await lab.close(); }
  for (const e of lab.errors) fails.push(`ERROR en la página: ${e}`);
  writeFileSync(new URL('metals.json', outDir('metals')), JSON.stringify({ fails, ...report }, null, 1));
  for (const f of fails) console.log(`  falla ${f}`);
  console.log(`metales: ${fails.length ? `${fails.length} fallas` : 'reglas, teclas y lista OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await metalCheck()) ? 0 : 1);
