// Costo, recarga, daño y rendimiento por nivel (L73). Uso: node tools/skillstats-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { skillStat, SKILL_STATS } from '../src/progression/skill-stats.js';
import { SKILLS } from '../src/progression/skill-tree.js';

export async function skillStatsCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const close = (a, b) => Math.abs(a - b) < 1e-9;
  t('costo: baja con el nivel (10 → 7,6 en el 5)', close(skillStat('steel_magnetic_field', 'cost', 1), 10) && close(skillStat('steel_magnetic_field', 'cost', 5), 7.6));
  t('recarga: baja con el nivel (14 → 9,52 en el 5)', close(skillStat('steel_magnetic_field', 'cooldown', 5), 9.52));
  t('daño y rendimiento: suben (×1,6 en el 5; ×1 sin entrada)', close(skillStat('pewter_charge', 'damage', 5), 1.6) && close(skillStat('brass_calm', 'power', 5), 1.6) && close(skillStat('tin_mark', 'damage', 3), 1.3));
  t('sin entrada: 0 de costo y recarga; nivel 0 cuenta como 1', skillStat('steel_light_push', 'cost', 3) === 0 && skillStat('steel_light_push', 'cooldown', 3) === 0 && skillStat('brass_calm', 'cost', 0) === 5);
  t('pasivas: consumo lento y solo un valor', skillStat('tin_read', 'drain', 5) === 0.5);
  t('todas las activas del árbol sin ranura propia tienen costo o recarga, salvo las sostenidas', SKILLS.filter((s) => s.kind === 'activa' && s.metal !== 'atium' && !['steel_light_push', 'steel_combat_coin', 'steel_coin_shield', 'iron_coin_magnet', 'iron_pull'].includes(s.id)).every((s) => SKILL_STATS[s.id]?.cooldown > 0 && SKILL_STATS[s.id]?.cost > 0));
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&debug&progreso&soldados=1');
    const r = await page.evaluate(async () => {
      const g = window.game, { progress, slots, metals, player } = g, out = {}, step = (n = 1) => window.lab.step(1 / 60, n);
      progress.skills.pewter_charge = 1; progress.assignToSlot('pewter_charge', 0);
      const key = progress.keys[0];
      out.nivel1 = [slots.costOf('pewter_charge'), slots.cooldownOf('pewter_charge')];
      metals.reserve.pewter = metals.maxReserve('pewter'); player.look.set(0, 0, 0);
      const r0 = metals.reserve.pewter;
      const ok = slots.press(key); await step(2); slots.release(key);
      out.uso = ok; out.gasto = +(r0 - metals.reserve.pewter).toFixed(2);
      out.fraccion = +slots.cooldown('pewter_charge').toFixed(2);
      await step(60 * 8);
      out.lista = slots.cooldown('pewter_charge');
      progress.skills.pewter_charge = 5;
      out.nivel5 = [+slots.costOf('pewter_charge').toFixed(2), +slots.cooldownOf('pewter_charge').toFixed(2)];
      progress.skills.pewter_charge = 3; progress.bonus.pewter_charge = 5;
      out.conBono = [progress.effectiveLevel('pewter_charge'), +slots.cooldownOf('pewter_charge').toFixed(2)];
      progress.bonus.pewter_charge = 0;
      // sin reserva suficiente no sale
      progress.skills.pewter_charge = 1; await step(60 * 8);
      metals.reserve.pewter = 1; metals.setState('pewter', 0);
      out.sinReserva = slots.press(key); slots.release(key);
      // el panel de pruebas (º → Progreso): 'Todas al 5' y lo que muestra de cada ranura
      progress.skills.pewter_charge = 1; progress.bonus = {};
      const tp = g.testPanel; tp.toggle(true);
      [...tp.root.querySelectorAll('button')].find((b) => b.textContent === 'Todas al 5')?.click();
      tp.toggle(false); tp.toggle(true);
      out.panel = [progress.skills.pewter_charge, tp.root.textContent.includes('Embestida (nivel 5): costo 3.8 · recarga 4.8 s') || tp.root.textContent.includes('Embestida (nivel 5): costo 3.8 · recarga 4.8')];
      return out;
    });
    console.log(JSON.stringify(r));
    t('L73: nivel 1 cuesta 5 y recarga 7', r.nivel1[0] === 5 && r.nivel1[1] === 7);
    t(`L73: usarla gasta reserva y arranca la recarga (${r.gasto}, ${r.fraccion})`, r.uso && r.gasto >= 5 && r.fraccion > 0.9 && r.lista === 0);
    t(`L73: nivel 5 cuesta menos y recarga antes (${r.nivel5})`, r.nivel5[0] === 3.8 && r.nivel5[1] === 4.76);
    t(`L73: el bono del equipo sube el nivel, con tope en 5 (${r.conBono})`, r.conBono[0] === 5 && r.conBono[1] === 4.76);
    t(`L73: el panel de pruebas pone todas al 5 y muestra costo y recarga (${r.panel})`, r.panel[0] === 5 && r.panel[1]);
    t('L73: sin reserva no sale', r.sinReserva === false);
    for (const e of lab.errors) t('sin errores en la página', false, e);
  } finally { await lab.close(); }
  console.log(`números por nivel: ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await skillStatsCheck()) ? 0 : 1);
