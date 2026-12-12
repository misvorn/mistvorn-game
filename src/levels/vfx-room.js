// LG4/LG5/LG11 (temporales, Gabi): las salas de prueba de los efectos, en la cantera de hierro, con los poderes a la vez
// en las ranuras para probarlos juntos. Se abren por ?sala= (fuera de LEVELS: no las recorren los chequeos ni el menú).
//   ?sala=prueba-1 (o efectos-listos): los tickets aprobados de LG4 y LG5 (Garra, Ancla, Arrebatar, Pozo, Metralla,
//     Empuje, Tirón, Moneda, Paso y Frenesí).
//   ?sala=prueba-2: los cuatro nuevos (Escudo, Campo magnético, Lluvia e Imán de monedas) y lo que hacen juntos.
//   ?sala=prueba-estano (LG6): los cinco de estaño, en los callejones del nivel de estaño, con el estaño siempre encendido.
//   ?sala=prueba-cinc, prueba-laton (LG7), prueba-cobre (LG8) y prueba-bronce (LG9): igual, con el nivel de cada metal.
// Se borran al cerrar LG4 (SISTEMA_DE_TRABAJO, regla 21: la sala que crea una tarea se borra al mergearla).
// Sumar uno: su id en las ranuras de su sala (o en OWN si va en su propia tecla) y, si hace falta, una estación.
import { METAL_LEVELS, soldier } from './metals.js';

/** Los que tienen su propia tecla: el Empuje y el Tirón (y la moneda, que viene con ellos). */
const OWN = ['steel_light_push', 'iron_pull', 'steel_combat_coin'];
const BURN = ['steel', 'iron', 'pewter'];
const tried = (id, text) => ({ text, count: (S) => S.casts(id) });
const hostile = (x, z) => soldier(x, z, { hostile: true });
const levels = (ids) => (p) => Object.fromEntries([...OWN, ...ids].map((s) => [s, p === 'max' ? 5 : 1]));
const steelStation = (id) => METAL_LEVELS.find((l) => l.id === 'metal-acero').stations.find((s) => s.skill === id);
/** Monedas tiradas alrededor, una vez por estación (para el Imán). */
const strew = (S) => {
  if (S.mem.strewn) return;
  S.mem.strewn = true;
  const c = S.ctl.position, V = c.constructor;
  for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 9; S.game.coins.scatter?.(new V(c.x + Math.cos(a) * d, c.y + 1, c.z + Math.sin(a) * d), new V(0, 0, 0)); }
};

// --- sala de prueba 1 -------------------------------------------------------------------------------------------
const ROOM_1 = ['iron_claw', 'iron_swing', 'iron_snatch', 'iron_well', 'steel_shotgun', 'pewter_dash', 'pewter_frenzy'];
// las cinco de la cantera, tal cual (spot 0: pórticos; 1: grúas; 2: Garra; 3: Arrebatar; 4: Pozo)
const quarry = METAL_LEVELS.find((l) => l.id === 'metal-hierro').stations.slice(0, 5).map((s, i) => ({ ...s, spot: i, burn: BURN }));

const PRUEBA_1 = {
  id: 'prueba-1', alias: 'efectos-listos', kind: 'efectos', name: 'Sala de prueba 1', scene: 'iron', metal: 'iron', place: 'La cantera',
  slots: ROOM_1,
  skills: levels(ROOM_1),
  stations: [
    ...quarry,
    { skill: 'steel_light_push', spot: 0, burn: BURN, foes: [],
      what: 'El Empuje: la hebra azul sale de los puños mientras lo agarrás. Mirando sin apretar, la tenue del pecho.',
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
      what: 'El Frenesí: la bruma naranja forma un puño en cada mano, del 10 % al 70 % en seis golpes; a los seis, la onda de choque roja.',
      how: ['Pegado al koloss, {pewter_frenzy} y no cortes el {clic}.'],
      goals: [tried('pewter_frenzy', 'Activá el Frenesí')] },
  ],
};

// --- sala de prueba 2: los cuatro nuevos y lo que hacen juntos ----------------------------------------------------
const ROOM_2 = ['steel_coin_shield', 'steel_magnetic_field', 'steel_coin_rain', 'iron_coin_magnet'];
const crowd = [hostile(0, -2), hostile(-3, -4), hostile(3, -4), hostile(0, -6)];

