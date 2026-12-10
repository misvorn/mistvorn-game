// F12: sonidos con WebAudio. sfx.play('coin_stone', pos, { speed }) suena en 3D si hay posición (relativa a la cámara,
// que sfx.update(camera) pasa cada cuadro) o en 2D si no. El contexto nace en el primer gesto del usuario (los navegadores
// no dejan antes) y ahí se bajan las grabaciones. Todo pasa por un compresor: apilar sonidos nunca sube de golpe.
// Las monedas son un ataque (el disparo del acero): grabaciones reales (CC0, public/audio/LICENCIAS.md) sobre capas
// sintetizadas. De cada categoría hay varias grabaciones; la que suena se elige en ?sonidos (localStorage).
//   coin_fire    sale disparada: chasquido y "fiu" sintetizados + la moneda grabada ({ power } > 1: la Lanza; { light }: la Ráfaga)
//   coin_stone   contra piedra o piso: el golpe grabado y a veces un rebote ({ speed }; { land } lenta: un toque bajo)
//   coin_metal   contra metal: el golpe grabado
//   coin_hit     contra un cuerpo: el golpe de la moneda + un impacto que confirma el golpe ({ strong }: la Lanza)
//   latch / release   el balanceo engancha un ancla (lazo + metal) / la suelta; sfx.wind(velocidad) el viento mientras cuelga
//   punch / swing   el puño (cuerpo a cuerpo): el golpe grabado ({ crit, finisher }: más pesado; { guarded }: apagado) / el aire
//   steel_push / iron_pull   empujar / tirar: un "thum" grave que baja / un "uum" que sube, suaves y con antispam
//   blow / pop   F32: un golpe que no es el puño ni una moneda (peltre, acero): el puño más grave ({ weight } 0 a 1) / el
//                que muere revienta: un chasquido seco, un golpe grave y un soplo (sintetizados)
//   clang        F32: un golpe contra una guardia (la del soldado o la tuya): metal contra metal, corto ({ parry }: más fuerte)
//   alarm        LF3: el grito de un soldado que te vio, o ({ high: true }) el silbido de un Ojo o un Buscador
//   cast         LF9: una habilidad, según su metal y el momento ({ metal, phase: start|hit|end|impact, delay }); cast-sounds.js
// Las funciones puras (coinRecipe, coinSlot, ringFor, gate) las prueba tools/sfx-check.mjs sin navegador.
import * as THREE from 'three';

const KEY = 'volumenSfx';
/** Volumen de efectos: 0 a 1 (Escape → Opciones). */
export const sfxSettings = {
  get volume() { const v = Number(localStorage.getItem(KEY) ?? 1); return Number.isFinite(v) ? v : 1; },
  set volume(v) { localStorage.setItem(KEY, String(v)); },
};

const lerp = ([a, b], k) => a + (b - a) * k;
const db = (d) => 10 ** (d / 20);

