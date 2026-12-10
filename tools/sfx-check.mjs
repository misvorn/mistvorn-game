// F12: las grabaciones de las monedas (public/audio/coins/) están todas, con licencia anotada, mono y cortas; y las reglas
// puras dentro de rango (capas de la moneda, niveles, rebote, tope y escalonado, antispam de empujar y tirar).
// Uso: node tools/sfx-check.mjs (no abre navegador).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { COIN_SFX, POWER_SFX, SAMPLES, sampleChoice, sampleKey, coinRecipe, coinSlot, ringFor, gate, retrigger, windFor, WIND } from '../src/audio/sfx.js';
import { castPhase } from '../src/audio/cast-sounds.js';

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
  const info = files.filter((f) => existsSync(`${dir}/${f}`)).map((f) => [f, oggInfo(`${dir}/${f}`)]);
  const long = info.filter(([f, i]) => i.dur < 0.05 || i.dur > (/^(guardshout|whistle)/.test(f) ? 1.2 : f.startsWith('fire') || f.startsWith('punch') ? 0.6 : 0.55));
  t(`grabaciones: mono, 44,1 kHz, de 0,05 a 0,6 s (disparo y puño) o 0,55 s${long.length ? ' — ' + long.map(([f, i]) => `${f} ${i.dur.toFixed(2)}`) : ''}`,
    info.every(([, i]) => i.channels === 1 && i.rate === 44100) && !long.length && Math.max(...info.filter(([f]) => !/^(guardshout|whistle)/.test(f)).map(([, i]) => i.dur)) <= COIN_SFX.SAMPLE_LEN);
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
  const kinds = [['fire', {}], ['fire', { power: 2 }], ['fire', { light: true }], ['stone', { speed: 60, ricochet: true }],
    ['stone', { speed: 3, land: true }], ['metal', { speed: 60 }], ['hit', { speed: 60, strong: true }], ['ricochet', {}],
    ['stone', { speed: 60, spear: true }], ['metal', { speed: 60, spear: true }], ['latch', {}], ['release', {}]];
  const many = kinds.flatMap(([k, o]) => Array.from({ length: 50 }, () => coinRecipe(k, o, rnd)));
  const synth = many.flat().filter((l) => !l.sample), recs = many.flat().filter((l) => l.sample);
  t(`capas sintetizadas: bajo el pasabajos (${COIN_SFX.LOWPASS} Hz)`, synth.every((l) => l.f < COIN_SFX.LOWPASS && l.f2 < COIN_SFX.LOWPASS));
  t('sin el "tiinng" de arcade: ningún tono sintetizado > 2 kHz salvo el rebote que baja en < 150 ms',
    synth.every((l) => l.noise || l.f < 2000 && l.f2 < 2000 || l.f2 < l.f && l.len <= 0.15));
  t('grabaciones: tono ±5 % (la Lanza más grave) y una categoría que existe',
    recs.every((l) => l.sample in SAMPLES && l.rate >= 0.8 * 0.95 && l.rate <= 1.15 * 1.05 && l.len === COIN_SFX.SAMPLE_LEN));
  const has = (k, o, cat) => coinRecipe(k, o, rnd).some((l) => l.sample === cat);
  t('disparo: la moneda grabada sobre el chasquido y el "fiu" sintetizados', (() => {
    const L = coinRecipe('fire', {}, rnd);
    return L.some((l) => l.sample === 'fire') && L.some((l) => l.noise && l.f2 < l.f) && L.some((l) => l.noise && l.f === l.f2);
  })());
  t('piedra y metal: su grabación', has('stone', { speed: 30 }, 'stone') && has('metal', { speed: 30 }, 'metal'));
  t('moneda en cuerpo: la moneda (más baja) y el impacto que confirma, solo grabaciones (sin el seno hueco)', (() => {
    const L = coinRecipe('hit', { speed: 40 }, rnd), c = L.find((l) => l.sample === 'coinbody'), h = L.find((l) => l.sample === 'confirm');
    return L.length === 2 && c && h && c.db < h.db && !L.some((l) => l.sample === 'spill');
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
  t('Lanza al salir: más fuerte y más grave, zumbido corto (no flota), varias monedas juntas y breves', (() => {
    const n = coinRecipe('fire', {}, rnd), h = coinRecipe('fire', { power: 2 }, rnd);
    const zip = (L) => L.find((x) => x.noise && x.f2 < x.f), coinsIn = h.filter((x) => x.sample === 'fire');
    return loud('fire', { power: 2 }) > loud('fire', {}) + 2 && zip(h).len <= zip(n).len && zip(h).len < 0.15
      && Math.min(...h.filter((x) => !x.sample).map((x) => x.f2)) < Math.min(...n.filter((x) => !x.sample).map((x) => x.f2))
      && h.some((x) => x.sample === 'spearfire') && coinsIn.length === 3 && coinsIn.every((x) => x.cut > 0 && x.cut <= 0.2)
      && new Set(coinsIn.map((x) => x.t)).size === 3;
  })());
  t('Lanza al pegar en piedra o metal: el impacto de filo (lo más fuerte), un "shing" agudo, cuerpo apretado (< 60 ms, sin retumbe), la superficie y monedas más rápidas', ['stone', 'metal'].every((k) => {
    const L = coinRecipe(k, { speed: 60, spear: true }, rnd), hit = L.find((l) => l.sample === 'spearhit'), syn = L.filter((l) => !l.sample);
    const spill = L.find((l) => l.sample === 'spill');
    return hit && L.some((l) => l.sample === k) && spill && spill.t > 0 && spill.rate > 1 && spill.cut > 0 && L.every((l) => l === hit || l.db < hit.db + 3)
      && syn.some((l) => l.f >= 4000) && syn.every((l) => l.len <= 0.06 && l.tau * 5 <= 0.06) && !syn.some((l) => !l.noise);
  }));
  t('Lanza en un cuerpo: moneda + confirmación más fuertes (sin bajarles el tono), el impacto de filo y monedas', (() => {
    const L = coinRecipe('hit', { speed: 40, strong: true }, rnd), c = L.find((l) => l.sample === 'confirm');
    return c.rate > 0.94 && L.some((l) => l.sample === 'spearhit' && !l.lp) && L.some((l) => l.sample === 'spill')
      && loud('hit', { speed: 40, strong: true }) > loud('hit', { speed: 40 });
  })());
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
  const casts = metals.flatMap((metal) => phases.map((phase) => [metal, phase, coinRecipe('cast', { metal, phase }, () => 0.5)]));
  t('LF9: los 8 metales suenan en cada momento, ninguno igual a otro, cortos (< 1 s) y por debajo del golpe del puño', casts.every(([, , L]) => L.length && L.every((l) => l.t + l.len < 1 && l.db < -9))
    && new Set(metals.map((m) => JSON.stringify(coinRecipe('cast', { metal: m, phase: 'hit' }, () => 0.5)))).size === 8);
  t('LF9: sin tonos chillones (ninguno sintetizado pasa de 2 kHz)', casts.every(([, , L]) => L.every((l) => l.sample || l.noise || Math.max(l.f, l.f2) < 2000)));
  t('LF9: el que sale al tocarlo suena una vez; el que tarda, al empezar y al salir; el sostenido, también al terminar', (() => {
    const s = {}, at = (e, id, x) => castPhase(s, e, id, x);
    const tap = [at('cast:hit', 'tin_mark', 10), at('cast:start', 'tin_mark', 10), at('cast:end', 'tin_mark', 10)];
    const slow = [at('cast:start', 'zinc_discord', 20), at('cast:hit', 'zinc_discord', 23), at('cast:end', 'zinc_discord', 23)];
    return tap.join() === 'hit,,' && slow.join() === 'start,hit,end' && at('cast:hit', 'steel_combat_coin', 30) === null && at('impact', 'pewter_charge', 30) === null && at('impact', 'iron_claw', 30) === 'impact';
  })());
  t('LF3: la alarma: el soldado grita, el Ojo y el Buscador silban', has('alarm', {}, 'guardshout') && has('alarm', { high: true }, 'whistle'));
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
