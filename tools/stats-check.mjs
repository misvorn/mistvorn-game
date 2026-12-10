// Stats y pozo de stat (L69): valores del jugador y de los NPC, modificadores, puntos por nivel, reasignación gratis,
// guardado y la ventana (J). Uso: node tools/stats-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

export async function statsCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&progreso&debug&soldados=1&koloss=1&alomanticos=violento');
    const r = await page.evaluate(async () => {
      const g = window.game, { progress: pr, charStats: stats } = g, out = {};
      out.base = stats.all();
      out.libre0 = pr.statPointsFree();
      pr.levelUp(4);   // nivel 5: 5 puntos de stat
      out.libre5 = pr.statPointsFree();
      out.sube = [pr.raiseStat('resist_allomantic'), pr.raiseStat('resist_allomantic'), pr.raiseStat('stealth')].join(',');
      out.valores = { ra: stats.stat('resist_allomantic'), st: stats.stat('stealth') };
      out.libreDespues = pr.statPointsFree();
      stats.addMod('anillo', 'resist_allomantic', 5);
      out.conAnillo = stats.stat('resist_allomantic');
      stats.addMod('anillo', 'resist_allomantic', 7);
      out.reemplaza = stats.stat('resist_allomantic');
      stats.removeMod('anillo');
      out.sinAnillo = stats.stat('resist_allomantic');
      out.baja = pr.lowerStat('stealth') && pr.statLevel('stealth') === 0;
      out.inexistente = stats.stat('nada') === 0 && !pr.raiseStat('nada');
      for (let i = 0; i < 20; i++) pr.raiseStat('detection');
      out.tope = pr.statLevel('detection');   // solo los 4 libres
      pr.respecStats();
      out.respec = pr.statPointsFree() === pr.statPointsTotal();
      // guardado: lo que se guarda en el navegador vuelve igual
      pr.raiseStat('resist_physical'); pr.raiseStat('resist_physical');
      pr.save();
      out.guardado = JSON.parse(localStorage.getItem('mistvorn.progreso') ?? 'null')?.stats ?? null;
      // NPC: cada tipo con sus stats
      const nums = (n) => n ? n.stats.all() : null;
      out.soldado = nums(g.soldiers?.[0]); out.koloss = nums(g.kolosses?.[0]); out.alomantico = nums(g.allomancers?.[0]);
      // ventana
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' }));
      out.ventana = g.statsWindow.open && g.statsWindow.root.querySelectorAll('.st-row').length;
      g.statsWindow.root.querySelector('[data-up="stealth"]').click();
      out.clic = pr.statLevel('stealth');
      dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      out.cierra = !g.statsWindow.open;
      return out;
    });
    console.log(JSON.stringify(r));
    t('stats: jugador con valores base', r.base.stealth === 10 && r.base.resist_allomantic === 0, JSON.stringify(r.base));
    t('stats: un punto de stat por nivel', r.libre0 === 1 && r.libre5 === 5, `${r.libre0} / ${r.libre5}`);
    t('stats: sube con puntos (2 por punto)', r.sube === 'true,true,true' && r.valores.ra === 4 && r.valores.st === 12 && r.libreDespues === 2, JSON.stringify(r.valores));
    t('stats: el equipo suma y se reemplaza por origen', r.conAnillo === 9 && r.reemplaza === 11 && r.sinAnillo === 4, `${r.conAnillo}/${r.reemplaza}/${r.sinAnillo}`);
    t('stats: baja gratis, ignora los que no existen y respeta el pozo', r.baja && r.inexistente && r.tope === 3, `tope ${r.tope}`);
    t('stats: devolver todos los puntos', r.respec);
    t('stats: se guardan', r.guardado?.resist_physical === 2, JSON.stringify(r.guardado));
    t('stats: cada NPC tiene los suyos', r.soldado?.resist_physical === 10 && r.koloss?.resist_physical >= 35 && r.alomantico?.resist_allomantic >= 25, `${r.soldado?.resist_physical}/${r.koloss?.resist_physical}/${r.alomantico?.resist_allomantic}`);
    t('stats: la ventana (J) muestra los 5 y sube con un clic', r.ventana === 5 && r.clic === 1 && r.cierra, `${r.ventana}/${r.clic}`);
    t('stats: sin errores en la página', lab.errors.length === 0, lab.errors[0] ?? '');
  } finally { await lab.close(); }
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await statsCheck()) ? 0 : 1);
