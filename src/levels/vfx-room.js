// LG4/LG5 (temporal, Gabi): ?sala=efectos-listos: la cantera de hierro con todos los poderes que ya tienen su efecto
// (los tickets aprobados de LG4 y LG5, y el que se está probando), a la vez en las ranuras, para probarlos juntos.
// Se borra al cerrar LG4 (SISTEMA_DE_TRABAJO, regla 21: la sala que crea una tarea se borra al mergearla).
// Sumar uno: su id en READY (o en OWN si va en su propia tecla) y, si hace falta, una estación.
import { METAL_LEVELS, soldier } from './metals.js';

/** Los que van en las ranuras, en orden (1-5, R, F…). */
const READY = ['iron_claw', 'iron_swing', 'iron_snatch', 'iron_well', 'steel_shotgun', 'pewter_dash', 'pewter_frenzy'];
/** Los que tienen su propia tecla: el Empuje y el Tirón (y la moneda, que viene con ellos). */
const OWN = ['steel_light_push', 'iron_pull', 'steel_combat_coin'];
const BURN = ['steel', 'iron', 'pewter'];
const tried = (id, text) => ({ text, count: (S) => S.casts(id) });
const hostile = (x, z) => soldier(x, z, { hostile: true });
// las cinco de la cantera, tal cual (spot 0: pórticos; 1: grúas; 2: Garra; 3: Arrebatar; 4: Pozo)
const quarry = METAL_LEVELS.find((l) => l.id === 'metal-hierro').stations.slice(0, 5).map((s, i) => ({ ...s, spot: i, burn: BURN }));

export const VFX_ROOM = {
  id: 'efectos-listos', kind: 'efectos', name: 'Efectos listos', scene: 'iron', metal: 'iron', place: 'La cantera',
  slots: READY,
  skills: (p) => Object.fromEntries([...OWN, ...READY].map((s) => [s, p === 'max' ? 5 : 1])),
  stations: [
    ...quarry,
    { skill: 'steel_light_push', spot: 0, burn: BURN, foes: [],
      what: 'El Empuje (ticket 7, a prueba): la hebra azul sale de los puños mientras lo agarrás. Mirando sin apretar, la tenue del pecho.',
      how: ['Mirá una caja y mantené {steel_light_push}: la de 15 kg vuela; la de 200, te empuja a vos.', 'Probá los anillos y los pórticos: lo fijo te lleva a vos.', 'Compará con {iron_pull}: el Tirón es lo mismo en plateado.'],
      goals: [tried('steel_light_push', 'Empujá algo'), tried('iron_pull', 'Tirá de algo')] },
    { skill: 'steel_shotgun', spot: 5, burn: BURN, foes: [hostile(0, -1), hostile(-1.4, -5), hostile(1.4, -7)],
      what: 'La Metralla: cada moneda arrastra su cola de bruma azul, que se apaga al perder fuerza; el impacto, obvio.',
      how: ['De cerca, mantené {steel_shotgun}, apuntá al pecho y soltá.', 'De lejos se abren: mirá cómo se apagan las colas.'],
      goals: [tried('steel_shotgun', 'Dispará la Metralla')] },
    { skill: 'pewter_dash', spot: 5, burn: BURN, foes: [hostile(0, -1)],
      what: 'El Paso: la silueta naranja queda donde arrancaste, 0,2 s.',
      how: ['{pewter_dash} hacia los costados y hacia atrás.'],
      goals: [tried('pewter_dash', 'Usá el Paso')] },
    { skill: 'pewter_frenzy', spot: 5, burn: BURN, alert: true, foes: [{ kind: 'koloss', at: [0, -1], size: 2.4, level: 'medio' }],
      what: 'El Frenesí: la bruma naranja de las manos, del 10 % al 70 % en seis golpes, y una silueta cada vez más grande en cada golpe.',
      how: ['Pegado al koloss, {pewter_frenzy} y no cortes el {clic}.'],
      goals: [tried('pewter_frenzy', 'Activá el Frenesí')] },
  ],
};
