// LF9: las habilidades suenan como música: cada metal es un instrumento grabado (VSCO 2 Community Edition, CC0,
// public/audio/notes/) y cada habilidad un motivo corto propio. Todo en la misma escala (re menor pentatónica), así dos
// poderes a la vez nunca chocan. sfx.js las pasa por una reverberación suave.
//   castNotes({ metal, skill, phase }) → [{ note, t, len, db, rate, cut }]

/** Cada grabación y su frecuencia real (Hz, medida): de ahí sale a qué velocidad va para dar cada nota. */
export const NOTES = {
  glock_g4: 787.6, pizz_d2: 146.2, pizz_a2: 220, timp3: 142.7, harp_c5: 519.8, harp_d6: 1170, trem_d3: 294, spic_d3: 291.7,
  horn_d2: 146.9, horn_a2: 219, mar_c2: 130.9, mar_g2: 196, tb_c4: 262,
};
const NOTE_LEN = 2.6;

/** Por metal: sus grabaciones, la tónica (re: 50, 62, 74…), s entre nota y nota, cuánto dura cada una (s) y el volumen. */
const VOICE = {
  steel: { notes: ['glock_g4'], root: 74, step: 0.065, cut: 1.8, db: -15 },                    // campanitas: brillante, hacia afuera
  iron: { notes: ['pizz_d2', 'pizz_a2'], root: 50, step: 0.09, cut: 1.4, db: -11 },            // chelos pellizcados: tiran
  pewter: { notes: ['timp3'], root: 50, step: 0.13, cut: 1.6, db: -10 },                       // timbales: el cuerpo
  tin: { notes: ['harp_c5', 'harp_d6'], root: 74, step: 0.07, cut: 2.2, db: -14 },             // arpa: los sentidos que se abren
  zinc: { notes: ['trem_d3'], root: 62, step: 0.1, cut: 0.8, db: -17, attack: 'spic_d3' },     // violines temblando: enciende
  brass: { notes: ['horn_d2', 'horn_a2'], root: 50, step: 0.02, cut: 1.9, db: -21 },           // cornos, en acorde: calma
  copper: { notes: ['mar_c2', 'mar_g2'], root: 50, step: 0.085, cut: 1.2, db: -13 },           // marimba grave: madera, humo
  bronze: { notes: ['tb_c4'], root: 62, step: 0.24, cut: 2.4, db: -14 },                       // campana tubular: el pulso
};
/** El motivo de cada habilidad, en semitonos desde la tónica de su metal (re menor pentatónica: 0 3 5 7 10 12 15…). */
export const MOTIFS = {
  steel_coin_shield: [0, 3, 7, 12], steel_shotgun: [0, 7, 12, 17], steel_magnetic_field: [12, 7, 0, 7, 12],
  iron_claw: [12, 7, 0], iron_snatch: [7, 12], iron_well: [12, 10, 7, 3, 0],
  pewter_dash: [0, 3], pewter_charge: [-5, 0, 0], pewter_riposte: [3, -5], pewter_postpone: [0, -2, -5], pewter_frenzy: [0, 0, 3, 0],
  tin_read: [7, 12], tin_mark: [12, 10, 12, 7], tin_trail: [7, 5, 3, 0], tin_extreme: [-12, -5, 0, 3, 7, 10, 12],
  zinc_provoke: [0, 3], zinc_rally: [0, 7, 12], zinc_discord: [10, 3, 5], zinc_contagion: [0, 3, 5, 7], zinc_burst: [0, 7, 10, 12],
  brass_calm: [0, 7, 15], brass_dishearten: [-5, 0, 3], brass_field: [0, 7, 10, 15], brass_yield: [0, 3, 7], brass_relief: [3, 10, 15],
  copper_vanish: [12, 7, 3, 0], copper_decoy: [0, 7, 0], copper_cloud: [0, 3, 7, 10], copper_mirror: [0, 7, 12, 7, 0], copper_step: [12, 5, 0],
  bronze_pulse: [0], bronze_probe: [0, 7], bronze_heartbeat: [0, 0, 7],
};

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** Una nota: la grabación de ese metal que queda más cerca (para estirarla lo menos posible). */
function play(names, midi, t, db, cut) {
  const f = hz(midi), far = (n) => Math.abs(Math.log2(f / NOTES[n]));
  const note = names.reduce((a, b) => (far(b) < far(a) ? b : a));
  return { note, t, len: Math.min(cut, NOTE_LEN), db, rate: f / NOTES[note], cut };
}

/** Lo que suena: la primera nota, baja, al empezar; el motivo entero al salir; una que vuelve a la tónica al terminar; y
 *  la más alta, sola, al llegarle a alguien. */
export function castNotes({ metal, skill = null, phase = 'hit' }) {
  const V = VOICE[metal];
  if (!V) return [];
  const M = MOTIFS[skill] ?? [0, 7], one = (s, t, d, cut = V.cut) => play(V.notes, V.root + s, t, V.db + d, cut);
  if (phase === 'start') return [one(M[0], 0, -5, V.cut * 0.6)];
  if (phase === 'end') return [one(7, 0, -6, V.cut * 0.6), one(0, V.step * 2, -4)];
  if (phase === 'impact') return [one(Math.max(...M), 0, -3, V.cut * 0.7)];
  return M.flatMap((s, i) => {
    const last = i === M.length - 1, n = [one(s, i * V.step, last ? 1 : -2, last ? V.cut * 1.2 : V.cut)];
    if (V.attack) n.push(play([V.attack], V.root + s, i * V.step, V.db + 3, 0.5));   // (los violines: el arco que ataca)
    return n;
  });
}
