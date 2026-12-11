// F12: las grabaciones de las monedas (public/audio/coins/) están todas, con licencia anotada, mono y cortas; y las reglas
// puras dentro de rango (capas de la moneda, niveles, rebote, tope y escalonado, antispam de empujar y tirar).
// Uso: node tools/sfx-check.mjs (no abre navegador).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { COIN_SFX, POWER_SFX, SAMPLES, sampleChoice, sampleKey, coinRecipe, coinSlot, ringFor, gate, retrigger, windFor, WIND, STEPS } from '../src/audio/sfx.js';
import { NOTES, MOTIFS } from '../src/audio/notes.js';
import { castPhase } from '../src/audio/cast-sounds.js';
import { createGait } from '../src/audio/footsteps.js';

/** Duración (s) y canales de un Ogg Vorbis: el granule de la última página sobre la frecuencia del encabezado. */
function oggInfo(file) {
  const b = readFileSync(file), id = b.indexOf('\x01vorbis');
  const last = b.lastIndexOf('OggS');
  return { channels: b[id + 11], rate: b.readUInt32LE(id + 12), dur: Number(b.readBigInt64LE(last + 6)) / b.readUInt32LE(id + 12) };
}

export async function sfxCheck() {
  const fails = [];
  const t = (name, ok) => { console.log(`${ok ? '  ok   ' : '  falla'} ${name}`); if (!ok) fails.push(name); };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // --- las grabaciones ---
  const dir = 'public/audio/coins', lic = readFileSync('public/audio/LICENCIAS.md', 'utf8').split('\n');
  const files = Object.entries(SAMPLES).flatMap(([cat, s]) => Object.keys(s.opts).filter((n) => !['sint', 'ninguno', 'apagada'].includes(n)).map((n) => `${cat}/${n}.ogg`));
  t(`grabaciones: están las ${files.length}`, files.every((f) => existsSync(`${dir}/${f}`)));
  const onDisk = readdirSync(dir).flatMap((c) => readdirSync(`${dir}/${c}`).map((f) => `${c}/${f}`));
  t('grabaciones: ninguna suelta sin usar', onDisk.every((f) => files.includes(f)));
  t('grabaciones: cada una en LICENCIAS.md con su id de freesound y CC0',
    files.every((f) => lic.some((l) => l.includes(`coins/${f}`) && /freesound\.org\/people\/[^/]+\/sounds\/\d+/.test(l) && /\| CC0 \|$/.test(l))));
  const LONG = /^(guardshout|horn|shotgun)/;   // (LF3, LF5: no son de moneda)
  const info = files.filter((f) => existsSync(`${dir}/${f}`)).map((f) => [f, oggInfo(`${dir}/${f}`)]);
  const long = info.filter(([f, i]) => i.dur < 0.05 || i.dur > (LONG.test(f) ? 2.7 : f.startsWith('fire') || f.startsWith('punch') ? 0.6 : 0.55));
  t(`grabaciones: mono, 44,1 kHz, de 0,05 a 0,6 s (disparo y puño) o 0,55 s${long.length ? ' — ' + long.map(([f, i]) => `${f} ${i.dur.toFixed(2)}`) : ''}`,
    info.every(([, i]) => i.channels === 1 && i.rate === 44100) && !long.length && Math.max(...info.filter(([f]) => !LONG.test(f)).map(([, i]) => i.dur)) <= COIN_SFX.SAMPLE_LEN);
  t('grabaciones: al menos 3 por categoría y la de fábrica existe',
    Object.values(SAMPLES).every((s) => Object.keys(s.opts).length >= 3 && s.def in s.opts));
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const def = sampleChoice('punch');
  store['mistvorn.sfx.body'] = 'ropa'; const old = sampleChoice('punch');   // (lo elegido cuando el puño se llamaba "cuerpo")
  store['mistvorn.sfx.punch'] = 'pesado'; const chosen = sampleChoice('punch');
  store['mistvorn.sfx.punch'] = 'no-existe'; const bad = sampleChoice('punch');
  store['mistvorn.sfx.stone'] = 'mpt'; store['mistvorn.sfx.coinbody'] = 'apagada'; const dull = sampleKey('coinbody');
  store['mistvorn.sfx.swing'] = 'ninguno'; const none = sampleKey('swing');
  delete globalThis.localStorage;
  t('elegir: lo guardado si es válido, si no la de fábrica; el puño hereda lo elegido en "cuerpo"',
    def === SAMPLES.punch.def && old === 'ropa' && chosen === 'pesado' && bad === SAMPLES.punch.def);
  t('elegir: la moneda en cuerpo "apagada" es la de piedra elegida; "ninguno" no suena', dull === 'stone/mpt' && none === null);

  // --- las recetas ---
  const kinds = [['fire', {}], ['fire', { light: true }], ['stone', { speed: 60, ricochet: true }],
    ['stone', { speed: 3, land: true }], ['metal', { speed: 60 }], ['hit', { speed: 60 }], ['ricochet', {}],
    ['latch', {}], ['release', {}]];
  const many = kinds.flatMap(([k, o]) => Array.from({ length: 50 }, () => coinRecipe(k, o, rnd)));
  const synth = many.flat().filter((l) => !l.sample), recs = many.flat().filter((l) => l.sample);
  t(`capas sintetizadas: bajo el pasabajos (${COIN_SFX.LOWPASS} Hz)`, synth.every((l) => l.f < COIN_SFX.LOWPASS && l.f2 < COIN_SFX.LOWPASS));
  t('sin el "tiinng" de arcade: ningún tono sintetizado > 2 kHz salvo el rebote que baja en < 150 ms',
    synth.every((l) => l.noise || l.f < 2000 && l.f2 < 2000 || l.f2 < l.f && l.len <= 0.15));
  t('grabaciones: tono ±5 % y una categoría que existe',
    recs.every((l) => l.sample in SAMPLES && l.rate >= 0.8 * 0.95 && l.rate <= 1.15 * 1.05 && l.len === COIN_SFX.SAMPLE_LEN));
  const has = (k, o, cat) => coinRecipe(k, o, rnd).some((l) => l.sample === cat);
  t('disparo: la moneda grabada sobre el chasquido y el "fiu" sintetizados', (() => {
    const L = coinRecipe('fire', {}, rnd);
    return L.some((l) => l.sample === 'fire') && L.some((l) => l.noise && l.f2 < l.f) && L.some((l) => l.noise && l.f === l.f2);
  })());
  t('piedra y metal: su grabación', has('stone', { speed: 30 }, 'stone') && has('metal', { speed: 30 }, 'metal'));
  t('moneda en cuerpo: la moneda (más baja) y el impacto que confirma, solo grabaciones (sin el seno hueco)', (() => {
    const L = coinRecipe('hit', { speed: 40 }, rnd), c = L.find((l) => l.sample === 'coinbody'), h = L.find((l) => l.sample === 'confirm');
    return L.length === 2 && c && h && c.db < h.db;
  })());
  t('puño: su grabación; crítico o remate más grave y fuerte; contra la guardia apagado y más bajo', (() => {
    const p = (o) => coinRecipe('punch', o, rnd)[0], n = p({}), c = p({ crit: true }), f = p({ finisher: true }), g = p({ guarded: true });
    const avg = (o) => Array.from({ length: 40 }, () => p(o).db).reduce((x, y) => x + y) / 40;   // (el volumen varía al azar)
    return n.sample === 'punch' && c.rate < 0.95 && f.rate < 0.95 && avg({ crit: true }) > avg({}) + 1.5 && g.lp === COIN_SFX.GUARD_LOWPASS
      && avg({ guarded: true }) < avg({}) - 4;
  })());
  t('F32: golpe de peltre o acero: el puño más grave con el golpe; el pop: chasquido, golpe grave y soplo, sin grabación', (() => {
    const b0 = coinRecipe('blow', { weight: 0 }, rnd), b1 = coinRecipe('blow', { weight: 1 }, rnd), pop = coinRecipe('pop', {}, rnd);
    return b0[0].sample === 'punch' && b1[0].rate < b0[0].rate && pop.length === 3 && pop.every((l) => !l.sample) && pop.some((l) => !l.noise && l.f < 200);
  })());
  t('F32: el clang de una guardia: metálico (tonos agudos, cortos), más fuerte en el parry', (() => {
    const c = coinRecipe('clang', {}, rnd), pa = coinRecipe('clang', { parry: true }, rnd);
    return c.filter((l) => !l.noise && l.f > 700).length === 3 && c.every((l) => l.len <= 0.25) && Math.max(...pa.map((l) => l.db)) > Math.max(...c.map((l) => l.db));
  })());
  t('aire del puño: su grabación, bajo', coinRecipe('swing', {}, rnd).every((l) => l.sample === 'swing' && l.db < -15));
  const ring = { last: -9, fat: 0, burstAt: -9, burst: 0 }, rep10 = Array.from({ length: 10 }, (_, i) => ringFor(ring, 30 + i * 0.1));
  t('moneda del disparo repetida: baja de a poco hasta -6 dB y vuelve tras 1 s quieto',
    rep10[0] === 0 && rep10.every((d, i) => !i || d <= rep10[i - 1]) && Math.min(...rep10) === -6 && ringFor(ring, 33) === 0);
  const burst = Array.from({ length: 40 }, () => ringFor(ring, 40, true)).filter((d) => d != null);
  t('moneda en la Ráfaga: a lo sumo 3 y bajas', burst.length === 3 && burst.every((d) => d <= -10));
  t('Ráfaga sin moneda (ring null): solo las capas sintetizadas', coinRecipe('fire', { light: true, ring: null }, rnd).every((l) => !l.sample));
  const loud = (k, o) => Math.max(...Array.from({ length: 30 }, () => Math.max(...coinRecipe(k, o, rnd).map((l) => l.db))));
  t('niveles: cuerpo > disparo > piedra', loud('hit', { speed: 40 }) > loud('fire', {}) && loud('fire', {}) > loud('stone', { speed: 40, ricochet: false }));
  t('Ráfaga más liviana que el disparo', loud('fire', { light: true, ring: -10 }) < loud('fire', {}) && coinRecipe('fire', { light: true }, rnd).length < coinRecipe('fire', {}, rnd).length);
  t('balanceo: el enganche es un lazo grabado que termina en metal (después), los dos bajos; la suelta, metal y "fwip" más bajos', (() => {
    const L = coinRecipe('latch', {}, rnd), r = coinRecipe('release', {}, rnd), lasso = L.find((l) => l.sample === 'lasso'), metal = L.find((l) => l.sample === 'swingmetal');
    return L.length === 2 && lasso && metal && metal.t > lasso.t && L.every((l) => l.db <= -20) && loud('latch', {}) < loud('fire', {}) - 6
      && r.every((l) => l.db < -27) && r.some((l) => l.sample === 'swingmetal' && l.cut > 0);
  })());
  t('balanceo: cada enganche suena; solo se callan los repetidos a menos de 80 ms', (() => {
    const g = { last: -9 };
    return [0, 0.03, 0.09, 0.2, 0.25, 1].map((x) => retrigger(g, 60 + x)).join() === 'true,false,true,true,false,true';
  })());
  t('balanceo: el viento sube con la velocidad (máximo abajo del arco), callado quieto y nunca fuerte', (() => {
    const w = [0, 3, 6, 10, 14, 18, 30].map(windFor);
    return w[0].db === -Infinity && w[1].db === -Infinity && w.slice(2).every((x, i) => x.db >= w[i + 1].db && x.f >= w[i + 1].f)
      && Math.max(...w.map((x) => x.db)) <= WIND.DB && w[6].f > w[2].f;
  })());
  const ric = (sp) => Array.from({ length: 400 }, () => coinRecipe('stone', { speed: sp }, rnd).some((l) => !l.noise && !l.sample && l.f > 2000 && l.f2 < l.f * 0.7)).filter(Boolean).length / 400;
  t('rebote: ~30 % a media velocidad, más si va rápida', Math.abs(ric(25) - 0.3) < 0.08 && ric(60) > ric(25));
  t('rebote grabado (ricRec): la grabación en lugar del sintetizado', (() => {
    const L = coinRecipe('stone', { speed: 60, ricochet: true, ricRec: true }, rnd);
    return L.some((l) => l.sample === 'ricochet') && !L.some((l) => !l.sample && !l.noise);
  })());
  const metals = ['steel', 'iron', 'pewter', 'tin', 'zinc', 'brass', 'copper', 'bronze'], phases = ['start', 'hit', 'end', 'impact'];
  const notes = Object.keys(NOTES);
  t('LF9: están las notas, cortas, mono y anotadas en LICENCIAS.md', notes.every((n) => {
    const i = oggInfo(`public/audio/notes/${n}.ogg`);
    return i.channels === 1 && i.rate === 44100 && i.dur <= 2.7 && lic.some((l) => l.includes(`notes/${n}.ogg`) && /\| CC0 \|$/.test(l));
  }) && readdirSync('public/audio/notes').length === notes.length);
  const casts = [...metals.flatMap((metal) => phases.map((phase) => ({ metal, phase }))), ...Object.keys(MOTIFS).map((skill) => ({ metal: skill.split('_')[0], skill, phase: 'hit' }))]
    .map((o) => [o, coinRecipe('cast', o, rnd)]);
  t('LF9: cada metal suena en cada momento, cada habilidad con su motivo, más bajo que un golpe', casts.every(([, L]) => L.length && L.every((l) => l.note in NOTES && l.db < -7))
    && new Set(Object.keys(MOTIFS).map((skill) => JSON.stringify(coinRecipe('cast', { metal: skill.split('_')[0], skill }, rnd)))).size === Object.keys(MOTIFS).length);
  t('LF9: todas las notas en la misma escala (re menor pentatónica), afinadas y poco estiradas', casts.every(([, L]) => L.every((l) => {
    const midi = 69 + 12 * Math.log2(NOTES[l.note] * l.rate / 440);
    return Math.abs(midi - Math.round(midi)) < 0.02 && [2, 5, 7, 9, 0].includes(Math.round(midi) % 12) && l.rate > 0.5 && l.rate < 2.1;
  })));
  t('LF9: el que sale al tocarlo suena una vez; el que tarda, al empezar y al salir; el sostenido, también al terminar', (() => {
    const s = {}, at = (e, id, x) => castPhase(s, e, id, x);
    const tap = [at('cast:hit', 'tin_mark', 10), at('cast:start', 'tin_mark', 10), at('cast:end', 'tin_mark', 10)];
    const slow = [at('cast:start', 'zinc_discord', 20), at('cast:hit', 'zinc_discord', 23), at('cast:end', 'zinc_discord', 23)];
    return tap.join() === 'hit,,' && slow.join() === 'start,hit,end' && at('cast:hit', 'steel_combat_coin', 30) === null && at('impact', 'pewter_charge', 30) === null && at('impact', 'iron_claw', 30) === 'impact';
  })());
  t('LF3: la alarma: el soldado grita y el Ojo y el Buscador tocan el cuerno, más bajo; nunca los dos juntos', has('alarm', {}, 'guardshout') && !has('alarm', {}, 'horn') && has('alarm', { horn: true }, 'horn') && !has('alarm', { horn: true }, 'guardshout')
    && loud('alarm', { horn: true }) < loud('alarm', {}) - 8);
  t('LF5: el Escopetazo: monedas y campanitas de acero por encima del tiro, que va apagado; al pegar no suenan balas', (() => {
    const L = coinRecipe('shotgun', {}, rnd), coins = L.filter((l) => existsSync(`${dir}/${l.sample}.ogg`)), shot = L.find((l) => l.sample === 'shotgun');
    return coins.length === 5 && shot.lp < 600 && Math.max(...coins.map((l) => l.db)) > shot.db && L.filter((l) => l.note).length === 4 && loud('shotgun', {}) > loud('hit', { speed: 60 }) && !has('hit', { pellet: true }, 'confirm');
  })());
  const stepFiles = Object.entries(STEPS).flatMap(([c, n]) => Array.from({ length: n }, (_, i) => `${c}${i + 1}.ogg`));
  t('F34: cada pisada, aterrizaje y roce tiene su grabación, con su licencia CC0 anotada', stepFiles.every((f) => existsSync(`public/audio/steps/${f}`))
    && readdirSync('public/audio/steps').length === stepFiles.length && Object.keys(STEPS).every((c) => lic.some((l) => l.includes(`steps/${c}1.ogg`) && /\| CC0 \|$/.test(l))));
  t('F34: un pie suena al bajar, una vez por paso, y no en el aire', (() => {
    let n = 0; const g = createGait(() => n++), walk = (k, floor) => { for (let i = 0; i < 60 * k; i++) g.update([0.1 + 0.12 * Math.max(Math.sin(i / 60 * Math.PI * 2), 0), 0.1 + 0.12 * Math.max(-Math.sin(i / 60 * Math.PI * 2), 0)], floor); };
    walk(5, true); const ground = n; walk(5, false);
    return ground === 10 && n === ground;
  })());
  t('F34: un poder que alcanza a varios a la vez suena una sola vez', (() => { const c = {}; return castPhase(c, 'impact', 'tin_trail', 5) === 'impact' && castPhase(c, 'impact', 'tin_trail', 5) === null && castPhase(c, 'impact', 'tin_trail', 6) === 'impact'; })());
  const a1 = coinRecipe('fire', {}, rnd)[0].f, a2 = coinRecipe('fire', {}, rnd)[0].f;
  t('cada disparo un poco distinto', a1 !== a2);

  const s = { ends: [], last: -1 }, starts = [];
  for (let i = 0; i < 40; i++) { const at = coinSlot(s, 10, 0.4, rnd); if (at != null) starts.push(at); }
  t(`Ráfaga: de 40 suenan ${starts.length} (tope ${COIN_SFX.VOICES}), escalonadas en < ${COIN_SFX.LATE} s`,
    starts.length === COIN_SFX.VOICES && starts.every((x, i) => !i || x - starts[i - 1] >= COIN_SFX.STAGGER[0]) && starts.at(-1) - 10 <= COIN_SFX.LATE);
  t('Ráfaga: pasado el sonido hay lugar otra vez', coinSlot(s, 11, 0.4, rnd) === 11);
  const hs = { ends: [], last: -1 }, hits = Array.from({ length: 40 }, () => coinSlot(hs, 50, 0.3, rnd, COIN_SFX.HIT_VOICES)).filter((x) => x != null);
  t(`Ráfaga contra muchos cuerpos: a lo sumo ${COIN_SFX.HIT_VOICES} impactos a la vez`, hits.length === COIN_SFX.HIT_VOICES && COIN_SFX.HIT_VOICES <= 4);

  const b = { ends: [], last: -9, fat: 0 }, played = [];
  for (let i = 0; i < 10; i++) { const d = gate(b, 20 + i * 0.1); if (d != null) played.push(d); }
  t(`empujar ×10 en 1 s: suenan ${played.length} y van bajando hasta ${POWER_SFX.FLOOR_DB} dB`,
    played.length <= 6 && played[0] === 0 && played.every((d, i) => !i || d <= played[i - 1]) && Math.min(...played) >= POWER_SFX.FLOOR_DB);
  t('empujar: tras 1 s quieto vuelve al volumen pleno', gate(b, 23) === 0);
  return fails.length === 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit((await sfxCheck()) ? 0 : 1);
