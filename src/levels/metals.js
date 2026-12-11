// F35: what is tried in each metal: five powers and a last fight where they work together. The numbers come from the tables
// the powers use (skill-stats.js and the constants of each metal), so the card never says something the game does not do.
// In `how`, {skill_id} is the key that power has now; {rueda}, {clic}, {Alt}… a key written as it is.
import { skillStat } from '../progression/skill-stats.js';
import { shieldBlockChance, shieldCount } from '../progression/skill-text.js';
import { equivLevel, powerMass } from '../progression/skill-tree.js';
import { COIN } from '../allomancy/coins.js';
import { STEEL } from '../allomancy/steel-skills.js';
import { IRON } from '../allomancy/iron-skills.js';
import { PEWTER } from '../allomancy/pewter-skills.js';
import { TIN } from '../allomancy/tin-skills.js';
import { ZINC } from '../allomancy/zinc-skills.js';
import { BRASS } from '../allomancy/brass-skills.js';
import { COPPER } from '../allomancy/copper-skills.js';
import { BRONZE } from '../allomancy/bronze-skills.js';

const num = (v) => String(+v.toFixed(v < 10 ? 1 : 0)).replace('.', ',');
const power = (id, base, unit = 's') => (l) => `${num(base * skillStat(id, 'power', l))} ${unit}`.trim();
const hurt = (id, base) => (l) => num(base * skillStat(id, 'damage', l));
const same = (text) => () => text;
/** Cost and cooldown, for every power that has them. */
const use = (id) => [...(skillStat(id, 'cost') ? [['Reserva', (l) => num(skillStat(id, 'cost', l))]] : []),
  ...(skillStat(id, 'cooldown') ? [['Recarga', (l) => `${num(skillStat(id, 'cooldown', l))} s`]] : [])];

export const soldier = (x, z, more = {}) => ({ kind: 'soldado', at: [x, z], ...more });
export const distinct = (list) => new Set(list).size;
export const best = (list) => Math.max(0, ...list.map((e) => e.count ?? 0));
/** How many events of `list` fit in the best window of `s` seconds. */
export const burst = (list, s) => list.reduce((most, e) => Math.max(most, list.filter((o) => o.t >= e.t && o.t - e.t <= s).length), 0);
/** Adds to `mem[name]` the new events of `type` that pass `ok`, looked at in the frame they happen. */
export function count(S, name, type, ok) {
  const seen = `${name}:seen`, list = S.all(type, (e) => e.seq > (S.mem[seen] ?? 0));
  for (const e of list) if (ok(e)) S.mem[name] = (S.mem[name] ?? 0) + 1;
  S.mem[seen] = list.at(-1)?.seq ?? S.mem[seen];
}
/** Blows that broke the Vanish and landed. */
export const ambushes = (S) => S.all('vanishBreak', (e) => e.why === 'attack').filter((b) => S.hits((e) => e.t - b.t >= -0.1 && e.t - b.t < 1)).length;
/** The most enemies struck at once (with one power). */
export const struck = (S) => S.all('hit', (e) => e.mine).reduce((most, e) => Math.max(most, distinct(S.all('hit', (o) => o.mine && o.t >= e.t && o.t - e.t <= 0.2).map((o) => o.npc))), 0);
/** The last fight of each place: all of them out of it. */
export const beaten = (need, text) => ({ label: 'Objetivo', text, need, count: (S) => S.foes.filter((f) => !f.ally && (f.down || f.surrendered)).length });
export const style = (text, need, f) => ({ label: 'Con estilo', text, need, count: f });

const STEEL_LEVEL = [
  { skill: 'steel_light_push', foes: [],
    what: 'Empuja el metal que tenés en la mira. Lo más liviano que tu poder sale despedido; lo fijo o más pesado no se mueve: te empuja a vos.',
    stats: [['Movés hasta', (l) => `${num(powerMass(equivLevel('steel_light_push', l)))} kg`], ['Alcance', same('40 m')]],
    how: ['Mirá una caja chica y mantené {steel_light_push}: vuela ella. Con la grande, a nivel 1 te mueve a vos; a nivel 5 la movés vos.',
      'Parate entre el lingote y la fundición, saltá con {Espacio} y, mirando el lingote, mantené {steel_light_push}: salís para el lado contrario.',
      'Soltá apenas pasás la altura del techo y caé encima. {Espacio} sostenido al caer te frena.'],
    goal: 'roof',
    goals: [{ text: 'Mandá a volar una caja suelta', count: (S) => S.n('grip', (e) => e.which === 'push' && (e.kind === 'body' ? e.mass <= 60 : !S.game.physics)) },
      { text: 'Subí al techo de la fundición empujando los lingotes', count: (S) => S.reached(S.goals.roof) && S.ctl.onFloor }] },
  { skill: 'steel_combat_coin', foes: [soldier(-3, 0), soldier(3, -2), soldier(0, -7)],
    what: 'Una moneda a máxima velocidad. Contra un enemigo es un disparo; contra el piso o una pared cercana queda clavada y te impulsa.',
    stats: [['Daño máximo', same(num(COIN.MAX_DAMAGE))], ['Se ancla', same('hasta a 25 m')], ['Entre impulsos', same('1 s')]],
    how: ['Fijá a uno con la {rueda}: un toque de {steel_combat_coin} le llega hasta 30 m.',
      'Mirá el piso un poco adelante tuyo y mantené {steel_combat_coin}: subís. Si tenés a uno fijado, hacelo en un solo movimiento: la cámara vuelve sola a él.',
      'En el aire, mirá al soldado y mantené {steel_combat_coin}: desde arriba no te alcanzan.'],
    goals: [{ text: 'Acertale tres monedas', need: 3, count: (S) => S.hits((e) => e.kind === 'coin') },
      { text: 'Impulsate con una moneda y acertá dos desde el aire', need: 2, count: (S) => S.hits((e) => e.kind === 'coin' && e.air && e.t > (S.mem.up ?? Infinity)) }],
    tick: (S) => { if (!S.ctl.onFloor && S.game.steel.grips.push.target?.kind === 'coin') S.mem.up ??= S.time; } },
  { skill: 'steel_shotgun', foes: [soldier(0, -1, { hostile: true }), soldier(-1.4, -5, { hostile: true }), soldier(1.4, -7, { hostile: true })],
    what: 'Cinco monedas en abanico al soltar la tecla. De cerca entran todas y lo levantan del piso; de lejos se abren y pegan flojo.',
    stats: [['Daño', (l) => `×${num(skillStat('steel_shotgun', 'damage', l))}`], ['Alcance', power('steel_shotgun', STEEL.SHOTGUN.RANGE, 'm')], ...use('steel_shotgun')],
    how: ['No la gastes de lejos: esperá a que el primero entre al callejón.', 'A menos de 2,5 m, mantené {steel_shotgun}, apuntá al pecho y soltá.',
      'Quedó aturdido: {clic} enseguida, el golpe al aturdido es crítico. En el aire, el retroceso te saca del medio.'],
    goals: [{ text: 'Acertá tres perdigones', need: 3, count: (S) => S.n('impact', (e) => e.id === 'steel_shotgun') },
      { text: 'Levantá a uno a quemarropa', count: (S) => S.n('blast') }] },
  { skill: 'steel_coin_shield', foes: [soldier(0, 0, { hostile: true }), soldier(-4, -3, { hostile: true }), soldier(4, -3, { hostile: true })],
    what: 'Monedas que giran alrededor tuyo y desvían golpes cuerpo a cuerpo. No frenan proyectiles y no te impiden pegar.',
    stats: [['Monedas', (l) => shieldCount(equivLevel('steel_coin_shield', l))], ['Desvía', (l) => `${Math.round(shieldBlockChance(shieldCount(equivLevel('steel_coin_shield', l))) * 100)} %`], ['Dura', same('5,5 s')]],
    how: ['Esperá a tenerlos encima: dura poco.', 'Activalo con {steel_coin_shield} y pegá con {clic} sin parar: los golpes desviados no te cortan el combo.',
      'Al terminar las monedas vuelven al monedero. No tiene recarga: levantalo otra vez cuando se caiga.'],
    goals: [{ text: 'Desviá un golpe', count: (S) => S.n('deflected') },
      { text: 'Pegá cinco veces con el escudo puesto', need: 5, count: (S) => S.mem.shielded ?? 0 }],
    tick: (S) => count(S, 'shielded', 'punch', () => S.game.steelSkills.shield > 0) },
  { skill: 'steel_magnetic_field', alert: true, foes: [{ kind: 'lanzamonedas', at: [-5, -3] }, { kind: 'lanzamonedas', at: [5, -5] }, soldier(0, 8, { hostile: true })],
    what: 'Cinco segundos en que las monedas enemigas rebotan y vuelven a quien las tiró. Con el escudo puesto, además, revienta en una onda de monedas.',
    stats: [['Radio', same('3,5 m')], ['Dura', same('5 s')], ['Onda con escudo', same('hasta 25 de daño, en 8 m')], ...use('steel_magnetic_field')],
    how: ['Los lanzamonedas tiran ráfagas de tres: activalo cuando salga la primera.', 'Contra los que te rodean: {steel_coin_shield}, esperá a que se peguen y {steel_magnetic_field}. La onda les pega a todos.',
      'Mientras dura, avanzá hacia el tirador: él mismo se lastima.'],
    goals: [{ text: 'Devolvé tres monedas', need: 3, count: (S) => S.n('deflect') },
      { text: 'Escudo y campo: reventá la onda sobre un enemigo', count: (S) => S.n('nova') && S.n('impact', (e) => e.id === 'steel_magnetic_field') }] },
  { title: 'La fundición entera', alert: true, foes: [soldier(-4, 2, { hostile: true }), soldier(4, 2, { hostile: true }), soldier(0, -2, { hostile: true }), { kind: 'lanzamonedas', at: [-8, -8] }, { kind: 'lanzamonedas', at: [8, -10] }],
    what: 'Todo junto, como en una pelea de verdad: tres que se te vienen encima y dos que tiran desde atrás.',
    how: ['{steel_coin_shield} cuando lleguen los tres y {steel_magnetic_field} con ellos pegados: la onda los abre y devuelve las monedas.', '{steel_shotgun} al primero que se levante.',
      'Impulsate con {steel_combat_coin} al piso y bajá a los tiradores desde arriba.'],
    goals: [beaten(5, 'Vencé a los cinco'), style('Usá cuatro poderes de acero', 4, (S) => distinct(S.all('cast').map((e) => e.id)))] },
];

