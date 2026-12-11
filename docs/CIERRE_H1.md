# Cierre técnico de H1 (F38)

Estado de los acuerdos que pide la salida de H1 (`PLANIFICACION_DESARROLLO.md`, 24.4), mirado en el código el 2026-12-11. "Estable" quiere decir que se puede producir encima, no que
no cambie más. Cerrar H1 lo deciden los tres; esto es la evidencia.

## C2 — Físico: estable para la zona de referencia

- **Acordado y en el código:** metros y kilos, gravedad 9,8, jugador de 70 kg, moneda de 0,01 kg, lo fijo en 1 000 000 kg, empuje de 1800 N y alcance de 40 m. Los números de
  `CONTRATO_DIMENSIONAL.md` se compararon con las constantes y coinciden.
- **Cambió y faltaba escribirlo:** lo que podés mover sube con el nivel de Empuje y Tirón (70 kg en el 1, unos 270 en el 5; F35). La fuerza no sube, y el texto de la
  habilidad ya no lo promete (FL8).
- **Lo prueban:** `metals coins steel pieces brecha estructuras`.
- **Límites:** de la física que se rompe, el jugador choca solo con los cuerpos que se registran como sólidos (muro, carro, pórtico y piezas); los demás escombros se dibujan.

## C3 — Corporal: estable para Vin, sin definir para el resto

- **Acordado y en el código:** Vin real (1,70 m, 66 huesos de Mixamo, origen entre los pies), puntos de agarre de manos, pecho, espalda y cintura, capa y frascos puestos. Corre, salta, trepa, vuela,
  pelea y cae con esa malla.
- **Lo prueban:** `anim skin agile route`.
- **Falta:** un segundo cuerpo. Soldados, alománticos y koloss son monigotes; hasta que haya otra malla no está probado que el esqueleto y los gestos sirvan para otras proporciones. Tampoco está
  decidido el tamaño de choque por tipo de NPC.

## C5 — Espacial: estable en la zona de referencia, no en la ciudad

- **Acordado y en el código:** escalón de 0,35 m, salto de vallas hasta 1,35 m, trepar hasta 3,8 m, bordes entre 1,6 y 2,6 m, pisos de casa de 2,9 a 3,3 m.
- **Lo prueban:** `move jump roofs route houses`.
- **Falta:** las casas de la ciudad no chocan (`src/world/city.js`): solo son sólidas las seis del barrio. Para H1 alcanza; para una misión por los tejados, no (ver F40).

## WebGPU contra la alternativa: decidido, se exige WebGPU

Lo decidió el equipo el 2026-12-07. Lo que hay hoy:

| | Con WebGPU | Sin WebGPU |
|---|---|---|
| Dibujo | Igual (usa WebGL) | Igual |
| Muro del callejón, pórtico, carro, piezas sueltas | Se mueven y se rompen | No existen; el callejón queda abierto |
| Aviso | — | Un cartel: "Sin destrucción: este navegador no tiene WebGPU" |

- **No conviene mantener una alternativa:** sin física el callejón es otra ruta, o sea otro juego, y cada cosa que se rompa habría que hacerla dos veces.
- **Falta para cumplir lo decidido:** hoy sin WebGPU se juega igual, con un aviso al pie. Propuesta: una pantalla que diga qué navegador usar y no deje empezar. Lo hace Lucho, porque toca el arranque.
- **Sin medir:** qué placas y navegadores lo soportan bien. Solo se probó con una Radeon RX 7600 (PC de Lucho y de Fabri).

## Lo demás que pide la salida de H1

| Pide | Estado |
|---|---|
| Recorrido con tierra, altura, agarres y anclajes | Hecho; lo juega `npm run route` |
| Destrucción representativa | Hecho; `brecha` |
| Una prenda o accesorio | Hecho; capa y cinturón de frascos |
| Cambio de perfiles | Hecho; `V` cambia de cuerpo y Ctrl+F3 muestra métricas (L8) |
| Riesgos de red | Escritos en `RED.md`; falta medir entre dos PC |
| Presupuesto de dibujo | **No se cumple**: `perf` falla (más abajo) |

## Chequeos

**En la PC de Fabri (Ryzen 5 5500, Radeon RX 7600), 2026-12-11, sobre `dce371c` (con L88 a L90):** la lista completa y el recorrido tardaron 46 minutos. De 58 chequeos fallaron dos; el recorrido (`npm run route`)
pasa entero.

| Chequeo | Qué pasó | Estado |
|---|---|---|
| `niveles` | Escopetazo y Escudo de monedas, al mínimo, no se pasaban | **Arreglado; era el chequeo, no el juego.** El bot miraba al enemigo desde el cuerpo y no desde la cámara, que va sobre el hombro: la mira quedaba entre 8 y 17° al costado y lo tapaba la asistencia grande que L88 achicó. Ahora pone la mira encima. Además apagaba el escudo por apretar dos veces. El nivel de acero pasó cinco veces seguidas |
| `perf` | Muchas llamadas y programas de dibujo | **Sigue fallando**, abajo |

**`perf`:** el inicio usa 202 llamadas de dibujo y 78 programas contra un máximo de 200 y 64; la aldea es la peor (226 y 79). En la línea base de diciembre eran 155 y 31 (`BASE.md`). No es de una tarea en
particular: creció con cada efecto y material. Los programas pesan más que las llamadas, porque cada uno se compila al aparecer y puede dar un tirón. Es una regresión para una tarea propia.

Después de esa corrida entraron a `develop` GL2, FL8 y F37. Sobre eso pasaron `progreso steel coins jump` y el nivel de acero; no se repitió la lista completa.

## Arreglo en `check.mjs`

Un chequeo que se rompe o se cuelga ya no corta a los demás: cuenta como falla, se cierran sus navegadores y sigue el próximo. Al final lista los que fallaron. Cada uno tiene 15 minutos;
`CHECK_TIMEOUT=<segundos>` lo cambia. Abrir una página espera 90 s en vez de 30.
