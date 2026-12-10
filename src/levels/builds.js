// F36: eight ways to play her, each one with powers of several metals that feed each other and a mission of three phases.
// Unlike the levels of one metal, here nothing is given: the points are the ones she has at level 40 (or 100), every power has
// its parents, and the reserves do not come back on their own (`dry`).
// `kit`: { skill: [points at level 40, points at 100] }; `slots`, in the order they are used; `stats`, points of each one.
import { PEWTER } from '../allomancy/pewter-skills.js';
import { beaten, best, burst, frenzy, ROUNDS, soldier, style } from './metals.js';

const LOW = 40, HIGH = 100;
/** The ones that at their normal level take her life in three seconds up close (20 of damage, twice a second): one level easier. */
const BRUTES = ['violento', 'nacido'];
const hostile = (x, z, more = {}) => soldier(x, z, { hostile: true, ...more });
const ally = (x, z) => soldier(x, z, { ally: true });
const foe = (kind, x, z, more = {}) => ({ kind, at: [x, z], ...more });
const out = (S) => S.foes.filter((f) => !f.ally && (f.down || f.surrendered));
const won = (S) => out(S).length === S.foes.filter((f) => !f.ally).length;
const allies = (S) => S.foes.filter((f) => f.ally && !f.down).length;
const kills = (S) => S.all('hit', (e) => e.killed && e.mine);
const fell = (S, kind) => S.foes.some((f) => f.kind === kind && f.down);
/** The first to fall by her hand is one of `kind`. */
const first = (kind) => (S) => kills(S)[0]?.npc.kind === kind;

const build = (id, name, scene, metal, place, { kit, slots, stats, stations }) => ({
  id: `build-${id}`, kind: 'build', name, scene, metal, place, slots, show: slots, stations: stations.map((s) => ({ dry: true, ...s })), foes: (p, kind) => (BRUTES.includes(kind) ? 'facil' : 'medio'),
  level: (p) => (p === 'max' ? HIGH : LOW),
  skills: (p) => Object.fromEntries(Object.entries(kit).map(([s, v]) => [s, v[p === 'max' ? 1 : 0]])),
  stats: (p) => Object.fromEntries(Object.entries(stats).map(([s, v]) => [s, v[p === 'max' ? 1 : 0]])),
});

