// El panel de pruebas: P abre la lista, una prueba por botón. Cada prueba recarga la página en el lugar justo, con sus
// metales ya encendidos, y muestra una tarjeta con qué hacer y qué mirar. R la reinicia, coma y punto pasan a la
// anterior y a la siguiente. Una prueba nueva es una línea en TESTS.
//   createTasksPanel({ metals });
import { flags } from './flags.js';

// [id, grupo, título, banderas, metales encendidos, qué hacer, qué tenés que ver]
const TESTS = [
  ['correr', 'Movimiento', 'Correr, esprintar y frenar', 'en=0,60', [], 'Corré con WASD. Mantené Shift. Soltá todo. X pasa a caminar.', 'Arranca rápido, el sprint abre la cámara y al frenar se desliza un poquito.'],
  ['salto', 'Movimiento', 'Salto corto y largo', 'en=0,50', [], 'Dale un toque a Espacio. Después mantenelo apretado.', 'El toque salta la mitad. Al caer la cámara se hunde.'],
  ['buffer', 'Movimiento', 'Saltos encadenados', 'en=0,50', [], 'Saltá y volvé a apretar Espacio un toque antes de tocar el piso.', 'Salta apenas aterriza.'],
  ['borde', 'Movimiento', 'Saltar tarde desde un borde', 'en=5,38', [], 'Subí la escalera, corré fuera del descanso y saltá apenas pasás el borde.', 'Salta igual.'],
  ['escalones', 'Movimiento', 'Escalones y rampa', 'en=7,39', [], 'Subí y bajá la escalera (izquierda) y la rampa (derecha).', 'La cámara sube suave, sin golpecitos.'],
  ['rodar', 'Movimiento', 'Rodar, agacharse y deslizarse', 'en=-9,39', [], 'Doble toque de una dirección rueda (probalo en el aire, alternando con saltos). Alt agacha. Corriendo, Alt desliza. Pasá bajo la viga.', 'La voltereta en el aire no acelera. Pasa bajo la viga sin trabarse.'],
  ['colgarse', 'Movimiento', 'Colgarse y trepar', 'en=-9,31.5', [], 'Saltá corriendo contra la plataforma. W trepa, S suelta.', 'Se agarra del borde y sube.'],
  ['nadar', 'Movimiento', 'Nadar', 'en=225,11', [], 'Nadá y saltá para salir.', 'Flota y las brazadas se ven bien.'],
  ['pies', 'Movimiento', 'Pies en el terreno', 'en=5,35', [], 'Quedate quieto en un escalón, en la rampa y sobre la caja baja.', 'Cada pie apoya en su altura: ninguno flota ni se hunde.'],

  ['caidamedia', 'Caídas', 'Caída desde media altura', 'en=0,60&alto=9', [], 'No toques nada. Repetí con R y tocá dos veces W justo antes de tocar el piso.', 'Aterrizaje a lo grande; con el doble toque, cae rodando.'],
  ['caidaalta', 'Caídas', 'Caída desde muy alto', 'en=0,60&alto=30', [], 'No toques nada.', 'Cae desparramado, se desploma y tarda en levantarse.'],
  ['choque', 'Caídas', 'Chocar a toda velocidad', 'en=-5,40&lanzado=26', [], 'Mirá: salís lanzado contra la pared. R repite.', 'Acusa el golpe, se desploma y se levanta.'],
  ['freno', 'Caídas', 'Frenar la caída', 'en=0,60&alto=30', ['steel'], 'Mantené Espacio mientras caés.', 'Deja una moneda abajo, empuja contra ella y aterriza suave.'],

  ['balanceo', 'Vuelo', 'Balanceo', 'sala=balanceo', [], 'Mantené E: te colgás del anillo de adelante. W toma impulso. Soltá E arriba del péndulo y volvé a apretarla.', 'Vas de ancla en ancla sin tocar el piso.'],
  ['curvar', 'Vuelo', 'Curvar en el aire', 'en=0,64', ['steel'], 'Corré, clic derecho al piso y mantené para salir volando. En el aire, apretá A o D.', 'El vuelo dobla sin frenarse.'],

  ['obstaculos', 'Parkour', 'Pasar obstáculos', 'en=-4,41', [], 'Mantené Shift y corré derecho hacia las cajas y la pared.', 'Las pasa o las trepa sin frenar ni apretar nada.'],
  ['pared', 'Parkour', 'Subir la plataforma', 'en=-9,34', [], 'Mantené Shift y corré hacia la plataforma.', 'Corre pared arriba y queda parado encima.'],
  ['rebote', 'Parkour', 'Rebote en la pared', 'en=-5,37', [], 'Sin Shift: saltá contra la pared y volvé a apretar Espacio al tocarla.', 'Sale rebotado hacia atrás y arriba.'],

  ['apuntar', 'Alomancia', 'Apuntar a los metales', 'en=0,66', ['iron'], 'Mirá alrededor sin apretar nada. Después apagá F2, mirá el piso y tirá con clic derecho.', 'Un anillo marca lo que vas a agarrar; una cruz, dónde cae la moneda.'],
  ['tirar', 'Alomancia', 'Tirar de un farol', 'en=6,64', ['iron'], 'Mirá el farol y mantené E.', 'Te lleva hacia él y la llegada se amortigua.'],
  ['empujar', 'Alomancia', 'Empujar un farol', 'en=6,56', ['steel'], 'Mirá el farol y mantené Q.', 'Te lanza para atrás.'],
  ['saltoacero', 'Alomancia', 'Salto de acero', 'en=0,64', ['steel'], 'Espacio dos veces. Probalo quieto y corriendo.', 'Salís disparado unos 5 m (recarga: 4 s).'],
  ['monedas', 'Alomancia', 'Monedas', 'en=-5,40', [], 'Clic derecho tira. H suelta una. Caminá hasta ellas.', 'Rebotan, caen y las recogés.'],
  ['reja', 'Alomancia', 'Reja contra el muro', 'en=22,40', ['steel'], 'Mirá la reja y mantené Q.', 'La reja tumba el muro.'],
  ['carro', 'Alomancia', 'Tirar del carro', 'en=28,43', ['iron'], 'Mirá el carro y mantené E.', 'Pesa más que vos: vas vos hacia él, y él casi no se mueve.'],
  ['pesos', 'Alomancia', 'Pesos: liviano y pesado', 'en=32,41', ['iron', 'steel'], 'Tirá y empujá un lingote (25 kg). Después el carro (120 kg).', 'El lingote viene o sale volando y vos no te movés. El carro te mueve a vos.'],
  ['gestos', 'Alomancia', 'Gestos de los poderes', 'en=6,60', ['steel', 'iron'], 'Mirá el farol: empujá, tirá, y empujá hacia abajo desde el aire. Apagá F1 y F2 y tirá monedas con G.', 'El cuerpo empuja, tira y arroja hacia donde apuntás.'],
  ['peltre', 'Alomancia', 'Peltre', 'en=0,60', ['pewter'], 'Corré, esprintá y rodá. Doble toque y mantener F3 aviva.', 'Mucho más rápido, con neblina roja.'],
  ['resaca', 'Alomancia', 'Resaca de peltre', 'en=0,60&metales=poco', [], 'Doble toque y mantené F3 hasta vaciarlo.', '15 segundos lento y saltando menos.'],
  ['sentidos', 'Alomancia', 'Estaño y bronce', 'en=0,44&hora=noche&niebla=mucha', ['tin', 'bronze'], 'Mirá hacia las paredes.', 'Humo donde hay gente y pulsos de quien quema.'],
  ['cobre', 'Alomancia', 'Cobre', 'en=0,44&hora=noche', ['bronze', 'copper'], 'Acercate a las paredes y alejate.', 'Dentro de tu nube el bronce no siente a nadie.'],

  ['clima', 'Mundo', 'Hora y clima', 'en=0,50', [], 'T cambia la hora, Y el clima, U la niebla.', 'La bruma y la ceniza se leen bien.'],
  ['casas', 'Mundo', 'Casas del kit', 'en=-22,50', [], 'Caminá entre las casas. Con Shift, probá treparlas.', 'No se atraviesan.'],
  ['portico', 'Mundo', 'Pórtico y carro de hierro', 'en=32,41', ['iron'], 'Caminá contra el pórtico, el carro y los lingotes. Después tiralos con hierro.', 'No se atraviesan; lo liviano se corre.'],
];