const IRON_LEVEL = [
  { skill: 'iron_pull', foes: [],
    what: 'Trae hacia vos el metal que tenés en la mira. Lo fijo o más pesado que tu poder te lleva a vos: es tu soga. Apretado en el aire, balancea.',
    stats: [['Movés hasta', (l) => `${num(powerMass(equivLevel('iron_pull', l)))} kg`], ['Alcance', same('40 m')]],
    how: ['Mirá un farol o una anilla y mantené {iron_pull}: vas hacia él. Una caja chica viene a vos.', 'Corré, saltá desde la plataforma y en el aire mantené {iron_pull}: te colgás del pórtico.',
      'No lo sueltes: pasado el punto más alto engancha solo la viga siguiente. Pasada la última, soltalo y frená en el aire hasta la repisa de piedra.'],
    goal: 'ledge',
    goals: [{ text: 'Enganchate a un ancla fija', count: (S) => S.n('grip', (e) => e.which === 'pull' && e.kind === 'fixed') || (S.mem.swung ?? 0) },
      { text: 'Cruzá de pórtico en pórtico hasta la repisa', count: (S) => S.reached(S.goals.ledge) && (S.mem.swung ?? 0) >= 2 }],
    tick: (S) => { const n = S.game.steel.stats.swings; S.mem.base ??= n; S.mem.swung = n - S.mem.base; } },
  { skill: 'iron_swing', foes: [],
    what: 'Te clavás a un ancla a 30 m y colgás conservando la velocidad. Al soltar salís despedida.',
    stats: [['Alcance', same('30 m')], ['Impulso al soltar', (l) => `×${num(skillStat('iron_swing', 'power', l))}`], ['Tope', same('28 m/s')], ...use('iron_swing')],
    how: ['Corré hacia la grúa, saltá y mantené {iron_swing} mirando el gancho.', 'Dejate caer: la velocidad sale de la bajada.', 'Soltá subiendo, pasado el punto más bajo. Enseguida apuntá al otro gancho y repetí hasta la repisa.'],
    goal: 'shelf',
    goals: [{ text: 'Colgate del gancho de la grúa', count: (S) => S.n('swing', (e) => e.item) },
      { text: 'Soltá en la subida a más de 12 m/s', count: (S) => S.n('swingEnd', (e) => e.speed > 12 && e.vy > 0) }] },
  { skill: 'iron_claw', foes: [soldier(0, -6), soldier(-5, -9), soldier(5, -9)],
    what: 'Agarra a alguien por el metal que lleva y lo arrastra hasta tu puño. Llega aturdido.',
    stats: [['Aturde', power('iron_claw', IRON.DRAG_STUN)], ['Peso máximo', (l) => `${num(powerMass(l) * IRON.MASS_FACTOR)} kg`], ...use('iron_claw')],
    how: ['Fijá al del medio con la {rueda} y apretá {iron_claw}: lo sacás de su grupo.', 'En cuanto llega, {clic}: el golpe al aturdido es crítico y vale el doble.', 'También corta un ataque o trae a un tirador que no te deja acercarte.'],
    goals: [{ text: 'Traé a un soldado hasta vos', count: (S) => S.n('arrived') },
      { text: 'Pegale el crítico antes de que se recupere', count: (S) => S.all('arrived').some((a) => S.n('punch', (e) => e.npc === a.npc && e.crit && e.t - a.t < 1.8)) }] },
  { skill: 'iron_snatch', foes: [soldier(0, -2, { hostile: true }), soldier(4, -5, { hostile: true })],
    what: 'Le sacás el arma de la mano. La sostenés en el aire y a los 2 s sale sola hacia él.',
    stats: [['Daño del arma', hurt('iron_snatch', IRON.WEAPON_DAMAGE * Math.min(IRON.THROW_SPEED / 20, 1.5))], ['Desarmado', same('8 s')], ...use('iron_snatch')],
    how: ['Usalo sobre el que más pega: sin la lanza golpea a puños y no te puede bloquear.', 'El arma queda flotando delante tuyo. Cuando sale lo sigue aunque corra, y al herirlo la recupera: pegale antes.', 'Si no querés esperar, empujala con {steel_light_push}: sale en ese momento.'],
    goals: [{ text: 'Desarmá a un soldado', count: (S) => S.n('snatch') }, { text: 'Que su propia arma lo hiera', count: (S) => S.n('weaponHit') }] },
  { skill: 'iron_well', foes: [soldier(-6, -4, { hostile: true }), soldier(6, -4, { hostile: true }), soldier(-8, 2, { hostile: true }), soldier(8, 2, { hostile: true }), soldier(0, -8, { hostile: true })],
    what: 'Un punto que junta el metal suelto y a todos los que llevan armadura, aunque no quieran.',
    stats: [['Dura', power('iron_well', IRON.WELL_TIME)], ['Radio', same(`${IRON.WELL_RADIUS} m`)], ['Alcance', same(`${IRON.WELL_RANGE} m`)], ...use('iron_well')],
    how: ['Tiralo en el medio del grupo, no encima tuyo: {iron_well} mirando el piso entre ellos.', 'Esperá un segundo a que se amontonen.', 'Entrá y pegá. Solo junta; con Embestida, Estallido o la onda de acero es la mejor forma de pegarles a todos.'],
    goals: [{ text: 'Juntá a tres en el pozo', need: 3, count: (S) => S.mem.held ?? 0 },
      { text: 'Pegales a dos distintos adentro del pozo', need: 2, count: (S) => S.mem.inWell?.size ?? 0 }],
    tick: (S) => {
      const w = S.game.ironSkills.well;
      if (w) S.mem.held = Math.max(S.mem.held ?? 0, S.foes.filter((f) => !f.down && Math.hypot(f.position.x - w.point.x, f.position.z - w.point.z) < 3).length);
      count(S, 'wellHits', 'punch', (e) => { const there = !!w && Math.hypot(e.npc.position.x - w.point.x, e.npc.position.z - w.point.z) < 4; if (there) (S.mem.inWell ??= new Set()).add(e.npc); return there; });
    } },
  { title: 'La cantera entera', alert: true, foes: [soldier(-5, 0, { hostile: true }), soldier(5, 0, { hostile: true }), soldier(-3, -6, { hostile: true }), soldier(3, -6, { hostile: true }), { kind: 'atraedor', at: [0, -12] }],
    what: 'Cuatro lanceros y un atraedor, que frena tus monedas. El hierro no hace mucho daño: te da la posición y el orden.',
    how: ['{iron_well} al centro para que no te rodeen.', '{iron_snatch} al que quede suelto y {iron_claw} al atraedor.', '{clic} siempre sobre el aturdido.'],
    goals: [beaten(5, 'Vencé a los cinco'), style('Tres golpes críticos', 3, (S) => S.n('punch', (e) => e.crit))] },
];