// --- las grabaciones: public/audio/coins/<categoría>/<nombre>.ogg (recortadas, mono, pico a -3 dBFS) ---
/** Por categoría, la que suena si no se eligió otra (def) y las opciones (nombre → descripción). 'sint': la sintetizada. */
export const SAMPLES = {
  fire: { def: 'elboss', opts: { elboss: 'moneda tirada con el pulgar, ping corto', eric: 'moneda tirada, anillo más largo',
    sojan: 'moneda chica (dime), más grave', ssierra: 'moneda tirada, anillo agudo', simosco: 'solo el golpe del pulgar, sin anillo' } },
  stone: { def: 'casquillo', opts: { casquillo: 'casquillo de bala contra cemento', sethlind: 'moneda contra el piso y un rebote',
    mpt: 'moneda contra el piso, seca', abstrakt: 'moneda que cae y repiquetea', sokorelos: 'moneda contra cemento, aguda' } },
  metal: { def: 'bala1', opts: { bala1: 'bala contra chapa', bala2: 'bala contra chapa, más corta', moneda: 'moneda contra metal, con anillo',
    tuerer: 'moneda contra metal, seca', sebas: 'moneda que cae sobre metal, grave' } },
  coinbody: { def: 'madera', opts: { madera: 'moneda contra madera, seca y corta', mesa: 'moneda contra una mesa', mesa2: 'moneda contra una mesa, otra',
    apagada: 'la de piedra elegida, apagada y cortada' } },
  confirm: { def: 'bala1', opts: { bala1: 'bala que entra en carne', bala2: 'bala que entra en carne, otra', flecha: 'flecha que se clava',
    melon: 'flecha en un melón con blanco', saco: 'golpe a una bolsa de boxeo' } },
  punch: { def: 'patada', opts: { patada: 'patada al cuerpo, con peso', punetazo: 'puñetazo con crujido', golpe: 'golpe al cuerpo, corto',
    pesado: 'puñetazo pesado y grave', ropa: 'golpe sordo sobre ropa' } },
  swing: { def: 'aire1', opts: { ninguno: 'sin sonido al tirar el golpe', aire1: 'el puño cortando el aire', aire2: 'el puño cortando el aire, otro',
    aire3: 'el puño cortando el aire, otro más' } },
  spearfire: { def: 'bolkmar', opts: { sint: 'solo el zumbido sintetizado', bolkmar: 'zumbido grave grabado, rápido', palo: 'un palo pesado cortando el aire' } },
  spearhit: { def: 'espada', opts: { espada: 'espada que corta el aire y pega', tajo: 'tajo de espada, con el aire que llega',
    flechamadera: 'flecha que se clava en madera', flechablanco: 'flecha que se clava en un blanco', estocada: 'estocada de espada' } },
  spill: { def: 'flathill1', opts: { flathill1: 'monedas que caen sobre piedra', flathill2: 'monedas que caen sobre piedra, otra',
    flathill3: 'monedas que caen y rebotan', clairinski: 'monedas que se desparraman', norman: 'monedas desparramadas, más graves' } },
  lasso: { def: 'cuerda', opts: { cuerda: 'una cuerda que se tira de golpe', cuerda2: 'una cuerda que se tira, más corta', latigo: 'un látigo que corta el aire',
    soga: 'una soga que zumba, grave' } },
  swingmetal: { def: 'anillas', opts: { anillas: 'anillas que corren por una barra', cadena: 'una cadena que se tensa', cadena2: 'una cadena que golpea, corta',
    roce: 'una cadena que roza' } },
  guardshout: { def: 'eyoh', opts: { eyoh: 'un hombre que grita fuerte, con eco', hey: 'varios que gritan "hey"', grupo: 'varios que gritan "hey", más corto' } },
  whistle: { def: 'owlstorm', opts: { owlstorm: 'silbido agudo que llama', skiggz: 'silbido más grave', kirmm: 'silbido corto y fuerte' } },
  ricochet: { def: 'sint', opts: { sint: 'el "piiu" sintetizado', morgan: 'rebote de bala grabado', paul: 'rebote de bala grabado, corto' } },
};
const CHOICE = 'mistvorn.sfx.', OLD = { punch: 'body' };   // (el puño era "cuerpo": lo elegido ahí sigue valiendo)
/** La grabación elegida de una categoría (la guardada si es válida, si no la de fábrica). */
export function sampleChoice(cat) {
  const ls = globalThis.localStorage, v = ls?.getItem(CHOICE + cat) ?? (OLD[cat] && ls?.getItem(CHOICE + OLD[cat]));
  return v && v in SAMPLES[cat].opts ? v : SAMPLES[cat].def;
}
export function chooseSample(cat, name) { if (name in SAMPLES[cat].opts) localStorage.setItem(CHOICE + cat, name); }
/** La grabación que suena de una categoría: 'categoría/nombre', null si no suena ninguna. La moneda en cuerpo "apagada"
 *  es la de piedra elegida. */
export function sampleKey(cat) {
  const n = sampleChoice(cat);
  return n === 'ninguno' || n === 'sint' ? null : n === 'apagada' ? `stone/${sampleChoice('stone')}` : `${cat}/${n}`;
}

// --- la moneda: capas sintetizadas (ruido filtrado y tonos cortos, bajo LOWPASS) y grabaciones ---
export const COIN_SFX = {
  LOWPASS: 8000, FAST: 60,   // Hz del pasabajos de las capas sintetizadas; m/s "a toda velocidad"
  SAMPLE_LOWPASS: 12000, SAMPLE_LEN: 0.6, PITCH: 0.1, GAIN_DB: 3,   // grabaciones: pasabajos, duración máxima, tono ±5 %, volumen ±1,5 dB
  VOICES: 8, STAGGER: [0.012, 0.035], LATE: 0.3,   // monedas sonando a la vez, separación si llegan juntas, demora máxima
  RETRIGGER: 0.08,   // s: el enganche del balanceo repetido más rápido que esto es el mismo
  HIT_VOICES: 4, DULL: 2500, DULL_LEN: 0.12, GUARD_LOWPASS: 1200,   // monedas en cuerpos a la vez; la "apagada" (Hz, s); el puño contra la guardia
};

/** Las capas de un sonido de moneda: sintetizadas [{ noise, t, len, f, f2, Q, type, db, a, tau }] (s, Hz, dB; a: ataque,
 *  tau: caída) y grabadas { sample: categoría, t, len, db, rate } (rate: velocidad de reproducción, o sea el tono).
 *  kind: fire | stone | metal | hit | ricochet | punch | swing | latch | release. Cada vez un poco distinto (tono y volumen al azar) para que no canse.
 *  ring (fire): dB de la moneda grabada (ringFor) o null sin ella. ricRec: el rebote es la grabación (si no, el sintetizado).
 *  Una capa grabada con lp: pasa por un pasabajos de esa frecuencia (Hz); con cut: se corta ahí (s). spear: la Lanza que pega. */