const PRUEBA_2 = {
  id: 'prueba-2', kind: 'efectos', name: 'Sala de prueba 2', scene: 'iron', metal: 'iron', place: 'La cantera',
  slots: ROOM_2,
  skills: levels(ROOM_2),
  stations: [
    { ...steelStation('steel_coin_shield'), spot: 5, burn: BURN,
      what: 'El Escudo de monedas, como estaba: las monedas giran en tres órbitas con su estela azul; al desviar un golpe, el chispazo.' },
    { ...steelStation('steel_magnetic_field'), spot: 5, burn: BURN,
      what: 'El Campo magnético: al devolver una moneda, un chispazo azul, una hebra corta y la moneda vuelve con su cola; al apagarse, un soplo.' },
    { title: 'Escudo y Campo: el reventón', spot: 5, burn: BURN, alert: true, foes: crowd,
      what: 'Con el Escudo puesto, el Campo lo hace reventar: sus monedas y muchas más salen volando con una onda que pega hasta 8 m.',
      how: ['Esperá a tenerlos cerca y poné {steel_coin_shield}.', 'Con las monedas girando, {steel_magnetic_field}: revienta.'],
      goals: [{ text: 'Reventá el escudo con el Campo', count: (S) => S.n('nova') }] },
    { skill: 'steel_coin_rain', spot: 5, burn: BURN, foes: [soldier(-2, -14), soldier(1.5, -15), soldier(0, -12), soldier(2.5, -12.5)],
      what: 'La Lluvia: apuntando, el cono y el círculo pintado sobre lo que haya abajo; al soltar, la estela que sube con las monedas, la nube arriba y el granizo de moneditas hasta que la zona deja de pegar.',
      how: ['Mantené {steel_coin_rain} y mirá el círculo sobre las cajas, los escalones y el piso.', 'Apuntá al grupo y soltá: mirá que el granizo y el círculo duren lo mismo que el daño.'],
      goals: [tried('steel_coin_rain', 'Hacé llover')] },
    { title: 'Lluvia e Imán', spot: 5, burn: BURN, foes: [soldier(-2, -10), soldier(2, -11)],
      what: 'La mitad de las monedas de la Lluvia queda en el piso: el Imán las junta.',
      how: ['Hacé llover con {steel_coin_rain} cerca tuyo.', 'Cuando termine, mantené {iron_coin_magnet}: vienen las que quedaron.'],
      goals: [tried('steel_coin_rain', 'Hacé llover'), tried('iron_coin_magnet', 'Juntalas con el Imán')] },
    { skill: 'iron_coin_magnet', spot: 5, burn: BURN, foes: [],
      what: 'El Imán: el aire azulado se cierra hacia vos; mientras lo mantenés, una hebra azulada tenue a cada moneda que viene (las 8 más cerca); al guardarse, un chispazo en la mano.',
      how: ['Hay monedas tiradas alrededor: mantené {iron_coin_magnet}.', 'Soltá a mitad de camino: las hebras se cortan y las monedas caen.'],
      goals: [tried('iron_coin_magnet', 'Usá el Imán')],
      tick: strew },
  ],
};

// --- sala de prueba de estaño (LG6): el nivel de estaño, con el estaño siempre encendido ---------------------------
const tinLevel = METAL_LEVELS.find((l) => l.id === 'metal-estano');
const TIN_NOTES = {
  tin_trail: { what: 'El Rastro: de los tres que no te vieron, una huella de bruma de estaño donde está cada uno y después una por cada paso que da, hasta 10; la más vieja, tenue. Se ven a través de las paredes.',
    how: ['Quieta y escondida: {tin_trail}.', 'Mirá que aparezca una sola huella por paso, alternando los pies.', 'Si te ven, dejan de ser predecibles: su rastro se va.'] },
};
const PRUEBA_ESTANO = {
  ...tinLevel, id: 'prueba-estano', kind: 'efectos', name: 'Sala de prueba de estaño',
  stations: tinLevel.stations.map((s) => ({ ...s, burn: ['tin'], ...TIN_NOTES[s.skill] })),
};

