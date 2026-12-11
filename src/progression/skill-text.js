// Qué hace cada habilidad (L17), copiado tal cual de Godot: skill_tree.gd, DESCRIPTIONS. Los textos
// que dependen del nivel (Escudo, Campo) los arma skill-tree.js describe().
export const DESCRIPTIONS = {
  steel_light_push: "Mantén la tecla apuntando a un metal dentro del círculo de la mira: lo empuja lejos de ti. Lo fijo (farolas, rejas, anclas) o más pesado que tu poder no se mueve: te empuja a ti en sentido contrario. Lo más liviano sale despedido y casi no te mueve.\nTu poder de empuje es tu peso en el nivel 1 y sube con cada nivel de este poder: mueves cosas cada vez más pesadas que tú, y con más fuerza.",
  steel_combat_coin: "Clic derecho: lanza una moneda hacia donde apuntas. Si apuntas a algo fijo (suelo, pared, farola) a menos de 25 m, la moneda queda clavada al instante y el empuje empieza ya: sirve para frenar una caída, saltar o desplazarte. Mantén el clic para seguir empujando; si te interpones con algo, el lazo se corta.\nSi apuntas a un enemigo, un objeto suelto o algo más lejos, sale como proyectil rápido (60 m/s) que hiere al chocar.\nTe empuja solo cuando la moneda está clavada en algo fijo o más pesado que tu poder. Entre impulsos hay 1 s de recarga.\nCayendo, la moneda sale siempre hacia abajo (al menos 55° bajo la horizontal). En el aire, un aro suave en la mira te avisa cuando lo que apuntas está a distancia para impulsarte con la moneda.\nMejora: el empuje gana fuerza con cada nivel de la Moneda.",
  iron_pull: "Mantén la tecla apuntando a un metal dentro del círculo de la mira: lo trae hacia ti. Lo más liviano que tu poder viene curvando si te mueves; una moneda se guarda al tocarte y otro objeto puede golpearte. Lo fijo o más pesado que tu poder (farolas, rejas, techos) no se mueve: te acerca a él, así puedes subir a un techo.\nAl soltar la tecla, lo que traías cae con la física normal. Al terminar un agarre pasa solo al siguiente metal dentro del círculo.\nTu poder de tirón es tu peso en el nivel 1 y sube con cada nivel de este poder, igual que la fuerza.",
  pewter_charge: "Un toque: te lanzas hacia donde miras unos 0,4 s a gran velocidad; a quien toques en el camino lo golpeas, lo empujas y lo dejas aturdido 1,5 s. Más fuerte con el peltre encendido.\nRecarga: 7 s. Gasta 5 de reserva.",
  tin_senses: "Pasiva: con estaño quemando ves más lejos y mejor en la bruma y la noche, y te recuperas antes de un golpe (más aún avivando). Es lo que hace el estaño desde el principio.",
  tin_mark: "Un toque apuntando a un enemigo: lo marcas 15 s y recibe un 25 % más de daño tuyo. Si lo ves de frente, su silueta se remarca con fuerza. Si hay una pared, ves un humo más denso y concentrado de donde estaba hace solo 0,2 s.\nEl estaño arde mientras dura.\nRecarga: 25 s. Gasta 5 de reserva.",
  tin_extreme: "Un toque: durante 12 s ves a todos los que estén hasta 45 m. De frente, se remarca su silueta; detrás de paredes, un humo más marcado que con Oído agudo, en tiempo real.\nEl estaño arde mientras dura.\nRecarga: 40 s. Gasta 20 de reserva.",
  brass_calm: "Un toque sobre el enemigo que apuntás (25 m): barra de calma de 3 s (más larga cuanta más resistencia alomántica tenga; puede resistirla). Se corta si lo perdés de vista o te hieren. Llena, queda dormido 10 s y no te ataca. Un golpe lo despierta y ese primer golpe pega más.\nQuien quema cobre lo resiste.\nRecarga: 18 s. Gasta 5 de reserva.",
  brass_dishearten: "Un toque apuntando a un NPC: pierde las ganas de pelear 10 s. Pega un 40 % menos, se mueve más lento y no bloquea ni esquiva.\nRecarga: 18 s. Gasta 5 de reserva.",
  brass_yield: "Un toque apuntando a un enemigo con menos del 25 % de vida: se rinde. Suelta el arma y su botín, y te da la mitad de su experiencia sin morir. Los jefes no se rinden.\nRecarga: 25 s. Gasta 10 de reserva.",
  copper_vanish: "Un toque: 8 s invisible para los enemigos; los que te tenían de objetivo (hasta 35 m) te pierden y se quedan buscando. Se rompe si atacás, lanzás otra habilidad, te golpean o alguien se te pega. El golpe que la rompe es a traición: +50 % de daño.\nRecarga: 20 s. Gasta 5 de reserva.",
  copper_decoy: "Un toque: dejás un clon quieto de cobre delante tuyo, 10 s. Los enemigos a 25 m lo ven como si fueras vos (Distraído) y van a pegarle; a los 3 golpes, o al acabarse, explota: los de alrededor te pierden 3 s y quedan aturdidos 1,5 s.\nRecarga: 18 s. Gasta 10 de reserva.",
  bronze_pulse: "Un toque: reconoce a los enemigos a 40 m (a los que están en una nube de cobre, no). 30 s: arriba de la cabeza ves su tipo, su nivel y los metales que queman, a través de las paredes. No baja su resistencia.\nQuemando bronce, además, sentís sus pulsos y lees sus metales de cerca.\nRecarga: 12 s. Gasta 5 de reserva.",
  steel_shotgun: "Mantené la tecla apuntando y soltá: lanzás 5 monedas que se abren en cono: a quemarropa entran todas y el enemigo sale volando; de lejos pegan pocas y más flojo (unos 9 m; después caen y se recogen). El empujón te lleva hacia atrás. Necesita 5 monedas en el monedero. Más nivel: más daño y más alcance.",
  steel_coin_rain: "Mantené la tecla y apuntá (hasta 40 m): ves el círculo donde va a caer. Al soltar, salen monedas de tus manos al aire (20 por nivel: 100 en el 5), se juntan y a los 2 s caen en cono: durante 4 s la zona (5 m) hiere cada medio segundo y frena al 60 % a los de adentro. La mitad se pierde al tocar el piso; la otra mitad queda para recoger (a mano o con el Imán). Con el nivel, más monedas y una zona más grande.\nRecarga: 15 s. Gasta las monedas que tira y 10 de reserva.",
  iron_coin_magnet: "Mantené la tecla: las monedas del piso a menos de 15 m vuelan hacia vos y se guardan al tocarte. Cada segundo que lo mantenés (hasta 10) suma 1 s de recarga, que corre al soltar.",
  iron_swing: "Te anclás a algo fijo, mantenés el tirón y conservás el impulso; al soltar salís disparado. Soltás y apuntás a otra para encadenar.",
  iron_claw: "Tirás de un enemigo que lleve metal hasta tu puño y lo aturdís un instante. Solo agarra a quien lleve algo de metal encima.",
  iron_snatch: "Le sacás el arma metálica de la mano; con un empuje de acero la sostenés 2 s en el aire y se lanza sola hacia él: lo hiere y la recupera. Si antes le tirás un empuje de acero, sale con ese empuje.",
  iron_well: "Un punto que, unos segundos, junta hacia él el metal suelto y a los enemigos con armadura (6 s, a 14 m a la redonda).",
  pewter_dash: "Un tirón corto hacia donde ibas (hacia atrás si estás quieto) en el que no te pueden dañar durante 0,4 s: los golpes cuerpo a cuerpo fallan.",
  pewter_riposte: "Abrís una ventana de 0,7 s: el golpe cuerpo a cuerpo de frente que entre en ella se frena, rompe la guardia del enemigo (aturdido 2,5 s) y recibe tu contraataque.",
  pewter_postpone: "5 s sin perder vida: el daño se acumula y después se paga en cuotas durante 5 s. Si lo acumulado te matara, se corta y quedás con 1 de vida.",
  pewter_frenzy: "10 s en que cada golpe seguido (a menos de 2 s del anterior) suma +12 % de velocidad de ataque, hasta 6 golpes. Sin golpear 2 s, vuelve a cero.",
  tin_read: "Con estaño encendido, el ataque enemigo se marca antes de salir; esquivar justo da un haste de +25 % de velocidad de movimiento durante 4 s. El tiempo no se frena.",
  tin_trail: "De los 3 enemigos más cercanos ves 10 pasos del pasado y 10 del futuro (su patrulla) como un halo de bruma de estaño que se difumina del pasado al futuro. Dura 8 s; solo de los que todavía no te vieron.",
  zinc_provoke: "Un toque: enardece a los enemigos a 20 m, 6 s; vienen a pegarte a vos. Deja 1 carga de cinc en cada uno (máx. 3, 20 s).\nRecarga: 16 s. Gasta 5 de reserva.",
  zinc_rally: "Un toque: vos y tu grupo a 15 m (aliados y compañeros) hacen +25 % de daño y no sienten las emociones de los enemigos, 10 s.\nRecarga: 30 s. Gasta 10 de reserva.",
  zinc_discord: "Un toque sobre el enemigo que apuntás (25 m): barra de 3 s (más larga cuanta más resistencia alomántica tenga). Se corta si lo perdés de vista o te hieren. Si sale, queda controlado 10 s: pelea contra el enemigo que tenga más cerca y, si no hay otro, se queda quieto. Deja 1 carga de cinc.\nRecarga: 45 s. Gasta 20 de reserva.",
  zinc_contagion: "Un toque sobre un enemigo con una emoción (enardecido, aplacado, desalentado o huyendo): se la pega a los que tenga a 12 m, 8 s. Deja 1 carga de cinc en él. Sin emoción no hace nada.\nRecarga: 30 s. Gasta 10 de reserva.",
  zinc_burst: "Un toque sobre un enemigo con 3 cargas de cinc (las dejan Provocar, Discordia y Contagio): explota, hace daño en 6 m a los enemigos y los enardece 4 s. Gasta las cargas.\nRecarga: 20 s. Gasta 20 de reserva.",
  brass_field: "Un toque: una zona de 6 m, 8 m adelante tuyo, 8 s. Los enemigos que entran van al 50 % de velocidad.\nRecarga: 30 s. Gasta 10 de reserva.",
  brass_relief: "Un toque: vos y tu grupo a 15 m (aliados y compañeros) se limpian de las emociones: enardecido, aplacado, desalentado, huyendo, lento. Y volvés a poder avivar.\nRecarga: 30 s. Gasta 10 de reserva.",
  copper_cloud: "Humo de cobre de 10 s que tirás 6 m adelante, hasta 3 a la vez. Adentro los enemigos pierden el rastro y se desorientan, y vos no te ven. Gasta cobre mientras exista. Vos la ves como arena en el aire; los aliados, siluetas.\nRecarga: 8 s. Gasta 10 de reserva.",
  copper_mirror: "Un toque: 5 s inmune a las emociones (cinc y latón de un enemigo), y se las devolvés a quien las lanzó.\nRecarga: 30 s. Gasta 10 de reserva.",
  copper_step: "Un dash que deja una estela de cobre 5 s; adentro vos y tu grupo (aliados y compañeros) limpian las emociones que les pusieron y recuperan reserva de todos los metales.\nRecarga: 20 s. Gasta 10 de reserva.",
  bronze_probe: "Un toque, apuntando a un enemigo (40 m): lo reconocés y le bajás 30 % la resistencia alomántica 60 s.\nRecarga: 15 s. Gasta 5 de reserva.",
  bronze_warning: "Pasiva, con bronce encendido: si te atacan desde más de 20 m, una flecha en el borde de la pantalla marca de dónde viene. Del color del metal del ataque; blanca si no lleva metal.",
  bronze_reserves: "Pasiva, con bronce encendido: en el cartel de los alománticos que ves, cuánto les queda de cada metal que queman y en cuántos segundos se les acaba.",
  bronze_heartbeat: "Un toque: 60 s en que lo que tenés reconocido también lo ven tus aliados.\nRecarga: 60 s. Gasta 10 de reserva.",
  atium_shadows: "Un toque: 5 s quemando atium. Ves la sombra de dónde va a estar cada uno, esquivás los golpes de quien no quema atium, tus monedas buscan el blanco y tus golpes no se bloquean (45 % de crítico; 70 % avivando). El atium se gasta solo mientras dura.\nRecarga: 20 s. Cada nivel cuesta 2 puntos.",
  atium_perfect: "Pasiva: cuando el atium te hace esquivar un golpe, el mundo se frena 1 s y tu próximo golpe (en 3 s) es crítico.\nLa cámara lenta, solo jugando solo. Cada nivel cuesta 2 puntos.",
  atium_disarm: "Pasiva: cuando el atium te hace esquivar un golpe, le sacás el arma al que te atacó: 4 s peleando a puños.\nCada nivel cuesta 2 puntos.",
  atium_guided: "Un toque: lanzás hasta 5 monedas, una a cada enemigo distinto a 25 m, que lo siguen hasta pegarle. Gasta una moneda y un 4 % de tu atium por cada una; sin atium no sale.\nRecarga: 15 s. Cada nivel cuesta 2 puntos.",
  atium_read: "Pasiva: con atium encendido, el enemigo que te va a pegar (a 15 m) se marca en rojo antes del golpe, los ataques de los jefes se avisan con el doble de tiempo, y la sombra de cada enemigo te muestra dónde va a estar en 1 s.\nCada nivel cuesta 2 puntos.",
  atium_eternal: "Un toque: 6 s con el mundo al 15 % de velocidad mientras vos te movés normal; cada golpe es crítico. Aviva el atium todo el tiempo: lo gasta muy rápido.\nCon otros jugadores el tiempo no se frena (solo los críticos). Recarga: 90 s. Cada nivel cuesta 2 puntos.",
};