export function coinRecipe(kind, { speed = 0, power = 1, light = false, land = false, strong = false, ricochet, ring = 0, ricRec = false,
  crit = false, finisher = false, guarded = false, spear = false, weight = 0, parry = false, metal = 'steel', phase = 'hit', delay = 0, high = false } = {}, rnd = Math.random) {
  const k = Math.min(Math.max(speed / COIN_SFX.FAST, 0), 1), v = () => 1 + (rnd() - 0.5) * 0.14, L = [];
  const nz = (t, len, f, f2, Q, db, a, tau, type = 'bandpass') => L.push({ noise: true, t, len, f, f2, Q, db, a, tau, type });
  const tone = (t, len, f, f2, db, a, tau, type = 'sine') => L.push({ noise: false, t, len, f, f2, db, a, tau, type });
  const rec = (sample, t, db, rate = 1, cut = 0, lp = 0) => L.push({ sample, t, len: COIN_SFX.SAMPLE_LEN, db: db + (rnd() - 0.5) * COIN_SFX.GAIN_DB,
    rate: rate * (1 + (rnd() - 0.5) * COIN_SFX.PITCH), cut, lp });
  const ric = (base) => {   // el rebote: "piiu" que baja (lo que lo hace bala)
    if (ricRec) { rec('ricochet', 0.01, base - 4); return; }
    const f = 2600 * v(), len = 0.1 + 0.04 * rnd();
    tone(0.01, len, f, f * 0.58, base - 8, 0.004, len / 3.5);
    nz(0.01, len, f, f * 0.58, 6, base - 16, 0.004, len / 3.5);
  };
  if (kind === 'fire' && power > 1) {   // la Lanza: rápida, firme y pesada (varias monedas juntas)
    const p = v();
    nz(0, 0.035, 2200 * p, 2200 * p, 0.7, -9, 0.0005, 0.007);                    // el crack, denso
    nz(0, 0.06, 320 * p, 320 * p, 0.8, -10, 0.001, 0.02, 'lowpass');            // el golpe del aire
    tone(0, 0.1, 130 * p, 50 * p, -8, 0.0015, 0.03);                              // el peso
    const zip = 0.11 * v();                                                       // el zumbido: corto y grave, no flota
    nz(0.003, zip, 2800 * p, 500 * p, 3, -15, 0.006, zip / 3);
    rec('spearfire', 0, -9);                                                      // el zumbido grabado (si se eligió)
    if (ring != null) [0.82, 0.92, 1.03].forEach((r, i) => rec('fire', 0.004 + 0.007 * i, -16 + ring, r, 0.15));   // monedas apretadas: un brillo breve
  } else if (kind === 'fire') {
    const w = light ? -6 : 0, p = v();
    nz(0, 0.04, 3000 * p, 3000 * p, 0.8, -14 + w, 0.0008, 0.006);       // el chasquido
    if (!light) nz(0, 0.05, 900 * p, 900 * p, 1, -18, 0.001, 0.012);         // su cuerpo
    tone(0, 0.06, 220 * p, 120 * p, -14 + w, 0.002, 0.018);
    const zip = (light ? 0.12 : 0.16) * v();                                // el "fiu": ruido angosto que baja
    nz(0.005, zip, 5000 * p, 1200 * p, 4, -20 + w, 0.012, zip / 3);
    if (ring != null) rec('fire', 0, -13 + ring);                           // la moneda
  } else if (kind === 'stone' && land && speed < 8) {   // una que cae o se apoya despacio: un toque bajo y más agudo
    rec('stone', 0, -30, 1.15);
  } else if ((kind === 'stone' || kind === 'metal') && spear) {   // la Lanza contra algo: filo y velocidad (no un mazazo), la superficie y las monedas
    rec('spearhit', 0, -6);                                         // el impacto grabado: espada o flecha que se clava
    nz(0, 0.05, 5500, 4200, 2, -18, 0.0005, 0.008);                // el filo: un "shing" brillante y cortísimo
    nz(0, 0.05, 260, 260, 0.8, -20, 0.001, 0.01, 'lowpass');       // el cuerpo: firme, apretado (< 60 ms, sin retumbe)
    rec(kind, 0, -16);
    rec('spill', 0.01, -12, 1.08, 0.4);                             // las monedas, un poco más rápidas y apretadas
  } else if (kind === 'stone') {
    const base = -20 + 8 * k;
    rec('stone', 0, base);
    if (ricochet ?? rnd() < 0.15 + 0.35 * k) ric(base);
  } else if (kind === 'metal') {
    rec('metal', 0, -18 + 8 * k);
  } else if (kind === 'ricochet') {   // el rebote solo (para escucharlo en ?sonidos)
    ric(-12);
  } else if (kind === 'punch') {   // el puño: el crítico o el remate más pesados; contra la guardia, apagado y bajo
    const heavy = crit || finisher;
    rec('punch', 0, -7 + (heavy ? 2.5 : 0) + (guarded ? -6 : 0), heavy ? 0.9 : 1);
    if (guarded) L.at(-1).lp = COIN_SFX.GUARD_LOWPASS;
  } else if (kind === 'blow') {   // F32: pewter or steel on a body: the punch, lower and heavier with the blow, and a thump
    rec('punch', 0, -6 + 3 * weight, 0.88 - 0.15 * weight);
    tone(0, 0.14, (110 - 30 * weight) * v(), 45, -12 + 3 * weight, 0.002, 0.04);
  } else if (kind === 'pop') {   // F32: he bursts: a dry snap (not shrill), a low thump and a puff of air
    const p = v();
    nz(0, 0.03, 1700 * p, 900 * p, 1.2, -8, 0.0005, 0.006);
    tone(0, 0.18, 120 * p, 38, -9, 0.002, 0.05);
    nz(0.005, 0.22, 900 * p, 250, 0.9, -18, 0.01, 0.06, 'lowpass');
  } else if (kind === 'clang') {   // F32: metal on metal: a bright tick and a short inharmonic ring
    const p = v(), w = parry ? 2 : 0;
    nz(0, 0.02, 4500 * p, 4500 * p, 1.5, -14 + w, 0.0005, 0.004, 'highpass');
    for (const [m, d] of [[1, -15], [2.76, -19], [5.4, -24]]) tone(0, 0.22, 820 * p * m, 812 * p * m, d + w, 0.001, 0.05);
  } else if (kind === 'alarm') {   // LF3: cada uno con su voz (el tono cambia un poco)
    rec(high ? 'whistle' : 'guardshout', 0, high ? -6 : -3);
  } else if (kind === 'cast') {   // LF9: cada metal, su familia; nada queda sonando
    CAST[metal]?.(phase, { nz, tone, rec, v });
    if (delay) for (const l of L) l.t += delay;
  } else if (kind === 'swing') {
    rec('swing', 0, -18);
  } else if (kind === 'latch') {   // el balanceo engancha: un lazo que zumba y termina en un enganche de metal suave (como un látigo, pero metálico)
    rec('lasso', 0, -24);
    rec('swingmetal', 0.09, -26);
  } else if (kind === 'release') {   // suelta: el metal que se desliza, bajito, y un "fwip"
    rec('swingmetal', 0, -32, 1.1, 0.25);
    nz(0, 0.09, 2600, 700, 2.5, -30, 0.004, 0.025);
  } else {   // hit: la moneda que pega (seca) y el impacto que confirma el golpe; la Lanza más fuerte, que se clava, con sus monedas
    const base = -8 + 5 * k + (strong ? 3 : 0);
    rec('coinbody', 0, base - 7);
    rec('confirm', 0.004, base);
    if (strong) { rec('spearhit', 0, base - 5); rec('spill', 0.01, base - 12, 1.08, 0.4); }
  }
  return L;
}

