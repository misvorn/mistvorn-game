// F39: the data of the challenges and the ghost, without a browser. Usage: node tools/challenges-check.mjs (npm run desafios).
// With --jugar it also plays them in the game (the bot of levels-check): each one starts neither won nor lost, can be won, and starting
// again takes less than RULES.RETRY. The bot jumps to its enemies, so its times are a floor for a person's, not a reference.
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import { createRecorder, ghostAt, LONGEST } from '../src/levels/ghost.js';

/** A level.S with these events and nothing else. */
const fake = (log = [], more = {}) => {
  const all = (type, ok = () => true) => log.filter((e) => e.type === type && ok(e));
  return { log, mem: {}, foes: [], time: 10, unseen: true, goals: {}, ctl: { onFloor: true, position: { y: 5 } }, reached: () => false,
    all, n: (type, ok) => all(type, ok).length, ...more };
};

export async function challengesCheck() {
  let fails = 0;
  // (through vite: metals.js brings JSON that node alone does not import)
  globalThis.location ??= { search: '', href: 'http://localhost/' };
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
  const { CHALLENGES, MEDALS, lost, medal, stationOf, won } = await vite.ssrLoadModule('/src/levels/challenges.js');
  await vite.close();
  const t = (name, ok) => { console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}`); if (!ok) fails++; };
  t('uno por metal, 8', CHALLENGES.length === 8 && new Set(CHALLENGES.map((c) => c.metal)).size === 8);
  for (const c of CHALLENGES) {
    const st = stationOf(c);
    t(`${c.id}: estación, objetivo y tiempos`, !!st?.skill && st.goals.length === 2 && c.times.length === 3 && c.times[0] < c.times[1] && c.times[1] < c.times[2]
      && !!c.lose === !!c.why);
    t(`${c.id}: al empezar ni ganado ni perdido`, !won(c, fake()) && !lost(c, fake()));
  }
  const by = (id) => CHALLENGES.find((c) => c.id === `metal-${id}`);
  t('medallas', medal(by('acero'), 6) === MEDALS[0] && medal(by('acero'), 6.1) === 'plata' && medal(by('acero'), 20) === 'bronce' && medal(by('acero'), 21) === null);
  const npc = (kind) => ({ kind }), impact = (at) => ({ type: 'impact', id: 'pewter_charge', t: at, npc: {} }), cast = { type: 'cast', id: 'pewter_charge', t: 5 };
  t('peltre: dos no alcanzan, tres sí', lost(by('peltre'), fake([cast, impact(5.1), impact(5.2)])) && won(by('peltre'), fake([cast, impact(5.1), impact(5.2), impact(5.3)])));
  t('peltre: recién embestido todavía no perdió', !lost(by('peltre'), fake([cast], { time: 5.5 })));
  t('hierro: el piso pierde', lost(by('hierro'), fake([], { ctl: { onFloor: true, position: { y: 0 } } })));
  t('estaño: que la vean pierde', lost(by('estano'), fake([], { unseen: false })));
  t('cinc: a uno pierde, a tres gana', lost(by('cinc'), fake([{ type: 'contagion', count: 1, t: 2 }])) && won(by('cinc'), fake([{ type: 'contagion', count: 3, t: 2 }])));
  t('latón: matar pierde, rendir a dos gana', lost(by('laton'), fake([], { foes: [{ down: true }, {}] })) && won(by('laton'), fake([], { foes: [{ surrendered: true, down: true }, { surrendered: true }] })));
  t('cobre: aturdir a uno pierde, a dos gana', lost(by('cobre'), fake([{ type: 'decoyBlast', t: 3 }], { mem: { blasts: 1, caught: 1 } })) && won(by('cobre'), fake([{ type: 'decoyBlast', t: 3 }], { mem: { blasts: 1, caught: 2 } })));
  const pulse = { type: 'pulseCount', t: 1 }, blow = (kind) => ({ type: 'hit', mine: true, npc: npc(kind), t: 3 });
  t('bronce: otro primero pierde, el Nacido gana', lost(by('bronce'), fake([pulse, blow('ojo'), blow('nacido')])) && won(by('bronce'), fake([pulse, blow('nacido')])));
  const foes = stationOf(by('bronce')).foes, mix = by('bronce').foes(foes, () => 0);
  t('bronce: cambian de lugar y no falta ninguno', mix.map((f) => f.kind).join() === foes.map((f) => f.kind).join() && mix.some((f, i) => f.at !== foes[i].at)
    && new Set(mix.map((f) => f.at.join())).size === foes.length && foes[0].at[0] === -12);

  const run = createRecorder();
  for (let i = 0; i <= 120; i++) run.add(i / 60, { x: i / 60 * 6, y: 1, z: 0 }, i < 60 ? 3.1 : -3.1);
  const g = ghostAt(run.data, 0.55);
  t('fantasma: sigue el recorrido', Math.abs(g.x - 3.3) < 0.15 && g.y === 1);
  t('fantasma: gira por el lado corto', Math.abs(Math.cos(ghostAt(run.data, 0.95).yaw) + 1) < 0.01);
  t('fantasma: termina', ghostAt(run.data, 9) === null && ghostAt([], 0) === null);
  const long = createRecorder(); for (let s = 0; s < LONGEST + 30; s += 1 / 60) long.add(s, { x: -144.25, y: 12.5, z: -144.25 }, -3.1, 1);
  const kb = JSON.stringify(long.data).length / 1024;
  t(`fantasma: el más largo pesa ${kb.toFixed(0)} kB`, kb < 40);
  return fails === 0;
}

export async function playChallenges() {
  const { openLab } = await import('./lab.mjs'), { setup } = await import('./levels-check.mjs');
  const lab = await openLab({ width: 1280, height: 720 });
  // (from the sources, not from dist: the game does not import challenges.js yet and the page has to)
  const vite = await createServer({ server: { port: 0, ws: false, hmr: false }, logLevel: 'error' }); await vite.listen();
  const base = vite.resolvedUrls.local[0];
  let fails = 0;
  try {
    const page = await lab.open('?capture&debug');
    for (const id of ['acero', 'hierro', 'peltre', 'estano', 'cinc', 'laton', 'cobre', 'bronce']) {
      await page.goto(`${base}?capture&debug&sala=metal-${id}&poder=min`); await page.waitForFunction(() => window.lab && window.game?.stage, null, { timeout: 120_000 });
      await page.evaluate(setup);
      const r = await page.evaluate(async (id) => {
        const { findChallenge, won, lost, RULES, stationOf } = await import('/src/levels/challenges.js');
        const { stage } = window.game, h = window.h, c = findChallenge(id), out = { tries: 0, why: c.why, times: c.times, retry: RULES.RETRY + 0, fade: RULES.FADE };
        const step = window.lab.step, st = stationOf(c), placed = st.foes; let end = null, from = 0;
        if (c.foes) st.foes = c.foes(placed);
        window.lab.step = async (...a) => { const x = await step(...a); end ??= won(c, stage.S) ? { how: 'won', at: stage.S.time - from } : lost(c, stage.S) ? { how: 'lost', at: stage.S.time - from } : null; return x; };
        // standing still for a second: nothing is over
        stage.go(c.station); await h.wait(60); out.idle = end?.how ?? 'ok';
        const all = [];
        for (; out.tries < 6 && end?.how !== 'won'; out.tries++) {
          end = null; stage.go(c.station); await h.wait(20); end = null; from = stage.S.time;
          try { await window.play[st.skill](); } catch (e) { out.error = e.message; }
          await h.wait(3); all.push(end ? `${end.how} ${end.at.toFixed(1)}` : `${'sin terminar'}`);
        }
        out.all = all; out.end = end;
        // starting again: the call and its first frame, drawn
        out.ms = []; for (let i = 0; i < 8; i++) { const t = performance.now(); stage.restart(); await step(1 / 60, 1); await new Promise(requestAnimationFrame); out.ms.push(Math.round(performance.now() - t)); }
        st.foes = placed;
        return out;
      }, `metal-${id}`);
      const slow = Math.max(...r.ms) / 1000 + r.fade, ok = r.idle === 'ok' && r.end?.how === 'won' && slow < r.retry && !r.error;
      if (!ok) fails++;
      console.log(`${ok ? 'OK   ' : 'FALLA'} ${id}: quieta ${r.idle}; ${r.all.join(', ')} (oro ${r.times[0]} s); reiniciar ${Math.min(...r.ms)}-${Math.max(...r.ms)} ms${r.error ? `; ERROR ${r.error}` : ''}`);
    }
    for (const e of new Set(lab.errors)) if (!/vite|websocket/i.test(e)) console.log(`  aviso, error en la página: ${e}`);
  } finally { await vite.close(); await lab.close(); }
  return fails === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = await challengesCheck(), play = process.argv.includes('--jugar') ? await playChallenges() : true;
  process.exit(data && play ? 0 : 1);
}