export const frenzy = (S) => { S.mem.stack = Math.max(S.mem.stack ?? 0, S.game.pewterSkills.frenzyStacks); };
const PEWTER_LEVEL = [
  { skill: 'pewter_dash', foes: [soldier(0, -1, { hostile: true })],
    what: 'Un tirón corto hacia donde te movés (hacia atrás si estás quieta). Mientras dura no te pueden tocar.',
    stats: [['Intocable', power('pewter_dash', PEWTER.DASH_INVULN)], ['Velocidad', same('15 m/s o más')], ...use('pewter_dash')],
    how: ['Dejá que el soldado levante la lanza.', 'Cuando la baja, {pewter_dash} hacia adelante o de costado: el golpe pasa de largo y quedás a su espalda.', 'De espaldas, {clic}: todo golpe por atrás es crítico.'],
    goals: [{ text: 'Usá el paso', count: (S) => S.n('dash') },
      { text: 'Esquivá un golpe con el paso', count: (S) => S.all('dodge').some((d) => S.n('dash', (e) => d.t - e.t >= 0 && d.t - e.t < 0.9)) }] },
  { skill: 'pewter_charge', foes: [soldier(0, 4), soldier(0.5, 1), soldier(-0.5, -2), soldier(0.3, -5)],
    what: 'Te lanzás hacia donde mirás y te llevás puesto todo lo que haya en el camino.',
    stats: [['Daño', (l) => num(PEWTER.CHARGE_DAMAGE * 1.75 * skillStat('pewter_charge', 'damage', l))], ['Aturde', same('1,5 s')], ['Distancia', same('unos 9 m')], ...use('pewter_charge')],
    how: ['Buscá la línea: movete hasta que queden uno detrás del otro.', 'A unos 4 m del primero, {pewter_charge}. Pega una vez a cada uno que toca.', 'Quedan aturdidos: date vuelta y {clic}, el primer golpe es crítico.'],
    goals: [{ text: 'Embestí a un soldado', count: (S) => S.n('impact', (e) => e.id === 'pewter_charge') },
      { text: 'Llevate a tres de una sola embestida', need: 3, count: (S) => burst(S.all('impact', (e) => e.id === 'pewter_charge'), 0.7) }] },
  { skill: 'pewter_riposte', foes: (p) => [soldier(0, 0, { hostile: true, level: p === 'max' ? 'dificil' : 'medio' })],   // (he has to outlive the counter)
    what: 'Una ventana en la que el golpe que te entre de frente se frena solo, rompe la guardia del otro y lo contraataca.',
    stats: [['Ventana', power('pewter_riposte', PEWTER.RIPOSTE_WINDOW)], ['Contraataque', (l) => num(PEWTER.RIPOSTE_DAMAGE * 1.75 * skillStat('pewter_riposte', 'damage', l))], ['Aturde', same('2,5 s')], ...use('pewter_riposte')],
    how: ['Miralo de frente y esperá. Tarda medio segundo en bajar la lanza.', 'Apretá {pewter_riposte} cuando empieza el movimiento, no antes.', 'Quedó abierto: {clic}. No sirve contra el golpe al piso del koloss.'],
    goals: [{ text: 'Contragolpeá un ataque', count: (S) => S.n('riposte') },
      { text: 'Aprovechá la guardia rota con un crítico', count: (S) => S.all('riposte').some((r) => S.n('punch', (e) => e.npc === r.npc && e.crit && e.t >= r.t && e.t - r.t < 2.8)) }] },
  { skill: 'pewter_postpone', alert: true, foes: [{ kind: 'koloss', at: [0, -2], size: 2.2, level: 'medio' }, soldier(-5, 0, { hostile: true, level: 'medio' }), soldier(5, 0, { hostile: true, level: 'medio' })],
    what: 'Por un rato no perdés vida. Lo que te pegaron se anota y lo pagás de a poco después; esa deuda nunca te mata.',
    stats: [['Dura', power('pewter_postpone', PEWTER.POSTPONE_TIME)], ['Se paga en', same('5 s')], ...use('pewter_postpone')],
    how: ['Guardala para cuando te rodean o estás por morir.', 'Con {pewter_postpone} puesta no esquives: quedate pegando y aguantá los golpes.', 'Al terminar, alejate: mientras pagás perdés vida de verdad y otro golpe sí te mata.'],
    goals: [{ text: 'Aguantá golpes con Postergar (daño)', need: 10, count: (S) => S.mem.owed ?? 0 },
      { text: 'Postergá 25 de daño y terminá de pagar viva', count: (S) => S.all('postponeEnd', (e) => e.owed >= 25).some((e) => S.time - e.t > 5.2) }],
    tick: (S) => { if (S.game.pewterSkills.postponing) S.mem.owed = Math.max(S.mem.owed ?? 0, Math.round(S.game.pewterSkills.owed)); } },
  { skill: 'pewter_frenzy', alert: true, foes: [{ kind: 'koloss', at: [0, -1], size: 2.4, level: 'medio' }],
    what: 'Cada golpe seguido te hace pegar más rápido. Si dejás de pegar dos segundos, vuelve a cero.',
    stats: [['Dura', power('pewter_frenzy', PEWTER.FRENZY_TIME)], ['Por golpe', same('+12 %, hasta 6')], ['Máximo', same('+72 % de velocidad')], ...use('pewter_frenzy')],
    how: ['Elegí a alguien que aguante: contra un soldado se desperdicia.', 'Activá {pewter_frenzy} ya pegada a él y no cortes el {clic}.', 'Rodá para esquivar y volvé antes de 2 s: no perdés lo acumulado.'],
    goals: [{ text: 'Activá el frenesí y encadená dos golpes', need: 2, count: (S) => S.mem.stack ?? 0 }, { text: 'Llegá al máximo: seis golpes seguidos', need: 6, count: (S) => S.mem.stack ?? 0 }],
    tick: frenzy },
  { title: 'El cuartel entero', alert: true, foes: [{ kind: 'koloss', at: [0, -6], size: 2.6 }, soldier(-5, 0, { hostile: true }), soldier(5, 0, { hostile: true }), soldier(0, 3, { hostile: true })],
    what: 'Un koloss y tres lanceros. El peltre gana de cerca si elegís cuándo recibir y cuándo no.',
    how: ['{pewter_charge} a través de los tres primeros.', '{pewter_riposte} al lancero que se levante y críticos.', 'Para el final, {pewter_postpone} y {pewter_frenzy} juntas contra el koloss.'],
    goals: [beaten(4, 'Vencé a los cuatro'), style('Frenesí al máximo', 6, (S) => S.mem.stack ?? 0)], tick: frenzy },
];

