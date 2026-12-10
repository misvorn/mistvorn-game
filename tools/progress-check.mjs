// Progresión (L11), migrada de Godot: primero las reglas en node (puntos por nivel, requisitos, bajar puntos, pausados,
// ranuras, teclas, guardado), después el juego en el navegador con ?progreso: un personaje nuevo arranca con los tres
// poderes en Q, E y clic derecho, solo quema acero y hierro, cambiar una tecla cambia la del empuje, usar una habilidad
// da experiencia y todo sobrevive a recargar la página.
// Uso: node tools/progress-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { createProgression, xpForNext } from '../src/progression/progression.js';
import { SKILLS, equivLevel, burnScale, reserveScale, isPaused, isSoon, parents } from '../src/progression/skill-tree.js';
import { createVitals, VITALS } from '../src/character/vitals.js';
import { MAIN_SLOTS, LOW_SLOTS, BASIC_SLOTS } from '../src/ui/ability-bar.js';
import { openLab } from './lab.mjs';

/** L15: vida y resistencia de Godot, con un metal de mentira. */
function vitalsRules(t) {
  const metal = { strength: 0 };
  const allomancy = { strength: () => metal.strength, stopAll() { metal.stopped = true; } };
  const pewterOn = { skillLevel: () => 1 };
  const v = createVitals({ allomancy, progress: pewterOn }), ctl = { onFloor: true, velocity: { x: 0, z: 0 } };
  t('resistencia: 3 veces la de Godot', v.stamina === 300 && VITALS.MAX_STAMINA === 300);
  v.spend('jump');
  t(`saltar gasta 7 (${v.stamina})`, v.stamina === 293);
  metal.strength = 1; v.spend('roll'); metal.strength = 0;
  t(`con peltre (Aguante) rodar gasta 14 / 1,5 (${v.stamina.toFixed(2)})`, Math.abs(v.stamina - (293 - 14 / 1.5)) < 1e-9);
  v.update(1, ctl);
  t(`quieto en el piso recupera 42 por segundo (${v.stamina.toFixed(2)})`, Math.abs(v.stamina - Math.min(293 - 14 / 1.5 + 42, 300)) < 1e-9);
  ctl.velocity.x = 6; const s0 = v.stamina; v.update(1, ctl);
  t(`corriendo a 6 m/s gasta 1,5 por segundo (${(s0 - v.stamina).toFixed(2)})`, Math.abs(s0 - v.stamina - 1.5) < 1e-9);
  ctl.onFloor = false; const s1 = v.stamina; v.update(1, ctl); ctl.onFloor = true; ctl.velocity.x = 0;
  t('en el aire ni gasta ni recupera', v.stamina === s1);
  v.stamina = 1; v.spend('roll');
  t('sin resistencia: sin aliento, más lento y sin saltar', v.exhausted && v.stamina === 0 && v.speed === 0.7 && !v.spend('jump'));
  v.update(1.8, ctl);
  t(`recupera 75 y vuelve el aliento (${v.stamina.toFixed(1)}, ${v.exhausted})`, !v.exhausted);
  v.impact(20);
  t(`caer a 20 m/s quita 48 de vida (${v.health})`, v.health === 52);
  v.impact(20, true);
  t(`rodando al caer, el 35 % (${v.health.toFixed(1)})`, Math.abs(v.health - (52 - 48 * 0.35)) < 1e-9);
  const h = v.health; v.update(3.9, ctl);
  t('la vida no vuelve antes de 4 s del golpe', v.health === h);
  v.update(1, ctl);
  t(`después, 3 por segundo (${(v.health - h).toFixed(2)})`, v.health > h && v.health - h <= 3);
  v.hurt(500);
  t('en 0 morís y se apagan los metales', v.dead && v.health === 0 && metal.stopped);
  t('muerto no se salta', !v.spend('jump'));
  v.update(2.6, ctl);
  t('a los 2,5 s volvés con todo lleno', !v.dead && v.health === 100 && v.stamina === 300);
  v.fixed = true; v.impact(40); v.spend('roll'); v.update(0.1, ctl);
  t('fijas al 100 %: ni daño ni gasto', v.health === 100 && v.stamina === 300);
}