/** LF9: lo que suena cada metal al empezar (start), salir (hit), terminar (end) y llegarle a alguien (impact). */
const CAST = {
  // acero: aprieta el aire hacia afuera: un golpe grave que baja y un brillo de metal que se abre
  steel(phase, { nz, tone, v }) {
    const p = v();
    if (phase === 'start') { tone(0, 0.2, 90 * p, 150 * p, -24, 0.1, 0.04); nz(0, 0.2, 1200, 2600, 2.5, -30, 0.1, 0.04); }
    else if (phase === 'end') { tone(0, 0.3, 120 * p, 60, -24, 0.01, 0.08); nz(0, 0.25, 2400, 700, 2, -32, 0.01, 0.07); }
    else { tone(0, 0.28, 150 * p, 48, -13, 0.004, 0.07); nz(0, 0.22, 1400 * p, 4200, 1.6, -23, 0.008, 0.06); tone(0, 0.3, 620 * p, 612 * p, -28, 0.002, 0.08); }
  },
  // hierro: el tirón: algo que viene hacia vos, creciendo, y una cadena que se tensa
  iron(phase, { nz, tone, rec, v }) {
    const p = v();
    if (phase === 'start') { tone(0, 0.22, 48 * p, 92 * p, -19, 0.18, 0.02); nz(0, 0.22, 300, 1300, 1, -27, 0.18, 0.02); }
    else if (phase === 'end') { rec('swingmetal', 0, -30, 0.9, 0.3); tone(0, 0.2, 80 * p, 50, -24, 0.01, 0.06); }
    else if (phase === 'impact') { rec('swingmetal', 0, -22, 0.95, 0.35); tone(0, 0.16, 110 * p, 55, -16, 0.003, 0.045); }
    else { tone(0, 0.24, 55 * p, 120 * p, -14, 0.12, 0.04); rec('swingmetal', 0.06, -22, 0.85, 0.4); nz(0, 0.2, 400, 1600, 1, -24, 0.12, 0.03); }
  },
  // peltre: el cuerpo: aire que entra por la nariz y un latido de bombo
  pewter(phase, { nz, tone, v }) {
    const p = v();
    if (phase === 'start') nz(0, 0.2, 500 * p, 1100, 0.8, -24, 0.12, 0.03);
    else if (phase === 'end') { nz(0, 0.5, 900 * p, 320, 0.7, -22, 0.06, 0.14); tone(0.02, 0.2, 70 * p, 42, -20, 0.005, 0.06); }
    else { tone(0, 0.26, 105 * p, 40, -10, 0.003, 0.065); nz(0, 0.14, 420 * p, 180, 0.8, -15, 0.002, 0.035, 'lowpass'); }
  },
  // estaño: los sentidos que se abren: un hilo de aire agudo y un cristal bajito
  tin(phase, { nz, tone, v }) {
    const p = v();
    if (phase === 'end') { tone(0, 0.35, 1500 * p, 900 * p, -32, 0.02, 0.1); return; }
    nz(0, 0.4, 2200, 5200, 3, -31, 0.14, 0.08);
    if (phase !== 'start') for (const [m, d] of [[1, -24], [1.5, -29]]) tone(0.02, 0.5, 1180 * p * m, 1176 * p * m, d, 0.01, 0.13);
  },
  // cinc: enciende: una nota áspera que sube temblando y chisporrotea
  zinc(phase, { nz, tone, v }) {
    const p = v();
    if (phase === 'end') { tone(0, 0.3, 330 * p, 150 * p, -27, 0.01, 0.08, 'triangle'); return; }
    if (phase === 'start') { tone(0, 0.35, 170 * p, 300 * p, -24, 0.2, 0.06, 'triangle'); tone(0, 0.35, 178 * p, 318 * p, -26, 0.2, 0.06, 'triangle'); return; }
    tone(0, 0.32, 210 * p, 440 * p, -18, 0.02, 0.09, 'triangle'); tone(0, 0.32, 222 * p, 468 * p, -20, 0.02, 0.09, 'triangle');
    for (const t of [0, 0.05, 0.11]) nz(t, 0.04, 3200 * v(), 1800, 2, -25, 0.001, 0.01);
  },
  // latón: calma: un acorde tibio que baja, como un cuenco apenas rozado
  brass(phase, { nz, tone, v }) {
    const p = v();
    if (phase === 'start') { tone(0, 0.45, 392 * p, 330 * p, -27, 0.2, 0.09); return; }
    for (const [m, d] of [[1, -20], [1.26, -24], [1.5, -25]]) tone(0, 0.9, 262 * p * m, 247 * p * m, phase === 'hit' ? d : d - 5, 0.05, 0.24);
    if (phase === 'hit') nz(0, 0.5, 700, 260, 0.7, -29, 0.1, 0.12, 'lowpass');
  },
  // cobre: apaga: un soplo de humo que se cierra
  copper(phase, { nz, tone, v }) {
    const p = v();
    if (phase === 'start') { nz(0, 0.25, 260 * p, 620, 0.8, -26, 0.15, 0.04, 'lowpass'); return; }
    const out = phase === 'end';   // (el humo que se abre al salir; si no, que se cierra)
    nz(0, 0.6, (out ? 320 : 1300) * p, out ? 1200 : 220, 0.7, -17, 0.03, 0.16, 'lowpass');
    tone(0, 0.3, 98 * p, 62, -21, 0.02, 0.09);
  },
  // bronce: el pulso: dos golpes hondos, con un bronce lejano encima
  bronze(phase, { tone, v }) {
    const p = v(), one = (t, d) => { tone(t, 0.22, 82 * p, 46, d, 0.006, 0.055); };
    if (phase === 'start') { one(0, -20); return; }
    one(0, -13); if (phase === 'hit') one(0.19, -17);
    for (const [m, d] of [[1, -27], [2.4, -32]]) tone(0, 0.8, 196 * p * m, 195 * p * m, d, 0.01, 0.2);
  },
};

