// El pórtico de las zonas de prueba (world/test-zones.js) se derrumba siguiendo la carga: en pie no se rompe nada;
// después de una bala de cañón al pilar derecho caen ese pilar (a veces queda la hilada soldada al piso), el dintel y lo
// que cargaba. En la W5, solo en su escena, el pilar izquierdo quedaba en pie; acá el dintel al caer se lo lleva: se
// informa, no falla. Es otra estructura en el mismo mundo que las piezas de metal de la W19. Sin WebGPU no hay nada que
// probar y pasa avisándolo. Uso: node tools/structure-check.mjs
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

/** Cuántas piezas de cada papel cayeron más de 30 cm, y cuántas soldaduras se rompieron, tras `n` cuadros más. */
const measure = (page, n) => page.evaluate(async (n) => {
  await window.lab.step(1 / 60, n);
  const s = window.game.portico?.structure;
  if (!s) return null;
  const fell = {};
  s.pieces.forEach((p, i) => {
    if (p.fixed) return;
    fell[p.role] ??= { n: 0, fell: 0 };
    fell[p.role].n++;
    if (p.pos[2] - s.bodies[i].position[1] > 0.3) fell[p.role].fell++;
  });
  return { armed: s.armed, broken: s.broken, fell };
}, n);

export async function structureCheck() {
  const lab = await openLab(), fails = [];
  try {
    const page = await lab.open('?q=low&capture&debug&en=32,41');
    // asentada (armada), y medio segundo después la bala desde el sur, a 1 m del piso, entre el carro y el lingote derecho
    await page.evaluate(async () => { for (let i = 0; i < 600 && window.game.pieces && !(window.game.pieces.armed && window.game.portico.armed); i++) await window.lab.step(1 / 60, 1); });
    const standing = await measure(page, 30);
    if (!standing) { console.log('estructuras: sin WebGPU en este navegador, no se prueba'); return lab.errors.length === 0; }
    await page.evaluate(() => {
      const { portico } = window.game, to = portico.pierRight;
      portico.fire(to.clone().add({ x: 3, y: 0, z: -10 }), to);
    });
    const after = await measure(page, 240);
    const expect = (ok, what) => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${what}`); if (!ok) fails.push(what); };
    const all = (r, role) => r.fell[role].fell === r.fell[role].n;
    expect(standing.armed && standing.broken === 0, `armada y en pie sin romperse nada (${standing.broken} rotas)`);
    expect(Object.values(standing.fell).every((r) => r.fell === 0), 'en pie, nada se cayó');
    expect(after.fell['pier right'].fell >= after.fell['pier right'].n - 1, `el pilar derecho cae (la hilada del pie puede quedar) (${after.fell['pier right'].fell}/${after.fell['pier right'].n})`);
    expect(all(after, 'lintel') && all(after, 'load'), `el dintel y su carga caen (${after.fell.lintel.fell}/${after.fell.lintel.n}, ${after.fell.load.fell}/${after.fell.load.n})`);
    console.log(`info  el pilar izquierdo: ${after.fell['pier left'].fell} de ${after.fell['pier left'].n} piedras cayeron`);
  } finally { await lab.close(); }
  for (const e of lab.errors) console.log(`ERROR en la página: ${e}`);
  return fails.length === 0 && lab.errors.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await structureCheck()) ? 0 : 1);
