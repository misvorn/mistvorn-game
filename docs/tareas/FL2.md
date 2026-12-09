---
id: FL2
dueño: Lucho
tipo: lógica
prioridad: media
estado: no hecho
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