/** F12: lugar para una moneda más: el momento en que empieza (escalonada si llegan juntas) o null si ya suenan VOICES. */
export function coinSlot(s, now, len, rnd = Math.random, voices = COIN_SFX.VOICES) {
  s.ends = s.ends.filter((e) => e > now);
  if (s.ends.length >= voices) return null;
  const t = s.last > now - 0.03 ? s.last + lerp(COIN_SFX.STAGGER, rnd()) : now;
  if (t - now > COIN_SFX.LATE) return null;
  s.last = t; s.ends.push(t + len);
  return t;
}

/** F12: ¿suena este enganche? No si el anterior fue hace menos de RETRIGGER (el mismo, repetido); cada enganche distinto sí. */
export function retrigger(s, now) {
  if (now - s.last < COIN_SFX.RETRIGGER) return false;
  s.last = now;
  return true;
}

/** F12: el viento del balanceo según la velocidad (m/s): { db, f } (f: Hz del pasabanda), -Infinity quieto. Sube con la
 *  velocidad, que es máxima abajo del arco; nunca pasa de WIND_DB. */
export const WIND = { MIN: 3, FULL: 18, DB: -26, F: [300, 1500] };
export function windFor(speed) {
  const k = Math.min(Math.max((speed - WIND.MIN) / (WIND.FULL - WIND.MIN), 0), 1);
  return { db: k > 0 ? WIND.DB + 20 * Math.log10(k ** 1.5) : -Infinity, f: lerp(WIND.F, k) };
}