export const ROUNDS = [soldier(-5, 4, { route: [[-9, 4], [9, 5]] }), soldier(4, -2, { route: [[8, -3], [-7, -2]] }), soldier(-2, -8, { route: [[-9, -7], [4, -12]] })];
const TIN_LEVEL = [
  { skill: 'tin_senses', burn: ['tin'], foes: [soldier(-3, -3, { route: [[-5, -3], [5, -3]], face: [1, 0] })],
    what: 'Pasiva: con el estaño encendido ves más lejos en la noche y sentís a la gente a través de las paredes.',
    stats: [['Se enciende con', same('F4')], ['Gasta', same('lo que quema el estaño')]],
    how: ['El estaño ya está encendido acá ({F4} lo apaga y lo prende). El humo claro detrás del muro es un soldado.', 'Fijate para qué lado camina y esperá a que te dé la espalda.', 'Rodeá el muro agachada ({Alt}) y {clic}: por la espalda siempre es crítico.'],
    goals: [{ text: 'Sentí a alguien a través del muro', count: (S) => S.mem.through ?? 0 },
      { text: 'Pegale por la espalda', count: (S) => S.mem.backs ?? 0 }],
    tick: (S) => { count(S, 'backs', 'punch', (e) => e.behind); if (S.game.senses.seen.some((s) => s.through)) S.mem.through = 1; } },
  { skill: 'tin_read', burn: ['tin'], foes: [soldier(0, -1, { hostile: true })],
    what: 'Pasiva: con estaño encendido, el que va a atacarte se marca antes del golpe. Esquivar justo te hace más rápida.',
    stats: [['Velocidad', (l) => `+${num(TIN.HASTE * 100 * skillStat('tin_read', 'power', l))} %`], ['Dura', power('tin_read', TIN.HASTE_TIME)]],
    how: ['No mires la lanza: mirá la marca sobre su cabeza.', 'Cuando la marca se cierra, {doble toque} de una dirección: la voltereta justa es la del último instante.', 'Con la velocidad extra, rodealo y pegale por la espalda.'],
    goals: [{ text: 'Leé dos ataques', need: 2, count: (S) => S.n('read') }, { text: 'Esquivá justo', count: (S) => S.n('haste') }] },
  { skill: 'tin_mark', foes: [soldier(0, 0), soldier(-3, -6), soldier(3, -7)],
    what: 'Marcás a uno: recibe un 25 % más de daño tuyo y lo ves aunque se esconda.',
    stats: [['Daño tuyo', same('+25 %')], ['Dura', power('tin_mark', TIN.MARK_TIME)], ['Alcance', same('80 m')], ...use('tin_mark')],
    how: ['Marcá antes de empezar, desde lejos: {tin_mark} no avisa.', 'Elegí al que más aguanta o al más peligroso, no al que muere solo.', 'Gastá todo lo fuerte en esos segundos: se multiplica con traición, crítico y provocado.'],
    goals: [{ text: 'Marcá a un soldado', count: (S) => S.n('impact', (e) => e.id === 'tin_mark') },
      { text: 'Hacele 40 de daño mientras está marcado', need: 40, count: (S) => Math.round(S.damage((e) => e.marked)) }] },
  { skill: 'tin_trail', foes: ROUNDS,
    what: 'De los tres más cercanos que no te vieron, ves por dónde vinieron y por dónde van a pasar.',
    stats: [['Dura', power('tin_trail', TIN.TRAIL_TIME)], ['Enemigos', same('3')], ['Pasos', same('10 atrás, 10 adelante')], ...use('tin_trail')],
    how: ['Usalo quieta y escondida: {tin_trail}. Las flechas van hacia donde caminan.', 'Elegí el hueco que queda atrás del que acaba de pasar.', 'De caja en caja hasta el aro. Si te ven, {8} y otra vez.'],
    goal: 'far',
    goals: [{ text: 'Revelá las rondas', count: (S) => S.n('trail') }, { text: 'Llegá al aro sin que te vean', count: (S) => S.n('trail') && S.unseen && S.reached(S.goals.far) }] },
  { skill: 'tin_extreme', foes: [[-9, 8], [9, 8], [-9, 0], [9, 0], [-9, -8], [9, -8]].map(([x, z]) => soldier(x, z, { face: [Math.sign(x), 0] })),
    what: 'Por un rato ves a todos a 45 m, en tiempo real y a través de todo.',
    stats: [['Dura', power('tin_extreme', TIN.EXTREME_TIME)], ['Radio', same('45 m')], ...use('tin_extreme')],
    how: ['Antes de entrar a un lugar cerrado, {tin_extreme}: contá cuántos hay y hacia dónde miran.', 'Entrá a los cuartos donde te dan la espalda.', 'Un crítico por la espalda y salí: los demás oyen la pelea, y vos los ves venir.'],
    goals: [{ text: 'Sentí a cinco a la vez', need: 5, count: (S) => S.mem.most ?? 0 }, { text: 'Sorprendé a uno por la espalda mientras dura', count: (S) => S.mem.backs ?? 0 }],
    tick: (S) => { const on = S.game.senses.tin.extreme(); if (on) S.mem.most = Math.max(S.mem.most ?? 0, S.game.senses.seen.length); count(S, 'backs', 'punch', (e) => on && e.behind); } },
  { title: 'La noche entera', burn: ['tin'], foes: [...ROUNDS, { kind: 'ojo', at: [8, -10] }],
    what: 'Tres rondas y un Ojo de estaño, que da la alarma si te ve. Vos ves más que ellos: pegá primero.',
    how: ['{tin_trail} desde la entrada para saber por dónde pasan.', '{tin_mark} al Ojo: es el que llama a los demás.', 'Un golpe por la espalda y a la oscuridad antes de que lleguen.'],
    goals: [beaten(4, 'Vencé a los cuatro'), style('Tres golpes críticos', 3, (S) => S.n('punch', (e) => e.crit))] },
];