// --- salas de prueba de cinc, latón (LG7), cobre (LG8) y bronce (LG9): el nivel de cada metal, con ese metal encendido
const metalRoom = (id, metal, name) => {
  const l = METAL_LEVELS.find((x) => x.id === `metal-${id}`);
  return { ...l, id: `prueba-${id}`, kind: 'efectos', name: `Sala de prueba de ${name}`, stations: l.stations.map((s) => ({ ...s, burn: [...new Set([metal, ...(s.burn ?? [])])] })) };
};
const PRUEBA_METALES = [metalRoom('cinc', 'zinc', 'cinc'), metalRoom('laton', 'brass', 'latón'), metalRoom('cobre', 'copper', 'cobre'), metalRoom('bronce', 'bronze', 'bronce')];

// --- sala de golpes (FG2, temporal): cada ataque enemigo con zona, uno por estación; con poder=max, difíciles (cargas cortas)
const lvl = (p) => (p === 'max' ? 'dificil' : 'facil');
const DEFEND = 'Cubrite manteniendo el botón de guardia (Lateral 1 del mouse, se cambia en Opciones); apretalo justo cuando la zona se llena (0,2 s antes): parry, y queda aturdido. Esquivá con doble toque de una dirección: si la voltereta arranca justo al llenarse, esquiva perfecta.';
const PRUEBA_GOLPES = {
  id: 'prueba-golpes', kind: 'efectos', name: 'Sala de golpes', scene: 'iron', metal: 'iron', place: 'La cantera',
  slots: [], skills: levels([]),
  stations: [
    { title: 'Estocada', spot: 4, alert: true, foes: (p) => [soldier(0, -3, { hostile: true, only: 'thrust', level: lvl(p) })],
      what: 'Rectángulo rojo delante del soldado, de su lanza: se llena desde él y cuando llega a la punta, pincha.',
      how: [DEFEND, 'Se bloquea y se para.'], goals: [] },
    { title: 'Barrido', spot: 4, alert: true, foes: (p) => [soldier(0, -2, { hostile: true, only: 'sweep', level: lvl(p) })],
      what: 'Semicírculo rojo (120°) delante: se llena desde él hacia afuera; lleno, barre.',
      how: [DEFEND, 'Pegate a su costado o salí del arco.'], goals: [] },
    { title: 'Embestida', spot: 4, alert: true, foes: (p) => [soldier(0, -4, { hostile: true, only: 'lunge', level: lvl(p) })],
      what: 'Rectángulo largo (la lanza más el paso): la usa de 3 a 4,5 m. Si te acercás, no la tira: alejate un poco.',
      how: ['Esquivala o pará con parry: rompe la guardia si solo te cubrís.', DEFEND], goals: [] },
    { title: 'Koloss: golpe', spot: 4, alert: true, foes: (p) => [{ kind: 'koloss', at: [0, -4], size: 2.4, only: 'smash', level: lvl(p) }],
      what: 'Rectángulo ancho y largo delante del koloss (crece con su tamaño); carga más lento.',
      how: [DEFEND, 'Pega fuerte: mejor esquivar de costado.'], goals: [] },
    { title: 'Koloss: al piso', spot: 4, alert: true, foes: (p) => [{ kind: 'koloss', at: [0, -3], size: 2.4, only: 'slam', level: lvl(p) }],
      what: 'Círculo alrededor del koloss: cuando se llena, golpea el piso y te tira.',
      how: ['No se bloquea ni se para: solo se esquiva o salís del círculo antes de que se llene.'], goals: [] },
    { title: 'Todos juntos', spot: 4, alert: true, foes: (p) => [soldier(-3, -3, { hostile: true, level: lvl(p) }), soldier(3, -3, { hostile: true, level: lvl(p) }), { kind: 'koloss', at: [0, -7], size: 2.4, level: lvl(p) }],
      what: 'Las zonas de varios a la vez, con el aviso de la mira de cada uno.',
      how: [DEFEND, 'Mirá la mira: el arco destella en blanco en el momento justo.'], goals: [] },
  ],
};

export const VFX_ROOMS = [PRUEBA_1, PRUEBA_2, PRUEBA_ESTANO, ...PRUEBA_METALES, PRUEBA_GOLPES];