/** F12: los dB de la moneda grabada de un disparo o null: repetida dentro de 1 s baja 1,5 dB por vez hasta -6 dB; en la
 *  Ráfaga (light) a lo sumo 3 por ráfaga y bajas (-10 dB), un brillo y no una lluvia de monedas. */
export function ringFor(s, now, light) {
  if (light) {
    if (now - s.burstAt > 0.3) { s.burstAt = now; s.burst = 0; }
    return s.burst++ < 3 ? -10 : null;
  }
  s.fat = now - s.last < 1 ? Math.max(s.fat - 1.5, -6) : 0;
  s.last = now;
  return s.fat;
}

// --- empujar y tirar: antispam ---
export const POWER_SFX = { MIN_GAP: 0.12, STEP_DB: -3, FLOOR_DB: -12, WINDOW: 1, VOICES: 2, LEN: 0.34, DB: -17 };
/** F12: ¿suena este disparo? null si va muy pegado al anterior o ya hay VOICES; si no, los dB de cansancio
 *  (cada repetición dentro de WINDOW s baja STEP_DB, hasta FLOOR_DB; tras WINDOW s quieto vuelve a 0). */
export function gate(b, now) {
  b.ends = b.ends.filter((e) => e > now);
  if (now - b.last < POWER_SFX.MIN_GAP || b.ends.length >= POWER_SFX.VOICES) return null;
  b.fat = now - b.last < POWER_SFX.WINDOW ? Math.max(b.fat + POWER_SFX.STEP_DB, POWER_SFX.FLOOR_DB) : 0;
  b.last = now; b.ends.push(now + POWER_SFX.LEN);
  return b.fat;
}

let ctx = null, bus = null, coinBus = null, sampleBus = null, out = null, noise = null;
/** Las grabaciones ya decodificadas: 'categoría/nombre' → AudioBuffer (se bajan todas tras el primer gesto). */
export const sampleBuffers = {};
const ringState = { last: -9, fat: 0, burstAt: -9, burst: 0 };
// (los disparos no le quitan lugar a los golpes; las monedas en cuerpos, de a HIT_VOICES; el puño, aparte)
const coinState = { ends: [], last: -1 }, fireState = { ends: [], last: -1 }, meleeState = { ends: [], last: -1 };
const popState = { ends: [], last: -1, voices: 3 }, clangState = { ends: [], last: -1, voices: 3 }, castState = { ends: [], last: -1, voices: 5 }, alarmState = { ends: [], last: -1, voices: 2 };   // (F32: bursts and clashes at once)
const hitState = { ends: [], last: -1, voices: COIN_SFX.HIT_VOICES }, swingState = { ends: [], last: -1 }, latchGate = { last: -9 };
let wind = null;   // el viento del balanceo: { g: GainNode, f: BiquadFilterNode }, nace la primera vez
const banks = { steel_push: { ends: [], last: -9, fat: 0 }, iron_pull: { ends: [], last: -9, fat: 0 } };
const v = new THREE.Vector3(), fwd = new THREE.Vector3();

function loadSamples() {
  for (const [cat, { opts }] of Object.entries(SAMPLES)) for (const name of Object.keys(opts)) {
    if (name === 'sint' || name === 'ninguno' || name === 'apagada') continue;
    fetch(`${import.meta.env.BASE_URL}audio/coins/${cat}/${name}.ogg`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { sampleBuffers[`${cat}/${name}`] = buf; }, (e) => console.warn('sfx: no se pudo cargar', cat, name, e));
  }
}

