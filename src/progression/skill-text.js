// Qué hace cada habilidad (L17), copiado tal cual de Godot: skill_tree.gd y feru_tree.gd, DESCRIPTIONS. Los textos
// que dependen del nivel (Ráfaga, Imán, Escudo, Campo, Lanza) los arma skill-tree.js describe().
export const DESCRIPTIONS = {
  steel_light_push: "Mantén la tecla apuntando a un metal dentro del círculo de la mira: lo empuja lejos de ti. Lo fijo (farolas, rejas, anclas) o más pesado que tu poder no se mueve: te empuja a ti en sentido contrario. Lo más liviano sale despedido y casi no te mueve.\nTu poder de empuje es tu peso en el nivel 1 y sube con cada nivel de este poder: mueves cosas cada vez más pesadas que tú, y con más fuerza.",
  steel_combat_coin: "Clic derecho: lanza una moneda hacia donde apuntas. Si apuntas a algo fijo (suelo, pared, farola) a menos de 25 m, la moneda queda clavada al instante y el empuje empieza ya: sirve para frenar una caída, saltar o desplazarte. Mantén el clic para seguir empujando; si te interpones con algo, el lazo se corta.\nSi apuntas a un enemigo, un objeto suelto o algo más lejos, sale como proyectil rápido (60 m/s) que hiere al chocar.\nTe empuja solo cuando la moneda está clavada en algo fijo o más pesado que tu poder. Entre impulsos hay 1 s de recarga.\nCayendo, la moneda sale siempre hacia abajo (al menos 55° bajo la horizontal). En el aire, un aro suave en la mira te avisa cuando lo que apuntas está a distancia para impulsarte con la moneda.\nMejora: el empuje gana fuerza con cada nivel de la Moneda.",
  iron_pull: "Mantén la tecla apuntando a un metal dentro del círculo de la mira: lo trae hacia ti. Lo más liviano que tu poder viene curvando si te mueves; una moneda se guarda al tocarte y otro objeto puede golpearte. Lo fijo o más pesado que tu poder (farolas, rejas, techos) no se mueve: te acerca a él, así puedes subir a un techo.\nAl soltar la tecla, lo que traías cae con la física normal. Al terminar un agarre pasa solo al siguiente metal dentro del círculo.\nTu poder de tirón es tu peso en el nivel 1 y sube con cada nivel de este poder, igual que la fuerza.",
  iron_drag: "Un toque apuntando a un enemigo que lleve metal: lo arrastra hacia ti durante 1,5 s a 16 m/s y, al llegar a unos 2 m, queda aturdido 1 s. Necesita línea de visión.\nSolo arrastra a quien pese hasta tu poder de tirón (sube con los niveles del Tirón básico).\nRecarga: 6 s.",
  iron_hook: "Un toque apuntando a cualquier superficie fija a menos de 25 m (el mismo alcance que la moneda del clic derecho): clava una moneda ahí (gasta 1) y una soga te tira hacia ella hasta unos 28 m/s. Frenas al llegar y, durante un momento, los golpes casi no te lastiman. Sirve para trepar y cruzar entre techos sin depender de farolas.\nRecarga: 3 s.",
  iron_disarm: "Un toque apuntando a un enemigo con arma metálica: el arma sale despedida y cae al piso a mitad de camino entre él y tú; durante 8 s ese enemigo pega un 70 % menos. Con hierro puedes tirar del arma que cayó.\nRecarga: 8 s.",
  iron_mass_yank: "Un toque: tira de todos los enemigos con metal en 12 m a la vez y los junta en un anillo a tu alrededor; quedan aturdidos 1,2 s. Solo a los que pesan hasta tu poder de tirón (sube con los niveles del Tirón básico).\nRecarga: 20 s.",
  pewter_endurance: "Pasiva: mientras quemas peltre aguantas más: gastas menos aguante, lo recuperas antes y recibes menos daño y menos empujón.\nQuemando: ~40 % menos daño; avivando: ~55 % menos.",
  pewter_charge: "Un toque: te lanzas hacia donde miras unos 0,4 s a gran velocidad; a quien toques en el camino lo golpeas, lo empujas y lo dejas aturdido 1,5 s. Más fuerte con el peltre encendido.\nRecarga: 8 s.",
  pewter_strike: "Pasiva: con peltre pegas más fuerte y más rápido: +75 % de daño y más empuje cuerpo a cuerpo; avivando, más aún.",
  pewter_slam: "Un toque en el suelo: golpeas la tierra con una onda de choque de 6 m que daña, empuja y aturde 1,2 s a todos los que te rodean.\nRecarga: 12 s.",
  pewter_last_stand: "Pasiva: cuando un golpe te dejaría por debajo del 20 % de vida, sobrevives (con 1 de vida como mínimo), eres intocable 3 s y te curas un 40 % de tu vida en ese tiempo. Se activa sola.\nRecarga: 60 s.",
  pewter_fury: "Un toque: durante 8 s el peltre arde avivado sin gastar metal, y pegas un 30 % más fuerte. Al terminar quedas sin aliento un momento.\nRecarga: 45 s.",
  tin_senses: "Pasiva: con estaño quemando ves más lejos y mejor en la bruma y la noche, y te recuperas antes de un golpe (más aún avivando). Es lo que hace el estaño desde el principio.",
  tin_focus: "Un toque: durante 5 s la cámara hace zoom (el campo de visión baja un 40 %) y tienes un 25 % más de probabilidad de crítico.\nRecarga: 20 s.",
  tin_ear: "Pasiva: con estaño quemando «oyes» a la gente cercana (hasta 22 m, más si avivas). Si la ves de frente, solo se remarca su silueta con un borde tenue. Si una pared te la tapa, ves una estela de humo sin forma definida que sale de donde estaba hace 0,5 s.",
  tin_mark: "Un toque apuntando a un enemigo: lo marcas 15 s y recibe un 25 % más de daño tuyo. Si lo ves de frente, su silueta se remarca con fuerza. Si hay una pared, ves un humo más denso y concentrado de donde estaba hace solo 0,2 s.\nEl estaño arde mientras dura.\nRecarga: 25 s.",
  tin_clear_mind: "Un toque: durante 12 s casi nada te descontrola. Los relámpagos no te encandilan, no te aplacan ni te enardecen, los golpes apenas te empujan ni te hacen perder el equilibrio y tu guardia no se rompe. Además se te quita al instante lo que tengas encima.\nRecarga: 30 s.",
  tin_extreme: "Un toque: durante 12 s ves a todos los que estén hasta 45 m. De frente, se remarca su silueta; detrás de paredes, un humo más marcado que con Oído agudo, en tiempo real.\nEl estaño arde mientras dura.\nRecarga: 35 s.",
  zinc_fury: "Un toque apuntando a un NPC: lo enardecés 10 s. Ataca más seguido, no retrocede y recibe un 25 % más de daño. Si mientras dura mata a otro NPC, te llevás el 50 % de la experiencia de esa muerte.\nQuien quema cobre lo resiste.\nRecarga: 12 s.",
  zinc_panic: "Un toque apuntando a un NPC: suelta la guardia y huye de vos 8 s. Si es un guardia, abandona su puesto. Los que están cerca y lo ven huir se asustan con la mitad.\nRecarga: 20 s.",
  zinc_greed: "Un toque: lanzás una moneda adonde apuntás y los NPC a 12 m de ella van a buscarla, sin hacerte caso, durante 6 s. Los guardias dejan su puesto. Sirve de señuelo y combina con el acero.\nCuesta una moneda. Recarga: 18 s.",
  zinc_tame: "Un toque apuntando a un NPC común: te sigue y pelea por vos 45 s. Los fuertes duran menos y los jefes no se dejan. Mientras está domado, toda la experiencia de lo que mate es tuya.\nSolo uno a la vez: domar a otro suelta al anterior.\nRecarga: 40 s.",
  zinc_contagion: "Pasiva: la Ira y el Pánico que pongas en un NPC se pasan a los que están a 6 m, con la mitad de duración. La ira pelea en cadena y el miedo se vuelve una huida en masa.",
  zinc_storm: "Un toque: a cada NPC a 15 m le das la emoción que mejor le encaja durante 20 s. Ira a los guardias, koloss y alománticos, que se atacan entre ellos (y te llevás el 50 % de la experiencia de esas muertes); pánico a los ciudadanos; y lealtad al más débil que pelee, que pasa a pelear por vos.\nRecarga: 60 s.",
  brass_calm: "Un toque apuntando a un NPC: deja de atacarte y se olvida de vos 10 s. Un golpe tuyo lo despierta.\nQuien quema cobre lo resiste.\nRecarga: 12 s.",
  brass_dishearten: "Un toque apuntando a un NPC: pierde las ganas de pelear 10 s. Pega un 40 % menos, se mueve más lento y no bloquea ni esquiva.\nRecarga: 15 s.",
  brass_quiet: "Pasiva: con latón encendido no llamás la atención y apagás las ganas de pelear. Guardias, soldados, koloss y espectros te notan desde la mitad de distancia; a 8 m los enemigos te pegan un 25 % menos seguido, y un guardia que provocaste se olvida de vos en la mitad del tiempo.",
  brass_yield: "Un toque apuntando a un enemigo con menos del 30 % de vida: se rinde. Suelta el arma y su botín, y te da la mitad de su experiencia sin morir. Los jefes no se rinden.\nRecarga: 20 s.",
  brass_crowd: "Un toque: todos los que tenés delante, hasta 10 m, se calman 6 s. Sirve para escapar o cortar una pelea grande.\nRecarga: 30 s.",
  brass_peace: "Un toque: en 15 m y durante 15 s nadie ataca a nadie, ni los koloss. Los jefes solo bajan el ritmo (quedan desalentados). Si golpeás a alguno, despierta solo ese.\nRecarga: 60 s.",
  copper_vanish: "Un toque: los que te tenían de objetivo (hasta 35 m) te pierden 4 s y se quedan buscando. Tu próximo golpe es a traición: +50 % de daño.\nQuemando cobre, además, el bronce no te detecta y el cinc y el latón ajenos no te hacen nada.\nRecarga: 20 s.",
  copper_decoy: "Un toque: dejás una nube falsa donde estás parado. Durante 6 s los enemigos a 25 m (guardias, koloss, alománticos que te buscan con bronce) van hacia ahí y no te hacen caso. Al que llega, la nube lo encandila 2 s.\nRecarga: 18 s.",
  copper_ambush: "Pasiva: con cobre encendido, pegarle a alguien que no te ve (que no estaba peleando, o que te perdió de vista) hace +50 % de daño.",
  copper_shared: "Un toque: durante 15 s tu domado y los aliados a 8 m quedan bajo tu nube, inmunes al cinc y al latón ajenos.\nRecarga: 30 s.",
  copper_closed_mind: "Pasiva, aunque no quemes cobre: lo que te hagan Aplacadores y Encendedores te dura la mitad, y el Aplacar del Lord Legislador te saca la mitad de aliento.",
  copper_ghost: "Un toque: 10 s en que ningún NPC te ve; pasás entre guardias y koloss. Atacar lo termina, y ese golpe es un crítico (doble de daño).\nRecarga: 60 s.",
  bronze_pulse: "Un toque: una onda de 40 m. Durante 6 s ves a cada alomántico que quema metales a través de las paredes, con lo que quema arriba de la cabeza (aunque no quemes bronce).\nQuemando bronce, además, sentís sus pulsos y lees sus metales de cerca. A los que están en una nube de cobre no los sentís.\nRecarga: 12 s.",
  bronze_foresee: "Pasiva: con bronce encendido, el pulso de un alomántico brilla medio segundo antes de que use un poder; con el Lord Legislador, cuando empieza a preparar uno. Tiempo justo para esquivar o hacer parry.",
  bronze_rhythm: "Pasiva: si le pegás a alguien en el momento que avisa Anticipar (hasta un poco después de su golpe), tu contraataque es un crítico.",
  bronze_hunt: "Un toque: durante 20 s rompe las nubes de cobre a 15 m (los Humeadores no pueden quemar cobre y ves a los que tapaban) y todos los alománticos a 60 m aparecen en la brújula y en el mapa.\nRecarga: 40 s.",
  bronze_resonance: "Pasiva: con bronce encendido, tus golpes a un alomántico que sentís quemar metales hacen +25 % de daño.",
  bronze_counter: "Un toque: una onda que les apaga todos los metales durante 4 s a los alománticos enemigos a 12 m. Se quedan sin poderes y trastabillan.\nRecarga: 60 s.",
  atium_shadows: "Un toque: 5 s quemando atium. Ves la sombra de dónde va a estar cada uno, esquivás los golpes de quien no quema atium, tus monedas buscan el blanco y tus golpes no se bloquean (45 % de crítico; 70 % avivando). El atium se gasta solo mientras dura.\nRecarga: 20 s. Cada nivel cuesta 2 puntos.",
  atium_perfect: "Pasiva: cuando el atium te hace esquivar un golpe, el mundo se frena 1 s y tu próximo golpe (en 3 s) es crítico.\nLa cámara lenta, solo jugando solo. Cada nivel cuesta 2 puntos.",
  atium_disarm: "Pasiva: cuando el atium te hace esquivar un golpe, le sacás el arma al que te atacó: 4 s peleando a puños.\nCada nivel cuesta 2 puntos.",
  atium_guided: "Un toque: lanzás hasta 5 monedas, una a cada enemigo distinto a 25 m, que lo siguen hasta pegarle. Gasta una moneda y un 4 % de tu atium por cada una; sin atium no sale.\nRecarga: 15 s. Cada nivel cuesta 2 puntos.",
  atium_read: "Pasiva: con atium encendido, el enemigo que te va a pegar (a 15 m) se marca en rojo antes del golpe, los ataques de los jefes se avisan con el doble de tiempo, y la sombra de cada enemigo te muestra dónde va a estar en 1 s.\nCada nivel cuesta 2 puntos.",
  atium_eternal: "Un toque: 6 s con el mundo al 15 % de velocidad mientras vos te movés normal; cada golpe es crítico. Aviva el atium todo el tiempo: lo gasta muy rápido.\nCon otros jugadores el tiempo no se frena (solo los críticos). Recarga: 90 s. Cada nivel cuesta 2 puntos.",
  feru_iron_mind: "Mente de hierro: guarda tu peso.\nMantené la tecla para guardar: quedás más liviana (saltás más alto y caés más lento, pero los golpes y empujes te mandan más lejos).\nUn toque saca (doble toque, saca fuerte): quedás más pesada, más lenta, casi no te empujan y tus golpes empujan más.",
  feru_iron_feather: "En el aire: te volvés muy liviana, planeás despacio y no te hacés daño al caer. Liviana, el empuje de acero te lanza más lejos.\nGasta 1 s de carga por segundo; termina al tocar el piso.",
  feru_iron_lead: "En el aire: te volvés muy pesada y caés en picada. Al tocar el piso, una onda aturde y pega en área; daño y radio crecen con la altura de la caída.\nGasta el 15 % de la mente.",
  feru_iron_anvil: "Tu próximo golpe (en 5 s) lleva todo tu peso: hace la mitad más de daño, empuja el triple y tumba.\nGasta el 10 % de la mente.",
  feru_iron_anchor: "4 s inamovible: ningún golpe, empuje ni tirón te mueve, y tus tirones de hierro arrastran hacia vos lo que antes te arrastraba a vos.\nGasta el 20 % de la mente.",
  feru_iron_juggernaut: "5 s corriendo muy pesada: atropellás y tirás a todos los que cruzás, y nada te frena.\nGasta el 35 % de la mente.",
  feru_steel_mind: "Mente de acero: guarda tu velocidad.\nGuardando, te movés un 30 % más lento. Sacando, un 30 % más rápido (sacando fuerte, un 60 %).",
  feru_steel_dash: "8 m casi instantáneos hacia donde vas, como un borrón; mientras dura, los golpes te pasan de largo. No pega: sirve para esquivar o ponerte detrás.\nGasta el 10 % de la mente.",
  feru_steel_wallrun: "Pasiva: sacando y corriendo, si llegás a una pared la subís corriendo unos metros.",
  feru_steel_hands: "Tu combo encadena el doble de rápido mientras dure.\nGasta 1 s de carga por segundo (4 s).",
  feru_steel_evade: "Pasiva: sacando, la voltereta recorre casi el doble.",
  feru_steel_whirl: "Golpeás uno tras otro a todos los enemigos a 10 m (hasta 6), a toda velocidad, y volvés a tu lugar.\nGasta el 40 % de la mente.",
  feru_tin_mind: "Mente de estaño: guarda tus sentidos.\nGuardando, ves apagado, pero te encandilan y te sacuden la mitad. Sacando, ves más lejos (la vista se cierra un poco hacia adelante).",
  feru_tin_trail: "Apuntá a alguien: mientras dure, va dejando un rastro brillante en el piso para seguirlo (aunque se vaya).\nGasta 1 s de carga por segundo.",
  feru_tin_eavesdrop: "Mientras dure, sabés qué piensan hacer los que están a 40 m: aparece sobre cada uno.\nGasta 1 s de carga por segundo.",
  feru_tin_numb: "Pasiva: guardando, los golpes casi no te sacuden.",
  feru_tin_dull: "Mientras dure, no te encandilan ni te sacuden, pero casi no ves.\nGasta 1 s de carga por segundo.",
  feru_tin_echo: "8 s: ves monedas, objetos de metal, puertas y cosas para usar a 30 m, a través de las paredes. Gente no: eso es la alomancia del estaño.\nGasta el 30 % de la mente.",
  feru_pewter_mind: "Mente de peltre: guarda tu fuerza.\nGuardando, pegás un 30 % menos. Sacando, un 30 % más y empujás más (sacando fuerte, un 60 %).",
  feru_pewter_bull: "Pasiva: sacando, tus golpes empujan mucho más a la gente y a las cosas.",
  feru_pewter_grab: "Agarrás a quien tengas adelante (4 m), lo levantás y lo tirás adonde apuntás; queda aturdido.\nGasta el 15 % de la mente.",
  feru_pewter_shove: "Un golpe que lanza lejos a quien tengas adelante; los que estén donde cae también reciben daño.\nGasta el 12 % de la mente.",
  feru_pewter_guardbreak: "Pasiva: sacando, cada golpe rompe la guardia y deja un instante aturdido.",
  feru_pewter_colossus: "8 s: te agrandás, pegás el doble y empujás el doble, y nada te sacude; pero vas más lenta. Al terminar quedás sin aliento.\nGasta el 40 % de la mente.",
  feru_zinc_mind: "Mente de cinc: guarda tu rapidez mental.\nGuardando, las recargas de tus poderes van un 30 % más lentas. Sacando, un 30 % más rápidas (sacando fuerte, un 60 %).",
  feru_zinc_reflex: "Pasiva: sacando, tenés el doble de tiempo para el parry.",
  feru_zinc_instant: "Cortás lo que estés haciendo (golpe, poder) y quedás libre para actuar al instante.\nGasta el 10 % de la mente.",
  feru_zinc_tactician: "Pasiva: sacando, ves sobre cada enemigo a 25 m si está por atacar.",
  feru_zinc_plan: "El próximo poder de alomancia o feruquimia que uses no tiene recarga.\nGasta el 15 % de la mente.",
  feru_zinc_blaze: "Todas tus recargas vuelven a cero.\nGasta el 40 % de la mente.",
  feru_brass_mind: "Mente de latón: guarda tu calor.\nGuardando, te enfriás: vas un poco más lenta, pero tus golpes enfrían y frenan al enemigo. Sacando, tus golpes queman.",
  feru_brass_hand: "Cada golpe prende fuego al enemigo: quema más fuerte y más rato.\nGasta 1 s de carga por segundo.",
  feru_brass_wave: "Un anillo de calor sale de vos y se agranda hasta 12 m: quema y empuja a los que alcanza, sin aturdir.\nGasta el 25 % de la mente.",
  feru_brass_kiln: "Pasiva: sacando, el fuego y los poderes de área te hacen la mitad.",
  feru_brass_furnace: "8 s: quemás a todos los que estén a 6 m.\nGasta el 40 % de la mente.",
  feru_copper_mind: "Mente de cobre: guarda recuerdos.\nGuardando, olvidás por dónde vas: la brújula se apaga. Sacando, aprendés más: +20 % de experiencia.",
  feru_copper_places: "Pasiva: sacando, ves de lejos las puertas y las cosas para usar que tenés cerca (40 m).",
  feru_copper_path: "Mientras dure, una estela en el piso te lleva a tu objetivo.\nGasta 1 s de carga por segundo.",
  feru_copper_scholar: "Pasiva: sacando, otro +20 % de experiencia.",
  feru_copper_faces: "Pasiva: sacando, sobre la gente a 20 m aparece quién es y si es peligrosa.",
  feru_copper_archive: "Ves todo lo que hay para encontrar cerca (60 m): puertas, monedas y objetos de metal, y el camino a tu objetivo.\nGasta el 40 % de la mente.",
  feru_bronze_mind: "Mente de bronce: guarda tu vigilia.\nGuardando, te da sueño: ves con los bordes oscuros y vas un poco más lenta. Sacando, bien despierta: los golpes te sacuden menos.",
  feru_bronze_nap: "Quieta: dormís una siesta y recuperás vida y aguante rápido. Moverte la corta.\nGasta 1 s de carga por segundo.",
  feru_bronze_light_sleep: "Pasiva: en la siesta te despertás sola si un enemigo se acerca a 12 m.",
  feru_bronze_alert: "Pasiva: sacando, los golpes por la espalda te hacen la mitad.",
  feru_bronze_wake: "Te sacás de encima el encandilamiento y la sacudida al instante; se puede usar ya aturdida.\nGasta el 15 % de la mente.",
  feru_bronze_open_eye: "10 s: no te encandilan ni te sacuden, y los golpes por la espalda te hacen la mitad.\nGasta el 30 % de la mente.",
  feru_atium_mind: "Mente de atium: guarda años.\nGuardando, envejecés: menos aguante máximo y un poco más lenta. Sacando, rejuvenecés: recuperás el aguante más rápido y te sacuden menos.",
  feru_atium_young: "Pasiva: sacando, recuperás el aguante el doble de rápido.",
  feru_atium_shake: "Te sacudís todo lo malo: encandilado, aplacado, enardecido, sin aliento y el arrastre del peltre.\nGasta el 20 % de la mente.",
  feru_atium_youth: "Te curás la mitad de la vida y todo el aguante.\nGasta el 50 % de la mente.",
  feru_gold_mind: "Mente de oro: guarda salud.\nGuardando, tu vida máxima baja un 30 % y te curás la mitad de rápido. Sacando, regenerás vida (2 % por segundo; sacando fuerte, 6 %).",
  feru_gold_mend: "Te curás un 25 % de la vida al instante.\nGasta el 20 % de la mente.",
  feru_gold_blood: "Pasiva: sacando, te curás aunque te acaben de pegar (sin esperar).",
  feru_gold_reserve: "Pasiva: la mente de oro guarda un 50 % más.",
  feru_gold_second: "Pasiva: si caés con la mente de oro por la mitad o más, quedás 3 s en el piso y te levantás con la mitad de la vida. Gasta el 50 % de la mente; una vez cada 2 minutos.",
};