const ZINC_LEVEL = [
  { skill: 'zinc_provoke', foes: [soldier(-4, 0), soldier(0, -3), soldier(4, 0)],
    what: 'Enfurecés a todos los que tengas a 20 m: vienen corriendo a pegarte a vos y reciben más daño.',
    stats: [['Dura', power('zinc_provoke', ZINC.PROVOKE_TIME)], ['Reciben', same('+25 % de daño')], ['Radio', same('20 m')], ...use('zinc_provoke')],
    how: ['Elegí primero dónde pelear: {zinc_provoke} los trae a vos.', 'Enfurecidos corren más, pero reciben un 25 % más: gastá ahí tu daño.', 'Cada uno queda con una carga de cinc. Con tres en uno podés usar el Estallido.'],
    goals: [{ text: 'Provocá a tres juntos', need: 3, count: (S) => best(S.all('provoked')) }, { text: 'Pegales cuatro veces mientras están furiosos', need: 4, count: (S) => S.hits((e) => e.rioted) }] },
  { skill: 'zinc_rally', alert: true, foes: [soldier(-2.5, 8, { ally: true }), soldier(2.5, 8, { ally: true }), soldier(-3, -4, { hostile: true }), soldier(3, -4, { hostile: true }), { kind: 'encendedor', at: [0, -11] }],
    what: 'Vos y los tuyos a 15 m pegan más fuerte y no sienten las emociones del enemigo.',
    stats: [['Daño', same('+25 %')], ['Dura', power('zinc_rally', ZINC.RALLY_TIME)], ['Radio', same('15 m')], ...use('zinc_rally')],
    how: ['Los dos que tenés al lado son tuyos: te siguen y pelean con vos.', '{zinc_rally} justo antes de chocar, con ellos cerca.', 'El encendedor del fondo te enfurece de lejos: con la Arenga no te hace nada. Andá por él.'],
    goals: [{ text: 'Arengá a tus dos aliados', need: 2, count: (S) => best(S.all('rally')) - 1 }, { text: 'Cinco golpes tuyos con la Arenga puesta', need: 5, count: (S) => S.mem.rallied ?? 0 }],
    tick: (S) => count(S, 'rallied', 'punch', () => S.game.zincSkills.rallied) },
  { skill: 'zinc_discord', foes: [soldier(0, -1), soldier(-2.5, -4), soldier(2.5, -4)],
    what: 'Después de una barra de 3 s, uno de ellos se da vuelta y pelea contra los suyos.',
    stats: [['Controlado', power('zinc_discord', ZINC.DISCORD_TIME)], ['Barra', same('3 s o más')], ['Alcance', same('25 m')], ...use('zinc_discord')],
    how: ['Empezá de lejos: si te hieren o lo perdés de vista, se corta.', 'Fijalo con la {rueda} y {zinc_discord}. Tiene que tener a otro cerca: solo, se queda quieto.', 'No le pegues a él: andá por el que esté peleando con él.'],
    goals: [{ text: 'Controlá a uno', count: (S) => S.n('controlled') }, { text: 'Que les pegue dos veces a los suyos', need: 2, count: (S) => S.n('hit', (e) => e.by && S.all('controlled').some((c) => c.npc === e.by)) }] },
  { skill: 'zinc_contagion', foes: [soldier(0, 5), soldier(-4, -4), soldier(4, -4), soldier(-2, -7), soldier(2, -6)],
    what: 'Copia la emoción que tenga uno a todos los que lo rodean.',
    stats: [['Radio', same('12 m')], ['Dura', power('zinc_contagion', ZINC.CONTAGION_TIME)], ...use('zinc_contagion')],
    how: ['Acercate solo hasta que el primero entre en los 20 m de {zinc_provoke}: los del fondo no se enteran.', 'Apuntale a él y {zinc_contagion}: la furia salta al resto, más lejos de lo que llega Provocar.', 'También copia lo del latón: un desalentado desalienta a todo el grupo.'],
    goals: [{ text: 'Contagiá a uno', count: (S) => best(S.all('contagion')) }, { text: 'Contagiá a tres de una vez', need: 3, count: (S) => best(S.all('contagion')) }] },
  { skill: 'zinc_burst', foes: [soldier(0, -1), soldier(-2.2, -3), soldier(2.2, -3), soldier(0, -5)],
    what: 'Hace explotar a uno que junte tres cargas de cinc y enfurece a los de al lado.',
    stats: [['Daño', hurt('zinc_burst', ZINC.BURST_DAMAGE)], ['Alrededor', same('60 % en 6 m')], ['Cargas', same('3, duran 20 s')], ...use('zinc_burst')],
    how: ['Primera carga: {zinc_discord} al del medio desde lejos. Sus compañeros se amontonan con él.', 'Segunda y tercera: {zinc_provoke} y {zinc_contagion} sobre el mismo.', 'Con tres puntos sobre su cabeza, {zinc_burst}. Tenés 20 s desde la última carga.'],
    goals: [{ text: 'Juntá tres cargas en uno', need: 3, count: (S) => best(S.all('charge')) }, { text: 'Que el estallido alcance a tres', need: 3, count: (S) => best(S.all('burst')) }] },
  { title: 'La revuelta entera', foes: [soldier(-2.5, 14, { ally: true }), soldier(2.5, 14, { ally: true }), soldier(-5, -2), soldier(0, -2), soldier(5, -2), soldier(-3, -7), soldier(3, -7), { kind: 'encendedor', at: [0, -12] }],
    what: 'Dos de los tuyos y vos contra seis. El cinc gana haciendo que el grupo trabaje para vos.',
    how: ['{zinc_discord} a uno del medio antes de que te vean.', '{zinc_provoke}, {zinc_contagion} y {zinc_burst} sobre él.', '{zinc_rally} con tus dos aliados al lado para terminar.'],
    goals: [beaten(6, 'Vencé a los seis'), style('Un estallido', 1, (S) => S.n('burst'))] },
];