/** A dónde va una voz: un panner en `pos` o `to` en 2D. */
function dest(pos, to = bus) {
  if (!pos) return to;
  const p = new PannerNode(ctx, { positionX: pos.x, positionY: pos.y, positionZ: pos.z, refDistance: 4, maxDistance: 60, rolloffFactor: 1 });
  p.connect(to);
  return p;
}
function osc(freq, to) { const o = new OscillatorNode(ctx, { frequency: freq }); o.connect(to); return o; }
function gain(to, value = 0) { const g = new GainNode(ctx, { gain: value }); g.connect(to); return g; }
function noiseSrc(to) { const n = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }); n.connect(to); return n; }
function run(nodes, t, len) { for (const n of nodes) { n.start(t, n.buffer ? Math.random() : undefined); n.stop(t + len); } }
/** Una grabación: `buf` a `level` (lineal) y `rate`, desde `t`; con `lp` por un pasabajos, con `cut` cortada ahí (s). */
function playBuf(buf, t, level, rate, to, lp = 0, cut = 0) {
  const s = new AudioBufferSourceNode(ctx, { buffer: buf, playbackRate: rate }), g = gain(to, level);
  if (lp) { const f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: lp, Q: 0.5 }); f.connect(g); s.connect(f); } else s.connect(g);
  s.start(t);
  if (cut) { g.gain.setValueAtTime(level, t); g.gain.setTargetAtTime(0, t + cut * 0.4, cut * 0.15); s.stop(t + cut); }
}
/** La moneda en cuerpo "apagada": la grabación de piedra, opaca y cortada. */
const dull = (cat) => cat === 'coinbody' && sampleChoice('coinbody') === 'apagada';

/** Suena una receta de moneda (coinRecipe) en `pos`, con lugar en `state` (tope y escalonado). */
function coin(kind, pos, o, state) {
  if (kind === 'fire') o = { ...o, ring: ringFor(ringState, ctx.currentTime, o.light) };
  o = { ...o, ricRec: o.ricRec ?? sampleChoice('ricochet') !== 'sint' };
  const L = coinRecipe(kind, o), len = Math.max(...L.map((l) => l.t + l.len));
  const t0 = coinSlot(state, ctx.currentTime, len, Math.random, state.voices);
  if (t0 == null) return;
  const scale = 1 - 0.05 * state.ends.length, to = dest(pos, coinBus);   // (muchas juntas: cada una un poco más baja)
  for (const l of L) {
    const t = t0 + l.t;
    if (l.sample) {   // (si todavía no se bajó, esa capa no suena)
      const buf = sampleBuffers[sampleKey(l.sample)], d = dull(l.sample);
      if (buf) playBuf(buf, t, db(l.db) * scale, l.rate, dest(pos, sampleBus), d ? COIN_SFX.DULL : l.lp, d ? COIN_SFX.DULL_LEN : l.cut);
      continue;
    }
    const e = gain(to);
    let src;
    if (l.noise) {
      const f = new BiquadFilterNode(ctx, { type: l.type, frequency: l.f, Q: l.Q });
      f.connect(e); src = noiseSrc(f);
      f.frequency.setValueAtTime(l.f, t); if (l.f2 !== l.f) f.frequency.exponentialRampToValueAtTime(l.f2, t + l.len);
    } else {
      src = new OscillatorNode(ctx, { type: l.type, frequency: l.f }); src.connect(e);
      src.frequency.setValueAtTime(l.f, t); if (l.f2 !== l.f) src.frequency.exponentialRampToValueAtTime(l.f2, t + l.len);
    }
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(db(l.db) * scale, t + l.a); e.gain.setTargetAtTime(0, t + l.a, l.tau);
    run([src], t, l.len);
  }
}

/** Empujar: "thum" que sale (seno 110 → 55 Hz, ataque 20 ms, cola ~0,3 s) con un soplo grave que se cierra.
 *  Tirar: el espejo, un "uum" que entra (50 → 95 Hz, crece 0,2 s y corta suave). Un armónico 2× para parlantes chicos. */
function power(name, fat) {
  const t0 = ctx.currentTime, push = name === 'steel_push', level = db(POWER_SFX.DB + fat);
  const g = gain(bus), f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: push ? 1100 : 250, Q: 0.5 }), ng = gain(bus);
  f.connect(ng);
  const a = osc(push ? 110 : 50, g), h = osc(push ? 220 : 100, gain(g, 0.25)), n = noiseSrc(f);
  for (const [o, m] of [[a, 1], [h, 2]]) o.frequency.setValueAtTime((push ? 110 : 50) * m, t0);
  f.frequency.setValueAtTime(push ? 1100 : 250, t0);
  for (const [o, m] of [[a, 1], [h, 2]]) o.frequency.exponentialRampToValueAtTime((push ? 55 : 95) * m, t0 + (push ? 0.28 : 0.26));
  f.frequency.exponentialRampToValueAtTime(push ? 250 : 1200, t0 + (push ? 0.25 : 0.2));
  g.gain.setValueAtTime(0, t0); ng.gain.setValueAtTime(0, t0);
  if (push) {
    g.gain.linearRampToValueAtTime(level, t0 + 0.02); g.gain.setTargetAtTime(0, t0 + 0.03, 0.08);
    ng.gain.linearRampToValueAtTime(level * 0.5, t0 + 0.015); ng.gain.setTargetAtTime(0, t0 + 0.02, 0.07);
  } else {
    g.gain.linearRampToValueAtTime(level, t0 + 0.2); g.gain.setTargetAtTime(0, t0 + 0.2, 0.03);
    ng.gain.linearRampToValueAtTime(level * 0.45, t0 + 0.19); ng.gain.setTargetAtTime(0, t0 + 0.19, 0.025);
  }
  run([a, h, n], t0, POWER_SFX.LEN);
}