// --- tooltip_parts de skill_tree.gd: el texto, los números del nivel actual y del siguiente, y qué falta ---
import { find, maxLevel, parents, equivLevel, powerMass } from './skill-tree.js';

const FIELD_RADIUS = 3.5, FIELD_DURATION = 5, FIELD_COOLDOWN = 14;
export const shieldCount = (eq) => (eq < 8 ? 0 : eq);
export const shieldBlockChance = (coins) => Math.min(Math.max(0.4 + 0.03 * (coins - 8), 0), 0.8);

/** "3, 7, 11, 15 y 19": el número de cada nivel del poder. */
function perLevel(id, text) {
  const out = [];
  for (let l = 1; l <= maxLevel(id); l++) out.push(text(equivLevel(id, l)));
  return out.length > 1 ? `${out.slice(0, -1).join(', ')} y ${out.at(-1)}` : out[0];
}
const BODIES = {
  steel_coin_shield: () => `Pulsa la tecla: monedas del monedero giran a tu alrededor en órbitas inclinadas que se cruzan, como el escudo de maná de un mago. Cada golpe cuerpo a cuerpo que te den tiene una probabilidad de ser desviado: sin daño ni empuje. No frena proyectiles (para eso está el Campo magnético).\nDura 5,5 s y se retira solo (o pulsando de nuevo): las monedas no se gastan, vuelven al monedero.\nCon más monedas, más probabilidad. Monedas por nivel: ${perLevel('steel_coin_shield', (eq) => String(shieldCount(eq)))}.\nCombinación: la Ráfaga de monedas o el Campo magnético con el escudo puesto lo hacen reventar: sus monedas y muchas más del monedero salen volando, con una onda magnética.`,
  steel_magnetic_field: () => `Durante ${FIELD_DURATION} segundos un campo magnético te rodea (hasta ${Math.trunc(FIELD_RADIUS)} m): las monedas y proyectiles metálicos enemigos que se acercan se desvían y vuelven hacia quien los lanzó, con su misma velocidad y daño. Es la defensa contra ataques a distancia.\nCombinación: el Imán de monedas con el campo puesto trae todas las monedas cercanas, rebotan hacia afuera y el campo se rompe en una onda de choque. Encenderlo con el Escudo de monedas puesto hace reventar el escudo.\nRecarga: ${FIELD_COOLDOWN} s. Gasta 10 de reserva.`,
};

