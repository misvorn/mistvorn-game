// Progresión (L11), migrada de Godot: primero las reglas en node (puntos por nivel, requisitos, bajar puntos, pausados,
// ranuras, teclas, guardado), después el juego en el navegador con ?progreso: un personaje nuevo arranca con los tres
// poderes en Q, E y clic derecho, solo quema acero y hierro, cambiar una tecla cambia la del empuje, usar una habilidad
// da experiencia y todo sobrevive a recargar la página.
// Uso: node tools/progress-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { createProgression, xpForNext } from '../src/progression/progression.js';
import { SKILLS, equivLevel, burnScale, reserveScale, isPaused, parents } from '../src/progression/skill-tree.js';
import { openLab } from './lab.mjs';

function rules() {
  const fails = [], t = (name, ok) => { if (!ok) fails.push(name); };
  const mem = () => ({ d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } });
  t('catálogo: 54 de alomancia (8 metales y atium) y 56 de feruquimia', SKILLS.filter((s) => s.tree === 'allomancy').length === 54 && SKILLS.filter((s) => s.tree === 'feruchemy').length === 56);
  t('cada poder del árbol tiene rama y sus padres existen', SKILLS.every((s) => parents(s.id).every((p) => SKILLS.some((q) => q.id === p))));
  t('atium y feruquimia, pausados', isPaused('atium_shadows') && isPaused('feru_iron_mind') && !isPaused('tin_senses'));
  t('curva de experiencia: 85 del 1 al 2, 168 del 4 al 5', xpForNext(1) === 85 && xpForNext(4) === 168);
  t('escala vieja: Ráfaga 3, 7, 12, 16, 20', [1, 2, 3, 4, 5].map((l) => equivLevel('steel_coin_burst', l)).join() === '3,7,12,16,20');
  t('nivel de metal 10: consume 0,8 y guarda 1,3', Math.abs(burnScale('steel', 10) - 0.8) < 1e-9 && Math.abs(reserveScale('steel', 10) - 1.3) < 1e-9);

  const st = mem(), p = createProgression({ storage: st });
  t('nuevo: nivel 1, 3 puntos puestos, ninguno libre', p.level === 1 && p.pointsTotal() === 3 && p.pointsFree() === 0);
  t('nuevo: Empuje en Q, Tirón en E, moneda en clic derecho', p.keyOf('steel_light_push') === 'KeyQ' && p.keyOf('iron_pull') === 'KeyE' && p.keyOf('steel_combat_coin') === 'Mouse2');
  t('nuevo: acero 2, hierro 1, peltre 0', p.metalLevel('steel') === 2 && p.metalLevel('iron') === 1 && p.metalLevel('pewter') === 0);
  p.levelUp(3);
  t('nivel 4: un punto libre', p.level === 4 && p.pointsFree() === 1);
  t('sin el padre no se sube (Arrastre necesita Tirón: lo tiene; Lanza necesita Ráfaga: no)', !p.canRaise('steel_spear') && p.canRaise('iron_drag'));
  t('pausados no admiten puntos', !p.canRaise('atium_shadows') && !p.canRaise('feru_iron_mind'));
  p.raise('iron_drag');
  t('subir gasta el punto', p.skillLevel('iron_drag') === 1 && p.pointsFree() === 0);
  t('no se baja un padre con hijos con puntos', p.lowerBlocker('iron_pull') === 'iron_drag' && !p.lower('iron_pull'));
  t('Arrastre va a la primera ranura libre (la 1)', p.assignSkill('iron_drag') && p.slots[0] === 'iron_drag');
  t('la moneda no va en ranuras ni las pasivas', !p.assignSkill('steel_combat_coin') && !p.assignSkill('pewter_endurance'));
  p.lower('iron_drag');
  t('sin puntos, se vacía su ranura', p.slots[0] === '' && p.pointsFree() === 1);
  p.rebindSlot(10, 'Digit2');
  t('cambiar la tecla del Empuje a 2: la ranura 2 se queda con la Q', p.keyOf('steel_light_push') === 'Digit2' && p.keys[1] === 'KeyQ');
  t('la moneda a la F intercambia con su ranura (las ranuras no toman el mouse)', !p.rebindCoin('KeyF') && p.coinKey === 'Mouse2');
  t('las ranuras no toman botones del mouse', !p.rebindSlot(0, 'Mouse1'));
  const again = createProgression({ storage: st });
  t('recargar conserva nivel, puntos y teclas', again.level === 4 && again.pointsFree() === 1 && again.keyOf('steel_light_push') === 'Digit2');
  st.setItem('mistvorn.progreso', JSON.stringify({ v: 1, level: 1, xp: 0, skills: { steel_light_push: 5, steel_spear: 5 } }));
  t('un guardado imposible vuelve al inicio recomendado', createProgression({ storage: st }).pointsSpent() === 3);
  p.fillAll();
  t('todo al máximo: nivel 100 y los 100 puntos puestos', p.level === 100 && p.pointsFree() === 0 && p.isValid());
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
      out.usa = slots.press('Digit1');
      out.peltre = [metals.isBurning('pewter')];
      out.recargando = slots.press('Digit1');
      out.recarga = +slots.cooldown('pewter_charge').toFixed(2);
      await window.lab.step(1 / 30, 245);
      out.peltre.push(metals.isBurning('pewter'));
      out.peltre = out.peltre.join();
      out.recargada = slots.press('Digit1');
      const coins0 = coins.held;
      renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
      dispatchEvent(new MouseEvent('mouseup', { button: 2 }));
      out.moneda = coins0 - coins.held;
      out.casts = casts.join();
      delete p.skills.pewter_charge;
      p.levelUp(2);
      return out;
    });
    page = await lab.open('?q=low&capture&debug&progreso');
    const after = await run(page, () => { const p = window.game.progress; return { nivel: p.level, tecla: p.keyOf('steel_light_push') }; });
    const t = (name, ok) => { if (!ok) fails.push(name); };
    t(`teclas de fábrica Q, E y clic derecho (${r.teclas})`, r.teclas === 'KeyQ,KeyE,Mouse2');
    t(`un personaje nuevo quema acero y hierro, no peltre (${r.quema})`, r.quema === 'true,true,false');
    t(`la reserva de acero escala con su nivel 2 (${r.reserva})`, Math.abs(r.reserva - 106) < 0.01);
    t(`usar el Empuje con acero da experiencia (${r.exp})`, r.exp === 2);
    t('cambiar la tecla del Empuje a 2: el 2 empuja', r.empujaCon2 === true);
    t('una ranura vacía no hace nada', r.vacia === false);
    t('una habilidad sin puntos no hace nada', r.sinPuntos === false);
    t(`con puntos se usa y después recarga 8 s (${r.usa}, ${r.recargando}, ${r.recarga}, ${r.recargada})`,
      r.usa && !r.recargando && r.recarga === 1 && r.recargada);
    t(`sostenida: enciende el acero y al soltar lo apaga; encendido a mano queda (${r.auto})`, r.auto === 'true,false,true,false');
    t('sin reserva de hierro el Tirón no se usa', r.sinReserva === false);
    t(`de un toque: enciende el peltre y se apaga solo (${r.peltre})`, r.peltre === 'true,false');
    t(`el clic derecho tira la moneda (${r.moneda})`, r.moneda === 1);
    t(`eventos cast:start y cast:end (${r.casts})`,
      r.casts === 'start:pewter_charge,end:pewter_charge,start:pewter_charge,end:pewter_charge,start:steel_combat_coin,end:steel_combat_coin');
    t(`recargar conserva nivel y tecla (${after.nivel}, ${after.tecla})`, after.nivel === 3 && after.tecla === 'Digit2');
    for (const e of lab.errors) fails.push(`error en la página: ${e}`);
  } finally { await lab.close(); }
  for (const f of fails) console.log(`FALLA ${f}`);
  console.log(`${fails.length ? 'FALLA' : 'ok   '} progresión: reglas de Godot, teclas, metales aprendidos, experiencia y guardado`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await progressCheck() ? 0 : 1);