export const BUILD_LEVELS = [
  build('sigilo', 'Sigilo', 'tin', 'copper', 'Los callejones', {
    // strike unseen, be gone before he falls: copper decides who looks, tin where, pewter the way out
    kit: { copper_vanish: [5, 5], copper_decoy: [4, 5], copper_cloud: [3, 5], copper_step: [3, 5], tin_senses: [4, 5], tin_mark: [5, 5], tin_trail: [3, 5], tin_read: [3, 5], pewter_dash: [4, 5],
      iron_pull: [1, 5], iron_claw: [2, 5], steel_light_push: [1, 5], steel_combat_coin: [2, 5] },
    slots: ['tin_trail', 'tin_mark', 'copper_vanish', 'copper_decoy', 'copper_cloud', 'pewter_dash', 'copper_step', 'iron_claw'],
    stats: { stealth: [30, 50], detection: [10, 30], resist_physical: [0, 20] },
    stations: [
      { title: 'Tres centinelas', spot: 2, burn: ['tin'], foes: [soldier(-5, 2, { face: [1, 0] }), soldier(5, -4, { face: [0, -1] }), soldier(0, -10, { face: [0, -1] })],
        what: 'Sacás a uno por vez sin que los demás se enteren. Pegás poco, pero cada golpe llega por la espalda: el doble, más lo de la marca y lo del golpe a traición.',
        how: ['{tin_mark} al más alejado y {copper_vanish} antes de acercarte.', '{clic} por la espalda: el golpe que rompe el Desvanecerse es a traición.', 'Salí con {pewter_dash} y esperá agachada ({Alt}) a que vuelva la recarga. El apuro te delata.'],
        goals: [beaten(3, 'Sacá a los tres'), style('Dos golpes a traición', 2, (S) => S.n('vanishBreak', (e) => e.why === 'attack'))] },
      { title: 'La ronda', spot: 3, burn: ['tin'], foes: ROUNDS, goal: 'far',
        what: 'A veces la mejor pelea es la que no das. Tres rondas cruzadas y vos del otro lado.',
        how: ['{tin_trail} desde el muro: te dice por dónde vuelven.', 'Si el hueco no alcanza, {copper_cloud} adelante y cruzá por adentro.', '{copper_decoy} los manda a mirar para otro lado.'],
        goals: [{ label: 'Objetivo', text: 'Llegá al aro', count: (S) => S.reached(S.goals.far) }, style('Sin que nadie te vea', 1, (S) => S.unseen && S.reached(S.goals.far))] },
      { title: 'El Ojo', spot: 4, burn: ['tin'], foes: [foe('ojo', 0, -8), soldier(-7, -2, { route: [[-9, -2], [-2, -4]] }), soldier(7, -4, { route: [[9, -4], [2, -2]] }), soldier(0, 2, { face: [0, 1] })],
        what: 'El Ojo de estaño ve casi como vos y llama a todos. Es el primero que tiene que caer.',
        how: ['{tin_mark} al Ojo y {copper_vanish}: pasá entre los otros.', 'Si te rodean, {copper_decoy} y al costado: el señuelo los aturde juntos.', '{copper_step} y parate en la estela: cinco segundos y tenés todo otra vez.'],
        goals: [beaten(4, 'Vencé a los cuatro'), style('El Ojo, primero', 1, first('ojo'))] },
    ] }),

  build('dano', 'Daño', 'pewter', 'pewter', 'El cuartel', {
    // everything on one: mark, rally and frenzy multiply each other
    kit: { tin_senses: [1, 5], tin_mark: [5, 5], zinc_rally: [4, 5], pewter_charge: [4, 5], pewter_frenzy: [5, 5], pewter_dash: [2, 5], pewter_riposte: [4, 5], steel_combat_coin: [2, 5], steel_shotgun: [4, 5],
      iron_pull: [1, 5], iron_claw: [4, 5], copper_vanish: [3, 5], steel_light_push: [1, 5] },
    slots: ['tin_mark', 'zinc_rally', 'iron_claw', 'pewter_frenzy', 'pewter_riposte', 'steel_shotgun', 'pewter_charge', 'copper_vanish', 'pewter_dash'],
    stats: { resist_physical: [30, 50], resist_allomantic: [10, 50] },
    stations: [
      { title: 'Un violento', spot: 1, alert: true, foes: [foe('violento', 0, -3, { level: 'medio' })],
        what: 'Todo sobre uno solo. Marca, Arenga y Frenesí se multiplican entre sí: primero se preparan y después se pega.',
        how: ['{tin_mark} y {zinc_rally} mientras se acerca.', '{iron_claw} lo trae y lo deja aturdido.', '{pewter_frenzy} y {clic} sin parar; {steel_shotgun} pegada a él para cerrar.'],
        goals: [beaten(1, 'Vencelo'), style('En menos de 10 s desde tu primer golpe', 1, (S) => { const mine = S.all('hit', (e) => e.mine), end = mine.find((e) => e.killed); return !!end && end.t - mine[0].t < 10; })] },
      { title: 'El koloss viejo', spot: 2, alert: true, foes: [foe('koloss', 0, -5, { size: 3 })],
        what: 'Tres metros de músculo. Pega muy fuerte y lento: entrás cuando termina y salís cuando levanta el brazo.',
        how: ['{copper_vanish} y por la espalda para abrir a traición.', '{pewter_frenzy}: con menos de 2 s entre golpes llegás a seis. {pewter_dash} esquiva sin cortar la cadena.', 'Cuando la marca está por irse, {steel_shotgun}.'],
        goals: [beaten(1, 'Tirá abajo al koloss'), style('Frenesí al máximo', PEWTER.FRENZY_MAX, (S) => S.mem.stack ?? 0)], tick: frenzy },
      { title: 'El Nacido y su guardia', spot: 5, alert: true, foes: [foe('nacido', 0, -6), hostile(-4, 0), hostile(4, 0)],
        what: 'El que importa es el del medio. La guardia está para que gastes en ella.',
        how: ['{pewter_charge} a través de la guardia, derecho al Nacido.', '{tin_mark}, {pewter_frenzy} y encima. {pewter_riposte} si te cubre un guardia.', 'Con el Nacido en el piso, los otros dos son práctica.'],
        goals: [beaten(3, 'Vencé a los tres'), style('El Nacido, primero', 1, first('nacido'))] },
    ] }),

  build('area', 'Área', 'zinc', 'zinc', 'La revuelta', {
    // gather, charge and blow up: iron brings them together, zinc charges them all, steel finishes
    kit: { zinc_provoke: [4, 5], zinc_contagion: [4, 5], zinc_discord: [2, 5], zinc_burst: [5, 5], iron_pull: [1, 5], iron_swing: [1, 5], iron_well: [5, 5], steel_light_push: [1, 5], steel_combat_coin: [2, 5], steel_shotgun: [5, 5],
      steel_coin_shield: [3, 5], steel_magnetic_field: [4, 5], pewter_charge: [3, 5] },
    slots: ['iron_well', 'zinc_provoke', 'zinc_contagion', 'zinc_burst', 'steel_shotgun', 'steel_coin_shield', 'steel_magnetic_field', 'pewter_charge', 'zinc_discord'],
    stats: { resist_physical: [40, 50], resist_emotional: [0, 50] },
    stations: [
      { title: 'Seis contra una', spot: 0, alert: true, foes: [hostile(-5, 2), hostile(5, 2), hostile(-3, -3), hostile(3, -3), hostile(-1, -7), hostile(1.5, -8)],
        what: 'Cuantos más vienen, mejor te va: cada poder pega una vez por cada uno que agarra. Juntalos antes de gastar.',
        how: ['{steel_coin_shield} y dejalos venir.', '{iron_well} a tus pies los amontona; {steel_magnetic_field} con el escudo puesto los barre.', '{steel_shotgun} a los que queden en fila.'],
        goals: [beaten(6, 'Vencé a los seis'), style('Cuatro golpeados con un solo poder', 4, (S) => burst(S.all('hit', (e) => e.mine), 0.2))] },
      { title: 'La mecha', spot: 2, foes: [soldier(0, -1), soldier(-2.4, -3), soldier(2.4, -3), soldier(0, -5), soldier(-3.5, -6), soldier(3.5, -6)],
        what: 'El cinc carga de a uno y el Estallido cobra a todos. La cuenta es tres cargas en el del medio.',
        how: ['{zinc_provoke} le da una carga a cada uno; {zinc_contagion}, otra al del medio.', 'La tercera sale de {zinc_discord}, de lejos, o de otro {zinc_provoke} cuando vuelve.', 'Con tres, {zinc_burst}: alcanza a todos los que están pegados a él.'],
        goals: [beaten(6, 'Vencé a los seis'), style('Un estallido que alcance a tres', 3, (S) => best(S.all('burst')))] },
      { title: 'La plaza entera', spot: 5, alert: true, foes: [hostile(-6, 2), hostile(6, 2), hostile(-4, -2), hostile(4, -2), hostile(-2, -6), hostile(2, -6), hostile(0, -9), foe('koloss', 0, -13, { size: 2.2 })],
        what: 'Siete lanceros y un koloss. No te quedes quieta: cada vuelta alrededor los junta de nuevo.',
        how: ['{zinc_provoke} apenas aparezcan: vienen todos juntos y reciben un 25 % más de daño.', '{iron_well}, {steel_shotgun}, {pewter_charge}: entrar, pegarle a todos y salir.', 'Guardá {zinc_burst} para cuando rodeen al koloss: él lo recibe entero y los demás, más de la mitad.'],
        goals: [beaten(8, 'Vaciá la plaza'), style('Tres caídos en cinco segundos', 3, (S) => burst(S.foes.filter((f) => f.down && S.mem.fell?.has(f)).map((f) => ({ t: S.mem.fell.get(f) })), 5))],
        tick: (S) => { S.mem.fell ??= new Map(); for (const f of S.foes) if (f.down && !S.mem.fell.has(f)) S.mem.fell.set(f, S.time); } },
    ] }),

  build('apoyo', 'Apoyo', 'steel', 'brass', 'La fundición', {
    // the others fight: zinc and brass make yours better and theirs worse, bronze says who to look at
    kit: { zinc_rally: [5, 5], brass_relief: [4, 5], brass_calm: [3, 5], brass_field: [4, 5], brass_dishearten: [4, 5], bronze_pulse: [3, 5], bronze_probe: [3, 5], bronze_heartbeat: [2, 5], copper_cloud: [3, 5], copper_mirror: [3, 5],
      steel_combat_coin: [4, 5], steel_light_push: [1, 5], iron_pull: [1, 5] },
    slots: ['zinc_rally', 'brass_field', 'brass_dishearten', 'brass_relief', 'bronze_pulse', 'bronze_probe', 'brass_calm', 'copper_mirror', 'copper_cloud', 'bronze_heartbeat'],
    stats: { resist_emotional: [30, 50], resist_allomantic: [10, 50] },
    stations: [
      { title: 'Tu cuadrilla', spot: 3, alert: true, foes: [ally(-3, 8), ally(0, 9.5), ally(3, 8), hostile(-4, -3), hostile(-1.5, -5), hostile(1.5, -5), hostile(4, -3)],
        what: 'Tres ladrones de los tuyos contra cuatro guardias. No ganás vos: hacés que ganen ellos. Quedate a menos de 15 m.',
        how: ['{zinc_rally} justo antes del choque: pegan 25 % más.', '{brass_field} donde se traban: los guardias se frenan, los tuyos no.', '{brass_dishearten} al que esté por tirar a uno de los tuyos.'],
        goals: [beaten(4, 'Vencé a los cuatro'), style('Con los tres de pie', 3, (S) => (won(S) ? allies(S) : 0))] },
      { title: 'Emociones ajenas', spot: 1, alert: true, foes: [ally(-3, 9), ally(0, 10.5), ally(3, 9), hostile(-3, 0), hostile(3, 0), foe('encendedor', -5, -7), foe('aplacador', 5, -7)],
        what: 'Del otro lado también hay apoyo: uno enfurece y el otro apaga. Es una pelea entre ellos dos y vos.',
        how: ['{zinc_rally} hace que los tuyos no sientan nada mientras dura.', 'Cuando te toque a vos, {brass_relief} limpia a todos.', '{copper_mirror} te cubre para ir a buscarlos con {steel_combat_coin}.'],
        goals: [beaten(4, 'Vencé a los cuatro'), style('Arengá a los tres de una vez', 3, (S) => best(S.all('rally')) - 1)] },
      { title: 'La línea de tiro', spot: 4, alert: true, foes: [ally(-3, 10), ally(0, 11.5), ally(3, 10), hostile(-4, 1), hostile(4, 1), foe('violento', 0, -4), foe('lanzamonedas', -7, -8)],
        what: 'Un violento, un lanzamonedas y dos guardias. Los tuyos van al que tienen más cerca: vos elegís al que importa.',
        how: ['{bronze_pulse} y {bronze_heartbeat}: los tuyos ven lo mismo que vos.', '{bronze_probe} y {brass_calm} al violento: lo sacás de la pelea mientras caen los demás.', '{copper_cloud} entre el lanzamonedas y tu gente.'],
        goals: [beaten(4, 'Vencé a los cuatro'), style('Con dos de los tuyos de pie', 2, (S) => (won(S) ? allies(S) : 0))] },
    ] }),

  build('titiritera', 'Titiritera', 'brass', 'brass', 'El salón Venture', {
    // nobody fights who they came to fight: bronze lowers the resistance, then zinc and brass
    kit: { brass_calm: [4, 5], brass_dishearten: [3, 5], brass_field: [3, 5], brass_yield: [5, 5], zinc_provoke: [3, 5], zinc_discord: [5, 5], zinc_contagion: [4, 5], bronze_pulse: [1, 5], bronze_probe: [4, 5],
      copper_vanish: [3, 5], copper_decoy: [2, 5], steel_light_push: [1, 5], steel_combat_coin: [1, 5], iron_pull: [1, 5] },
    slots: ['bronze_probe', 'zinc_discord', 'zinc_provoke', 'zinc_contagion', 'brass_dishearten', 'brass_yield', 'brass_field', 'brass_calm', 'copper_vanish', 'copper_decoy'],
    stats: { resist_emotional: [30, 50], stealth: [10, 50] },
    stations: [
      { title: 'Los invitados', spot: 0, foes: [soldier(-3, 0), soldier(3, 0), soldier(-1.5, -4), soldier(1.5, -4)],
        what: 'Nadie pelea contra quien vino a pelear. Vos elegís el primer empujón y después mirás.',
        how: ['De lejos, {zinc_discord} a uno del medio: empieza la pelea sin vos.', '{brass_dishearten} a uno y {zinc_contagion} sobre él: el desánimo pasa a todos los que tenga cerca.', '{brass_yield} al que baje del cuarto de vida: se entrega y no hay que matarlo.'],
        goals: [beaten(4, 'Sacá a los cuatro de la pelea'), style('Que uno se entregue', 1, (S) => S.foes.filter((f) => f.surrendered).length)] },
      { title: 'El guardaespaldas', spot: 2, foes: [foe('violento', 0, 2), soldier(-4, -5), soldier(4, -5), soldier(0, -8)],
        what: 'El más fuerte del salón puede ser tuyo un rato. Tiene resistencia: por eso el Sondeo va primero.',
        how: ['{copper_vanish}: te pierde el rastro. Ahí {bronze_probe} y {zinc_discord}, que necesita 3 s sin que te toquen.', '{brass_dishearten} a los que lo ataquen: que dure.', 'Cuando se le pasa, {brass_calm} y vas por los otros.'],
        goals: [beaten(4, 'Sacá a los cuatro de la pelea'), style('Controlá al violento', 1, (S) => S.n('controlled', (e) => e.npc.kind === 'violento'))] },
      { title: 'El baile', spot: 5, alert: true, foes: [hostile(-5, 2), hostile(5, 2), hostile(-2.5, -3), hostile(2.5, -3), foe('violento', 0, -7), foe('lanzamonedas', 7, -9)],
        what: 'Los seis ya te vieron. Control es ganar tiempo: menos enemigos a la vez, siempre.',
        how: ['{brass_field} a tus pies y {zinc_discord} al último que entre: los demás se dan vuelta contra él.', '{copper_decoy} o {copper_vanish} para cortar y volver a empezar de lejos.', '{brass_dishearten} y {brass_yield}, de a uno, hasta que no quede nadie.'],
        goals: [beaten(6, 'Sacá a los seis de la pelea'), style('Dos que no mataste vos', 2, (S) => (won(S) ? out(S).length - kills(S).length : 0))] },
    ] }),

  build('movilidad', 'Vuelo', 'iron', 'iron', 'La cantera', {
    // never on the ground: iron carries, steel throws, and the coin hits from above
    kit: { iron_pull: [5, 5], iron_swing: [5, 5], steel_light_push: [5, 5], steel_combat_coin: [5, 5], steel_shotgun: [4, 5], iron_claw: [4, 5], pewter_dash: [4, 5], pewter_charge: [2, 5], copper_vanish: [1, 5], copper_step: [3, 5], tin_senses: [2, 5] },
    slots: ['iron_swing', 'iron_claw', 'steel_shotgun', 'pewter_dash', 'copper_step', 'pewter_charge', 'copper_vanish'],
    stats: { stealth: [10, 30], resist_physical: [20, 50], detection: [10, 20] },
    stations: [
      { title: 'Bajo fuego', spot: 0, alert: true, goal: 'ledge', foes: [foe('lanzamonedas', -8, -14), foe('lanzamonedas', 8, -26)],
        what: 'Arriba no te alcanzan las lanzas y cuesta acertarte. Dos lanzamonedas te tiran mientras cruzás.',
        how: ['Corré, saltá y mantené {iron_pull}: pasás de pórtico en pórtico sin soltar.', 'La velocidad es tu armadura: colgada y derecha sos un blanco fácil, en el arco no.', 'Soltá pasando el último y frená en el aire sobre la repisa.'],
        goals: [{ label: 'Objetivo', text: 'Llegá a la repisa', count: (S) => S.reached(S.goals.ledge) }, style('Sin tocar el piso', 1, (S) => !S.mem.ground && S.reached(S.goals.ledge))],
        tick: (S) => { if (S.ctl.onFloor && S.ctl.position.y < 1) S.mem.ground = true; } },
      { title: 'Las grúas', spot: 1, goal: 'shelf', foes: [],
        what: 'El Ancla elige el punto; el Empuje y la moneda corrigen lo que falta. Se encadenan sin volver al suelo.',
        how: ['Mirá la punta de la primera grúa y mantené {iron_swing}. Soltá subiendo.', 'En el aire, buscá la segunda con {iron_pull}.', 'Si caés corta, una moneda al piso con {steel_combat_coin} te levanta de nuevo.'],
        goals: [{ label: 'Objetivo', text: 'Llegá a la segunda repisa', count: (S) => S.reached(S.goals.shelf) }, style('En menos de 15 s', 1, (S) => S.reached(S.goals.shelf) && S.time - S.mem.start < 15)],
        tick: (S) => { S.mem.start ??= S.time; } },
      { title: 'Desde arriba', spot: 5, alert: true, foes: [hostile(-4, 0), hostile(4, 0), hostile(0, -4), foe('lanzamonedas', -7, -8)],
        what: 'La misma pelea de siempre, pero vos no estás abajo. Entrás, pegás y ya te fuiste.',
        how: ['{steel_combat_coin} al piso para subir y a ellos desde el aire.', '{iron_claw} al tirador: lo traés y lo rematás con {steel_shotgun}.', '{pewter_dash} o {copper_step} cuando se junten, y arriba otra vez.'],
        goals: [beaten(4, 'Vencé a los cuatro'), style('Cuatro golpes desde el aire', 4, (S) => S.hits((e) => e.air))] },
    ] }),

  build('tanque', 'Tanque', 'copper', 'pewter', 'El refugio', {
    // they hit her because she wants them to: each blow stopped is a blow returned
    kit: { steel_light_push: [1, 5], steel_combat_coin: [1, 5], steel_coin_shield: [5, 5], steel_magnetic_field: [4, 5], pewter_dash: [2, 5], pewter_riposte: [5, 5], pewter_postpone: [5, 5], pewter_charge: [2, 5], zinc_provoke: [3, 5],
      brass_calm: [1, 5], brass_field: [3, 5], brass_dishearten: [4, 5], brass_relief: [3, 5], iron_pull: [1, 5] },
    slots: ['zinc_provoke', 'steel_coin_shield', 'pewter_riposte', 'brass_field', 'steel_magnetic_field', 'brass_dishearten', 'pewter_postpone', 'brass_relief', 'pewter_dash', 'pewter_charge'],
    stats: { resist_physical: [40, 50], resist_emotional: [0, 25], resist_allomantic: [0, 25] },
    stations: [
      { title: 'La puerta', spot: 0, alert: true, foes: [hostile(-4, 0), hostile(4, 0), hostile(-2, -4), hostile(2, -4)],
        what: 'Te pegan porque vos querés. Cada golpe que parás es uno que devolvés: no los persigas, que vengan.',
        how: ['{steel_coin_shield} antes de que lleguen: casi siempre desvía.', '{pewter_riposte} cuando levantan la lanza: parás, le rompés la guardia y {clic}.', 'Con tres encima y el escudo puesto, {steel_magnetic_field}.'],
        goals: [beaten(4, 'Vencé a los cuatro'), style('Pará cinco golpes', 5, (S) => S.n('deflected') + S.n('parry') + S.n('blocked'))] },
      { title: 'Aguantar', spot: 3, alert: true, foes: [foe('koloss', 0, -6, { size: 2.4 }), hostile(-4, 0), hostile(4, 0)],
        what: 'Acá no hace falta ganar: hay que seguir de pie cuarenta segundos. Es lo que hacés mientras los demás escapan.',
        how: ['{brass_field} en el medio y {brass_dishearten} al koloss: pega 40 % menos.', '{pewter_postpone} cuando la vida baje de la mitad: después la pagás de a poco.', '{pewter_dash} solo para el golpe del koloss, que no se puede parar.'],
        goals: [{ label: 'Objetivo', text: 'Aguantá 40 s de pie, o vencelos', need: 40, count: (S) => (won(S) ? 40 : Math.floor(S.time - (S.mem.start ?? S.time))) }, style('Postergá 20 de daño', 20, (S) => S.mem.owed ?? 0)],
        tick: (S) => { S.mem.start ??= S.time; if (S.game.pewterSkills.postponing) S.mem.owed = Math.max(S.mem.owed ?? 0, Math.round(S.game.pewterSkills.owed)); } },
      { title: 'Nadie pasa', spot: 5, alert: true, foes: [foe('violento', -3, 0), foe('violento', 3, -2), hostile(0, 2), foe('encendedor', 0, -10)],
        what: 'Dos violentos, un guardia y un encendedor atrás que quiere que te enojes.',
        how: ['{brass_relief} apenas te enfurezca: enojada pegás un poco más, pero recibís un 25 % más.', '{zinc_provoke}: los que te buscan a vos dejan de pensar.', '{pewter_riposte} a cada violento: un contragolpe le saca media vida.'],
        goals: [beaten(4, 'Que no quede ninguno'), style('Dos contragolpes', 2, (S) => S.n('riposte'))] },
    ] }),

  build('cazadora', 'Cazadora', 'bronze', 'bronze', 'El cantón', {
    // against other allomancers: know what they burn, take it from them or send it back
    kit: { bronze_pulse: [4, 5], bronze_probe: [3, 5], bronze_warning: [3, 5], bronze_reserves: [2, 5], copper_cloud: [1, 5], copper_mirror: [4, 5], iron_pull: [1, 5], iron_claw: [3, 5], iron_snatch: [4, 5], steel_light_push: [1, 5], steel_combat_coin: [3, 5],
      steel_coin_shield: [2, 5], steel_magnetic_field: [3, 5], pewter_dash: [3, 5], tin_senses: [1, 5], tin_mark: [2, 5] },
    slots: ['bronze_pulse', 'tin_mark', 'iron_claw', 'iron_snatch', 'copper_mirror', 'steel_magnetic_field', 'pewter_dash', 'bronze_probe', 'steel_coin_shield', 'copper_cloud'],
    stats: { resist_allomantic: [40, 50], resist_emotional: [0, 50] },
    stations: [
      { title: 'Acero y hierro', spot: 1, burn: ['bronze'], alert: true, foes: [foe('lanzamonedas', -5, -4), foe('atraedor', 5, -2)],
        what: 'Contra otro alomántico gana el que sabe qué quema el otro. El bronce te lo dice; el resto del kit tiene una respuesta para cada metal.',
        how: ['{bronze_pulse}: fijate quién es quién antes de moverte.', '{steel_magnetic_field} de frente al lanzamonedas: le vuelven sus monedas.', 'Al atraedor no le tires: frena las monedas. {iron_claw} y {clic}.'],
        goals: [beaten(2, 'Vencé a los dos'), style('Devolvé tres monedas', 3, (S) => S.n('deflect'))] },
      { title: 'Cinc y latón', spot: 3, burn: ['bronze'], alert: true, foes: [foe('encendedor', -6, -5), foe('aplacador', 6, -5), foe('violento', 0, 0)],
        what: 'Dos te trabajan la cabeza mientras el tercero te pega. Pegan poco: lo peor es lo que te hacen hacer.',
        how: ['{copper_mirror} cuando empiecen: la emoción les rebota y quedan abiertos.', '{iron_claw} al que quedó aturdido.', '{tin_mark} al violento recién cuando esté solo.'],
        goals: [beaten(3, 'Vencé a los tres'), style('Devolvé una emoción', 1, (S) => S.n('mirrored'))] },
      { title: 'El Nacido de la bruma', spot: 5, burn: ['bronze'], alert: true, foes: [foe('nacido', 0, -8), foe('humeador', -6, -11), foe('lanzamonedas', 7, -9)],
        what: 'Uno quema todos los metales y otro lo esconde. Es la pelea más difícil de las ocho builds.',
        how: ['{bronze_pulse}: el que no aparece está en la nube del humeador. Ese cae primero.', 'La flecha te avisa las monedas: {steel_magnetic_field} o {pewter_dash}.', '{bronze_probe}, {tin_mark} y encima del Nacido cuando se quede sin ayuda.'],
        goals: [beaten(3, 'Vencé a los tres'), style('El Nacido, último', 1, (S) => won(S) && fell(S, 'nacido') && kills(S).at(-1)?.npc.kind === 'nacido')] },
    ] }),
];
