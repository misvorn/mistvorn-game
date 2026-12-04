// El panel de pruebas: P lo abre y lo cierra. Un botón por cosa para probar de cada tarea (docs/migracion-web.md);
// cada uno recarga la página con sus banderas, así no hay que escribir rutas. La tarea actual queda marcada.
const TASKS = [
  ['W1–W3', 'El juego, la calidad y el contador', [['Inicio', ''], ['Calidad baja', '?q=low'], ['Calidad alta', '?q=high'], ['PC lenta (auto baja)', '?lag=30']]],
  ['W4', 'Física de destrucción (WebGPU)', [['500 cajas', '?demo=cajas']]],
  ['W5', 'Estructuras', [['Muro que se derrumba', '?demo=muro']]],
  ['W6', 'Terreno de Luthadel (cámara libre: WASD, E/Q, Shift, C cava)', [['Cámara libre', '?libre'], ['Cráter', '?crater']]],
  ['W7', 'Material pintado', [['Muestra de materiales', '?demo=materiales']]],
  ['W8', 'Cielo, clima y bruma (T, Y y U los cambian)', [['Noche', '?hora=noche&bruma=0'], ['Bruma', '?hora=noche&niebla=mucha'],
    ['Ceniza', '?clima=ceniza'], ['Lluvia', '?clima=lluvia']]],
  ['W9', 'Pasada final (tono, brillo, viñeta)', [['Alta', '?q=high'], ['Baja', '?q=low']]],
  ['W10', 'Agua del río', [['Ver el río', '?cam=245,32,5,205,15']]],
  ['W12b', 'Monigote con animación propia', [['Recorrido solo', '?demo=monigote']]],
  ['W13', 'Jugador: WASD, Shift camina, Espacio salta', [['Patio de prueba', ''], ['Frente a la escalera', '?en=5,38'],
    ['Frente a la rampa', '?en=9,41']]],
  ['W14a', 'C o Alt agacha, Q rueda (en el aire, dash)', [['Frente a la viga baja', '?en=-9,39']]],
  ['W14b', 'C corriendo se desliza; saltá contra un borde para colgarte (W trepa, S suelta)', [
    ['Frente a la plataforma', '?en=-9,31.5'], ['En el río (nadar)', '?en=225,11'], ['Pista para deslizarse', '?en=0,60']]],
  ['W17', 'Monedas: clic derecho o G tira una hacia donde mirás (a menos de 25 m se clava al instante; más lejos vuela y se clava donde pega), H suelta una a los pies; pasá cerca de una clavada o apoyada para recogerla (contador abajo a la izquierda)', [
    ['Frente a la pared', '?en=-5,40'], ['Llano abierto', '?en=0,60'], ['Frente a las columnas', '?en=0,40']]],
  ['W20', 'F3 peltre (más rápido), F8 estaño (ves en la bruma y a la gente tras las paredes), F7 bronce (pulsos de quien quema), F6 cobre (tu nube los apaga)', [
    ['Gente tras las paredes', '?gente&metales=lleno'], ['De noche con bruma', '?gente&hora=noche&niebla=mucha&metales=lleno'],
    ['Peltre casi vacío (resaca)', '?metales=poco']]],
  ['W19', 'Piezas despiertas (WebGPU: Chrome o Edge): F1 y empujá la reja contra el muro viejo (lo tumba); la puerta de hierro gira en sus bisagras; F2 y tirá del carro (pesa más que vos: te acerca a vos también)', [
    ['Frente a la reja y el muro', '?en=22,40&fisica&metales=lleno'], ['Frente a la puerta', '?en=16,40&fisica&metales=lleno'],
    ['Frente al carro', '?en=28,43&fisica&metales=lleno']]],
  ['W18', 'Empujar y tirar: F1 acero, F2 hierro; mirá un metal (líneas azules) y mantené clic (con los dos: izquierdo tira, derecho empuja). Doble Espacio con acero: salto de acero (4 s de recarga). Tirar de una moneda suelta la trae a la mano', [
    ['Frente a un farol (tirón)', '?en=6,64&metales=lleno'], ['Al lado de un farol (empujón)', '?en=6,56&metales=lleno'],
    ['Llano para saltar con acero', '?en=0,64&metales=lleno']]],
  ['Salto', 'Coyote 0,1 s (saltá justo después de pasar el borde de la plataforma, que tiene 2,2 m: subí por la escalera) y buffer 0,12 s (pulsá Espacio un toque antes de aterrizar y salta solo)', [
    ['Llano para probar buffer', '?en=0,50'], ['Frente a la escalera', '?en=5,38']]],
  ['W16', 'Metales (8, F1–F9 sin F4): tocar enciende/apaga, doble toque y mantener aviva, N apaga todo; Tab o Esc para clicar la lista', [
    ['Reservas llenas', '?metales=lleno'], ['Casi vacías (se acaban)', '?metales=poco'], ['Vacías (no encienden)', '?metales=nada']]],
];

export function createTasksPanel() {
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:12px;right:12px;width:340px;max-height:calc(100vh - 24px);overflow:auto;'
    + 'font:13px system-ui,sans-serif;color:#f0e6d8;background:rgba(20,16,14,.9);border:1px solid #6b5a4a;'
    + 'border-radius:6px;padding:10px 12px;display:none;z-index:10';
  const here = location.search.replace(/[?&](capture|debug)\b/g, '');
  panel.innerHTML = '<div style="font-weight:600;margin-bottom:6px">Probar tareas <span style="opacity:.6;font-weight:400">'
    + '(P cierra)</span></div>';
  for (const [id, text, tries] of TASKS) {
    const row = document.createElement('div');
    row.style.cssText = 'margin:8px 0 0';
    row.innerHTML = `<div><b>${id}</b> <span style="opacity:.75">${text}</span></div>`;
    for (const [label, query] of tries) {
      const b = document.createElement('button');
      b.textContent = label;
      const on = query === here || (query === '' && here === '');
      b.style.cssText = `margin:4px 4px 0 0;padding:3px 8px;font:inherit;cursor:pointer;border-radius:4px;color:inherit;`
        + `border:1px solid ${on ? '#e0b070' : '#6b5a4a'};background:${on ? '#5a4330' : '#2e2520'}`;
      b.addEventListener('click', () => { location.search = query; });
      row.appendChild(b);
    }
    panel.appendChild(row);
  }
  document.body.appendChild(panel);

  const hint = document.createElement('div');
  hint.textContent = 'P: probar tareas';
  hint.style.cssText = 'position:fixed;right:12px;bottom:12px;font:12px system-ui,sans-serif;color:#f0e6d8;'
    + 'background:rgba(0,0,0,.45);padding:3px 8px;border-radius:4px;pointer-events:none';
  document.body.appendChild(hint);

  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyP' || e.repeat) return;
    const open = panel.style.display === 'none';
    panel.style.display = open ? 'block' : 'none';
    hint.style.display = open ? 'none' : 'block';
    if (open) document.exitPointerLock?.();   // (para poder usar el mouse en el panel)
  });
}