function rules() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  vitalsRules(t);
  const shown = [...MAIN_SLOTS, ...LOW_SLOTS, ...BASIC_SLOTS].sort((a, b) => a - b);
  t('la barra muestra las 12 ranuras, cada una una vez (L16)', shown.join() === Array.from({ length: 12 }, (_, i) => i).join());
  const mem = () => ({ d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } });
  t('catálogo: 46 de alomancia (las 40 del plan v2 y 6 de atium)', SKILLS.length === 46 && SKILLS.every((s) => s.tree === 'allomancy'));
  t('cada poder del árbol tiene rama y sus padres existen', SKILLS.every((s) => parents(s.id).every((p) => SKILLS.some((q) => q.id === p))));
  t('atium pausado', isPaused('atium_shadows') && !isPaused('tin_senses'));
  t('curva de experiencia: 85 del 1 al 2, 168 del 4 al 5', xpForNext(1) === 85 && xpForNext(4) === 168);
  t('escala vieja: Moneda de combate 2, 7, 11, 16, 20', [1, 2, 3, 4, 5].map((l) => equivLevel('steel_combat_coin', l)).join() === '2,7,11,16,20');
  t('nivel de metal 10: consume 0,8 y guarda 1,3', Math.abs(burnScale('steel', 10) - 0.8) < 1e-9 && Math.abs(reserveScale('steel', 10) - 1.3) < 1e-9);

  const st = mem(), p = createProgression({ storage: st });
  t('nuevo: nivel 1, 3 puntos puestos, ninguno libre', p.level === 1 && p.pointsTotal() === 3 && p.pointsFree() === 0);
  t('nuevo: Empuje en Q, Tirón en E, moneda en clic derecho', p.keyOf('steel_light_push') === 'KeyQ' && p.keyOf('iron_pull') === 'KeyE' && p.keyOf('steel_combat_coin') === 'Mouse2');
  t('nuevo: acero 2, hierro 1, peltre 0', p.metalLevel('steel') === 2 && p.metalLevel('iron') === 1 && p.metalLevel('pewter') === 0);
  p.levelUp(3);
  t('nivel 4: un punto libre', p.level === 4 && p.pointsFree() === 1);
  t('sin el padre no se sube (Campo necesita Escudo: no; Escudo nace de la raíz: sí)', !p.canRaise('steel_magnetic_field') && p.canRaise('steel_coin_shield'));
  t('pausados no admiten puntos', !p.canRaise('atium_shadows'));
  t('L72: las próximamente no admiten puntos ni ranura (11 en total)', !p.canRaise('zinc_provoke') && !p.assignSkill('zinc_provoke') && isSoon('zinc_provoke') && !isSoon('steel_shotgun') && !isSoon('iron_pull') && SKILLS.filter((x) => isSoon(x.id)).length === 11);
  p.raise('steel_coin_shield');
  t('subir gasta el punto', p.skillLevel('steel_coin_shield') === 1 && p.pointsFree() === 0);
  t('no se baja un padre con hijos con puntos', p.lowerBlocker('steel_light_push') === 'steel_combat_coin' && !p.lower('steel_light_push'));
  t('el Escudo va a la primera ranura libre (la 1)', p.assignSkill('steel_coin_shield') && p.slots[0] === 'steel_coin_shield');
  t('la moneda no va en ranuras ni las pasivas', !p.assignSkill('steel_combat_coin') && !p.assignSkill('tin_senses'));
  p.lower('steel_coin_shield');
  t('sin puntos, se vacía su ranura', p.slots[0] === '' && p.pointsFree() === 1);
  p.rebindSlot(10, 'Digit2');
  t('cambiar la tecla del Empuje a 2: la ranura 2 se queda con la Q', p.keyOf('steel_light_push') === 'Digit2' && p.keys[1] === 'KeyQ');
  t('la moneda a la F intercambia con su ranura (las ranuras no toman el mouse)', !p.rebindCoin('KeyF') && p.coinKey === 'Mouse2');
  t('las ranuras no toman botones del mouse', !p.rebindSlot(0, 'Mouse1'));
  const again = createProgression({ storage: st });
  t('recargar conserva nivel, puntos y teclas', again.level === 4 && again.pointsFree() === 1 && again.keyOf('steel_light_push') === 'Digit2');
  st.setItem('mistvorn.progreso', JSON.stringify({ v: 1, level: 1, xp: 0, skills: { steel_light_push: 5, steel_magnetic_field: 5 } }));
  t('un guardado imposible vuelve al inicio recomendado', createProgression({ storage: st }).pointsSpent() === 3);
  p.fillAll();
  t('todo al máximo: nivel 100, de las 29 con lógica a 5 (145 puntos) entran 100 (el tope de puntos) y es válido; las 11 próximamente no admiten puntos', p.level === 100 && p.pointsSpent() === 100 && p.isValid());
  return fails;
}