export const sfx = {
  /** Espera el primer gesto para crear el contexto. */
  attach(target = window) {
    const start = () => {
      if (ctx) { ctx.resume(); return; }
      ctx = new AudioContext();
      out = gain(ctx.destination, sfxSettings.volume);
      const comp = new DynamicsCompressorNode(ctx, { threshold: -20, knee: 12, ratio: 8, attack: 0.003, release: 0.25 });
      comp.connect(out);
      bus = gain(comp, 1);
      coinBus = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: COIN_SFX.LOWPASS, Q: 0.5 }); coinBus.connect(bus);
      sampleBus = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: COIN_SFX.SAMPLE_LOWPASS, Q: 0.5 }); sampleBus.connect(bus);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      loadSamples();
      for (const e of ['pointerdown', 'keydown']) target.removeEventListener(e, start);
    };
    for (const e of ['pointerdown', 'keydown']) target.addEventListener(e, start);
  },
  /** El oyente va con la cámara. */
  update(camera) {
    if (!ctx) return;
    const l = ctx.listener;
    camera.getWorldPosition(v); camera.getWorldDirection(fwd);
    l.positionX.value = v.x; l.positionY.value = v.y; l.positionZ.value = v.z;
    l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
    l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
  },
  /** name: coin_fire | coin_stone | coin_metal | coin_hit | coin_ricochet | punch | swing | blow | pop | clang | alarm | cast | latch | release | steel_push | iron_pull; o: lo de coinRecipe (speed en m/s). */
  play(name, pos = null, o = {}) {
    const vol = sfxSettings.volume;
    if (!ctx || ctx.state !== 'running' || vol <= 0) return;
    out.gain.value = vol;
    if (name.startsWith('coin_')) coin(name.slice(5), pos, o, name === 'coin_fire' ? fireState : name === 'coin_hit' ? hitState : coinState);
    else if (name === 'punch' || name === 'swing' || name === 'blow') coin(name, pos, o, meleeState);
    else if (name === 'pop') coin(name, pos, o, popState);
    else if (name === 'clang') coin(name, pos, o, clangState);
    else if (name === 'alarm') coin(name, pos, o, alarmState);
    else if (name === 'cast') coin(name, pos, o, castState);
    else if (name === 'latch' || name === 'release') { if (name === 'release' || retrigger(latchGate, ctx.currentTime)) coin(name, pos, o, swingState); else return; }
    else if (banks[name]) { const fat = gate(banks[name], ctx.currentTime); if (fat != null) power(name, fat); }
    sfx.plays[name] = (sfx.plays[name] ?? 0) + 1;
  },
  /** Cuántas veces sonó cada uno (para los chequeos). */
  plays: {},
  /** El viento del balanceo, cada cuadro: la velocidad (m/s) mientras cuelga, 0 si no (se apaga solo, sin cortes). */
  wind(speed) {
    if (!ctx || ctx.state !== 'running') return;
    if (!wind && speed <= 0) return;
    if (!wind) {
      const g = gain(bus), f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: WIND.F[0], Q: 0.9 });
      f.connect(g); noiseSrc(f).start();
      wind = { g, f };
    }
    const w = windFor(speed), t = ctx.currentTime;
    wind.g.gain.setTargetAtTime(Number.isFinite(w.db) ? db(w.db) : 0, t, 0.12);
    wind.f.frequency.setTargetAtTime(w.f, t, 0.12);
  },
  /** ?sonidos: una grabación sola, tal cual (sin capas ni azar); 'sint' del rebote suena el sintetizado; 'ninguno', nada. */
  preview(cat, name) {
    if (!ctx || ctx.state !== 'running') return;
    out.gain.value = sfxSettings.volume;
    if (name === 'sint') { if (cat === 'ricochet') coin('ricochet', null, { ricRec: false }, coinState); return; }
    const d = name === 'apagada', buf = sampleBuffers[d ? `stone/${sampleChoice('stone')}` : `${cat}/${name}`];
    if (buf) playBuf(buf, ctx.currentTime, db(-8), 1, sampleBus, d ? COIN_SFX.DULL : 0, d ? COIN_SFX.DULL_LEN : 0);
  },
};
