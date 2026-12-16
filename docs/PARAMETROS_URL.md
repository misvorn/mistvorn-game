# Parámetros de la URL

Se combinan con `&`: `http://localhost:5173/?test&soldados=3`. Los que más se usan están en `CLAUDE.md`.

- `?sala=<id>`: abre una sala de práctica (también desde Escape → Salas de práctica). Las salas de Fabri son fijas;
  las que crea una tarea para probar se borran al mergearla.
- `?sala=metal-acero&poder=min|max` (F35: hierro, peltre, estano, cinc, laton, cobre, bronce) y `?sala=build-sigilo&poder=min|max` (F36: dano, area,
  apoyo, titiritera, movilidad, tanque, cazadora; nivel 40 o 100): niveles con estaciones y objetivos (`src/levels`; Escape → Salas). 6 y 7 cambian
  de estación, 8 reinicia, 9 mínimo/máximo, 0 pliega la ficha. Chequeo: `npm run check -- niveles`.
- `?sala=metal-acero&desafio` (o `?desafio=metal-acero`): un desafío (L92, F39): la estación del metal al nivel mínimo, con reloj (arranca con la primera tecla),
  medalla y mejor tiempo guardados en el navegador. Perder reinicia solo; 8 reinicia; Enter, ganado, pasa al siguiente. Escape → Desafíos los lista (cada uno abre el siguiente).
  Chequeo: `npm run check -- modo-desafios`.
- `?sinwebgpu`: simula un navegador sin WebGPU, para ver la pantalla que no deja jugar (L93). Chequeo: `npm run check -- webgpu`.
- `?probar=peltre[,hierro…]`: sube de nivel, aprende todas las habilidades de esos metales y pone las activas en las
  ranuras (1-5, R, F, Z, X, C). Para probar a mano una tarea de habilidades. También por id, solo esa: `?probar=iron_well`.
- `?estado=domado` (con `?soldados`): le pone ese estado al primer soldado 10 minutos (L29: enardecido, aplacado,
  desalentado, huyendo, domado, perdido, desarmado, rendido). Con `?debug`, `game.poner('domado')` al más cerca.
- `?hostiles` (con `?soldados`): los soldados pelean sin que los provoques (FL4, para encuentros).
- `?alomanticos=violento,lanzamonedas` (o `=todos`): alománticos enemigos a ~20 m adelante (L30). Tipos: violento,
  lanzamonedas, atraedor, ojo, humeador, buscador, nacido, aplacador, encendedor.
- `?koloss=N` (con `&tamano=1.5..3`, el alto en m; al azar si no; con `&furia=0..100`, con cuánta furia arrancan; sola, al 100 %): koloss (enemigo pesado, L51; los de 3 m son más viejos, fuertes y lentos) a ~16 m adelante; persiguen y pegan sin provocarlos. El panel º (pestaña Enemigos)
  crea cualquier enemigo siempre cerca tuyo.
- `?encuentro`: el encuentro de referencia de H2 (L52): arena al este de la plaza (altura, cobertura, anclas) y cuatro oleadas
  (soldados, lanzamonedas, koloss). Empieza al entrar a la arena; Y lo reinicia; te podés morir. Con `?dificultad=`.
- `?silencio`: sin sonido ambiente (L67: viento, forja, campana y zumbido de Kredik, procedurales).
- `?dificultad=facil|medio|dificil`: la de los enemigos que piden `?soldados`, `?alomanticos` y `?koloss` (medio si no); el panel º la elige
  para los que crea (L51).
- Con `?test` y `?soldados`, `?alomanticos` o `?koloss` (sin `?en`), arrancás en el lado este de la plaza (40, 62), despejado.
- `?en=x,z`: arranca en ese punto del mundo. `?debug`: expone `window.game`.
- `?sonidos`: panel para elegir la grabación de cada sonido de moneda y del puño (▶ la escucha sola, "usar" la guarda en
  `localStorage`) y escuchar los sonidos del juego (monedas, puño, empujar, tirar, la alarma, el Escopetazo, las notas de cada metal) (F12, LF9).
- Sin parámetros, Luthadel arranca limpia: sin soldados ni nada de prueba (L56). El panel P de pruebas sale solo con
  `?test` o `?debug`.
- `?test`: muestra los elementos de prueba. Con `?test`, `?capture` o `?sala` la progresión no se guarda ni bloquea
  metales; `?progreso` la usa igual (para probarla). `?capture`: lo mismo, más `?cam=` y `?demo=` para los chequeos.
- `?hora=dia|noche`, `?clima=despejado|lluvia|ceniza`, `?niebla=ninguna|poca|mucha`, `?bruma=0` (sin bruma) o `?bruma=1..5` (FG3: fija el nivel de la bruma de noche; si no, lo da el clima), `?ceniza=1..5` (lo mismo con la ceniza, de día y de noche). Y cambia el clima y U la niebla.
- `?feel=0`: apaga el pulido de game feel (F43: salto, vault, FOV de vuelo, inclinación, viento, aterrizaje, agarre). `?feel=-salto,-fov` apaga solo
  esas partes; `?salto=viejo` es `?feel=-salto`. Números en `src/character/feel-tuning.js`. Chequeo sin navegador: `npm run salto`.
