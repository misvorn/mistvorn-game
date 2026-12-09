---
id: FL2
dueño: Lucho
tipo: lógica
prioridad: media
estado: hecho
relacionadas: [FL3, L52, L60, L61, L63]
---
## Qué hay que hacer
Propuesta para decidir (suma una dependencia y toca la IA): que los NPC encuentren camino con una navmesh en vez de
ir en línea recta y deslizarse por las paredes con dos rayos (`slide` en `src/character/npc.js`). Hoy un soldado que
te persigue alrededor de una casa se queda pegado a la pared; nadie detecta que se trabó.

Lo investigado (Fabri, 2026-12-08):
- **recastnavigation** (C++, el de casi todos los juegos) tiene dos versiones para la web del mismo autor:
  `recast-navigation` (wasm, ~2 MB) y **navcat** (JavaScript puro, MIT, 2,2 MB sin empaquetar, se puede
  recortar, pide three ≥ 0.180; tenemos 0.187). navcat trae generación, caminos, multitudes, obstáculos dinámicos,
  navmesh por baldosas y ayudantes para three.js (`navcat/three`).
- **Probado** en una ciudad de prueba de 120 × 120 m con 120 casas: generar la navmesh tardó 0,7 s y 200 caminos de
  punta a punta 0,1 s en total (0,5 ms cada uno). Con baldosas se rehace solo la zona de una brecha.
- No depende del mapa: se genera en tiempo de carga desde la geometría fija que ya junta `buildBVH`
  (`controller.js`), así que sirve con el Luthadel nuevo (L60-L63) sin tocar nada del mundo.

Qué haría:
1. Generar la navmesh por baldosas al cargar (o en un worker) con la geometría del BVH, radio 0,35 m, alto 1,8 m,
   escalón 0,35 m (`STEP_UP`), pendiente 45°.
2. Los NPC piden camino con `findPath` y siguen el siguiente punto; replanean si el objetivo se movió más de 1,5 m o
   cada 0,5 s, y detectan trabado (menos de 0,2 m en 1 s queriendo moverse).
3. Las brechas (`breach.js`, `break-house.js`) rehacen las baldosas afectadas; los escombros grandes son obstáculos.
4. Saltos y bordes (techos, la escalera de Kredik Shaw) como conexiones fuera de la malla, más adelante.

## Cuándo está hecha
Con `?soldados=3` en Luthadel, peleando y dando vueltas a una casa: los soldados la rodean por la calle en vez de
quedarse contra la pared; al abrir una brecha la usan. Generación medida (ms) y memoria anotadas en las notas. Chequeo
de que un NPC llega a un punto detrás de una casa.

## Notas
- 2026-12-08 — Fabri — Creada como propuesta: decide Lucho (IA y dependencia nueva). Alternativa sin dependencia:
  A* sobre una grilla del BVH hecha a mano (más código propio y más lento). Conviene hacerla después de que se
  asiente el mapa nuevo (L61-L63) para medir sobre el Luthadel real.
- 2026-12-09 — Lucho — Decidido: va con navcat (0.4.1, MIT). Implementada en rama `FL2-navmesh`:
  - `src/world/navmesh.js`: navmesh solo-baldosa de una ventana de 96 m alrededor del jugador (se rehace al alejarse 20 m), con el terreno (grilla de 2 m) y los triángulos de las mallas fijas que no están todos a más de 2,4 m del suelo (techos y pisos altos no cuentan). NPC: radio 0,35, alto 1,8, escalón 0,35, pendiente 45°; celda 0,5 m. Se genera en un worker (`navmesh-worker.js`): lo que traba el cuadro es juntar la geometría, ~15 ms; la generación tarda ~1,8 a 2,8 s en el navegador de pruebas (sin GPU) y ~10 MB de heap. Mientras no está lista (o fuera de la ventana) los NPC van derecho como antes. Solo se genera cuando hay algún NPC.
  - `src/character/npc.js`: `npc.pursue` (a quién persigue; lo ponen soldado, koloss y alománticos), `planVelocity` lo redirige a la próxima esquina del camino si la línea está tapada (rayos a rodillas y pecho), replanea cada 0,5 s o si el objetivo se movió 1,5 m, detecta trabado (menos de 0,2 m en 1 s queriendo moverse: `npc.stuckCount`, rehace el camino) y `npc.walledOff(goal)`. El anillo de FL3 (`guard.js`) no retiene a quien tiene una pared en el medio.
  - Chequeo `navmesh`: cinco pares de puntos del barrio con una casa en el medio; con navmesh el soldado llega (0,3 a 3 m), sin ella se queda contra la pared (7 a 15 m, 20+ trabados).
  - Pendiente / límites: las brechas son cuerpos de la física y el controlador tampoco los tiene en su BVH, así que la navmesh no los ve (`nav.invalidate()` queda para cuando entren); saltos y bordes (techos, escalera de Kredik) como conexiones aparte, más adelante; la ventana sigue al jugador, un NPC lejos de él va derecho.
- 2026-12-09 — Lucho — Aprobada por Lucho.