const BRASS_LEVEL = [
  { skill: 'brass_calm', foes: [soldier(0, -2), soldier(-5, -6), soldier(5, -6)],
    what: 'Después de una barra de 3 s lo dormís. El golpe que lo despierta vale el doble.',
    stats: [['Dormido', power('brass_calm', BRASS.CALM_TIME)], ['Barra', same('3 s o más')], ['Alcance', same('25 m')], ...use('brass_calm')],
    how: ['Fijalo con la {rueda} desde lejos y {brass_calm}. No lo pierdas de vista hasta que se llene.', 'Contra un grupo, dormí al más peligroso y peleá con los demás.', 'Para terminarlo, el primer {clic} sale crítico: que sea tu golpe más fuerte.'],
    goals: [{ text: 'Dormí a un soldado', count: (S) => S.n('calmed') },
      { text: 'Despertalo con un crítico', count: (S) => S.all('calmed').some((c) => S.n('punch', (e) => e.npc === c.npc && e.crit && e.t > c.t && e.t - c.t < 17)) }] },
  { skill: 'brass_dishearten', alert: true, foes: [{ kind: 'violento', at: [0, -3] }],
    what: 'Le quitás las ganas: pega un 40 % menos y va un 40 % más lento.',
    stats: [['Dura', power('brass_dishearten', BRASS.DISHEARTEN_TIME)], ['Su daño', same('−40 %')], ...use('brass_dishearten')],
    how: ['Es instantáneo: {brass_dishearten} al que más pega, apenas empieza la pelea.', 'Lento no te alcanza: entrá, {clic} dos veces y salí corriendo.', 'Con Contagio de cinc se lo pasás a todo el grupo.'],
    goals: [{ text: 'Desalentá al violento', count: (S) => S.mem.low ?? 0 }, { text: 'Hacele 35 de daño mientras está desalentado', need: 35, count: (S) => Math.round(S.damage((e) => e.disheartened)) }],
    tick: (S) => { if (S.foes.some((f) => f.disheartened)) S.mem.low = 1; } },
  { skill: 'brass_field', foes: [soldier(-3, 0, { hostile: true }), soldier(0, -2, { hostile: true }), soldier(3, 0, { hostile: true }), soldier(0, -6, { hostile: true })],
    what: 'Una zona en el piso donde todo el que entra se mueve a la mitad.',
    stats: [['Dura', power('brass_field', BRASS.FIELD_TIME)], ['Radio', same('6 m')], ['Velocidad', same('50 %')], ...use('brass_field')],
    how: ['Cae 8 m adelante tuyo, o sobre el que tengas fijado.', 'Ponela entre ellos y vos cuando vienen: {brass_field}.', 'Quedate en el borde: llegan de a uno. Es la mejor zona para la Metralla o para escapar.'],
    goals: [{ text: 'Poné la zona', count: (S) => S.casts('brass_field') }, { text: 'Frená a tres a la vez', need: 3, count: (S) => S.mem.slowed ?? 0 }],
    tick: (S) => { S.mem.slowed = Math.max(S.mem.slowed ?? 0, S.foes.filter((f) => f.slowed && !f.down).length); } },
  { skill: 'brass_yield', foes: [soldier(0, 0, { hp: 0.5, level: 'medio', hostile: true }), soldier(4, -4, { hp: 0.5, level: 'medio', hostile: true })],
    what: 'Al que le quede menos de un cuarto de vida se rinde: suelta el arma y no pelea más.',
    stats: [['Vida del enemigo', same('menos del 25 %')], ['Te da', same('media experiencia y su botín')], ...use('brass_yield')],
    how: ['Estos dos ya vienen golpeados. Bajalos con {clic} mirando su barra de vida.', 'Debajo del cuarto, {brass_yield}: es instantáneo, aunque esté por pegarte.', 'En un grupo saca a uno de la pelea sin gastar los últimos golpes. Los jefes no se rinden.'],
    goals: [{ text: 'Rendí a un soldado', count: (S) => S.foes.filter((f) => f.surrendered).length }, { text: 'Terminá sin matar a ninguno', need: 2, count: (S) => S.foes.filter((f) => f.surrendered).length }] },
  { skill: 'brass_relief', alert: true, foes: [{ kind: 'aplacador', at: [-4, -3] }, { kind: 'encendedor', at: [4, -3] }],
    what: 'Te limpiás, vos y los tuyos, de lo que les hicieron con cinc y latón.',
    stats: [['Radio', same('15 m')], ['Limpia', same('furia, calma, miedo, lentitud')], ...use('brass_relief')],
    how: ['El aplacador no te deja avivar y el encendedor te enfurece: mirá los efectos sobre tu barra.', 'Esperá a tener un efecto encima y {brass_relief}: si lo usás antes, se pierde.', 'Lo vuelven a poner si te siguen viendo: aprovechá para llegar al primero y {clic}.'],
    goals: [{ text: 'Dejate afectar', count: (S) => S.mem.felt ?? 0 }, { text: 'Limpiate con el efecto puesto', count: (S) => S.mem.clean ?? 0 }],
    tick: (S) => { const { metals } = S.game, on = !!(metals.flareBlocked || metals.rioted); if (on) S.mem.felt = 1; count(S, 'clean', 'relief', () => S.mem.was || on); S.mem.was = on; } },
  { title: 'El salón entero', alert: true, foes: [{ kind: 'violento', at: [0, -4], level: 'facil' }, soldier(-5, 0, { hostile: true }), soldier(5, 0, { hostile: true }), soldier(0, -9, { hostile: true })],
    what: 'Cuatro invitados que no quieren bailar. Con latón casi no hace falta pegar: gastalos, dormilos, rendilos.',
    how: ['{brass_field} en el medio y {brass_dishearten} al violento.', '{brass_calm} al último para pelear contra menos.', '{brass_yield} a cada uno que baje del cuarto de vida.'],
    goals: [beaten(4, 'Sacá a los cuatro de la pelea'), style('Rendí a uno', 1, (S) => S.foes.filter((f) => f.surrendered).length)] },
];