export async function progressCheck() {
  const fails = rules(), lab = await openLab({ width: 480, height: 270 });
  try {
    const run = (page, f, arg) => page.evaluate(f, arg);
    let page = await lab.open('?q=low&capture&debug&progreso');
    const r = await run(page, async () => {
      const { progress: p, metals, steel, coins, slots, renderer } = window.game, out = {};
      localStorage.clear(); p.reset();
      out.teclas = [p.keyOf('steel_light_push'), p.keyOf('iron_pull'), p.coinKey].join();
      metals.toggleBurn('steel'); metals.toggleBurn('iron'); metals.toggleBurn('pewter');
      out.quema = ['steel', 'iron', 'pewter'].map((m) => metals.isBurning(m)).join();
      out.reserva = +metals.maxReserve('steel').toFixed(2);
      const xp0 = p.xp;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ' }));
      out.exp = p.xp - xp0;
      p.rebindSlot(10, 'Digit2');
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2' }));
      out.empujaCon2 = steel.grips.push.input;
      dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit2' }));
      // L14: metal automático
      metals.stopAll();
      const auto = [];
      slots.press('Digit2'); auto.push(metals.isBurning('steel')); slots.release('Digit2'); auto.push(metals.isBurning('steel'));
      metals.toggleBurn('steel'); slots.press('Digit2'); slots.release('Digit2'); auto.push(metals.isBurning('steel'));
      metals.stopAll();
      metals.reserve.iron = 0;
      out.sinReserva = slots.press('KeyE'); auto.push(metals.isBurning('iron')); slots.release('KeyE');
      metals.refillAll();
      out.auto = auto.join();
      // L13: ranuras, eventos y recargas
      const casts = [];
      slots.on('cast:start', (e) => casts.push(`start:${e.skill_id}`)); slots.on('cast:end', (e) => casts.push(`end:${e.skill_id}`));
      out.vacia = slots.press('Digit1');
      let used = 0;
      slots.handle('pewter_charge', { press: () => ++used > 0 });
      p.assignToSlot('pewter_charge', 0);
      out.sinPuntos = slots.press('Digit1') || used > 0;
      p.skills.pewter_charge = 1;   // (atajo de la prueba: sin pasar por sus requisitos)
      const pw0 = metals.reserve.pewter;
      out.usa = slots.press('Digit1');
      out.gasto = +(pw0 - metals.reserve.pewter).toFixed(1);   // (L46: la Embestida gasta 5 de reserva)
      out.peltre = [metals.isBurning('pewter')];
      out.recargando = slots.press('Digit1');
      out.recarga = +slots.cooldown('pewter_charge').toFixed(2);
      out.segundos = +slots.secondsLeft('pewter_charge').toFixed(1);   // (L45: el número de la barra)
      // L47: el panel de prueba (º): fijar las monedas en 7 y la vida en 30; sin recargas, la Embestida sale dos veces seguidas
      const tp = window.game.testPanel, casts0 = casts.length;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Backquote' }));
      out.panel = { abre: tp.open };
      const val = (n) => tp.values.find((v) => v.name === n);
      val('Monedas').locked = 7; val('Vida').locked = 30;
      await window.lab.step(1 / 30, 2);
      window.game.coins.held = 500; window.game.vitals.health = 100;
      await window.lab.step(1 / 30, 2);
      Object.assign(out.panel, { monedas: window.game.coins.held, vida: Math.round(window.game.vitals.health) });
      val('Monedas').locked = null; val('Vida').locked = null; window.game.coins.held = 1000;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Backquote' }));
      out.panel.cierra = !tp.open;
      // L53: enemigos desde el panel: un soldado y un Violento a 10 m adelante; Sacar enemigos los quita a todos
      const en = window.game.enemies, pp = window.game.player.ctl.position, people0 = window.game.people.length;
      const a1 = en.spawn('soldado'), a2 = en.spawn('violento');
      await window.lab.step(1 / 30, 2);
      out.enemigos = { cuantos: en.count, lejos: [a1, a2].map((n) => +Math.hypot(n.position.x - pp.x, n.position.z - pp.z).toFixed(1)), gente: window.game.people.length - people0 };
      en.clear();
      await window.lab.step(1 / 30, 2);
      Object.assign(out.enemigos, { tras: en.count, genteTras: window.game.people.length - people0, enRegistro: window.game.registry.list().includes(a1.item) });
      slots.noCooldown = true;
      await window.lab.step(1 / 30, 250);
      out.panel.seguido = [slots.press('Digit1'), (await window.lab.step(1 / 30, 3), slots.press('Digit1'))];
      slots.noCooldown = false;
      await window.lab.step(1 / 30, 250);
      casts.length = casts0;   // (los usos de esta prueba no cuentan para la de los eventos)
      await window.lab.step(1 / 30, 245);
      out.peltre.push(metals.isBurning('pewter'));
      out.peltre = out.peltre.join();
      out.recargada = slots.press('Digit1');
      // L40: encendido por la habilidad, F3 lo hace tuyo: queda encendido después del toque
      window.game.player.metalKeys.down('F3', 0); window.game.player.metalKeys.up('F3');
      await window.lab.step(1 / 30, 60);
      out.aMano = metals.isBurning('pewter'); metals.stopAll();
      const coins0 = coins.held;
      renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
      dispatchEvent(new MouseEvent('mouseup', { button: 2 }));
      out.moneda = coins0 - coins.held;
      out.casts = casts.join();
      delete p.skills.pewter_charge;
      // L15: un salto de verdad gasta resistencia; muerto, sin control; el menú de Esc las deja fijas
      const { vitals, player } = window.game;
      out.fijas0 = vitals.fixed;
      const st0 = vitals.stamina;
      player.drive = { x: 0, y: 0, jump: true }; await window.lab.step(1 / 30, 3); player.drive = null;
      out.salto = +(st0 - vitals.stamina).toFixed(2);
      await window.lab.step(1 / 30, 60);
      vitals.hurt(1000);
      out.muerto = vitals.dead && !!player.drive;
      await window.lab.step(1 / 30, 80);
      out.vuelve = !vitals.dead && vitals.health === 100 && player.drive === null;
      // L48: caído (de 24 m) ni la moneda ni el golpe salen; al levantarse, sí
      const coinNow = async () => { const c = coins.held; renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true })); dispatchEvent(new MouseEvent('mouseup', { button: 2 })); await window.lab.step(1 / 30, 20); return c - coins.held; };
      player.ctl.position.y += 24; player.ctl.velocity.set(0, 0, 0);
      for (let i = 0; i < 200 && player.ctl.impact?.kind !== 'hurt'; i++) await window.lab.step(1 / 30, 1);
      vitals.health = 100;
      out.caido = { tirado: player.down, moneda: await coinNow(), golpe: window.game.melee.attack() };
      for (let i = 0; i < 200 && player.down; i++) await window.lab.step(1 / 30, 1);
      await window.lab.step(1 / 30, 30);
      Object.assign(out.caido, { levantado: !player.down, monedaDespues: await coinNow() });
      // L16: la barra dibuja la resistencia en azul y, sin aliento, en naranja (un punto al principio de la barra)
      const bar = window.game.abilityBar.canvas, k = bar.width / 622;
      const px = () => [...bar.getContext('2d').getImageData(Math.round(190 * k), Math.round((32 + 151) * k), 1, 1).data].slice(0, 3);
      await window.lab.step(1 / 30, 2);
      out.azul = px();
      vitals.stamina = 50; vitals.exhausted = true;   // (sin aliento hasta 75: la barra, en naranja)
      await window.lab.step(1 / 30, 1);
      out.naranja = px();
      vitals.fixed = true;
      // L20: T bebe un frasco (a los 0,5 s recupera 40 de cada metal y gasta una carga); I abre el inventario con el oro
      const { vials, inventory, metals: al } = window.game;
      al.reserve.iron = 0;
      const c0 = vials.charges;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' }));
      await window.lab.step(1 / 30, 20);
      out.frasco = [c0 - vials.charges, Math.round(al.reserve.iron)].join(',');
      // FL1: T y rodar enseguida (antes de los 0,5 s) corta el trago: ni gasta el frasco ni recupera metal
      al.reserve.iron = 0;
      const c1 = vials.charges, pl = window.game.player, drive0 = pl.drive;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' }));
      await window.lab.step(1 / 30, 4);
      pl.drive = { x: 0, y: 1, jump: false, walk: false, crouch: false, roll: true };
      await window.lab.step(1 / 30, 2);
      pl.drive = drive0;
      await window.lab.step(1 / 30, 20);
      out.cortado = [c1 - vials.charges, Math.round(al.reserve.iron)].join(',');
      // L55: tirada por un golpe, T no bebe
      al.reserve.iron = 0;
      const c2 = vials.charges;
      pl.ctl.knockDown(); await window.lab.step(1 / 30, 2);
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' }));
      await window.lab.step(1 / 30, 20);
      out.caidoT = [pl.down, c2 - vials.charges, Math.round(al.reserve.iron)].join(',');
      await window.lab.step(1 / 30, 150);
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyI' }));
      out.inventario = inventory.open && inventory.root.querySelector('.inv-gold').textContent.includes('Oro') && inventory.root.querySelector('.inv-tile') !== null;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      out.inventarioCierra = !inventory.open;
      // L22: un efecto (aplacado) es un ícono sobre la barra mientras dura
      const fxBar = window.game.abilityBar.canvas, kf = fxBar.width / 622;
      const icon = () => { const d = fxBar.getContext('2d').getImageData(Math.floor(177.5 * kf), Math.round(15 * kf), 1, 1).data; return d[0] > 150 && d[1] < 120; };
      al.flareBlocked = true;
      await window.lab.step(1 / 30, 1);
      out.estados = icon();   // (el borde rojo del ícono de aplacado, sobre la barra)
      al.flareBlocked = false;
      await window.lab.step(1 / 30, 1);
      out.estadosSeVan = !icon();
      // L23: el minimapa saca su foto de la ciudad al cargar
      out.mapa = window.game.cityMap ? window.game.cityMap.ready : 'sin ciudad';
      // L58: M abre el mapa grande; un clic sobre el Mercado te deja ahí, parada en el piso; Escape lo cierra sin abrir el menú
      const cm = window.game.cityMap, me = window.game.player.ctl;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' }));
      out.mapaGrande = { abre: cm.open };
      const [mx, my] = cm.toScreen(58, 655), canvasBig = document.querySelector('canvas[data-map="grande"]');
      canvasBig.dispatchEvent(new MouseEvent('click', { clientX: mx, clientY: my, bubbles: true }));
      await window.lab.step(1 / 30, 20);
      Object.assign(out.mapaGrande, { cierra: !cm.open, lejos: +Math.hypot(me.position.x - 58, me.position.z - 655).toFixed(2), piso: me.onFloor,
        alto: +(me.position.y - window.game.terrain.heightAt(me.position.x, me.position.z)).toFixed(2) });
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' }));
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      Object.assign(out.mapaGrande, { escCierra: !cm.open, sinMenu: !document.querySelector('.wp.open') });
      me.position.set(0, window.game.terrain.heightAt(0, 44), 44); me.velocity.set(0, 0, 0);
      await window.lab.step(1 / 30, 10);
      // L17: K abre el árbol; + sube, "Poner en 1" la pone en la ranura del 1; cerrado, el 1 la usa
      const press = (code) => { dispatchEvent(new KeyboardEvent('keydown', { code })); dispatchEvent(new KeyboardEvent('keyup', { code })); };
      const win = window.game.skillWindow, q = (s) => win.root.querySelector(s);
      p.levelUp(4);   // (nivel 5: dos puntos libres; hasta el 3 hay 3)
      press('KeyK');
      out.abre = win.open;
      // L18: abre en la vista de árbol; clic en una habilidad le pone un punto y clic derecho se lo saca
      out.arbol = win.root.classList.contains('tree');
      const at = win.view.where('steel_coin_shield'), cv = win.view.el.querySelector('canvas');
      const mouse = (type, target, button) => target.dispatchEvent(new MouseEvent(type, { clientX: at[0], clientY: at[1], button, bubbles: true }));
      mouse('mousedown', cv, 0); mouse('mouseup', window, 0);
      out.arbolSube = p.skillLevel('steel_coin_shield');
      mouse('mousedown', cv, 2);
      out.arbolBaja = p.skillLevel('steel_coin_shield');
      q('[data-view="list"]').click();
      out.lista = !win.root.classList.contains('tree') && q('.sk-cols').offsetWidth > 0;
      press('KeyQ');
      out.bloqueada = !steel.grips.push.input && !slots.active('steel_light_push');
      const lvl0 = p.skillLevel('steel_light_push');
      q('[data-up="steel_light_push"]').click();
      out.sube = p.skillLevel('steel_light_push') - lvl0;
      out.sinLogica = q('.sk-row[data-id="tin_mark"] .sk-nolog') === null && q('.sk-row[data-id="iron_pull"] .sk-nolog') === null && q('.sk-row[data-id="steel_light_push"] .sk-nolog') === null;
      // L26: de a 4 metales por página, los físicos y después los mentales; el atium no se muestra
      out.porPagina = q('.sk-cols').children.length;
      out.paginas = win.root.querySelectorAll('.sk-dot').length;
      q('.sk-dot[data-page="1"]').click();
      out.mentales = !!q('.sk-row[data-id="bronze_pulse"]') && !q('.sk-row[data-id="steel_light_push"]');
      out.sinLogica &&= !!q('.sk-row[data-id="bronze_pulse"]') && !win.root.querySelector('.sk-nolog');   // (L38: con el bronce, ya ninguna dice "sin lógica")
      out.sinAtium = !win.root.querySelector('.sk-row[data-id^="atium_"]');
      q('.sk-dot[data-page="0"]').click();
      q('.sk-row[data-id="steel_light_push"]').click();
      q('[data-put="0"]').click();
      out.ranura = p.slots[0];
      press('Escape');
      out.cierra = !win.open;
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' }));
      out.usa = steel.grips.push.input;
      dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit1' }));
      p.levelUp(2);
      return out;
    });
    // L59: la partida: se guarda (lugar, vida, metales, monedas, frascos, mochila) y al volver estás igual
    const guardado = await run(page, () => {
      const { player, vitals, metals, coins, vials, inventory, save, terrain } = window.game;
      if (vitals.dead) vitals.update(3);
      player.ctl.position.set(30, terrain.heightAt(30, 70) + 0.1, 70); player.look.y = 1.2;
      vitals.health = 63; metals.reserve.steel = 21; coins.held = 77;
      vials.equip('wooden_vials'); vials.charges = 1; inventory.bag.splice(0, inventory.bag.length, 'large_vials');
      return { guarda: save.save(), muertoNo: (() => { vitals.dead = true; const r = save.save(); vitals.dead = false; return r; })() };
    });
    page = await lab.open('?q=low&capture&debug&progreso');
    const after = await run(page, () => { const p = window.game.progress; return { nivel: p.level, tecla: p.keyOf('steel_light_push') }; });
    const vuelta = await run(page, async () => {
      const { player, vitals, metals, coins, vials, inventory, save, progress } = window.game, q = player.ctl.position;
      const out = { lejos: Math.hypot(q.x - 30, q.z - 70), mira: +player.look.y.toFixed(2), vida: Math.round(vitals.health),
        acero: Math.round(metals.reserve.steel), monedas: coins.held, frascos: `${vials.kind}:${vials.charges}`, mochila: inventory.bag.join() };
      save.clear();
      out.borrada = !save.has() && progress.level === 1 && !save.save();
      return out;
    });
    r.partida = { ...guardado, ...vuelta };
    const t = (name, ok) => { if (!ok) fails.push(name); };
    t(`teclas de fábrica Q, E y clic derecho (${r.teclas})`, r.teclas === 'KeyQ,KeyE,Mouse2');
    t(`un personaje nuevo quema acero y hierro, no peltre (${r.quema})`, r.quema === 'true,true,false');
    t(`la reserva de acero escala con su nivel 2 (${r.reserva})`, Math.abs(r.reserva - 106) < 0.01);
    t(`usar el Empuje con acero da experiencia (${r.exp})`, r.exp === 2);
    t('cambiar la tecla del Empuje a 2: el 2 empuja', r.empujaCon2 === true);
    t('una ranura vacía no hace nada', r.vacia === false);
    t('una habilidad sin puntos no hace nada', r.sinPuntos === false);
    t(`con puntos se usa y después recarga 7 s (${r.usa}, ${r.recargando}, ${r.recarga}, ${r.recargada})`,
      r.usa && !r.recargando && r.recarga === 1 && r.recargada);
    t(`sostenida: enciende el acero y al soltar lo apaga; encendido a mano queda (${r.auto})`, r.auto === 'true,false,true,false');
    t('sin reserva de hierro el Tirón no se usa', r.sinReserva === false);
    t(`de un toque: enciende el peltre y se apaga solo (${r.peltre})`, r.peltre === 'true,false');
    t(`L45: la barra sabe cuántos segundos faltan (${r.segundos})`, r.segundos > 6.5 && r.segundos <= 7);
    t(`L46: la Embestida gasta 5 de reserva de peltre (${r.gasto})`, r.gasto >= 5 && r.gasto < 5.5);
    t(`L47: el panel de prueba abre, fija valores y deja usar sin recarga (${JSON.stringify(r.panel)})`,
      r.panel.abre && r.panel.monedas === 7 && r.panel.vida === 30 && r.panel.cierra && r.panel.seguido.join() === 'true,true');
    t(`L53: el panel pone enemigos a 10 m y los saca (${JSON.stringify(r.enemigos)})`, r.enemigos.cuantos === 2 && r.enemigos.gente === 2
      && r.enemigos.lejos.every((d) => d > 8 && d < 12) && r.enemigos.tras === 0 && r.enemigos.genteTras === 0 && !r.enemigos.enRegistro);
    t(`L40: F3 mientras la habilidad tiene el peltre encendido lo deja encendido (${r.aMano})`, r.aMano === true);
    t(`el clic derecho tira la moneda (${r.moneda})`, r.moneda === 1);
    t(`eventos cast:start y cast:end (${r.casts})`,
      r.casts === 'start:pewter_charge,end:pewter_charge,start:pewter_charge,end:pewter_charge,start:steel_combat_coin,end:steel_combat_coin');
    t('fuera de las salas y los chequeos, vida y resistencia no están fijas', r.fijas0 === false);
    t(`un salto gasta 7 de resistencia (${r.salto})`, r.salto === 7);
    t('muerto queda sin control y a los 2,5 s vuelve', r.muerto && r.vuelve);
    t(`L48: caído no tira monedas ni pega; levantado, sí (${JSON.stringify(r.caido)})`,
      r.caido.tirado && r.caido.moneda === 0 && r.caido.golpe === false && r.caido.levantado && r.caido.monedaDespues === 1);
    t(`la barra: resistencia azul y sin aliento naranja (${r.azul} → ${r.naranja})`, r.azul[2] > r.azul[0] + 60 && r.naranja[0] > r.naranja[2] + 60);
    t(`T bebe un frasco: una carga menos y 40 de hierro (${r.frasco})`, r.frasco === '1,40');
    t(`L55: caído, T no bebe el frasco (${r.caidoT})`, r.caidoT === 'true,0,0');
    t(`T y rodar enseguida corta el trago: sin gastar el frasco ni recuperar (${r.cortado})`, r.cortado === '0,0');
    t('I abre el inventario con frascos y oro; Esc lo cierra', r.inventario && r.inventarioCierra);
    t('un efecto (aplacado) se ve como ícono sobre la barra y se va al terminar', r.estados && r.estadosSeVan);
    t(`el minimapa tiene la foto de la ciudad (${r.mapa})`, r.mapa === true);
    t(`L59: la partida vuelve como se guardó y Borrar la saca (${JSON.stringify(r.partida)})`, r.partida.guarda && !r.partida.muertoNo
      && r.partida.lejos < 1 && r.partida.mira === 1.2 && r.partida.vida === 63 && r.partida.acero === 21 && r.partida.monedas === 77
      && r.partida.frascos === 'wooden_vials:1' && r.partida.mochila === 'large_vials' && r.partida.borrada);
    t(`L58: M abre el mapa grande, un clic viaja parada en el piso y Escape lo cierra (${JSON.stringify(r.mapaGrande)})`, r.mapaGrande.abre && r.mapaGrande.cierra
      && r.mapaGrande.lejos < 3 && r.mapaGrande.piso && Math.abs(r.mapaGrande.alto) < 0.5 && r.mapaGrande.escCierra && r.mapaGrande.sinMenu);
    t('K abre el árbol y, abierto, Q no empuja', r.abre && r.bloqueada);
    t(`vista de árbol: clic pone un punto y clic derecho lo saca (${r.arbolSube}, ${r.arbolBaja}); el botón Lista la cambia`,
      r.arbol && r.arbolSube === 1 && r.arbolBaja === 0 && r.lista);
    t(`+ sube el Empuje (${r.sube}); ninguna dice "sin lógica" (ni el Gancho ni el Pulso)`, r.sube === 1 && r.sinLogica);
    t(`lista de a 4 metales (${r.porPagina}) en 2 páginas (${r.paginas}): físicos y mentales, sin atium (L26)`, r.porPagina === 4 && r.paginas === 2 && r.mentales && r.sinAtium);
    t(`"Poner en 1" lo pone en la ranura del 1 (${r.ranura}); Esc cierra y el 1 empuja`, r.ranura === 'steel_light_push' && r.cierra && r.usa);
    t(`recargar conserva nivel y tecla (${after.nivel}, ${after.tecla})`, after.nivel === 7 && after.tecla === 'Digit1');   // (L17 subió cuatro y puso el Empuje en el 1)
    for (const e of lab.errors) fails.push(`error en la página: ${e}`);
  } finally { await lab.close(); }
  for (const f of fails) console.log(`FALLA ${f}`);
  console.log(`${fails.length ? 'FALLA' : 'ok   '} progresión: reglas de Godot, teclas, metales aprendidos, experiencia y guardado`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await progressCheck() ? 0 : 1);
