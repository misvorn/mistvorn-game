// Reconocido, resistencia alomántica e ítems metálicos (L70). Uso: node tools/recon-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { casteoContra, resistChance, resiste } from '../src/allomancy/resistance.js';
import { gearOf, metalItems, hasMetal } from '../src/character/gear.js';

export async function reconCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  // la fórmula, con NPC de mentira
  const fake = (r) => ({ allomanticResist: () => r });
  t('resistencia: el casteo se alarga (0 → 3 s, 25 → 4,5 s, 50 → 6 s)', casteoContra(fake(0), 3) === 3 && casteoContra(fake(25), 3) === 4.5 && casteoContra(fake(50), 3) === 6);
  t('resistencia: sin chance si no supera el poder de quien lanza', resistChance(fake(5), { level: 1 }) === 0 && resistChance(fake(25), { level: 100 }) === 0);
  const ch = resistChance(fake(25), { level: 1 });
  t('resistencia: con mucha diferencia hay chance, con tope de 0,9', Math.abs(ch - 14 / 60) < 1e-9 && resistChance(fake(500), { level: 1 }) === 0.9, ch.toFixed(3));
  t('resistencia: resiste según el azar inyectado', resiste(fake(25), { level: 1 }, () => 0.1) && !resiste(fake(25), { level: 1 }, () => 0.5));
  // ítems
  t('ítems: soldado, alomántico y koloss llevan metal; bestia y espíritu, no', hasMetal({ gear: gearOf('soldado') }) && hasMetal({ gear: gearOf('alomantico') }) && hasMetal({ gear: gearOf('koloss') }) && !hasMetal({ gear: gearOf('bestia') }) && !hasMetal({ gear: gearOf('espiritu') }));
  t('ítems: sin el arma (desarmado) no cuenta el arma', metalItems({ gear: gearOf('soldado'), isArmed: () => false }).length === 1 && metalItems({ gear: gearOf('soldado'), isArmed: () => true }).length === 2);
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=1&koloss=1&alomanticos=violento');
    const r = await page.evaluate(async () => {
      const g = window.game, s = g.soldiers[0], a = g.allomancers[0], k = g.kolosses[0], out = {};
      out.antes = [s.recognized, s.recognizedBy];
      s.recognize(30, 'jugador');
      out.reconoce = [s.recognized, s.recognizedBy];
      s.time += 31;
      out.vence = s.recognized;
      out.resistBase = a.allomanticResist();
      a.cutResistance(0.3, 60);
      out.resistCortada = a.allomanticResist();
      a.time += 61;
      out.resistVuelve = a.allomanticResist();
      out.gear = [s, a, k].map((n) => n.gear.map((i) => i.metal).join('/'));
      // el panel de pruebas (º): los botones de reconocer y sondear y lo que muestra
      const tp = g.testPanel, click = (txt) => [...tp.root.querySelectorAll('button')].find((b) => b.textContent.includes(txt))?.click();
      tp.toggle(true);
      const txt = () => (tp.toggle(false), tp.toggle(true), tp.root.textContent);
      const near = g.enemies.nearest();
      out.cercano = !!near;
      near.time += 100; click('Reconocer (30 s)'); out.panelReconoce = near.recognized && txt().includes('Reconocido: sí');
      near.time += 100; click('Sondear'); out.panelSondea = near.resistCutLeft > 0 && txt().includes('recortada');
      tp.toggle(false);
      s.disarm?.(10);
      out.armado = s.isArmed?.();
      return out;
    });
    console.log(JSON.stringify(r));
    t('reconocido: empieza sin, se reconoce y a los 30 s se pierde', r.antes[0] === false && r.reconoce[0] === true && r.reconoce[1] === 'jugador' && r.vence === false);
    t('Sondeo: baja 30 % la resistencia 60 s y después vuelve', r.resistBase === 25 && Math.abs(r.resistCortada - 17.5) < 1e-9 && r.resistVuelve === 25, `${r.resistBase}/${r.resistCortada}/${r.resistVuelve}`);
    t('panel de pruebas: reconocer y sondear al más cercano, y lo muestra', r.cercano && r.panelReconoce && r.panelSondea, `${r.panelReconoce}/${r.panelSondea}`);
    t('ítems: los NPC del juego llevan metal', r.gear.every((x) => x.includes('true')), r.gear.join(' | '));
    t('recon: sin errores en la página', lab.errors.length === 0, lab.errors[0] ?? '');
  } finally { await lab.close(); }
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await reconCheck()) ? 0 : 1);