/** Los números de un poder en un nivel equivalente (escala vieja 1-20). '' = sin números. */
function numbers(id, eq, levels) {
  switch (id) {
    case 'steel_light_push': case 'iron_pull':
      return `mueves objetos de hasta ${Math.round(powerMass(eq))} kg, con ${Math.round(3 * Math.max(eq - 1, 0))} % más de fuerza; lo más pesado o fijo te mueve a ti.`;
    case 'steel_combat_coin': return `el empuje de la moneda tiene ${Math.round(3 * Math.max(eq - 1, 0))} % más de fuerza.`;
    case 'steel_coin_shield': return `${shieldCount(eq)} monedas, ${Math.round(shieldBlockChance(shieldCount(eq)) * 100)} % de probabilidad de desviar un golpe.`;
  }
  return '';
}

/** { body, now, unlock } de una habilidad con `levels` (id → puntos), como tooltip_parts de Godot. */
export function describe(id, levels) {
  const s = find(id);
  if (!s) return { body: '', now: '', unlock: '' };
  const lvl = levels[id] ?? 0, top = maxLevel(id), lines = [];
  const at = (l) => numbers(id, equivLevel(id, l), levels);
  if (lvl >= 1 && at(lvl)) lines.push(`Ahora (nivel ${lvl}/${top}): ${at(lvl)}`);
  if (lvl < top && at(lvl + 1)) lines.push(`Nivel ${lvl + 1}: ${at(lvl + 1)}`);
  const missing = parents(id).filter((p) => (levels[p] ?? 0) < 1).map((p) => find(p).name);
  return { body: BODIES[id]?.() ?? DESCRIPTIONS[id] ?? '', now: lines.join('\n'), unlock: missing.length ? `Necesita: ${missing.join(', ')}.` : '' };
}