const url = ([id, , , query]) => `?test=${id}&${query}`;
const BOX = 'position:fixed;right:12px;font:13px/1.4 system-ui,sans-serif;color:#f0e6d8;background:rgba(20,16,14,.9);'
  + 'border:1px solid #6b5a4a;border-radius:6px;padding:10px 12px;width:320px;z-index:10';

function button(label, onClick, on = false) {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = 'margin:4px 4px 0 0;padding:4px 9px;font:inherit;cursor:pointer;border-radius:4px;color:inherit;'
    + `border:1px solid ${on ? '#e0b070' : '#6b5a4a'};background:${on ? '#5a4330' : '#2e2520'}`;
  b.addEventListener('click', () => { b.blur(); onClick(); });   // (sin foco: Espacio es saltar, no repetir el botón)
  return b;
}

function add(parent, tag, text, css = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.style.cssText = css;
  parent.appendChild(el);
  return el;
}

export function createTasksPanel({ metals } = {}) {
  const at = TESTS.findIndex(([id]) => id === flags.get('test'));
  const go = (i) => { location.search = url(TESTS[(i + TESTS.length) % TESTS.length]); };

  const list = add(document.body, 'div', '', `${BOX};top:12px;max-height:calc(100vh - 48px);overflow:auto;display:none;z-index:11;background:#14100e`);
  add(list, 'div', 'Pruebas (P cierra)', 'font-weight:600');
  let group = null;
  TESTS.forEach((t, i) => {
    if (t[1] !== group) add(list, 'div', group = t[1], 'margin-top:10px;opacity:.65');
    list.appendChild(button(t[2], () => go(i), i === at));
  });

  const hint = add(document.body, 'div', 'P: pruebas', 'position:fixed;right:12px;bottom:12px;font:12px system-ui,sans-serif;'
    + 'color:#f0e6d8;background:rgba(0,0,0,.45);padding:3px 8px;border-radius:4px;pointer-events:none');

  if (at >= 0) {
    const [, , title, , burn, todo, see] = TESTS[at];
    for (const m of burn) metals?.toggleBurn(m);
    const card = add(document.body, 'div', '', `${BOX};top:12px`);
    add(card, 'div', `${at + 1}/${TESTS.length} · ${title}`, 'font-weight:600');
    add(card, 'div', `Hacé: ${todo}`, 'margin-top:6px');
    add(card, 'div', `Mirá: ${see}`, 'margin-top:4px;color:#e0b070');
    const row = add(card, 'div', '', 'margin-top:6px');
    row.append(button('◀ (,)', () => go(at - 1)), button('Reiniciar (R)', () => go(at)), button('Siguiente (.) ▶', () => go(at + 1)));
  }

  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey) return;
    if (e.code === 'KeyP') {
      const open = list.style.display === 'none';
      list.style.display = open ? 'block' : 'none';
      hint.style.display = open ? 'none' : 'block';
      if (open) document.exitPointerLock?.();   // (para poder usar el mouse en el panel)
    } else if (at >= 0 && e.code === 'KeyR') go(at);
    else if (at >= 0 && e.code === 'Comma') go(at - 1);
    else if (at >= 0 && e.code === 'Period') go(at + 1);
  });
}