// --- tooltip_parts de skill_tree.gd: el texto, los números del nivel actual y del siguiente, y qué falta ---
import { find, maxLevel, parents, equivLevel, powerMass } from './skill-tree.js';

const FAN_MIN_LEVEL = 2, BURST_MIN_LEVEL = 3, FAN_RADIAL_LEVEL = 15, FAN_MIN_ANGLE = 0.5236, FAN_MAX_ANGLE = 5.7596, BURST_CIRCLE = 15;
const FIELD_RADIUS = 3.5, FIELD_DURATION = 5, FIELD_COOLDOWN = 12, SPEAR_COST = 5, SPEAR_COOLDOWN = 4;
const TAU = Math.PI * 2;
/** Siempre impar: 3 en el nivel mínimo y dos más cada 2 niveles. */
export const fanCount = (eq, min = FAN_MIN_LEVEL) => 3 + 2 * Math.max(Math.trunc((eq - min) / 2), 0);
export const fanAngle = (eq, min = FAN_MIN_LEVEL) => (eq >= FAN_RADIAL_LEVEL ? TAU
  : FAN_MIN_ANGLE + (FAN_MAX_ANGLE - FAN_MIN_ANGLE) * Math.min(Math.max((eq - min) / (FAN_RADIAL_LEVEL - 1 - min), 0), 1));
