// El grupo (L74): en solo es el jugador; los domados son aliados; el daño en área no los toca; los compañeros se suman y
// se sacan. Uso: node tools/party-check.mjs (después de npm run build).
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

export async function partyCheck() {
  const fails = [], t = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${info ? ` (${info})` : ''}`); if (!ok) fails.push(name); };
  const lab = await openLab();
  try {
    const page = await lab.open('?q=low&capture&debug&soldados=2');
    const r = await page.evaluate(async () => {
      const g = window.game, { party, player, soldiers } = g, [A, B] = soldiers, out = {}, step = (n) => window.lab.step(1 / 60, n);
      const here = player.ctl.position;
      A.position.copy(here).add({ x: 3, y: 0, z: 0 }); B.position.copy(here).add({ x: 30, y: 0, z: 0 });
      out.solo = party.members().map((m) => m.kind);
      out.cerca = party.near(here, 5).length;
      A.tame(30, { position: here }); await step(2);
      out.conAliado = party.members().map((m) => m.kind);
      out.aliadoCerca = party.near(here, 5).map((m) => m.kind);
      out.aliadoLejos = party.near(here, 5).some((m) => m.ref === B);
      out.esMiembro = [party.isMember(player), party.isMember(A), party.isMember(B)];
      out.enemigos = party.foes(soldiers).length;
      out.enemigoEsB = party.foes(soldiers)[0] === B;
      A.untame(); await step(2);
      // un compañero (jugador remoto) se suma y se saca
      const pos = here.clone().add({ x: 0, y: 0, z: 4 });
      party.add({ id: 'amigo', position: pos });
      out.compa = party.members().map((m) => m.kind);
      out.compaCerca = party.near(here, 5).length;
      party.remove('amigo');
      out.vuelveSolo = party.members().map((m) => m.kind);
      // el panel de pruebas (º → Enemigos): hacer aliado al más cercano y ver el grupo
      const tp = g.testPanel; tp.toggle(true);
      [...tp.root.querySelectorAll('.tp-tabs button')].find((b) => b.textContent === 'Enemigos')?.click();
      A.position.copy(here).add({ x: 2, y: 0, z: 0 }); B.position.copy(here).add({ x: 40, y: 0, z: 0 });
      [...tp.root.querySelectorAll('button')].find((b) => b.textContent.startsWith('Hacer aliado'))?.click();
      await step(2); tp.toggle(false); tp.toggle(true);
      out.panel = [A.tamed, tp.root.textContent.includes('Miembros del grupo: 2 (vos, aliado)')];
      return out;
    });
    console.log(JSON.stringify(r));
    t('solo: el grupo es el jugador', JSON.stringify(r.solo) === '["player"]' && r.cerca === 1);
    t('un domado es aliado y entra en el grupo', JSON.stringify(r.conAliado) === '["player","ally"]' && JSON.stringify(r.aliadoCerca) === '["player","ally"]');
    t('near respeta la distancia y no mete a los enemigos', !r.aliadoLejos);
    t('isMember: el jugador y el aliado sí; el enemigo no', JSON.stringify(r.esMiembro) === '[true,true,false]');
    t('foes saca al aliado: el daño en área solo va a enemigos', r.enemigos === 1 && r.enemigoEsB);
    t('un compañero se suma y se saca', JSON.stringify(r.compa) === '["player","mate"]' && r.compaCerca === 2);
    t('sin domado, vuelve a ser solo el jugador', JSON.stringify(r.vuelveSolo) === '["player"]');
    t('el panel de pruebas hace aliado al más cercano y muestra el grupo', r.panel[0] && r.panel[1], r.panel);
    for (const e of lab.errors) t('sin errores en la página', false, e);
  } finally { await lab.close(); }
  console.log(`grupo (party): ${fails.length ? `${fails.length} fallas` : 'OK'}`);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await partyCheck()) ? 0 : 1);