const COPPER_LEVEL = [
  { skill: 'copper_vanish', foes: [soldier(0, -2, { hostile: true }), soldier(-4, -5, { hostile: true })],
    what: 'Te volvés invisible. Se rompe al atacar, y ese golpe es a traición.',
    stats: [['Dura', power('copper_vanish', COPPER.VANISH_TIME)], ['Traición', same('+50 % de daño')], ...use('copper_vanish')],
    how: ['Con los dos encima, {copper_vanish}: te pierden y se quedan buscando.', 'Rodealo sin tocarlo: a menos de 1,5 m te descubre.', 'Por la espalda, {clic}: traición y crítico juntos, el triple de un golpe común. Si vas a usar otra habilidad, que sea antes de desvanecerte.'],
    goals: [{ text: 'Desvanecete', count: (S) => S.casts('copper_vanish') },
      { text: 'Rompelo con un golpe a traición', count: ambushes }] },
  { skill: 'copper_decoy', foes: [soldier(-4, 0, { hostile: true }), soldier(0, -3, { hostile: true }), soldier(4, 0, { hostile: true })],
    what: 'Dejás una copia tuya de cobre. Van a pegarle a ella y al tercer golpe explota.',
    stats: [['Dura', power('copper_decoy', COPPER.DECOY_TIME)], ['Atrae', same('25 m')], ['Explosión', same('aturde 1,5 s en 6 m')], ...use('copper_decoy')],
    how: ['Tiralo cuando vienen todos: {copper_decoy} y salí para el costado.', 'Se amontonan alrededor. No los interrumpas: tienen que pegarle tres veces.', 'Cuando explota quedan aturdidos: entrá con {clic}, todo es crítico.'],
    goals: [{ text: 'Engañá a dos', need: 2, count: (S) => best(S.all('decoyCount')) }, { text: 'Que la explosión aturda a dos', need: 2, count: (S) => S.mem.caught ?? 0 }],
    tick: (S) => { if (S.n('decoyBlast') > (S.mem.blasts ?? 0)) { S.mem.blasts = S.n('decoyBlast'); S.mem.caught = Math.max(S.mem.caught ?? 0, S.foes.filter((f) => f.stunned && !f.down).length); } } },
  { skill: 'copper_cloud', burn: ['copper'], foes: [{ kind: 'buscador', at: [-6, 4] }, { kind: 'buscador', at: [7, -6] }, soldier(0, -3, { route: [[-8, -3], [8, -3]] })],
    what: 'Humo de cobre: adentro nadie te ve ni siente lo que quemás, y el que entra se desorienta.',
    stats: [['Dura', power('copper_cloud', COPPER.CLOUD_TIME)], ['Radio', same('5 m')], ['A la vez', same('3 nubes')], ...use('copper_cloud')],
    how: ['Cae 6 m adelante: {copper_cloud} y entrá.', 'Desde adentro tirá la siguiente: con tres encadenadas cruzás la calle entera.', 'Con el cobre encendido ({F7}, ya está) los buscadores no te sienten, pero sí te ven: por eso el humo. Si te descubren, {8} y otra vez.'],
    goal: 'door',
    goals: [{ text: 'Metete en una nube', count: (S) => S.mem.inside ?? 0 }, { text: 'Cruzá la calle por el humo sin que te vean', count: (S) => S.mem.inside && S.unseen && S.reached(S.goals.door) }],
    tick: (S) => { if (S.game.copperSkills.cloudList.some((c) => c.pos.distanceTo(S.ctl.position) < 5)) S.mem.inside = 1; } },
  { skill: 'copper_mirror', alert: true, foes: [{ kind: 'aplacador', at: [-4, -2] }, { kind: 'encendedor', at: [4, -2] }],
    what: 'Por un rato las emociones rebotan: el que te quiere calmar se calma, el que te quiere enfurecer se enfurece.',
    stats: [['Dura', power('copper_mirror', COPPER.MIRROR_TIME)], ['Inmune', same('a cinc y latón')], ...use('copper_mirror')],
    how: ['Esperá a estar a menos de 20 m y a la vista de los dos.', '{copper_mirror}: el aplacador se aplaca solo.', 'Aplacado no se defiende: {clic} crítico. El otro, furioso, recibe un 25 % más.'],
    goals: [{ text: 'Devolvé una emoción', count: (S) => S.n('mirrored') },
      { text: 'Pegale mientras sufre la suya', count: (S) => S.all('mirrored').some((m) => S.hits((e) => e.npc === m.npc && e.t > m.t && e.t - m.t < 3)) }] },
  { skill: 'copper_step', reserve: 0.25, dry: true, alert: true, foes: [soldier(0, 0, { hostile: true }), { kind: 'aplacador', at: [0, -8] }],
    what: 'Un tirón que deja una estela de cobre. Parada en ella recuperás reserva de todos los metales y te limpiás.',
    stats: [['Estela', power('copper_step', COPPER.STEP_TRAIL)], ['Recuperás', same('8 por s de cada metal')], ['Radio', same('2,5 m')], ...use('copper_step')],
    how: ['Acá empezás casi sin reservas y no vuelven solas.', '{copper_step} para salir del golpe, y volvé a pararte sobre la estela: no te vayas lejos.', 'Cinco segundos adentro son 40 de cada metal: alcanza para una ronda entera de habilidades.'],
    goals: [{ text: 'Usá el paso de humo', count: (S) => S.casts('copper_step') }, { text: 'Recuperá 15 de cada metal en la estela', need: 15, count: (S) => Math.round(S.mem.gain ?? 0) }],
    tick: (S) => { const r = S.game.metals.reserve.iron; if (S.game.copperSkills.stepping && r > (S.mem.iron ?? r)) S.mem.gain = (S.mem.gain ?? 0) + r - S.mem.iron; S.mem.iron = r; } },
  { title: 'El refugio entero', alert: true, foes: [soldier(-5, 0, { hostile: true }), soldier(5, 0, { hostile: true }), soldier(0, -4, { hostile: true }), { kind: 'buscador', at: [-6, -9] }, { kind: 'aplacador', at: [6, -9] }],
    what: 'Cinco te buscan. El cobre no pega: decide quién te ve y cuándo.',
    how: ['{copper_decoy} y al costado: que queden aturdidos juntos.', '{copper_vanish} y traición al que quede solo.', '{copper_cloud} para cortar la pelea y {copper_step} para volver a llenarte.'],
    goals: [beaten(5, 'Vencé a los cinco'), style('Dos golpes a traición', 2, ambushes)] },
];