export const shieldCount = (eq) => (eq < 8 ? 0 : eq);
export const shieldBlockChance = (coins) => Math.min(Math.max(0.4 + 0.03 * (coins - 8), 0), 0.8);

const fanText = (noun, eq, min) => (fanAngle(eq, min) >= TAU ? `${fanCount(eq, min)} ${noun}, en círculo completo.`
  : `${fanCount(eq, min)} ${noun}, cono de ${Math.round(fanAngle(eq, min) * 180 / Math.PI)}°.`);
/** "3, 7, 11, 15 y 19": el número de cada nivel del poder. */
function perLevel(id, text) {
  const out = [];
  for (let l = 1; l <= maxLevel(id); l++) out.push(text(equivLevel(id, l)));
  return out.length > 1 ? `${out.slice(0, -1).join(', ')} y ${out.at(-1)}` : out[0];
}
const BODIES = {
  steel_coin_burst: () => `Lanza monedas en abanico hacia donde apunta el ratón. Gasta una moneda del monedero por cada una.\nSiempre sale una cantidad impar, con una moneda justo en el centro, donde apuntas.\nCon cada nivel salen más monedas y el cono se abre hasta cerrar un círculo completo a tu alrededor; las que sobran salen hacia arriba y hacia abajo.\nMonedas por nivel: ${perLevel('steel_coin_burst', (eq) => String(fanCount(eq, BURST_MIN_LEVEL)))}.`,
  iron_coin_magnet: () => `Atrae las monedas sueltas cercanas hacia donde apunta el ratón; vuelan hacia ti y se guardan al tocarte, sin hacerte daño.\nCon cada nivel atrae más monedas y el cono se abre, hasta atraer todas las de alrededor.\nMonedas por nivel: ${perLevel('iron_coin_magnet', (eq) => String(fanCount(eq)))}.`,
  steel_coin_shield: () => `Pulsa la tecla: monedas del monedero giran a tu alrededor en órbitas inclinadas que se cruzan, como el escudo de maná de un mago. Cada golpe cuerpo a cuerpo que te den tiene una probabilidad de ser desviado: sin daño ni empuje. No frena proyectiles (para eso está el Campo magnético).\nDura 5,5 s y se retira solo (o pulsando de nuevo): las monedas no se gastan, vuelven al monedero.\nCon más monedas, más probabilidad. Monedas por nivel: ${perLevel('steel_coin_shield', (eq) => String(shieldCount(eq)))}.\nCombinación: la Ráfaga de monedas o el Campo magnético con el escudo puesto lo hacen reventar: sus monedas y muchas más del monedero salen volando, con una onda magnética.`,
  steel_magnetic_field: () => `Durante ${FIELD_DURATION} segundos un campo magnético te rodea (hasta ${Math.trunc(FIELD_RADIUS)} m): las monedas y proyectiles metálicos enemigos que se acercan se desvían y vuelven hacia quien los lanzó, con su misma velocidad y daño. Es la defensa contra ataques a distancia.\nCombinación: el Imán de monedas con el campo puesto trae todas las monedas cercanas, rebotan hacia afuera y el campo se rompe en una onda de choque. Encenderlo con el Escudo de monedas puesto hace reventar el escudo.\nRecarga: ${FIELD_COOLDOWN} s.`,
  steel_spear: () => `Gasta ${SPEAR_COST} monedas en un solo proyectil muy veloz y pesado que sale hacia donde apuntas, atraviesa hasta 4 enemigos y pega muy fuerte, lanzándolos lejos.\nRecarga: ${SPEAR_COOLDOWN} s.`,
};

/** Los números de un poder en un nivel equivalente (escala vieja 1-20). '' = sin números. */
function numbers(id, eq, levels) {
  switch (id) {
    case 'steel_coin_burst': {
      const up = fanCount(eq, BURST_MIN_LEVEL) - BURST_CIRCLE;
      return up > 0 ? `${BURST_CIRCLE} monedas en círculo y ${up} hacia arriba y abajo.` : fanText('monedas', eq, BURST_MIN_LEVEL);
    }
    case 'iron_coin_magnet': return fanText('monedas atraídas', eq, FAN_MIN_LEVEL);
    case 'iron_drag': case 'iron_mass_yank':
      return `arrastras a quien pese hasta ${Math.round(powerMass(equivLevel('iron_pull', levels.iron_pull ?? 0)))} kg (según tu Tirón básico).`;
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
