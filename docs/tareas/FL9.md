---
id: FL9
dueño: Lucho
tipo: otra
prioridad: alta
estado: no hecho
relacionadas: [F39, L92]
---
## Qué hay que hacer
Ajustar desafíos y salas al **salto nuevo** de la rama `fabri/pulido-game-feel` (misma altura, menos tiempo en el aire: corriendo 1,12 → 0,83 s; distancia corriendo 6,7 → 5,0 m, esprintando ~10 → ~7,5 m). Recorrer los ocho desafíos (`?desafio=metal-…`) y las salas con huecos y marcar los que dejaron de saltarse o quedaron triviales; mover plataformas o tiempos de medalla.

## Por qué
El salto flotante era lo que más se notaba "de juguete" (Celeste, Mario y Hollow Knight caen más rápido de lo que suben). Los niveles se armaron con el salto viejo.

## Cuándo está hecha
- Con el salto nuevo, cada desafío se gana y ningún hueco pide el salto viejo.
- `?salto=viejo` sigue sirviendo para comparar.
- `npm run check -- desafios modo-desafios niveles` en verde.

## Notas
- 2026-12-12 — Fabri — Creada con el pulido de game feel. Si el salto nuevo no convence jugando, se afina en `src/character/feel-tuning.js` (JUMP) antes de mover niveles.
- 2026-12-14 — Fabri — F43 ya está en develop: el salto nuevo es el de siempre ahora; `?salto=viejo` para comparar.