const BRONZE_LEVEL = [
  { skill: 'bronze_pulse', burn: ['copper'], foes: [['violento', -12, 6], ['nacido', 12, 6], ['buscador', 0, 4], ['ojo', -13, -5], ['atraedor', 0, -8], ['lanzamonedas', 13, -5]].map(([kind, x, z]) => ({ kind, at: [x, z] })),
    what: 'Reconocés a todos a 40 m: qué son, qué tan fuertes y qué metal queman, aunque haya paredes.',
    stats: [['Dura', power('bronze_pulse', BRONZE.RECOGNIZE)], ['Radio', same('40 m')], ...use('bronze_pulse')],
    how: ['Antes de elegir por dónde entrar, {bronze_pulse}: leé los carteles.', 'Ellos también sienten: el Buscador y el Nacido notan el metal que quemás. Con el cobre encendido ({F7}, ya está) no te encuentran.', 'Entre los seis hay un Nacido de la bruma, el más peligroso. Encontralo y pegale antes que a nadie.'],
    goals: [{ text: 'Reconocé a cuatro', need: 4, count: (S) => best(S.all('pulseCount')) },
      { text: 'Que tu primer golpe sea al Nacido de la bruma', count: (S) => S.n('pulseCount') && S.all('hit', (e) => e.mine)[0]?.npc.kind === 'nacido' }] },
  { skill: 'bronze_probe', also: { brass_calm: 1 }, foes: [{ kind: 'violento', at: [0, -3] }],
    what: 'Le bajás la resistencia alomántica a uno. Todo lo que le hagas después con metales entra más fácil.',
    stats: [['Resistencia', same('−30 %')], ['Dura', power('bronze_probe', BRONZE.PROBE_TIME)], ['Alcance', same('40 m')], ...use('bronze_probe')],
    how: ['Solo no hace daño: es el primer paso de otra. Acá tenés prestado Aplacar.', 'Desde lejos, {bronze_probe} y enseguida {brass_calm}: la barra se llena antes y resiste menos.', 'El mismo uso antes de Discordia. Dura mucho: sondeá al más fuerte ni bien empieza.'],
    goals: [{ text: 'Sondeá al violento', count: (S) => S.n('probed') }, { text: 'Dormilo mientras está sondeado', count: (S) => S.all('calmed').some((c) => S.n('probed', (p) => p.npc === c.npc && p.t < c.t)) }] },
  { skill: 'bronze_warning', burn: ['bronze'], alert: true, foes: [{ kind: 'lanzamonedas', at: [-5, 5] }, { kind: 'lanzamonedas', at: [6, -2] }],
    what: 'Pasiva: con bronce encendido, una flecha te dice de dónde viene un ataque que sale de lejos.',
    stats: [['Avisa desde', same('más de 20 m')], ['Color', same('el del metal que te ataca')]],
    how: ['Avanzá de cobertura en cobertura: las paredes bajas paran las monedas.', 'La flecha aparece cuando sale la primera de tres: rodá ({doble toque}) hacia el costado, no hacia atrás.', 'Si la flecha está a tu espalda, hay otro: date vuelta antes de seguir.'],
    goals: [{ text: 'Sentí dos ataques lejanos', need: 2, count: (S) => S.n('warning') }, { text: 'Que dos golpes avisados no te den', need: 2, count: (S) => S.all('warning', (w) => S.time - w.t > 1 && !S.n('hurt', (e) => e.t >= w.t && e.t - w.t < 1)).length }] },
  { skill: 'bronze_reserves', burn: ['bronze'], alert: true, foes: [{ kind: 'violento', at: [-5, -3] }, { kind: 'lanzamonedas', at: [0, -8] }, { kind: 'atraedor', at: [5, -3] }],
    what: 'Pasiva: con bronce encendido ves cuánto le queda de cada metal a un alomántico y cuántos segundos le duran.',
    stats: [['Muestra', same('% y segundos de cada metal')], ['De quién', same('el reconocido o el cercano')]],
    how: ['{bronze_pulse} y mirá los tres carteles: metal, porcentaje y segundos.', 'El que aviva gasta rápido: aguantá a la defensiva y pegale cuando se le acabe.', 'Primero el que quema acero: es el único que te pega de lejos.'],
    goals: [{ text: 'Leé las reservas de uno (fijalo 2 s)', need: 2, count: (S) => Math.floor(S.mem.read ?? 0) }, { text: 'Vencé primero al que quema acero', count: (S) => S.all('hit', (e) => e.killed && e.mine)[0]?.npc.kind === 'lanzamonedas' }],
    tick: (S, dt) => { const n = S.game.lockOn.target; if (n?.recognized && n.burning?.length) S.mem.read = (S.mem.read ?? 0) + dt; } },
  { skill: 'bronze_heartbeat', burn: ['bronze'], foes: [soldier(-2.5, 8, { ally: true }), soldier(2.5, 8, { ally: true }), soldier(-4, -3), soldier(4, -3), { kind: 'violento', at: [0, -7] }],
    what: 'Por un buen rato, todo lo que tengas reconocido también lo ven tus compañeros.',
    stats: [['Dura', power('bronze_heartbeat', BRONZE.SHARE_TIME)], ['Comparte', same('a los reconocidos')], ...use('bronze_heartbeat')],
    how: ['Comparte solo lo que ya reconociste: primero {bronze_pulse}, siempre.', 'Con los carteles a la vista, {bronze_heartbeat}. Además los deja reconocidos el doble de tiempo.', 'Está pensado para jugar en grupo: con aliados de la máquina se nota menos.'],
    goals: [{ text: 'Compartí lo que sentís', count: (S) => S.casts('bronze_heartbeat') }, { text: 'Compartí a tres con un solo latido', need: 3, count: (S) => best(S.all('shared')) }] },
  { title: 'El cantón entero', burn: ['bronze'], alert: true, foes: [{ kind: 'lanzamonedas', at: [-8, -8] }, { kind: 'violento', at: [0, -4], level: 'facil' }, { kind: 'humeador', at: [5, -9] }, soldier(-4, 0, { hostile: true })],
    what: 'Un grupo que se cubre entre sí: el humeador tapa a los suyos del bronce. Saber a quién pegarle primero es toda la pelea.',
    how: ['{bronze_pulse}: el que no aparece está en la nube del humeador.', 'Usá las flechas para esquivar al lanzamonedas mientras te acercás.', 'Humeador, lanzamonedas, violento: en ese orden.'],
    goals: [beaten(4, 'Vencé a los cuatro'), style('Que el violento caiga último', 1, (S) => S.foes.every((f) => f.down) && S.all('hit', (e) => e.killed).at(-1)?.npc.kind === 'violento')] },
];

const PASSIVE = ['tin_senses', 'tin_read', 'bronze_warning', 'bronze_reserves'], OWN_KEY = ['steel_light_push', 'iron_pull', 'steel_combat_coin'];
/** Powers that go in a slot (the coin, the push and the pull have their own keys; the passives, none). */
export const inSlots = (ids) => ids.filter((s) => !OWN_KEY.includes(s) && !PASSIVE.includes(s));
const level = (id, metal, name, place, stations) => {
  const ids = stations.map((s) => s.skill).filter(Boolean);
  return { id: `metal-${id}`, kind: 'metal', metal, scene: metal, name, place, stations, slots: inSlots(ids),
    // (the push, the pull and the coin, at 1 everywhere: what everybody starts with)
    skills: (p) => ({ ...Object.fromEntries(OWN_KEY.map((s) => [s, 1])), ...Object.fromEntries(ids.map((s) => [s, p === 'max' ? 5 : 1])) }) };
};

export const METAL_LEVELS = [
  level('acero', 'steel', 'Acero', 'La fundición', STEEL_LEVEL), level('hierro', 'iron', 'Hierro', 'La cantera', IRON_LEVEL),
  level('peltre', 'pewter', 'Peltre', 'El cuartel', PEWTER_LEVEL), level('estano', 'tin', 'Estaño', 'Los callejones', TIN_LEVEL),
  level('cinc', 'zinc', 'Cinc', 'La revuelta', ZINC_LEVEL), level('laton', 'brass', 'Latón', 'El salón Venture', BRASS_LEVEL),
  level('cobre', 'copper', 'Cobre', 'El refugio', COPPER_LEVEL), level('bronce', 'bronze', 'Bronce', 'El cantón', BRONZE_LEVEL),
];
