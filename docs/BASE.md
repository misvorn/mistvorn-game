# Base reproducible (L6)

Línea base del juego web al empezar H1, para comparar después. Fecha: 2026-12-06. Rama `develop`, commit `fa140a6`.

## Cómo repetirla

1. `git checkout develop && git pull`, `npm install`.
2. `npm run check`: tienen que salir solo líneas `OK` (hoy, 69).
3. `npm run perf`: llamadas de dibujo, triángulos y programas por vista (tabla de abajo). Sale igual siempre porque el
   reloj es fijo; no depende de la máquina.
4. `npm run build` y mirar el peso de `dist/`.
5. FPS: `npm run dev`, abrir en Edge cada URL de la tabla de FPS, esperar 10 s quieto y anotar lo que muestra el
   contador de arriba (`?fps` lo deja siempre visible; Ctrl+F3 lo prende y apaga).

## Entorno de la medición

| | |
|---|---|
| Máquina | PC de Lucho: Ryzen 5 7600X, Radeon RX 7600 (más la integrada), 31 GB, Windows 11 |
| Pantalla | 2560 × 1440 |
| Navegador | Edge 158.0.4370.61 (en Brave el juego tironea) |
| Node / npm | 24.13.0 / 11.6.2 |

## Chequeos

`npm run check`: 69 `OK`, ningún fallo.

## Carga

`dist/` pesa 1,9 MB (1,5 MB el código principal). Presupuesto de primera carga: menos de 30 MB
(PLANIFICACION, sección 27).

## Dibujo por vista (`npm run perf`, calidad alta)

Presupuesto: 200 llamadas y 64 programas.

| Vista | URL | Llamadas | Triángulos | Programas |
|---|---|---|---|---|
| inicio | `?q=high` | 155 | 450,5k | 31 |
| río | `?q=high&cam=245,32,5,205,15` | 31 | 268,4k | 9 |
| monigote | `?q=high&demo=monigote` | 8 | 5,5k | 8 |
| casas | `?q=high&en=-22,50` | 148 | 585,2k | 30 |
| ciudad (desde el aire) | `?q=high&cam=-20,300,170,-20,60` | 34 | 394,0k | 9 |
| calle skaa | `?q=high&en=-100,172` | 135 | 578,2k | 31 |
| mercado | `?q=high&en=70,-135` | 69 | 452,9k | 29 |
| mansión | `?q=high&en=-222,-215` | 53 | 157,4k | 28 |
| aldea | `?q=high&en=-20,640` | 143 | 225,0k | 31 |
| foso | `?q=high&en=-455,330` | 61 | 201,1k | 29 |
| ciudad centro | `?q=high&cam=-60,100,120,-60,60` | 27 | 396,4k | 9 |

(Las vistas con `cam=` necesitan `&capture`; `perf` agrega `&capture&debug` y sin niebla.)

## FPS en Edge

Objetivo: 60 en calidad baja con GPU integrada de notebook, 60 en alta en la PC de Lucho (PLANIFICACION, sección 27).

| Vista | URL | FPS | ms por cuadro | CPU ms | Llamadas | Triángulos |
|---|---|---|---|---|---|---|
| inicio, alta | `http://localhost:5173/?fps&q=high` | 180 | 5,6 | 0,6 | 65 | 419,1k |
| inicio, baja | `http://localhost:5173/?fps&q=low` | 131 | 7,6 | 3,2 | 61 | 419,1k |
| calle skaa, alta | `http://localhost:5173/?fps&q=high&en=-100,172` | 129 | 7,7 | 3,8 | 72 | 557,0k |
| calle skaa, baja | `http://localhost:5173/?fps&q=low&en=-100,172` | 182 | 5,5 | 0,8 | 58 | 340,4k |

Las cuatro pasan holgadas los 60 FPS. "Inicio, baja" salió más lenta que "alta" porque se midieron con las cuatro
pestañas abiertas a la vez: el número tiene ruido de unos 50 FPS. Para comparar, medir una pestaña sola. Las
llamadas en el juego son menos que en `perf` porque `perf` usa `&capture`, que suma los elementos de prueba.

Falta medir en una notebook con GPU integrada.

## Salas de práctica

Fijas, de Fabri (`?sala=<id>` o Escape → Salas de práctica): `hierro`, `acero`, `detectar`, `sigilo`, `parkour`,
`lanzamiento`, `balanceo`, `vuelo`. Todas pasan `npm run rooms` (entran parado en el piso, las cajas quedan
apoyadas, los objetivos cuentan).

## Defectos y faltantes de partida

Lo que el juego todavía no tiene (no son errores; los cubre el backlog o hitos posteriores):
- Personaje real: solo el monigote (F2, G2).
- Combate, enemigos e IA: solo los muñecos de prueba con `?test` (H2).
- Red: solo el experimento de L10 (`?red`, docs/RED.md).
- Armas y equipamiento.

Atajos conocidos en el código (`shortcut:` en `src/`, 17), los que más pesan:
- Las casas de la ciudad y las 90 de la aldea no tienen colisión: el jugador las atraviesa.
- La empalizada del foso no tiene colisión: con ella, la escalera de Kredik se traba (el controlador depende del orden
  de los triángulos).
- La geometría de las casas gasta unos 50 MB de memoria para 1900 casas.
- El terreno calcula un millón de alturas al cargar (unos 0,4 s).
- Mercado, plaza, muralla, foso y aldea usan formas simples en vez de los modelos de Godot.
- Kredik Shaw es una sola sala y una galería; la mansión Venture solo tiene la planta baja; el taller no tiene puerta,
  armario que se empuja ni trampilla.

La lista completa: buscar `shortcut:` en `src/`.
